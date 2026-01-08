const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const { Space, spaceSchema } = require("../models/project");

const opts = { toJSON: { virtuals: true } };

const interviewSpaceSchema = new Schema({
    referenceSpace: { type: Schema.Types.ObjectId, ref: 'Space', required: true },
    name: { type: String, required: true },
    sizeRequirements: {
        minSf: { type: Number, default: -Infinity },
        maxSf: { type: Number, default: Infinity },
        minHc: { type: Number, default: -Infinity },
        maxHc: { type: Number, default: Infinity }
    },
    composition: { type: Number, default: 0 }
}, opts)

interviewSpaceSchema.virtual("hasSizeRequirement").get(function () {
    return (
        (this.sizeRequirements?.minSf != null && this.sizeRequirements.minSf !== undefined) ||
        (this.sizeRequirements?.maxSf != null && this.sizeRequirements.maxSf !== undefined) ||
        (this.sizeRequirements?.minHc != null && this.sizeRequirements.minHc !== undefined) ||
        (this.sizeRequirements?.maxHc != null && this.sizeRequirements.maxHc !== undefined)
    );
});

const industrySchema = new Schema({
    name: { 
        type: String, 
        required: true, 
        enum:  [
            "Legal",
            "Accounting & Tax Services",
            "Management Consulting",
            "Design Services",
            "Engineering Consulting",
            "Financial Services",
            "Financial Services - Trading & Investment",
            "Technology - Software",
            "Technology - Hardware & R&D",
            "Healthcare & Life Sciences",
            "Manufacturing & Industrial",
            "Construction & Trades",
            "Consumer Products - Food & Beverage",
            "Consumer Products - Retail & Goods",
            "Marketing & Advertising",
            "Media Production",
            "Real Estate",
            "Government & Public Sector",
            "Energy & Utilities",
            "General Corporate"
        ]
    },
    forSureSpaces: [interviewSpaceSchema],
    conditionalSpaces: [interviewSpaceSchema],
    workstationOptions: [spaceSchema],
    officeOptions: [spaceSchema]
})

// Work Style Schema
const workStyleSchema = new Schema({
    name: {
        type: String,
        required: true,
        enum: [
            "Innovation Lab",
            "Client-Centric Professional", 
            "Collaboration Hub",
            "Deep Work Haven",
            "Hybrid-First Modern",
            "Traditional Hierarchy"
        ]
    },

    description: { type: String },
    
    // Basic Configuration
    internalMobility: { type: Boolean, required: true }, // true = high mobility, false = low mobility
    
    percentAssigned: { type: Number, required: true }, // 0-100
    
    // Individual Seats Configuration
    // individualSeatsEnclosed: {
    //     assigned: { type: Number, required: true }, // percentage of assigned seats that are offices
    //     shared: { type: Number } // percentage of shared seats that are offices
    // },
    
    // // Alternative individual seats config for non-mobile users
    // individualSeatsEnclosedNonMobile: {
    //     assigned: { type: Number },
    //     shared: { type: Number }
    // },
    sharedPercentEnclosed: { type: Number, required: true, default: 0 }, // percentage of shared seats that are enclosed spaces
    focusMix: { 
        type: String, 
        required: true, 
        enum: [
            'traditional', 
            'innovative'
        ] 
    }, // low, medium, high focus work mix
    
    // Workpoint Coverage
    workpointCoverage: {
        individual: { type: Number, required: true },
        collab: { type: Number, required: true },
        focus: { type: Number } // optional since not all styles have it
    },
    
    // Alternative workpoint coverage for non-mobile users
    workpointCoverageNonMobile: {
        individual: { type: Number },
        collab: { type: Number },
        focus: { type: Number }
    },
    
    // Spaces to Add
    spacesToAdd: [interviewSpaceSchema],
    conditionalSpaces: [interviewSpaceSchema],

    // Open Collaboration Configuration
    includeOpenCollab: { type: Boolean, required: true },
    openCollabPercentage: { type: Number }, // 0-100
    // openCollabSpaces: [interviewSpaceSchema],
    
    // Follow-up Questions
    followUpQuestions: [{ type: String }]
});

const responseSchema = new Schema({
  messageType: { type: String, enum: ['user', 'ai'] },
  message: { type: String },
});

// Data Point Schema
const dataPointSchema = new Schema({
    name: { type: String, required: true },
    cleanName: { type: String, required: true }, 
    description: { type: String, required: true },
    extractionInstructions: { type: String, default: "" },
    dataType: { type: String, enum: ['text', 'number', 'integer', 'percent', 'boolean', 'enum', 'object', 'arrayOfObjects', 'date'], required: true },
    enum: [{ type: String }],

    value: { type: Schema.Types.Mixed }, // Mixed type to allow for different data types
    confidence: { type: Number },
    minConfidence: { type: Number },
    mustBeTrueToContinue: { type: Boolean, default: false },

    min: { type: Number },
    max: { type: Number },
    evidence: [{ type: String }],
    conflicts: [{ type: String }],

    hasPostCalculation: { type: Boolean, default: false },
    postCalculationId: { type: String, default: "" },

    isAnswered: { type: Boolean, default: false }
})

