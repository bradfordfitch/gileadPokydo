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

// document.addEventListener('DOMContentLoaded', () => {
//   document.getElementById("triggerHybridPlanner").addEventListener("click", () => {
//     myHybridPlannerModal.show();
//   });

//   const oneSizeFitsAll = document.getElementById("oneSizeFitsAll");
//   const itVaries = document.getElementById("itVaries");
//   const overallMandate = document.getElementById("overallMandate");
//   const overallEmployeeChoice = document.getElementById("overallEmployeeChoice");
//   const yesMustBeInTheOffice = document.getElementById("yesMustBeInTheOffice");
//   const noMustBeInTheOffice = document.getElementById("noMustBeInTheOffice");
//   const specifyDepartments = document.getElementById("specifyDepartments");
//   const percentPopulation = document.getElementById("percentPopulation");


//   let oneSizeFitsAllClicked = false;
//   let itVariesClicked = false;
//   let overallMandateClicked = false;
//   let overallEmployeeChoiceClicked = false;
//   let yesMustBeInTheOfficeClicked = false;
//   let noMustBeInTheOfficeClicked = false;
//   let specifyDepartmentsClicked = false;
//   let percentPopulationClicked = false;

//   let lastAddedScrollSpy = 'policyApplicability';

  

//   oneSizeFitsAll.addEventListener("click", () => {
//     if (oneSizeFitsAllClicked === false) {
//       if (itVariesClicked === true) {
//         itVariesClicked = false
//         itVaries.classList.remove("btn-primary");
//         itVaries.classList.add("btn-outline-secondary");
//       } else {
//         addNextQuestion("scrollSpyPolicyType", "policyApplicability", "item-2")
//       }
//       oneSizeFitsAllClicked = true;
//       oneSizeFitsAll.classList.remove("btn-outline-secondary");
//       oneSizeFitsAll.classList.add("btn-primary");
//     }
//   });

//   itVaries.addEventListener("click", () => {
//     if (itVariesClicked === false) {
//       if (oneSizeFitsAllClicked === true) {
//         oneSizeFitsAllClicked = false
//         oneSizeFitsAll.classList.remove("btn-primary");
//         oneSizeFitsAll.classList.add("btn-outline-secondary");
//       } else {
//         addNextQuestion("scrollSpyPolicyType", "policyApplicability", "item-2")
//       }
//       itVariesClicked = true;
//       itVaries.classList.remove("btn-outline-secondary");
//       itVaries.classList.add("btn-primary");
//     }
//   });

//   overallMandate.addEventListener("click", () => {
//     if (overallMandateClicked === false) {
//       if (overallEmployeeChoiceClicked === true) {
//         overallEmployeeChoiceClicked = false
//         overallEmployeeChoice.classList.remove("btn-primary");
//         overallEmployeeChoice.classList.add("btn-outline-secondary");
//       } else {
//         addNextQuestion("scrollSpyMustBeInOffice", "scrollSpyPolicyType", "item-3")
//       }
//       overallMandateClicked = true;
//       overallMandate.classList.remove("btn-outline-secondary");
//       overallMandate.classList.add("btn-primary");
      
//     }
//   });

//   overallEmployeeChoice.addEventListener("click", () => {
//     if (overallEmployeeChoiceClicked === false) {
//       if (overallMandateClicked === true) {
//         overallMandateClicked = false
//         overallMandate.classList.remove("btn-primary");
//         overallMandate.classList.add("btn-outline-secondary");
//       } else {
//         addNextQuestion("scrollSpyMustBeInOffice", "scrollSpyPolicyType", "item-3")
//       }
//       overallEmployeeChoiceClicked = true;
//       overallEmployeeChoice.classList.remove("btn-outline-secondary");
//       overallEmployeeChoice.classList.add("btn-primary");
      
//     }
//   });

//   yesMustBeInTheOffice.addEventListener("click", () => {
//     if (yesMustBeInTheOfficeClicked === false) {
//       if (noMustBeInTheOfficeClicked === true) {
//         noMustBeInTheOfficeClicked = false
//         noMustBeInTheOffice.classList.remove("btn-primary");
//         noMustBeInTheOffice.classList.add("btn-outline-secondary");
//       } 
//       addNextQuestion("scrollSpyMustBeInOffice", "scrollSpyPolicyType", "item-4")
//       console.log("noMustBeInTheOfficeClicked", noMustBeInTheOfficeClicked)
//       console.log("yesMustBeInTheOfficeClicked", yesMustBeInTheOfficeClicked)
//       yesMustBeInTheOfficeClicked = true;
//       yesMustBeInTheOffice.classList.remove("btn-outline-secondary");
//       yesMustBeInTheOffice.classList.add("btn-primary");
//     }
//   });

