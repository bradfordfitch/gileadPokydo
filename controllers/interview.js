    const { Question, DataPoint, Interview } = require('../models/interview');
    const openAIController = require("./chatGPT")

    const prompts = require('../utils/prompts');

    // Controller function to handle question display order adjustments
    async function adjustQuestionDisplayOrder(questionId, newDisplayOrder, isUpdate = false) {
        try {
            let currentDisplayOrder = null;
            
            // If this is an update, get the current display order
            if (isUpdate && questionId) {
                const currentQuestion = await Question.findById(questionId);
                if (currentQuestion) {
                    currentDisplayOrder = currentQuestion.displayOrder;
                }
            }
            
            // If the display order hasn't changed, no adjustment needed
            if (isUpdate && currentDisplayOrder === newDisplayOrder) {
                return;
            }
            
            // Start a transaction-like operation
            if (isUpdate) {
                // UPDATE scenario: Moving an existing question
                if (newDisplayOrder > currentDisplayOrder) {
                    // Moving down: shift items between current+1 and new position down by 1
                    await Question.updateMany(
                        {
                            _id: { $ne: questionId },
                            displayOrder: { $gt: currentDisplayOrder, $lte: newDisplayOrder }
                        },
                        { $inc: { displayOrder: -1 } }
                    );
                } else {
                    // Moving up: shift items between new position and current-1 up by 1
                    await Question.updateMany(
                        {
                            _id: { $ne: questionId },
                            displayOrder: { $gte: newDisplayOrder, $lt: currentDisplayOrder }
                        },
                        { $inc: { displayOrder: 1 } }
                    );
                }
            } else {
                // CREATE scenario: Inserting a new question
                // Shift all questions at or after the new position up by 1
                await Question.updateMany(
                    {
                        displayOrder: { $gte: newDisplayOrder }
                    },
                    { $inc: { displayOrder: 1 } }
                );
            }
            
            console.log(`Display order adjusted successfully for ${isUpdate ? 'update' : 'create'} operation`);
        } catch (error) {
            console.error('Error adjusting question display order:', error);
            throw error;
        }
    }

    // Helper function to get the next available display order (for new questions with default order)
    async function getNextDisplayOrder() {
        try {
            const lastQuestion = await Question.findOne().sort({ displayOrder: -1 });
            return lastQuestion ? lastQuestion.displayOrder + 1 : 0;
        } catch (error) {
            console.error('Error getting next display order:', error);
            return 0;
        }
    }

async function acknowledge(message) {

    let prompt = prompts['interview-acknowledgment'].replace('${userResponse}', message);

    console.time('acknowledgement');
    
    // Set streaming to false for simple implementation
    const acknowledgment = await openAIController.makeCompletion(
        [{role: "system", content: prompt}], 
        null, 
        "gpt-4.1-nano-2025-04-14"
    );

    console.timeEnd('acknowledgement');
    console.log(acknowledgment)
    return acknowledgment; // This is now a string, not a stream
}



async function classifyResponse(userResponse, currentQuestion) {
    // Prepare the prompt
    let prompt = prompts['interview-decipher-responseType']
        .replace('${userResponse}', userResponse)
        .replace('${currentQuestion}', currentQuestion);

    // Define response format for classification
    const responseFormat = {
        type: "json_schema",
        json_schema: {
            name: "response_classification",
            strict: true,
            schema: {
                type: "object",
                properties: {
                    attemptingToAnswer: {
                        type: "boolean",
                        description: "True if the user is trying to answer the question (even partially or uncertainly)"
                    },
                    isOffTopic: {
                        type: "boolean",
                        description: "True if the response is completely unrelated to workplace strategy or the interview"
                    }
                },
                required: ["attemptingToAnswer", "isOffTopic"],
                additionalProperties: false
            }
        }
    };

    try {
        const result = await openAIController.makeCompletion(
            [{role: "system", content: prompt}],
            responseFormat,
            "gpt-4o-mini-2024-07-18"
        );

        return JSON.parse(result);
    } catch (error) {
        console.error("Error classifying response:", error);
        // Return safe defaults on error
        return {
            attemptingToAnswer: false,
            isOffTopic: false
        };
    }
}

