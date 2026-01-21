console.log("Interview Chat Loaded");

// Helper function to reliably focus the message input
function focusMessageInput(delay = 100) {
    setTimeout(() => {
        const input = document.getElementById('messageInput');
        if (input && !input.disabled) {
            input.focus();
            // Move cursor to end of any existing text
            const len = input.value.length;
            input.setSelectionRange(len, len);
        }
    }, delay);
}

const initials = document.getElementById("data").getAttribute("initials");
const isNewChat = document.getElementById("data").getAttribute("isNewChat") === 'true';
const currentQuestion = document.getElementById("data").getAttribute("currentQuestion");
const currentQuestionId = document.getElementById("data").getAttribute("currentQuestionId");
const chatId = document.getElementById("data").getAttribute("chatId");

const isAdmin = document.getElementById("data").getAttribute("isAdmin") === 'true';
const interviewStatus = document.getElementById("data").getAttribute("interviewStatus");

// Track if current question has layered extraction (for "taking longer" messages)
let currentQuestionHasLayeredExtraction = document.getElementById("data").getAttribute("hasLayeredExtraction") === 'true';

// Messages to show when extraction will take longer
const complexExtractionMessages = [
    " This one has a lot to unpack - give me a moment.",
    " Let me take a sec to think through this one.",
    " There's a lot here to consider - bear with me.",
    " Processing... this question covers a lot of ground.",
    " Taking a moment to work through all of this."
];

// State tracking for retry functionality
let lastSubmission = {
    message: null,
    hadExcel: false,
    specialInputData: null
};
let isRetryAttempt = false;

if (isAdmin) {
    console.log("Admin mode enabled");
    const jumpToQuestionModal = document.getElementById("jumpToQuestionModal");
    const myJumpToQuestionModal = new bootstrap.Modal(jumpToQuestionModal);

    document.getElementById("userAccountMenu").addEventListener("click", function() {
        myJumpToQuestionModal.show();
    });
}

// Scroll to Bottom Button functionality
const scrollToBottomBtn = document.getElementById('scrollToBottomBtn');
const chatMessagesContainer = document.getElementById('chatMessagesContainer');

function isNearBottom(threshold = 100) {
    const scrollTop = chatMessagesContainer.scrollTop;
    const scrollHeight = chatMessagesContainer.scrollHeight;
    const clientHeight = chatMessagesContainer.clientHeight;
    return scrollHeight - scrollTop - clientHeight < threshold;
}

function updateScrollButtonVisibility() {
    if (isNearBottom()) {
        scrollToBottomBtn.classList.add('d-none');
    } else {
        scrollToBottomBtn.classList.remove('d-none');
    }
}

chatMessagesContainer.addEventListener('scroll', updateScrollButtonVisibility);

scrollToBottomBtn.addEventListener('click', function() {
    chatMessagesContainer.scrollTo({
        top: chatMessagesContainer.scrollHeight,
        behavior: 'smooth'
    });
});

// Go Back to Question functionality
let goBackQuestionId = null;
const goBackModalElement = document.getElementById('goBackModal');
const goBackModal = goBackModalElement ? new bootstrap.Modal(goBackModalElement) : null;

function initializeGoBackButton(btn) {
    // Initialize tooltip
    new bootstrap.Tooltip(btn);

    // Add click handler
    btn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation(); // Prevent triggering the parent <a> click

        goBackQuestionId = this.getAttribute('data-question-id');
        if (goBackModal) {
            goBackModal.show();
        }
    });
}

// Initialize go-back buttons on page load for any existing sidebar items
function initializeExistingGoBackButtons() {
    document.querySelectorAll('.go-back-btn').forEach(btn => {
        initializeGoBackButton(btn);
    });
}

// Confirm go back action
if (document.getElementById('confirmGoBackBtn')) {
    document.getElementById('confirmGoBackBtn').addEventListener('click', async function() {
        if (!goBackQuestionId) return;

        const btn = this;
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Going back...';

        try {
            const response = await fetchWithTimeout(`/poky/chats/${chatId}/goBackToQuestion`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ questionId: goBackQuestionId })
            });

            const result = await response.json();

            if (result.success) {
                // Close modal and reload page to reflect new state
                if (goBackModal) {
                    goBackModal.hide();
                }
                window.location.reload();
            } else {
                showAlert('danger', result.error || 'Failed to go back');
                btn.disabled = false;
                btn.innerHTML = '<i class="bi bi-arrow-counterclockwise me-1"></i>Go Back';
            }
        } catch (error) {
            console.error('Error going back to question:', error);
            showAlert('danger', error.message || 'An error occurred. Please try again.');
            btn.disabled = false;
            btn.innerHTML = '<i class="bi bi-arrow-counterclockwise me-1"></i>Go Back';
        }
    });
}

// Fetch helper with timeout (does NOT throw on non-OK responses - let callers handle checkout errors etc.)
async function fetchWithTimeout(url, options = {}, timeoutMs = 25000) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal
        });

        return response;
    } catch (error) {
        if (error.name === 'AbortError') {
            throw new Error('Request timed out. Please try again.');
        }
        throw error;
    } finally {
        clearTimeout(timeoutId);
    }
}

// Generate unique idempotency key for request deduplication
// Used to prevent duplicate processing when client retries after timeout
function generateIdempotencyKey() {
    // Modern browsers: use native crypto.randomUUID()
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }

    // Fallback: UUID v4-like string for older browsers
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

// Special input state management
let hasSpecialInput = !!(currentQuestion && typeof currentQuestion === 'object' && 'hasSpecialInput' in currentQuestion) 
    ? currentQuestion.hasSpecialInput === 'true' 
    : false;

let isSpecialInputActive = false; // Track if special input container is currently visible/active

let chatHistoryData = [];
try {
    const chatHistoryAttr = document.getElementById("data").getAttribute("chatHistory");
    // console.log("Raw chatHistory attribute:", chatHistoryAttr);
    
    // Decode HTML entities
    const decodedJSON = chatHistoryAttr
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');
    
    // console.log("Decoded JSON:", decodedJSON);
    chatHistoryData = JSON.parse(decodedJSON || '[]');
    // console.log("Parsed chatHistory:", chatHistoryData);
} catch (error) {
    console.error("Error parsing chatHistory:", error);
    // console.log("Falling back to empty array");
    chatHistoryData = [];
}

// Parse special input data if present (for go-back scenarios)
const specialInputType = document.getElementById("data").getAttribute("specialInputType");
let specialInputDataFromTemplate = null;
try {
    const rawData = document.getElementById("data").getAttribute("specialInputData");
    if (rawData) {
        const decodedData = rawData
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&amp;/g, '&');
        specialInputDataFromTemplate = JSON.parse(decodedData);
    }
} catch (error) {
    console.error("Error parsing specialInputData:", error);
}

// Function to add AI message without typewriter effect (for chat history)
function addAIMessageInstant(text, questionId = null) {
    const chatContainer = document.getElementById('chatMessagesContainer');
    const chatSpacer = document.getElementById('chatSpacer');

    // Remove latest-ai-message class from previous AI messages
    const previousLatest = chatContainer.querySelector('.aiMessage.latest-ai-message');
    if (previousLatest) {
        previousLatest.classList.remove('latest-ai-message');
    }

    // Check if this message contains an old-format program artifact
    // Old format has .view-program-btn, new format has .space-program-btn
    let processedText = text;
    if (text.includes('view-program-btn') && !text.includes('space-program-btn')) {
        // Extract projectId and scenarioId from the old format
        const projectIdMatch = text.match(/data-project-id=["']([^"']+)["']/);
        const scenarioIdMatch = text.match(/data-scenario-id=["']([^"']+)["']/);

        if (projectIdMatch && scenarioIdMatch) {
            const projectId = projectIdMatch[1];
            const scenarioId = scenarioIdMatch[1];

            // Replace old artifact with new format skeleton (values will be filled by updateArtifactsWithCurrentData)
            processedText = `<div class="program-artifact"
                 data-project-id="${projectId}"
                 data-scenario-id="${scenarioId}"
                 data-net-area="..."
                 data-usable-area="..."
                 data-rentable-area="...">
                <h4 class="program-card-header">
                    <i class="bi bi-check-circle-fill"></i>
                    Your Space Program is Ready!
                </h4>
                <div class="program-card-metrics">
                    <div class="metric-item">
                        <i class="bi bi-person-fill"></i>
                        <span class="metric-value" data-artifact-headcount>...</span>
                        <span class="metric-label">people</span>
                    </div>
                    <div class="metric-divider"></div>
                    <div class="metric-item">
                        <i class="bi bi-rulers"></i>
                        <span class="metric-value" data-artifact-area>...</span>
                        <select class="area-unit-select" data-artifact-id="${scenarioId}">
                            <option value="nsf">NSF</option>
                            <option value="usf" selected>USF</option>
                            <option value="rsf">RSF</option>
                        </select>
                        <i class="bi bi-question-circle area-help-icon"
                           data-bs-toggle="tooltip"
                           data-bs-placement="top"
                           data-bs-html="true"
                           title="<strong>NSF</strong>: Net Square Feet - actual space footprint<br><strong>USF</strong>: Usable Square Feet - includes circulation<br><strong>RSF</strong>: Rentable Square Feet - includes loss factor"></i>
                    </div>
                </div>
                <div class="program-card-buttons">
                    <button class="program-btn space-program-btn"
                            data-project-id="${projectId}"
                            data-scenario-id="${scenarioId}"
                            data-tab="program">
                        <i class="bi bi-building"></i>
                        Space Program
                    </button>
                    <button class="program-btn analysis-btn"
                            data-project-id="${projectId}"
                            data-scenario-id="${scenarioId}"
                            data-tab="analysis">
                        <i class="bi bi-bar-chart-line"></i>
                        Analysis
                    </button>
                </div>
            </div>`;
        }
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = 'aiMessage latest-ai-message';
    if (questionId) {
        messageDiv.setAttribute('data-question-id', questionId);
    }
    messageDiv.innerHTML = `
        <div class="ai-content">
            <p>${processedText}</p>
            <div class="feedback-buttons">
                <i class="bi bi-hand-thumbs-up feedback-icon" data-feedback-type="positive" title="Good response"></i>
                <i class="bi bi-hand-thumbs-down feedback-icon" data-feedback-type="negative" title="Bad response"></i>
            </div>
        </div>
    `;

    // Insert before the spacer
    chatContainer.insertBefore(messageDiv, chatSpacer);

    // Add feedback button listeners
    attachFeedbackListeners(messageDiv, text);

    scrollToBottom(false); // Instant scroll for history
}

const populateFirstQuestion = () => {
    if (isNewChat) {
        // New chat: show first question with typewriter effect
        addAIMessage(currentQuestion, 22, false, currentQuestionId);
        // Check if first question has special input
        if (specialInputType && specialInputDataFromTemplate) {
            populateSpecialInput(specialInputType, specialInputDataFromTemplate);
        }
    } else {
        // Existing chat: display chat history without typewriter effect
        if (chatHistoryData && chatHistoryData.length > 0) {
            chatHistoryData.forEach(message => {
                if (message.messageType === 'user') {
                    addUserMessage(message.message, initials);
                } else if (message.messageType === 'ai') {
                    addAIMessageInstant(message.message, message.questionId || null);
                }
            });
        }
        // Check if current question has special input (e.g., after "go back")
        if (specialInputType && specialInputDataFromTemplate) {
            populateSpecialInput(specialInputType, specialInputDataFromTemplate);
        }
        // Update all artifacts with current scenario data (in case scenario was modified)
        updateArtifactsWithCurrentData();
        // Scroll to bottom after loading all history
        scrollToBottom(false);
    }
};

// Global scroll management function
function scrollToBottom(smooth = true) {
    const chatContainer = document.getElementById('chatMessagesContainer');
    if (!chatContainer) return;
    
    if (smooth) {
        chatContainer.scrollTo({
            top: chatContainer.scrollHeight,
            behavior: 'smooth'
        });
    } else {
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }
}

// Check if user is near the bottom (within 100px)
function isNearBottom() {
    const chatContainer = document.getElementById('chatMessagesContainer');
    if (!chatContainer) return true;
    
    const threshold = 100;
    const position = chatContainer.scrollTop + chatContainer.clientHeight;
    const height = chatContainer.scrollHeight;
    return (height - position) < threshold;
}

// Helper function to build allocation description from space data
function buildAllocationDescription(space) {
    const alloc = space.primaryAllocation;
    if (!alloc || !alloc.x || !alloc.y || !alloc.allocationUnit) {
        return "Quantity varies";
    }
    return `${alloc.x} per ${alloc.y} ${alloc.allocationUnit}`;
}

// Helper function to create qty controls HTML for a space card
function createQtyControlsHTML(spaceId, allocationDescription) {
    return `
        <div class="qty-controls d-none" data-space-id="${spaceId}">
            <div class="qty-toggle">
                <label class="qty-option selected" data-mode="calculated">
                    <input type="radio" name="qty-mode-${spaceId}" value="calculated" checked>
                    <span class="option-label">Use calculated quantity</span>
                    <span class="option-helper">${allocationDescription}</span>
                </label>
                <label class="qty-option" data-mode="manual">
                    <input type="radio" name="qty-mode-${spaceId}" value="manual">
                    <span class="option-label">Specify quantity</span>
                </label>
            </div>
            <div class="manual-qty-input d-none">
                <button type="button" class="qty-btn qty-minus" disabled>−</button>
                <span class="qty-display">1</span>
                <button type="button" class="qty-btn qty-plus">+</button>
            </div>
        </div>
    `;
}

function collectSpecialInputData() {
    if (!isSpecialInputActive) return null;

    const specialInputContainer = document.getElementById("specialInputContainer");
    if (specialInputContainer.classList.contains("d-none")) return null;

    // For conditional spaces - collect qty mode and manual qty for each selected space
    const selectedSpaces = [];
    const spaceButtons = specialInputContainer.querySelectorAll('.special-toggle-space[include="true"]');

    spaceButtons.forEach(button => {
        const spaceId = button.getAttribute('space-id');
        if (spaceId) {
            const card = document.querySelector(`.special-card[space-id="${spaceId}"]`);
            const qtyControls = card ? card.querySelector('.qty-controls') : null;

            // Determine qty mode and manual qty value
            let useCalculated = true;
            let manualQty = 1;

            if (qtyControls) {
                const manualRadio = qtyControls.querySelector('input[value="manual"]');
                const qtyDisplay = qtyControls.querySelector('.qty-display');

                if (manualRadio && manualRadio.checked) {
                    useCalculated = false;
                    manualQty = parseInt(qtyDisplay?.textContent) || 1;
                    // Ensure valid range
                    if (manualQty < 1) manualQty = 1;
                    if (manualQty > 99) manualQty = 99;
                }
            }

            selectedSpaces.push({
                spaceId: spaceId,
                useCalculated: useCalculated,
                manualQty: manualQty
            });
        }
    });

    return {
        type: 'conditionalSpaces',
        selectedSpaces: selectedSpaces,
        totalAvailable: specialInputContainer.querySelectorAll('.special-toggle-space').length
    };
}

// Function to hide special input container
function hideSpecialInputContainer() {
    const specialInputContainer = document.getElementById("specialInputContainer");
    const messageInput = document.getElementById("messageInput");
    const chatInput = document.getElementById("chatInput");

    if (!specialInputContainer.classList.contains("d-none")) {
        specialInputContainer.classList.add("d-none");
        specialInputContainer.classList.remove("expanded"); // Remove expanded state
        specialInputContainer.innerHTML = ""; // Clear content
    }

    // Restore message input visibility
    messageInput.style.display = '';
    messageInput.setAttribute("placeholder", "Type here");
    messageInput.style.minHeight = "24px"; // Reset to default

    // Restore upload button visibility
    document.getElementById('uploadFileButton').style.display = '';

    // Force textarea and chatInput to recalculate heights
    messageInput.style.height = 'auto';
    const newHeight = Math.min(messageInput.scrollHeight, 180) + 'px';
    messageInput.style.height = newHeight;

    // Force a reflow to ensure the chatInput container adjusts
    void chatInput.offsetHeight;

    // Small delay to let the browser finish rendering, then update spacer
    setTimeout(() => {
        const inputHeight = chatInput.offsetHeight;
        const chatSpacer = document.getElementById('chatSpacer');
        if (chatSpacer) {
            const totalBuffer = inputHeight + 40 + 10;
            chatSpacer.style.minHeight = totalBuffer + 'px';
        }
    }, 10);
    focusMessageInput(50);

    isSpecialInputActive = false;

    // Show regular submit button and upload icon again
    document.getElementById('submitButton').style.display = 'block';
    document.getElementById('uploadFileButton').style.display = 'block';
}

// Update the floating special input submit button text based on selections
function updateSpecialInputSubmitButton() {
    const submitBtn = document.getElementById('specialInputSubmitButton');
    if (!submitBtn) return;

    const specialInputData = collectSpecialInputData();
    const count = specialInputData?.selectedSpaces.length || 0;

    const textSpan = submitBtn.querySelector('#submitButtonText');

    if (count === 0) {
        textSpan.textContent = 'Continue without adding spaces';
        submitBtn.classList.remove('btn-success');
        submitBtn.classList.add('btn-primary');
    } else if (count === 1) {
        textSpan.textContent = 'Add 1 Space';
        submitBtn.classList.remove('btn-primary');
        submitBtn.classList.add('btn-success');
    } else {
        textSpan.textContent = `Add ${count} Spaces`;
        submitBtn.classList.remove('btn-primary');
        submitBtn.classList.add('btn-success');
    }
}

// Upgrade old-format program artifacts to the new format on page load
async function upgradeOldProgramArtifacts() {
    const artifacts = document.querySelectorAll('.program-artifact');

    for (const artifact of artifacts) {
        // Check if this is an old-format artifact
        // Old format: has inline styles and .view-program-btn child
        // New format: has data-scenario-id on the artifact itself and .space-program-btn/.analysis-btn children
        const hasNewButtons = artifact.querySelector('.space-program-btn, .analysis-btn');
        const hasOldButton = artifact.querySelector('.view-program-btn');

        if (hasOldButton && !hasNewButtons) {
            // This is an old-format artifact - upgrade it
            const projectId = hasOldButton.dataset.projectId;
            const scenarioId = hasOldButton.dataset.scenarioId;

            if (projectId && scenarioId) {
                try {
                    // Fetch current scenario data
                    const response = await fetch(`/api/retrieveScenarioProgram/${scenarioId}`);
                    if (!response.ok) continue;

                    const data = await response.json();
                    const { totalArea, flow, planningPopulation, dynamicHeadcount } = data;

                    // Format area numbers
                    const netArea = totalArea?.net ? Math.round(totalArea.net).toLocaleString("en-US") : 'N/A';
                    const usableArea = totalArea?.usable ? Math.round(totalArea.usable).toLocaleString("en-US") : 'N/A';
                    const rentableArea = totalArea?.rentable ? Math.round(totalArea.rentable).toLocaleString("en-US") : 'N/A';

                    const headcount = flow === "Headcount"
                        ? (planningPopulation ? Math.round(planningPopulation).toLocaleString("en-US") : 'N/A')
                        : (dynamicHeadcount ? Math.round(dynamicHeadcount).toLocaleString("en-US") : 'N/A');

                    // Create new format HTML
                    const newHTML = `
                        <h4 class="program-card-header">
                            <i class="bi bi-check-circle-fill"></i>
                            Your Space Program is Ready!
                        </h4>

                        <div class="program-card-metrics">
                            <div class="metric-item">
                                <i class="bi bi-person-fill"></i>
                                <span class="metric-value" data-artifact-headcount>${headcount}</span>
                                <span class="metric-label">people</span>
                            </div>

                            <div class="metric-divider"></div>

                            <div class="metric-item">
                                <i class="bi bi-rulers"></i>
                                <span class="metric-value" data-artifact-area>${usableArea}</span>
                                <select class="area-unit-select" data-artifact-id="${scenarioId}">
                                    <option value="nsf">NSF</option>
                                    <option value="usf" selected>USF</option>
                                    <option value="rsf">RSF</option>
                                </select>
                                <i class="bi bi-question-circle area-help-icon"
                                   data-bs-toggle="tooltip"
                                   data-bs-placement="top"
                                   data-bs-html="true"
                                   title="<strong>NSF</strong>: Net Square Feet - actual space footprint<br><strong>USF</strong>: Usable Square Feet - includes circulation<br><strong>RSF</strong>: Rentable Square Feet - includes loss factor"></i>
                            </div>
                        </div>

                        <div class="program-card-buttons">
                            <button class="program-btn space-program-btn"
                                    data-project-id="${projectId}"
                                    data-scenario-id="${scenarioId}"
                                    data-tab="program">
                                <i class="bi bi-building"></i>
                                Space Program
                            </button>
                            <button class="program-btn analysis-btn"
                                    data-project-id="${projectId}"
                                    data-scenario-id="${scenarioId}"
                                    data-tab="analysis">
                                <i class="bi bi-bar-chart-line"></i>
                                Analysis
                            </button>
                        </div>
                    `;

                    // Update artifact attributes and content
                    artifact.setAttribute('data-project-id', projectId);
                    artifact.setAttribute('data-scenario-id', scenarioId);
                    artifact.setAttribute('data-net-area', netArea);
                    artifact.setAttribute('data-usable-area', usableArea);
                    artifact.setAttribute('data-rentable-area', rentableArea);

                    // Remove old inline styles and apply new class-based styling
                    artifact.removeAttribute('style');
                    artifact.innerHTML = newHTML;

                    // Initialize tooltip for the upgraded artifact
                    const tooltipEl = artifact.querySelector('[data-bs-toggle="tooltip"]');
                    if (tooltipEl && !bootstrap.Tooltip.getInstance(tooltipEl)) {
                        new bootstrap.Tooltip(tooltipEl);
                    }

                    console.log(`Upgraded program artifact for scenario ${scenarioId}`);

                } catch (error) {
                    console.error(`Error upgrading artifact for scenario ${scenarioId}:`, error);
                }
            }
        }
    }
}

document.addEventListener('DOMContentLoaded', function() {
    const textarea = document.getElementById('messageInput');
    const chatInput = document.getElementById('chatInput');
    const chatSpacer = document.getElementById('chatSpacer');
    const chatContainer = document.getElementById('chatMessagesContainer');

    populateFirstQuestion();

    // Initialize go-back buttons for any existing sidebar items (from page load)
    initializeExistingGoBackButtons();

    // Upgrade any old-format program artifacts to the new format
    upgradeOldProgramArtifacts();

    // Inject CSS for message highlight animation
    if (!document.getElementById('message-highlight-styles')) {
        const style = document.createElement('style');
        style.id = 'message-highlight-styles';
        style.textContent = `
            .aiMessage.highlight-message {
                animation: message-highlight 2s ease-out;
                border-radius: 12px;
            }
            @keyframes message-highlight {
                0% {
                    background-color: rgba(13, 110, 253, 0.12);
                    box-shadow: 0 0 0 6px rgba(13, 110, 253, 0.08);
                }
                70% {
                    background-color: rgba(13, 110, 253, 0.08);
                    box-shadow: 0 0 0 3px rgba(13, 110, 253, 0.04);
                }
                100% {
                    background-color: transparent;
                    box-shadow: none;
                }
            }
        `;
        document.head.appendChild(style);
    }

    // Sidebar question click handler - scroll to and highlight AI message
    const questionHistory = document.getElementById('questionHistory');
    if (questionHistory) {
        questionHistory.addEventListener('click', function(e) {
            const listItem = e.target.closest('.list-group-item[data-question-id]');
            if (!listItem) return;

            // Don't interfere with collapse button clicks
            if (e.target.closest('button[data-bs-toggle="collapse"]')) return;

            e.preventDefault();

            const questionId = listItem.getAttribute('data-question-id');
            const aiMessage = document.querySelector(`.aiMessage[data-question-id="${questionId}"]`);

            if (aiMessage) {
                // Scroll into view
                aiMessage.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center'
                });

                // Add highlight effect
                aiMessage.classList.add('highlight-message');

                // Remove highlight after animation completes
                setTimeout(() => {
                    aiMessage.classList.remove('highlight-message');
                }, 2000);
            }
        });
    }

    // Event delegation for program card buttons (Space Program and Analysis)
    document.addEventListener('click', function(e) {
        const btn = e.target.closest('.space-program-btn, .analysis-btn');
        if (btn) {
            const projectId = btn.dataset.projectId;
            const scenarioId = btn.dataset.scenarioId;
            const activeTab = btn.dataset.tab;
            viewProgramModal(projectId, scenarioId, activeTab);
        }
    });

    // Event delegation for area unit dropdown change
    document.addEventListener('change', function(e) {
        if (e.target.classList.contains('area-unit-select')) {
            const select = e.target;
            const artifact = select.closest('.program-artifact');
            const areaDisplay = artifact.querySelector('[data-artifact-area]');

            if (areaDisplay && artifact) {
                const unit = select.value;
                let newValue;

                switch(unit) {
                    case 'nsf':
                        newValue = artifact.dataset.netArea;
                        break;
                    case 'usf':
                        newValue = artifact.dataset.usableArea;
                        break;
                    case 'rsf':
                        newValue = artifact.dataset.rentableArea;
                        break;
                }

                if (newValue) {
                    areaDisplay.textContent = newValue;
                }
            }
        }
    });

    // Initialize tooltips for dynamically added program artifacts
    function initializeArtifactTooltips() {
        const tooltipElements = document.querySelectorAll('.program-artifact [data-bs-toggle="tooltip"]');
        tooltipElements.forEach(el => {
            if (!bootstrap.Tooltip.getInstance(el)) {
                new bootstrap.Tooltip(el);
            }
        });
    }

    // Initialize tooltips when artifacts are added
    const chatObserver = new MutationObserver(function(mutations) {
        mutations.forEach(function(mutation) {
            if (mutation.addedNodes.length) {
                // Check if a program artifact was added
                mutation.addedNodes.forEach(function(node) {
                    if (node.nodeType === 1) {
                        if (node.classList && node.classList.contains('program-artifact')) {
                            initializeArtifactTooltips();
                        } else if (node.querySelector && node.querySelector('.program-artifact')) {
                            initializeArtifactTooltips();
                        }
                    }
                });
            }
        });
    });

    // Start observing the chat container for new artifacts (uses chatContainer from line 483)
    if (chatContainer) {
        chatObserver.observe(chatContainer, { childList: true, subtree: true });
    }
    
    let wasNearBottom = true;
    
    function updateSpacerHeight() {
        // Get the actual height of the chat input including padding and borders
        const inputHeight = chatInput.offsetHeight;
        // Add extra buffer: input height + bottom position + smaller padding
        const totalBuffer = inputHeight + 40 + 10; // 40px is bottom position, 10px extra buffer (reduced from 20px)
        chatSpacer.style.minHeight = totalBuffer + 'px';
    }
    
    function autoResize() {
        // Store scroll position before resize
        wasNearBottom = isNearBottom();
        
        textarea.style.height = 'auto';
        textarea.style.height = Math.min(textarea.scrollHeight, 180) + 'px';
        updateSpacerHeight();
        
        // If user was near bottom, keep them there
        if (wasNearBottom) {
            scrollToBottom(false); // Instant scroll while typing
        }
    }
    
    // Auto-resize handlers
    textarea.addEventListener('input', function() {
        autoResize();
        // Optional: Keep scrolled to bottom while typing if already there
        if (wasNearBottom) {
            scrollToBottom(false);
        }
    });
    
    textarea.addEventListener('paste', function() {
        setTimeout(() => {
            autoResize();
            if (wasNearBottom) {
                scrollToBottom(false);
            }
        }, 0);
    });
    
    // Track scroll position
    chatContainer.addEventListener('scroll', function() {
        wasNearBottom = isNearBottom();
    });
    
    // Initial setup
    updateSpacerHeight();
    scrollToBottom(false); // Scroll to bottom on load (instant)
    focusMessageInput(150); // Focus the message input on page load
    
    // Update spacer height on window resize
    window.addEventListener('resize', function() {
        updateSpacerHeight();
        if (wasNearBottom) {
            scrollToBottom(false);
        }
    });
    
    // Observe changes to the chat input element
    const resizeObserver = new ResizeObserver(entries => {
        updateSpacerHeight();
        if (wasNearBottom) {
            scrollToBottom(false);
        }
    });
    resizeObserver.observe(chatInput);
    
    // Handle form submission
    const submitButton = document.getElementById('submitButton');
    const messageInput = document.getElementById('messageInput');
    const aiSpinner = document.getElementById('aiSpinner');

    // Handle retry when AI service fails
    async function handleRetry() {
        // Set retry flag so handleSubmit knows not to clear Excel
        isRetryAttempt = true;

        // Remove the failed AI message from DOM
        const retryButton = document.querySelector('.retry-button');
        const aiMessage = retryButton?.closest('.aiMessage');
        if (aiMessage) {
            aiMessage.remove();
        }

        // Remove the user message that failed
        const userMessages = document.querySelectorAll('.userMessage');
        const lastUserMessage = userMessages[userMessages.length - 1];
        if (lastUserMessage) {
            lastUserMessage.remove();
        }

        // Restore message to input
        messageInput.value = lastSubmission.message || '';
        autoResize();

        // Restore Excel badge if there was Excel data
        if (lastSubmission.hadExcel) {
            hasExcelAttached = true;
            const excelFileBadge = document.getElementById('excelFileBadge');
            const uploadFileButton = document.getElementById('uploadFileButton');
            if (excelFileBadge) excelFileBadge.classList.remove('d-none');
            if (uploadFileButton) uploadFileButton.style.display = 'none';
        }

        // Re-submit (will use preserved Excel data from session)
        await handleSubmit();

        // Reset retry flag after submission completes
        isRetryAttempt = false;
    }

    async function handleSubmit() {
        // Prevent submission if interview is complete
        if (interviewStatus === 'completed') {
            return;
        }

        const message = messageInput.value.trim();
        const specialInputData = collectSpecialInputData();

        // Require either text message, special input selection, or excel file attached
        if (!message && !specialInputData && !hasExcelAttached) {
            return; // Only prevent submission if no message AND no special input AND no excel attached
        }

        // Store Excel state BEFORE clearing (needed for retry and wasExcelAttached flag)
        const wasExcelAttached = hasExcelAttached;

        // If this is NOT a retry AND the PREVIOUS submission had Excel but current one doesn't,
        // clear stale Excel data from server session (user abandoned retry and typed new message)
        if (!isRetryAttempt && lastSubmission.hadExcel && !wasExcelAttached) {
            fetch(`/poky/chats/${chatId}/clear-excel`, { method: 'POST' }).catch(() => {});
        }

        // Store submission data for potential retry
        lastSubmission = {
            message: message,
            hadExcel: wasExcelAttached,
            specialInputData: specialInputData
        };

        // Add user message to chat (combine text and special input summary if both exist)
        let displayMessage = message;
        if (specialInputData) {
            let spacesText;
            if (specialInputData.selectedSpaces.length > 0) {
                spacesText = `Selected ${specialInputData.selectedSpaces.length} of ${specialInputData.totalAvailable} suggested spaces`;
            } else {
                spacesText = `Chose not to add any of the ${specialInputData.totalAvailable} suggested spaces`;
            }
            displayMessage = message ? `${message}\n\n${spacesText}` : spacesText;
        } else if (hasExcelAttached && !message) {
            // Excel-only submission - show indicator
            displayMessage = '[Submitted Excel file]';
        }

        addUserMessage(displayMessage);

        // Clear input and reset height
        messageInput.value = '';
        hideSpecialInputContainer();
        autoResize();

        // Clear Excel badge if present and reset tracker
        const excelFileBadge = document.getElementById('excelFileBadge');
        const uploadFileButton = document.getElementById('uploadFileButton');
        const excelFileInput = document.getElementById('excelFileInput');
        // Note: wasExcelAttached is already captured earlier for retry functionality
        if (excelFileBadge && !excelFileBadge.classList.contains('d-none')) {
            excelFileBadge.classList.add('d-none');
            if (uploadFileButton) uploadFileButton.style.display = 'block';
            if (excelFileInput) excelFileInput.value = '';
            hasExcelAttached = false; // Reset tracker after submission
        }

        // Show loading state
        submitButton.disabled = true;
        submitButton.querySelector('i').classList.add('d-none');
        aiSpinner.classList.remove('d-none');

        let summarizeQuestion = false;
        let observations;
        let nextQuestion = undefined;
        let specialInputSummary = "";
        let specialInputDetails = null;
        let answeredQuestionId = null;

        try {
            // LAYER 1: Acknowledgment
            let textElement, cursorElement;
            let messageElements;
            let acknowledgementResultText

            if (specialInputData && message.length === 0) {
                acknowledgementResultText = specialInputData.selectedSpaces.length > 0
                    ? "Processing your space selections..."
                    : "Okay, I won't add any of these spaces.";
                // UPDATED: Pass showPulsingAfter=true to show pulsing cursor after typing
                messageElements = await addAIMessage(acknowledgementResultText, 30, true);
            } else if (wasExcelAttached && message.length === 0) {
                // Excel-only submission - no text message
                acknowledgementResultText = "Processing your Excel data...";
                messageElements = await addAIMessage(acknowledgementResultText, 30, true);
            } else {
                // Start decipher immediately in parallel with acknowledgement display
                const hasTextToProcess = message && message.length > 0;
                const decipherPromise = hasTextToProcess ? decipher(message) : null;

                // Display acknowledgement (now client-side only, no server call)
                const acknowledgementResult = await displayAcknowledgement(message);
                messageElements = acknowledgementResult.messageElements;
                acknowledgementResultText = acknowledgementResult.text;

                // Store the decipher promise to await it later
                window.pendingDecipherPromise = decipherPromise;
            }

            ({ textElement, cursorElement } = messageElements);

            // If current question has layered extraction, append a "taking longer" message
            if (currentQuestionHasLayeredExtraction) {
                const randomMessage = complexExtractionMessages[Math.floor(Math.random() * complexExtractionMessages.length)];
                // Append to the acknowledgment text
                const additionalText = document.createTextNode(randomMessage);
                textElement.appendChild(additionalText);
            }

            // Start timer after acknowledgment begins - this measures processing time while user sees the ack
            const postAckStartTime = performance.now();

            // LAYER 2: Determine processing approach
            const hasTextToProcess = message && message.length > 0;
            const hasSpecialInput = specialInputData && specialInputData.totalAvailable > 0;

            let deciphering = null;
            let specialInputResult = null;

            if (hasTextToProcess && hasSpecialInput) {
                // Both text and special input - use pending decipher if available, otherwise start fresh
                const decipherPromise = window.pendingDecipherPromise || decipher(message);
                window.pendingDecipherPromise = null; // Clear it

                // Use Promise.allSettled so special input can succeed even if decipher fails
                const [decipherSettled, specialResult] = await Promise.all([
                    Promise.resolve(decipherPromise).catch(err => ({ error: err })),
                    processSpecialInput(specialInputData)
                ]);

                // Handle decipher result (with retry if it timed out)
                if (decipherSettled.error) {
                    // Decipher failed - try retry with UI feedback
                    deciphering = await awaitDecipherWithRetry(null, message, textElement);
                } else {
                    deciphering = decipherSettled;
                }
                specialInputResult = specialResult;
            } else if (hasTextToProcess) {
                // Text only - use pending decipher with retry support
                const pendingPromise = window.pendingDecipherPromise;
                window.pendingDecipherPromise = null; // Clear it
                deciphering = await awaitDecipherWithRetry(pendingPromise, message, textElement);
            } else if (hasSpecialInput) {
                // Special input only
                specialInputResult = await processSpecialInput(specialInputData);
            }

            // Enhanced decipher logging
            if (deciphering) {
                console.log("%c📋 DECIPHER RESULT", "background: #333; color: #0ff; font-size: 12px; padding: 2px 6px;");
                console.log("  attemptingToAnswer:", deciphering.classification?.attemptingToAnswer);
                console.log("  hasComponents:", deciphering.hasComponents);
                if (deciphering.components?.length > 0) {
                    console.log("  components:", deciphering.components.map(c =>
                        c.type === 'misc' ? `misc: "${c.detail}"` : `${c.type}: "${c.detail}"`
                    ).join(", "));
                } else {
                    console.log("  components: (none)");
                }
            }
            console.log("specialInputResult", specialInputResult);

            // Store special input data for assembly
            if (specialInputResult) {
                specialInputSummary = specialInputResult.summary || "";
                specialInputDetails = {
                    spacesAdded: specialInputResult.spacesAdded || 0,
                    totalSelected: specialInputResult.totalSelected || 0,
                    spaceNames: specialInputResult.spaceNames || [],
                    totalAvailable: specialInputData.totalAvailable
                };
            }

            // LAYER 3: Extraction AND Component Processing (RUN IN PARALLEL)
            let passedDataPoints = [];
            let isFollowUpValue = false;
            let componentAnswers = [];

            // Determine if this is an excel-only submission (no text, but excel was attached)
            const isExcelOnlySubmission = wasExcelAttached && !hasTextToProcess;
            // triggerEscape: server says escape condition threshold reached (3+ messages on question with escape)
            const triggerEscape = deciphering?.triggerEscape === true;
            const shouldExtract = (hasTextToProcess && deciphering && deciphering.classification.attemptingToAnswer === true) || isExcelOnlySubmission || triggerEscape;
            const shouldProcessComponents = deciphering?.hasComponents && deciphering.components.length > 0;

            if (triggerEscape) {
                console.log("🚨 Escape condition triggered - forcing extraction to execute escape logic");
            }

            // Build array of promises to run in parallel
            const parallelPromises = [];

            // Store extraction data for potential retry (idempotency)
            // If extraction fails but server processed it, we need to retry with the SAME
            // extraction data and idempotency key to get the cached response
            let extractionDataForRetry = { extraction: null, idempotencyKey: null };

            // Start extraction if needed
            let extractionPromise = null;
            if (shouldExtract) {
                console.log("Starting extraction...", isExcelOnlySubmission ? "(excel-only)" : "");
                extractionPromise = (async () => {
                    const extraction = await extract(message, isExcelOnlySubmission);
                    extractionDataForRetry.extraction = extraction;  // Store for potential retry

                    // Generate idempotency key BEFORE calling processExtraction
                    // This ensures we have the key even if the request times out
                    const idempotencyKey = generateIdempotencyKey();
                    extractionDataForRetry.idempotencyKey = idempotencyKey;  // Store key for retry BEFORE request

                    const extractionResult = await processExtraction(extraction, idempotencyKey);
                    return { extraction, extractionResult };
                })();
                parallelPromises.push(extractionPromise);
            }

            // Start component processing if needed
            let componentPromise = null;
            if (shouldProcessComponents) {
                console.log("Starting component processing for", deciphering.components.length, "components");
                componentPromise = processComponents(deciphering.components);
                parallelPromises.push(componentPromise);
            }

            // Wait for all parallel operations to complete
            // Use Promise.allSettled so one failure doesn't block the others
            let extractionFailed = false;
            let componentsFailed = false;

            if (parallelPromises.length > 0) {
                const results = await Promise.allSettled(parallelPromises);

                // Check which operations failed
                results.forEach((result, index) => {
                    if (result.status === 'rejected') {
                        console.error(`Parallel operation ${index} failed:`, result.reason);
                        // Determine which operation failed based on index
                        if (extractionPromise && parallelPromises[index] === extractionPromise) {
                            extractionFailed = true;
                        }
                        if (componentPromise && parallelPromises[index] === componentPromise) {
                            componentsFailed = true;
                        }
                    }
                });
            }

            // Handle extraction failure with auto-retry
            // CRITICAL: If we have extraction data and an idempotency key from the failed attempt,
            // reuse them so the server returns the cached response (if it completed before timeout)
            let retryExtractionResult = null;
            if (extractionFailed) {
                console.warn("Extraction failed - attempting automatic retry...");
                textElement.textContent = "Our AI is being a bit slow today. Retrying...";

                try {
                    if (extractionDataForRetry.extraction && extractionDataForRetry.idempotencyKey) {
                        // IDEMPOTENT RETRY: Reuse same extraction data and key
                        // If server completed before timeout, this returns cached response with correct next question
                        console.log("[Retry] Using stored extraction data and idempotency key for idempotent retry");
                        const extractionResult = await processExtraction(
                            extractionDataForRetry.extraction,
                            extractionDataForRetry.idempotencyKey
                        );
                        retryExtractionResult = {
                            extraction: extractionDataForRetry.extraction,
                            extractionResult
                        };
                    } else {
                        // FRESH RETRY: No stored data (failed before processExtraction), do full retry
                        console.log("[Retry] No stored extraction data - performing fresh extraction");
                        const extraction = await extract(message, isExcelOnlySubmission);
                        const extractionResult = await processExtraction(extraction);
                        retryExtractionResult = { extraction, extractionResult };
                    }
                    extractionFailed = false; // Reset flag since retry succeeded
                    console.log("Extraction retry succeeded!");
                    textElement.textContent = acknowledgementResultText || "Got it!";
                } catch (retryError) {
                    console.error("Extraction retry also failed:", retryError);
                    textElement.textContent = "I'm sorry, our AI service is experiencing issues right now.";

                    // Add Try Again button below error message
                    const retryButton = document.createElement('button');
                    retryButton.className = 'btn btn-sm btn-outline-primary mt-2 retry-button';
                    retryButton.innerHTML = '<i class="bi bi-arrow-clockwise me-1"></i>Try Again';
                    retryButton.addEventListener('click', handleRetry);

                    const aiContent = messageElements.messageDiv.querySelector('.ai-content');
                    if (aiContent) {
                        aiContent.appendChild(retryButton);
                    }

                    cursorElement.style.display = 'none';

                    // Re-enable input so user can try again manually if they prefer
                    submitButton.disabled = false;
                    submitButton.querySelector('i').classList.remove('d-none');
                    aiSpinner.classList.add('d-none');
                    focusMessageInput(50);
                    return;
                }
            }

            // Gather extraction results (from original or retry)
            if ((extractionPromise || retryExtractionResult) && !extractionFailed) {
                const { extraction, extractionResult } = retryExtractionResult || await extractionPromise;
                observations = extraction.observations || [];

                if (extraction.isLayered) {
                    console.log("Processed layered extraction with", extraction.dataPoints.length, "data points");
                }

                nextQuestion = extractionResult.nextQuestion || 'No next question identified.';
                passedDataPoints = extractionResult.passedDataPoints || [];
                summarizeQuestion = extractionResult.shouldWeSummarizeQuestion || false;
                isFollowUpValue = extractionResult.isFollowUp || false;
                answeredQuestionId = extractionResult.answeredQuestionId || null;

                // CHECK IF INTERVIEW IS COMPLETE
                if (nextQuestion && nextQuestion.isInterviewComplete) {
                    console.log("🎉 Interview complete - generating program");

                    // Display completion message with typewriter effect
                    textElement.textContent = '';
                    const completionTypewriter = new StreamingTypewriter(textElement, cursorElement, 22);
                    completionTypewriter.addContent(nextQuestion.questionText);
                    completionTypewriter.complete();

                    // Wait for typewriter to finish typing
                    await new Promise(resolve => setTimeout(resolve, 1500));

                    // Hide cursor on the completion message
                    cursorElement.style.display = 'none';

                    // Generate and display program as a NEW separate message below
                    await generateAndDisplayProgram();

                    // Return early - skip normal assembly
                    return;
                }
            } else if (!hasTextToProcess && hasSpecialInput) {
                const result = await determineNextQuestion();
                nextQuestion = result.nextQuestion || 'No next question identified.';

                // Add special input question to sidebar
                if (result.previousQuestionId && specialInputSummary) {
                    const shortQuestionText = "Specialty Spaces";
                    const whyWeAsk = "Understanding which specialty spaces you need helps us build a more accurate program.";
                    const summary = specialInputSummary;
                    const implications = specialInputDetails.spacesAdded > 0
                        ? `Added ${specialInputDetails.spacesAdded} space(s): ${specialInputDetails.spaceNames.join(', ')}`
                        : "No specialty spaces were added.";
                    const observations = "";

                    updateSidebar(shortQuestionText, whyWeAsk, summary, implications, observations, result.previousQuestionId);
                }
            } else {
                console.log("Nothing to extract");
            }

            // Gather component answers (skip if components failed - not critical)
            if (componentPromise && !componentsFailed) {
                componentAnswers = await componentPromise;
                console.log("Component answers received:", componentAnswers.length);
            } else if (componentsFailed) {
                console.warn("Components processing failed - continuing without component answers");
                componentAnswers = [];
            }

            // Set data-question-id on the AI message div for sidebar linking
            if (nextQuestion?._id && messageElements?.messageDiv) {
                messageElements.messageDiv.setAttribute('data-question-id', nextQuestion._id);
            }

            // LAYER 4: Response Assembly (NOW WITH STREAMING AND COMPONENT ANSWERS!)
            await assembleResponseStreaming(
                acknowledgementResultText,
                passedDataPoints,
                observations,
                nextQuestion,
                componentAnswers,  // NOW POPULATED WITH COMPONENT ANSWERS
                textElement,
                cursorElement,
                isFollowUpValue,
                specialInputSummary,
                specialInputDetails,
                message || "Message was empty due to a special input",
                postAckStartTime,
                answeredQuestionId  // Pass the answered question ID for correct prompt context
            );

            // Append source pills for any definition requests that used knowledge items
            if (componentAnswers && componentAnswers.length > 0 && messageElements?.messageDiv) {
                appendSourcePills(componentAnswers, messageElements.messageDiv);
            }

        } catch (error) {
            console.error('Error in handleSubmit:', error);
        } finally {
            // Reset button state
            submitButton.disabled = false;
            submitButton.querySelector('i').classList.remove('d-none');
            aiSpinner.classList.add('d-none');

            if (summarizeQuestion) {
                console.log("Question was fully answered, time to summarize...")
                const questionSummaryData = await summarizeLastQuestion(observations);
                console.log("Question Summary Data: ", questionSummaryData);
                const { shortQuestionText, shortWhyWeAsk, summary, implications, observations: observationsSummary } = questionSummaryData;
                updateSidebar(shortQuestionText, shortWhyWeAsk, summary, implications, observationsSummary, answeredQuestionId);
            }

            // Fire-and-forget: Generate chat title/description after work style question
            if (answeredQuestionId === '6892340661c187f269804f4f') {
                console.log("Triggering background title/description generation...");
                fetch(`/poky/chats/${chatId}/generateTitleDescription`, { method: 'POST' })
                    .catch(err => console.error('Title generation error:', err));
            }

            // Handle next question and special input state
            if (nextQuestion) {
                console.log("Next question:", nextQuestion);

                // Update layered extraction flag for next question
                currentQuestionHasLayeredExtraction = nextQuestion.extractionLayers && nextQuestion.extractionLayers.length > 1;

                // Check if next question has special input
                if (nextQuestion.hasSpecialInput) {
                    console.log("Next question has special input");
                    populateSpecialInput(nextQuestion.specialInputType, nextQuestion.specialInputData);
                } else {
                    console.log("Next question has no special input");
                    // Hide special input if next question doesn't need it
                    hideSpecialInputContainer();
                }
            }

            // Always focus the message input after AI response completes
            focusMessageInput(100);
        }
    }
    
    // Submit button click handler
    submitButton.addEventListener('click', handleSubmit);
    
    // Enter key handler (Shift+Enter for new line, Enter to submit)
    messageInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit();
        }
    });
});

