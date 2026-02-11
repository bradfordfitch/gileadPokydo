const projectId = document.getElementById("data").getAttribute("data-project-id");
const scenarioId = document.getElementById("data").getAttribute("data-scenario-id");

const pageId = "headcountSeats";

const assignedWks = document.getElementById("assignedWks");
const assignedOff = document.getElementById("assignedOff");
const assignedSeats = document.getElementById("assignedSeats");

const sharedWks = document.getElementById("sharedWks");
const sharedOff = document.getElementById("sharedOff");
const sharedSeats = document.getElementById("sharedSeats");

const totalSeats = document.getElementById("totalSeats");

// const hybridPlannerModal = document.getElementById('hybridPlannerModal');
// const myHybridPlannerModal = new bootstrap.Modal(hybridPlannerModal);

// Current Values
let percentAssigned = document.getElementById("data").dataset.percentAssigned;
let dsr = document.getElementById("data").dataset.dsr;
let assignedPercentEnclosed = document.getElementById("data").dataset.assignedPercentEnclosed;
let sharedPercentEnclosed = document.getElementById("data").dataset.sharedPercentEnclosed;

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
  // Temporarily hide AI Helper button until it's updated for the new seats page
  const pokyBtn = document.getElementById('pokyButton');
  if (pokyBtn) pokyBtn.style.display = 'none';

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
  lockInputs('scenario-setting');
  showAlert('Updating advanced seating assumptions...', 'primary', true);
  console.log("Hit Saved Advanced Individual Assumptions");

  // Gather inputs and prepare data
  const inputs = document.querySelectorAll(".advancedIndividual");
  const data = Array.from(inputs).map(input => ({
      spaceId: input.getAttribute("space-id"),
      value: input.value ? parseInt(input.value) : 0, // convert input value to integer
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
      unlockInputs('scenario-setting');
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

function preventBlankInputs () {
  const individualAllocation = getSelectedRadioValue('scenario[designAssumptions][individualAllocation]')
  const assignedPopulationInput = document.getElementById("assignedPopulationInput");
  const sharingPopulationInput = document.getElementById("sharingPopulationInput");
  const levelOfSharingInput = document.getElementById("levelOfSharingInput");
  const seatAssignmentInput = document.getElementById("seatAssignmentInput");

  let somethingWasBlank = false;

  if (!seatAssignmentInput.value) {
    seatAssignmentInput.value = parseInt(percentAssigned)
    somethingWasBlank = true;
  } else {
    percentAssigned = seatAssignmentInput.value
  }

  if (!levelOfSharingInput.value || levelOfSharingInput.value < 1) {
    levelOfSharingInput.value = parseFloat(dsr)
    document.getElementById('sharingRatioText').innerText = `${parseFloat(dsr)} people for every 1 individual seat (workstations + offices)`;
    somethingWasBlank = true;
  } else {
    dsr = levelOfSharingInput.value
  }

  if (individualAllocation === "Standard") {
    if (!assignedPopulationInput.value) {
      assignedPopulationInput.value = parseInt(assignedPercentEnclosed)
      somethingWasBlank = true;
    } else {
      assignedPercentEnclosed = assignedPopulationInput.value
    }

    if (!sharingPopulationInput.value) {
      sharingPopulationInput.value = parseInt(sharedPercentEnclosed)
      somethingWasBlank = true;
    } else {
      sharedPercentEnclosed = sharingPopulationInput.value
    }
  } 

  return somethingWasBlank
}

// Function to handle form input/change event
function handleFormChange(event) {
  if (!beginOperation()) {
    // If beginOperation returns false, it means an operation is already in progress.
    return;
  }

  const somethingWasBlank = preventBlankInputs();

  if (somethingWasBlank) {
    showAlert("Please don't leave assumptions blank.", 'warning');
    unlockInputs('scenario-setting');
    endOperation();
    return
  }

  lockInputs('scenario-setting');
  lockInputs('advancedIndividual');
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
  .then(response => response.json())
  .then(data => {
    console.log("Data:")
    console.log(data)
    if (!data.success) {
      showAlert(data.message || "Error updating seating assumptions", 'danger');
      throw new Error(data.message || "Update failed");
    }
    showAlert('Seating assumptions updated successfully', 'success');
    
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
    showAlert(error.message || 'Error updating seating assumptions', 'danger');
    console.error("Seating Update Error:", error);
  })
  .finally(() => {
    unlockInputs('scenario-setting');
    unlockInputs('advancedIndividual');
    endOperation();
  });
}

// document.addEventListener('DOMContentLoaded', function() {
//   form.addEventListener('input', handleFormChange);
//   form.addEventListener('change', handleFormChange);
// });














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



  // Inject CSS for alert progress animation (only once)
  if (!document.getElementById('alertProgressStyles')) {
    const style = document.createElement('style');
    style.id = 'alertProgressStyles';
    style.textContent = `
      .alert-with-progress {
        position: relative;
        overflow: hidden;
      }
      .alert-with-progress::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        height: 100%;
        width: 0%;
        background: rgba(0, 0, 0, 0.1);
        animation: alertProgress 3s linear forwards;
        pointer-events: none;
      }
      @keyframes alertProgress {
        from { width: 0%; }
        to { width: 100%; }
      }
    `;
    document.head.appendChild(style);
  }

  const showAlert = (message, type, isLoading = false) => {
    const alertPlaceholder = document.getElementById('alertPlaceholder');
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} alert-dismissible fade show`;
    alert.role = 'alert';
    if (isLoading) {
        message += ` <div class="spinner-border spinner-border-sm" role="status"></div>`;
    } else {
        // Add progress animation class for auto-dismissing alerts
        alert.classList.add('alert-with-progress');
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





// Protect form while saving
const lockInputs = (specificClass) => {
  console.log("Locking inputs");
  document.querySelectorAll(`.${specificClass}`).forEach(input => {
    input.disabled = true; // Disable the input
    // console.log("Input disabled: ", input);
  });
}

// const unlockInputs = (specificClass) => {
//   console.log("Unlocking inputs");
//   document.querySelectorAll(`.${specificClass}`).forEach(input => {
//     input.disabled = false; // Enable the input
//     // console.log("Input enabled: ", input);
//   });
// }

const unlockInputs = (specificClass) => {
  console.log("Unlocking inputs");
  document.querySelectorAll(`.${specificClass}`).forEach(input => {
    // Only enable the input if we're not in Advanced methodology
    // OR if the input is not one of the specified IDs
    if (!(planningMethodology === "Advanced" && (input.id === "levelOfSharingInput" || input.id === "levelOfSharingSlider"))) {
      input.disabled = false; // Enable the input
    }
    // console.log("Input enabled: ", input);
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
    const data = await fetchData("/poky/sortingHat", "POST", { chatHistory, pageSpecificPrompt: 'headcountSeats' });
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
    const data = await fetchData("/poky/question/intent", "POST", { chatHistory, page: "headcountSeats" });
    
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

const questionAnswer = async (intent, context = 'general') => {
  try {
    const data = await fetchData("/poky/question/answer", "POST", { chatHistory, intent, context, page: "headcountSeats" });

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
      chatHistory.push({ role: "assistant", content: data.message })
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
    // addMessage(data.message || "All actions completed successfully.", "ai");
    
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

// Prevent Over 100 on Percent Inputs
document.addEventListener('DOMContentLoaded', () => {
  const numberInputs = document.querySelectorAll('input[type="number"][max="100"]');
  
  numberInputs.forEach(input => {
    input.addEventListener('input', () => {
      if (Number(input.value) > 100) {
        showAlert("Percent inputs can't be over 100%", "warning")
        input.value = 100;
      }
    });
  });

  // For Advanced Individual
  document.querySelectorAll("#advancedSeatingAllocationSection .advancedIndividual[max='100']").forEach(input => {
    input.addEventListener('input', () => {
      // Limit the value to 100
      if (Number(input.value) > 100) {
        input.value = 100;
      }
      // Call your existing update function
      updatePopulationTotal();
    });
  });
});



// Fancy Nav Stuff
document.addEventListener('DOMContentLoaded', function () {
  const navLinks = document.querySelectorAll('.menu.nav-link');
  let originalActiveLink = document.querySelector('.menu.nav-link.active');

  // Function to update the original active link
  function updateOriginalActiveLink() {
      originalActiveLink = document.querySelector('.menu.nav-link.active');
  }

  navLinks.forEach(link => {
      link.addEventListener('click', function() {
          if (link !== originalActiveLink) {
              // Update active link on click
              originalActiveLink.classList.remove('active', 'hover-active');
              link.classList.add('active');
              updateOriginalActiveLink();
          }
      });

      link.addEventListener('mouseenter', function() {
          if (link !== originalActiveLink) {
              link.classList.add('hover-active');
              originalActiveLink.classList.add('nav-link-inactive');
          }
      });

      link.addEventListener('mouseleave', function() {
          link.classList.remove('hover-active');
          originalActiveLink.classList.remove('nav-link-inactive');
      });
  });

  // Update original active link on tab change
  document.querySelector('.nav').addEventListener('shown.bs.tab', updateOriginalActiveLink);
});

// Track what tab you were on last
document.querySelectorAll('.menu.nav-link').forEach(tab => {
  tab.addEventListener('click', function() {
    const selectedTab = this.getAttribute('href').substring(1); // Get the tab name from href attribute
    window.history.pushState({}, '', `#${selectedTab}`);
  });
});
  
// Load page on that tab
document.addEventListener('DOMContentLoaded', () => {
  const tabs = document.querySelectorAll('.nav-link');
  let currentTab = window.location.hash.substring(1); // Get the current tab from the URL
  currentTab = '#'+ currentTab

  if (currentTab) {
    tabs.forEach(tab => {
      if (tab.getAttribute('href') === currentTab) {
        console.log("Found it")
        // Activate this tab
        new bootstrap.Tab(tab).show(); // Using Bootstrap's Tab component
      }
    });
  }
});

// ========================================
// SEATS BY GROUP INTEGRATION
// ========================================

// Parse data from EJS
const dataEl = document.getElementById('data');
let sbgDepartments = [];
let sbgDefaultSeating = {};
let sbgSummaryStats = {};

try {
  sbgDepartments = JSON.parse(dataEl.getAttribute('data-departments') || '[]');
  sbgDefaultSeating = JSON.parse(dataEl.getAttribute('data-default-seating') || '{}');
  sbgSummaryStats = JSON.parse(dataEl.getAttribute('data-summary-stats') || '{}');
} catch (e) {
  console.error('Error parsing departments data:', e);
}

// State
let sbgCurrentFilter = 'all';
let sbgCurrentSort = 'alpha-asc';
let sbgDirectEntryMode = false;
let sbgMixMode = 'single'; // 'single' or 'multiple'
let sbgMultiAssignedRows = []; // [{spaceId, pct, count}]
let sbgMultiSharedRows = []; // [{spaceId, pct, count}]
let sbgSlidePanel = {
  isOpen: false,
  currentDeptId: null,
  currentDeptName: null,
  originalValues: null
};

// DOM Elements for seatsByGroup modal
const sbgGridView = document.getElementById('sbgGridView');
const sbgSlidePanelEl = document.getElementById('sbgSlidePanel');
const sbgDepartmentsGrid = document.getElementById('sbgDepartmentsGrid');
const customizeSeatsByGroupModal = document.getElementById('customizeSeatsByGroupModal');

// ==================== UTILITY FUNCTIONS ====================

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function groupDepartmentsByName(depts) {
  const map = new Map();
  depts.forEach(d => {
    if (!map.has(d.name)) {
      map.set(d.name, {
        name: d.name,
        roles: [],
        totalHeadcount: 0,
        hasCustom: false,
        hasDefault: false
      });
    }
    const group = map.get(d.name);
    group.roles.push(d);
    group.totalHeadcount += d.planningHeadcount || 0;
    if (d.individualWorkSeating?.useDefault === false) {
      group.hasCustom = true;
    } else {
      group.hasDefault = true;
    }
  });
  return Array.from(map.values());
}

function filterGroups(groups) {
  if (sbgCurrentFilter === 'all') return groups;
  if (sbgCurrentFilter === 'default') return groups.filter(g => g.hasDefault);
  if (sbgCurrentFilter === 'custom') return groups.filter(g => g.hasCustom);
  return groups;
}

function sortGroups(groups) {
  return [...groups].sort((a, b) => {
    switch (sbgCurrentSort) {
      case 'alpha-asc': return a.name.localeCompare(b.name);
      case 'alpha-desc': return b.name.localeCompare(a.name);
      case 'hc-desc': return b.totalHeadcount - a.totalHeadcount;
      case 'hc-asc': return a.totalHeadcount - b.totalHeadcount;
      default: return 0;
    }
  });
}

function getSeatingOneLiner(dept) {
  const pct = dept.individualWorkSeating?.percentAssigned ?? 100;
  const dsr = dept.individualWorkSeating?.dsr ?? 1;
  if (pct === 100) return '100% Assigned';
  if (pct === 0) return `100% Sharing @ ${dsr.toFixed(2)}:1`;
  return `${pct}% Asgn | ${100 - pct}% Sharing @ ${dsr.toFixed(2)}:1`;
}

function getTotalSeats(dept) {
  const s = dept.seats || {};
  return (s.workstations?.assigned || 0) + (s.workstations?.shared || 0) +
         (s.offices?.assigned || 0) + (s.offices?.shared || 0);
}

// ==================== RENDER DEPARTMENT CARDS ====================

function updateFilterCounts() {
  const totalCount = sbgDepartments.length;
  const defaultCount = sbgDepartments.filter(d => d.individualWorkSeating?.useDefault !== false).length;
  const customCount = totalCount - defaultCount;

  const allCountEl = document.getElementById('sbgFilterCountAll');
  const defaultCountEl = document.getElementById('sbgFilterCountDefault');
  const customCountEl = document.getElementById('sbgFilterCountCustom');

  if (allCountEl) allCountEl.textContent = totalCount;
  if (defaultCountEl) defaultCountEl.textContent = defaultCount;
  if (customCountEl) customCountEl.textContent = customCount;
}

function sbgRenderGrid() {
  if (!sbgDepartmentsGrid) return;

  // Update filter counts
  updateFilterCounts();

  const groups = sortGroups(filterGroups(groupDepartmentsByName(sbgDepartments)));

  if (groups.length === 0) {
    sbgDepartmentsGrid.innerHTML = '<div class="text-center text-muted py-5">No departments match the current filter.</div>';
    return;
  }

  // Render department cards
  let cardsHtml = groups.map(group => {
    if (group.roles.length === 1) {
      return createSingleRoleCard(group.roles[0]);
    } else {
      return createMultiRoleCard(group);
    }
  }).join('');

  // Add "Add Department" card at the end (only show when filter is "all")
  if (sbgCurrentFilter === 'all') {
    cardsHtml += `
      <div class="sbg-card sbg-card-add" id="sbgAddDeptCard">
        <i class="bi bi-plus-circle"></i>
        <span>Add Group</span>
      </div>
    `;
  }

  sbgDepartmentsGrid.innerHTML = cardsHtml;

  // Add click handlers for single-role cards
  document.querySelectorAll('.sbg-card.single-role').forEach(card => {
    card.addEventListener('click', (e) => {
      e.stopPropagation(); // Prevent bubbling to grid which would close the panel
      const deptId = card.getAttribute('data-dept-id');
      const deptName = card.getAttribute('data-dept-name');
      openDepartmentSlidePanel(deptId, deptName);
    });
  });

  // Add click handlers for multi-role edit buttons
  document.querySelectorAll('.sbg-role-edit-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const deptId = btn.getAttribute('data-dept-id');
      const deptName = btn.getAttribute('data-dept-name');
      openDepartmentSlidePanel(deptId, deptName);
    });
  });

  // Add click handler for "Add Department" card
  document.getElementById('sbgAddDeptCard')?.addEventListener('click', (e) => {
    e.stopPropagation();
    openAddDepartmentModal();
  });
}

function createSingleRoleCard(dept) {
  const isCustom = dept.individualWorkSeating?.useDefault === false;
  const totalSeats = getTotalSeats(dept);
  const oneLiner = getSeatingOneLiner(dept);
  const displayName = dept.role ? `${dept.name} (${dept.role})` : dept.name;

  return `
    <div class="sbg-card single-role" data-dept-id="${dept._id}" data-dept-name="${escapeHtml(displayName)}">
      <div class="sbg-card-header">
        <div>
          <h6 class="sbg-card-name">${escapeHtml(dept.name)}</h6>
          ${dept.role ? `<span class="sbg-card-hc">${escapeHtml(dept.role)}</span>` : ''}
        </div>
        <span class="sbg-card-status ${isCustom ? 'custom' : 'default'}">${isCustom ? 'Custom' : 'Default'}</span>
      </div>
      <div class="sbg-card-body">
        <span class="badge bg-primary">${dept.planningHeadcount || 0} HC</span>
        <div class="sbg-card-seats">
          <div class="sbg-card-seat-item">
            <span class="sbg-card-seat-value">${totalSeats}</span>
            <span class="sbg-card-seat-label">Total</span>
          </div>
          <div class="sbg-card-seat-item">
            <span class="sbg-card-seat-value">${(dept.seats?.workstations?.assigned || 0) + (dept.seats?.workstations?.shared || 0)}</span>
            <span class="sbg-card-seat-label">Wks</span>
          </div>
          <div class="sbg-card-seat-item">
            <span class="sbg-card-seat-value">${(dept.seats?.offices?.assigned || 0) + (dept.seats?.offices?.shared || 0)}</span>
            <span class="sbg-card-seat-label">Off</span>
          </div>
        </div>
      </div>
      <div class="sbg-card-oneliner">${oneLiner}</div>
    </div>
  `;
}

