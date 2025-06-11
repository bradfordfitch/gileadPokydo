// const { name } = require("ejs");

const projectId = document.getElementById("data").getAttribute("data-project-id");
const scenarioId = document.getElementById("data").getAttribute("data-scenario-id");

const pageId = "headcountAssumptions"

const highlightSpace = document.getElementById("data").getAttribute("data-highlight-space");
const needMoreInfo = document.getElementById("data").getAttribute("needMoreInfo");
const spacesThatNeedMoreInfoString = document.getElementById("data").getAttribute("spacesThatNeedMoreInfo");
const spacesThatNeedMoreInfo = JSON.parse(spacesThatNeedMoreInfoString);
const categoryColorsString = document.getElementById("data").getAttribute("categoryColors");
let categoryColors = JSON.parse(categoryColorsString);

categoryColors.forEach(c => {
  c.category = c.category.replace(/\s+/g, '-'); // Assign the modified value back
});

const specialtySpaceModalBody = document.getElementById("specialtySpaceModalBody");
const saveSpecialtySpacesButton = document.getElementById("saveSpecialtySpaces")
const categoryCards = document.getElementById("categoryCards");
const unitOfMeasurement = document.getElementById("data").getAttribute("unitOfMeasurement");

const specialtySpaceModal = document.getElementById('specialtySpaceModal');
const myModal = new bootstrap.Modal(specialtySpaceModal);

const customizeColorModal = document.getElementById('customizeColorModal');
const myCustomizeColorModal = new bootstrap.Modal(customizeColorModal);

const categoryRow = document.getElementById("categoryRow");
const turnedOffCategories = document.getElementById("turnedOffCategoriesColumn");

let planningMethodology = document.getElementById("data").getAttribute("planningMethodology");

// Current State of Certain Inputs (used for preventing blanks)
let numFloors = document.getElementById("data").getAttribute("numFloors");
let openCirculation = document.getElementById("data").getAttribute("openCirculation");
let enclosedCirculation = document.getElementById("data").getAttribute("enclosedCirculation");
let lossFactor = document.getElementById("data").getAttribute("lossFactor");
let targetCollaborationRatio = document.getElementById("data").getAttribute("targetCollaborationRatio");
let percentEnclosedCollaboration = document.getElementById("data").getAttribute("percentEnclosedCollaboration");

function preventBlankInputs () {
  const selectedCollaborationAllocation = document.querySelector('input[name="scenario[designAssumptions][collaborationAllocation]"]:checked').value;
  const floorInput = document.getElementById("floors");
  const openCircInput = document.getElementById("openCircNumber");
  const enclosedCircInput = document.getElementById("enclosedCircNumber");
  const lossFactorInput = document.getElementById("lossFactorNumber");
  const targetCollaborationRatioInput = document.getElementById("targetCollaborationRatio");
  const percentEnclosedCollaborationNumberInput = document.getElementById("percentEnclosedCollaborationNumber");

  let somethingWasBlank = false;

  if (!floorInput.value || floorInput.value === '0') {
    floorInput.value = parseInt(numFloors)
    somethingWasBlank = true;
  } else {
    numFloors = floorInput.value
  }

  if (!openCircInput.value || openCircInput.value === '0') {
    openCircInput.value = parseFloat(openCirculation)
    somethingWasBlank = true;
  } else {
    openCirculation = openCircInput.value
  }

  if (!enclosedCircInput.value || enclosedCircInput.value === '0') {
    enclosedCircInput.value = parseFloat(enclosedCirculation)
    somethingWasBlank = true;
  } else {
    enclosedCirculation = enclosedCircInput.value
  }

  if (!lossFactorInput.value) {
    lossFactorInput.value = parseFloat(lossFactor)
    somethingWasBlank = true;
  } else {
    lossFactor = lossFactorInput.value
  }

  if (selectedCollaborationAllocation === "Target Collaboration Ratio") {
    if (!targetCollaborationRatioInput.value || targetCollaborationRatioInput.value === '0') {
      targetCollaborationRatioInput.value = parseInt(targetCollaborationRatio)
      somethingWasBlank = true;
    } else {
      targetCollaborationRatio = targetCollaborationRatioInput.value
    }

    if (!percentEnclosedCollaborationNumberInput.value || percentEnclosedCollaborationNumberInput.value === '0') {
      percentEnclosedCollaborationNumberInput.value = parseInt(percentEnclosedCollaboration)
      somethingWasBlank = true;
    } else {
      percentEnclosedCollaboration = percentEnclosedCollaborationNumberInput.value
    }
  } 

  return somethingWasBlank
}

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

// Breadcrumb Stuff
const projectName = document.getElementById("data").getAttribute("projectName");
const scenarioName = document.getElementById("data").getAttribute("scenarioName");
const projectUrl = `/user/projects/${projectId}`
const scenarioUrl = `/user/projects/${projectId}/scenarios/${scenarioId}`
const headcountUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount`
const seatsUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seats`
const assumptionsUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/assumptions`
const programUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/program`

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
  document.getElementById("crumbScenarioName").href = scenarioUrl
  document.getElementById("crumbHeadcount").href = headcountUrl
  document.getElementById("crumbSeatAllocation").href = seatsUrl
  document.getElementById("crumbDesignAssumptions").href = assumptionsUrl
  document.getElementById("crumbProgram").href = programUrl
})

  document.addEventListener('DOMContentLoaded', () => {
    if (needMoreInfo === 'true') {
      // console.log(spacesThatNeedMoreInfo)
      prepareModal()
      myModal.show()
    }

  document.getElementById("crumbDesignAssumptions").classList.add("fw-bolder")

  document.querySelectorAll(".breadcrumb").forEach(crumb => {
    crumb.classList.remove('d-none')
  })
})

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

// old Nav stuff
// document.addEventListener('DOMContentLoaded', function () {
//   const navLinks = document.querySelectorAll('.menu.nav-link');
//   let originalActiveLink = document.querySelector('.menu.nav-link.active');

//   navLinks.forEach(link => {
//       link.addEventListener('mouseenter', function() {
//           if (link !== originalActiveLink) {
//               originalActiveLink.classList.add('nav-link-inactive');
//           }
//       });

//       link.addEventListener('mouseleave', function() {
//           originalActiveLink.classList.remove('nav-link-inactive');
//       });
//   });
// });

// Category Colors
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.customizeColor').forEach(category => {
    category.addEventListener("click", () => {
      const categoryName = category.getAttribute("spaceCategory").replace(/-/g, ' ');
      const categoryColor = category.getAttribute("categoryColor");
      const modalHeaderCategory = document.getElementById("modalHeaderCategory");
      const colorPicker = document.getElementById("colorValue"); // Ensure this is the ID of your color input in the modal

      modalHeaderCategory.innerText = categoryName;

      const color = categoryColor !== 'none' ? categoryColor : '#000000';
      colorPicker.value = color;
      colorPicker.jscolor.fromString(color);
      
      document.getElementById('updateColor').addEventListener('click', async () => {
        showAlert('Updating color...', 'primary', true);
        await updateCategoryColor();
        setTimeout(() => {
          letThereBeColor();
        }, 3000);
      })

      myCustomizeColorModal.show();
    });
  });
});

// This is the function that would be called on successful response from  PUT AJAX call.
function updateLocalCategoryColors(categoryName, colorHex) {
  // Check if the category already exists in the array
  const categoryIndex = categoryColors.findIndex(cat => cat.category === categoryName);

  if (categoryIndex > -1) {
    // Update the existing category's color
    categoryColors[categoryIndex].color = colorHex;
  } else {
    // Add the new category color
    categoryColors.push({ category: categoryName, color: colorHex });
  }

  // console.log("Category Colors Now: ", categoryColors)
}

const updateCategoryColor = async () => {
  if (!beginOperation()) {
    // If beginOperation returns false, it means an operation is already in progress.
    return;
  }
  myCustomizeColorModal.hide();
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/updateCategoryColor`;

  const categoryName = document.getElementById('modalHeaderCategory').innerText;
  const colorValue = document.getElementById('colorValue').value;
  const color = `${colorValue}`; // Assuming colorValue is just the color part without '#'

  const data = {
    category: categoryName,
    color: color
  };

  fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      // If you're using token-based authentication include the Authorization header
      // 'Authorization': 'Bearer your_token_here',
    },
    body: JSON.stringify(data)
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    return response.json();
  })
  .then(data => {
    console.log('Success:', data);
    // Handle success
    updateLocalCategoryColors(categoryName, color)
    showAlert('Color Updated', 'success')
  })
  .catch(error => {
    console.error('Error:', error);
    showAlert('Error updating color', 'danger');
    // Handle errors
  })
  .finally(() => {
    endOperation();
  });

  // Close the modal, assuming 'myCustomizeColorModal' is your modal instance
  
}





// Need one of these per specialty space
const createSpecialtySpaceFormCard = (space, departments) => {
  const card = document.createElement('div');
  card.className = 'card card-body mb-2';
  
  // let optionsHtml = '<option selected disabled>Select department(s)</option>';
  let optionsHtml;
  for (const department of departments) {
    optionsHtml += `<option value="${department._id}">${department.name} ${department.role ? `(${department.role})` : ''}</option>`;
  }

  card.innerHTML = `
    <div class="row specialtySpaceCard" spaceId="${space.id}">
      <a class="col-4 col-xs-12" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space.id}">${space.name}:</a>  
      <div class="col-8 col-xs-12">
          <div class="row">
              <div class="col-12">
                  <strong class="">${space.description}</strong>
              </div>
              <div class="col-12">
                  <select class="form-select form-select-sm" multiple>
                  ${optionsHtml}
                  </select>
              </div>
          </div>
          
      </div>  
    </div>
  `;

  specialtySpaceModalBody.appendChild(card);
}

const prepareModal = async () => {
  const departments = await getDepartments(scenarioId);
  
  const blurbOne = document.createElement('p')
  blurbOne.innerHTML = "This scenario contains spaces designated for specific departments. <br><strong>Please specify which department(s) those are.</strong>"
  specialtySpaceModalBody.appendChild(blurbOne)

  spacesThatNeedMoreInfo.forEach(space => {
    createSpecialtySpaceFormCard(space, departments)
  })

  saveSpecialtySpacesButton.addEventListener("click", handleSpecialtySpaceSave);
}

async function handleSpecialtySpaceSave() {
  showAlert('Assigning departments to specialty space...', 'primary', true);
  myModal.hide();

  // Get all specialty space cards
  const specialtySpaceCards = document.querySelectorAll(".specialtySpaceCard");

  console.log("Number of Specialty Space Cards: ", specialtySpaceCards.length)

  for (const space of specialtySpaceCards) {
    const spaceId = space.getAttribute('spaceId');
    const selectElement = space.querySelector('select');
    const selectedOptions = Array.from(selectElement.selectedOptions);

    console.log("Space ID:")
    console.log(spaceId)

    const departmentIds = selectedOptions.map(option => option.value);
    console.log("Department IDs:")
    console.log(departmentIds)
    await assignDepartmentsToSpecialtySpace(departmentIds, spaceId);
    await displaySpace(spaceId);
  }
  
  showAlert('Departments assigned to specialty spaces successfully', 'success');
}

const refillSpecialtyModal = async (spaceInfo) => {
  const departments = await getDepartments(scenarioId);

  specialtySpaceModalBody.innerHTML = ""

  const blurbOne = document.createElement('p')
  blurbOne.innerHTML = "The space you just turned on is designated for specific departments. <br><strong>Please specify which department(s) those are.</strong>"

  createSpecialtySpaceFormCard(spaceInfo, departments)
  
  // Remove previous event listener (if it was set before)
  saveSpecialtySpacesButton.removeEventListener("click", handleSpecialtySpaceSave);

  // Attach the new event listener
  saveSpecialtySpacesButton.addEventListener("click", handleSpecialtySpaceSave);
}

const assignDepartmentsToSpecialtySpace = async (departmentIds, spaceId) => {
  // if (!beginOperation()) {
  //   // If beginOperation returns false, it means an operation is already in progress.
  //   return;
  // }
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/specialtySpace`

  fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    },
    body: JSON.stringify({ departmentIds }) // Send departmentIds array in the request body
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    // showAlert('Department(s) assigned to specialty space', 'success');
    return response.json();
  })
  .catch(error => {
    showAlert('Error assigning department to specialty space', 'danger');
  })
  .finally(() => {
    // endOperation();
  });
}

const getDepartments = async (scenarioId) => {
  const url = `/api/projects/${projectId}/scenarios/${scenarioId}/departments`;

  return fetch(url, {
    method: 'GET',
    headers: {
      'X-Requested-With': 'XMLHttpRequest'
    },
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    return response.json(); // This returns a Promise resolved with the result of parsing the body text as JSON
  });
}

function updateOpenCircNumberInput(value) {
    document.getElementById("openCircNumber").value = value;
}

function updateOpenCircSliderInput(value) {
    document.getElementById("openCircSlider").value = value;
}

function updateEnclosedCircNumberInput(value) {
    document.getElementById("enclosedCircNumber").value = value;
}

function updateEnclosedCircSliderInput(value) {
    document.getElementById("enclosedCircSlider").value = value;
}

function updateLossFactorNumberInput(value) {
    document.getElementById("lossFactorNumber").value = value;
}

function updateLossFactorSliderInput(value) {
    document.getElementById("lossFactorSlider").value = value;
}

// function updatePercentEnclosedCollaborationNumberInput(value) {
//     document.getElementById("percentEnclosedCollaborationNumber").value = value;
// }

// function updatePercentEnclosedCollaborationSliderInput(value) {
//     document.getElementById("percentEnclosedCollaborationSlider").value = value;
// }

// Open Circulation
// openCircNumber
document.getElementById('openCircNumber').addEventListener('input', function() {
  updateOpenCircSliderInput(this.value);
});

// openCircSlider
document.getElementById('openCircSlider').addEventListener('input', function() {
  updateOpenCircNumberInput(this.value);
});

// Enclosed Circulation
// enclosedCircNumber
document.getElementById('enclosedCircNumber').addEventListener('input', function() {
  updateEnclosedCircSliderInput(this.value);
});

// enclosedCircSlider
document.getElementById('enclosedCircSlider').addEventListener('input', function() {
  updateEnclosedCircNumberInput(this.value);
});

// Loss Factor
// Number
document.getElementById('lossFactorNumber').addEventListener('input', function() {
  updateLossFactorSliderInput(this.value);
});

// Slider
document.getElementById('lossFactorSlider').addEventListener('input', function() {
  updateLossFactorNumberInput(this.value);
});


// On-Click Evewnt Listeners
// document.querySelectorAll('.decrement').forEach(element => {
//     element.addEventListener('click', function() {
//       const spaceId = this.getAttribute('data-space-id');
//       showAlert('Updating quantity...', 'primary', true);
//       updateEscalations(projectId, scenarioId, spaceId, -1);
//     });
//   });

  // document.querySelectorAll('.increment').forEach(element => {
  //   element.addEventListener('click', function() {
  //     const spaceId = this.getAttribute('data-space-id');
  //     showAlert('Updating quantity...', 'primary', true);
  //     updateEscalations(projectId, scenarioId, spaceId, 1);
  //   });
  // });

document.querySelectorAll('.toggleAllocation').forEach(element => {
  element.addEventListener('click', function() {
    const spaceId = this.getAttribute('data-space-id');
    showAlert('Updating allocation...', 'primary', true);
    togglePrimaryUse(spaceId);
  });
});

// document.querySelectorAll('.removeSpace').forEach(element => {
//   element.addEventListener('click', function() {
//     const spaceId = this.getAttribute('data-space-id');
//     toggleOnByDefault(spaceId);
//   });
// });

// UPDATE SCENARIO ASSUMPTIONS AUTO IN SCENARIO
let scenarioDebounceTimer;

document.addEventListener('DOMContentLoaded', () => {
  const scenarioInputs = document.querySelectorAll('.scenario-setting');
  scenarioInputs.forEach(input => {
    input.addEventListener('input', (event) => {
      clearTimeout(scenarioDebounceTimer);
      scenarioDebounceTimer = setTimeout(async () => {
        showAlert('Updating scenario settings...', 'primary', true);
        await updateScenarioSettings();
        if (input.id === "floors") {
          // updateFloorStuff();
        }
      }, 1500); // Adjust delay as needed
    });
  });
});