//   noMustBeInTheOffice.addEventListener("click", () => {
//     if (noMustBeInTheOfficeClicked === false) {
//       if (yesMustBeInTheOfficeClicked === true) {
//         yesMustBeInTheOfficeClicked = false
//         yesMustBeInTheOffice.classList.remove("btn-primary");
//         yesMustBeInTheOffice.classList.add("btn-outline-secondary");
//         hideQuestion("scrollSpyAmountMustBeInOffice","item-4", "item-3")
//       } else {
//         // addNextQuestion("scrollspyMustBeInOffice", "scrollspyPolicyType", "item-3")
//       }
//       console.log("noMustBeInTheOfficeClicked", noMustBeInTheOfficeClicked)
//       console.log("yesMustBeInTheOfficeClicked", yesMustBeInTheOfficeClicked)
//       noMustBeInTheOfficeClicked = true;
//       noMustBeInTheOffice.classList.remove("btn-outline-secondary");
//       noMustBeInTheOffice.classList.add("btn-primary");
//     }
//   });

//   specifyDepartments.addEventListener("click", () => {
//     if (specifyDepartmentsClicked === false) {
//       if (percentPopulationClicked === true) {
//         percentPopulationClicked = false
//         percentPopulation.classList.remove("btn-primary");
//         percentPopulation.classList.add("btn-outline-secondary");
//         hideQuestion("scrollSpyMustBeInOffice","item-6", "item-5")
//         // hideQuestion("scrollSpyAmountMustBeInOffice","item-4", "item-3")
//       } else {
//         // addNextQuestion("scrollspyMustBeInOffice", "scrollspyPolicyType", "item-3")
//       }
//       specifyDepartmentsClicked = true;
//       specifyDepartments.classList.remove("btn-outline-secondary");
//       specifyDepartments.classList.add("btn-primary");
//       addNextQuestion("scrollSpyAmountMustBeInOffice", "scrollSpyMustBeInOffice", "item-5")
//     }
//   });

//   percentPopulation.addEventListener("click", () => {
//     if (percentPopulationClicked === false) {
//       if (specifyDepartmentsClicked === true) {
//         specifyDepartmentsClicked = false
//         specifyDepartments.classList.remove("btn-primary");
//         specifyDepartments.classList.add("btn-outline-secondary");
//         hideQuestion("scrollSpyMustBeInOffice","item-5", "item-6")
//       } else {
//         // addNextQuestion("scrollspyMustBeInOffice", "scrollspyPolicyType", "item-3")
//       }
//       percentPopulationClicked = true;
//       percentPopulation.classList.remove("btn-outline-secondary");
//       percentPopulation.classList.add("btn-primary");
//       addNextQuestion("scrollSpyAmountMustBeInOffice", "scrollSpyMustBeInOffice", "item-6")
//     }
//   });

  
// });


// const addNextQuestion = (newScrollSpyId, oldScrollSpyId, questionSectionID) => {
    
//   document.getElementById(oldScrollSpyId).classList.remove("active")
  
//   document.getElementById(newScrollSpyId).classList.remove("d-none")
//   document.getElementById(newScrollSpyId).classList.add("active")

//   document.getElementById(questionSectionID).classList.remove("d-none")
//   // const questionContainer = document.getElementById("questionContainer")
// }


// const hideQuestion = (oldScrollSpyId, oldQuestionSectionID, newActiveScrollSpy) => {
//   document.getElementById(oldQuestionSectionID).classList.add("d-none")
//   document.getElementById(oldScrollSpyId).classList.remove("active")
//   document.getElementById(oldScrollSpyId).classList.add("d-none")

//   document.getElementById(newActiveScrollSpy).classList.add("active")
// }

// End Hybrid Planner Stuff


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
    // Grab all categories of spaces where there are any spaces with seats
    // => INSERT FUNCTION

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

const getWorkpointCategories = () => {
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