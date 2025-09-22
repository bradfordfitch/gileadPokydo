// Interview Test Tracker JavaScript
class InterviewTracker {
    constructor() {
        this.chatId = document.getElementById('trackerData').getAttribute('chatId');
        this.refreshInterval = null;
        this.currentData = null;
        this.autoRefreshEnabled = true;
        
        this.init();
    }

    getDataPointExtractionSummary(question) {
        if (!question || !question.dataPoints) return null;
        
        // Count successful vs failed extractions based on question data points
        const targetDataPoints = question.dataPoints || [];
        
        return {
            successful: targetDataPoints.filter(dp => {
                const fullDP = this.currentData?.dataPoints?.find(idp => idp.name === dp.dataPointName);
                return fullDP?.isAnswered || false;
            }).length,
            failed: targetDataPoints.filter(dp => {
                const fullDP = this.currentData?.dataPoints?.find(idp => idp.name === dp.dataPointName);
                return !fullDP?.isAnswered;
            }).length,
            observations: 0 // This would need to be tracked per response
        };
    }

    hasDataPointExtractions(question) {
        return question && question.dataPoints && question.dataPoints.length > 0;
    }

    init() {
        this.setupEventListeners();
        this.loadInitialData();
        this.startAutoRefresh();
    }

    setupEventListeners() {
        // Manual refresh button
        document.getElementById('refreshButton').addEventListener('click', () => {
            this.refreshData();
        });

        document.getElementById('refreshButton2').addEventListener('click', () => {
            this.refreshData();
        });

        // Auto refresh toggle
        document.getElementById('autoRefresh').addEventListener('change', (e) => {
            this.autoRefreshEnabled = e.target.checked;
            if (this.autoRefreshEnabled) {
                this.startAutoRefresh();
            } else {
                this.stopAutoRefresh();
            }
        });

        // Event delegation for toggle buttons
        document.addEventListener('click', (e) => {
            const toggleButton = e.target.closest('[data-toggle]');
            if (toggleButton) {
                const targetElement = toggleButton.nextElementSibling;
                if (targetElement) {
                    targetElement.classList.toggle('d-none');
                }
            }
        });
    }

    async loadInitialData() {
        await this.refreshData();
    }

    startAutoRefresh() {
        if (this.refreshInterval) {
            clearInterval(this.refreshInterval);
        }
        
        if (this.autoRefreshEnabled) {
            this.refreshInterval = setInterval(() => {
                this.refreshData();
            }, 3000); // Refresh every 3 seconds
        }
    }

    stopAutoRefresh() {
        if (this.refreshInterval) {
            clearInterval(this.refreshInterval);
            this.refreshInterval = null;
        }
    }