function createMultiRoleCard(group) {
  const rolesHtml = group.roles.slice(0, 2).map(dept => {
    const isCustom = dept.individualWorkSeating?.useDefault === false;
    const displayName = dept.role ? `${dept.name} (${dept.role})` : `${dept.name} (General)`;
    return `
      <div class="sbg-role-row">
        <div>
          <span class="sbg-role-name">${escapeHtml(dept.role || '(General)')}</span>
          <span class="badge bg-secondary ms-2">${dept.planningHeadcount || 0}</span>
          <span class="sbg-card-status ${isCustom ? 'custom' : 'default'} ms-2">${isCustom ? 'Cust' : 'Def'}</span>
        </div>
        <button class="sbg-role-edit-btn" data-dept-id="${dept._id}" data-dept-name="${escapeHtml(displayName)}">Edit</button>
      </div>
    `;
  }).join('');

  const moreCount = group.roles.length - 2;
  const moreHtml = moreCount > 0 ? `
    <span class="sbg-expand-toggle" data-bs-toggle="collapse" data-bs-target="#more-${group.name.replace(/\s/g, '-')}">
      +${moreCount} more
    </span>
    <div class="collapse" id="more-${group.name.replace(/\s/g, '-')}">
      ${group.roles.slice(2).map(dept => {
        const isCustom = dept.individualWorkSeating?.useDefault === false;
        const displayName = dept.role ? `${dept.name} (${dept.role})` : `${dept.name} (General)`;
        return `
          <div class="sbg-role-row">
            <div>
              <span class="sbg-role-name">${escapeHtml(dept.role || '(General)')}</span>
              <span class="badge bg-secondary ms-2">${dept.planningHeadcount || 0}</span>
              <span class="sbg-card-status ${isCustom ? 'custom' : 'default'} ms-2">${isCustom ? 'Cust' : 'Def'}</span>
            </div>
            <button class="sbg-role-edit-btn" data-dept-id="${dept._id}" data-dept-name="${escapeHtml(displayName)}">Edit</button>
          </div>
        `;
      }).join('')}
    </div>
  ` : '';

  return `
    <div class="sbg-card multi-role">
      <div class="sbg-card-header">
        <div>
          <h6 class="sbg-card-name">${escapeHtml(group.name)}</h6>
          <span class="sbg-card-hc">${group.roles.length} roles | ${group.totalHeadcount} total HC</span>
        </div>
      </div>
      <div class="sbg-card-body flex-column align-items-stretch">
        ${rolesHtml}
        ${moreHtml}
      </div>
    </div>
  `;
}

// ==================== SLIDE PANEL ====================

function openDepartmentSlidePanel(deptId, deptName) {
  sbgSlidePanel.currentDeptId = deptId;
  sbgSlidePanel.currentDeptName = deptName;

  // Find department data
  const dept = sbgDepartments.find(d => d._id === deptId);
  if (!dept) {
    console.error('Department not found:', deptId);
    return;
  }

  // Store original values for undo
  sbgSlidePanel.originalValues = JSON.parse(JSON.stringify(dept));

  // Populate panel - basic fields
  document.getElementById('sbgPanelDeptName').textContent = deptName;
  document.getElementById('sbgPlanningHeadcount').value = dept.planningHeadcount || 0;
  document.getElementById('sbgPercentAssigned').value = dept.individualWorkSeating?.percentAssigned ?? 100;
  document.getElementById('sbgDsr').value = dept.individualWorkSeating?.dsr ?? 1;

  // Populate office/workstation percentage inputs
  const pctAssignedOffices = dept.individualWorkSeating?.assignedPercentEnclosed ?? sbgDefaultSeating?.assignedPercentEnclosed ?? 0;
  const pctSharedOffices = dept.individualWorkSeating?.sharedPercentEnclosed ?? sbgDefaultSeating?.sharedPercentEnclosed ?? 0;

  document.getElementById('sbgPercentAssignedOffices').value = pctAssignedOffices;
  document.getElementById('sbgPercentAssignedWorkstations').value = 100 - pctAssignedOffices;
  document.getElementById('sbgPercentSharedOffices').value = pctSharedOffices;
  document.getElementById('sbgPercentSharedWorkstations').value = 100 - pctSharedOffices;

  // Populate direct entry (manual) inputs from seat data
  document.getElementById('sbgAssignedOfficeInput').value = dept.seats?.offices?.assigned || 0;
  document.getElementById('sbgAssignedWksInput').value = dept.seats?.workstations?.assigned || 0;
  document.getElementById('sbgSharedOfficeInput').value = dept.seats?.offices?.shared || 0;
  document.getElementById('sbgSharedWksInput').value = dept.seats?.workstations?.shared || 0;

  // Populate space dropdowns
  populateSpaceDropdowns(dept);

  // Detect mix mode from department data
  const hasMultiWks = dept.individualWorkSeating?.workstations?.length > 0;
  const hasMultiOff = dept.individualWorkSeating?.offices?.length > 0;
  if (hasMultiWks || hasMultiOff) {
    // Populate multi rows from saved data
    sbgMultiAssignedRows = [];
    sbgMultiSharedRows = [];

    // Build rows from workstations and offices arrays
    const allEntries = [
      ...(dept.individualWorkSeating.workstations || []).map(ws => ({ ...ws, spaceId: ws.object?._id || ws.object })),
      ...(dept.individualWorkSeating.offices || []).map(off => ({ ...off, spaceId: off.object?._id || off.object }))
    ];

    // Saved data is always in counts — derive percentages for the pct field
    const hc = parseInt(document.getElementById('sbgPlanningHeadcount').value) || 0;
    const pctAssignedVal = dept.individualWorkSeating?.percentAssigned ?? 100;
    const dsrVal = dept.individualWorkSeating?.dsr ?? 1;
    const assignedPopCalc = Math.round(hc * pctAssignedVal / 100);
    const sharingPopCalc = hc - assignedPopCalc;
    const totalSharedSeatsCalc = sharingPopCalc > 0 ? Math.round(sharingPopCalc / dsrVal) : 0;

    allEntries.forEach(entry => {
      if (entry.assignedQty > 0) {
        const pct = entry.assignedComposition || (assignedPopCalc > 0 ? Math.round(entry.assignedQty / assignedPopCalc * 100) : 0);
        sbgMultiAssignedRows.push({ spaceId: entry.spaceId, pct: pct, count: entry.assignedQty });
      }
      if (entry.sharedQty > 0) {
        const pct = entry.sharedComposition || (totalSharedSeatsCalc > 0 ? Math.round(entry.sharedQty / totalSharedSeatsCalc * 100) : 0);
        sbgMultiSharedRows.push({ spaceId: entry.spaceId, pct: pct, count: entry.sharedQty });
      }
    });

    // Ensure at least one row in each section
    if (sbgMultiAssignedRows.length === 0) {
      const firstId = allEntries[0]?.spaceId || document.getElementById('sbgDefaultOffice')?.value;
      if (firstId) sbgMultiAssignedRows.push({ spaceId: firstId, pct: 0, count: 0 });
    }
    if (sbgMultiSharedRows.length === 0) {
      const firstId = allEntries[0]?.spaceId || document.getElementById('sbgDefaultOffice')?.value;
      if (firstId) sbgMultiSharedRows.push({ spaceId: firstId, pct: 0, count: 0 });
    }

    // Set mix mode to multiple and activate the toggle
    sbgMixMode = 'multiple';
    sbgDirectEntryMode = dept.individualWorkSeating?.allocateByCount || false;

    const activeMode = sbgDirectEntryMode ? 'direct' : 'percent';
    document.querySelectorAll('#sbgModeToggle .btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-mode') === activeMode);
    });
    document.querySelectorAll('#sbgMixToggle .sbg-mix-btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-mix') === 'multiple');
    });
    // Hide seat assignment section in count mode
    const seatAssignmentSection = document.getElementById('sbgSeatAssignmentSection');
    if (seatAssignmentSection) seatAssignmentSection.style.display = sbgDirectEntryMode ? 'none' : '';
    toggleMixMode('multiple');
  } else {
    // Reset to single mode
    sbgMixMode = 'single';
    sbgMultiAssignedRows = [];
    sbgMultiSharedRows = [];
    sbgDirectEntryMode = dept.individualWorkSeating?.allocateByCount || false;
    const singleMode = sbgDirectEntryMode ? 'direct' : 'percent';
    document.querySelectorAll('#sbgModeToggle .btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-mode') === singleMode);
    });
    document.querySelectorAll('#sbgMixToggle .sbg-mix-btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-mix') === 'single');
    });
    document.getElementById('sbgSingleMode').style.display = '';
    document.getElementById('sbgMultipleMode').style.display = 'none';
    // Set percent/direct mode display based on saved preference
    document.querySelectorAll('#sbgSlidePanel .sbg-percent-mode').forEach(el => el.style.display = sbgDirectEntryMode ? 'none' : 'block');
    document.querySelectorAll('#sbgSlidePanel .sbg-direct-mode').forEach(el => el.style.display = sbgDirectEntryMode ? 'block' : 'none');
    // Hide seat assignment section in count mode
    const seatAssignmentSection = document.getElementById('sbgSeatAssignmentSection');
    if (seatAssignmentSection) seatAssignmentSection.style.display = sbgDirectEntryMode ? 'none' : '';
  }

  // Calculate and display values
  updateSlidePanelCalculations();

  // Reset save button state
  const saveBtn = document.getElementById('sbgSaveDeptBtn');
  if (saveBtn) {
    saveBtn.disabled = false;
    saveBtn.innerHTML = '<i class="bi bi-check-lg me-1"></i>Save';
  }

  // Scroll modal body to top before opening panel
  const modalBody = document.getElementById('sbgModalBody');
  if (modalBody) modalBody.scrollTop = 0;

  // Open panel
  sbgSlidePanelEl.classList.add('open');
  sbgGridView.classList.add('dimmed');
  modalBody?.classList.add('panel-open');
  sbgSlidePanel.isOpen = true;
}

function closeDepartmentSlidePanel() {
  sbgSlidePanelEl.classList.remove('open');
  sbgGridView.classList.remove('dimmed');
  document.getElementById('sbgModalBody')?.classList.remove('panel-open');
  sbgSlidePanel.isOpen = false;
  sbgSlidePanel.currentDeptId = null;
  sbgSlidePanel.currentDeptName = null;
  sbgSlidePanel.originalValues = null;
}

function populateSpaceDropdowns(dept) {
  const officeSelect = document.getElementById('sbgDefaultOffice');
  const wksSelect = document.getElementById('sbgDefaultWorkstation');

  // Clone options from templates
  const officeTemplate = document.getElementById('officeOptions');
  const wksTemplate = document.getElementById('workstationOptions');

  if (officeTemplate && wksTemplate) {
    officeSelect.innerHTML = officeTemplate.innerHTML;
    wksSelect.innerHTML = wksTemplate.innerHTML;
  }

  // Set selected values
  const selectedOffice = dept.individualWorkSeating?.defaultOffice?._id || dept.individualWorkSeating?.defaultOffice;
  const selectedWks = dept.individualWorkSeating?.defaultWorkstation?._id || dept.individualWorkSeating?.defaultWorkstation;

  if (selectedOffice) officeSelect.value = selectedOffice;
  if (selectedWks) wksSelect.value = selectedWks;
}

// Visual feedback - flash green with black text (class-based for colored column readability)
function sbgFlashGreen(element) {
  if (!element) return;
  element.classList.add('sbg-flash-green');
  setTimeout(() => {
    element.classList.remove('sbg-flash-green');
  }, 2000);
}

function updateSlidePanelCalculations(flashElements = false) {
  if (sbgMixMode === 'multiple') {
    updateMultiCalculations();
    // Still update DSR and population displays below
  }

  const hc = parseInt(document.getElementById('sbgPlanningHeadcount').value) || 0;
  const pctAssigned = parseInt(document.getElementById('sbgPercentAssigned').value) || 0;
  const dsr = parseFloat(document.getElementById('sbgDsr').value) || 1;

  const assignedPop = Math.round(hc * pctAssigned / 100);
  const sharingPop = hc - assignedPop;
  const totalSharedSeats = sharingPop > 0 ? Math.round(sharingPop / dsr) : 0;

  // Update DSR descriptor
  const dsrDescriptor = document.getElementById('sbgDsrDescriptor');
  if (dsrDescriptor) {
    if (sharingPop > 0 && dsr > 1) {
      const exact = sharingPop / dsr;
      const hasRemainder = exact % 1 !== 0;
      const icon = '<i class="bi bi-arrow-right-circle"></i>';
      dsrDescriptor.innerHTML = hasRemainder
        ? `${icon} ${sharingPop} / ${dsr} = ~${exact.toFixed(1)} &#8594; ${totalSharedSeats} shared seats`
        : `${icon} ${sharingPop} / ${dsr} = ${totalSharedSeats} shared seats`;
      dsrDescriptor.style.display = '';
    } else {
      dsrDescriptor.style.display = 'none';
    }
  }

  // Update population displays
  document.getElementById('sbgAssignedPop').textContent = assignedPop;
  document.getElementById('sbgSharingPop').textContent = sharingPop;

  // Update card subtotals — in direct entry single mode, use actual input sums
  if (sbgDirectEntryMode && sbgMixMode !== 'multiple') {
    const aOff = parseInt(document.getElementById('sbgAssignedOfficeInput')?.value) || 0;
    const aWks = parseInt(document.getElementById('sbgAssignedWksInput')?.value) || 0;
    const sOff = parseInt(document.getElementById('sbgSharedOfficeInput')?.value) || 0;
    const sWks = parseInt(document.getElementById('sbgSharedWksInput')?.value) || 0;
    document.getElementById('sbgTotalAssignedDisplay').textContent = aOff + aWks;
    document.getElementById('sbgTotalSharedDisplay').textContent = sOff + sWks;
  } else {
    document.getElementById('sbgTotalAssignedDisplay').textContent = assignedPop;
    document.getElementById('sbgTotalSharedDisplay').textContent = totalSharedSeats;
  }

  // Skip single-mode seat calculations if in multiple mode (handled by updateMultiCalculations)
  if (sbgMixMode !== 'multiple') {
    let assignedOffices, assignedWks, sharedOffices, sharedWks;

    if (sbgDirectEntryMode) {
      // Count/manual mode: read from manual inputs
      assignedOffices = parseInt(document.getElementById('sbgAssignedOfficeInput')?.value) || 0;
      assignedWks = parseInt(document.getElementById('sbgAssignedWksInput')?.value) || 0;
      sharedOffices = parseInt(document.getElementById('sbgSharedOfficeInput')?.value) || 0;
      sharedWks = parseInt(document.getElementById('sbgSharedWksInput')?.value) || 0;

      // Update percent mode displays to match
      document.getElementById('sbgAssignedOfficeCount').textContent = `= ${assignedOffices}`;
      document.getElementById('sbgAssignedWksCount').textContent = `= ${assignedWks}`;
      document.getElementById('sbgSharedOfficeCount').textContent = `= ${sharedOffices}`;
      document.getElementById('sbgSharedWksCount').textContent = `= ${sharedWks}`;
    } else {
      // Percent mode: calculate from percentages
      const pctAssignedOffices = parseInt(document.getElementById('sbgPercentAssignedOffices')?.value) || 0;
      const pctSharedOffices = parseInt(document.getElementById('sbgPercentSharedOffices')?.value) || 0;

      assignedOffices = Math.round(assignedPop * pctAssignedOffices / 100);
      assignedWks = assignedPop - assignedOffices;
      sharedOffices = Math.round(totalSharedSeats * pctSharedOffices / 100);
      sharedWks = totalSharedSeats - sharedOffices;

      // Update percent mode displays (spans)
      document.getElementById('sbgAssignedOfficeCount').textContent = `= ${assignedOffices}`;
      document.getElementById('sbgAssignedWksCount').textContent = `= ${assignedWks}`;
      document.getElementById('sbgSharedOfficeCount').textContent = `= ${sharedOffices}`;
      document.getElementById('sbgSharedWksCount').textContent = `= ${sharedWks}`;

      // Update direct entry (manual) inputs to match
      document.getElementById('sbgAssignedOfficeInput').value = assignedOffices;
      document.getElementById('sbgAssignedWksInput').value = assignedWks;
      document.getElementById('sbgSharedOfficeInput').value = sharedOffices;
      document.getElementById('sbgSharedWksInput').value = sharedWks;
    }

    // Update totals
    document.getElementById('sbgTotalOffices').textContent = assignedOffices + sharedOffices;
    document.getElementById('sbgTotalWorkstations').textContent = assignedWks + sharedWks;
    document.getElementById('sbgTotalSeatsPanel').textContent = (assignedOffices + assignedWks) + (sharedOffices + sharedWks);
  }

  // Show/hide DSR row based on percent assigned
  const dsrRow = document.getElementById('sbgDsrRow');
  if (dsrRow) {
    dsrRow.style.display = pctAssigned >= 100 ? 'none' : 'block';
  }

  // Show/hide assigned vs shared sections based on percent assigned
  // In count mode, always show both sections since user is directly entering counts
  const fullyAssigned = !sbgDirectEntryMode && pctAssigned >= 100;
  const fullyShared = !sbgDirectEntryMode && pctAssigned <= 0;
  // Single mode cards
  const singleAssignedCol = document.getElementById('sbgSingleAssignedCol');
  const singleSharedCol = document.getElementById('sbgSingleSharedCol');
  if (singleAssignedCol) singleAssignedCol.style.display = fullyShared ? 'none' : '';
  if (singleSharedCol) singleSharedCol.style.display = fullyAssigned ? 'none' : '';
  // Multiple mode sections
  const multiAssignedSection = document.getElementById('sbgMultiAssignedSection');
  const multiSharedSection = document.getElementById('sbgMultiSharedSection');
  if (multiAssignedSection) multiAssignedSection.style.display = fullyShared ? 'none' : '';
  if (multiSharedSection) multiSharedSection.style.display = fullyAssigned ? 'none' : '';

  // Flash elements if requested
  if (flashElements) {
    sbgFlashGreen(document.getElementById('sbgTotalAssignedDisplay')?.parentElement);
    sbgFlashGreen(document.getElementById('sbgTotalSharedDisplay')?.parentElement);
    sbgFlashGreen(document.getElementById('sbgAssignedOfficeCount'));
    sbgFlashGreen(document.getElementById('sbgAssignedWksCount'));
    sbgFlashGreen(document.getElementById('sbgSharedOfficeCount'));
    sbgFlashGreen(document.getElementById('sbgSharedWksCount'));
    sbgFlashGreen(document.getElementById('sbgTotalOffices'));
    sbgFlashGreen(document.getElementById('sbgTotalWorkstations'));
    sbgFlashGreen(document.getElementById('sbgTotalSeatsPanel'));
  }
}