async function detectComponents(userResponse) {
    // Prepare the prompt
    let prompt = prompts['interview-decipher-components']
        .replace('${userResponse}', userResponse);

    // Define response format for component detection
    const responseFormat = {
        type: "json_schema",
        json_schema: {
            name: "component_detection",
            strict: true,
            schema: {
                type: "object",
                properties: {
                    components: {
                        type: "array",
                        description: "Array of extracted components from user's response",
                        items: {
                            type: "object",
                            properties: {
                                type: {
                                    type: "string",
                                    enum: [
                                        "questionAboutQuestion",
                                        "definitionRequest",
                                        "questionAboutIndustry",
                                        "processQuestion",
                                        "misc"
                                    ],
                                    description: "Type of component identified"
                                },
                                detail: {
                                    type: "string",
                                    description: "Specific content or question extracted"
                                },
                                searchTerms: {
                                    type: "array",
                                    description: "Keywords for keyword search (empty array if not applicable)",
                                    items: {
                                        type: "string"
                                    }
                                },
                                semanticQuery: {
                                    type: "string",
                                    description: "Natural language query for vector search (empty string if not applicable)"
                                }
                            },
                            required: ["type", "detail", "searchTerms", "semanticQuery"], // ALL fields required in strict mode
                            additionalProperties: false
                        }
                    }
                },
                required: ["components"],
                additionalProperties: false
            }
        }
    };

    try {
        const result = await openAIController.makeCompletion(
            [{role: "system", content: prompt}],
            responseFormat,
            "gpt-4o-mini-2024-07-18"
        );

        // gpt-5-mini-2025-08-07
        // gpt-4o-mini-2024-07-18
        return JSON.parse(result);
    } catch (error) {
        console.error("Error detecting components:", error);
        // Return empty components on error
        return {
            components: []
        };
    }
}

// Main decipher function that runs both in parallel
async function decipher(userResponse, currentQuestion) {
    console.time('Layer 2 - Classification & Components');
    
    try {
        // Run both classifications in parallel
        const [classification, componentDetection] = await Promise.all([
            classifyResponse(userResponse, currentQuestion),
            detectComponents(userResponse)
        ]);

        console.timeEnd('Layer 2 - Classification & Components');

        // Combine results
        return {
            classification,
            components: componentDetection.components,
            hasComponents: componentDetection.components.length > 0
        };
    } catch (error) {
        console.error("Error in decipher:", error);
        throw error;
    }
}

async function extract(userResponse, currentQuestion) {
    try {
        // Build past responses string
        const pastResponses =
        currentQuestion.responses && currentQuestion.responses.length > 0
            ? `Past Responses: ${currentQuestion.responses.map(r => r.responseText).join('; ')}`
            : '';

        // Build required data points list
        const requiredDataPoints = (currentQuestion.dataPoints || [])
        .filter(dp => dp.isRequired)
        .map(dp =>
            `- ${dp.dataPoint.name}: ${dp.dataPoint.description} (Type: ${dp.dataPoint.dataType}${
            dp.dataPoint.enum ? `, Options: ${dp.dataPoint.enum.join(', ')}` : ''
            }${
            dp.dataPoint.min !== undefined || dp.dataPoint.max !== undefined
                ? `, Range: ${dp.dataPoint.min ?? 'min'}-${dp.dataPoint.max ?? 'max'}`
                : ''
            })`
        )
        .join('\n');

        // Build optional data points list
        const optionalDataPoints = (currentQuestion.dataPoints || [])
        .filter(dp => !dp.isRequired)
        .map(dp =>
            `- ${dp.dataPoint.name}: ${dp.dataPoint.description} (Type: ${dp.dataPoint.dataType}${
            dp.dataPoint.enum ? `, Options: ${dp.dataPoint.enum.join(', ')}` : ''
            }${
            dp.dataPoint.min !== undefined || dp.dataPoint.max !== undefined
                ? `, Range: ${dp.dataPoint.min ?? 'min'}-${dp.dataPoint.max ?? 'max'}`
                : ''
            })`
        )
        .join('\n');

        // Specialty prompt (optional)
        const specialtyPrompt = currentQuestion.specialtyPrompt
        ? `\nSPECIAL EXTRACTION GUIDANCE:\n${currentQuestion.specialtyPrompt}\n`
        : '';

        // Now replace placeholders in the template
        let prompt = prompts['interview-dataPointExtraction']
        .replace('${questionText}', currentQuestion.questionText || '')
        .replace('${pastResponses}', pastResponses)
        .replace('${userResponse}', userResponse || '')
        .replace('${requiredDataPoints}', requiredDataPoints)
        .replace('${optionalDataPoints}', optionalDataPoints)
        .replace('${specialtyPrompt}', specialtyPrompt);

        // console.log("*************")
        // console.log("Extraction Prompt:", prompt);
        // console.log("*************")

        const responseFormat = {
            type: "json_schema",
            json_schema: {
                name: "data_point_extraction",
                strict: true,
                schema: {
                    type: "object",
                    properties: {
                        dataPoints: {
                            type: "array",
                            description: "Array of extracted data points from the user's response.",
                            items: {
                                type: "object",
                                properties: {
                                    key: {
                                        type: "string",
                                        description: "The name of the data point being extracted."
                                    },
                                    value: {
                                        // This field can be one of several types
                                        type: ["string", "number", "boolean", "array"],
                                        description: "The extracted value.",
                                        // This 'items' rule applies ONLY if the value is an array
                                        items: {
                                            type: "string"
                                        }
                                    },
                                    confidence: {
                                        type: "number",
                                        minimum: 0,
                                        maximum: 1,
                                        description: "Decimal confidence score between 0 and 1."
                                    }
                                },
                                // Now, we can list all properties as required, satisfying the API
                                required: ["key", "value", "confidence"],
                                additionalProperties: false
                            }
                        },
                        observations: {
                            type: "array",
                            description: "Contextual information that is relevant but not a direct data point answer.",
                            items: {
                                type: "string"
                            }
                        }
                    },
                    required: ["dataPoints", "observations"],
                    additionalProperties: false
                }
            }
        };





        const response = await openAIController.makeCompletion(
            [{role: "user", content: prompt}],
            responseFormat,
            "gpt-4.1-2025-04-14"
        );

        return JSON.parse(response);
    } catch (error) {
        console.error("Error in extract:", error);
        throw error;
    }
}



