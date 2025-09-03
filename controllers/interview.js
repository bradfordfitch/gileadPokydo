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
        "gpt-4o-mini-2024-07-18"
    );

    console.timeEnd('acknowledgement');
    // console.log(acknowledgment)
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

function retrieveQuestionDataPoints(question, interview) {

    const questionDataPoints = question.dataPoints || [];
    const interviewDataPoints = interview.dataPoints || [];

    let requiredDataPoints = [];
    let optionalDataPoints = [];

    questionDataPoints.forEach(dp => {
        const fullDataPoint = interviewDataPoints.find(idp => idp.name === dp.dataPointName);
        
        if (!fullDataPoint) {
            console.warn(`DataPoint ${dp.dataPointName} not found in interview.dataPoints`);
            return; // Skip this dataPoint
        }
        
        if (dp.isRequired) {
            requiredDataPoints.push(fullDataPoint);
        } else {
            optionalDataPoints.push(fullDataPoint);
        }
    });

    return { requiredDataPoints, optionalDataPoints };
}

function buildResponseSchema(requiredDataPoints, optionalDataPoints) {
    const allDataPoints = [...(requiredDataPoints || []), ...(optionalDataPoints || [])];
    
    // Build the value schema based on data points present
    const valueSchema = {
        description: "The extracted value."
    };
    
    // Check if we have any arrayOfObjects data points (specifically departments for now)
    const hasArrayOfObjects = allDataPoints.some(dp => dp.dataType === 'arrayOfObjects');
    
    if (hasArrayOfObjects) {
        // Use anyOf to allow different value types including complex objects
        valueSchema.anyOf = [
            {
                type: "string"
            },
            {
                type: "number"
            },
            {
                type: "boolean"
            },
            {
                type: "array",
                items: {
                    type: "string"
                }
            },
            {
                type: "object"
            },
            // Add specific schema for departments arrayOfObjects
            {
                type: "array",
                items: {
                    type: "object",
                    properties: {
                        name: { 
                            type: "string",
                            description: "Department, role, or group name"
                        },
                        currentHeadcount: { 
                            type: "number",
                            description: "Current number of people in this group"
                        },
                        useDefault: { 
                            type: "boolean",
                            description: "Whether this group has special space needs different from standard assumptions"
                        },
                        role: { 
                            type: ["string", "null"],
                            description: "Specific role or level within department (useful for clarity)"
                        },
                        growth: {
                            type: ["object", "null"],
                            properties: {
                                typeOfGrowth: {
                                    type: "string",
                                    enum: ["Straight-Line", "Compounding", "Manual", "No Growth"],
                                    description: "Type of growth calculation"
                                },
                                growthRate: {
                                    type: "number",
                                    description: "Growth rate as percentage or absolute number"
                                }
                            },
                            required: ["typeOfGrowth", "growthRate"],
                            additionalProperties: false,
                            description: "Growth planning information"
                        },
                        percentAssigned: {
                            type: ["number", "null"],
                            minimum: 0,
                            maximum: 100,
                            description: "Only if useDefault=false, percentage needing assigned seats"
                        },
                        assignedPercentEnclosed: {
                            type: ["number", "null"],
                            minimum: 0,
                            maximum: 100,
                            description: "Only if useDefault=false, percentage of assigned seats that are offices"
                        },
                        sharedPercentEnclosed: {
                            type: ["number", "null"],
                            minimum: 0,
                            maximum: 100,
                            description: "Only if useDefault=false, percentage of shared seats that are offices"
                        }
                    },
                    required: ["name", "currentHeadcount", "useDefault", "role", "growth", "percentAssigned", "assignedPercentEnclosed", "sharedPercentEnclosed"],
                    additionalProperties: false
                }
            }
        ];
    } else {
        // Use the original simpler schema if no complex objects
        valueSchema.type = ["string", "number", "boolean", "array", "object"];
        valueSchema.items = {
            type: "string"
        };
    }

    return {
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
                                value: valueSchema,
                                confidence: {
                                    type: "number",
                                    minimum: 0,
                                    maximum: 1,
                                    description: "Decimal confidence score between 0 and 1."
                                }
                            },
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
}