// Balance functions - auto-update workstation % when office % changes
function sbgBalanceAssignedOfficeToWks() {
  const pctOffices = parseInt(document.getElementById('sbgPercentAssignedOffices')?.value) || 0;
  const wksInput = document.getElementById('sbgPercentAssignedWorkstations');
  if (wksInput) {
    wksInput.value = 100 - pctOffices;
    sbgFlashGreen(wksInput);
  }
  updateSlidePanelCalculations(true);
}

function sbgBalanceAssignedWksToOffice() {
  const pctWks = parseInt(document.getElementById('sbgPercentAssignedWorkstations')?.value) || 0;
  const officeInput = document.getElementById('sbgPercentAssignedOffices');
  if (officeInput) {
    officeInput.value = 100 - pctWks;
    sbgFlashGreen(officeInput);
  }
  updateSlidePanelCalculations(true);
}

function sbgBalanceSharedOfficeToWks() {
  const pctOffices = parseInt(document.getElementById('sbgPercentSharedOffices')?.value) || 0;
  const wksInput = document.getElementById('sbgPercentSharedWorkstations');
  if (wksInput) {
    wksInput.value = 100 - pctOffices;
    sbgFlashGreen(wksInput);
  }
  updateSlidePanelCalculations(true);
}

function sbgBalanceSharedWksToOffice() {
  const pctWks = parseInt(document.getElementById('sbgPercentSharedWorkstations')?.value) || 0;
  const officeInput = document.getElementById('sbgPercentSharedOffices');
  if (officeInput) {
    officeInput.value = 100 - pctWks;
    sbgFlashGreen(officeInput);
  }
  updateSlidePanelCalculations(true);
}

// ==================== MULTIPLE MODE FUNCTIONS ====================

function getSpaceOptionsForSection(section) {
  // Returns all office + workstation spaces from template options
  const officeTemplate = document.getElementById('officeOptions');
  const wksTemplate = document.getElementById('workstationOptions');
  const options = [];
  if (officeTemplate) {
    officeTemplate.content.querySelectorAll('option').forEach(opt => {
      options.push({ id: opt.value, name: opt.textContent.trim(), type: 'office' });
    });
  }
  if (wksTemplate) {
    wksTemplate.content.querySelectorAll('option').forEach(opt => {
      options.push({ id: opt.value, name: opt.textContent.trim(), type: 'workstation' });
    });
  }
  return options;
}

function getAvailableSpaces(section, excludeIds) {
  const all = getSpaceOptionsForSection(section);
  return all.filter(s => !excludeIds.includes(s.id));
}

function getSpaceType(spaceId) {
  const all = getSpaceOptionsForSection('assigned');
  const found = all.find(s => s.id === spaceId);
  return found ? found.type : 'workstation';
}

function getSpaceName(spaceId) {
  const all = getSpaceOptionsForSection('assigned');
  const found = all.find(s => s.id === spaceId);
  return found ? found.name : '';
}

function toggleMixMode(mode) {
  sbgMixMode = mode;
  document.getElementById('sbgSingleMode').style.display = mode === 'single' ? '' : 'none';
  document.getElementById('sbgMultipleMode').style.display = mode === 'multiple' ? '' : 'none';

  if (mode === 'multiple' && sbgMultiAssignedRows.length === 0 && sbgMultiSharedRows.length === 0) {
    // Initialize from current single-mode values — always show both default office and workstation
    const officeId = document.getElementById('sbgDefaultOffice')?.value;
    const wksId = document.getElementById('sbgDefaultWorkstation')?.value;
    const pctAssignedOffices = parseInt(document.getElementById('sbgPercentAssignedOffices')?.value) || 0;
    const pctSharedOffices = parseInt(document.getElementById('sbgPercentSharedOffices')?.value) || 0;

    // Compute counts from percentages so both are available
    const hc = parseInt(document.getElementById('sbgPlanningHeadcount').value) || 0;
    const pctAssignedVal = parseInt(document.getElementById('sbgPercentAssigned').value) || 0;
    const dsrVal = parseFloat(document.getElementById('sbgDsr').value) || 1;
    const assignedPop = Math.round(hc * pctAssignedVal / 100);
    const sharingPop = hc - assignedPop;
    const totalSharedSeats = sharingPop > 0 ? Math.round(sharingPop / dsrVal) : 0;

    const assignedOfficeCount = Math.round(assignedPop * pctAssignedOffices / 100);
    const assignedWksCount = assignedPop - assignedOfficeCount;
    const sharedOfficeCount = Math.round(totalSharedSeats * pctSharedOffices / 100);
    const sharedWksCount = totalSharedSeats - sharedOfficeCount;

    sbgMultiAssignedRows = [];
    if (officeId) sbgMultiAssignedRows.push({ spaceId: officeId, pct: pctAssignedOffices, count: assignedOfficeCount });
    if (wksId && wksId !== officeId) sbgMultiAssignedRows.push({ spaceId: wksId, pct: 100 - pctAssignedOffices, count: assignedWksCount });
    if (sbgMultiAssignedRows.length === 0) sbgMultiAssignedRows.push({ spaceId: officeId || wksId, pct: 100, count: 0 });

    sbgMultiSharedRows = [];
    if (officeId) sbgMultiSharedRows.push({ spaceId: officeId, pct: pctSharedOffices, count: sharedOfficeCount });
    if (wksId && wksId !== officeId) sbgMultiSharedRows.push({ spaceId: wksId, pct: 100 - pctSharedOffices, count: sharedWksCount });
    if (sbgMultiSharedRows.length === 0) sbgMultiSharedRows.push({ spaceId: officeId || wksId, pct: 100, count: 0 });
  }

  if (mode === 'multiple') {
    renderMultipleRows('assigned', sbgMultiAssignedRows);
    renderMultipleRows('shared', sbgMultiSharedRows);
    updateMultiCalculations();
  }
}

function renderMultipleRows(section, rows) {
  const container = document.getElementById(section === 'assigned' ? 'sbgMultiAssignedRows' : 'sbgMultiSharedRows');
  if (!container) return;

  const usedIds = rows.map(r => r.spaceId);
  const badge = sbgDirectEntryMode ? 'Ct' : '%';

  let html = '';
  rows.forEach((row, idx) => {
    const available = getAvailableSpaces(section, usedIds.filter(id => id !== row.spaceId));
    const spaceType = getSpaceType(row.spaceId);
    const resultId = `sbgMulti_${section}_result_${idx}`;

    html += `<div class="sbg-multi-row" data-section="${section}" data-index="${idx}">`;
    html += `<select class="form-select form-select-sm sbg-multi-space-select" data-section="${section}" data-index="${idx}">`;
    const offices = available.filter(s => s.type === 'office');
    const workstations = available.filter(s => s.type === 'workstation');
    if (offices.length > 0) {
      html += `<optgroup label="Offices">`;
      offices.forEach(s => {
        const selected = s.id === row.spaceId ? ' selected' : '';
        html += `<option value="${s.id}"${selected}>${s.name}</option>`;
      });
      html += `</optgroup>`;
    }
    if (workstations.length > 0) {
      html += `<optgroup label="Workstations">`;
      workstations.forEach(s => {
        const selected = s.id === row.spaceId ? ' selected' : '';
        html += `<option value="${s.id}"${selected}>${s.name}</option>`;
      });
      html += `</optgroup>`;
    }
    html += `</select>`;
    html += `<div class="sbg-input-group">`;
    html += `<input type="number" min="0" ${sbgDirectEntryMode ? '' : 'step="0.1"'} class="form-control form-control-sm text-end sbg-multi-value-input" data-section="${section}" data-index="${idx}" value="${sbgDirectEntryMode ? row.count : row.pct}">`;
    html += `<span class="sbg-input-badge">${badge}</span>`;
    html += `</div>`;
    html += `<i class="bi bi-arrow-right-circle text-muted"></i>`;
    html += `<span class="sbg-result-text" id="${resultId}">0 ${spaceType === 'office' ? 'offices' : 'wks'}</span>`;
    if (rows.length > 1) {
      html += `<span class="sbg-multi-remove-btn sbg-multi-remove" data-section="${section}" data-index="${idx}" role="button" aria-label="Remove">&times;</span>`;
    }
    html += `</div>`;
  });

  container.innerHTML = html;

  // Show/hide Split Evenly wrapper
  const splitWrapId = section === 'assigned' ? 'sbgSplitEvenlyAssignedWrap' : 'sbgSplitEvenlySharedWrap';
  const splitWrap = document.getElementById(splitWrapId);
  if (splitWrap) {
    splitWrap.style.display = (rows.length >= 2 && !sbgDirectEntryMode) ? '' : 'none';
  }

  // Attach event listeners
  container.querySelectorAll('.sbg-multi-space-select').forEach(sel => {
    sel.addEventListener('change', (e) => {
      const s = e.target.getAttribute('data-section');
      const i = parseInt(e.target.getAttribute('data-index'));
      const rowsArr = s === 'assigned' ? sbgMultiAssignedRows : sbgMultiSharedRows;
      rowsArr[i].spaceId = e.target.value;
      renderMultipleRows(s, rowsArr);
      updateMultiCalculations();
    });
  });

  container.querySelectorAll('.sbg-multi-value-input').forEach(inp => {
    inp.addEventListener('input', (e) => {
      const s = e.target.getAttribute('data-section');
      const i = parseInt(e.target.getAttribute('data-index'));
      const rowsArr = s === 'assigned' ? sbgMultiAssignedRows : sbgMultiSharedRows;
      if (sbgDirectEntryMode) {
        rowsArr[i].count = parseInt(e.target.value) || 0;
      } else {
        rowsArr[i].pct = parseFloat(e.target.value) || 0;
      }
      updateMultiCalculations();
    });
  });

  container.querySelectorAll('.sbg-multi-remove').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      const el = e.currentTarget;
      const s = el.getAttribute('data-section');
      const i = parseInt(el.getAttribute('data-index'));
      removeMultiRow(s, i);
    });
  });
}

function splitEvenly(section) {
  const rows = section === 'assigned' ? sbgMultiAssignedRows : sbgMultiSharedRows;
  const count = rows.length;
  if (count < 2) return;
  const base = Math.floor(100 / count);
  const remainder = 100 - base * count;
  rows.forEach((row, i) => {
    row.pct = base + (i < remainder ? 1 : 0);
  });
  renderMultipleRows(section, rows);
  updateMultiCalculations();
}

function addMultiRow(section) {
  const rows = section === 'assigned' ? sbgMultiAssignedRows : sbgMultiSharedRows;
  const usedIds = rows.map(r => r.spaceId);
  const available = getAvailableSpaces(section, usedIds);
  if (available.length === 0) return;
  rows.push({ spaceId: available[0].id, pct: 0, count: 0 });
  renderMultipleRows(section, rows);
  updateMultiCalculations();
}

function removeMultiRow(section, index) {
  const rows = section === 'assigned' ? sbgMultiAssignedRows : sbgMultiSharedRows;
  if (rows.length <= 1) return;
  rows.splice(index, 1);
  renderMultipleRows(section, rows);
  updateMultiCalculations();
}

function updateMultiCalculations() {
  const hc = parseInt(document.getElementById('sbgPlanningHeadcount').value) || 0;
  const pctAssigned = parseInt(document.getElementById('sbgPercentAssigned').value) || 0;
  const dsr = parseFloat(document.getElementById('sbgDsr').value) || 1;

  const assignedPop = Math.round(hc * pctAssigned / 100);
  const sharingPop = hc - assignedPop;
  const totalSharedSeats = sharingPop > 0 ? Math.round(sharingPop / dsr) : 0;

  // Update multi section headers
  document.getElementById('sbgMultiAssignedTotal').textContent = assignedPop;
  document.getElementById('sbgMultiSharedTotal').textContent = totalSharedSeats;

  // Show/hide sections based on population
  const assignedSection = document.querySelector('.sbg-multi-section-assigned');
  const sharedSection = document.querySelector('.sbg-multi-section-shared');
  if (assignedSection) assignedSection.style.display = assignedPop > 0 ? '' : 'none';
  if (sharedSection) sharedSection.style.display = totalSharedSeats > 0 ? '' : 'none';

  // Also update single mode displays (used by summary)
  document.getElementById('sbgTotalAssignedDisplay').textContent = assignedPop;
  document.getElementById('sbgTotalSharedDisplay').textContent = totalSharedSeats;

  const isPercentMode = !sbgDirectEntryMode;

  // Calculate assigned rows
  let assignedRunningTotal = 0;
  let totalAssignedOffices = 0;
  let totalAssignedWks = 0;
  sbgMultiAssignedRows.forEach((row, idx) => {
    const resultEl = document.getElementById(`sbgMulti_assigned_result_${idx}`);
    const spaceType = getSpaceType(row.spaceId);
    let qty;
    if (isPercentMode) {
      qty = Math.round(assignedPop * row.pct / 100);
      assignedRunningTotal += row.pct;
    } else {
      qty = row.count;
      assignedRunningTotal += row.count;
    }
    if (resultEl) {
      resultEl.textContent = `${qty} ${spaceType === 'office' ? 'offices' : 'wks'}`;
    }
    if (spaceType === 'office') totalAssignedOffices += qty;
    else totalAssignedWks += qty;
  });

  // Calculate shared rows
  let sharedRunningTotal = 0;
  let totalSharedOffices = 0;
  let totalSharedWks = 0;
  sbgMultiSharedRows.forEach((row, idx) => {
    const resultEl = document.getElementById(`sbgMulti_shared_result_${idx}`);
    const spaceType = getSpaceType(row.spaceId);
    let qty;
    if (isPercentMode) {
      qty = Math.round(totalSharedSeats * row.pct / 100);
      sharedRunningTotal += row.pct;
    } else {
      qty = row.count;
      sharedRunningTotal += row.count;
    }
    if (resultEl) {
      resultEl.textContent = `${qty} ${spaceType === 'office' ? 'offices' : 'wks'}`;
    }
    if (spaceType === 'office') totalSharedOffices += qty;
    else totalSharedWks += qty;
  });

  // Running totals display
  const assignedTotalEl = document.getElementById('sbgMultiAssignedRunningTotal');
  const sharedTotalEl = document.getElementById('sbgMultiSharedRunningTotal');

  if (isPercentMode) {
    // Round for display to avoid floating point ugliness
    const assignedDisplay = Math.round(assignedRunningTotal * 10) / 10;
    const sharedDisplay = Math.round(sharedRunningTotal * 10) / 10;
    // Use tolerance for validation
    const assignedValid = Math.abs(assignedRunningTotal - 100) < 0.1;
    if (assignedTotalEl) {
      assignedTotalEl.textContent = `Total: ${assignedDisplay}%`;
      assignedTotalEl.className = `text-end small mt-1 ${assignedValid ? 'sbg-running-total-valid' : 'sbg-running-total-invalid'}`;
    }
    const sharedValid = Math.abs(sharedRunningTotal - 100) < 0.1;
    if (sharedTotalEl) {
      sharedTotalEl.textContent = `Total: ${sharedDisplay}%`;
      sharedTotalEl.className = `text-end small mt-1 ${sharedValid ? 'sbg-running-total-valid' : 'sbg-running-total-invalid'}`;
    }
  } else {
    if (assignedTotalEl) {
      const assignedCountTotal = sbgMultiAssignedRows.reduce((sum, r) => sum + r.count, 0);
      assignedTotalEl.textContent = `Total: ${assignedCountTotal} seats`;
      assignedTotalEl.className = 'text-end small mt-1';
    }
    if (sharedTotalEl) {
      const sharedCountTotal = sbgMultiSharedRows.reduce((sum, r) => sum + r.count, 0);
      sharedTotalEl.textContent = `Total: ${sharedCountTotal} seats`;
      sharedTotalEl.className = 'text-end small mt-1';
    }
  }

  // Update section header seat counts
  document.getElementById('sbgMultiAssignedTotal').textContent = totalAssignedOffices + totalAssignedWks;
  document.getElementById('sbgMultiSharedTotal').textContent = totalSharedOffices + totalSharedWks;

  // Update summary totals
  const allOffices = totalAssignedOffices + totalSharedOffices;
  const allWks = totalAssignedWks + totalSharedWks;
  document.getElementById('sbgTotalOffices').textContent = allOffices;
  document.getElementById('sbgTotalWorkstations').textContent = allWks;
  document.getElementById('sbgTotalSeatsPanel').textContent = allOffices + allWks;

  // Sync manual inputs for save compatibility
  document.getElementById('sbgAssignedOfficeInput').value = totalAssignedOffices;
  document.getElementById('sbgAssignedWksInput').value = totalAssignedWks;
  document.getElementById('sbgSharedOfficeInput').value = totalSharedOffices;
  document.getElementById('sbgSharedWksInput').value = totalSharedWks;
}

