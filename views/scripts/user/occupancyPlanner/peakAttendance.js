const scenarioId = document.getElementById("data").getAttribute("scenario-id");
const policyVariation = document.getElementById("data").getAttribute("policy-variation");
let currentMethod = '';

const pageId = "peakAttendance";

let sharingRatio;
let planningShowUpRate = 100;

let saveOperationInProgress = false;
let saveInputsInProgress = false;

let dsrIsValid = true; // Data Sharing Ratio validity flag
let planningShowUpRateIsValid = true; // Planning Show-Up Rate validity flag

function beginSaveOperation() {
    if (saveOperationInProgress) {
        console.log('Please wait for the save operation to finish.');
        return false;
    } else {
        saveOperationInProgress = true;
        return true;
    }
}

function beginSaveInputsOperation() {
    if (saveInputsInProgress) {
        console.log('Please wait for the calculation operation to finish.');
        return false;
    } else {
        saveInputsInProgress = true;
        return true;
    }
}

function endSaveOperation() {
    saveOperationInProgress = false;
}

function endSaveInputsOperation() {
    saveInputsInProgress = false;
}

//////////////////////////////////



// Changing between type of peak calculation
document.querySelectorAll(".methods").forEach((method) => {
    method.addEventListener("click", () => {
        if (method.classList.contains("btn-outline-dark")) {
            const shorthand = method.getAttribute("shorthand")
            // console.log("Shorthand: ", shorthand)
            saveMethod(shorthand)
            // retrieveCalculationMethods();
            turnOffSelected();
            displayCorrespondingCalculation(shorthand)
            method.classList.remove("btn-outline-dark")
            method.classList.add("btn-dark")
            method.classList.add("selected")
            method.innerHTML = 'Selected <i class="bi bi-check-circle"></i>'
            document.getElementById(`card-${shorthand}`).classList.add('selectedCard')

            if (shorthand === 'dotw-peak') {
                currentMethod = 'dotwPeak'
                document.getElementById("planningShowUp").classList.add('d-none')
            } else {
                currentMethod = 'overallPeak'
            }

            calculateSharing(packageData(currentMethod))
        } else {
            method.classList.remove("btn-dark")
            method.classList.remove("selected")
            method.classList.add("btn-outline-dark")
        }
    })
})

// Helper Function to turn off a method card if need be
const turnOffSelected = () => {
    const selected = document.querySelector(".selected")

    if (selected) {
        // console.log("Found one selected...turning it off")
        selected.classList.remove("selected")
        selected.classList.remove("btn-dark")
        selected.classList.add("btn-outline-dark")
        selected.innerHTML = 'Select'
     
        const shorthand = selected.getAttribute("shorthand")
        document.getElementById(`card-${shorthand}`).classList.remove('selectedCard')
    }
}

// Save Method to scenario object
const saveMethod = (shorthand) => {
    if (!beginSaveOperation()) {
        return ;
    }

    showAlert("Saving peak attendance method variation", "primary", true)

    const policyVariation = shorthand === "overall-peak" ? "overallPeak" : "dotwPeak" 

    fetch(`/user/scenarios/${scenarioId}/occupancyPlanner/savePolicyVariation`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ policyVariation })
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        showAlert('Saved', 'success');
    })
    .catch(error => {
        console.log(error);
        showAlert('Error updating', 'danger');
    })
    .finally(() => {
        endSaveOperation();
    });
}

// Display the right inputs based on the selected method
const displayCorrespondingCalculation = (shorthand) => {
    document.querySelectorAll('.inputSections').forEach(section => {
        if (section.getAttribute("shorthand") === shorthand) {
            if (section.classList.contains('d-none')) {
                section.classList.remove("d-none")
            }
        } else {
            if (!section.classList.contains('d-none')) {
                section.classList.add("d-none")
            }
        }        
    })
}

// Change DotW Label Button based on status of form-check
const checkBoxes = document.querySelectorAll(".form-check-input").forEach(checkBox => {
    checkBox.addEventListener('change', () => {
        const dotw = checkBox.getAttribute("dotw")
        const dotwInput = document.getElementById(`${dotw}Peak`)
        const dotwLabel = document.getElementById(`${dotw}Label`)
        if (checkBox.checked) {
            dotwInput.disabled = false
            dotwLabel.classList.remove('btn-outline-secondary')
            dotwLabel.classList.add('btn-primary')
        } else {
            dotwInput.disabled = true
            dotwLabel.classList.remove('btn-primary')
            dotwLabel.classList.add('btn-outline-secondary')
        }
    })
})

