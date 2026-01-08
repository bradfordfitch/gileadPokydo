const { Question, DataPoint, Interview, Industry, WorkStyle, FocusMix, StarterSpaces, WorkpointCoverageSet } = require('../models/interview');
const { Space, Project, Scenario, Department } = require('../models/project');
const { User, Company, UserLog } = require('../models/user');
const openAIController = require("./chatGPT")
const occupancyPlanner = require("./occupancyPlanner")
const { calcGrowth } = require("./projects")
const departments = require("./departments")
const calculator = require("./calculator")
const area = require("./area")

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

const deleteInterview = async (req, res) => {
    const { interviewId } = req.params;

    const interview = await Interview.findById(interviewId);

    if (!interview) {
        // Handle case where interview is not found
        return res.status(404).send("Interview not found");
    }

    // Delete the interview
    await Interview.findByIdAndDelete(interviewId);

    req.flash("success", "Interview deleted successfully.");
    res.redirect(`/poky/chats`);
}

const deleteAllInterviews = async (req, res) => {
    try {
        // Get count before deletion for confirmation message
        const count = await Interview.countDocuments();

        // Delete all interviews
        await Interview.deleteMany({});

        res.send(`All chats deleted. Successfully deleted ${count} interview(s).`);
    } catch (error) {
        console.error("Error deleting all interviews:", error);
        res.send(`Failed to delete interviews. Error: ${error.message}`);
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

// COMMENTED OUT - Now using hardcoded acknowledgements for speed
// async function acknowledge(message) {
//     let prompt = prompts['interview-acknowledgment'].replace('${userResponse}', message);

//     console.time('acknowledgement');

//     // Set streaming to false for simple implementation
//     const acknowledgment = await openAIController.makeCompletion(
//         [{role: "system", content: prompt}],
//         null,
//         "gpt-4o-mini-2024-07-18"
//     );

//     console.timeEnd('acknowledgement');
//     // console.log(acknowledgment)
//     return acknowledgment; // This is now a string, not a stream
// }

// Track recent acknowledgements to avoid repetition
const recentAcknowledgements = [];

// Hardcoded acknowledgements for instant response
function acknowledge(message) {
    const acknowledgements = [
        "Got it, let me think about that...",
        "Thanks for sharing that detail...",
        "Interesting, let me process that...",
        "That's helpful context...",
        "Okay, give me a moment...",
        "Thanks, let me work with that information...",
        "I see what you're saying...",
        "That makes sense, one moment...",
        "Good to know, let me consider that...",
        "Appreciate the clarification...",
        "Let me think through that...",
        "Thanks for the details...",
        "I hear you, processing that now...",
        "Understood, give me just a second...",
        "That's useful information...",
        "Alright, let me work with that...",
        "I see, let me consider this...",
        "Got it, one moment please...",
        "Thanks, let me digest that...",
        "Noted, let me think about this..."
    ];

    // Filter out recently used acknowledgements
    const availableAcknowledgements = acknowledgements.filter(
        ack => !recentAcknowledgements.includes(ack)
    );

    // If we've exhausted all options, reset the recent list
    const options = availableAcknowledgements.length > 0 ? availableAcknowledgements : acknowledgements;

    // Pick a random acknowledgement from available options
    const randomIndex = Math.floor(Math.random() * options.length);
    const selectedAck = options[randomIndex];

    // Track this acknowledgement
    recentAcknowledgements.push(selectedAck);

    // Keep only the last 3 acknowledgements
    if (recentAcknowledgements.length > 3) {
        recentAcknowledgements.shift();
    }

    return selectedAck;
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
                    }
                },
                required: ["attemptingToAnswer"],
                additionalProperties: false
            }
        }
    };

    try {
        const result = await openAIController.makeCompletion(
            [{role: "system", content: prompt}],
            responseFormat,
            "gpt-4.1-mini-2025-04-14"
        );

        return JSON.parse(result);
    } catch (error) {
        console.error("Error classifying response:", error);
        // Return safe default on error
        return {
            attemptingToAnswer: false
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
            "gpt-4.1-mini-2025-04-14"
        );

        // gpt-5-mini-2025-08-07
        // gpt-4.1-mini-2025-04-14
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

// Generate a friendly response for off-topic messages
async function generateOffTopicResponse(userResponse, currentQuestion) {
    const prompt = prompts['interview-offTopic-response']
        .replace('${userResponse}', userResponse)
        .replace('${currentQuestion}', currentQuestion);

    try {
        const result = await openAIController.makeCompletion(
            [{role: "system", content: prompt}],
            null,  // No JSON schema - plain text response
            "gpt-4.1-mini-2025-04-14"  // Mini model is sufficient
        );

        return result;
    } catch (error) {
        console.error("Error generating off-topic response:", error);
        // Return a generic fallback response
        return "Ha, I appreciate the change of pace! But let's get back to the space planning - " + currentQuestion;
    }
}

// ============================================
// COMPONENT RETRIEVAL FUNCTIONS
// ============================================

/**
 * Main dispatcher for retrieving information for a detected component
 */
async function retrieveComponentInfo(component, chat) {
    switch (component.type) {
        case 'definitionRequest':
            return await retrieveDefinition(component);

        case 'questionAboutQuestion':
            return await retrieveQuestionHelp(component, chat);

        case 'questionAboutIndustry':
            return await retrieveIndustryInfo(component);

        case 'processQuestion':
            return await retrieveProcessInfo(component);

        case 'misc':
            // No retrieval needed for misc - just pass through for response generation
            return {
                type: 'misc',
                detail: component.detail,
                currentQuestion: chat.currentQuestion?.questionText,
                canAnswer: true  // We can always handle misc
            };

        default:
            console.warn(`Unknown component type: ${component.type}`);
            return null;
    }
}

/**
 * Retrieve definition information using knowledge search
 */
async function retrieveDefinition(component) {
    const { searchTerms, semanticQuery, detail } = component;

    const { results, confidence } = await openAIController.searchKnowledge(
        searchTerms,
        semanticQuery,
        { categories: ['definition'], limit: 3 }
    );

    return {
        type: 'definitionRequest',
        question: detail,
        results,
        confidence,
        canAnswer: confidence !== 'none'
    };
}

/**
 * Retrieve help for understanding the current question
 */
async function retrieveQuestionHelp(component, chat) {
    const helpText = chat.currentQuestion?.helpIfUserIsStuck || '';
    const whyWeAsk = chat.currentQuestion?.whyWeAsk || '';

    return {
        type: 'questionAboutQuestion',
        question: component.detail,
        helpText,
        whyWeAsk,
        canAnswer: !!(helpText || whyWeAsk)
    };
}

/**
 * Retrieve industry/workplace strategy information
 */
async function retrieveIndustryInfo(component) {
    const { searchTerms, semanticQuery, detail } = component;

    const { results, confidence } = await openAIController.searchKnowledge(
        searchTerms,
        semanticQuery,
        { categories: ['industry', 'philosophy'], limit: 3 }
    );

    return {
        type: 'questionAboutIndustry',
        question: detail,
        results,
        confidence,
        canAnswer: confidence !== 'none'
    };
}

/**
 * Retrieve interview process FAQ information
 */
async function retrieveProcessInfo(component) {
    const { detail } = component;

    const { results, confidence } = await openAIController.searchKnowledge(
        [detail],  // Use the detail as search term
        detail,    // And as semantic query
        { categories: ['interview-faq', 'process'], limit: 2 }
    );

    return {
        type: 'processQuestion',
        question: detail,
        results,
        confidence,
        canAnswer: confidence !== 'none'
    };
}

// ============================================
// COMPONENT ANSWER GENERATION
// ============================================

/**
 * Generate answers for all retrieved component info
 */
async function answerComponents(retrievedInfoArray) {
    const answers = [];

    for (const info of retrievedInfoArray) {
        if (!info) continue;

        if (!info.canAnswer) {
            // Can't answer - include suggested results for future clickable feature
            answers.push({
                type: info.type,
                question: info.question || info.detail,  // misc uses detail, others use question
                canAnswer: false,
                answer: '',
                confidence: 'none',
                reason: 'Could not find sufficient information to answer this question.',
                suggestedResults: info.results?.slice(0, 2) || []
            });
            continue;
        }

        // Generate answer using AI
        const answerResult = await generateComponentAnswer(info);
        answers.push({
            type: info.type,
            question: info.question || info.detail,  // misc uses detail, others use question
            canAnswer: answerResult.canAnswer,
            answer: answerResult.answer,
            confidence: answerResult.confidence,
            reason: answerResult.reason,
            sourceItems: info.results?.map(r => ({
                _id: r._id,
                title: r.title,
                conceptName: r.conceptName
            })) || []
        });
    }

    return answers;
}

/**
 * Generate an answer for a single component using AI
 */
async function generateComponentAnswer(info) {
    console.log(`Generating answer for component type: ${info.type}`);
    // Special handling for misc - provide simple acknowledgment hints, not full redirects
    // The assembly AI will incorporate these naturally into the response
    if (info.type === 'misc') {
        // Use a small/cheap model to generate an appropriate response for misc chit-chat
        const miscPrompt = `You are a friendly AI conducting a workplace strategy interview. The user just said something off-topic or casual:

User said: "${info.detail}"

Generate a brief, friendly response (1 sentence max). Guidelines:
- If it's a greeting, respond warmly
- If it's a thank you, acknowledge it naturally
- If it's an off-topic question (like "what's your favorite color?" or "what's your favorite thanksgiving dish?"), play along and give a fun, brief answer! You can be creative and have personality.
- If it's casual chit-chat, engage naturally
- Keep it short (1 sentence) - this will be combined with other interview content
- Have fun with it! Don't be a buzzkill by deflecting or redirecting to the interview.

Respond with ONLY the response text, no quotes or explanation.`;

        try {
            const response = await openAIController.makeCompletion(
                [{ role: "user", content: miscPrompt }],
                null,                    // responseFormat
                'gpt-4.1-nano-2025-04-14',  // model
                false                    // streaming
            );

            return {
                canAnswer: true,
                answer: response.trim(),
                confidence: 'high',
                reason: ''
            };
        } catch (error) {
            console.error('Error generating misc response:', error);
            // Fallback to simple response if AI call fails
            return {
                canAnswer: true,
                answer: "Thanks for sharing!",
                confidence: 'medium',
                reason: ''
            };
        }
    }

    let prompt = '';

    // Build prompt based on component type
    switch (info.type) {
        case 'definitionRequest':
            prompt = buildDefinitionAnswerPrompt(info);
            break;
        case 'questionAboutQuestion':
            prompt = buildQuestionHelpPrompt(info);
            break;
        case 'questionAboutIndustry':
            prompt = buildIndustryAnswerPrompt(info);
            break;
        case 'processQuestion':
            prompt = buildProcessAnswerPrompt(info);
            break;
        default:
            return {
                canAnswer: false,
                answer: '',
                confidence: 'none',
                reason: 'Unknown component type'
            };
    }

    // JSON schema for structured answer response
    const responseFormat = {
        type: "json_schema",
        json_schema: {
            name: "component_answer",
            strict: true,
            schema: {
                type: "object",
                properties: {
                    canAnswer: {
                        type: "boolean",
                        description: "Whether sufficient information exists to answer"
                    },
                    answer: {
                        type: "string",
                        description: "The answer if canAnswer is true, empty string if false"
                    },
                    confidence: {
                        type: "string",
                        enum: ["high", "medium", "low"],
                        description: "Confidence level in the answer"
                    },
                    reason: {
                        type: "string",
                        description: "If canAnswer is false, brief explanation why. Empty string if canAnswer is true."
                    }
                },
                required: ["canAnswer", "answer", "confidence", "reason"],
                additionalProperties: false
            }
        }
    };

    try {
        const result = await openAIController.makeCompletion(
            [{role: "system", content: prompt}],
            responseFormat,
            "gpt-4.1-mini-2025-04-14"
        );

        return JSON.parse(result);
    } catch (error) {
        console.error("Error generating component answer:", error);
        return {
            canAnswer: false,
            answer: '',
            confidence: 'none',
            reason: 'Error generating answer'
        };
    }
}

/**
 * Build prompt for definition answers
 */
function buildDefinitionAnswerPrompt(info) {
    const retrievedContent = info.results && info.results.length > 0
        ? info.results.map(r => `Title: ${r.title}\nSummary: ${r.summary}\nContent: ${r.detailedContent || ''}`).join('\n\n')
        : 'No information found.';

    return prompts['interview-answer-definition']
        ?.replace('${question}', info.question)
        ?.replace('${retrievedContent}', retrievedContent)
        || `You are answering a definition question in a workplace strategy interview.

User asked: "${info.question}"

Retrieved information:
${retrievedContent}

Provide a clear, concise definition (2-3 sentences max).
If the retrieved information doesn't fully answer the question, set canAnswer to false.
Tone: Helpful, professional.

Return JSON with: canAnswer (boolean), answer (string), confidence (high/medium/low), reason (string if canAnswer is false, empty string otherwise).`;
}

/**
 * Build prompt for question help answers
 */
function buildQuestionHelpPrompt(info) {
    return prompts['interview-answer-questionHelp']
        ?.replace('${question}', info.question)
        ?.replace('${whyWeAsk}', info.whyWeAsk || 'Not specified')
        ?.replace('${helpText}', info.helpText || 'Not specified')
        || `The user is confused about the current interview question.

User said: "${info.question}"

Why we ask this question:
${info.whyWeAsk || 'Not specified'}

Help if user is stuck:
${info.helpText || 'Not specified'}

Explain why this question matters in practical terms and provide guidance on how to answer it.
Focus on helping the user understand the question's purpose and what kind of answer we're looking for.
Do NOT mention technical validation constraints, minimum/maximum values, or data type requirements.
Keep response to 2-4 sentences, friendly and conversational.

Return JSON with: canAnswer (boolean), answer (string), confidence (high/medium/low), reason (string if canAnswer is false, empty string otherwise).`;
}

/**
 * Build prompt for industry/workplace answers
 */
function buildIndustryAnswerPrompt(info) {
    const retrievedContent = info.results && info.results.length > 0
        ? info.results.map(r => `Title: ${r.title}\nSummary: ${r.summary}\nContent: ${r.detailedContent || ''}`).join('\n\n')
        : 'No information found.';

    return prompts['interview-answer-industry']
        ?.replace('${question}', info.question)
        ?.replace('${retrievedContent}', retrievedContent)
        || `You are answering a workplace/industry question during an interview.

User asked: "${info.question}"

Retrieved information:
${retrievedContent}

Provide a helpful answer based on the retrieved information.
If information is limited, provide what you can and note any uncertainty.
Keep response to 2-4 sentences.

Return JSON with: canAnswer (boolean), answer (string), confidence (high/medium/low), reason (string if canAnswer is false, empty string otherwise).`;
}

/**
 * Build prompt for process FAQ answers
 */
function buildProcessAnswerPrompt(info) {
    const retrievedContent = info.results && info.results.length > 0
        ? info.results.map(r => `Title: ${r.title}\nSummary: ${r.summary}\nContent: ${r.detailedContent || ''}`).join('\n\n')
        : 'No information found.';

    return prompts['interview-answer-process']
        ?.replace('${question}', info.question)
        ?.replace('${retrievedContent}', retrievedContent)
        || `You are answering a question about the interview process.

User asked: "${info.question}"

Retrieved information:
${retrievedContent}

Answer their question about the interview process clearly and concisely.
Keep response to 1-3 sentences.

Return JSON with: canAnswer (boolean), answer (string), confidence (high/medium/low), reason (string if canAnswer is false, empty string otherwise).`;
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

function retrieveLastTenObservations(chat) {

    if (!chat.observations || chat.observations.length === 0) {
        return "No prior observations.";
    }

    // Get the last ten observations
    const latestObservations = chat.observations.slice(-10);
    // console.log("Latest observations: ", latestObservations);

    return latestObservations;
}

async function extract(userResponse, chat, targetDataPoints = null, layerContext = '', excelData = '', excelOnly = false) {
    try {
        const { currentQuestion } = chat;

        const observations = retrieveLastTenObservations(chat);
        
        // Build past responses string
        const pastResponses =
        currentQuestion.responses && currentQuestion.responses.length > 0
            ? currentQuestion.responses.map(r => r.message).join('; ')
            : '';

        // Use targetDataPoints if provided, otherwise get all question data points
        let requiredDataPoints, optionalDataPoints;
        if (targetDataPoints) {
            // For layered extraction - need to check which are required
            // Get the isRequired status from the question's dataPoints
            const questionDataPointMap = new Map();
            currentQuestion.dataPoints.forEach(dp => {
                questionDataPointMap.set(dp.dataPointName, dp.isRequired);
            });

            // Split based on isRequired status
            requiredDataPoints = targetDataPoints.filter(dp =>
                questionDataPointMap.get(dp.name) === true
            );
            optionalDataPoints = targetDataPoints.filter(dp =>
                questionDataPointMap.get(dp.name) !== true
            );
        } else {
            // Standard extraction - use normal required/optional split
            const result = retrieveQuestionDataPoints(currentQuestion, chat);
            requiredDataPoints = result.requiredDataPoints;
            optionalDataPoints = result.optionalDataPoints;
        }

        // Helper function to format data points (unchanged)
        const formatDataPoint = (dp, showCurrentValue = false) => {
            let dpString = `- ${dp.name}: ${dp.description} (Type: ${dp.dataType}`;

            if (dp.enum && dp.enum.length > 0) {
                dpString += `, Options: ${dp.enum.join(', ')}`;
            }

            if (dp.min !== undefined || dp.max !== undefined) {
                if (dp.min !== undefined && dp.max !== undefined) {
                    dpString += `, Range: ${dp.min}-${dp.max}`;
                } else if (dp.min !== undefined) {
                    dpString += `, Min: ${dp.min} or more`;
                } else {
                    dpString += `, Max: ${dp.max}`;
                }
            }

            dpString += ')';

            if (showCurrentValue && dp.value !== undefined) {
                const valueDisplay = typeof dp.value === 'object'
                    ? JSON.stringify(dp.value)
                    : dp.value;
                dpString += `\n  Current Value: ${valueDisplay}`;
                if (dp.confidence !== undefined) {
                    dpString += ` (Confidence: ${dp.confidence})`;
                }
            }

            if (dp.extractionInstructions && dp.extractionInstructions.trim()) {
                dpString += `\n  Special Extraction Instructions: ${dp.extractionInstructions}`;
            }

            return dpString;
        };

        // Format data points as before
        const requiredDPs_Unanswered = (requiredDataPoints || [])
            .filter(dp => !dp.isAnswered)
            .map(dp => formatDataPoint(dp, false))
            .join('\n');

        const requiredDPs_Answered = (requiredDataPoints || [])
            .filter(dp => dp.isAnswered)
            .map(dp => formatDataPoint(dp, true))
            .join('\n');

        const optionalDPs_Unanswered = (optionalDataPoints || [])
            .filter(dp => !dp.isAnswered)
            .map(dp => formatDataPoint(dp, false))
            .join('\n');

        const optionalDPs_Answered = (optionalDataPoints || [])
            .filter(dp => dp.isAnswered)
            .map(dp => formatDataPoint(dp, true))
            .join('\n');

        // Build specialty prompt - include layer context if provided
        let specialtyPrompt = currentQuestion.specialtyPrompt
            ? `\nSPECIAL EXTRACTION GUIDANCE:\n${currentQuestion.specialtyPrompt}\n`
            : '';
        
        if (layerContext) {
            specialtyPrompt += `\nLAYER CONTEXT:\n${layerContext}\n`;
        }

        // Get current date for date extraction context
        const currentDate = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format

        // For excel-only submissions, use a placeholder message to indicate the excel data IS the answer
        const userResponseText = excelOnly
            ? '[The user submitted no text message - their response consists ONLY of the Excel data below. The Excel data IS their answer to this question.]'
            : (userResponse || '');

        // Now replace placeholders in the template
        let prompt = prompts['interview-dataPointExtraction']
        .replace('${currentDate}', currentDate)
        .replace('${questionText}', currentQuestion.questionText || '')
        .replace('${pastResponses}', pastResponses)
        .replace('${userResponse}', userResponseText)
        .replace('${excelData}', excelData || '')
        .replace('${requiredDataPoints_Unanswered}', requiredDPs_Unanswered || 'None')
        .replace('${requiredDataPoints_Answered}', requiredDPs_Answered || 'None')
        .replace('${optionalDataPoints_Unanswered}', optionalDPs_Unanswered || 'None')
        .replace('${optionalDataPoints_Answered}', optionalDPs_Answered || 'None')
        .replace('${specialtyPrompt}', specialtyPrompt)
        .replace('${observations}', observations);

        // console.log("===============================================");
        // console.log("===============================================");
        // console.log("===============================================");
        // console.log("=== EXTRACTION PROMPT ===");
        // console.log(prompt);
        // console.log("===============================================");
        // console.log("===============================================");
        // console.log("===============================================");

        // Response format unchanged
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
                                        type: "string",
                                        description: "The extracted value as a string."
                                    },
                                    confidence: {
                                        type: "number",
                                        description: "Confidence score between 0 and 1."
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

        const response = await openAIController.makeCompletion(
            [{role: "system", content: prompt}],
            responseFormat,
            "gpt-4.1-mini-2025-04-14"
            // gpt-4.1-2025-04-14
        );

        const result = JSON.parse(response);
        // Include excelOnly flag in result for downstream processing (e.g., retry)
        result.excelOnly = excelOnly;
        return result;
    } catch (error) {
        console.error("Error in extract:", error);
        throw error;
    }
}

async function extractLayered(userResponse, chat, excelData = '', excelOnly = false) {
    try {
        const { currentQuestion } = chat;

        console.log("Starting layered extraction...");
        
        // Get and sort extraction layers
        const sortedLayers = currentQuestion.extractionLayers
            .sort((a, b) => a.layerNumber - b.layerNumber);

        // Group layers by layer number
        const layerGroups = {};
        sortedLayers.forEach(layer => {
            if (!layerGroups[layer.layerNumber]) {
                layerGroups[layer.layerNumber] = [];
            }
            layerGroups[layer.layerNumber].push(layer);
        });

        const allResults = {
            dataPoints: [],
            observations: [],
            layerResults: {}
        };

        // Execute layers sequentially
        const maxLayerNumber = Math.max(...Object.keys(layerGroups).map(Number));
        
        for (let layerNum = 1; layerNum <= maxLayerNumber; layerNum++) {
            console.log(`Processing layer ${layerNum}...`);
            
            const layerBranches = layerGroups[layerNum] || [];
            
            for (const branch of layerBranches) {
                if (shouldExecuteBranch(branch, allResults.layerResults)) {
                    console.log(`Executing branch: ${branch.branchId} (Layer ${layerNum})`);
                    
                    // Get data points for this branch
                    const branchDataPointNames = branch.dataPoints.map(dp => dp.dataPointName);
                    
                    // Filter out data points already extracted in previous layers
                    const alreadyExtractedKeys = Object.keys(allResults.layerResults);
                    const newDataPointNames = branchDataPointNames.filter(name => 
                        !alreadyExtractedKeys.includes(name)
                    );
                    
                    const branchDataPoints = chat.dataPoints.filter(dp => 
                        newDataPointNames.includes(dp.name)
                    );
                    
                    // Skip if no new data points to extract
                    if (branchDataPoints.length === 0) {
                        console.log(`Branch ${branch.branchId}: No new data points to extract - skipping`);
                        continue;
                    }
                    
                    // Build context from previous layer results
                    let layerContext = '';
                    if (Object.keys(allResults.layerResults).length > 0) {
                        const knownDataPoints = Object.entries(allResults.layerResults)
                            .map(([key, value]) => `- ${key}: ${value}`)
                            .join('\n');
                        
                        layerContext = `
CONTEXT FROM PREVIOUS EXTRACTION LAYERS:
${knownDataPoints}

Focus on extracting the data points for this specific branch: ${branch.description}
`;
                    }
                    
                    // Extract data points for this branch
                    const branchResult = await extract(
                        userResponse,
                        chat,
                        branchDataPoints,
                        layerContext,
                        excelData,
                        excelOnly
                    );

                    // Filter out any data points that we already have (additional safety)
                    const newDataPoints = branchResult.dataPoints.filter(dp => 
                        !allResults.layerResults.hasOwnProperty(dp.key)
                    );

                    // Store only the new results
                    allResults.dataPoints.push(...newDataPoints); // Changed this line
                    allResults.observations.push(...branchResult.observations);

                    // Update layer results for condition checking
                    newDataPoints.forEach(dp => { // Changed this line too
                        allResults.layerResults[dp.key] = dp.value;
                    });

                    console.log("New Data Points from this branch:", newDataPoints);

                    console.log(`Layer ${layerNum} branch ${branch.branchId}: extracted ${newDataPoints.length} new data points`);
                } else {
                    console.log(`Skipping branch: ${branch.branchId} (conditions not met)`);
                }
            }
        }

        console.log("Layered extraction complete");

        // Collect all data point names that were targeted across executed branches
        const targetedDataPointNames = [];
        for (let layerNum = 1; layerNum <= maxLayerNumber; layerNum++) {
            const layerBranches = layerGroups[layerNum] || [];
            for (const branch of layerBranches) {
                if (shouldExecuteBranch(branch, allResults.layerResults)) {
                    const branchDataPointNames = branch.dataPoints.map(dp => dp.dataPointName);
                    targetedDataPointNames.push(...branchDataPointNames);
                }
            }
        }

        return {
            dataPoints: allResults.dataPoints,
            observations: allResults.observations,
            isLayered: true,
            targetedDataPointNames: [...new Set(targetedDataPointNames)], // Remove duplicates
            excelOnly: excelOnly
        };

    } catch (error) {
        console.error("Error in extractLayered:", error);
        throw error;
    }
}

// Check if a branch should execute based on its conditions
function shouldExecuteBranch(branch, previousResults) {
    // Layer 1 always executes (no conditions)
    if (branch.layerNumber === 1) {
        return true;
    }

    // Check branch conditions
    if (!branch.layerConditions || branch.layerConditions.length === 0) {
        console.log(`Layer ${branch.layerNumber} branch ${branch.branchId} is unconditional - always executing`);
        return true; // Unconditional branches always execute
    }

    // Evaluate each condition
    const conditionResults = branch.layerConditions.map(condition => {
        const actualValue = previousResults[condition.dependentDataPoint];
        
        console.log(`Evaluating condition: ${condition.dependentDataPoint} ${condition.conditionType} ${condition.conditionValue}`);
        console.log(`Actual value: ${actualValue}`);
        
        switch (condition.conditionType) {
            case 'equals':
                return actualValue === condition.conditionValue;
            case 'doesNotEqual':
                return actualValue !== condition.conditionValue;
            case 'contains':
                return actualValue && actualValue.toString().includes(condition.conditionValue);
            default:
                console.warn(`Unknown condition type: ${condition.conditionType}`);
                return false;
        }
    });

    // Apply condition operator (AND/OR)
    const result = branch.conditionOperator === 'or'
        ? conditionResults.some(result => result)
        : conditionResults.every(result => result);
        
    console.log(`Branch ${branch.branchId} condition result: ${result}`);
    return result;
}

async function retryDataExtraction(userResponse, failedDataPoints, currentQuestion, chat, excelData = '', excelOnly = false) {
    try {
        console.log(`Retrying extraction for ${failedDataPoints.length} failed data points IN PARALLEL`);

        // Get question data points for context
        const { requiredDataPoints, optionalDataPoints } = retrieveQuestionDataPoints(currentQuestion, chat);
        const questionDataPoints = [...requiredDataPoints, ...optionalDataPoints];

        // For excel-only submissions, use a placeholder message
        const userResponseText = excelOnly
            ? '[The user submitted no text message - their response consists ONLY of the Excel data below. The Excel data IS their answer to this question.]'
            : (userResponse || '');

        // Define response format for retry (shared across all retries)
        const responseFormat = {
            type: "json_schema",
            json_schema: {
                name: "retry_data_point_extraction",
                strict: true,
                schema: {
                    type: "object",
                    properties: {
                        dataPoints: {
                            type: "array",
                            description: "Single retried data point",
                            items: {
                                type: "object",
                                properties: {
                                    key: {
                                        type: "string",
                                        description: "The name of the data point being retried"
                                    },
                                    value: {
                                        type: "string",
                                        description: "The correctly formatted extracted value"
                                    },
                                    confidence: {
                                        type: "number",
                                        description: "Confidence score between 0 and 1"
                                    }
                                },
                                required: ["key", "value", "confidence"],
                                additionalProperties: false
                            }
                        },
                        observations: {
                            type: "array",
                            description: "Any new observations from retry (usually empty)",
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

        // Process all failed data points in parallel
        const retryPromises = failedDataPoints.map(async (failedDP) => {
            console.log(`Starting parallel retry for data point: ${failedDP.key}`);

            // Find the data point definition
            const dataPointDef = questionDataPoints.find(qdp => qdp.name === failedDP.key);

            if (!dataPointDef) {
                console.warn(`No data point definition found for ${failedDP.key}`);
                return { dataPoint: null, observations: [] };
            }

            // Prepare context for retry
            const retryContext = prepareRetryContext(
                currentQuestion,
                dataPointDef
            );

            // Replace all instances of ${dataType} using a global regex
            let prompt = prompts['interview-retryDataExtraction']
                .replace('${questionText}', currentQuestion.questionText || '')
                .replace('${userResponse}', userResponseText)
                .replace('${excelData}', excelData || '')
                .replace('${dataPointName}', failedDP.key)
                .replace('${initialExtraction}', JSON.stringify({
                    key: failedDP.key,
                    value: failedDP.value,
                    confidence: failedDP.confidence
                }, null, 2))
                .replace('${validationError}', failedDP.reason)
                .replace(/\$\{dataType\}/g, dataPointDef.dataType) // replaces all instances
                .replace('${dataPointDescription}', dataPointDef.description || '')
                .replace('${enumOptions}', retryContext.enumOptions)
                .replace('${rangeConstraints}', retryContext.rangeConstraints)
                .replace('${extractionInstructions}', retryContext.extractionInstructions)
                .replace('${specialtyInstructions}', retryContext.specialtyInstructions);

            // console.log(`=== RETRY PROMPT for ${failedDP.key} ===`);
            // console.log(prompt);
            // console.log("=====================================");

            const startTime = Date.now();

            try {
                // Make the retry extraction call
                const response = await openAIController.makeCompletion(
                    [{role: "system", content: prompt}],
                    responseFormat,
                    "gpt-4.1-mini-2025-04-14"
                );

                const elapsed = Date.now() - startTime;
                console.log(`Retry extraction for ${failedDP.key}: ${elapsed}ms`);

                const parsedResponse = JSON.parse(response);

                if (parsedResponse.dataPoints && parsedResponse.dataPoints.length > 0) {
                    const retriedDP = parsedResponse.dataPoints[0];

                    // Validate that we got the right data point back
                    if (retriedDP.key === failedDP.key) {
                        console.log(`Successfully retried ${failedDP.key}`);
                        return {
                            dataPoint: retriedDP,
                            observations: parsedResponse.observations || []
                        };
                    } else {
                        console.warn(`Retry returned wrong data point: expected ${failedDP.key}, got ${retriedDP.key}`);
                    }
                }

                return { dataPoint: null, observations: parsedResponse.observations || [] };
            } catch (retryError) {
                console.error(`Failed to retry ${failedDP.key}:`, retryError.message);
                return { dataPoint: null, observations: [] };
            }
        });

        // Wait for all retries to complete
        const results = await Promise.all(retryPromises);

        // Collect successful data points and observations
        const retriedDataPoints = results
            .filter(r => r.dataPoint !== null)
            .map(r => r.dataPoint);

        const observations = results
            .flatMap(r => r.observations);

        console.log(`Retry completed: ${retriedDataPoints.length}/${failedDataPoints.length} data points successfully retried`);

        return {
            dataPoints: retriedDataPoints,
            observations: observations
        };

    } catch (error) {
        console.error("Error in retryDataExtraction:", error);
        return {
            dataPoints: [],
            observations: []
        };
    }
}

function prepareRetryContext(currentQuestion, dataPointDef) {
    // Build enum options string
    let enumOptions = '';
    if (dataPointDef.enum && dataPointDef.enum.length > 0) {
        enumOptions = `**Allowed Values:** ${dataPointDef.enum.join(', ')}`;
    }
    
    // Build range constraints string
    let rangeConstraints = '';
    if (dataPointDef.min !== undefined || dataPointDef.max !== undefined) {
        const minStr = dataPointDef.min !== undefined ? dataPointDef.min.toString() : 'no minimum';
        const maxStr = dataPointDef.max !== undefined ? dataPointDef.max.toString() : 'no maximum';
        rangeConstraints = `**Value Range:** ${minStr} to ${maxStr}`;
    }
    
    // Build extraction instructions
    let extractionInstructions = '';
    if (dataPointDef.extractionInstructions && dataPointDef.extractionInstructions.trim()) {
        extractionInstructions = `**Special Extraction Instructions:**\n${dataPointDef.extractionInstructions}`;
    }
    
    // Build specialty instructions from question
    let specialtyInstructions = '';
    if (currentQuestion.specialtyPrompt && currentQuestion.specialtyPrompt.trim()) {
        specialtyInstructions = `**Specialty Instructions from Question:**\n${currentQuestion.specialtyPrompt}`;
    }
    
    return {
        enumOptions,
        rangeConstraints,
        extractionInstructions,
        specialtyInstructions
    };
}

async function processDataPoints(rawDataPoints, questionDataPoints) {
    // console.log("Question Data Points:", JSON.stringify(questionDataPoints, null, 2));
    console.log("*************")
    console.log("Raw Data Points:", JSON.stringify(rawDataPoints, null, 2));    

    const results = {
        passed: [],
        failed: [],
        snapshots: [] // Track before/after state for go-back feature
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
                description: "...",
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

        // Auto-convert decimal percentages to 0-100 integers (common Excel formatting issue)
        if (dataTypeValidation.isValid &&
            ['percent', 'integer'].includes(dataPointDef.dataType) &&
            typeof finalValue === 'number' &&
            finalValue < 1 &&
            finalValue > 0) {
            console.log(`[processDataPoints] Auto-converting decimal percentage ${finalValue} to ${finalValue * 100} for ${rawDP.key}`);
            finalValue = Math.round(finalValue * 100);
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

            // Capture "before" state for go-back feature (before updating values)
            const snapshotEntry = {
                dataPointName: dataPointDef.name,
                valueBefore: dataPointDef.value,
                confidenceBefore: dataPointDef.confidence,
                isAnsweredBefore: dataPointDef.isAnswered
            };

            // Update the questionDataPoint with the final (possibly transformed) value
            dataPointDef.value = finalValue;
            dataPointDef.confidence = rawDP.confidence;

            // Set isAnswered if confidence meets threshold AND mustBeTrueToContinue gate (if applicable)
            const minConfidenceThreshold = dataPointDef.minConfidence || 0;
            if (rawDP.confidence >= minConfidenceThreshold) {
                // Additional check for mustBeTrueToContinue gate
                if (dataPointDef.mustBeTrueToContinue === true) {
                    // For gate-check data points, value must be true to continue
                    if (finalValue === true) {
                        dataPointDef.isAnswered = true;
                    } else {
                        dataPointDef.isAnswered = false;
                        console.log(`${rawDP.key} is confidently ${finalValue}, but must be true to continue`);
                    }
                } else {
                    dataPointDef.isAnswered = true;
                }
            } else {
                dataPointDef.isAnswered = false;
                console.log(`${rawDP.key} didn't hit ${minConfidenceThreshold} threshold`);
            }

            // Complete snapshot with "after" values
            snapshotEntry.valueAfter = finalValue;
            snapshotEntry.confidenceAfter = rawDP.confidence;
            snapshotEntry.isAnsweredAfter = dataPointDef.isAnswered;
            results.snapshots.push(snapshotEntry);

            results.passed.push({
                key: rawDP.key,
                value: finalValue, // Use transformed value here too
                confidence: rawDP.confidence,
                description: dataPointDef.description,
                isAnswered: dataPointDef.isAnswered,
                hasPostCalculation: dataPointDef.hasPostCalculation || false,
                postCalculationId: dataPointDef.postCalculationId || null,
                mustBeTrueToContinue: dataPointDef.mustBeTrueToContinue || false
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
        
        // In validateDepartments function, replace the growth validation section:
        if (dept.growth !== undefined) {
            if (typeof dept.growth !== 'object' || dept.growth === null || Array.isArray(dept.growth)) {
                return { isValid: false, error: `Department "${dept.name}": invalid "growth" field (must be object if provided)` };
            }
            
            const validGrowthTypes = ["Straight-Line", "Compounding", "Manual", "No Growth"];
            if (!dept.growth.typeOfGrowth || !validGrowthTypes.includes(dept.growth.typeOfGrowth)) {
                return { isValid: false, error: `Department "${dept.name}": invalid "growth.typeOfGrowth" (must be one of: ${validGrowthTypes.join(', ')})` };
            }
            
            if (dept.growth.growthRate !== undefined) {
                if (typeof dept.growth.growthRate !== 'number') {
                    return { isValid: false, error: `Department "${dept.name}": invalid "growth.growthRate" (must be number)` };
                }

                // Auto-convert decimal percentages to 0-100 integers (common Excel formatting issue)
                if (dept.growth.growthRate < 1 && dept.growth.growthRate > 0) {
                    console.log(`[validateDepartments] Auto-converting decimal percentage ${dept.growth.growthRate} to ${dept.growth.growthRate * 100} for department "${dept.name}" growthRate`);
                    dept.growth.growthRate = Math.round(dept.growth.growthRate * 100);
                }
            }
        }
        
        // Validate percentage fields if present
        const percentageFields = ['percentAssigned', 'assignedPercentEnclosed', 'sharedPercentEnclosed'];
        for (const field of percentageFields) {
            if (dept[field] !== undefined) {
                if (typeof dept[field] !== 'number') {
                    return { isValid: false, error: `Department "${dept.name}": invalid "${field}" field (must be number)` };
                }

                // Auto-convert decimal percentages to 0-100 integers (common Excel formatting issue)
                if (dept[field] < 1 && dept[field] > 0) {
                    console.log(`[validateDepartments] Auto-converting decimal percentage ${dept[field]} to ${dept[field] * 100} for department "${dept.name}" ${field}`);
                    dept[field] = Math.round(dept[field] * 100);
                }

                // Validate range after conversion
                if (dept[field] < 0 || dept[field] > 100) {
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
// function validateDataType(value, dataType, enumValues, dataPointName) {
//     const arrayOfObjectFields = ['departments', 'conditionalSpaces', 'specialtySpaces']; 
//     const objectFields = ['industryArchetypeConfidence', 'workStyleArchetypeConfidence'];

//     // Handle arrayOfObjectFields (expects JSON string of array)
//     if (dataType === 'text' && arrayOfObjectFields.includes(dataPointName)) {
//         console.log(`Validating array of objects for ${dataPointName}...`);
//         if (typeof value !== 'string') {
//             return { isValid: false, error: `Expected JSON string for ${dataPointName}, got ${typeof value}` };
//         }
//         try {
//             const parsed = JSON.parse(value);
//             if (!Array.isArray(parsed)) {
//                 return { isValid: false, error: `Expected JSON string containing an array for ${dataPointName}` };
//             }
//             const validation = validateArrayOfObjects(parsed, dataPointName);
//             if (!validation.isValid) {
//                 return validation;
//             }
//             return { isValid: true, transformedValue: parsed };
//         } catch (parseError) {
//             return { isValid: false, error: `Invalid JSON for ${dataPointName}: ${parseError.message}` };
//         }
//     }

//     // Handle objectFields (expects array of alternating keys/values, or object)
//     if (objectFields.includes(dataPointName)) {
//         console.log(`Validating object for ${dataPointName}...`);
//         console.log("Raw value:", value);
//         // Accept either an array of alternating key/value pairs or an object
//         if (Array.isArray(value)) {
//             console.log(`Parsing array of key/value pairs for ${dataPointName}...`);
//             // Should be even length, alternating key/value
//             if (value.length % 2 !== 0) {
//                 return { isValid: false, error: `Expected even-length array of key/value pairs for ${dataPointName}` };
//             }
//             // Convert to object
//             const obj = {};
//             for (let i = 0; i < value.length; i += 2) {
//                 const key = value[i];
//                 const val = value[i + 1];
//                 if (typeof key !== 'string') {
//                     return { isValid: false, error: `Expected string key at index ${i} for ${dataPointName}` };
//                 }
//                 const numVal = typeof val === 'string' ? parseFloat(val) : val;
//                 if (isNaN(numVal)) {
//                     return { isValid: false, error: `Expected numeric value at index ${i + 1} for ${dataPointName}` };
//                 }
//                 obj[key] = numVal;
//             }
//             // Optionally, validate object structure
//             const validation = validateObjects(obj, dataPointName);
//             if (!validation.isValid) {
//                 return validation;
//             }
//             return { isValid: true, transformedValue: obj };
//         } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
//             console.log(`Validating object directly for ${dataPointName}...`);
//             // Already an object
//             const validation = validateObjects(value, dataPointName);
//             if (!validation.isValid) {
//                 return validation;
//             }
//             return { isValid: true, transformedValue: value };
//         } else {
//             return { isValid: false, error: `Expected array or object for ${dataPointName}, got ${typeof value}` };
//         }
//     }

//     switch (dataType) {
//         case 'text':
//             if (typeof value !== 'string') {
//                 return { isValid: false, error: `Expected text/string, got ${typeof value}` };
//             }
//             break;
//         case 'number':
//             if (typeof value !== 'number' || isNaN(value)) {
//                 return { isValid: false, error: `Expected number, got ${typeof value}` };
//             }
//             break;
//         case 'integer':
//             if (typeof value !== 'number' || isNaN(value) || !Number.isInteger(value)) {
//                 return { isValid: false, error: `Expected integer, got ${typeof value}${!Number.isInteger(value) ? ' (not a whole number)' : ''}` };
//             }
//             break;
//         case 'percent':
//             if (typeof value !== 'number' || isNaN(value)) {
//                 return { isValid: false, error: `Expected number for percent, got ${typeof value}` };
//             }
//             break;
//         case 'boolean':
//             if (typeof value !== 'boolean') {
//                 return { isValid: false, error: `Expected boolean, got ${typeof value}` };
//             }
//             break;
//         case 'enum':
//             if (typeof value !== 'string') {
//                 return { isValid: false, error: `Expected string for enum, got ${typeof value}` };
//             }
//             if (!enumValues || !Array.isArray(enumValues) || enumValues.length === 0) {
//                 return { isValid: false, error: `No enum values defined for validation` };
//             }
//             if (!enumValues.includes(value)) {
//                 return { isValid: false, error: `Expected one of [${enumValues.join(', ')}], got "${value}"` };
//             }
//             break;
//         default:
//             return { isValid: false, error: `Unknown data type: ${dataType}` };
//     }
//     return { isValid: true };
// }

// Updated validateDataType function to handle objects as JSON strings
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

    // Handle objectFields (now expects JSON string of object)
    if (objectFields.includes(dataPointName)) {
        console.log(`Validating object for ${dataPointName}...`);
        console.log("Raw value:", value);
        
        // Since all values come as strings now, parse the JSON string
        if (typeof value !== 'string') {
            return { isValid: false, error: `Expected JSON string for ${dataPointName}, got ${typeof value}` };
        }
        
        try {
            const parsed = JSON.parse(value);
            
            // Should be an object after parsing
            if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
                return { isValid: false, error: `Expected JSON string containing an object for ${dataPointName}, got ${typeof parsed}` };
            }
            
            // Validate the parsed object structure
            const validation = validateObjects(parsed, dataPointName);
            if (!validation.isValid) {
                return validation;
            }
            
            return { isValid: true, transformedValue: parsed };
        } catch (parseError) {
            return { isValid: false, error: `Invalid JSON string for ${dataPointName}: ${parseError.message}` };
        }
    }

    // Handle regular data types (everything else)
    switch (dataType) {
        case 'text':
            if (typeof value !== 'string') {
                return { isValid: false, error: `Expected text/string, got ${typeof value}` };
            }
            break;
        case 'number':
            // Parse string to number
            const numValue = typeof value === 'string' ? parseFloat(value) : value;
            if (typeof numValue !== 'number' || isNaN(numValue)) {
                return { isValid: false, error: `Expected number, got ${typeof value} - "${value}"` };
            }
            return { isValid: true, transformedValue: numValue };
        case 'integer':
            // Parse string to integer
            const intValue = typeof value === 'string' ? parseInt(value, 10) : value;
            if (typeof intValue !== 'number' || isNaN(intValue) || !Number.isInteger(intValue)) {
                return { isValid: false, error: `Expected integer, got ${typeof value} - "${value}"` };
            }
            return { isValid: true, transformedValue: intValue };
        case 'percent':
            // Parse string to number for percent
            const percentValue = typeof value === 'string' ? parseFloat(value) : value;
            if (typeof percentValue !== 'number' || isNaN(percentValue)) {
                return { isValid: false, error: `Expected number for percent, got ${typeof value} - "${value}"` };
            }
            return { isValid: true, transformedValue: percentValue };
        case 'boolean':
            // Parse string to boolean
            if (typeof value === 'string') {
                const lowerValue = value.toLowerCase();
                if (lowerValue === 'true') {
                    return { isValid: true, transformedValue: true };
                } else if (lowerValue === 'false') {
                    return { isValid: true, transformedValue: false };
                } else {
                    return { isValid: false, error: `Expected boolean string ("true" or "false"), got "${value}"` };
                }
            } else if (typeof value === 'boolean') {
                return { isValid: true, transformedValue: value };
            } else {
                return { isValid: false, error: `Expected boolean or boolean string, got ${typeof value}` };
            }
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
        case 'date':
            // Accept either Date object or string that can be parsed as a date
            let dateValue;
            if (value instanceof Date) {
                dateValue = value;
            } else if (typeof value === 'string') {
                dateValue = new Date(value);
            } else {
                return { isValid: false, error: `Expected date string or Date object, got ${typeof value}` };
            }

            // Check if the date is valid
            if (isNaN(dateValue.getTime())) {
                return { isValid: false, error: `Invalid date value: "${value}"` };
            }

            return { isValid: true, transformedValue: dateValue };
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
        const name = dp.name;
        // Pass if either: (1) just answered in passedResults, OR (2) already marked as answered in requiredDataPoints
        const passed = passedResults.find(r => r.key === name);
        if (!(passed && passed.isAnswered) && !dp.isAnswered) {
            missingDataPoints.push(dp);
            allAnswered = false;
        }
    });

    return { allAnswered, missingDataPoints };
}

// Helper function to categorize data points for follow-up prompts
function categorizeDataPointsForFollowUp(requiredDataPoints, allDataPoints, passedResults, failedResults) {
    const categories = {
        completelyMissing: [],
        lowConfidence: [],
        validationFailed: [],
        gateCheckFailed: [],
        confident: []
    };

    // First, categorize required data points based on their status
    requiredDataPoints.forEach(dp => {
        const name = dp.name;
        const passed = passedResults.find(r => r.key === name);
        const failed = failedResults.find(r => r.key === name);

        if (failed) {
            // Data was extracted but failed validation
            categories.validationFailed.push({
                name: dp.name,
                description: dp.description,
                dataType: dp.dataType,
                enum: dp.enum,
                min: dp.min,
                max: dp.max,
                extractionInstructions: dp.extractionInstructions || "",
                attemptedValue: failed.value,
                reason: failed.reason
            });
        } else if (passed && !passed.isAnswered) {
            // Check if this is a mustBeTrueToContinue gate-check failure
            if (dp.mustBeTrueToContinue === true && passed.value === false) {
                categories.gateCheckFailed.push({
                    name: dp.name,
                    description: dp.description,
                    dataType: dp.dataType,
                    enum: dp.enum,
                    extractionInstructions: dp.extractionInstructions || "",
                    extractedValue: passed.value,
                    confidence: passed.confidence
                });
            } else {
                // Data was extracted, passed validation, but confidence too low
                categories.lowConfidence.push({
                    name: dp.name,
                    description: dp.description,
                    dataType: dp.dataType,
                    enum: dp.enum,
                    min: dp.min,
                    max: dp.max,
                    extractionInstructions: dp.extractionInstructions || "",
                    extractedValue: passed.value,
                    confidence: passed.confidence
                });
            }
        } else if (passed && passed.isAnswered) {
            // Data was successfully extracted and meets confidence threshold
            categories.confident.push({
                name: dp.name,
                description: dp.description,
                dataType: dp.dataType,
                enum: dp.enum,
                extractionInstructions: dp.extractionInstructions || "",
                extractedValue: passed.value,
                confidence: passed.confidence
            });
        } else {
            // No data point was extracted at all
            categories.completelyMissing.push({
                name: dp.name,
                description: dp.description,
                dataType: dp.dataType,
                enum: dp.enum,
                min: dp.min,
                max: dp.max,
                extractionInstructions: dp.extractionInstructions || ""
            });
        }
    });

    // Second, add any optional data points that were successfully captured to "confident"
    // This provides additional context for follow-up questions
    const optionalDataPoints = allDataPoints.filter(dp =>
        !requiredDataPoints.some(reqDp => reqDp.name === dp.name)
    );

    optionalDataPoints.forEach(dp => {
        const passed = passedResults.find(r => r.key === dp.name);

        // Only add to confident if it passed and was answered
        if (passed && passed.isAnswered) {
            categories.confident.push({
                name: dp.name,
                description: dp.description,
                dataType: dp.dataType,
                enum: dp.enum,
                extractionInstructions: dp.extractionInstructions || "",
                extractedValue: passed.value,
                confidence: passed.confidence
            });
        }
    });

    return categories;
}

async function generateFollowUpQuestion(currentQuestion, userResponse, requiredDataPoints, allDataPoints, passedResults, failedResults, ragChanged = false, oldRagValue = null, newRagValue = null, originalQuestionText = null) {
    try {
        // Categorize data points for clearer prompting
        // Use allDataPoints for categorization to include optional data points that may have context
        const categories = categorizeDataPointsForFollowUp(requiredDataPoints, allDataPoints, passedResults, failedResults);

        // Prepare sections for the prompt
        const confidentDataPoints = categories.confident.length > 0
            ? categories.confident.map(dp =>
                `- ${dp.name}: ${dp.extractedValue} ✓${
                    dp.extractionInstructions ? `\n  Context: ${dp.extractionInstructions}` : ''
                }${
                    dp.enum ? `\n  Valid Options: ${dp.enum.join(', ')}` : ''
                }`
            ).join('\n')
            : "None yet";

        const lowConfidenceDataPoints = categories.lowConfidence.length > 0
            ? categories.lowConfidence.map(dp =>
                `- ${dp.name} (${dp.description}): ${dp.extractedValue} (Insufficient confidence: ${Math.round(dp.confidence * 100)}% - needs clarification)${
                    dp.extractionInstructions ? `\n  Extraction Guidance: ${dp.extractionInstructions}` : ''
                }`
            ).join('\n')
            : "";

        const validationFailedDataPoints = categories.validationFailed.length > 0
            ? categories.validationFailed.map(dp =>
                `- ${dp.name} (${dp.description}): "${dp.attemptedValue}" (${dp.reason})${
                    dp.extractionInstructions ? `\n  Extraction Guidance: ${dp.extractionInstructions}` : ''
                }`
            ).join('\n')
            : "";

        const completelyMissingDataPoints = categories.completelyMissing.length > 0
            ? categories.completelyMissing.map(dp =>
                `- ${dp.name}: ${dp.description} (Type: ${dp.dataType}${
                    dp.enum ? `, Options: ${dp.enum.join(', ')}` : ''
                }${
                    dp.min !== undefined || dp.max !== undefined
                        ? `, Range: ${dp.min ?? 'min'}-${dp.max ?? 'max'}`
                        : ''
                })${
                    dp.extractionInstructions ? `\n  Extraction Guidance: ${dp.extractionInstructions}` : ''
                }`
            ).join('\n')
            : "";

        const gateCheckFailedDataPoints = categories.gateCheckFailed.length > 0
            ? categories.gateCheckFailed.map(dp =>
                `- ${dp.name} (${dp.description}): User indicated this is NOT confirmed, but confirmation is required to proceed.${
                    dp.enum ? ` Valid options: ${dp.enum.join(', ')}` : ''
                }${
                    dp.extractionInstructions ? `\n  Extraction Guidance: ${dp.extractionInstructions}` : ''
                }`
            ).join('\n')
            : "";

        // Build the needs attention section (what the follow-up should focus on)
        let needsAttentionSections = [];
        if (gateCheckFailedDataPoints) needsAttentionSections.push(`GATE-CHECK NOT PASSED (Empathetic approach needed):\n${gateCheckFailedDataPoints}`);
        if (lowConfidenceDataPoints) needsAttentionSections.push(`NEEDS CLARIFICATION:\n${lowConfidenceDataPoints}`);
        if (validationFailedDataPoints) needsAttentionSections.push(`VALIDATION ERRORS:\n${validationFailedDataPoints}`);
        if (completelyMissingDataPoints) needsAttentionSections.push(`COMPLETELY MISSING:\n${completelyMissingDataPoints}`);

        const needsAttention = needsAttentionSections.join('\n\n');

        // Prepare RAG change context
        let ragChangeContext = "No";
        if (ragChanged && currentQuestion.hasRag && oldRagValue && newRagValue && oldRagValue !== newRagValue) {
            ragChangeContext = `Yes - the user rejected "${oldRagValue}". Based on their response, the AI's best guess has been updated to "${newRagValue}". You should acknowledge that "${oldRagValue}" wasn't the right fit and ask if "${newRagValue}" is a better match.`;
        }

        let prompt = prompts['interview-followUpQuestion']
            .replace('${originalQuestion}', originalQuestionText || currentQuestion.questionText || '')
            .replace('${whyWeAsk}', currentQuestion.whyWeAsk || '')
            .replace('${helpIfUserIsStuck}', currentQuestion.helpIfUserIsStuck || '')
            .replace('${userResponse}', userResponse || '')
            .replace('${confidentDataPoints}', confidentDataPoints)
            .replace('${needsAttention}', needsAttention)
            .replace('${ragChanged}', ragChangeContext);

        console.log("=== FOLLOW-UP QUESTION PROMPT ===");
        console.log(prompt);
        console.log("=================================");

        console.time('Follow-up Question Generation');
        
        const followUpQuestion = await openAIController.makeCompletion(
            [{role: "system", content: prompt}],
            null,
            "gpt-4.1-mini-2025-04-14"
        );

        console.timeEnd('Follow-up Question Generation');
        
        console.log("=== GENERATED FOLLOW-UP ===");
        console.log(followUpQuestion);
        console.log("===========================");
        
        return followUpQuestion;
        
    } catch (error) {
        console.error("Error generating follow-up question:", error);
        // Return a generic fallback
        return "Could you provide a bit more detail about that?";
    }
}

function determineNextQuestion(chat) {
    try {
        console.log("Determining next question...");

        // Get all potential questions
        const potentialQuestions = chat.potentialQuestions || [];

        if (potentialQuestions.length === 0) {
            console.log("No more potential questions - interview complete");
            return {
                isInterviewComplete: true,
                questionText: "Thank you for taking the time to provide such thoughtful answers to my questions. I'm generating a program for you now."
            };
        }

        // Filter questions that satisfy display logic
        const fairGameQuestions = potentialQuestions.filter(question => {
            const isEligible = evaluateDisplayLogic(question.displayLogic, chat.dataPoints);
            // console.log(`Question "${question.questionText}" is ${isEligible ? 'eligible' : 'not eligible'}`);
            return isEligible;
        });

        if (fairGameQuestions.length === 0) {
            console.log("No questions currently satisfy display logic - interview complete");
            return {
                isInterviewComplete: true,
                questionText: "Thank you for taking the time to provide such thoughtful answers to my questions. I'm generating a program for you now."
            };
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

        // Reset user message count for new question (used for escape condition tracking)
        nextQuestion.userMessageCount = 0;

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
    console.time('⏱️ DB: Find chat');
    const chat = await Interview.findById(chatId);
    console.timeEnd('⏱️ DB: Find chat');

    if (!chat) {
        return res.status(404).send('Chat not found');
    }

    const currentQuestion = chat.currentQuestion;
    const answeredQuestionId = currentQuestion?.questionId || currentQuestion?._id || null;
    let questionDataPoints;
    let requiredDataPoints, optionalDataPoints;

    // For layered extraction, only validate against targeted data points
    if (extraction.isLayered && extraction.targetedDataPointNames) {
        console.log("Layered extraction detected - filtering to targeted data points:", extraction.targetedDataPointNames);
        console.time('⏱️ Filter targeted data points');

        // Get all data points from the interview
        const allInterviewDataPoints = chat.dataPoints || [];

        // Filter to only the data points that were targeted in executed branches
        const targetedDataPoints = allInterviewDataPoints.filter(dp =>
            extraction.targetedDataPointNames.includes(dp.name)
        );
        console.timeEnd('⏱️ Filter targeted data points');

        // Get the question's data point metadata to determine which are required
        const questionDataPointMap = new Map();
        currentQuestion.dataPoints.forEach(dp => {
            questionDataPointMap.set(dp.dataPointName, dp.isRequired);
        });

        // Split targeted data points into required/optional based on question metadata
        requiredDataPoints = targetedDataPoints.filter(dp =>
            questionDataPointMap.get(dp.name) === true
        );
        optionalDataPoints = targetedDataPoints.filter(dp =>
            questionDataPointMap.get(dp.name) !== true
        );

        questionDataPoints = [...requiredDataPoints, ...optionalDataPoints];

        console.log(`Validating against ${questionDataPoints.length} targeted data points (${requiredDataPoints.length} required, ${optionalDataPoints.length} optional)`);
    } else {
        // Standard extraction - use all question data points
        const result = retrieveQuestionDataPoints(currentQuestion, chat);
        requiredDataPoints = result.requiredDataPoints;
        optionalDataPoints = result.optionalDataPoints;
        questionDataPoints = [...requiredDataPoints, ...optionalDataPoints];
    }

    const { dataPoints, observations, excelOnly } = extraction;

    // Process Data Points
    console.time('⏱️ Process data points');
    const results = await processDataPoints(dataPoints, questionDataPoints);
    console.timeEnd('⏱️ Process data points');

    // CHECK FOR FAILED DATA POINTS AND RETRY
    if (results.failed && results.failed.length > 0) {
        console.log(`Initial extraction had ${results.failed.length} failed data points. Attempting retry...`);

        // Get user response from current question for retry context
        const userResponse = currentQuestion.responses && currentQuestion.responses.length > 0
            ? currentQuestion.responses[currentQuestion.responses.length - 1].message
            : '';

        try {
            // Attempt to retry failed data points
            // Note: excelData not available here (cleared from session), but excelOnly flag helps indicate context
            console.time('⏱️ Retry data extraction');
            const retryResults = await retryDataExtraction(
                userResponse,
                results.failed,
                currentQuestion,
                chat,
                '', // excelData not available
                excelOnly || false
            );
            console.timeEnd('⏱️ Retry data extraction');
            
            if (retryResults.dataPoints && retryResults.dataPoints.length > 0) {
                console.log(`Retry successful for ${retryResults.dataPoints.length} data points`);
                
                // Process the retried data points
                const retryProcessResults = await processDataPoints(retryResults.dataPoints, questionDataPoints);
                
                // Merge successful retries back into passed results
                results.passed.push(...retryProcessResults.passed);

                // Merge retry snapshots into main snapshots
                if (retryProcessResults.snapshots && retryProcessResults.snapshots.length > 0) {
                    results.snapshots.push(...retryProcessResults.snapshots);
                }

                // Keep track of data points that still failed after retry
                const stillFailed = retryProcessResults.failed;
                results.failed = stillFailed;
                
                // Add any new observations from retry
                if (retryResults.observations && retryResults.observations.length > 0) {
                    observations.push(...retryResults.observations);
                }
                
                console.log(`After retry: ${retryProcessResults.passed.length} additional successful, ${stillFailed.length} still failed`);
            }
        } catch (retryError) {
            console.error("Error during data point retry:", retryError);
            // Continue with original results if retry fails
        }
    }

    // Attach data point snapshots to current question for go-back feature
    // These accumulate across follow-ups until the question is finally answered
    if (results.snapshots && results.snapshots.length > 0) {
        if (!currentQuestion.dataPointSnapshot) {
            currentQuestion.dataPointSnapshot = [];
        }
        currentQuestion.dataPointSnapshot.push(...results.snapshots);
        console.log(`Attached ${results.snapshots.length} data point snapshots to current question`);
    }

    // Track if RAG value changed during calculations (for prescriptive follow-ups)
    const ragValueBeforeCalculations = currentQuestion.ragValue;
    const questionTextBeforeCalculations = currentQuestion.questionText;
    let ragChangedDuringCalculations = false;

    if (results.passed.length > 0) {
        console.log(`Total of ${results.passed.length} passed data points to integrate into chat`);
        // console.log(results.passed.map(dp => `- ${dp.key}: ${dp.hasPostCalculation}`).join('\n'));
        const postCalculationDataPoints = results.passed.filter(dp => dp.hasPostCalculation === true);
        if (postCalculationDataPoints.length > 0) {
            console.log("There are datapoints with postcalculations to process:");
            console.log(postCalculationDataPoints.map(dp => `- ${dp.key} (PostCalcID: ${dp.postCalculationId})`).join('\n'));
            // Process post-calculations for each relevant data point
            console.time('⏱️ Post-calculation data points');
            for (let dp of postCalculationDataPoints) {
                await questionCalculation(dp.postCalculationId, chat);
            }
            console.timeEnd('⏱️ Post-calculation data points');

            // Sync results.passed with updated chat.dataPoints values
            // This ensures the assembly prompt gets the calculated values, not the original extracted values
            for (let dp of results.passed) {
                const updatedDp = chat.dataPoints.find(cdp => cdp.key === dp.key);
                if (updatedDp && updatedDp.value !== dp.value) {
                    console.log(`Syncing ${dp.key}: ${dp.value} → ${updatedDp.value}`);
                    dp.value = updatedDp.value;
                }
            }

            // Check if RAG value changed after calculations
            if (currentQuestion.hasRag && currentQuestion.ragValue !== ragValueBeforeCalculations) {
                ragChangedDuringCalculations = true;
                console.log(`RAG value changed during calculations: "${ragValueBeforeCalculations}" → "${currentQuestion.ragValue}"`);
            }
        }
    }
    
    const { allAnswered, missingDataPoints } = isQuestionAnswered(requiredDataPoints, results.passed);

    let nextQuestion;
    let shouldWeSummarizeQuestion = false;
    let isFollowUp = false;

    if (allAnswered === true) {
        // All required data points answered - move to next question
        if (currentQuestion.hasPostCalculation) {
            console.log("*****************")
            console.log("Current question has post-calculation. Performing calculations...");
            const postCalculationId = currentQuestion.postCalculationId;
            console.time('⏱️ Question post-calculation');
            const postCalcResult = await questionCalculation(postCalculationId, chat);
            console.timeEnd('⏱️ Question post-calculation');
            console.log("*****************")

            // Check if post-calculation triggered a rewind
            if (postCalcResult && postCalcResult.triggerRewind) {
                console.log(`Post-calculation triggered rewind to question: ${postCalcResult.targetQuestionId}`);
                return await executeCalculationRewind(chat, currentQuestion, observations, chatId, postCalcResult);
            }
        }

        chat.questionsAsked.push(currentQuestion);
        console.log("All required data points answered. Determining Next Question...");

        console.time('⏱️ Determine next question');
        nextQuestion = determineNextQuestion(chat);
        console.timeEnd('⏱️ Determine next question');

        // Check if interview is complete
        if (nextQuestion && nextQuestion.isInterviewComplete) {
            console.log("🎉 Interview is complete! Flagging for program generation...");
            shouldWeSummarizeQuestion = true;

            // Save observations and return early
            console.time('⏱️ DB: Save chat (interview complete)');
            const updateFields = {};

            if (observations.length > 0) {
                updateFields.$push = { observations: { $each: observations } };
            }

            if (chat.isModified('dataPoints')) {
                updateFields.$set = updateFields.$set || {};
                updateFields.$set.dataPoints = chat.dataPoints;
            }
            if (chat.isModified('industry')) {
                updateFields.$set = updateFields.$set || {};
                updateFields.$set.industry = chat.industry;
            }
            if (chat.isModified('workStyle')) {
                updateFields.$set = updateFields.$set || {};
                updateFields.$set.workStyle = chat.workStyle;
            }

            await Interview.updateOne({ _id: chatId }, updateFields);
            console.timeEnd('⏱️ DB: Save chat (interview complete)');

            return { nextQuestion, passedDataPoints: results.passed, shouldWeSummarizeQuestion, isFollowUp: false, answeredQuestionId };
        }

        if (nextQuestion.hasPreCalculation) {
            console.log("Next question has pre-calculation. Performing calculations...");
            const preCalculationId = nextQuestion.preCalculationId;
            console.time('⏱️ Question pre-calculation');
            const calculation = await questionCalculation(preCalculationId, chat, nextQuestion);
            console.timeEnd('⏱️ Question pre-calculation');

            console.log("Pre-calculation result:", calculation);

            if (nextQuestion.hasSpecialInput) {
                console.log("Next question has special input. Saving special input data...");
                nextQuestion.specialInputData = calculation
            }

            // Mark currentQuestion as modified so Mongoose saves the RAG value replacements
            chat.currentQuestion = nextQuestion;
            console.log("*****************")
        }

        console.log("Next Question:", nextQuestion?.questionText);
        shouldWeSummarizeQuestion = true;
        
    } else {
        // Not all required data points answered - check for escape condition or generate follow-up
        console.log("Not all required data points answered...");
        isFollowUp = true;

        const MAX_USER_MESSAGES = 3;
        const userMessageCount = currentQuestion.userMessageCount || 0;
        console.log(`User message count for this question: ${userMessageCount}`);

        // Check if escape condition should trigger (based on total user messages, not just follow-ups)
        if (userMessageCount >= MAX_USER_MESSAGES &&
            currentQuestion.escapeCondition &&
            currentQuestion.escapeCondition.type) {

            console.log(`Max user messages (${MAX_USER_MESSAGES}) reached. Triggering escape: ${currentQuestion.escapeCondition.type}`);

            if (currentQuestion.escapeCondition.type === 'route') {
                return await executeRouteEscape(chat, currentQuestion, observations, chatId);
            } else if (currentQuestion.escapeCondition.type === 'fallback') {
                return await executeFallbackEscape(chat, currentQuestion, observations, chatId);
            } else if (currentQuestion.escapeCondition.type === 'goBack') {
                return await executeGoBackEscape(chat, currentQuestion, observations, chatId);
            }
        }

        // Continue with normal follow-up generation
        console.log("Generating follow-up question...");

        // Get the user's response from the current question
        const userResponse = currentQuestion.responses && currentQuestion.responses.length > 0
            ? currentQuestion.responses[currentQuestion.responses.length - 1].message
            : '';

        // Combine required and optional data points for context
        const allDataPoints = [...requiredDataPoints, ...optionalDataPoints];

        console.time('⏱️ Generate follow-up question');
        const followUpQuestionText = await generateFollowUpQuestion(
            currentQuestion,
            userResponse,
            requiredDataPoints,
            allDataPoints,
            results.passed,
            results.failed,
            ragChangedDuringCalculations,
            ragValueBeforeCalculations,
            currentQuestion.ragValue,
            questionTextBeforeCalculations
        );
        console.timeEnd('⏱️ Generate follow-up question');

        nextQuestion = {
            questionText: followUpQuestionText
        };

        // Add observations and save
        console.time('⏱️ DB: Save chat (follow-up)');
        const updateFields = {};

        if (observations.length > 0) {
            updateFields.$push = { observations: { $each: observations } };
        }

        if (chat.isModified('dataPoints')) {
            updateFields.$set = updateFields.$set || {};
            updateFields.$set.dataPoints = chat.dataPoints;
        }

        // Save currentQuestion with updated snapshots and attempt count
        updateFields.$set = updateFields.$set || {};
        updateFields.$set.currentQuestion = currentQuestion;

        await Interview.updateOne({ _id: chatId }, updateFields);
        console.timeEnd('⏱️ DB: Save chat (follow-up)');

        return { nextQuestion, passedDataPoints: results.passed, shouldWeSummarizeQuestion, isFollowUp, answeredQuestionId };
    }

    // Add observations and save
    console.time('⏱️ DB: Save chat (main)');
    const updateFields = {};

    if (observations.length > 0) {
        updateFields.$push = { observations: { $each: observations } };
    }

    if (chat.isModified('dataPoints')) {
        updateFields.$set = updateFields.$set || {};
        updateFields.$set.dataPoints = chat.dataPoints;
    }
    if (chat.isModified('industry')) {
        updateFields.$set = updateFields.$set || {};
        updateFields.$set.industry = chat.industry;
    }
    if (chat.isModified('workStyle')) {
        updateFields.$set = updateFields.$set || {};
        updateFields.$set.workStyle = chat.workStyle;
    }
    if (chat.isModified('currentQuestion')) {
        updateFields.$set = updateFields.$set || {};
        updateFields.$set.currentQuestion = chat.currentQuestion;
    }
    if (chat.isModified('potentialQuestions')) {
        updateFields.$set = updateFields.$set || {};
        updateFields.$set.potentialQuestions = chat.potentialQuestions;
    }
    if (chat.isModified('questionsAsked')) {
        updateFields.$set = updateFields.$set || {};
        updateFields.$set.questionsAsked = chat.questionsAsked;
    }

    await Interview.updateOne({ _id: chatId }, updateFields);
    console.timeEnd('⏱️ DB: Save chat (main)');

    return { nextQuestion, passedDataPoints: results.passed, shouldWeSummarizeQuestion, answeredQuestionId };
}

/**
 * Execute a "route" escape - jump to a different question
 * Called when user cannot answer after max follow-up attempts
 */
async function executeRouteEscape(chat, currentQuestion, observations, chatId) {
    const escapeCondition = currentQuestion.escapeCondition;

    console.log("Executing ROUTE escape condition");

    // 1. Apply any setsDataPoints values
    if (escapeCondition.setsDataPoints && escapeCondition.setsDataPoints.length > 0) {
        for (const dpSet of escapeCondition.setsDataPoints) {
            const dataPoint = chat.dataPoints.find(dp => dp.name === dpSet.name);
            if (dataPoint) {
                dataPoint.value = dpSet.value;
                dataPoint.confidence = dpSet.confidence || 50;
                dataPoint.isAnswered = true;
                console.log(`Set data point ${dpSet.name} to ${dpSet.value} (confidence: ${dpSet.confidence})`);
            } else {
                console.warn(`Data point ${dpSet.name} not found in chat.dataPoints`);
            }
        }
    }

    // 2. Find the target question
    const targetQuestionId = escapeCondition.questionId;
    let targetQuestion = chat.potentialQuestions.find(q =>
        q._id && q._id.toString() === targetQuestionId.toString()
    );

    if (!targetQuestion) {
        // Question might be in the Questions collection (not yet in potential)
        targetQuestion = await Question.findById(targetQuestionId).lean();
        if (!targetQuestion) {
            console.error(`Route escape target question ${targetQuestionId} not found`);
            // Fall back to normal next question
            const fallbackNext = determineNextQuestion(chat);
            return {
                nextQuestion: fallbackNext,
                passedDataPoints: [],
                shouldWeSummarizeQuestion: true,
                isFollowUp: false,
                answeredQuestionId: currentQuestion._id
            };
        }
    }

    // 3. Remove target from potentialQuestions if present
    chat.potentialQuestions = chat.potentialQuestions.filter(q =>
        !q._id || q._id.toString() !== targetQuestionId.toString()
    );

    // 4. Mark current question as answered and add to questionsAsked
    currentQuestion.status = 'answered';
    chat.questionsAsked.push(currentQuestion);

    // 5. Set target as currentQuestion (reset userMessageCount to 0)
    targetQuestion.userMessageCount = 0;
    chat.currentQuestion = targetQuestion;

    // 6. Run pre-calculation if target question has one
    if (targetQuestion.hasPreCalculation) {
        console.log("Running pre-calculation for escape target question...");
        const calculation = await questionCalculation(targetQuestion.preCalculationId, chat, targetQuestion);
        if (targetQuestion.hasSpecialInput) {
            targetQuestion.specialInputData = calculation;
        }
    }

    // 7. Save changes
    console.time('⏱️ DB: Save chat (route escape)');
    const updateFields = {
        $set: {
            currentQuestion: chat.currentQuestion,
            potentialQuestions: chat.potentialQuestions,
            dataPoints: chat.dataPoints,
            questionsAsked: chat.questionsAsked
        }
    };

    if (observations.length > 0) {
        updateFields.$push = { observations: { $each: observations } };
    }

    await Interview.updateOne({ _id: chatId }, updateFields);
    console.timeEnd('⏱️ DB: Save chat (route escape)');

    console.log(`Route escape complete. Jumping to question: ${targetQuestion.shortQuestionText || targetQuestion.questionText.substring(0, 50)}`);

    return {
        nextQuestion: targetQuestion,
        passedDataPoints: [],
        shouldWeSummarizeQuestion: true,
        isFollowUp: false,
        answeredQuestionId: currentQuestion._id,
        wasEscapeTriggered: true,
        escapeType: 'route'
    };
}

/**
 * Execute a "fallback" escape - apply default values and continue normally
 * Called when user cannot answer after max follow-up attempts
 */
async function executeFallbackEscape(chat, currentQuestion, observations, chatId) {
    const escapeCondition = currentQuestion.escapeCondition;

    console.log("Executing FALLBACK escape condition");

    // 1. Apply fallback values to data points
    const appliedDataPoints = [];
    if (escapeCondition.fallbackValues && escapeCondition.fallbackValues.length > 0) {
        for (const fallback of escapeCondition.fallbackValues) {
            const dataPoint = chat.dataPoints.find(dp => dp.name === fallback.name);
            if (dataPoint) {
                dataPoint.value = fallback.value;
                dataPoint.confidence = fallback.confidence || 50;
                dataPoint.isAnswered = true;
                appliedDataPoints.push({
                    key: fallback.name,
                    value: fallback.value,
                    isAnswered: true
                });
                console.log(`Applied fallback value to ${fallback.name}: ${fallback.value} (confidence: ${fallback.confidence})`);
            } else {
                console.warn(`Data point ${fallback.name} not found in chat.dataPoints`);
            }
        }
    }

    // 2. Run post-calculation if question has one
    if (currentQuestion.hasPostCalculation) {
        console.log("Running post-calculation for escaped question...");
        await questionCalculation(currentQuestion.postCalculationId, chat);
    }

    // 3. Mark current question as answered and move to questionsAsked
    currentQuestion.status = 'answered';
    chat.questionsAsked.push(currentQuestion);

    // 4. Determine next question normally
    const nextQuestion = determineNextQuestion(chat);

    // 5. Run pre-calculation on next question if needed
    if (nextQuestion && !nextQuestion.isInterviewComplete && nextQuestion.hasPreCalculation) {
        console.log("Running pre-calculation for next question...");
        const calculation = await questionCalculation(nextQuestion.preCalculationId, chat, nextQuestion);
        if (nextQuestion.hasSpecialInput) {
            nextQuestion.specialInputData = calculation;
        }
    }

    // 6. Save changes
    console.time('⏱️ DB: Save chat (fallback escape)');
    const updateFields = {
        $set: {
            currentQuestion: chat.currentQuestion,
            potentialQuestions: chat.potentialQuestions,
            dataPoints: chat.dataPoints,
            questionsAsked: chat.questionsAsked
        }
    };

    if (observations.length > 0) {
        updateFields.$push = { observations: { $each: observations } };
    }

    await Interview.updateOne({ _id: chatId }, updateFields);
    console.timeEnd('⏱️ DB: Save chat (fallback escape)');

    console.log(`Fallback escape complete. Moving to next question.`);
    if (escapeCondition.fallbackExplanation) {
        console.log(`Fallback explanation: ${escapeCondition.fallbackExplanation}`);
    }

    return {
        nextQuestion: nextQuestion,
        passedDataPoints: appliedDataPoints,
        shouldWeSummarizeQuestion: true,
        isFollowUp: false,
        answeredQuestionId: currentQuestion._id,
        wasEscapeTriggered: true,
        escapeType: 'fallback',
        fallbackExplanation: escapeCondition.fallbackExplanation
    };
}

/**
 * Execute a "goBack" escape - go back to a previously answered question
 * Uses the existing goBackToQuestion function which reverts data points
 * Called when user cannot answer after max follow-up attempts
 */
async function executeGoBackEscape(chat, currentQuestion, observations, chatId) {
    const escapeCondition = currentQuestion.escapeCondition;
    const targetQuestionId = escapeCondition.questionId;

    console.log("Executing GOBACK escape condition");

    // 1. Apply any setsDataPoints values BEFORE going back
    // (these will be applied on top of the reverted state)
    const dataPointsToSetAfterRevert = [];
    if (escapeCondition.setsDataPoints && escapeCondition.setsDataPoints.length > 0) {
        for (const dpSet of escapeCondition.setsDataPoints) {
            dataPointsToSetAfterRevert.push({
                name: dpSet.name,
                value: dpSet.value,
                confidence: dpSet.confidence || 50
            });
        }
    }

    // 2. Save observations before goBack (goBack will save the chat)
    if (observations.length > 0) {
        chat.observations.push(...observations);
    }

    // 3. Call the existing goBackToQuestion function
    // This handles: reverting data points, moving questions back to potential,
    // and setting the target as currentQuestion
    // Pass preserveChatHistory=true so the conversation remains visible
    try {
        const goBackResult = await goBackToQuestion(chatId, targetQuestionId.toString(), true);

        if (!goBackResult.success) {
            console.error("goBackToQuestion failed");
            // Fall back to normal next question
            const fallbackNext = determineNextQuestion(chat);
            return {
                nextQuestion: fallbackNext,
                passedDataPoints: [],
                shouldWeSummarizeQuestion: true,
                isFollowUp: false,
                answeredQuestionId: currentQuestion._id
            };
        }

        // 4. Apply setsDataPoints on top of the reverted state
        if (dataPointsToSetAfterRevert.length > 0) {
            const updatedChat = await Interview.findById(chatId);
            for (const dpSet of dataPointsToSetAfterRevert) {
                const dataPoint = updatedChat.dataPoints.find(dp => dp.name === dpSet.name);
                if (dataPoint) {
                    dataPoint.value = dpSet.value;
                    dataPoint.confidence = dpSet.confidence;
                    dataPoint.isAnswered = true;
                    console.log(`Set data point ${dpSet.name} to ${dpSet.value} after goBack`);
                }
            }
            await updatedChat.save();
        }

        console.log(`GoBack escape complete. Returned to question: ${goBackResult.currentQuestion.shortQuestionText || goBackResult.currentQuestion.questionText.substring(0, 50)}`);

        return {
            nextQuestion: goBackResult.currentQuestion,
            passedDataPoints: [],
            shouldWeSummarizeQuestion: true,
            isFollowUp: false,
            answeredQuestionId: currentQuestion._id,
            wasEscapeTriggered: true,
            escapeType: 'goBack'
        };

    } catch (error) {
        console.error("Error in executeGoBackEscape:", error);
        // Fall back to normal next question
        const fallbackNext = determineNextQuestion(chat);
        return {
            nextQuestion: fallbackNext,
            passedDataPoints: [],
            shouldWeSummarizeQuestion: true,
            isFollowUp: false,
            answeredQuestionId: currentQuestion._id
        };
    }
}

/**
 * Execute a calculation-triggered rewind - go back to a previously answered question
 * based on the result of a post-calculation (e.g., continueWithBetaDistribution = false)
 * Similar to executeGoBackEscape but triggered by calculation result rather than escape condition
 */
async function executeCalculationRewind(chat, currentQuestion, observations, chatId, rewindResult) {
    const targetQuestionId = rewindResult.targetQuestionId;

    console.log("Executing CALCULATION REWIND");
    console.log(`  Reason: ${rewindResult.reason}`);
    console.log(`  Target question ID: ${targetQuestionId}`);

    // 1. Save observations before goBack (goBack will save the chat)
    if (observations.length > 0) {
        chat.observations.push(...observations);
    }

    // 2. Call the existing goBackToQuestion function
    // This handles: reverting data points, moving questions back to potential,
    // and setting the target as currentQuestion
    // Pass preserveChatHistory=true so the conversation remains visible
    try {
        const goBackResult = await goBackToQuestion(chatId, targetQuestionId, true);

        if (!goBackResult.success) {
            console.error("goBackToQuestion failed in calculation rewind");
            // Fall back to normal next question
            chat.questionsAsked.push(currentQuestion);
            const fallbackNext = determineNextQuestion(chat);
            await chat.save();
            return {
                nextQuestion: fallbackNext,
                passedDataPoints: [],
                shouldWeSummarizeQuestion: true,
                isFollowUp: false,
                answeredQuestionId: currentQuestion._id
            };
        }

        console.log(`Calculation rewind complete. Returned to question: ${goBackResult.currentQuestion.shortQuestionText || goBackResult.currentQuestion.questionText.substring(0, 50)}`);

        return {
            nextQuestion: goBackResult.currentQuestion,
            passedDataPoints: [],
            shouldWeSummarizeQuestion: true,
            isFollowUp: false,
            answeredQuestionId: currentQuestion._id,
            wasCalculationRewind: true,
            rewindReason: rewindResult.reason
        };

    } catch (error) {
        console.error("Error in executeCalculationRewind:", error);
        // Fall back to normal next question
        chat.questionsAsked.push(currentQuestion);
        const fallbackNext = determineNextQuestion(chat);
        await chat.save();
        return {
            nextQuestion: fallbackNext,
            passedDataPoints: [],
            shouldWeSummarizeQuestion: true,
            isFollowUp: false,
            answeredQuestionId: currentQuestion._id
        };
    }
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

///////////////////////////////////////////
// Special Input Section
///////////////////////////////////////////

// Process Special Input - handles conditional spaces and other special input types
const processSpecialInput = async (specialInputData, chat) => {
    console.log("Processing special input:", specialInputData);
    
    switch (specialInputData.type) {
        case 'conditionalSpaces':
            return await processConditionalSpaces(specialInputData, chat);
        
        // Add other special input types here as needed
        default:
            throw new Error(`Unknown special input type: ${specialInputData.type}`);
    }
};

// Process Conditional Spaces - validates and adds selected spaces to interview
const processConditionalSpaces = async (specialInputData, chat) => {
    const { selectedSpaces, totalAvailable } = specialInputData;

    try {
        let summary = "";
        let spacesAdded = 0;
        let spaceNames = [];
        let manualQtySpaces = [];

        if (selectedSpaces.length === 0) {
            // User chose not to add any spaces - this is valid!
            summary = `The user chose not to add any of the ${totalAvailable} suggested spaces to their program.`;
        } else {
            // Handle both old format (array of IDs) and new format (array of objects with qty info)
            const isNewFormat = selectedSpaces.length > 0 && typeof selectedSpaces[0] === 'object';

            // Extract space IDs for lookup
            const spaceIds = isNewFormat
                ? selectedSpaces.map(s => s.spaceId)
                : selectedSpaces;

            // Create a map of qty settings by spaceId for quick lookup
            const qtySettingsMap = {};
            if (isNewFormat) {
                selectedSpaces.forEach(s => {
                    qtySettingsMap[s.spaceId] = {
                        useCalculated: s.useCalculated !== false, // Default to true
                        manualQty: s.manualQty || 1
                    };
                });
            }

            const validSpaces = await Space.find({
                '_id': { $in: spaceIds }
            });

            if (validSpaces.length !== spaceIds.length) {
                console.warn(`Some selected spaces not found. Expected: ${spaceIds.length}, Found: ${validSpaces.length}`);
            }

            const existingSpaceIds = chat.spaceLibrary.map(space => space._id.toString());

            // Process each space, applying qty overrides if specified
            const newSpaces = [];
            for (const space of validSpaces) {
                if (existingSpaceIds.includes(space._id.toString())) {
                    continue; // Skip duplicates
                }

                const qtySettings = qtySettingsMap[space._id.toString()];

                if (qtySettings && !qtySettings.useCalculated && qtySettings.manualQty) {
                    // User specified a manual quantity - override the allocation
                    // Set allocation to "X per 1 building" for fixed quantity
                    space.primaryAllocation = {
                        x: qtySettings.manualQty,
                        y: 1,
                        allocationUnit: 'building'
                    };
                    space.usePrimary = true;
                    manualQtySpaces.push(`${space.name} (qty: ${qtySettings.manualQty})`);
                }

                newSpaces.push(space);
            }

            chat.spaceLibrary.push(...newSpaces);
            await chat.save();

            spacesAdded = newSpaces.length;
            spaceNames = newSpaces.map(space => space.name);

            if (selectedSpaces.length === totalAvailable) {
                summary = `The user added all ${totalAvailable} suggested spaces to their space program.`;
            } else {
                summary = `The user added ${selectedSpaces.length} of ${totalAvailable} suggested spaces to their space program.`;
            }

            if (spaceNames.length > 0) {
                summary += ` The added spaces are: ${spaceNames.join(', ')}.`;
            }

            if (manualQtySpaces.length > 0) {
                summary += ` The following spaces have user-specified quantities: ${manualQtySpaces.join(', ')}.`;
            }
        }

        return {
            success: true,
            summary: summary,
            spacesAdded: spacesAdded,
            totalSelected: selectedSpaces.length,
            spaceNames: spaceNames
        };

    } catch (error) {
        console.error('Error processing conditional spaces:', error);
        return {
            success: false,
            summary: "There was an error processing the space selections.",
            error: error.message
        };
    }
};
///////////////////////////////////////////
///////////////////////////////////////////

async function retrieveRelevantObservations(observations, currentQuestionText, nextQuestionText) {
    try {
        // If we have 15 or fewer observations, return all of them
        if (!observations || observations.length <= 15) {
            console.log(`Only ${observations?.length || 0} observations - returning all`);
            return observations || [];
        }

        // Cap at last 25 observations to bound AI processing time
        const observationsToConsider = observations.length > 25
            ? observations.slice(-25)
            : observations;

        if (observations.length > 25) {
            console.log(`Capped observations from ${observations.length} to last 25 for relevance filtering`);
        }

        // Create indexed observations for the prompt
        const indexedObservations = observationsToConsider.map((obs, index) => `${index}: ${obs}`).join('\n');

        // Prepare the prompt
        let prompt = prompts['interview-retrieveRelevantObservations']
            .replace('${currentQuestion}', currentQuestionText || 'No current question')
            .replace('${nextQuestion}', nextQuestionText || 'No next question available')
            .replace('${indexedObservations}', indexedObservations)
            .replace('${totalObservations}', observationsToConsider.length.toString());

        // Define response format
        const responseFormat = {
            type: "json_schema",
            json_schema: {
                name: "relevant_observations_selection",
                strict: true,
                schema: {
                    type: "object",
                    properties: {
                        relevantIndices: {
                            type: "array",
                            description: "Array of observation indices (0-based) that are most relevant to the current context",
                            items: {
                                type: "integer",
                                minimum: 0,
                                maximum: observationsToConsider.length - 1
                            }
                        },
                        reasoning: {
                            type: "string",
                            description: "Brief explanation of why these observations were selected"
                        }
                    },
                    required: ["relevantIndices", "reasoning"],
                    additionalProperties: false
                }
            }
        };

        console.time('Relevant Observations Selection');

        const result = await openAIController.makeCompletion(
            [{role: "system", content: prompt}],
            responseFormat,
            "gpt-4.1-nano-2025-04-14"
        );

        console.timeEnd('Relevant Observations Selection');

        const parsed = JSON.parse(result);

        // Extract relevant observations using the selected indices (from the capped list)
        const relevantObservations = parsed.relevantIndices
            .filter(index => index >= 0 && index < observationsToConsider.length) // Validate indices
            .map(index => observationsToConsider[index]);

        console.log(`Selected ${relevantObservations.length} relevant observations out of ${observationsToConsider.length} considered (${observations.length} total)`);
        console.log(`Selection reasoning: ${parsed.reasoning}`);

        return relevantObservations;
        
    } catch (error) {
        console.error("Error in retrieveRelevantObservations:", error);
        // Fallback to most recent observations on error
        return observations.slice(-15);
    }
}

///////////////////////////////////////////
// OBSERVATION CLEANUP (Background task)
///////////////////////////////////////////

async function cleanupObservations(chatId) {
    try {
        // Refetch chat to avoid version conflicts with other concurrent saves
        const chat = await Interview.findById(chatId);
        if (!chat) {
            console.log('Cleanup: Chat not found');
            return;
        }

        // Only run cleanup if we have enough observations to warrant it
        if (!chat.observations || chat.observations.length <= 25) {
            console.log(`Skipping observation cleanup - only ${chat.observations?.length || 0} observations`);
            return;
        }

        console.log(`Starting observation cleanup for ${chat.observations.length} observations`);
        console.time('Observation Cleanup');

        // Format observations for the prompt
        const observationsList = chat.observations
            .map((obs, index) => `${index}: ${obs}`)
            .join('\n');

        // Prepare the prompt
        let prompt = prompts['interview-cleanupObservations']
            .replace('${observations}', observationsList);

        // Define response format
        const responseFormat = {
            type: "json_schema",
            json_schema: {
                name: "observation_cleanup",
                strict: true,
                schema: {
                    type: "object",
                    properties: {
                        needsUpdate: {
                            type: "boolean",
                            description: "Whether the observations need to be updated"
                        },
                        observations: {
                            type: "array",
                            description: "Consolidated observations array (only if needsUpdate is true)",
                            items: {
                                type: "string"
                            }
                        }
                    },
                    required: ["needsUpdate", "observations"],
                    additionalProperties: false
                }
            }
        };

        const result = await openAIController.makeCompletion(
            [{ role: "system", content: prompt }],
            responseFormat,
            "gpt-4.1-mini-2025-04-14"
        );

        console.timeEnd('Observation Cleanup');

        const parsed = JSON.parse(result);

        if (parsed.needsUpdate && parsed.observations && parsed.observations.length > 0) {
            const previousCount = chat.observations.length;
            chat.observations = parsed.observations;
            await chat.save();
            console.log(`Observation cleanup complete: ${previousCount} -> ${parsed.observations.length} observations`);
        } else {
            console.log('Observation cleanup: No changes needed');
        }

    } catch (error) {
        console.error("Error in cleanupObservations:", error);
        // Silent failure - this is a background optimization, don't disrupt the interview
    }
}

///////////////////////////////////////////
// CHAT TITLE/DESCRIPTION GENERATION (Background task)
///////////////////////////////////////////

async function generateChatTitleDescription(chat) {
    try {
        console.log("Generating chat title and description from conversation context...");

        // Extract only the industry archetype data point (the only real one we have)
        const industryArchetypeDP = chat.dataPoints.find(dp => dp.name === 'industryArchetype');
        const industryContext = industryArchetypeDP?.value
            ? `INDUSTRY IDENTIFIED: ${industryArchetypeDP.value}`
            : '';

        // Get user messages from chat history - this is where all the real info is
        const userMessages = chat.chatHistory
            .filter(msg => msg.messageType === 'user')
            .map(msg => msg.message)
            .join('\n\n');

        // Build prompt - AI extracts everything from the actual conversation
        const prompt = prompts['interview-generateChatTitle']
            .replace('${industryContext}', industryContext)
            .replace('${chatHistory}', userMessages);

        // Define response schema
        const responseFormat = {
            type: "json_schema",
            json_schema: {
                name: "chat_title_generation",
                strict: true,
                schema: {
                    type: "object",
                    properties: {
                        title: {
                            type: "string",
                            description: "Concise, memorable title for the chat (2-4 words, max 60 characters)"
                        },
                        description: {
                            type: "string",
                            description: "Brief summary of what this chat is about (1-2 sentences, max 150 characters)"
                        }
                    },
                    required: ["title", "description"],
                    additionalProperties: false
                }
            }
        };

        // Make AI call using nano model for simple summarization
        const response = await openAIController.makeCompletion(
            [{ role: "user", content: prompt }],
            responseFormat,
            "gpt-4.1-nano-2025-04-14"
        );

        const result = JSON.parse(response);

        // Update interview with generated title and description
        chat.name = result.title;
        chat.description = result.description;
        chat.markModified('name');
        chat.markModified('description');
        await chat.save();

        console.log(`Generated title: "${result.title}"`);
        console.log(`Generated description: "${result.description}"`);

        return result;

    } catch (error) {
        console.error("Error generating chat title:", error);
        // Fallback to default values
        const date = new Date(chat.dateCreated);
        chat.name = `Workplace Interview (${date.toLocaleDateString('en-US', {
            month: '2-digit',
            day: '2-digit',
            year: '2-digit'
        })})`;
        chat.description = "Workplace planning conversation";
        chat.markModified('name');
        chat.markModified('description');
        await chat.save();

        return { title: chat.name, description: chat.description };
    }
}

async function assembleResponseStreaming(layer1Response, currentQuestion, passedDataPoints, observations, nextQuestion, componentAnswers = [], specialInputSummary = '', specialInputDetails = null, lastUserResponse = '') {
    try {
        // Same prompt preparation as before 
        let dataPointsSection = "No data extracted";
        if (passedDataPoints && passedDataPoints.length > 0) {
            const meaningfulDataPoints = passedDataPoints.filter(dp => dp.confidence >= 0.6);
            if (meaningfulDataPoints.length > 0) {
                dataPointsSection = meaningfulDataPoints
                    .map(dp => {
                        // Stringify arrays and objects for readable display
                        let displayValue = dp.value;
                        if (Array.isArray(dp.value)) {
                            displayValue = JSON.stringify(dp.value, null, 2);
                        } else if (typeof dp.value === 'object' && dp.value !== null) {
                            displayValue = JSON.stringify(dp.value, null, 2);
                        }
                        return `- ${dp.key}: ${displayValue} (confidence: ${Math.round(dp.confidence * 100)}%), description: ${dp.description || ''}`;
                    })
                    .join('\n');
            }
        }

        let observationsSection = "No observations";
        if (observations && observations.length > 0) {
            observationsSection = observations
                .map(obs => `- ${obs}`)
                .join('\n');
        }

        let componentAnswersSection = "No component answers";
        if (componentAnswers && componentAnswers.length > 0) {
            // Only include components that have answers
            const answerableComponents = componentAnswers.filter(comp => comp.canAnswer && comp.answer);
            if (answerableComponents.length > 0) {
                componentAnswersSection = answerableComponents
                    .map(comp => {
                        // Handle misc (greetings/chit-chat) differently from questions
                        if (comp.type === 'misc') {
                            return `- User said: "${comp.detail || comp.question}"\n  Respond: ${comp.answer}`;
                        }
                        const questionText = comp.question || comp.detail || '(question)';
                        return `- User asked: "${questionText}"\n  Answer: ${comp.answer}`;
                    })
                    .join('\n\n');
            }
        }

        let specialInputSection = "No special input actions";
        if (specialInputSummary && specialInputSummary.trim()) {
            specialInputSection = specialInputSummary;
        }

        // In assembleResponseStreaming, add:
        let specialInputContext = "No special input context";
        if (specialInputDetails) {
            specialInputContext = `Available spaces: ${specialInputDetails.totalAvailable}, Selected: ${specialInputDetails.totalSelected}, Added to program: ${specialInputDetails.spacesAdded}`;
            if (specialInputDetails.spaceNames && specialInputDetails.spaceNames.length > 0) {
                specialInputContext += `, Space names: ${specialInputDetails.spaceNames.join(', ')}`;
            }
        }

        let prompt = prompts['interview-responseAssembly']
            .replace('${currentQuestion}', currentQuestion.questionText || '')
            .replace('${lastUserResponse}', lastUserResponse || '')
            .replace('${whyWeAsk}', currentQuestion.whyWeAsk || '')
            .replace('${nextQuestion}', JSON.stringify(nextQuestion) || 'No new question found.')
            .replace('${dataPointsSection}', dataPointsSection)
            .replace('${observationsSection}', observationsSection)
            .replace('${componentAnswersSection}', componentAnswersSection)
            .replace('${specialInputSummary}', specialInputSection)
            .replace('${specialInputContext}', specialInputContext);

        console.time('Layer 4 - Response Assembly (Streaming)');

        console.log("=== RESPONSE ASSEMBLY PROMPT ===");
        console.log(prompt);
        console.log("===============================================");
        console.log("===============================================");
        console.log("===============================================");
        
        // Call with streaming = true
        const stream = await openAIController.makeCompletion(
            [{role: "system", content: prompt}],
            null,
            "gpt-4.1-2025-04-14",
            true // Enable streaming
        );

        console.timeEnd('Layer 4 - Response Assembly (Streaming)');
        
        return stream;
        
    } catch (error) {
        console.error("Error in assembleResponseStreaming:", error);
        throw error;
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
                description: found.description || '',
                confidence: found.confidence,
                mustBeTrueToContinue: found.mustBeTrueToContinue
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
                        description: "30-50 word summary of how responses impact the space program, considering confidence levels and critical flags"
                    },
                    observations: {
                        type: "string",
                        description: "30-50 word summary of user observations for this question"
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
            .map(dp => {
                let flags = [];
                if (dp.confidence) flags.push(`confidence: ${Math.round(dp.confidence * 100)}%`);
                if (dp.mustBeTrueToContinue) flags.push('critical');

                const flagsStr = flags.length > 0 ? ` [${flags.join(', ')}]` : '';
                return `- ${dp.key}: ${dp.value}${flagsStr}\n  Description: ${dp.description || ''}`;
            })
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
      "gpt-4.1-mini-2025-04-14",
      false
    );

    const parsedSummaries = JSON.parse(summaries);

    // console.log("=== PARSED SUMMARIES ===");
    // console.log(parsedSummaries);
    // console.log("========================");

    return {
      summary: parsedSummaries["summary"],
      implications: parsedSummaries["implications"],
      observationsSummary: parsedSummaries["observations"]
    };
}

////////////////////////////////////
// Calculation and RAG Functions
////////////////////////////////////

async function calculateShowUpRate(chat) {
    const calculationMethod = chat.dataPoints.find(dp => dp.name === 'showUpCalculationMethod')?.value;

    let planningShowUpRate = null;

    switch (calculationMethod) {
        case 'betaDistribution':
            const avgShowUp = chat.dataPoints.find(dp => dp.name === 'avgShowUp')?.value;
            const sdShowUp = chat.dataPoints.find(dp => dp.name === 'sdShowUp')?.value;
            const riskThreshold = chat.dataPoints.find(dp => dp.name === 'riskThreshold')?.value;

            const betaResult = occupancyPlanner.calculateOccupancyData_betaDistribution(avgShowUp, sdShowUp, riskThreshold);
            planningShowUpRate = betaResult.planningShowUp;

            chat.dataPoints.find(dp => dp.name === 'planningShowUpRate').value = planningShowUpRate;
            
            return planningShowUpRate;
        
        case 'employeeSegmentation':
            const inOfficePolicy = chat.dataPoints.find(dp => dp.name === 'inOfficePolicy')?.value;

            const wfhPreference = {
                'zeroDays': chat.dataPoints.find(dp => dp.name === 'wfhPreferenceZeroDays')?.value || 0,
                'oneDay': chat.dataPoints.find(dp => dp.name === 'wfhPreferenceOneDay')?.value || 0,
                'twoDays': chat.dataPoints.find(dp => dp.name === 'wfhPreferenceTwoDays')?.value || 0,
                'threeDays': chat.dataPoints.find(dp => dp.name === 'wfhPreferenceThreeDays')?.value || 0,
                'fourDays': chat.dataPoints.find(dp => dp.name === 'wfhPreferenceFourDays')?.value || 0,
                'fiveDays': chat.dataPoints.find(dp => dp.name === 'wfhPreferenceFiveDays')?.value || 0
            };

            if (inOfficePolicy === 'fullEmployeeChoice') {
                const { planningShowUpRate: planningRate, mon, tues, wed, thur, fri } = occupancyPlanner.calculateOccupancyData_employeeSegmentationFullEmployeeChoice(wfhPreference);

                chat.dataPoints.find(dp => dp.name === 'expectedShowUpMonday').value = mon;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpTuesday').value = tues;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpWednesday').value = wed;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpThursday').value = thur;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpFriday').value = fri;

                planningShowUpRate = planningRate;
                chat.dataPoints.find(dp => dp.name === 'planningShowUpRate').value = planningShowUpRate;

                return planningShowUpRate;
            }

            if (inOfficePolicy === 'minDays') {
                const minDays = chat.dataPoints.find(dp => dp.name === 'minDays')?.value;
                const compliance = chat.dataPoints.find(dp => dp.name === 'compliance')?.value;

                const { max, mon, tues, wed, thur, fri } = occupancyPlanner.calculateOccupancyData_employeeSegmentationMinDays(wfhPreference, compliance, minDays);

                chat.dataPoints.find(dp => dp.name === 'expectedShowUpMonday').value = mon;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpTuesday').value = tues;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpWednesday').value = wed;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpThursday').value = thur;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpFriday').value = fri;

                planningShowUpRate = max;
                chat.dataPoints.find(dp => dp.name === 'planningShowUpRate').value = planningShowUpRate;

                return planningShowUpRate;
            }

            if (inOfficePolicy === 'specificDaysAndMinDays') {
                const minDays = chat.dataPoints.find(dp => dp.name === 'minDays')?.value;
                const compliance = chat.dataPoints.find(dp => dp.name === 'compliance')?.value;
                const usesShifts = chat.dataPoints.find(dp => dp.name === 'usesShifts')?.value;
                
                let shifts = [];
                let shiftCount = 1;
                
                if (usesShifts === true) {
                    shiftCount = chat.dataPoints.find(dp => dp.name === 'shiftCount')?.value || 1;
                }

                // Build shifts array from dataPoints
                for (let i = 1; i <= shiftCount; i++) {
                    const shift = {
                        portion: chat.dataPoints.find(dp => dp.name === `shift${i}Portion`)?.value || 0,
                        mon: chat.dataPoints.find(dp => dp.name === `shift${i}Monday`)?.value || false,
                        tues: chat.dataPoints.find(dp => dp.name === `shift${i}Tuesday`)?.value || false,
                        wed: chat.dataPoints.find(dp => dp.name === `shift${i}Wednesday`)?.value || false,
                        thur: chat.dataPoints.find(dp => dp.name === `shift${i}Thursday`)?.value || false,
                        fri: chat.dataPoints.find(dp => dp.name === `shift${i}Friday`)?.value || false
                    };
                    shifts.push(shift);
                }

                const { max, mon, tues, wed, thur, fri } = occupancyPlanner.calculateOccupancyData_employeeSegmentationSpecificDaysMinDays(
                    wfhPreference, shifts, usesShifts, compliance, minDays
                );

                chat.dataPoints.find(dp => dp.name === 'expectedShowUpMonday').value = mon;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpTuesday').value = tues;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpWednesday').value = wed;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpThursday').value = thur;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpFriday').value = fri;

                planningShowUpRate = max;
                chat.dataPoints.find(dp => dp.name === 'planningShowUpRate').value = planningShowUpRate;

                return planningShowUpRate;
            }

            if (inOfficePolicy === 'specificDaysOnly') {
                const compliance = chat.dataPoints.find(dp => dp.name === 'compliance')?.value;
                const usesShifts = chat.dataPoints.find(dp => dp.name === 'usesShifts')?.value;
                
                let shifts = [];
                let shiftCount = 1;
                
                if (usesShifts === true) {
                    shiftCount = chat.dataPoints.find(dp => dp.name === 'shiftCount')?.value || 1;
                }

                // Build shifts array from dataPoints
                for (let i = 1; i <= shiftCount; i++) {
                    const shift = {
                        portion: chat.dataPoints.find(dp => dp.name === `shift${i}Portion`)?.value || 0,
                        mon: chat.dataPoints.find(dp => dp.name === `shift${i}Monday`)?.value || false,
                        tues: chat.dataPoints.find(dp => dp.name === `shift${i}Tuesday`)?.value || false,
                        wed: chat.dataPoints.find(dp => dp.name === `shift${i}Wednesday`)?.value || false,
                        thur: chat.dataPoints.find(dp => dp.name === `shift${i}Thursday`)?.value || false,
                        fri: chat.dataPoints.find(dp => dp.name === `shift${i}Friday`)?.value || false
                    };
                    shifts.push(shift);
                }

                const { max, mon, tues, wed, thur, fri } = occupancyPlanner.calculateOccupancyData_employeeSegmentationSpecificDaysOnly(
                    wfhPreference, shifts, usesShifts, compliance
                );

                chat.dataPoints.find(dp => dp.name === 'expectedShowUpMonday').value = mon;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpTuesday').value = tues;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpWednesday').value = wed;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpThursday').value = thur;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpFriday').value = fri;

                planningShowUpRate = max;
                chat.dataPoints.find(dp => dp.name === 'planningShowUpRate').value = planningShowUpRate;

                return planningShowUpRate;
            }

            return planningShowUpRate;

        case 'peak':
            const peakPolicyVariation = chat.dataPoints.find(dp => dp.name === 'peakPolicyVariation')?.value;

            if (peakPolicyVariation === 'overallPeak') {
                const peaksOverallValue = chat.dataPoints.find(dp => dp.name === 'peaksOverallValue')?.value;
                planningShowUpRate = peaksOverallValue;
                chat.dataPoints.find(dp => dp.name === 'planningShowUpRate').value = planningShowUpRate;

                return planningShowUpRate;

            } else if (peakPolicyVariation === 'dotwPeak') {
                // Get peak values for each day that's included
                const peaks = {};
                const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
                
                days.forEach(day => {
                    const include = chat.dataPoints.find(dp => dp.name === `peaks${day}Include`)?.value;
                    if (include) {
                        const value = chat.dataPoints.find(dp => dp.name === `peaks${day}Value`)?.value;
                        peaks[day.toLowerCase()] = value;
                    }
                });

                // Set individual day values
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpMonday').value = peaks.monday || 0;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpTuesday').value = peaks.tuesday || 0;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpWednesday').value = peaks.wednesday || 0;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpThursday').value = peaks.thursday || 0;
                chat.dataPoints.find(dp => dp.name === 'expectedShowUpFriday').value = peaks.friday || 0;

                // Find the maximum peak value for planning
                const peakValues = Object.values(peaks);
                planningShowUpRate = peakValues.length > 0 ? Math.max(...peakValues) : 0;
                
                chat.dataPoints.find(dp => dp.name === 'planningShowUpRate').value = planningShowUpRate;

                return planningShowUpRate;
            }
            break;

        case 'fullAssigned':
            planningShowUpRate = 100;
            chat.dataPoints.find(dp => dp.name === 'planningShowUpRate').value = planningShowUpRate;
            return planningShowUpRate;

        case 'manual':
            // For manual, the planning show up rate should already be set in dataPoints
            planningShowUpRate = chat.dataPoints.find(dp => dp.name === 'planningShowUpRate')?.value;
            return planningShowUpRate;

        default:
            console.warn(`Unknown calculation method: ${calculationMethod}`);
            return null;
    }

    return planningShowUpRate;
}

function generateShowUpRateCommentary(planningShowUpRate, inOfficePolicy, inOfficePolicyBucket, isOpenToSharing) {
    // Convert to number if string
    const rate = typeof planningShowUpRate === 'string' ? parseFloat(planningShowUpRate) : planningShowUpRate;
    
    // Define thresholds for different policy buckets
    const thresholds = {
        traditional: { low: 65, high: 85, veryHigh: 95, sharingThreshold: 90 },
        lightHybrid: { low: 45, high: 75, veryHigh: 85, sharingThreshold: 80 },
        virtualFirst: { low: 30, high: 60, veryHigh: 70, sharingThreshold: 60 }
    };
    
    const current = thresholds[inOfficePolicyBucket];
    let baseMessage = '';
    
    // Critical validation checks first
    if (rate > 95 && inOfficePolicy !== 'fullTimeInOffice') {
        baseMessage = "A planning show-up rate over 95% is extremely high for any hybrid policy. This essentially means you're planning for nearly everyone to be in the office simultaneously, which may indicate your policy isn't being factored in correctly.";
    }
    else if (rate > 98) {
        baseMessage = "A planning show-up rate above 98% is very conservative and essentially means building for your entire population. This might be overkill unless you have mandatory all-hands events. Consider if planning for 90-95% with overflow strategies for rare peaks might be more cost-effective.";
    }
    // Policy-specific high rate warnings
    else if (inOfficePolicyBucket === 'virtualFirst' && rate > current.veryHigh) {
        baseMessage = `A ${rate}% planning rate seems quite high for a virtual-first policy. Virtual-first typically sees much lower peak attendance but not always.`;
    }
    else if (inOfficePolicyBucket === 'lightHybrid' && rate > current.veryHigh) {
        baseMessage = `A ${rate}% planning rate is on the high side for a light hybrid model. This suggests most of your team comes in on the same days, which can work but might indicate room for better day distribution by teams.`;
    }
    else if (inOfficePolicyBucket === 'traditional' && rate > current.veryHigh && inOfficePolicy === 'fullTimeInOffice') {
        baseMessage = `A ${rate}% planning rate is quite conservative, even for full-time in-office. Most traditional offices plan for 85-90% to account for vacation, sick days, and business travel. Planning above 95% means building for nearly perfect attendance.`;
    }
    // Policy-specific moderate high rate advisories
    else if (rate > current.high && rate <= current.veryHigh) {
        switch (inOfficePolicyBucket) {
            case 'virtualFirst':
                baseMessage = `A ${rate}% planning rate is moderately high for virtual-first. This suggests stronger office pull than typical - perhaps driven by client meetings, collaboration needs, or team events.`;
                break;
            case 'lightHybrid':
                baseMessage = `A ${rate}% planning rate indicates pretty high utilization for a light hybrid model. This suggests people are clustering their in-office days a bit or you just have a magnetic office!`;
                break;
            case 'traditional':
                baseMessage = `A ${rate}% planning rate is conservative but reasonable for traditional in-office policies. It's unlikely the office will often be over capacity with this level of planning.`;
                break;
        }
    }
    // Low rate warnings
    else if (rate < current.low) {
        const lowRateMessages = {
            traditional: `A ${rate}% planning rate seems low for a traditional in-office policy. To be clear, your planning show-up rate is almost always higher than your average show-up rate. This isn't to say this planning show-up rate is wrong, but it does suggest you're planning for a low percentage of your employees showing up for a traditional policy.`,
            lightHybrid: `A ${rate}% planning rate is on the lower end, even for a light hybrid policy. This suggests either strong work-from-home preference, poor policy compliance, or effective staggering of in-office days.`,
            virtualFirst: `A ${rate}% planning rate is fairly low but it aligns with virtual-first expectations, where the office serves more as a collaboration hub than primary workspace.`
        };
        baseMessage = lowRateMessages[inOfficePolicyBucket];
    }
    // Sweet spot confirmations (between low and high thresholds)
    else if (rate >= current.low && rate <= current.high) {
        const sweetSpotMessages = {
            traditional: `A ${rate}% planning rate is well-balanced for traditional in-office work - conservative enough to handle busy periods without overbuilding.`,
            lightHybrid: `A ${rate}% planning rate is reasonable for light hybrid policies - it accounts for the collaboration days when more people come in while recognizing the flexibility your policy provides.`,
            virtualFirst: `A ${rate}% planning rate works well for virtual-first - it ensures adequate space for collaboration events and peak days without overcommitting to office space.`
        };
        baseMessage = sweetSpotMessages[inOfficePolicyBucket];
    }
    // Fallback for edge cases
    else {
        baseMessage = `This ${rate}% planning rate seems reasonable for your ${inOfficePolicyBucket} policy.`;
    }
    
    // Desk sharing add-on commentary (only for specific high-rate scenarios)
    let sharingAddition = '';
    if (!isOpenToSharing && rate > current.veryHigh) {
        sharingAddition = ' I know you mentioned you weren\'t open to desk sharing, but even so this is a high show-up rate that will drive up your meeting room, focus space, and other shared area requirements significantly.';
    } else if (isOpenToSharing && rate >= current.sharingThreshold) {
        sharingAddition = ' Since you\'re open to desk sharing, you could potentially reduce the planning show up rate and still be covered by thinking in terms of workpoints and activity based working.';
    }
    
    return baseMessage + sharingAddition;
}

/**
 * Checks if a space meets size requirements based on flow type and value
 * @param {Object} sizeRequirements - The sizeRequirements object from interviewSpace
 * @param {string} flowType - Either 'headcount' or 'targetArea'/'area'
 * @param {number} flowValue - The parsed flow value to check against
 * @returns {boolean} - True if space meets requirements, false if it should be skipped
 */
function meetsSizeRequirements(sizeRequirements, flowType, flowValue) {
    // If no size requirements object, include space by default
    if (!sizeRequirements) {
        return true;
    }

    // Check if space has any actual size requirements defined
    const hasSizeRequirements =
        typeof sizeRequirements.minSf === 'number' ||
        typeof sizeRequirements.maxSf === 'number' ||
        typeof sizeRequirements.minHc === 'number' ||
        typeof sizeRequirements.maxHc === 'number';

    // If no actual size requirements specified, include space by default
    if (!hasSizeRequirements) {
        return true;
    }

    // Determine which min/max values to use based on flow type
    let min, max;
    if (flowType === 'headcount') {
        min = typeof sizeRequirements.minHc === 'number' ? sizeRequirements.minHc : -Infinity;
        max = typeof sizeRequirements.maxHc === 'number' ? sizeRequirements.maxHc : Infinity;
    } else {
        // Assume area/targetArea for non-headcount flows
        min = typeof sizeRequirements.minSf === 'number' ? sizeRequirements.minSf : -Infinity;
        max = typeof sizeRequirements.maxSf === 'number' ? sizeRequirements.maxSf : Infinity;
    }

    // Check if flowValue falls within range (handles cases with only min or only max)
    return flowValue >= min && flowValue <= max;
}

async function retrieveConditionalSpaces(conditionalSpaces, flowType, flowValue, source = 'unknown') {
    console.log(`=== START retrieveConditionalSpaces (${source}) ===`);
    console.log("Raw parameters received:");
    console.log("  flowType:", flowType, "| Type:", typeof flowType);
    console.log("  flowValue (raw):", flowValue, "| Type:", typeof flowValue);
    console.log(`  ${source} conditionalSpaces length:`, conditionalSpaces?.length || 0);

    // Parse flowValue as number if it's a string
    let parsedFlowValue = flowValue;
    if (typeof flowValue === 'string') {
        console.log("Converting flowValue from string to number...");
        parsedFlowValue = parseFloat(flowValue);
        console.log("  Parsed flowValue:", parsedFlowValue, "| Type:", typeof parsedFlowValue);

        if (isNaN(parsedFlowValue)) {
            console.log("ERROR: flowValue could not be parsed as a number!");
            return [];
        }
    } else if (typeof flowValue === 'number') {
        console.log("flowValue is already a number");
    } else {
        console.log("WARNING: flowValue is neither string nor number, type:", typeof flowValue);
    }

    let matchingSpaces = [];
    console.log("\n--- Processing each space ---");

    for (let i = 0; i < conditionalSpaces.length; i++) {
        const interviewSpace = conditionalSpaces[i];
        console.log(`\n[Space ${i + 1}/${conditionalSpaces.length}] Processing: "${interviewSpace.name}"`);
        console.log("  Full space object:", JSON.stringify(interviewSpace, null, 2));

        // Fetch the actual Space to get sizeRequirements from spaceSchema
        const spaceId = interviewSpace.referenceSpace?._id || interviewSpace.referenceSpace;
        const space = await Space.findById(spaceId);

        if (!space) {
            console.log("  ❌ Space not found - skipping");
            continue;
        }

        const sizeReq = space.sizeRequirements;
        console.log("  Size requirements from Space schema:", sizeReq);

        // Log each size requirement property if they exist
        if (sizeReq) {
            console.log("  Size requirement details:");
            console.log("    minSf:", sizeReq.minSf, "| Type:", typeof sizeReq.minSf);
            console.log("    maxSf:", sizeReq.maxSf, "| Type:", typeof sizeReq.maxSf);
            console.log("    minHc:", sizeReq.minHc, "| Type:", typeof sizeReq.minHc);
            console.log("    maxHc:", sizeReq.maxHc, "| Type:", typeof sizeReq.maxHc);
        }

        // Use helper function to determine if space meets requirements
        const meetsRequirements = meetsSizeRequirements(sizeReq, flowType, parsedFlowValue);
        console.log("  Meets size requirements:", meetsRequirements);

        if (meetsRequirements) {
            console.log("  ✅ SPACE ADDED to results!");
            matchingSpaces.push(interviewSpace);
        } else {
            console.log("  ❌ Space does not meet requirements - skipping");
        }
    }

    console.log("\n=== FINAL RESULTS ===");
    console.log("Total spaces processed:", conditionalSpaces.length);
    console.log("Matching spaces found:", matchingSpaces.length);
    console.log("Matching space names:", matchingSpaces.map(space => space.name));
    console.log("Full matchingSpaces result:", JSON.stringify(matchingSpaces, null, 2));
    console.log(`=== END retrieveConditionalSpaces (${source}) ===\n`);

    return matchingSpaces;
}

async function identifyConditionalSpacesFromSignals(chatHistory, industrySpaces = [], workStyleSpaces = [], flowType = null, flowValue = null) {
    console.log("=== identifyConditionalSpacesFromSignals ===");
    console.log("  flowType:", flowType);
    console.log("  flowValue:", flowValue);

    const userMessages = chatHistory.filter(msg => msg.messageType === "user");

    // Extract the space IDs that were already identified by industry and workStyle
    const industrySpaceIds = industrySpaces.length > 0
        ? industrySpaces.map(item => item.referenceSpace?.toString() || item.referenceSpace)
        : [];

    const workStyleSpaceIds = workStyleSpaces.length > 0
        ? workStyleSpaces.map(item => item.referenceSpace?.toString() || item.referenceSpace)
        : [];

    const excludedSpaceIds = [...new Set([...industrySpaceIds, ...workStyleSpaceIds])];

    const spaces = await Space.find();

    // Filter out spaces that were already identified by industry or workStyle
    const spacesNotAlreadyIdentified = spaces.filter(space =>
        !excludedSpaceIds.includes(space._id.toString())
    );

    // Filter spaces that have at least one signal (positive or negative, any level)
    // AND are marked as inPlayForConditional
    const spacesWithSignals = spacesNotAlreadyIdentified.filter(space => {
        // First check if space is eligible for conditional identification
        if (!space.inPlayForConditional) return false;

        const signals = space.signals;
        if (!signals) return false;
        // Check if any positive or negative signals arrays have length > 0
        const hasPositive = signals.positive &&
            (signals.positive.high.length > 0 ||
             signals.positive.medium.length > 0 ||
             signals.positive.low.length > 0);
        const hasNegative = signals.negative &&
            (signals.negative.high.length > 0 ||
             signals.negative.medium.length > 0 ||
             signals.negative.low.length > 0);
        return hasPositive || hasNegative;
    });

    console.log("  Spaces with signals (before size filter):", spacesWithSignals.length);

    // Apply size requirements filter if flowType and flowValue are provided
    let filteredSpaces = spacesWithSignals;
    if (flowType && flowValue) {
        console.log("  Applying size requirements filter...");

        // Parse flowValue if it's a string
        let parsedFlowValue = flowValue;
        if (typeof flowValue === 'string') {
            parsedFlowValue = parseFloat(flowValue);
        }

        filteredSpaces = spacesWithSignals.filter(space => {
            const meetsRequirements = meetsSizeRequirements(space.sizeRequirements, flowType, parsedFlowValue);
            console.log(`    - ${space.name}: ${meetsRequirements ? '✅ passes' : '❌ filtered out'}`);
            return meetsRequirements;
        });

        console.log("  Spaces after size filter:", filteredSpaces.length);
    } else {
        console.log("  No size filter applied (flowType or flowValue not provided)");
    }

    // Strip down spaces to only what we need for the prompt
    const simplifiedSpaces = filteredSpaces.map(space => ({
        name: space.name,
        signals: space.signals
    }));

    let prompt = prompts['interview-conditionalSpacesFromSignals']
        .replace('${userMessages}', JSON.stringify(userMessages.map(msg => msg.message)))
        .replace('${spacesWithSignals}', JSON.stringify(simplifiedSpaces));

    // console.log("Prompt: ")
    // console.log(prompt)

    const responseFormat = {
        type: "json_schema",
        json_schema: {
            name: "conditional_spaces_identification",
            strict: true,
            schema: {
                type: "object",
                properties: {
                    hasCandidates: {
                        type: "boolean",
                        description: "Whether any good candidates were identified."
                    },
                    identifiedSpaces: {
                        type: "array",
                        description: "Array of spaces that match signals found in user messages. Maximum 5 spaces.",
                        items: {
                            type: "object",
                            properties: {
                                spaceName: {
                                    type: "string",
                                    description: "The exact name of the identified space as provided in the input data."
                                },
                                whyIdentified: {
                                    type: "string",
                                    description: "User-facing explanation of why this space was identified based on what the user described."
                                },
                                confidenceLevel: {
                                    type: "string",
                                    enum: ["high", "medium"],
                                    description: "Confidence level of the match."
                                }
                            },
                            required: ["spaceName", "whyIdentified", "confidenceLevel"],
                            additionalProperties: false
                        }
                    }
                },
                required: ["hasCandidates", "identifiedSpaces"],
                additionalProperties: false
            }
        }
    };

    const response = await openAIController.makeCompletion(
        [{role: "user", content: prompt}],
        responseFormat,
        "gpt-4.1-mini-2025-04-14"
        // "gpt-4.1-2025-04-14"
    );

    console.log("Spaces from signals:")
    console.log(response)

    return JSON.parse(response);
}

// function setRag(question, ragValue, ragValueTwo = null) {
//     console.log("Setting RAG values...");
//     console.log(`RAG Value 1: ${ragValue}`);
//     if (ragValueTwo) {
//         console.log(`RAG Value 2: ${ragValueTwo}`);
//     }
//     if (question.questionText.includes('${rag}')) {
//         question.questionText = question.questionText.replace('${rag}', ragValue);
//     }

//     if (question.shortQuestionText.includes('${rag}')) {
//         question.shortQuestionText = question.shortQuestionText.replace('${rag}', ragValue);
//     }

//     if (ragValueTwo) {
//         console.log(`Replacing second RAG placeholder with value: ${ragValueTwo}`);
//         if (question.questionText.includes('${ragTwo}')) {
//             question.questionText = question.questionText.replace('${ragTwo}', ragValueTwo);
//         }

//         if (question.shortQuestionText.includes('${ragTwo}')) {
//             question.shortQuestionText = question.shortQuestionText.replace('${ragTwo}', ragValueTwo);
//         }
//     } else {
//         console.log("No second RAG value provided, skipping ${rag2} replacement.");
//     }
// }

async function extractHybridPolicyDataPoints(chat) {
    try {
        const inOfficePolicyValue = chat.dataPoints.find(dp => dp.name === 'inOfficePolicy')?.value;
        
        if (!inOfficePolicyValue || 
            inOfficePolicyValue === 'fullTimeInOffice' || 
            inOfficePolicyValue === 'fullEmployeeChoice') {
            console.log("No hybrid policy detected, skipping extraction");
            return;
        }

        // Get the previous message that led to the policy determination
        const previousMessage = chat.currentQuestion?.responses?.length > 0 
            ? chat.currentQuestion.responses[chat.currentQuestion.responses.length - 1].message
            : '';

        console.log("Previous Message: ", previousMessage);

        if (!previousMessage) {
            console.log("No previous message found, skipping extraction");
            return;
        }

        let dataPointsToFind = [];
        if (inOfficePolicyValue === 'minDays') {
            dataPointsToFind = [
                'minDays',
                'compliance'
            ];
        } else if (inOfficePolicyValue === 'specificDaysOnly') {
            dataPointsToFind = [
                'usesShifts',
                'shiftCount',
                'shift1Monday',
                'shift1Tuesday', 
                'shift1Wednesday',
                'shift1Thursday',
                'shift1Friday',
                'shift2Monday',
                'shift2Tuesday',
                'shift2Wednesday', 
                'shift2Thursday',
                'shift2Friday',
                'shift3Monday',
                'shift3Tuesday',
                'shift3Wednesday',
                'shift3Thursday',
                'shift3Friday',
                'compliance'
            ];
        } else if (inOfficePolicyValue === 'specificDaysAndMinDays') {
            dataPointsToFind = [
                'usesShifts',
                'shiftCount',
                'shift1Monday',
                'shift1Tuesday',
                'shift1Wednesday', 
                'shift1Thursday',
                'shift1Friday',
                'shift2Monday',
                'shift2Tuesday',
                'shift2Wednesday',
                'shift2Thursday', 
                'shift2Friday',
                'shift3Monday',
                'shift3Tuesday',
                'shift3Wednesday',
                'shift3Thursday',
                'shift3Friday',
                'compliance',
                'minDays'
            ];
        } else {
            console.log("Unrecognized policy type, skipping extraction");
            return;
        }

        // Get the actual data point definitions from chat.dataPoints
        let targetDataPoints = [];
        for (let dpName of dataPointsToFind) {
            const dp = chat.dataPoints.find(dp => dp.name === dpName);
            if (dp && !dp.isAnswered) { // Only include unanswered data points
                targetDataPoints.push(dp);
            }
        }

        if (targetDataPoints.length === 0) {
            console.log("No unanswered target data points found, skipping extraction");
            return;
        }

        console.log(`Attempting to extract ${targetDataPoints.length} potential data points from policy response`);

        // Build data points list for prompt
        const dataPointsList = targetDataPoints
            .map(dp => 
                `- ${dp.name}: ${dp.description} (Type: ${dp.dataType}${
                dp.enum ? `, Options: ${dp.enum.join(', ')}` : ''
                }${
                dp.min !== undefined || dp.max !== undefined
                    ? `, Range: ${dp.min ?? 'min'}-${dp.max ?? 'max'}`
                    : ''
                }${
                dp.extractionInstructions && dp.extractionInstructions.trim()
                    ? `\n  Special Instructions: ${dp.extractionInstructions}`
                    : ''
                })`
            )
            .join('\n');

        // Build the prompt
        const prompt = prompts['hybrid-policy-extraction']
            .replace('${inOfficePolicy}', inOfficePolicyValue)
            .replace('${previousMessage}', previousMessage)
            .replace('${dataPoints}', dataPointsList);

        console.log("Prompt:")
        console.log(prompt)

        const responseFormat = {
            type: "json_schema",
            json_schema: {
                name: "hybrid_policy_extraction",
                strict: true,
                schema: {
                    type: "object",
                    properties: {
                        hasDataPoints: {
                            type: "boolean",
                            description: "Whether any additional data points were found in the user's response."
                        },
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
                                        type: "string",
                                        description: "The extracted value as a string."
                                    },
                                    confidence: {
                                        type: "number",
                                        description: "Confidence score between 0 and 1."
                                    }
                                },
                                required: ["key", "value", "confidence"],
                                additionalProperties: false
                            }
                        }
                    },
                    required: ["hasDataPoints", "dataPoints"],
                    additionalProperties: false
                }
            }
        };

        const response = await openAIController.makeCompletion(
            [{role: "system", content: prompt}],
            responseFormat,
            "gpt-4.1-mini-2025-04-14"
            // "gpt-4.1-2025-04-14"
        );

        const result = JSON.parse(response);

        console.log("Hybrid Policy Extraction Result:");
        console.log(result);
        
        // If we found data points, process them through validation
        if (result.hasDataPoints && result.dataPoints.length > 0) {
            console.log(`AI found ${result.dataPoints.length} potential data points, validating...`);
            
            const processedResults = await processDataPoints(result.dataPoints, targetDataPoints);
            
            // Log successful extractions (processDataPoints already updated the data points)
            for (const passedDP of processedResults.passed) {
                console.log(`Successfully extracted and updated: ${passedDP.key} = ${passedDP.value}`);
            }
            
            if (processedResults.failed.length > 0) {
                console.log(`${processedResults.failed.length} data points failed validation:`, processedResults.failed.map(f => f.key));
            }
            
            console.log(`Policy data point extraction complete: ${processedResults.passed.length} successful extractions`);
        } else {
            console.log("No additional data points found in policy response");
        }

    } catch (error) {
        console.error("Error in extractHybridPolicyDataPoints:", error);
    }
}

function setRag(question, ragValue, ragValueTwo = null) {
    // Handle first RAG value
    if (question.ragValue) {
        // RAG value already exists - replace old value with new value
        if (question.questionText) {
            question.questionText = question.questionText.replace(question.ragValue, ragValue);
        }
        if (question.shortQuestionText) {
            question.shortQuestionText = question.shortQuestionText.replace(question.ragValue, ragValue);
        }
    } else {
        // First time setting RAG - replace placeholders
        if (question.questionText) {
            question.questionText = question.questionText
                .replace(/\$\{rag\}/g, ragValue)
                .replace(/\$\{rag1\}/g, ragValue)
                .replace(/\$\{ragOne\}/g, ragValue);
        }
        if (question.shortQuestionText) {
            question.shortQuestionText = question.shortQuestionText
                .replace(/\$\{rag\}/g, ragValue)
                .replace(/\$\{rag1\}/g, ragValue)
                .replace(/\$\{ragOne\}/g, ragValue);
        }
    }

    // Update the stored value
    question.ragValue = ragValue;

    // Handle second RAG value
    if (ragValueTwo) {
        console.log(`Replacing second RAG placeholder with value: ${ragValueTwo}`);

        if (question.ragTwoValue) {
            // RAG two value already exists - replace old value with new value
            if (question.questionText) {
                question.questionText = question.questionText.replace(question.ragTwoValue, ragValueTwo);
            }
            if (question.shortQuestionText) {
                question.shortQuestionText = question.shortQuestionText.replace(question.ragTwoValue, ragValueTwo);
            }
        } else {
            // First time setting RAG two - replace placeholders
            if (question.questionText) {
                question.questionText = question.questionText
                    .replace(/\$\{ragTwo\}/g, ragValueTwo)
                    .replace(/\$\{rag2\}/g, ragValueTwo)
                    .replace(/\$\{ragTwoValue\}/g, ragValueTwo);
            }
            if (question.shortQuestionText) {
                question.shortQuestionText = question.shortQuestionText
                    .replace(/\$\{ragTwo\}/g, ragValueTwo)
                    .replace(/\$\{rag2\}/g, ragValueTwo)
                    .replace(/\$\{ragTwoValue\}/g, ragValueTwo);
            }
        }

        // Update the stored value
        question.ragTwoValue = ragValueTwo;
    } else {
        console.log("No second RAG value provided, skipping second placeholder replacement.");
    }
}

async function questionCalculation(calculationId, chat, nextQuestion = null) {
    console.log("*****************")
    console.log(`Performing calculation: ${calculationId}`);
    let flowType;
    let isOpenToSharing;
    let isPartiallyAssigned;

    switch (calculationId) {
        case 'topIndustryCandidate':
            console.log("Calculating top industry candidate...");
            const industryDP = chat.dataPoints.find(dp => dp.name === 'industryArchetypeConfidence');
            let topIndustryCandidate = null;

            if (industryDP) {
                // console.log("Found Industry Data Point:", industryDP);
                const entries = Object.entries(industryDP.value);
                if (entries.length === 0) {
                    return null;
                }
                const [maxKey] = entries.reduce((maxEntry, currentEntry) => {
                    return currentEntry[1] > maxEntry[1] ? currentEntry : maxEntry;
                });
                topIndustryCandidate = maxKey;
                console.log("Top Industry Candidate:", topIndustryCandidate);
            }

            const industryConfirmationQuestionId = '6892340561c187f269804f4d';

            // Check potentialQuestions first
            let industryConfirmationQuestion = chat.potentialQuestions.find(q => q._id.toString() === industryConfirmationQuestionId);

            // If not found, check currentQuestion
            if (!industryConfirmationQuestion && chat.currentQuestion && chat.currentQuestion._id.toString() === industryConfirmationQuestionId) {
                industryConfirmationQuestion = chat.currentQuestion;
            }

            // If still not found, check questionsAsked
            if (!industryConfirmationQuestion) {
                industryConfirmationQuestion = chat.questionsAsked.find(q => q._id.toString() === industryConfirmationQuestionId);
            }

            if (industryConfirmationQuestion) {
                console.log(`Setting industry confirmation question ragValue to ${topIndustryCandidate}`);
                setRag(industryConfirmationQuestion, topIndustryCandidate);
            } else {
                console.warn("Industry confirmation question not found in potentialQuestions, currentQuestion, or questionsAsked");
            }

            return topIndustryCandidate;
        
        case 'setIndustry':
            console.log("Setting industry archetype...");
            const industryArchetypeValue = chat.dataPoints.find(dp => dp.name === 'industryArchetype');

            // console.log("Industry Archetype Data Point:", industryArchetypeValue);

            let industryObject;

            if (industryArchetypeValue) {
                console.time('⏱️ DB: Find industry');
                industryObject = await Industry.findOne({ name: industryArchetypeValue.value });
                console.timeEnd('⏱️ DB: Find industry');
                // console.log("Found Industry Object:", industryObject);
            }

            chat.industry = industryObject;

            return industryObject;

        case 'topWorkStyleCandidate':
            console.log("Calculating top work style candidate...");
            const workStyleDP = chat.dataPoints.find(dp => dp.name === 'workStyleArchetypeConfidence');
            let topWorkStyleCandidate = null;

            if (workStyleDP) {
                // console.log("Found Work Style Data Point:", workStyleDP);
                const entries = Object.entries(workStyleDP.value);
                if (entries.length === 0) {
                    return null;
                }
                const [maxKey] = entries.reduce((maxEntry, currentEntry) => {
                    return currentEntry[1] > maxEntry[1] ? currentEntry : maxEntry;
                });
                topWorkStyleCandidate = maxKey;
                console.log("Top Work Style Candidate:", topWorkStyleCandidate);
            }

            const workStyleConfirmationQuestionId = '6892340661c187f269804f55';

            // Check potentialQuestions first
            let workStyleConfirmationQuestion = chat.potentialQuestions.find(q => q._id.toString() === workStyleConfirmationQuestionId);

            // If not found, check currentQuestion
            if (!workStyleConfirmationQuestion && chat.currentQuestion && chat.currentQuestion._id.toString() === workStyleConfirmationQuestionId) {
                workStyleConfirmationQuestion = chat.currentQuestion;
            }

            // If still not found, check questionsAsked
            if (!workStyleConfirmationQuestion) {
                workStyleConfirmationQuestion = chat.questionsAsked.find(q => q._id.toString() === workStyleConfirmationQuestionId);
            }

            if (workStyleConfirmationQuestion) {
                console.log(`Setting work style confirmation question ragValue to ${topWorkStyleCandidate}`);

                const workStyleObject = await WorkStyle.findOne({ name: topWorkStyleCandidate });

                const { description } = workStyleObject || { description: "No description available" };

                console.log("Work Style Description:", description);

                setRag(workStyleConfirmationQuestion, topWorkStyleCandidate, description);
            } else {
                console.warn("Work style confirmation question not found in potentialQuestions, currentQuestion, or questionsAsked");
            }

            return topWorkStyleCandidate;
        case 'setWorkStyle':
            console.log("Setting work style archetype...");
            const workStyleArchetypeValue = chat.dataPoints.find(dp => dp.name === 'workStyleArchetype');

            console.log("Work Style Archetype Data Point:", workStyleArchetypeValue);

            let workStyleObject;

            if (workStyleArchetypeValue) {
                console.time('⏱️ DB: Find work style');
                workStyleObject = await WorkStyle.findOne({ name: workStyleArchetypeValue.value });
                console.timeEnd('⏱️ DB: Find work style');
                console.log("Found Work Style Object:");
            }

            chat.workStyle = workStyleObject;

            return workStyleObject;
        case 'calcShowUp':
            console.log("Calculating showUp score...");
            const planningShowUpRate = await calculateShowUpRate(chat);
            const inOfficePolicy = chat.dataPoints.find(dp => dp.name === 'inOfficePolicy').value;
            const inOfficePolicyBucket = chat.dataPoints.find(dp => dp.name === 'inOfficePolicyBucket').value;
            isOpenToSharing = chat.dataPoints.find(dp => dp.name === 'isOpenToSharing').value;
            // 

            if (planningShowUpRate) {
                const commentary = generateShowUpRateCommentary(planningShowUpRate, inOfficePolicy, inOfficePolicyBucket, isOpenToSharing);

                setRag(nextQuestion, planningShowUpRate.toString(), commentary);
            }

            return planningShowUpRate;
        case 'retrieveConditionalSpaces':
            console.log("Retrieving conditional spaces...");
            const industry = chat.industry;

            if (!industry) {
                console.warn("No industry set on chat, cannot retrieve conditional spaces.");
                return null;
            }

            const workStyle = chat.workStyle;

            if (!workStyle) {
                console.warn("No work style set on chat, cannot retrieve conditional spaces.");
                return null;
            }

            flowType = chat.dataPoints.find(dp => dp.name === 'flowType').value;
            let sizeFilterValue = 0;

            if (flowType === 'headcount') {
                sizeFilterValue = chat.dataPoints.find(dp => dp.name === 'totalHeadcount').value
            } else {
                sizeFilterValue = chat.dataPoints.find(dp => dp.name === 'targetArea').value
            }

            const industryHasConditionalSpaces = industry.conditionalSpaces && industry.conditionalSpaces.length > 0;
            const workStyleHasConditionalSpaces = workStyle.conditionalSpaces && workStyle.conditionalSpaces.length > 0;

            let industrySpacesRaw = [];
            let workStyleSpacesRaw = [];
            let industrySpaces = [];
            let workStyleSpaces = [];

            // Retrieve industry conditional spaces if available
            if (industryHasConditionalSpaces) {
                console.log("Industry has conditional spaces");
                console.log("Industry Conditional Spaces:", industry.conditionalSpaces);

                industrySpacesRaw = await retrieveConditionalSpaces(industry.conditionalSpaces, flowType, sizeFilterValue, 'industry');

                console.log("Industry Spaces Raw:", industrySpacesRaw);

                for (let interviewSpace of industrySpacesRaw) {
                    const space = await Space.findById(interviewSpace.referenceSpace);
                    if (space) {
                        industrySpaces.push({
                            space: space,
                            whyIdentified: "Common for your industry"
                        });
                    } else {
                        console.log("Industry conditional space not found");
                    }
                }
            } else {
                console.log("Industry does not have conditional spaces");
            }

            // Retrieve workStyle conditional spaces if available
            if (workStyleHasConditionalSpaces) {
                console.log("WorkStyle has conditional spaces");
                console.log("WorkStyle Conditional Spaces:", workStyle.conditionalSpaces);

                workStyleSpacesRaw = await retrieveConditionalSpaces(workStyle.conditionalSpaces, flowType, sizeFilterValue, 'workStyle');

                console.log("WorkStyle Spaces Raw:", workStyleSpacesRaw);

                for (let interviewSpace of workStyleSpacesRaw) {
                    const space = await Space.findById(interviewSpace.referenceSpace);
                    if (space) {
                        workStyleSpaces.push({
                            space: space,
                            whyIdentified: "Common for your work style"
                        });
                    } else {
                        console.log("WorkStyle conditional space not found");
                    }
                }
            } else {
                console.log("WorkStyle does not have conditional spaces");
            }

            // Combine industry and workStyle spaces (raw for signal exclusion)
            const combinedRawSpaces = [...industrySpacesRaw, ...workStyleSpacesRaw];

            // Identify additional spaces based on signals (excluding industry and workStyle spaces)
            const signalSpaces = await identifyConditionalSpacesFromSignals(
                chat.chatHistory,
                industrySpacesRaw,
                workStyleSpacesRaw,
                flowType,
                sizeFilterValue
            );

            let identifiedSignalSpaces = [];

            if (signalSpaces.hasCandidates) {
                for (let signalSpace of signalSpaces.identifiedSpaces) {
                    const space = await Space.findOne({ name: signalSpace.spaceName });
                    if (space) {
                        identifiedSignalSpaces.push({
                            space: space,
                            whyIdentified: signalSpace.whyIdentified
                        });
                    }
                }
            }

            // Combine all spaces (industry + workStyle + signal-based)
            const allConditionalSpaces = [
                ...(industrySpaces || []),
                ...(workStyleSpaces || []),
                ...(identifiedSignalSpaces || [])
            ];

            // Remove duplicates based on space._id
            const uniqueSpaces = allConditionalSpaces.filter((space, index, self) =>
                index === self.findIndex(s => s.space._id.toString() === space.space._id.toString())
            );

            return uniqueSpaces;
        case 'capturePolicyDataPoints':
            console.log("Capturing in-office policy data points...");
            await extractHybridPolicyDataPoints(chat);
            break;
        case 'populatePlanningShowUpRateForAverageGateCheck':
            // Update Rag for specialty prompt
            const planningShowUpDP = chat.dataPoints.find(dp => dp.name === 'planningShowUpRate');
            if (planningShowUpDP) {
                nextQuestion.specialtyPrompt = nextQuestion.specialtyPrompt.replace('${planningShowUpRate}', planningShowUpDP.value.toString());
            }
            break;
        case 'confirmSpecialtySpaces':
            console.log("Confirming specialty spaces...");
            const specialtySpacesDP = chat.dataPoints.find(dp => dp.name === 'specialtySpaces');

            if (specialtySpacesDP && specialtySpacesDP.value) {
                console.log("Found specialty spaces data point:", specialtySpacesDP.value);
                // Parse the JSON string to get the array of specialty spaces
                const specialtySpaces = specialtySpacesDP.value;

                if (nextQuestion) {
                    console.log("Next Question:", nextQuestion.questionText);
                    // Format the specialty spaces for display
                    let formattedSpaces = '';

                    if (specialtySpaces && specialtySpaces.length > 0) {
                        formattedSpaces = specialtySpaces.map(space => {
                            console.log("Processing specialty space:", space);
                            let spaceInfo = `${space.name} (${space.size} sq ft)`;

                            // Add quantity or allocation info
                            if (space.qty) {
                                spaceInfo += ` - Quantity: ${space.qty}`;
                            } else if (space.allocation) {
                                const { x, y, allocationUnit, round } = space.allocation;
                                spaceInfo += ` - Allocation: ${x} per ${y} ${allocationUnit}`;
                                if (round) {
                                    spaceInfo += ` (Round ${round})`;
                                }
                            }

                            // Add specific departments if present
                            if (space.specificDepartments && space.specificDepartments.length > 0) {
                                spaceInfo += ` - Departments: ${space.specificDepartments.join(', ')}`;
                            }

                            return spaceInfo;
                        }).join('\n');
                    } else {
                        formattedSpaces = 'No specialty spaces identified';
                    }

                    console.log(`Setting specialty spaces confirmation question with:\n${formattedSpaces}`);
                    setRag(nextQuestion, formattedSpaces);
                } else {
                    console.log("Specialty spaces confirmation question not found in potentialQuestions");
                }
            } else {
                console.log("No specialty spaces data point found");
            }

            break;
        case 'calcSizeBucket':
            console.log("Calculating size bucket...");
            // Determine size bucket based on flow type (headcount => people, targetArea => sf)
            flowType = chat.dataPoints.find(dp => dp.name === 'flowType')?.value || 'headcount';
            console.log(`Flow type determined: ${flowType}`);

            const sizeBucketFromPeople = (people) => {
                // Ensure numeric
                const p = Number(people) || 0;
                if (p < 25) return 'tiny';
                if (p >= 25 && p < 50) return 'small';
                if (p >= 50 && p < 100) return 'medium';
                if (p >= 100 && p < 200) return 'large';
                return 'massive';
            };

            const sizeBucketFromArea = (area) => {
                // Ensure numeric
                const a = Number(area) || 0;
                if (a < 10000) return 'tiny';
                if (a >= 10000 && a < 25000) return 'small';
                if (a >= 25000 && a < 50000) return 'medium';
                if (a >= 50000 && a < 100000) return 'large';
                return 'massive';
            };

            let bucket = 'tiny'; // default fallback

            if (flowType === 'headcount') {
                let people = chat.dataPoints.find(dp => dp.name === 'totalHeadcount')?.value;
                bucket = sizeBucketFromPeople(people);
            } else {
                // targetArea flow
                let targetArea = chat.dataPoints.find(dp => dp.name === 'targetArea')?.value;
                targetArea = Number(targetArea) || 0;

                // Determine if targetAreaType indicates 'usable' (needs conversion to rentable)
                const targetAreaTypeDP = chat.dataPoints.find(dp => dp.name === 'targetAreaType');
                const targetAreaType = targetAreaTypeDP ? String(targetAreaTypeDP.value).toLowerCase() : null;

                // Get loss factor (default to 16 if targetAreaType exists but loss factor missing)
                let lossFactorDP = chat.dataPoints.find(dp => dp.name === 'targetAreaLossFactor')?.value;
                let lossFactor = (lossFactorDP !== undefined && lossFactorDP !== null) ? Number(lossFactorDP) : null;

                if (targetAreaType) {
                    // If lossFactor missing, assume 16
                    if (lossFactor === null || isNaN(lossFactor)) {
                        lossFactor = 16;
                    }
                }

                let adjustedTargetArea = targetArea;

                // If targetAreaType explicitly indicates 'usable' then convert usable -> rentable
                if (targetAreaType === 'usable') {
                    console.log(`Adjusting target area from usable to rentable using loss factor of ${lossFactor}%`);
                    const denom = (1 - (Number(lossFactor) / 100));
                    if (denom > 0) {
                        adjustedTargetArea = targetArea / denom;
                    } else {
                        // fallback: avoid division by zero/negative
                        adjustedTargetArea = targetArea;
                    }
                } else {
                    console.log(`No adjustment to target area needed for type: ${targetAreaType || 'not specified'}`);
                    // If targetAreaType missing, assume targetArea is rentable (no adjustment)
                    // If targetAreaType exists but is not 'usable' (e.g., 'rentable'), do not adjust
                }

                bucket = sizeBucketFromArea(adjustedTargetArea);
            }

            // Persist sizeBucket back to chat.dataPoints (create if missing)
            chat.dataPoints.find(dp => dp.name === 'sizeBucket').value = bucket;
            chat.dataPoints.find(dp => dp.name === 'sizeBucket').isAnswered = true;
            console.log(`Calculated size bucket: ${bucket}`);
            break;
        
        case 'adjustPercentAssigned':
            console.log("Adjusting percent assigned based on sharing openness...");
            isOpenToSharing = chat.dataPoints.find(dp => dp.name === 'isOpenToSharing').value;
            isPartiallyAssigned = chat.dataPoints.find(dp => dp.name === 'isPartiallyAssigned').value;

            if (isOpenToSharing === false) {
                chat.dataPoints.find(dp => dp.name === 'percentAssigned').value = 100;
                chat.dataPoints.find(dp => dp.name === 'percentAssigned').isAnswered = true;
                console.log("Set percentAssigned to 100% due to closed sharing preference");
            } else if (isOpenToSharing === true && isPartiallyAssigned === false) {
                chat.dataPoints.find(dp => dp.name === 'percentAssigned').value = 0;
                chat.dataPoints.find(dp => dp.name === 'percentAssigned').isAnswered = true;
                console.log("Set percentAssigned to 0% due to sharing with no partially assigned population");
            }

            break;
        case 'rewindToCalculationMethodQuestion':
            console.log("Checking if rewind to calculation method question is needed...");
            const continueWithBetaDP = chat.dataPoints.find(dp => dp.name === 'continueWithBetaDistribution');

            if (continueWithBetaDP && continueWithBetaDP.value === false) {
                console.log("continueWithBetaDistribution is false - triggering rewind to calculation method question");

                // Find the calculation method question in questionsAsked (displayOrder 28-45)
                const calcMethodQuestion = chat.questionsAsked.find(q =>
                    q.displayOrder >= 28 && q.displayOrder <= 45
                );

                if (calcMethodQuestion) {
                    console.log(`Found calculation method question: displayOrder ${calcMethodQuestion.displayOrder}, id ${calcMethodQuestion._id}`);
                    return {
                        triggerRewind: true,
                        targetQuestionId: calcMethodQuestion._id.toString(),
                        reason: 'User indicated they do not want to continue with beta distribution calculation'
                    };
                } else {
                    console.warn("Could not find calculation method question in questionsAsked (displayOrder 28-45)");
                }
            } else {
                console.log("continueWithBetaDistribution is not false - continuing normally");
            }
            break;

        case 'processDepartments':
            console.log("Processing departments for headcount growth...");
            const departmentsDP = chat.dataPoints.find(dp => dp.name === 'departments');
            const departments = departmentsDP?.value || [];

            if (departments.length > 0) {
                console.log(`Found ${departments.length} departments to process`);

                // Calculate time horizon from datePlanning and interview dateCreated
                const datePlanningDP = chat.dataPoints.find(dp => dp.name === 'datePlanning');
                const datePlanning = datePlanningDP?.value;
                const dateCreated = chat.dateCreated;

                let timeHorizon = 1; // Default to 1 year if dates aren't available

                if (datePlanning && dateCreated) {
                    // Calculate year difference
                    const d1 = new Date(dateCreated);
                    const d2 = new Date(datePlanning);
                    const differenceInMilliseconds = Math.abs(d2 - d1);
                    timeHorizon = differenceInMilliseconds / (1000 * 60 * 60 * 24 * 365.25);
                    timeHorizon = Math.round(timeHorizon * 100) / 100; // Round to 2 decimals
                    console.log(`Calculated time horizon: ${timeHorizon} years (from ${dateCreated} to ${datePlanning})`);
                } else {
                    console.log("Date planning or date created not available, using default time horizon of 1 year");
                }

                // Calculate current and total headcount from departments
                let calculatedCurrentHeadcount = 0;
                let calculatedTotalHeadcount = 0;

                departments.forEach(dept => {
                    const currentHC = Number(dept.currentHeadcount) || 0;
                    calculatedCurrentHeadcount += currentHC;

                    // Calculate future headcount for this department
                    let futureHC = currentHC;

                    if (dept.growth) {
                        const { typeOfGrowth, growthRate } = dept.growth;

                        if (typeOfGrowth === 'No Growth') {
                            futureHC = currentHC;
                        } else if (typeOfGrowth === 'Manual') {
                            futureHC = currentHC + Number(growthRate);
                        } else if (typeOfGrowth === 'Straight-Line') {
                            // Use calcGrowth for straight-line growth
                            // calcGrowth expects department object with currentHeadcount and growth
                            futureHC = calcGrowth(dept, timeHorizon, true);
                        }
                    }

                    dept["planningHeadcount"] = futureHC; // Store calculated future headcount back to department

                    calculatedTotalHeadcount += futureHC;
                    console.log(`  ${dept.name}: current=${currentHC}, future=${futureHC}`);
                });

                console.log(`Calculated totals: current=${calculatedCurrentHeadcount}, total=${calculatedTotalHeadcount}`);

                // Update or verify currentHeadcount data point
                let currentHeadcountDP = chat.dataPoints.find(dp => dp.name === 'currentHeadcount');
                if (currentHeadcountDP) {
                    currentHeadcountDP.value = calculatedCurrentHeadcount;
                    currentHeadcountDP.isAnswered = true;
                    console.log(`Updated currentHeadcount to ${calculatedCurrentHeadcount}`);
                } else {
                    console.log("currentHeadcount data point not found");
                }

                // Update or verify totalHeadcount data point
                let totalHeadcountDP = chat.dataPoints.find(dp => dp.name === 'totalHeadcount');
                if (totalHeadcountDP) {
                    totalHeadcountDP.value = calculatedTotalHeadcount;
                    totalHeadcountDP.isAnswered = true;
                } else {
                    console.log("totalHeadcount data point not found");
                }

                // Calculate and update headcountGrowth data point
                const calculatedGrowth = calculatedTotalHeadcount - calculatedCurrentHeadcount;
                let headcountGrowthDP = chat.dataPoints.find(dp => dp.name === 'headcountGrowth');
                if (headcountGrowthDP) {
                    headcountGrowthDP.value = calculatedGrowth;
                    headcountGrowthDP.isAnswered = true;
                    console.log(`Updated headcountGrowth to ${calculatedGrowth}`);
                } else {
                    console.log("headcountGrowth data point not found");
                }

            } else {
                console.log("No departments found - skipping department processing");
            }
            break;

        default:
            console.log(`Unknown post calculation: ${calculationId}`);
            return false;
    }
}

function filterSpaces(chat, flowType, flowValue) {
    console.log("\n=== FILTERING SPACES (Setting onByDefault) ===");

    // Get data points for filtering
    const desireOpenCollab = chat.dataPoints.find(dp => dp.name === 'desireOpenCollab')?.value ?? false;
    const desireClientSpace = chat.dataPoints.find(dp => dp.name === 'desireClientSpace')?.value ?? false;
    const desireProjectSpace = chat.dataPoints.find(dp => dp.name === 'desireProjectSpace')?.value ?? false;
    const soloCallsCommon = chat.dataPoints.find(dp => dp.name === 'soloCallsCommon')?.value ?? false;
    const focusSpaceAllocation = chat.dataPoints.find(dp => dp.name === 'focusSpaceAllocation')?.value || 'low';

    // Space IDs for specific filtering
    const phoneBoothId = '68b9ec5ad357c4eab8aaf2a5';
    const clientConferenceRoomId = '68cc55e0e88c80efba27a5af';
    const projectRoomId = '68cc55dfe88c80efba27a59a';

    chat.spaceLibrary.forEach(space => {
        let shouldBeOn = true;
        const reasons = [];

        // Get space ID as string for comparison
        const spaceId = space._id ? space._id.toString() : null;

        // 1. If Desire Open Collaboration is false, filter out open collaboration spaces
        if (desireOpenCollab === false && space.category === 'Collaboration' && space.openEnclosed === 'Open') {
            shouldBeOn = false;
            reasons.push('Open collaboration not desired');
        }

        // 2. If desireClientSpace is false, filter out client conference rooms
        if (desireClientSpace === false && spaceId === clientConferenceRoomId) {
            shouldBeOn = false;
            reasons.push('Client spaces not desired');
        }

        // 3. If desireProjectSpace is false, filter out project/team rooms
        if (desireProjectSpace === false && spaceId === projectRoomId) {
            shouldBeOn = false;
            reasons.push('Project spaces not desired');
        }

        // 4. If focusSpaceAllocation is 'none', filter out all focus spaces
        if (focusSpaceAllocation === 'none' && space.category === 'Focus') {
            shouldBeOn = false;
            reasons.push('No focus space allocation');
        }

        // 5. Phone booth logic: turn on if soloCallsCommon is true, turn off if false
        if (spaceId === phoneBoothId) {
            if (soloCallsCommon === true) {
                shouldBeOn = true;
                reasons.push('Solo calls are common');
            } else if (soloCallsCommon === false) {
                shouldBeOn = false;
                reasons.push('Solo calls not common');
            }
        }

        // 6. Size filtering: check if space meets size requirements
        if (shouldBeOn && space.sizeRequirements) {
            const meetsSizeReqs = meetsSizeRequirements(space.sizeRequirements, flowType, flowValue);
            if (!meetsSizeReqs) {
                shouldBeOn = false;
                reasons.push('Does not meet size requirements');
            }
        }

        // Set the onByDefault value
        space.onByDefault = shouldBeOn;

        // Log the decision
        const status = shouldBeOn ? '✅ ON' : '❌ OFF';
        const reasonStr = reasons.length > 0 ? ` (${reasons.join(', ')})` : '';
        console.log(`  ${status}: ${space.name || space.fullName}${reasonStr}`);
    });

    console.log(`\nTotal spaces in library: ${chat.spaceLibrary.length}`);
    console.log(`Spaces with onByDefault=true: ${chat.spaceLibrary.filter(s => s.onByDefault).length}`);
    console.log(`Spaces with onByDefault=false: ${chat.spaceLibrary.filter(s => !s.onByDefault).length}`);
}

function adjustCompositions(chat) {
    console.log("\n=== ADJUSTING COMPOSITIONS ===");

    // Helper function to adjust compositions for a specific group of spaces
    function adjustGroupCompositions(spaces, groupName) {
        // Filter to only spaces that are turned on and have a composition value
        const spacesOn = spaces.filter(s => s.onByDefault && s.composition > 0);

        if (spacesOn.length === 0) {
            console.log(`  ${groupName}: No spaces with composition turned on`);
            return;
        }

        // Store original compositions for logging
        const originalCompositions = spacesOn.map(s => ({ space: s, original: s.composition }));

        // Sum up the original compositions
        const totalComposition = spacesOn.reduce((sum, space) => sum + space.composition, 0);

        console.log(`  ${groupName}:`);
        console.log(`    Spaces with composition turned on: ${spacesOn.length}`);
        console.log(`    Total original composition: ${totalComposition}`);

        // Calculate exact percentages and track remainders for proper rounding
        const calculations = spacesOn.map(space => {
            const exactPercentage = (space.composition / totalComposition) * 100;
            const flooredValue = Math.floor(exactPercentage);
            const remainder = exactPercentage - flooredValue;
            return { space, exactPercentage, flooredValue, remainder };
        });

        // Start with floored values
        calculations.forEach(calc => {
            calc.space.composition = calc.flooredValue;
        });

        // Calculate how many percentage points we need to distribute
        const currentTotal = calculations.reduce((sum, calc) => sum + calc.flooredValue, 0);
        const pointsToDistribute = 100 - currentTotal;

        // Sort by remainder (descending) and add 1 to the top N spaces
        calculations.sort((a, b) => b.remainder - a.remainder);
        for (let i = 0; i < pointsToDistribute; i++) {
            calculations[i].space.composition += 1;
        }

        // Log the adjustments
        originalCompositions.forEach(({ space, original }) => {
            console.log(`    - ${space.name}: ${original}% → ${space.composition}%`);
        });

        // Verify total is 100
        const finalTotal = spacesOn.reduce((sum, space) => sum + space.composition, 0);
        console.log(`    Final total: ${finalTotal}%`);
    }

    // 1. Meeting Rooms: category "Collaboration" and openEnclosed "Enclosed"
    const meetingRooms = chat.spaceLibrary.filter(
        s => s.category === 'Collaboration' && s.openEnclosed === 'Enclosed'
    );
    adjustGroupCompositions(meetingRooms, 'Meeting Rooms (Enclosed Collaboration)');

    // 2. Open Collaboration: category "Collaboration" and openEnclosed "Open"
    const openCollab = chat.spaceLibrary.filter(
        s => s.category === 'Collaboration' && s.openEnclosed === 'Open'
    );
    adjustGroupCompositions(openCollab, 'Open Collaboration');

    // 3. Focus Spaces: category "Focus"
    const focusSpaces = chat.spaceLibrary.filter(s => s.category === 'Focus');
    adjustGroupCompositions(focusSpaces, 'Focus Spaces');

    console.log("\n=== COMPOSITION ADJUSTMENT COMPLETE ===");
}

function adjustWorkpointCoverages(workpointCoverage, focusSpaceAllocation, soloCallsCommon) {
    console.log("\n=== ADJUSTING WORKPOINT COVERAGES ===");
    console.log("Initial focus coverage: " + workpointCoverage.focus + "%");

    if (focusSpaceAllocation === 'none') {
        console.log("Focus space allocation is 'none', set focus coverage to 0%");
        workpointCoverage.focus = 0;
    } else if (focusSpaceAllocation === 'high') {
        console.log("Focus space allocation is 'high', increasing focus coverage by 5%");
        workpointCoverage.focus = Math.min(100, workpointCoverage.focus + 5);
    } else if (focusSpaceAllocation === 'low') {
        console.log("Focus space allocation is 'low', decreasing focus coverage by 5%");    
        workpointCoverage.focus = Math.max(0, workpointCoverage.focus - 5);
    } else {
        console.log("Focus space allocation is 'medium', no adjustment to focus coverage");
    }

    if (soloCallsCommon === true) {
        console.log("Solo calls are common, increasing focus coverage by 5%");
        workpointCoverage.focus = Math.min(100, workpointCoverage.focus + 5);
    } else {
        console.log("Solo calls are not common, no adjustment needed");
    }

    console.log("Adjusted focus coverage: " + workpointCoverage.focus + "%");
}

function setDesignAssumptions(chat, workpointCoverages, percentAssigned, planningShowUpRate, openCollabPercentage, assignedPercentEnclosed, sharedPercentEnclosed, defaultWorkstation, defaultOffice, flowType, targetArea, totalHeadcount) {
    console.log("\n=== SETTING DESIGN ASSUMPTIONS ===");

    const categoryColors = [
        {
            "category": "Individual",
            "color": "#2AA3CF"
        },
        {
            "category": "Collaboration",
            "color": "#4E6E58"
        },
        {
            "category": "Focus",
            "color": "#88D8F5"
        },
        {
            "category": "Support",
            "color": "#AA9FE0"
        },
        {
            "category": "Amenity",
            "color": "#FFC759"
        },
        {
            "category": "Specialty",
            "color": "#FF5555"
        }
    ];

    const categoryOrder = [
        {
            "category": "Individual",
            "order": 0
        },
        {
            "category": "Collaboration",
            "order": 1
        },
        {
            "category": "Focus",
            "order": 2
        },
        {
            "category": "Support",
            "order": 3
        },
        {
            "category": "Amenity",
            "order": 4
        },
        {
            "category": "Specialty",
            "order": 5
        }
    ];

    // Convert planningShowUpRate from percentage (0-100) to decimal (0-1)
    const planningShowUpRateDecimal = planningShowUpRate / 100;

    // DSR = 1 / show-up rate (e.g., if 60% show up, DSR = 1/0.6 = 1.67)
    const sharingRatioSharingPop = parseFloat((1 / (workpointCoverages.individual / 100 * planningShowUpRateDecimal)).toFixed(2));
    // const sharingRatioSharingPop = parseFloat((1 / planningShowUpRateDecimal).toFixed(2));

    console.log("Workpoint Coverages:", workpointCoverages);
    console.log("Percent Assigned:", percentAssigned);
    console.log("Planning Show Up Rate:", planningShowUpRate);
    console.log("Planning Show Up Rate Decimal:", planningShowUpRateDecimal);
    console.log("Sharing Ratio (DSR):", sharingRatioSharingPop);

    const collaborationRatio = parseFloat(((workpointCoverages.collab / 100 / .7 * planningShowUpRateDecimal) / (percentAssigned / 100 + workpointCoverages.individual / 100 / .9 * (1 - percentAssigned / 100) * planningShowUpRateDecimal)).toFixed(2));

    let floors = 1;
    let threshold;
    // Headcount per floor thresholds
    if (flowType === 'headcount') {
        threshold = 150;
        floors = Math.ceil(totalHeadcount / threshold);
    }

    // Area per floor thresholds
    if (flowType === 'area') {
        threshold = 25000;
        floors = Math.ceil(targetArea / threshold);
    }

    const designAssumptions = {
        unitOfMeasurement: "Square Feet",
        openCirculation: 35,
        enclosedCirculation: 25,
        lossFactor: 15,
        numFloors: floors,
        collaborationAllocation: "Target Collaboration Ratio",
        individualAllocation: "Standard",
        targetCollaborationRatio: collaborationRatio,
        percentEnclosedCollaboration: 100 - openCollabPercentage,
        planningMethodology: "Advanced",
        planningShowUpRate: planningShowUpRate
    };

    const defaultSeating = {
        dsr: sharingRatioSharingPop,
        percentAssigned: percentAssigned,
        assignedPercentEnclosed: assignedPercentEnclosed,
        sharedPercentEnclosed: sharedPercentEnclosed,
        defaultWorkstation: defaultWorkstation,
        defaultOffice: defaultOffice,
    };

    console.log("\nDefault Seating Configuration:");
    console.log(`  DSR: ${defaultSeating.dsr}`);
    console.log(`  Percent Assigned: ${defaultSeating.percentAssigned}%`);
    console.log(`  Assigned Percent Enclosed: ${defaultSeating.assignedPercentEnclosed}%`);
    console.log(`  Shared Percent Enclosed: ${defaultSeating.sharedPercentEnclosed}%`);
    console.log(`  Default Workstation: ${defaultSeating.defaultWorkstation ? defaultSeating.defaultWorkstation.name || defaultSeating.defaultWorkstation.fullName || 'object' : 'UNDEFINED!'}`);
    console.log(`  Default Office: ${defaultSeating.defaultOffice ? defaultSeating.defaultOffice.name || defaultSeating.defaultOffice.fullName || 'object' : 'UNDEFINED!'}`);

    // Check if we have any focus spaces turned on
    const hasFocusSpaces = chat.spaceLibrary.some(s => s.category === 'Focus' && s.onByDefault);
    const hasSpecialtySpaces = chat.spaceLibrary.some(s => s.category === 'Specialty' && s.onByDefault);

    // Setup workpoints map
    const workpoints = new Map();

    workpoints.set("Individual", {
        totalSeats: 0,
        efficiency: 100,
        useCoverage: true,
        workpointCoverageIndex: workpointCoverages.individual
    });

    workpoints.set("Collaboration", {
        totalSeats: 0,
        efficiency: 70,
        useCoverage: true,
        workpointCoverageIndex: workpointCoverages.collab
    });

    if (hasFocusSpaces) {
        workpoints.set("Focus", {
            totalSeats: 0,
            efficiency: 100,
            useCoverage: true,
            workpointCoverageIndex: workpointCoverages.focus
        });
    }

    workpoints.set("Support", {
        totalSeats: 0,
        efficiency: 100,
        useCoverage: false
    });

    workpoints.set("Amenity", {
        totalSeats: 0,
        efficiency: 100,
        useCoverage: false
    });

    if (hasSpecialtySpaces) {
        workpoints.set("Specialty", {
            totalSeats: 0,
            efficiency: 100,
            useCoverage: false
        });
    }

    console.log("  Design assumptions configured:");
    console.log(`    Target Collaboration Ratio: ${collaborationRatio}`);
    console.log(`    Planning Show Up Rate: ${planningShowUpRate}`);
    console.log(`    Percent Assigned: ${percentAssigned}%`);
    console.log(`    DSR (Sharing Pop): ${sharingRatioSharingPop}`);
    console.log(`    Workpoint categories: ${Array.from(workpoints.keys()).join(', ')}`);

    return {
        designAssumptions,
        defaultSeating,
        categoryColors,
        categoryOrder,
        workpoints
    };
}

async function createProjectForInterview(chat, user) {
    console.log("\n=== CREATING PROJECT FOR INTERVIEW ===");

    // Get planning date from interview data points
    const datePlanning = chat.dataPoints.find(dp => dp.name === 'datePlanning')?.value;

    // If no date provided or date is in the past, set to one year from today
    const today = new Date();
    const oneYearFromToday = new Date();
    oneYearFromToday.setFullYear(today.getFullYear() + 1);

    let planningDate = oneYearFromToday;
    if (datePlanning) {
        const parsedDate = new Date(datePlanning);
        if (parsedDate >= today) {
            planningDate = parsedDate;
        }
    }

    // Create project with required fields
    const project = new Project({
        name: `AI Generated Project - ${new Date().toLocaleDateString()}`,
        datePlanning: planningDate,
        unitOfMeasurement: "Square Feet",
        users: [user._id]
    });

    await project.save();
    console.log(`  Created project: ${project.name} (${project._id})`);

    // Add project to user
    user.projects.push(project._id);
    await user.save();

    // Add project to user's account
    const account = await Company.findById(user.account);
    if (account) {
        account.projects.push(project._id);
        await account.save();
    }

    // Log project creation
    const userLog = new UserLog({
        user: user._id,
        action: 'project_creation',
        details: project._id
    });
    await userLog.save();

    console.log("  Project created successfully");
    return project;
}

async function createScenarioForInterview(chat, project, scenarioData) {
    console.log("\n=== CREATING SCENARIO FOR INTERVIEW ===");

    const flowType = chat.dataPoints.find(dp => dp.name === 'flowType')?.value || 'headcount';
    // console.log("HCL:", chat.dataPoints.find(dp => dp.name === 'headcountLumpSum')?.value )
    const headcountLumpSum = chat.dataPoints.find(dp => dp.name === 'headcountLumpSum')?.value ?? true;
    // console.log("Headcount Lump Sum:", headcountLumpSum);

    // Determine scenario name based on how many scenarios already exist
    const scenarioCount = project.scenarios.length + 1;
    const scenarioName = `Scenario ${scenarioCount}`;

    // Validate spaces - ensure composition-based spaces have valid seats values
    chat.spaceLibrary.forEach(space => {
        // Check if space uses composition and needs seats
        if (space.allocationType === "Advanced" && space.composition > 0 && (!space.seats || space.seats <= 0 || isNaN(space.seats))) {
            console.log(`⚠️  Warning: Space "${space.name}" uses composition but has invalid seats (${space.seats}), setting to 1`);
            space.seats = 1;
        }
    });

    // Create new scenario
    const scenario = new Scenario({
        name: scenarioName,
        flow: flowType === 'headcount' ? 'Headcount' : 'Area',
        description: `Generated from AI interview on ${new Date().toLocaleDateString()}`,
        originalAssumptions: '', // No source assumptions for AI-generated
        spaces: chat.spaceLibrary, // Entire space library (onByDefault indicates on/off)
        designAssumptions: scenarioData.designAssumptions,
        defaultSeating: scenarioData.defaultSeating,
        categoryColors: scenarioData.categoryColors,
        categoryOrder: scenarioData.categoryOrder,
        workpoints: scenarioData.workpoints,
        totalWorkpoints: 0
    });

    // Set flow-specific data
    if (flowType === 'area') {
        const targetArea = chat.dataPoints.find(dp => dp.name === 'targetArea')?.value || 0;

        scenario.targetArea = {
            area: targetArea,
            unit: project.unitOfMeasurement
        };
    }

    await scenario.save();
    console.log(`  Created scenario: ${scenario.name} (${scenario._id})`);

    // Calculate the scenario based on flow type
    if (flowType === 'headcount') {
        const defaultSeating = scenario.defaultSeating;
        const createdDepartments = [];

        if (headcountLumpSum === true) {
            console.log("  Creating single Planning Population department for lump sum headcount");
            // For lump sum headcount, create a single "Planning Population" department
            const totalHeadcount = chat.dataPoints.find(dp => dp.name === 'totalHeadcount')?.value || 0;
            const currentHeadcount = chat.dataPoints.find(dp => dp.name === 'currentHeadcount')?.value || 0;

            const department = new Department({
                name: "Planning Population",
                currentHeadcount: currentHeadcount,
                planningHeadcount: totalHeadcount,
                plusMinus: totalHeadcount - currentHeadcount,
                growth: {
                    typeOfGrowth: "No Growth",
                    growthRate: 0
                },
                individualWorkSeating: {
                    useDefault: true,
                    dsr: defaultSeating.dsr,
                    percentAssigned: defaultSeating.percentAssigned,
                    assignedPercentEnclosed: defaultSeating.assignedPercentEnclosed,
                    sharedPercentEnclosed: defaultSeating.sharedPercentEnclosed,
                    defaultWorkstation: defaultSeating.defaultWorkstation,
                    defaultOffice: defaultSeating.defaultOffice,
                },
                seats: {
                    workstations: {
                        assigned: 0,
                        shared: 0,
                        total: 0
                    },
                    offices: {
                        assigned: 0,
                        shared: 0,
                        total: 0
                    }
                }
            });

            await department.save();
            console.log(`  Created Planning Population department with ${totalHeadcount} headcount`);
            createdDepartments.push(department);
            scenario.departments.push(department._id);
        } else {
            // For multiple departments, create a department for each one in the departments array
            const departmentsData = chat.dataPoints.find(dp => dp.name === 'departments')?.value || [];

            console.log(`  Creating ${departmentsData.length} departments from interview data`);

            for (const deptData of departmentsData) {
                const department = new Department({
                    name: deptData.name,
                    currentHeadcount: deptData.currentHeadcount,
                    planningHeadcount: deptData.planningHeadcount,
                    plusMinus: deptData.planningHeadcount - deptData.currentHeadcount,
                    growth: {
                        typeOfGrowth: deptData.growth?.typeOfGrowth || "No Growth",
                        growthRate: deptData.growth?.growthRate || 0
                    },
                    individualWorkSeating: {
                        useDefault: true, // Always use default seating - custom department seating not yet supported in interview
                        dsr: defaultSeating.dsr,
                        percentAssigned: defaultSeating.percentAssigned,
                        assignedPercentEnclosed: defaultSeating.assignedPercentEnclosed,
                        sharedPercentEnclosed: defaultSeating.sharedPercentEnclosed,
                        defaultWorkstation: defaultSeating.defaultWorkstation,
                        defaultOffice: defaultSeating.defaultOffice,
                    },
                    seats: {
                        workstations: {
                            assigned: 0,
                            shared: 0,
                            total: 0
                        },
                        offices: {
                            assigned: 0,
                            shared: 0,
                            total: 0
                        }
                    }
                });

                await department.save();
                console.log(`  Created department: ${deptData.name} with ${deptData.planningHeadcount} headcount`);
                createdDepartments.push(department);
                scenario.departments.push(department._id);
            }
        }

        await scenario.save();

        // Reload scenario to get populated departments
        const populatedScenario = await Scenario.findById(scenario._id).populate('departments');

        // Setup department seats and calculate program for all created departments
        await departments.setupDepartmentSeats(createdDepartments, populatedScenario);
        await populatedScenario.save();
        await calculator.calcProgramFromSeats(scenario._id);

        console.log("  Calculated headcount-based program");

    } else if (flowType === 'area') {
        // For area flow, calculate program from target area
        await area.calculateProgram(scenario._id);
        console.log("  Calculated area-based program");
    }

    // Add scenario to project
    project.scenarios.push(scenario._id);
    await project.save();

    console.log("  Scenario added to project successfully");
    return scenario;
}

async function generateProgram(chatId) {
    console.log("=== GENERATING PROGRAM ===");

    try {
        const chat = await Interview.findById(chatId)
            .populate('industry.forSureSpaces.referenceSpace')
            .populate('workStyle.spacesToAdd.referenceSpace')

        if (!chat) {
            throw new Error('Chat not found');
        }
        
        // const firstSpace = chat.spaceLibrary[0]
        // const secondSpace = chat.spaceLibrary[1]

        // chat.spaceLibrary = [];
        // chat.spaceLibrary.push(firstSpace, secondSpace);

        // Conditional Spaces Already In Space Library
        const starterSpaces = await StarterSpaces.findOne({ unitOfMeasurement: "Square Feet" });
        chat.spaceLibrary.push(...starterSpaces.spaces);
        
        // Data Points With Clear Logic Ramifications
        // let desireOpenCollab = chat.dataPoints.find(dp => dp.name === 'desireOpenCollab')?.value || false;
        // let desireClientSpace = chat.dataPoints.find(dp => dp.name === 'desireClientSpace')?.value || false;
        // let desireProjectSpace = chat.dataPoints.find(dp => dp.name === 'desireProjectSpace')?.value || false;
        // let isOpenToSharing = chat.dataPoints.find(dp => dp.name === 'isOpenToSharing')?.value || true;
        // let isPartiallyAssigned = chat.dataPoints.find(dp => dp.name === 'isPartiallyAssigned')?.value || false;
        let percentAssigned = chat.dataPoints.find(dp => dp.name === 'percentAssigned')?.value || 0;
        let assignedPercentEnclosed = chat.dataPoints.find(dp => dp.name === 'assignedPercentEnclosed')?.value || 10;
        let sharedPercentEnclosed = 0;
        const levelOfInternalMobility = chat.dataPoints.find(dp => dp.name === 'levelOfInternalMobility')?.value || 'medium';
        const soloCallsCommon = chat.dataPoints.find(dp => dp.name === 'soloCallsCommon')?.value || 'medium';
        // const teamDistribution = chat.dataPoints.find(dp => dp.name === 'teamDistribution')?.value || 'low';
        const flowType = chat.dataPoints.find(dp => dp.name === 'flowType')?.value || 'headcount';
        const focusSpaceAllocation = chat.dataPoints.find(dp => dp.name === 'focusSpaceAllocation')?.value || 'low';
        const inOfficePolicyBucket = chat.dataPoints.find(dp => dp.name === 'inOfficePolicyBucket')?.value;

        // Flow Type Headcount
        let totalHeadcount;
        let departments = [];

        let targetAreaType;
        let targetArea;
        let targetAreaLossFactor;

        // Determine flow value for size requirements filtering
        let flowValue;
        if (flowType === 'headcount') {
            totalHeadcount = chat.dataPoints.find(dp => dp.name === 'totalHeadcount')?.value || 0
            const headcountLumpSum = chat.dataPoints.find(dp => dp.name === 'headcountLumpSum')?.value ?? true;

            if (!headcountLumpSum) {
                departments = chat.dataPoints.find(dp => dp.name === 'departments')?.value || [];
            }

            flowValue = totalHeadcount;
        } else {
            targetAreaType = chat.dataPoints.find(dp => dp.name === 'targetAreaType')?.value || 'rentable';
            targetArea = chat.dataPoints.find(dp => dp.name === 'targetArea')?.value || 0;

            if (targetAreaType === 'usable') {
                targetAreaLossFactor = chat.dataPoints.find(dp => dp.name === 'targetAreaLossFactor')?.value || 16;
                targetArea = targetArea / (1 - targetAreaLossFactor / 100);
            }

            flowValue = targetArea;
        }

        console.log(`\n=== SIZE REQUIREMENTS FILTERING (generateProgram) ===`);
        console.log(`  flowType: ${flowType}`);
        console.log(`  flowValue: ${flowValue}`);      
        
        // COMMENTED OUT BECAUSE IT'S NOW A CALCULATION ON DATA POINTS
        // if (percentAssigned > 0) {
        //     assignedPercentEnclosed = chat.dataPoints.find(dp => dp.name === 'assignedPercentEnclosed')?.value;

        //     if (percentAssigned < 100) {
        //         sharedPercentEnclosed = chat.dataPoints.find(dp => dp.name === 'sharedPercentEnclosed')?.value || 0;
        //     }
        // } else {
        //     sharedPercentEnclosed = chat.dataPoints.find(dp => dp.name === 'sharedPercentEnclosed')?.value || 0;
        // }

        const industry = chat.industry;

        if (!industry) {
            throw new Error('Industry not set on chat');
        }

        console.log(`\n--- ADDING INDUSTRY SPACES ---`);
        console.log(`  Total forSureSpaces: ${industry.forSureSpaces?.length || 0}`);

        // Extract ALL forSureSpaces (no filtering yet - just add to library)
        const forSureSpaces = (industry.forSureSpaces || []).map(interviewSpace => interviewSpace.referenceSpace);

        // Get workstation and office options
        const workstations = industry.workstationOptions || [];
        const offices = industry.officeOptions || [];

        console.log(`  Workstation options: ${workstations.length}`);
        console.log(`  Office options: ${offices.length}`);

        // Push ALL industry spaces to the library (filtering happens later)
        chat.spaceLibrary.push(...forSureSpaces, ...workstations, ...offices);

        const defaultWorkstation = workstations[0];
        const defaultOffice = offices[0];

        console.log(`\n--- ADDING WORKSTYLE SPACES ---`);
        const workStyle = chat.workStyle;

        if (!workStyle) {
            throw new Error('Work style not set on chat');
        }

        console.log(`  Total spacesToAdd: ${workStyle.spacesToAdd?.length || 0}`);

        // Extract ALL spacesToAdd from workStyle (no filtering yet)
        const spacesToAdd = (workStyle.spacesToAdd || []).map(interviewSpace => interviewSpace.referenceSpace);

        // Push ALL workStyle spaces to the library (filtering happens later)
        chat.spaceLibrary.push(...spacesToAdd);

        sharedPercentEnclosed = workStyle.sharedPercentEnclosed || 0;

        console.log(`\n--- ADDING FOCUS MIX SPACES ---`);
        const focusMix = await FocusMix.findOne({ name: workStyle.focusMix });
        if (focusMix) {
            console.log(`  Focus mix: ${focusMix.name}`);
            console.log(`  Total focus mix spaces: ${focusMix.spaces?.length || 0}`);
            chat.spaceLibrary.push(...focusMix.spaces);
        }

        console.log(`\n--- ADDING SPECIALTY SPACES ---`);
        const specialtySpacesDP = chat.dataPoints.find(dp => dp.name === 'specialtySpaces');
        if (specialtySpacesDP && specialtySpacesDP.value && specialtySpacesDP.value.length > 0) {
            console.log(`  Total specialty spaces: ${specialtySpacesDP.value.length}`);

            const specialtySpaces = specialtySpacesDP.value.map(space => {
                // Determine allocation based on whether space has qty or allocation field
                let primaryAllocation;
                if (space.allocation) {
                    // Use provided allocation
                    primaryAllocation = {
                        x: space.allocation.x || 1,
                        y: space.allocation.y,
                        allocationUnit: space.allocation.allocationUnit,
                        round: space.allocation.round || "Nearest"
                    };

                    // Add specificDepartments if present
                    if (space.allocation.specificDepartments) {
                        primaryAllocation.specificDepartments = space.allocation.specificDepartments;
                    }
                } else {
                    // Use qty to create building-based allocation
                    primaryAllocation = {
                        x: space.qty || 1,
                        y: 1,
                        allocationUnit: "building",
                        round: "Nearest"
                    };
                }

                return {
                    name: space.name,
                    category: "User Generated",
                    openEnclosed: "Enclosed",
                    description: `User-defined specialty space`,
                    size: {
                        size: space.size,
                        fixed: true,
                        unitOfMeasurement: "Square Feet"
                    },
                    onByDefault: true,
                    qty: {
                        initialQty: 0,
                        escalations: 0
                    },
                    primaryAllocation: primaryAllocation,
                    usePrimary: true,
                    netArea: 0,
                    usableArea: 0,
                    rentableArea: 0
                };
            });

            chat.spaceLibrary.push(...specialtySpaces);
            console.log(`  Added ${specialtySpaces.length} specialty spaces to library`);
        } else {
            console.log(`  No specialty spaces to add`);
        }

        console.log(`\n--- TOTAL SPACES ADDED TO LIBRARY ---`);
        console.log(`  Total spaces in library (before filtering): ${chat.spaceLibrary.length}`);
        console.log(`  Conditional spaces already in library: ${chat.conditionalSpaces?.length || 0}`);

        // Remove duplicate spaces (by _id) before filtering
        console.log(`\n=== REMOVING DUPLICATE SPACES ===`);
        console.log(`  Space library count before deduplication: ${chat.spaceLibrary.length}`);

        const seenIds = new Set();
        chat.spaceLibrary = chat.spaceLibrary.filter(space => {
            const spaceId = space._id.toString();
            if (seenIds.has(spaceId)) {
                console.log(`  Removing duplicate: ${space.name} (${spaceId})`);
                return false;
            }
            seenIds.add(spaceId);
            return true;
        });

        console.log(`  Space library count after deduplication: ${chat.spaceLibrary.length}`);

        // NOW apply filtering (set onByDefault flags based on data points and size requirements)
        filterSpaces(chat, flowType, flowValue);

        // Adjust compositions for spaces that use composition-based allocation
        adjustCompositions(chat);

        console.log("In Office Policy Bucket: " + inOfficePolicyBucket);
        console.log("Level of Internal Mobility: " + levelOfInternalMobility);

        // Grab Workpoint Coverages
        const workpointCoverageSet = await WorkpointCoverageSet.findOne({inOfficePolicy: inOfficePolicyBucket, internalMobility: levelOfInternalMobility});
        let workpointCoverage = workpointCoverageSet.coverage

        console.log(`\n--- WORKPOINT COVERAGES ---`);
        console.log(workpointCoverage)
        
        // Adjust Coverages As Needed
        adjustWorkpointCoverages(workpointCoverage, focusSpaceAllocation, soloCallsCommon);

        // Get planning show up rate
        const planningShowUpRate = chat.dataPoints.find(dp => dp.name === 'planningShowUpRate')?.value || 60;

        let desireOpenCollab = chat.dataPoints.find(dp => dp.name === 'desireOpenCollab').value;
        // Get open collaboration percentage
        let openCollabPercentage;

        if (desireOpenCollab === true) {
            openCollabPercentage = workStyle.openCollabPercentage || 25;
        } else {
            openCollabPercentage = 0;
        }

        // Set design assumptions (returns all scenario configuration data)
        const scenarioData = setDesignAssumptions(
            chat,
            workpointCoverage,
            percentAssigned,
            planningShowUpRate,
            openCollabPercentage,
            assignedPercentEnclosed,
            sharedPercentEnclosed,
            defaultWorkstation,
            defaultOffice,
            flowType,
            targetArea,
            totalHeadcount
        );

        // Get user who created this interview
        const user = await User.findById(chat.creator).populate('account');
        if (!user) {
            throw new Error('User not found for interview');
        }

        // Check if project already exists for this interview
        let project;
        if (chat.project) {
            // Project already exists, retrieve it
            project = await Project.findById(chat.project).populate('scenarios');
            console.log(`\n  Using existing project: ${project.name} (${project._id})`);
        } else {
            // Create new project for this interview
            project = await createProjectForInterview(chat, user);
            chat.project = project._id;
        }

        // Create scenario for this interview
        const scenario = await createScenarioForInterview(chat, project, scenarioData);

        // Reload scenario to get updated values after calculations
        const updatedScenario = await Scenario.findById(scenario._id);

        // Update interview status to completed
        chat.interviewStatus = 'completed';

        // Set dateCompleted only on first program generation
        if (!chat.dateCompleted) {
            chat.dateCompleted = new Date();
        }

        await chat.save();

        console.log("\n=== PROGRAM GENERATION COMPLETE ===");
        console.log(`  Project: ${project.name} (${project._id})`);
        console.log(`  Scenario: ${updatedScenario.name} (${updatedScenario._id})`);
        console.log(`  Planning Population: ${updatedScenario.planningPopulation}`);
        console.log(`  Total Area - Net: ${updatedScenario.totalArea?.net}, Usable: ${updatedScenario.totalArea?.usable}, Rentable: ${updatedScenario.totalArea?.rentable}`);
        console.log(`  Spaces in library: ${chat.spaceLibrary.length}`);
        console.log(`  Spaces turned on: ${chat.spaceLibrary.filter(s => s.onByDefault).length}`);

        return {
            project,
            scenario: updatedScenario,
            spaceLibrary: chat.spaceLibrary
        };

    } catch (error) {
        console.error("Error in generateProgram:", error);
        throw error;
    }
}

/**
 * Go back to a previous question in the interview
 * Reverts data points to their state before that question was answered,
 * moves intermediate questions back to potentialQuestions, and resumes normal flow
 * @param {string} chatId - The chat/interview ID
 * @param {string} targetQuestionId - The question ID to go back to
 * @param {boolean} preserveChatHistory - If true, keeps chat history intact (used for escape/calculation rewinds)
 */
async function goBackToQuestion(chatId, targetQuestionId, preserveChatHistory = false) {
    const chat = await Interview.findById(chatId);

    if (!chat) {
        throw new Error('Chat not found');
    }

    // 1. Find target question index in questionsAsked
    const targetIndex = chat.questionsAsked.findIndex(
        q => q._id.toString() === targetQuestionId
    );

    if (targetIndex === -1) {
        throw new Error('Question not found in answered questions');
    }

    console.log(`\n=== GO BACK TO QUESTION ===`);
    console.log(`  Target question index: ${targetIndex}`);
    console.log(`  Questions to revert: ${chat.questionsAsked.length - targetIndex}`);
    console.log(`  Current question exists: ${!!chat.currentQuestion}`);

    // 2. Get questions to revert (target + all after + currentQuestion)
    const questionsToRevert = [
        ...chat.questionsAsked.slice(targetIndex),
        ...(chat.currentQuestion ? [chat.currentQuestion] : [])
    ];

    // 3. Revert data points in REVERSE order (newest first)
    // This ensures overlapping data points get correct final value
    let revertedDataPointCount = 0;
    for (let i = questionsToRevert.length - 1; i >= 0; i--) {
        const question = questionsToRevert[i];
        if (question.dataPointSnapshot && question.dataPointSnapshot.length > 0) {
            for (const snapshot of question.dataPointSnapshot) {
                const dataPoint = chat.dataPoints.find(
                    dp => dp.name === snapshot.dataPointName
                );
                if (dataPoint) {
                    dataPoint.value = snapshot.valueBefore;
                    dataPoint.confidence = snapshot.confidenceBefore;
                    dataPoint.isAnswered = snapshot.isAnsweredBefore;
                    revertedDataPointCount++;
                }
            }
        }
    }
    console.log(`  Reverted ${revertedDataPointCount} data point changes`);

    // 4. Prepare questions to move back to potentialQuestions (excluding target)
    const questionsForPotential = chat.questionsAsked.slice(targetIndex + 1);
    if (chat.currentQuestion) {
        questionsForPotential.push(chat.currentQuestion);
    }

    // 5. Reset those questions
    questionsForPotential.forEach(q => {
        q.responses = [];
        q.lastUserResponse = undefined;
        q.hasMultipleUserResponses = false;
        q.status = 'inQueue';
        q.questionSummary = undefined;
        q.implicationsSummary = undefined;
        q.observationsSummary = undefined;
        q.dataPointSnapshot = [];
        q.userMessageCount = 0;
    });

    // 6. Move to potentialQuestions
    chat.potentialQuestions.push(...questionsForPotential);
    console.log(`  Moved ${questionsForPotential.length} questions back to potentialQuestions`);

    // 7. Set target as currentQuestion (also reset it)
    const targetQuestion = chat.questionsAsked[targetIndex];
    targetQuestion.responses = [];
    targetQuestion.lastUserResponse = undefined;
    targetQuestion.hasMultipleUserResponses = false;
    targetQuestion.status = 'inQueue';
    targetQuestion.dataPointSnapshot = [];
    targetQuestion.userMessageCount = 0;
    chat.currentQuestion = targetQuestion;

    // 8. Truncate questionsAsked
    chat.questionsAsked = chat.questionsAsked.slice(0, targetIndex);

    // 9. DO NOT filter potentialQuestions by display logic here!
    // Questions should NEVER be dropped - they must always exist in either:
    // questionsAsked, currentQuestion, or potentialQuestions.
    // Display logic filtering happens in determineNextQuestion when selecting
    // the next question to ask. This allows questions to become eligible again
    // if the user's answers change after going back.
    console.log(`  potentialQuestions now has ${chat.potentialQuestions.length} questions`);

    // 10. Handle chatHistory based on preserveChatHistory flag
    if (preserveChatHistory) {
        // For escape/calculation rewinds: keep chat history intact
        // DO NOT add question text here - assembleResponseStreaming will add the assembled response
        // which includes the question. Adding it here would result in a duplicate.
        console.log(`  Preserving chat history (${chat.chatHistory.length} messages) - not adding question (will come from assembled response)`);
    } else {
        // For manual go-back: truncate chatHistory - remove all messages from target question onward
        // Find the FIRST AI message for the target question (there may be follow-ups)
        const targetMsgIndex = chat.chatHistory.findIndex(
            msg => msg.questionId && msg.questionId.toString() === targetQuestionId
        );
        if (targetMsgIndex !== -1) {
            const removedMessages = chat.chatHistory.length - targetMsgIndex;
            chat.chatHistory = chat.chatHistory.slice(0, targetMsgIndex);
            console.log(`  Removed ${removedMessages} messages from chat history`);
        }

        // Add target question back as fresh AI message in chatHistory
        chat.chatHistory.push({
            messageType: 'ai',
            message: targetQuestion.questionText,
            questionId: targetQuestion._id
        });
    }

    // 12. Reset interview status to in_progress (in case it was completed)
    chat.interviewStatus = 'in_progress';

    // 13. Save
    await chat.save();

    console.log(`=== GO BACK COMPLETE ===\n`);

    return {
        success: true,
        currentQuestion: chat.currentQuestion,
        questionsAskedCount: chat.questionsAsked.length,
        potentialQuestionsCount: chat.potentialQuestions.length
    };
}

module.exports = {
    adjustQuestionDisplayOrder,
    getNextDisplayOrder,
    acknowledge,
    decipher,
    generateOffTopicResponse,
    retrieveComponentInfo,
    answerComponents,
    extract,
    processExtraction,
    assembleResponseStreaming,
    addAIResponseToLastQuestion,
    summarizeLastQuestion,
    generateFollowUpQuestion,
    retryDataExtraction,
    retrieveRelevantObservations,
    cleanupObservations,
    generateChatTitleDescription,
    calculateShowUpRate,
    identifyConditionalSpacesFromSignals,
    questionCalculation,
    processSpecialInput,
    deleteInterview,
    deleteAllInterviews,
    determineNextQuestion,
    extractLayered,
    generateProgram,
    evaluateDisplayLogic,
    evaluateDisplayLogicGroup,
    goBackToQuestion
};