async function updateScenarioSettings() {
  if (!beginOperation()) {
    // If beginOperation returns false, it means an operation is already in progress.
    return;
  }
  lockInputs('scenario-setting')
  lockInputs('collaborationComposition')

  const somethingWasBlank = preventBlankInputs();

  if (somethingWasBlank) {
    showAlert("Please don't leave assumptions blank.", 'warning');
    unlockInputs('scenario-setting');
    endOperation();
    return
  }

  // Directly retrieve the currently selected value for collaboration allocation
  const selectedCollaborationAllocation = document.querySelector('input[name="scenario[designAssumptions][collaborationAllocation]"]:checked').value;
  console.log("Selected Collaboration Allocation: ", selectedCollaborationAllocation);

  const scenarioData = {
    scenario: {
      designAssumptions: {}
    }
    // defaultWorkstation: document.getElementById('defaultWorkstation').value,
    // defaultOffice: document.getElementById('defaultOffice').value
  };

  // Include the dynamically retrieved value for collaboration allocation
  scenarioData.scenario.designAssumptions.collaborationAllocation = selectedCollaborationAllocation;

  document.querySelectorAll('.scenario-setting').forEach(input => {
    // Ignore the collaboration allocation radio buttons
    if (input.name === "scenario[designAssumptions][collaborationAllocation]") {
      return;
    }
    
    const match = input.name.match(/^scenario\[designAssumptions]\[(.+)\]$/);
    if (match) {
      scenarioData.scenario.designAssumptions[match[1]] = input.value;
    }
  });

  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/assumptions`;

  fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest' // Include this line
    },
    body: JSON.stringify(scenarioData),
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    console.log("ASSUMPTIONS UPDATED")
    return response.json();
  })
  // .then(data => {
  //   console.log("Hit headcount get")
  //   const urlGet = `/api/user/projects/${projectId}/scenarios/${scenarioId}/headcount`;
  //   return fetch(urlGet, {
  //       method: 'GET',
  //       headers: {
  //           'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
  //       }
  //   }); 
  // })
  .then(data => {
    // console.log("Getting Collab Space Info")
    
    return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/retrieveCollab`, {
        method: 'GET',
        headers: {
            'X-Requested-With': 'XMLHttpRequest'
        }
    });
  })
  .then(response => {
      if (!response.ok) {
          throw new Error('Network response was not ok');
      }
      return response.json(); // This fetch should have the latest data
  })
  .then(categorySpaces => {
    // HERE ******************************
    // console.log("Category Spaces Data:")
    // console.log(categorySpaces)
    
    // const space = categorySpaces.space
    const spaces = categorySpaces.spaces    

    // Update Category Total for Card
    let categoryTotalId = `categoryTotal-${categorySpaces.category.replace(/\s+/g, '-')}`;
    let categoryTotalElement = document.getElementById(categoryTotalId);
    if (categoryTotalElement) {
      categoryTotalElement.innerText = categorySpaces.categoryTotal.toLocaleString("en-us");
    }

    // Identify html targets
    let olId = `list-group-${categorySpaces.category.replace(/\s+/g, '-')}`;
    let olElement = document.getElementById(olId);
    if (olElement) {
      olElement.innerHTML = '';
    }
    
    Object.entries(spaces).forEach(([subcategory, spaces]) => {
      if (subcategory !== 'noSubcategory'){
        // Create Subcategory Header
        let newSpaceElement = document.createElement('h5');
        newSpaceElement.className = 'ms-3 mt-3';
        newSpaceElement.innerHTML = subcategory
        
        olElement.appendChild(newSpaceElement);
      }
      spaces.forEach(space => {
        console.log(space)
        const spaceElementId = `space-${space._id}`
        
        // let spaceElement = document.getElementById(spaceElementId);
        // if (spaceElement) {
        //   spaceElement.parentNode.removeChild(spaceElement);
        // }
      
        let newSpaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabsOn);

        // console.log("Post innerHTML")
        olElement.appendChild(newSpaceElement);
      })
    });   
  })
  .then(data => {
    // console.log("Getting Collab Space Info")
    
    return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/headcount`, {
        method: 'GET',
        headers: {
            'X-Requested-With': 'XMLHttpRequest'
        }
    });
  })
  .then(response => {
      if (!response.ok) {
          throw new Error('Network response was not ok');
      }
      return response.json(); // This fetch should have the latest data
  })
  .then(data => {
    console.log("Collab Allocation", data.collaborationAllocation);
    console.log("Planning Methodology: ", planningMethodology)

    // If new collaboration allocation is "Allocation Ratio" and old planning methodology was "Advanced", reload the page
    if (data.collaborationAllocation === "Allocation Ratio" && planningMethodology === "Advanced") {
      location.reload();
    }

    if (document.getElementById("targetCollaborationRatioRadio").checked) {
      console.log("Update collab tables")
      collaborationAllocation = data.collaborationAllocation;

      if (collaborationAllocation === "Target Collaboration Ratio") {

        // Recreate Tables
        updateMeetingRoomsTable(data.meetingRooms, data.meetingRoomTarget)
        updateOpenCollabTable(data.openCollab, data.openCollabTarget)

        // Update Target Seat Counts
        updateCollabSeatTargets(data.meetingRoomSeatsTarget, data.openCollabSeatsTarget)

        // Add the event listeners back to new table
        updateInputEventListeners();
      }
    }

    updateCompositionWarnings(data)

    showAlert('Scenario assumption updated successfully', 'success');
  })
  .catch(error => {
    showAlert('Error updating scenario', 'danger');
    console.log(error);
  })
  .finally(() => {
    endOperation();
    unlockInputs('scenario-setting');
    unlockInputs('collaborationComposition')
  });
}

// async function recalculateCollabTables() {
//   if (!beginOperation()) {
//     // If beginOperation returns false, it means an operation is already in progress.
//     return;
//   }
//   lockInputs('collaborationComposition')
//   showAlert('Recalculating collaboration...', 'primary', true);
//   // console.log("Recalculating Meeting Rooms")
//   const urlGet = `/api/user/projects/${projectId}/scenarios/${scenarioId}/headcount`;
//   fetch(urlGet, {
//     method: 'GET',
//     headers: {
//         'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
//     }
//   })
//   .then(response => {
//     if (!response.ok) {
//         throw new Error('Network response was not ok');
//     }
//     return response.json(); // This fetch should have the latest data
//   })
//   .then(data => {
//     // console.log("Collab data received", data);
//     collaborationAllocation = data.collaborationAllocation;

//     if (collaborationAllocation === "Target Collaboration Ratio") {

//       // Recreate Tables
//       updateMeetingRoomsTable(data.meetingRooms, data.meetingRoomTarget)
//       updateOpenCollabTable(data.openCollab, data.openCollabTarget)

//       // Update Target Seat Counts
//       updateCollabSeatTargets(data.meetingRoomSeatsTarget, data.openCollabSeatsTarget)

//       // Add the event listeners back to new table
//       updateInputEventListeners();
//     }
//   })
//   .catch(error => {
//     showAlert('Error recalculating collaboration space', 'danger');
//     console.log(error);
//   })
//   .finally(() => {
//     showAlert('Collaboration space recalculated', 'success')
//     endOperation();
//     unlockInputs('collaborationComposition');
//   });

// }
  
// UPDATE THE COLLABORATION COMPOSITION ASSUMPTIONS AJAX
let debounceTimer;

document.addEventListener('DOMContentLoaded', () => {
  const inputs = document.querySelectorAll('input[data-space-id]');

  inputs.forEach(input => {
    input.addEventListener('input', (event) => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(async () => {
        await updateCollabComposition();
        setTimeout(async () => {
          await updateCollabSpacesCard();
        }, 2000); // 2 second delay before updateCollabSpacesCard runs
      }, 2500); // Adjust the delay as needed
    });
  });
});


const packageCollaborationCompositionData = () => {
  const data = []

  document.querySelectorAll(".collaborationComposition").forEach(space => {
    const currentSpaceId = space.getAttribute("space-id")
    data.push({spaceId: currentSpaceId, composition: space.value})
  })

  return data
}


//////////////////////////////////////////

// Collaboration Composition Stuff
async function updateCollabComposition() {
  if (!beginOperation()) {
    // If beginOperation returns false, it means an operation is already in progress.
    return;
  }
  lockInputs('collaborationComposition')
  showAlert('Updating collaboration composition...', 'primary', true);
  
  const data = packageCollaborationCompositionData();

  console.log("data")
  console.log(data)

  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/collaborationAllocation`;

  fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({data}),
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    return response.json();
  })
  .then(data => {
      
      console.log("First get")
      // Initial fetch to potentially allow backend processes to complete
      const urlGet = `/api/user/projects/${projectId}/scenarios/${scenarioId}/headcount`;
      return fetch(urlGet, {
          method: 'GET',
          headers: {
              'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
          }
      });
  })
  .then(response => response.json()) // Assuming this fetch is successful but might not get the latest
  .then(collabData => {
    // console.log("DATA RECEIVED", data);
    
    updateCompositionWarnings(collabData)
  })
  .catch(error => {
    showAlert(`Error updating collaboration composition`, 'danger');
    console.log(error)
  })
  .finally(() => {
    endOperation();
    unlockInputs('collaborationComposition')
    showAlert(`Compositions updated`, 'success');
  });
}

// Update Meeting Room Table
function updateMeetingRoomsTable(meetingRooms, target) {
  const table = document.getElementById('meetingRoomsTable');
  const tbody = table.querySelector('tbody');
  const thead = table.querySelector('thead');

  // Assuming `missingMeetingRoomData` and `meetingRoomCompositionTotal` are known or calculated
  const missingMeetingRoomData = meetingRooms.some(room => !room.composition || room.composition <= 0);
  const meetingRoomCompositionTotal = meetingRooms.reduce((total, room) => total + (room.composition || 0), 0);

  // Clear existing table content except the first header row
  thead.querySelectorAll('tr:not(:first-child)').forEach(tr => tr.remove());
  tbody.innerHTML = '';

  // Header row for room names
  const headerRow = document.createElement('tr');
  const emptyHeaderCell = document.createElement('th'); // Placeholder for alignment
  headerRow.appendChild(emptyHeaderCell);

  meetingRooms.forEach((room, i) => {
      const missing = !(room.composition >= 0 && room.composition != null);
      const th = document.createElement('th');
      th.className = 'py-0 text-center bottomBorder';
      th.innerHTML = `<a class="h6" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${room._id}">${room.fullName}</a> <div class="p">(${room.seats} seats per room)</div>` + (missing ? `<div class='btn btn-danger btn-sm my-1 py-1' id="missingCompWarning-${room._id}">Missing Composition</div>` : '');
      headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);

  // First column for the body rows
  function createFirstColumnRow(text, includeWarning = false) {
      const th = document.createElement('th');
      th.className = "col-xl-3 col-lg-4 col-md-6";
      th.scope = "row";
      th.innerHTML = text;
      if (includeWarning) {
          th.innerHTML += `<div class='btn btn-danger btn-md my-1 py-1 ${!missingMeetingRoomData && meetingRoomCompositionTotal != 100 ? 'd-block' : 'd-none'}' id='warningMeetingRoomCompTotal'>Composition of meeting rooms does not add up to 100%.</div>`;
      }
      return th;
  }

  // Body Rows
  const compositionRow = document.createElement('tr');
  compositionRow.appendChild(createFirstColumnRow('% Share of Meeting Room Seats', true));

  const qtyRow = document.createElement('tr');
  qtyRow.appendChild(createFirstColumnRow('Resulting Quantity of Rooms'));

  let backupComposition = 0;

  meetingRooms.forEach((room, i) => {
      const compositionTd = document.createElement('td');
      compositionTd.className = 'table-active pb-1 leftRightBorder';
      const isMissingComposition = !(room.composition && room.composition > 0);
      const compositionInputId = isMissingComposition ? `missingMeetingRoomComp${i}` : `meetingRoomComp${i}`;
      compositionTd.innerHTML = `
          <div class="input-group">
              <input space-id="${room._id}" id="${compositionInputId}" type="number" name="spaces[${room._id}][composition]" value="${Math.round(isMissingComposition ? backupComposition : room.composition)}" data-space-id="${room._id}" class="form-control text-end collaborationComposition" aria-label="compositionMeetingRoomS1" aria-describedby="basic-addon2">
              <span class="input-group-text">%</span>
          </div>
          <p id="meetingRoomExplainer${i}" class="halfP my-0 text-center">${Math.round(isMissingComposition ? backupComposition : room.composition)}% of <u>meeting room seats</u> will be a ${room.fullName}</p>
      `;
      compositionRow.appendChild(compositionTd);

      const qtyTd = document.createElement('td');
      qtyTd.className = 'text-center table-active leftRightBottomBorder';
      qtyTd.id = `meetingRoomQty${i}`;
      const calculatedQty = Math.max(1, Math.round((target * (isMissingComposition ? (backupComposition / 100) : room.composition / 100)) / room.seats));
      qtyTd.innerHTML = `<strong>${calculatedQty} room${calculatedQty === 1 ? '' : 's'} ${room.qty.escalations && room.qty.escalations > 0 ? '+ ' + room.qty.escalations + ' escalation' : ''}</strong>`;
      qtyRow.appendChild(qtyTd);
  });

  tbody.appendChild(compositionRow);
  tbody.appendChild(qtyRow);

  
}

// Update Open Collab Table
function updateOpenCollabTable(openCollab, target) {
    const table = document.getElementById('openCollabTable'); // Consider renaming this ID to match openCollab context
    const tbody = table.querySelector('tbody');
    const thead = table.querySelector('thead');

    // Assuming `missingOpenCollabData` and `openCollabCompositionTotal` are known or calculated
    const missingOpenCollabData = openCollab.some(setting => !setting.composition || setting.composition <= 0);
    const openCollabCompositionTotal = openCollab.reduce((total, setting) => total + (setting.composition || 0), 0);

    // Clear existing table content except the first header row
    thead.querySelectorAll('tr:not(:first-child)').forEach(tr => tr.remove());
    tbody.innerHTML = '';

    // Header row for setting names
    const headerRow = document.createElement('tr');
    const emptyHeaderCell = document.createElement('th'); // Placeholder for alignment
    headerRow.appendChild(emptyHeaderCell);

    openCollab.forEach((setting, i) => {
        const missing = !(setting.composition >= 0 && setting.composition != null);
        const th = document.createElement('th');
        th.className = 'py-0 text-center bottomBorder';
        th.innerHTML = `<a class="h6" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${setting._id}">${setting.fullName}</a> <div class="p">(${setting.seats} seats per setting)</div>` + (missing ? `<div class='btn btn-danger btn-sm my-1 py-1' id="missingCompWarning-${setting._id}">Missing Composition</div>` : '');
        headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);

    // First column for the body rows
    function createFirstColumnRow(text, includeWarning = false) {
        const th = document.createElement('th');
        th.className = "col-xl-3 col-lg-4 col-md-6";
        th.scope = "row";
        th.innerHTML = text;
        if (includeWarning) {
            th.innerHTML += `<div class='btn btn-danger btn-md my-1 py-1 ${!missingOpenCollabData && openCollabCompositionTotal != 100 ? 'd-block' : 'd-none'}' id='warningOpenCollabCompTotal'>Composition of open collaboration settings does not add up to 100%.</div>`;
        }
        return th;
    }

    // Body Rows
    const compositionRow = document.createElement('tr');
    compositionRow.appendChild(createFirstColumnRow('% Share of Open Collaboration Seats', true));

    const qtyRow = document.createElement('tr');
    qtyRow.appendChild(createFirstColumnRow('Resulting Quantity of Settings'));

    let backupComposition = 0;

    openCollab.forEach((setting, i) => {
        const compositionTd = document.createElement('td');
        compositionTd.className = 'table-active pb-1 leftRightBorder';
        const isMissingComposition = !(setting.composition && setting.composition > 0);
        const compositionInputId = isMissingComposition ? `missingOpenCollabComp${i}` : `openCollabComp${i}`;
        compositionTd.innerHTML = `
            <div class="input-group">
                <input space-id="${setting._id}" id="${compositionInputId}" type="number" name="spaces[${setting._id}][composition]" value="${Math.round(isMissingComposition ? backupComposition : setting.composition)}" data-space-id="${setting._id}" class="form-control text-end collaborationComposition" aria-label="compositionOpenCollabS1" aria-describedby="basic-addon2">
                <span class="input-group-text">%</span>
            </div>
            <p id="openCollabExplainer${i}" class="halfP my-0 text-center">${Math.round(isMissingComposition ? backupComposition : setting.composition)}% of <u>open collaboration seats</u> will be a ${setting.fullName}</p>
        `;
        compositionRow.appendChild(compositionTd);

        const qtyTd = document.createElement('td');
        qtyTd.className = 'text-center table-active leftRightBottomBorder';
        qtyTd.id = `openCollabQty${i}`
        const calculatedQty = Math.max(1, Math.round((target * (isMissingComposition ? (backupComposition / 100) : setting.composition / 100)) / setting.seats));
        qtyTd.innerHTML = `<strong>${calculatedQty} setting${calculatedQty === 1 ? '' : 's'} ${setting.qty.escalations && setting.qty.escalations > 0 ? '+ ' + setting.qty.escalations + ' escalation' : ''}</strong>`;
        qtyRow.appendChild(qtyTd);
    });

    tbody.appendChild(compositionRow);
    tbody.appendChild(qtyRow);
}

// Update Collab Seat Targets
function updateCollabSeatTargets(meetingRoomSeatsTarget, openCollabSeatsTarget) {
  document.getElementById("meetingRoomSeatTarget").innerText = `Targeting ${meetingRoomSeatsTarget} seats`
  document.getElementById("openCollabSeatsTarget").innerText = `Targeting ${openCollabSeatsTarget} seats`
}


//////////////////////////////////////////


document.addEventListener('DOMContentLoaded', () => {
  // Select the radio buttons
  const allocationRatioRadio = document.getElementById('allocationRatioRadio');
  const targetCollaborationRadio = document.getElementById('targetCollaborationRatioRadio');

  // Select the content to hide
  const contentToHide = document.getElementById('contentToHide');

  // Function to toggle visibility
  function toggleContentVisibility() {
    if (allocationRatioRadio.checked) {
      contentToHide.style.display = 'none';
    } else {
      contentToHide.style.display = 'block';
    }
  }

  // Event listeners
  allocationRatioRadio.addEventListener('change', toggleContentVisibility);
  targetCollaborationRadio.addEventListener('change', toggleContentVisibility);

  // Initial check
  toggleContentVisibility();
});

document.addEventListener("DOMContentLoaded", () => {
  const highlightSpace = "<%= highlightSpace %>";
  if (highlightSpace) {
    const cardToHighlight = document.getElementById(`space-card-${highlightSpace}`);
    if (cardToHighlight) {
      // Get the card body
      const cardBody = cardToHighlight.querySelector(".card-body");

      // Add the text-bg-success class to the card's body
      if (cardBody) {
        cardBody.classList.add("text-bg-success");

        // Remove the text-bg-success class after 3 seconds (3000ms)
        setTimeout(() => {
          cardBody.classList.remove("text-bg-success");
        }, 3000);
      }

      // Open the accordion section
      const accordionItem = cardToHighlight.closest(".accordion-item");
      if (accordionItem) {
        const accordionButton = accordionItem.querySelector(".accordion-button");
        const accordionCollapse = accordionItem.querySelector(".accordion-collapse");
        if (accordionButton && accordionCollapse) {
          accordionButton.classList.remove("collapsed");
          accordionCollapse.classList.add("show");
        }
      }

      // Scroll to the highlighted card
      cardToHighlight.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }
});

// MAKE SURE THE RIGHT NAV CARD IS OPEN ON REFRESH FROM AJAX PUT
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll('.menu.nav-link').forEach(tab => {
    tab.addEventListener('click', function() {
      const selectedTab = this.getAttribute('href').substring(1); // Get the tab name from href attribute
      console.log(selectedTab)
      window.history.pushState({}, '', `#${selectedTab}`);
    });
  });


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
})

// Toggle Primary/Alternative Allocation for a Space
function togglePrimaryUse(spaceId, currentUsePrimary) {
  if (!beginOperation()) {
    // If beginOperation returns false, it means an operation is already in progress.
    return;
  }

    fetch(`/api/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/togglePrimary`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ usePrimary: currentUsePrimary }),
    })
    .then(response => {
      if (!response.ok) {
        throw new Error('Network response was not ok');
      }
      console.log("YAY")
      return response.json();
    })
    .then(data => {
        // Optional: process or log the first GET request data
        console.log("Get Space Info #1")
        // Second fetch, hoping backend processing has completed
        return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}`, {
            method: 'GET',
            headers: {
                'X-Requested-With': 'XMLHttpRequest'
            }
        });
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        return response.json(); // This fetch should have the latest data
    })
    .then(data => {
      // Optional: process or log the first GET request data
      console.log("Get Space Info #1")
      // Second fetch, hoping backend processing has completed
      return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}`, {
          method: 'GET',
          headers: {
              'X-Requested-With': 'XMLHttpRequest'
          }
      });
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        return response.json(); // This fetch should have the latest data
    })
    .then(space => {
      console.log("Object:")
      console.log(space)

      let categoryTotalId = `categoryTotal-${space.space.category.replace(/\s+/g, '-')}`;
      let categoryTotalElement = document.getElementById(categoryTotalId);
      if (categoryTotalElement) {
        categoryTotalElement.innerText = space.categoryTotal.toLocaleString("en-us");
      } else {
        console.log("No category total found for said category")
      }

      let selector = `#space-${spaceId} .allocationDescription`;
      let allocationDescription = document.querySelector(selector);
      selector = `#space-${spaceId} .otherAllocationDescription`;
      let alternativeAllocationDescription = document.querySelector(selector);
      if (space.space.usePrimary === true) {
        console.log("Switch to primary")
        allocationDescription.textContent = `${space.space.primaryAllocationDescription}`
        alternativeAllocationDescription.textContent = `${space.space.alternativeAllocationDescription}`
      } else {
        console.log("Switch to alternative")
        allocationDescription.textContent = `${space.space.alternativeAllocationDescription}`
        alternativeAllocationDescription.textContent = `${space.space.primaryAllocationDescription}`
      }

      selector = `#space-${spaceId} .qty-badge`;
      console.log(selector)
      let qtyBadgeElement = document.querySelector(selector);
      qtyBadgeElement.textContent = `Qty: ${space.space.finalQty}`

      selector = `#space-${spaceId} .rsf-badge`;
      console.log(selector)
      let rsfBadgeElement = document.querySelector(selector);
      rsfBadgeElement.textContent = `${space.space.rentableArea.toLocaleString("en-us")} ${space.space.size.unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"}`
        
      // const spaceElementId = `space-${spaceData._id}`;
      // let spaceElement = document.getElementById(spaceElementId);

      // // Remove the existing space element if it's already in the DOM
      // if (spaceElement) {
      //     spaceElement.parentNode.removeChild(spaceElement);
      // }
      showAlert('Scenario assumption updated successfully', 'success');
      // Re-Call ToolTips
      const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
      const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
    })
    .catch(error => {
      showAlert(`Error updating scenario assumptions`, 'danger');
    })
    .finally(() => {
      endOperation();
    });
  }
    
