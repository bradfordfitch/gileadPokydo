const scenarioId = document.getElementById("data").getAttribute("scenario-id");
let saveOperationInProgress = false;
let calculationOperationInProgress = false;

function beginSaveOperation() {
    if (saveOperationInProgress) {
        console.log('Please wait for the save operation to finish.');
        return false;
    } else {
        saveOperationInProgress = true;
        return true;
    }
}

function beginCalculationOperation() {
    if (calculationOperationInProgress) {
        console.log('Please wait for the calculation operation to finish.');
        return false;
    } else {
        calculationOperationInProgress = true;
        return true;
    }
}

function endSaveOperation() {
    saveOperationInProgress = false;
}

function endCalculationOperation() {
    calculationOperationInProgress = false;
}

const avgShowUpInput = document.getElementById("avgShowUp")
const sdShowUpInput = document.getElementById("sdShowUp")
const riskThresholdInput = document.getElementById("riskThreshold")

let dsr = 1;
let dsrIsValid = true;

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



// Debounce function using let/const and arrow functions
const debounce = (func, wait, immediate) => {
    let timeout;
    return (...args) => {
      const context = this;
      const later = () => {
        timeout = null;
        if (!immediate) func.apply(context, args);
      };
      const callNow = immediate && !timeout;
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
      if (callNow) func.apply(context, args);
    };
  };

//////////////////////////////////

const saveSetting = () => {
    return new Promise((resolve, reject) => {
        if (!beginSaveOperation()) {
            return reject('Save operation in progress');
        }
        lockInputs('setting');

        const avgShowUp = document.getElementById("avgShowUp").value.trim();
        const sdShowUp = document.getElementById("sdShowUp").value.trim();
        const riskThreshold = document.getElementById("riskThreshold").value.trim();

        if (!avgShowUp || !sdShowUp || !riskThreshold) {
            showAlert('All fields are required', 'danger');
            endSaveOperation();
            unlockInputs('setting');
            return reject('Blank inputs');
        }

        fetch(`/user/scenarios/${scenarioId}/occupancyPlanner/fullTimeInOffice/betaDistribution/save`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ avgShowUp, sdShowUp, riskThreshold })
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            return response.json();
        })
        .then(() => {
            showAlert('Assumptions saved to scenario', 'success');
            resolve();
        })
        .catch(error => {
            console.log(error);
            showAlert('Error updating', 'danger');
            reject(error);
        })
        .finally(() => {
            endSaveOperation();
            unlockInputs('setting');
        });
    });
}

// Modified getCalculations
const getCalculations = async () => {
    if (!beginCalculationOperation()) {
        return;
    }

    const avgShowUp = document.getElementById("avgShowUp").value.trim();
    const sdShowUp = document.getElementById("sdShowUp").value.trim();
    const riskThreshold = document.getElementById("riskThreshold").value.trim();

    if (!avgShowUp || !sdShowUp || !riskThreshold) {
        showAlert('All fields are required', 'danger');
        endCalculationOperation();
        unlockInputs('setting');
        return;
    }

    fetch(`/user/scenarios/${scenarioId}/occupancyPlanner/fullTimeInOffice/betaDistribution/calculate`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ avgShowUp, sdShowUp, riskThreshold })
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        return response.json();
    })
    .then(calculations => {
        const { planningShowUp, sharingRatio } = calculations;
        dsr = sharingRatio;
        populateCalculations(planningShowUp, sharingRatio);
    })
    .catch(error => {
        console.log(error);
        showAlert('Error updating', 'danger');
    })
    .finally(() => {
        endCalculationOperation();
    });
}

// Modified debouncedSaveSetting
const debouncedSaveSetting = debounce(async (event) => {
    try {
        await saveSetting();
        await getCalculations();
        console.log("Save and Calculation operations completed.");
    } catch (error) {
        console.log("Error during saveSetting or getCalculations:", error);
    }
}, 1500);

// Event listener for input changes
document.querySelectorAll(".setting").forEach(setting => {
    setting.addEventListener("input", debouncedSaveSetting);
});

document.addEventListener("DOMContentLoaded", () => {
    getCalculations();
})

const saveSharingRatio = (dsr) => {
    fetch(`/user/scenarios/${scenarioId}/occupancyPlanner/saveSharingRatio`, {
        method: 'PUT', 
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ sharingRatio: dsr })
    })
    .then(response => {
        if (!response.ok) {
          throw new Error('Network response was not ok');
        }
        return response.json();
    })
    .then(response => {
        const { projectId, isMasterProject, flow } = response;

        // Redirection logic based on isMasterProject and flow
        if (isMasterProject) {
            window.location.href = `/user/assumptions/presets/${scenarioId}`;
        } else {
            if (flow === "Headcount") {
                window.location.href = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seats`;
            } else {
                window.location.href = `/user/projects/${projectId}/scenarios/${scenarioId}/area`;
            }
        }
    })
    .catch(error => {
        console.log(error)
        showAlert(`Error updating`, 'danger');
    })
    .finally(() => {
        endOperation();
        showAlert(`Sharing ratio saved to scenario`, 'success');
    });
}

const acceptSharingRatioButton = document.getElementById("acceptSharingRatio")
acceptSharingRatioButton.addEventListener("click", () => {
    checkSharingRatioValidity(dsr)
    if (dsrIsValid === true) {
        saveSharingRatio(dsr);
    } else {
        showAlert("Invalid sharing ratio", "danger")
    }
})

const checkSharingRatioValidity = (dsr) => {
    if (dsr && dsr >= 1 && dsr <= 3) {
        dsrIsValid = true
    } else {
        dsrIsValid = false
    }
}

const populateCalculations = (planningShowUp, sharingRatio) => {
    const planningShowUpText = document.getElementById("planningShowUp");
    const sharingRatioText = document.getElementById("sharingRatio");
    const sharingExplainerText = document.getElementById("sharingExplainer");

    planningShowUpText.innerText = `${planningShowUp}%`
    sharingRatioText.innerText = `${sharingRatio} : 1.00`
    sharingExplainerText.innerText = `${sharingRatio} people for every 1 individual seat`
}

// Protect form while saving
const lockInputs = (specificClass) => {
    console.log("Locking inputs");
    document.querySelectorAll(`.${specificClass}`).forEach(input => {
      input.disabled = true; // Disable the input
      console.log("Input disabled: ", input);
    });
  }
  
const unlockInputs = (specificClass) => {
    console.log("Unlocking inputs");
    document.querySelectorAll(`.${specificClass}`).forEach(input => {
        input.disabled = false; // Enable the input
        console.log("Input enabled: ", input);
    });
}

let operationInProgress = false;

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









