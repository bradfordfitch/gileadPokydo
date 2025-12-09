const openAiKey = process.env.OPENAI_API_KEY
const OpenAI = require('openai');
const openai = new OpenAI({
  apiKey: openAiKey, 
});

const createEmbedding = async (text) => {
  try {
    const embedding = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: text,
      encoding_format: "float",
    });
    return embedding.data[0].embedding; // Return just the vector array
  } catch (error) {
    console.error("Error creating embedding:", error);
    throw error;
  }
};

// Add other OpenAI-related functions here

// GPT-4o: 
// Mini: gpt-4o-mini-2024-07-18

// GPT-4.1
// Full: gpt-4.1-2025-04-14
// Mini: gpt-4.1-mini-2025-04-14 
// Nano: gpt-4.1-nano-2025-04-14

// GPT-5
// Full: gpt-5-2025-08-07
// Nano: gpt-5-nano-2025-08-07
// Mini: gpt-5-mini-2025-08-07

const makeCompletion = async (messages, responseFormat = null, model = "gpt-4.1-mini-2025-04-14", streaming = false, options = {}) => {
  const {
    timeout = 25000,      // 25 second default timeout (stays under Heroku's 30s limit)
    maxRetries = 1,       // Retry once by default
    retryDelay = 3000     // 3 second delay between retries
  } = options;

  let lastError = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      // If this is a retry, wait before trying again
      if (attempt > 0) {
        console.log(`Retry attempt ${attempt} after ${retryDelay}ms delay...`);
        await new Promise(resolve => setTimeout(resolve, retryDelay));
      }

      const params = {
        messages: messages,
        model: model,
        stream: streaming
      };

      // Add response_format only if provided
      if (responseFormat) {
        params.response_format = responseFormat;
      }

      // Create AbortController for timeout (non-streaming only)
      let abortController = null;
      let timeoutId = null;

      if (!streaming && timeout > 0) {
        abortController = new AbortController();
        timeoutId = setTimeout(() => {
          console.log(`Request timed out after ${timeout}ms`);
          abortController.abort();
        }, timeout);
      }

      try {
        // Pass signal as request options (second argument), not in params
        const requestOptions = abortController ? { signal: abortController.signal } : {};
        const completion = await openai.chat.completions.create(params, requestOptions);

        // Clear timeout if successful
        if (timeoutId) clearTimeout(timeoutId);

        // Return different things based on streaming
        if (streaming) {
          return completion;
        } else {
          return completion.choices[0].message.content;
        }
      } finally {
        // Always clear timeout to prevent memory leaks
        if (timeoutId) clearTimeout(timeoutId);
      }

    } catch (error) {
      lastError = error;

      // Check if it's a timeout/abort error (OpenAI SDK throws APIUserAbortError)
      const isTimeout = error.name === 'AbortError' || error.name === 'APIUserAbortError' || error.message?.includes('aborted');
      const isRetryable = isTimeout || error.status === 429 || error.status >= 500;

      if (isTimeout) {
        console.error(`Request timed out (attempt ${attempt + 1}/${maxRetries + 1})`);
      } else {
        console.error(`Error with completion (attempt ${attempt + 1}/${maxRetries + 1}):`, error.message || error);
      }

      // Don't retry if it's not a retryable error or we're out of retries
      if (!isRetryable || attempt >= maxRetries) {
        throw error;
      }
    }
  }

  // Should never get here, but just in case
  throw lastError || new Error('makeCompletion failed after retries');
};

