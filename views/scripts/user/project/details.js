const projectId = document.getElementById("data").getAttribute("projectId");
const unitOfMeasurement = document.getElementById("data").getAttribute("unitOfMeasurement");

const newScenarioModal = document.getElementById("newScenarioModal");
const myNewScenarioModal = new bootstrap.Modal(newScenarioModal);

const updateScenarioNameModal = document.getElementById("updateScenarioNameModal");
const myUpdateScenarioNameModal = new bootstrap.Modal(updateScenarioNameModal);

const pageId = "projectDetails"; // Assuming this is the page ID for the project details page

// const shareAccessToScenarioModal = document.getElementById("shareAccessToScenarioModal");
// const myShareAccessToScenarioModal = new bootstrap.Modal(shareAccessToScenarioModal);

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

const shareAccessToScenarioModal = document.getElementById("shareAccessToScenarioModal");
const myShareAccessToScenarioModal = new bootstrap.Modal(shareAccessToScenarioModal);
const shareAccessToScenarioForm = document.getElementById("shareAccessToScenarioForm");
const updateSharingAccessButton = document.getElementById("updateSharingAccess");
const sharingPasswordInput = document.getElementById("sharingPassword");
const shareAccessRadio = document.getElementById("shareAccessRadio");
const copyShareLink = document.getElementById("copyShareLink");
const successAlertCopyShareLink = document.getElementById("successAlertCopyShareLink");

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".shareAccessButton").forEach(button => {
      button.addEventListener("click", () => {
        const scenarioId = button.getAttribute("scenario-id");
        shareAccessToScenarioModal.setAttribute("scenario-id", scenarioId);

        fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/checkAccessStatus`, {
            method: 'GET',
            headers: {
                'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
            }
        })
        .then(response => {
          if (!response.ok) {
            throw new Error('Network response was not ok');
          }
          return response.json();
        })
        .then(data => {
            const currentAccessStatus = data.accessStatus
            const hasPassword = data.hasPassword

            // console.log("Current Access Status: ", data.accessStatus)
            // console.log("Has Password: ", data.hasPassword)

            sharingPasswordInput.value = ''

            copyShareLink.link = `www.pokydo.com/user/projects/${projectId}/scenarios/${scenarioId}/guestProgram`

            if (currentAccessStatus === true) {
                shareAccessRadio.checked = true;
                sharingPasswordInput.classList.remove("d-none")
                updateSharingAccessButton.disabled = true
                copyShareLink.classList.remove("d-none")

                if (hasPassword === true) {
                    sharingPasswordInput.placeholder = "Update Password"
                }
            } else {
                shareAccessRadio.checked = false;
                sharingPasswordInput.classList.add("d-none")
                updateSharingAccessButton.disabled = false
                copyShareLink.classList.add("d-none")

                sharingPasswordInput.placeholder = "Create Password"
            }
        })
        

        myShareAccessToScenarioModal.show();
      });
    });

    shareAccessRadio.addEventListener("change", () => {
        const status = shareAccessRadio.checked

        if (status === false) {
            updateSharingAccessButton.disabled = false
            sharingPasswordInput.classList.add("d-none")
            copyShareLink.classList.add("d-none")
        } else {
            sharingPasswordInput.classList.remove("d-none")
            copyShareLink.classList.remove("d-none")
            updateSharingAccessButton.value = ''
            updateSharingAccessButton.disabled = true;
        }
    })
  
    // Enable/Disable the Update Sharing button based on password input
    sharingPasswordInput.addEventListener("input", () => {
      if (sharingPasswordInput.value.length >= 5) {
        updateSharingAccessButton.disabled = false;
      } else {
        updateSharingAccessButton.disabled = true;
      }
    });

    copyShareLink.addEventListener('click', function() {
        // Use the Clipboard API to copy the link to the clipboard
        navigator.clipboard.writeText(copyShareLink.link).then(function() {
            // Show the success alert by removing the d-none class
            successAlertCopyShareLink.classList.remove('d-none');
    
            // After 5 seconds, hide the success alert by adding the d-none class back
            setTimeout(function() {
                successAlertCopyShareLink.classList.add('d-none');
            }, 5000);
        }).catch(function(error) {
            console.error('Error copying text: ', error);
        });
    });
  
    // Handle Update Sharing button click
    updateSharingAccessButton.addEventListener("click", async () => {
      const scenarioId = shareAccessToScenarioModal.getAttribute("scenario-id");
      const sharingEnabled = shareAccessRadio.checked;
      const password = sharingPasswordInput.value;
  
      myShareAccessToScenarioModal.hide();
      showAlert('Updating sharing permissions...', 'primary', true);
      try {
        updateSharingAccessButton.disabled = true; // Disable the button to prevent double click
  
        const response = await fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/shareAccess`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ sharingEnabled, password })
        });
  
        if (response.ok) {
          const result = await response.json();
          showAlert('Sharing Permissions Saved', 'success');
          myShareAccessToScenarioModal.hide();
        } else {
            showAlert('Error saving sharing permissions', 'danger');
        }
      } catch (error) {
        console.error('Error:', error);
        showAlert('Error saving sharing permissions', 'danger');
      } finally {
        updateSharingAccessButton.disabled = false; // Re-enable the button
      }
    });
  });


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
        const scenarioHeader = document.querySelector(`.scenarioName[scenario-id="${scenarioId}"]`)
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
        const startingLocation = document.getElementById("startingLocation")

        // Check if "Area" is selected
        if (selectedValue === "Area") {
            headcountDiv.classList.add('d-none');
            lumpPopulationDiv.classList.add('d-none');
            lumpPopulationInput.required = false; // Not required when "Area" is selected
            targetArea.required = true;
            startingLocation.classList.remove("d-none")
        } else {
            headcountDiv.classList.remove('d-none');
            // Further check for "One Large Population" or "Multiple Teams" under "Headcount"
            const isOneLargePopulationSelected = document.getElementById('overallPopulation').checked;
            targetArea.required = false;

            if (isOneLargePopulationSelected) {
                startingLocation.classList.remove("d-none")
                lumpPopulationDiv.classList.remove('d-none');
                lumpPopulationInput.required = true; // Make required when "One Large Population" is selected
            } else {
                startingLocation.classList.add("d-none")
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



// Boot someone out of scenario
document.addEventListener('DOMContentLoaded', () => {
    const dataContainer = document.getElementById('data');
    const showModal = dataContainer.getAttribute('showForceCheckoutModal') === 'true';
    const userName = dataContainer.getAttribute('forceCheckoutUser');
    const scenarioId = dataContainer.getAttribute('forceCheckoutScenario');
  
    if (showModal) {
      const forceCheckoutModal = new bootstrap.Modal(document.getElementById('forceCheckoutModal'));
      document.getElementById('forceCheckoutMessage').textContent = `${userName} currently has the scenario you are trying to access checked out. Would you like to boot them from the scenario so you can access it now?`;
      document.getElementById('forceCheckoutForm').action = `/force-checkout/${projectId}/${scenarioId}`;
      forceCheckoutModal.show();
    }
});
  
  

newScenarioModal.addEventListener('shown.bs.modal', () => {
    const scenarioForm = document.getElementById('scenarioForm');
    const createButton = document.getElementById('createScenario');
    let isSubmitting = false;

    console.log("Create Button:");
    console.log(createButton);

    scenarioForm.addEventListener('submit', function (event) {
        if (isSubmitting) {
            event.preventDefault();
            return;
        }

        // Strip commas from all numeric inputs before submission
        document.querySelectorAll('.numInput').forEach(input => {
            let rawValue = input.value.replace(/,/g, '').trim(); // Remove commas and extra spaces
            input.value = rawValue === "" ? "" : parseInt(rawValue, 10) || 0; // Ensure valid number or empty string
        });

        if (!scenarioForm.checkValidity()) {
            event.preventDefault();
            event.stopPropagation();
            console.log("Scenario form was invalid");
            scenarioForm.classList.add('was-validated');
            return;
        }

        console.log("Create scenario form was submitted!");
        disableButtonAndShowSpinner(createButton);
        isSubmitting = true;

        // Let the form submit naturally
        console.log("Scenario form is valid and will be submitted");
    });

    createButton.addEventListener('click', function (event) {
        if (isSubmitting) {
            return;
        }

        console.log("Create Button clicked!");
    });
});


//   // Share Access Modal Double-Click Prevention
//   shareAccessToScenarioModal.addEventListener('shown.bs.modal', () => {
//     updateSharingAccessButton.addEventListener('click', function (event) {
//       disableButtonAndShowSpinner(updateSharingAccessButton);
//     });
//   });
  
//   // Delete Project Modal Double-Click Prevention
//   document.getElementById(`deleteModal${projectId}`).addEventListener('shown.bs.modal', () => {
//     const deleteProjectButton = document.querySelector(`#deleteModal${projectId} form button[type="submit"]`);
//     deleteProjectButton.addEventListener('click', function (event) {
//       disableButtonAndShowSpinner(deleteProjectButton);
//     });
//   });
  
//   // Delete Scenario Modal Double-Click Prevention
//   document.querySelectorAll('[id^="deleteModal"]').forEach(modal => {  // Select all scenario delete modals
//     modal.addEventListener('shown.bs.modal', () => {
//       const deleteScenarioButton = modal.querySelector('form button[type="submit"]');
//       deleteScenarioButton.addEventListener('click', function (event) {
//         console.log("DELETE SCENARIO")
//         disableButtonAndShowSpinner(deleteScenarioButton);
//       });
//     });
//   });
  
  
function disableButtonAndShowSpinner(button) {
    button.disabled = true;
    button.style.opacity = '0.5';
    showSpinner(); // Assuming you have a showSpinner function
}

function showSpinner() {
    const spinnerOverlay = document.createElement('div');
    spinnerOverlay.id = 'spinner-overlay';
    spinnerOverlay.style.position = 'fixed';
    spinnerOverlay.style.top = '0';
    spinnerOverlay.style.left = '0';
    spinnerOverlay.style.width = '100%';
    spinnerOverlay.style.height = '100%';
    spinnerOverlay.style.backgroundColor = 'rgba(255, 255, 255, 0.8)';
    spinnerOverlay.style.zIndex = '1050';
    spinnerOverlay.style.display = 'flex';
    spinnerOverlay.style.justifyContent = 'center';
    spinnerOverlay.style.alignItems = 'center';

    const spinner = document.createElement('div');
    spinner.className = 'spinner-border text-primary';
    spinner.role = 'status';

    const spinnerText = document.createElement('span');
    spinnerText.className = 'visually-hidden';
    spinnerText.textContent = 'Loading...';

    spinner.appendChild(spinnerText);
    spinnerOverlay.appendChild(spinner);
    document.body.appendChild(spinnerOverlay);
}   

function hideSpinner() {
    const spinnerOverlay = document.getElementById('spinner-overlay');
    if (spinnerOverlay) {
      document.body.removeChild(spinnerOverlay);
    }
}


// Help Videos
document.getElementById('helpButton').addEventListener('click', function() {
    let videoContainer = document.getElementById('videoContainer');
    
    // Toggle video display logic
    if (videoContainer.style.display === 'none' || videoContainer.style.display === '') {
      const videoHTML = '<iframe width="100%" height="100%" src="https://www.youtube.com/embed/eRp-rXYzwSs?si=qUqIOQY_cYj9gsZm"   title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
      videoContainer.style.display = 'block';
      videoContainer.innerHTML = videoHTML + videoContainer.innerHTML; // Prepend to keep close button
    } else {
      videoContainer.style.display = 'none';
      videoContainer.innerHTML = ''; // Clear innerHTML to stop the video
    }
  });
  
  // Close button functionality
  document.getElementById('videoContainer').addEventListener('click', function(e) {
    if (e.target && e.target.id === 'closeButton') {
      let videoContainer = document.getElementById('videoContainer');
      videoContainer.style.display = 'none';
      videoContainer.innerHTML = ''; // Clear innerHTML to stop the video
    }
  });



  document.addEventListener("DOMContentLoaded", () => {
    const startingLocation = document.getElementById("startingLocation")
    
  })