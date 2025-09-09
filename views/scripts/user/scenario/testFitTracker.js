// testFitTracker.js

const flow = document.getElementById('data').getAttribute('flow');
const projectId = document.getElementById('data').getAttribute('project-id');
const scenarioId = document.getElementById('data').getAttribute('scenario-id');

// Update Back Button
// Get the cameFrom query parameter
const urlParams = new URLSearchParams(window.location.search);
const cameFrom = urlParams.get('cameFrom');

// Get the back button element
const backButton = document.getElementById('backButton');

// Update the href based on cameFrom value
if (cameFrom && backButton) {
    let newUrl = '';
    
    switch (cameFrom) {
        case 'projectDetails':
            newUrl = `/user/projects/${projectId}/`;
            break;
            
        case 'headcountProgram':
            newUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/program`;
            break;
            
        case 'areaProgram':
            newUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/area/program`;
            break;
            
        default:
            // If cameFrom doesn't match any known values, you could set a default
            // or leave the current href unchanged
            console.warn(`Unknown cameFrom value: ${cameFrom}`);
            break;
    }
    
    // Update the href if we have a new URL
    if (newUrl) {
        backButton.href = newUrl;
    }
}

const viewProgramUrl = flow === 'Headcount' ? `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/program` : `/user/projects/${projectId}/scenarios/${scenarioId}/area/program`;

document.querySelectorAll('.viewProgram').forEach(link => {
    link.href = viewProgramUrl;
})


////////////////////////////////////

// Batching configuration
const BATCH_DELAY = 1500; // 1.5 second delay before sending batch
let batchTimeout = null;
let pendingUpdates = new Map(); // spaceId -> {finalQty, delta}
let lastValidValues = new Map(); // spaceId -> last valid finalQty
let currentEscalations = new Map(); // spaceId -> current escalation value
let isProcessing = false;

// Initialize last valid values and set up event listeners
document.addEventListener('DOMContentLoaded', function() {
    initializeQuantityTracking();
    setupQuantityEventListeners();
});

function initializeQuantityTracking() {
    // Store initial valid values and current escalations for all spaces
    document.querySelectorAll('.number-input[data-field="finalQty"]').forEach(input => {
        const spaceId = input.getAttribute('space-id');
        const currentValue = parseInt(input.value) || 1;
        lastValidValues.set(spaceId, currentValue);
        
        // Get and store current escalation
        const initialQtyElement = document.querySelector(`.initialQty[space-id="${spaceId}"]`);
        const initialQty = parseInt(initialQtyElement.textContent) || 0;
        const currentEscalation = currentValue - initialQty;
        currentEscalations.set(spaceId, currentEscalation);
    });
}

function setupQuantityEventListeners() {
    // Handle direct input changes
    document.querySelectorAll('.number-input[data-field="finalQty"]').forEach(input => {
        input.addEventListener('input', handleDirectInput);
        input.addEventListener('blur', handleInputBlur);
        
        // Prevent typing non-numeric characters
        input.addEventListener('keypress', (e) => {
            if (!/[0-9]/.test(e.key) && e.key !== 'Backspace' && e.key !== 'Delete') {
                e.preventDefault();
            }
        });
    });

    // Handle increase/decrease buttons
    document.querySelectorAll('.circular-btn').forEach(button => {
        button.addEventListener('click', handleButtonClick);
    });
}

function handleDirectInput(event) {
    const input = event.target;
    const spaceId = input.getAttribute('space-id');
    const value = input.value;
    
    // Allow empty during typing (will handle on blur)
    if (value === '') {
        return;
    }
    
    const finalQty = parseInt(value);
    
    // Validate minimum value
    if (finalQty < 1) {
        showAlert("Quantity must be at least 1", "warning");
        input.value = lastValidValues.get(spaceId);
        return;
    }
    
    // Update last valid value
    lastValidValues.set(spaceId, finalQty);
    
    // Calculate escalation and add to batch
    calculateAndBatchUpdate(spaceId, finalQty);
}

function handleInputBlur(event) {
    const input = event.target;
    const spaceId = input.getAttribute('space-id');
    const value = input.value;
    
    // If empty or invalid, revert to last valid value
    if (value === '' || parseInt(value) < 1 || isNaN(parseInt(value))) {
        const lastValid = lastValidValues.get(spaceId);
        input.value = lastValid;
        showAlert("Invalid quantity. Reverting to last valid value.", "warning");
        
        // Recalculate with the valid value
        calculateAndBatchUpdate(spaceId, lastValid);
    }
}

function handleButtonClick(event) {
    const button = event.target;
    const spaceId = button.getAttribute('space-id');
    const action = button.getAttribute('data-action');
    const input = document.querySelector(`.number-input[space-id="${spaceId}"]`);
    
    let currentValue = parseInt(input.value) || lastValidValues.get(spaceId) || 1;
    let newValue = currentValue;
    
    if (action === 'increase') {
        newValue = currentValue + 1;
    } else if (action === 'decrease') {
        newValue = currentValue - 1;
        
        // Validate minimum
        if (newValue < 1) {
            showAlert("Quantity cannot be less than 1", "warning");
            return;
        }
    }
    
    // Update input value
    input.value = newValue;
    lastValidValues.set(spaceId, newValue);
    
    // Calculate escalation and add to batch
    calculateAndBatchUpdate(spaceId, newValue);
}

