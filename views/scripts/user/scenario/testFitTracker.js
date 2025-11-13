// testFitTracker.js

const flow = document.getElementById('data').getAttribute('flow');
const projectId = document.getElementById('data').getAttribute('project-id');
const scenarioId = document.getElementById('data').getAttribute('scenario-id');
const testFitId = document.getElementById('data').getAttribute('test-fit-id');
let finalProgramStatus = document.getElementById('data').getAttribute('final-program-status') === 'true';
const unitOfMeasurement = document.getElementById('data').getAttribute('unit-of-measurement');
const shortGenericUnitOfMeasurement = document.getElementById('data').getAttribute('short-generic-unit-of-measurement');
const shortNetUnitOfMeasurement = document.getElementById('data').getAttribute('short-net-unit-of-measurement');
const shortUsableUnitOfMeasurement = document.getElementById('data').getAttribute('short-usable-unit-of-measurement');
const shortRentableUnitOfMeasurement = document.getElementById('data').getAttribute('short-rentable-unit-of-measurement');

// Update Back Button
const urlParams = new URLSearchParams(window.location.search);
const cameFrom = urlParams.get('cameFrom');
const backButton = document.getElementById('backButton');

if (cameFrom && backButton) {
    let newUrl = '';
    
    switch (cameFrom) {
        case 'projectDetails':
            newUrl = `/user/projects/${projectId}/`;
            break;
            
        case 'testFitList':
            newUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/testFits`;
            break;
            
        case 'headcountProgram':
            newUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/testFits/${testFitId}/program`;
            break;
            
        case 'areaProgram':
            newUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/testFits/${testFitId}/program`;
            break;
            
        default:
            console.warn(`Unknown cameFrom value: ${cameFrom}`);
            break;
    }
    
    if (newUrl) {
        backButton.href = newUrl;
    }
}

const viewProgramUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/testFits/${testFitId}/program`;
document.querySelectorAll('.viewProgram').forEach(link => {
    link.href = viewProgramUrl;
});

////////////////////////////////////

// Batching configuration
const BATCH_DELAY = 1500; // 1.5 second delay before sending batch
let batchTimeout = null;
let pendingUpdates = new Map(); // Key format varies by space type
let lastValidValues = new Map();
let currentAdjustments = new Map();
let isProcessing = false;

// Initialize last valid values and set up event listeners
document.addEventListener('DOMContentLoaded', function() {
    initializeQuantityTracking();
    setupQuantityEventListeners();
});

function initializeQuantityTracking() {
    // Initialize for individual spaces (workstations/offices)
    document.querySelectorAll('.individual-space-input[data-field="finalQty"]').forEach(input => {
        const key = getIndividualSpaceKey(input);
        const currentValue = parseInt(input.value) || 0;
        lastValidValues.set(key, currentValue);
        
        // Get and store current adjustment
        const baseQtyElement = document.querySelector(`.baseQty[department-id="${input.getAttribute('department-id')}"][space-id="${input.getAttribute('space-id')}"][space-type="${input.getAttribute('space-type')}"][assignment-type="${input.getAttribute('assignment-type')}"]`);
        const baseQty = parseInt(baseQtyElement.textContent) || 0;
        const currentAdjustment = currentValue - baseQty;
        currentAdjustments.set(key, currentAdjustment);
    });
    
    // Initialize for other spaces
    document.querySelectorAll('.other-space-input[data-field="finalQty"]').forEach(input => {
        const spaceId = input.getAttribute('space-id');
        const currentValue = parseInt(input.value) || 0;
        lastValidValues.set(spaceId, currentValue);
        
        // Get and store current adjustment
        const baseQtyElement = document.querySelector(`.baseQty[space-id="${spaceId}"]`);
        const baseQty = parseInt(baseQtyElement.textContent) || 0;
        const currentAdjustment = currentValue - baseQty;
        currentAdjustments.set(spaceId, currentAdjustment);
    });
}

function getIndividualSpaceKey(element) {
    return `${element.getAttribute('department-id')}_${element.getAttribute('space-id')}_${element.getAttribute('space-type')}_${element.getAttribute('assignment-type')}`;
}

function setupQuantityEventListeners() {
    // Handle direct input changes for individual spaces
    document.querySelectorAll('.individual-space-input[data-field="finalQty"]').forEach(input => {
        input.addEventListener('input', handleIndividualSpaceInput);
        input.addEventListener('blur', handleIndividualSpaceBlur);
        
        input.addEventListener('keypress', (e) => {
            if (!/[0-9]/.test(e.key) && e.key !== 'Backspace' && e.key !== 'Delete') {
                e.preventDefault();
            }
        });
    });
    
    // Handle direct input changes for other spaces
    document.querySelectorAll('.other-space-input[data-field="finalQty"]').forEach(input => {
        input.addEventListener('input', handleOtherSpaceInput);
        input.addEventListener('blur', handleOtherSpaceBlur);
        
        input.addEventListener('keypress', (e) => {
            if (!/[0-9]/.test(e.key) && e.key !== 'Backspace' && e.key !== 'Delete') {
                e.preventDefault();
            }
        });
    });

    // Handle increase/decrease buttons for individual spaces
    document.querySelectorAll('.individual-space-btn').forEach(button => {
        button.addEventListener('click', handleIndividualSpaceButton);
    });
    
    // Handle increase/decrease buttons for other spaces
    document.querySelectorAll('.other-space-btn').forEach(button => {
        button.addEventListener('click', handleOtherSpaceButton);
    });
}

// Individual Space Handlers
function handleIndividualSpaceInput(event) {
    const input = event.target;
    const key = getIndividualSpaceKey(input);
    const value = input.value;
    
    if (value === '') return;
    
    const finalQty = parseInt(value);
    
    if (finalQty < 0) {
        showAlert("Quantity cannot be negative", "warning");
        input.value = lastValidValues.get(key);
        return;
    }
    
    lastValidValues.set(key, finalQty);
    calculateAndBatchIndividualSpace(input, finalQty);
}

function handleIndividualSpaceBlur(event) {
    const input = event.target;
    const key = getIndividualSpaceKey(input);
    const value = input.value;
    
    if (value === '' || parseInt(value) < 0 || isNaN(parseInt(value))) {
        const lastValid = lastValidValues.get(key);
        input.value = lastValid;
        showAlert("Invalid quantity. Reverting to last valid value.", "warning");
        calculateAndBatchIndividualSpace(input, lastValid);
    }
}

function handleIndividualSpaceButton(event) {
    const button = event.target;
    const deptId = button.getAttribute('department-id');
    const spaceId = button.getAttribute('space-id');
    const spaceType = button.getAttribute('space-type');
    const assignmentType = button.getAttribute('assignment-type');
    const action = button.getAttribute('data-action');
    
    const input = document.querySelector(`.individual-space-input[department-id="${deptId}"][space-id="${spaceId}"][space-type="${spaceType}"][assignment-type="${assignmentType}"]`);
    const key = getIndividualSpaceKey(button);
    
    let currentValue = parseInt(input.value) || lastValidValues.get(key) || 0;
    let newValue = currentValue;
    
    if (action === 'increase') {
        newValue = currentValue + 1;
    } else if (action === 'decrease') {
        newValue = currentValue - 1;
        if (newValue < 0) {
            showAlert("Quantity cannot be negative", "warning");
            return;
        }
    }
    
    input.value = newValue;
    lastValidValues.set(key, newValue);
    calculateAndBatchIndividualSpace(input, newValue);
}

// Other Space Handlers
function handleOtherSpaceInput(event) {
    const input = event.target;
    const spaceId = input.getAttribute('space-id');
    const value = input.value;
    
    if (value === '') return;
    
    const finalQty = parseInt(value);
    
    if (finalQty < 0) {
        showAlert("Quantity cannot be negative", "warning");
        input.value = lastValidValues.get(spaceId);
        return;
    }
    
    lastValidValues.set(spaceId, finalQty);
    calculateAndBatchOtherSpace(spaceId, finalQty);
}

function handleOtherSpaceBlur(event) {
    const input = event.target;
    const spaceId = input.getAttribute('space-id');
    const value = input.value;
    
    if (value === '' || parseInt(value) < 0 || isNaN(parseInt(value))) {
        const lastValid = lastValidValues.get(spaceId);
        input.value = lastValid;
        showAlert("Invalid quantity. Reverting to last valid value.", "warning");
        calculateAndBatchOtherSpace(spaceId, lastValid);
    }
}

function handleOtherSpaceButton(event) {
    const button = event.target;
    const spaceId = button.getAttribute('space-id');
    const action = button.getAttribute('data-action');
    const input = document.querySelector(`.other-space-input[space-id="${spaceId}"]`);
    
    let currentValue = parseInt(input.value) || lastValidValues.get(spaceId) || 0;
    let newValue = currentValue;
    
    if (action === 'increase') {
        newValue = currentValue + 1;
    } else if (action === 'decrease') {
        newValue = currentValue - 1;
        if (newValue < 0) {
            showAlert("Quantity cannot be negative", "warning");
            return;
        }
    }
    
    input.value = newValue;
    lastValidValues.set(spaceId, newValue);
    calculateAndBatchOtherSpace(spaceId, newValue);
}

// Calculate and batch updates
function calculateAndBatchIndividualSpace(element, finalQty) {
    const deptId = element.getAttribute('department-id');
    const spaceId = element.getAttribute('space-id');
    const spaceType = element.getAttribute('space-type');
    const assignmentType = element.getAttribute('assignment-type');
    const key = getIndividualSpaceKey(element);
    
    // Get base quantity
    const baseQtyElement = document.querySelector(`.baseQty[department-id="${deptId}"][space-id="${spaceId}"][space-type="${spaceType}"][assignment-type="${assignmentType}"]`);
    const baseQty = parseInt(baseQtyElement.textContent) || 0;
    
    // Calculate the NEW total adjustment
    const newTotalAdjustment = finalQty - baseQty;
    
    // Update UI immediately
    updateAdjustmentDisplay(deptId, spaceId, spaceType, assignmentType, newTotalAdjustment);
    
    // Store the new adjustment
    currentAdjustments.set(key, newTotalAdjustment);
    
    // Add to pending updates
    pendingUpdates.set(key, {
        type: 'individual',
        departmentId: deptId,
        spaceId: spaceId,
        spaceType: spaceType,
        assignmentType: assignmentType,
        adjustment: newTotalAdjustment,
        finalQty: finalQty
    });
    
    resetBatchTimeout();
}

function calculateAndBatchOtherSpace(spaceId, finalQty) {
    // Get base quantity
    const baseQtyElement = document.querySelector(`.baseQty[space-id="${spaceId}"]`);
    const baseQty = parseInt(baseQtyElement.textContent) || 0;
    
    // Calculate the NEW total adjustment
    const newTotalAdjustment = finalQty - baseQty;
    
    // Update UI immediately
    updateOtherSpaceAdjustmentDisplay(spaceId, newTotalAdjustment);
    
    // Store the new adjustment
    currentAdjustments.set(spaceId, newTotalAdjustment);
    
    // Add to pending updates
    pendingUpdates.set(spaceId, {
        type: 'other',
        spaceId: spaceId,
        adjustment: newTotalAdjustment,
        finalQty: finalQty
    });
    
    resetBatchTimeout();
}

function resetBatchTimeout() {
    if (batchTimeout) {
        clearTimeout(batchTimeout);
    }
    
    batchTimeout = setTimeout(() => {
        if (pendingUpdates.size > 0) {
            sendBatchedUpdates();
        }
    }, BATCH_DELAY);
}

function updateAdjustmentDisplay(deptId, spaceId, spaceType, assignmentType, adjustment) {
    const adjustmentElement = document.querySelector(`.adjustment[department-id="${deptId}"][space-id="${spaceId}"][space-type="${spaceType}"][assignment-type="${assignmentType}"] span`);
    
    if (adjustmentElement) {
        adjustmentElement.textContent = adjustment > 0 ? `+${adjustment}` : adjustment.toString();
        
        if (adjustment === 0) {
            adjustmentElement.className = 'textGrey';
        } else if (adjustment > 0) {
            adjustmentElement.className = 'badge text-bg-success';
        } else {
            adjustmentElement.className = 'badge text-bg-danger';
        }
    }
}

function updateOtherSpaceAdjustmentDisplay(spaceId, adjustment) {
    const adjustmentElement = document.querySelector(`.adjustment[space-id="${spaceId}"] span`);
    
    if (adjustmentElement) {
        adjustmentElement.textContent = adjustment > 0 ? `+${adjustment}` : adjustment.toString();
        
        if (adjustment === 0) {
            adjustmentElement.className = 'textGrey';
        } else if (adjustment > 0) {
            adjustmentElement.className = 'badge text-bg-success';
        } else {
            adjustmentElement.className = 'badge text-bg-danger';
        }
    }
}

function updateSummarySection(updatedTotals, updatedMetrics) {
    // Main summary totals
    updateElementText('total-headcount', (updatedTotals.headcount || 0).toLocaleString("en-US"));
    updateElementText('total-individual-seats', (updatedTotals.individualSeats.workstations.total + updatedTotals.individualSeats.offices.total).toLocaleString("en-US"));
    updateElementText('total-collab-seats', (updatedTotals.collaboration.seats.total || 0).toLocaleString("en-US"));
    
    // Area totals
    updateElementText('total-area-net', Math.round(updatedTotals.area.net || 0).toLocaleString("en-US"));
    updateElementText('total-area-usable', Math.round(updatedTotals.area.usable || 0).toLocaleString("en-US"));
    updateElementText('total-area-rentable-detail', Math.round(updatedTotals.area.rentable || 0).toLocaleString("en-US"));
    
    // Individual seats breakdown
    updateElementText('workstations-assigned', (updatedTotals.individualSeats.workstations.assigned || 0).toLocaleString("en-US"));
    updateElementText('workstations-shared', (updatedTotals.individualSeats.workstations.shared || 0).toLocaleString("en-US"));
    updateElementText('workstations-total', (updatedTotals.individualSeats.workstations.total || 0).toLocaleString("en-US"));
    
    updateElementText('offices-assigned', (updatedTotals.individualSeats.offices.assigned || 0).toLocaleString("en-US"));
    updateElementText('offices-shared', (updatedTotals.individualSeats.offices.shared || 0).toLocaleString("en-US"));
    updateElementText('offices-total', (updatedTotals.individualSeats.offices.total || 0).toLocaleString("en-US"));
    
    // Collaboration breakdown
    updateElementText('collab-seats-enclosed', (updatedTotals.collaboration.seats.enclosed || 0).toLocaleString("en-US"));
    updateElementText('collab-seats-open', (updatedTotals.collaboration.seats.open || 0).toLocaleString("en-US"));
    updateElementText('collab-seats-total-detail', (updatedTotals.collaboration.seats.total || 0).toLocaleString("en-US"));
    
    updateElementText('collab-settings-enclosed', (updatedTotals.collaboration.settings.enclosed || 0).toLocaleString("en-US"));
    updateElementText('collab-settings-open', (updatedTotals.collaboration.settings.open || 0).toLocaleString("en-US"));
    updateElementText('collab-settings-total', (updatedTotals.collaboration.settings.total || 0).toLocaleString("en-US"));
    
    // KPIs - Sharing Ratios
    updateElementText('kpi-sharing-ratio', (updatedMetrics.kpis.sharingRatio || 0).toFixed(2) + ' : 1.00');
    updateElementText('kpi-sharing-ratio-pop', (updatedMetrics.kpis.sharingRatioForSharingPop || 0).toFixed(2) + ' : 1.00');
    
    // KPIs - Collaboration Ratios
    updateElementText('kpi-collaboration-ratio', (updatedMetrics.kpis.collaborationRatio || 0).toFixed(2) + ' : 1.00');
    updateElementText('kpi-enclosed-collab-ratio', (updatedMetrics.kpis.enclosedCollaborationRatio || 0).toFixed(2) + ' : 1.00');
    
    // KPIs - SF per Person (assuming we have unit variables available)
    updateElementText('kpi-sf-per-person-net', Math.round(updatedMetrics.kpis.sfPerPerson.net || 0) + ` ${shortNetUnitOfMeasurement} / Person`); // You may need to adjust the unit based on your unitOfMeasurement variable
    updateElementText('kpi-sf-per-person-usable', Math.round(updatedMetrics.kpis.sfPerPerson.usable || 0) + ` ${shortUsableUnitOfMeasurement} / Person`);
    updateElementText('kpi-sf-per-person-rentable', Math.round(updatedMetrics.kpis.sfPerPerson.rentable || 0) + ` ${shortRentableUnitOfMeasurement} / Person`);

    // KPIs - SF per Seat
    updateElementText('kpi-sf-per-seat-net', Math.round(updatedMetrics.kpis.sfPerSeat.net || 0) + ` ${shortNetUnitOfMeasurement} / Seat`);
    updateElementText('kpi-sf-per-seat-usable', Math.round(updatedMetrics.kpis.sfPerSeat.usable || 0) + ` ${shortUsableUnitOfMeasurement} / Seat`);
    updateElementText('kpi-sf-per-seat-rentable', Math.round(updatedMetrics.kpis.sfPerSeat.rentable || 0) + ` ${shortRentableUnitOfMeasurement} / Seat`);

    // Area Variance with color coding
    updateAreaVariance('area-variance-net', updatedMetrics.areaVariance.net || 0, shortNetUnitOfMeasurement);
    updateAreaVariance('area-variance-usable', updatedMetrics.areaVariance.usable || 0, shortUsableUnitOfMeasurement);
    updateAreaVariance('area-variance-rentable', updatedMetrics.areaVariance.rentable || 0, shortRentableUnitOfMeasurement);

    // Fit Status
    updateFitStatus('fit-status', (updatedMetrics.fitStatus || 'optimal').charAt(0).toUpperCase() + (updatedMetrics.fitStatus || 'optimal').slice(1));
}

// Helper function to safely update element text content
function updateElementText(elementId, value) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = value;
    } else {
        console.warn(`Element with id '${elementId}' not found`);
    }
}

