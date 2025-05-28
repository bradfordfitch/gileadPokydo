const scenarioId = document.getElementById("data").getAttribute("scenario-id");
let weightedAverageDays = document.getElementById("data").getAttribute("weightedAverageDays");
let wfhDataIsValid = true;
let sharingRatio = 1;
let planningShowUpRate = 100;

const pageId = "empSeg_minDays";

let saveInputsInProgress = false;

let dsrIsValid = true; // Data Sharing Ratio validity flag
let planningShowUpRateIsValid = true; // Planning Show-Up Rate validity flag

function beginSaveInputsOperation() {
    if (saveInputsInProgress) {
        console.log('Please wait for the calculation operation to finish.');
        return false;
    } else {
        saveInputsInProgress = true;
        return true;
    }
}

function endSaveInputsOperation() {
    saveInputsInProgress = false;
}

// Event Listener for making input changes
document.querySelectorAll(".setting").forEach(setting => {
    let changeTimer;  // Timer identifier
    const changeDelay = 3500; // 1.5 seconds delay

    setting.addEventListener("input", function() {
        clearTimeout(changeTimer); // Clear any previous timer
        
        if (this.id === "minDays") {
            // Validate and enforce integer values
            if (!Number.isInteger(Number(this.value))) {
                this.value = Math.round(this.value);
                showAlert("Required days must be a whole number.", "warning");
            }

            // Validate the input value
            if (this.value > 4) {
                this.value = 4;
                showAlert("Required days cannot be above 4.", "warning");
            } else if (this.value < 1) {
                this.value = 1;
                showAlert("There must be at least one required day.", "warning");
            }
        } else {
            // Validate the input value
            if (this.value > 100) {
                this.value = 100;
                showAlert("Cannot be above 100%", "warning");
            } else if (this.value < 0) {
                this.value = 0;
                showAlert("Cannot be below 0%", "warning");
            }
        }
        
        changeTimer = setTimeout(() => {
            checkTotalWfh();
            if (wfhDataIsValid) {
                updateWeightedAverageBadge(calcWeightedAverage())
                saveData(packageData())
            }
        }, changeDelay);
    });
});

const calcWeightedAverage = () => {
    const zeroDays = Number(document.getElementById("0wfh").value)
    const oneDay = Number(document.getElementById("1wfh").value)
    const twoDays = Number(document.getElementById("2wfh").value)
    const threeDays = Number(document.getElementById("3wfh").value)
    const fourDays = Number(document.getElementById("4wfh").value)
    const fiveDays = Number(document.getElementById("5wfh").value)

    weightedAverageDays = (0 * zeroDays / 100 + 1 * oneDay / 100 + 2 * twoDays / 100 + 3 * threeDays / 100 + 4 * fourDays / 100 + 5 * fiveDays / 100).toFixed(2)

    return weightedAverageDays
}

const updateWeightedAverageBadge = (wAvg) => {
    const badge = document.getElementById("avgDaysBadge")
    badge.innerText = `wAVG: ${wAvg} days/wk`

    badge.classList.remove('text-bg-secondary')
    badge.classList.add('text-bg-success')

    setTimeout(() => {
        badge.classList.remove('text-bg-success')
        badge.classList.add('text-bg-secondary')
    }, 3000)

}

const checkTotalWfh = () => {
    const zeroDays = Number(document.getElementById("0wfh").value)
    const oneDay = Number(document.getElementById("1wfh").value)
    const twoDays = Number(document.getElementById("2wfh").value)
    const threeDays = Number(document.getElementById("3wfh").value)
    const fourDays = Number(document.getElementById("4wfh").value)
    const fiveDays = Number(document.getElementById("5wfh").value)

    const total = zeroDays + oneDay + twoDays + threeDays + fourDays + fiveDays

    console.log("Total: ", total)

    if (total > 100 || total < 99) {
        if (wfhDataIsValid === true) {
            wfhDataIsValid = false
            // console.log("wfhDataIsValid: ", wfhDataIsValid)
            showAlert(`Your work from home appetite data total is ${total}%. Please make sure it sums up to 100%`, 'warning', true)
        } else {
            showAlert(`Your work from home appetite data total is ${total}%. Please make sure it sums up to 100%`, 'warning', true)
        }
    } else {
        wfhDataIsValid = true;
        showAlert('', 'success', false, true)
    }
}

