const projectId = document.getElementById("data").getAttribute("data-project-id");
const scenarioId = document.getElementById("data").getAttribute("data-scenario-id");

// Breadcrumb Stuff
const projectName = document.getElementById("data").getAttribute("projectName");
const scenarioName = document.getElementById("data").getAttribute("scenarioName");
const projectUrl = `/user/projects/${projectId}`
// const scenarioUrl = `/user/projects/${projectId}/scenarios/${scenarioId}`
const headcountUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount`
const seatsUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seats`
const assumptionsUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/assumptions`
const programUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/program`


const assignedWks = document.getElementById("assignedWks");
const assignedOff = document.getElementById("assignedOff");
const assignedSeats = document.getElementById("assignedSeats");

const sharedWks = document.getElementById("sharedWks");
const sharedOff = document.getElementById("sharedOff");
const sharedSeats = document.getElementById("sharedSeats");

const totalSeats = document.getElementById("totalSeats");

const hybridPlannerModal = document.getElementById('hybridPlannerModal');
const myHybridPlannerModal = new bootstrap.Modal(hybridPlannerModal);



let assignedTotal = 0;
let sharedTotal = 0;

const form = document.getElementById('myForm');

// Used to prevent concurrent operations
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
  
// This function updates the UI with the seat information
function updateSeatInformation(seats) {
    assignedWks.innerText = seats.assigned.workstations;
    assignedOff.innerText = seats.assigned.offices;
    assignedSeats.innerText = seats.assigned.total;

    sharedWks.innerText = seats.shared.workstations;
    sharedOff.innerText = seats.shared.offices;
    sharedSeats.innerText = seats.shared.total;

    totalSeats.innerText = seats.assigned.total + seats.shared.total

}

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

// Wrap your handleFormChange function with the debounce function
const debouncedHandleFormChange = debounce((event) => {
    // Your existing handleFormChange logic here
    showAlert('Updating seating assumptions...', 'primary', true);
    handleFormChange(event);

}, 2000); // Adjust the 500ms delay as needed



// Update span showing percent total for advanced individuals seating assumptions
function updatePopulationTotal() {
  assignedTotal = 0;
  sharedTotal = 0;

  // Sum up all assigned population percentages
  document.querySelectorAll("#advancedSeatingAllocationSection input[id*='Assigned']").forEach(input => {
      assignedTotal += Number(input.value);
  });

  // Update the displayed total for assigned population
  const assignedTotalSpan = document.getElementById("assignedPopulationAdvancedSeatingPercentTotal");
  assignedTotalSpan.textContent = `(Currently: ${assignedTotal}%)`;
  // Change class to btn and btn-danger if total is not exactly 100%
  if (assignedTotal !== 100) {
      assignedTotalSpan.className = 'btn btn-danger';
  } else {
      assignedTotalSpan.className = ''; // Reset to no class
  }

  // Similarly, sum up all shared population percentages
  document.querySelectorAll("#advancedSeatingAllocationSection input[id*='Shared']").forEach(input => {
      sharedTotal += Number(input.value);
  });

  // Update the displayed total for sharing population
  const sharedTotalSpan = document.getElementById("sharingPopulationAdvancedSeatingPercentTotal");
  sharedTotalSpan.textContent = `(Currently: ${sharedTotal}%)`;
  // Change class to btn and btn-danger if total is not exactly 100%
  if (sharedTotal !== 100) {
      sharedTotalSpan.className = 'btn btn-danger';
  } else {
      sharedTotalSpan.className = ''; // Reset to no class
  }
}

// Call this function on page load
document.addEventListener("DOMContentLoaded", () => {
  updatePopulationTotal();

  // Add event listeners to all percentage input fields to update totals when changed
  document.querySelectorAll("#advancedSeatingAllocationSection .advancedIndividual").forEach(input => {
      input.addEventListener('input', updatePopulationTotal);
  });
});