// Helper function to update area variance with proper color coding
function updateAreaVariance(elementId, value, unit) {
    const element = document.getElementById(elementId);
    if (element) {
        const roundedValue = Math.round(value);
        const sign = roundedValue >= 0 ? '+' : '';
        element.textContent = `${sign}${roundedValue} ${unit}`;
        
        // Update color classes
        element.classList.remove('text-success', 'text-danger');
        if (roundedValue >= 0) {
            element.classList.add('text-success');
        } else {
            element.classList.add('text-danger');
        }
    } else {
        console.warn(`Element with id '${elementId}' not found`);
    }
}

// Helper function to update fit status badge
function updateFitStatus(elementId, status) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = status;

        console.log("Status: ", status);
        
        // Update badge color classes
        element.classList.remove('bg-success', 'bg-primary', 'bg-danger');
        if (status === 'Optimal') {
            element.classList.add('bg-primary');
        } else if (status === 'Over') {
            element.classList.add('bg-success');
        } else {
            element.classList.add('bg-danger');
        }
    } else {
        console.warn(`Element with id '${elementId}' not found`);
    }
}

async function sendBatchedUpdates() {
    if (isProcessing) {
        setTimeout(() => sendBatchedUpdates(), 100);
        return;
    }
    
    isProcessing = true;
    setInputsEnabled(false);
    
    // Separate individual and other space updates
    const individualUpdates = [];
    const otherUpdates = [];
    
    pendingUpdates.forEach((data, key) => {
        if (data.type === 'individual') {
            individualUpdates.push({
                departmentId: data.departmentId,
                spaceId: data.spaceId,
                spaceType: data.spaceType,
                assignmentType: data.assignmentType,
                adjustment: data.adjustment,
                finalQty: data.finalQty
            });
        } else {
            otherUpdates.push({
                spaceId: data.spaceId,
                adjustment: data.adjustment,
                finalQty: data.finalQty
            });
        }
    });
    
    const sentUpdates = new Map(pendingUpdates);
    pendingUpdates.clear();
    batchTimeout = null;
    
    console.log('Sending batched updates:', { individualUpdates, otherUpdates });
    showAlert('Saving adjustments...', 'primary', true);
    
    try {
        const url = `/user/projects/${projectId}/scenarios/${scenarioId}/testFits/${testFitId}/adjustments`;
        
        const response = await fetch(url, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ 
                individualAdjustments: individualUpdates,
                otherAdjustments: otherUpdates 
            }),
        });
        
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        
        const data = await response.json();
        console.log('Bulk update response:', data);

        if (data.updatedTotals && data.updatedMetrics) {
            updateSummarySection(data.updatedTotals, data.updatedMetrics);
        }
        
        // Update successful
        sentUpdates.forEach((data, key) => {
            lastValidValues.set(key, data.finalQty);
        });
        
        const totalUpdated = individualUpdates.length + otherUpdates.length;
        showAlert(`${totalUpdated} space${totalUpdated === 1 ? '' : 's'} updated successfully`, 'success');
        
    } catch (error) {
        console.error('Error with batched updates:', error);
        
        // On error, revert all changes
        sentUpdates.forEach((data, key) => {
            if (data.type === 'individual') {
                const input = document.querySelector(`.individual-space-input[department-id="${data.departmentId}"][space-id="${data.spaceId}"][space-type="${data.spaceType}"][assignment-type="${data.assignmentType}"]`);
                const lastValid = lastValidValues.get(key);
                if (input) {
                    input.value = lastValid;
                }
                
                const baseQtyElement = document.querySelector(`.baseQty[department-id="${data.departmentId}"][space-id="${data.spaceId}"][space-type="${data.spaceType}"][assignment-type="${data.assignmentType}"]`);
                const baseQty = parseInt(baseQtyElement.textContent) || 0;
                const correctAdjustment = lastValid - baseQty;
                updateAdjustmentDisplay(data.departmentId, data.spaceId, data.spaceType, data.assignmentType, correctAdjustment);
                currentAdjustments.set(key, correctAdjustment);
            } else {
                const input = document.querySelector(`.other-space-input[space-id="${data.spaceId}"]`);
                const lastValid = lastValidValues.get(key);
                if (input) {
                    input.value = lastValid;
                }
                
                const baseQtyElement = document.querySelector(`.baseQty[space-id="${data.spaceId}"]`);
                const baseQty = parseInt(baseQtyElement.textContent) || 0;
                const correctAdjustment = lastValid - baseQty;
                updateOtherSpaceAdjustmentDisplay(data.spaceId, correctAdjustment);
                currentAdjustments.set(key, correctAdjustment);
            }
        });
        
        showAlert('Error updating quantities. Changes reverted.', 'danger');
    } finally {
        isProcessing = false;
        setInputsEnabled(true);
    }
}