function buildMultiArrays() {
  // Build workstations[] and offices[] arrays from multi rows
  const hc = parseInt(document.getElementById('sbgPlanningHeadcount').value) || 0;
  const pctAssigned = parseInt(document.getElementById('sbgPercentAssigned').value) || 0;
  const dsr = parseFloat(document.getElementById('sbgDsr').value) || 1;
  const assignedPop = Math.round(hc * pctAssigned / 100);
  const sharingPop = hc - assignedPop;
  const totalSharedSeats = sharingPop > 0 ? Math.round(sharingPop / dsr) : 0;
  const isPercentMode = !sbgDirectEntryMode;

  // Aggregate by spaceId across assigned and shared
  const spaceMap = {}; // spaceId -> {assignedQty, sharedQty, totalQty, assignedComposition, sharedComposition, type}

  sbgMultiAssignedRows.forEach(row => {
    const qty = isPercentMode ? Math.round(assignedPop * row.pct / 100) : row.count;
    if (!spaceMap[row.spaceId]) spaceMap[row.spaceId] = { assignedQty: 0, sharedQty: 0, totalQty: 0, assignedComposition: 0, sharedComposition: 0, type: getSpaceType(row.spaceId) };
    spaceMap[row.spaceId].assignedQty += qty;
    spaceMap[row.spaceId].totalQty += qty;
    spaceMap[row.spaceId].assignedComposition += (isPercentMode ? row.pct : 0);
  });

  sbgMultiSharedRows.forEach(row => {
    const qty = isPercentMode ? Math.round(totalSharedSeats * row.pct / 100) : row.count;
    if (!spaceMap[row.spaceId]) spaceMap[row.spaceId] = { assignedQty: 0, sharedQty: 0, totalQty: 0, assignedComposition: 0, sharedComposition: 0, type: getSpaceType(row.spaceId) };
    spaceMap[row.spaceId].sharedQty += qty;
    spaceMap[row.spaceId].totalQty += qty;
    spaceMap[row.spaceId].sharedComposition += (isPercentMode ? row.pct : 0);
  });

  const workstations = [];
  const offices = [];
  for (const [spaceId, data] of Object.entries(spaceMap)) {
    const entry = { object: spaceId, assignedQty: data.assignedQty, sharedQty: data.sharedQty, totalQty: data.totalQty, assignedComposition: data.assignedComposition, sharedComposition: data.sharedComposition };
    if (data.type === 'office') offices.push(entry);
    else workstations.push(entry);
  }
  return { workstations, offices };
}

// ==================== SAVE/API FUNCTIONS ====================

// Create PUT object from current form values (matches seatsByGroup.js createPutObjects)
function createPutObjectsFromPanel() {
  const pctAssigned = Number(document.getElementById('sbgPercentAssigned').value) || 0;

  // Read seat counts from manual inputs
  const asgnOff = Number(document.getElementById('sbgAssignedOfficeInput').value) || 0;
  const asgnWks = Number(document.getElementById('sbgAssignedWksInput').value) || 0;
  const shrdOff = Number(document.getElementById('sbgSharedOfficeInput').value) || 0;
  const shrdWks = Number(document.getElementById('sbgSharedWksInput').value) || 0;

  // Back-solve percentages and DSR from counts when in direct entry single mode
  let finalPctAssigned = pctAssigned;
  let finalDsr = Number(document.getElementById('sbgDsr').value) || 1;
  let finalAssignedPctEnclosed = Number(document.getElementById('sbgPercentAssignedOffices').value) || 0;
  let finalSharedPctEnclosed = Number(document.getElementById('sbgPercentSharedOffices').value) || 0;

  if (sbgDirectEntryMode && sbgMixMode !== 'multiple') {
    const hc = Number(document.getElementById('sbgPlanningHeadcount').value) || 0;
    const totalAssigned = asgnOff + asgnWks;
    const totalShared = shrdOff + shrdWks;
    finalPctAssigned = hc > 0 ? Math.min(Math.round(totalAssigned / hc * 100), 100) : 0;
    finalAssignedPctEnclosed = totalAssigned > 0 ? Math.round(asgnOff / totalAssigned * 100) : 0;
    finalSharedPctEnclosed = totalShared > 0 ? Math.round(shrdOff / totalShared * 100) : 0;
    const assignedPop = hc > 0 ? Math.round(hc * finalPctAssigned / 100) : 0;
    const sharingPop = hc - assignedPop;
    if (sharingPop > 0 && totalShared > 0) {
      finalDsr = Math.max(1, Math.round((sharingPop / totalShared) * 100) / 100);
    }
  }

  const result = {
    planningHeadcount: document.getElementById('sbgPlanningHeadcount').value,
    defaultWorkstation: document.getElementById('sbgDefaultWorkstation').value,
    defaultOffice: document.getElementById('sbgDefaultOffice').value,
    individualWorkSeating: {
      useDefault: false,
      dsr: finalDsr,
      percentAssigned: finalPctAssigned,
      assignedPercentEnclosed: finalAssignedPctEnclosed,
      sharedPercentEnclosed: finalSharedPctEnclosed,
      defaultWorkstation: '',
      defaultOffice: '',
      workstations: [],
      offices: [],
      allocateByCount: sbgDirectEntryMode
    },
    seats: {
      workstations: {
        assigned: asgnWks,
        shared: shrdWks,
        total: asgnWks + shrdWks
      },
      offices: {
        assigned: asgnOff,
        shared: shrdOff,
        total: asgnOff + shrdOff
      }
    }
  };

  if (sbgMixMode === 'multiple') {
    const { workstations, offices } = buildMultiArrays();
    result.individualWorkSeating.workstations = workstations;
    result.individualWorkSeating.offices = offices;

    // Recalculate seats totals from arrays
    const totalAssignedWks = workstations.reduce((s, w) => s + w.assignedQty, 0);
    const totalSharedWks = workstations.reduce((s, w) => s + w.sharedQty, 0);
    const totalAssignedOff = offices.reduce((s, o) => s + o.assignedQty, 0);
    const totalSharedOff = offices.reduce((s, o) => s + o.sharedQty, 0);
    result.seats = {
      workstations: { assigned: totalAssignedWks, shared: totalSharedWks, total: totalAssignedWks + totalSharedWks },
      offices: { assigned: totalAssignedOff, shared: totalSharedOff, total: totalAssignedOff + totalSharedOff }
    };
  }

  return result;
}

// API call to update department (matches seatsByGroup.js updateDepartment)
async function updateDepartmentApi(id, data) {
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/customizeDepartment/${id}`;
  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    },
    body: JSON.stringify({ data })
  });
  if (!response.ok) {
    throw new Error('Failed to update department');
  }
  return response.json();
}

// API call to fetch updated department data (matches seatsByGroup.js refreshDepartmentData)
async function refreshDepartmentDataApi(departmentId) {
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/departments/${departmentId}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { 'X-Requested-With': 'XMLHttpRequest' }
  });
  if (!response.ok) throw new Error('Failed to fetch department');
  return response.json();
}

// Update local department data (matches seatsByGroup.js updateLocalDepartment)
function updateLocalDepartment(deptId, updatedDept) {
  const idx = sbgDepartments.findIndex(d => d._id === deptId);
  if (idx !== -1) {
    sbgDepartments[idx] = {
      _id: updatedDept._id || deptId,
      name: updatedDept.name,
      role: updatedDept.role,
      planningHeadcount: updatedDept.planningHeadcount,
      individualWorkSeating: {
        useDefault: updatedDept.individualWorkSeating.useDefault,
        dsr: updatedDept.individualWorkSeating.dsr,
        percentAssigned: updatedDept.individualWorkSeating.percentAssigned,
        assignedPercentEnclosed: updatedDept.individualWorkSeating.assignedPercentEnclosed,
        sharedPercentEnclosed: updatedDept.individualWorkSeating.sharedPercentEnclosed,
        defaultWorkstation: updatedDept.individualWorkSeating.defaultWorkstation,
        defaultOffice: updatedDept.individualWorkSeating.defaultOffice,
        workstations: (updatedDept.individualWorkSeating.workstations || []).map(ws => ({
          object: ws.object?._id || ws.object,
          assignedQty: ws.assignedQty,
          sharedQty: ws.sharedQty,
          totalQty: ws.totalQty,
          assignedComposition: ws.assignedComposition || 0,
          sharedComposition: ws.sharedComposition || 0
        })),
        offices: (updatedDept.individualWorkSeating.offices || []).map(off => ({
          object: off.object?._id || off.object,
          assignedQty: off.assignedQty,
          sharedQty: off.sharedQty,
          totalQty: off.totalQty,
          assignedComposition: off.assignedComposition || 0,
          sharedComposition: off.sharedComposition || 0
        })),
        allocateByCount: updatedDept.individualWorkSeating.allocateByCount || false
      },
      seats: updatedDept.seats
    };
  }
}

// Save department (matches seatsByGroup.js saveDepartment flow)
async function saveDepartmentFromPanel() {
  const deptId = sbgSlidePanel.currentDeptId;
  if (!deptId) return;

  // Set save button to loading state
  const saveBtn = document.getElementById('sbgSaveDeptBtn');
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>Saving...';
  }

  // Store the data before closing the panel
  const data = createPutObjectsFromPanel();

  // Close panel first (like seatsByGroup.js does)
  closeDepartmentSlidePanel();

  // Add saving state to the card
  const card = sbgGridView.querySelector(`[data-dept-id="${deptId}"]`);
  if (card) {
    card.classList.add('sbg-card-saving');
  }

  // Show loading alert
  showAlert('Updating department...', 'primary', true);

  try {
    // Save to server
    await updateDepartmentApi(deptId, data);

    // Refresh seat totals (don't let this fail the whole operation)
    try {
      await refreshSeatTotals();
    } catch (e) {
      console.warn('Failed to refresh seat totals:', e);
    }

    // Fetch updated department data and update local state
    try {
      const updated = await refreshDepartmentDataApi(deptId);
      updateLocalDepartment(deptId, updated);
    } catch (e) {
      console.warn('Failed to refresh department data:', e);
      // Fallback: update local state with the data we sent
      const idx = sbgDepartments.findIndex(d => d._id === deptId);
      if (idx !== -1) {
        sbgDepartments[idx] = {
          ...sbgDepartments[idx],
          planningHeadcount: Number(data.planningHeadcount) || 0,
          individualWorkSeating: {
            ...sbgDepartments[idx].individualWorkSeating,
            useDefault: false,
            dsr: data.individualWorkSeating.dsr,
            percentAssigned: data.individualWorkSeating.percentAssigned,
            assignedPercentEnclosed: data.individualWorkSeating.assignedPercentEnclosed,
            sharedPercentEnclosed: data.individualWorkSeating.sharedPercentEnclosed
          },
          seats: data.seats
        };
      }
    }

    sbgRenderGrid();
    updateSummarySection(); // Update the "X of Y groups" badge on the main page
    showAlert('Department updated', 'success');
  } catch (err) {
    console.error('Error saving department:', err);
    sbgRenderGrid(); // Re-render to clear saving state
    showAlert('Error saving department', 'danger');
  }
}

// API call to reset department to default (matches seatsByGroup.js backToDefaultApi)
async function backToDefaultApi(id) {
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/backToDefault/${id}`;
  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    }
  });
  if (!response.ok) {
    throw new Error('Failed to reset department');
  }
  return response.json();
}

// Reset department to default (matches seatsByGroup.js handleBackToDefault)
async function resetDepartmentToDefault() {
  const deptId = sbgSlidePanel.currentDeptId;
  if (!deptId) return;

  // Close panel first
  closeDepartmentSlidePanel();

  // Add saving state to the card
  const card = sbgGridView.querySelector(`[data-dept-id="${deptId}"]`);
  if (card) {
    card.classList.add('sbg-card-saving');
  }

  // Show loading alert
  showAlert('Resetting to default...', 'primary', true);

  try {
    // Reset on server
    await backToDefaultApi(deptId);

    // Refresh seat totals (don't let this fail the whole operation)
    try {
      await refreshSeatTotals();
    } catch (e) {
      console.warn('Failed to refresh seat totals:', e);
    }

    // Fetch updated department data and update local state
    try {
      const updated = await refreshDepartmentDataApi(deptId);
      updateLocalDepartment(deptId, updated);
    } catch (e) {
      console.warn('Failed to refresh department data:', e);
      // Fallback: update local state to show default
      const idx = sbgDepartments.findIndex(d => d._id === deptId);
      if (idx !== -1) {
        sbgDepartments[idx].individualWorkSeating.useDefault = true;
        sbgDepartments[idx].individualWorkSeating.percentAssigned = sbgDefaultSeating?.percentAssigned ?? 100;
        sbgDepartments[idx].individualWorkSeating.dsr = sbgDefaultSeating?.dsr ?? 1;
      }
    }

    sbgRenderGrid();
    updateSummarySection(); // Update the "X of Y groups" badge on the main page
    showAlert('Department reset to default', 'success');
  } catch (err) {
    console.error('Error resetting department:', err);
    sbgRenderGrid(); // Re-render to clear saving state
    showAlert('Error resetting department', 'danger');
  }
}