function populateSpecialInput(specialInputType, specialInputData) {
    const messageInput = document.getElementById("messageInput");
    const specialInputContainer = document.getElementById("specialInputContainer");

    // Clear and hide the message input to prevent accidental submission
    messageInput.value = '';
    messageInput.style.display = 'none';

    // Also hide the upload button since it's next to message input
    document.getElementById('uploadFileButton').style.display = 'none';

    specialInputContainer.classList.remove("d-none");
    isSpecialInputActive = true; // Set active state

    switch (specialInputType) {
        case 'conditionalSpaces':
            if (specialInputData && specialInputData.length > 0) {
                specialInputContainer.innerHTML = ""; // Clear previous content

                // Always start collapsed
                specialInputContainer.classList.remove('expanded');

                // Add a header section with expand/collapse toggle
                const headerDiv = document.createElement("div");
                headerDiv.className = "col-12 mb-2 mt-2";
                headerDiv.innerHTML = `
                    <div class="d-flex align-items-center justify-content-between">
                        <h6 class="mb-0 text-muted">Suggested Spaces</h6>
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-secondary">${specialInputData.length} ${specialInputData.length === 1 ? 'space' : 'spaces'}</span>
                            <button class="btn btn-sm btn-link p-0 expand-toggle" type="button" title="Expand/Collapse">
                                <i class="bi bi-chevron-up"></i>
                            </button>
                        </div>
                    </div>
                `;
                specialInputContainer.appendChild(headerDiv);

                // Add toggle event listener
                const expandToggle = headerDiv.querySelector('.expand-toggle');
                expandToggle.addEventListener('click', () => {
                    specialInputContainer.classList.toggle('expanded');
                    const icon = expandToggle.querySelector('i');
                    icon.classList.toggle('bi-chevron-down');
                    icon.classList.toggle('bi-chevron-up');
                });

                // First, create all the individual space elements
                specialInputData.forEach(item => {
                    const spaceElement = document.createElement("div");
                    spaceElement.classList.add("col-lg-6", "px-1", "pb-2", "d-flex");
                    const allocationDesc = buildAllocationDescription(item.space);

                    // Build size display string
                    let sizeDisplay = '';
                    if (item.space.size) {
                        if (item.space.size.fixed === false) {
                            sizeDisplay = `<span class="badge bg-light text-dark ms-2">Size Varies</span>`;
                        } else if (item.space.size.size) {
                            const unit = item.space.size.unitOfMeasurement === 'Square Meters' ? 'SM' : 'SF';
                            sizeDisplay = `<span class="badge bg-light text-dark ms-2">${item.space.size.size} ${unit}</span>`;
                        }
                    }

                    spaceElement.innerHTML = `
                        <div class="card card-body special-card h-100" space-id="${item.space._id}">
                            <h5>${item.space.name}${sizeDisplay}</h5>
                            <p class="text-grey twoThirdP ${item.space.description ? item.space.description : ''}">${item.space.description}</p>
                            <p class="fw-bold twoThirdP mb-0">Why we suggested this space:</p>
                            <p class="twoThirdP">${item.whyIdentified}</p>
                            ${createQtyControlsHTML(item.space._id, allocationDesc)}
                            <div class="mt-auto">
                                <button class="btn btn-sm btn-primary special-toggle-space" space-id="${item.space._id}" include="false">Add</button>
                            </div>
                        </div>
                    `
                    specialInputContainer.appendChild(spaceElement);
                });

                // Function to check if all spaces are selected
                function areAllSpacesSelected() {
                    const allButtons = specialInputContainer.querySelectorAll('.special-toggle-space');
                    const selectedButtons = specialInputContainer.querySelectorAll('.special-toggle-space[include="true"]');
                    return allButtons.length > 0 && allButtons.length === selectedButtons.length;
                }

                // Function to update the "Add All" button text and style
                function updateAddAllButton(addAllButton) {
                    const allSelected = areAllSpacesSelected();
                    console.log("All selected:", allSelected); // Debug log
                    
                    // Remove all possible classes first
                    addAllButton.classList.remove('btn-success', 'btn-outline-danger', 'btn-primary');
                    
                    if (allSelected) {
                        addAllButton.innerHTML = `Remove All Suggested Spaces`;
                        addAllButton.classList.add('btn-outline-danger');
                        addAllButton.setAttribute('data-action', 'remove');
                    } else {
                        addAllButton.innerHTML = `Add All Suggested Spaces`;
                        addAllButton.classList.add('btn-success');
                        addAllButton.setAttribute('data-action', 'add');
                    }
                }

                // Helper function to reset qty controls to default state
                function resetQtyControls(qtyControls) {
                    if (!qtyControls) return;

                    // Reset to calculated mode
                    const calculatedOption = qtyControls.querySelector('.qty-option[data-mode="calculated"]');
                    const manualOption = qtyControls.querySelector('.qty-option[data-mode="manual"]');
                    const calculatedRadio = qtyControls.querySelector('input[value="calculated"]');
                    const manualRadio = qtyControls.querySelector('input[value="manual"]');
                    const manualQtyInput = qtyControls.querySelector('.manual-qty-input');
                    const qtyDisplay = qtyControls.querySelector('.qty-display');
                    const minusBtn = qtyControls.querySelector('.qty-minus');

                    if (calculatedOption) calculatedOption.classList.add('selected');
                    if (manualOption) manualOption.classList.remove('selected');
                    if (calculatedRadio) calculatedRadio.checked = true;
                    if (manualRadio) manualRadio.checked = false;
                    if (manualQtyInput) manualQtyInput.classList.add('d-none');
                    if (qtyDisplay) qtyDisplay.textContent = '1';
                    if (minusBtn) minusBtn.disabled = true;
                }

                // Helper function to setup qty controls event listeners for a card
                // Uses data attribute to track if listeners already attached (prevents duplication)
                function setupQtyControlsListeners(qtyControls) {
                    if (!qtyControls) return;

                    // Skip if listeners already set up
                    if (qtyControls.dataset.listenersAttached === 'true') return;
                    qtyControls.dataset.listenersAttached = 'true';

                    const calculatedOption = qtyControls.querySelector('.qty-option[data-mode="calculated"]');
                    const manualOption = qtyControls.querySelector('.qty-option[data-mode="manual"]');
                    const manualQtyInput = qtyControls.querySelector('.manual-qty-input');
                    const qtyDisplay = qtyControls.querySelector('.qty-display');
                    const minusBtn = qtyControls.querySelector('.qty-minus');
                    const plusBtn = qtyControls.querySelector('.qty-plus');

                    // Radio toggle listeners
                    if (calculatedOption) {
                        calculatedOption.addEventListener('click', function() {
                            calculatedOption.classList.add('selected');
                            manualOption.classList.remove('selected');
                            calculatedOption.querySelector('input').checked = true;
                            manualQtyInput.classList.add('d-none');
                        });
                    }

                    if (manualOption) {
                        manualOption.addEventListener('click', function() {
                            manualOption.classList.add('selected');
                            calculatedOption.classList.remove('selected');
                            manualOption.querySelector('input').checked = true;
                            manualQtyInput.classList.remove('d-none');
                        });
                    }

                    // Plus/minus button listeners
                    if (minusBtn && qtyDisplay) {
                        minusBtn.addEventListener('click', function() {
                            const currentVal = parseInt(qtyDisplay.textContent) || 1;
                            if (currentVal > 1) {
                                qtyDisplay.textContent = currentVal - 1;
                                // Disable minus if at 1
                                if (currentVal - 1 <= 1) {
                                    minusBtn.disabled = true;
                                }
                            }
                        });
                    }

                    if (plusBtn && qtyDisplay) {
                        plusBtn.addEventListener('click', function() {
                            const currentVal = parseInt(qtyDisplay.textContent) || 1;
                            if (currentVal < 99) {
                                qtyDisplay.textContent = currentVal + 1;
                                // Enable minus since we're above 1
                                minusBtn.disabled = false;
                            }
                        });
                    }
                }

                // Add event listeners to the toggle buttons
                const toggleSpaceButtons = document.querySelectorAll('.special-toggle-space');

                toggleSpaceButtons.forEach((btn) => {
                    btn.addEventListener('click', function() {
                        console.log("Individual button clicked"); // Debug log
                        const spaceId = this.getAttribute('space-id');
                        const card = document.querySelector(`.special-card[space-id="${spaceId}"]`);
                        const qtyControls = card.querySelector('.qty-controls');

                        card.classList.toggle('selected');
                        btn.classList.toggle('added');
                        btn.classList.toggle('btn-primary');

                        const isSelected = card.classList.contains('selected');
                        btn.innerHTML = isSelected ? "Added <i class='bi bi-check-circle'></i>" : "Add";
                        btn.setAttribute("include", isSelected ? "true" : "false");

                        // Show/hide qty controls based on selection
                        if (qtyControls) {
                            if (isSelected) {
                                qtyControls.classList.remove('d-none');
                                setupQtyControlsListeners(qtyControls);
                            } else {
                                qtyControls.classList.add('d-none');
                                resetQtyControls(qtyControls);
                            }
                        }

                        // Update the "Add All" button after each individual toggle
                        const addAllButton = specialInputContainer.querySelector('.add-all-button');
                        if (addAllButton) {
                            updateAddAllButton(addAllButton);
                        }

                        // Update the floating submit button text
                        updateSpecialInputSubmitButton();
                    });
                });

                // Create the "Add All" button wrapped in a column
                const addAllContainer = document.createElement("div");
                addAllContainer.className = "col-12 mb-2";
                const addAllButton = document.createElement("button");
                addAllButton.classList.add("btn", "btn-sm", "btn-success", "add-all-button");
                addAllButton.innerHTML = `Add All Suggested Spaces`;
                addAllButton.setAttribute('data-action', 'add');

                addAllButton.addEventListener("click", function() {
                    console.log("Add All button clicked"); // Debug log
                    const action = this.getAttribute('data-action');
                    console.log("Current action:", action); // Debug log
                    const currentButtons = specialInputContainer.querySelectorAll('.special-toggle-space');

                    currentButtons.forEach((btn) => {
                        const spaceId = btn.getAttribute('space-id');
                        const card = document.querySelector(`.special-card[space-id="${spaceId}"]`);
                        const qtyControls = card.querySelector('.qty-controls');

                        if (action === 'add') {
                            // Add this space if not already selected
                            if (!card.classList.contains('selected')) {
                                card.classList.add('selected');
                                btn.classList.add('added');
                                btn.classList.remove('btn-primary');
                                btn.innerHTML = "Added <i class='bi bi-check-circle'></i>";
                                btn.setAttribute("include", "true");
                                // Show qty controls and setup listeners
                                if (qtyControls) {
                                    qtyControls.classList.remove('d-none');
                                    setupQtyControlsListeners(qtyControls);
                                }
                            }
                        } else if (action === 'remove') {
                            // Remove this space if currently selected
                            if (card.classList.contains('selected')) {
                                card.classList.remove('selected');
                                btn.classList.remove('added');
                                btn.classList.add('btn-primary');
                                btn.innerHTML = "Add";
                                btn.setAttribute("include", "false");
                                // Hide and reset qty controls
                                if (qtyControls) {
                                    qtyControls.classList.add('d-none');
                                    resetQtyControls(qtyControls);
                                }
                            }
                        }
                    });

                    // Update the button after the action
                    updateAddAllButton(this);

                    // Update the floating submit button text
                    updateSpecialInputSubmitButton();
                });

                addAllContainer.appendChild(addAllButton);

                // Insert the "Add All" button after the header (which is the first child)
                if (specialInputContainer.children.length > 0) {
                    specialInputContainer.insertBefore(addAllContainer, specialInputContainer.children[1]);
                } else {
                    specialInputContainer.appendChild(addAllContainer);
                }

                // Initial update of the button state
                updateAddAllButton(addAllButton);
            }

            // Add floating submit button at the bottom of special input
            const submitContainer = document.createElement('div');
            submitContainer.id = 'specialInputSubmitContainer';
            submitContainer.className = 'col-12';
            submitContainer.style.cssText = 'position: sticky; bottom: 0; background: linear-gradient(to top, white 90%, transparent); padding: 8px 0 4px 0; z-index: 10;';

            const floatingSubmitButton = document.createElement('button');
            floatingSubmitButton.id = 'specialInputSubmitButton';
            floatingSubmitButton.className = 'btn btn-primary w-100';
            floatingSubmitButton.style.cssText = 'box-shadow: 0 2px 8px rgba(0,0,0,0.15); font-weight: 500; padding: 8px 12px; font-size: 14px;';
            floatingSubmitButton.innerHTML = '<span id="submitButtonText">Continue without adding spaces</span>';
            floatingSubmitButton.addEventListener('click', () => {
                // Trigger the regular submit button click
                document.getElementById('submitButton').click();
            });

            submitContainer.appendChild(floatingSubmitButton);
            specialInputContainer.appendChild(submitContainer);

            // Hide regular submit button and upload icon to avoid confusion
            document.getElementById('submitButton').style.display = 'none';
            document.getElementById('uploadFileButton').style.display = 'none';

            break;
        default:
            console.log("Unknown special input type: ", specialInputType);
            break;
    }
}

// NEW: Process Special Input - PLACEHOLDER
async function processSpecialInput(specialInputData) {
    console.time('processSpecialInput');

    try {
        const response = await fetchWithTimeout(`/poky/chats/${chatId}/processSpecialInput`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                specialInputData: specialInputData
            })
        });

        console.timeEnd('processSpecialInput');

        const data = await response.json();
        console.log("Special input processed:", data);

        return data; // Should include summary and any other relevant info
    } catch (error) {
        console.error('Error processing special input:', error);
        return { summary: "Error processing space selections" };
    }
}

// const toggleSpaceButtons = document.querySelectorAll('.special-toggle-space');
// const specialCards = document.querySelectorAll('.special-card');
// toggleSpaceButtons.forEach(btn => {
//     btn.addEventListener('click', function() {
//         const spaceId = this.getAttribute('space-id');

//         const card = document.querySelector(`.special-card[space-id="${spaceId}"]`);

//         card.classList.toggle('selected');
//         btn.classList.toggle('added');
//         btn.classList.toggle('btn-primary');

//         btn.innerHTML = card.classList.contains('selected') ? "Added <i class='bi bi-check-circle'></i>" : "Add";

//         btn.setAttribute("include", card.classList.contains('selected') ? "true" : "false");
//     });
// });

// Client-side acknowledgements for instant response (no server call needed)
const recentAcknowledgements = [];

function acknowledgement(message) {
  console.time('acknowledgement');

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

  console.timeEnd('acknowledgement');

  return {
    text: selectedAck,
    messageElements: null // Will be set after display
  };
}

// Async wrapper that adds the message to UI
async function displayAcknowledgement(message) {
  const ackResult = acknowledgement(message);
  const messageElements = await addAIMessage(ackResult.text, 30, true);

  return {
    text: ackResult.text,
    messageElements
  };
}

// Helper function to check for checkout errors
function handleCheckoutError(response, data) {
    if (!response.ok && data && data.reload) {
        // Show alert using showAlert and reload after a short delay
        if (typeof showAlert === 'function') {
            showAlert(data.error || 'This chat is no longer accessible. The page will reload.', 'warning');
        }
        // Reload after showing the message
        setTimeout(() => {
            window.location.reload();
        }, 2000);
        return true;
    }
    return false;
}

async function decipher(message) {
    console.time('decipher');
    const response = await fetchWithTimeout(`/poky/chats/${chatId}/decipher`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: message })
    });

    console.timeEnd('decipher');

    const data = await response.json();

    // Check for checkout errors
    if (handleCheckoutError(response, data)) {
        throw new Error('Checkout expired or taken over');
    }

    console.log("Deciphered response:", data.text);

    // Include triggerEscape flag if server says escape should trigger
    const result = data.text;
    if (data.triggerEscape) {
        result.triggerEscape = true;
    }
    return result;
}