async function extract(userResponse, chat) {
    try {
        const currentQuestion = chat.currentQuestion
        
        // Build past responses string
        const pastResponses =
        currentQuestion.responses && currentQuestion.responses.length > 0
            ? `Past Responses: ${currentQuestion.responses.map(r => r.responseText).join('; ')}`
            : '';

        const { requiredDataPoints, optionalDataPoints } = retrieveQuestionDataPoints(currentQuestion, chat);

        // Build required data points list
        const requiredDPs = requiredDataPoints || []
        .map(dp =>
            `- ${dp.name}: ${dp.description} (Type: ${dp.dataType}${
            dp.enum ? `, Options: ${dp.enum.join(', ')}` : ''
            }${
            dp.min !== undefined || dp.max !== undefined
                ? `, Range: ${dp.min ?? 'min'}-${dp.max ?? 'max'}`
                : ''
            })`
        )
        .join('\n');

        // Build optional data points list
        const optionalDPs = optionalDataPoints || []
        .map(dp =>
            `- ${dp.name}: ${dp.description} (Type: ${dp.dataType}${
            dp.enum ? `, Options: ${dp.enum.join(', ')}` : ''
            }${
            dp.min !== undefined || dp.max !== undefined
                ? `, Range: ${dp.min ?? 'min'}-${dp.max ?? 'max'}`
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
        .replace('${requiredDataPoints}', requiredDPs)
        .replace('${optionalDataPoints}', optionalDPs)
        .replace('${specialtyPrompt}', specialtyPrompt);

        console.log("*************")
        console.log("Extraction Prompt:", prompt);
        console.log("*************")

        // Build response format based on required and optional data points
        const responseFormat = buildResponseSchema(requiredDataPoints, optionalDataPoints);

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
    console.log("Question Data Points:", JSON.stringify(questionDataPoints, null, 2));
    console.log("*************")
    console.log("Raw Data Points:", JSON.stringify(rawDataPoints, null, 2));    

    const results = {
        passed: [],
        failed: []
    };
    
    // Process each raw data point
    for (const rawDP of rawDataPoints) {
        console.log("Processing raw data point:", rawDP);

        // Find the corresponding question data point by name
        const dataPointDef = questionDataPoints.find(qdp => qdp.name === rawDP.key);
        
        if (!dataPointDef) {
            results.failed.push({
                key: rawDP.key,
                value: rawDP.value,
                confidence: rawDP.confidence,
                reason: `No matching data point definition found for key: ${rawDP.key}`
            });
            continue;
        }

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
        const confidenceValidation = validateConfidence(rawDP.confidence);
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
                dataPointDef.isAnswered = false;
                console.log(`${rawDP.key} didn't hit ${minConfidenceThreshold} threshold`);
            }
            
            results.passed.push({
                key: rawDP.key,
                value: rawDP.value,
                confidence: rawDP.confidence,
                description: rawDP.description,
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

    console.log("*********************")
    console.log("Results:", JSON.stringify(results, null, 2));
    console.log("*********************")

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
function validateConfidence(confidence) {
    // Check if confidence is a valid number
    if (typeof confidence !== 'number' || isNaN(confidence)) {
        return { isValid: false, error: `Confidence must be a number, got ${typeof confidence}` };
    }
    
    // Check if confidence is between 0 and 1 (inclusive)
    if (confidence < 0 || confidence > 1) {
        return { isValid: false, error: `Confidence must be between 0 and 1 (inclusive), got ${confidence}` };
    }
    
    return { isValid: true };
}

function isQuestionAnswered(requiredDataPoints, passedResults) {
    let allAnswered = true;
    let missingDataPoints = [];

    requiredDataPoints.forEach(dp => {
        const name = dp.name
        const passed = passedResults.find(r => r.key === name);
        if (!passed || !passed.isAnswered) {
            missingDataPoints.push(dp);
            allAnswered = false;
        }
    })

    return { allAnswered, missingDataPoints };
}

function determineNextQuestion(chat) {
    try {
        console.log("Determining next question...");
        
        // Get all potential questions
        const potentialQuestions = chat.potentialQuestions || [];
        
        if (potentialQuestions.length === 0) {
            // console.log("No more potential questions - interview complete");
            return null; // Interview is complete
        }
        
        // Filter questions that satisfy display logic
        const fairGameQuestions = potentialQuestions.filter(question => {
            const isEligible = evaluateDisplayLogic(question.displayLogic, chat.dataPoints);
            // console.log(`Question "${question.questionText}" is ${isEligible ? 'eligible' : 'not eligible'}`);
            return isEligible;
        });
        
        if (fairGameQuestions.length === 0) {
            console.log("No questions currently satisfy display logic");
            return null; // No questions available right now
        }
        
        // Find question with lowest displayOrder
        const nextQuestion = fairGameQuestions.reduce((lowest, current) => 
            current.displayOrder < lowest.displayOrder ? current : lowest
        );
        
        console.log(`Selected next question: "${nextQuestion.questionText}" (displayOrder: ${nextQuestion.displayOrder})`);
        
        // Remove from potentialQuestions array
        chat.potentialQuestions = chat.potentialQuestions.filter(q => 
            q._id ? q._id.toString() !== nextQuestion._id.toString() : q !== nextQuestion
        );
        
        // Set as current question
        chat.currentQuestion = nextQuestion;
        
        console.log(`Moved to currentQuestion. ${chat.potentialQuestions.length} questions remaining in queue.`);
        
        return nextQuestion;
        
    } catch (error) {
        console.error("Error in determineNextQuestion:", error);
        throw error;
    }
}

function evaluateDisplayLogic(displayLogic, dataPoints) {
    // If no display logic, question is always eligible
    if (!displayLogic || !displayLogic.groups || displayLogic.groups.length === 0) {
        return true;
    }
    
    // Evaluate each group
    const groupResults = displayLogic.groups.map(group => 
        evaluateDisplayLogicGroup(group, dataPoints)
    );
    
    // Apply top-level operator to combine group results
    if (displayLogic.operator === 'or') {
        return groupResults.some(result => result === true);
    } else { // default to 'and'
        return groupResults.every(result => result === true);
    }
}

function evaluateDisplayLogicGroup(group, dataPoints) {
    if (!group.conditions || group.conditions.length === 0) {
        return true; // Empty group defaults to true
    }
    
    // Evaluate each condition in the group
    const conditionResults = group.conditions.map(condition => 
        evaluateCondition(condition, dataPoints)
    );
    
    // Apply group operator to combine condition results
    if (group.operator === 'or') {
        return conditionResults.some(result => result === true);
    } else { // default to 'and'
        return conditionResults.every(result => result === true);
    }
}

function evaluateCondition(condition, dataPoints) {
    // Get data point name from the condition
    const dataPointName = condition.dataPoint.name;
    
    const dataPoint = dataPoints.find(dp => dp.name === dataPointName);
    
    // Handle missing data point
    if (!dataPoint) {
        // console.log(`Data point "${dataPointName}" not found - treating as missing`);
        return condition.conditionType === 'missing';
    }
    
    // Check if we're confident enough in the answer to use it for display logic
    const isConfidentAnswer = dataPoint.isAnswered === true;
    
    // Handle "missing" condition type
    if (condition.conditionType === 'missing') {
        // Missing if: no data point, not confident enough, or actual value is missing
        const isMissing = !isConfidentAnswer || 
                         dataPoint.value === undefined || 
                         dataPoint.value === null || 
                         dataPoint.value === '';
        
        // console.log(`Evaluating "missing" condition for ${dataPointName}: isAnswered=${dataPoint.isAnswered}, value=${dataPoint.value}, result=${isMissing}`);
        return isMissing;
    }
    
    // For all other condition types, only proceed if we're confident in the answer
    if (!isConfidentAnswer) {
        // console.log(`Data point "${dataPointName}" exists but isAnswered=${dataPoint.isAnswered} - treating as unavailable for display logic`);
        return false; // Not confident enough to trigger display logic
    }
    
    const value = dataPoint.value;
    const conditionValue = condition.conditionValue;
    const dataType = condition.dataPoint.dataType; // Use the dataType from the condition's dataPoint
    
    // console.log(`Evaluating condition: ${dataPointName} (${value}, type: ${dataType}, isAnswered: ${dataPoint.isAnswered}) ${condition.conditionType} ${conditionValue}`);
    
    switch (condition.conditionType) {
        case 'equals':
            return compareValues(value, conditionValue, dataType, 'equals');
            
        case 'doesNotEqual':
            return !compareValues(value, conditionValue, dataType, 'equals');
            
        case 'greaterThan':
            if (!['number', 'integer', 'percent'].includes(dataType)) {
                console.warn(`Cannot use greaterThan on non-numeric dataType: ${dataType}`);
                return false;
            }
            const numValue = parseFloat(value);
            const numCondition = parseFloat(conditionValue);
            if (isNaN(numValue) || isNaN(numCondition)) {
                console.warn(`Cannot compare non-numeric values: ${value} > ${conditionValue}`);
                return false;
            }
            return numValue > numCondition;
            
        case 'lessThan':
            if (!['number', 'integer', 'percent'].includes(dataType)) {
                console.warn(`Cannot use lessThan on non-numeric dataType: ${dataType}`);
                return false;
            }
            const numValue2 = parseFloat(value);
            const numCondition2 = parseFloat(conditionValue);
            if (isNaN(numValue2) || isNaN(numCondition2)) {
                console.warn(`Cannot compare non-numeric values: ${value} < ${conditionValue}`);
                return false;
            }
            return numValue2 < numCondition2;
            
        case 'contains':
            if (dataType === 'arrayOfObjects') {
                console.warn(`Contains operation not supported for arrayOfObjects dataType`);
                return false;
            }
            if (Array.isArray(value)) {
                return value.includes(conditionValue);
            } else if (typeof value === 'string') {
                return value.toLowerCase().includes(conditionValue.toLowerCase());
            } else {
                console.warn(`Cannot check contains on dataType: ${dataType} with value: ${value}`);
                return false;
            }
            
        default:
            console.warn(`Unknown condition type: ${condition.conditionType}`);
            return false;
    }
}

function compareValues(value, conditionValue, dataType, operation) {
    switch (dataType) {
        case 'text':
        case 'enum':
            return String(value) === String(conditionValue);
            
        case 'number':
        case 'integer':
        case 'percent':
            const numValue = parseFloat(value);
            const numCondition = parseFloat(conditionValue);
            if (isNaN(numValue) || isNaN(numCondition)) {
                console.warn(`Cannot compare non-numeric values for ${dataType}: ${value} vs ${conditionValue}`);
                return false;
            }
            return numValue === numCondition;
            
        case 'boolean':
            // Handle various boolean string representations
            const boolValue = typeof value === 'boolean' ? value : 
                            String(value).toLowerCase() === 'true';
            const boolCondition = String(conditionValue).toLowerCase() === 'true';
            return boolValue === boolCondition;
            
        case 'object':
        case 'arrayOfObjects':
            // For complex types, fall back to JSON string comparison
            try {
                return JSON.stringify(value) === JSON.stringify(JSON.parse(conditionValue));
            } catch (e) {
                console.warn(`Cannot compare object/array values: ${value} vs ${conditionValue}`);
                return false;
            }
            
        default:
            console.warn(`Unknown dataType for comparison: ${dataType}`);
            return String(value) === String(conditionValue);
    }
}

async function processExtraction(extraction, chatId) {
    const chat = await Interview.findById(chatId);
    
    if (!chat) {
        return res.status(404).send('Chat not found');
    }

    const currentQuestion = chat.currentQuestion;

    const { requiredDataPoints, optionalDataPoints } = retrieveQuestionDataPoints(currentQuestion, chat);
    const questionDataPoints = [...requiredDataPoints, ...optionalDataPoints];

    // const questionDataPoints = chat.currentQuestion.dataPoints;

    const { dataPoints, observations } = extraction;

    // Process Data Points
    const results = await processDataPoints(dataPoints, questionDataPoints);

    const { allAnswered, missingDataPoints } = isQuestionAnswered(requiredDataPoints, results.passed);

    let nextQuestion;

    if (allAnswered === true) {
        // If all required data points are answered, determine the next question
        // determineNextQuestion()
        chat.questionsAsked.push(currentQuestion);      

        console.log("***************")
        console.log("***************")
        console.log("All required data points answered. Determining Next Question...");
        console.log("***************")
        console.log("***************")
        
        nextQuestion = determineNextQuestion(chat);       
        console.log("***************")
        console.log("***************") 
        console.log("Next Question:")
        console.log(nextQuestion.questionText)
    } else {
        // If not all required data points are answered, ask follow-up questions
        // generateFollowUpQuestion();
        console.log("***************")
        console.log("***************")
        console.log("Not all required data points answered. Asking follow-up questions.");
        console.log("***************")
        console.log("***************")
        nextQuestion = "Follow up needed"
    }

    // console.log("********************")
    // console.log("Results:", results);

    // Try multiple markModified approaches
    chat.markModified('dataPoints');
    
    // Debug: Check if Mongoose thinks document is modified
    // console.log("Is modified?", chat.isModified());
    // console.log("Modified paths:", chat.modifiedPaths());

    // Add Observations
    chat.observations.push(...observations);

    await chat.save();

    // Check if question is answered

        // If answered, next question

        // If not answer, ask follow-up

    // Update Chat History, Get Next Question

    return { nextQuestion, passedDataPoints: results.passed }
}

function addAIResponseToLastQuestion(interview, fullResponse) {
    // Validate input
    if (!interview || !interview.questionsAsked || interview.questionsAsked.length === 0) {
        throw new Error('Interview object is invalid or has no questions asked');
    }
    
    // Get the last question from questionsAsked array
    const lastQuestion = interview.questionsAsked[interview.questionsAsked.length - 1];
    
    // Initialize responses array if it doesn't exist
    if (!lastQuestion.responses) {
        lastQuestion.responses = [];
    }
    
    // Create the AI response object
    const aiResponse = {
        messageType: 'ai',
        message: fullResponse
    };
    
    // Push the response to the responses array
    lastQuestion.responses.push(aiResponse);
}

async function assembleResponse(layer1Response, currentQuestion, passedDataPoints, observations, nextQuestion, componentAnswers = []) {
    try {
        // Prepare data points section
        let dataPointsSection = "No data extracted";
        if (passedDataPoints && passedDataPoints.length > 0) {
            const meaningfulDataPoints = passedDataPoints.filter(dp => dp.confidence >= 0.6);
            if (meaningfulDataPoints.length > 0) {
                dataPointsSection = meaningfulDataPoints
                    .map(dp => `- ${dp.key}: ${dp.value} (confidence: ${Math.round(dp.confidence * 100)}%), description: ${dp.description || ''}`)
                    .join('\n');
            }
        }

        // Prepare observations section
        let observationsSection = "No observations";
        if (observations && observations.length > 0) {
            observationsSection = observations
                .map(obs => `- ${obs}`)
                .join('\n');
        }

        // Prepare component answers section (for future use)
        let componentAnswersSection = "No component answers";
        if (componentAnswers && componentAnswers.length > 0) {
            componentAnswersSection = componentAnswers
                .map(comp => `- ${comp.type}: ${comp.answer}`)
                .join('\n');
        }

        // Replace placeholders in the prompt
        let prompt = prompts['interview-responseAssembly']
            .replace('${layer1Response}', layer1Response || '')
            .replace('${currentQuestion}', currentQuestion.questionText || '')
            .replace('${whyWeAsk}', currentQuestion.whyWeAsk || '')
            .replace('${nextQuestion}', JSON.stringify(nextQuestion) || 'No new question found.')
            .replace('${dataPointsSection}', dataPointsSection)
            .replace('${observationsSection}', observationsSection)
            .replace('${componentAnswersSection}', componentAnswersSection);

        // console.log("=== RESPONSE ASSEMBLY PROMPT ===");
        // console.log(prompt);
        // console.log("===============================");

        console.time('Layer 4 - Response Assembly');
        
        const assembledResponse = await openAIController.makeCompletion(
            [{role: "system", content: prompt}],
            null,
            "gpt-4.1-2025-04-14" // Using GPT-4.1 as requested
        );

        console.timeEnd('Layer 4 - Response Assembly');
        
        console.log("=== ASSEMBLED RESPONSE ===");
        console.log(assembledResponse);
        console.log("==========================");
        
        return assembledResponse;
        
    } catch (error) {
        console.error("Error in assembleResponse:", error);
        // Return a fallback response
        const fallback = nextQuestion 
            ? `Let's continue. **${nextQuestion}**`
            : "Let's continue with the next question.";
        return fallback;
    }
}

module.exports = {
    adjustQuestionDisplayOrder,
    getNextDisplayOrder,
    acknowledge,
    decipher,
    extract,
    processExtraction,
    assembleResponse,
    addAIResponseToLastQuestion
};