const displayLogicSchema = new Schema({
    dataPoint: dataPointSchema, // Reference to a data point that this logic is based on
    conditionType: { type: String, enum: ['equals', 'doesNotEqual', 'greaterThan', 'lessThan', 'contains', 'missing'], required: true }, // Type of condition to check
    conditionValue: { type: String }, // Value to compare against the data point    
})

const displayLogicGroupSchema = new Schema({
    conditions: [displayLogicSchema],
    operator: { type: String, enum: ['and', 'or'], default: 'and' }
});

// Question Schema
const questionSchema = new Schema({
    displayOrder: { 
        type: Number, 
        required: true,
        default: 0 
    },
    questionText: {
        type: String,
        required: true
    },
    shortQuestionText: {
        type: String,
        required: false
    },
    parentQuestion: {
        type: Schema.Types.ObjectId,
        ref: 'Question',
        default: null
    },
    phase: { type: Number, default: 1 },
    dataPoints: [
        {
            dataPointName: { type: String },
            isRequired: { type: Boolean, default: false }
        }
    ],

    hasLayeredExtraction: { type: Boolean, default: false },

    extractionLayers: [{
        layerNumber: { type: Number, required: true }, // 1, 2, 3
        branchId: { type: String }, // "peak-branch", "segmentation-branch", etc.
        description: { type: String }, // "Peak-specific data points"
        
        // Data points to extract in this layer
        dataPoints: [{
            dataPointName: { type: String },
            isRequired: { type: Boolean, default: false }
        }],
        
        // Conditions for when this layer should execute
        layerConditions: [{
            dependentDataPoint: { type: String }, // "showUpCalculationMethod"
            conditionType: { type: String, enum: ['equals', 'doesNotEqual', 'contains'] },
            conditionValue: { type: String }, // "peak"
            sourceLayer: { type: Number } // Which layer this dependency comes from
        }],
        
        // Logical operator for multiple conditions
        conditionOperator: { type: String, enum: ['and', 'or'], default: 'and' }
    }],

    specialtyPrompt: { type: String },
    whyWeAsk: { type: String },
    shortWhyWeAsk: { type: String },
    helpIfUserIsStuck: { type: String },
    howThisIsUsed: { type: String }, // How this response is used in the interview

    // Display Logic
    // displayLogic: {
    //     conditionalType: { type: String, enum: ['and', 'or'], default: 'and' }, // Type of logical condition
    //     conditions: [displayLogicSchema]
    // },

    displayLogic: {
        operator: { type: String, enum: ['and', 'or'], default: 'and' }, // Top-level operator
        groups: [displayLogicGroupSchema] // Each group has its own operator
    },  

    status: { 
        type: String, 
        enum: ['answered', 'inQueue', 'notInQueue'], 
        default: 'inQueue' 
    },

    // Tracking Fields
    responses: [responseSchema],
    lastUserResponse: responseSchema,
    hasMultipleUserResponses: { type: Boolean, default: false },

    // On the fence about needing
    questionSummary: { type: String },
    implicationsSummary: { type: String },
    observationsSummary: { type: String },

    hasRag: { type: Boolean, default: false },
    ragValue: { type: String, default: "" },
    ragTwoValue: { type: String, default: "" },

    hasPreCalculation: { type: Boolean, default: false },
    preCalculationId: { type: String, default: "" },

    hasPostCalculation: { type: Boolean, default: false },
    postCalculationId: { type: String, default: "" },

    hasSpecialInput: { type: Boolean, default: false },
    specialInputType: { type: String, default: "" },
    specialInputData: { type: Schema.Types.Mixed },

    // Snapshot of data point changes made when answering this question (for go-back feature)
    dataPointSnapshot: [{
        dataPointName: { type: String, required: true },
        valueBefore: { type: Schema.Types.Mixed },
        valueAfter: { type: Schema.Types.Mixed },
        confidenceBefore: { type: Number },
        confidenceAfter: { type: Number },
        isAnsweredBefore: { type: Boolean },
        isAnsweredAfter: { type: Boolean }
    }],

    // Escape Condition - triggered after 3 follow-up attempts when user can't answer
    escapeCondition: {
        type: {
            type: String,
            enum: ['route', 'fallback', 'goBack'],
        },
        // For type: "route" or "goBack" - target question to jump to
        // route: jumps forward to a question in potentialQuestions
        // goBack: jumps backward to a question in questionsAsked (reverts data points)
        questionId: { type: Schema.Types.ObjectId, ref: 'Question' },
        setsDataPoints: [{
            name: { type: String },
            value: { type: Schema.Types.Mixed },
            confidence: { type: Number, default: 50 }
        }],
        // For type: "fallback" - apply default values and continue
        fallbackValues: [{
            name: { type: String },
            value: { type: Schema.Types.Mixed },
            confidence: { type: Number, default: 50 }
        }],
        fallbackExplanation: { type: String }
    },

    // Track user message count for escape condition triggering (counts ALL messages, not just follow-ups)
    userMessageCount: { type: Number, default: 0 }
});



