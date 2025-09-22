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
        let finalValue = rawDP.value; // Start with original value
        
        // 1. Validate data type (and capture transformed value if applicable)
        const dataTypeValidation = validateDataType(rawDP.value, dataPointDef.dataType, dataPointDef.enum, rawDP.key);
        if (!dataTypeValidation.isValid) {
            isValid = false;
            errorMessages.push(dataTypeValidation.error);
        } else if (dataTypeValidation.transformedValue !== undefined) {
            // Use the transformed value if validation returned one
            finalValue = dataTypeValidation.transformedValue;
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
            // Update the questionDataPoint with the final (possibly transformed) value
            dataPointDef.value = finalValue;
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
                value: finalValue, // Use transformed value here too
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

// Validate Array of Objects
function validateArrayOfObjects(parsedArray, dataPointName) {
    switch (dataPointName) {
        case 'departments':
            return validateDepartments(parsedArray);
        case 'conditionalSpaces':
            return validateConditionalSpaces(parsedArray);
        case 'specialtySpaces':
            return validateSpecialtySpaces(parsedArray);
        default:
            return { isValid: true };
    }
}

//// Validate Departments
function validateDepartments(parsedArray) {
    console.log("Validating Departments...")
    for (let i = 0; i < parsedArray.length; i++) {
        const dept = parsedArray[i];
        
        // Check required fields
        if (!dept.name || typeof dept.name !== 'string' || dept.name.trim() === '') {
            return { isValid: false, error: `Department at index ${i}: missing or invalid "name" field (must be non-empty string)` };
        }
        
        if (typeof dept.currentHeadcount !== 'number' || !Number.isInteger(dept.currentHeadcount) || dept.currentHeadcount < 0) {
            return { isValid: false, error: `Department "${dept.name}": invalid "currentHeadcount" field (must be non-negative integer)` };
        }
        
        if (typeof dept.useDefault !== 'boolean') {
            return { isValid: false, error: `Department "${dept.name}": missing or invalid "useDefault" field (must be boolean)` };
        }
        
        // Validate optional fields if present
        if (dept.role !== undefined && (typeof dept.role !== 'string' || dept.role.trim() === '')) {
            return { isValid: false, error: `Department "${dept.name}": invalid "role" field (must be non-empty string if provided)` };
        }
        
        if (dept.growth !== undefined) {
            if (typeof dept.growth !== 'object' || dept.growth === null || Array.isArray(dept.growth)) {
                return { isValid: false, error: `Department "${dept.name}": invalid "growth" field (must be object if provided)` };
            }
            
            const validGrowthTypes = ["Straight-Line", "Compounding", "Manual", "No Growth"];
            if (!dept.growth.typeOfGrowth || !validGrowthTypes.includes(dept.growth.typeOfGrowth)) {
                return { isValid: false, error: `Department "${dept.name}": invalid "growth.typeOfGrowth" (must be one of: ${validGrowthTypes.join(', ')})` };
            }
            
            if (typeof dept.growth.growthRate !== 'number') {
                return { isValid: false, error: `Department "${dept.name}": invalid "growth.growthRate" (must be number)` };
            }
        }
        
        // Validate percentage fields if present
        const percentageFields = ['percentAssigned', 'assignedPercentEnclosed', 'sharedPercentEnclosed'];
        for (const field of percentageFields) {
            if (dept[field] !== undefined) {
                if (typeof dept[field] !== 'number' || dept[field] < 0 || dept[field] > 100) {
                    return { isValid: false, error: `Department "${dept.name}": invalid "${field}" field (must be number between 0-100)` };
                }
            }
        }
    }
    
    return { isValid: true };
}

//// Validate Conditional Spaces
function validateConditionalSpaces(parsedArray) {

}

//// Validate Specialty Spaces
function validateSpecialtySpaces(parsedArray) {
    for (let i = 0; i < parsedArray.length; i++) {
        const space = parsedArray[i];
        
        // Check required fields
        if (!space.name || typeof space.name !== 'string' || space.name.trim() === '') {
            return { isValid: false, error: `Specialty space at index ${i}: missing or invalid "name" field (must be non-empty string)` };
        }
        
        if (typeof space.size !== 'number' || space.size <= 0) {
            return { isValid: false, error: `Specialty space "${space.name}": invalid "size" field (must be positive number)` };
        }
        
        // Check that at least one of qty or allocation is provided
        const hasQty = space.qty !== undefined;
        const hasAllocation = space.allocation !== undefined;
        
        if (!hasQty && !hasAllocation) {
            return { isValid: false, error: `Specialty space "${space.name}": must provide either "qty" or "allocation" field` };
        }
        
        // Validate qty if present
        if (hasQty) {
            if (typeof space.qty !== 'number' || !Number.isInteger(space.qty) || space.qty < 0) {
                return { isValid: false, error: `Specialty space "${space.name}": invalid "qty" field (must be non-negative integer)` };
            }
        }
        
        // Validate allocation if present
        if (hasAllocation) {
            if (typeof space.allocation !== 'object' || space.allocation === null || Array.isArray(space.allocation)) {
                return { isValid: false, error: `Specialty space "${space.name}": invalid "allocation" field (must be object)` };
            }
            
            // Validate allocation.x (defaults to 1)
            if (space.allocation.x !== undefined) {
                if (typeof space.allocation.x !== 'number' || space.allocation.x <= 0) {
                    return { isValid: false, error: `Specialty space "${space.name}": invalid "allocation.x" field (must be positive number)` };
                }
            }
            
            // Validate allocation.y (required)
            if (typeof space.allocation.y !== 'number' || space.allocation.y <= 0) {
                return { isValid: false, error: `Specialty space "${space.name}": missing or invalid "allocation.y" field (must be positive number)` };
            }
            
            // Validate allocation.allocationUnit (required)
            const validAllocationUnits = ["individual seats", "headcount", "sharing population", "building", "floors", "specific departments"];
            if (!space.allocation.allocationUnit || !validAllocationUnits.includes(space.allocation.allocationUnit)) {
                return { isValid: false, error: `Specialty space "${space.name}": invalid "allocation.allocationUnit" (must be one of: ${validAllocationUnits.join(', ')})` };
            }
            
            // Validate allocation.round (optional, defaults to "Nearest")
            if (space.allocation.round !== undefined) {
                const validRoundOptions = ["Up", "Down", "Nearest"];
                if (!validRoundOptions.includes(space.allocation.round)) {
                    return { isValid: false, error: `Specialty space "${space.name}": invalid "allocation.round" (must be one of: ${validRoundOptions.join(', ')})` };
                }
            }
            
            // Validate allocation.specificDepartments when allocationUnit is "specific departments"
            if (space.allocation.allocationUnit === "specific departments") {
                if (!space.allocation.specificDepartments || !Array.isArray(space.allocation.specificDepartments) || space.allocation.specificDepartments.length === 0) {
                    return { isValid: false, error: `Specialty space "${space.name}": "allocation.specificDepartments" is required when allocationUnit is "specific departments"` };
                }
                
                // Validate each department name in the array
                for (let j = 0; j < space.allocation.specificDepartments.length; j++) {
                    const deptName = space.allocation.specificDepartments[j];
                    if (typeof deptName !== 'string' || deptName.trim() === '') {
                        return { isValid: false, error: `Specialty space "${space.name}": invalid department name at index ${j} in "allocation.specificDepartments" (must be non-empty string)` };
                    }
                }
            }
        }
        
        // Validate optional specificDepartments field (at space level)
        if (space.specificDepartments !== undefined) {
            if (!Array.isArray(space.specificDepartments)) {
                return { isValid: false, error: `Specialty space "${space.name}": invalid "specificDepartments" field (must be array of strings)` };
            }
            
            // Validate each department name in the array
            for (let j = 0; j < space.specificDepartments.length; j++) {
                const deptName = space.specificDepartments[j];
                if (typeof deptName !== 'string' || deptName.trim() === '') {
                    return { isValid: false, error: `Specialty space "${space.name}": invalid department name at index ${j} in "specificDepartments" (must be non-empty string)` };
                }
            }
        }
    }
    
    return { isValid: true };
}

// Validate Objects
function validateObjects(parsedObject, dataPointName) {
    switch (dataPointName) {
        case 'industryArchetypeConfidence':
            return validateIndustryArchetypeConfidence(parsedObject);
        case 'workStyleArchetypeConfidence':
            return validateWorkStyleArchetypeConfidence(parsedObject);
        default:
            return { isValid: true };
    }
}

function validateIndustryArchetypeConfidence(obj) {
    // List of valid industry keys
    const validIndustries = [
        "Technology & Software",
        "Legal",
        "Management Consulting",
        "Financial Services",
        "Accounting & Tax Services",
        "Healthcare & Life Sciences",
        "Creative & Media",
        "Manufacturing & Engineering",
        "Consumer Products",
        "Government / Public Sector",
        "Energy / Utilities",
        "General Corporate"
    ];

    // Check that obj is an object
    if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
        return { isValid: false, error: "Expected an object for industryArchetypeConfidence" };
    }

    // Check for unexpected keys
    const keys = Object.keys(obj);
    for (const key of keys) {
        if (!validIndustries.includes(key)) {
            return { isValid: false, error: `Unexpected industry key: "${key}"` };
        }
        const val = obj[key];
        if (typeof val !== 'number' || isNaN(val) || val < 0 || val > 1) {
            return { isValid: false, error: `Confidence for "${key}" must be a number between 0 and 1` };
        }
    }

    // Optionally, check for missing industries (if required)
    // for (const industry of validIndustries) {
    //     if (!(industry in obj)) {
    //         return { isValid: false, error: `Missing confidence score for industry: "${industry}"` };
    //     }
    // }

    return { isValid: true };
}