// Wrapper for awaiting decipher with automatic retry on timeout
// Can await an existing promise OR call decipher fresh
// textElement is optional - if provided, shows retry message to user
async function awaitDecipherWithRetry(decipherPromiseOrNull, message, textElement = null) {
    const originalText = textElement ? textElement.textContent : null;

    try {
        // If we have a pending promise, await it; otherwise call decipher
        if (decipherPromiseOrNull) {
            return await decipherPromiseOrNull;
        } else {
            return await decipher(message);
        }
    } catch (error) {
        // Only retry on timeout errors
        if (error.message && error.message.includes('timed out')) {
            console.warn("[Decipher] First attempt timed out - retrying...");

            // Show retry message to user if we have textElement
            if (textElement) {
                textElement.textContent = "Our AI is being a bit slow today. Retrying...";
            }

            // Single retry attempt (always fresh call since original promise failed)
            try {
                const result = await decipher(message);
                console.log("[Decipher] Retry succeeded!");
                // Restore original acknowledgment text
                if (textElement && originalText) {
                    textElement.textContent = originalText;
                }
                return result;
            } catch (retryError) {
                console.error("[Decipher] Retry also failed:", retryError);
                throw retryError;
            }
        }
        // Non-timeout errors are re-thrown immediately
        throw error;
    }
}

async function processComponents(components) {
    console.time('processComponents');
    const response = await fetchWithTimeout(`/poky/chats/${chatId}/processComponents`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ components: components })
    });

    console.timeEnd('processComponents');

    const data = await response.json();

    // Check for checkout errors
    if (handleCheckoutError(response, data)) {
        throw new Error('Checkout expired or taken over');
    }

    console.log("Processed components:", data.componentAnswers);

    return data.componentAnswers;
}

async function extract(message, excelOnly = false) {
    console.time('extract');
    const response = await fetchWithTimeout(`/poky/chats/${chatId}/extract`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: message, excelOnly: excelOnly })
    });

    console.timeEnd('extract');

    const data = await response.json();

    // Check for checkout errors
    if (handleCheckoutError(response, data)) {
        throw new Error('Checkout expired or taken over');
    }

    console.log("Extracted response:", data.text);

    return data.text
}

async function processExtraction(extraction, idempotencyKey = null) {
    console.time('processExtraction');

    // Generate idempotency key if not provided (retries will pass the same key)
    if (!idempotencyKey) {
        idempotencyKey = generateIdempotencyKey();
    }

    console.log(`[processExtraction] Using idempotency key: ${idempotencyKey.substring(0, 8)}...`);

    const response = await fetchWithTimeout(`/poky/chats/${chatId}/processExtraction`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey  // Send key to server for deduplication
        },
        body: JSON.stringify({ extraction: extraction })
    });

    console.timeEnd('processExtraction');

    const data = await response.json();

    // Check for checkout errors
    if (handleCheckoutError(response, data)) {
        throw new Error('Checkout expired or taken over');
    }

    console.log("Processed extraction response:", data);

    return {
        nextQuestion: data.nextQuestion,
        passedDataPoints: data.passedDataPoints,
        shouldWeSummarizeQuestion: data.shouldWeSummarizeQuestion,
        isFollowUp: data.isFollowUp,
        answeredQuestionId: data.answeredQuestionId,
        idempotencyKey: idempotencyKey  // Return key so retry can reuse it
    };
}

// async function assembleResponse(layer1Response, passedDataPoints = [], observations = [], nextQuestion, componentAnswers = []) {
//     console.time('assembleResponse');
//     const response = await fetch(`/poky/chats/${chatId}/assemble`, {
//         method: 'POST',
//         headers: {
//             'Content-Type': 'application/json',
//         },
//         body: JSON.stringify({
//             layer1Response,
//             passedDataPoints,
//             observations,
//             nextQuestion,
//             componentAnswers
//         })
//     });

//     console.timeEnd('assembleResponse');

//     const data = await response.json();
//     console.log("Assembled response:", data);

//     return data.text
// }

// Enhanced StreamingTypewriter class with better HTML handling
// Robust StreamingTypewriter that properly handles HTML tags and prevents text displacement
class StreamingTypewriter {
    constructor(textElement, cursorElement, typingSpeed = 19) {
        this.textElement = textElement;
        this.cursorElement = cursorElement;
        this.typingSpeed = typingSpeed;
        this.buffer = '';
        this.isTyping = false;
        this.isComplete = false;
        this.htmlStack = [];
        this.incompleteTagBuffer = '';
        this.completeHtmlResponse = ''; // Store complete HTML for final replacement
        this.finishTimeoutId = null; // Track pending finishWithHtmlReplacement timeout
    }

    addContent(chunk) {
        this.buffer += chunk;
        this.completeHtmlResponse += chunk; // Store complete version
        
        if (!this.isTyping && !this.isComplete) {
            this.startTyping();
        }
    }

    complete() {
        this.isComplete = true;
        if (this.incompleteTagBuffer) {
            this.buffer = this.incompleteTagBuffer + this.buffer;
            this.incompleteTagBuffer = '';
        }
        if (!this.isTyping) {
            this.startTyping();
        }
    }

    startTyping() {
        this.isTyping = true;
        this.typeNext();
    }

    getNextItem() {
        if (this.buffer.length === 0) {
            return null;
        }

        // Handle incomplete tags
        if (this.incompleteTagBuffer) {
            const combinedBuffer = this.incompleteTagBuffer + this.buffer;
            const tagEnd = combinedBuffer.indexOf('>');
            
            if (tagEnd === -1) {
                if (this.isComplete) {
                    const char = this.incompleteTagBuffer[0];
                    this.incompleteTagBuffer = this.incompleteTagBuffer.substring(1);
                    return { type: 'text', content: char };
                }
                return null;
            } else {
                const completeTag = combinedBuffer.substring(0, tagEnd + 1);
                const remainingIncomplete = this.incompleteTagBuffer.length;
                
                if (tagEnd + 1 <= remainingIncomplete) {
                    this.incompleteTagBuffer = this.incompleteTagBuffer.substring(tagEnd + 1);
                } else {
                    const usedFromBuffer = tagEnd + 1 - remainingIncomplete;
                    this.buffer = this.buffer.substring(usedFromBuffer);
                    this.incompleteTagBuffer = '';
                }
                
                return this.processCompleteTag(completeTag);
            }
        }

        // Check for newlines first
        if (this.buffer.startsWith('\r\n\r\n')) {
            this.buffer = this.buffer.substring(4);
            return { type: 'doublebreak' };
        }
        if (this.buffer.startsWith('\n\n')) {
            this.buffer = this.buffer.substring(2);
            return { type: 'doublebreak' };
        }
        if (this.buffer.startsWith('\r\n')) {
            this.buffer = this.buffer.substring(2);
            return { type: 'break' };
        }
        if (this.buffer.startsWith('\n')) {
            this.buffer = this.buffer.substring(1);
            return { type: 'break' };
        }

        // Check for HTML tags
        if (this.buffer.startsWith('<')) {
            const tagEnd = this.buffer.indexOf('>');
            
            if (tagEnd === -1) {
                if (this.isComplete) {
                    const char = this.buffer[0];
                    this.buffer = this.buffer.substring(1);
                    return { type: 'text', content: char };
                } else {
                    this.incompleteTagBuffer = this.buffer;
                    this.buffer = '';
                    return null;
                }
            }
            
            const tag = this.buffer.substring(0, tagEnd + 1);
            this.buffer = this.buffer.substring(tagEnd + 1);
            
            return this.processCompleteTag(tag);
        }

        // Regular character
        const char = this.buffer[0];
        this.buffer = this.buffer.substring(1);
        return { type: 'text', content: char };
    }

    processCompleteTag(tag) {
        if (tag === '<br><br>' || tag === '<br/><br/>') {
            return { type: 'doublebreak' };
        }
        if (tag === '<br>' || tag === '<br/>') {
            // Peek ahead to see if there's another <br> coming
            // This helps handle <br><br> that arrives as separate tags
            const nextBrIndex = this.buffer.indexOf('<br');
            const nextTagIndex = this.buffer.indexOf('<');

            // If the very next tag is also a <br>, return doublebreak
            if (nextBrIndex === 0 || (nextTagIndex === 0 && this.buffer.startsWith('<br', nextTagIndex))) {
                // Consume the next <br> tag from buffer
                const endOfNextBr = this.buffer.indexOf('>', nextBrIndex) + 1;
                this.buffer = this.buffer.substring(endOfNextBr);
                return { type: 'doublebreak' };
            }
            return { type: 'break' };
        }

        // Handle structural tags that should add spacing in plain text
        if (tag === '<ul>' || tag === '<ol>') {
            return { type: 'ignore' }; // <li> will handle the line break
        }
        if (tag === '</ul>' || tag === '</ol>') {
            return { type: 'ignore' }; // Next content will handle spacing
        }
        if (tag === '<li>') {
            return { type: 'listitem' }; // Adds line break + bullet
        }
        if (tag === '</li>') {
            return { type: 'ignore' }; // Next <li> will handle spacing
        }

        // All other HTML tags - ignore during streaming
        return { type: 'ignore' };
    }

    typeNext() {
        if (this.buffer.length === 0 && this.incompleteTagBuffer && !this.isComplete) {
            this.isTyping = false;
            return;
        }

        if (this.buffer.length === 0 && !this.incompleteTagBuffer) {
            if (this.isComplete) {
                this.finishWithHtmlReplacement();
                return;
            } else {
                this.isTyping = false;
                return;
            }
        }

        const nextItem = this.getNextItem();
        
        if (nextItem === null) {
            this.isTyping = false;
            return;
        }
        
        // Always ensure cursor is positioned at the end before processing
        this.ensureCursorAtEnd();
        
        if (nextItem.type === 'text') {
            this.typeCharacter(nextItem.content);
            setTimeout(() => this.typeNext(), this.getDelay(nextItem.content));
        } else if (nextItem.type === 'html') {
            // For streaming, ignore HTML tags and just continue
            // We'll apply the HTML formatting at the end
            setTimeout(() => this.typeNext(), this.typingSpeed / 4);
        } else if (nextItem.type === 'break') {
            this.addLineBreak();
            setTimeout(() => this.typeNext(), this.typingSpeed);
        } else if (nextItem.type === 'doublebreak') {
            // Only add one break - the final HTML replacement will handle proper paragraph spacing
            this.addLineBreak();
            setTimeout(() => this.typeNext(), this.typingSpeed * 2);
        } else if (nextItem.type === 'listitem') {
            this.addListItem();
            setTimeout(() => this.typeNext(), this.typingSpeed);
        } else if (nextItem.type === 'ignore') {
            // Skip ignored tags and continue immediately
            setTimeout(() => this.typeNext(), this.typingSpeed / 8);
        }
    }

    ensureCursorAtEnd() {
        // Move cursor to be immediately after the last content
        const lastChild = this.textElement.lastChild;
        if (lastChild) {
            if (lastChild.nodeType === Node.TEXT_NODE) {
                // Insert cursor after text node
                lastChild.parentNode.insertBefore(this.cursorElement, lastChild.nextSibling);
            } else {
                // Insert cursor after element
                this.textElement.appendChild(this.cursorElement);
            }
        } else {
            // No content yet, cursor stays at beginning
            this.textElement.appendChild(this.cursorElement);
        }
    }

    typeCharacter(char) {
        // Always add text as plain text during streaming
        const lastChild = this.textElement.lastChild;
        
        // Remove cursor temporarily
        if (this.cursorElement.parentNode) {
            this.cursorElement.remove();
        }
        
        if (lastChild && lastChild.nodeType === Node.TEXT_NODE && lastChild !== this.cursorElement) {
            lastChild.textContent += char;
        } else {
            const textNode = document.createTextNode(char);
            this.textElement.appendChild(textNode);
        }
        
        // Re-add cursor at the end
        this.textElement.appendChild(this.cursorElement);
        
        scrollToBottom(true);
    }

    addLineBreak() {
        // Remove cursor temporarily
        if (this.cursorElement.parentNode) {
            this.cursorElement.remove();
        }
        
        this.textElement.appendChild(document.createElement('br'));
        
        // Re-add cursor at the end
        this.textElement.appendChild(this.cursorElement);
        
        scrollToBottom(true);
    }

    addListItem() {
        // Remove cursor temporarily
        if (this.cursorElement.parentNode) {
            this.cursorElement.remove();
        }
        
        // Add line break and bullet point for list items
        this.textElement.appendChild(document.createElement('br'));
        
        const bulletText = document.createTextNode('• ');
        this.textElement.appendChild(bulletText);
        
        // Re-add cursor at the end
        this.textElement.appendChild(this.cursorElement);
        
        scrollToBottom(true);
    }

    getDelay(char) {
        if (/[.!?;,:]/.test(char)) {
            return this.typingSpeed * 3;
        }
        return this.typingSpeed;
    }

    finishWithHtmlReplacement() {
        // Hide cursor with transition
        this.cursorElement.style.transition = 'opacity 0.3s ease';
        this.cursorElement.style.opacity = '0';

        // After cursor fade, replace content with properly formatted HTML
        this.finishTimeoutId = setTimeout(() => {
            this.finishTimeoutId = null;
            this.cursorElement.style.display = 'none';

            // Replace with the complete HTML response
            this.textElement.innerHTML = ' ' + this.completeHtmlResponse;

            // Scroll to ensure everything is visible
            scrollToBottom(true);
        }, 300);
    }

    // Cancel pending finishWithHtmlReplacement to prevent overwriting new content
    cancelFinish() {
        if (this.finishTimeoutId) {
            clearTimeout(this.finishTimeoutId);
            this.finishTimeoutId = null;
        }
        // Also hide cursor immediately since we're canceling the finish
        this.cursorElement.style.display = 'none';
    }
}

async function determineNextQuestion() {
    try {
        const response = await fetchWithTimeout(`/poky/chats/${chatId}/determineNextQuestion`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        });

        const data = await response.json();

        // Check for checkout errors
        if (handleCheckoutError(response, data)) {
            throw new Error('Checkout expired or taken over');
        }

        console.log("Determined next question:", data);
        return data; // Return full data object (includes nextQuestion and previousQuestionId)
    } catch (error) {
        console.error('Error determining next question:', error);
        return { nextQuestion: null, previousQuestionId: null };
    }
}

// Generate and display program when interview is complete
async function generateAndDisplayProgram() {
    try {
        console.log("Calling generateProgram endpoint...");

        // Call backend to generate program
        const response = await fetchWithTimeout(`/poky/chats/${chatId}/generateProgram`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        });

        const programData = await response.json();
        console.log("Program generated:", programData);

        // Display the program as a new message
        displayProgramArtifact(programData);

    } catch (error) {
        console.error('Error generating program:', error);
        // Display error message
        displayProgramArtifact({
            error: true,
            message: "Sorry, there was an error generating your program."
        });
    }
}

// Display program artifact as a new standalone message
function displayProgramArtifact(programData) {
    // Format program data for display
    const programDisplay = formatProgramForDisplay(programData);

    // Create a brand new AI message for the artifact
    const chatContainer = document.getElementById('chatMessagesContainer');
    const chatSpacer = document.getElementById('chatSpacer');

    const messageDiv = document.createElement('div');
    messageDiv.className = 'aiMessage';
    messageDiv.innerHTML = `
        <div class="ai-content">
            <p>${programDisplay}</p>
        </div>
    `;

    // Insert before the spacer
    chatContainer.insertBefore(messageDiv, chatSpacer);

    // Scroll to ensure everything is visible
    scrollToBottom(true);
}

// Format program data as HTML for display
function formatProgramForDisplay(programData) {
    // Handle errors
    if (programData.error) {
        return `<br><br>${programData.message}`;
    }

    const { project, scenario } = programData;
    const { totalArea, planningPopulation, _id: scenarioId } = scenario;
    const projectId = project._id;

    // Format area numbers (store raw for data attributes, formatted for display)
    const netAreaRaw = totalArea?.net ? Math.round(totalArea.net) : 0;
    const usableAreaRaw = totalArea?.usable ? Math.round(totalArea.usable) : 0;
    const rentableAreaRaw = totalArea?.rentable ? Math.round(totalArea.rentable) : 0;

    const netArea = netAreaRaw ? netAreaRaw.toLocaleString("en-US") : 'N/A';
    const usableArea = usableAreaRaw ? usableAreaRaw.toLocaleString("en-US") : 'N/A';
    const rentableArea = rentableAreaRaw ? rentableAreaRaw.toLocaleString("en-US") : 'N/A';

    const headcount = scenario.flow === "Headcount"
        ? (planningPopulation ? Math.round(planningPopulation).toLocaleString("en-US") : 'N/A')
        : (scenario.dynamicHeadcount ? Math.round(scenario.dynamicHeadcount).toLocaleString("en-US") : 'N/A');

    // Create artifact card HTML using new design with CSS classes
    let html = `
        <br><br>
        <div class="program-artifact"
             data-project-id="${projectId}"
             data-scenario-id="${scenarioId}"
             data-net-area="${netArea}"
             data-usable-area="${usableArea}"
             data-rentable-area="${rentableArea}">
            <h4 class="program-card-header">
                <i class="bi bi-check-circle-fill"></i>
                Your Space Program is Ready!
            </h4>

            <div class="program-card-metrics">
                <div class="metric-item">
                    <i class="bi bi-person-fill"></i>
                    <span class="metric-value" data-artifact-headcount>${headcount}</span>
                    <span class="metric-label">people</span>
                </div>

                <div class="metric-divider"></div>

                <div class="metric-item">
                    <i class="bi bi-rulers"></i>
                    <span class="metric-value" data-artifact-area>${usableArea}</span>
                    <select class="area-unit-select" data-artifact-id="${scenarioId}">
                        <option value="nsf">NSF</option>
                        <option value="usf" selected>USF</option>
                        <option value="rsf">RSF</option>
                    </select>
                    <i class="bi bi-question-circle area-help-icon"
                       data-bs-toggle="tooltip"
                       data-bs-placement="top"
                       data-bs-html="true"
                       title="<strong>NSF</strong>: Net Square Feet - actual space footprint<br><strong>USF</strong>: Usable Square Feet - includes circulation<br><strong>RSF</strong>: Rentable Square Feet - includes loss factor"></i>
                </div>
            </div>

            <div class="program-card-buttons">
                <button class="program-btn space-program-btn"
                        data-project-id="${projectId}"
                        data-scenario-id="${scenarioId}"
                        data-tab="program">
                    <i class="bi bi-building"></i>
                    Space Program
                </button>
                <button class="program-btn analysis-btn"
                        data-project-id="${projectId}"
                        data-scenario-id="${scenarioId}"
                        data-tab="analysis">
                    <i class="bi bi-bar-chart-line"></i>
                    Analysis
                </button>
            </div>
        </div>
    `;

    return html;
}

// Function to update all artifacts with current scenario data
// Future-proofs for multiple scenarios per chat
async function updateArtifactsWithCurrentData() {
    if (interviewStatus !== 'completed') return;

    // Find ALL artifacts (future-proof for multiple scenarios per chat)
    const artifacts = document.querySelectorAll('.program-artifact');
    if (artifacts.length === 0) return;

    // Update each artifact with its scenario's current data
    for (const artifact of artifacts) {
        const scenarioId = artifact.dataset.scenarioId;
        if (!scenarioId) continue;

        try {
            const response = await fetch(`/api/retrieveScenarioProgram/${scenarioId}`);
            if (!response.ok) continue;

            const data = await response.json();
            const { totalArea, flow, planningPopulation, dynamicHeadcount } = data;

            // Update headcount
            const headcountEl = artifact.querySelector('[data-artifact-headcount]');
            const headcount = flow === "Headcount"
                ? (planningPopulation ? Math.round(planningPopulation).toLocaleString("en-US") : 'N/A')
                : (dynamicHeadcount ? Math.round(dynamicHeadcount).toLocaleString("en-US") : 'N/A');
            if (headcountEl) headcountEl.textContent = headcount;

            // Update area data attributes
            const netArea = totalArea?.net ? Math.round(totalArea.net).toLocaleString("en-US") : 'N/A';
            const usableArea = totalArea?.usable ? Math.round(totalArea.usable).toLocaleString("en-US") : 'N/A';
            const rentableArea = totalArea?.rentable ? Math.round(totalArea.rentable).toLocaleString("en-US") : 'N/A';

            artifact.dataset.netArea = netArea;
            artifact.dataset.usableArea = usableArea;
            artifact.dataset.rentableArea = rentableArea;

            // Update displayed area based on current dropdown selection
            const areaEl = artifact.querySelector('[data-artifact-area]');
            const unitSelect = artifact.querySelector('.area-unit-select');
            if (areaEl && unitSelect) {
                const selectedUnit = unitSelect.value;
                switch(selectedUnit) {
                    case 'nsf':
                        areaEl.textContent = netArea;
                        break;
                    case 'usf':
                        areaEl.textContent = usableArea;
                        break;
                    case 'rsf':
                        areaEl.textContent = rentableArea;
                        break;
                }
            }

        } catch (error) {
            console.error(`Error updating artifact for scenario ${scenarioId}:`, error);
        }
    }
}

// Function to fetch and display program in modal with tabbed interface
async function viewProgramModal(projectId, scenarioId, activeTab = 'program') {
    try {
        // Show modal with loading state
        const modalEl = document.getElementById('programModal');
        const modal = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
        const programBody = document.getElementById('programModalBody');
        const analysisBody = document.getElementById('analysisModalBody');

        // Set loading state for both tabs
        const loadingHTML = `
            <div class="d-flex justify-content-center align-items-center" style="height: 300px;">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
            </div>
        `;
        programBody.innerHTML = loadingHTML;
        analysisBody.innerHTML = loadingHTML;

        modal.show();

        // Set active tab based on parameter
        const tabToActivate = activeTab === 'analysis' ? 'analysis-tab' : 'program-tab';
        const tabEl = document.getElementById(tabToActivate);
        if (tabEl) {
            const tab = new bootstrap.Tab(tabEl);
            tab.show();
        }

        // Fetch scenario data
        const response = await fetch(`/api/retrieveScenarioProgram/${scenarioId}`);
        if (!response.ok) throw new Error("Failed to fetch scenario");

        const scenarioData = await response.json();
        console.log("Fetched scenario for modal:", scenarioData);

        // Store scenario data for chart updates
        window.currentProgramScenarioData = scenarioData;

        // Set legacy program button href based on flow (check both cases)
        const legacyBtn = document.getElementById('legacyProgramBtn');
        if (legacyBtn) {
            const flow = (scenarioData.flow || '').toLowerCase() === 'area' ? 'area' : 'headcount';
            legacyBtn.href = `/user/projects/${projectId}/scenarios/${scenarioId}/${flow}/program`;
        }

        // Populate both tabs
        programBody.innerHTML = generateProgramTabHTML(scenarioData, projectId);
        analysisBody.innerHTML = generateAnalysisTabHTML(scenarioData, projectId);

        // Initialize modal components after content is loaded
        initializeProgramModalComponents(scenarioData);

        // Initialize nav pill hover animation
        initializeNavPillHover();

    } catch (error) {
        console.error('Error loading program:', error);
        const programBody = document.getElementById('programModalBody');
        const analysisBody = document.getElementById('analysisModalBody');
        const errorHTML = `
            <div class="alert alert-danger" role="alert">
                <i class="bi bi-exclamation-triangle"></i> Failed to load program data. Please try again.
            </div>
        `;
        programBody.innerHTML = errorHTML;
        analysisBody.innerHTML = errorHTML;
    }
}

// Generate HTML for program display in modal - matching newDetails.js format
function generateProgramHTML(data, projectId) {
    const { programHelper, totalArea, shortNetUnitOfMeasurement, shortUsableUnitOfMeasurement, shortRentableUnitOfMeasurement, scenarioId, flow, workstations, offices, combinedWorkstations, combinedOffices, openCirculation, enclosedCirculation, lossFactor } = data;

    const netUnit = shortNetUnitOfMeasurement || 'SF';
    const usableUnit = shortUsableUnitOfMeasurement || 'SF';
    const rentableUnit = shortRentableUnitOfMeasurement || 'SF';

    // Determine the correct URL path based on flow
    const flowPath = flow === "Headcount" ? "headcount" : "area";

    // Header with total area
    let html = `
        <div class="d-flex justify-content-between align-items-center mb-2">
            <span>${totalArea?.net ? Math.round(totalArea.net).toLocaleString() : 'N/A'} ${netUnit} | ${totalArea?.usable ? Math.round(totalArea.usable).toLocaleString() : 'N/A'} ${usableUnit} | ${totalArea?.rentable ? Math.round(totalArea.rentable).toLocaleString() : 'N/A'} ${rentableUnit}</span>
            <a class="btn btn-sm btn-primary" href="/user/projects/${projectId}/scenarios/${scenarioId}/${flowPath}/program">View Full Program</a>
        </div>
    `;

    // Add Individual section FIRST (if workstations or offices exist)
    // Handle both Headcount and Area flows with their different data structures
    const isHeadcountFlow = flow === "Headcount";
    const workstationEntries = isHeadcountFlow ? (workstations ? Object.values(workstations) : []) : (combinedWorkstations || []);
    const officeEntries = isHeadcountFlow ? (offices ? Object.values(offices) : []) : (combinedOffices || []);

    if (workstationEntries.length > 0 || officeEntries.length > 0) {
        html += `
            <div class="card mb-1" style="border: 1px solid #dee2e6;">
                <div class="p-2">
                    <div class="row align-items-center toggles twoThirdP" data-bs-toggle="collapse" href="#individualSection" role="button" aria-expanded="true" aria-controls="individualSection" style="cursor: pointer;">
                        <div class="col-6 fw-bold more-info-text">
                            <i class="bi bi-caret-right rotated-90"></i> Individual
                        </div>
                        <div class="col text-center"><small class="more-info-text">Qty</small></div>
                        <div class="col text-center"><small class="more-info-text">${netUnit}</small></div>
                        <div class="col text-center"><small class="more-info-text">${usableUnit}</small></div>
                        <div class="col text-center"><small class="more-info-text">${rentableUnit}</small></div>
                    </div>
                    <div class="collapse show mt-1 halfP" id="individualSection">
        `;

        let individualTotalNet = 0;
        let individualTotalUsable = 0;
        let individualTotalRentable = 0;

        // Add workstations
        if (workstationEntries.length > 0) {
            html += `
                <div class="row mt-2 mb-1">
                    <div class="col-12"><small class="fw-bold text-muted">Workstations</small></div>
                </div>
            `;
            workstationEntries.forEach(workstation => {
                // Handle different data structures for Headcount vs Area flow
                let qty, size, name;
                if (isHeadcountFlow) {
                    qty = workstation.qty;
                    size = workstation.size;
                    name = workstation.name;
                } else {
                    qty = workstation.totalQty;
                    size = workstation.object.size.size;
                    name = workstation.object.fullName;
                }

                if (qty > 0) {
                    const nsf = Math.round(size * qty);
                    const usf = Math.round(nsf / (1 - (openCirculation || 0) / 100));
                    const rsf = Math.round(usf * (1 + (lossFactor || 0) / 100));

                    // Accumulate totals
                    individualTotalNet += nsf;
                    individualTotalUsable += usf;
                    individualTotalRentable += rsf;

                    html += `
                        <div class="row">
                            <div class="col-6"><small class="more-info-text">${name} - ${size.toLocaleString()} ${netUnit}</small></div>
                            <div class="col text-center"><small class="more-info-text">${qty.toLocaleString()}</small></div>
                            <div class="col text-center"><small class="more-info-text">${nsf.toLocaleString()}</small></div>
                            <div class="col text-center"><small class="more-info-text">${usf.toLocaleString()}</small></div>
                            <div class="col text-center"><small class="more-info-text">${rsf.toLocaleString()}</small></div>
                        </div>
                    `;
                }
            });
        }

        // Add offices
        if (officeEntries.length > 0) {
            html += `
                <div class="row mt-2 mb-1">
                    <div class="col-12"><small class="fw-bold text-muted">Offices</small></div>
                </div>
            `;
            officeEntries.forEach(office => {
                // Handle different data structures for Headcount vs Area flow
                let qty, size, name;
                if (isHeadcountFlow) {
                    qty = office.qty;
                    size = office.size;
                    name = office.name;
                } else {
                    qty = office.totalQty;
                    size = office.object.size.size;
                    name = office.object.fullName;
                }

                if (qty > 0) {
                    const nsf = Math.round(size * qty);
                    const usf = Math.round(nsf / (1 - (enclosedCirculation || 0) / 100));
                    const rsf = Math.round(usf * (1 + (lossFactor || 0) / 100));

                    // Accumulate totals
                    individualTotalNet += nsf;
                    individualTotalUsable += usf;
                    individualTotalRentable += rsf;

                    html += `
                        <div class="row">
                            <div class="col-6"><small class="more-info-text">${name} - ${size.toLocaleString()} ${netUnit}</small></div>
                            <div class="col text-center"><small class="more-info-text">${qty.toLocaleString()}</small></div>
                            <div class="col text-center"><small class="more-info-text">${nsf.toLocaleString()}</small></div>
                            <div class="col text-center"><small class="more-info-text">${usf.toLocaleString()}</small></div>
                            <div class="col text-center"><small class="more-info-text">${rsf.toLocaleString()}</small></div>
                        </div>
                    `;
                }
            });
        }

        // Add Individual subtotal
        html += `
                <hr class="my-2" style="border-color: #dee2e6;">
                <div class="row">
                    <div class="col-6"><small class="fw-bold more-info-text">Individual Subtotal</small></div>
                    <div class="col text-center"><small class="fw-bold more-info-text"></small></div>
                    <div class="col text-center"><small class="fw-bold more-info-text">${individualTotalNet.toLocaleString()}</small></div>
                    <div class="col text-center"><small class="fw-bold more-info-text">${individualTotalUsable.toLocaleString()}</small></div>
                    <div class="col text-center"><small class="fw-bold more-info-text">${individualTotalRentable.toLocaleString()}</small></div>
                </div>
                    </div>
                </div>
            </div>
        `;
    }

    // Generate category sections from programHelper
    if (programHelper && programHelper.length > 0) {
        programHelper.forEach(categoryData => {
            // Flatten the category structure (noSubcategory + all subcategories)
            const allSpaces = [...(categoryData.noSubcategory || [])];
            if (categoryData.subcategories) {
                Object.values(categoryData.subcategories).forEach(subcategorySpaces => {
                    allSpaces.push(...subcategorySpaces);
                });
            }

            // Skip if no spaces in this category
            if (allSpaces.length === 0) return;

            const categoryId = categoryData.categoryName.replace(/\s+/g, '').toLowerCase();

            html += `
                <div class="card mb-1" style="border: 1px solid #dee2e6;">
                    <div class="p-2">
                        <div class="row align-items-center toggles twoThirdP" data-bs-toggle="collapse" href="#${categoryId}Section" role="button" aria-expanded="true" aria-controls="${categoryId}Section" style="cursor: pointer;">
                            <div class="col-6 fw-bold more-info-text">
                                <i class="bi bi-caret-right rotated-90"></i> ${categoryData.categoryName}
                            </div>
                            <div class="col text-center"><small class="more-info-text">Qty</small></div>
                            <div class="col text-center"><small class="more-info-text">${netUnit}</small></div>
                            <div class="col text-center"><small class="more-info-text">${usableUnit}</small></div>
                            <div class="col text-center"><small class="more-info-text">${rentableUnit}</small></div>
                        </div>
                        <div class="collapse show mt-1 halfP" id="${categoryId}Section">
            `;

            // Add each space in the category
            let categoryNetTotal = 0;
            let categoryUsableTotal = 0;
            let categoryRentableTotal = 0;

            allSpaces.forEach(space => {
                categoryNetTotal += space.netArea || 0;
                categoryUsableTotal += space.usableArea || 0;
                categoryRentableTotal += space.rentableArea || 0;

                html += `
                    <div class="row">
                        <div class="col-6"><small class="more-info-text">${space.fullName || space.name}</small></div>
                        <div class="col text-center"><small class="more-info-text">${(space.finalQty || space.qty?.initialQty || 0).toLocaleString()}</small></div>
                        <div class="col text-center"><small class="more-info-text">${Math.round(space.netArea || 0).toLocaleString()}</small></div>
                        <div class="col text-center"><small class="more-info-text">${Math.round(space.usableArea || 0).toLocaleString()}</small></div>
                        <div class="col text-center"><small class="more-info-text">${Math.round(space.rentableArea || 0).toLocaleString()}</small></div>
                    </div>
                `;
            });

            // Category subtotal
            html += `
                    <hr class="my-2" style="border-color: #dee2e6;">
                    <div class="row">
                        <div class="col-6"><small class="fw-bold more-info-text">${categoryData.categoryName} Subtotal</small></div>
                        <div class="col text-center"><small class="fw-bold more-info-text"></small></div>
                        <div class="col text-center"><small class="fw-bold more-info-text">${Math.round(categoryNetTotal).toLocaleString()}</small></div>
                        <div class="col text-center"><small class="fw-bold more-info-text">${Math.round(categoryUsableTotal).toLocaleString()}</small></div>
                        <div class="col text-center"><small class="fw-bold more-info-text">${Math.round(categoryRentableTotal).toLocaleString()}</small></div>
                    </div>
                        </div>
                    </div>
                </div>
            `;
        });
    } else {
        html += `
            <div class="alert alert-info" role="alert">
                No spaces found in this program.
            </div>
        `;
    }

    return html;
}

