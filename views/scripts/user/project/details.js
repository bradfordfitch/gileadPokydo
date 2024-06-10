const projectId = document.getElementById("data").getAttribute("projectId");
const unitOfMeasurement = document.getElementById("data").getAttribute("unitOfMeasurement");

const newScenarioModal = document.getElementById("newScenarioModal");
const myNewScenarioModal = new bootstrap.Modal(newScenarioModal);

const updateScenarioNameModal = document.getElementById("updateScenarioNameModal");
const myUpdateScenarioNameModal = new bootstrap.Modal(updateScenarioNameModal);
let currentUpdateFunction = null; // Store the current update function

const targetArea = document.getElementById('targetArea');

// Protecting Inputs from 'bad' inputs
// Commented out as per your request to use the new logic
// document.addEventListener('DOMContentLoaded', function() {
//     const lumpPopulation = document.getElementById('lumpPopulation');
  
//     lumpPopulation.addEventListener('input', function() {
//         let value = parseFloat(this.value);
//         if (value <= 0) {
//             this.value = 1;
//         }
//     });

// });

document.addEventListener("DOMContentLoaded", () => {
    const newNameInput = document.getElementById('newName');
    const confirmUpdateScenarioButton = document.getElementById('confirmUpdateScenarioButton');
    const errorMessage = document.getElementById('error-message');
  
    // Enable or disable the button based on input
    newNameInput.addEventListener('input', () => {
        if (newNameInput.value.trim() === '') {
            confirmUpdateScenarioButton.disabled = true;
            errorMessage.style.display = 'none';
        } else {
            confirmUpdateScenarioButton.disabled = false;
            errorMessage.style.display = 'none';
        }
    });
  
    confirmUpdateScenarioButton.addEventListener('click', () => {
        if (newNameInput.value.trim() === '') {
            errorMessage.style.display = 'block';
        } else {
            errorMessage.style.display = 'none';
            updateScenarioName(scenarioId); // Call the update function only if input is not empty
        }
    });
  
    document.querySelectorAll(".scenarioName").forEach(name => {
        const scenarioId = name.getAttribute("scenario-id");
        name.addEventListener("click", () => {
            if (currentUpdateFunction) {
                confirmUpdateScenarioButton.removeEventListener("click", currentUpdateFunction);
            }
            currentUpdateFunction = () => updateScenarioName(scenarioId);
            confirmUpdateScenarioButton.addEventListener("click", currentUpdateFunction);
            myUpdateScenarioNameModal.show();
        });
    });
});

function updateScenarioName(scenarioId) {
    showAlert('Updating assumptions...', 'primary', true);
    myUpdateScenarioNameModal.hide();
    const newNameInput = document.getElementById("newName");
    const url = `/user/projects/${projectId}/scenarios/${scenarioId}/updateScenarioName`;
  
    fetch(url, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({ newName: newNameInput.value }) // Send the input's value
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        console.log("Scenario Name Updated");
        showAlert('Scenario Name Updated', 'success');
        const scenarioHeader = document.querySelector(`.scenarioName`);
        scenarioHeader.innerText = newNameInput.value; // Update with the input's value
    })
    .catch(error => {
        showAlert('Error renaming scenario', 'danger');
    });
}

document.getElementById("displayNewScenarioModal").addEventListener("click", () => {
    myNewScenarioModal.show();
})

document.addEventListener("DOMContentLoaded", function() {
    const inputMethodRadios = document.querySelectorAll('input[name="scenario[flow]"]');
    const headcountOptionsRadios = document.querySelectorAll('input[name="populationType"]'); // Assuming this is the name attribute for "One Large Population" and "Multiple Teams"

    // Function to toggle visibility and required attribute
    function toggleVisibilityAndRequirement() {
        const headcountDiv = document.getElementById('headcountInputMethod');
        const lumpPopulationDiv = document.getElementById('lumpPopulationInput');
        const lumpPopulationInput = document.getElementById('lumpPopulation');
        const selectedValue = document.querySelector('input[name="scenario[flow]"]:checked').value;

        // Check if "Area" is selected
        if (selectedValue === "Area") {
            headcountDiv.classList.add('d-none');
            lumpPopulationDiv.classList.add('d-none');
            lumpPopulationInput.required = false; // Not required when "Area" is selected
            targetArea.required = true;
        } else {
            headcountDiv.classList.remove('d-none');
            // Further check for "One Large Population" or "Multiple Teams" under "Headcount"
            const isOneLargePopulationSelected = document.getElementById('overallPopulation').checked;
            targetArea.required = false;

            if (isOneLargePopulationSelected) {
                lumpPopulationDiv.classList.remove('d-none');
                lumpPopulationInput.required = true; // Make required when "One Large Population" is selected
            } else {
                lumpPopulationDiv.classList.add('d-none');
                lumpPopulationInput.required = false; // Not required when "Multiple Teams" is selected
            }
        }
    }

    // Attach the event listener to both input methods for the scenario flow
    inputMethodRadios.forEach(function(radio) {
        radio.addEventListener('change', toggleVisibilityAndRequirement);
    });

    // Attach the event listener to both options under "Define Headcount by:"
    headcountOptionsRadios.forEach(function(radio) {
        radio.addEventListener('change', toggleVisibilityAndRequirement);
    });
});