const performVectorSearch = async (query, options = {}) => {
  try {
    const { limit = 10, pageId = null } = options;
    const minimumScore = 0.65; // Add minimum score threshold of 65%
    
    console.log(`Performing dual vector search for query: "${query}" with limit ${limit} and minimum score ${minimumScore}`);
    
    // Create embedding for the search query
    const embedding = await createEmbedding(query);
    console.log(`Created embedding with ${embedding.length} dimensions`);
    
    // Get the KnowledgeItem model
    const KnowledgeItem = require('../models/knowledge').KnowledgeItem;
    
    // Get the collection directly
    const collection = KnowledgeItem.collection;
    
    // Function to search a specific vector index
    async function searchVectorIndex(indexName, path) {
      try {
        // Use the $vectorSearch operator for vector index
        const pipeline = [
          {
            $vectorSearch: {
              index: indexName,
              queryVector: embedding,
              path: path,
              numCandidates: limit * 3,
              limit: limit
            }
          },
          {
            $project: {
              _id: 1,
              title: 1,
              summary: 1,
              category: 1,
              tags: 1,
              conceptName: 1,
              synonyms: 1,
              relevantPages: 1,
              score: { $meta: "vectorSearchScore" }
            }
          }
        ];
        
        const documents = await collection.aggregate(pipeline).toArray();
        console.log(`${indexName} search found ${documents.length} results`);
        
        // Log a few results for debugging
        if (documents.length > 0) {
          console.log(`=== Top ${Math.min(3, documents.length)} results from ${indexName} ===`);
          documents.slice(0, 3).forEach((doc, idx) => {
            console.log(`${idx + 1}. "${doc.title}" (Score: ${doc.score?.toFixed(4) || 'N/A'})`);
          });
        }
        
        // Filter out results below minimum score threshold
        const filteredDocuments = documents.filter(doc => (doc.score || 0) >= minimumScore);
        console.log(`After score filtering (min ${minimumScore}): ${filteredDocuments.length} results remain`);
        
        return filteredDocuments;
      } catch (error) {
        console.error(`Error searching ${indexName}:`, error.message);
        return []; // Return empty array on error
      }
    }
    
    // Rest of the function remains the same...
    // Perform both searches
    const [summaryResults, contentResults] = await Promise.all([
      searchVectorIndex("vector_index", "summaryVector"),
      searchVectorIndex("vector_index_detailedContent", "contentVector")
    ]);
    
    console.log(`Got ${summaryResults.length} summary results and ${contentResults.length} content results`);
    
    // Map to store unique documents by ID
    const resultsMap = new Map();
    
    // Process summary results first
    summaryResults.forEach(doc => {
      resultsMap.set(doc._id.toString(), {
        ...doc,
        source: 'summary'
      });
    });
    
    // Process content results, either adding new entries or updating 
    // existing ones if their score is higher
    contentResults.forEach(doc => {
      const docId = doc._id.toString();
      if (!resultsMap.has(docId)) {
        // New document from content search
        resultsMap.set(docId, {
          ...doc,
          source: 'content'
        });
      } else {
        // Document exists in both searches, keep the one with higher score
        const existingDoc = resultsMap.get(docId);
        if ((doc.score || 0) > (existingDoc.score || 0)) {
          // Content score is higher, update the entry
          resultsMap.set(docId, {
            ...doc,
            source: 'content'
          });
        }
      }
    });
    
    // Convert map back to array
    let combinedResults = Array.from(resultsMap.values());
    
    // Sort by score (best matches first)
    combinedResults.sort((a, b) => (b.score || 0) - (a.score || 0));
    
    // Relevance to current page if pageId is provided
    if (pageId) {
      combinedResults.sort((a, b) => {
        // Check if the result is relevant to the current page
        const aIsRelevant = a.relevantPages && 
                           Array.isArray(a.relevantPages) && 
                           a.relevantPages.some(page => page.pageId === pageId);
        
        const bIsRelevant = b.relevantPages && 
                           Array.isArray(b.relevantPages) && 
                           b.relevantPages.some(page => page.pageId === pageId);
        
        if (aIsRelevant && !bIsRelevant) return -1;
        if (!aIsRelevant && bIsRelevant) return 1;
        
        // If both or neither are relevant to current page, sort by score
        return (b.score || 0) - (a.score || 0);
      });
    }
    
    // Take only the top 'limit' results
    const finalResults = combinedResults.slice(0, limit);
    
    console.log('=== Final Combined Results ===');
    finalResults.forEach((doc, index) => {
      console.log(`Result ${index+1}: "${doc.title}" (Score: ${doc.score?.toFixed(4) || 'N/A'}, Source: ${doc.source})`);
    });
    console.log('=========================');
    
    return finalResults;
  } catch (error) {
    console.error("Error in vector search:", error);
    return []; // Return empty array instead of throwing
  }
};

