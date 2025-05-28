const scenarioId = document.getElementById("data").getAttribute("scenario-id");
let saveOperationInProgress = false;
let calculationOperationInProgress = false;

const pageId = "betaDistribution";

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

function validateInputs() {
    const avgShowUp = document.getElementById("avgShowUp")
    const sdShowUp = document.getElementById("sdShowUp")
    const riskThreshold = document.getElementById("riskThreshold")

    let isValid = true;
    if (avgShowUp.value <= 0) {
        isValid = false
        avgShowUp.value = 1
        showAlert('Average show-up cannot be below 1%', 'warning')
    }
    if (avgShowUp.value >= 100) {
        isValid = false
        avgShowUp.value = 99
        showAlert('Average show-up cannot greater than 99%', 'warning')
    }
    if (sdShowUp.value <= 0) {
        isValid = false
        sdShowUp.value = 1
        showAlert('Average show-up cannot be below 1%', 'warning')
    }
    if (sdShowUp.value >= 100) {
        isValid = false
        sdShowUp.value = 99
        showAlert('Average show-up cannot greater than 99%', 'warning')
    }
    if (riskThreshold.value <= 0) {
        isValid = false
        riskThreshold.value = 1
        showAlert('Average show-up cannot be below 1%', 'warning')
    }
    if (riskThreshold.value >= 100) {
        isValid = false
        riskThreshold.value = 99
        showAlert('Average show-up cannot greater than 99%', 'warning')
    }

    return isValid;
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

let planningShowUpRate = 0;
let planningShowUpRateIsValid = true;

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

let chartInstance;

// Chart Stuff
// Function to render or update the Beta distribution chart
const renderBetaChart = (alpha, beta, planningShowUpRate) => {
    const ctx = document.getElementById('betaChart').getContext('2d');

    // Generate Beta distribution data points with x and y coordinates
    const dataPoints = [];
    for (let x = 0; x <= 1; x += 0.01) {
        const y = jStat.beta.pdf(x, alpha, beta);
        dataPoints.push({ x: x * 100, y: y }); // x in percentages (0 to 100)
    }

    // Destroy the existing chart instance if it exists
    if (chartInstance) {
        chartInstance.destroy();
    }

    // Define the plugin to draw the vertical dotted line and label
    const verticalLinePlugin = {
        id: 'verticalLinePlugin',
        afterDraw: (chart) => {
            const ctx = chart.ctx;
            const xScale = chart.scales.x;
            const yScale = chart.scales.y;

            // Get the pixel position for the planningShowUpRate
            const xValue = planningShowUpRate; // e.g., 85
            const xPixel = xScale.getPixelForValue(xValue);

            // Draw the vertical dotted line
            ctx.save();
            ctx.beginPath();
            ctx.setLineDash([5, 5]); // Dotted line pattern: [dash length, space length]
            ctx.moveTo(xPixel, yScale.top);
            ctx.lineTo(xPixel, yScale.bottom);
            ctx.lineWidth = 2;
            ctx.strokeStyle = 'red';
            ctx.stroke();

            // Draw the label at the top
            ctx.setLineDash([]); // Reset line dash pattern
            ctx.font = '12px Arial';
            ctx.fillStyle = 'red';
            ctx.textAlign = 'center';
            const labelText = `Planning Show-Up Rate: ${planningShowUpRate}%`;
            ctx.fillText(labelText, xPixel, yScale.top - 10); // Position label above the chart

            ctx.restore();
        }
    };

    // Create the chart
    chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            datasets: [
                {
                    label: 'Beta Distribution',
                    data: dataPoints, // Data points with { x, y } format
                    fill: 'origin',
                    backgroundColor: 'rgba(149, 218, 246, 0.5)', // Light blue fill with opacity
                    borderColor: '#4da5cd', // Curve color
                    borderWidth: 2,
                    tension: 0.1,
                    pointRadius: 0,
                }
            ]
        },
        options: {
            layout: {
                padding: {
                    top: 30, // Add padding at the top for the label
                    right: 30
                }
            },
            plugins: {
                legend: {
                    display: false // Hide legend
                },
                tooltip: {
                    enabled: false // Disable tooltip on hover
                },
            },
            scales: {
                x: {
                    type: 'linear',
                    min: 0,
                    max: 100,
                    title: {
                        display: true,
                        text: 'Show-Up Rate (%)'
                    }
                },
                y: {
                    ticks: {
                        display: false // Hide y-axis numbers
                    },
                    title: {
                        display: true,
                        text: 'Probability Density'
                    }
                }
            },
            elements: {
                line: {
                    borderJoinStyle: 'round',
                }
            }
        },
        plugins: [verticalLinePlugin] // Register the plugin here
    });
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
        const { planningShowUp, sharingRatio, alpha, beta } = calculations;
        dsr = sharingRatio;
        planningShowUpRate = planningShowUp; // Store the latest planning show-up rate
        populateCalculations(planningShowUp, sharingRatio, alpha, beta);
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
        if (!validateInputs()) {
            console.log("Escaped save settings due to invalid input")
            return
        }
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

const savePlanningShowUp = async (planningShowUp) => {
    try {
        beginOperation();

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
    } finally {
        endOperation();
    }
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

const acceptPlanningShowUpButton = document.getElementById("acceptPlanningShowUp");
acceptPlanningShowUpButton.addEventListener("click", async () => {
    checkPlanningShowUpValidity(planningShowUpRate)
    if (planningShowUpRateIsValid === true) {
        await savePlanningShowUp(planningShowUpRate);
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

const checkPlanningShowUpValidity = (planningShowUp) => {
    if (planningShowUp && planningShowUp >= 1 && planningShowUp <= 100) {
        planningShowUpRateIsValid = true;
    } else {
        planningShowUpRateIsValid = false;
    }
}

// const populateCalculations = (planningShowUp, sharingRatio) => {
//     const planningShowUpText = document.getElementById("planningShowUp");
//     const sharingRatioText = document.getElementById("sharingRatio");
//     const sharingExplainerText = document.getElementById("sharingExplainer");

//     planningShowUpText.innerText = `${planningShowUp}%`
//     sharingRatioText.innerText = `${sharingRatio} : 1.00`
//     sharingExplainerText.innerText = `${sharingRatio} people for every 1 individual seat`
// }

// Update `populateCalculations` to include renderBetaChart
const populateCalculations = (planningShowUp, sharingRatio, alpha, beta) => {
    const planningShowUpText = document.getElementById("planningShowUpRate");
    const sharingRatioText = document.getElementById("sharingRatio");
    const sharingExplainerText = document.getElementById("sharingExplainer");

    planningShowUpText.innerText = `${planningShowUp}%`;
    sharingRatioText.innerText = `${sharingRatio} : 1.00`;
    sharingExplainerText.innerText = `${sharingRatio} people for every 1 individual seat`;

    // Call renderBetaChart with the alpha and beta values
    renderBetaChart(alpha, beta, planningShowUp);
};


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