function setInputsEnabled(enabled) {
    // Disable/enable all quantity inputs
    document.querySelectorAll('.individual-space-input, .other-space-input').forEach(input => {
        input.disabled = !enabled;
        input.style.opacity = enabled ? '1' : '0.6';
    });
    
    // Disable/enable all buttons
    document.querySelectorAll('.individual-space-btn, .other-space-btn').forEach(button => {
        button.disabled = !enabled;
        button.style.opacity = enabled ? '1' : '0.6';
        button.style.cursor = enabled ? 'pointer' : 'not-allowed';
    });
}

// Handle page unload
window.addEventListener('beforeunload', function() {
    if (pendingUpdates.size > 0) {
        const individualUpdates = [];
        const otherUpdates = [];
        
        pendingUpdates.forEach((data) => {
            if (data.type === 'individual') {
                individualUpdates.push({
                    departmentId: data.departmentId,
                    spaceId: data.spaceId,
                    spaceType: data.spaceType,
                    assignmentType: data.assignmentType,
                    adjustment: data.adjustment,
                    finalQty: data.finalQty
                });
            } else {
                otherUpdates.push({
                    spaceId: data.spaceId,
                    adjustment: data.adjustment,
                    finalQty: data.finalQty
                });
            }
        });
        
        const url = `/user/projects/${projectId}/scenarios/${scenarioId}/testFits/${testFitId}/adjustments`;
        const data = JSON.stringify({ 
            individualAdjustments: individualUpdates,
            otherAdjustments: otherUpdates 
        });
        
        navigator.sendBeacon(url, data);
    }
});

