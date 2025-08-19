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
// Mini: gpt-4o-mini-2024-07-18 (Interview Sorting Hat: 7-10s)

// GPT-4.1
// Mini: gpt-4.1-mini-2025-04-14 (Interview Sorting Hat: 5-6s)

// GPT-5
// Full: gpt-5-2025-08-07 (Interview Sorting Hat: 35s)
// Nano: gpt-5-nano-2025-08-07 (Interview Sorting Hat: 20s)
// Mini: gpt-5-mini-2025-08-07 (Interview Sorting Hat: 10-15s)
// const makeCompletion = async (messages, responseFormat = null, model = "gpt-5-mini-2025-08-07", streaming) => {
//   try {
//     if (responseFormat) {
//       const completion = await openai.chat.completions.create({
//         messages: messages,
//         model: model,
//         response_format: responseFormat
//       });
//       return completion.choices[0].message.content;
//     } else {
//       const completion = await openai.chat.completions.create({
//         model: model,
//         messages: messages
//       });
//       return completion.choices[0].message.content;
//     }
//   } catch (error) {
//     console.error("Error with completion:", error);
//     throw error;
//   }
// };

const makeCompletion = async (messages, responseFormat = null, model = "gpt-5-mini-2025-08-07", streaming = false) => {
  try {
    const params = {
      messages: messages,
      model: model,
      stream: streaming
    };
    
    // Add response_format only if provided
    if (responseFormat) {
      params.response_format = responseFormat;
    }
    
    const completion = await openai.chat.completions.create(params);
    
    // Return different things based on streaming
    if (streaming) {
      // Return the stream object itself for the caller to handle
      return completion;
    } else {
      // Return just the content string as before
      return completion.choices[0].message.content;
    }
    
  } catch (error) {
    console.error("Error with completion:", error);
    throw error;
  }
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



// Export all functions to be used in other files
module.exports = {
  createEmbedding,
  makeCompletion,
  performVectorSearch,
  performDefinitionVectorSearch,
  // Add other exported functions here
};