// 


// Package Data for Calculations
const packageData = (currentMethod) => {
    console.log("**Hit package data function")
    let packagedData;
    if (currentMethod === 'overallPeak') {
        const overallPeak = document.getElementById("rawPeak").value ? document.getElementById("rawPeak").value : 0 
        packagedData = {overallPeak}
    } else {
        const mon = {include: document.getElementById("monCheckBox").checked, value: document.getElementById("monPeak").value ? Number(document.getElementById("monPeak").value) : 0 }
        const tues = {include: document.getElementById("tuesCheckBox").checked, value: document.getElementById("tuesPeak").value ? Number(document.getElementById("tuesPeak").value) : 0 }
        const wed = {include: document.getElementById("wedCheckBox").checked, value: document.getElementById("wedPeak").value ? Number(document.getElementById("wedPeak").value) : 0 }
        const thur = {include: document.getElementById("thurCheckBox").checked, value: document.getElementById("thurPeak").value ? Number(document.getElementById("thurPeak").value) : 0 }
        const fri = {include: document.getElementById("friCheckBox").checked, value: document.getElementById("friPeak").value ? Number(document.getElementById("friPeak").value) : 0 }
        packagedData = {mon, tues, wed, thur, fri}
    }
    console.log("PACKAGED DATA FROM FUNCTION: ", packagedData)
    return packagedData
}

const savePackagedData = (packagedData) => {
    if (!beginSaveInputsOperation()) {
        return;
    }

    lockInputs();
    showAlert("Saving your assumptions", "primary", true)

    fetch(`/user/scenarios/${scenarioId}/occupancyPlanner/peakAttendance/save`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ packagedData, currentMethod })
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        showAlert('Saved', 'success');
    })
    .catch(error => {
        console.log(error);
        showAlert('Error saving', 'danger');
    })
    .finally(() => {
        endSaveInputsOperation();
        unlockInputs();
    });
}

const showSharingInfo = (show) => {
    if (show) {
        document.getElementById("resultingCalculations").classList.remove("d-none")
    } else {
        document.getElementById("resultingCalculations").classList.add("d-none")
    }
}

const calculateSharing = (packagedData) => {
    // console.log("Packaged data in calculate sharing: ", packagedData)
    // console.log("Keys: ", Object.keys(packagedData))
    if (Object.keys(packagedData).includes('overallPeak')) {
        document.getElementById("planningShowUp").classList.add("d-none");

        console.log("Overall: ", packagedData['overallPeak'])
        if (packagedData['overallPeak'] <= 100 && packagedData['overallPeak'] > 0) {
            sharingRatio = (1 / (packagedData['overallPeak']/100)).toFixed(2)
            document.getElementById("sharingExplainer").innerText = `${sharingRatio} people for every 1 individual seat`
            document.getElementById("sharingRatio").innerText = `${sharingRatio} : 1.00`
            document.getElementById("planningShowUpRate").innerText = `${Math.round(packagedData['overallPeak'])}%`

            planningShowUpRate = Math.round(packagedData['overallPeak']);
            showSharingInfo(true)
        } else {
            showSharingInfo(false)
        }
    } else {
        if (document.getElementById("planningShowUp").classList.contains("d-none")) {
            document.getElementById("planningShowUp").classList.remove("d-none");
        }
        let numDays = 0;
        let showUpSum = 0;

        for (let day in packagedData) {
            if (packagedData[day]['include'] === true) {
                numDays += 1;
                showUpSum += packagedData[day]['value']
            }
        }

        const planningShowUp = Math.round(showUpSum / numDays)

        if (planningShowUp <= 100 && planningShowUp > 0) {
            sharingRatio = (1 / (planningShowUp / 100)).toFixed(2)
            document.getElementById("sharingExplainer").innerText = `${sharingRatio} people for every 1 individual seat`
            document.getElementById("planningShowUp").innerText = `AVG: ${planningShowUp}%`
            document.getElementById("sharingRatio").innerText = `${sharingRatio} : 1.00`
            
            document.getElementById("planningShowUpRate").innerText = `${planningShowUp}%`
            planningShowUpRate = planningShowUp;

            showSharingInfo(true)
        } else {
            showSharingInfo(false)
        }
        
        
    }

    checkSharingRatioValidity(sharingRatio);
}