// Alert utility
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

///////////////////////////////
// Modal Stuff
const testFitNotesModal = new bootstrap.Modal(document.getElementById('testFitNotesModal'));
const finalProgramConfirmationModal = new bootstrap.Modal(document.getElementById('finalProgramConfirmationModal'));
const adjustDesignFactorsModal = new bootstrap.Modal(document.getElementById('adjustDesignFactorsModal'));

const finalProgramButton = document.getElementById('finalProgramButton');


const updateFinalProgramModal = () => {
    const messageElement = document.getElementById('finalProgramConfirmationMessage');
    const confirmFinalProgramBtn = document.getElementById('confirmFinalProgramBtn');

    if (finalProgramStatus) {
        messageElement.innerText = 'Are you sure you want to remove this as the final program?';
        confirmFinalProgramBtn.classList.remove('btn-primary');
        confirmFinalProgramBtn.classList.add('btn-secondary');

        confirmFinalProgramBtn.innerText = 'Remove as Final Program';
    } else {
        messageElement.innerText = 'Are you sure this is the final program?';
        confirmFinalProgramBtn.classList.remove('btn-secondary');
        confirmFinalProgramBtn.classList.add('btn-primary');

        confirmFinalProgramBtn.innerText = 'Set as Final Program';
    }
}

