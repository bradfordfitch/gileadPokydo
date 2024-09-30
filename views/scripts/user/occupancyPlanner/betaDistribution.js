const projectId = document.getElementById("data").getAttribute("project-id");
const scenarioId = document.getElementById("data").getAttribute("scenario-id");
let operationInProgress = false;

const avgShowUpInput = document.getElementById("avgShowUp")
const sdShowUpInput = document.getElementById("avgShowUp")
const riskThresholdInput = document.getElementById("riskThreshold")

const getCalculations = (avgShowUpInput, sdShowUpInput, riskThresholdInput) => {
    const avgShowUpInput = avgShowUpInput.value
    const sdShowUpInput = sdShowUpInput.value
    const riskThresholdInput = riskThresholdInput.value

    
}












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

function beginOperation() {
    if (operationInProgress) {
      console.log('Please wait for the current operation to finish.');
      return false;
    } else {
      operationInProgress = true;
      // Usually, you would show some loading indicator to the user here.
      return true;
    }
}

function endOperation() {
    operationInProgress = false;
}