async function refreshSeatTotals() {
  try {
    const response = await fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/getSeatInfo`);
    const data = await response.json();

    if (data.success && data.seats) {
      const seats = data.seats;

      // Update main page totals
      // Backend structure: seats.assigned.workstations, seats.shared.workstations, etc.
      if (assignedWks) assignedWks.textContent = seats.assigned?.workstations || 0;
      if (assignedOff) assignedOff.textContent = seats.assigned?.offices || 0;
      if (sharedWks) sharedWks.textContent = seats.shared?.workstations || 0;
      if (sharedOff) sharedOff.textContent = seats.shared?.offices || 0;

      const totalAssigned = seats.assigned?.total || 0;
      const totalShared = seats.shared?.total || 0;

      if (assignedSeats) assignedSeats.textContent = totalAssigned;
      if (sharedSeats) sharedSeats.textContent = totalShared;
      if (totalSeats) totalSeats.textContent = totalAssigned + totalShared;

      // Update modal totals
      const sbgTotalEl = document.getElementById('sbgTotalSeats');
      const sbgAssignedEl = document.getElementById('sbgAssignedSeats');
      const sbgSharedEl = document.getElementById('sbgSharedSeats');

      if (sbgTotalEl) sbgTotalEl.textContent = totalAssigned + totalShared;
      if (sbgAssignedEl) sbgAssignedEl.textContent = totalAssigned;
      if (sbgSharedEl) sbgSharedEl.textContent = totalShared;

      // Update summary section
      updateSummarySection();
    }
  } catch (err) {
    console.error('Error refreshing seat totals:', err);
  }
}

function updateSummarySection() {
  const totalGroups = sbgDepartments.length;
  const defaultGroups = sbgDepartments.filter(d => d.individualWorkSeating?.useDefault !== false).length;

  const container = document.getElementById('groupsUsingDefaultContainer');
  if (container) {
    let html = '';
    if (defaultGroups === totalGroups) {
      html = `<span class="badge fs-6" style="background-color: #6FC1E1 !important; color: #000 !important;">All ${totalGroups} groups are using default seating assumptions</span>`;
    } else if (defaultGroups === 0) {
      html = `<span class="badge bg-warning text-dark fs-6">All ${totalGroups} groups are using custom seating assumptions</span>`;
    } else {
      html = `<span class="badge fs-6" style="background-color: #6FC1E1 !important; color: #000 !important;">${defaultGroups} of ${totalGroups} groups using default assumptions</span>`;
    }
    container.innerHTML = html;
  }
}

// ==================== EDIT DEFAULT ASSUMPTIONS MODAL ====================

function initEditDefaultAssumptionsModal() {
  const modal = document.getElementById('editDefaultAssumptionsModal');
  if (!modal) return;

  // Set initial visibility when modal opens
  modal.addEventListener('shown.bs.modal', () => {
    updateModalDsrVisibility();
    // Reset multi rows so they re-initialize from current data
    modalMultiAssignedRows = [];
    modalMultiSharedRows = [];
    if (document.querySelector('#modalAllocationToggle .sbg-mix-btn[data-mode="Advanced"].active')) {
      modalInitMultiRows();
      modalRenderMultiRows('assigned');
      modalRenderMultiRows('shared');
      modalUpdateMultiTotals();
    }
  });

  // Allocation method toggle (sbg-mix-btn style)
  document.querySelectorAll('#modalAllocationToggle .sbg-mix-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#modalAllocationToggle .sbg-mix-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.getAttribute('data-mode');
      const isAdvanced = mode === 'Advanced';
      document.getElementById('modalStandardSection')?.classList.toggle('d-none', isAdvanced);
      document.getElementById('modalOfficeMixSection')?.classList.toggle('d-none', isAdvanced);
      document.getElementById('modalAdvancedSection')?.classList.toggle('d-none', !isAdvanced);
      if (isAdvanced) {
        modalInitMultiRows();
        modalRenderMultiRows('assigned');
        modalRenderMultiRows('shared');
        modalUpdateMultiTotals();
      }
    });
  });

  // Modal multi-mode buttons
  document.getElementById('modalAddAssignedRow')?.addEventListener('click', () => modalAddMultiRow('assigned'));
  document.getElementById('modalAddSharedRow')?.addEventListener('click', () => modalAddMultiRow('shared'));
  document.getElementById('modalSplitEvenlyAssigned')?.addEventListener('click', () => modalSplitEvenly('assigned'));
  document.getElementById('modalSplitEvenlyShared')?.addEventListener('click', () => modalSplitEvenly('shared'));

  // If modal opens and already in Advanced mode, initialize rows
  if (document.querySelector('#modalAllocationToggle .sbg-mix-btn[data-mode="Advanced"].active')) {
    modalInitMultiRows();
    modalRenderMultiRows('assigned');
    modalRenderMultiRows('shared');
    modalUpdateMultiTotals();
  }

  // Percent assigned input
  const pctInput = document.getElementById('modalPercentAssigned');
  if (pctInput) {
    pctInput.addEventListener('input', () => {
      updateModalDsrVisibility();
      modalUpdateMultiTotals();
    });
  }

  // Preset buttons
  document.getElementById('modalPresetFullyAssigned')?.addEventListener('click', () => {
    if (pctInput) pctInput.value = 100;
    updateModalDsrVisibility();
    modalUpdateMultiTotals();
  });
  document.getElementById('modalPresetAllSharing')?.addEventListener('click', () => {
    if (pctInput) pctInput.value = 0;
    updateModalDsrVisibility();
    modalUpdateMultiTotals();
  });

  // DSR input
  const dsrInput = document.getElementById('modalDsr');
  if (dsrInput) {
    dsrInput.addEventListener('input', () => {
      document.getElementById('modalDsrValue').textContent = dsrInput.value;
    });
  }

  // Assigned % offices input — update remaining workstations text
  const assignedEnclosedInput = document.getElementById('modalAssignedPercentEnclosed');
  if (assignedEnclosedInput) {
    assignedEnclosedInput.addEventListener('input', () => {
      const val = parseInt(assignedEnclosedInput.value) || 0;
      document.getElementById('modalAssignedRemainingText').textContent = `The remaining ${100 - val}% will be workstations`;
    });
  }

  // Shared % offices input — update remaining workstations text
  const sharedEnclosedInput = document.getElementById('modalSharedPercentEnclosed');
  if (sharedEnclosedInput) {
    sharedEnclosedInput.addEventListener('input', () => {
      const val = parseInt(sharedEnclosedInput.value) || 0;
      document.getElementById('modalSharedRemainingText').textContent = `The remaining ${100 - val}% will be workstations`;
    });
  }

  // Quick Calculate
  const quickCalcInput = document.getElementById('quickCalcShowUpRate');
  const quickCalcResult = document.getElementById('quickCalcResult');
  const quickCalcAcceptBtn = document.getElementById('quickCalcAcceptBtn');
  const quickCalcWarning = document.getElementById('quickCalcWarning');

  if (quickCalcInput) {
    quickCalcInput.addEventListener('input', () => {
      const rate = parseFloat(quickCalcInput.value);
      if (!rate || rate <= 0 || rate > 100) {
        quickCalcResult.textContent = '—';
        quickCalcResult.className = 'fw-bold';
        quickCalcAcceptBtn.disabled = true;
        quickCalcWarning.style.display = 'none';
        return;
      }
      const dsr = (1 / (rate / 100)).toFixed(2);
      quickCalcResult.textContent = dsr;

      const dsrNum = parseFloat(dsr);
      if (dsrNum > 4) {
        quickCalcResult.className = 'fw-bold text-danger';
        quickCalcAcceptBtn.disabled = true;
        quickCalcWarning.style.display = '';
        quickCalcWarning.className = 'small mb-0 mt-2 text-danger';
        quickCalcWarning.innerHTML = '<i class="bi bi-x-circle me-1"></i>This sharing ratio exceeds the maximum allowed (4:1).';
      } else if (dsrNum >= 2) {
        quickCalcResult.className = 'fw-bold text-danger';
        quickCalcAcceptBtn.disabled = false;
        quickCalcWarning.style.display = '';
        quickCalcWarning.className = 'small mb-0 mt-2 text-danger';
        quickCalcWarning.innerHTML = '<i class="bi bi-exclamation-triangle me-1"></i>This is a very high sharing ratio. Use sharing ratio with caution.';
      } else if (dsrNum >= 1.2) {
        quickCalcResult.className = 'fw-bold text-warning';
        quickCalcAcceptBtn.disabled = false;
        quickCalcWarning.style.display = '';
        quickCalcWarning.className = 'small mb-0 mt-2 text-warning';
        quickCalcWarning.innerHTML = '<i class="bi bi-exclamation-triangle me-1"></i>This is a somewhat high sharing ratio. Make sure this sharing ratio is supported by attendance data.';
      } else {
        quickCalcResult.className = 'fw-bold text-success';
        quickCalcAcceptBtn.disabled = false;
        quickCalcWarning.style.display = 'none';
      }
    });

    quickCalcAcceptBtn.addEventListener('click', () => {
      const dsr = parseFloat(quickCalcResult.textContent);
      if (isNaN(dsr)) return;

      const dsrInput = document.getElementById('modalDsr');
      dsrInput.value = dsr;
      dsrInput.dispatchEvent(new Event('input')); // trigger existing listener

      // Flash green
      dsrInput.style.transition = 'background-color 0.3s';
      dsrInput.style.backgroundColor = '#d4edda';
      setTimeout(() => { dsrInput.style.backgroundColor = ''; }, 1500);

      // Collapse the section
      const collapse = bootstrap.Collapse.getInstance(document.getElementById('quickCalcCollapse'));
      if (collapse) collapse.hide();
    });
  }

  // Save button
  document.getElementById('saveDefaultAssumptionsBtn')?.addEventListener('click', saveDefaultAssumptions);
}

function updateModalDsrVisibility() {
  const pctAssigned = parseInt(document.getElementById('modalPercentAssigned')?.value) || 0;
  const dsrSection = document.getElementById('modalDsrSection');
  const sharingSection = document.getElementById('modalSharingPopulationSection');
  const assignedSection = document.getElementById('modalAssignedPopulationSection');
  const shouldHideSharing = pctAssigned >= 100;
  const shouldHideAssigned = pctAssigned <= 0;

  if (dsrSection) {
    dsrSection.classList.toggle('d-none', shouldHideSharing);
  }
  if (sharingSection) {
    sharingSection.classList.toggle('d-none', shouldHideSharing);
  }
  if (assignedSection) {
    assignedSection.classList.toggle('d-none', shouldHideAssigned);
  }

  const dsrInput = document.getElementById('modalDsr');
  if (dsrInput) {
    dsrInput.disabled = shouldHideSharing;
  }

  // Also toggle multi-mode sections
  const multiAssigned = document.getElementById('modalMultiAssignedSection');
  const multiShared = document.getElementById('modalMultiSharedSection');
  if (multiAssigned) multiAssigned.style.display = shouldHideAssigned ? 'none' : '';
  if (multiShared) multiShared.style.display = shouldHideSharing ? 'none' : '';
}

// ==================== MODAL MULTI-MODE STATE & FUNCTIONS ====================
let modalMultiAssignedRows = [];
let modalMultiSharedRows = [];

function modalGetAllSpaces() {
  const options = [];
  const officeTemplate = document.getElementById('officeOptions');
  const wksTemplate = document.getElementById('workstationOptions');
  if (officeTemplate) {
    officeTemplate.content.querySelectorAll('option').forEach(opt => {
      options.push({ id: opt.value, name: opt.textContent.trim(), type: 'office' });
    });
  }
  if (wksTemplate) {
    wksTemplate.content.querySelectorAll('option').forEach(opt => {
      options.push({ id: opt.value, name: opt.textContent.trim(), type: 'workstation' });
    });
  }
  return options;
}

function modalGetAvailableSpaces(excludeIds) {
  return modalGetAllSpaces().filter(s => !excludeIds.includes(s.id));
}

function modalInitMultiRows() {
  // If rows already populated, skip
  if (modalMultiAssignedRows.length > 0 || modalMultiSharedRows.length > 0) return;

  // Try to load from saved composition data
  const advSection = document.getElementById('modalAdvancedSection');
  const compositionData = advSection ? JSON.parse(advSection.getAttribute('data-composition') || '[]') : [];
  const allSpaces = modalGetAllSpaces();

  const assignedFromData = compositionData.filter(c => c.assigned > 0);
  const sharedFromData = compositionData.filter(c => c.shared > 0);

  if (assignedFromData.length > 0 || sharedFromData.length > 0) {
    // Load from saved composition
    modalMultiAssignedRows = assignedFromData.map(c => ({ spaceId: c.id.toString(), pct: c.assigned }));
    modalMultiSharedRows = sharedFromData.map(c => ({ spaceId: c.id.toString(), pct: c.shared }));
  } else {
    // Initialize from Standard mode defaults
    const officeId = document.getElementById('modalDefaultOffice')?.value;
    const wksId = document.getElementById('modalDefaultWorkstation')?.value;
    const pctAssignedOffices = parseInt(document.getElementById('modalAssignedPercentEnclosed')?.value) || 0;
    const pctSharedOffices = parseInt(document.getElementById('modalSharedPercentEnclosed')?.value) || 0;

    modalMultiAssignedRows = [];
    if (officeId) modalMultiAssignedRows.push({ spaceId: officeId, pct: pctAssignedOffices });
    if (wksId && wksId !== officeId) modalMultiAssignedRows.push({ spaceId: wksId, pct: 100 - pctAssignedOffices });
    if (modalMultiAssignedRows.length === 0 && allSpaces.length > 0) {
      modalMultiAssignedRows.push({ spaceId: allSpaces[0].id, pct: 100 });
    }

    modalMultiSharedRows = [];
    if (officeId) modalMultiSharedRows.push({ spaceId: officeId, pct: pctSharedOffices });
    if (wksId && wksId !== officeId) modalMultiSharedRows.push({ spaceId: wksId, pct: 100 - pctSharedOffices });
    if (modalMultiSharedRows.length === 0 && allSpaces.length > 0) {
      modalMultiSharedRows.push({ spaceId: allSpaces[0].id, pct: 100 });
    }
  }
}

function modalRenderMultiRows(section) {
  const rows = section === 'assigned' ? modalMultiAssignedRows : modalMultiSharedRows;
  const containerId = section === 'assigned' ? 'modalMultiAssignedRows' : 'modalMultiSharedRows';
  const container = document.getElementById(containerId);
  if (!container) return;

  const usedIds = rows.map(r => r.spaceId);

  let html = '';
  rows.forEach((row, idx) => {
    const available = modalGetAvailableSpaces(usedIds.filter(id => id !== row.spaceId));
    const offices = available.filter(s => s.type === 'office');
    const workstations = available.filter(s => s.type === 'workstation');

    html += `<div class="sbg-multi-row" data-section="${section}" data-index="${idx}">`;
    html += `<select class="form-select form-select-sm modal-multi-space-select" data-section="${section}" data-index="${idx}">`;
    if (offices.length > 0) {
      html += `<optgroup label="Offices">`;
      offices.forEach(s => {
        html += `<option value="${s.id}"${s.id === row.spaceId ? ' selected' : ''}>${s.name}</option>`;
      });
      html += `</optgroup>`;
    }
    if (workstations.length > 0) {
      html += `<optgroup label="Workstations">`;
      workstations.forEach(s => {
        html += `<option value="${s.id}"${s.id === row.spaceId ? ' selected' : ''}>${s.name}</option>`;
      });
      html += `</optgroup>`;
    }
    html += `</select>`;
    html += `<div class="sbg-input-group">`;
    html += `<input type="number" min="0" max="100" step="0.1" class="form-control form-control-sm text-end modal-multi-value-input" data-section="${section}" data-index="${idx}" value="${row.pct}">`;
    html += `<span class="sbg-input-badge">%</span>`;
    html += `</div>`;
    if (rows.length > 1) {
      html += `<span class="sbg-multi-remove-btn modal-multi-remove" data-section="${section}" data-index="${idx}" role="button" aria-label="Remove">&times;</span>`;
    }
    html += `</div>`;
  });

  container.innerHTML = html;

  // Show/hide Split Evenly
  const splitWrapId = section === 'assigned' ? 'modalSplitEvenlyAssignedWrap' : 'modalSplitEvenlySharedWrap';
  const splitWrap = document.getElementById(splitWrapId);
  if (splitWrap) splitWrap.style.display = rows.length >= 2 ? '' : 'none';

  // Attach event listeners
  container.querySelectorAll('.modal-multi-space-select').forEach(sel => {
    sel.addEventListener('change', (e) => {
      const s = e.target.getAttribute('data-section');
      const i = parseInt(e.target.getAttribute('data-index'));
      const arr = s === 'assigned' ? modalMultiAssignedRows : modalMultiSharedRows;
      arr[i].spaceId = e.target.value;
      modalRenderMultiRows(s);
      modalUpdateMultiTotals();
    });
  });

  container.querySelectorAll('.modal-multi-value-input').forEach(inp => {
    inp.addEventListener('input', (e) => {
      const s = e.target.getAttribute('data-section');
      const i = parseInt(e.target.getAttribute('data-index'));
      const arr = s === 'assigned' ? modalMultiAssignedRows : modalMultiSharedRows;
      arr[i].pct = parseFloat(e.target.value) || 0;
      modalUpdateMultiTotals();
    });
  });

  container.querySelectorAll('.modal-multi-remove').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const s = e.currentTarget.getAttribute('data-section');
      const i = parseInt(e.currentTarget.getAttribute('data-index'));
      modalRemoveMultiRow(s, i);
    });
  });
}

function modalAddMultiRow(section) {
  const rows = section === 'assigned' ? modalMultiAssignedRows : modalMultiSharedRows;
  const usedIds = rows.map(r => r.spaceId);
  const available = modalGetAvailableSpaces(usedIds);
  if (available.length === 0) return;
  rows.push({ spaceId: available[0].id, pct: 0 });
  modalRenderMultiRows(section);
  modalUpdateMultiTotals();
}

function modalRemoveMultiRow(section, index) {
  const rows = section === 'assigned' ? modalMultiAssignedRows : modalMultiSharedRows;
  if (rows.length <= 1) return;
  rows.splice(index, 1);
  modalRenderMultiRows(section);
  modalUpdateMultiTotals();
}

function modalUpdateMultiTotals() {
  const pctAssigned = parseInt(document.getElementById('modalPercentAssigned')?.value) || 0;

  // Assigned total
  let assignedTotal = modalMultiAssignedRows.reduce((sum, r) => sum + r.pct, 0);
  const assignedTotalEl = document.getElementById('modalMultiAssignedRunningTotal');
  if (assignedTotalEl) {
    // Round for display to avoid floating point ugliness
    const assignedDisplay = Math.round(assignedTotal * 10) / 10;
    assignedTotalEl.textContent = `Total: ${assignedDisplay}%`;
    const valid = Math.abs(assignedTotal - 100) < 0.1;
    assignedTotalEl.className = `text-end small mt-1 ${valid ? 'sbg-running-total-valid' : 'sbg-running-total-invalid'}`;
  }

  // Shared total
  let sharedTotal = modalMultiSharedRows.reduce((sum, r) => sum + r.pct, 0);
  const sharedTotalEl = document.getElementById('modalMultiSharedRunningTotal');
  if (sharedTotalEl) {
    // Round for display to avoid floating point ugliness
    const sharedDisplay = Math.round(sharedTotal * 10) / 10;
    sharedTotalEl.textContent = `Total: ${sharedDisplay}%`;
    const valid = Math.abs(sharedTotal - 100) < 0.1;
    sharedTotalEl.className = `text-end small mt-1 ${valid ? 'sbg-running-total-valid' : 'sbg-running-total-invalid'}`;
  }

  // Show/hide sections based on percentAssigned
  const multiAssigned = document.getElementById('modalMultiAssignedSection');
  const multiShared = document.getElementById('modalMultiSharedSection');
  if (multiAssigned) multiAssigned.style.display = pctAssigned <= 0 ? 'none' : '';
  if (multiShared) multiShared.style.display = pctAssigned >= 100 ? 'none' : '';
}

function modalSplitEvenly(section) {
  const rows = section === 'assigned' ? modalMultiAssignedRows : modalMultiSharedRows;
  const count = rows.length;
  if (count < 2) return;
  const base = Math.floor(100 / count);
  const remainder = 100 - base * count;
  rows.forEach((row, i) => {
    row.pct = base + (i < remainder ? 1 : 0);
  });
  modalRenderMultiRows(section);
  modalUpdateMultiTotals();
}

async function saveDefaultAssumptions() {
  const saveBtn = document.getElementById('saveDefaultAssumptionsBtn');
  const originalBtnContent = saveBtn.innerHTML;

  // Get form values
  const individualAllocation = document.querySelector('#modalAllocationToggle .sbg-mix-btn.active')?.getAttribute('data-mode') || 'Standard';
  const percentAssignedInput = document.getElementById('modalPercentAssigned');
  const dsrInput = document.getElementById('modalDsr');
  const assignedPercentEnclosedInput = document.getElementById('modalAssignedPercentEnclosed');
  const sharedPercentEnclosedInput = document.getElementById('modalSharedPercentEnclosed');
  const defaultWorkstation = document.getElementById('modalDefaultWorkstation')?.value;
  const defaultOffice = document.getElementById('modalDefaultOffice')?.value;

  // Validate required fields
  const errors = [];

  if (percentAssignedInput?.value === '') {
    errors.push('% Assigned is required');
    percentAssignedInput.classList.add('is-invalid');
  } else {
    percentAssignedInput?.classList.remove('is-invalid');
  }

  const percentAssigned = parseInt(percentAssignedInput?.value) || 0;

  // Only validate DSR and sharing fields if percent assigned < 100
  if (percentAssigned < 100) {
    if (dsrInput?.value === '') {
      errors.push('Desk Sharing Ratio is required');
      dsrInput.classList.add('is-invalid');
    } else {
      dsrInput?.classList.remove('is-invalid');
    }

    if (sharedPercentEnclosedInput?.value === '' && individualAllocation === 'Standard') {
      errors.push('Sharing Population % offices is required');
      sharedPercentEnclosedInput.classList.add('is-invalid');
    } else {
      sharedPercentEnclosedInput?.classList.remove('is-invalid');
    }
  }

  if (assignedPercentEnclosedInput?.value === '' && individualAllocation === 'Standard') {
    errors.push('Assigned Population % offices is required');
    assignedPercentEnclosedInput.classList.add('is-invalid');
  } else {
    assignedPercentEnclosedInput?.classList.remove('is-invalid');
  }

  if (errors.length > 0) {
    showAlert(errors[0], 'danger');
    return;
  }

  const dsr = parseFloat(dsrInput?.value) || 1;
  const assignedPercentEnclosed = parseInt(assignedPercentEnclosedInput?.value) || 0;
  const sharedPercentEnclosed = parseInt(sharedPercentEnclosedInput?.value) || 0;

  const payload = {
    defaultSeating: {
      percentAssigned,
      dsr,
      assignedPercentEnclosed,
      sharedPercentEnclosed
    },
    defaultWorkstation,
    defaultOffice,
    individualAllocation
  };

  // If Advanced (Multiple) allocation, build advancedData from modal multi rows
  if (individualAllocation === 'Advanced') {
    const advancedData = [];
    const allSpaces = modalGetAllSpaces();
    const assignedUsedIds = modalMultiAssignedRows.map(r => r.spaceId);
    const sharedUsedIds = modalMultiSharedRows.map(r => r.spaceId);

    let assignedTotal = 0;
    let sharedTotal = 0;

    // For each space: if it's in the rows, use its pct; otherwise 0
    allSpaces.forEach(space => {
      const assignedRow = modalMultiAssignedRows.find(r => r.spaceId === space.id);
      const assignedVal = assignedRow ? assignedRow.pct : 0;
      assignedTotal += assignedVal;
      advancedData.push({ spaceId: space.id, value: assignedVal, type: 'assignedComposition' });

      const sharedRow = modalMultiSharedRows.find(r => r.spaceId === space.id);
      const sharedVal = sharedRow ? sharedRow.pct : 0;
      sharedTotal += sharedVal;
      advancedData.push({ spaceId: space.id, value: sharedVal, type: 'sharedComposition' });
    });

    if (percentAssigned > 0 && assignedTotal !== 100) {
      showAlert('Assigned population percentages must total 100%', 'danger');
      return;
    }
    if (percentAssigned < 100 && sharedTotal !== 100) {
      showAlert('Sharing population percentages must total 100%', 'danger');
      return;
    }

    payload.advancedData = advancedData;
  }

  // Disable button and show spinner
  saveBtn.disabled = true;
  saveBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>Saving Changes';

  try {
    const response = await fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seats/ajax`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (data.success) {
      showAlert('Default assumptions updated!', 'success');

      // Close modal
      bootstrap.Modal.getInstance(document.getElementById('editDefaultAssumptionsModal'))?.hide();

      // Refresh the page to update all displays
      window.location.reload();
    } else {
      showAlert(data.message || 'Error updating default assumptions', 'danger');
      // Re-enable button on error
      saveBtn.disabled = false;
      saveBtn.innerHTML = originalBtnContent;
    }
  } catch (err) {
    console.error('Error saving default assumptions:', err);
    showAlert('Error saving default assumptions', 'danger');
    // Re-enable button on error
    saveBtn.disabled = false;
    saveBtn.innerHTML = originalBtnContent;
  }
}