finalProgramButton.addEventListener('click', () => {
    finalProgramConfirmationModal.show();
});

document.getElementById('saveDesignFactorsBtn').addEventListener('click', async () => {
    adjustDesignFactorsModal.hide();
    showAlert('Updating design factors...', 'primary', true);

    const openCirculation = parseInt(document.getElementById('adjustOpenCirculation').value);
    const enclosedCirculation = parseInt(document.getElementById('adjustEnclosedCirculation').value);
    const lossFactor = parseInt(document.getElementById('adjustLossFactor').value);

    try {
        const response = await fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/testFits/${testFitId}/designFactors`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ 
                openCirculation, 
                enclosedCirculation, 
                lossFactor 
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();

        if (result.success) {
            updateSummarySection(result.updatedTotals, result.updatedMetrics);
            showAlert('Design factors updated and areas recalculated successfully!', 'success');
        } else {
            throw new Error(result.message || 'Failed to update design factors');
        }

    } catch (error) {
        console.error('Error updating design factors:', error);
        showAlert('Error updating design factors. Please try again.', 'danger');
    }
});



document.getElementById('confirmFinalProgramBtn').addEventListener('click', async () => {
    finalProgramConfirmationModal.hide();
    showAlert('Setting as final program...', 'primary', true);

    try {
        const response = await fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/testFits/${testFitId}/toggleFinalProgram`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();

        console.log("Final Program Toggle Result:", result);

        if (result.success) {
            if (result.favorited) {
                showAlert('This test fit was set as your final program!', 'success');
                finalProgramButton.classList.remove('btn-outline-primary');
                finalProgramButton.classList.add('btn-primary');
                finalProgramButton.innerText = 'Final Program';
                finalProgramStatus = true;
            } else {
                showAlert('This test fit is no longer your final program!', 'success');
                finalProgramButton.classList.remove('btn-primary');
                finalProgramButton.classList.add('btn-outline-primary');
                finalProgramButton.innerText = 'Set as Final Program';
                finalProgramStatus = false;
            }

            updateFinalProgramModal();
        } else {
            console.error("Failed to set this test fit as your final program:", result);
            showAlert('Failed to set this test fit as your final program.', 'danger');
        }


    } catch (error) {
        console.error('Error finalizing program:', error);
        showAlert('Error finalizing program. Please try again.', 'danger');
    }
});

document.getElementById('notesButton').addEventListener('click', () => {
    testFitNotesModal.show();

    const testFitNotes = document.getElementById('testFitNotes');
    testFitNotes.focus();
});

// Notes functionality
let originalNotes = '';
let notesChanged = false;

document.addEventListener('DOMContentLoaded', function() {
    initializeNotesModal();
});

function initializeNotesModal() {
    const notesTextarea = document.getElementById('testFitNotes');
    const saveBtn = document.getElementById('saveNotesBtn');
    const modal = document.getElementById('testFitNotesModal');
    
    if (!notesTextarea || !saveBtn || !modal) return;
    
    // Store original notes value
    originalNotes = notesTextarea.value || '';
    
    // Initially disable save button if no text
    updateSaveButtonState();
    
    // Track changes to textarea
    notesTextarea.addEventListener('input', function() {
        updateSaveButtonState();
    });
    
    // Handle save button click
    saveBtn.addEventListener('click', function() {
        saveTestFitNotes();
    });
    
    // Reset state when modal is opened
    modal.addEventListener('show.bs.modal', function() {
        originalNotes = notesTextarea.value || '';
        notesChanged = false;
        updateSaveButtonState();
    });
    
    // Warn if closing modal with unsaved changes
    modal.addEventListener('hide.bs.modal', function(e) {
        if (notesChanged) {
            showAlert('You have unsaved changes to your test fit.', 'warning');
            // const confirmClose = confirm('You have unsaved changes. Are you sure you want to close?');
            // if (!confirmClose) {
            //     e.preventDefault();
            //     return false;
            // }
        }
    });
}

function updateSaveButtonState() {
    const notesTextarea = document.getElementById('testFitNotes');
    const saveBtn = document.getElementById('saveNotesBtn');
    
    if (!notesTextarea || !saveBtn) return;
    
    const currentValue = notesTextarea.value.trim();
    const hasText = currentValue.length > 0;
    const hasChanged = currentValue !== originalNotes.trim();
    
    notesChanged = hasChanged;
    
    // Enable save button only if there's text AND it has changed
    saveBtn.disabled = !hasText || !hasChanged;
    
    // Update button appearance
    if (saveBtn.disabled) {
        saveBtn.classList.add('btn-secondary');
        saveBtn.classList.remove('btn-primary');
    } else {
        saveBtn.classList.add('btn-primary');
        saveBtn.classList.remove('btn-secondary');
    }
}