    async refreshData() {
        try {
            // Store currently open accordion items before refresh
            const openAccordions = this.getOpenAccordionItems();
            
            const response = await fetch(`/admin/poky/chats/${this.chatId}/data`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            this.currentData = data;
            this.updateUI(data);
            
            // Restore open accordion items after update
            this.restoreOpenAccordionItems(openAccordions);
            
        } catch (error) {
            console.error('Error refreshing data:', error);
            this.showError('Failed to refresh data');
        }
    }

    getOpenAccordionItems() {
        const openItems = [];
        document.querySelectorAll('.accordion-collapse.show').forEach(item => {
            openItems.push(item.id);
        });
        return openItems;
    }

    restoreOpenAccordionItems(openItems) {
        setTimeout(() => {
            openItems.forEach(itemId => {
                const element = document.getElementById(itemId);
                if (element) {
                    element.classList.add('show');
                    const button = document.querySelector(`[data-bs-target="#${itemId}"]`);
                    if (button) {
                        button.classList.remove('collapsed');
                        button.setAttribute('aria-expanded', 'true');
                    }
                }
            });
        }, 100);
    }

    updateUI(data) {
        this.updateCurrentQuestion(data.currentQuestion);
        this.updateDataPointsStatus(data.dataPoints);
        this.updateChatHistory(data.chatHistory, data.questionsAsked);
        this.updateQuestionsAsked(data.questionsAsked);
        this.updatePotentialQuestions(data.potentialQuestions);
        this.updateCounts(data);
    }

    updateCurrentQuestion(currentQuestion) {
        const container = document.getElementById('currentQuestionContent');
        
        if (currentQuestion) {
            container.innerHTML = `
                <p class="fw-bold">${this.escapeHtml(currentQuestion.questionText)}</p>
                <small class="text-muted">Phase: ${currentQuestion.phase || 1}</small>
                ${currentQuestion.whyWeAsk ? `
                    <div class="mt-2">
                        <strong>Why we ask:</strong> ${this.escapeHtml(currentQuestion.whyWeAsk)}
                    </div>
                ` : ''}
                ${currentQuestion.dataPoints && currentQuestion.dataPoints.length > 0 ? `
                    <div class="mt-2">
                        <strong>Required Data Points:</strong>
                        <ul class="small mt-1">
                            ${currentQuestion.dataPoints
                                .filter(dp => dp.isRequired)
                                .map(dp => `<li>${dp.dataPointName}</li>`)
                                .join('')}
                        </ul>
                    </div>
                ` : ''}
            `;
        } else {
            container.innerHTML = '<p class="text-muted">No current question</p>';
        }
    }

    updateDataPointsStatus(dataPoints) {
        const container = document.getElementById('dataPointsStatus');
        
        if (!dataPoints || dataPoints.length === 0) {
            container.innerHTML = '<p class="text-muted">No data points tracked</p>';
            return;
        }

        const answeredCount = dataPoints.filter(dp => dp.isAnswered).length;
        const totalCount = dataPoints.length;
        const percentComplete = Math.round((answeredCount / totalCount) * 100);

        container.innerHTML = `
            <div class="mb-3">
                <div class="d-flex justify-content-between">
                    <span>Progress</span>
                    <span>${answeredCount}/${totalCount} (${percentComplete}%)</span>
                </div>
                <div class="progress">
                    <div class="progress-bar" role="progressbar" style="width: ${percentComplete}%"></div>
                </div>
            </div>
            <div class="row">
                ${dataPoints.slice(0, 10).map(dp => `
                    <div class="col-12 mb-2">
                        <div class="d-flex justify-content-between align-items-center">
                            <span class="small">${this.escapeHtml(dp.name)}</span>
                            <div>
                                ${dp.isAnswered ? 
                                    `<span class="badge bg-success">✓</span> <small>${dp.confidence ? Math.round(dp.confidence * 100) + '%' : ''}</small>` : 
                                    '<span class="badge bg-secondary">-</span>'
                                }
                            </div>
                        </div>
                    </div>
                `).join('')}
                ${dataPoints.length > 10 ? `<div class="small text-muted">... and ${dataPoints.length - 10} more</div>` : ''}
            </div>
        `;
    }

    updateChatHistory(chatHistory, questionsAsked) {
        const container = document.getElementById('chatHistoryContainer');
        
        if (!chatHistory || chatHistory.length === 0) {
            container.innerHTML = '<p class="text-muted">No chat history</p>';
            return;
        }

        // Group messages by question sessions
        const sessionedHistory = this.groupMessagesBySession(chatHistory, questionsAsked);
        
        container.innerHTML = sessionedHistory.map((session, sessionIndex) => `
            <div class="session-group mb-4 border rounded p-3 bg-light">
                <div class="session-header mb-3">
                    <h6 class="text-primary mb-1">
                        <i class="bi bi-chat-square-dots"></i> 
                        ${session.question ? `Question: ${this.escapeHtml(session.question.questionText)}` : 'Current Session'}
                    </h6>
                    ${session.question && session.dataPointExtractions ? `
                        <div class="extraction-summary mb-2">
                            <span class="badge bg-success me-1">${session.dataPointExtractions.successful || 0} extracted</span>
                            <span class="badge bg-warning me-1">${session.dataPointExtractions.failed || 0} failed</span>
                            <span class="badge bg-info">${session.dataPointExtractions.observations || 0} observations</span>
                        </div>
                    ` : ''}
                </div>
                
                <div class="messages">
                    ${session.messages.map(msg => this.renderDetailedMessage(msg, session.question)).join('')}
                </div>
                
                ${session.question && this.hasDataPointExtractions(session.question) ? this.renderDataPointExtractions(session.question) : ''}
            </div>
        `).join('');
    }

    groupMessagesBySession(chatHistory, questionsAsked) {
        const sessions = [];
        
        // Add completed questions as sessions
        if (questionsAsked && questionsAsked.length > 0) {
            questionsAsked.forEach(question => {
                const questionMessages = [];
                
                // Add messages in correct chronological order
                if (question.responses && question.responses.length > 0) {
                    // Sort responses by their original order in chatHistory if possible
                    // For now, assume AI messages come first, then user messages
                    const aiMessages = question.responses.filter(r => r.messageType === 'ai');
                    const userMessages = question.responses.filter(r => r.messageType === 'user');
                    
                    // Add AI question first, then user responses, then AI responses
                    aiMessages.slice(0, 1).forEach(msg => questionMessages.push(msg)); // First AI message (question)
                    userMessages.forEach(msg => questionMessages.push(msg)); // User responses
                    aiMessages.slice(1).forEach(msg => questionMessages.push(msg)); // Follow-up AI responses
                }
                
                sessions.push({
                    question: question,
                    messages: questionMessages,
                    dataPointExtractions: this.getDataPointExtractionSummary(question)
                });
            });
        }
        
        // Add current session with recent unprocessed messages
        const recentMessages = chatHistory.slice(-5);
        if (recentMessages.length > 0) {
            sessions.push({
                question: null,
                messages: recentMessages,
                dataPointExtractions: null
            });
        }
        
        return sessions;
    }

    renderDetailedMessage(msg, question) {
        return `
            <div class="detailed-message mb-3 p-3 border rounded ${msg.messageType === 'ai' ? 'bg-success-subtle border-success' : 'bg-primary-subtle border-primary'}">
                <div class="d-flex justify-content-between align-items-start mb-2">
                    <strong class="${msg.messageType === 'ai' ? 'text-success' : 'text-primary'}">
                        <i class="bi bi-${msg.messageType === 'ai' ? 'robot' : 'person'}"></i>
                        ${msg.messageType === 'ai' ? 'AI Assistant' : 'User'}
                    </strong>
                    <small class="text-muted">${this.formatTimestamp(new Date())}</small>
                </div>
                <div class="message-content">
                    ${this.escapeHtml(msg.message)}
                </div>
            </div>
        `;
    }

    renderDataPointExtractions(question) {
        if (!this.hasDataPointExtractions(question)) return '';
        
        return `
            <div class="data-point-extractions mt-3 p-3 bg-white border rounded">
                <div class="extraction-header mb-3">
                    <h6 class="text-dark mb-0">
                        <i class="bi bi-database-check"></i> Data Point Extraction Results
                    </h6>
                </div>
                
                <div class="extraction-grid">
                    ${question.dataPoints.map(dp => this.renderCompactDataPointDetail(dp, question)).join('')}
                </div>
                
                ${question.observations && question.observations.length > 0 ? `
                    <div class="observations mt-3 pt-3 border-top">
                        <h6 class="text-muted mb-2">Observations:</h6>
                        ${question.observations.map(obs => `
                            <div class="observation-item small p-2 bg-light border-start border-info border-3 mb-1">
                                ${this.escapeHtml(obs)}
                            </div>
                        `).join('')}
                    </div>
                ` : ''}
            </div>
        `;
    }

    renderCompactDataPointDetail(dp, question) {
        // Find the full data point from interview data
        const fullDataPoint = this.currentData?.dataPoints?.find(idp => idp.name === dp.dataPointName) || {};
        
        const isAnswered = fullDataPoint.isAnswered || false;
        const confidence = fullDataPoint.confidence || 0;
        const value = fullDataPoint.value;
        const isRequired = dp.isRequired || false;
        
        return `
            <div class="compact-dp-card mb-2 p-3 border rounded ${isAnswered ? 'bg-success-subtle border-success' : 'bg-warning-subtle border-warning'}">
                <div class="dp-header d-flex justify-content-between align-items-center mb-2">
                    <div class="dp-title">
                        <strong class="dp-name ${isAnswered ? 'text-success' : 'text-warning'}">
                            ${this.escapeHtml(dp.dataPointName)}
                        </strong>
                        <div class="dp-badges">
                            ${isRequired ? '<span class="badge bg-danger">Required</span>' : '<span class="badge bg-secondary">Optional</span>'}
                            ${isAnswered ? '<span class="badge bg-success ms-1">✓ Extracted</span>' : '<span class="badge bg-warning ms-1">Not Captured</span>'}
                        </div>
                    </div>
                    <div class="dp-confidence">
                        ${isAnswered ? `
                            <div class="confidence-display">
                                <small class="text-muted">Confidence</small>
                                <div class="progress-bar-mini ${confidence >= 0.7 ? 'bg-success' : confidence >= 0.4 ? 'bg-warning' : 'bg-danger'}" 
                                     style="width: ${Math.round(confidence * 100)}%">
                                </div>
                                <small class="fw-bold">${Math.round(confidence * 100)}%</small>
                            </div>
                        ` : ''}
                    </div>
                </div>
                
                ${isAnswered ? `
                    <div class="dp-content">
                        <div class="extracted-value mb-2">
                            <span class="value-label">Value:</span>
                            <code class="extracted-code">${this.formatDataPointValue(value, fullDataPoint.dataType)}</code>
                            <span class="badge bg-info ms-2">${fullDataPoint.dataType || 'unknown'}</span>
                        </div>
                        
                        ${fullDataPoint.description ? `
                            <div class="description-section">
                                <button class="btn btn-link btn-sm p-0 description-toggle" data-toggle="description">
                                    <i class="bi bi-info-circle"></i> Description
                                </button>
                                <div class="description-content small text-muted d-none mt-1">
                                    ${this.escapeHtml(fullDataPoint.description)}
                                </div>
                            </div>
                        ` : ''}
                        
                        ${fullDataPoint.evidence && fullDataPoint.evidence.length > 0 ? `
                            <div class="evidence-section mt-2">
                                <button class="btn btn-link btn-sm p-0 evidence-toggle" data-toggle="evidence">
                                    <i class="bi bi-quote"></i> Evidence (${fullDataPoint.evidence.length})
                                </button>
                                <div class="evidence-content d-none mt-1">
                                    ${fullDataPoint.evidence.slice(0, 2).map(evidence => `
                                        <div class="evidence-item small p-2 bg-light rounded mb-1">
                                            "${this.escapeHtml(evidence)}"
                                        </div>
                                    `).join('')}
                                    ${fullDataPoint.evidence.length > 2 ? `<small class="text-muted">... and ${fullDataPoint.evidence.length - 2} more</small>` : ''}
                                </div>
                            </div>
                        ` : ''}
                    </div>
                ` : `
                    <div class="missing-info small text-muted">
                        This data point was not successfully extracted from the user's response.
                        ${fullDataPoint.description ? `
                            <div class="expected-description mt-1">
                                <button class="btn btn-link btn-sm p-0" data-toggle="expected">
                                    <i class="bi bi-info-circle"></i> What we're looking for
                                </button>
                                <div class="small d-none mt-1">${this.escapeHtml(fullDataPoint.description)}</div>
                            </div>
                        ` : ''}
                    </div>
                `}
            </div>
        `;
    }

    formatDataPointValue(value, dataType) {
        if (value === null || value === undefined) return 'null';
        
        // Handle the case where we have an array but dataType is 'text' (like departments)
        if (dataType === 'text' && Array.isArray(value)) {
            const jsonString = JSON.stringify(value, null, 2);
            if (jsonString.length > 200) {
                return jsonString.substring(0, 200) + '...';
            }
            return jsonString;
        }
        
        switch(dataType) {
            case 'arrayOfObjects':
            case 'object':
                const jsonString = JSON.stringify(value, null, 2);
                // If it's a long JSON, truncate for display
                if (jsonString.length > 200) {
                    return jsonString.substring(0, 200) + '...';
                }
                return jsonString;
            case 'boolean':
                return value ? 'true' : 'false';
            case 'percent':
                return `${value}%`;
            case 'text':
                // Handle objects that somehow got stored as text dataType
                if (typeof value === 'object' && value !== null) {
                    const jsonString = JSON.stringify(value, null, 2);
                    if (jsonString.length > 200) {
                        return jsonString.substring(0, 200) + '...';
                    }
                    return jsonString;
                }
                // Truncate very long text values
                const textValue = String(value);
                if (textValue.length > 150) {
                    return textValue.substring(0, 150) + '...';
                }
                return textValue;
            default:
                // Fallback for any unhandled types - if it's an object, stringify it
                if (typeof value === 'object' && value !== null) {
                    const jsonString = JSON.stringify(value, null, 2);
                    if (jsonString.length > 200) {
                        return jsonString.substring(0, 200) + '...';
                    }
                    return jsonString;
                }
                return String(value);
        }
    }

    getTargetedDataPoints(question) {
        if (!question.dataPoints || question.dataPoints.length === 0) return 'None';
        
        const required = question.dataPoints.filter(dp => dp.isRequired).length;
        const optional = question.dataPoints.filter(dp => !dp.isRequired).length;
        
        return `${required} required, ${optional} optional`;
    }

    formatTimestamp(date) {
        return date.toLocaleTimeString('en-US', { 
            hour12: true, 
            hour: 'numeric', 
            minute: '2-digit',
            second: '2-digit'
        });
    }

    updateQuestionsAsked(questionsAsked) {
        const container = document.getElementById('questionsAskedAccordion');
        document.getElementById('questionsAskedCount').textContent = questionsAsked ? questionsAsked.length : 0;
        
        if (!questionsAsked || questionsAsked.length === 0) {
            container.innerHTML = '<p class="text-muted">No questions asked yet</p>';
            return;
        }

        container.innerHTML = questionsAsked.map((question, index) => `
            <div class="accordion-item">
                <h2 class="accordion-header" id="question-${index}">
                    <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" 
                            data-bs-target="#collapse-question-${index}">
                        Q${index + 1}: ${this.escapeHtml(question.questionText)}
                        ${question.responses ? `<span class="badge bg-primary ms-2">${question.responses.length} responses</span>` : ''}
                    </button>
                </h2>
                <div id="collapse-question-${index}" class="accordion-collapse collapse" 
                     data-bs-parent="#questionsAskedAccordion">
                    <div class="accordion-body">
                        ${question.responses && question.responses.length > 0 ? `
                            <div class="responses">
                                ${question.responses.map(resp => `
                                    <div class="response mb-2 p-2 border rounded ${resp.messageType === 'ai' ? 'bg-light' : 'bg-primary-subtle'}">
                                        <strong class="${resp.messageType === 'ai' ? 'text-success' : 'text-primary'}">
                                            ${resp.messageType === 'ai' ? 'AI' : 'User'}:
                                        </strong>
                                        <div class="mt-1">${this.escapeHtml(resp.message)}</div>
                                    </div>
                                `).join('')}
                            </div>
                        ` : '<p class="text-muted">No responses recorded</p>'}
                        
                        ${question.dataPoints && question.dataPoints.length > 0 ? `
                            <div class="mt-3">
                                <strong>Data Points:</strong>
                                <ul class="small">
                                    ${question.dataPoints.map(dp => `
                                        <li>${dp.dataPointName} ${dp.isRequired ? '<span class="badge bg-danger">Required</span>' : '<span class="badge bg-secondary">Optional</span>'}</li>
                                    `).join('')}
                                </ul>
                            </div>
                        ` : ''}
                    </div>
                </div>
            </div>
        `).join('');
    }

    updatePotentialQuestions(potentialQuestions) {
        const container = document.getElementById('potentialQuestionsContainer');
        document.getElementById('potentialQuestionsCount').textContent = potentialQuestions ? potentialQuestions.length : 0;
        
        if (!potentialQuestions || potentialQuestions.length === 0) {
            container.innerHTML = '<p class="text-muted">No potential questions in queue</p>';
            return;
        }

        // Sort by display order
        const sortedQuestions = [...potentialQuestions].sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
        
        container.innerHTML = `
            <div class="list-group">
                ${sortedQuestions.slice(0, 15).map(question => `
                    <div class="list-group-item d-flex justify-content-between align-items-center">
                        <div>
                            <span class="badge bg-info me-2">${question.displayOrder || 0}</span>
                            <span>${this.escapeHtml(question.questionText)}</span>
                        </div>
                        <div>
                            <span class="badge bg-secondary">Phase ${question.phase || 1}</span>
                            ${question.displayLogic && question.displayLogic.groups && question.displayLogic.groups.length > 0 ? 
                                '<span class="badge bg-warning ms-1" title="Has display logic">Logic</span>' : 
                                ''
                            }
                        </div>
                    </div>
                `).join('')}
                ${potentialQuestions.length > 15 ? 
                    `<div class="list-group-item text-muted text-center">... and ${potentialQuestions.length - 15} more questions</div>` : 
                    ''
                }
            </div>
        `;
    }

    updateCounts(data) {
        // Update any other counts if needed
        if (data.observations && data.observations.length > 0) {
            // Could add an observations section if desired
        }
    }

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showError(message) {
        console.error(message);
        // Could add a toast notification here
    }

    // Cleanup when page is unloaded
    destroy() {
        this.stopAutoRefresh();
    }
}

// Initialize the tracker when the page loads
document.addEventListener('DOMContentLoaded', function() {
    window.interviewTracker = new InterviewTracker();
});

// Cleanup on page unload
window.addEventListener('beforeunload', function() {
    if (window.interviewTracker) {
        window.interviewTracker.destroy();
    }
});