document.addEventListener("DOMContentLoaded", () => {
  const urlParams = new URLSearchParams(window.location.search);
  const highlightedSpaceId = urlParams.get('highlight');
  if (highlightedSpaceId) {
    const highlightedSpaceElement = document.querySelector(`#space-${highlightedSpaceId}`);
    if (highlightedSpaceElement) {
      // Scroll to the element
      highlightedSpaceElement.scrollIntoView({ behavior: "smooth", block: "center" });

      // Add Bootstrap 'alert-success' class to highlight the element
      highlightedSpaceElement.classList.add('bg-success');

      // Remove the highlight after 2 seconds
      setTimeout(() => {
        highlightedSpaceElement.classList.remove('bg-success');
      }, 2000);
    }
  }
});


// Meeting Room Event Listener Helper
function updateInputEventListeners() {
  let debounceTimer;
  const inputs = document.querySelectorAll('input[data-space-id]');

  inputs.forEach(input => {
    input.addEventListener('input', (event) => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(async () => {
        await updateCollabComposition();
        setTimeout(async () => {
          await updateCollabSpacesCard();
        }, 2000); // 2 second delay before updateCollabSpacesCard runs
      }, 2500); // Adjust the delay as needed
    });
  });
}
    
function toggleOnByDefault(spaceId) {
  if (!beginOperation()) {
    // If beginOperation returns false, it means an operation is already in progress.
    return;
  }
  showAlert('Updating...', 'primary', true);
  console.log("Hit add/remove space **********");
  let collaborationAllocation = '';
  fetch(`/api/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/removeSpaceFromScenario`, {
      method: 'PUT'
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    return response.json();
  })
  .then(data => {
    
      console.log("Hit headcount get")
      const urlGet = `/api/user/projects/${projectId}/scenarios/${scenarioId}/headcount`;
      return fetch(urlGet, {
          method: 'GET',
          headers: {
              'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
          }
      }); 
  })
  .then(response => response.json()) // Assuming this fetch is successful but might not get the latest
  .then(data => {
      
      console.log("Hit Second get")
      const urlGet = `/api/user/projects/${projectId}/scenarios/${scenarioId}/headcount`;
      return fetch(urlGet, {
          method: 'GET',
          headers: {
              'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
          }
      }); 
  })
  .then(response => {
    if (!response.ok) {
        throw new Error('Network response was not ok');
    }
    return response.json(); // This fetch should have the latest data
  })
  .then(data => {
    console.log("Headcount data received", data);
    collaborationAllocation = data.collaborationAllocation;

    if (collaborationAllocation === "Target Collaboration Ratio") {

      // Recreate Tables
      updateMeetingRoomsTable(data.meetingRooms, data.meetingRoomTarget)
      updateOpenCollabTable(data.openCollab, data.openCollabTarget)

      // Update Target Seat Counts
      updateCollabSeatTargets(data.meetingRoomSeatsTarget, data.openCollabSeatsTarget)

      // Add the event listeners back to new table
      updateInputEventListeners();
    }

    updateCompositionWarnings(data)
  })
  .then(data => {
      console.log("Getting Space Info")
      
      return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/categorySpaces/${spaceId}`, {
          method: 'GET',
          headers: {
              'X-Requested-With': 'XMLHttpRequest'
          }
      });
  })
  .then(response => {
      if (!response.ok) {
          throw new Error('Network response was not ok');
      }
      return response.json(); // This fetch should have the latest data
  })
  .then(categorySpaces => {
    // console.log("Category Spaces Data:")
    // console.log(categorySpaces)
    
    const space = categorySpaces.space
    const spaces = categorySpaces.spaces
    
    console.log("categorySpaces")
    console.log(categorySpaces)

    console.log("spaces:")
    console.log(spaces)

    // Update Category Total for Card
    let categoryTotalId = `categoryTotal-${space.category.replace(/\s+/g, '-')}`;
    let categoryTotalElement = document.getElementById(categoryTotalId);
    if (categoryTotalElement) {
      categoryTotalElement.innerText = categorySpaces.categoryTotal.toLocaleString("en-us");
    }

    if (space.onByDefault === true) {
      // Remove space from turned off spaces:
      const spaceListGroupItemId = `space-${space._id}`;
      const spaceElementToRemove = document.getElementById(spaceListGroupItemId);
      spaceElementToRemove.remove();
      
      // Find the list group for said category
      let olId = `list-group-${space.category.replace(/\s+/g, '-')}`;
      let olElement = document.getElementById(olId);

      let cardId = `card-${space.category.replace(/\s+/g, '-')}`;
      let cardElement = document.getElementById(cardId);

      // console.log("olElement")
      // console.log(olElement)

      // If the category already had spaces, then it had a card, thus this would be true
      // If not, then we need to create the card
      if (cardElement) {
        olElement.remove();

        let newOlElement = document.createElement('ol');
        newOlElement.className = 'list-group';
        newOlElement.id = olId;
        newOlElement.style.overflowY = 'auto';
        newOlElement.style.minHeight = '350px';
        newOlElement.style.maxHeight = '350px';

        if (spaces.noSubcategory && spaces.noSubcategory.length) {
          spaces.noSubcategory.forEach(space => {
            let spaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabsOn);
            newOlElement.appendChild(spaceElement);
          });
        }

        // Do any spaces in space category have subcategories?
        let hasSubcategories = false;
        // Iterate over the keys of the output object
        Object.keys(spaces).forEach(key => {
          // Check if the current key is not 'noSubcategory'
          if (key !== 'noSubcategory') {
            hasSubcategories = true;
          }
        });

        if (hasSubcategories) {
          
          Object.entries(spaces).forEach(([subcategory, spaces]) => {
            if (subcategory.length > 0 && subcategory !== "noSubcategory"){
              // Create Subcategory Header inside an <li> tag
              let subcategoryListItem = document.createElement('li');
              subcategoryListItem.className = 'subcategory-header';
          
              let subcategoryHeader = document.createElement('h5');
              subcategoryHeader.className = 'ms-3 mt-3';
              subcategoryHeader.innerText = subcategory;
              
              // Append the <h5> to the <li>
              subcategoryListItem.appendChild(subcategoryHeader);
              
              // Append the <li> to the <ol>
              newOlElement.appendChild(subcategoryListItem);
            }
            spaces.forEach(space => {
              if (space.subcategory.length > 0) {
                let spaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabsOn);
                newOlElement.appendChild(spaceElement);
              }
            })
          });      
        }

        // Add the new ol in replacement of the old:
        cardElement.insertBefore(newOlElement, cardElement.firstElementChild.nextElementSibling)
      } else {
        console.log("Need to create a category card")
        // Remove accordion section for this category from turnedOffSpaces
        const turnedOffAccordion = document.getElementById(`turnedOffAccordion-${categorySpaces.category.replace(/\s+/g, '-')}`)
        turnedOffAccordion.remove();

        let newCategoryCard = document.createElement('div');
        newCategoryCard.className = 'col-xl-4 col-lg-6 col-12';
        newCategoryCard.id = `parentCategoryCard-${categorySpaces.category.replace(/\s+/g, '-')}`
        newCategoryCard.innerHTML = `
          <div class="card mb-4 categoryCard" spaceCategory="${categorySpaces.category.replace(/\s+/g, '-')}"  id="card-${categorySpaces.category.replace(/\s+/g, '-')}">
            <div class="card-header color-cycle-header">
              <div class="row">
                <div class="col-10 categoryCardHeader" >
                  <span class="h4 m-0 p-0 ">${categorySpaces.category}</span> <span id="categoryTotal-${categorySpaces.category.replace(/\s+/g, '-')}">${categorySpaces.categoryTotal.toLocaleString("en-us")}</span> ${unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"}
                </div>
                <div class="col-2 d-flex justify-content-end align-items-center">
                  <button class="btn btn-light btn-sm customizeColor" type="button" spaceCategory="${categorySpaces.category.replace(/\s+/g, '-')}" categoryColor="none" >
                      <i style="color: darkgrey;" class="fa-solid fa-palette"></i>
                  </button>

                </div>
              </div>
            </div>  
            <ol class="list-group" id="list-group-${categorySpaces.category.replace(/\s+/g, '-')}" style="overflow-y: auto; min-height: 350px; max-height: 350px">
              
            </ol>
            
            <a 
            data-bs-toggle="collapse"
            href="#collapse-${categorySpaces.category.replace(/\s+/g, '-')}" 
            role="button" 
            aria-expanded="false" 
            data-category-id="${categorySpaces.category.replace(/\s+/g, '-')}"
            class="card-footer custom-link color-cycle-footer text-center text-body-secondary show-off-spaces-link">
            <span class="categoryCardFooter">Show turned off spaces</span> 
            </a>
            
            <div class="collapse" id="collapse-${categorySpaces.category.replace(/\s+/g, '-')}">
                <ol class="list-group" id="turnedOffSpaces-${categorySpaces.category.replace(/\s+/g, '-')}" style="overflow-y: auto; min-height: 200px; max-height: 200px">
                  
                </ol>
            </div>
          </div>
          `;

        categoryRow.appendChild(newCategoryCard);

        

        const turnedOffSpaceCollapse = document.getElementById(`turnedOffSpaces-${categorySpaces.category.replace(/\s+/g, '-')}`)
        
        if (categorySpaces.turnedOffSpaces.length > 0) {
          categorySpaces.turnedOffSpaces.forEach(space => {
            const newTurnedOffSpace = createTurnedOffSpaceElement(space);
            
            turnedOffSpaceCollapse.appendChild(newTurnedOffSpace)
          })
        }

        let spaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabsOn);

        let olId = `list-group-${space.category.replace(/\s+/g, '-')}`;
        olElement = document.getElementById(olId);
        olElement.appendChild(spaceElement);
        
        // These make sure the turned off spaces accordion is at the bottom
        turnedOffCategories.remove();
        categoryRow.appendChild(turnedOffCategories)
      }

      console.log("Use Primary: ", space.usePrimary)
      console.log("Primary Allocation Unit: ", space.primaryAllocation.allocationUnit)
      if ((space.usePrimary === true && space.primaryAllocation.allocationUnit === "specific departments") || (space.usePrimary === false && space.alternativeAllocation.allocationUnit === "specific departments")) {
        const spaceInfo = {
          id: space._id,
          name: space.name,
          description: space.specialtySpaceDescription 
        }
        
        refillSpecialtyModal(spaceInfo)
        myModal.show()
      }

    } else {
      // If all spaces are turned off, we need to add the category to the turned off spaces collapse containers
      if (categorySpaces.allOff === true) {
        const parentCategoryCard = document.getElementById(`parentCategoryCard-${categorySpaces.category.replace(/\s+/g, '-')}`)
        parentCategoryCard.remove()
        
        // Make sure the turned off categories card is visible
        turnedOffCategories.classList.remove('d-none');
        const categoryAccordion = document.getElementById('categoryAccordion')

        // Create the accordion item for the new turned off category
        const newAccordionItem = document.createElement('div')
        newAccordionItem.classList = 'accordion-item'
        newAccordionItem.id = `turnedOffAccordion-${categorySpaces.category.replace(/\s+/g, '-')}`
        newAccordionItem.innerHTML = `
          <h2 class="accordion-header">
              <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#flush-collapse-${categorySpaces.category.replace(/\s+/g, '-')}" aria-expanded="false" aria-controls="flush-collapse-${categorySpaces.category.replace(/\s+/g, '-')}">
                ${categorySpaces.category}
              </button>
          </h2>
          <div id="flush-collapse-${categorySpaces.category.replace(/\s+/g, '-')}" class="accordion-collapse collapse" data-bs-parent="#accordionFlushExample">
              <div class="accordion-body p-0">
                <ol class="list-group" style="overflow-y: auto; min-height: 200px; max-height: 335px" id="turned-off-list-group-${categorySpaces.category.replace(/\s+/g, '-')}">
                  
                </ol>
              </div>
          </div>
        `
        // Add the new accordion item to the turned off category accordion
        categoryAccordion.appendChild(newAccordionItem)

        // Make sure we can access this accordion item... this may be redundant
        const accordionItem = document.getElementById(`turned-off-list-group-${categorySpaces.category.replace(/\s+/g, '-')}`)

        // For each space in this category, add a li for it
        categorySpaces.turnedOffSpaces.forEach(space => {
          const turnedOffSpace = createTurnedOffSpaceElement(space);
          // Append each of these spaces to accordionItem
          accordionItem.appendChild(turnedOffSpace);
        })
      } else {
        const spaceElementId = `space-${space._id}`;
        let spaceElement = document.getElementById(spaceElementId);
  
        if (spaceElement) {
          spaceElement.parentNode.removeChild(spaceElement);
        }
  
        let newSpaceElement = createTurnedOffSpaceElement(space);
  
        // Append the new space element to the "Show turned off spaces" section for the respective category
        let turnedOffSpacesList = document.getElementById(`turnedOffSpaces-${space.category.replace(/\s+/g, '-')}`);
        turnedOffSpacesList.appendChild(newSpaceElement);
      }
    }

    letThereBeColor();

    // Don't forget to add event listeners !!!!!!!!!!!!!!!!!
    // const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
    // const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
  
    if (space.category === 'Collaboration' && categorySpaces.collaborationAllocation === "Target Collaboration Ratio") {
      
      const tabs = document.querySelectorAll('.nav-link');

      console.log("Should display collaborative")
      tabs.forEach(tab => {
        // console.log(tab.getAttribute('href'))
        if (tab.getAttribute('href') === "#collaborative") {
          console.log("Found it")
          // Activate this tab
          new bootstrap.Tab(tab).show(); // Using Bootstrap's Tab component
          showAlert("Important: Make sure to update your composition of collaboration space.", "warning")
        }
      });
    } else {
      showAlert(`Updated`, 'success');
    }

    
  })
  .catch(error => {
    showAlert(`Error updating space`, 'danger');
    console.log(error)
    // 'Error updating collaboration space: '
  })
  .finally(() => {
    endOperation();
  });
}



    
document.addEventListener("DOMContentLoaded", () => {
  const showOffSpacesLinks = document.querySelectorAll('.show-off-spaces-link');

  showOffSpacesLinks.forEach(link => {
    link.addEventListener('click', function(event) {
      event.preventDefault();
      const categoryId = this.getAttribute('data-category-id').replace(/\s+/g, '-');
      const card = document.getElementById(`card-${categoryId}`);
      if (card) {
        setTimeout(() => {
          card.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 300); // Adjust the timeout as needed
      }
    });
  });
});
    
document.addEventListener('DOMContentLoaded', function() {
  // Select all elements with the class fa-circle-plus
  const plusIcons = document.querySelectorAll('.fa-circle-plus');
  
  // Add event listeners to each plus icon
  plusIcons.forEach(function(icon) {
    icon.addEventListener('mouseenter', function() {
      this.classList.add('fa-beat');
    });
    
    icon.addEventListener('mouseleave', function() {
      this.classList.remove('fa-beat');
    });
  });
  
  // Select all elements with the class fa-circle-minus
  const minusIcons = document.querySelectorAll('.fa-circle-minus');
  
  // Add event listeners to each minus icon
  minusIcons.forEach(function(icon) {
    icon.addEventListener('mouseenter', function() {
      this.classList.add('fa-beat');
    });
    
    icon.addEventListener('mouseleave', function() {
      this.classList.remove('fa-beat');
    });
  });
});
    
// ESCALATIONS
// function updateEscalations(projectId, scenarioId, spaceId, delta) {
//   if (!beginOperation()) {
//     // If beginOperation returns false, it means an operation is already in progress.
//     return;
//   }

//   if (delta === -1) {
//     const decrementButton = document.querySelector(`.decrement[data-space-id="${spaceId}"]`)

//     if (decrementButton.getAttribute("current-qty") === "1") {
//       showAlert("Can't deduct below a quantity of 1. Click red 'Remove' button if you desire to remove it.", 'danger');
//       endOperation();
//       return
//     }
//   }

//   let collaborationAllocation;
//   // Here we construct the URL based on the IDs passed to the function.
//   const url = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/escalations`;
  
//   fetch(url, {
//     method: 'PUT',
//     headers: {
//       'Content-Type': 'application/json',
//     },
//     body: JSON.stringify({ delta: delta }),
//   })
//   .then(response => {
//     if (!response.ok) {
//       throw new Error('Network response was not ok');
//     }
//     return response.json();
//   })
//   .then(data => {
//       return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/headcount`, {
//           method: 'GET',
//           headers: {
//               'X-Requested-With': 'XMLHttpRequest'
//           }
//       });
//   })
//   .then(response => {
//       if (!response.ok) {
//           throw new Error('Network response was not ok');
//       }
//       return response.json(); // This fetch should have the latest data
//   })
//   .then(areaData => {
    
//     console.log("AREA DATA RECEIVED", areaData);
   
//     collaborationAllocation = areaData.collaborationAllocation;

//     if (collaborationAllocation === "Target Collaboration Ratio") {
      
//       areaData.meetingRooms.forEach((meetingRoom, index) => {
//         const qtyElement = document.getElementById(`meetingRoomQty${index}`);    
//         qtyElement.textContent = `${Math.max(1, meetingRoom.qty.initialQty)} room${meetingRoom.qty.initialQty === 1 ? '' : 's'} ${(meetingRoom.qty.escalations && meetingRoom.qty.escalations > 0) ? '+ '+meetingRoom.qty.escalations+' escalation' : ''}`;
//       })

//       areaData.openCollab.forEach((openCollab, index) => {
//         const qtyElement = document.getElementById(`openCollabQty${index}`);
//         qtyElement.textContent = `${Math.max(1, openCollab.qty.initialQty)} room${openCollab.qty.initialQty === 1 ? '' : 's'} ${(openCollab.qty.escalations && openCollab.qty.escalations > 0) ? '+ '+openCollab.qty.escalations+' escalation' : ''}`;
//       })
      
//     }

//   })
//   .then(data => {
//       // Optional: process or log the first GET request data
//       console.log("Get Space Info")
//       // Second fetch, hoping backend processing has completed
//       return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}`, {
//           method: 'GET',
//           headers: {
//               'X-Requested-With': 'XMLHttpRequest'
//           }
//       });
//   })
//   .then(response => {
//       if (!response.ok) {
//           throw new Error('Network response was not ok');
//       }
//       return response.json(); // This fetch should have the latest data
//   })
//   .then(space => {
//     console.log("Space Data:")
//     console.log(space)
    
//     let categoryTotalId = `categoryTotal-${space.space.category.replace(/\s+/g, '-')}`;
//     let categoryTotalElement = document.getElementById(categoryTotalId);
//     if (categoryTotalElement) {
//       categoryTotalElement.innerText = space.categoryTotal.toLocaleString("en-us");
//     }

//     let selector = `#space-${spaceId} .qty-badge`;
//     let qtyBadgeElement = document.querySelector(selector);
//     qtyBadgeElement.textContent = `Qty: ${space.space.finalQty}`

//     selector = `#space-${spaceId} .rsf-badge`;
//     let rsfBadgeElement = document.querySelector(selector);
//     rsfBadgeElement.textContent = `${(space.space.rentableArea).toLocaleString("en-us")} ${space.space.size.unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"}`
//     // const spaceElementId = `space-${spaceData._id}`;
//     // let spaceElement = document.getElementById(spaceElementId);

//     // // Remove the existing space element if it's already in the DOM
//     // if (spaceElement) {
//     //     spaceElement.parentNode.removeChild(spaceElement);
//     // }

//     const decrementButton = document.querySelector(`.decrement[data-space-id="${spaceId}"]`)
//     decrementButton.setAttribute("current-qty", space.space.finalQty)

//     showAlert('Quantity updated', 'success');

//     // Re-Call ToolTips
//     const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
//     const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
//   })
//   .catch(error => {
//     console.error('There has been a problem with your fetch operation:', error);
//     showAlert('Error updating quantity', 'danger');
//   })
//   .finally(() => {
//     endOperation();
//   });
// }

// Bunched Escalations
// Batching configuration
const BATCH_DELAY = 1200; // 1 second delay before sending batch
let batchTimeout = null;
let pendingEscalations = new Map(); // spaceId -> accumulated delta
let currentQuantities = new Map(); // spaceId -> current quantity

// Initialize current quantities from DOM
function initializeQuantities() {
  document.querySelectorAll('.decrement[data-space-id]').forEach(button => {
    const spaceId = button.getAttribute('data-space-id');
    const currentQty = parseInt(button.getAttribute('current-qty')) || 1;
    currentQuantities.set(spaceId, currentQty);
  });
}

// Update UI elements immediately for responsive feel
function updateUIElements(spaceId, delta) {
  const currentQty = currentQuantities.get(spaceId) || 1;
  const newQty = currentQty + delta;
  
  // Update our tracking
  currentQuantities.set(spaceId, newQty);
  
  // Update quantity badge
  const qtyBadgeElement = document.querySelector(`#space-${spaceId} .qty-badge`);
  if (qtyBadgeElement) {
    qtyBadgeElement.textContent = `Qty: ${newQty}`;
  }
  
  // Update decrement button's current-qty attribute
  const decrementButton = document.querySelector(`.decrement[data-space-id="${spaceId}"]`);
  if (decrementButton) {
    decrementButton.setAttribute('current-qty', newQty);
  }
  
  // Update button states
  updateButtonStates(spaceId);
}

// Update button states based on current quantity
function updateButtonStates(spaceId) {
  const currentQty = currentQuantities.get(spaceId) || 1;
  const decrementButton = document.querySelector(`.decrement[data-space-id="${spaceId}"]`);
  const incrementButton = document.querySelector(`.increment[data-space-id="${spaceId}"]`);
  
  if (decrementButton) {
    decrementButton.disabled = currentQty <= 1;
    decrementButton.style.opacity = currentQty <= 1 ? '0.5' : '1';
  }
}

// Add escalation to pending batch
function addToBatch(spaceId, delta) {
  // Check if decrement would go below 1
  const currentQty = currentQuantities.get(spaceId) || 1;
  if (delta === -1 && currentQty <= 1) {
    showAlert("Can't deduct below a quantity of 1. Click red 'Remove' button if you desire to remove it.", 'danger');
    return false;
  }
  
  // Add to pending escalations
  const currentPending = pendingEscalations.get(spaceId) || 0;
  pendingEscalations.set(spaceId, currentPending + delta);
  
  // Update UI immediately
  updateUIElements(spaceId, delta);
  
  // Reset timeout
  if (batchTimeout) {
    clearTimeout(batchTimeout);
  }
  
  // Set new timeout to send batch
  batchTimeout = setTimeout(() => {
    if (pendingEscalations.size > 0) {
      sendBatchedEscalations();
    }
  }, BATCH_DELAY);
  
  return true;
}

// Send batched escalations to server
async function sendBatchedEscalations() {
  if (!beginOperation()) {
    // Retry after a short delay if operation is in progress
    setTimeout(() => sendBatchedEscalations(), 100);
    return;
  }
  
  // Convert Map to array format expected by API
  const escalations = Array.from(pendingEscalations.entries()).map(([spaceId, delta]) => ({
    spaceId,
    delta
  }));
  
  // Clear pending escalations
  const sentEscalations = new Map(pendingEscalations);
  pendingEscalations.clear();
  batchTimeout = null;
  
  console.log('Sending batched escalations:', escalations);
  showAlert('Updating quantities...', 'primary', true);
  
  try {
    // Send to bulk escalations endpoint
    const url = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/escalations/bulk`;
    
    const escalationResponse = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ escalations }),
    });
    
    if (!escalationResponse.ok) {
      throw new Error('Network response was not ok');
    }
    
    const escalationData = await escalationResponse.json();
    console.log('Bulk escalation response:', escalationData);
    
    // Get updated headcount data
    const headcountResponse = await fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/headcount`, {
      method: 'GET',
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      }
    });
    
    if (!headcountResponse.ok) {
      throw new Error('Network response was not ok');
    }
    
    const areaData = await headcountResponse.json();
    console.log("AREA DATA RECEIVED", areaData);
    
    const collaborationAllocation = areaData.collaborationAllocation;

    if (collaborationAllocation === "Target Collaboration Ratio") {
      areaData.meetingRooms.forEach((meetingRoom, index) => {
        const qtyElement = document.getElementById(`meetingRoomQty${index}`);    
        if (qtyElement) {
          qtyElement.textContent = `${Math.max(1, meetingRoom.qty.initialQty)} room${meetingRoom.qty.initialQty === 1 ? '' : 's'} ${(meetingRoom.qty.escalations && meetingRoom.qty.escalations > 0) ? '+ '+meetingRoom.qty.escalations+' escalation' : ''}`;
        }
      });

      areaData.openCollab.forEach((openCollab, index) => {
        const qtyElement = document.getElementById(`openCollabQty${index}`);
        if (qtyElement) {
          qtyElement.textContent = `${Math.max(1, openCollab.qty.initialQty)} room${openCollab.qty.initialQty === 1 ? '' : 's'} ${(openCollab.qty.escalations && openCollab.qty.escalations > 0) ? '+ '+openCollab.qty.escalations+' escalation' : ''}`;
        }
      });
    }
    
    // Get updated space data for all affected spaces
    const spacePromises = escalations.map(({ spaceId }) => 
      fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}`, {
        method: 'GET',
        headers: {
          'X-Requested-With': 'XMLHttpRequest'
        }
      })
    );
    
    const spaceResponses = await Promise.all(spacePromises);
    
    // Convert all responses to JSON
    const spaceDataArray = await Promise.all(
      spaceResponses.map(response => response.json())
    );
    
    // Update UI for each space with server data
    spaceDataArray.forEach(spaceResponse => {
      const space = spaceResponse.space;
      const spaceId = space._id;
      
      // Update our tracking with server data
      currentQuantities.set(spaceId, space.finalQty);
      
      // Update category total
      let categoryTotalId = `categoryTotal-${space.category.replace(/\s+/g, '-')}`;
      let categoryTotalElement = document.getElementById(categoryTotalId);
      if (categoryTotalElement) {
        categoryTotalElement.innerText = spaceResponse.categoryTotal.toLocaleString("en-us");
      }

      // Update quantity badge
      let qtyBadgeElement = document.querySelector(`#space-${spaceId} .qty-badge`);
      if (qtyBadgeElement) {
        qtyBadgeElement.textContent = `Qty: ${space.finalQty}`;
      }

      // Update RSF badge
      let rsfBadgeElement = document.querySelector(`#space-${spaceId} .rsf-badge`);
      if (rsfBadgeElement) {
        rsfBadgeElement.textContent = `${space.rentableArea.toLocaleString("en-us")} ${space.size.unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"}`;
      }

      // Update decrement button
      const decrementButton = document.querySelector(`.decrement[data-space-id="${spaceId}"]`);
      if (decrementButton) {
        decrementButton.setAttribute("current-qty", space.finalQty);
      }
      
      // Update button states
      updateButtonStates(spaceId);
    });

    showAlert(`${escalations.length} space${escalations.length === 1 ? '' : 's'} updated successfully`, 'success');

    // Re-initialize tooltips
    const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
    const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
    
  } catch (error) {
    console.error('Error with batched escalations:', error);
    
    // Revert UI changes on error
    sentEscalations.forEach((delta, spaceId) => {
      const currentQty = currentQuantities.get(spaceId) || 1;
      const revertedQty = currentQty - delta;
      currentQuantities.set(spaceId, revertedQty);
      
      // Update UI elements
      const qtyBadgeElement = document.querySelector(`#space-${spaceId} .qty-badge`);
      if (qtyBadgeElement) {
        qtyBadgeElement.textContent = `Qty: ${revertedQty}`;
      }
      
      const decrementButton = document.querySelector(`.decrement[data-space-id="${spaceId}"]`);
      if (decrementButton) {
        decrementButton.setAttribute('current-qty', revertedQty);
      }
      
      updateButtonStates(spaceId);
    });
    
    showAlert('Error updating quantities', 'danger');
  } finally {
    endOperation();
  }
}