function validateWorkStyleArchetypeConfidence(obj) {
    const validWorkStyles = [
        "Innovation Lab",
        "Client-Centric Professional",
        "Collaboration Hub",
        "Deep Work Haven",
        "Hybrid-First Modern",
        "Traditional Hierarchy"
    ];

    if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
        return { isValid: false, error: "Expected an object for workStyleArchetypeConfidence" };
    }

    const keys = Object.keys(obj);
    for (const key of keys) {
        if (!validWorkStyles.includes(key)) {
            return { isValid: false, error: `Unexpected work style key: "${key}"` };
        }
        const val = obj[key];
        if (typeof val !== 'number' || isNaN(val) || val < 0 || val > 1) {
            return { isValid: false, error: `Confidence for "${key}" must be a number between 0 and 1` };
        }
    }

    // Optionally, check for missing work styles (if required)
    // for (const style of validWorkStyles) {
    //     if (!(style in obj)) {
    //         return { isValid: false, error: `Missing confidence score for work style: "${style}"` };
    //     }
    // }

    return { isValid: true };
}

// Helper function to validate data types
function validateDataType(value, dataType, enumValues, dataPointName) {
    const arrayOfObjectFields = ['departments', 'conditionalSpaces', 'specialtySpaces']; 
    const objectFields = ['industryArchetypeConfidence', 'workStyleArchetypeConfidence'];

    // Handle arrayOfObjectFields (expects JSON string of array)
    if (dataType === 'text' && arrayOfObjectFields.includes(dataPointName)) {
        console.log(`Validating array of objects for ${dataPointName}...`);
        if (typeof value !== 'string') {
            return { isValid: false, error: `Expected JSON string for ${dataPointName}, got ${typeof value}` };
        }
        try {
            const parsed = JSON.parse(value);
            if (!Array.isArray(parsed)) {
                return { isValid: false, error: `Expected JSON string containing an array for ${dataPointName}` };
            }
            const validation = validateArrayOfObjects(parsed, dataPointName);
            if (!validation.isValid) {
                return validation;
            }
            return { isValid: true, transformedValue: parsed };
        } catch (parseError) {
            return { isValid: false, error: `Invalid JSON for ${dataPointName}: ${parseError.message}` };
        }
    }

    // Handle objectFields (expects array of alternating keys/values, or object)
    if (objectFields.includes(dataPointName)) {
        console.log(`Validating object for ${dataPointName}...`);
        console.log("Raw value:", value);
        // Accept either an array of alternating key/value pairs or an object
        if (Array.isArray(value)) {
            console.log(`Parsing array of key/value pairs for ${dataPointName}...`);
            // Should be even length, alternating key/value
            if (value.length % 2 !== 0) {
                return { isValid: false, error: `Expected even-length array of key/value pairs for ${dataPointName}` };
            }
            // Convert to object
            const obj = {};
            for (let i = 0; i < value.length; i += 2) {
                const key = value[i];
                const val = value[i + 1];
                if (typeof key !== 'string') {
                    return { isValid: false, error: `Expected string key at index ${i} for ${dataPointName}` };
                }
                const numVal = typeof val === 'string' ? parseFloat(val) : val;
                if (isNaN(numVal)) {
                    return { isValid: false, error: `Expected numeric value at index ${i + 1} for ${dataPointName}` };
                }
                obj[key] = numVal;
            }
            // Optionally, validate object structure
            const validation = validateObjects(obj, dataPointName);
            if (!validation.isValid) {
                return validation;
            }
            return { isValid: true, transformedValue: obj };
        } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
            console.log(`Validating object directly for ${dataPointName}...`);
            // Already an object
            const validation = validateObjects(value, dataPointName);
            if (!validation.isValid) {
                return validation;
            }
            return { isValid: true, transformedValue: value };
        } else {
            return { isValid: false, error: `Expected array or object for ${dataPointName}, got ${typeof value}` };
        }
    }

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
    let shouldWeSummarizeQuestion = false;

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

        shouldWeSummarizeQuestion = true;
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

    return { nextQuestion, passedDataPoints: results.passed, shouldWeSummarizeQuestion }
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
            "gpt-4.1-2025-04-14"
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