// Generate HTML for the new Space Program tab with Summary and Full Program cards
function generateProgramTabHTML(data, projectId) {
    const {
        programHelper, totalArea,
        shortNetUnitOfMeasurement, shortUsableUnitOfMeasurement, shortRentableUnitOfMeasurement,
        scenarioId, flow, workstations, offices, combinedWorkstations, combinedOffices,
        openCirculation, enclosedCirculation, lossFactor,
        planningPopulation, dynamicHeadcount
    } = data;

    const netUnit = shortNetUnitOfMeasurement || 'SF';
    const usableUnit = shortUsableUnitOfMeasurement || 'SF';
    const rentableUnit = shortRentableUnitOfMeasurement || 'SF';

    // Calculate seat counts
    const individualSeats = calculateIndividualSeats(data);
    const collaborationSeats = calculateCollaborationSeats(data);
    const headcount = flow === "Headcount" ? planningPopulation : dynamicHeadcount;

    let html = `
        <!-- Summary Card -->
        <div class="program-summary-card">
            <div class="summary-header">Summary</div>
            <div class="summary-metrics-row">
                <div class="summary-metric">
                    <div class="summary-value">${Math.round(headcount || 0).toLocaleString()}</div>
                    <div class="summary-label">Total Headcount</div>
                </div>
                <div class="summary-metric">
                    <div class="summary-value">${individualSeats.toLocaleString()}</div>
                    <div class="summary-label">Individual Seats</div>
                </div>
                <div class="summary-metric">
                    <div class="summary-value">${collaborationSeats.toLocaleString()}</div>
                    <div class="summary-label">Collaboration Seats</div>
                </div>
                <div class="summary-metric">
                    <div class="summary-value">${Math.round(totalArea?.net || 0).toLocaleString()}</div>
                    <div class="summary-label">Net Square Feet</div>
                </div>
                <div class="summary-metric">
                    <div class="summary-value">${Math.round(totalArea?.usable || 0).toLocaleString()}</div>
                    <div class="summary-label-with-icon">
                        <span>Usable Square Feet</span>
                        <i class="bi bi-sliders" title="Adjust circulation (coming soon)"></i>
                    </div>
                </div>
                <div class="summary-metric">
                    <div class="summary-value">${Math.round(totalArea?.rentable || 0).toLocaleString()}</div>
                    <div class="summary-label-with-icon">
                        <span>Rentable Square Feet</span>
                        <i class="bi bi-sliders" title="Adjust loss factor (coming soon)"></i>
                    </div>
                </div>
            </div>

            <!-- Collapse Toggle -->
            <div class="summary-collapse-container">
                <button class="btn btn-sm summary-collapse-btn"
                        type="button"
                        data-bs-toggle="collapse"
                        data-bs-target="#summaryChartCollapse"
                        aria-expanded="false"
                        aria-controls="summaryChartCollapse">
                    <span class="collapse-text">Show More</span>
                    <i class="bi bi-chevron-down collapse-icon"></i>
                </button>
            </div>

            <!-- Collapsible Chart Section -->
            <div class="collapse" id="summaryChartCollapse">
                <div class="summary-chart-section">
                    <div class="chart-header">
                        <span>Category Totals by</span>
                        <select class="form-select form-select-sm chart-unit-select" id="summaryChartUnitSelect">
                            <option value="nsf">NSF</option>
                            <option value="usf" selected>USF</option>
                            <option value="rsf">RSF</option>
                        </select>
                    </div>
                    <div class="chart-container">
                        <canvas id="categorySummaryChart"></canvas>
                    </div>
                    <div class="chart-legend" id="chartLegend"></div>
                </div>
            </div>
        </div>

        <!-- Full Program Card -->
        <div class="full-program-card" id="fullProgramCard">
            <div class="full-program-header"><span>Full Program</span></div>
            <div class="program-categories-container" id="programCategoriesContainer">
                ${generateCategorySectionsHTML(data)}
            </div>
        </div>
    `;

    return html;
}

// Calculate total individual seats from workstations and offices
function calculateIndividualSeats(data) {
    const { flow, workstations, offices, combinedWorkstations, combinedOffices } = data;

    let total = 0;

    if (flow === "Headcount") {
        // Headcount flow: workstations and offices are objects keyed by type
        if (workstations) {
            Object.values(workstations).forEach(w => {
                total += w.qty || 0;
            });
        }
        if (offices) {
            Object.values(offices).forEach(o => {
                total += o.qty || 0;
            });
        }
    } else {
        // Area flow: combinedWorkstations and combinedOffices are arrays
        if (combinedWorkstations) {
            combinedWorkstations.forEach(w => {
                total += w.totalQty || 0;
            });
        }
        if (combinedOffices) {
            combinedOffices.forEach(o => {
                total += o.totalQty || 0;
            });
        }
    }

    return total;
}

// Calculate total collaboration seats from programHelper
function calculateCollaborationSeats(data) {
    const { programHelper } = data;
    let total = 0;

    if (programHelper) {
        programHelper.forEach(category => {
            if (category.categoryName === 'Collaboration') {
                const allSpaces = [...(category.noSubcategory || [])];
                if (category.subcategories) {
                    Object.values(category.subcategories).forEach(sub => allSpaces.push(...sub));
                }
                allSpaces.forEach(space => {
                    // Each space has seats property and finalQty
                    const seats = space.seats || 0;
                    const qty = space.finalQty || space.qty?.initialQty || 0;
                    total += seats * qty;
                });
            }
        });
    }

    return total;
}

// Generate HTML for all category sections in the Full Program card
function generateCategorySectionsHTML(data) {
    const {
        programHelper, flow, workstations, offices, combinedWorkstations, combinedOffices,
        shortNetUnitOfMeasurement, shortUsableUnitOfMeasurement, shortRentableUnitOfMeasurement,
        openCirculation, enclosedCirculation, lossFactor
    } = data;

    const netUnit = shortNetUnitOfMeasurement || 'SF';
    const usableUnit = shortUsableUnitOfMeasurement || 'SF';
    const rentableUnit = shortRentableUnitOfMeasurement || 'SF';

    let html = '';

    // Generate Individual section first (workstations and offices)
    html += generateIndividualSectionHTML(data);

    // Define category order (Focus is a valid category alongside the others)
    const categoryOrder = ['Collaboration', 'Focus', 'Support', 'Amenity', 'Specialty'];

    // Generate other category sections from programHelper
    if (programHelper && programHelper.length > 0) {
        categoryOrder.forEach(catName => {
            const categoryData = programHelper.find(c => c.categoryName === catName);
            if (categoryData) {
                const sectionHTML = generateCategorySectionHTML(categoryData, netUnit, usableUnit, rentableUnit);
                if (sectionHTML) {
                    html += sectionHTML;
                }
            }
        });
    }

    if (!html) {
        html = `
            <div class="alert alert-info" role="alert">
                No spaces found in this program.
            </div>
        `;
    }

    return html;
}

// Generate HTML for the Individual section (workstations and offices)
function generateIndividualSectionHTML(data) {
    const {
        flow, workstations, offices, combinedWorkstations, combinedOffices,
        shortNetUnitOfMeasurement, shortUsableUnitOfMeasurement, shortRentableUnitOfMeasurement,
        openCirculation, enclosedCirculation, lossFactor
    } = data;

    const netUnit = shortNetUnitOfMeasurement || 'SF';
    const usableUnit = shortUsableUnitOfMeasurement || 'SF';
    const rentableUnit = shortRentableUnitOfMeasurement || 'SF';

    const isHeadcountFlow = flow === "Headcount";
    const workstationEntries = isHeadcountFlow ? (workstations ? Object.values(workstations) : []) : (combinedWorkstations || []);
    const officeEntries = isHeadcountFlow ? (offices ? Object.values(offices) : []) : (combinedOffices || []);

    if (workstationEntries.length === 0 && officeEntries.length === 0) {
        return '';
    }

    let html = `
        <div class="category-section">
            <div class="category-header" data-bs-toggle="collapse" data-bs-target="#individualSection" aria-expanded="true" aria-controls="individualSection">
                <span class="category-name"><i class="bi bi-caret-down-fill caret-icon"></i> Individual</span>
            </div>
            <div class="collapse show category-content" id="individualSection">
                <div class="category-table-header">
                    <div class="space-name"></div>
                    <div class="space-value">Qty</div>
                    <div class="space-value">NSF</div>
                    <div class="space-value">USF</div>
                    <div class="space-value">RSF</div>
                </div>
    `;

    let individualTotalNet = 0;
    let individualTotalUsable = 0;
    let individualTotalRentable = 0;

    // Add workstations
    if (workstationEntries.length > 0) {
        html += `<div class="subcategory-label">Workstations</div>`;
        workstationEntries.forEach(workstation => {
            let qty, size, name;
            if (isHeadcountFlow) {
                qty = workstation.qty;
                size = workstation.size;
                name = workstation.name;
            } else {
                qty = workstation.totalQty;
                size = workstation.object.size.size;
                name = workstation.object.fullName;
            }

            if (qty > 0) {
                const nsf = Math.round(size * qty);
                const usf = Math.round(nsf / (1 - (openCirculation || 0) / 100));
                const rsf = Math.round(usf * (1 + (lossFactor || 0) / 100));

                individualTotalNet += nsf;
                individualTotalUsable += usf;
                individualTotalRentable += rsf;

                html += `
                    <div class="space-row">
                        <div class="space-name">${name} - ${size.toLocaleString()} ${netUnit}</div>
                        <div class="space-value">${qty.toLocaleString()}</div>
                        <div class="space-value">${nsf.toLocaleString()}</div>
                        <div class="space-value">${usf.toLocaleString()}</div>
                        <div class="space-value">${rsf.toLocaleString()}</div>
                    </div>
                `;
            }
        });
    }

    // Add offices
    if (officeEntries.length > 0) {
        html += `<div class="subcategory-label">Offices</div>`;
        officeEntries.forEach(office => {
            let qty, size, name;
            if (isHeadcountFlow) {
                qty = office.qty;
                size = office.size;
                name = office.name;
            } else {
                qty = office.totalQty;
                size = office.object.size.size;
                name = office.object.fullName;
            }

            if (qty > 0) {
                const nsf = Math.round(size * qty);
                const usf = Math.round(nsf / (1 - (enclosedCirculation || 0) / 100));
                const rsf = Math.round(usf * (1 + (lossFactor || 0) / 100));

                individualTotalNet += nsf;
                individualTotalUsable += usf;
                individualTotalRentable += rsf;

                html += `
                    <div class="space-row">
                        <div class="space-name">${name} - ${size.toLocaleString()} ${netUnit}</div>
                        <div class="space-value">${qty.toLocaleString()}</div>
                        <div class="space-value">${nsf.toLocaleString()}</div>
                        <div class="space-value">${usf.toLocaleString()}</div>
                        <div class="space-value">${rsf.toLocaleString()}</div>
                    </div>
                `;
            }
        });
    }

    // Add subtotal
    html += `
                <div class="subtotal-row">
                    <div class="space-name">Individual Subtotal</div>
                    <div class="space-value"></div>
                    <div class="space-value">${individualTotalNet.toLocaleString()}</div>
                    <div class="space-value">${individualTotalUsable.toLocaleString()}</div>
                    <div class="space-value">${individualTotalRentable.toLocaleString()}</div>
                </div>
            </div>
        </div>
    `;

    return html;
}

// Generate HTML for a single category section
function generateCategorySectionHTML(categoryData, netUnit, usableUnit, rentableUnit) {
    // Flatten the category structure
    const allSpaces = [...(categoryData.noSubcategory || [])];
    if (categoryData.subcategories) {
        Object.values(categoryData.subcategories).forEach(subcategorySpaces => {
            allSpaces.push(...subcategorySpaces);
        });
    }

    // Skip if no spaces in this category
    if (allSpaces.length === 0) return '';

    const categoryId = categoryData.categoryName.replace(/\s+/g, '').toLowerCase();

    let html = `
        <div class="category-section">
            <div class="category-header" data-bs-toggle="collapse" data-bs-target="#${categoryId}Section" aria-expanded="true" aria-controls="${categoryId}Section">
                <span class="category-name"><i class="bi bi-caret-down-fill caret-icon"></i> ${categoryData.categoryName}</span>
            </div>
            <div class="collapse show category-content" id="${categoryId}Section">
                <div class="category-table-header">
                    <div class="space-name"></div>
                    <div class="space-value">Qty</div>
                    <div class="space-value">NSF</div>
                    <div class="space-value">USF</div>
                    <div class="space-value">RSF</div>
                </div>
    `;

    let categoryNetTotal = 0;
    let categoryUsableTotal = 0;
    let categoryRentableTotal = 0;

    allSpaces.forEach(space => {
        categoryNetTotal += space.netArea || 0;
        categoryUsableTotal += space.usableArea || 0;
        categoryRentableTotal += space.rentableArea || 0;

        html += `
            <div class="space-row">
                <div class="space-name">${space.fullName || space.name}</div>
                <div class="space-value">${(space.finalQty || space.qty?.initialQty || 0).toLocaleString()}</div>
                <div class="space-value">${Math.round(space.netArea || 0).toLocaleString()}</div>
                <div class="space-value">${Math.round(space.usableArea || 0).toLocaleString()}</div>
                <div class="space-value">${Math.round(space.rentableArea || 0).toLocaleString()}</div>
            </div>
        `;
    });

    // Category subtotal
    html += `
                <div class="subtotal-row">
                    <div class="space-name">${categoryData.categoryName} Subtotal</div>
                    <div class="space-value"></div>
                    <div class="space-value">${Math.round(categoryNetTotal).toLocaleString()}</div>
                    <div class="space-value">${Math.round(categoryUsableTotal).toLocaleString()}</div>
                    <div class="space-value">${Math.round(categoryRentableTotal).toLocaleString()}</div>
                </div>
            </div>
        </div>
    `;

    return html;
}

// Generate HTML for the Analysis tab with Collaboration Analysis
function generateAnalysisTabHTML(data, projectId) {
    return `
        <div class="analysis-layout">
            <nav class="analysis-nav">
                <div class="analysis-nav-dot-global" id="analysisNavDot"></div>
                <button class="nav-collapse-btn" id="navCollapseBtn" title="Collapse navigation">
                    <i class="bi bi-layout-sidebar-inset"></i>
                </button>
                <div class="analysis-nav-section active" data-nav-section="seating-strategy">
                    <div class="analysis-nav-title">Seating Strategy</div>
                    <ul class="analysis-nav-items">
                        <li class="analysis-nav-item active" data-section="individual-seats">Individual Seats</li>
                        <li class="analysis-nav-item" data-section="collaboration-seats">Collaboration Seats</li>
                        <li class="analysis-nav-item" data-section="workpoints">Workpoints</li>
                    </ul>
                </div>
                <div class="analysis-nav-section" data-nav-section="stress-tests">
                    <div class="analysis-nav-title">Stress Tests</div>
                    <ul class="analysis-nav-items">
                        <li class="analysis-nav-item" data-section="individual-work">Individual Work</li>
                        <li class="analysis-nav-item" data-section="meeting-demand">Meeting Demand</li>
                    </ul>
                </div>
                <div class="analysis-nav-section d-none" data-nav-section="report-card">
                    <div class="analysis-nav-title">Report Card</div>
                    <ul class="analysis-nav-items">
                        <li class="analysis-nav-item" data-section="space-efficiency">Space Efficiency</li>
                        <li class="analysis-nav-item" data-section="focus">Focus</li>
                        <li class="analysis-nav-item" data-section="collaboration">Collaboration</li>
                        <li class="analysis-nav-item" data-section="activity-based">Activity Based Working</li>
                    </ul>
                </div>
                <div class="analysis-nav-section d-none" data-nav-section="financials">
                    <div class="analysis-nav-title">Financials</div>
                    <ul class="analysis-nav-items">
                        <li class="analysis-nav-item" data-section="lease-cost">Lease Cost</li>
                        <li class="analysis-nav-item" data-section="fit-outs">Fit Outs</li>
                        <li class="analysis-nav-item" data-section="persona">Persona</li>
                    </ul>
                </div>
            </nav>
            <div class="analysis-content">
                <section id="individual-seats" class="analysis-section">
                    ${generateIndividualSeatsSection(data)}
                    ${generateDeskSharingSection(data)}
                </section>
                <section id="collaboration-seats" class="analysis-section">
                    ${generateCollaborationSeatsSection(data)}
                    ${generateCollaborationRatioSection(data)}
                </section>
                <section id="workpoints" class="analysis-section">
                    ${generateWorkpointsSummarySection(data)}
                    ${generateWorkpointCoverageSection(data)}
                </section>
                <section id="individual-work" class="analysis-section">
                    ${generateIndividualWorkStressTestSection(data)}
                </section>
                <section id="meeting-demand" class="analysis-section">
                    ${generateMeetingDemandStressTestSection(data)}
                </section>
            </div>
        </div>
    `;
}

// Extract collaboration data from programHelper, categorized by openEnclosed
function extractCollaborationData(data) {
    const { programHelper } = data;
    const meetingRooms = [];
    const openCollab = [];

    if (programHelper) {
        programHelper.forEach(category => {
            if (category.categoryName === 'Collaboration') {
                // Gather all spaces from noSubcategory and subcategories
                const allSpaces = [...(category.noSubcategory || [])];
                if (category.subcategories) {
                    Object.values(category.subcategories).forEach(sub => allSpaces.push(...sub));
                }

                // Categorize by openEnclosed field
                allSpaces.forEach(space => {
                    const spaceData = {
                        name: space.fullName || space.name || 'Unknown Space',
                        seats: space.seats || 0,
                        qty: space.finalQty || space.qty?.initialQty || 0
                    };

                    if (space.openEnclosed === 'Enclosed') {
                        meetingRooms.push(spaceData);
                    } else {
                        openCollab.push(spaceData);
                    }
                });
            }
        });
    }

    // Sort by seats (smallest to largest)
    meetingRooms.sort((a, b) => a.seats - b.seats);
    openCollab.sort((a, b) => a.seats - b.seats);

    // Calculate totals
    const meetingSeats = meetingRooms.reduce((sum, s) => sum + (s.seats * s.qty), 0);
    const openSeats = openCollab.reduce((sum, s) => sum + (s.seats * s.qty), 0);
    const meetingCount = meetingRooms.reduce((sum, s) => sum + s.qty, 0);
    const openCount = openCollab.reduce((sum, s) => sum + s.qty, 0);

    return {
        meetingRooms,
        openCollab,
        meetingSeats,
        openSeats,
        meetingCount,
        openCount,
        totalSeats: meetingSeats + openSeats,
        totalSpaces: meetingCount + openCount
    };
}

// ========================================
// INDIVIDUAL SEATS SECTION
// ========================================

// Extract individual seats data from kpis
function extractIndividualSeatsData(data) {
    const { kpis } = data;

    // Default values if kpis is missing
    const defaultData = {
        workstations: { assigned: 0, shared: 0, total: 0 },
        offices: { assigned: 0, shared: 0, total: 0 },
        totalSeats: 0,
        population: 0,
        sharingRatio: 1.0
    };

    if (!kpis) {
        return defaultData;
    }

    const individualSeats = kpis.individualSeats || {};
    const efficiency = kpis.efficiency || {};

    return {
        workstations: {
            assigned: individualSeats.assignedWorkstations || 0,
            shared: individualSeats.sharedWorkstations || 0,
            total: (individualSeats.assignedWorkstations || 0) + (individualSeats.sharedWorkstations || 0)
        },
        offices: {
            assigned: individualSeats.assignedOffices || 0,
            shared: individualSeats.sharedOffices || 0,
            total: (individualSeats.assignedOffices || 0) + (individualSeats.sharedOffices || 0)
        },
        totalSeats: (individualSeats.assignedSeats || 0) + (individualSeats.sharedSeats || 0),
        population: efficiency.population || 0,
        sharingRatio: efficiency.sharingRatioEntirePopulation || 1.0
    };
}

// Generate the Individual Seats Breakdown section
function generateIndividualSeatsSection(data) {
    const seatsData = extractIndividualSeatsData(data);

    // Calculate percentages for the stacked bar
    const totalSeats = seatsData.totalSeats || 1;
    const assignedWsPercent = (seatsData.workstations.assigned / totalSeats) * 100;
    const sharedWsPercent = (seatsData.workstations.shared / totalSeats) * 100;
    const assignedOffPercent = (seatsData.offices.assigned / totalSeats) * 100;
    const sharedOffPercent = (seatsData.offices.shared / totalSeats) * 100;

    // Helper to generate segment with optional label (only show if >= 8% to fit label)
    const generateSegment = (className, percent) => {
        if (percent <= 0) return '';
        const showLabel = percent >= 8;
        const label = showLabel ? `<span class="stacked-bar-label">${Math.round(percent)}%</span>` : '';
        return `<div class="stacked-bar-segment ${className}" style="width: ${percent}%">${label}</div>`;
    };

    return `
        <div class="individual-seats-section">
            <div class="individual-seats-header">Individual Seats</div>
            <div class="individual-seats-container">
                <div class="individual-cards-row">
                    <div class="individual-card workstations">
                        <div class="individual-card-accent"></div>
                        <div class="individual-card-content">
                            <div class="individual-card-header">Workstations</div>
                            <div class="individual-card-stat">Assigned: ${seatsData.workstations.assigned.toLocaleString()}</div>
                            <div class="individual-card-stat">Shared: ${seatsData.workstations.shared.toLocaleString()}</div>
                            <div class="individual-card-total">Total: ${seatsData.workstations.total.toLocaleString()}</div>
                        </div>
                    </div>
                    <div class="individual-card offices">
                        <div class="individual-card-accent"></div>
                        <div class="individual-card-content">
                            <div class="individual-card-header">Offices</div>
                            <div class="individual-card-stat">Assigned: ${seatsData.offices.assigned.toLocaleString()}</div>
                            <div class="individual-card-stat">Shared: ${seatsData.offices.shared.toLocaleString()}</div>
                            <div class="individual-card-total">Total: ${seatsData.offices.total.toLocaleString()}</div>
                        </div>
                    </div>
                </div>

                <div class="individual-stacked-bar">
                    ${generateSegment('assigned-ws', assignedWsPercent)}
                    ${generateSegment('shared-ws', sharedWsPercent)}
                    ${generateSegment('assigned-off', assignedOffPercent)}
                    ${generateSegment('shared-off', sharedOffPercent)}
                </div>

                <div class="stacked-bar-legend">
                    <div class="legend-item">
                        <span class="legend-color assigned-ws"></span>
                        <span class="legend-label">Assigned Workstations</span>
                    </div>
                    <div class="legend-item">
                        <span class="legend-color shared-ws"></span>
                        <span class="legend-label">Shared Workstations</span>
                    </div>
                    <div class="legend-item">
                        <span class="legend-color assigned-off"></span>
                        <span class="legend-label">Assigned Offices</span>
                    </div>
                    <div class="legend-item">
                        <span class="legend-color shared-off"></span>
                        <span class="legend-label">Shared Offices</span>
                    </div>
                </div>

                <div class="individual-summary-text">
                    ${seatsData.totalSeats.toLocaleString()} individual seats for ${seatsData.population.toLocaleString()} people
                </div>
            </div>
        </div>
    `;
}

// Get desk sharing category (low, moderate, high)
function getDeskSharingCategory(ratio) {
    if (ratio <= 1.1) return 'low';
    if (ratio <= 1.3) return 'moderate';
    return 'high';
}

// Get desk sharing position on scale (0-100%)
// Scale labels are at 1.0, 1.1, 1.2, 1.4, 1.6, 1.8+ but evenly spaced visually (0%, 20%, 40%, 60%, 80%, 100%)
function getDeskSharingPosition(ratio) {
    // Define the scale points and their visual positions
    const scalePoints = [
        { value: 1.0, position: 0 },
        { value: 1.1, position: 20 },
        { value: 1.2, position: 40 },
        { value: 1.4, position: 60 },
        { value: 1.6, position: 80 },
        { value: 1.8, position: 100 }
    ];

    // Clamp ratio to scale bounds
    if (ratio <= 1.0) return 0;
    if (ratio >= 1.8) return 100;

    // Find the two scale points the ratio falls between
    for (let i = 0; i < scalePoints.length - 1; i++) {
        const lower = scalePoints[i];
        const upper = scalePoints[i + 1];
        if (ratio >= lower.value && ratio <= upper.value) {
            // Linear interpolation between the two points
            const t = (ratio - lower.value) / (upper.value - lower.value);
            return lower.position + t * (upper.position - lower.position);
        }
    }

    return 50; // Fallback
}

// Generate the Desk Sharing Ratio section
function generateDeskSharingSection(data) {
    const seatsData = extractIndividualSeatsData(data);
    const ratio = seatsData.sharingRatio || 1.0;
    const category = getDeskSharingCategory(ratio);
    const position = getDeskSharingPosition(ratio);

    const sharingContent = {
        low: {
            title: 'Low / None',
            range: '1.0 - 1.1',
            summary: 'Traditional assigned seating for most or all staff',
            details: 'Little to no sharing. Most firms typically can handle this level of sharing, even more traditional in-office cultures. Each employee either has their own dedicated workspace or has relatively easy access to a seat.'
        },
        moderate: {
            title: 'Moderate',
            range: '1.1 - 1.3',
            summary: 'Some sharing, may require attendance tracking or hybrid policy',
            details: 'Sharing ratios that start to necessitate having either attendance data and/or a hybrid policy in order to implement. Requires coordination to ensure adequate workspace availability.'
        },
        high: {
            title: 'High',
            range: '> 1.3',
            summary: 'Aggressive sharing for virtual-first or hybrid workplaces',
            details: 'Aggressive sharing ratios reserved for more virtual-first hybrid policies and/or a greater reliance on collaboration and focus spaces over traditional individual workspaces.'
        }
    };

    const generateSharingCard = (type) => {
        const content = sharingContent[type];
        const isActive = category === type;
        const collapseId = `sharingDetails${type.charAt(0).toUpperCase() + type.slice(1)}`;
        return `
            <div class="sharing-card ${type} ${isActive ? 'active' : ''}">
                <div class="sharing-card-main">
                    <div class="sharing-card-title">${content.title}: <span class="sharing-card-range">${content.range}</span></div>
                    <div class="sharing-card-summary">${content.summary}</div>
                    <div class="sharing-read-more-row">
                        <button class="sharing-read-more-btn" type="button" data-bs-toggle="collapse" data-bs-target="#${collapseId}">
                            Read more
                        </button>
                    </div>
                </div>
                <div class="sharing-card-details collapse" id="${collapseId}">
                    <div class="sharing-card-details-inner">
                        ${content.details}
                    </div>
                </div>
                ${isActive ? '<div class="your-program-pill">Your Program</div>' : ''}
            </div>
        `;
    };

    const tooltipText = `Your ratio: ${ratio.toFixed(2)} people for every 1 individual seat`;

    return `
        <div class="sharing-section">
            <div class="sharing-header">Desk Sharing</div>
            <div class="sharing-scale-container">
                <div class="sharing-scale-label">Sharing Ratio: People to individual seats</div>
                <div class="sharing-scale-wrapper">
                    <div class="sharing-scale-labels">
                        <span>1.0</span>
                        <span>1.1</span>
                        <span>1.2</span>
                        <span>1.4</span>
                        <span>1.6</span>
                        <span>1.8+</span>
                    </div>
                    <div class="sharing-scale-line">
                        <div class="sharing-indicator" style="left: ${position}%;" data-bs-toggle="tooltip" data-bs-placement="top" title="${tooltipText}"></div>
                    </div>
                </div>
            </div>
            <div class="sharing-cards-row">
                ${generateSharingCard('low')}
                ${generateSharingCard('moderate')}
                ${generateSharingCard('high')}
            </div>
        </div>
    `;
}

// ========================================
// COLLABORATION SEATS SECTION
// ========================================

// Generate the Collaboration Seats section
function generateCollaborationSeatsSection(data) {
    const collabData = extractCollaborationData(data);

    // Generate inner cards for a category
    const generateInnerCards = (spaces, unitType = 'room') => {
        if (spaces.length === 0) {
            return '<div class="collab-inner-card"><div class="collab-space-name">No spaces</div></div>';
        }
        const singular = unitType;
        const plural = unitType + 's';
        return spaces.map(space => `
            <div class="collab-inner-card-wrapper" style="text-align: center;">
                <div class="collab-inner-card">
                    <div class="collab-space-name">${space.name}</div>
                    <div class="collab-space-seats">${space.seats} seats</div>
                </div>
                <div class="collab-space-qty">${space.qty} ${space.qty === 1 ? singular : plural}</div>
            </div>
        `).join('');
    };

    return `
        <div class="collab-seats-section">
            <div class="collab-seats-header">Collaboration Seats</div>
            <div class="collab-seats-container">
                <div class="collab-cards-row">
                    <div class="collab-card meeting-rooms">
                        <div class="collab-card-header">Meeting Rooms</div>
                        <div class="collab-card-count">${collabData.meetingCount} Rooms</div>
                        <div class="collab-inner-cards">
                            ${generateInnerCards(collabData.meetingRooms, 'room')}
                        </div>
                        <div class="collab-arrow"><i class="bi bi-arrow-down-circle"></i></div>
                        <div class="collab-total-seats">${collabData.meetingSeats.toLocaleString()} Seats</div>
                    </div>
                    <div class="collab-card open-collab">
                        <div class="collab-card-header">Open Collaboration</div>
                        <div class="collab-card-count">${collabData.openCount} Spaces</div>
                        <div class="collab-inner-cards">
                            ${generateInnerCards(collabData.openCollab, 'space')}
                        </div>
                        <div class="collab-arrow"><i class="bi bi-arrow-down-circle"></i></div>
                        <div class="collab-total-seats">${collabData.openSeats.toLocaleString()} Seats</div>
                    </div>
                </div>
                <div class="collab-summary-text">
                    ${collabData.totalSeats.toLocaleString()} collaboration seats across ${collabData.totalSpaces} spaces
                </div>
            </div>
        </div>
    `;
}