// Event listeners
document.querySelectorAll('.decrement').forEach(element => {
  element.addEventListener('click', function() {
    const spaceId = this.getAttribute('data-space-id');
    addToBatch(spaceId, -1);
  });
});

document.querySelectorAll('.increment').forEach(element => {
  element.addEventListener('click', function() {
    const spaceId = this.getAttribute('data-space-id');
    addToBatch(spaceId, 1);
  });
});

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
  initializeQuantities();
  
  // Update button states initially
  currentQuantities.forEach((qty, spaceId) => {
    updateButtonStates(spaceId);
  });
});

// Handle page unload - send any pending escalations immediately
window.addEventListener('beforeunload', function() {
  if (pendingEscalations.size > 0) {
    // Use sendBeacon for reliable delivery during page unload
    const escalations = Array.from(pendingEscalations.entries()).map(([spaceId, delta]) => ({
      spaceId,
      delta
    }));
    
    const url = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/escalations/bulk`;
    const data = JSON.stringify({ escalations });
    
    navigator.sendBeacon(url, data);
  }
});
    
    
    
document.addEventListener('DOMContentLoaded', () => {
  letThereBeColor();
});

async function fetchCategorySpaces(url) {
  // const url = `/api/user/projects/${projectId}/scenarios/${scenarioId}/categorySpacesSpecial/${spaceId}`;
  try {
      const response = await fetch(url, {
          method: 'GET',
          headers: {
              'X-Requested-With': 'XMLHttpRequest'
          },
      });

      if (!response.ok) {
          throw new Error(`Network response was not ok, status: ${response.status}`);
      }

      const categorySpaces = await response.json();
      // console.log("Category Spaces Data at fetchCategorySpaces:", categorySpaces);
      return categorySpaces; // Return the data upon successful fetch
  } catch (error) {
      console.error(error);
      // Wait for a bit before retrying
      // if (attempt < maxRetries - 1) await retryDelay(1000 * (attempt + 1));
  }
  
  // throw new Error('Failed to load space details after multiple attempts');
}

async function displaySpace(spaceId) {
  const url = `/api/user/projects/${projectId}/scenarios/${scenarioId}/categorySpacesSpecial/${spaceId}`;

  let stillWaiting = true;
  const maxTries = 5;
  let tries = 0;
  let dataReceived = false;
  let categorySpaces;

  while (stillWaiting && tries < maxTries) {
    console.log("Attempt #", tries)
    try {
      categorySpaces = await fetchCategorySpaces(url);
      // console.log("Category Spaces:", categorySpaces);

      const space = categorySpaces.space;

      if ((space.usePrimary && space.primaryAllocation.specificDepartments.length > 0) ||
          (!space.usePrimary && space.alternativeAllocation.specificDepartments.length > 0)) {
        dataReceived = true;
        break; // Exit loop immediately if data is valid
      }
    } catch (error) {
      console.error('Error:', error);
      showAlert(error.message, 'danger');
      break; // Stop retrying on fetch failure
    }

    tries += 1;
    
    if (tries < maxTries) {
      await new Promise(resolve => setTimeout(resolve, 300)); // Wait 300ms before retrying
    }
  }

  if (dataReceived) {
    updateUI(categorySpaces);
  } else {
    showAlert("We had trouble grabbing the latest data. Please refresh the page.", "danger");
  }
}


// Function to calculate brightness of the color
function getBrightness(colorHex) {
  // Remove the hash at the start if it's there
  colorHex = colorHex.replace('#', '');

  // Parse the r, g, b values
  const r = parseInt(colorHex.substr(0, 2), 16);
  const g = parseInt(colorHex.substr(2, 2), 16);
  const b = parseInt(colorHex.substr(4, 2), 16);

  // Calculate brightness using YIQ equation
  return ((r * 299) + (g * 587) + (b * 114)) / 1000;
}

// Function to determine the font color based on the brightness
function fontColorBasedOnBrightness(colorHex) {
  // Dark background, return white; light background, return black
  return getBrightness(colorHex) > 128 ? '#000000' : '#FFFFFF';
}

const letThereBeColor = () => {
  const backupColorClasses = ["#007bff", "#6c757d", "#28a745", "#dc3545", "#ffc107", "#17a2b8", "#f8f9fa", "#343a40"]; // Example hex codes
  let backupColorIndex = 0; // Counter for backup colors
  
  const cards = document.querySelectorAll('.categoryCard');
  
  cards.forEach(card => {
    const header = card.querySelector('.color-cycle-header');
    const footer = card.querySelector('.color-cycle-footer');
    const customizeButton = card.querySelector('.customizeColor');
    const spaceCategory = card.getAttribute('spaceCategory').replace(/-/g, ' '); // Retrieve the category name
    const categoryHeaderSpan = card.querySelector('.categoryCardHeader');
    const categoryFooter = card.querySelector('.categoryCardFooter');

    // console.log("Category: ", spaceCategory);

    // console.log("Space Card Caregory: ", spaceCategory)
    // console.log("Category Colors:")
    // console.log(categoryColors)

    const categoryColorObject = categoryColors.find(cat => cat.category === spaceCategory);
    // console.log("Category Color Object ", categoryColorObject)
    let finalColor = '';

    if (categoryColorObject && categoryColorObject.color) {
      // If a specific color is set, apply it
      const colorHex = categoryColorObject.color;
      finalColor = colorHex;
      if(header && footer) {
        header.style.backgroundColor = colorHex;
        footer.style.backgroundColor = colorHex;
      }
      // Set categoryColor attribute to the customizeColor button
      if (customizeButton) {
        customizeButton.setAttribute('categoryColor', colorHex);
      }
    } else {
      // No specific color set, use the next backup color
      const backupColor = backupColorClasses[backupColorIndex % backupColorClasses.length];
      finalColor = backupColor;
      if(header && footer) {
        header.style.backgroundColor = backupColor;
        footer.style.backgroundColor = backupColor;
      }
      // Increment the counter for the next card
      backupColorIndex++;
    }

    const textColor = fontColorBasedOnBrightness(finalColor);
  
    if (categoryHeaderSpan) {
        categoryHeaderSpan.style.color = textColor;
    }
    if (categoryFooter) {
      categoryFooter.style.color = textColor;
      if (textColor === '#FFFFFF') {
        footer.classList.remove("link-underline-dark")
        footer.classList.add("link-underline-light")
      } else {
        footer.classList.remove("link-underline-light")
        footer.classList.add("link-underline-dark")
      }
    }
  });
}

const updateUI = (categorySpaces) => {
  // console.log("Categoryspaces when updateUI runs:")
  // console.log(categorySpaces)
  const space = categorySpaces.space
  const spaces = categorySpaces.spaces    

  let categoryTotalId = `categoryTotal-${space.category.replace(/\s+/g, '-')}`;
  let categoryTotalElement = document.getElementById(categoryTotalId);
  if (categoryTotalElement) {
    categoryTotalElement.innerText = categorySpaces.categoryTotal.toLocaleString("en-us");
  }
    
  // Identify html targets
  let olId = `list-group-${space.category.replace(/\s+/g, '-')}`;
  let olElement = document.getElementById(olId);
  if (olElement) {
    olElement.innerHTML = '';
  }

  if (spaces.noSubcategory) {
    // console.log("Iterating through spaces with noSubcategory")
    const noSubcategory = spaces.noSubcategory
    noSubcategory.forEach(space => {
      console.log(space)
      // const spaceDetailsUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space._id}`;
      const spaceElementId = `space-${space._id}`
      let spaceElement = document.getElementById(spaceElementId);
      if (spaceElement) {
        spaceElement.parentNode.removeChild(spaceElement);
      }
      
      let newSpaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabsOn);
      
      olElement.appendChild(newSpaceElement);
    })
  }

  // Do any spaces in space category have subcategories?
  let hasSubcategories = false;
  // Iterate over the keys of the output object
  Object.keys(spaces).forEach(key => {
    // Check if the current key is not 'noSubcategory'
    if (key !== 'noSubcategory') {
      hasSubcategories = true;
    }
  });

  if (hasSubcategories) {
    Object.entries(spaces).forEach(([subcategory, spaces]) => {
      if (subcategory !== 'noSubcategory'){
        // Create Subcategory Header
        let newSpaceElement = document.createElement('h5');
        newSpaceElement.className = 'ms-3 mt-3';
        newSpaceElement.innerHTML = subcategory
        
        olElement.appendChild(newSpaceElement);
      }
      spaces.forEach(space => {
        const spaceElementId = `space-${space._id}`
        let spaceElement = document.getElementById(spaceElementId);
        if (spaceElement) {
          spaceElement.parentNode.removeChild(spaceElement);
        }
      
        let newSpaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabsOn);
        
        olElement.appendChild(newSpaceElement);
      })
    });      
  }

  const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
  const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
}