async function saveTestFitNotes() {
    const notesTextarea = document.getElementById('testFitNotes');
    const saveBtn = document.getElementById('saveNotesBtn');
    const modal = bootstrap.Modal.getInstance(document.getElementById('testFitNotesModal'));
    
    if (!notesTextarea || !saveBtn) return;
    
    const notes = notesTextarea.value.trim();
    
    // Disable button and show loading state
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving...';
    
    try {
        const response = await fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/testFits/${testFitId}/notes`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ description: notes })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            // Update original notes to new saved value
            originalNotes = notes;
            notesChanged = false;
            
            // Show success message
            showAlert('Notes saved successfully!', 'success');
            
            // Close modal after short delay
            setTimeout(() => {
                modal.hide();
            }, 500);
            
        } else {
            throw new Error(result.message || 'Failed to save notes');
        }
        
    } catch (error) {
        console.error('Error saving notes:', error);
        showAlert('Failed to save notes. Please try again.', 'danger');
    } finally {
        // Restore button state
        saveBtn.innerHTML = 'Save';
        updateSaveButtonState();
    }
}

//////////////////////////////

// Sticky Header Manager
class StickyHeaderManager {
    constructor() {
        this.headerWrapper = document.getElementById('headerWrapper');
        this.headerPlaceholder = document.getElementById('headerPlaceholder');
        this.spacesSection = document.getElementById('spacesSection');
        this.mainContainer = document.querySelector('.mx-0.mx-lg-3');
        
        this.isSticky = false;
        this.scrollThreshold = null;
        this.headerHeight = 0;
        
        this.init();
    }
    
    init() {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.initialize());
        } else {
            this.initialize();
        }
    }
    
    initialize() {
        this.updateMeasurements();
        this.setupEventListeners();
        this.handleScroll();
    }
    
    updateMeasurements() {
        this.headerHeight = this.headerWrapper.offsetHeight;
        const headerRect = this.headerWrapper.getBoundingClientRect();
        this.scrollThreshold = window.pageYOffset + headerRect.top;
        this.headerPlaceholder.style.height = `${this.headerHeight}px`;
    }
    
    setupEventListeners() {
        window.addEventListener('scroll', () => this.handleScroll(), { passive: true });
        
        let resizeTimeout;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimeout);
            resizeTimeout = setTimeout(() => this.handleResize(), 150);
        });
    }
    
    handleScroll() {
        const scrollY = window.pageYOffset;
        
        if (scrollY >= this.scrollThreshold && !this.isSticky) {
            this.activateSticky();
        } else if (scrollY < this.scrollThreshold && this.isSticky) {
            this.deactivateSticky();
        }
    }
    
    activateSticky() {
        if (this.isSticky) return;
        
        this.isSticky = true;
        const containerRect = this.mainContainer.getBoundingClientRect();
        
        this.headerWrapper.classList.add('sticky');
        this.headerPlaceholder.classList.add('active');
        
        this.headerWrapper.style.width = `${containerRect.width}px`;
        this.headerWrapper.style.left = `${containerRect.left}px`;
    }
    
    deactivateSticky() {
        if (!this.isSticky) return;
        
        this.isSticky = false;
        
        this.headerWrapper.classList.remove('sticky');
        this.headerPlaceholder.classList.remove('active');
        
        this.headerWrapper.style.width = '';
        this.headerWrapper.style.left = '';
    }
    
    handleResize() {
        this.updateMeasurements();
        
        if (this.isSticky) {
            const containerRect = this.mainContainer.getBoundingClientRect();
            this.headerWrapper.style.width = `${containerRect.width}px`;
            this.headerWrapper.style.left = `${containerRect.left}px`;
        }
    }
    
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
        stickyManager = new StickyHeaderManager();
        window.stickyHeaderManager = stickyManager;
    }
})();


////////////////////////////////

// Design Factors Modal Validation
function initializeDesignFactorsValidation() {
    const openCirculationInput = document.getElementById('adjustOpenCirculation');
    const enclosedCirculationInput = document.getElementById('adjustEnclosedCirculation');
    const lossFactorInput = document.getElementById('adjustLossFactor');
    const saveButton = document.getElementById('saveDesignFactorsBtn');
    
    // Function to validate all inputs and update button state
    function validateDesignFactors() {
        const openCirculation = parseFloat(openCirculationInput.value);
        const enclosedCirculation = parseFloat(enclosedCirculationInput.value);
        const lossFactor = parseFloat(lossFactorInput.value);
        
        // Check if any input is empty, NaN, negative, or over 100
        const isOpenValid = !isNaN(openCirculation) && openCirculation >= 0 && openCirculation <= 100 && openCirculationInput.value.trim() !== '';
        const isEnclosedValid = !isNaN(enclosedCirculation) && enclosedCirculation >= 0 && enclosedCirculation <= 100 && enclosedCirculationInput.value.trim() !== '';
        const isLossValid = !isNaN(lossFactor) && lossFactor >= 0 && lossFactor <= 100 && lossFactorInput.value.trim() !== '';
        
        const allValid = isOpenValid && isEnclosedValid && isLossValid;
        
        // Update button state
        saveButton.disabled = !allValid;
        
        // Update button appearance
        if (allValid) {
            saveButton.classList.remove('btn-secondary');
            saveButton.classList.add('btn-primary');
        } else {
            saveButton.classList.remove('btn-primary');
            saveButton.classList.add('btn-secondary');
        }
        
        // Remove any Bootstrap validation classes
        [openCirculationInput, enclosedCirculationInput, lossFactorInput].forEach(input => {
            input.classList.remove('is-valid', 'is-invalid');
        });
    }
    
    // Function to restrict input to valid characters and ranges
    function restrictInput(event) {
        const input = event.target;
        const value = input.value;
        
        // Allow only numbers and decimal points
        if (!/^[0-9]*\.?[0-9]*$/.test(value)) {
            input.value = value.slice(0, -1);
            return;
        }
        
        // Convert to number for range checking
        const numValue = parseFloat(value);
        
        // If the number is over 100, cap it at 100
        if (numValue > 100) {
            input.value = '100';
        }
        
        // Validate after input
        validateDesignFactors();
    }
    
    // Add event listeners to all inputs
    [openCirculationInput, enclosedCirculationInput, lossFactorInput].forEach(input => {
        input.addEventListener('input', restrictInput);
        input.addEventListener('blur', validateDesignFactors);
        input.addEventListener('keypress', function(e) {
            // Allow: backspace, delete, tab, escape, enter
            if ([8, 9, 27, 13, 46].indexOf(e.keyCode) !== -1 ||
                // Allow: Ctrl+A, Ctrl+C, Ctrl+V, Ctrl+X
                (e.keyCode === 65 && e.ctrlKey === true) ||
                (e.keyCode === 67 && e.ctrlKey === true) ||
                (e.keyCode === 86 && e.ctrlKey === true) ||
                (e.keyCode === 88 && e.ctrlKey === true) ||
                // Allow: home, end, left, right
                (e.keyCode >= 35 && e.keyCode <= 39)) {
                return;
            }
            // Ensure that it is a number and stop the keypress
            if ((e.shiftKey || (e.keyCode < 48 || e.keyCode > 57)) && (e.keyCode < 96 || e.keyCode > 105) && e.keyCode !== 190) {
                e.preventDefault();
            }
        });
    });
    
    // Initial validation on modal open
    document.getElementById('adjustDesignFactorsModal').addEventListener('show.bs.modal', function() {
        setTimeout(validateDesignFactors, 100); // Small delay to ensure modal is fully rendered
    });
    
    // Initial validation when page loads
    validateDesignFactors();
}

// Call this function when the page loads
document.addEventListener('DOMContentLoaded', function() {
    initializeDesignFactorsValidation();
});

////////////////////////////////
// Excel Export Functionality

document.getElementById('exportExcelButton').addEventListener('click', async () => {
    await exportTestFitToExcel();
});

// Helper function to apply numeric formatting to worksheets
function applyNumericFormatting(worksheet, data) {
    const range = XLSX.utils.decode_range(worksheet['!ref']);

    for (let row = range.s.r; row <= range.e.r; row++) {
        const rowData = data[row];
        if (!rowData) continue;

        for (let col = range.s.c; col <= range.e.c; col++) {
            const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
            const cell = worksheet[cellAddress];
            const originalValue = rowData[col];

            // Only process if the original value in the data array is a number
            if (cell && typeof originalValue === 'number') {
                cell.t = 'n';
                cell.v = originalValue;
                cell.z = '0'; // Integer format
            }
        }
    }
}

async function exportTestFitToExcel() {
    try {
        showAlert('Generating Excel export...', 'primary', true);

        // Fetch test fit data using the same API as quick view
        const response = await fetch(`/user/projects/${projectId}/testFits/${testFitId}/retrieveTestFit`);
        if (!response.ok) throw new Error("Failed to fetch test fit data");

        const retrieveTestFit = await response.json();
        const { testFit, shortRentableUnitOfMeasurement, shortUsableUnitOfMeasurement, shortNetUnitOfMeasurement } = retrieveTestFit;
        const { totals, individualSpaces, otherSpaces } = testFit;

        // Get notes from the textarea
        const notesTextarea = document.getElementById('testFitNotes');
        const notes = notesTextarea ? notesTextarea.value.trim() : '';

        // Create workbook
        const wb = XLSX.utils.book_new();

        // ========== MAIN PROGRAM SHEET ==========
        const programData = [];

        // Add header with test fit name and totals
        programData.push([testFit.name]);
        programData.push([]);
        programData.push(['Total Area:', shortNetUnitOfMeasurement, shortUsableUnitOfMeasurement, shortRentableUnitOfMeasurement]);
        programData.push(['', Math.round(totals.area.net), Math.round(totals.area.usable), Math.round(totals.area.rentable)]);
        programData.push([]);

        // Process Individual Spaces section
        if (individualSpaces && individualSpaces.length > 0) {
            programData.push(['INDIVIDUAL']);
            programData.push([]);  // Empty row to separate category from data
            programData.push(['Space Name', 'Qty', shortNetUnitOfMeasurement, shortUsableUnitOfMeasurement, shortRentableUnitOfMeasurement]);

            let individualTotalNet = 0;
            let individualTotalUsable = 0;
            let individualTotalRentable = 0;

            individualSpaces.forEach(department => {
                const hasWorkstations = department.workstations && department.workstations.length > 0;
                const hasOffices = department.offices && department.offices.length > 0;

                if (hasWorkstations || hasOffices) {
                    // Add department header
                    programData.push([department.departmentName]);

                    // Add workstations
                    if (hasWorkstations) {
                        programData.push(['  Workstations']);
                        department.workstations.forEach(workstation => {
                            if (workstation.finalQty > 0) {
                                individualTotalNet += workstation.areas.net;
                                individualTotalUsable += workstation.areas.usable;
                                individualTotalRentable += workstation.areas.rentable;

                                programData.push([
                                    `    ${workstation.name} - ${workstation.size.toLocaleString()} ${shortNetUnitOfMeasurement}`,
                                    workstation.finalQty, // Number type
                                    Math.round(workstation.areas.net), // Number type
                                    Math.round(workstation.areas.usable), // Number type
                                    Math.round(workstation.areas.rentable) // Number type
                                ]);
                            }
                        });
                    }

                    // Add offices
                    if (hasOffices) {
                        programData.push(['  Offices']);
                        department.offices.forEach(office => {
                            if (office.finalQty > 0) {
                                individualTotalNet += office.areas.net;
                                individualTotalUsable += office.areas.usable;
                                individualTotalRentable += office.areas.rentable;

                                programData.push([
                                    `    ${office.name} - ${office.size.toLocaleString()} ${shortNetUnitOfMeasurement}`,
                                    office.finalQty, // Number type
                                    Math.round(office.areas.net), // Number type
                                    Math.round(office.areas.usable), // Number type
                                    Math.round(office.areas.rentable) // Number type
                                ]);
                            }
                        });
                    }
                }
            });

            // Add Individual subtotal
            programData.push(['Individual Subtotal', '', Math.round(individualTotalNet), Math.round(individualTotalUsable), Math.round(individualTotalRentable)]);
            programData.push([]);
        }

        // Process other spaces by category
        if (otherSpaces && otherSpaces.length > 0) {
            // Group spaces by category
            const categoriesMap = {};

            otherSpaces.forEach(space => {
                if (space.finalQty > 0) {
                    if (!categoriesMap[space.category]) {
                        categoriesMap[space.category] = {
                            categoryName: space.category,
                            subcategories: {},
                            noSubcategory: []
                        };
                    }

                    if (space.subcategory) {
                        if (!categoriesMap[space.category].subcategories[space.subcategory]) {
                            categoriesMap[space.category].subcategories[space.subcategory] = [];
                        }
                        categoriesMap[space.category].subcategories[space.subcategory].push(space);
                    } else {
                        categoriesMap[space.category].noSubcategory.push(space);
                    }
                }
            });

            // Add each category
            Object.values(categoriesMap).forEach(categoryObject => {
                programData.push([categoryObject.categoryName.toUpperCase()]);
                programData.push([]);  // Empty row to separate category from data
                programData.push(['Space Name', 'Qty', shortNetUnitOfMeasurement, shortUsableUnitOfMeasurement, shortRentableUnitOfMeasurement]);

                let categoryTotalNet = 0;
                let categoryTotalUsable = 0;
                let categoryTotalRentable = 0;

                // Add spaces without subcategories
                if (categoryObject.noSubcategory && categoryObject.noSubcategory.length > 0) {
                    categoryObject.noSubcategory.forEach(space => {
                        categoryTotalNet += space.areas.net;
                        categoryTotalUsable += space.areas.usable;
                        categoryTotalRentable += space.areas.rentable;

                        let displayName = space.name;
                        if (space.size) {
                            displayName += ` - ${space.size.toLocaleString()} ${shortNetUnitOfMeasurement}`;
                        }
                        if (space.seats && space.seats > 0) {
                            displayName += ` (${space.seats} seats)`;
                        }

                        programData.push([
                            displayName,
                            space.finalQty, // Number type
                            Math.round(space.areas.net), // Number type
                            Math.round(space.areas.usable), // Number type
                            Math.round(space.areas.rentable) // Number type
                        ]);
                    });
                }

                // Add subcategories
                if (categoryObject.subcategories && Object.keys(categoryObject.subcategories).length > 0) {
                    Object.entries(categoryObject.subcategories).forEach(([subcategoryName, spaces]) => {
                        programData.push([`  ${subcategoryName}`]);
                        spaces.forEach(space => {
                            categoryTotalNet += space.areas.net;
                            categoryTotalUsable += space.areas.usable;
                            categoryTotalRentable += space.areas.rentable;

                            let displayName = space.name;
                            if (space.size) {
                                displayName += ` - ${space.size.toLocaleString()} ${shortNetUnitOfMeasurement}`;
                            }
                            if (space.seats && space.seats > 0) {
                                displayName += ` (${space.seats} seats)`;
                            }

                            programData.push([
                                `    ${displayName}`,
                                space.finalQty, // Number type
                                Math.round(space.areas.net), // Number type
                                Math.round(space.areas.usable), // Number type
                                Math.round(space.areas.rentable) // Number type
                            ]);
                        });
                    });
                }

                // Add category subtotal
                programData.push([`${categoryObject.categoryName} Subtotal`, '', Math.round(categoryTotalNet), Math.round(categoryTotalUsable), Math.round(categoryTotalRentable)]);
                programData.push([]);
            });
        }

        // Create main program worksheet
        const programWs = XLSX.utils.aoa_to_sheet(programData);

        // Apply numeric formatting to the Space Program sheet
        applyNumericFormatting(programWs, programData);

        XLSX.utils.book_append_sheet(wb, programWs, 'Space Program');

        // ========== SUMMARY STATS SHEET ==========
        const summaryData = [];
        summaryData.push(['SUMMARY STATISTICS']);
        summaryData.push([]);

        // Main metrics
        summaryData.push(['Total Headcount:', totals.headcount]);
        summaryData.push(['Individual Seats:', totals.individualSeats.workstations.total + totals.individualSeats.offices.total]);
        summaryData.push(['Collaboration Seats:', totals.collaboration.seats.total]);
        summaryData.push([]);

        // Individual seats breakdown
        summaryData.push(['Individual Seats Breakdown']);
        summaryData.push(['Workstations - Assigned:', totals.individualSeats.workstations.assigned]);
        summaryData.push(['Workstations - Shared:', totals.individualSeats.workstations.shared]);
        summaryData.push(['Workstations - Total:', totals.individualSeats.workstations.total]);
        summaryData.push(['Offices - Assigned:', totals.individualSeats.offices.assigned]);
        summaryData.push(['Offices - Shared:', totals.individualSeats.offices.shared]);
        summaryData.push(['Offices - Total:', totals.individualSeats.offices.total]);
        summaryData.push([]);

        // Collaboration breakdown
        summaryData.push(['Collaboration Breakdown']);
        summaryData.push(['Seats - Enclosed:', totals.collaboration.seats.enclosed]);
        summaryData.push(['Seats - Open:', totals.collaboration.seats.open]);
        summaryData.push(['Seats - Total:', totals.collaboration.seats.total]);
        summaryData.push(['Settings - Enclosed:', totals.collaboration.settings.enclosed]);
        summaryData.push(['Settings - Open:', totals.collaboration.settings.open]);
        summaryData.push(['Settings - Total:', totals.collaboration.settings.total]);

        // Create summary worksheet
        const summaryWs = XLSX.utils.aoa_to_sheet(summaryData);

        // Apply numeric formatting to the Summary Stats sheet
        applyNumericFormatting(summaryWs, summaryData);

        XLSX.utils.book_append_sheet(wb, summaryWs, 'Summary Stats');

        // ========== NOTES SHEET (if notes exist) ==========
        if (notes && notes.length > 0) {
            const notesData = [];
            notesData.push(['NOTES']);
            notesData.push([]);
            notesData.push([notes]);

            const notesWs = XLSX.utils.aoa_to_sheet(notesData);
            XLSX.utils.book_append_sheet(wb, notesWs, 'Notes');
        }

        // Write the workbook
        XLSX.writeFile(wb, `${testFit.name}_TestFit.xlsx`);

        showAlert('Excel export complete', 'success');
    } catch (error) {
        console.error('Error exporting test fit to Excel:', error);
        showAlert('Error generating Excel file', 'danger');
    }
}