async function processDataPoints(rawDataPoints, questionDataPoints) {   
    const results = {
        passed: [],
        failed: []
    };
    
    // Process each raw data point
    for (const rawDP of rawDataPoints) {
        console.log("Processing raw data point:", rawDP);

        // Find the corresponding question data point by name
        const questionDPWrapper = questionDataPoints.find(qdp => qdp.dataPoint.name === rawDP.key);
        
        if (!questionDPWrapper) {
            results.failed.push({
                key: rawDP.key,
                value: rawDP.value,
                confidence: rawDP.confidence,
                reason: `No matching data point definition found for key: ${rawDP.key}`
            });
            continue;
        }
        
        const dataPointDef = questionDPWrapper.dataPoint;
        let isValid = true;
        let errorMessages = [];
        
        // 1. Validate data type
        const dataTypeValidation = validateDataType(rawDP.value, dataPointDef.dataType, dataPointDef.enum);
        if (!dataTypeValidation.isValid) {
            isValid = false;
            errorMessages.push(dataTypeValidation.error);
        }
        
        // 2. Validate min/max for numeric types (only if data type is valid)
        if (dataTypeValidation.isValid && ['number', 'integer', 'percent'].includes(dataPointDef.dataType)) {
            const rangeValidation = validateRange(rawDP.value, dataPointDef.min, dataPointDef.max);
            if (!rangeValidation.isValid) {
                isValid = false;
                errorMessages.push(rangeValidation.error);
            }
        }
        
        // 3. Validate confidence score
        const confidenceValidation = validateConfidence(rawDP.confidence, dataPointDef.minConfidence);
        if (!confidenceValidation.isValid) {
            isValid = false;
            errorMessages.push(confidenceValidation.error);
        }
        
        // 4. Update or record failure
        if (isValid) {
            console.log(`${rawDP.key} is valid. Saving...`);
            // Update the questionDataPoint in place
            dataPointDef.value = rawDP.value;
            dataPointDef.confidence = rawDP.confidence;
            
            // Set isAnswered if confidence meets threshold
            const minConfidenceThreshold = dataPointDef.minConfidence || 0;
            if (rawDP.confidence >= minConfidenceThreshold) {
                dataPointDef.isAnswered = true;
            } else {
                console.log(`${rawDP.key} didn't hit ${minConfidenceThreshold} threshold`);
            }
            
            results.passed.push({
                key: rawDP.key,
                value: rawDP.value,
                confidence: rawDP.confidence,
                isAnswered: dataPointDef.isAnswered
            });
        } else {
            results.failed.push({
                key: rawDP.key,
                value: rawDP.value,
                confidence: rawDP.confidence,
                reason: errorMessages.join('; ')
            });
        }
    }
    
    return results;
}