// ==================== RAPID FILL ====================

function populateRapidFillTable() {
  const tbody = document.getElementById('rapidFillTableBody');
  if (!tbody) return;

  const sortedDepts = [...sbgDepartments].sort((a, b) => {
    const nameCompare = a.name.localeCompare(b.name);
    if (nameCompare !== 0) return nameCompare;
    return (a.role || '').localeCompare(b.role || '');
  });

  const officeOptions = document.getElementById('officeOptions')?.innerHTML || '';
  const wksOptions = document.getElementById('workstationOptions')?.innerHTML || '';

  let hasAnyAdvanced = false;
  tbody.innerHTML = sortedDepts.map(dept => {
    const displayName = dept.role ? `${dept.name} (${dept.role})` : dept.name;
    const selectedOffice = dept.individualWorkSeating?.defaultOffice?._id || dept.individualWorkSeating?.defaultOffice || '';
    const selectedWks = dept.individualWorkSeating?.defaultWorkstation?._id || dept.individualWorkSeating?.defaultWorkstation || '';
    const isAdvanced = (dept.individualWorkSeating?.workstations?.length > 1) || (dept.individualWorkSeating?.offices?.length > 1);
    if (isAdvanced) hasAnyAdvanced = true;
    const redDot = isAdvanced ? ' <span class="text-danger" title="Uses multiple standards">&bull;</span>' : '';

    // Store original values for edit detection
    const origHc = dept.planningHeadcount || 0;
    const origAsgnOff = dept.seats?.offices?.assigned || 0;
    const origShrdOff = dept.seats?.offices?.shared || 0;
    const origAsgnWks = dept.seats?.workstations?.assigned || 0;
    const origShrdWks = dept.seats?.workstations?.shared || 0;
    const origOffice = selectedOffice;
    const origWks = selectedWks;

    return `
      <tr data-dept-id="${dept._id}" data-orig-hc="${origHc}" data-orig-asgn-off="${origAsgnOff}" data-orig-shrd-off="${origShrdOff}" data-orig-asgn-wks="${origAsgnWks}" data-orig-shrd-wks="${origShrdWks}" data-orig-office="${origOffice}" data-orig-wks="${origWks}">
        <td>${escapeHtml(displayName)}${redDot}<span class="badge bg-primary ms-1 rf-edited-badge" style="display:none;">Edited</span></td>
        <td><input type="number" class="form-control form-control-sm rf-hc" value="${origHc}" min="0"></td>
        <td><select class="form-select form-select-sm rf-office">${officeOptions}</select></td>
        <td><input type="number" class="form-control form-control-sm rf-asgn-off" value="${origAsgnOff}" min="0"></td>
        <td><input type="number" class="form-control form-control-sm rf-shrd-off" value="${origShrdOff}" min="0"></td>
        <td><select class="form-select form-select-sm rf-wks">${wksOptions}</select></td>
        <td><input type="number" class="form-control form-control-sm rf-asgn-wks" value="${origAsgnWks}" min="0"></td>
        <td><input type="number" class="form-control form-control-sm rf-shrd-wks" value="${origShrdWks}" min="0"></td>
        <td class="rf-total">${getTotalSeats(dept)}</td>
      </tr>
    `;
  }).join('');

  // Set selected values for dropdowns
  sortedDepts.forEach((dept, index) => {
    const row = tbody.children[index];
    const selectedOffice = dept.individualWorkSeating?.defaultOffice?._id || dept.individualWorkSeating?.defaultOffice;
    const selectedWks = dept.individualWorkSeating?.defaultWorkstation?._id || dept.individualWorkSeating?.defaultWorkstation;

    if (selectedOffice) row.querySelector('.rf-office').value = selectedOffice;
    if (selectedWks) row.querySelector('.rf-wks').value = selectedWks;
  });

  // Add input listeners for total calculation and edit detection
  tbody.querySelectorAll('input[type="number"]').forEach(input => {
    input.addEventListener('input', () => {
      const row = input.closest('tr');
      updateRapidFillRowTotal(row);
      updateRapidFillColumnTotals();
      updateRapidFillEditedBadge(row);
    });
  });

  // Add dropdown listeners for edit detection
  tbody.querySelectorAll('select').forEach(select => {
    select.addEventListener('change', () => {
      const row = select.closest('tr');
      updateRapidFillEditedBadge(row);
    });
  });

  // Calculate initial column totals
  updateRapidFillColumnTotals();

  // Show/hide advanced note with attention animation
  const advNote = document.getElementById('rfAdvancedNote');
  if (advNote) {
    advNote.style.display = hasAnyAdvanced ? '' : 'none';
    if (hasAnyAdvanced) {
      advNote.classList.add('rf-attention-pulse');
      setTimeout(() => advNote.classList.remove('rf-attention-pulse'), 2500);
    }
  }
}

function updateRapidFillRowTotal(row) {
  const asgnOff = parseInt(row.querySelector('.rf-asgn-off').value) || 0;
  const shrdOff = parseInt(row.querySelector('.rf-shrd-off').value) || 0;
  const asgnWks = parseInt(row.querySelector('.rf-asgn-wks').value) || 0;
  const shrdWks = parseInt(row.querySelector('.rf-shrd-wks').value) || 0;
  row.querySelector('.rf-total').textContent = asgnOff + shrdOff + asgnWks + shrdWks;
}

function updateRapidFillEditedBadge(row) {
  const badge = row.querySelector('.rf-edited-badge');
  if (!badge) return;

  // Get current values
  const hc = parseInt(row.querySelector('.rf-hc').value) || 0;
  const asgnOff = parseInt(row.querySelector('.rf-asgn-off').value) || 0;
  const shrdOff = parseInt(row.querySelector('.rf-shrd-off').value) || 0;
  const asgnWks = parseInt(row.querySelector('.rf-asgn-wks').value) || 0;
  const shrdWks = parseInt(row.querySelector('.rf-shrd-wks').value) || 0;
  const office = row.querySelector('.rf-office').value;
  const wks = row.querySelector('.rf-wks').value;

  // Get original values from data attributes
  const origHc = parseInt(row.dataset.origHc) || 0;
  const origAsgnOff = parseInt(row.dataset.origAsgnOff) || 0;
  const origShrdOff = parseInt(row.dataset.origShrdOff) || 0;
  const origAsgnWks = parseInt(row.dataset.origAsgnWks) || 0;
  const origShrdWks = parseInt(row.dataset.origShrdWks) || 0;
  const origOffice = row.dataset.origOffice || '';
  const origWks = row.dataset.origWks || '';

  // Check if any value changed
  const isEdited = hc !== origHc || asgnOff !== origAsgnOff || shrdOff !== origShrdOff ||
                   asgnWks !== origAsgnWks || shrdWks !== origShrdWks ||
                   office !== origOffice || wks !== origWks;

  badge.style.display = isEdited ? '' : 'none';
  updateRapidFillEditStatus();
}

function updateRapidFillColumnTotals() {
  const tbody = document.getElementById('rapidFillTableBody');
  if (!tbody) return;

  let totalHC = 0, totalAsgnOff = 0, totalShrdOff = 0, totalAsgnWks = 0, totalShrdWks = 0, totalSeats = 0;

  tbody.querySelectorAll('tr').forEach(row => {
    const hc = parseInt(row.querySelector('.rf-hc')?.value) || 0;
    const asgnOff = parseInt(row.querySelector('.rf-asgn-off')?.value) || 0;
    const shrdOff = parseInt(row.querySelector('.rf-shrd-off')?.value) || 0;
    const asgnWks = parseInt(row.querySelector('.rf-asgn-wks')?.value) || 0;
    const shrdWks = parseInt(row.querySelector('.rf-shrd-wks')?.value) || 0;

    totalHC += hc;
    totalAsgnOff += asgnOff;
    totalShrdOff += shrdOff;
    totalAsgnWks += asgnWks;
    totalShrdWks += shrdWks;
    totalSeats += asgnOff + shrdOff + asgnWks + shrdWks;
  });

  const setTotal = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  setTotal('rapidTotalHC', totalHC);
  setTotal('rapidTotalAsgnOff', totalAsgnOff);
  setTotal('rapidTotalShrdOff', totalShrdOff);
  setTotal('rapidTotalAsgnWks', totalAsgnWks);
  setTotal('rapidTotalShrdWks', totalShrdWks);
  setTotal('rapidTotalSeats', totalSeats);
}

function rfSrUpdateWksFromOffice(row) {
  const asgnOff = parseInt(row.querySelector('.rf-sr-pct-asgn-off')?.value) || 0;
  const shrdOff = parseInt(row.querySelector('.rf-sr-pct-shrd-off')?.value) || 0;
  const asgnWks = row.querySelector('.rf-sr-pct-asgn-wks');
  const shrdWks = row.querySelector('.rf-sr-pct-shrd-wks');
  if (asgnWks) asgnWks.textContent = (100 - asgnOff) + '%';
  if (shrdWks) shrdWks.textContent = (100 - shrdOff) + '%';
}

function rfSrUpdateDisabledState(row) {
  const pct = parseInt(row.querySelector('.rf-sr-pct-assigned')?.value) || 0;
  const isFullyAssigned = pct >= 100;
  const isAllSharing = pct <= 0;

  row.classList.toggle('rf-sharing-disabled', isFullyAssigned);

  // Show-up rate & DSR: disabled when 100% assigned
  row.querySelector('.rf-sr-showup').disabled = isFullyAssigned;
  row.querySelector('.rf-sr-dsr-input').disabled = isFullyAssigned;

  // % Off (Shrd) & shared-related: disabled when 100% assigned
  const shrdOffInput = row.querySelector('.rf-sr-pct-shrd-off');
  if (shrdOffInput) shrdOffInput.disabled = isFullyAssigned;

  // % Off (Asgn): disabled when 0% assigned
  const asgnOffInput = row.querySelector('.rf-sr-pct-asgn-off');
  if (asgnOffInput) asgnOffInput.disabled = isAllSharing;

  // Office/Wks type selects stay enabled

  if (isFullyAssigned) {
    row.querySelector('.rf-sr-showup').value = 100;
    row.querySelector('.rf-sr-dsr-input').value = 1;
  }

  rfSrCalcSeats(row);
}

function rfSrCalcSeats(row) {
  const hc = parseInt(row.getAttribute('data-hc')) || 0;
  const pctAssigned = parseInt(row.querySelector('.rf-sr-pct-assigned')?.value) || 0;
  const dsr = parseFloat(row.querySelector('.rf-sr-dsr-input')?.value) || 1;
  const pctAsgnOff = parseInt(row.querySelector('.rf-sr-pct-asgn-off')?.value) || 0;
  const pctShrdOff = parseInt(row.querySelector('.rf-sr-pct-shrd-off')?.value) || 0;

  const assignedPop = Math.round(hc * pctAssigned / 100);
  const sharingPop = hc - assignedPop;
  const totalSharedSeats = sharingPop > 0 ? Math.round(sharingPop / dsr) : 0;
  const totalSeats = assignedPop + totalSharedSeats;

  row.querySelector('.rf-sr-asgn-seats').textContent = assignedPop;
  row.querySelector('.rf-sr-shrd-seats').textContent = totalSharedSeats;
  row.querySelector('.rf-sr-total-seats').textContent = totalSeats;
}

function rfSrRecalcAll() {
  const tbody = document.getElementById('rfSharingRatioTableBody');
  if (!tbody) return;
  tbody.querySelectorAll('tr').forEach(row => rfSrCalcSeats(row));
}