function calculateAndBatchUpdate(spaceId, finalQty) {
    // Get initial quantity
    const initialQtyElement = document.querySelector(`.initialQty[space-id="${spaceId}"]`);
    const initialQty = parseInt(initialQtyElement.textContent) || 0;
    
    // Calculate the NEW total escalation
    const newTotalEscalation = finalQty - initialQty;
    
    // Get the CURRENT escalation to calculate the delta
    const currentEscalation = currentEscalations.get(spaceId) || 0;
    
    // Calculate the CHANGE in escalation (this is what the backend expects)
    const delta = newTotalEscalation - currentEscalation;
    
    // Update UI immediately with the new total escalation
    updateEscalationDisplay(spaceId, newTotalEscalation);
    
    // Store the new escalation as current for future calculations
    currentEscalations.set(spaceId, newTotalEscalation);
    
    // Add to pending updates with the DELTA, not the total
    pendingUpdates.set(spaceId, {
        finalQty: finalQty,
        delta: delta  // This is the change, not the total
    });
    
    // Reset batch timeout
    if (batchTimeout) {
        clearTimeout(batchTimeout);
    }
    
    // Set new timeout to send batch
    batchTimeout = setTimeout(() => {
        if (pendingUpdates.size > 0) {
            sendBatchedUpdates();
        }
    }, BATCH_DELAY);
}

function updateEscalationDisplay(spaceId, escalation) {
    const escalationElement = document.querySelector(`.escalations[space-id="${spaceId}"] span`);
    
    if (escalationElement) {
        // Add '+' prefix for positive escalations, nothing for zero or negative
        escalationElement.textContent = escalation > 0 ? `+${escalation}` : escalation.toString();
        
        // Update styling based on escalation value
        if (escalation === 0) {
            escalationElement.className = 'textGrey';
        } else if (escalation > 0) {
            escalationElement.className = 'badge text-bg-success';
        } else {
            escalationElement.className = 'badge text-bg-danger';
        }
    }
}

async function sendBatchedUpdates() {
    if (isProcessing) {
        // Retry after a short delay if already processing
        setTimeout(() => sendBatchedUpdates(), 100);
        return;
    }
    
    isProcessing = true;
    
    // Disable all inputs and buttons
    setInputsEnabled(false);
    
    // Convert Map to array format for API - sending DELTA not total escalation
    const updates = Array.from(pendingUpdates.entries()).map(([spaceId, data]) => ({
        spaceId: spaceId,
        delta: data.delta  // This is the change amount
    }));
    
    // Clear pending updates
    const sentUpdates = new Map(pendingUpdates);
    pendingUpdates.clear();
    batchTimeout = null;
    
    console.log('Sending batched updates:', updates);
    showAlert('Saving quantities...', 'primary', true);
    
    try {
        // Send to bulk escalations endpoint
        const url = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/escalations/bulk`;
        
        const response = await fetch(url, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ escalations: updates, isTestFit: true }),
        });
        
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        
        const data = await response.json();
        console.log('Bulk update response:', data);
        
        // Update successful - the current values are now the confirmed values
        sentUpdates.forEach((data, spaceId) => {
            lastValidValues.set(spaceId, data.finalQty);
        });
        
        showAlert(`${updates.length} space${updates.length === 1 ? '' : 's'} updated successfully`, 'success');
        
    } catch (error) {
        console.error('Error with batched updates:', error);
        
        // On error, revert all changes
        sentUpdates.forEach((data, spaceId) => {
            const initialQtyElement = document.querySelector(`.initialQty[space-id="${spaceId}"]`);
            const initialQty = parseInt(initialQtyElement.textContent) || 0;
            const lastValid = lastValidValues.get(spaceId);
            
            // Revert input value
            const input = document.querySelector(`.number-input[space-id="${spaceId}"]`);
            if (input) {
                input.value = lastValid;
            }
            
            // Recalculate and display correct escalation
            const correctEscalation = lastValid - initialQty;
            updateEscalationDisplay(spaceId, correctEscalation);
            
            // Revert the stored current escalation
            currentEscalations.set(spaceId, correctEscalation);
        });
        
        showAlert('Error updating quantities. Changes reverted.', 'danger');
    } finally {
        isProcessing = false;
        setInputsEnabled(true);
    }
}

function setInputsEnabled(enabled) {
    // Disable/enable all quantity inputs
    document.querySelectorAll('.number-input[data-field="finalQty"]').forEach(input => {
        input.disabled = !enabled;
        input.style.opacity = enabled ? '1' : '0.6';
    });
    
    // Disable/enable all buttons
    document.querySelectorAll('.circular-btn').forEach(button => {
        button.disabled = !enabled;
        button.style.opacity = enabled ? '1' : '0.6';
        button.style.cursor = enabled ? 'pointer' : 'not-allowed';
    });
}

// Handle page unload - send any pending updates immediately to prevent data loss
window.addEventListener('beforeunload', function() {
    if (pendingUpdates.size > 0) {
        const updates = Array.from(pendingUpdates.entries()).map(([spaceId, data]) => ({
            spaceId: spaceId,
            delta: data.delta  // Send the delta, not total
        }));
        
        const url = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/escalations/bulk`;
        const data = JSON.stringify({ escalations: updates });
        
        // Use sendBeacon for reliable delivery during page unload
        navigator.sendBeacon(url, data);
    }
});