const performDefinitionVectorSearch = async (query, options = {}) => {
  try {
    const { limit = 10, pageId = null } = options;
    const minimumScore = 0.65; // Add minimum score threshold of 65%
    
    console.log(`Performing definition-specific vector search for query: "${query}" with limit ${limit} and minimum score ${minimumScore}`);
    
    // Create embedding for the search query
    const embedding = await createEmbedding(query);
    console.log(`Created embedding with ${embedding.length} dimensions`);
    
    // Get the KnowledgeItem model
    const KnowledgeItem = require('../models/knowledge').KnowledgeItem;
    
    // Get the collection directly
    const collection = KnowledgeItem.collection;
    
    // Function to search a specific vector index with category filter
    async function searchVectorIndex(indexName, path) {
      try {
        // Use the $vectorSearch operator with post-filtering for definitions
        const pipeline = [
          {
            $vectorSearch: {
              index: indexName,
              queryVector: embedding,
              path: path,
              numCandidates: limit * 5, // Increased to ensure we have enough definitions after filtering
              limit: limit * 3
            }
          },
          {
            $match: {
              category: "definition" // Filter for definition category only
            }
          },
          {
            $project: {
              _id: 1,
              title: 1,
              summary: 1,
              category: 1,
              tags: 1,
              conceptName: 1,
              synonyms: 1,
              relevantPages: 1,
              score: { $meta: "vectorSearchScore" }
            }
          },
          {
            $limit: limit
          }
        ];
        
        const documents = await collection.aggregate(pipeline).toArray();
        console.log(`${indexName} definition search found ${documents.length} results`);
        
        // Log a few results for debugging
        if (documents.length > 0) {
          console.log(`=== Top ${Math.min(3, documents.length)} definition results from ${indexName} ===`);
          documents.slice(0, 3).forEach((doc, idx) => {
            console.log(`${idx + 1}. "${doc.title}" (Score: ${doc.score?.toFixed(4) || 'N/A'})`);
          });
        }
        
        // Filter out results below minimum score threshold
        const filteredDocuments = documents.filter(doc => (doc.score || 0) >= minimumScore);
        console.log(`After score filtering (min ${minimumScore}): ${filteredDocuments.length} results remain`);
        
        return filteredDocuments;
      } catch (error) {
        console.error(`Error searching ${indexName} for definitions:`, error.message);
        return []; // Return empty array on error
      }
    }
    
    // Rest of the function remains the same...
    // Perform both searches
    const [summaryResults, contentResults] = await Promise.all([
      searchVectorIndex("vector_index", "summaryVector"),
      searchVectorIndex("vector_index_detailedContent", "contentVector")
    ]);
    
    console.log(`Got ${summaryResults.length} definition summary results and ${contentResults.length} definition content results`);
    
    // Map to store unique documents by ID
    const resultsMap = new Map();
    
    // Process summary results first
    summaryResults.forEach(doc => {
      resultsMap.set(doc._id.toString(), {
        ...doc,
        source: 'summary'
      });
    });
    
    // Process content results, either adding new entries or updating 
    // existing ones if their score is higher
    contentResults.forEach(doc => {
      const docId = doc._id.toString();
      if (!resultsMap.has(docId)) {
        // New document from content search
        resultsMap.set(docId, {
          ...doc,
          source: 'content'
        });
      } else {
        // Document exists in both searches, keep the one with higher score
        const existingDoc = resultsMap.get(docId);
        if ((doc.score || 0) > (existingDoc.score || 0)) {
          // Content score is higher, update the entry
          resultsMap.set(docId, {
            ...doc,
            source: 'content'
          });
        }
      }
    });
    
    // Fallback to text search for definitions if vector search returned no results
    if (resultsMap.size === 0) {
      console.log('Vector search returned no definitions, falling back to text search');
      try {
        const textResults = await KnowledgeItem.find({
          category: 'definition',
          $or: [
            { title: { $regex: query, $options: 'i' } },
            { summary: { $regex: query, $options: 'i' } },
            { conceptName: { $regex: query, $options: 'i' } },
            { synonyms: { $in: [new RegExp(query, 'i')] } }
          ]
        })
        .select('_id title summary category tags conceptName synonyms relevantPages')
        .limit(limit)
        .lean();
        
        textResults.forEach(doc => {
          resultsMap.set(doc._id.toString(), {
            ...doc,
            score: 0.5, // Default score for text matches
            source: 'text'
          });
        });
        
        console.log(`Text search fallback found ${textResults.length} definition results`);
      } catch (textError) {
        console.error('Error in text search fallback:', textError);
      }
    }
    
    // The rest of the function remains the same...
    // Convert map back to array
    let combinedResults = Array.from(resultsMap.values());
    
    // Sort by score (best matches first)
    combinedResults.sort((a, b) => (b.score || 0) - (a.score || 0));
    
    // Boost items with conceptName match or synonym match
    combinedResults.forEach(item => {
      // Original score
      let score = item.score || 0;
      
      // Boost if conceptName has exact match with query
      if (item.conceptName && item.conceptName.toLowerCase() === query.toLowerCase()) {
        score += 0.3;
      }
      
      // Boost if conceptName contains query
      else if (item.conceptName && item.conceptName.toLowerCase().includes(query.toLowerCase())) {
        score += 0.2;
      }
      
      // Boost if any synonym exactly matches the query
      if (item.synonyms && Array.isArray(item.synonyms)) {
        for (const synonym of item.synonyms) {
          if (synonym.toLowerCase() === query.toLowerCase()) {
            score += 0.25;
            break;
          } else if (synonym.toLowerCase().includes(query.toLowerCase())) {
            score += 0.15;
            break;
          }
        }
      }
      
      // Update score
      item.score = score;
    });
    
    // Resort after boosts
    combinedResults.sort((a, b) => (b.score || 0) - (a.score || 0));
    
    // Relevance to current page if pageId is provided
    if (pageId) {
      combinedResults.sort((a, b) => {
        // Check if the result is relevant to the current page
        const aIsRelevant = a.relevantPages && 
                           Array.isArray(a.relevantPages) && 
                           a.relevantPages.some(page => page.pageId === pageId);
        
        const bIsRelevant = b.relevantPages && 
                           Array.isArray(b.relevantPages) && 
                           b.relevantPages.some(page => page.pageId === pageId);
        
        if (aIsRelevant && !bIsRelevant) return -1;
        if (!aIsRelevant && bIsRelevant) return 1;
        
        // If both or neither are relevant to current page, sort by score
        return (b.score || 0) - (a.score || 0);
      });
    }
    
    // Take only the top 'limit' results
    const finalResults = combinedResults.slice(0, limit);
    
    console.log('=== Final Definition Results ===');
    finalResults.forEach((doc, index) => {
      console.log(`Result ${index+1}: "${doc.title}" (Score: ${doc.score?.toFixed(4) || 'N/A'}, Source: ${doc.source})`);
    });
    console.log('==================================');
    
    return finalResults;
  } catch (error) {
    console.error("Error in definition vector search:", error);
    return []; // Return empty array instead of throwing
  }
};