// Helper function to validate data types
function validateDataType(value, dataType, enumValues) {
    switch (dataType) {
        case 'text':
            if (typeof value !== 'string') {
                return { isValid: false, error: `Expected text/string, got ${typeof value}` };
            }
            break;
            
        case 'number':
            if (typeof value !== 'number' || isNaN(value)) {
                return { isValid: false, error: `Expected number, got ${typeof value}` };
            }
            break;
            
        case 'integer':
            if (typeof value !== 'number' || isNaN(value) || !Number.isInteger(value)) {
                return { isValid: false, error: `Expected integer, got ${typeof value}${!Number.isInteger(value) ? ' (not a whole number)' : ''}` };
            }
            break;
            
        case 'percent':
            if (typeof value !== 'number' || isNaN(value)) {
                return { isValid: false, error: `Expected number for percent, got ${typeof value}` };
            }
            // Note: You might want to add additional percent validation (0-100 or 0-1)
            break;
            
        case 'boolean':
            if (typeof value !== 'boolean') {
                return { isValid: false, error: `Expected boolean, got ${typeof value}` };
            }
            break;
            
        case 'enum':
            if (typeof value !== 'string') {
                return { isValid: false, error: `Expected string for enum, got ${typeof value}` };
            }
            if (!enumValues || !Array.isArray(enumValues) || enumValues.length === 0) {
                return { isValid: false, error: `No enum values defined for validation` };
            }
            if (!enumValues.includes(value)) {
                return { isValid: false, error: `Expected one of [${enumValues.join(', ')}], got "${value}"` };
            }
            break;
            
        case 'object':
            if (typeof value !== 'object' || value === null || Array.isArray(value)) {
                return { isValid: false, error: `Expected object, got ${Array.isArray(value) ? 'array' : typeof value}` };
            }
            break;
            
        case 'arrayOfObjects':
            if (!Array.isArray(value)) {
                return { isValid: false, error: `Expected array, got ${typeof value}` };
            }
            if (!value.every(item => typeof item === 'object' && item !== null && !Array.isArray(item))) {
                return { isValid: false, error: `Expected array of objects, but contains non-object elements` };
            }
            break;
            
        default:
            return { isValid: false, error: `Unknown data type: ${dataType}` };
    }
    
    return { isValid: true };
}

// Helper function to validate numeric ranges
function validateRange(value, min, max) {
    if (min !== undefined && min !== null && value < min) {
        return { isValid: false, error: `Value ${value} is below minimum ${min}` };
    }
    if (max !== undefined && max !== null && value > max) {
        return { isValid: false, error: `Value ${value} is above maximum ${max}` };
    }
    return { isValid: true };
}

// Helper function to validate confidence scores
function validateConfidence(confidence, minConfidence) {
    // Check if confidence is a valid number
    if (typeof confidence !== 'number' || isNaN(confidence)) {
        return { isValid: false, error: `Confidence must be a number, got ${typeof confidence}` };
    }
    
    // Check if confidence is between 0 and 1 (inclusive)
    if (confidence < 0 || confidence > 1) {
        return { isValid: false, error: `Confidence must be between 0 and 1 (inclusive), got ${confidence}` };
    }
    
    // Check if confidence meets minimum threshold
    // if (minConfidence !== undefined && minConfidence !== null && confidence < minConfidence) {
    //     return { isValid: false, error: `Confidence ${confidence} is below required minimum ${minConfidence}` };
    // }
    
    return { isValid: true };
}

async function processExtraction(extraction, chatId) {
    const chat = await Interview.findById(chatId);
    
    if (!chat) {
        return res.status(404).send('Chat not found');
    }

    const questionDataPoints = chat.currentQuestion.dataPoints;

    const { dataPoints, observations } = extraction;

    // Process Data Points
    const results = await processDataPoints(dataPoints, questionDataPoints);

    console.log("********************")
    console.log("Results:", results);

    // Try multiple markModified approaches
    chat.markModified('currentQuestion.dataPoints');
    chat.markModified('currentQuestion');
    
    // Debug: Check if Mongoose thinks document is modified
    console.log("Is modified?", chat.isModified());
    console.log("Modified paths:", chat.modifiedPaths());

    // Add Observations
    chat.observations.push(...observations);

    await chat.save();

    // Check if question is answered

        // If answered, next question

        // If not answer, ask follow-up

    // Update Chat History, Get Next Question
}

module.exports = {
    adjustQuestionDisplayOrder,
    getNextDisplayOrder,
    acknowledge,
    decipher,
    extract,
    processExtraction
};