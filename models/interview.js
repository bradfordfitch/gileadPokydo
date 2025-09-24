const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const { Space, spaceSchema } = require("../models/project");

const opts = { toJSON: { virtuals: true } };

const interviewSpaceSchema = new Schema({
    referenceSpace: { type: Schema.Types.ObjectId, ref: 'Space', required: true },
    name: { type: String, required: true },
    sizeRequirements: {
        minSf: { type: Number },
        maxSf: { type: Number },
        minHc: { type: Number },
        maxHc: { type: Number }
    }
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
            "Technology & Software",
            "Legal",
            "Management Consulting",
            "Financial Services",
            "Accounting & Tax Services",
            "Healthcare & Life Sciences",
            "Creative & Media",
            "Manufacturing & Engineering",
            "Consumer Products",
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
    dataType: { type: String, enum: ['text', 'number', 'integer', 'percent', 'boolean', 'enum', 'object', 'arrayOfObjects'], required: true },
    enum: [{ type: String }],

    value: { type: Schema.Types.Mixed }, // Mixed type to allow for different data types
    confidence: { type: Number },
    minConfidence: { type: Number },

    min: { type: Number },
    max: { type: Number },
    evidence: [{ type: String }],
    conflicts: [{ type: String }],

    hasRag: { type: Boolean, default: false },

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

    hasPostCalculation: { type: Boolean, default: false },
    postCalculationId: { type: String, default: "" }

});



// Interview Schema
const interviewSchema = new Schema({
    // User
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },

    // Date Created
    dateCreated: { type: Date, default: Date.now },

    // Questions Asked
    questionsAsked: [questionSchema],

    // Current Question
    currentQuestion: questionSchema,

    // Potential Questions
    potentialQuestions: [questionSchema],

    // Data Points
    dataPoints: [dataPointSchema],

    // Observations array
    observations: [{ type: String }],

    chatHistory: [
        {
            messageType: { type: String, enum: ['user', 'ai'], required: true },
            message: { type: String, required: true },
        }
    ],

    interviewStatus: { type: String, enum: ['in_progress', 'completed', 'abandoned'], default: 'in_progress' }
})

module.exports = {
    Interview: mongoose.model("Interview", interviewSchema),
    Question: mongoose.model("Question", questionSchema),
    DataPoint: mongoose.model("DataPoint", dataPointSchema),
    InterviewSpace: mongoose.model("InterviewSpace", interviewSpaceSchema),
    Industry: mongoose.model("Industry", industrySchema)
};

// if (mongoose.models.Question) {
//     delete mongoose.models.Question;
// }

// module.exports = {
//     Interview: mongoose.models.Interview || mongoose.model("Interview", interviewSchema),
//     Question: mongoose.models.Question || mongoose.model("Question", questionSchema),  
//     DataPoint: mongoose.models.DataPoint || mongoose.model("DataPoint", dataPointSchema)
// };