// Update your Vector Search function to include relevantPages in the projection
// Complete implementation of performVectorSearch

// const performVectorSearch = async (openai, query, options = {}) => {
//   try {
//     const { limit = 10, pageId = null } = options;
    
//     console.log(`Performing vector search for query: "${query}" with limit ${limit}`);
    
//     // Create embedding for the search query
//     const embedding = await createEmbedding(openai, query);
//     console.log(`Created embedding with ${embedding.length} dimensions`);
    
//     // Get the KnowledgeItem model
//     const KnowledgeItem = require('../models/knowledge').KnowledgeItem;
    
//     // Get the collection directly
//     const collection = KnowledgeItem.collection;
    
//     // Function to find similar documents using MongoDB Atlas Vector Search
//     async function findSimilarDocuments(embedding) {
//       try {
//         // Use the $vectorSearch operator for vector index
//         const pipeline = [
//           {
//             $vectorSearch: {
//               index: "vector_index", // Your vector index name
//               queryVector: embedding,
//               path: "summaryVector",
//               numCandidates: limit * 3, // Get more candidates for better results
//               limit: limit
//             }
//           },
//           {
//             $project: {
//               _id: 1,
//               title: 1,
//               summary: 1,
//               category: 1,
//               tags: 1,
//               relevantPages: 1,
//               score: { $meta: "vectorSearchScore" } // Use vectorSearchScore for vector searches
//             }
//           }
//         ];
        
//         const documents = await collection.aggregate(pipeline).toArray();
//         console.log(`Vector search found ${documents.length} results`);
        