async function summarizeLastQuestion(currentQuestion, chat, observations) {
    const questionDataPoints = currentQuestion.dataPoints;

    const actualDataPoints = []

    questionDataPoints.forEach(dp => {
        const found = chat.dataPoints.find(d => d.name === dp.dataPointName);
        if (found && found.isAnswered) {
            actualDataPoints.push({
                key: found.name,
                value: found.value,
                description: found.description || ''
            });
        }
    })

    const questionHistory = currentQuestion.responses || [];
    const questionText = currentQuestion.questionText || "No question text available";
    const whyWeAsk = currentQuestion.whyWeAsk || "No context available";

    const responseFormat = {
        type: "json_schema",
        json_schema: {
            name: "question_summary",
            strict: true,
            schema: {
                type: "object",
                properties: {
                    summary: {
                        type: "string",
                        description: "15-25 word factual summary of what the user said across all responses"
                    },
                    implications: {
                        type: "string", 
                        description: "15-25 word summary of how responses impact the space program"
                    },
                    observations: {
                        type: "string", 
                        description: "15-25 word summary of user observations for this question"
                    }
                },
                required: ["summary", "implications", "observations"],
                additionalProperties: false
            }
        }
    };

    let dataPointsSection = "No data extracted";
    if (actualDataPoints && actualDataPoints.length > 0) {
        dataPointsSection = actualDataPoints
            .map(dp => `- ${dp.key}: ${dp.value}, description: ${dp.description || ''}`)
            .join('\n');
    }

    let prompt = prompts['interview-summarizeQuestion']
        .replace('${questionText}', questionText)
        .replace('${questionHistory}', JSON.stringify(questionHistory))
        .replace('${dataPointsSection}', dataPointsSection)
        .replace('${whyWeAsk}', whyWeAsk)
        .replace('${observationsSection}', observations && observations.length > 0
            ? observations.map(obs => `- ${obs}`).join('\n')
            : "No observations observed.");

    // console.log("=== SUMMARIZATION PROMPT ===");
    // console.log(prompt);
    // console.log("============================");

    const summaries = await openAIController.makeCompletion(
      [{ role: "system", content: prompt }],
      responseFormat,
      "gpt-4o-mini-2024-07-18",
      false
    );

    const parsedSummaries = JSON.parse(summaries);

    console.log("=== PARSED SUMMARIES ===");
    console.log(parsedSummaries);
    console.log("========================");

    return {
      summary: parsedSummaries["summary"],
      implications: parsedSummaries["implications"],
      observationsSummary: parsedSummaries["observations"]
    };
}

module.exports = {
    adjustQuestionDisplayOrder,
    getNextDisplayOrder,
    acknowledge,
    decipher,
    extract,
    processExtraction,
    assembleResponse,
    addAIResponseToLastQuestion,
    summarizeLastQuestion
};