// Save Advanced Individual, when necessary
async function saveAdvancedIndividual(scenarioId) {
  if (!beginOperation()) {
    // If beginOperation returns false, it means an operation is already in progress.
    return;
  }
  lockInputs('advancedIndividual');
  showAlert('Updating advanced seating assumptions...', 'primary', true);
  console.log("Hit Saved Advanced Individual Assumptions");

  // Gather inputs and prepare data
  const inputs = document.querySelectorAll(".advancedIndividual");
  const data = Array.from(inputs).map(input => ({
      spaceId: input.getAttribute("space-id"),
      value: parseInt(input.value), // convert input value to integer
      type: input.id.includes("Assigned") ? 'assignedComposition' : 'sharedComposition' // Check if the ID includes 'Assigned' or 'Shared'
  }));

  console.log("Data: ", data)

  const url = `/user/updateAssumptions/${scenarioId}/advancedIndividualSeating`;

  fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ data }),
  })
  .then(response => {
      if (!response.ok) {
        throw new Error('Network response was not ok');
      }
      return response.json();
  })
  .then(data => {
      // On successful PUT, perform the GET request
      return fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/getSeatInfo`);
  })
  .then(response => {
      if (!response.ok) {
          throw new Error('Network response was not ok');
      }
      return response.json();
  })
  .then(data => {
      // Assuming the structure of the response is as described
      console.log("Updating seats after two ajax gets")
      updateSeatInformation(data.seats);
      showAlert('Seating assumptions updated successfully', 'success');
  })
  .catch(error => {
      showAlert("Error updating seating assumptions", "danger")
  })
  .finally(() => {
      unlockInputs('advancedIndividual')
      endOperation();
  });
}

const debouncedSaveAdvancedIndividual = debounce((event) => {
  // Your existing handleFormChange logic here
  saveAdvancedIndividual(scenarioId);
  handleFormChange(event);

}, 3000); 

// Now use the debounced version for event listeners
document.addEventListener('DOMContentLoaded', () => {
  const scenarioInputs = document.querySelectorAll('.scenario-setting');
  scenarioInputs.forEach(input => {
    input.addEventListener('input', debouncedHandleFormChange);
    input.addEventListener('change', debouncedHandleFormChange);
  });

  document.querySelectorAll(".advancedIndividual").forEach(input => {
    input.addEventListener('input', debouncedSaveAdvancedIndividual);
  })
  // form.addEventListener('input', debouncedHandleFormChange);
  // form.addEventListener('change', debouncedHandleFormChange);
});

// Function to get the value of the selected radio button
function getSelectedRadioValue(name) {
  const radios = document.querySelectorAll(`input[name="${name}"]`);
  for (let radio of radios) {
      if (radio.checked) {
          return radio.value;
      }
  }
  return null; // or a default value if needed
}

// Function to handle form input/change event
function handleFormChange(event) {
  if (!beginOperation()) {
    // If beginOperation returns false, it means an operation is already in progress.
    return;
  }
  lockInputs('scenario-setting');
  const assignedPopulationInput = document.getElementById("assignedPopulationInput");
  const sharingPopulationInput = document.getElementById("sharingPopulationInput");
  const levelOfSharingInput = document.getElementById("levelOfSharingInput");
  const seatAssignmentInput = document.getElementById("seatAssignmentInput");
  const defaultWorkstation = document.getElementById('defaultWorkstation')
  const defaultOffice = document.getElementById('defaultOffice')
  const individualAllocation = getSelectedRadioValue('scenario[designAssumptions][individualAllocation]')

  // Update individual allocation cards, if need be
  if (individualAllocation === "Standard") {
    document.querySelectorAll(".hideIfAdvanced").forEach(section => {
      section.classList.remove("d-none")
    })
    
   document.getElementById("advancedSeatingAllocationSection").classList.add("d-none")
  } else {
    document.querySelectorAll(".hideIfAdvanced").forEach(section => {
      section.classList.add("d-none")
    })
    document.getElementById("advancedSeatingAllocationSection").classList.remove("d-none")
  }

  const formData = {
    percentAssigned: seatAssignmentInput.value,
    dsr: levelOfSharingInput.value,
    assignedPercentEnclosed: assignedPopulationInput.value,
    sharedPercentEnclosed: sharingPopulationInput.value, 
  }

  console.log(formData)

  // Prevent the default form submission behavior
  event.preventDefault();

  // Perform the Fetch PUT request
  fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seats/ajax`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ defaultSeating: formData, defaultWorkstation: defaultWorkstation.value, defaultOffice: defaultOffice.value, individualAllocation })
  })
  .then(response => {
      if (!response.ok) {
          throw new Error('Network response was not ok');
      }
      return response.json();
  })
  .then(data => {
      // On successful PUT, perform the GET request
      return fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/getSeatInfo`);
  })
  .then(response => {
      if (!response.ok) {
          throw new Error('Network response was not ok');
      }
      return response.json();
  })
  .then(data => {
      // Second Get to ensure we got the latest info
      return fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/getSeatInfo`);
  })
  .then(response => {
      if (!response.ok) {
          throw new Error('Network response was not ok');
      }
      return response.json();
  })
  .then(data => {
      // Assuming the structure of the response is as described
      updateSeatInformation(data.seats);
      showAlert('Seating assumptions updated successfully', 'success');
  })
  .catch(error => {
      showAlert('Error updating seating assumptions', 'danger');
  })
  .finally(() => {
    unlockInputs('scenario-setting');
    endOperation();
  });
}