// Prevent people from ever entering a negative number
document.addEventListener("DOMContentLoaded", function() {
  // Find all input elements of type number
  const inputs = document.querySelectorAll('input[type="number"]');

  // Add event listeners to each input
  inputs.forEach(input => {
      let lastValidValue = input.value; // Store the initial value
      let timer; // Declare a timer variable for tracking the timeout

      input.addEventListener('input', function() {
          // Clear any existing timer when the input changes
          clearTimeout(timer);

          if (this.value < 0) {
              showAlert("Important: Assumptions can't accept negative numbers.", "danger"); // Show alert
              this.value = lastValidValue; // Revert to last valid value
          } else if (this.value === '') {
              // Set a timer to change the value to 0 if input is blank for 2 seconds
              timer = setTimeout(() => {
                  this.value = 0;
                  lastValidValue = 0; // Update last valid value to 0
              }, 1400);
          } else {
              lastValidValue = this.value; // Update last valid value if positive
          }
      });

      // Also clear the timer when the input is no longer focused to avoid unexpected behavior
      input.addEventListener('blur', function() {
          clearTimeout(timer);
          if (this.value === '') {
              this.value = 0;
              lastValidValue = 0;
          }
      });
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


// Help Videos
document.getElementById('helpButton').addEventListener('click', function() {
  let videoContainer = document.getElementById('videoContainer');
  
  // Toggle video display logic
  if (videoContainer.style.display === 'none' || videoContainer.style.display === '') {
    const videoHTML = '<iframe width="100%" height="100%" src="https://www.youtube.com/embed/rXiMK2fYKfE?si=-A_k8j-wmyK1LuZK"   title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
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

const lockInputs = (specificClass) => {
  console.log("Locking inputs");
  document.querySelectorAll(`.${specificClass}`).forEach(input => {
    input.disabled = true; // Disable the input
    // console.log("Input disabled: ", input);
  });
}

const unlockInputs = (specificClass) => {
  console.log("Unlocking inputs");
  document.querySelectorAll(`.${specificClass}`).forEach(input => {
    input.disabled = false; // Enable the input
    // console.log("Input enabled: ", input);
  });
}

//////////////////////////////////////////////////
// AI STUFF Below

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
  console.log("Fetching data...");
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
    const data = await fetchData("/poky/sortingHat", "POST", { chatHistory, pageSpecificPrompt: 'headcountAssumptions' });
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
    const data = await fetchData("/poky/question/intent", "POST", { chatHistory, page: "headcountAssumptions" });
    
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
    const data = await fetchData("/poky/question/answer", "POST", { chatHistory, intent, context, page: "headcountAssumptions" });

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
    const data = await fetchData(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount/assumptions/ai-helper`, "POST", { chatHistory });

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
    // We need to zero out 
    // const isAdjustingAssignedComposition = data.actions.some(action =>
    //   action.actionType === "assignedComposition"
    // );

    // if (isAdjustingAssignedComposition) {
    //   // Zero out inputs
    //   document.querySelectorAll('.assignedCompositionInput').forEach(input => {
    //     input.value = 0;
    //   })
    // }

    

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
          case "collaborationAllocationMethod":
            if (data.value === 'Allocation Ratio') {
              document.getElementById("allocationRatioRadio").checked = true
              document.getElementById("contentToHide").classList.add("d-none")
            } else if (data.value === 'Target Collaboration Ratio') {
              document.getElementById("targetCollaborationRatioRadio").checked = true
              document.getElementById("contentToHide").classList.remove("d-none")
            } else {
              console.error("Something went wrong setting collab allocation method.")
            }
            break;
          case "openCirculation": {
            const input = document.getElementById("openCircNumber")
            const slider = document.getElementById("openCircSlider")

            input.value = parseInt(data.value)
            slider.value = parseInt(data.value)
            break;
          }
          case "enclosedCirculation": {
            const input = document.getElementById("enclosedCircNumber")
            const slider = document.getElementById("enclosedCircSlider")

            input.value = parseInt(data.value)
            slider.value = parseInt(data.value)
            break;
          }
          case "lossFactor": {
            const input = document.getElementById("lossFactorNumber")
            const slider = document.getElementById("lossFactorSlider")

            input.value = parseInt(data.value)
            slider.value = parseInt(data.value)
            break;
          }
          case "floors": {
            const input = document.getElementById("floors")

            input.value = parseInt(data.value)
            break;
          }
          case "targetCollaborationRatio": {
            const input = document.getElementById("targetCollaborationRatio")

            input.value = parseInt(data.value)
            break;
          }
          case "percentEnclosedCollaboration": {
            const input = document.getElementById("percentEnclosedCollaborationNumber")

            input.value = parseInt(data.value)
            break;
          }
          case "percentOpenCollaboration": {
            const input = document.getElementById("percentEnclosedCollaborationNumber")

            input.value = 100 - parseInt(data.value)
            break;
          }
          case "spaceComposition": {
            const spaceId = data.value
            const input = document.querySelector(`.collaborationComposition[space-id="${spaceId}"]`);

            input.value = parseInt(moreData.value)
            break;
          }
          case "spaceOnByDefault": {
            toggleOnByDefault(data.value)            
            break;
          }
          case "spaceSpecificQty": {
            const spaceId = data.value
            const qtyBadge = document.querySelector(`#space-${spaceId} .qty-badge`);
            qtyBadge.innerText = `Qty: ${moreData.value}`

            const decrementButton = document.querySelector(`#space-${spaceId} .decrement`);
            decrementButton.setAttribute("current-qty", moreData.value)

            break;
          }
          case "spaceEscalation": {
            const spaceId = data.value
            const qtyBadge = document.querySelector(`#space-${spaceId} .qty-badge`);
            const qtyNumber = parseInt(qtyBadge.innerText.replace('Qty:', '').trim(), 10);
            
            const finalNumber = qtyNumber + parseInt(moreData.value)

            qtyBadge.innerText = `Qty: ${finalNumber}`

            const decrementButton = document.querySelector(`#space-${spaceId} .decrement`);
            decrementButton.setAttribute("current-qty", finalNumber)

            break;
          }
          case "spaceToggleAllocation": {
            togglePrimaryUse(data.value)

            break;
          }
          default: 
            console.log(`Something went wrong for ${action} action.`)
        }

      });

      
    }
    
    if (data.message) {
      addMessage(data.message, "ai");  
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

    console.log("Prompt Type: ", userPromptType);
  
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
  const numberInputs = document.querySelectorAll('input[type="number"][max="60"]');
  
  numberInputs.forEach(input => {
    input.addEventListener('input', () => {
      if (Number(input.value) > 60) {
        showAlert("These inputs can't be over 60%", "warning")
        input.value = 60;
      }
    });
  });
});


async function updateCollabSpacesCard() {
  console.log("Updating Collaboration Spaces Card...");
  try {
    // Fetch the latest data
    const response = await fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/retrieveCollab`, {
      method: 'GET',
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      }
    });

    if (!response.ok) {
      throw new Error('Network response was not ok');
    }

    const categorySpaces = await response.json();
    
    // Extract spaces from the response
    const spaces = categorySpaces.spaces;
    
    // Update category total if element exists
    let categoryTotalId = `categoryTotal-${categorySpaces.category.replace(/\s+/g, '-')}`;
    let categoryTotalElement = document.getElementById(categoryTotalId);
    if (categoryTotalElement) {
      categoryTotalElement.innerText = categorySpaces.categoryTotal.toLocaleString("en-us");
    }

    // Find the list element where spaces will be added
    let olId = `list-group-${categorySpaces.category.replace(/\s+/g, '-')}`;
    let olElement = document.getElementById(olId);
    if (olElement) {
      olElement.innerHTML = '';
    }
    
    // Iterate through subcategories and their spaces
    Object.entries(spaces).forEach(([subcategory, spaces]) => {
      if (subcategory !== 'noSubcategory') {
        // Create Subcategory Header
        let newSpaceElement = document.createElement('h5');
        newSpaceElement.className = 'ms-3 mt-3';
        newSpaceElement.innerHTML = subcategory;
        
        olElement.appendChild(newSpaceElement);
      }
      
      spaces.forEach(space => {

        let newSpaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabsOn);
        
        olElement.appendChild(newSpaceElement);
      });
    });
    
    return categorySpaces;
  } catch (error) {
    console.error('Error updating collaboration spaces card:', error);
    showAlert('Failed to update spaces. Please try again.', 'danger');
    throw error;
  }
}

function createSpaceElement(space, collaborationAllocation = "Allocation Ratio", numMeetingRoomsOn = 0, numOpenCollabsOn = 0) {
  let li = document.createElement('li');
  li.className = 'list-group-item justify-content-between align-items-start';
  li.id = `space-${space._id}`;

  li.setAttribute("data-category", `${space.category.replace(/\s+/g, '-')}`)

  if (space.subcategory.length > 0) {  
    li.setAttribute("data-subcategory", `${space.subcategory.replace(/\s+/g, '-')}`)  
  } else {
    li.setAttribute("data-subcategory", `noSubcategory`)  
  }
  
  li.innerHTML = `
      <div class="row d-flex">
        <div class="col-9">
          <div class="row">
            <div class="col-12">
              <p id="pointNineRem" class="mb-0"><span class="h6 fw-bold">${space.name}</span> ${space.size.size.toLocaleString("en-US")} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"} ${space.seats && space.seats > 0 ? `| ${space.seats} seats` : ''}</p>
              ${space.style && space.size.dimension ? `
                <div class="additional-info mt-0 mb-1">
                  <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
                  <span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>
                </div>
              ` : space.style ? `
                <div class="additional-info mt-0 mb-1">
                  <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
                </div>
              ` : space.size.dimension ? `
                <div class="additional-info mt-0 mb-1">
                  <span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>
                </div>
              ` : ''}
              ${space.category === "Collaboration" && collaborationAllocation === "Target Collaboration Ratio" ? 
                `<span class="allocationDescription">${space.collabCompositionDescription}</span>`
              : planningMethodology === "Advanced" && space.allocationMethod === "Advanced" ?
                `<span class="allocationDescription">${space.workpointDescription}</span>`
              : space.usePrimary ? 
                `<span class="allocationDescription">${space.primaryAllocationDescription}</span>` 
                : 
                `<span class="allocationDescription">${space.alternativeAllocationDescription}</span>`
              }
            </div>  

            <div class="col-12">
              <!-- Additional Info (hidden initially) -->
              <div class="additional-info">
                ${space.category !== "Collaboration" || collaborationAllocation === "Allocation Ratio" ? `
                  <div class="row ${planningMethodology === "Advanced" && space.allocationMethod === "Advanced" ? "d-none" : ""}">
                    ${space.usePrimary ? 
                      space.alternativeAllocation && space.alternativeAllocation.x > 0 && space.alternativeAllocation.y > 0 && space.alternativeAllocation.allocationUnit.length > 0 ? `
                        <hr class="mt-1 mb-0">
                        <p id="pointNineRem" class="text-secondary">Or: <span class="otherAllocationDescription">${space.alternativeAllocationDescription}</span> <i class="fa-solid fa-shuffle toggleAllocation" data-bs-toggle="tooltip" data-bs-title="Switch to this allocation" data-space-id="${space._id}"></i></p>
                      ` : '' 
                    : 
                      space.primaryAllocation && space.primaryAllocation.x > 0 && space.primaryAllocation.y > 0 && space.primaryAllocation.allocationUnit.length > 0 ? `
                        <hr class="mt-1 mb-0">
                        <p id="pointNineRem" class="text-secondary">Or: <span class="otherAllocationDescription">${space.primaryAllocationDescription}</span> <i class="fa-solid fa-shuffle toggleAllocation" data-bs-toggle="tooltip" data-bs-title="Switch to this allocation" data-space-id="${space._id}"></i></p>
                      ` : ''
                    }
                  </div>
                ` : ''}
                
                <a data-bs-toggle="tooltip" title="View Space Details" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space._id}" style="text-decoration: none" class="badge text-bg-secondary">View</a>
                
                ${!(space.category === "Collaboration") || !((space.openEnclosed === "Enclosed" && space.onByDefault === true && numMeetingRoomsOn === 1) || (space.openEnclosed === "Open" && space.onByDefault === true && numOpenCollabsOn === 1)) ? `
                  <span class="badge btn text-bg-danger removeSpace" data-space-id="${space._id}" data-bs-toggle="tooltip" title="Turn off space">Remove</span>
                ` : ''}
              </div>
            </div>

          </div>  
        </div>  
        <div class="col-3">
          <div class="row align-items-center">
            <div class="col-12 badge-container">
              <i style="color: #4A90E2" class="fa-solid fa-circle-minus icon-left decrement" data-space-id="${space._id}" data-bs-toggle="tooltip" title="Reduce quantity by 1" data-bs-placement="left"></i>
              <span class="badge bg-primary rounded-pill qty-badge" ${Math.abs(space.qty.escalations) > 0 ? 'data-bs-toggle="tooltip"' : ''} title="${space.qty.initialQty} ${space.qty.escalations > 0 ? ' + ' : ' '}${space.qty.escalations} = ${space.finalQty}" data-bs-placement="bottom">Qty: ${space.finalQty}</span>
              <i style="color: #4A90E2" class="fa-solid fa-circle-plus icon-right increment" data-space-id="${space._id}" data-bs-toggle="tooltip" title="Increase quantity by 1" data-bs-placement="right"></i>
            </div>
            <div class="col-12 ">
              <span 
              class="badge bg-secondary rounded-pill rsf-badge"
              data-bs-toggle="tooltip" 
              title="${space.usableArea.toLocaleString("en-us")} ${space.size.unitOfMeasurement === "Square Feet" ? "USF" : "USqM"} | ${space.netArea.toLocaleString("en-us")} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"}" 
              data-bs-placement="right">${space.rentableArea.toLocaleString("en-us")} ${space.size.unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"}
              </span>
            </div>
          </div>
        </div>
      </div>
  `
  
  // Attach decrement button event listener
  const decrementButton = li.querySelector('.decrement');
  if (decrementButton) {
      decrementButton.addEventListener('click', function() {
          const spaceId = this.getAttribute('data-space-id');
          addToBatch(spaceId, -1); // Use batched function instead
      });
  }

  // Attach increment button event listener
  const incrementButton = li.querySelector('.increment');
  if (incrementButton) {
      incrementButton.addEventListener('click', function() {
          const spaceId = this.getAttribute('data-space-id');
          addToBatch(spaceId, 1); // Use batched function instead
      });
  }

  // Attach toggle button event listener
  const toggleButton = li.querySelector('.toggleAllocation');
  if (toggleButton) {
      toggleButton.addEventListener('click', function() {
          const spaceId = this.getAttribute('data-space-id');
          showAlert('Updating allocation...', 'primary', true);
          togglePrimaryUse(spaceId);
      });
  }

  // Attach remove space event listener
  const removeSpaceButton = li.querySelector('.removeSpace');
  if (removeSpaceButton) {
    removeSpaceButton.addEventListener('click', function() {
          const spaceId = this.getAttribute('data-space-id');
          addToggleToBatch(spaceId); // Use batched function instead
      });
  }

  return li;
}

function createTurnedOffSpaceElement(space) {
  const newTurnedOffSpace = document.createElement('li');
  newTurnedOffSpace.classList = "list-group-item"
  newTurnedOffSpace.id = `space-${space.id}`;
  newTurnedOffSpace.innerHTML = `
    
      <div class="row">
        <div class="col-10 mx-0">
          <a class="h6 fw-bold" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space.id}">${space.name}</a>
          <span>${space.size && space.size.size ? space.size.size.toLocaleString("en-US") : "N/A"} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"} ${space.seats && space.seats > 0 ? "| " + space.seats + " seats" : ''}</span>
          <div class="mt-0 mb-1">
            ${space.subcategory ? `
              <span class="badge text-bg-light">${space.subcategory.length > 0 ? space.subcategory : ''}</span>
            ` : ''}
            ${space.style ? `
              <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
            ` : ''}
            ${space.size.dimension ? `
              <span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>  
            ` : ''}
          </div>
        </div>
        <div class="col-2 d-flex justify-content-end align-items-center">
          <i class="fa-solid fa-circle-plus removeSpace" data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title="Add space to scenario" data-space-id="${space.id}"></i>
        </div>
      </div>
    
  `;             

  const removeSpace = newTurnedOffSpace.querySelector('.removeSpace');
  if (removeSpace) {
    console.log("Adding event listener to test")
    // removeSpace.addEventListener('click', function() {
    //   toggleOnByDefault(space.id);
    // });
    removeSpace.addEventListener('click', function() {
      addToggleToBatch(space.id);
    });
  }

  return newTurnedOffSpace;
}

// function addSpaceEventListeners(newSpaceElement) {
//   // console.log("Adding event listeners to new space element...");
//   // Add decrement button listener
//   const decrementButton = newSpaceElement.querySelector('.decrement');
//   if (decrementButton) {
//     decrementButton.addEventListener('click', function() {
//       const spaceId = this.getAttribute('data-space-id');
//       showAlert('Updating quantity...', 'primary', true);
//       updateEscalations(projectId, scenarioId, spaceId, -1);
//     });
//   }

//   // Add increment button listener
//   const incrementButton = newSpaceElement.querySelector('.increment');
//   if (incrementButton) {
//     incrementButton.addEventListener('click', function() {
//       const spaceId = this.getAttribute('data-space-id');
//       showAlert('Updating quantity...', 'primary', true);
//       updateEscalations(projectId, scenarioId, spaceId, 1);
//     });
//   }

//   // Add toggle allocation button listener
//   const toggleButton = newSpaceElement.querySelector('.toggleAllocation');
//   if (toggleButton) {
//     toggleButton.addEventListener('click', function() {
//       const spaceId = this.getAttribute('data-space-id');
//       showAlert('Updating allocation...', 'primary', true);
//       togglePrimaryUse(spaceId);
//     });
//   }

//   // Add remove space button listener
//   const removeSpace = newSpaceElement.querySelector('.removeSpace');
//   if (removeSpace) {
//     removeSpace.addEventListener('click', function() {
//       const spaceId = this.getAttribute('data-space-id');
//       showAlert('Updating space...', 'primary', true);
//       toggleOnByDefault(spaceId);
//     });
//   }
// }

function updateCompositionWarnings(data) {
  const warningMeetingRoomComps = document.getElementById('warningMeetingRoomComps')
  const warningMeetingRoomCompTotal = document.getElementById('warningMeetingRoomCompTotal')
  
  const warningOpenCollabComps = document.getElementById('warningOpenCollabComps')
  const warningMeetingOpenCollabTotal = document.getElementById('warningOpenCollabCompTotal')
  
  const warningActionNeeded = document.getElementById("warningActionNeeded")

  const missingInfoBadge = document.querySelector('.missingCollabInfo')

  if (data.collaborationAllocation === "Allocation Ratio") {
    warningMeetingRoomComps.classList.add('d-none');
    warningOpenCollabComps.classList.add('d-none');
    warningMeetingRoomCompTotal.classList.add('d-none');
    warningMeetingOpenCollabTotal.classList.add('d-none');
    warningActionNeeded.classList.add('d-none');
    missingInfoBadge.classList.add('d-none');
  } else {
    let somethingisWrong = false;

    let meetingRoomCompTotal = 0;
    let openCollabCompTotal = 0;
  
    // Collab Stuff
    //// Meeting Rooms 
    let allMeetingHasComposition = true;
    data.meetingRooms.forEach((meetingRoom, index) => {
      meetingRoomCompTotal += meetingRoom.composition
      const explainerElement = document.getElementById(`meetingRoomExplainer${index}`);
      const qtyElement = document.getElementById(`meetingRoomQty${index}`);
      if (meetingRoom.composition != null && meetingRoom.composition > 0) {
        if (explainerElement && qtyElement) {
          explainerElement.textContent = `${meetingRoom.composition}% of meeting room seats will be a ${meetingRoom.fullName}`;
          qtyElement.textContent = `${Math.max(1, meetingRoom.qty.initialQty)} room${meetingRoom.qty.initialQty === 1 ? '' : 's'} ${(meetingRoom.qty.escalations && meetingRoom.qty.escalations > 0) ? '+ '+meetingRoom.qty.escalations+' escalation' : ''}`;
        }
      } else {
        allMeetingHasComposition = false;
      }
    });

    if (meetingRoomCompTotal != 100) {
      somethingisWrong = true;
      console.log("Meeting Room Comp Total: ", meetingRoomCompTotal)
      // If the total composition does not add up to 100%, show the warning and update its message
      warningMeetingRoomCompTotal.classList.remove('d-none');
      warningMeetingRoomCompTotal.textContent = `Composition of meeting rooms does not add up to 100%. Currently: ${meetingRoomCompTotal}%`;
    } else {
      // If the total composition equals 100%, hide the warning
      warningMeetingRoomCompTotal.classList.add('d-none');
    }
    
    
    if (allMeetingHasComposition === false) {
      console.log("Not all meeting rooms have composition set.")
      somethingisWrong = true;
      warningMeetingRoomComps.classList.remove('d-none');
    } else {
      warningMeetingRoomComps.classList.add('d-none');
    }
  
    //// Open Collaboration
    let allOpenHasComposition = true;
    data.openCollab.forEach((openCollab, index) => {
      openCollabCompTotal += openCollab.composition
      const explainerElement = document.getElementById(`openCollabExplainer${index}`);
      const qtyElement = document.getElementById(`openCollabQty${index}`);
      if (openCollab.composition != null && openCollab.composition > 0) {
        if (explainerElement && qtyElement) {
          explainerElement.textContent = `${openCollab.composition}% of open collaboration seats will be a ${openCollab.fullName}`;
          qtyElement.textContent = `${Math.max(1, openCollab.qty.initialQty)} room${openCollab.qty.initialQty === 1 ? '' : 's'} ${(openCollab.qty.escalations && openCollab.qty.escalations > 0) ? '+ '+openCollab.qty.escalations+' escalation' : ''}`;
        } 
      } else {
        allOpenHasComposition = false;
      }
    });
    
    if (openCollabCompTotal != 100) {
      console.log("Open Collab Comp Total: ", openCollabCompTotal)
      somethingisWrong = true;
      // If the total composition does not add up to 100%, show the warning and update its message
      warningMeetingOpenCollabTotal.classList.remove('d-none');
      warningMeetingOpenCollabTotal.textContent = `Composition of open collaboration does not add up to 100%. Currently: ${openCollabCompTotal}%`;
    } else {
      // If the total composition equals 100%, hide the warning
      warningMeetingOpenCollabTotal.classList.add('d-none');
    }
  
    if (allOpenHasComposition === false) {
      console.log("Not all open collaboration spaces have composition set.")
      somethingisWrong = true;
      warningOpenCollabComps.classList.remove('d-none');
    } else {
      warningOpenCollabComps.classList.add('d-none');
    }
  
    console.log("Meeting Room Comp Total: ", meetingRoomCompTotal)
    console.log("Open Collab Comp Total: ", openCollabCompTotal)
    
    // Remove "Missing Composition" buttons for meetingRooms with composition
    data.meetingRooms.forEach((meetingRoom) => {
      if (meetingRoom.composition != null && meetingRoom.composition > 0) { // Check if the meetingRoom has a composition
        const missingCompBtn = document.getElementById(`missingCompWarning-${meetingRoom._id}`);
        if (missingCompBtn) missingCompBtn.remove(); // Remove the button if it exists
      }
    });
  
    // Remove "Missing Composition" buttons for openCollab spaces with composition
    data.openCollab.forEach((openCollab) => {
      if (openCollab.composition != null && openCollab.composition > 0 ) { // Check if the openCollab space has a composition
        const missingCompBtn = document.getElementById(`missingCompWarning-${openCollab._id}`);
        if (missingCompBtn) missingCompBtn.remove(); // Remove the button if it exists
      }
    });

    if (somethingisWrong === true) {
      warningActionNeeded.classList.remove('d-none');
      missingInfoBadge.classList.remove('d-none');
    } else {
      warningActionNeeded.classList.add('d-none');
      missingInfoBadge.classList.add('d-none');
    }
    
    // Re-Call ToolTips
    const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
    const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
  }
}

// Batched Toggle On By Default
// Batching configuration for toggles
const TOGGLE_BATCH_DELAY = 1200; // 800ms delay before sending batch
let toggleBatchTimeout = null;
let pendingToggles = new Set(); // Set of spaceIds to toggle

// Add space toggle to pending batch
function addToggleToBatch(spaceId) {
  // If already pending, remove it (cancel the toggle)
  if (pendingToggles.has(spaceId)) {
    pendingToggles.delete(spaceId);
  } else {
    pendingToggles.add(spaceId);
  }
  
  // Update UI immediately for responsive feel
  updateToggleUIImmediate(spaceId);
  
  // Reset timeout
  if (toggleBatchTimeout) {
    clearTimeout(toggleBatchTimeout);
  }
  
  // Set new timeout to send batch
  toggleBatchTimeout = setTimeout(() => {
    if (pendingToggles.size > 0) {
      sendBatchedToggles();
    }
  }, TOGGLE_BATCH_DELAY);
}

// Update UI immediately when toggle is clicked
function updateToggleUIImmediate(spaceId) {
  const spaceElement = document.getElementById(`space-${spaceId}`);
  if (spaceElement) {
    // Add a visual indicator that this space is pending toggle
    if (pendingToggles.has(spaceId)) {
      spaceElement.classList.add('pending-toggle');
      spaceElement.style.opacity = '0.6';
    } else {
      spaceElement.classList.remove('pending-toggle');
      spaceElement.style.opacity = '1';
    }
  }
}

// Send batched toggles to server
// Send batched toggles to server - FIXED VERSION
async function sendBatchedToggles() {
  if (!beginOperation()) {
    // Retry after a short delay if operation is in progress
    setTimeout(() => sendBatchedToggles(), 100);
    return;
  }
  
  // Convert Set to array
  const spaceIds = Array.from(pendingToggles);
  
  // Clear pending toggles
  const sentToggles = new Set(pendingToggles);
  pendingToggles.clear();
  toggleBatchTimeout = null;
  
  console.log('Sending batched toggles:', spaceIds);
  showAlert('Updating spaces...', 'primary', true);
  
  try {
    // Send to bulk toggle endpoint
    const url = `/api/projects/${projectId}/scenarios/${scenarioId}/spaces/toggleBulk`;
    
    const toggleResponse = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ spaceIds }),
    });
    
    if (!toggleResponse.ok) {
      throw new Error('Network response was not ok');
    }
    
    const toggleData = await toggleResponse.json();
    console.log('Bulk toggle response:', toggleData);
    
    // Get updated headcount data
    console.log("Hit headcount get");
    const headcountResponse = await fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/headcount`, {
      method: 'GET',
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      }
    });
    
    if (!headcountResponse.ok) {
      throw new Error('Network response was not ok');
    }
    
    const headcountData = await headcountResponse.json();
    console.log("Headcount data received", headcountData);
    
    const collaborationAllocation = headcountData.collaborationAllocation;

    if (collaborationAllocation === "Target Collaboration Ratio") {
      // Recreate Tables
      updateMeetingRoomsTable(headcountData.meetingRooms, headcountData.meetingRoomTarget);
      updateOpenCollabTable(headcountData.openCollab, headcountData.openCollabTarget);

      // Update Target Seat Counts
      updateCollabSeatTargets(headcountData.meetingRoomSeatsTarget, headcountData.openCollabSeatsTarget);

      // Add the event listeners back to new table
      updateInputEventListeners();
    }

    updateCompositionWarnings(headcountData);
    
    // Process each toggled space
    const spacePromises = spaceIds.map(spaceId => 
      fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/categorySpaces/${spaceId}`, {
        method: 'GET',
        headers: {
          'X-Requested-With': 'XMLHttpRequest'
        }
      })
    );
    
    const spaceResponses = await Promise.all(spacePromises);
    const categorySpacesArray = await Promise.all(
      spaceResponses.map(response => response.json())
    );
    
    // Track if any collaboration spaces were toggled for alert
    let collaborationToggled = false;
    
    // FIXED: Group spaces by category AND track which categories need complete rebuilds
    const categoriesThatNeedRebuild = new Set();
    const categoriesThatNeedTurnedOffHandling = new Set();
    const spacesByCategory = {};
    
    categorySpacesArray.forEach(categorySpaces => {
      const category = categorySpaces.category;
      const space = categorySpaces.space;
      
      if (!spacesByCategory[category]) {
        spacesByCategory[category] = [];
      }
      spacesByCategory[category].push(categorySpaces);
      
      // If space is being turned on and allOff was true, entire category needs rebuild
      if (space.onByDefault === true) {
        categoriesThatNeedRebuild.add(category);
      }
      
      // If space is being turned off and allOff becomes true, category needs turned off handling  
      if (space.onByDefault === false && categorySpaces.allOff === true) {
        categoriesThatNeedTurnedOffHandling.add(category);
      }
    });
    
    // FIXED: First, remove individual spaces from turned-off sections for spaces being turned on
    categorySpacesArray.forEach(categorySpaces => {
      const space = categorySpaces.space;
      
      if (space.onByDefault === true) {
        // Remove this space from turned-off section if it exists
        const turnedOffSpaceElement = document.getElementById(`space-${space._id}`);
        if (turnedOffSpaceElement && turnedOffSpaceElement.closest('#turnedOffSpaces-' + space.category.replace(/\s+/g, '-'))) {
          console.log("Removing space from turned off section:", space.name);
          turnedOffSpaceElement.remove();
        }
        
        // Also remove from category-level turned off accordion if it exists there
        const categoryTurnedOffSpaceElement = document.querySelector(`#turned-off-list-group-${space.category.replace(/\s+/g, '-')} #space-${space._id}`);
        if (categoryTurnedOffSpaceElement) {
          console.log("Removing space from category turned off accordion:", space.name);
          categoryTurnedOffSpaceElement.remove();
        }
      }
    });
    
    // FIXED: Process categories that need complete rebuild (spaces being turned on)
    categoriesThatNeedRebuild.forEach(category => {
      const categoryData = spacesByCategory[category][0]; // Get category data
      
      // Remove turned off accordion for this category if it exists
      const turnedOffAccordion = document.getElementById(`turnedOffAccordion-${category.replace(/\s+/g, '-')}`);
      if (turnedOffAccordion) {
        turnedOffAccordion.remove();
      }
      
      // Check if category card already exists
      let cardElement = document.getElementById(`card-${category.replace(/\s+/g, '-')}`);
      
      if (!cardElement) {
        // Create new category card
        createNewCategoryCard(categoryData);
      } else {
        // Rebuild existing category with all current spaces
        rebuildExistingCategory(categoryData);
      }
    });
    
    // FIXED: Process categories that are being completely turned off
    categoriesThatNeedTurnedOffHandling.forEach(category => {
      const categoryData = spacesByCategory[category][0];
      
      // Only create turned off section if it doesn't already exist
      const existingTurnedOffAccordion = document.getElementById(`turnedOffAccordion-${category.replace(/\s+/g, '-')}`);
      if (!existingTurnedOffAccordion) {
        handleCategoryCompletelyTurnedOff(categoryData);
      }
    });
    
    // Handle individual space removals (not complete category turnoffs)
    categorySpacesArray.forEach(categorySpaces => {
      const space = categorySpaces.space;
      const category = space.category;
      
      if (space.onByDefault === false && !categoriesThatNeedTurnedOffHandling.has(category)) {
        // Individual space being turned off, not entire category
        handleIndividualSpaceRemovedFromScenario(space);
      }
    });
    
    // Update category totals for all affected categories
    Object.entries(spacesByCategory).forEach(([category, categorySpacesArray]) => {
      const categoryData = categorySpacesArray[0];
      let categoryTotalId = `categoryTotal-${category.replace(/\s+/g, '-')}`;
      let categoryTotalElement = document.getElementById(categoryTotalId);
      if (categoryTotalElement) {
        categoryTotalElement.innerText = categoryData.categoryTotal.toLocaleString("en-us");
      }
      
      // Check for collaboration spaces and specialty modals
      categorySpacesArray.forEach(categorySpaces => {
        const space = categorySpaces.space;
        if (space.category === 'Collaboration' && categorySpaces.collaborationAllocation === "Target Collaboration Ratio") {
          collaborationToggled = true;
        }
        
        // Handle specialty modal if needed
        if (space.onByDefault === true && 
            ((space.usePrimary === true && space.primaryAllocation.allocationUnit === "specific departments") || 
             (space.usePrimary === false && space.alternativeAllocation.allocationUnit === "specific departments"))) {
          const spaceInfo = {
            id: space._id,
            name: space.name,
            description: space.specialtySpaceDescription 
          };
          refillSpecialtyModal(spaceInfo);
          myModal.show();
        }
      });
    });
    
    // Apply color cycling
    letThereBeColor();
    
    // Show appropriate alert and handle collaboration tab
    if (collaborationToggled) {
      const tabs = document.querySelectorAll('.nav-link');
      console.log("Should display collaborative");
      tabs.forEach(tab => {
        if (tab.getAttribute('href') === "#collaborative") {
          console.log("Found it");
          new bootstrap.Tab(tab).show();
          showAlert("Important: Make sure to update your composition of collaboration space.", "warning");
        }
      });
    } else {
      showAlert(`${spaceIds.length} space${spaceIds.length === 1 ? '' : 's'} updated successfully`, 'success');
    }
    
  } catch (error) {
    console.error('Error with batched toggles:', error);
    
    // Revert UI changes on error
    sentToggles.forEach(spaceId => {
      const spaceElement = document.getElementById(`space-${spaceId}`);
      if (spaceElement) {
        spaceElement.classList.remove('pending-toggle');
        spaceElement.style.opacity = '1';
      }
    });
    
    showAlert('Error updating spaces', 'danger');
  } finally {
    endOperation();
  }
}

