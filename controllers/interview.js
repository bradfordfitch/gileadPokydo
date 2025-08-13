const { Question } = require('../models/interview');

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

module.exports = {
    adjustQuestionDisplayOrder,
    getNextDisplayOrder
};