//         // Log result details for debugging, sorted by score
//         console.log('=== Vector Search Results ===');
//         // Create a copy of the documents array and sort it by score in descending order
//         [...documents]
//           .sort((a, b) => (b.score || 0) - (a.score || 0))
//           .forEach((doc, index) => {
//             console.log(`Result ${index+1}: "${doc.title}" (Score: ${doc.score?.toFixed(4) || 'N/A'}) - Category: ${doc.category}`);
//           });
//         console.log('============================');
        
//         return documents;
//       } catch (error) {
//         console.error('Vector search error:', error);
//       }
//     }
    
//     // Get similar documents
//     let results = await findSimilarDocuments(embedding);
    
//     // Sort by score (best matches first) - to ensure consistent ordering in the returned results
//     results.sort((a, b) => (b.score || 0) - (a.score || 0));
    
//     // Sort by relevance to current page if pageId is provided
//     if (pageId) {
//       results.sort((a, b) => {
//         // Check if the result is relevant to the current page
//         const aIsRelevant = a.relevantPages && 
//                            Array.isArray(a.relevantPages) && 
//                            a.relevantPages.some(page => page.pageId === pageId);
        
//         const bIsRelevant = b.relevantPages && 
//                            Array.isArray(b.relevantPages) && 
//                            b.relevantPages.some(page => page.pageId === pageId);
        
//         if (aIsRelevant && !bIsRelevant) return -1;
//         if (!aIsRelevant && bIsRelevant) return 1;
        
//         // If both or neither are relevant to current page, sort by score
//         return (b.score || 0) - (a.score || 0);
//       });
//     }
    
//     console.log('=== Final Results Order ===');
//     results.forEach((doc, index) => {
//       console.log(`Result ${index+1}: "${doc.title}" (Score: ${doc.score?.toFixed(4) || 'N/A'}) - Category: ${doc.category}`);
//     });
//     console.log('=========================');
    
//     return results;
//   } catch (error) {
//     console.error("Error in vector search:", error);
//     return []; // Return empty array instead of throwing
//   }
// };

/**
 * Universal search function for knowledge retrieval with tiered approach:
 * 1. Keyword search first (fast, precise)
 * 2. Semantic search fallback (if keyword results are weak)
 * 3. Returns merged results with confidence level
 */