// FIXED: New helper function to create a completely new category card
function createNewCategoryCard(categorySpaces) {
  console.log("Creating new category card for:", categorySpaces.category);
  
  let newCategoryCard = document.createElement('div');
  newCategoryCard.className = 'col-xl-4 col-lg-6 col-12';
  newCategoryCard.id = `parentCategoryCard-${categorySpaces.category.replace(/\s+/g, '-')}`;
  newCategoryCard.innerHTML = `
    <div class="card mb-4 categoryCard" spaceCategory="${categorySpaces.category.replace(/\s+/g, '-')}"  id="card-${categorySpaces.category.replace(/\s+/g, '-')}">
      <div class="card-header color-cycle-header">
        <div class="row">
          <div class="col-10 categoryCardHeader" >
            <span class="h4 m-0 p-0 ">${categorySpaces.category}</span> <span id="categoryTotal-${categorySpaces.category.replace(/\s+/g, '-')}">${categorySpaces.categoryTotal.toLocaleString("en-us")}</span> ${unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"}
          </div>
          <div class="col-2 d-flex justify-content-end align-items-center">
            <button class="btn btn-light btn-sm customizeColor" type="button" spaceCategory="${categorySpaces.category.replace(/\s+/g, '-')}" categoryColor="none" >
                <i style="color: darkgrey;" class="fa-solid fa-palette"></i>
            </button>
          </div>
        </div>
      </div>  
      <ol class="list-group" id="list-group-${categorySpaces.category.replace(/\s+/g, '-')}" style="overflow-y: auto; min-height: 350px; max-height: 350px">
      </ol>
      <a 
      data-bs-toggle="collapse"
      href="#collapse-${categorySpaces.category.replace(/\s+/g, '-')}" 
      role="button" 
      aria-expanded="false" 
      data-category-id="${categorySpaces.category.replace(/\s+/g, '-')}"
      class="card-footer custom-link color-cycle-footer text-center text-body-secondary show-off-spaces-link">
      <span class="categoryCardFooter">Show turned off spaces</span> 
      </a>
      <div class="collapse" id="collapse-${categorySpaces.category.replace(/\s+/g, '-')}">
          <ol class="list-group" id="turnedOffSpaces-${categorySpaces.category.replace(/\s+/g, '-')}" style="overflow-y: auto; min-height: 200px; max-height: 200px">
          </ol>
      </div>
    </div>
  `;

  categoryRow.appendChild(newCategoryCard);
  
  // Populate the new category with all active spaces
  populateCategoryWithSpaces(categorySpaces);
  
  // Add turned off spaces
  const turnedOffSpaceCollapse = document.getElementById(`turnedOffSpaces-${categorySpaces.category.replace(/\s+/g, '-')}`);
  if (categorySpaces.turnedOffSpaces && categorySpaces.turnedOffSpaces.length > 0) {
    categorySpaces.turnedOffSpaces.forEach(space => {
      const newTurnedOffSpace = createTurnedOffSpaceElement(space);
      turnedOffSpaceCollapse.appendChild(newTurnedOffSpace);
    });
  }
  
  // Ensure turned off categories section is at the bottom
  turnedOffCategories.remove();
  categoryRow.appendChild(turnedOffCategories);
}

