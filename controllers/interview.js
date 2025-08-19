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
            "gpt-5-mini-2025-08-07"
        );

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

    async function processInterviewResponse(question, currentResponse) {
        let pastResponses = question.responses?.length > 0 ? question.responses : [];

        const requiredDataPoints = question.dataPoints.filter(q => q.isRequired === true);
        const optionalDataPoints = question.dataPoints.filter(q => q.isRequired === false);

        // Simple template replacement
        let prompt = prompts['interview-sortingHat']
            .replace('{{questionText}}', question.questionText)
            .replace('{{currentResponse}}', currentResponse)
            .replace('{{requiredDataPoints}}', requiredDataPoints.join('; '))
            .replace('{{optionalDataPoints}}', optionalDataPoints.join('; '))
            .replace('{{optionalDataPoints}}', currentResponse);
        
        // Handle past responses conditionally
        if (pastResponses.length > 0) {
            prompt = prompt.replace('{{pastResponses}}', pastResponses.join('; '));
            prompt = prompt.replace(/{{#if pastResponses}}([\s\S]*?){{\/if}}/g, '$1');
        } else {
            prompt = prompt.replace(/{{#if pastResponses}}[\s\S]*?{{\/if}}/g, '');
        }

        // console.log("Prompt:")
        // console.log(prompt)
        console.log("********************")
        console.log("********************")


        // !!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
        // DON'T FORGET TO ADD SPECIALTY PROMPT!!!!!!!!!!!!!!!!!

        // console.log("Prompt:")
        // console.log(prompt)

        // const responseFormat = {
        //     type: "json_schema",
        //     json_schema: {
        //         name: "user_response_analysis",
        //         strict: true,
        //         schema: {
        //         type: "object",
        //         properties: {
        //             summary: {
        //             type: "string",
        //             description: "Brief summary of user's response"
        //             },
        //             isAnswering: {
        //             type: "boolean",
        //             description: "Whether the user is providing an answer to the question"
        //             },
        //             reasonNotAnswering: {
        //             type: "string",
        //             description: "Explanation if isAnswering is false, otherwise can be empty string"
        //             },
        //             components: {
        //             type: "array",
        //             description: "Array of extracted components from the user's response",
        //             items: {
        //                 type: "object",
        //                 properties: {
        //                 type: {
        //                     type: "string",
        //                     description: "Type or category of the component"
        //                 },
        //                 details: {
        //                     type: "string",
        //                     description: "Specific content or details extracted for this component"
        //                 }
        //                 },
        //                 required: ["type", "details"],
        //                 additionalProperties: false
        //             }
        //             },
        //             observations: {
        //             type: "array",
        //             description: "Array of contextual information and observations about the response",
        //             items: {
        //                 type: "string"
        //             }
        //             }
        //         },
        //         required: ["summary", "isAnswering", "reasonNotAnswering", "components", "observations"],
        //         additionalProperties: false
        //         }
        //     }
        // };

        const responseFormat = {
            type: "json_schema",
            json_schema: {
                name: "user_response_analysis",
                strict: true,
                schema: {
                    type: "object",
                    properties: {
                        summary: {
                            type: "string",
                            description: "Brief 1-2 sentence summary of what the user said"
                        },
                        isAnswering: {
                            type: "boolean",
                            description: "Whether the user is providing an answer to the question"
                        },
                        reasonNotAnswering: {
                            type: "string",
                            description: "Brief explanation if isAnswering is false, otherwise empty string"
                        },
                        dataPoints: {
                            type: "array",
                            description: "Array of detected data points (required, can be empty)",
                            items: {
                            type: "object",
                            properties: {
                                key: {
                                type: "string",
                                description: "Object key for data point"
                                },
                                value: {
                                type: "string",
                                description: "Extracted value (string representation of string, number or boolean)"
                                },
                                confidence: {
                                type: "number",
                                description: "Decimal 0-1 representing confidence percentage"
                                }
                            },
                            required: ["key", "value", "confidence"],
                            additionalProperties: false
                            }
                        },
                        howThisIsUsed: {
                            type: "string",
                            description: "If isAnswering=true, brief explanation of impact (2-3 sentences max)"
                        },
                        aiReply: {
                            type: "string",
                            description: "If valid=true, conversational acknowledgment (1-4 sentences)"
                        },
                        components: {
                            type: "array",
                            description: "Array of extracted components from the response",
                            items: {
                            type: "object",
                            properties: {
                                type: {
                                type: "string",
                                description: "Type of component"
                                },
                                details: {
                                type: "string",
                                description: "Specific content/question/request extracted from the response"
                                }
                            },
                            required: ["type", "details"],
                            additionalProperties: false
                            }
                        },
                        observations: {
                            type: "array",
                            description: "Array of contextual information that doesn't directly answer the question",
                            items: {
                            type: "string"
                            }
                        }
                    },
                    required: ["summary", "isAnswering", "reasonNotAnswering", "dataPoints", "howThisIsUsed", "aiReply", "components", "observations"],
                    additionalProperties: false
                }
            }
        };

        try {
            console.time('makeCompletion');
            const sortingHat = await openAIController.makeCompletion(
                [{role: "system", content: prompt}],  // messages array
                responseFormat                        // responseFormat
            );

            console.timeEnd('makeCompletion');
            console.log("******************")
            console.log("******************")

            return sortingHat;
        } catch (error) {
            console.error("Error processing interview response:", error);
        }

    }

    // async function processInterviewResponse(question, currentResponse) {
    //     let pastResponses;
    //     if (question.responses && question.responses.length > 0) {
    //         pastResponses = question.responses
    //     } else {
    //         pastResponses = [];
    //     }

    //     const prompt = `You are analyzing a user's response in a workplace strategy interview. The user was just asked:

    // "${question.questionText}"

    // ${pastResponses.length > 0 ? `Past responses from this user: ${pastResponses.join('; ')}` : ''}

    // ---

    // The user just responded with: "${currentResponse}"

    // ---

    // Analyze the user's response and return a JSON object with the following structure:

    // {
    //   "summary": "Brief 1-2 sentence summary of what the user said",
    //   "isAnswering": boolean,
    //   "reasonNotAnswering": "Brief explanation if isAnswering is false, otherwise empty string",
    //   "components": [
    //     {
    //       "type": "componentType",
    //       "details": "Specific content/question/request extracted from the response"
    //     }
    //   ],
    //   "observations": ["Array of contextual information that doesn't directly answer the question"]
    // }

    // COMPONENT TYPES:
    // - "questionDefinition": Asks for definition/clarification of terms or concepts
    // - "questionAboutQuestion": Questions why this question is asked or doesn't understand the question
    // - "questionAboutInterview": Questions about the AI interviewer's capabilities/process
    // - "questionAboutIndustry": Questions about workplace strategy, real estate, or related industry topics
    // - "action": Requests the AI to perform a specific action
    // - "misc": Off-topic chitchat unrelated to workplace strategy

    // ANALYSIS RULES:
    // - Set isAnswering = true if the user attempts to answer (even partially) OR provides answer content along with questions
    // - Set isAnswering = false only if they purely ask questions without any attempt to answer
    // - Include ALL applicable component types found in the response
    // - Extract actual questions/requests for the details field, not paraphrases
    // - Capture relevant contextual information in observations that might inform the interview

    // EXAMPLES:

    // Example 1:
    // Question: "Are you planning an office based on a specific headcount or do you have a target square footage in mind?"
    // User response: "What do you mean? I think headcount? We have about 150 people that we're planning for. It's hard to say though because things are kinda crazy with AI right now being a tech company."

    // Response:
    // {
    //   "summary": "User asks for clarification but indicates planning for headcount with 150 people, noting uncertainty due to AI industry volatility",
    //   "isAnswering": true,
    //   "reasonNotAnswering": "",
    //   "components": [
    //     {
    //       "type": "questionAboutQuestion",
    //       "details": "What do you mean?"
    //     }
    //   ],
    //   "observations": [
    //     "tech company",
    //     "things are kinda crazy with AI right now"
    //   ]
    // }

    // Example 2:
    // Question: "Tell me about your company culture and work environment. How would you describe the organizational style?"
    // User response: "I'm not sure how to answer this. Can you give me some examples? Also, are you able to show me what other companies similar to ours have done?"

    // Response:
    // {
    //   "summary": "User is unsure how to respond and requests examples and benchmarking information",
    //   "isAnswering": false,
    //   "reasonNotAnswering": "User expressed uncertainty about how to answer the question",
    //   "components": [
    //     {
    //       "type": "questionAboutQuestion",
    //       "details": "Can you give me some examples?"
    //     },
    //     {
    //       "type": "questionAboutInterview",
    //       "details": "are you able to show me what other companies similar to ours have done?"
    //     }
    //   ],
    //   "observations": []
    // }

    // Return ONLY the JSON object, no additional text.`;

    //     const responseFormat = {
    //         type: "json_schema",
    //         json_schema: {
    //             name: "user_response_analysis",
    //             strict: true,
    //             schema: {
    //             type: "object",
    //             properties: {
    //                 summary: {
    //                 type: "string",
    //                 description: "Brief summary of user's response"
    //                 },
    //                 isAnswering: {
    //                 type: "boolean",
    //                 description: "Whether the user is providing an answer to the question"
    //                 },
    //                 reasonNotAnswering: {
    //                 type: "string",
    //                 description: "Explanation if isAnswering is false, otherwise can be empty string"
    //                 },
    //                 components: {
    //                 type: "array",
    //                 description: "Array of extracted components from the user's response",
    //                 items: {
    //                     type: "object",
    //                     properties: {
    //                     type: {
    //                         type: "string",
    //                         description: "Type or category of the component"
    //                     },
    //                     details: {
    //                         type: "string",
    //                         description: "Specific content or details extracted for this component"
    //                     }
    //                     },
    //                     required: ["type", "details"],
    //                     additionalProperties: false
    //                 }
    //                 },
    //                 observations: {
    //                 type: "array",
    //                 description: "Array of contextual information and observations about the response",
    //                 items: {
    //                     type: "string"
    //                 }
    //                 }
    //             },
    //             required: ["summary", "isAnswering", "reasonNotAnswering", "components", "observations"],
    //             additionalProperties: false
    //             }
    //         }
    //     };

    //     try {
    //         const sortingHat = await openAIController.makeCompletion(
    //             [{role: "system", content: prompt}],  // messages array
    //             "gpt-5-mini-2025-08-07",             // model
    //             responseFormat                        // responseFormat
    //         );

    //         return sortingHat;
    //     } catch (error) {
    //         console.error("Error processing interview response:", error);
    //     }
        

    // }




    module.exports = {
        adjustQuestionDisplayOrder,
        getNextDisplayOrder,
        processInterviewResponse,
        acknowledge,
        decipher
    };