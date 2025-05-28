const scenarioId = document.getElementById("data").getAttribute("scenario-id");
let hasShift = document.getElementById("data").getAttribute("hasShift") === 'true';
let numShifts = Number(document.getElementById("data").getAttribute("numShifts"));
let weightedAverageDays = document.getElementById("data").getAttribute("weightedAverageDays");
let wfhDataIsValid = true;
let portionsAreValid = true

const pageId = "empSeg_specDaysMinDays";

let sharingRatio = 1;
let planningShowUpRate = 100;

let currentMaxSpecifiedDays = Number(document.getElementById("data").getAttribute("maxSpecifiedDays"));
let currentMinDays = Number(document.getElementById("minDays").value)

let minMinDays = currentMaxSpecifiedDays + 1
let maxAllowedSpecificDays = currentMinDays - 1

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
document.querySelectorAll(".wfhPreference").forEach(setting => {
    let changeTimer;  // Timer identifier
    const changeDelay = 3500; // 1.5 seconds delay

    setting.addEventListener("input", function() {
        clearTimeout(changeTimer); // Clear any previous timer

        // Validate the input value
        if (this.value > 100) {
            this.value = 100;
            showAlert("Attendance cannot be above 100%", "warning");
        } else if (this.value < 0) {
            this.value = 0;
            showAlert("Attendance cannot be below 0%", "warning");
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

let checkedDays = {
    p1: 0,
    p2: 0,
    p3: 0,
    p4: 0
};

const updateDayLabel = (dotw) => {
    // Update the DotW label button based on current state across all shifts for that day
    const dotwLabel = document.getElementById(`${dotw}Label`);
    const allCheckBoxesForDay = document.querySelectorAll(`.form-check-input[dotw='${dotw}']`);
    const isAnyChecked = Array.from(allCheckBoxesForDay).some(cb => cb.checked);

    if (isAnyChecked) {
        dotwLabel.classList.remove('btn-outline-secondary');
        dotwLabel.classList.add('btn-primary');
    } else {
        dotwLabel.classList.remove('btn-primary');
        dotwLabel.classList.add('btn-outline-secondary');
    }
}

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll('.form-check-input[shift="1"]').forEach(day => {
        console.log(day)
        if (day.checked) {
            checkedDays['p1'] += 1
        }
    })

    document.querySelectorAll('.form-check-input[shift="2"]').forEach(day => {
        if (day.checked) {
            checkedDays['p2'] += 1
        }
    })

    document.querySelectorAll('.form-check-input[shift="3"]').forEach(day => {
        if (day.checked) {
            checkedDays['p3'] += 1
        }
    })

    document.querySelectorAll('.form-check-input[shift="4"]').forEach(day => {
        if (day.checked) {
            checkedDays['p4'] += 1
        }
    })

    // console.log("Checked Days:")
    // console.log(checkedDays)

    updateDayLabel('mon');
    updateDayLabel('tues');
    updateDayLabel('wed');
    updateDayLabel('thur');
    updateDayLabel('fri');
})



// Change DotW Label Button based on status of form-check
// Assuming maxAllowedSpecificDays is already defined
document.querySelectorAll(".form-check-input").forEach(checkBox => {
    // let changeTimer;  // Timer identifier
    // const changeDelay = 3500; // 1.5 seconds delay

    checkBox.addEventListener('change', () => {
        // clearTimeout(changeTimer); // Clear any previous timer

        const dotw = checkBox.getAttribute("dotw");
        const shift = `p${checkBox.getAttribute('shift')}`; // 'p1', 'p2', etc.
        
        // Update the DotW label button based on current state across all shifts for that day
        updateDayLabel(dotw);
        
        // const dotwLabel = document.getElementById(`${dotw}Label`);
        // const allCheckBoxesForDay = document.querySelectorAll(`.form-check-input[dotw='${dotw}']`);
        // const isAnyChecked = Array.from(allCheckBoxesForDay).some(cb => cb.checked);

        // if (isAnyChecked) {
        //     dotwLabel.classList.remove('btn-outline-secondary');
        //     dotwLabel.classList.add('btn-primary');
        // } else {
        //     dotwLabel.classList.remove('btn-primary');
        //     dotwLabel.classList.add('btn-outline-secondary');
        // }

        
        // Manage checkedDays counter for shift limits
        if (checkBox.checked) {
            if (checkedDays[shift] >= maxAllowedSpecificDays) {
                // Exceeds max allowed days, uncheck the box and show alert
                checkBox.checked = false;
                showAlert(`You can only select up to ${maxAllowedSpecificDays} days while the minimum days in office is set to ${currentMinDays}.`, 'warning', false, false);
            } else {
                // Increase count if it's within allowed limits
                checkedDays[shift]++;

                // Save data or perform additional actions
                saveData(packageData());
            }
        } else {
            // Decrease count if the checkbox is unchecked
            checkedDays[shift]--;

            // Save data or perform additional actions
            saveData(packageData());
        }

        currentMaxSpecifiedDays = Math.max(...Object.values(checkedDays));
        minMinDays = currentMaxSpecifiedDays + 1;
        
    });
});


// document.querySelectorAll(".form-check-input").forEach(checkBox => {
//     checkBox.addEventListener('change', () => {
//         const dotw = checkBox.getAttribute("dotw")
//         const shift = checkBox.getAttribute('shift')

        
//         const dotwLabel = document.getElementById(`${dotw}Label`)
//         if (checkBox.checked) {
//             dotwLabel.classList.remove('btn-outline-secondary')
//             dotwLabel.classList.add('btn-primary')
//         } else {
//             dotwLabel.classList.remove('btn-primary')
//             dotwLabel.classList.add('btn-outline-secondary')
//         }
//         saveData(packageData());
//     })
// })



document.getElementById("staggeredRadio").addEventListener("change", () => {
    if (document.getElementById("staggeredShifts").checked) {
        hasShift = true
        console.log("Staggered Shifts! No. Shifts:", numShifts)
        displayShifts(numShifts)
    } else {
        hasShift = false;
        // document.getElementById("p1").value = 100
        // document.getElementById("p2").value = 0
        // document.getElementById("p3").value = 0
        // document.getElementById("p4").value = 0
        console.log("NOT SHIFTED")
        numShifts = 1;
        displayShifts(numShifts)
    }
    saveData(packageData());
})

document.querySelectorAll(".portion").forEach(input => {
    let changeTimer;  // Timer identifier
    const changeDelay = 2750; // 1.5 seconds delay

    input.addEventListener("input", () => {
        clearTimeout(changeTimer); // Clear any previous timer
        changeTimer = setTimeout(() => {
            checkPortionValidity();
            if (portionsAreValid) {
                console.log("Yay portions are valid")
                saveData(packageData());
            }
            
        }, changeDelay);
    });
})

// Compliance Listener 
let complianceChangeTimer;  // Timer identifier
const complianceChangeDelay = 2000; // 1.5 seconds delay

document.getElementById("compliance").addEventListener("input", function() {
    clearTimeout(complianceChangeTimer); // Clear any previous timer
    
    // Validate the input value
    if (this.value > 100) {
        this.value = 100;
        showAlert("Compliance cannot be above 100%", "warning");
    } else if (this.value < 0) {
        this.value = 0;
        showAlert("Compliance cannot be below 0%", "warning");
    }

    complianceChangeTimer = setTimeout(() => {
        saveData(packageData());
    }, complianceChangeDelay);
})

// Min Days Listener 
let minDaysChangeTimer;  // Timer identifier
const minDaysChangeDelay = 2500; // 1.5 seconds delay

document.getElementById("minDays").addEventListener("input", () => {
    clearTimeout(minDaysChangeTimer); // Clear any previous timer
    minDaysChangeTimer = setTimeout(() => {
        saveData(packageData());
    }, minDaysChangeDelay);
})


const checkPortionValidity = () => {
    if (hasShift) {
        let total = 0
        if (numShifts == 1) {
            total = Number(document.getElementById("p1").value)
        }

        if (numShifts == 2) {
            total = Number(document.getElementById("p1").value) + Number(document.getElementById("p2").value)
        }

        if (numShifts == 3) {
            total = Number(document.getElementById("p1").value) + Number(document.getElementById("p2").value) + Number(document.getElementById("p3").value)
        }

        if (numShifts == 4) {
            total = Number(document.getElementById("p1").value) + Number(document.getElementById("p2").value) + Number(document.getElementById("p3").value) + Number(document.getElementById("p4").value)
        }

        console.log("Portion Total: ", total)

        if (total > 100 || total < 99) {
            if (portionsAreValid === true) {
                document.querySelectorAll('.portion').forEach(input => {
                    input.style.backgroundColor = '#FF7F7F'
                })

                portionsAreValid = false
                showAlert(`Your shift portions sum up to ${total}%. Please make sure it sums up to 100%`, 'warning', true)
            }
        } else {
            portionsAreValid = true;
            showAlert('', 'success', false, true)
            document.querySelectorAll('.portion').forEach(input => {
                input.style.backgroundColor = 'white'
            })
        }
    }
}


const packageData = () => {
    let data;

    if (portionsAreValid && wfhDataIsValid) {
        let shifts = [];
        if (numShifts >= 1 || hasShift === false) {
            shifts.push({
                portion: Number(document.getElementById('p1').value),
                mon: document.getElementById('p1MonCheckBox').checked,
                tues: document.getElementById('p1TuesCheckBox').checked,
                wed: document.getElementById('p1WedCheckBox').checked,
                thur: document.getElementById('p1ThurCheckBox').checked,
                fri: document.getElementById('p1FriCheckBox').checked
            })
        }

        if (numShifts >= 2) {
            shifts.push({
                portion: Number(document.getElementById('p2').value),
                mon: document.getElementById('p2MonCheckBox').checked,
                tues: document.getElementById('p2TuesCheckBox').checked,
                wed: document.getElementById('p2WedCheckBox').checked,
                thur: document.getElementById('p2ThurCheckBox').checked,
                fri: document.getElementById('p2FriCheckBox').checked
            })
        }
        
        if (numShifts >= 3) {
            shifts.push({
                portion: Number(document.getElementById('p3').value),
                mon: document.getElementById('p3MonCheckBox').checked,
                tues: document.getElementById('p3TuesCheckBox').checked,
                wed: document.getElementById('p3WedCheckBox').checked,
                thur: document.getElementById('p3ThurCheckBox').checked,
                fri: document.getElementById('p3FriCheckBox').checked
            })
        }

        if (numShifts == 4) {
            shifts.push({
                portion: Number(document.getElementById('p4').value),
                mon: document.getElementById('p4MonCheckBox').checked,
                tues: document.getElementById('p4TuesCheckBox').checked,
                wed: document.getElementById('p4WedCheckBox').checked,
                thur: document.getElementById('p4ThurCheckBox').checked,
                fri: document.getElementById('p4FriCheckBox').checked
            })
        }

        const minDays = document.getElementById("minDays")

        if (!Number.isInteger(Number(minDays.value))) {
            minDays.value = Math.round(minDays.value);
            showAlert("Required days must be a whole number.", "warning");
        }
        
        data = {
            hasShift,
            wfhPreference: {
                zeroDays: Number(document.getElementById("0wfh").value),
                oneDay: Number(document.getElementById("1wfh").value),
                twoDays: Number(document.getElementById("2wfh").value),
                threeDays: Number(document.getElementById("3wfh").value),
                fourDays: Number(document.getElementById("4wfh").value),
                fiveDays: Number(document.getElementById("5wfh").value)
            },
            minDays: Number(document.getElementById("minDays").value),
            shifts,
            compliance: Number(document.getElementById("compliance").value)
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

    fetch(`/user/scenarios/${scenarioId}/occupancyPlanner/specificDaysMinDays/employeeSegmentation/save`, {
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

document.getElementById("addShiftButton").addEventListener("click", () => {
    // numShifts += 1;
    shiftChange(1)
})

document.getElementById("removeShiftButton").addEventListener("click", () => {
    // numShifts += 1;
    shiftChange(-1)
})

const shiftChange = (numChange) => {
    numShifts += numChange;
    console.log("numShifts: ", numShifts)
    displayShifts();
}

const displayShifts = () => {
    console.log("*****************")
    console.log("*****************")
    console.log("*****************")
    console.log("Hit displayShifts")
    if(hasShift) {
        // console.log("displayShift function. hasShift === true")
        document.getElementById("portionColumn").classList.remove("d-none");

        // console.log("numShifts: ", numShifts)
        // console.log("numshifts == 1 ", numShifts == 1)

        if (numShifts == 1) {
            console.log("No. Shifts: 1")
            document.getElementById("removeShiftButton").classList.add("d-none")
            document.getElementById("addShiftButton").classList.remove("d-none")
            document.querySelectorAll('.shift1').forEach(thingy => {
                thingy.classList.remove("d-none")
            })

            document.getElementById("p1").value = 100;

            document.querySelectorAll('.shift2').forEach(thingy => {
                document.getElementById("p2").value = 0
                document.getElementById("p3").value = 0
                document.getElementById("p4").value = 0
                thingy.classList.add("d-none")
            })
            document.querySelectorAll('.shift3').forEach(thingy => {
                document.getElementById("p2").value = 0
                document.getElementById("p3").value = 0
                document.getElementById("p4").value = 0
                thingy.classList.add("d-none")
            })
            document.querySelectorAll('.shift4').forEach(thingy => {
                document.getElementById("p2").value = 0
                document.getElementById("p3").value = 0
                document.getElementById("p4").value = 0
                thingy.classList.add("d-none")
            })
        } 
    
        if (numShifts == 2) {
            console.log("No. Shifts: 2")
            document.getElementById("addShiftButton").classList.remove("d-none")
            document.getElementById("removeShiftButton").classList.remove("d-none")

            document.getElementById("p2").value = 0

            document.querySelectorAll('.shift2').forEach(thingy => {
                thingy.classList.remove("d-none")
            })
            document.querySelectorAll('.shift3').forEach(thingy => {
                document.getElementById("p3").value = 0
                document.getElementById("p4").value = 0
                thingy.classList.add("d-none")
            })
            document.querySelectorAll('.shift4').forEach(thingy => {
                document.getElementById("p3").value = 0
                document.getElementById("p4").value = 0
                thingy.classList.add("d-none")
            })
        }
    
        if (numShifts == 3) {
            console.log("No. Shifts: 3")
            document.getElementById("addShiftButton").classList.remove("d-none")
            document.getElementById("removeShiftButton").classList.remove("d-none")

            document.getElementById("p3").value = 0

            document.querySelectorAll('.shift3').forEach(thingy => {
                thingy.classList.remove("d-none")
            })
            document.querySelectorAll('.shift4').forEach(thingy => {
                document.getElementById("p4").value = 0
                thingy.classList.add("d-none")
            })
        }
    
        if (numShifts == 4) {
            console.log("No. Shifts: 4")
            document.getElementById("addShiftButton").classList.add("d-none")
            document.getElementById("removeShiftButton").classList.remove("d-none")

            document.getElementById("p4").value = 0

            document.querySelectorAll('.shift4').forEach(thingy => {
                thingy.classList.remove("d-none")
            })
        }
    } else {
        console.log("Not shifted")
        document.getElementById("portionColumn").classList.add("d-none");
        document.querySelectorAll(".shift1").forEach(thingy => {
            if (!thingy.classList.contains("d-none")) {
                thingy.classList.add("d-none")
            }  
        })
        document.querySelectorAll(".shift2").forEach(thingy => {
            if (!thingy.classList.contains("d-none")) {
                thingy.classList.add("d-none")
            }  
        })
        document.querySelectorAll(".shift3").forEach(thingy => {
            if (!thingy.classList.contains("d-none")) {
                thingy.classList.add("d-none")
            }  
        })
        document.querySelectorAll(".shift4").forEach(thingy => {
            if (!thingy.classList.contains("d-none")) {
                thingy.classList.add("d-none")
            }  
        })
        document.getElementById("removeShiftButton").classList.add("d-none")
        document.getElementById("addShiftButton").classList.add("d-none")
    }
}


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

document.addEventListener("DOMContentLoaded", () => {
    saveData(packageData());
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

// Select all inputs with the class 'form-control'


// Add an event listener to each input
document.getElementById("minDays").addEventListener('input', (event) => {
    const value = parseFloat(event.target.value);

    if (value < 2 || value > 4) {
        event.target.value = minMinDays;
        currentMinDays = minMinDays
        maxAllowedSpecificDays = currentMinDays - 1
        showAlert("In a specific day(s) + minimum day policy, minimum days must be between 2-4 days (inclusive)", 'warning');
    } else if (value < minMinDays) {
        event.target.value = minMinDays;
        showAlert(`Required minimum days cannot be less than the maximum number of required specific days (currently ${minMinDays} days)`, 'warning');
    } else {
        currentMinDays = value
        maxAllowedSpecificDays = currentMinDays - 1
    }
})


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