// FIXED: New helper function to rebuild existing category with all current spaces
function rebuildExistingCategory(categorySpaces) {
  console.log("Rebuilding existing category:", categorySpaces.category);
  
  let olId = `list-group-${categorySpaces.category.replace(/\s+/g, '-')}`;
  let olElement = document.getElementById(olId);
  
  if (olElement) {
    olElement.remove();
  }
  
  let cardElement = document.getElementById(`card-${categorySpaces.category.replace(/\s+/g, '-')}`);
  
  let newOlElement = document.createElement('ol');
  newOlElement.className = 'list-group';
  newOlElement.id = olId;
  newOlElement.style.overflowY = 'auto';
  newOlElement.style.minHeight = '350px';
  newOlElement.style.maxHeight = '350px';

  // Add the new ol element
  cardElement.insertBefore(newOlElement, cardElement.firstElementChild.nextElementSibling);
  
  // Populate with all active spaces
  populateCategoryWithSpaces(categorySpaces);
}

// FIXED: New helper function to populate category with all active spaces
function populateCategoryWithSpaces(categorySpaces) {
  const spaces = categorySpaces.spaces;
  let olElement = document.getElementById(`list-group-${categorySpaces.category.replace(/\s+/g, '-')}`);
  
  // Add spaces without subcategory
  if (spaces.noSubcategory && spaces.noSubcategory.length) {
    spaces.noSubcategory.forEach(space => {
      let spaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabsOn);
      olElement.appendChild(spaceElement);
    });
  }

  // Add spaces with subcategories
  let hasSubcategories = Object.keys(spaces).some(key => key !== 'noSubcategory');

  if (hasSubcategories) {
    Object.entries(spaces).forEach(([subcategory, spaceList]) => {
      if (subcategory.length > 0 && subcategory !== "noSubcategory") {
        // Create subcategory header
        let subcategoryListItem = document.createElement('li');
        subcategoryListItem.className = 'subcategory-header';
        let subcategoryHeader = document.createElement('h5');
        subcategoryHeader.className = 'ms-3 mt-3';
        subcategoryHeader.innerText = subcategory;
        subcategoryListItem.appendChild(subcategoryHeader);
        olElement.appendChild(subcategoryListItem);
      }
      spaceList.forEach(space => {
        if (space.subcategory.length > 0) {
          let spaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabsOn);
          olElement.appendChild(spaceElement);
        }
      });
    });
  }
}