// document.addEventListener('DOMContentLoaded', function() {
//   form.addEventListener('input', handleFormChange);
//   form.addEventListener('change', handleFormChange);
// });











// Update Sidebar
document.addEventListener('DOMContentLoaded', () => {
  let projectNameSpan = document.getElementById("projectName");
  let scemarioNameSpan = document.getElementById("scenarioName");
  
  projectNameSpan.innerText = projectName.slice(0,12)
  if (projectName.length > 12) {
    projectNameSpan.innerHTML += '...'
  }
  scemarioNameSpan.innerText = scenarioName.slice(0,10);
  if (scenarioName.length > 10) {
    scemarioNameSpan.innerHTML += '...'
  }

  document.getElementById("crumbProjectName").href = projectUrl
//   document.getElementById("crumbScenarioName").href = scenarioUrl
  document.getElementById("crumbHeadcount").href = headcountUrl
  document.getElementById("crumbSeatAllocation").href = seatsUrl
  document.getElementById("crumbDesignAssumptions").href = assumptionsUrl
  document.getElementById("crumbProgram").href = programUrl

  document.getElementById("crumbSeatAllocation").classList.add("fw-bolder")

  document.querySelectorAll(".breadcrumb").forEach(crumb => {
    crumb.classList.remove('d-none')
  })
})



// function setFormAction(action) {
//     document.getElementById('formAction').value = action;
//     if (action === 'customizeGroup') {
//         document.forms[0].submit(); // Assuming this is your main form
//     }
// }

// *******************************************************
// Grey Out level of sharing card if percent assigned is 100
// *******************************************************
document.addEventListener('DOMContentLoaded', function () {

    // Select the seat assignment input
    const seatAssignmentInput = document.getElementById('seatAssignmentInput');
    const seatAssignmentSlider = document.getElementById('seatAssignmentSlider');

    // Select the level of sharing input and its card
    const levelOfSharingInput = document.getElementById('levelOfSharingInput');
    const levelOfSharingCard = document.querySelector('.levelOfSharing'); // Replace with a more specific selector if necessary
    const levelOfSharingSlider = document.getElementById('levelOfSharingSlider')

    // Select the Sharing Population % Enclosed section
    const sharingPopulationSection = document.getElementById('sharingPopulationSection');

    // Function to update level of sharing and sharing population section based on seat assignment
    function updateSectionsBasedOnAssignment() {
        const seatAssignmentValue = parseInt(seatAssignmentInput.value, 10);
        if (seatAssignmentValue === 100) {
            console.log("HITTTTTT")
            levelOfSharingInput.value = 1;
            levelOfSharingSlider.value = 1;
            levelOfSharingCard.classList.add('greyOut');
            sharingPopulationSection.classList.add('greyOut');
        } else {
            levelOfSharingCard.classList.remove('greyOut');
            sharingPopulationSection.classList.remove('greyOut');
        }
    }

    // Event listener for changes in seat assignment
    seatAssignmentInput.addEventListener('input', updateSectionsBasedOnAssignment);
    seatAssignmentSlider.addEventListener('change', updateSectionsBasedOnAssignment);

    // Initial check
    updateSectionsBasedOnAssignment();

});


// function submitForm(action = 'saveContinue') {
//   document.getElementById('formAction').value = action;
//   document.getElementById('myForm').submit();
// }





function updateTextInput(inputId, value) {
  document.getElementById(inputId).value = value;
}

function updateRangeInput(rangeId, value) {
  document.getElementById(rangeId).value = value;
}






// Assigned Seat Percent
  // Number
  document.getElementById('seatAssignmentInput').addEventListener('input', function() {
    if (this.value > 100) {
        this.value = 100;
    } else if (this.value < 0) {
        this.value = 0;
    }
    updateRangeInput('seatAssignmentSlider', this.value);
  });

  // Slider
  document.getElementById('seatAssignmentSlider').addEventListener('input', function() {
    updateTextInput('seatAssignmentInput', this.value);
  });