//////////////////////////////

// "/user/projects/:projectId/scenarios/:scenarioId/spaces/:spaceId/escalations"
const showAlert = (message, type, isLoading = false) => {
  const alertPlaceholder = document.getElementById('alertPlaceholder');
  const alert = document.createElement('div');
  alert.className = `alert alert-${type} alert-dismissible fade show`;
  alert.role = 'alert';
  if (isLoading) {
      message += ` <div class="spinner-border spinner-border-sm" role="status"></div>`;
  }
  alert.innerHTML = `
      ${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
  `;

  // Clear previous alerts
  while (alertPlaceholder.firstChild) {
      alertPlaceholder.removeChild(alertPlaceholder.firstChild);
  }
  alertPlaceholder.appendChild(alert);

  if (!isLoading) {
      setTimeout(() => {
          alert.remove();
      }, 3000);
  }
};


/**
 * StickyHeaderManager - Fixed version without scroll conflicts
 */
class StickyHeaderManager {
    constructor() {
        // Core elements - these already exist in your HTML
        this.headerWrapper = document.getElementById('headerWrapper');
        this.headerPlaceholder = document.getElementById('headerPlaceholder');
        this.spacesSection = document.getElementById('spacesSection');
        this.mainContainer = document.querySelector('.mx-0.mx-lg-3');
        
        // State management
        this.isSticky = false;
        this.scrollThreshold = null;
        this.headerHeight = 0;
        
        // Initialize
        this.init();
    }
    
    init() {
        // Wait for DOM to be fully ready
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.initialize());
        } else {
            this.initialize();
        }
    }
    
    initialize() {
        // Calculate initial measurements
        this.updateMeasurements();
        
        // Set up event listeners
        this.setupEventListeners();
        
        // Initial check
        this.handleScroll();
    }
    
    updateMeasurements() {
        // Get header dimensions
        this.headerHeight = this.headerWrapper.offsetHeight;
        
        // Calculate scroll threshold
        const headerRect = this.headerWrapper.getBoundingClientRect();
        this.scrollThreshold = window.pageYOffset + headerRect.top;
        
        // Update placeholder height
        this.headerPlaceholder.style.height = `${this.headerHeight}px`;
    }
    
    setupEventListeners() {
        // Simple scroll handler without throttling to avoid jitter
        window.addEventListener('scroll', () => this.handleScroll(), { passive: true });
        
        // Resize listener
        let resizeTimeout;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimeout);
            resizeTimeout = setTimeout(() => this.handleResize(), 150);
        });
    }
    
    handleScroll() {
        const scrollY = window.pageYOffset;
        
        // Simple threshold check
        if (scrollY >= this.scrollThreshold && !this.isSticky) {
            this.activateSticky();
        } else if (scrollY < this.scrollThreshold && this.isSticky) {
            this.deactivateSticky();
        }
    }
    
    activateSticky() {
        if (this.isSticky) return;
        
        this.isSticky = true;
        
        // Capture current dimensions
        const containerRect = this.mainContainer.getBoundingClientRect();
        
        // Apply sticky classes
        this.headerWrapper.classList.add('sticky');
        this.headerPlaceholder.classList.add('active');
        
        // Don't make the spaces section scrollable - let the page scroll normally
        // This prevents the scroll conflict you're experiencing
        
        // Maintain container width and position
        this.headerWrapper.style.width = `${containerRect.width}px`;
        this.headerWrapper.style.left = `${containerRect.left}px`;
    }
    
    deactivateSticky() {
        if (!this.isSticky) return;
        
        this.isSticky = false;
        
        // Remove sticky classes
        this.headerWrapper.classList.remove('sticky');
        this.headerPlaceholder.classList.remove('active');
        
        // Reset inline styles
        this.headerWrapper.style.width = '';
        this.headerWrapper.style.left = '';
    }
    
    handleResize() {
        // Recalculate measurements
        this.updateMeasurements();
        
        // Update sticky header dimensions if active
        if (this.isSticky) {
            const containerRect = this.mainContainer.getBoundingClientRect();
            this.headerWrapper.style.width = `${containerRect.width}px`;
            this.headerWrapper.style.left = `${containerRect.left}px`;
        }
    }
    
    // Public method to force update if content changes
    forceUpdate() {
        this.updateMeasurements();
        this.handleScroll();
    }
}

// Initialize when DOM is ready
(function() {
    let stickyManager;
    
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeStickyHeader);
    } else {
        initializeStickyHeader();
    }
    
    function initializeStickyHeader() {
        // Initialize the sticky header manager
        stickyManager = new StickyHeaderManager();
        
        // Make it globally accessible if needed
        window.stickyHeaderManager = stickyManager;
    }
})();