// Calculate collaboration ratio
function calculateCollaborationRatioValue(data) {
    const collabSeats = calculateCollaborationSeats(data);
    const individualSeats = calculateIndividualSeats(data);
    return individualSeats > 0 ? collabSeats / individualSeats : 0;
}

// Get ratio category (low, moderate, high)
function getRatioCategory(ratio) {
    if (ratio < 0.75) return 'low';
    if (ratio > 1.0) return 'high';
    return 'moderate';
}

// Get ratio position on scale (0-100%)
function getRatioPosition(ratio) {
    const minRatio = 0.5;
    const maxRatio = 1.5;
    const clamped = Math.max(minRatio, Math.min(maxRatio, ratio));
    return ((clamped - minRatio) / (maxRatio - minRatio)) * 100;
}

// Generate the Collaboration Ratio section
function generateCollaborationRatioSection(data) {
    const ratio = calculateCollaborationRatioValue(data);
    const category = getRatioCategory(ratio);
    const position = getRatioPosition(ratio);

    const ratioContent = {
        low: {
            title: 'Low',
            range: '< 0.75',
            summary: 'Risk of shortages at peak times',
            details: 'A level of collaboration space that runs the risk of room shortages at peak meeting times. A ratio this low is only permissible in instances of assigned seating or low to moderate desk sharing.'
        },
        moderate: {
            title: 'Moderate',
            range: '0.75 - 1.0',
            summary: 'Adequate for most organizations',
            details: 'A mix of collaboration space suitable for most organizations. For offices with low to moderate desk sharing, this will usually be an adequate to generous amount of collaboration space. For high desk sharing and/or hybrid policies, this allocation of collaboration may feel tight at peak times.'
        },
        high: {
            title: 'High',
            range: '> 1.0',
            summary: 'Collaboration-first workplace',
            details: 'The purpose of the office is for collaboration first, not individual work. A collaboration ratio this high is most commonly seen in hybrid offices with desk sharing, subsequently causing a higher relative ratio of collaboration seats. Meeting room utilization may be low on average but is more tolerant of extreme peaks often seen in hybrid models.'
        }
    };

    const generateRatioCard = (type) => {
        const content = ratioContent[type];
        const isActive = category === type;
        const collapseId = `ratioDetails${type.charAt(0).toUpperCase() + type.slice(1)}`;
        return `
            <div class="ratio-card ${type} ${isActive ? 'active' : ''}">
                <div class="ratio-card-main">
                    <div class="ratio-card-title">${content.title}: <span class="ratio-card-range">${content.range}</span></div>
                    <div class="ratio-card-summary">${content.summary}</div>
                    <div class="ratio-read-more-row">
                        <button class="ratio-read-more-btn" type="button" data-bs-toggle="collapse" data-bs-target="#${collapseId}">
                            Read more
                        </button>
                    </div>
                </div>
                <div class="ratio-card-details collapse" id="${collapseId}">
                    <div class="ratio-card-details-inner">
                        ${content.details}
                    </div>
                </div>
                ${isActive ? '<div class="your-program-pill">Your Program</div>' : ''}
            </div>
        `;
    };

    // Build tooltip text
    const tooltipText = `Your ratio: ${ratio.toFixed(2)} collaboration seats for every 1 individual seat`;

    return `
        <div class="ratio-section">
            <div class="ratio-header">Mix of Collaborative & Individual Space</div>
            <div class="ratio-scale-container">
                <div class="ratio-scale-label">Collaboration Ratio: Collaboration seats to individual seats</div>
                <div class="ratio-scale-wrapper">
                    <div class="ratio-scale-labels">
                        <span>&lt;0.5</span>
                        <span>0.75</span>
                        <span>1.0</span>
                        <span>1.25</span>
                        <span>1.5+</span>
                    </div>
                    <div class="ratio-scale-line">
                        <div class="ratio-indicator" style="left: ${position}%;" data-bs-toggle="tooltip" data-bs-placement="top" title="${tooltipText}"></div>
                    </div>
                </div>
            </div>
            <div class="ratio-cards-row">
                ${generateRatioCard('low')}
                ${generateRatioCard('moderate')}
                ${generateRatioCard('high')}
            </div>
        </div>
    `;
}

// ========================================
// WORKPOINTS SECTION
// ========================================

// Default category colors
const DEFAULT_CATEGORY_COLORS = {
    'Individual': '#3A8BBC',
    'Collaboration': '#4a6741',
    'Focus': '#7FBBD8',
    'Amenity': '#9B59B6',
    'Support': '#95A5A6',
    'Specialty': '#E67E22'
};

// Extract workpoints data from the API response
function extractWorkpointsData(data) {
    const { workpoints, totalWorkpoints, planningPopulation, dynamicHeadcount, flow, categoryColors, planningShowUpRate } = data;

    // API's planningPopulation is the total headcount
    const totalPop = flow === 'Headcount' ? (planningPopulation || 0) : (dynamicHeadcount || 0);
    const showUpRate = planningShowUpRate || 60;
    // Planning population is expected in office (total × show up rate)
    const planningPop = Math.round(totalPop * (showUpRate / 100));

    // Convert workpoints object to array with calculated values
    const categories = [];
    let totalSeats = 0;
    let totalWps = 0;

    if (workpoints) {
        Object.entries(workpoints).forEach(([categoryName, categoryData]) => {
            const seats = categoryData.totalSeats || 0;
            const efficiency = categoryData.efficiency || 100;
            const wps = Math.round(seats * efficiency / 100);

            if (seats > 0) {
                categories.push({
                    name: categoryName,
                    seats: seats,
                    efficiency: efficiency,
                    workpoints: wps,
                    color: (categoryColors && categoryColors[categoryName]) || DEFAULT_CATEGORY_COLORS[categoryName] || '#888888'
                });
                totalSeats += seats;
                totalWps += wps;
            }
        });
    }

    // Sort categories: Individual first, then alphabetically
    categories.sort((a, b) => {
        if (a.name === 'Individual') return -1;
        if (b.name === 'Individual') return 1;
        return a.name.localeCompare(b.name);
    });

    return {
        categories,
        totalSeats,
        totalWorkpoints: totalWps,
        planningPopulation: planningPop,
        totalPopulation: totalPop,
        showUpRate: showUpRate
    };
}

// ========================================
// STRESS TEST DATA EXTRACTION
// ========================================

// Extract all data needed for stress test sections
function extractStressTestData(data) {
    const { workpoints, programHelper, planningPopulation, dynamicHeadcount,
            flow, planningShowUpRate, categoryColors } = data;

    const population = flow === 'Headcount' ? (planningPopulation || 0) : (dynamicHeadcount || 0);
    const showUpRate = planningShowUpRate || 60;

    // Build category seats map for individual work stress test (excluding Collaboration)
    const categorySeats = {};
    if (workpoints) {
        Object.entries(workpoints).forEach(([name, catData]) => {
            if (catData.totalSeats > 0) {
                categorySeats[name] = {
                    seats: catData.totalSeats,
                    efficiency: catData.efficiency || 100,
                    workpoints: Math.round(catData.totalSeats * (catData.efficiency || 100) / 100),
                    color: (categoryColors && categoryColors[name]) || DEFAULT_CATEGORY_COLORS[name] || '#888888'
                };
            }
        });
    }

    // Extract meeting rooms by size category (only Enclosed collaboration spaces)
    // XS = 2 seats (1-on-1), Small = 3-5, Medium = 6-8, Large = 9+
    const meetingRoomsBySize = { xs: [], small: [], medium: [], large: [] };
    const openCollabBySize = { xs: [], small: [], medium: [], large: [] };

    if (programHelper) {
        programHelper.forEach(category => {
            if (category.categoryName === 'Collaboration') {
                const allSpaces = [...(category.noSubcategory || [])];
                if (category.subcategories) {
                    Object.values(category.subcategories).forEach(sub => allSpaces.push(...sub));
                }

                // Sort all spaces by seat count
                const sortedSpaces = allSpaces.sort((a, b) => (a.seats || 0) - (b.seats || 0));

                sortedSpaces.forEach(space => {
                    const seats = space.seats || 0;
                    const qty = space.finalQty || space.qty?.initialQty || 0;
                    if (qty > 0) {
                        const spaceData = {
                            name: space.fullName || space.name || 'Space',
                            seats,
                            qty
                        };

                        // Categorize by size: XS (2), Small (3-5), Medium (6-8), Large (9+)
                        const targetArray = space.openEnclosed === 'Enclosed' ? meetingRoomsBySize : openCollabBySize;
                        if (seats <= 2) targetArray.xs.push(spaceData);
                        else if (seats <= 5) targetArray.small.push(spaceData);
                        else if (seats <= 8) targetArray.medium.push(spaceData);
                        else targetArray.large.push(spaceData);
                    }
                });
            }
        });
    }

    // Calculate totals per size category for meeting rooms
    const meetingTotals = {
        xs: { rooms: 0, seats: 0 },
        small: { rooms: 0, seats: 0 },
        medium: { rooms: 0, seats: 0 },
        large: { rooms: 0, seats: 0 }
    };
    Object.entries(meetingRoomsBySize).forEach(([size, rooms]) => {
        rooms.forEach(r => {
            meetingTotals[size].rooms += r.qty;
            meetingTotals[size].seats += r.seats * r.qty;
        });
    });

    // Calculate totals per size category for open collab
    const openCollabTotals = {
        xs: { spaces: 0, seats: 0 },
        small: { spaces: 0, seats: 0 },
        medium: { spaces: 0, seats: 0 },
        large: { spaces: 0, seats: 0 }
    };
    Object.entries(openCollabBySize).forEach(([size, spaces]) => {
        spaces.forEach(s => {
            openCollabTotals[size].spaces += s.qty;
            openCollabTotals[size].seats += s.seats * s.qty;
        });
    });

    const totalOpenCollab = openCollabTotals.xs.spaces + openCollabTotals.small.spaces +
                            openCollabTotals.medium.spaces + openCollabTotals.large.spaces;

    return {
        population,
        showUpRate,
        categorySeats,
        meetingRoomsBySize,
        meetingTotals,
        openCollabBySize,
        openCollabTotals,
        totalOpenCollab,
        totalMeetingRooms: meetingTotals.xs.rooms + meetingTotals.small.rooms + meetingTotals.medium.rooms + meetingTotals.large.rooms
    };
}

// Generate the Workpoints Summary section
function generateWorkpointsSummarySection(data) {
    const wpData = extractWorkpointsData(data);

    if (wpData.categories.length === 0) {
        return `
            <div class="workpoints-section">
                <div class="workpoints-header">Workpoints</div>
                <div class="workpoints-description">No workpoint data available for this scenario.</div>
            </div>
        `;
    }

    // Generate category rows
    const categoryRows = wpData.categories.map(cat => {
        const adjustmentText = cat.efficiency === 100 ? 'None' : `${cat.efficiency}%`;
        return `
            <div class="workpoints-row">
                <div class="workpoints-category">${cat.name}</div>
                <div class="workpoints-seats">${cat.seats.toLocaleString()} seats</div>
                <div class="workpoints-arrow">→</div>
                <div class="workpoints-adjustment">${adjustmentText}</div>
                <div class="workpoints-arrow">→</div>
                <div class="workpoints-result">${cat.workpoints.toLocaleString()} workpoints</div>
            </div>
        `;
    }).join('');

    return `
        <div class="workpoints-section">
            <div class="workpoints-header">Workpoints</div>
            <div class="workpoints-description">All the workable seats across the office across space categories (individual, collaboration, focus, etc).</div>

            <div class="workpoints-table">
                <div class="workpoints-table-header">
                    <div class="workpoints-category"></div>
                    <div class="workpoints-seats">Seats</div>
                    <div class="workpoints-arrow"></div>
                    <div class="workpoints-adjustment">Adjustment</div>
                    <div class="workpoints-arrow"></div>
                    <div class="workpoints-result">Workpoints</div>
                </div>
                ${categoryRows}
                <div class="workpoints-row workpoints-total">
                    <div class="workpoints-category">Total</div>
                    <div class="workpoints-seats">${wpData.totalSeats.toLocaleString()}</div>
                    <div class="workpoints-arrow"></div>
                    <div class="workpoints-adjustment"></div>
                    <div class="workpoints-arrow"></div>
                    <div class="workpoints-result">${wpData.totalWorkpoints.toLocaleString()}</div>
                </div>
            </div>
        </div>
    `;
}