document.addEventListener("DOMContentLoaded", function() {
    // Function to toggle the visibility of Target Area and Unit
    function toggleAreaDetails() {
        let areaSelected = document.getElementById('btnradio2').checked;
        let areaDetailsDiv = document.getElementById('areaDetails');
        if(areaSelected) {
            areaDetailsDiv.style.display = 'block';
        } else {
            areaDetailsDiv.style.display = 'none';
        }
    }

    // Add event listeners for the Input Method radio buttons
    document.getElementById('btnradio1').addEventListener('change', toggleAreaDetails);
    document.getElementById('btnradio2').addEventListener('change', toggleAreaDetails);

    // Call the function initially to set the correct display state
    toggleAreaDetails();

    // Favoriting a Scenario
    document.querySelectorAll(".star").forEach(star => {
        const scenarioId = star.getAttribute("sId")
        star.addEventListener("click", () => {
            toggleFavorite(scenarioId);
        })
    })
});

const toggleFavorite = (scenarioId) => {
    const url = `/user/projects/${projectId}/scenarios/${scenarioId}/toggleFavorite`

    fetch(url, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        }
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        console.log("Scenario Favorited");
        showAlert('Scenario Favorited', 'success');

        // Remove current favorite
        document.querySelectorAll(".favorited").forEach(star => {
            star.classList.remove("favorited");
            star.classList.remove("fa-solid");
            star.classList.add("fa-regular");
        });

        document.querySelectorAll(".star").forEach(star => {
            const sId = star.getAttribute("sId");
            if (sId === scenarioId) {
                const status = star.getAttribute("favoriteStatus");
                console.log("Status: ", status);
                if (status === 'false') {
                    // Remove bold star and favorite
                    star.classList.add("favorited");
                    star.classList.remove("fa-regular");
                    star.classList.add("fa-solid");
                    star.setAttribute('favoriteStatus', 'true');
                } else {
                    star.setAttribute('favoriteStatus', 'false');
                }
            }
        });
    })
    .catch(error => {
        showAlert('Error assigning favorite scenario', 'danger');
    });
};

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

// Comma for numbers stuff
document.addEventListener('DOMContentLoaded', function() {
    const numInputs = document.querySelectorAll('.numInput');

    function formatNumberWithCommas(value) {
        return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    function stripCommas(value) {
        return value.replace(/,/g, '');
    }

    function handleInput(event) {
        const input = event.target;
        let value = input.value.replace(/[^0-9]/g, ''); // Only allow numeric characters

        // Prevent the first digit from being zero unless the input is empty
        if (value.length > 0 && value.startsWith('0')) {
            value = value.replace(/^0+/, ''); // Remove leading zeros
        }

        input.value = value ? formatNumberWithCommas(value) : '';
    }

    function handleBlur(event) {
        const input = event.target;
        const minValue = input.getAttribute('data-min-value');
        if (minValue !== null) {
            checkMinValue(input, parseInt(minValue, 10));
        }
    }

    // Debounce function to delay execution
    function debounce(func, delay) {
        let debounceTimer;
        return function() {
            const context = this;
            const args = arguments;
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => func.apply(context, args), delay);
        };
    }

    const debouncedBigEnough = debounce(bigEnough, 1500);

    function checkMinValue(inputElement, minValue) {
        let value = parseInt(stripCommas(inputElement.value), 10);
        if (value < minValue) {
            inputElement.value = formatNumberWithCommas(minValue);
            if (inputElement.id === 'targetArea') {
                flashTooSmallButton();
            }
        }
    }

    function bigEnough(event) {
        const input = event.target;
        let value = parseInt(stripCommas(input.value), 10);
        if (unitOfMeasurement === "Square Feet") {
            if (value < 10000) {
                input.value = formatNumberWithCommas(10000);
                flashTooSmallButton();
            }
        } else {
            if (value < 900) {
                input.value = formatNumberWithCommas(900);
                flashTooSmallButton();
            }
        }
    }

    numInputs.forEach(input => {
        input.addEventListener('input', handleInput);
        input.addEventListener('blur', handleBlur);
        if (input.id === 'targetArea') {
            input.addEventListener('input', debouncedBigEnough);
        }
    });

    function flashTooSmallButton() {
        const tooSmallArea = document.getElementById("tooSmallArea");

        tooSmallArea.classList.remove("d-none");
        setTimeout(() => {
            tooSmallArea.classList.add("d-none");
        }, 5000);
    }
});