// Level of Sharing
  // Update for the number input
  document.getElementById('levelOfSharingInput').addEventListener('input', function() {
    if (this.value > 100) {
        this.value = 100;
    } else if (this.value < 0) {
        this.value = 0;
    }
    
    document.getElementById('levelOfSharingSlider').value = this.value
    document.getElementById('sharingRatioText').innerText = `${this.value} people for every 1 individual seat (workstations + offices)`;
  });

  // Update for the slider
  document.getElementById('levelOfSharingSlider').addEventListener('input', function() {
    document.getElementById('levelOfSharingInput').value = this.value
    document.getElementById('sharingRatioText').innerText = `${this.value} people for every 1 individual seat (workstations + offices)`;
  });


// Percent Offices - Assigned
  // Number
  document.getElementById('assignedPopulationInput').addEventListener('input', function() {
    if (this.value > 100) {
        this.value = 100;
    } else if (this.value < 0) {
        this.value = 0;
    }
    
    updateRangeInput('assignedPopulationSlider', this.value);
  });

  // Slider
  document.getElementById('assignedPopulationSlider').addEventListener('input', function() {
    updateTextInput('assignedPopulationInput', this.value);
  });

// Percent Offices - Shared
  // Number
  document.getElementById('sharingPopulationInput').addEventListener('input', function() {
    if (this.value > 100) {
        this.value = 100;
    } else if (this.value < 0) {
        this.value = 0;
    }
    updateRangeInput('sharingPopulationSlider', this.value);
  });

  // Slider
  document.getElementById('sharingPopulationSlider').addEventListener('input', function() {
    updateTextInput('sharingPopulationInput', this.value);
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


  // Help Videos
document.getElementById('helpButton').addEventListener('click', function() {
  let videoContainer = document.getElementById('videoContainer');
  
  // Toggle video display logic
  if (videoContainer.style.display === 'none' || videoContainer.style.display === '') {
    const videoHTML = '<iframe width="100%" height="100%" src="https://www.youtube.com/embed/T_7Cz1tuq7U?si=IHEr8PXLQ3CveWFI"    title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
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

// WORKPOINT MODAL
const workpointModal = document.getElementById('workpointModal');
const myWorkpointModal = new bootstrap.Modal(workpointModal);

document.addEventListener('DOMContentLoaded', () => {
  const triggerWorkpointModalButton = document.getElementById("triggerWorkpointModal");

  triggerWorkpointModalButton.addEventListener("click", () => {
    // Iterate through categories and create an input
    getWorkpointCategories();
  })

  // Add Event listener 
  const saveWorkpointsButton = document.getElementById("saveWorkpoints");
  saveWorkpointsButton.addEventListener("click", () => {
    saveWorkpoints();
  })

})

const populateWorkpointInputs = (categories) => {
  const insertModalInputs = document.getElementById("insertModalInputs")
  insertModalInputs.innerHTML = ''
  if (categories.length > 0) {
    categories.forEach(category => {
      const workpointInput = document.createElement('div');
      workpointInput.classList = 'col-xxl-4 col-sm-6 col-12 mb-2'
      workpointInput.innerHTML = `
        <strong>${category.name}: </strong>
        
        <div class="input-group">
          <input type="number" class="form-control workpoint" value="${category.efficiency}" min="0" max="100" step="1" category-name="${category.name}">
          <span class="input-group-text">%</span>
        </div>
      `

      insertModalInputs.appendChild(workpointInput)
    })

    myWorkpointModal.show();
  }
}

const getWorkpointCategories = async () => {
  fetch(`/users/scenarios/${scenarioId}/grabWorkpointCategories`, {
    method: 'GET'
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    return response.json();
  })
  .then(data => {
    populateWorkpointInputs(data.categories);
  })
  .catch(error => {
    console.error('Error:', error);
    showAlert('Error grabbing categories', 'danger');
    // Handle errors
  })
}

const saveWorkpoints = () => {
  const data = []
  document.querySelectorAll(".workpoint").forEach(category => {
    const name = category.getAttribute("category-name")
    data.push({ name, efficiency: category.value})
  })

  myWorkpointModal.hide();

  showAlert("Saving workpoint data...", "primary", true);

  fetch(`/users/scenarios/${scenarioId}/saveWorkpointEfficiencies`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({data})
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    showAlert("Saved", 'success') 
  })
  .catch(error => {
    console.error('Error:', error);
    showAlert('Error saving workpoint efficiencies', 'danger');
  })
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


// AI Testing
// Create Bootstrap modal instance
const pokyAssistantModal = new bootstrap.Modal(document.getElementById('pokyAssistantModal'));

// Show modal when the button is clicked
document.getElementById("pokyButton").addEventListener("click", () => {
    pokyAssistantModal.show();
});

const sendButton = document.getElementById("sendButton");
const messageInput = document.getElementById("messageInput");
const chatMessagesContainer = document.getElementById("chatMessagesContainer");
let chatHistory = [];

function addMessage(content, sender, isHTML = false) {
    const message = document.createElement("div");
    message.classList.add("message", sender === "user" ? "user-message" : "ai-message");
    
    if (isHTML) {
        message.innerHTML = content; // Allows HTML content
    } else {
        message.textContent = content; // Keeps it plain text
    }

    chatMessagesContainer.appendChild(message);
    chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight; // Auto-scroll to the bottom
}

// Original Version
// sendButton.addEventListener("click", async () => {
//     const message = messageInput.value.trim();
//     if (!message) return;

//     // Clear input field
//     messageInput.value = "";

//     const aiSpinner = document.getElementById("aiSpinner")
//     aiSpinner.classList.toggle('d-none')
//     sendButton.classList.toggle('d-none')

//     // Display user message
//     addMessage(message, "user");

//     // Save user message to temporary chathistory
//     chatHistory.push({ role: "user", content: message });

//     try {
//       // Send message to server
//       const response = await fetch(
//           `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seats/ai-helper`,
//           {
//               method: "POST",
//               headers: { "Content-Type": "application/json" },
//               body: JSON.stringify({ chatHistory }),
//           }
//       );

//       const data = await response.json();

//       console.log("DATA DATA DATA")
//       console.log(data)

//       if (!response.ok) {
//           // Display invalid message
//           addMessage(data.message || "Invalid input. Please try again.", "ai");
//           chatHistory.push({ role: "assistant", content: data.message })
//           return;
//       }

      

//       // If assigned composition is changing, zero them all out
//       const isAdjustingAssignedComposition = data.actions.some(action =>
//         action.actionType === "assignedComposition"
//       );

//       if (isAdjustingAssignedComposition) {
//         // Zero out inputs
//         document.querySelectorAll('.assignedCompositionInput').forEach(input => {
//           input.value = 0;
//         })
//       }

//       // If shared composition is changing, zero them all out
//       const isAdjustingSharedComposition = data.actions.some(action =>
//         action.actionType === "sharedComposition"
//       );

//       if (isAdjustingSharedComposition) {
//         // Zero out inputs
//         document.querySelectorAll('.sharedCompositionInput').forEach(input => {
//           input.value = 0;
//         })
//       }

//       // Display successful actions
//       if (data.actions) {
//           data.actions.forEach((action) => {
//             const { actionType, data, moreData, message } = action
            
//             // Feedback Message
//             const actionMessage = `${message} <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
//             addMessage(actionMessage, "ai", true);
//             chatHistory.push({ role: "assistant", content: actionMessage })

//             // Update DOM
//             switch (actionType) {
//               case "individualAllocationMethod":
//                 if (data.value === 'Standard') {
//                   document.getElementById("individualStandard").checked = true

//                   document.querySelectorAll(".hideIfAdvanced").forEach(section => {
//                     section.classList.remove("d-none")
//                   })
                  
//                  document.getElementById("advancedSeatingAllocationSection").classList.add("d-none")
//                 } else if (data.value === 'Advanced') {
//                   document.getElementById("individualAdvanced").checked = true

//                   document.querySelectorAll(".hideIfAdvanced").forEach(section => {
//                     section.classList.add("d-none")
//                   })

//                   document.getElementById("advancedSeatingAllocationSection").classList.remove("d-none")
//                 } else {
//                   console.error("Something went wrong setting individual allocation method.")
//                 }
//                 break;
//               case "defaultWorkstation": {
//                 const spaceId = data.value;
//                 const optionToSelect = document.querySelector(`#defaultWorkstation option[value="${spaceId}"]`);
                
//                 // If the option exists, set it to selected
//                 if (optionToSelect) {
//                   optionToSelect.selected = true;
//                 } else {
//                   console.error(`Option with value "${spaceId}" not found.`);
//                 }
//                 break;
//               }
//               case "defaultOffice": {
//                 const spaceId = data.value;
//                 const optionToSelect = document.querySelector(`#defaultOffice option[value="${spaceId}"]`);
                
//                 // If the option exists, set it to selected
//                 if (optionToSelect) {
//                   optionToSelect.selected = true;
//                 } else {
//                   console.error(`Option with value "${spaceId}" not found.`);
//                 }
//                 break;
//               }
//               case "percentAssigned": 
//                 document.getElementById("seatAssignmentInput").value = data.value
//                 document.getElementById("seatAssignmentSlider").value = data.value
//                 break;
//               case "dsr":
//                 document.getElementById("levelOfSharingInput").value = data.value
//                 document.getElementById("levelOfSharingSlider").value = data.value
//                 break;
//               case "percentEnclosedAssigned":
//                 document.getElementById("assignedPopulationInput").value = data.value
//                 document.getElementById("assignedPopulationSlider").value = data.value
//                 break;
//               case "percentEnclosedShared":
//                 document.getElementById("sharingPopulationInput").value = data.value
//                 document.getElementById("sharingPopulationSlider").value = data.value
//                 break;
//               case "assignedComposition": {
                

//                 const input = document.getElementById(`advancedAssignedWorkstation-${data.value}`)
//                 const altInput = document.getElementById(`advancedAssignedOffice-${data.value}`)
                
//                 if (input) {
//                   input.value = moreData.value;
//                 } else if (altInput) {
//                   altInput.value = moreData.value
//                 } else {
//                   console.error(`Could not find the corresponding input.`);
//                 }
//                 break;
//               }
//               case "sharedComposition": {
                
                
//                 const input = document.getElementById(`advancedSharedWorkstation-${data.value}`)
//                 const altInput = document.getElementById(`advancedSharedOffice-${data.value}`)
                
//                 if (input) {
//                   input.value = moreData.value;
//                 } else if (altInput) {
//                   altInput.value = moreData.value
//                 } else {
//                   console.error(`Could not find the corresponding input.`);
//                 }
//                 break;
//               }
//               default: 
//                 console.log(`Something went wrong for ${action} action.`)
//             }

//           });

//           // Grab latest seat info and update top of page
//           fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/getSeatInfo`)
//           .then(response => {
//               if (!response.ok) {
//                   throw new Error('Network response was not ok');
//               }
//               return response.json();
//           })
//           .then(data => {
//               // Assuming the structure of the response is as described
//               updateSeatInformation(data.seats);
//           })
//           .catch(error => {
//             console.error("Failed to fetch updated seat information:", error);
//             addMessage("Failed to fetch latest seating info. Try refreshing the page.", "ai");
//           });
          
//       }

//       // Display overall success message
//       addMessage(data.message || "All actions completed successfully.", "ai");
      
//       if (data.message) {
//         chatHistory.push({ role: "assistant", content: data.message })
//       }
        
//     } catch (error) {
//         console.error("Error:", error);
//         addMessage("Something went wrong. Please try again.", "ai");
//     } finally {
//       aiSpinner.classList.toggle('d-none')
//       sendButton.classList.toggle('d-none')
//       console.log("***************")
//       console.log("***************")
//       console.log("***************")
//       console.log("Chat history after a back and forth:")
//       console.log(chatHistory)
//     }

    

    
// });

// Abstracted Fetch Handler
const fetchData = async (url, method = "GET", body = null) => {
  try {
    const options = { method, headers: { "Content-Type": "application/json" } };
    if (body) options.body = JSON.stringify(body);

    const response = await fetch(url, options);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Something went wrong.");
    }

    return data;
  } catch (error) {
    console.error(`Fetch error: ${error.message}`);
    throw error;
  }
};

const toggleSpinner = (show) => {
  const aiSpinner = document.getElementById("aiSpinner")
  aiSpinner.classList.toggle("d-none", !show);
  sendButton.classList.toggle("d-none", show);
};


const processUserMessage = () => {
  const message = messageInput.value.trim();
  if (!message) return;

  // Clear input field
  messageInput.value = "";

  toggleSpinner(true);

  // Display user message
  addMessage(message, "user");

  // Save user message to temporary chathistory
  chatHistory.push({ role: "user", content: message });
}

const sortingHat = async () => {
  try {
    const data = await fetchData("/poky/sortingHat", "POST", { chatHistory });
    const validTypes = ["action", "question", "misc"];

    if (!data.type || !validTypes.includes(data.type)) {
      addMessage(data.message || "Invalid input. Please try again.", "ai");
      chatHistory.push({ role: "assistant", content: data.message });
      return;
    }

    console.log("Sorting hat thinks this is a(n): ", data.type)

    return { userPromptType: data.type };
  } catch (error) {
    addMessage("Something went wrong. Please try again.", "ai");
  }
};

// Question layer
const questionIntent = async () => {
  try {
    const data = await fetchData("/poky/question/intent", "POST", { chatHistory, page: "HeadcountSeats" });
    


    console.log("data: ", data)
    
    const validIntents = ["definition/validation", "philosophy", "process/diagnostic"];
    const validContexts = ["page-specific", "general"];

    if (!data.intent || !validIntents.includes(data.intent)) {
      console.log("Not a valid intent")
      addMessage(data.message || "Invalid input. Please try again.", "ai");
      chatHistory.push({ role: "assistant", content: data.message });
      return;
    }

    if (!data.context || !validContexts.includes(data.context)) {
      console.log("Not a valid context")
      addMessage(data.message || "Invalid input. Please try again.", "ai");
      chatHistory.push({ role: "assistant", content: data.message });
      return;
    }

    console.log("Question Intent: ", data.intent)
    console.log("Question Context: ", data.context)

    return { intent: data.intent, context: data.context };
  } catch (error) {
    addMessage("Something went wrong. Please try again.", "ai");
  }
}

// const questionContext = async () => {
//   try {
//     const data = await fetchData("/poky/question/context", "POST", { chatHistory, page: "HeadcountSeats" });
//     const validTypes = ["page-specific", "general"];

//     if (!data.context || !validTypes.includes(data.context)) {
//       addMessage(data.message || "Invalid input. Please try again.", "ai");
//       chatHistory.push({ role: "assistant", content: data.message });
//       return;
//     }

//     console.log("Question Context: ", data.context)

//     return { userQuestionContext: data.context };
//   } catch (error) {
//     addMessage("Something went wrong. Please try again.", "ai");
//   }
// }

const questionAnswer = async (intent, context = 'general') => {
  try {
    const data = await fetchData("/poky/question/answer", "POST", { chatHistory, intent, context, page: "HeadcountSeats" });

    // Display overall success message
    addMessage(data, "ai", true);
  } catch (error) {
    addMessage("Something went wrong. Please try again.", "ai");
  }
}


const actions = async () => {
  console.log("**********")
  console.log("Actions Function:")
  try {      
    const data = await fetchData(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seats/ai-helper`, "POST", { chatHistory });

    console.log("DATA DATA DATA")
    console.log(data)

    if (!data.valid) {
      followUp = true;
      // Display overall success message
      addMessage(data.message || "I couldn't find a valid action to complete.", "ai");
      return
    } else {
      followUp = false;
    }

    // if (!data.actions) {
    //     // Display invalid message
    //     addMessage(data.message || "Invalid input. Please try again.", "ai");
    //     chatHistory.push({ role: "assistant", content: data.message })
    //     return;
    // }

    // If assigned composition is changing, zero them all out
    const isAdjustingAssignedComposition = data.actions.some(action =>
      action.actionType === "assignedComposition"
    );

    if (isAdjustingAssignedComposition) {
      // Zero out inputs
      document.querySelectorAll('.assignedCompositionInput').forEach(input => {
        input.value = 0;
      })
    }

    // If shared composition is changing, zero them all out
    const isAdjustingSharedComposition = data.actions.some(action =>
      action.actionType === "sharedComposition"
    );

    if (isAdjustingSharedComposition) {
      // Zero out inputs
      document.querySelectorAll('.sharedCompositionInput').forEach(input => {
        input.value = 0;
      })
    }

    // Display successful actions
    if (data.actions) {
      data.actions.forEach((action) => {
        const { actionType, data, moreData, message } = action
        
        // Feedback Message
        const actionMessage = `${message} <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
        addMessage(actionMessage, "ai", true);
        chatHistory.push({ role: "assistant", content: actionMessage })

        // Update DOM
        switch (actionType) {
          case "individualAllocationMethod":
            if (data.value === 'Standard') {
              document.getElementById("individualStandard").checked = true

              document.querySelectorAll(".hideIfAdvanced").forEach(section => {
                section.classList.remove("d-none")
              })
              
              document.getElementById("advancedSeatingAllocationSection").classList.add("d-none")
            } else if (data.value === 'Advanced') {
              document.getElementById("individualAdvanced").checked = true

              document.querySelectorAll(".hideIfAdvanced").forEach(section => {
                section.classList.add("d-none")
              })

              document.getElementById("advancedSeatingAllocationSection").classList.remove("d-none")
            } else {
              console.error("Something went wrong setting individual allocation method.")
            }
            break;
          case "defaultWorkstation": {
            const spaceId = data.value;
            const optionToSelect = document.querySelector(`#defaultWorkstation option[value="${spaceId}"]`);
            
            // If the option exists, set it to selected
            if (optionToSelect) {
              optionToSelect.selected = true;
            } else {
              console.error(`Option with value "${spaceId}" not found.`);
            }
            break;
          }
          case "workpoint": {
            const category = data.value;
            const utilization = moreData.value;

            
            const workpointInput = document.querySelector(`.workpoint[category-name="${category}"]`);
            
            // If the option exists, set it to selected
            if (workpointInput) {
              workpointInput.value = utilization;
            } else {
              console.error(`Option with value "${category}" not found.`);
            }
            break;
          }
          case "defaultOffice": {
            const spaceId = data.value;
            const optionToSelect = document.querySelector(`#defaultOffice option[value="${spaceId}"]`);
            
            // If the option exists, set it to selected
            if (optionToSelect) {
              optionToSelect.selected = true;
            } else {
              console.error(`Option with value "${spaceId}" not found.`);
            }
            break;
          }
          case "percentAssigned": 
            document.getElementById("seatAssignmentInput").value = data.value
            document.getElementById("seatAssignmentSlider").value = data.value
            break;
          case "dsr":
            document.getElementById("levelOfSharingInput").value = data.value
            document.getElementById("levelOfSharingSlider").value = data.value
            break;
          case "percentEnclosedAssigned":
            document.getElementById("assignedPopulationInput").value = data.value
            document.getElementById("assignedPopulationSlider").value = data.value
            break;
          case "percentEnclosedShared":
            document.getElementById("sharingPopulationInput").value = data.value
            document.getElementById("sharingPopulationSlider").value = data.value
            break;
          case "assignedComposition": {
            

            const input = document.getElementById(`advancedAssignedWorkstation-${data.value}`)
            const altInput = document.getElementById(`advancedAssignedOffice-${data.value}`)
            
            if (input) {
              input.value = moreData.value;
            } else if (altInput) {
              altInput.value = moreData.value
            } else {
              console.error(`Could not find the corresponding input.`);
            }
            break;
          }
          case "sharedComposition": {
            
            
            const input = document.getElementById(`advancedSharedWorkstation-${data.value}`)
            const altInput = document.getElementById(`advancedSharedOffice-${data.value}`)
            
            if (input) {
              input.value = moreData.value;
            } else if (altInput) {
              altInput.value = moreData.value
            } else {
              console.error(`Could not find the corresponding input.`);
            }
            break;
          }
          default: 
            console.log(`Something went wrong for ${action} action.`)
        }

      });

      // Grab latest seat info and update top of page
      fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/getSeatInfo`)
      .then(response => {
          if (!response.ok) {
              throw new Error('Network response was not ok');
          }
          return response.json();
      })
      .then(data => {
          // Assuming the structure of the response is as described
          updateSeatInformation(data.seats);
      })
      .catch(error => {
        console.error("Failed to fetch updated seat information:", error);
        addMessage("Failed to fetch latest seating info. Try refreshing the page.", "ai");
      });
    }

    // Display overall success message
    addMessage(data.message || "All actions completed successfully.", "ai");
    
    if (data.message) {
      chatHistory.push({ role: "assistant", content: data.message })
    }
        
  } catch (error) {
    console.error("Error:", error);
    addMessage("Something went wrong. Please try again.", "ai");
  } 
}

const chitChat = async () => {
  try {      
    const data = await fetchData(`/poky/chitChat`, "POST", { chatHistory });

    // Display overall success message
    addMessage(data || "Hi I'm hear to help make your life a bit easier. How can I help?", "ai");
        
  } catch (error) {
    console.error("Error:", error);
    addMessage("Something went wrong. Please try again.", "ai");
  } 
}

// Is this potentially a follow-up message to an action?
let followUp = false

// Sorting Hat Version
sendButton.addEventListener("click", async () => {
  try {
    processUserMessage();

    const sortingHatReponse = await sortingHat(chatHistory);
  
    if (!sortingHatReponse.userPromptType) {
      // Display overall success message
      addMessage("Something went wrong.", "ai");
      return
    }
  
    const { userPromptType } = sortingHatReponse;
  
    if (userPromptType === "action") {
      console.log("ACTION type detected!!!!!")
      await actions();
    } else if (userPromptType === "question") {
      // Question
      const {intent, context} = await questionIntent();
      // console.log("Output from quesstion intent: ", xxx)
      await questionAnswer(intent, context);
    } else {
      if (followUp) {
        await actions();
      } else {
        // Misc
        await chitChat();
      }
      
    }
  } catch (error) {
    console.error("Error:", error);
    addMessage("Something went wrong. Please try again.", "ai");
  } finally {
    toggleSpinner(false);
    // console.log("***************")
    // console.log("***************")
    // console.log("***************")
    // console.log("Chat history after a back and forth:")
    // console.log(chatHistory)
  }
});

// Allow "Enter" to send the message
messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault();
        sendButton.click();
    }
});