// Generate the Workpoint Coverage chart section
function generateWorkpointCoverageSection(data) {
    const wpData = extractWorkpointsData(data);

    if (wpData.categories.length === 0) {
        return '';
    }

    const planningPop = wpData.planningPopulation || 1;
    const totalPop = wpData.totalPopulation || planningPop;
    const showUpRate = wpData.showUpRate || 60;
    const showPlanningLine = showUpRate < 100; // Hide planning line if 100% show up rate

    // Calculate coverage percentages and max for scaling
    const categoriesWithCoverage = wpData.categories.map(cat => ({
        ...cat,
        planningCoverage: Math.round((cat.workpoints / planningPop) * 100),
        totalCoverage: Math.round((cat.workpoints / totalPop) * 100)
    }));

    // Combined totals
    const combinedPlanningCoverage = Math.round((wpData.totalWorkpoints / planningPop) * 100);
    const combinedTotalCoverage = Math.round((wpData.totalWorkpoints / totalPop) * 100);

    // Determine max coverage for chart scaling (use combined as reference, cap at reasonable max)
    const maxCoverage = Math.max(combinedPlanningCoverage, 100);
    const chartMax = Math.ceil(maxCoverage / 50) * 50; // Round up to nearest 50

    // Calculate reference line positions
    const planningLinePos = (100 / chartMax) * 100; // Position at 100% of planning pop
    const totalLinePos = (totalPop / planningPop) * (100 / chartMax) * 100; // Position relative to total pop

    // Generate category bars
    const categoryBars = categoriesWithCoverage.map(cat => {
        const barWidth = (cat.planningCoverage / chartMax) * 100;
        const coverageText = showPlanningLine
            ? `${cat.planningCoverage}% | ${cat.totalCoverage}%`
            : `${cat.totalCoverage}%`;
        return `
            <div class="coverage-bar-row">
                <div class="coverage-bar-label">${cat.name}</div>
                <div class="coverage-bar-container">
                    <div class="coverage-bar" style="width: ${Math.min(barWidth, 100)}%; background-color: ${cat.color};"></div>
                    <span class="coverage-bar-value">${coverageText}</span>
                </div>
            </div>
        `;
    }).join('');

    // Combined bar - build dynamic gradient from actual categories
    const combinedBarWidth = (combinedPlanningCoverage / chartMax) * 100;

    // Build gradient stops based on category proportions
    let gradientStops = [];
    let currentPercent = 0;
    const totalWps = wpData.totalWorkpoints || 1;

    categoriesWithCoverage.forEach(cat => {
        const proportion = (cat.workpoints / totalWps) * 100;
        gradientStops.push(`${cat.color} ${currentPercent}%`);
        currentPercent += proportion;
        gradientStops.push(`${cat.color} ${currentPercent}%`);
    });

    const combinedGradient = gradientStops.length > 0
        ? `linear-gradient(90deg, ${gradientStops.join(', ')})`
        : '#888';

    const subtextContent = showPlanningLine
        ? '% of planning population covered by workpoint category | % of total population covered by workpoint'
        : '% of population covered by workpoint category';
    const combinedCoverageText = showPlanningLine
        ? `${combinedPlanningCoverage}% | ${combinedTotalCoverage}%`
        : `${combinedTotalCoverage}%`;

    return `
        <div class="coverage-section">
            <div class="coverage-header">Workpoint Coverage</div>
            <div class="coverage-subtext">${subtextContent}</div>

            <div class="coverage-chart">
                <div class="coverage-bars-wrapper">
                    ${categoryBars}

                    <div class="coverage-divider"></div>

                    <div class="coverage-bar-row combined">
                        <div class="coverage-bar-label">Combined</div>
                        <div class="coverage-bar-container">
                            <div class="coverage-bar" style="width: ${Math.min(combinedBarWidth, 100)}%; background: ${combinedGradient};"></div>
                            <span class="coverage-bar-value">${combinedCoverageText}</span>
                        </div>
                    </div>

                    <!-- Reference lines positioned relative to bar area -->
                    <div class="coverage-reference-lines">
                        ${showPlanningLine ? `
                        <div class="coverage-reference-line planning" style="left: ${Math.min(planningLinePos, 100)}%;">
                            <div class="reference-line-label">
                                <span>Planning</span>
                                <span>Population</span>
                                <span class="reference-line-value">${planningPop.toLocaleString()}</span>
                            </div>
                        </div>
                        ` : ''}
                        <div class="coverage-reference-line total" style="left: ${Math.min(totalLinePos, 100)}%;">
                            <div class="reference-line-label">
                                <span>Total</span>
                                <span>Population</span>
                                <span class="reference-line-value">${totalPop.toLocaleString()}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// ========================================
// STRESS TEST SECTIONS
// ========================================

// Generate the Individual Work Stress Test section
function generateIndividualWorkStressTestSection(data) {
    const stressData = extractStressTestData(data);

    // Filter categories with seats (exclude Collaboration for individual work)
    const availableCategories = Object.entries(stressData.categorySeats)
        .filter(([name, _]) => name !== 'Collaboration')
        .map(([name, catData]) => ({ name, ...catData }));

    if (availableCategories.length === 0) {
        return `
            <div class="stress-test-section individual-work">
                <div class="stress-test-header">
                    <span class="header-pill individual">Individual Work Stress Test</span>
                </div>
                <div class="stress-test-empty">No individual workpoint data available for this scenario.</div>
            </div>
        `;
    }

    // Default order: Individual, Focus, Specialty, Amenity
    const defaultOrder = ['Individual', 'Focus', 'Specialty', 'Amenity'];
    const orderedCategories = [];
    defaultOrder.forEach(name => {
        const cat = availableCategories.find(c => c.name === name);
        if (cat) orderedCategories.push(cat);
    });
    // Add any categories not in default order
    availableCategories.forEach(cat => {
        if (!orderedCategories.find(c => c.name === cat.name)) {
            orderedCategories.push(cat);
        }
    });

    const totalCapacity = orderedCategories.reduce((sum, c) => sum + c.seats, 0);
    const population = stressData.population;
    const showUpRate = stressData.showUpRate;

    // Generate priority list items (compact layout)
    const priorityItems = orderedCategories.map(cat => `
        <div class="priority-item" data-category="${cat.name}" data-seats="${cat.seats}" data-color="${cat.color}">
            <span class="drag-handle"><i class="bi bi-grip-vertical"></i></span>
            <input type="checkbox" class="category-checkbox" checked>
            <span class="category-dot" style="background: ${cat.color}"></span>
            <span class="category-name">${cat.name}</span>
            <span class="category-seats">${cat.seats.toLocaleString()}</span>
        </div>
    `).join('');

    return `
        <div class="stress-test-section individual-work compact"
             data-population="${population}"
             data-show-up-rate="${showUpRate}"
             data-total-capacity="${totalCapacity}">
            <div class="stress-test-header">
                <span class="header-pill individual">Individual Work Stress Test</span>
                <button class="reset-defaults-btn" type="button">
                    <i class="bi bi-arrow-counterclockwise"></i> Reset
                </button>
            </div>

            <div class="stress-test-controls compact-controls">
                <div class="controls-row">
                    <div class="control-group slider-group">
                        <label class="control-label">
                            Office Show-Up Rate: <span class="attendance-value">${showUpRate}%</span>
                            <span class="attendance-people">→ ${Math.round(population * showUpRate / 100).toLocaleString()} people</span>
                        </label>
                        <div class="slider-row">
                            <span class="slider-label-left">% of population</span>
                            <input type="range" class="form-range attendance-slider"
                                   min="50" max="100" step="5" value="${showUpRate}">
                            <label class="growth-toggle">
                                <input type="checkbox" class="growth-checkbox">
                                Test Growth
                            </label>
                        </div>
                    </div>
                    <div class="control-group priority-group">
                        <label class="control-label">Category Priority <span class="priority-hint">(drag to reorder)</span></label>
                        <div class="category-priority-list compact" id="individualWorkPriorityList">
                            ${priorityItems}
                        </div>
                    </div>
                </div>
            </div>

            <div class="stress-test-chart compact">
                <div class="capacity-bar-container">
                    <div class="capacity-bar" id="individualWorkCapacityBar">
                        <!-- Filled dynamically by JS -->
                    </div>
                    <div class="demand-marker" id="individualWorkDemandMarker">
                        <div class="marker-line"></div>
                        <div class="marker-label">People needing workpoints</div>
                    </div>
                </div>
                <div class="capacity-legend" id="individualWorkLegend">
                    <!-- Filled dynamically by JS -->
                </div>
            </div>

            <div class="stress-test-summary compact" id="individualWorkSummary">
                <!-- Filled dynamically by JS -->
            </div>
        </div>
    `;
}

// Generate the Meeting Demand Stress Test section
function generateMeetingDemandStressTestSection(data) {
    const stressData = extractStressTestData(data);
    const { meetingTotals, openCollabTotals, totalOpenCollab, population, showUpRate, totalMeetingRooms } = stressData;

    if (totalMeetingRooms === 0 && totalOpenCollab === 0) {
        return `
            <div class="stress-test-section meeting-demand">
                <div class="stress-test-header">
                    <span class="header-pill collaboration">Meeting Demand Stress Test</span>
                </div>
                <div class="stress-test-empty">No collaboration space data available for this scenario.</div>
            </div>
        `;
    }

    // Generate hour buttons with default collaboration rates (% of in-office people collaborating)
    const defaultCollabRates = { 9: 20, 10: 30, 11: 35, 12: 15, 13: 25, 14: 35, 15: 30, 16: 20, 17: 10 };
    const peopleInOffice = Math.round(population * showUpRate / 100);
    const hours = ['9am', '10am', '11am', '12pm', '1pm', '2pm', '3pm', '4pm', '5pm'];
    const hourButtons = hours.map((hour, i) => {
        const hourNum = i + 9;
        const collabRate = defaultCollabRates[hourNum];
        const peopleCollaborating = Math.round(peopleInOffice * collabRate / 100);
        return `
            <div class="hour-btn-wrapper">
                <button class="hour-btn ${i === 2 ? 'active' : ''}" data-hour="${hourNum}">${hour}</button>
                <span class="hour-collab-rate">${collabRate}%</span>
                <span class="hour-people-count">${peopleCollaborating} people</span>
            </div>
        `;
    }).join('');

    // Open collab toggle - only shown if there is open collab
    const openCollabToggle = totalOpenCollab > 0 ? `
        <div class="control-group open-collab-toggle-group">
            <label class="open-collab-toggle">
                <input type="checkbox" class="open-collab-checkbox" checked>
                <span class="toggle-label">Include Open Collaboration</span>
                <span class="toggle-count">(${totalOpenCollab} spaces)</span>
            </label>
        </div>
    ` : '';

    // Check if there's any open collab for each size
    const hasOpenCollab = {
        xs: openCollabTotals.xs.spaces > 0,
        small: openCollabTotals.small.spaces > 0,
        medium: openCollabTotals.medium.spaces > 0,
        large: openCollabTotals.large.spaces > 0
    };

    return `
        <div class="stress-test-section meeting-demand"
             data-population="${population}"
             data-show-up-rate="${showUpRate}"
             data-meeting-totals='${JSON.stringify(meetingTotals)}'
             data-open-collab-totals='${JSON.stringify(openCollabTotals)}'
             data-has-open-collab="${totalOpenCollab > 0}">
            <div class="stress-test-header">
                <span class="header-pill collaboration">Meeting Demand Stress Test</span>
                <button class="reset-defaults-btn" type="button">
                    <i class="bi bi-arrow-counterclockwise"></i> Reset
                </button>
            </div>

            <div class="stress-test-controls">
                <div class="control-group">
                    <label class="control-label">
                        Office Show-Up Rate: <span class="attendance-value">${showUpRate}%</span>
                        <span class="attendance-people">→ ${Math.round(population * showUpRate / 100).toLocaleString()} people in office</span>
                    </label>
                    <div class="slider-row">
                        <input type="range" class="form-range attendance-slider"
                               min="50" max="100" step="5" value="${showUpRate}">
                        <label class="growth-toggle">
                            <input type="checkbox" class="growth-checkbox">
                            Test Growth (to 150%)
                        </label>
                    </div>
                </div>

                ${openCollabToggle}

                <div class="control-group hour-selector-group">
                    <div class="hour-selector-header">
                        <label class="control-label">% of In-Office People Collaborating</label>
                        <span class="hour-selector-hint">Select hour to analyze</span>
                    </div>
                    <div class="hour-buttons" id="meetingHourButtons">
                        ${hourButtons}
                    </div>
                    <div class="hour-factors-collapse">
                        <button class="btn btn-outline-secondary btn-sm hour-factors-toggle" type="button" data-bs-toggle="collapse" data-bs-target="#hourFactorsCollapse">
                            <i class="bi bi-chevron-down hour-factors-chevron"></i> Edit hourly rates
                        </button>
                        <div class="collapse" id="hourFactorsCollapse">
                            <div class="hour-rate-presets">
                                <button class="btn btn-secondary btn-sm hour-preset-btn active" data-preset="moderate">Moderate</button>
                                <button class="btn btn-outline-secondary btn-sm hour-preset-btn" data-preset="half">Half</button>
                                <button class="btn btn-outline-secondary btn-sm hour-preset-btn" data-preset="high">High</button>
                                <button class="btn btn-outline-secondary btn-sm hour-preset-btn" data-preset="extreme">Extreme</button>
                                <button class="btn btn-outline-secondary btn-sm hour-preset-btn" data-preset="full">Full</button>
                            </div>
                            <div class="hour-factors-row">
                                <div class="hour-factor-input" data-hour="9">
                                    <label>9am</label>
                                    <div class="input-group">
                                        <input type="number" class="form-control hour-factor" value="20" min="0" max="100">
                                        <span class="input-group-text">%</span>
                                    </div>
                                </div>
                                <div class="hour-factor-input" data-hour="10">
                                    <label>10am</label>
                                    <div class="input-group">
                                        <input type="number" class="form-control hour-factor" value="30" min="0" max="100">
                                        <span class="input-group-text">%</span>
                                    </div>
                                </div>
                                <div class="hour-factor-input" data-hour="11">
                                    <label>11am</label>
                                    <div class="input-group">
                                        <input type="number" class="form-control hour-factor" value="35" min="0" max="100">
                                        <span class="input-group-text">%</span>
                                    </div>
                                </div>
                                <div class="hour-factor-input" data-hour="12">
                                    <label>12pm</label>
                                    <div class="input-group">
                                        <input type="number" class="form-control hour-factor" value="15" min="0" max="100">
                                        <span class="input-group-text">%</span>
                                    </div>
                                </div>
                                <div class="hour-factor-input" data-hour="13">
                                    <label>1pm</label>
                                    <div class="input-group">
                                        <input type="number" class="form-control hour-factor" value="25" min="0" max="100">
                                        <span class="input-group-text">%</span>
                                    </div>
                                </div>
                                <div class="hour-factor-input" data-hour="14">
                                    <label>2pm</label>
                                    <div class="input-group">
                                        <input type="number" class="form-control hour-factor" value="35" min="0" max="100">
                                        <span class="input-group-text">%</span>
                                    </div>
                                </div>
                                <div class="hour-factor-input" data-hour="15">
                                    <label>3pm</label>
                                    <div class="input-group">
                                        <input type="number" class="form-control hour-factor" value="30" min="0" max="100">
                                        <span class="input-group-text">%</span>
                                    </div>
                                </div>
                                <div class="hour-factor-input" data-hour="16">
                                    <label>4pm</label>
                                    <div class="input-group">
                                        <input type="number" class="form-control hour-factor" value="20" min="0" max="100">
                                        <span class="input-group-text">%</span>
                                    </div>
                                </div>
                                <div class="hour-factor-input" data-hour="17">
                                    <label>5pm</label>
                                    <div class="input-group">
                                        <input type="number" class="form-control hour-factor" value="10" min="0" max="100">
                                        <span class="input-group-text">%</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="control-group">
                    <label class="control-label">Meeting Size Distribution <span class="distribution-hint">(must sum to 100%)</span></label>
                    <div class="distribution-row">
                        <div class="distribution-input" data-size="xs">
                            <label>1-on-1 (2)</label>
                            <div class="input-group">
                                <input type="number" class="form-control dist-xs" value="25" min="0" max="100">
                                <span class="input-group-text">%</span>
                            </div>
                            <span class="distribution-indicator"></span>
                        </div>
                        <div class="distribution-input" data-size="small">
                            <label>Small (3-5)</label>
                            <div class="input-group">
                                <input type="number" class="form-control dist-small" value="35" min="0" max="100">
                                <span class="input-group-text">%</span>
                            </div>
                            <span class="distribution-indicator"></span>
                        </div>
                        <div class="distribution-input" data-size="medium">
                            <label>Medium (6-8)</label>
                            <div class="input-group">
                                <input type="number" class="form-control dist-medium" value="30" min="0" max="100">
                                <span class="input-group-text">%</span>
                            </div>
                            <span class="distribution-indicator"></span>
                        </div>
                        <div class="distribution-input" data-size="large">
                            <label>Large (9+)</label>
                            <div class="input-group">
                                <input type="number" class="form-control dist-large" value="10" min="0" max="100">
                                <span class="input-group-text">%</span>
                            </div>
                            <span class="distribution-indicator"></span>
                        </div>
                        <span class="distribution-total">= 100%</span>
                    </div>
                </div>
            </div>

            <div class="stress-test-chart meeting-chart">
                <div class="meeting-chart-legend">
                    <span class="legend-item"><span class="legend-color meeting-room"></span>Meeting Rooms</span>
                    <span class="legend-item open-collab-legend ${totalOpenCollab === 0 ? 'd-none' : ''}"><span class="legend-color open-collab"></span>Open Collab</span>
                    <span class="legend-item"><span class="legend-color demand-overflow"></span>Shortage</span>
                </div>
                <div class="meeting-bars-wrapper">
                    <div class="meeting-y-axis" id="meetingYAxis">
                        <!-- Y-axis labels filled dynamically -->
                    </div>
                    <div class="meeting-bars-container" id="meetingBarsContainer">
                        <div class="meeting-gridlines" id="meetingGridlines">
                            <!-- Gridlines filled dynamically -->
                        </div>
                        <div class="meeting-bar-group" data-size="xs">
                            <div class="bar-label">1-on-1</div>
                            <div class="bar-group-container">
                                <div class="bar-wrapper meeting-room-bar">
                                    <div class="bar-fill"></div>
                                    <div class="bar-overflow"></div>
                                    <div class="supply-line"></div>
                                </div>
                                <div class="bar-wrapper open-collab-bar ${!hasOpenCollab.xs ? 'd-none' : ''}">
                                    <div class="bar-fill"></div>
                                    <div class="supply-line"></div>
                                </div>
                            </div>
                            <div class="bar-stats">
                                <span class="demand-count">0</span> needed / <span class="supply-count">${meetingTotals.xs?.rooms || 0}</span> available
                            </div>
                            <div class="absorption-note"></div>
                        </div>
                        <div class="meeting-bar-group" data-size="small">
                            <div class="bar-label">Small</div>
                            <div class="bar-group-container">
                                <div class="bar-wrapper meeting-room-bar">
                                    <div class="bar-fill"></div>
                                    <div class="bar-overflow"></div>
                                    <div class="supply-line"></div>
                                </div>
                                <div class="bar-wrapper open-collab-bar ${!hasOpenCollab.small ? 'd-none' : ''}">
                                    <div class="bar-fill"></div>
                                    <div class="supply-line"></div>
                                </div>
                            </div>
                            <div class="bar-stats">
                                <span class="demand-count">0</span> needed / <span class="supply-count">${meetingTotals.small?.rooms || 0}</span> available
                            </div>
                            <div class="absorption-note"></div>
                        </div>
                        <div class="meeting-bar-group" data-size="medium">
                            <div class="bar-label">Medium</div>
                            <div class="bar-group-container">
                                <div class="bar-wrapper meeting-room-bar">
                                    <div class="bar-fill"></div>
                                    <div class="bar-overflow"></div>
                                    <div class="supply-line"></div>
                                </div>
                                <div class="bar-wrapper open-collab-bar ${!hasOpenCollab.medium ? 'd-none' : ''}">
                                    <div class="bar-fill"></div>
                                    <div class="supply-line"></div>
                                </div>
                            </div>
                            <div class="bar-stats">
                                <span class="demand-count">0</span> needed / <span class="supply-count">${meetingTotals.medium?.rooms || 0}</span> available
                            </div>
                            <div class="absorption-note"></div>
                        </div>
                        <div class="meeting-bar-group" data-size="large">
                            <div class="bar-label">Large</div>
                            <div class="bar-group-container">
                                <div class="bar-wrapper meeting-room-bar">
                                    <div class="bar-fill"></div>
                                    <div class="bar-overflow"></div>
                                    <div class="supply-line"></div>
                                </div>
                                <div class="bar-wrapper open-collab-bar ${!hasOpenCollab.large ? 'd-none' : ''}">
                                    <div class="bar-fill"></div>
                                    <div class="supply-line"></div>
                                </div>
                            </div>
                            <div class="bar-stats">
                                <span class="demand-count">0</span> needed / <span class="supply-count">${meetingTotals.large?.rooms || 0}</span> available
                            </div>
                            <div class="absorption-note"></div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="stress-test-summary" id="meetingDemandSummary">
                <!-- Filled dynamically by JS -->
            </div>
        </div>
    `;
}

// Initialize modal components after content is loaded
function initializeProgramModalComponents(scenarioData) {
    // Initialize collapse toggle behavior
    const collapseEl = document.getElementById('summaryChartCollapse');
    if (collapseEl) {
        // Handle collapse show
        collapseEl.addEventListener('show.bs.collapse', function() {
            const btn = document.querySelector('.summary-collapse-btn');
            if (btn) {
                btn.querySelector('.collapse-text').textContent = 'Show Less';
                btn.querySelector('.collapse-icon').classList.add('rotated');
            }
            // Adjust program card height
            const container = document.getElementById('programCategoriesContainer');
            if (container) {
                container.classList.add('summary-expanded');
            }
            // Initialize chart on first expand
            initializeSummaryChart(scenarioData);
        });

        // Handle collapse hide
        collapseEl.addEventListener('hide.bs.collapse', function() {
            const btn = document.querySelector('.summary-collapse-btn');
            if (btn) {
                btn.querySelector('.collapse-text').textContent = 'Show More';
                btn.querySelector('.collapse-icon').classList.remove('rotated');
            }
            // Restore program card height
            const container = document.getElementById('programCategoriesContainer');
            if (container) {
                container.classList.remove('summary-expanded');
            }
        });
    }

    // Initialize chart unit dropdown
    const chartUnitSelect = document.getElementById('summaryChartUnitSelect');
    if (chartUnitSelect) {
        chartUnitSelect.addEventListener('change', function() {
            updateSummaryChart(scenarioData, this.value);
        });
    }

    // Initialize category collapse chevron rotation
    initializeCategoryCollapseRotation();

    // Initialize analysis tab components
    initializeAnalysisComponents();
}

// Initialize chevron rotation for category collapse sections
function initializeCategoryCollapseRotation() {
    const categoryHeaders = document.querySelectorAll('.category-header[data-bs-toggle="collapse"]');

    categoryHeaders.forEach(header => {
        const targetId = header.getAttribute('data-bs-target');
        if (!targetId) return;

        const collapseEl = document.querySelector(targetId);
        if (!collapseEl) return;

        // Handle collapse hide (collapsing)
        collapseEl.addEventListener('hide.bs.collapse', function() {
            const icon = header.querySelector('.caret-icon');
            if (icon) {
                icon.style.transform = 'rotate(-90deg)';
            }
        });

        // Handle collapse show (expanding)
        collapseEl.addEventListener('show.bs.collapse', function() {
            const icon = header.querySelector('.caret-icon');
            if (icon) {
                icon.style.transform = 'rotate(0deg)';
            }
        });
    });
}

// Initialize analysis tab components (tooltips and read more button text toggle)
function initializeAnalysisComponents() {
    // Initialize tooltip on ratio indicator (Collaboration section)
    const ratioIndicator = document.querySelector('.ratio-indicator');
    if (ratioIndicator) {
        new bootstrap.Tooltip(ratioIndicator);
    }

    // Initialize tooltip on sharing indicator (Individual seats section)
    const sharingIndicator = document.querySelector('.sharing-indicator');
    if (sharingIndicator) {
        new bootstrap.Tooltip(sharingIndicator);
    }

    // Setup collapse behavior for Collaboration ratio cards
    setupCollapseGroup(
        ['#ratioDetailsLow', '#ratioDetailsModerate', '#ratioDetailsHigh'],
        '.ratio-read-more-btn',
        '.ratio-section'
    );

    // Setup collapse behavior for Desk Sharing cards
    setupCollapseGroup(
        ['#sharingDetailsLow', '#sharingDetailsModerate', '#sharingDetailsHigh'],
        '.sharing-read-more-btn',
        '.sharing-section'
    );

    // Initialize scrollspy for analysis nav
    initializeAnalysisScrollspy();

    // Initialize stress test sections
    initializeIndividualWorkStressTest();
    initializeMeetingDemandStressTest();
}

// Initialize scrollspy functionality for analysis navigation
function initializeAnalysisScrollspy() {
    const analysisContent = document.querySelector('.analysis-content');
    const analysisNav = document.querySelector('.analysis-nav');

    if (!analysisContent || !analysisNav) return;

    // The scrolling container is .analysis-content itself (has overflow-y: auto)
    const scrollContainer = analysisContent;

    const navItems = analysisNav.querySelectorAll('.analysis-nav-item');
    const navSections = analysisNav.querySelectorAll('.analysis-nav-section');

    // Map nav items to their parent sections
    const sectionMap = {
        'individual-seats': 'seating-strategy',
        'collaboration-seats': 'seating-strategy',
        'workpoints': 'seating-strategy',
        'individual-work': 'stress-tests',
        'meeting-demand': 'stress-tests',
        'space-efficiency': 'report-card',
        'focus': 'report-card',
        'collaboration': 'report-card',
        'activity-based': 'report-card',
        'lease-cost': 'financials',
        'fit-outs': 'financials',
        'persona': 'financials'
    };

    // Get the global dot element
    const globalDot = document.getElementById('analysisNavDot');

    // Flag to prevent scroll handler during programmatic scroll
    let isScrollingProgrammatically = false;
    let scrollTimeout = null;

    // Update active state and move orange dot with smooth animation
    function updateActiveState(sectionId) {
        // Remove active from all nav items
        navItems.forEach(item => item.classList.remove('active'));

        // Remove active from all nav sections
        navSections.forEach(section => section.classList.remove('active'));

        // Find the nav item for this section
        const activeNavItem = analysisNav.querySelector(`[data-section="${sectionId}"]`);
        if (!activeNavItem) return;

        // Add active to the nav item
        activeNavItem.classList.add('active');

        // Find and activate the parent section
        const parentSectionName = sectionMap[sectionId];
        if (parentSectionName) {
            const parentSection = analysisNav.querySelector(`[data-nav-section="${parentSectionName}"]`);
            if (parentSection) {
                parentSection.classList.add('active');
            }
        }

        // Position the global dot relative to the entire nav
        if (globalDot) {
            const navRect = analysisNav.getBoundingClientRect();
            const itemRect = activeNavItem.getBoundingClientRect();

            // Calculate dot position relative to the nav container
            const dotTop = itemRect.top - navRect.top + (itemRect.height / 2) - 10; // -10 to center the 20px dot
            globalDot.style.top = `${dotTop}px`;
        }
    }

    // Handle scroll to detect which section is in view
    function handleScroll() {
        // Skip scroll handling during programmatic scroll to prevent dot jumping
        if (isScrollingProgrammatically) return;

        const containerRect = scrollContainer.getBoundingClientRect();
        const middleY = containerRect.top + (containerRect.height / 2);

        // Get all sections
        const sections = analysisContent.querySelectorAll('.analysis-section');
        let activeSection = null;

        sections.forEach(section => {
            const rect = section.getBoundingClientRect();
            // Check if section spans the middle of the container
            if (rect.top <= middleY && rect.bottom >= middleY) {
                activeSection = section.id;
            }
        });

        // If no section at middle, find the closest one
        if (!activeSection && sections.length > 0) {
            let closestSection = null;
            let closestDistance = Infinity;

            sections.forEach(section => {
                const rect = section.getBoundingClientRect();
                const sectionMiddle = rect.top + (rect.height / 2);
                const distance = Math.abs(sectionMiddle - middleY);

                if (distance < closestDistance) {
                    closestDistance = distance;
                    closestSection = section.id;
                }
            });

            activeSection = closestSection;
        }

        if (activeSection) {
            updateActiveState(activeSection);
        }
    }

    // Add scroll listener to the analysis content container
    scrollContainer.addEventListener('scroll', handleScroll);

    // Helper to handle programmatic scroll with click
    function scrollToSection(sectionId) {
        const targetSection = document.getElementById(sectionId);
        if (!targetSection) return;

        // Set flag to prevent scroll handler from interfering
        isScrollingProgrammatically = true;

        // Update active state immediately for responsiveness
        updateActiveState(sectionId);

        // Scroll the section to the top of the modal body
        targetSection.scrollIntoView({ behavior: 'smooth', block: 'start' });

        // Clear the flag after scroll animation completes
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
            isScrollingProgrammatically = false;
        }, 600); // Slightly longer than typical smooth scroll duration
    }

    // Click handler for nav items - scroll section to top
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            scrollToSection(item.dataset.section);
        });
    });

    // Click handler for nav titles - scroll to first item in that section
    navSections.forEach(section => {
        const title = section.querySelector('.analysis-nav-title');
        if (title) {
            title.style.cursor = 'pointer';
            title.addEventListener('click', () => {
                const firstItem = section.querySelector('.analysis-nav-item');
                if (firstItem) {
                    scrollToSection(firstItem.dataset.section);
                }
            });
        }
    });

    // Initialize with the first section active and position the dot
    // Use a small delay to ensure DOM is ready
    setTimeout(() => {
        updateActiveState('individual-seats');
    }, 100);

    // Also re-position dot when Analysis tab becomes visible (handles case where
    // user opens modal to Space Program tab first, then switches to Analysis)
    const analysisTab = document.getElementById('analysis-tab');
    if (analysisTab) {
        analysisTab.addEventListener('shown.bs.tab', () => {
            // Small delay to ensure tab content is fully visible
            setTimeout(() => {
                updateActiveState('individual-seats');
                // Also trigger a scroll check in case they scrolled before
                handleScroll();
            }, 50);
        });
    }

    // Collapsible sidebar functionality
    const collapseBtn = document.getElementById('navCollapseBtn');
    const analysisLayout = document.querySelector('.analysis-layout');

    if (collapseBtn && analysisLayout) {
        collapseBtn.addEventListener('click', () => {
            analysisLayout.classList.toggle('nav-collapsed');

            // Update button title
            if (analysisLayout.classList.contains('nav-collapsed')) {
                collapseBtn.title = 'Expand navigation';
            } else {
                collapseBtn.title = 'Collapse navigation';
                // Reposition dot when expanding
                setTimeout(() => {
                    const activeItem = analysisNav.querySelector('.analysis-nav-item.active');
                    if (activeItem) {
                        updateActiveState(activeItem.dataset.section);
                    }
                }, 300);
            }
        });
    }
}

// ========================================
// STRESS TEST INITIALIZERS
// ========================================

// Initialize the Individual Work Stress Test interactive elements
function initializeIndividualWorkStressTest() {
    const section = document.querySelector('.stress-test-section.individual-work');
    if (!section || section.querySelector('.stress-test-empty')) return;

    const population = parseInt(section.dataset.population) || 0;

    const attendanceSlider = section.querySelector('.attendance-slider');
    const attendanceValue = section.querySelector('.attendance-value');
    const attendancePeople = section.querySelector('.attendance-people');
    const growthCheckbox = section.querySelector('.growth-checkbox');
    const priorityList = section.querySelector('.category-priority-list');
    const resetBtn = section.querySelector('.reset-defaults-btn');

    if (!attendanceSlider || !priorityList) return;

    // Capture the actual initial slider value for reset (in case it differs from data attribute)
    const initialShowUpRate = parseInt(attendanceSlider.value) || parseInt(section.dataset.showUpRate) || 60;

    // Initialize Sortable for priority list (drag to reorder)
    if (typeof Sortable !== 'undefined') {
        new Sortable(priorityList, {
            animation: 150,
            handle: '.drag-handle',
            ghostClass: 'priority-item-ghost',
            onEnd: () => updateIndividualWorkChart()
        });
    }

    // Attendance slider event
    attendanceSlider.addEventListener('input', function() {
        const rate = parseInt(this.value);
        attendanceValue.textContent = rate + '%';
        attendancePeople.textContent = '→ ' + Math.round(population * rate / 100).toLocaleString() + ' people';
        updateIndividualWorkChart();
    });

    // Growth checkbox - extends slider range
    growthCheckbox.addEventListener('change', function() {
        attendanceSlider.max = this.checked ? 150 : 100;
        if (!this.checked && parseInt(attendanceSlider.value) > 100) {
            attendanceSlider.value = 100;
            attendanceValue.textContent = '100%';
            attendancePeople.textContent = '→ ' + population.toLocaleString() + ' people';
        }
        updateIndividualWorkChart();
    });

    // Category checkboxes
    priorityList.querySelectorAll('.category-checkbox').forEach(cb => {
        cb.addEventListener('change', () => updateIndividualWorkChart());
    });

    // Reset button
    resetBtn.addEventListener('click', function() {
        attendanceSlider.value = initialShowUpRate;
        attendanceSlider.max = 100;
        growthCheckbox.checked = false;
        attendanceValue.textContent = initialShowUpRate + '%';
        attendancePeople.textContent = '→ ' + Math.round(population * initialShowUpRate / 100).toLocaleString() + ' people';

        // Reset checkboxes to checked
        priorityList.querySelectorAll('.category-checkbox').forEach(cb => {
            cb.checked = true;
        });

        // Reset order to default (Individual, Focus, Specialty, Amenity)
        const defaultOrder = ['Individual', 'Focus', 'Specialty', 'Amenity'];
        const items = [...priorityList.querySelectorAll('.priority-item')];
        defaultOrder.forEach(name => {
            const item = items.find(i => i.dataset.category === name);
            if (item) priorityList.appendChild(item);
        });
        // Append any remaining items not in default order
        items.forEach(item => {
            if (!defaultOrder.includes(item.dataset.category)) {
                priorityList.appendChild(item);
            }
        });

        updateIndividualWorkChart();
    });

    // Initial render
    updateIndividualWorkChart();
}

// Update the Individual Work chart based on current inputs
function updateIndividualWorkChart() {
    const section = document.querySelector('.stress-test-section.individual-work');
    if (!section || section.querySelector('.stress-test-empty')) return;

    const population = parseInt(section.dataset.population) || 0;
    const attendanceSlider = section.querySelector('.attendance-slider');
    const attendanceValue = section.querySelector('.attendance-value');
    const attendancePeople = section.querySelector('.attendance-people');
    const priorityList = section.querySelector('.category-priority-list');
    const barContainer = document.getElementById('individualWorkCapacityBar');
    const demandMarker = document.getElementById('individualWorkDemandMarker');
    const legend = document.getElementById('individualWorkLegend');
    const summary = document.getElementById('individualWorkSummary');

    if (!attendanceSlider || !barContainer) return;

    const attendanceRate = parseInt(attendanceSlider.value) / 100;
    const peopleNeedingWorkpoints = Math.round(population * attendanceRate);

    // Ensure header shows consistent values with chart
    if (attendanceValue) {
        attendanceValue.textContent = parseInt(attendanceSlider.value) + '%';
    }
    if (attendancePeople) {
        attendancePeople.textContent = '→ ' + peopleNeedingWorkpoints.toLocaleString() + ' people';
    }

    // Get enabled categories in current order
    const enabledCategories = [];
    priorityList.querySelectorAll('.priority-item').forEach(item => {
        const checkbox = item.querySelector('.category-checkbox');
        if (checkbox && checkbox.checked) {
            enabledCategories.push({
                name: item.dataset.category,
                seats: parseInt(item.dataset.seats) || 0,
                color: item.dataset.color || '#888'
            });
        }
    });

    const totalCapacity = enabledCategories.reduce((sum, c) => sum + c.seats, 0);
    const maxValue = Math.max(totalCapacity, peopleNeedingWorkpoints, 1) * 1.1; // 10% padding

    // Build stacked bar
    let barHTML = '';
    let legendHTML = '';
    let primaryCapacity = 0;

    enabledCategories.forEach((cat, i) => {
        const widthPercent = (cat.seats / maxValue) * 100;
        const isPrimary = i === 0;
        const patternClass = isPrimary ? '' : 'hatched';

        barHTML += `
            <div class="capacity-segment ${patternClass}"
                 style="width: ${widthPercent}%; background-color: ${cat.color};"
                 title="${cat.name}: ${cat.seats.toLocaleString()} seats">
                ${widthPercent > 10 ? cat.name : ''}
            </div>
        `;

        if (isPrimary) primaryCapacity = cat.seats;

        legendHTML += `
            <div class="legend-item">
                <span class="legend-dot ${patternClass}" style="background-color: ${cat.color}"></span>
                <span>${cat.name}: ${cat.seats.toLocaleString()}</span>
            </div>
        `;
    });

    barContainer.innerHTML = barHTML;
    legend.innerHTML = legendHTML;

    // Position demand marker
    const markerPosition = Math.min((peopleNeedingWorkpoints / maxValue) * 100, 98);
    demandMarker.style.left = markerPosition + '%';
    demandMarker.querySelector('.marker-label').textContent =
        peopleNeedingWorkpoints.toLocaleString() + ' people needing workpoints';

    // Calculate status
    const surplus = totalCapacity - peopleNeedingWorkpoints;

    // Calculate at what attendance capacity is reached
    const capacityReachedAt = totalCapacity > 0 && population > 0
        ? Math.round((totalCapacity / population) * 100)
        : 100;

    let status, statusClass;
    if (peopleNeedingWorkpoints <= primaryCapacity) {
        status = 'Comfortable Surplus';
        statusClass = 'status-green';
    } else if (peopleNeedingWorkpoints <= totalCapacity) {
        status = 'Using Fallback Spaces';
        statusClass = 'status-yellow';
    } else {
        status = 'Workpoint Shortage';
        statusClass = 'status-red';
    }

    summary.innerHTML = `
        <div class="summary-card ${statusClass}">
            <div class="summary-status">${status}</div>
            <div class="summary-stats">
                <div class="stat">
                    <span class="stat-value">${surplus >= 0 ? '+' : ''}${surplus.toLocaleString()}</span>
                    <span class="stat-label">${surplus >= 0 ? 'Surplus Workpoints' : 'Workpoint Shortage'}</span>
                </div>
                <div class="stat">
                    <span class="stat-value">${capacityReachedAt}%</span>
                    <span class="stat-label">Capacity Reached At</span>
                </div>
            </div>
        </div>
    `;
}

// Initialize the Meeting Demand Stress Test interactive elements
function initializeMeetingDemandStressTest() {
    const section = document.querySelector('.stress-test-section.meeting-demand');
    if (!section || section.querySelector('.stress-test-empty')) return;

    const population = parseInt(section.dataset.population) || 0;
    const meetingTotals = JSON.parse(section.dataset.meetingTotals || '{}');

    const attendanceSlider = section.querySelector('.attendance-slider');
    const attendanceValue = section.querySelector('.attendance-value');
    const attendancePeople = section.querySelector('.attendance-people');
    const growthCheckbox = section.querySelector('.growth-checkbox');
    const distInputs = {
        xs: section.querySelector('.dist-xs'),
        small: section.querySelector('.dist-small'),
        medium: section.querySelector('.dist-medium'),
        large: section.querySelector('.dist-large')
    };
    const distTotal = section.querySelector('.distribution-total');
    const hourButtons = section.querySelectorAll('.hour-btn');
    const resetBtn = section.querySelector('.reset-defaults-btn');

    if (!attendanceSlider) return;

    // Capture the actual initial slider value for reset (in case it differs from data attribute)
    const initialShowUpRate = parseInt(attendanceSlider.value) || parseInt(section.dataset.showUpRate) || 60;

    // Hour button clicks
    hourButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            hourButtons.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            updateMeetingDemandChart();
            updateDistributionIndicators();
        });
    });

    // Attendance slider
    attendanceSlider.addEventListener('input', function() {
        const rate = parseInt(this.value);
        attendanceValue.textContent = rate + '%';
        attendancePeople.textContent = '→ ' + Math.round(population * rate / 100).toLocaleString() + ' people in office';
        updateMeetingDemandChart();
        updateHourButtonColors();
        updateDistributionIndicators();
    });

    // Growth checkbox
    growthCheckbox.addEventListener('change', function() {
        attendanceSlider.max = this.checked ? 150 : 100;
        if (!this.checked && parseInt(attendanceSlider.value) > 100) {
            attendanceSlider.value = 100;
            attendanceValue.textContent = '100%';
            attendancePeople.textContent = '→ ' + population.toLocaleString() + ' people in office';
        }
        updateMeetingDemandChart();
        updateHourButtonColors();
        updateDistributionIndicators();
    });

    // Open collab checkbox
    const openCollabCheckbox = section.querySelector('.open-collab-checkbox');
    if (openCollabCheckbox) {
        openCollabCheckbox.addEventListener('change', function() {
            updateMeetingDemandChart();
            updateHourButtonColors();
        });
    }

    // Distribution inputs - show sum validation, always update chart
    Object.values(distInputs).forEach(input => {
        if (input) {
            input.addEventListener('input', function() {
                const sum = parseInt(distInputs.xs?.value || 0) +
                            parseInt(distInputs.small?.value || 0) +
                            parseInt(distInputs.medium?.value || 0) +
                            parseInt(distInputs.large?.value || 0);
                distTotal.textContent = '= ' + sum + '%';
                distTotal.classList.toggle('invalid', sum !== 100);
                // Always update chart to show real-time changes
                updateMeetingDemandChart();
                updateHourButtonColors();
                updateDistributionIndicators();
            });
        }
    });

    // Hour factor inputs (hourly collaboration rates: % of in-office people in meetings)
    const hourFactorInputs = section.querySelectorAll('.hour-factor');
    const defaultCollabRates = { 9: 20, 10: 30, 11: 35, 12: 15, 13: 25, 14: 35, 15: 30, 16: 20, 17: 10 };

    // Hourly rate presets
    const hourlyPresets = {
        moderate: { 9: 20, 10: 30, 11: 35, 12: 15, 13: 25, 14: 35, 15: 30, 16: 20, 17: 10 },
        half: { 9: 30, 10: 45, 11: 50, 12: 20, 13: 35, 14: 50, 15: 45, 16: 30, 17: 15 },
        high: { 9: 40, 10: 55, 11: 65, 12: 30, 13: 45, 14: 65, 15: 55, 16: 40, 17: 20 },
        extreme: { 9: 50, 10: 70, 11: 80, 12: 40, 13: 55, 14: 80, 15: 70, 16: 50, 17: 25 },
        full: { 9: 100, 10: 100, 11: 100, 12: 100, 13: 100, 14: 100, 15: 100, 16: 100, 17: 100 }
    };

    // Apply a preset to the hourly rate inputs
    function applyHourlyPreset(presetName) {
        const preset = hourlyPresets[presetName];
        if (!preset) return;

        const peopleInOffice = Math.round(population * (parseInt(attendanceSlider.value) || 60) / 100);

        hourFactorInputs.forEach(input => {
            const hour = input.closest('.hour-factor-input').dataset.hour;
            const val = preset[hour] || 25;
            input.value = val;

            // Update the rate and people count labels under the hour button
            const wrapper = section.querySelector(`.hour-btn-wrapper .hour-btn[data-hour="${hour}"]`)
                ?.closest('.hour-btn-wrapper');
            if (wrapper) {
                const rateLabel = wrapper.querySelector('.hour-collab-rate');
                const countLabel = wrapper.querySelector('.hour-people-count');
                const peopleCollaborating = Math.round(peopleInOffice * val / 100);
                if (rateLabel) rateLabel.textContent = val + '%';
                if (countLabel) countLabel.textContent = peopleCollaborating + ' people';
            }
        });

        // Update preset button states
        section.querySelectorAll('.hour-preset-btn').forEach(btn => {
            if (btn.dataset.preset === presetName) {
                btn.classList.remove('btn-outline-secondary');
                btn.classList.add('btn-secondary', 'active');
            } else {
                btn.classList.remove('btn-secondary', 'active');
                btn.classList.add('btn-outline-secondary');
            }
        });

        updateMeetingDemandChart();
        updateHourButtonColors();
        updateDistributionIndicators();
    }

    // Preset button click handlers
    section.querySelectorAll('.hour-preset-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            applyHourlyPreset(this.dataset.preset);
        });
    });

    hourFactorInputs.forEach(input => {
        input.addEventListener('input', function() {
            // Validate: must be 0-100
            let val = parseInt(this.value) || 0;
            if (val < 0) val = 0;
            if (val > 100) val = 100;
            this.value = val;

            // Deselect all preset buttons (user is now using custom values)
            section.querySelectorAll('.hour-preset-btn').forEach(btn => {
                btn.classList.remove('btn-secondary', 'active');
                btn.classList.add('btn-outline-secondary');
            });

            // Update the rate and people count labels under the hour button
            const hour = this.closest('.hour-factor-input').dataset.hour;
            const wrapper = section.querySelector(`.hour-btn-wrapper .hour-btn[data-hour="${hour}"]`)
                ?.closest('.hour-btn-wrapper');
            if (wrapper) {
                const rateLabel = wrapper.querySelector('.hour-collab-rate');
                const countLabel = wrapper.querySelector('.hour-people-count');
                const peopleInOffice = Math.round(population * (parseInt(attendanceSlider.value) || 60) / 100);
                const peopleCollaborating = Math.round(peopleInOffice * val / 100);
                if (rateLabel) rateLabel.textContent = val + '%';
                if (countLabel) countLabel.textContent = peopleCollaborating + ' people';
            }

            updateMeetingDemandChart();
            updateHourButtonColors();
            updateDistributionIndicators();
        });
    });

    // Reset button
    resetBtn.addEventListener('click', function() {
        attendanceSlider.value = initialShowUpRate;
        attendanceSlider.max = 100;
        growthCheckbox.checked = false;
        attendanceValue.textContent = initialShowUpRate + '%';
        attendancePeople.textContent = '→ ' + Math.round(population * initialShowUpRate / 100).toLocaleString() + ' people in office';
        if (distInputs.xs) distInputs.xs.value = 25;
        if (distInputs.small) distInputs.small.value = 35;
        if (distInputs.medium) distInputs.medium.value = 30;
        if (distInputs.large) distInputs.large.value = 10;
        distTotal.textContent = '= 100%';
        distTotal.classList.remove('invalid');

        // Reset hourly collaboration rates to defaults (using applyHourlyPreset to also reset button states)
        applyHourlyPreset('moderate');

        // Reset to 11am selected (peak hour)
        hourButtons.forEach((btn, i) => {
            btn.classList.toggle('active', i === 2);
        });

        // Reset open collab checkbox to checked (if exists)
        const openCollabCheckbox = section.querySelector('.open-collab-checkbox');
        if (openCollabCheckbox) {
            openCollabCheckbox.checked = true;
        }

        updateMeetingDemandChart();
        updateHourButtonColors();
        updateDistributionIndicators();
    });

    // Initial render
    updateMeetingDemandChart();
    updateHourButtonColors();
    updateDistributionIndicators();

    // Chevron rotation for hour factors collapse
    const hourFactorsCollapse = document.getElementById('hourFactorsCollapse');
    if (hourFactorsCollapse) {
        hourFactorsCollapse.addEventListener('show.bs.collapse', function() {
            const chevron = section.querySelector('.hour-factors-chevron');
            if (chevron) chevron.style.transform = 'rotate(180deg)';
        });
        hourFactorsCollapse.addEventListener('hide.bs.collapse', function() {
            const chevron = section.querySelector('.hour-factors-chevron');
            if (chevron) chevron.style.transform = 'rotate(0deg)';
        });
    }
}

// Update the Meeting Demand chart based on current inputs
function updateMeetingDemandChart() {
    const section = document.querySelector('.stress-test-section.meeting-demand');
    if (!section || section.querySelector('.stress-test-empty')) return;

    const population = parseInt(section.dataset.population) || 0;
    const meetingTotals = JSON.parse(section.dataset.meetingTotals || '{}');
    const openCollabTotals = JSON.parse(section.dataset.openCollabTotals || '{}');
    const hasOpenCollabData = section.dataset.hasOpenCollab === 'true';

    // Check if open collab toggle is on
    const openCollabCheckbox = section.querySelector('.open-collab-checkbox');
    const includeOpenCollab = hasOpenCollabData && openCollabCheckbox?.checked;

    // Update legend visibility
    const openCollabLegend = section.querySelector('.open-collab-legend');
    if (openCollabLegend) {
        openCollabLegend.classList.toggle('d-none', !includeOpenCollab);
    }

    const attendanceSlider = section.querySelector('.attendance-slider');
    const attendanceValue = section.querySelector('.attendance-value');
    const attendancePeople = section.querySelector('.attendance-people');
    const attendanceRate = parseInt(attendanceSlider?.value || 60) / 100;
    const peopleInOffice = Math.round(population * attendanceRate);

    // Ensure header shows consistent values
    if (attendanceValue) {
        attendanceValue.textContent = parseInt(attendanceSlider?.value || 60) + '%';
    }
    if (attendancePeople) {
        attendancePeople.textContent = '→ ' + peopleInOffice.toLocaleString() + ' people in office';
    }
    const distribution = {
        xs: parseInt(section.querySelector('.dist-xs')?.value || 25) / 100,
        small: parseInt(section.querySelector('.dist-small')?.value || 35) / 100,
        medium: parseInt(section.querySelector('.dist-medium')?.value || 30) / 100,
        large: parseInt(section.querySelector('.dist-large')?.value || 10) / 100
    };

    const activeHourBtn = section.querySelector('.hour-btn.active');
    const activeHour = parseInt(activeHourBtn?.dataset.hour || 11);

    // Get hourly collaboration rates from UI (direct % of in-office people)
    const hourlyRates = getHourlyCollabRatesFromUI(section);
    const collabRate = (hourlyRates[activeHour] || 25) / 100;

    // High-end meeting sizes by category (xs = 2 person 1-on-1, small = 3-5, medium = 6-8, large = 9+)
    const avgMeetingSize = { xs: 2, small: 5, medium: 8, large: 12 };

    // Calculate people collaborating this hour (direct rate, no multiplier)
    const peopleCollaborating = Math.round(peopleInOffice * collabRate);

    // Calculate base demand and supply per size category
    const baseDemand = {};
    const supplyRooms = {};
    const supplyOpenCollab = {};
    const totalSupply = {};

    ['xs', 'small', 'medium', 'large'].forEach(size => {
        const peopleMeetingThisSize = peopleCollaborating * distribution[size];
        baseDemand[size] = Math.ceil(peopleMeetingThisSize / avgMeetingSize[size]);
        supplyRooms[size] = meetingTotals[size]?.rooms || 0;
        supplyOpenCollab[size] = includeOpenCollab ? (openCollabTotals[size]?.spaces || 0) : 0;
        totalSupply[size] = supplyRooms[size] + supplyOpenCollab[size];
    });

    // Apply upward cascade - unmet demand from smaller sizes flows to larger sizes
    const sizes = ['xs', 'small', 'medium', 'large'];
    const sizeLabels = { xs: '1-on-1', small: 'small', medium: 'medium', large: 'large' };
    const effectiveDemand = { xs: 0, small: 0, medium: 0, large: 0 };
    const effectiveShortage = { xs: 0, small: 0, medium: 0, large: 0 }; // For visual display (effective demand - supply)
    const receivedFrom = { xs: null, small: null, medium: null, large: null }; // Track overflow received from smaller sizes
    let cascadedOverflow = 0;
    let cascadeSourceSize = null; // Which size the overflow came from

    for (let i = 0; i < sizes.length; i++) {
        const size = sizes[i];

        // Track what this size received from smaller sizes (whether absorbed or not)
        if (cascadedOverflow > 0 && cascadeSourceSize) {
            receivedFrom[size] = { from: cascadeSourceSize, count: cascadedOverflow };
        }

        effectiveDemand[size] = baseDemand[size] + cascadedOverflow;

        // Effective shortage: effective demand (including cascade) minus supply
        // This is what gets shown as the red overflow bar
        const totalUnmet = Math.max(0, effectiveDemand[size] - totalSupply[size]);
        effectiveShortage[size] = totalUnmet;

        // Cascade unmet to next larger size
        if (totalUnmet > 0) {
            cascadeSourceSize = size; // This size is the source of the overflow
        }
        cascadedOverflow = totalUnmet;
    }

    // Final unaccommodated demand (after all cascade attempts)
    const finalUnaccommodated = cascadedOverflow;

    // For compatibility with existing code, use effectiveDemand as "demand"
    const demand = effectiveDemand;

    // Find global max for consistent Y-axis scaling
    let globalMax = 1;
    ['xs', 'small', 'medium', 'large'].forEach(size => {
        globalMax = Math.max(globalMax, demand[size], totalSupply[size]);
    });

    // Calculate nice axis max with round number intervals
    // Choose interval: 1, 2, 5, 10, 20, 25, 50, etc.
    let interval = 1;
    if (globalMax > 5) interval = 2;
    if (globalMax > 10) interval = 5;
    if (globalMax > 25) interval = 10;
    if (globalMax > 50) interval = 20;
    if (globalMax > 100) interval = 25;
    if (globalMax > 200) interval = 50;

    const axisMax = Math.ceil(globalMax / interval) * interval;
    const steps = axisMax / interval;

    // Update Y-axis labels and gridlines
    const yAxis = document.getElementById('meetingYAxis');
    const gridlines = document.getElementById('meetingGridlines');

    if (yAxis && gridlines) {
        let yAxisHTML = '';
        let gridlinesHTML = '';

        // Generate labels and gridlines at each interval (including 0)
        for (let i = 0; i <= steps; i++) {
            const value = i * interval;
            const percent = (value / axisMax) * 100;
            yAxisHTML += `<div class="y-axis-label" style="bottom: ${percent}%;">${value}</div>`;
            // Add gridline at every level including 0
            gridlinesHTML += `<div class="gridline" style="bottom: ${percent}%;"></div>`;
        }
        yAxis.innerHTML = yAxisHTML;
        gridlines.innerHTML = gridlinesHTML;
    }

    // Update bars
    const container = document.getElementById('meetingBarsContainer');
    if (!container) return;

    let needsOpenCollab = false; // Track if any size relies on open collab
    let hasShortage = false;
    const shortageDetails = []; // Track which sizes have shortages

    const chartHeightPx = 166; // Fixed chart height in pixels

    ['xs', 'small', 'medium', 'large'].forEach(size => {
        const group = container.querySelector(`[data-size="${size}"]`);
        if (!group) return;

        // Meeting room bar
        const roomBar = group.querySelector('.meeting-room-bar');
        const roomFill = roomBar?.querySelector('.bar-fill');
        const roomOverflow = roomBar?.querySelector('.bar-overflow');

        // Open collab bar
        const collabBar = group.querySelector('.open-collab-bar');
        const collabFill = collabBar?.querySelector('.bar-fill');

        // Show/hide open collab bar
        if (collabBar) {
            const hasCollabForSize = (openCollabTotals[size]?.spaces || 0) > 0;
            collabBar.classList.toggle('d-none', !includeOpenCollab || !hasCollabForSize);
        }

        const demandCount = group.querySelector('.demand-count');
        const supplyCount = group.querySelector('.supply-count');

        // Calculate how much demand is met by rooms vs open collab
        const demandMetByRooms = Math.min(demand[size], supplyRooms[size]);
        const remainingDemand = Math.max(0, demand[size] - supplyRooms[size]);
        const demandMetByCollab = includeOpenCollab ? Math.min(remainingDemand, supplyOpenCollab[size]) : 0;
        const unmetDemand = demand[size] - demandMetByRooms - demandMetByCollab;

        // Bar height represents SUPPLY (scaled to axisMax)
        // Fill height represents DEMAND (as percentage of that bar's supply)
        const roomSupplyHeight = (supplyRooms[size] / axisMax) * 100;
        const collabSupplyHeight = (supplyOpenCollab[size] / axisMax) * 100;

        // Update meeting room bar - height = supply, fill = demand met
        if (roomBar) {
            roomBar.style.height = roomSupplyHeight + '%';
        }
        if (roomFill) {
            // Fill as percentage of this bar's supply (not axisMax)
            const fillPercent = supplyRooms[size] > 0 ? (demandMetByRooms / supplyRooms[size]) * 100 : 0;
            roomFill.style.height = Math.min(fillPercent, 100) + '%';
        }
        if (roomOverflow) {
            // Overflow shows EFFECTIVE shortage (effective demand - supply)
            // This includes both this size's own shortage and any unabsorbed cascade from smaller sizes
            if (effectiveShortage[size] > 0) {
                const overflowHeightPx = (effectiveShortage[size] / axisMax) * chartHeightPx;
                // Ensure minimum visible height of 4px when there's a shortage
                roomOverflow.style.height = Math.max(overflowHeightPx, 4) + 'px';
                roomOverflow.style.bottom = '100%'; // Stack on top of the bar
            } else {
                roomOverflow.style.height = '0px';
            }
        }

        // Update open collab bar - height = supply, fill = demand met by collab
        if (collabBar && includeOpenCollab) {
            collabBar.style.height = collabSupplyHeight + '%';
        }
        if (collabFill && includeOpenCollab) {
            const fillPercent = supplyOpenCollab[size] > 0 ? (demandMetByCollab / supplyOpenCollab[size]) * 100 : 0;
            collabFill.style.height = Math.min(fillPercent, 100) + '%';
        }

        // Update stats - format: "X needed / Y available" - show EFFECTIVE demand (includes absorbed overflow)
        if (demandCount) demandCount.textContent = effectiveDemand[size];
        if (supplyCount) {
            const totalSpaces = supplyRooms[size] + (includeOpenCollab ? supplyOpenCollab[size] : 0);
            if (includeOpenCollab && supplyOpenCollab[size] > 0) {
                supplyCount.textContent = `${totalSpaces} (${supplyRooms[size]}+${supplyOpenCollab[size]})`;
            } else {
                supplyCount.textContent = supplyRooms[size];
            }
        }

        // Update absorption note if this size received overflow from smaller sizes
        const absorptionNote = group.querySelector('.absorption-note');
        if (absorptionNote) {
            if (receivedFrom[size]) {
                const fromLabel = sizeLabels[receivedFrom[size].from];
                // Show as "absorbed" if no shortage remains, otherwise just "from"
                const verb = effectiveShortage[size] === 0 ? 'absorbed from' : 'from';
                absorptionNote.textContent = `+${receivedFrom[size].count} ${verb} ${fromLabel}`;
                absorptionNote.classList.add('visible');
            } else {
                absorptionNote.textContent = '';
                absorptionNote.classList.remove('visible');
            }
        }

        // Toggle bar container styling based on whether open collab bar is shown
        const barContainer = group.querySelector('.bar-group-container');
        if (barContainer) {
            const showingOpenCollab = includeOpenCollab && supplyOpenCollab[size] > 0;
            barContainer.classList.toggle('single-bar', !showingOpenCollab);
        }

        // Track status - use effectiveShortage to show which sizes have unmet demand
        if (effectiveShortage[size] > 0) {
            hasShortage = true;
            const sizeLabelMap = { xs: '1-on-1', small: 'Small', medium: 'Medium', large: 'Large' };
            shortageDetails.push({ size: sizeLabelMap[size], shortage: effectiveShortage[size] });
        }
        if (demandMetByCollab > 0) needsOpenCollab = true;

        // Update group status classes - use effectiveShortage for visual indicator
        group.classList.remove('shortage', 'adequate', 'needs-open-collab');
        if (effectiveShortage[size] > 0) {
            group.classList.add('shortage');
        } else if (demandMetByCollab > 0) {
            group.classList.add('needs-open-collab');
        } else {
            group.classList.add('adequate');
        }
    });

    // Update summary
    const summary = document.getElementById('meetingDemandSummary');
    // Use baseDemand totals for "Spaces Needed" (what each size actually needs)
    const totalBaseDemandSum = baseDemand.xs + baseDemand.small + baseDemand.medium + baseDemand.large;
    const totalRoomsSum = supplyRooms.xs + supplyRooms.small + supplyRooms.medium + supplyRooms.large;
    const totalCollabSum = includeOpenCollab ? (supplyOpenCollab.xs + supplyOpenCollab.small + supplyOpenCollab.medium + supplyOpenCollab.large) : 0;
    const totalSupplySum = totalRoomsSum + totalCollabSum;
    const diff = totalSupplySum - totalBaseDemandSum;

    const hourName = activeHourBtn?.textContent || '11am';

    // Determine status:
    // - Red: finalUnaccommodated > 0 (true shortage even after cascade)
    // - Yellow (with warning): hasShortage but finalUnaccommodated = 0 (some sizes have shortages but larger rooms absorb)
    // - Yellow: relies on open collab
    // - Green: adequate
    let statusClass, statusText;
    if (finalUnaccommodated > 0) {
        statusClass = 'status-red';
        statusText = 'Space Shortage at ' + hourName;
    } else if (hasShortage) {
        // Some sizes have shortages but larger rooms absorbed them
        statusClass = 'status-yellow';
        statusText = 'Absorbed by Larger Rooms at ' + hourName;
    } else if (needsOpenCollab) {
        statusClass = 'status-yellow';
        statusText = 'Adequate with Open Collab at ' + hourName;
    } else {
        statusClass = 'status-green';
        statusText = 'Adequate Capacity at ' + hourName;
    }

    const supplyLabel = includeOpenCollab && totalCollabSum > 0
        ? `${totalRoomsSum} rooms + ${totalCollabSum} open`
        : `${totalRoomsSum} rooms`;

    // Build shortage detail message if there are shortages
    let shortageMessage = '';
    if (shortageDetails.length > 0) {
        const shortageList = shortageDetails.map(d => `${d.size}: -${d.shortage}`).join(', ');
        shortageMessage = `<div class="summary-shortage-detail">${shortageList}</div>`;
    }

    // Calculate surplus by size (unused rooms that don't offset shortages in other sizes)
    const surplusBySize = [];
    ['xs', 'small', 'medium', 'large'].forEach(size => {
        const sizeLabels = { xs: '1-on-1', small: 'Small', medium: 'Medium', large: 'Large' };
        const surplus = totalSupply[size] - demand[size];
        if (surplus > 0) {
            surplusBySize.push({ size: sizeLabels[size], surplus });
        }
    });

    // Third stat: show actual shortage (after cascade) if any, otherwise show surplus
    let thirdStatValue, thirdStatLabel;
    if (finalUnaccommodated > 0) {
        thirdStatValue = `-${finalUnaccommodated}`;
        thirdStatLabel = 'Net Shortage';
    } else if (diff > 0) {
        thirdStatValue = `+${diff}`;
        thirdStatLabel = 'Surplus';
    } else {
        thirdStatValue = '0';
        thirdStatLabel = 'Balanced';
    }

    summary.innerHTML = `
        <div class="summary-card ${statusClass}">
            <div class="summary-status">${statusText}</div>
            ${shortageMessage}
            <div class="summary-stats">
                <div class="stat">
                    <span class="stat-value">${totalBaseDemandSum}</span>
                    <span class="stat-label">Spaces Needed</span>
                </div>
                <div class="stat">
                    <span class="stat-value">${totalSupplySum}</span>
                    <span class="stat-label">${supplyLabel}</span>
                </div>
                <div class="stat">
                    <span class="stat-value">${thirdStatValue}</span>
                    <span class="stat-label">${thirdStatLabel}</span>
                </div>
            </div>
        </div>
    `;
}

// Update distribution indicators showing people and meeting counts for each size
function updateDistributionIndicators() {
    const section = document.querySelector('.stress-test-section.meeting-demand');
    if (!section || section.querySelector('.stress-test-empty')) return;

    const population = parseInt(section.dataset.population) || 0;
    const attendanceRate = parseInt(section.querySelector('.attendance-slider')?.value || 60) / 100;
    const peopleInOffice = Math.round(population * attendanceRate);

    // Get the selected hour's collaboration rate
    const activeHourBtn = section.querySelector('.hour-btn.active');
    const activeHour = parseInt(activeHourBtn?.dataset.hour || 11);
    const hourlyRates = getHourlyCollabRatesFromUI(section);
    const collabRate = (hourlyRates[activeHour] || 25) / 100;
    const peopleCollaborating = Math.round(peopleInOffice * collabRate);

    // High-end meeting sizes by category
    const avgMeetingSize = { xs: 2, small: 5, medium: 8, large: 12 };

    const distribution = {
        xs: parseInt(section.querySelector('.dist-xs')?.value || 25) / 100,
        small: parseInt(section.querySelector('.dist-small')?.value || 35) / 100,
        medium: parseInt(section.querySelector('.dist-medium')?.value || 30) / 100,
        large: parseInt(section.querySelector('.dist-large')?.value || 10) / 100
    };

    // Update each indicator
    ['xs', 'small', 'medium', 'large'].forEach(size => {
        const wrapper = section.querySelector(`.distribution-input[data-size="${size}"]`);
        const indicator = wrapper?.querySelector('.distribution-indicator');
        if (indicator) {
            const people = Math.round(peopleCollaborating * distribution[size]);
            const meetings = Math.ceil(people / avgMeetingSize[size]);
            indicator.textContent = `${people} ppl → ${meetings} mtgs`;
        }
    });
}

// Helper to get hourly collaboration rates from UI (% of in-office people collaborating at each hour)
function getHourlyCollabRatesFromUI(section) {
    // Default rates: % of in-office people in meetings at each hour
    const defaultRates = { 9: 20, 10: 30, 11: 35, 12: 15, 13: 25, 14: 35, 15: 30, 16: 20, 17: 10 };
    const rates = {};

    for (let hour = 9; hour <= 17; hour++) {
        const input = section.querySelector(`.hour-factor-input[data-hour="${hour}"] .hour-factor`);
        if (input) {
            const val = parseInt(input.value);
            rates[hour] = (!isNaN(val) && val >= 0 && val <= 100) ? val : defaultRates[hour];
        } else {
            rates[hour] = defaultRates[hour];
        }
    }

    return rates;
}

// Update hour button colors and people counts based on capacity status
function updateHourButtonColors() {
    const section = document.querySelector('.stress-test-section.meeting-demand');
    if (!section || section.querySelector('.stress-test-empty')) return;

    const population = parseInt(section.dataset.population) || 0;
    const meetingTotals = JSON.parse(section.dataset.meetingTotals || '{}');
    const openCollabTotals = JSON.parse(section.dataset.openCollabTotals || '{}');
    const includeOpenCollab = section.querySelector('.include-open-collab')?.checked || false;
    const attendanceRate = parseInt(section.querySelector('.attendance-slider')?.value || 60) / 100;
    const distribution = {
        xs: parseInt(section.querySelector('.dist-xs')?.value || 25) / 100,
        small: parseInt(section.querySelector('.dist-small')?.value || 35) / 100,
        medium: parseInt(section.querySelector('.dist-medium')?.value || 30) / 100,
        large: parseInt(section.querySelector('.dist-large')?.value || 10) / 100
    };

    const hourlyRates = getHourlyCollabRatesFromUI(section);
    // High-end meeting sizes by category (xs = 2 person 1-on-1, small = 3-5, medium = 6-8, large = 9+)
    const avgMeetingSize = { xs: 2, small: 5, medium: 8, large: 12 };
    const peopleInOffice = Math.round(population * attendanceRate);

    section.querySelectorAll('.hour-btn').forEach(btn => {
        const hour = parseInt(btn.dataset.hour);
        const collabRate = (hourlyRates[hour] || 25) / 100;
        const peopleCollaborating = Math.round(peopleInOffice * collabRate);

        // Update the people count label below this hour button
        const wrapper = btn.closest('.hour-btn-wrapper');
        if (wrapper) {
            const rateLabel = wrapper.querySelector('.hour-collab-rate');
            const countLabel = wrapper.querySelector('.hour-people-count');
            if (rateLabel) rateLabel.textContent = Math.round(collabRate * 100) + '%';
            if (countLabel) countLabel.textContent = peopleCollaborating + ' people';
        }

        // Calculate demand and supply with upward cascade logic
        const sizes = ['xs', 'small', 'medium', 'large'];
        const baseDemand = {};
        const totalAvailable = {};
        let totalUtilization = 0;
        let totalCapacity = 0;

        sizes.forEach(size => {
            const peopleMeetingThisSize = peopleCollaborating * distribution[size];
            baseDemand[size] = Math.ceil(peopleMeetingThisSize / avgMeetingSize[size]);
            const roomsAvailable = meetingTotals[size]?.rooms || 0;
            const openCollabAvailable = includeOpenCollab ? (openCollabTotals[size]?.spaces || 0) : 0;
            totalAvailable[size] = roomsAvailable + openCollabAvailable;
            totalUtilization += baseDemand[size];
            totalCapacity += totalAvailable[size];
        });

        // Apply upward cascade to find true shortage
        let cascadedOverflow = 0;
        let hasOriginalShortage = false;
        for (let i = 0; i < sizes.length; i++) {
            const size = sizes[i];
            const effectiveDemand = baseDemand[size] + cascadedOverflow;
            if (baseDemand[size] > totalAvailable[size]) hasOriginalShortage = true;
            cascadedOverflow = Math.max(0, effectiveDemand - totalAvailable[size]);
        }
        const finalUnaccommodated = cascadedOverflow;

        const utilizationHigh = totalCapacity > 0 && totalUtilization / totalCapacity > 0.8;

        btn.classList.remove('status-green', 'status-yellow', 'status-red');
        if (finalUnaccommodated > 0) {
            // True shortage even after cascade
            btn.classList.add('status-red');
        } else if (hasOriginalShortage || utilizationHigh) {
            // Some sizes had shortages (absorbed by larger) or high utilization
            btn.classList.add('status-yellow');
        } else {
            btn.classList.add('status-green');
        }
    });
}

// Update the peak hours summary message
function updatePeakHoursSummary() {
    const section = document.querySelector('.stress-test-section.meeting-demand');
    if (!section || section.querySelector('.stress-test-empty')) return;

    const peakSummary = document.getElementById('peakHoursSummary');
    if (!peakSummary) return;

    const population = parseInt(section.dataset.population) || 0;
    const meetingTotals = JSON.parse(section.dataset.meetingTotals || '{}');
    const openCollabTotals = JSON.parse(section.dataset.openCollabTotals || '{}');
    const includeOpenCollab = section.querySelector('.include-open-collab')?.checked || false;
    const attendanceRate = parseInt(section.querySelector('.attendance-slider')?.value || 60) / 100;
    const distribution = {
        xs: parseInt(section.querySelector('.dist-xs')?.value || 25) / 100,
        small: parseInt(section.querySelector('.dist-small')?.value || 35) / 100,
        medium: parseInt(section.querySelector('.dist-medium')?.value || 30) / 100,
        large: parseInt(section.querySelector('.dist-large')?.value || 10) / 100
    };

    const hourlyRates = getHourlyCollabRatesFromUI(section);
    const hourNames = {
        9: '9am', 10: '10am', 11: '11am', 12: '12pm', 13: '1pm', 14: '2pm', 15: '3pm', 16: '4pm', 17: '5pm'
    };
    const sizeNames = { xs: '1-on-1', small: 'small', medium: 'medium', large: 'large' };
    // High-end meeting sizes by category (xs = 2 person 1-on-1, small = 3-5, medium = 6-8, large = 9+)
    const avgMeetingSize = { xs: 2, small: 5, medium: 8, large: 12 };

    // Find peak stress hours and max shortage
    const peakHours = [];
    let maxShortage = 0;
    let maxShortageSize = '';
    const peopleInOffice = Math.round(population * attendanceRate);

    Object.entries(hourlyRates).forEach(([hour, rate]) => {
        const collabRate = rate / 100;
        const peopleCollaborating = Math.round(peopleInOffice * collabRate);

        let hourHasShortage = false;
        ['xs', 'small', 'medium', 'large'].forEach(size => {
            const peopleMeetingThisSize = peopleCollaborating * distribution[size];
            const roomsNeeded = Math.ceil(peopleMeetingThisSize / avgMeetingSize[size]);
            const roomsAvailable = meetingTotals[size]?.rooms || 0;
            const openCollabAvailable = includeOpenCollab ? (openCollabTotals[size]?.spaces || 0) : 0;
            const totalAvailable = roomsAvailable + openCollabAvailable;
            const shortage = roomsNeeded - totalAvailable;

            if (shortage > 0) {
                hourHasShortage = true;
                if (shortage > maxShortage) {
                    maxShortage = shortage;
                    maxShortageSize = sizeNames[size];
                }
            }
        });

        if (hourHasShortage) {
            peakHours.push(hourNames[hour]);
        }
    });

    if (peakHours.length === 0) {
        peakSummary.innerHTML = `
            <div class="peak-summary status-green">
                <i class="bi bi-check-circle"></i>
                No room shortages predicted at any hour
            </div>
        `;
    } else {
        peakSummary.innerHTML = `
            <div class="peak-summary status-red">
                <i class="bi bi-exclamation-triangle"></i>
                Peak stress at ${peakHours.join(' and ')} — ${maxShortageSize} room shortage of ${maxShortage}
            </div>
        `;
    }
}

// Helper function to setup collapse behavior for a group of cards
function setupCollapseGroup(collapseIds, buttonSelector, sectionSelector) {
    const collapseElements = collapseIds.map(id => document.querySelector(id)).filter(Boolean);
    const readMoreBtns = document.querySelectorAll(buttonSelector);

    if (collapseElements.length === 0 || readMoreBtns.length === 0) return;

    // Track expanded state for this group
    let isExpanded = false;

    // Function to toggle all cards in this group
    const toggleAllCards = (expand) => {
        collapseElements.forEach(el => {
            const bsCollapse = bootstrap.Collapse.getOrCreateInstance(el, { toggle: false });
            if (expand) {
                bsCollapse.show();
            } else {
                bsCollapse.hide();
            }
        });
    };

    // Add click handler to all read more buttons in this group
    readMoreBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();

            isExpanded = !isExpanded;
            toggleAllCards(isExpanded);

            // Update all button texts in this group
            readMoreBtns.forEach(b => {
                b.textContent = isExpanded ? 'Hide' : 'Read more';
            });

            // Scroll to show expanded content (only when expanding)
            if (isExpanded) {
                setTimeout(() => {
                    const section = document.querySelector(sectionSelector);
                    if (section) {
                        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                }, 350); // Wait for collapse animation
            }
        });
    });
}

// Chart instance storage
let summaryChartInstance = null;

// Initialize the summary horizontal stacked bar chart
function initializeSummaryChart(scenarioData) {
    const ctx = document.getElementById('categorySummaryChart');
    if (!ctx) return;

    // Destroy existing chart if any
    if (summaryChartInstance) {
        summaryChartInstance.destroy();
    }

    const chartData = prepareCategoryChartData(scenarioData, 'usf');

    // Store total for datalabels access
    const total = chartData.total;

    // Create horizontal stacked bar chart with datalabels
    summaryChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: [''],
            datasets: chartData.datasets
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: {
                    stacked: true,
                    display: false
                },
                y: {
                    stacked: true,
                    display: false
                }
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const percentage = total > 0 ? ((context.raw / total) * 100).toFixed(0) : 0;
                            return `${context.dataset.label}: ${context.raw.toLocaleString()} (${percentage}%)`;
                        }
                    }
                },
                datalabels: {
                    color: 'white',
                    font: {
                        weight: 'bold',
                        size: 11
                    },
                    formatter: function(value, context) {
                        const percentage = total > 0 ? ((value / total) * 100).toFixed(0) : 0;
                        // Only show label if segment is large enough (>8%)
                        if (percentage >= 8) {
                            return `${value.toLocaleString()}\n${percentage}%`;
                        }
                        return '';
                    },
                    textAlign: 'center',
                    anchor: 'center',
                    align: 'center'
                }
            }
        },
        plugins: [ChartDataLabels]
    });

    // Build custom legend
    buildChartLegend(chartData);
}

// Prepare chart data from scenario data
function prepareCategoryChartData(scenarioData, unit) {
    const { programHelper, flow, workstations, offices, combinedWorkstations, combinedOffices, openCirculation, enclosedCirculation, lossFactor } = scenarioData;

    const datasets = [];
    let total = 0;

    // Category colors matching the mockup
    const categoryColors = {
        'Individual': '#2aa3cf',
        'Collaboration': '#5cb85c',
        'Focus': '#5bc0de',
        'Support': '#9b59b6',
        'Amenity': '#f0ad4e',
        'Specialty': '#e74c3c'
    };

    // Calculate Individual category totals
    const isHeadcountFlow = flow === "Headcount";
    const workstationEntries = isHeadcountFlow ? (workstations ? Object.values(workstations) : []) : (combinedWorkstations || []);
    const officeEntries = isHeadcountFlow ? (offices ? Object.values(offices) : []) : (combinedOffices || []);

    let individualTotal = 0;
    workstationEntries.forEach(w => {
        const qty = isHeadcountFlow ? w.qty : w.totalQty;
        const size = isHeadcountFlow ? w.size : w.object.size.size;
        if (qty > 0) {
            const nsf = Math.round(size * qty);
            const usf = Math.round(nsf / (1 - (openCirculation || 0) / 100));
            const rsf = Math.round(usf * (1 + (lossFactor || 0) / 100));
            individualTotal += unit === 'nsf' ? nsf : unit === 'usf' ? usf : rsf;
        }
    });
    officeEntries.forEach(o => {
        const qty = isHeadcountFlow ? o.qty : o.totalQty;
        const size = isHeadcountFlow ? o.size : o.object.size.size;
        if (qty > 0) {
            const nsf = Math.round(size * qty);
            const usf = Math.round(nsf / (1 - (enclosedCirculation || 0) / 100));
            const rsf = Math.round(usf * (1 + (lossFactor || 0) / 100));
            individualTotal += unit === 'nsf' ? nsf : unit === 'usf' ? usf : rsf;
        }
    });

    if (individualTotal > 0) {
        datasets.push({
            label: 'Individual',
            data: [Math.round(individualTotal)],
            backgroundColor: categoryColors['Individual']
        });
        total += individualTotal;
    }

    // Calculate other category totals from programHelper
    const categoryOrder = ['Collaboration', 'Focus', 'Support', 'Amenity', 'Specialty'];

    if (programHelper) {
        categoryOrder.forEach(catName => {
            const categoryData = programHelper.find(c => c.categoryName === catName);
            if (categoryData) {
                let categoryTotal = 0;
                const allSpaces = [...(categoryData.noSubcategory || [])];
                if (categoryData.subcategories) {
                    Object.values(categoryData.subcategories).forEach(sub => allSpaces.push(...sub));
                }

                allSpaces.forEach(space => {
                    switch(unit) {
                        case 'nsf':
                            categoryTotal += space.netArea || 0;
                            break;
                        case 'usf':
                            categoryTotal += space.usableArea || 0;
                            break;
                        case 'rsf':
                            categoryTotal += space.rentableArea || 0;
                            break;
                    }
                });

                if (categoryTotal > 0) {
                    datasets.push({
                        label: catName,
                        data: [Math.round(categoryTotal)],
                        backgroundColor: categoryColors[catName] || '#999'
                    });
                    total += categoryTotal;
                }
            }
        });
    }

    return { datasets, total };
}

// Update the summary chart when unit changes
function updateSummaryChart(scenarioData, unit) {
    if (!summaryChartInstance) return;

    const chartData = prepareCategoryChartData(scenarioData, unit);
    const total = chartData.total;

    // Update datasets
    summaryChartInstance.data.datasets = chartData.datasets;

    // Update datalabels formatter with new total
    summaryChartInstance.options.plugins.datalabels.formatter = function(value, context) {
        const percentage = total > 0 ? ((value / total) * 100).toFixed(0) : 0;
        // Only show label if segment is large enough (>8%)
        if (percentage >= 8) {
            return `${value.toLocaleString()}\n${percentage}%`;
        }
        return '';
    };

    summaryChartInstance.update();

    // Update legend
    buildChartLegend(chartData);
}

// Build custom legend below the chart (just category names, values are in bars)
function buildChartLegend(chartData) {
    const legendContainer = document.getElementById('chartLegend');
    if (!legendContainer) return;

    let legendHTML = '';
    chartData.datasets.forEach(dataset => {
        legendHTML += `
            <div class="legend-item">
                <div class="legend-color" style="background-color: ${dataset.backgroundColor}"></div>
                <span>${dataset.label}</span>
            </div>
        `;
    });

    legendContainer.innerHTML = legendHTML;
}

// Initialize nav pill hover animation
function initializeNavPillHover() {
    const navLinks = document.querySelectorAll('.program-nav-pills .nav-link');
    let originalActiveLink = document.querySelector('.program-nav-pills .nav-link.active');

    function updateOriginalActiveLink() {
        originalActiveLink = document.querySelector('.program-nav-pills .nav-link.active');
    }

    navLinks.forEach(link => {
        link.addEventListener('click', function() {
            if (link !== originalActiveLink) {
                if (originalActiveLink) {
                    originalActiveLink.classList.remove('active', 'hover-active');
                }
                link.classList.add('active');
                updateOriginalActiveLink();
            }
        });

        link.addEventListener('mouseenter', function() {
            if (link !== originalActiveLink) {
                link.classList.add('hover-active');
                if (originalActiveLink) {
                    originalActiveLink.classList.add('nav-link-inactive');
                }
            }
        });

        link.addEventListener('mouseleave', function() {
            link.classList.remove('hover-active');
            if (originalActiveLink) {
                originalActiveLink.classList.remove('nav-link-inactive');
            }
        });
    });

    // Update tracking when Bootstrap tab changes
    const tabContainer = document.querySelector('.program-nav-pills');
    if (tabContainer) {
        tabContainer.addEventListener('shown.bs.tab', updateOriginalActiveLink);
    }
}

// UPDATED: True streaming assembly function
async function assembleResponseStreaming(layer1Response, passedDataPoints, observations, nextQuestionObj, componentAnswers, textElement, cursorElement, isFollowUp, specialInputSummary = "", specialInputDetails = null, lastUserResponse = "", submitStartTime = null, answeredQuestionId = null) {
    try {
        console.log("isFollowUp: ", isFollowUp);
        // console.log("specialInputSummary: ", specialInputSummary);

        // Extract questionText and _id from the nextQuestion object
        const nextQuestion = nextQuestionObj?.questionText || nextQuestionObj;
        const nextQuestionId = nextQuestionObj?._id || null;

        const response = await fetchWithTimeout(`/poky/chats/${chatId}/assemble`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                layer1Response,
                passedDataPoints,
                observations,
                nextQuestion,
                nextQuestionId,
                componentAnswers,
                isFollowUp,
                specialInputSummary,
                specialInputDetails,
                lastUserResponse,
                answeredQuestionId
            })
        });

        // Clear acknowledgement text immediately
        textElement.textContent = '';

        // Convert pulsing cursor back to typing cursor for streaming
        cursorElement.innerHTML = '<img src="/visualAssets/pokydoLogo.svg" alt="typing" class="typing-icon" style="width: 18px; height: 18px;">';
        cursorElement.style.display = 'inline';
        cursorElement.style.opacity = '1';

        // Create streaming typewriter instance
        const typewriter = new StreamingTypewriter(textElement, cursorElement, 19);

        // Get the response as a readable stream
        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        // Process the stream in real-time
        let firstChunkReceived = false;
        while (true) {
            const { done, value } = await reader.read();

            if (done) {
                typewriter.complete();
                break;
            }

            // Log time from acknowledgment to first assembly chunk
            if (!firstChunkReceived && submitStartTime) {
                const timeToFirstChunk = ((performance.now() - submitStartTime) / 1000).toFixed(1);
                console.log(`%c ⏱️ Ack to first chunk: ${timeToFirstChunk}s `, 'background: #222; color: #0f0; font-size: 14px; padding: 4px 8px; border-radius: 4px;');
                firstChunkReceived = true;
            }

            // Decode and add chunk to typewriter
            const chunk = decoder.decode(value, { stream: true });
            typewriter.addContent(chunk);
        }
        
    } catch (error) {
        console.error('Error in streaming assembly:', error);
        // Fallback to non-streaming
        await continueAIMessage(textElement, cursorElement, "Sorry, there was an error. Let's continue.", 30);
    }
}



async function processMessage(message) {
    const submitButton = document.getElementById('submitButton');
    const aiSpinner = document.getElementById('aiSpinner');

    try {
        const response = await fetchWithTimeout(`/poky/chats/${chatId}/processMessage`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ message: message })
        });

        const data = await response.json();
        
        console.log("Response from API:", data);

        const aiMessage = JSON.stringify(data);

        // Add the AI response to the chat
        addAIMessage(aiMessage);
        
    } catch (error) {
        console.error('Error processing message:', error);
        addAIMessage("Sorry, there was an error processing your message. Please try again.");
    } finally {
        // Reset button state
        submitButton.disabled = false;
        submitButton.querySelector('i').classList.remove('d-none');
        aiSpinner.classList.add('d-none');
    }
}

// Helper function to add messages
function addUserMessage(text, userInitials = initials) {
    const chatContainer = document.getElementById('chatMessagesContainer');
    const chatSpacer = document.getElementById('chatSpacer');
    
    const messageDiv = document.createElement('div');
    messageDiv.className = 'userMessage';
    messageDiv.innerHTML = `
        <div class="user-avatar">
            <span>${userInitials}</span>
        </div>
        <div class="user-content">
            <p>${text}</p>
        </div>
    `;
    
    // Insert before the spacer
    chatContainer.insertBefore(messageDiv, chatSpacer);
    
    // Smooth scroll to bottom for new messages
    scrollToBottom(true);
}


///////////////////////////

// UPDATE: Modify the existing addAIMessage function to handle cursor transition
function addAIMessage(text, typingSpeed = 22, showPulsingAfter = false, questionId = null) {
    const chatContainer = document.getElementById('chatMessagesContainer');
    const chatSpacer = document.getElementById('chatSpacer');

    // Remove latest-ai-message class from previous AI messages
    const previousLatest = chatContainer.querySelector('.aiMessage.latest-ai-message');
    if (previousLatest) {
        previousLatest.classList.remove('latest-ai-message');
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = 'aiMessage latest-ai-message';
    if (questionId) {
        messageDiv.setAttribute('data-question-id', questionId);
    }
    messageDiv.innerHTML = `
        <div class="ai-content">
            <p><span class="typewriter-text"></span><span class="typewriter-cursor">
                <img src="/visualAssets/pokydoLogo.svg" alt="typing" class="typing-icon">
            </span></p>
        </div>
    `;

    // Insert before the spacer
    chatContainer.insertBefore(messageDiv, chatSpacer);
    
    // Get elements
    const textElement = messageDiv.querySelector('.typewriter-text');
    const cursorElement = messageDiv.querySelector('.typewriter-cursor');
    
    // Add CSS for typing animation if it doesn't exist
    if (!document.querySelector('#typewriter-styles')) {
        const style = document.createElement('style');
        style.id = 'typewriter-styles';
        style.textContent = `
            .typing-icon {
                width: 18px;
                height: 18px;
                margin-left: 2px;
                opacity: 0.7;
                animation: pulse 1.5s ease-in-out infinite;
                vertical-align: baseline;
            }
            
            @keyframes pulse {
                0%, 100% { opacity: 0.7; transform: scale(1); }
                50% { opacity: 1; transform: scale(1.1); }
            }
            
            .typewriter-cursor {
                display: inline;
                position: relative;
                vertical-align: baseline;
            }

            /* NEW: Add pulsing cursor styles */
            .pulsing-cursor {
                display: inline-block;
                margin-left: 4px;
                opacity: 1;
                animation: waiting-pulse 1.2s ease-in-out infinite;
            }
            
            @keyframes waiting-pulse {
                0%, 100% { 
                    opacity: 0.8; 
                    transform: scale(1); 
                }
                50% { 
                    opacity: 1; 
                    transform: scale(1.15); 
                }
            }
        `;
        document.head.appendChild(style);
    }
    
    // Parse HTML and create typing sequence
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = text;
    
    // Extract text and HTML structure for typing
    const typingSequence = parseHTMLForTyping(tempDiv);
    
    let currentIndex = 0;
    
    function typeNextItem() {
        if (currentIndex < typingSequence.length) {
            const item = typingSequence[currentIndex];
            
            if (item.type === 'text') {
                // Type character by character
                typeTextCharacter(item.content, 0, item.wrapper);
            } else if (item.type === 'html') {
                // Insert HTML element instantly
                textElement.appendChild(item.element);
                currentIndex++;
                scrollToBottom(true);
                setTimeout(typeNextItem, typingSpeed);
            }
        } else {
            // Typing complete - add feedback buttons
            const aiContent = messageDiv.querySelector('.ai-content');
            if (aiContent && !aiContent.querySelector('.feedback-buttons')) {
                const feedbackDiv = document.createElement('div');
                feedbackDiv.className = 'feedback-buttons';
                feedbackDiv.innerHTML = `
                    <i class="bi bi-hand-thumbs-up feedback-icon" data-feedback-type="positive" title="Good response"></i>
                    <i class="bi bi-hand-thumbs-down feedback-icon" data-feedback-type="negative" title="Bad response"></i>
                `;
                aiContent.appendChild(feedbackDiv);

                // Add feedback button listeners
                attachFeedbackListeners(messageDiv, text);
            }

            // UPDATED: Handle cursor based on showPulsingAfter parameter
            if (showPulsingAfter) {
                // Replace typing cursor with pulsing cursor
                cursorElement.innerHTML = '<img src="/visualAssets/pokydoLogo.svg" alt="processing" class="pulsing-cursor" style="width: 16px; height: 16px;">';
            } else {
                // Hide cursor when done (original behavior)
                cursorElement.style.transition = 'opacity 0.3s ease';
                cursorElement.style.opacity = '0';
                setTimeout(() => {
                    cursorElement.style.display = 'none';
                }, 300);
            }
        }
    }
    
    function typeTextCharacter(text, charIndex, wrapper = null) {
        if (charIndex < text.length) {
            const char = text[charIndex];
            
            if (wrapper && charIndex === 0) {
                // Create wrapper element for styled text (like <strong>)
                const styledElement = wrapper.cloneNode(true);
                styledElement.textContent = char;
                textElement.appendChild(styledElement);
            } else if (wrapper) {
                // Add to existing styled element
                const lastElement = textElement.lastElementChild;
                if (lastElement && lastElement.tagName === wrapper.tagName) {
                    lastElement.textContent += char;
                }
            } else {
                // Add plain text - find last text node or create new one
                let targetNode = null;
                
                // Check if last child is a text node we can append to
                const lastChild = textElement.lastChild;
                if (lastChild && lastChild.nodeType === Node.TEXT_NODE) {
                    targetNode = lastChild;
                } else {
                    // Create new text node
                    targetNode = document.createTextNode('');
                    textElement.appendChild(targetNode);
                }
                
                targetNode.textContent += char;
            }
            
            scrollToBottom(true);
            
            // Calculate delay (pause longer on punctuation)
            let delay = typingSpeed;
            if (/[.!?;,:]/.test(char)) {
                delay = typingSpeed * 3;
            }
            
            setTimeout(() => typeTextCharacter(text, charIndex + 1, wrapper), delay);
        } else {
            // Move to next item in sequence
            currentIndex++;
            setTimeout(typeNextItem, typingSpeed);
        }
    }
    
    // Start typing
    typeNextItem();
    
    // UPDATED: Return promise that resolves with message elements
    return new Promise(resolve => {
        function checkComplete() {
            if (currentIndex >= typingSequence.length) {
                resolve({
                    messageDiv,
                    textElement,
                    cursorElement
                });
            } else {
                setTimeout(checkComplete, 10);
            }
        }
        checkComplete();
    });
}

function parseHTMLForTyping(element) {
    const sequence = [];
    
    function processNode(node) {
        if (node.nodeType === Node.TEXT_NODE) {
            const text = node.textContent;
            if (text.length > 0) { // Include all text, even whitespace
                sequence.push({
                    type: 'text',
                    content: text
                });
            }
        } else if (node.nodeType === Node.ELEMENT_NODE) {
            // Handle different HTML elements
            const tagName = node.tagName.toLowerCase();
            
            if (tagName === 'br') {
                sequence.push({
                    type: 'html',
                    element: document.createElement('br')
                });
            } else {
                // For other elements like <strong>, <em>, etc.
                const newElement = document.createElement(tagName);
                
                // Copy attributes
                for (let attr of node.attributes) {
                    newElement.setAttribute(attr.name, attr.value);
                }
                
                // Process children and get text content
                let textContent = '';
                for (let child of node.childNodes) {
                    if (child.nodeType === Node.TEXT_NODE) {
                        textContent += child.textContent;
                    }
                }
                
                if (textContent.length > 0) {
                    sequence.push({
                        type: 'text',
                        content: textContent,
                        wrapper: newElement
                    });
                } else {
                    // Process children recursively for nested elements
                    for (let child of node.childNodes) {
                        processNode(child);
                    }
                }
            }
        }
    }
    
    for (let child of element.childNodes) {
        processNode(child);
    }
    
    return sequence;
}

// Advanced version with more options
function addAIMessageAdvanced(text, options = {}) {
    const {
        typingSpeed = 25,
        iconPath = '/assets/your-logo.svg', // or .ico
        iconSize = '12px',
        pauseOnPunctuation = true,
        punctuationMultiplier = 3
    } = options;
    
    const chatContainer = document.getElementById('chatMessagesContainer');
    const chatSpacer = document.getElementById('chatSpacer');
    
    const messageDiv = document.createElement('div');
    messageDiv.className = 'aiMessage';
    messageDiv.innerHTML = `
        <div class="ai-content">
            <p><span class="typewriter-text"></span><span class="typewriter-cursor">
                <img src="${iconPath}" alt="typing" class="typing-icon" style="width: ${iconSize}; height: ${iconSize};">
            </span></p>
        </div>
    `;
    
    // Insert before the spacer
    chatContainer.insertBefore(messageDiv, chatSpacer);
    
    // Get elements
    const textElement = messageDiv.querySelector('.typewriter-text');
    const cursorElement = messageDiv.querySelector('.typewriter-cursor');
    
    // Enhanced CSS
    if (!document.querySelector('#advanced-typewriter-styles')) {
        const style = document.createElement('style');
        style.id = 'advanced-typewriter-styles';
        style.textContent = `
            .typing-icon {
                opacity: 0.8;
                animation: typing-pulse 1.2s ease-in-out infinite;
                vertical-align: baseline;
                filter: drop-shadow(0 0 2px rgba(0,0,0,0.1));
            }
            
            @keyframes typing-pulse {
                0%, 100% { 
                    opacity: 0.6; 
                    transform: scale(1) rotate(0deg); 
                }
                25% { 
                    opacity: 0.9; 
                    transform: scale(1.05) rotate(-1deg); 
                }
                75% { 
                    opacity: 0.9; 
                    transform: scale(1.05) rotate(1deg); 
                }
            }
            
            .typewriter-cursor {
                display: inline-block;
                margin-left: 1px;
            }
        `;
        document.head.appendChild(style);
    }
    
    // Use the same HTML parsing logic as the basic version
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = text;
    const typingSequence = parseHTMLForTyping(tempDiv);
    
    let currentIndex = 0;
    
    function typeNextItem() {
        if (currentIndex < typingSequence.length) {
            const item = typingSequence[currentIndex];
            
            if (item.type === 'text') {
                typeTextCharacter(item.content, 0, item.wrapper);
            } else if (item.type === 'html') {
                textElement.appendChild(item.element);
                currentIndex++;
                scrollToBottom(true);
                setTimeout(typeNextItem, typingSpeed);
            }
        } else {
            // Fade out the cursor
            cursorElement.style.transition = 'opacity 0.3s ease';
            cursorElement.style.opacity = '0';
            setTimeout(() => {
                cursorElement.style.display = 'none';
            }, 300);
        }
    }
    
    function typeTextCharacter(text, charIndex, wrapper = null) {
        if (charIndex < text.length) {
            const char = text[charIndex];
            
            if (wrapper && charIndex === 0) {
                // Create wrapper element for styled text
                const styledElement = wrapper.cloneNode(false);
                styledElement.textContent = char;
                textElement.appendChild(styledElement);
            } else if (wrapper) {
                // Add to existing styled element
                const lastElement = textElement.lastElementChild;
                if (lastElement && lastElement.tagName === wrapper.tagName) {
                    lastElement.textContent += char;
                }
            } else {
                // Add plain text
                const walker = document.createTreeWalker(
                    textElement,
                    NodeFilter.SHOW_TEXT,
                    null,
                    false
                );
                
                let lastTextNode;
                while (walker.nextNode()) {
                    lastTextNode = walker.currentNode;
                }
                
                if (lastTextNode && !lastTextNode.parentElement.tagName) {
                    lastTextNode.textContent += char;
                } else {
                    const textNode = document.createTextNode(char);
                    textElement.appendChild(textNode);
                }
            }
            
            scrollToBottom(true);
            
            let delay = typingSpeed;
            if (pauseOnPunctuation && /[.!?;,:]/.test(char)) {
                delay = typingSpeed * punctuationMultiplier;
            }
            
            setTimeout(() => typeTextCharacter(text, charIndex + 1, wrapper), delay);
        } else {
            currentIndex++;
            setTimeout(typeNextItem, typingSpeed);
        }
    }
    
    typeNextItem();
    
    return new Promise(resolve => {
        function checkComplete() {
            if (currentIndex >= typingSequence.length) {
                resolve();
            } else {
                setTimeout(checkComplete, 10);
            }
        }
        checkComplete();
    });
}

// NEW: Function to remove pulsing cursor
function stopPulsingCursor(cursorElement) {
    if (cursorElement) {
        cursorElement.style.transition = 'opacity 0.3s ease';
        cursorElement.style.opacity = '0';
        setTimeout(() => {
            cursorElement.style.display = 'none';
        }, 300);
    }
}   

// NEW: Function to continue typing in an existing AI message
function continueAIMessage(textElement, cursorElement, additionalText, typingSpeed = 22) {
    // First, hide the pulsing cursor
    stopPulsingCursor(cursorElement);
    
    // Add a space before the additional text
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = ' ' + additionalText;
    
    // Extract text and HTML structure for typing
    const typingSequence = parseHTMLForTyping(tempDiv);
    
    let currentIndex = 0;
    
    function typeNextItem() {
        if (currentIndex < typingSequence.length) {
            const item = typingSequence[currentIndex];
            
            if (item.type === 'text') {
                typeTextCharacter(item.content, 0, item.wrapper);
            } else if (item.type === 'html') {
                textElement.appendChild(item.element);
                currentIndex++;
                scrollToBottom(true);
                setTimeout(typeNextItem, typingSpeed);
            }
        }
    }
    
    function typeTextCharacter(text, charIndex, wrapper = null) {
        if (charIndex < text.length) {
            const char = text[charIndex];
            
            if (wrapper && charIndex === 0) {
                const styledElement = wrapper.cloneNode(true);
                styledElement.textContent = char;
                textElement.appendChild(styledElement);
            } else if (wrapper) {
                const lastElement = textElement.lastElementChild;
                if (lastElement && lastElement.tagName === wrapper.tagName) {
                    lastElement.textContent += char;
                }
            } else {
                let targetNode = null;
                const lastChild = textElement.lastChild;
                if (lastChild && lastChild.nodeType === Node.TEXT_NODE) {
                    targetNode = lastChild;
                } else {
                    targetNode = document.createTextNode('');
                    textElement.appendChild(targetNode);
                }
                targetNode.textContent += char;
            }
            
            scrollToBottom(true);
            
            let delay = typingSpeed;
            if (/[.!?;,:]/.test(char)) {
                delay = typingSpeed * 3;
            }
            
            setTimeout(() => typeTextCharacter(text, charIndex + 1, wrapper), delay);
        } else {
            currentIndex++;
            setTimeout(typeNextItem, typingSpeed);
        }
    }
    
    // Start typing the continuation after a brief delay
    setTimeout(typeNextItem, 100);
    
    return new Promise(resolve => {
        function checkComplete() {
            if (currentIndex >= typingSequence.length) {
                resolve();
            } else {
                setTimeout(checkComplete, 10);
            }
        }
        checkComplete();
    });
}

async function summarizeLastQuestion(observations) {
    console.time('Summarizing Question');
    const response = await fetchWithTimeout(`/poky/chats/${chatId}/summarizeLastQuestion`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            observations: observations || []
        })
    });

    console.timeEnd('Summarizing Question');

    const data = await response.json();

    return data
}

// Updating Sidebar
function updateSidebar(shortQuestionText, whyWeAsk, summary, implications, observations, questionId = null) {
    // Remove "No questions answered yet" message if it exists
    if (document.getElementById("noQuestionsAnsweredYet")) {
        document.getElementById("noQuestionsAnsweredYet").remove();
    }

    const container = document.getElementById('questionHistory');
    if (!container) return;

    // Generate a unique ID for this item
    const uniqueId = 'q_' + Date.now() + '_' + Math.floor(Math.random() * 10000);

    // Collapse IDs
    const whyWeAskId = `whyWeAsk_${uniqueId}`;
    const observationsId = `observations_${uniqueId}`;
    const implicationsId = `implications_${uniqueId}`;

    // Create the item
    const item = document.createElement('a');
    item.href = "#";
    item.className = "list-group-item list-group-item-action py-3 lh-sm";
    if (questionId) {
        item.setAttribute('data-question-id', questionId);
    }
    
    // Start with hidden/scaled down state for animation
    item.style.opacity = '0';
    item.style.transform = 'translateY(-10px) scale(0.95)';
    item.style.transition = 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)';
    
    item.innerHTML = `
        <div class="d-flex w-100 align-items-center justify-content-between">
            <strong class="mb-1">${shortQuestionText}</strong>
        </div>
        <div class="col-12 mb-1 small">${summary}</div>
        <button class="badge text-bg-light border-0" data-bs-toggle="collapse" data-bs-target="#${whyWeAskId}" aria-expanded="false" aria-controls="${whyWeAskId}">Why We Ask</button>
        <button class="badge text-bg-light border-0" data-bs-toggle="collapse" data-bs-target="#${implicationsId}" aria-expanded="false" aria-controls="${implicationsId}">Implications</button>
        <button class="badge text-bg-light border-0" data-bs-toggle="collapse" data-bs-target="#${observationsId}" aria-expanded="false" aria-controls="${observationsId}">Observations</button>
        ${questionId ? `
        <button class="go-back-btn btn btn-link p-0 ms-1"
                data-question-id="${questionId}"
                data-bs-toggle="tooltip"
                data-bs-placement="top"
                title="Go back to this question">
            <i class="bi bi-arrow-counterclockwise"></i>
        </button>
        ` : ''}

        <div class="collapse halfP mt-2" id="${whyWeAskId}">
            <div class="fw-semibold">Why We Ask</div>
            ${whyWeAsk}
        </div>
        <div class="collapse halfP mt-2" id="${implicationsId}">
            <div class="fw-semibold">Implications</div>
            ${implications}
        </div>
        <div class="collapse halfP mt-2" id="${observationsId}">
            <div class="fw-semibold">Observations</div>
            ${observations}
        </div>

    `;

    // Add to container
    container.appendChild(item);

    // Initialize go-back button for this item if it exists
    const goBackBtn = item.querySelector('.go-back-btn');
    if (goBackBtn) {
        initializeGoBackButton(goBackBtn);
    }

    // Trigger slide-in animation
    requestAnimationFrame(() => {
        item.style.opacity = '1';
        item.style.transform = 'translateY(0) scale(1)';
    });

    // Add temporary highlight effect
    setTimeout(() => {
        // Add a subtle highlight class
        item.classList.add('newly-added');
        
        // Create CSS for the highlight if it doesn't exist
        if (!document.getElementById('sidebar-highlight-styles')) {
            const style = document.createElement('style');
            style.id = 'sidebar-highlight-styles';
            style.textContent = `
                .newly-added {
                    background: linear-gradient(90deg, transparent, rgba(13, 110, 253, 0.1), transparent) !important;
                    animation: highlight-pulse 2s ease-out;
                }
                
                @keyframes highlight-pulse {
                    0% { background-color: rgba(13, 110, 253, 0.2); }
                    100% { background-color: transparent; }
                }
            `;
            document.head.appendChild(style);
        }
        
        // Remove highlight after animation
        setTimeout(() => {
            item.classList.remove('newly-added');
        }, 2000);
    }, 100);

    // Auto-scroll to the new item smoothly
    setTimeout(() => {
        item.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'nearest',
            inline: 'nearest'
        });
    }, 200);
}

// Event delegation for toggle clicks (icon rotation)
  document.addEventListener("click", (e) => {
    if (e.target.closest(".toggles")) {
      const toggle = e.target.closest(".toggles");
      rotateIcon(toggle);
    }
  });

  function rotateIcon(element) {
    const icon = element.querySelector("i");
    if (icon) {
      icon.classList.toggle('rotated-90');
    }
  }

// Feedback functionality
function attachFeedbackListeners(messageDiv, messageText) {
    const feedbackIcons = messageDiv.querySelectorAll('.feedback-icon');

    feedbackIcons.forEach(icon => {
        icon.addEventListener('click', function(e) {
            e.stopPropagation();
            const feedbackType = this.getAttribute('data-feedback-type');

            // Store feedback data in modal
            document.getElementById('feedbackType').value = feedbackType;
            document.getElementById('feedbackMessage').value = messageText;

            // Reset form
            document.getElementById('feedbackText').value = '';
            document.getElementById('allowFullChatAccess').checked = false;

            // Show modal
            const feedbackModal = new bootstrap.Modal(document.getElementById('feedbackModal'));
            feedbackModal.show();
        });
    });
}

// Submit feedback handler
document.getElementById('submitFeedback').addEventListener('click', async function() {
    const submitButton = this;

    // Disable button to prevent double-clicks
    submitButton.disabled = true;
    const originalText = submitButton.textContent;
    submitButton.textContent = 'Submitting...';

    const feedbackType = document.getElementById('feedbackType').value;
    const aiMessage = document.getElementById('feedbackMessage').value;
    const feedbackText = document.getElementById('feedbackText').value;
    const allowFullChatAccess = document.getElementById('allowFullChatAccess').checked;

    // Close modal immediately
    const feedbackModal = bootstrap.Modal.getInstance(document.getElementById('feedbackModal'));
    feedbackModal.hide();

    try {
        const response = await axios.post(`/poky/chats/${chatId}/feedback`, {
            feedbackType,
            aiMessage,
            feedbackText,
            allowFullChatAccess
        });

        if (response.data.success) {
            // Show success message using showAlert
            if (typeof showAlert === 'function') {
                showAlert(response.data.message || 'Thank you for your feedback!', 'success');
            }
        }
    } catch (error) {
        console.error('Error submitting feedback:', error);
        // Show error message using showAlert
        if (typeof showAlert === 'function') {
            showAlert('Failed to submit feedback. Please try again.', 'danger');
        }
    } finally {
        // Re-enable button and restore text
        submitButton.disabled = false;
        submitButton.textContent = originalText;
    }
});

// ==================== SOURCE PILLS FUNCTIONALITY ====================

/**
 * Append source pills to an AI message showing which knowledge definitions were used
 * @param {Array} componentAnswers - Array of component answers with sourceItems
 * @param {HTMLElement} messageDiv - The AI message container div
 */
function appendSourcePills(componentAnswers, messageDiv) {
    // Only process definitionRequest components that have sourceItems
    const definitionSources = componentAnswers
        .filter(ca => ca.type === 'definitionRequest' && ca.sourceItems?.length > 0)
        .flatMap(ca => ca.sourceItems);

    if (definitionSources.length === 0) return;

    // Deduplicate by _id
    const uniqueSources = [...new Map(definitionSources.map(s => [s._id.toString(), s])).values()];

    const aiContent = messageDiv.querySelector('.ai-content');
    if (!aiContent) return;

    // Create pills container
    const pillsContainer = document.createElement('div');
    pillsContainer.className = 'source-pills-container';

    // Create each pill
    uniqueSources.forEach(source => {
        const pill = document.createElement('button');
        pill.className = 'source-pill';
        pill.setAttribute('data-knowledge-id', source._id);
        pill.textContent = source.conceptName || source.title;
        pill.addEventListener('click', () => openKnowledgeModal(source._id));
        pillsContainer.appendChild(pill);
    });

    // Insert BEFORE feedback buttons (if they exist)
    const feedbackButtons = aiContent.querySelector('.feedback-buttons');
    if (feedbackButtons) {
        aiContent.insertBefore(pillsContainer, feedbackButtons);
    } else {
        aiContent.appendChild(pillsContainer);
    }
}

/**
 * Open modal showing knowledge item content
 * @param {string} knowledgeId - The knowledge item's MongoDB ObjectId
 */
async function openKnowledgeModal(knowledgeId) {
    const modal = new bootstrap.Modal(document.getElementById('knowledgeModal'));
    const modalBody = document.getElementById('knowledgeModalBody');
    const modalTitle = document.getElementById('knowledgeModalLabel');

    // Show loading state
    modalTitle.textContent = 'Loading...';
    modalBody.innerHTML = `
        <div class="d-flex justify-content-center align-items-center" style="height: 150px;">
            <div class="spinner-border text-primary" role="status">
                <span class="visually-hidden">Loading...</span>
            </div>
        </div>
    `;
    modal.show();

    try {
        const response = await fetch(`/api/knowledge/${knowledgeId}`);
        if (!response.ok) throw new Error('Failed to fetch knowledge item');

        const item = await response.json();

        // Update modal with content
        modalTitle.textContent = item.conceptName || item.title;
        modalBody.innerHTML = `
            <p class="text-muted mb-3">${item.summary}</p>
            <div class="knowledge-content">${item.detailedContent || ''}</div>
        `;
    } catch (error) {
        console.error('Error loading knowledge item:', error);
        modalBody.innerHTML = `
            <div class="alert alert-danger" role="alert">
                <i class="bi bi-exclamation-triangle me-2"></i>Failed to load content.
            </div>
        `;
    }
}

// ==================== EXCEL FILE UPLOAD FUNCTIONALITY ====================

// Get elements
const uploadFileButton = document.getElementById('uploadFileButton');
const excelFileInput = document.getElementById('excelFileInput');
const excelDropOverlay = document.getElementById('excelDropOverlay');
const excelFileBadge = document.getElementById('excelFileBadge');
const excelFileName = document.getElementById('excelFileName');
const removeExcelButton = document.querySelector('.remove-excel');

let dragCounter = 0; // Track drag enter/leave events to prevent flicker
let hasExcelAttached = false; // Tracks if user has excel file ready to submit

// Upload file button click handler
uploadFileButton.addEventListener('click', () => {
    excelFileInput.click();
});

// File input change handler (when user selects file via browse)
excelFileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (file) {
        await uploadExcelFile(file);
    }
});

// Drag and drop handlers
document.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragCounter++;

    // Check if dragging an Excel file
    if (e.dataTransfer.types.includes('Files')) {
        excelDropOverlay.classList.remove('d-none');
    }
});

document.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragCounter--;

    if (dragCounter === 0) {
        excelDropOverlay.classList.add('d-none');
    }
});

document.addEventListener('dragover', (e) => {
    e.preventDefault();
});

document.addEventListener('drop', async (e) => {
    e.preventDefault();
    dragCounter = 0;
    excelDropOverlay.classList.add('d-none');

    const files = e.dataTransfer.files;
    if (files.length > 0) {
        // Take only the first file
        const file = files[0];
        await uploadExcelFile(file);
    }
});

// Upload Excel file function
async function uploadExcelFile(file) {
    // Validate file extension
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
        if (typeof showAlert === 'function') {
            showAlert('Only .xlsx files are allowed', 'danger');
        }
        excelFileInput.value = ''; // Clear input
        return;
    }

    // Create FormData
    const formData = new FormData();
    formData.append('excelFile', file);

    try {
        const response = await axios.post(
            `/poky/chats/${chatId}/upload-excel`,
            formData,
            {
                headers: {
                    'Content-Type': 'multipart/form-data'
                }
            }
        );

        if (response.data.success) {
            // Track that excel is attached
            hasExcelAttached = true;

            // Show badge with filename
            excelFileName.textContent = response.data.filename;
            excelFileBadge.classList.remove('d-none');

            // Hide upload button
            uploadFileButton.style.display = 'none';

            // Show warnings if any
            if (response.data.warnings && response.data.warnings.length > 0) {
                if (typeof showAlert === 'function') {
                    showAlert(response.data.warnings.join(' '), 'warning');
                }
            }
        }
    } catch (error) {
        console.error('Excel upload error:', error);
        if (typeof showAlert === 'function') {
            const errorMsg = error.response?.data?.error || 'Failed to upload file. It may be corrupted or password-protected.';
            showAlert(errorMsg, 'danger');
        }
        excelFileInput.value = ''; // Clear input
    }
}

// Remove Excel file handler
removeExcelButton.addEventListener('click', async () => {
    try {
        // Clear session on server
        await axios.post(`/poky/chats/${chatId}/clear-excel`);

        // Hide badge, show upload button
        excelFileBadge.classList.add('d-none');
        uploadFileButton.style.display = 'block';

        // Clear file input and reset tracker
        excelFileInput.value = '';
        hasExcelAttached = false;
    } catch (error) {
        console.error('Error clearing Excel file:', error);
    }
});