function populateRapidFillSharingRatios() {
  const tbody = document.getElementById('rfSharingRatioTableBody');
  if (!tbody) return;

  const sortedDepts = [...sbgDepartments].sort((a, b) => {
    const nameCompare = a.name.localeCompare(b.name);
    if (nameCompare !== 0) return nameCompare;
    return (a.role || '').localeCompare(b.role || '');
  });

  const officeOptions = document.getElementById('officeOptions')?.innerHTML || '';
  const wksOptions = document.getElementById('workstationOptions')?.innerHTML || '';

  let hasAnyAdvanced = false;

  tbody.innerHTML = sortedDepts.map(dept => {
    const displayName = dept.role ? `${dept.name} (${dept.role})` : dept.name;
    const pctAssigned = dept.individualWorkSeating?.percentAssigned ?? 100;
    const dsr = dept.individualWorkSeating?.dsr ?? 1;
    const hc = dept.planningHeadcount || 0;
    const isFullyAssigned = pctAssigned >= 100;
    const showUpRate = dsr > 0 ? Math.round((1 / dsr) * 100) : 100;
    const pctAsgnOff = dept.individualWorkSeating?.assignedPercentEnclosed ?? sbgDefaultSeating?.assignedPercentEnclosed ?? 0;
    const pctShrdOff = dept.individualWorkSeating?.sharedPercentEnclosed ?? sbgDefaultSeating?.sharedPercentEnclosed ?? 0;

    // Check if department uses multiple standards (advanced)
    const isAdvanced = (dept.individualWorkSeating?.workstations?.length > 1) || (dept.individualWorkSeating?.offices?.length > 1);
    if (isAdvanced) hasAnyAdvanced = true;
    const redDot = isAdvanced ? ' <span class="text-danger" title="Uses multiple standards">&bull;</span>' : '';

    // Original values for edit detection
    const origOffice = (dept.individualWorkSeating?.defaultOffice?._id || dept.individualWorkSeating?.defaultOffice || '').toString();
    const origWks = (dept.individualWorkSeating?.defaultWorkstation?._id || dept.individualWorkSeating?.defaultWorkstation || '').toString();

    // Pre-calc seats
    const assignedPop = Math.round(hc * pctAssigned / 100);
    const sharingPop = hc - assignedPop;
    const totalSharedSeats = sharingPop > 0 ? Math.round(sharingPop / dsr) : 0;

    const rowClass = isFullyAssigned ? 'rf-sharing-disabled' : '';
    const isAllSharing = pctAssigned <= 0;
    const disableSharing = isFullyAssigned ? 'disabled' : '';
    const disableAsgn = isAllSharing ? 'disabled' : '';

    return `
      <tr data-dept-id="${dept._id}" data-hc="${hc}" class="${rowClass}"
          data-orig-pct-assigned="${pctAssigned}" data-orig-dsr="${dsr}"
          data-orig-pct-asgn-off="${pctAsgnOff}" data-orig-pct-shrd-off="${pctShrdOff}"
          data-orig-office="${origOffice}" data-orig-wks="${origWks}">
        <td class="rf-sr-sticky-dept">${escapeHtml(displayName)}${redDot}<span class="badge bg-primary ms-1 rf-sr-edited-badge" style="display:none;">Edited</span></td>
        <td>${hc}</td>
        <td>
          <div class="input-group input-group-sm mx-auto" style="width: 75px;">
            <input type="number" min="0" max="100" step="1" class="form-control form-control-sm text-end rf-sr-pct-assigned"
                   value="${pctAssigned}">
            <span class="input-group-text">%</span>
          </div>
        </td>
        <td>
          <div class="input-group input-group-sm mx-auto" style="width: 75px;">
            <input type="number" min="1" max="100" step="1" class="form-control form-control-sm text-end rf-sr-showup"
                   value="${showUpRate}" ${disableSharing}>
            <span class="input-group-text">%</span>
          </div>
        </td>
        <td>
          <div class="input-group input-group-sm mx-auto" style="width: 85px;">
            <input type="number" min="1" max="5" step="0.01" class="form-control form-control-sm text-end rf-sr-dsr-input"
                   value="${dsr}" ${disableSharing}>
            <span class="input-group-text">: 1</span>
          </div>
        </td>
        <!-- Expanded columns -->
        <td class="rf-sr-expanded d-none">
          <select class="form-select form-select-sm rf-sr-office">${officeOptions}</select>
        </td>
        <td class="rf-sr-expanded d-none">
          <select class="form-select form-select-sm rf-sr-wks">${wksOptions}</select>
        </td>
        <td class="rf-sr-expanded d-none">
          <div class="input-group input-group-sm mx-auto" style="width: 72px;">
            <input type="number" min="0" max="100" step="1" class="form-control form-control-sm text-end rf-sr-pct-asgn-off"
                   value="${pctAsgnOff}" ${disableAsgn}>
            <span class="input-group-text">%</span>
          </div>
        </td>
        <td class="rf-sr-expanded d-none">
          <span class="rf-sr-pct-asgn-wks small">${100 - pctAsgnOff}%</span>
        </td>
        <td class="rf-sr-expanded d-none">
          <div class="input-group input-group-sm mx-auto" style="width: 72px;">
            <input type="number" min="0" max="100" step="1" class="form-control form-control-sm text-end rf-sr-pct-shrd-off"
                   value="${pctShrdOff}" ${disableSharing}>
            <span class="input-group-text">%</span>
          </div>
        </td>
        <td class="rf-sr-expanded d-none">
          <span class="rf-sr-pct-shrd-wks small">${100 - pctShrdOff}%</span>
        </td>
        <td class="rf-sr-seats rf-sr-asgn-seats">${assignedPop}</td>
        <td class="rf-sr-seats rf-sr-shrd-seats">${totalSharedSeats}</td>
        <td class="rf-sr-seats rf-sr-total-seats">${assignedPop + totalSharedSeats}</td>
      </tr>
    `;
  }).join('');

  // Set selected dropdown values
  sortedDepts.forEach((dept, index) => {
    const row = tbody.children[index];
    const selectedOffice = dept.individualWorkSeating?.defaultOffice?._id || dept.individualWorkSeating?.defaultOffice;
    const selectedWks = dept.individualWorkSeating?.defaultWorkstation?._id || dept.individualWorkSeating?.defaultWorkstation;
    if (selectedOffice) {
      const offSel = row.querySelector('.rf-sr-office');
      if (offSel) offSel.value = selectedOffice;
    }
    if (selectedWks) {
      const wksSel = row.querySelector('.rf-sr-wks');
      if (wksSel) wksSel.value = selectedWks;
    }
  });

  // Show-up rate -> DSR (with clamping 1-100)
  tbody.querySelectorAll('.rf-sr-showup').forEach(input => {
    input.addEventListener('input', () => {
      const row = input.closest('tr');
      let rate = parseInt(input.value);
      if (!isNaN(rate)) {
        if (rate < 1) { input.value = 1; rate = 1; }
        else if (rate > 100) { input.value = 100; rate = 100; }
      }
      const dsrInput = row.querySelector('.rf-sr-dsr-input');
      if (!rate || rate <= 0 || rate > 100) {
        dsrInput.value = '';
        return;
      }
      const dsr = (1 / (rate / 100)).toFixed(2);
      dsrInput.value = dsr;
      rfSrCalcSeats(row);
    });
  });

  // DSR -> Show-up rate (backsolve)
  tbody.querySelectorAll('.rf-sr-dsr-input').forEach(input => {
    input.addEventListener('input', () => {
      const row = input.closest('tr');
      const dsr = parseFloat(input.value);
      const showUpInput = row.querySelector('.rf-sr-showup');
      if (!dsr || dsr <= 0) {
        showUpInput.value = '';
        return;
      }
      const rate = Math.round((1 / dsr) * 100);
      showUpInput.value = rate;
      rfSrCalcSeats(row);
    });
  });

  // % Assigned -> clamp 0-100, selectively disable fields + recalc
  tbody.querySelectorAll('.rf-sr-pct-assigned').forEach(input => {
    input.addEventListener('input', () => {
      let val = parseInt(input.value);
      if (!isNaN(val)) {
        if (val < 0) input.value = 0;
        else if (val > 100) input.value = 100;
      }
      rfSrUpdateDisabledState(input.closest('tr'));
    });
  });

  // % Offices (assigned/shared) -> auto-calc workstation %
  tbody.querySelectorAll('.rf-sr-pct-asgn-off, .rf-sr-pct-shrd-off').forEach(input => {
    input.addEventListener('input', () => {
      rfSrUpdateWksFromOffice(input.closest('tr'));
      updateRfSrEditedBadge(input.closest('tr'));
    });
  });

  // Add edit detection listeners for all inputs
  tbody.querySelectorAll('.rf-sr-pct-assigned, .rf-sr-showup, .rf-sr-dsr-input').forEach(input => {
    input.addEventListener('input', () => {
      updateRfSrEditedBadge(input.closest('tr'));
    });
  });

  // Add edit detection listeners for dropdowns (expanded section)
  tbody.querySelectorAll('.rf-sr-office, .rf-sr-wks').forEach(select => {
    select.addEventListener('change', () => {
      updateRfSrEditedBadge(select.closest('tr'));
    });
  });

  // Show/hide advanced note with attention animation
  const advNote = document.getElementById('rfSrAdvancedNote');
  if (advNote) {
    advNote.style.display = hasAnyAdvanced ? '' : 'none';
    if (hasAnyAdvanced) {
      advNote.classList.add('rf-attention-pulse');
      setTimeout(() => advNote.classList.remove('rf-attention-pulse'), 2500);
    }
  }
}

function updateRfSrEditedBadge(row) {
  const badge = row.querySelector('.rf-sr-edited-badge');
  if (!badge) return;

  // Get current values
  const pctAssigned = parseInt(row.querySelector('.rf-sr-pct-assigned')?.value) || 0;
  const dsr = parseFloat(row.querySelector('.rf-sr-dsr-input')?.value) || 1;
  const pctAsgnOff = parseInt(row.querySelector('.rf-sr-pct-asgn-off')?.value) || 0;
  const pctShrdOff = parseInt(row.querySelector('.rf-sr-pct-shrd-off')?.value) || 0;
  const office = row.querySelector('.rf-sr-office')?.value || '';
  const wks = row.querySelector('.rf-sr-wks')?.value || '';

  // Get original values from data attributes
  const origPctAssigned = parseInt(row.dataset.origPctAssigned) || 0;
  const origDsr = parseFloat(row.dataset.origDsr) || 1;
  const origPctAsgnOff = parseInt(row.dataset.origPctAsgnOff) || 0;
  const origPctShrdOff = parseInt(row.dataset.origPctShrdOff) || 0;
  const origOffice = row.dataset.origOffice || '';
  const origWks = row.dataset.origWks || '';

  // Check if any value changed (use tolerance for DSR float comparison)
  const isEdited = pctAssigned !== origPctAssigned ||
                   Math.abs(dsr - origDsr) > 0.009 ||
                   pctAsgnOff !== origPctAsgnOff ||
                   pctShrdOff !== origPctShrdOff ||
                   office !== origOffice ||
                   wks !== origWks;

  badge.style.display = isEdited ? '' : 'none';
  updateRapidFillEditStatus();
}

function updateRapidFillEditStatus() {
  const statusText = document.getElementById('rfEditStatusText');
  const saveBtn = document.getElementById('saveRapidFillBtn');
  if (!statusText || !saveBtn) return;

  const isSharingTab = document.getElementById('rfSharingRatiosTab')?.classList.contains('active');
  let editedCount = 0;

  if (isSharingTab) {
    // Count edited rows in sharing ratios tab
    const tbody = document.getElementById('rfSharingRatioTableBody');
    if (tbody) {
      tbody.querySelectorAll('tr').forEach(row => {
        const badge = row.querySelector('.rf-sr-edited-badge');
        if (badge && badge.style.display !== 'none') {
          editedCount++;
        }
      });
    }
  } else {
    // Count edited rows in raw seats tab
    const tbody = document.getElementById('rapidFillTableBody');
    if (tbody) {
      tbody.querySelectorAll('tr').forEach(row => {
        const badge = row.querySelector('.rf-edited-badge');
        if (badge && badge.style.display !== 'none') {
          editedCount++;
        }
      });
    }
  }

  if (editedCount === 0) {
    statusText.textContent = 'No changes made yet';
    statusText.classList.add('text-muted');
    statusText.classList.remove('text-primary', 'fw-medium');
    saveBtn.disabled = true;
  } else {
    const groupWord = editedCount === 1 ? 'group' : 'groups';
    statusText.textContent = `${editedCount} ${groupWord} to be updated`;
    statusText.classList.remove('text-muted');
    statusText.classList.add('text-primary', 'fw-medium');
    saveBtn.disabled = false;
  }
}

// Toggle expanded columns
let rfSrExpanded = false;
function toggleRfSrExpanded() {
  rfSrExpanded = !rfSrExpanded;
  document.querySelectorAll('.rf-sr-expanded').forEach(el => {
    el.classList.toggle('d-none', !rfSrExpanded);
  });
  const icon = document.getElementById('rfSrToggleIcon');
  const label = document.getElementById('rfSrToggleLabel');
  if (icon) icon.className = rfSrExpanded ? 'bi bi-chevron-left' : 'bi bi-chevron-right';
  if (label) label.textContent = rfSrExpanded ? 'Show less' : 'Show more';
}

async function saveRapidFill() {
  // Determine which tab is active
  const isSharingTab = document.getElementById('rfSharingRatiosTab')?.classList.contains('active');

  if (isSharingTab) {
    return saveRapidFillSharingRatios();
  }
  return saveRapidFillRawSeats();
}

async function saveRapidFillRawSeats() {
  const tbody = document.getElementById('rapidFillTableBody');
  if (!tbody) return;

  const saveBtn = document.getElementById('saveRapidFillBtn');
  const originalBtnHtml = saveBtn.innerHTML;

  saveBtn.disabled = true;
  saveBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>Saving...';

  const updates = [];
  tbody.querySelectorAll('tr').forEach(row => {
    const deptId = row.getAttribute('data-dept-id');
    updates.push({
      _id: deptId,
      planningHeadcount: parseInt(row.querySelector('.rf-hc').value) || 0,
      defaultOffice: row.querySelector('.rf-office').value,
      defaultWorkstation: row.querySelector('.rf-wks').value,
      seats: {
        offices: {
          assigned: parseInt(row.querySelector('.rf-asgn-off').value) || 0,
          shared: parseInt(row.querySelector('.rf-shrd-off').value) || 0
        },
        workstations: {
          assigned: parseInt(row.querySelector('.rf-asgn-wks').value) || 0,
          shared: parseInt(row.querySelector('.rf-shrd-wks').value) || 0
        }
      }
    });
  });

  try {
    const response = await fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/bulkCustomizeDepartments`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ departments: updates })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Bulk update failed:', response.status, errorText);
      throw new Error(`Server error: ${response.status}`);
    }

    const data = await response.json();

    if (data.status === 'success') {
      bootstrap.Modal.getInstance(document.getElementById('rapidFillModal'))?.hide();
      showAlert('All departments updated!', 'success');
      window.location.reload();
    } else {
      console.error('Bulk update response:', data);
      showAlert(data.message || 'Error updating departments', 'danger');
      saveBtn.disabled = false;
      saveBtn.innerHTML = originalBtnHtml;
    }
  } catch (err) {
    console.error('Error saving rapid fill:', err);
    showAlert('Error saving departments: ' + err.message, 'danger');
    saveBtn.disabled = false;
    saveBtn.innerHTML = originalBtnHtml;
  }
}

async function saveRapidFillSharingRatios() {
  const tbody = document.getElementById('rfSharingRatioTableBody');
  if (!tbody) return;

  const saveBtn = document.getElementById('saveRapidFillBtn');
  const originalBtnHtml = saveBtn.innerHTML;

  saveBtn.disabled = true;
  saveBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>Saving...';

  const updates = [];
  tbody.querySelectorAll('tr').forEach(row => {
    const deptId = row.getAttribute('data-dept-id');
    updates.push({
      _id: deptId,
      percentAssigned: parseInt(row.querySelector('.rf-sr-pct-assigned')?.value) || 0,
      dsr: parseFloat(row.querySelector('.rf-sr-dsr-input')?.value) || 1,
      assignedPercentEnclosed: parseInt(row.querySelector('.rf-sr-pct-asgn-off')?.value) || 0,
      sharedPercentEnclosed: parseInt(row.querySelector('.rf-sr-pct-shrd-off')?.value) || 0,
      defaultOffice: row.querySelector('.rf-sr-office')?.value || '',
      defaultWorkstation: row.querySelector('.rf-sr-wks')?.value || ''
    });
  });

  try {
    const response = await fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/bulkSharingRatios`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ departments: updates })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Bulk sharing ratios update failed:', response.status, errorText);
      throw new Error(`Server error: ${response.status}`);
    }

    const data = await response.json();

    if (data.status === 'success') {
      bootstrap.Modal.getInstance(document.getElementById('rapidFillModal'))?.hide();
      showAlert('Sharing ratios updated for all departments!', 'success');
      window.location.reload();
    } else {
      console.error('Bulk sharing ratios response:', data);
      showAlert(data.message || 'Error updating sharing ratios', 'danger');
      saveBtn.disabled = false;
      saveBtn.innerHTML = originalBtnHtml;
    }
  } catch (err) {
    console.error('Error saving sharing ratios:', err);
    showAlert('Error saving sharing ratios: ' + err.message, 'danger');
    saveBtn.disabled = false;
    saveBtn.innerHTML = originalBtnHtml;
  }
}

function resetAllToDefault() {
  // Show confirmation modal instead of browser confirm
  const confirmModal = new bootstrap.Modal(document.getElementById('resetAllConfirmModal'));
  confirmModal.show();
}