// FIXED: New helper function to handle category being completely turned off
function handleCategoryCompletelyTurnedOff(categorySpaces) {
  console.log("Handling category completely turned off:", categorySpaces.category);
  
  const parentCategoryCard = document.getElementById(`parentCategoryCard-${categorySpaces.category.replace(/\s+/g, '-')}`);
  if (parentCategoryCard) {
    parentCategoryCard.remove();
  }
  
  // Make sure the turned off categories card is visible
  turnedOffCategories.classList.remove('d-none');
  const categoryAccordion = document.getElementById('categoryAccordion');

  // Create the accordion item for the new turned off category
  const newAccordionItem = document.createElement('div');
  newAccordionItem.classList = 'accordion-item';
  newAccordionItem.id = `turnedOffAccordion-${categorySpaces.category.replace(/\s+/g, '-')}`;
  newAccordionItem.innerHTML = `
    <h2 class="accordion-header">
        <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#flush-collapse-${categorySpaces.category.replace(/\s+/g, '-')}" aria-expanded="false" aria-controls="flush-collapse-${categorySpaces.category.replace(/\s+/g, '-')}">
          ${categorySpaces.category}
        </button>
    </h2>
    <div id="flush-collapse-${categorySpaces.category.replace(/\s+/g, '-')}" class="accordion-collapse collapse" data-bs-parent="#accordionFlushExample">
        <div class="accordion-body p-0">
          <ol class="list-group" style="overflow-y: auto; min-height: 200px; max-height: 335px" id="turned-off-list-group-${categorySpaces.category.replace(/\s+/g, '-')}">
          </ol>
        </div>
    </div>
  `;
  
  categoryAccordion.appendChild(newAccordionItem);

  const accordionItem = document.getElementById(`turned-off-list-group-${categorySpaces.category.replace(/\s+/g, '-')}`);

  if (categorySpaces.turnedOffSpaces && categorySpaces.turnedOffSpaces.length > 0) {
    categorySpaces.turnedOffSpaces.forEach(space => {
      const turnedOffSpace = createTurnedOffSpaceElement(space);
      accordionItem.appendChild(turnedOffSpace);
    });
  }
}

// FIXED: New helper function to handle individual space removal (not entire category)
function handleIndividualSpaceRemovedFromScenario(space) {
  console.log("Handling individual space removal:", space.name);
  
  // Remove the space element from the active list
  const spaceElementId = `space-${space._id}`;
  let spaceElement = document.getElementById(spaceElementId);

  if (spaceElement) {
    spaceElement.parentNode.removeChild(spaceElement);
  }

  // Add to turned off section
  let newSpaceElement = createTurnedOffSpaceElement(space);
  let turnedOffSpacesList = document.getElementById(`turnedOffSpaces-${space.category.replace(/\s+/g, '-')}`);
  if (turnedOffSpacesList) {
    turnedOffSpacesList.appendChild(newSpaceElement);
  }
}

// New helper function to handle category rebuilding
// function handleCategoryRebuild(categorySpaces) {
//   const space = categorySpaces.space;
//   const spaces = categorySpaces.spaces;
  
//   // Find the list group for said category
//   let olId = `list-group-${space.category.replace(/\s+/g, '-')}`;
//   let olElement = document.getElementById(olId);
//   let cardId = `card-${space.category.replace(/\s+/g, '-')}`;
//   let cardElement = document.getElementById(cardId);

//   if (cardElement) {
//     // Category card exists, rebuild the space list
//     if (olElement) {
//       olElement.remove();
//     }

//     let newOlElement = document.createElement('ol');
//     newOlElement.className = 'list-group';
//     newOlElement.id = olId;
//     newOlElement.style.overflowY = 'auto';
//     newOlElement.style.minHeight = '350px';
//     newOlElement.style.maxHeight = '350px';

//     // Add spaces without subcategory
//     if (spaces.noSubcategory && spaces.noSubcategory.length) {
//       spaces.noSubcategory.forEach(space => {
//         let spaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabsOn);
//         newOlElement.appendChild(spaceElement);
//       });
//     }

//     // Add spaces with subcategories
//     let hasSubcategories = Object.keys(spaces).some(key => key !== 'noSubcategory');

//     if (hasSubcategories) {
//       Object.entries(spaces).forEach(([subcategory, spaceList]) => {
//         if (subcategory.length > 0 && subcategory !== "noSubcategory") {
//           // Create subcategory header
//           let subcategoryListItem = document.createElement('li');
//           subcategoryListItem.className = 'subcategory-header';
//           let subcategoryHeader = document.createElement('h5');
//           subcategoryHeader.className = 'ms-3 mt-3';
//           subcategoryHeader.innerText = subcategory;
//           subcategoryListItem.appendChild(subcategoryHeader);
//           newOlElement.appendChild(subcategoryListItem);
//         }
//         spaceList.forEach(space => {
//           if (space.subcategory.length > 0) {
//             let spaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabsOn);
//             newOlElement.appendChild(spaceElement);
//           }
//         });
//       });
//     }

//     // Add the new ol in replacement of the old
//     cardElement.insertBefore(newOlElement, cardElement.firstElementChild.nextElementSibling);
//   } else {
//     // Need to create category card - use the existing handleSpaceAddedToScenario logic
//     handleSpaceAddedToScenario(space, spaces, categorySpaces);
//   }
// }

// Helper function to handle space being added to scenario
function handleSpaceAddedToScenario(space, spaces, categorySpaces) {
  // Remove space from turned off spaces
  const spaceListGroupItemId = `space-${space._id}`;
  const spaceElementToRemove = document.getElementById(spaceListGroupItemId);
  if (spaceElementToRemove) {
    console.log("Found space to remove from turned off spaces: ", spaceElementToRemove);
    spaceElementToRemove.remove();
  }
  
  // Find the list group for said category
  let olId = `list-group-${space.category.replace(/\s+/g, '-')}`;
  let olElement = document.getElementById(olId);
  let cardId = `card-${space.category.replace(/\s+/g, '-')}`;
  let cardElement = document.getElementById(cardId);

  if (cardElement) {
    // Category card exists, rebuild the space list
    if (olElement) {
      olElement.remove();
    }

    let newOlElement = document.createElement('ol');
    newOlElement.className = 'list-group';
    newOlElement.id = olId;
    newOlElement.style.overflowY = 'auto';
    newOlElement.style.minHeight = '350px';
    newOlElement.style.maxHeight = '350px';

    // Add spaces without subcategory
    if (spaces.noSubcategory && spaces.noSubcategory.length) {
      spaces.noSubcategory.forEach(space => {
        let spaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabsOn);
        newOlElement.appendChild(spaceElement);
      });
    }

    // Add spaces with subcategories
    let hasSubcategories = Object.keys(spaces).some(key => key !== 'noSubcategory');

    if (hasSubcategories) {
      Object.entries(spaces).forEach(([subcategory, spaceList]) => {
        if (subcategory.length > 0 && subcategory !== "noSubcategory") {
          // Create subcategory header
          let subcategoryListItem = document.createElement('li');
          subcategoryListItem.className = 'subcategory-header';
          let subcategoryHeader = document.createElement('h5');
          subcategoryHeader.className = 'ms-3 mt-3';
          subcategoryHeader.innerText = subcategory;
          subcategoryListItem.appendChild(subcategoryHeader);
          newOlElement.appendChild(subcategoryListItem);
        }
        spaceList.forEach(space => {
          if (space.subcategory.length > 0) {
            let spaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabsOn);
            newOlElement.appendChild(spaceElement);
          }
        });
      });
    }

    // Add the new ol in replacement of the old
    cardElement.insertBefore(newOlElement, cardElement.firstElementChild.nextElementSibling);
  } else {
    // Need to create category card
    console.log("Need to create a category card");
    
    // Remove accordion section for this category from turnedOffSpaces
    const turnedOffAccordion = document.getElementById(`turnedOffAccordion-${categorySpaces.category.replace(/\s+/g, '-')}`);
    if (turnedOffAccordion) {
      turnedOffAccordion.remove();
    }

    let newCategoryCard = document.createElement('div');
    newCategoryCard.className = 'col-xl-4 col-lg-6 col-12';
    newCategoryCard.id = `parentCategoryCard-${categorySpaces.category.replace(/\s+/g, '-')}`;
    newCategoryCard.innerHTML = `
      <div class="card mb-4 categoryCard" spaceCategory="${categorySpaces.category.replace(/\s+/g, '-')}"  id="card-${categorySpaces.category.replace(/\s+/g, '-')}">
        <div class="card-header color-cycle-header">
          <div class="row">
            <div class="col-10 categoryCardHeader" >
              <span class="h4 m-0 p-0 ">${categorySpaces.category}</span> <span id="categoryTotal-${categorySpaces.category.replace(/\s+/g, '-')}">${categorySpaces.categoryTotal.toLocaleString("en-us")}</span> ${unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"}
            </div>
            <div class="col-2 d-flex justify-content-end align-items-center">
              <button class="btn btn-light btn-sm customizeColor" type="button" spaceCategory="${categorySpaces.category.replace(/\s+/g, '-')}" categoryColor="none" >
                  <i style="color: darkgrey;" class="fa-solid fa-palette"></i>
              </button>
            </div>
          </div>
        </div>  
        <ol class="list-group" id="list-group-${categorySpaces.category.replace(/\s+/g, '-')}" style="overflow-y: auto; min-height: 350px; max-height: 350px">
        </ol>
        <a 
        data-bs-toggle="collapse"
        href="#collapse-${categorySpaces.category.replace(/\s+/g, '-')}" 
        role="button" 
        aria-expanded="false" 
        data-category-id="${categorySpaces.category.replace(/\s+/g, '-')}"
        class="card-footer custom-link color-cycle-footer text-center text-body-secondary show-off-spaces-link">
        <span class="categoryCardFooter">Show turned off spaces</span> 
        </a>
        <div class="collapse" id="collapse-${categorySpaces.category.replace(/\s+/g, '-')}">
            <ol class="list-group" id="turnedOffSpaces-${categorySpaces.category.replace(/\s+/g, '-')}" style="overflow-y: auto; min-height: 200px; max-height: 200px">
            </ol>
        </div>
      </div>
    `;

    categoryRow.appendChild(newCategoryCard);

    const turnedOffSpaceCollapse = document.getElementById(`turnedOffSpaces-${categorySpaces.category.replace(/\s+/g, '-')}`);
    
    if (categorySpaces.turnedOffSpaces.length > 0) {
      categorySpaces.turnedOffSpaces.forEach(space => {
        const newTurnedOffSpace = createTurnedOffSpaceElement(space);
        turnedOffSpaceCollapse.appendChild(newTurnedOffSpace);
      });
    }

    let spaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabsOn);
    let olElement = document.getElementById(`list-group-${space.category.replace(/\s+/g, '-')}`);
    olElement.appendChild(spaceElement);
    
    // These make sure the turned off spaces accordion is at the bottom
    turnedOffCategories.remove();
    categoryRow.appendChild(turnedOffCategories);
  }

  // Handle specialty modal if needed
  if ((space.usePrimary === true && space.primaryAllocation.allocationUnit === "specific departments") || 
      (space.usePrimary === false && space.alternativeAllocation.allocationUnit === "specific departments")) {
    const spaceInfo = {
      id: space._id,
      name: space.name,
      description: space.specialtySpaceDescription 
    };
    refillSpecialtyModal(spaceInfo);
    myModal.show();
  }
}

// Helper function to handle space being removed from scenario
function handleSpaceRemovedFromScenario(space, categorySpaces) {
  // If all spaces are turned off, add category to turned off spaces
  if (categorySpaces.allOff === true) {
    const parentCategoryCard = document.getElementById(`parentCategoryCard-${categorySpaces.category.replace(/\s+/g, '-')}`);
    if (parentCategoryCard) {
      parentCategoryCard.remove();
    }
    
    // Make sure the turned off categories card is visible
    turnedOffCategories.classList.remove('d-none');
    const categoryAccordion = document.getElementById('categoryAccordion');

    // Create the accordion item for the new turned off category
    const newAccordionItem = document.createElement('div');
    newAccordionItem.classList = 'accordion-item';
    newAccordionItem.id = `turnedOffAccordion-${categorySpaces.category.replace(/\s+/g, '-')}`;
    newAccordionItem.innerHTML = `
      <h2 class="accordion-header">
          <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#flush-collapse-${categorySpaces.category.replace(/\s+/g, '-')}" aria-expanded="false" aria-controls="flush-collapse-${categorySpaces.category.replace(/\s+/g, '-')}">
            ${categorySpaces.category}
          </button>
      </h2>
      <div id="flush-collapse-${categorySpaces.category.replace(/\s+/g, '-')}" class="accordion-collapse collapse" data-bs-parent="#accordionFlushExample">
          <div class="accordion-body p-0">
            <ol class="list-group" style="overflow-y: auto; min-height: 200px; max-height: 335px" id="turned-off-list-group-${categorySpaces.category.replace(/\s+/g, '-')}">
            </ol>
          </div>
      </div>
    `;
    
    categoryAccordion.appendChild(newAccordionItem);

    const accordionItem = document.getElementById(`turned-off-list-group-${categorySpaces.category.replace(/\s+/g, '-')}`);

    categorySpaces.turnedOffSpaces.forEach(space => {
      const turnedOffSpace = createTurnedOffSpaceElement(space);
      accordionItem.appendChild(turnedOffSpace);
    });
  } else {
    // Just move this space to turned off section
    const spaceElementId = `space-${space._id}`;
    let spaceElement = document.getElementById(spaceElementId);

    if (spaceElement) {
      spaceElement.parentNode.removeChild(spaceElement);
    }

    let newSpaceElement = createTurnedOffSpaceElement(space);
    let turnedOffSpacesList = document.getElementById(`turnedOffSpaces-${space.category.replace(/\s+/g, '-')}`);
    if (turnedOffSpacesList) {
      turnedOffSpacesList.appendChild(newSpaceElement);
    }
  }
}

// Updated event listeners for batched toggles
document.querySelectorAll('.removeSpace').forEach(element => {
  element.addEventListener('click', function() {
    const spaceId = this.getAttribute('data-space-id');
    addToggleToBatch(spaceId);
  });
});

// Handle page unload - send any pending toggles immediately
window.addEventListener('beforeunload', function() {
  if (pendingToggles.size > 0) {
    const spaceIds = Array.from(pendingToggles);
    const url = `/api/projects/${projectId}/scenarios/${scenarioId}/spaces/toggleBulk`;
    const data = JSON.stringify({ spaceIds });
    
    navigator.sendBeacon(url, data);
  }
});