// Compliance Listener 
// let complianceChangeTimer;  // Timer identifier
// const complianceChangeDelay = 2000; // 1.5 seconds delay

// document.getElementById("compliance").addEventListener("input", () => {
//     clearTimeout(complianceChangeTimer); // Clear any previous timer
//     complianceChangeTimer = setTimeout(() => {
//         saveData(packageData());
//     }, complianceChangeDelay);
// })



// Min Days Listener


const packageData = () => {
    let data;

    if (wfhDataIsValid) {
        
        data = {
            wfhPreference: {
                zeroDays: Number(document.getElementById("0wfh").value),
                oneDay: Number(document.getElementById("1wfh").value),
                twoDays: Number(document.getElementById("2wfh").value),
                threeDays: Number(document.getElementById("3wfh").value),
                fourDays: Number(document.getElementById("4wfh").value),
                fiveDays: Number(document.getElementById("5wfh").value)
            },
            minDays: Number(document.getElementById("minDays").value),
            compliance: Number(document.getElementById("compliance").value),
        }

        console.log("data:")
        console.log(data)
        return data
    }
}

let showUpChartInstance;

function createShowUpChart(data) {
    const ctx = document.getElementById('showUpChart').getContext('2d');

    // Destroy the existing chart instance if it exists
    if (showUpChartInstance) {
        showUpChartInstance.destroy();
    }

    // Data for each day of the week
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    const showUpData = [data.mon, data.tues, data.wed, data.thur, data.fri];

    // Find the maximum value(s) for highlighting
    const maxShowUp = Math.max(...showUpData);

    // Set background colors, highlighting the max days
    const backgroundColors = showUpData.map(value => 
        value === maxShowUp ? 'rgba(255, 99, 132, 0.6)' : 'rgba(54, 162, 235, 0.6)'
    );
    
    const borderColors = showUpData.map(value => 
        value === maxShowUp ? 'rgba(255, 99, 132, 1)' : 'rgba(54, 162, 235, 1)'
    );

    // Create the Chart.js bar chart and assign it to the chart instance variable
    showUpChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: days,
            datasets: [{
                label: 'Expected Show-Up %',
                data: showUpData,
                backgroundColor: backgroundColors,
                borderColor: borderColors,
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            layout: {
                padding: {
                    top: 20 // Adjust this value as needed to fit your labels
                }
            },
            scales: {
                y: {
                    display: false, // Hide the y-axis
                }
            },
            plugins: {
                legend: {
                    display: false // Hide legend if it's not needed
                },
                tooltip: {
                    callbacks: {
                        label: (context) => `${context.raw}%`
                    }
                },
                // This plugin will display the values above the bars
                datalabels: {
                    anchor: 'end',
                    align: 'end',
                    formatter: (value) => `${value}%`,
                    color: '#000',
                    font: {
                        weight: 'bold',
                        size: 12
                    }
                }
            }
        },
        plugins: [ChartDataLabels] // Register the ChartDataLabels plugin
    });
}

const saveData = (data) => {
    if (!beginSaveInputsOperation()) {
        return;
    }

    lockInputs();

    showAlert("Saving your assumptions", "primary", true)

    fetch(`/user/scenarios/${scenarioId}/occupancyPlanner/minDays/employeeSegmentation/save`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ data })
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        return response.json(); // Parse the JSON from the response
    })
    .then(data => {
        console.log("Data Received: ", data.outputData); // Access outputData from parsed JSON
        showAlert('Saved', 'success');
        createShowUpChart(data.outputData);
        document.getElementById("sharingRatio").innerText = `${data.outputData.sharingRatio} : 1.00`
        document.getElementById("planningShowUpRate").innerText = `${data.outputData.max}%`
        sharingRatio = data.outputData.sharingRatio
        planningShowUpRate = data.outputData.max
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

document.addEventListener("DOMContentLoaded", () => {
    saveData(packageData());
})

const showAlert = (message, type, isLoading = false, showIcon = false) => {
    const alertPlaceholder = document.getElementById('alertPlaceholder');
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} fade show`;
    alert.role = 'alert';

    // Add the checkmark icon if `showIcon` is true
    if (showIcon) {
        message = `<i class="fa-solid fa-check"></i> ` + message;
    }

    if (isLoading) {
        message += ` <div class="spinner-border spinner-border-sm" role="status"></div>`;
    }

    alert.innerHTML = `
        ${message}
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