// Event Listener for making input changes
document.querySelectorAll(".checkBoxSetting").forEach(setting => {
    let changeTimer;  // Timer identifier
    const changeDelay = 3500; // 1.5 seconds delay

    setting.addEventListener("change", () => {
        clearTimeout(changeTimer); // Clear any previous timer
        changeTimer = setTimeout(() => {
            const packagedData = packageData(currentMethod);
            savePackagedData(packagedData);
            calculateSharing(packagedData);
        }, changeDelay);
    });
});

document.querySelectorAll(".setting").forEach(setting => {
    let typingTimer;  // Timer identifier
    const typingDelay = 3500; // 1.5 seconds delay

    setting.addEventListener("input", function() {
        clearTimeout(typingTimer); // Clear any previous timer

        // Validate the input value
        if (this.value > 100) {
            this.value = 100;
            showAlert("Attendance cannot be above 100%", "warning");
        } else if (this.value < 0) {
            this.value = 0;
            showAlert("Attendance cannot be below 0%", "warning");
        }

        // Set the timer for delayed execution of save and calculation functions
        typingTimer = setTimeout(() => {
            const packagedData = packageData(currentMethod);
            savePackagedData(packagedData);
            calculateSharing(packagedData);
        }, typingDelay);
    });
});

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
    checkSharingRatioValidity(sharingRatio)
    if (dsrIsValid === true) {
        saveSharingRatio(sharingRatio);
    } else {
        showAlert("Invalid sharing ratio. Sharing ratios should be be between 1.00:1.00 and 3.00:1.00", "danger")
    }
})

const checkSharingRatioValidity = (dsr) => {
    if (dsr && dsr >= 1 && dsr <= 3) {
        dsrIsValid = true;
        acceptSharingRatioButton.disabled = false;
        console.log("DSR is valid");
    } else {
        dsrIsValid = false;
        acceptSharingRatioButton.disabled = true;
        console.log("DSR not valid");
    }
}

// On Load, check if there is an active policyVariation, if so set currentPolicy to it
document.addEventListener("DOMContentLoaded", () => {
    if (policyVariation === 'overallPeak' || policyVariation === 'dotwPeak') {
        currentMethod = policyVariation;
        calculateSharing(packageData(currentMethod))
    }

    checkSharingRatioValidity(sharingRatio)
})

// Protect form while saving
const lockInputs = () => {
    console.log("Locking inputs");
    document.querySelectorAll('input').forEach(input => {
      input.disabled = true; // Disable the input
    //   console.log("Input disabled: ", input);
    });
}
  
const unlockInputs = () => {
    console.log("Unlocking inputs");
    document.querySelectorAll('input').forEach(input => {
      input.disabled = false; // Enable the input
    //   console.log("Input enabled: ", input);
    });
}


const savePlanningShowUp = async (planningShowUp) => {
    try {
        const response = await fetch(`/user/scenarios/${scenarioId}/occupancyPlanner/savePlanningShowUp`, {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({planningShowUp})
        })

        if (!response.ok) {
            throw new Error('Network response was not ok');
        }

        const responseData = await response.json();
        console.log("Response: ", responseData);
        
        const { projectId, isMasterProject, flow } = responseData;

        console.log("Project ID:", projectId);
        console.log("Is Master Project:", isMasterProject);
        console.log("Flow:", flow);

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
    
    } catch (error) {
        console.log(error)
        showAlert(`Error updating`, 'danger');
    } 
}

const checkPlanningShowUpValidity = (planningShowUp) => {
    if (planningShowUp && planningShowUp >= 1 && planningShowUp <= 100) {
        planningShowUpRateIsValid = true;
    } else {
        planningShowUpRateIsValid = false;
    }
}

const acceptPlanningShowUpButton = document.getElementById("acceptPlanningShowUp");
acceptPlanningShowUpButton.addEventListener("click", async () => {
    checkPlanningShowUpValidity(planningShowUpRate)
    if (planningShowUpRateIsValid === true) {
        await savePlanningShowUp(planningShowUpRate);
    } else {
        showAlert("Invalid sharing ratio", "danger")
    }
})