async function executeResetAllToDefault() {
  const confirmBtn = document.getElementById('resetAllConfirmBtn');
  const originalBtnHtml = confirmBtn.innerHTML;

  confirmBtn.disabled = true;
  confirmBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>Resetting...';

  try {
    const response = await fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/resetAllToDefault`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      }
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Reset all failed:', response.status, errorText);
      throw new Error(`Server error: ${response.status}`);
    }

    const data = await response.json();

    if (data.status === 'success') {
      bootstrap.Modal.getInstance(document.getElementById('resetAllConfirmModal'))?.hide();
      showAlert('All groups reset to default!', 'success');
      window.location.reload();
    } else {
      showAlert(data.message || 'Error resetting departments', 'danger');
      confirmBtn.disabled = false;
      confirmBtn.innerHTML = originalBtnHtml;
    }
  } catch (err) {
    console.error('Error resetting all:', err);
    showAlert('Error resetting departments: ' + err.message, 'danger');
    confirmBtn.disabled = false;
    confirmBtn.innerHTML = originalBtnHtml;
  }
}

// ==================== EVENT LISTENERS ====================

document.addEventListener('DOMContentLoaded', () => {
  // Initialize Edit Default Assumptions Modal
  initEditDefaultAssumptionsModal();

  // Initialize Customize Seats by Group Modal
  if (customizeSeatsByGroupModal) {
    customizeSeatsByGroupModal.addEventListener('shown.bs.modal', () => {
      sbgRenderGrid();
    });
  }

  // Filter pills
  document.querySelectorAll('#sbgFilterPills .sbg-filter-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('#sbgFilterPills .sbg-filter-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      sbgCurrentFilter = pill.getAttribute('data-filter');
      sbgRenderGrid();
    });
  });

  // Sort select
  document.getElementById('sbgSortSelect')?.addEventListener('change', (e) => {
    sbgCurrentSort = e.target.value;
    sbgRenderGrid();
  });

  // Slide panel back button
  document.getElementById('sbgPanelBackBtn')?.addEventListener('click', closeDepartmentSlidePanel);
  document.getElementById('sbgCancelBtn')?.addEventListener('click', closeDepartmentSlidePanel);

  // Click anywhere in modal body (except slide panel) to close slide panel
  const sbgModalBody = document.getElementById('sbgModalBody');
  sbgModalBody?.addEventListener('click', (e) => {
    // Only close if panel is open and click is not inside the slide panel or a card
    if (sbgSlidePanel.isOpen) {
      const clickedSlidePanel = e.target.closest('#sbgSlidePanel');
      const clickedCard = e.target.closest('.sbg-card');
      if (!clickedSlidePanel && !clickedCard) {
        closeDepartmentSlidePanel();
      }
    }
  });

  // Slide panel form inputs - basic fields that trigger full cascade with flash
  ['sbgPlanningHeadcount', 'sbgPercentAssigned', 'sbgDsr'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', () => updateSlidePanelCalculations(true));
  });

  // Percentage composition inputs - use balance functions for auto-update
  document.getElementById('sbgPercentAssignedOffices')?.addEventListener('input', sbgBalanceAssignedOfficeToWks);
  document.getElementById('sbgPercentAssignedWorkstations')?.addEventListener('input', sbgBalanceAssignedWksToOffice);
  document.getElementById('sbgPercentSharedOffices')?.addEventListener('input', sbgBalanceSharedOfficeToWks);
  document.getElementById('sbgPercentSharedWorkstations')?.addEventListener('input', sbgBalanceSharedWksToOffice);

  // Headcount +/- buttons
  document.getElementById('sbgHcPlus')?.addEventListener('click', () => {
    const input = document.getElementById('sbgPlanningHeadcount');
    input.value = parseInt(input.value || 0) + 1;
    sbgFlashGreen(input);
    updateSlidePanelCalculations(true);
  });
  document.getElementById('sbgHcMinus')?.addEventListener('click', () => {
    const input = document.getElementById('sbgPlanningHeadcount');
    input.value = Math.max(0, parseInt(input.value || 0) - 1);
    sbgFlashGreen(input);
    updateSlidePanelCalculations(true);
  });

  // Presets
  document.getElementById('sbgPresetFullyAssigned')?.addEventListener('click', () => {
    document.getElementById('sbgPercentAssigned').value = 100;
    sbgFlashGreen(document.getElementById('sbgPercentAssigned'));
    updateSlidePanelCalculations(true);
  });
  document.getElementById('sbgPresetAllSharing')?.addEventListener('click', () => {
    document.getElementById('sbgPercentAssigned').value = 0;
    sbgFlashGreen(document.getElementById('sbgPercentAssigned'));
    updateSlidePanelCalculations(true);
  });

  // Quick Calculate for SBG panel
  const sbgQcInput = document.getElementById('sbgQuickCalcShowUpRate');
  const sbgQcResult = document.getElementById('sbgQuickCalcResult');
  const sbgQcAcceptBtn = document.getElementById('sbgQuickCalcAcceptBtn');
  const sbgQcWarning = document.getElementById('sbgQuickCalcWarning');

  if (sbgQcInput) {
    sbgQcInput.addEventListener('input', () => {
      const rate = parseFloat(sbgQcInput.value);
      if (!rate || rate <= 0 || rate > 100) {
        sbgQcResult.textContent = '—';
        sbgQcResult.className = 'fw-bold';
        sbgQcAcceptBtn.disabled = true;
        sbgQcWarning.style.display = 'none';
        return;
      }
      const dsr = (1 / (rate / 100)).toFixed(2);
      sbgQcResult.textContent = dsr;

      const dsrNum = parseFloat(dsr);
      if (dsrNum > 4) {
        sbgQcResult.className = 'fw-bold text-danger';
        sbgQcAcceptBtn.disabled = true;
        sbgQcWarning.style.display = '';
        sbgQcWarning.className = 'small mb-0 mt-2 text-danger';
        sbgQcWarning.innerHTML = '<i class="bi bi-x-circle me-1"></i>This sharing ratio exceeds the maximum allowed (4:1).';
      } else if (dsrNum >= 2) {
        sbgQcResult.className = 'fw-bold text-danger';
        sbgQcAcceptBtn.disabled = false;
        sbgQcWarning.style.display = '';
        sbgQcWarning.className = 'small mb-0 mt-2 text-danger';
        sbgQcWarning.innerHTML = '<i class="bi bi-exclamation-triangle me-1"></i>This is a very high sharing ratio. Use sharing ratio with caution.';
      } else if (dsrNum >= 1.2) {
        sbgQcResult.className = 'fw-bold text-warning';
        sbgQcAcceptBtn.disabled = false;
        sbgQcWarning.style.display = '';
        sbgQcWarning.className = 'small mb-0 mt-2 text-warning';
        sbgQcWarning.innerHTML = '<i class="bi bi-exclamation-triangle me-1"></i>This is a somewhat high sharing ratio. Make sure this sharing ratio is supported by attendance data.';
      } else {
        sbgQcResult.className = 'fw-bold text-success';
        sbgQcAcceptBtn.disabled = false;
        sbgQcWarning.style.display = 'none';
      }
    });

    sbgQcAcceptBtn.addEventListener('click', () => {
      const dsr = parseFloat(sbgQcResult.textContent);
      if (isNaN(dsr)) return;

      const dsrInput = document.getElementById('sbgDsr');
      dsrInput.value = dsr;
      dsrInput.dispatchEvent(new Event('input'));

      sbgFlashGreen(dsrInput);

      const collapse = bootstrap.Collapse.getInstance(document.getElementById('sbgQuickCalcCollapse'));
      if (collapse) collapse.hide();
    });
  }

  // Mode toggle (By % / Manual)
  document.querySelectorAll('#sbgModeToggle .btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#sbgModeToggle .btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.getAttribute('data-mode');
      sbgDirectEntryMode = mode === 'direct';

      // Hide/show seat assignment section (% assigned, DSR) based on mode
      const seatAssignmentSection = document.getElementById('sbgSeatAssignmentSection');
      if (seatAssignmentSection) {
        seatAssignmentSection.style.display = sbgDirectEntryMode ? 'none' : '';
      }

      document.querySelectorAll('#sbgSlidePanel .sbg-percent-mode').forEach(el => {
        el.style.display = sbgDirectEntryMode ? 'none' : 'block';
      });
      document.querySelectorAll('#sbgSlidePanel .sbg-direct-mode').forEach(el => {
        el.style.display = sbgDirectEntryMode ? 'block' : 'none';
      });

      if (sbgMixMode === 'multiple') {
        // No conversion — pct and count are stored independently on each row.
        // Just re-render to show the correct field and badge.
        renderMultipleRows('assigned', sbgMultiAssignedRows);
        renderMultipleRows('shared', sbgMultiSharedRows);
        updateMultiCalculations();
      }

      // Always update calculations (fixes single mode totals not updating on toggle)
      updateSlidePanelCalculations();
    });
  });

  // Mix toggle (1 Standard / Multiple)
  document.querySelectorAll('#sbgMixToggle .sbg-mix-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#sbgMixToggle .sbg-mix-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const mix = btn.getAttribute('data-mix');
      toggleMixMode(mix);
      updateSlidePanelCalculations();
    });
  });

  // Add Standard buttons
  document.getElementById('sbgAddAssignedRow')?.addEventListener('click', () => addMultiRow('assigned'));
  document.getElementById('sbgAddSharedRow')?.addEventListener('click', () => addMultiRow('shared'));

  // Split Evenly buttons
  document.getElementById('sbgSplitEvenlyAssigned')?.addEventListener('click', () => splitEvenly('assigned'));
  document.getElementById('sbgSplitEvenlyShared')?.addEventListener('click', () => splitEvenly('shared'));

  // Manual/count input listeners for single mode — update totals on change
  ['sbgAssignedOfficeInput', 'sbgAssignedWksInput', 'sbgSharedOfficeInput', 'sbgSharedWksInput'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', () => {
      if (sbgDirectEntryMode && sbgMixMode !== 'multiple') {
        updateSlidePanelCalculations();
      }
    });
  });

  // Save/Reset buttons
  document.getElementById('sbgSaveDeptBtn')?.addEventListener('click', saveDepartmentFromPanel);
  document.getElementById('sbgResetToDefaultBtn')?.addEventListener('click', resetDepartmentToDefault);
  document.getElementById('sbgUndoChangesBtn')?.addEventListener('click', () => {
    if (sbgSlidePanel.originalValues && sbgSlidePanel.currentDeptId) {
      openDepartmentSlidePanel(sbgSlidePanel.currentDeptId, sbgSlidePanel.currentDeptName);
    }
  });

  // Rapid Fill
  document.getElementById('rapidFillModal')?.addEventListener('shown.bs.modal', () => {
    populateRapidFillTable();
    populateRapidFillSharingRatios();
    updateRapidFillEditStatus();
  });
  document.getElementById('saveRapidFillBtn')?.addEventListener('click', saveRapidFill);
  document.getElementById('sbgResetAllBtn')?.addEventListener('click', resetAllToDefault);
  document.getElementById('resetAllConfirmBtn')?.addEventListener('click', executeResetAllToDefault);

  // Initialize tooltips for Reset buttons
  const resetAllTooltipEl = document.getElementById('sbgResetAllBtn');
  if (resetAllTooltipEl) new bootstrap.Tooltip(resetAllTooltipEl);
  const resetDeptTooltipEl = document.getElementById('sbgResetToDefaultBtn');
  if (resetDeptTooltipEl) new bootstrap.Tooltip(resetDeptTooltipEl);

  // Rapid Fill nav hover behavior
  const rfNavLinks = document.querySelectorAll('.rf-nav-link.nav-link');
  let rfOriginalActive = document.querySelector('.rf-nav-link.nav-link.active');

  rfNavLinks.forEach(link => {
    link.addEventListener('click', function () {
      if (link !== rfOriginalActive) {
        rfOriginalActive.classList.remove('active', 'hover-active');
        link.classList.add('active');
        rfOriginalActive = document.querySelector('.rf-nav-link.nav-link.active');
      }
    });

    link.addEventListener('mouseenter', function () {
      if (link !== rfOriginalActive) {
        link.classList.add('hover-active');
        rfOriginalActive.classList.add('rf-nav-inactive');
      }
    });

    link.addEventListener('mouseleave', function () {
      link.classList.remove('hover-active');
      rfOriginalActive.classList.remove('rf-nav-inactive');
    });
  });

  document.getElementById('rapidFillNav')?.addEventListener('shown.bs.tab', () => {
    rfOriginalActive = document.querySelector('.rf-nav-link.nav-link.active');
  });

  // Toggle sharing legend visibility based on active tab and update edit status
  const rfSharingLegend = document.getElementById('rfSharingLegend');
  document.getElementById('rfSharingRatiosTab')?.addEventListener('shown.bs.tab', () => {
    if (rfSharingLegend) rfSharingLegend.style.setProperty('display', 'flex', 'important');
    updateRapidFillEditStatus();
  });
  document.getElementById('rfRawSeatsTab')?.addEventListener('shown.bs.tab', () => {
    if (rfSharingLegend) rfSharingLegend.style.setProperty('display', 'none', 'important');
    updateRapidFillEditStatus();
  });

  // Toggle expanded columns button
  document.getElementById('rfSrToggleExpand')?.addEventListener('click', toggleRfSrExpanded);

  // Initialize percent inputs for slide panel
  const defaultPctAssignedOffices = sbgDefaultSeating?.assignedPercentEnclosed || 0;
  const defaultPctSharedOffices = sbgDefaultSeating?.sharedPercentEnclosed || 0;
  if (document.getElementById('sbgPercentAssignedOffices')) {
    document.getElementById('sbgPercentAssignedOffices').value = defaultPctAssignedOffices;
  }
  if (document.getElementById('sbgPercentSharedOffices')) {
    document.getElementById('sbgPercentSharedOffices').value = defaultPctSharedOffices;
  }

  // ==================== ADD DEPARTMENT MODAL ====================

  const addDepartmentModal = document.getElementById('addDepartmentModal');
  const addDepartmentModalInstance = addDepartmentModal ? new bootstrap.Modal(addDepartmentModal) : null;

  // Growth type change - show/hide growth rate field and year rounding
  document.getElementById('newDeptGrowthType')?.addEventListener('change', (e) => {
    const growthType = e.target.value;
    const growthRateRow = document.getElementById('newDeptGrowthRateRow');
    const growthRateInput = document.getElementById('newDeptGrowthRate');
    const growthRateUnit = document.getElementById('newDeptGrowthRateUnit');
    const yearRoundingRow = document.getElementById('newDeptYearRoundingRow');

    if (growthType === 'No Growth') {
      growthRateRow.classList.add('d-none');
      yearRoundingRow.classList.add('d-none');
    } else {
      growthRateRow.classList.remove('d-none');
      // Update unit and step based on growth type
      if (growthType === 'Manual') {
        growthRateUnit.textContent = 'people';
        growthRateInput.step = '1';
        yearRoundingRow.classList.add('d-none');
      } else {
        growthRateUnit.textContent = '%';
        growthRateInput.step = '0.25';
        yearRoundingRow.classList.remove('d-none');
      }
    }
  });

  // Add Department button click
  document.getElementById('addDepartmentBtn')?.addEventListener('click', submitAddDepartment);

  // Dim customize seats modal when add department modal opens
  addDepartmentModal?.addEventListener('show.bs.modal', () => {
    document.getElementById('customizeSeatsByGroupModal')?.classList.add('modal-dimmed');
  });

  // Reset form and restore customize seats modal when hidden
  addDepartmentModal?.addEventListener('hidden.bs.modal', () => {
    document.getElementById('addDepartmentForm').reset();
    document.getElementById('newDeptGrowthRateRow').classList.add('d-none');
    document.getElementById('newDeptYearRoundingRow').classList.add('d-none');
    document.getElementById('customizeSeatsByGroupModal')?.classList.remove('modal-dimmed');
  });
});

// ==================== ADD DEPARTMENT FUNCTIONS ====================

function openAddDepartmentModal() {
  const addDepartmentModal = document.getElementById('addDepartmentModal');
  if (addDepartmentModal) {
    const modal = bootstrap.Modal.getOrCreateInstance(addDepartmentModal);
    modal.show();
  }
}

async function submitAddDepartment() {
  const name = document.getElementById('newDeptName').value.trim();
  const role = document.getElementById('newDeptRole').value.trim();
  const currentHeadcount = parseInt(document.getElementById('newDeptHeadcount').value) || 0;
  const growthType = document.getElementById('newDeptGrowthType').value;
  const growthRate = parseFloat(document.getElementById('newDeptGrowthRate').value) || 0;
  const yearRounding = document.getElementById('newDeptYearRounding').checked;

  // Validate
  if (!name) {
    showAlert('Please enter a department name', 'warning');
    return;
  }
  if (currentHeadcount < 1) {
    showAlert('Please enter a valid headcount', 'warning');
    return;
  }

  // Disable button and show loading
  const addBtn = document.getElementById('addDepartmentBtn');
  addBtn.disabled = true;
  addBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Adding...';

  try {
    const response = await fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount/ajax`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify({
        department: {
          name,
          role: role || undefined,
          currentHeadcount,
          growth: {
            typeOfGrowth: growthType,
            growthRate: growthType !== 'No Growth' ? growthRate : 0
          }
        },
        yearRounding
      })
    });

    const result = await response.json();

    if (result.success && result.department) {
      // Add to local departments array
      sbgDepartments.push(result.department);

      // Close modal
      const addDepartmentModal = document.getElementById('addDepartmentModal');
      const modal = bootstrap.Modal.getInstance(addDepartmentModal);
      modal.hide();

      // Re-render grid
      sbgRenderGrid();

      // Update seat totals
      try {
        await refreshSeatTotals();
      } catch (e) {
        console.warn('Failed to refresh seat totals:', e);
      }

      // Update the "X of Y groups" badge on the main page
      updateSummarySection();

      showAlert(`Department "${name}" added successfully`, 'success');
    } else {
      showAlert(result.error || 'Failed to add department', 'danger');
    }
  } catch (err) {
    console.error('Error adding department:', err);
    showAlert('Error adding department', 'danger');
  } finally {
    // Reset button
    addBtn.disabled = false;
    addBtn.innerHTML = '<i class="bi bi-plus-lg me-1"></i>Add Department';
  }
}