const searchKnowledge = async (searchTerms = [], semanticQuery = '', options = {}) => {
  try {
    const {
      categories = null,  // null = all categories, or array like ['definition', 'industry']
      minConfidence = 0.5,
      limit = 5
    } = options;

    const KnowledgeItem = require('../models/knowledge').KnowledgeItem;

    let results = [];
    let searchMethod = 'none';

    console.log(`searchKnowledge: terms=${JSON.stringify(searchTerms)}, query="${semanticQuery}", categories=${JSON.stringify(categories)}`);

    // TIER 1: Keyword search (if search terms provided)
    if (searchTerms && searchTerms.length > 0) {
      // Build query conditions for each search term
      const termConditions = searchTerms.map(term => ({
        $or: [
          { title: { $regex: term, $options: 'i' } },
          { conceptName: { $regex: term, $options: 'i' } },
          { summary: { $regex: term, $options: 'i' } },
          { synonyms: { $in: [new RegExp(term, 'i')] } }
        ]
      }));

      // Build the base query
      const baseQuery = { $or: termConditions };

      // Add category filter if specified
      if (categories && categories.length > 0) {
        baseQuery.category = { $in: categories };
      }

      const keywordItems = await KnowledgeItem.find(baseQuery)
        .select('_id title summary category conceptName synonyms tags detailedContent')
        .limit(limit * 2);

      // Score the keyword results
      const scoredKeywordResults = keywordItems.map(item => {
        const result = item.toObject();
        let score = 0;

        // Score based on how many search terms match
        for (const term of searchTerms) {
          const termLower = term.toLowerCase();

          // Exact title match
          if (item.title && item.title.toLowerCase() === termLower) {
            score += 1.0;
          } else if (item.title && item.title.toLowerCase().includes(termLower)) {
            score += 0.6;
          }

          // Concept name match
          if (item.conceptName && item.conceptName.toLowerCase() === termLower) {
            score += 0.9;
          } else if (item.conceptName && item.conceptName.toLowerCase().includes(termLower)) {
            score += 0.5;
          }

          // Synonym match
          if (item.synonyms && item.synonyms.some(s => s.toLowerCase() === termLower)) {
            score += 0.85;
          } else if (item.synonyms && item.synonyms.some(s => s.toLowerCase().includes(termLower))) {
            score += 0.4;
          }

          // Summary match (lower priority)
          if (item.summary && item.summary.toLowerCase().includes(termLower)) {
            score += 0.3;
          }
        }

        // Normalize score to 0-1 range based on number of terms
        result.score = Math.min(score / searchTerms.length, 1);
        result.searchSource = 'keyword';
        return result;
      });

      // Filter by minimum confidence
      results = scoredKeywordResults.filter(r => r.score >= minConfidence);
      results.sort((a, b) => b.score - a.score);
      searchMethod = 'keyword';

      console.log(`Keyword search found ${results.length} results above ${minConfidence} confidence`);

      // If we have strong keyword results, return early
      if (results.length > 0 && results[0].score >= 0.8) {
        console.log(`Strong keyword match found (score: ${results[0].score}), skipping semantic search`);
        const confidence = results[0].score >= 0.8 ? 'high' :
                          results[0].score >= 0.6 ? 'medium' : 'low';
        return { results: results.slice(0, limit), searchMethod, confidence };
      }
    }

    // TIER 2: Semantic search (if keyword results are weak or empty)
    if (semanticQuery && (results.length === 0 || (results.length > 0 && results[0].score < 0.6))) {
      console.log(`Attempting semantic search for: "${semanticQuery}"`);

      try {
        // Create embedding for semantic search
        const embedding = await createEmbedding(semanticQuery);
        const collection = KnowledgeItem.collection;

        // Vector search pipeline
        const pipeline = [
          {
            $vectorSearch: {
              index: "vector_index",
              queryVector: embedding,
              path: "summaryVector",
              numCandidates: limit * 5,
              limit: limit * 2
            }
          },
          {
            $project: {
              _id: 1,
              title: 1,
              summary: 1,
              category: 1,
              conceptName: 1,
              synonyms: 1,
              tags: 1,
              detailedContent: 1,
              score: { $meta: "vectorSearchScore" }
            }
          }
        ];

        // Add category filter if specified
        if (categories && categories.length > 0) {
          pipeline.splice(1, 0, {
            $match: { category: { $in: categories } }
          });
        }

        const semanticResults = await collection.aggregate(pipeline).toArray();

        // Filter by minimum score
        const filteredSemantic = semanticResults
          .filter(r => r.score >= minConfidence)
          .map(r => ({ ...r, searchSource: 'semantic' }));

        console.log(`Semantic search found ${filteredSemantic.length} results above ${minConfidence} confidence`);

        // Merge results, preferring keyword matches
        if (results.length > 0) {
          // Hybrid: combine and deduplicate
          const resultMap = new Map();

          // Add keyword results first
          results.forEach(r => resultMap.set(r._id.toString(), r));

          // Add semantic results if not already present
          filteredSemantic.forEach(r => {
            const id = r._id.toString();
            if (!resultMap.has(id)) {
              resultMap.set(id, r);
            } else {
              // Keep the higher score
              const existing = resultMap.get(id);
              if (r.score > existing.score) {
                resultMap.set(id, { ...r, searchSource: 'hybrid' });
              }
            }
          });

          results = Array.from(resultMap.values());
          searchMethod = 'hybrid';
        } else {
          results = filteredSemantic;
          searchMethod = 'semantic';
        }

        results.sort((a, b) => b.score - a.score);
      } catch (error) {
        console.error('Semantic search error:', error.message);
        // Continue with keyword results if semantic fails
      }
    }

    // Determine confidence level
    const confidence = results.length === 0 ? 'none' :
                      results[0].score >= 0.8 ? 'high' :
                      results[0].score >= 0.6 ? 'medium' : 'low';

    console.log(`searchKnowledge final: ${results.length} results, method=${searchMethod}, confidence=${confidence}`);

    return {
      results: results.slice(0, limit),
      searchMethod,
      confidence
    };
  } catch (error) {
    console.error('searchKnowledge error:', error);
    return { results: [], searchMethod: 'error', confidence: 'none' };
  }
};


// Export all functions to be used in other files
module.exports = {
  createEmbedding,
  makeCompletion,
  performVectorSearch,
  performDefinitionVectorSearch,
  searchKnowledge,
  // Add other exported functions here
};