const mongoose = require('mongoose');
const Schema = mongoose.Schema

// Schema for chunks of content
const ContentChunkSchema = new mongoose.Schema({
  content: { type: String, required: true },
  chunkVector: { type: [Number] },
  chunkOrder: { type: Number }
});

// Main Knowledge Item Schema
const KnowledgeItemSchema = new mongoose.Schema({
  // Primary identifiers
  title: { type: String, required: true },
  summary: { type: String, required: true },
  
  // Content
  detailedContent: { type: String, required: true },
  chunks: [ContentChunkSchema],
  
  // Categorization
  category: {
    type: String,
    enum: ['definition', 'validation', 'process', 'philosophy', 'industry', 'interview-faq'],
    required: true
  },
  
  // For definitions
  conceptName: { type: String },
  synonyms: [{ type: String }],
  
  // For validations
  validationRanges: {
    min: { type: Number },
    max: { type: Number },
    typical: { type: Number },
    unit: { type: String }
  },
  
  // Vector embeddings
  summaryVector: { type: [Number], index: true },
  contentVector: { type: [Number]},
  
  // Page context
  relevantPages: [{
    pageName: { type: String },
    pageId: { type: String },
    relevanceScore: { type: Number, min: 0, max: 10, default: 5 }
  }],
  
  // Knowledge graph
  relationships: [{
    relatedItem: { type: mongoose.Schema.Types.ObjectId, ref: 'KnowledgeItem' },
    relationshipType: { 
      type: String, 
      enum: ['prerequisite', 'similar', 'contrasts_with', 'part_of', 'example_of'] 
    }
  }],
  
  // Metadata
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
  tags: [{ type: String }]
});

// // vector indexes for MongoDB vector search
// KnowledgeItemSchema.index(
//   { summaryVector: "vector" }, 
//   { 
//     name: "summaryVectorIndex",
//     vectorOptions: { dimensions: 1536, similarity: "cosine" }
//   }
// );

// // vector index for the full contentVector
// KnowledgeItemSchema.index(
//   { contentVector: "vector" }, 
//   { 
//     name: "contentVectorIndex",
//     vectorOptions: { dimensions: 1536, similarity: "cosine" }
//   }
// );

// // This might need to be configured through Atlas UI if you're using MongoDB Atlas
// KnowledgeItemSchema.index(
//   { "chunks.chunkVector": "vector" }, 
//   { 
//     name: "chunkVectorIndex",
//     vectorOptions: { dimensions: 1536, similarity: "cosine" }
//   }
// );

// For chunks, we need a special approach since they're in an array
// MongoDB 7.0+ supports vectorSearch on array fields, but with some limitations
// This is slightly more complex and depends on your MongoDB version

// Pre-save middleware to update timestamps
KnowledgeItemSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});


module.exports = {
  KnowledgeItem: mongoose.model('KnowledgeItem', KnowledgeItemSchema),
}