// Interview Schema
const interviewSchema = new Schema({
    name: {
        type: String,
        required: true,
        default: function() {
            // Use dateCreated if available (for existing docs), otherwise use creation time
            const date = this.dateCreated || new Date();
            return `Workplace Interview (${date.toLocaleDateString('en-US', {
                month: '2-digit',
                day: '2-digit',
                year: '2-digit'
            })})`;
        }
    },
    description: { type: String, default: "" },

    // User Management
    creator: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    users: [
        {
        type: Schema.Types.ObjectId,
        ref: "User"
        }
    ],

    currentUserId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        default: null
    },

    dueDate: {
          type: Date,
          default: null
    },

    // Date Created
    dateCreated: { type: Date, default: Date.now },

    // Last Activity
    lastActivity: { type: Date, default: Date.now },

    // Date when first program was generated (completion timestamp)
    dateCompleted: { type: Date },

    // Questions Asked
    questionsAsked: [questionSchema],

    // Current Question
    currentQuestion: questionSchema,

    // Potential Questions
    potentialQuestions: [questionSchema],

    // Data Points
    dataPoints: [dataPointSchema],

    industry: industrySchema,

    workStyle: workStyleSchema,

    // Conditional Spaces Identified by Observations
    spaceLibrary: [spaceSchema],

    // Observations array
    observations: [{ type: String }],

    chatHistory: [
        {
            messageType: { type: String, enum: ['user', 'ai'], required: true },
            message: { type: String, required: true },
            questionId: { type: Schema.Types.ObjectId } // Optional - for linking AI messages to questions
        }
    ],

    interviewStatus: { type: String, enum: ['in_progress', 'completed', 'abandoned'], default: 'in_progress' },

    // Project reference - links to the project created from this interview
    project: { type: Schema.Types.ObjectId, ref: 'Project' }
})

const workpointCoverageSet = new Schema({
    inOfficePolicy: { type: String, required: true, enum: ['traditional', 'lightHybrid', 'virtualFirst'] },
    internalMobility: { type: String, required: true, enum: ['none', 'medium', 'high'] },
    coverage: {
        individual: { type: Number, required: true, default: 0 },
        collab: { type: Number, required: true, default: 0 },
        focus: { type: Number, required: true, default: 0 }
    }
})

const focusMix = new Schema({
    name: { 
        type: String, 
        required: true, 
        enum: [
            'traditional', 
            'innovative'
        ] 
    },
    spaces: [spaceSchema]
})

const starterSpaces = new Schema({
    unitOfMeasurement: { type: String, required: true, enum: ['Square Feet', 'Square Meters'], default: 'Square Feet' },
    spaces: [spaceSchema]
})

// Chat History Snapshot Schema
const chatHistorySnapshotSchema = new Schema({
    chatHistory: [
        {
            messageType: { type: String, enum: ['user', 'ai'], required: true },
            message: { type: String, required: true }
        }
    ],
    snapshotDate: { type: Date, default: Date.now }
})

// Feedback Schema
const feedbackSchema = new Schema({
    interview: { type: Schema.Types.ObjectId, ref: 'Interview', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    feedbackType: { type: String, enum: ['positive', 'negative'], required: true },
    aiMessage: { type: String, required: true },
    feedbackText: { type: String, default: '' },
    allowFullChatAccess: { type: Boolean, default: false },
    chatHistorySnapshot: { type: Schema.Types.ObjectId, ref: 'ChatHistorySnapshot' },
    reviewed: { type: Boolean, default: false },
    dateCreated: { type: Date, default: Date.now }
})

module.exports = {
    Interview: mongoose.model("Interview", interviewSchema),
    Question: mongoose.model("Question", questionSchema),
    DataPoint: mongoose.model("DataPoint", dataPointSchema),
    InterviewSpace: mongoose.model("InterviewSpace", interviewSpaceSchema),
    Industry: mongoose.model("Industry", industrySchema),
    WorkStyle: mongoose.model("WorkStyle", workStyleSchema),
    WorkpointCoverageSet: mongoose.model("WorkpointCoverageSet", workpointCoverageSet),
    FocusMix: mongoose.model("FocusMix", focusMix),
    StarterSpaces: mongoose.model("StarterSpaces", starterSpaces),
    ChatHistorySnapshot: mongoose.model("ChatHistorySnapshot", chatHistorySnapshotSchema),
    Feedback: mongoose.model("Feedback", feedbackSchema)
};

// if (mongoose.models.Question) {
//     delete mongoose.models.Question;
// }

// module.exports = {
//     Interview: mongoose.models.Interview || mongoose.model("Interview", interviewSchema),
//     Question: mongoose.models.Question || mongoose.model("Question", questionSchema),  
//     DataPoint: mongoose.models.DataPoint || mongoose.model("DataPoint", dataPointSchema)
// };