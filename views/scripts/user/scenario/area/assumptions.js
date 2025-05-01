const projectId = document.querySelector(".mainContainer").getAttribute("data-project-id");
const scenarioId = document.querySelector(".mainContainer").getAttribute("data-scenario-id");
const specialtySpaceModalBody = document.getElementById("specialtySpaceModalBody");

const categoryColorsString = document.getElementById("data").getAttribute("categoryColors");
let categoryColors = JSON.parse(categoryColorsString);

const usingSpecialtyAllocation = document.getElementById("data").getAttribute("usingSpecialtyAllocation");
const specialtyAllocationSpacesString = document.getElementById("data").getAttribute("specialtyAllocationSpaces");
let specialtyAllocationSpaces = JSON.parse(specialtyAllocationSpacesString);

const categoryRow = document.getElementById("categoryRow");
const turnedOffCategories = document.getElementById("turnedOffCategoriesColumn");

const unitOfMeasurement = document.getElementById("data").getAttribute("unitOfMeasurement");
const areaPerFloor = document.getElementById("data").getAttribute("areaPerFloor");

let assignedTotal = 0;
let sharedTotal = 0;

// Protect Target Area Field
document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('targetArea');

  // On keydown: Only allow numbers (0-9), Backspace, Delete, Arrow keys
  input.addEventListener('keydown', (e) => {
    const allowedKeys = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab'];
    
    if (
      !allowedKeys.includes(e.key) && // Allow basic keys
      !/^[0-9]$/.test(e.key) // Allow only digits
    ) {
      e.preventDefault();
    }
  });

  // On input: Remove any invalid pasted content
  input.addEventListener('input', () => {
    input.value = input.value.replace(/[^0-9]/g, ''); // Strip non-numeric characters
  });
});

// Current State of Certain Inputs (used for preventing blanks)
let numFloors = document.getElementById("data").getAttribute("numFloors");
let openCirculation = document.getElementById("data").getAttribute("openCirculation");
let enclosedCirculation = document.getElementById("data").getAttribute("enclosedCirculation");
let lossFactor = document.getElementById("data").getAttribute("lossFactor");
let targetCollaborationRatio = document.getElementById("data").getAttribute("targetCollaborationRatio");
let percentEnclosedCollaboration = document.getElementById("data").getAttribute("percentEnclosedCollaboration");
let targetArea = document.getElementById("data").getAttribute("targetArea");
let dsr = document.getElementById("data").getAttribute("dsr");
let percentAssigned = document.getElementById("data").getAttribute("percentAssigned");

function preventBlankInputs () {
  const selectedCollaborationAllocation = document.querySelector('input[name="scenario[designAssumptions][collaborationAllocation]"]:checked').value;
  const floorInput = document.getElementById("floors");
  const openCircInput = document.getElementById("openCircNumber");
  const enclosedCircInput = document.getElementById("enclosedCircNumber");
  const lossFactorInput = document.getElementById("lossFactorNumber");
  const targetCollaborationRatioInput = document.getElementById("targetCollaborationRatio");
  const percentEnclosedCollaborationNumberInput = document.getElementById("percentEnclosedCollaborationNumber");
  const targetAreaInput = document.getElementById("targetArea");
  const dsrInput = document.getElementById("levelOfSharingInput");
  const percentAssignedInput = document.getElementById("seatAssignmentInput");

  let somethingWasBlank = false;
  
  console.log("Target Area Input: ", targetAreaInput.value)

  if (!targetAreaInput.value || targetAreaInput.value === '0') {
    targetAreaInput.value = parseInt(targetArea)
    somethingWasBlank = true;
  } else {
    targetArea = parseInt(targetAreaInput.value)
  }

  if (!percentAssignedInput.value) {
    percentAssignedInput.value = parseInt(percentAssigned)
    somethingWasBlank = true;
  } else {
    percentAssigned = parseInt(percentAssignedInput.value)
  }

  if (!dsrInput.value || dsrInput.value === '0' || parseFloat(dsrInput.value) < 1) {
    updateLevelOfSharing(parseFloat(dsr))
    
    // dsrInput.value = parseFloat(dsr)
    somethingWasBlank = true;
  } else {
    dsr = parseFloat(dsrInput.value)
  }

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

// Use to prevent concurrent operations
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

// Function to format number
function formatNumber(value) {
  return new Intl.NumberFormat('en-US').format(value);
}

// Checking to see if target area is too small for the calculator to be useful
document.addEventListener('DOMContentLoaded', function() {
  const targetArea = document.getElementById('targetArea');
  const originalValue = targetArea.value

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

  function flashTooSmallButton() {
    const tooSmallArea = document.getElementById("tooSmallArea");
  
    tooSmallArea.classList.remove("d-none");
    setTimeout(() => {
        tooSmallArea.classList.add("d-none");
    }, 5000);
  }

  function bigEnough(value) {
    const unitOfMeasurement = "Square Feet"; // Assuming this is set somewhere or passed correctly
    if (unitOfMeasurement === "Square Feet") {
        if (value < 10000) {
            targetArea.value = formatNumber(originalValue);
            flashTooSmallButton(); // Updated to use the new function
        }
    } else {
        if (value < 900) {
            targetArea.value = formatNumber(originalValue);
            flashTooSmallButton(); // Updated to use the new function
        }
    } 
  }

  targetArea.addEventListener('input', debounce(function() {
      const value = parseInt(targetArea.value.replace(/,/g, ''))
      bigEnough(value);
  }, 2500));

});





// Breadcrumb/Sidebar Stuff
const projectName = document.getElementById("data").getAttribute("projectName");
const scenarioName = document.getElementById("data").getAttribute("scenarioName");
const projectUrl = `/user/projects/${projectId}`
const assumptionsUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/area`
const programUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/area/program`

// Update Sidebar
document.addEventListener('DOMContentLoaded', () => {
  // console.log("Project Name: ", projectName)
  // console.log("Scenario Name: ", scenarioName)
  let projectNameSpan = document.getElementById("areaProjectName");
  let scenarioNameSpan = document.getElementById("areaScenarioName");
  
  projectNameSpan.innerText = projectName.slice(0,12)
  if (projectName.length > 12) {
    projectNameSpan.innerHTML += '...'
  }
  scenarioNameSpan.innerText = scenarioName.slice(0,10);
  if (scenarioName.length > 10) {
    scenarioNameSpan.innerHTML += '...'
  }

  document.getElementById("areaCrumbProjectName").href = projectUrl
  document.getElementById("areaCrumbDesignAssumptions").href = assumptionsUrl
  document.getElementById("areaCrumbProgram").href = programUrl
 
  document.getElementById("areaCrumbDesignAssumptions").classList.add("fw-bolder")

  document.querySelectorAll(".areaBreadcrumb").forEach(crumb => {
    crumb.classList.remove('d-none')
  })
})


// MODALS
// SPECIALTY SPACE MODAL
const specialtySpaceModal = new bootstrap.Modal(document.getElementById('specialtySpaceModal'));
// CUSTOMIZE COLOR MODAL
const myCustomizeColorModal = new bootstrap.Modal(document.getElementById('customizeColorModal'));

// AI Modal
const pokyAssistantModal = new bootstrap.Modal(document.getElementById('pokyAssistantModal'));







// Code to make the bootstrap navs look good. Otherwise, the nav doesn't move to where you're hovering before click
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

let numSpecialtySpaces = 0

const addSpaceToSpecialtyAllocationSpaces = (space) => {
  specialtyAllocationSpaces.push(space)
}

// Need one of these per specialty space
const createSpecialtySpaceFormCard = (space) => {
  const card = document.createElement('div');
  card.className = 'card card-body';
  card.id = `specialtySpaceCard-${space._id}`

  card.innerHTML = `
    <div class="row">
      <div class="col-6">
        ${space.fullName}  
      </div>
      <div class="col-6">
        <div class="row">
          <div class="col-6">
            <a class="btn btn-secondary d-flex justify-content-center text-center" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space._id}">Modify Space</a>
          </div>
          <div class="col-6">
            <button spaceId="${space._id}" spaceName="${space.fullName}" spaceSize="${space.size.size}" spaceStyle="${space.style}" spaceDimension="${space.size.dimension}" spaceUnit="${space.size.unitOfMeasurement}" spaceSeats="${space.seats}" spaceSubcategory="${space.subcategory.replace(/\s+/g, '-')}" spaceCategory="${space.category.replace(/\s+/g, '-')}" class="removeSpecialSpace btn btn-danger d-flex justify-content-center text-center">Turn Off Space</button>
          </div>
        </div>
      </div>
    </div>
  `;

  specialtySpaceModalBody.appendChild(card);
}

// If there are spaces that are allocated by specific departments that haven't been allocated yet, display modal
const prepareSpecialtySpaceModal = () => {
  console.log("Hit prepare specialty space modal")
  const modal = document.getElementById("specialtySpaceModal")

  specialtyAllocationSpaces.forEach(space => {
    createSpecialtySpaceFormCard(space)
    numSpecialtySpaces += 1
  })

  console.log("Number of specialty spaces: ", numSpecialtySpaces)

  modal.setAttribute("numSpecialtySpace", numSpecialtySpaces);

  document.querySelectorAll(".removeSpecialSpace").forEach((space) => {
    space.addEventListener("click", async () => {
      space.disabled = true;
      showAlert('Updating', 'primary', true);
      // console.log("Number of specialty spaces: ", numSpecialtySpaces)
      const spaceId = space.getAttribute("spaceId");
      const spaceName = space.getAttribute("spaceName");
      const spaceSize = space.getAttribute("spaceSize");
      const spaceStyle = space.getAttribute("spaceStyle");
      const spaceDimension = space.getAttribute("spaceDimension");
      const spaceUnit = space.getAttribute("spaceUnit");
      const spaceSeats = space.getAttribute("spaceSeats");
      const spaceSubcategory = space.getAttribute("spaceSubcategory");
      const spaceCategory = space.getAttribute("spaceCategory");
      try {
        const response = await fetch(`/api/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/removeSpaceFromScenario`, {
          method: 'PUT'
        });
      
        if (!response.ok) {
          throw new Error('Network response was not ok');
        }
      
        showAlert("Updated", 'success');
      
      } catch (error) {
        showAlert(`Error updating`, 'danger');
      } 

      // Remove the space from the specialtyAllocationSpaces array
      specialtyAllocationSpaces = specialtyAllocationSpaces.filter(space => space._id !== spaceId);

      const spaceElementId = `space-${spaceId}`;
      let spaceElement = document.getElementById(spaceElementId);

      if (spaceElement) {
        spaceElement.parentNode.removeChild(spaceElement);
      }

      let newSpaceElement = document.createElement('li');
      newSpaceElement.className = 'list-group-item';
      newSpaceElement.id = spaceElementId;

      newSpaceElement.innerHTML = `
            <div class="ms-2">
                <div class="row">
                    <div class="col-10">
                        <a class="h6 fw-bold" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}">${spaceName}</a>
                        <span>${spaceSize.toLocaleString("en-US")} ${spaceUnit === "Square Feet" ? "NSF" : "NSqM"} ${spaceSeats && spaceSeats > 0 ? "| " + spaceSeats + " seats" : ''}</span>
                        <div class="mt-0 mb-1">
                            ${spaceSubcategory ? `<span class="badge text-bg-light">${spaceSubcategory.length > 0 ? spaceSubcategory : ''}</span>` : ''}
                            ${spaceStyle ? `<span class="badge text-bg-light">${spaceStyle.length > 0 ? spaceStyle : ''}</span>` : ''}
                            ${spaceDimension ? `<span class="badge text-bg-light">${spaceDimension.length > 0 ? spaceDimension : ''}</span>` : ''}  
                        </div>
                    </div>
                    <div class="col-2 d-flex justify-content-end align-items-center">
                        <i class="fa-solid fa-circle-plus removeSpace" data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title="Add space to scenario" data-space-id="${spaceId}"></i>
                    </div>
                </div>
            </div>
        `;

      // Append the new space element to the "Show turned off spaces" section for the respective category
      let turnedOffSpacesList = document.getElementById(`turnedOffSpaces-${spaceCategory.replace(/\s+/g, '-')}`);
      if (turnedOffSpacesList) {
        turnedOffSpacesList.appendChild(newSpaceElement);
      }
      
      const removeSpace = newSpaceElement.querySelector('.removeSpace');
      if (removeSpace) {
        removeSpace.addEventListener('click', function() {
          showAlert('Updating space...', 'primary', true);
          toggleOnByDefault(spaceId);
        });
      }

      const specialtySpaceCard = document.getElementById(`specialtySpaceCard-${spaceId}`)
      if (specialtySpaceCard) {
        specialtySpaceCard.remove();
      }
      
      numSpecialtySpaces -= 1;
      console.log("Number of specialty spaces after adjustment: ", numSpecialtySpaces)

      if (numSpecialtySpaces === 0) {
        specialtySpaceModal.hide();
      }
    })
  })
}

// Prepare and Display Specialty Space Modal if there are spaces using 'specific departments' for allocation
document.addEventListener('DOMContentLoaded', () => {
  if (usingSpecialtyAllocation === 'true') {
    prepareSpecialtySpaceModal()
    specialtySpaceModal.show()
  }
})

// Updating Category Color Logic 
document.addEventListener('DOMContentLoaded', () => {
  // Your existing code for other modal functionality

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
        letThereBeColor();
      })

      myCustomizeColorModal.show();
    });
  });
});

// Update the category colors array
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

  console.log("Category Colors Now: ", categoryColors)
}

// Sent put for updating category color
const updateCategoryColor = async () => {
  myCustomizeColorModal.hide();
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/updateCategoryColor`;

  const categoryName = document.getElementById('modalHeaderCategory').innerText;
  const colorValue = document.getElementById('colorValue').value;
  const color = `${colorValue}`; // Assuming colorValue is just the color part without '#'

  const data = {
    category: categoryName,
    color: color
  };

  try {
    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data)
    });
  
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
  
    // Handle success
    updateLocalCategoryColors(categoryName, color);
    showAlert('Color Updated', 'success');
  
  } catch (error) {
    console.error('Error:', error);
    showAlert('Error updating color', 'danger');
  } 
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

// Function(s) used in form code to update the complimentary value
function updateTextInput(inputId, value) {
  document.getElementById(inputId).value = value;
  if (inputId === 'levelOfSharingInput') {
    updateLevelOfSharing(value);
  }
}

function updateRangeInput(rangeId, value) {
  document.getElementById(rangeId).value = value;
  if (rangeId === 'levelOfSharingSlider') {
    updateLevelOfSharing(value);
  }
}

function updateLevelOfSharing(value) {
  document.getElementById('levelOfSharingInput').value = value;
  document.getElementById('levelOfSharingSlider').value = value;
  document.getElementById('sharingRatioText').innerText = `${value} people for every 1 individual seat (workstations + offices)`;
}

  // Make the escalation buttons pulse (i.e. 'beat') upon hover
  document.addEventListener("DOMContentLoaded", function() {
    document.querySelectorAll('.fa-circle-plus, .fa-circle-minus').forEach(element => {
        element.addEventListener("mouseenter", function() {
            this.classList.add("fa-beat");
        });
        element.addEventListener("mouseleave", function() {
            this.classList.remove("fa-beat");
        });
    });
  });

  // MAKE SURE THE CURRENT NAV CARD IS OPEN ON REFRESH FROM AJAX PUT, NOT ALWAYS FIRST
  document.querySelectorAll('.nav-link').forEach(tab => {
    tab.addEventListener('click', function() {
      const selectedTab = this.getAttribute('href').substring(1); // Get the tab name from href attribute
      window.history.pushState({}, '', `#${selectedTab}`);
    });
  });
  

  document.addEventListener('DOMContentLoaded', () => {
    // Extract the hash and query string parameters
    const currentTab = window.location.hash.substring(1);

    // Open the tab corresponding to the hash (if it exists)
    if (currentTab) {
        const tabToActivate = document.querySelector(`.nav-link[href="#${currentTab}"]`);
        if (tabToActivate) {
            new bootstrap.Tab(tabToActivate).show();
        }
    } 
   
    // *******************************************************
    // Grey Out level of sharing card if percent assigned is 100
    // *******************************************************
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
            // console.log("HITTTTTT")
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
    seatAssignmentInput.addEventListener('change', updateSectionsBasedOnAssignment);
    seatAssignmentSlider.addEventListener('change', updateSectionsBasedOnAssignment);

    // Initial check
    updateSectionsBasedOnAssignment();

  });

  // Help with adding comma to target area field
  document.addEventListener('DOMContentLoaded', function () {
    let input = document.getElementById('targetArea');

    // Format the initial value
    input.value = formatNumber(input.value);

    // Add event listener for input changes
    input.addEventListener('input', function (e) {
      const number = e.target.value.replace(/,/g, ''); // Remove existing commas
      e.target.value = formatNumber(number);
    });
  });

// *************************
// ASYNC STUFF... BUCKLE UP
// *************************

  // Remove Space From Scenario
  // Old:
  // function toggleOnByDefault(spaceId) {
  //   if (!beginOperation()) {
  //     // If beginOperation returns false, it means an operation is already in progress.
  //     return;
  //   }
  //   showAlert('Updating...', 'primary', true);
  //   console.log("Hit remove space from scenario **********");
  //   let collaborationAllocation = '';
  //   fetch(`/api/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/removeSpaceFromScenario`, {
  //       method: 'PUT'
  //   })
  //   .then(response => {
  //     if (!response.ok) {
  //       throw new Error('Network response was not ok');
  //     }
  //     return response.json();
  //   })
  //   .then(data => {
  //       showAlert('Scenario assumption updated successfully', 'success');
  //       console.log("First get")
  //       // Initial fetch to potentially allow backend processes to complete
  //       const urlGet = `/api/user/projects/${projectId}/scenarios/${scenarioId}/area`;
  //       return fetch(urlGet, {
  //           method: 'GET',
  //           headers: {
  //               'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
  //           }
  //       });
  //   })
  //   .then(response => response.json()) // Assuming this fetch is successful but might not get the latest
  //   .then(data => {
  //       // Optional: process or log the first GET request data
  //       console.log("Second get")
  //       // Second fetch, hoping backend processing has completed
  //       return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/area`, {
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
  //     document.getElementById('actualAreaDisplay').textContent = `${Math.round(areaData.dynamicArea).toLocaleString("en-US")} ${areaData.unitOfMeasurement === "Square Feet" ? 'RSF' : 'RSqM'}`;
      
  //     let estimatedFloors;
  //     if (Math.ceil(areaData.dynamicArea / areaPerFloor) > Math.floor(areaData.dynamicArea / areaPerFloor)) {
  //       if (Math.floor(areaData.dynamicArea / areaPerFloor) === 0) {
  //         estimatedFloors = "Estimated Number of Floors: 1";
  //       } else {
  //         estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)} - ${Math.ceil(areaData.dynamicArea / areaPerFloor)}`;
  //       }
  //     } else {
  //       estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)}`;
  //     }

  //     document.getElementById("estNumFloors").textContent = estimatedFloors;

  //     document.getElementById('projectedHeadcountDisplay').textContent = `${areaData.dynamicHeadcount} people | ${areaData.totalSeats} Seats`;
      
  //     collaborationAllocation = areaData.collaborationAllocation;

  //     if (collaborationAllocation === "Target Collaboration Ratio") {
      
  //       // Recreate Tables
  //       updateMeetingRoomsTable(areaData.meetingRooms)
  //       updateOpenCollabTable(areaData.openCollab)

  //       // Add the event listeners back to new table
  //       updateInputEventListeners();
  //     }
  //   })
  //   .then(data => {
  //     // console.log("Getting Space Info")
      
  //     return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/categorySpaces/${spaceId}`, {
  //         method: 'GET',
  //         headers: {
  //             'X-Requested-With': 'XMLHttpRequest'
  //         }
  //     });
  //   })
  //   .then(response => {
  //       if (!response.ok) {
  //         throw new Error('Network response was not ok');
  //       }
  //       return response.json(); // This fetch should have the latest data
  //   })
  //   .then(categorySpaces => {
  //     const space = categorySpaces.space
  //     console.log("Space: ", space)

  //     const allocationUnit = space.usePrimary ? space.primaryAllocation.allocationUnit : space.alternativeAllocation.allocationUnit;

  //     console.log("Allocation Unit: ", allocationUnit)

  //     if (allocationUnit === 'specific departments') {
  //       addSpaceToSpecialtyAllocationSpaces(space);
  //       prepareSpecialtySpaceModal();
  //       specialtySpaceModal.show();
  //     }

  //     const spaces = categorySpaces.spaces
      
  //     // console.log("categorySpaces")
  //     // console.log(categorySpaces)

  //     // console.log("spaces:")
  //     // console.log(spaces)

  //     // Update Category Total for Card
  //     let categoryTotalId = `categoryTotal-${space.category.replace(/\s+/g, '-')}`;
  //     let categoryTotalElement = document.getElementById(categoryTotalId);
  //     if (categoryTotalElement) {
  //       categoryTotalElement.innerText = categorySpaces.categoryTotal.toLocaleString("en-us");
  //     }

  //     if (space.onByDefault === true) {
  //       // Remove space from turned off spaces:
  //       const spaceListGroupItemId = `space-${space._id}`;
  //       const spaceElementToRemove = document.getElementById(spaceListGroupItemId);
  //       spaceElementToRemove.remove();
        
  //       // Find the list group for said category
  //       let olId = `list-group-${space.category.replace(/\s+/g, '-')}`;
  //       let olElement = document.getElementById(olId);

  //       let cardId = `card-${space.category.replace(/\s+/g, '-')}`;
  //       let cardElement = document.getElementById(cardId);

  //       // console.log("olElement")
  //       // console.log(olElement)

  //       // If the category already had spaces, then it had a card, thus this would be true
  //       // If not, then we need to create the card
  //       if (cardElement) {
  //         olElement.remove();

  //         let newOlElement = document.createElement('ol');
  //         newOlElement.className = 'list-group';
  //         newOlElement.id = olId;
  //         newOlElement.style.overflowY = 'auto';
  //         newOlElement.style.minHeight = '350px';
  //         newOlElement.style.maxHeight = '350px';

  //         if (spaces.noSubcategory && spaces.noSubcategory.length) {
  //           spaces.noSubcategory.forEach(space => {
  //             let spaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation);
  //             newOlElement.appendChild(spaceElement);
  //           });
  //         }

  //         // Do any spaces in space category have subcategories?
  //         let hasSubcategories = false;
  //         // Iterate over the keys of the output object
  //         Object.keys(spaces).forEach(key => {
  //           // Check if the current key is not 'noSubcategory'
  //           if (key !== 'noSubcategory') {
  //             hasSubcategories = true;
  //           }
  //         });

  //         if (hasSubcategories) {
            
  //           Object.entries(spaces).forEach(([subcategory, spaces]) => {
  //             if (subcategory.length > 0 && subcategory !== "noSubcategory"){
  //               // Create Subcategory Header inside an <li> tag
  //               let subcategoryListItem = document.createElement('li');
  //               subcategoryListItem.className = 'subcategory-header';
            
  //               let subcategoryHeader = document.createElement('h5');
  //               subcategoryHeader.className = 'ms-4 mt-3';
  //               subcategoryHeader.innerText = subcategory;
                
  //               // Append the <h5> to the <li>
  //               subcategoryListItem.appendChild(subcategoryHeader);
                
  //               // Append the <li> to the <ol>
  //               newOlElement.appendChild(subcategoryListItem);
  //             }
  //             spaces.forEach(space => {
  //               if (space.subcategory.length > 0) {
  //                 let spaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation);
  //                 newOlElement.appendChild(spaceElement);
  //               }
  //             })
  //           });      
  //         }

  //         // Add the new ol in replacement of the old:
  //         cardElement.insertBefore(newOlElement, cardElement.firstElementChild.nextElementSibling)
  //       } else {
  //         console.log("Need to create a category card")
  //         // Remove accordion section for this category from turnedOffSpaces
  //         const turnedOffAccordion = document.getElementById(`turnedOffAccordion-${categorySpaces.category.replace(/\s+/g, '-')}`)
  //         turnedOffAccordion.remove();

  //         let newCategoryCard = document.createElement('div');
  //         newCategoryCard.className = 'col-xl-4 col-lg-6 col-12';
  //         newCategoryCard.id = `parentCategoryCard-${categorySpaces.category.replace(/\s+/g, '-')}`
  //         newCategoryCard.innerHTML = `
  //           <div class="card mb-4 categoryCard" spaceCategory="${categorySpaces.category.replace(/\s+/g, '-')}"  id="card-${categorySpaces.category.replace(/\s+/g, '-')}">
  //             <div class="card-header color-cycle-header">
  //               <div class="row">
  //                 <div class="col-10 categoryCardHeader" >
  //                   <span class="h4 m-0 p-0 ">${categorySpaces.category}</span> <span id="categoryTotal-${categorySpaces.category.replace(/\s+/g, '-')}">${categorySpaces.categoryTotal.toLocaleString("en-us")}</span> ${unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"}
  //                 </div>
  //                 <div class="col-2 d-flex justify-content-end align-items-center">
  //                   <button class="btn btn-light btn-sm customizeColor" type="button" spaceCategory="${categorySpaces.category.replace(/\s+/g, '-')}" categoryColor="none" >
  //                       <i style="color: darkgrey;" class="fa-solid fa-palette"></i>
  //                   </button>

  //                 </div>
  //               </div>
  //             </div>  
  //             <ol class="list-group" id="list-group-${categorySpaces.category.replace(/\s+/g, '-')}" style="overflow-y: auto; min-height: 350px; max-height: 350px">
                
  //             </ol>
              
  //             <a 
  //             data-bs-toggle="collapse"
  //             href="#collapse-${categorySpaces.category.replace(/\s+/g, '-')}" 
  //             role="button" 
  //             aria-expanded="false" 
  //             data-category-id="${categorySpaces.category.replace(/\s+/g, '-')}"
  //             class="card-footer custom-link color-cycle-footer text-center text-body-secondary show-off-spaces-link">
  //             <span class="categoryCardFooter">Show turned off spaces</span> 
  //             </a>
              
  //             <div class="collapse" id="collapse-${categorySpaces.category.replace(/\s+/g, '-')}">
  //                 <ol class="list-group" id="turnedOffSpaces-${categorySpaces.category.replace(/\s+/g, '-')}" style="overflow-y: auto; min-height: 200px; max-height: 200px">
                    
  //                 </ol>
  //             </div>
  //           </div>
  //           `;

  //         categoryRow.appendChild(newCategoryCard);

          

  //         const turnedOffSpaceCollapse = document.getElementById(`turnedOffSpaces-${categorySpaces.category.replace(/\s+/g, '-')}`)
          
  //         if (categorySpaces.turnedOffSpaces.length > 0) {
  //           categorySpaces.turnedOffSpaces.forEach(space => {
  //             const newTurnedOffSpace = document.createElement('li');
  //             newTurnedOffSpace.classList = "list-group-item"
  //             newTurnedOffSpace.id = `space-${space.id}`;
  //             newTurnedOffSpace.innerHTML = `
  //               <div class="ms-2">
  //                 <div class="row">
  //                   <div class="col-10">
  //                     <a class="h6 fw-bold" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space.id}">${space.name}</a>
  //                     <span>${space.size && space.size.size ? space.size.size.toLocaleString("en-US") : "N/A"} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"} ${space.seats && space.seats > 0 ? "| " + space.seats + " seats" : ''}</span>
  //                     <div class="mt-0 mb-1">
  //                       ${space.subcategory ? `
  //                         <span class="badge text-bg-light">${space.subcategory.length > 0 ? space.subcategory : ''}</span>
  //                       ` : ''}
  //                       ${space.style ? `
  //                         <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
  //                       ` : ''}
  //                       ${space.size.dimension ? `
  //                         <span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>  
  //                       ` : ''}
  //                     </div>
  //                   </div>
  //                   <div class="col-2 d-flex justify-content-end align-items-center">
  //                     <i class="fa-solid fa-circle-plus removeSpace" data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title="Add space to scenario" data-space-id="${space.id}"></i>
  //                   </div>
  //                 </div>
  //               </div>
  //             `;             

  //             const removeSpace = newTurnedOffSpace.querySelector('.removeSpace');
  //             if (removeSpace) {
  //               console.log("Adding event listener to test")
  //               removeSpace.addEventListener('click', function() {
  //                 toggleOnByDefault(space.id);
  //               });
  //             }

  //             turnedOffSpaceCollapse.appendChild(newTurnedOffSpace)

              
  //           })
  //         }

  //         let spaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation);

  //         let olId = `list-group-${space.category.replace(/\s+/g, '-')}`;
  //         olElement = document.getElementById(olId);
  //         olElement.appendChild(spaceElement);
          
  //         // These make sure the turned off spaces accordion is at the bottom
  //         turnedOffCategories.remove();
  //         categoryRow.appendChild(turnedOffCategories)
  //       }
  //     } else {
  //       // If all spaces are turned off, we need to add the category to the turned off spaces collapse containers
  //       if (categorySpaces.allOff === true) {
  //         const parentCategoryCard = document.getElementById(`parentCategoryCard-${categorySpaces.category.replace(/\s+/g, '-')}`)
  //         parentCategoryCard.remove()
          
  //         // Make sure the turned off categories card is visible
  //         turnedOffCategories.classList.remove('d-none');
  //         const categoryAccordion = document.getElementById('categoryAccordion')

  //         // Create the accordion item for the new turned off category
  //         const newAccordionItem = document.createElement('div')
  //         newAccordionItem.classList = 'accordion-item'
  //         newAccordionItem.id = `turnedOffAccordion-${categorySpaces.category.replace(/\s+/g, '-')}`
  //         newAccordionItem.innerHTML = `
  //           <h2 class="accordion-header">
  //               <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#flush-collapse-${categorySpaces.category.replace(/\s+/g, '-')}" aria-expanded="false" aria-controls="flush-collapse-${categorySpaces.category.replace(/\s+/g, '-')}">
  //                 ${categorySpaces.category}
  //               </button>
  //           </h2>
  //           <div id="flush-collapse-${categorySpaces.category.replace(/\s+/g, '-')}" class="accordion-collapse collapse" data-bs-parent="#accordionFlushExample">
  //               <div class="accordion-body p-0">
  //                 <ol class="list-group" style="overflow-y: auto; min-height: 200px; max-height: 335px" id="turned-off-list-group-${categorySpaces.category.replace(/\s+/g, '-')}">
                    
  //                 </ol>
  //               </div>
  //           </div>
  //         `
  //         // Add the new accordion item to the turned off category accordion
  //         categoryAccordion.appendChild(newAccordionItem)

  //         // Make sure we can access this accordion item... this may be redundant
  //         const accordionItem = document.getElementById(`turned-off-list-group-${categorySpaces.category.replace(/\s+/g, '-')}`)

  //         // For each space in this category, add a li for it
  //         categorySpaces.turnedOffSpaces.forEach(space => {
  //           const turnedOffSpace = document.createElement('li') 
  //           turnedOffSpace.classList = "list-group-item"
  //           turnedOffSpace.id = `space-${space.id}`
  //           turnedOffSpace.innerHTML = `
  //             <div class="ms-2">
  //               <div class="row">
  //                 <div class="col-10">
  //                   <span class="h6 fw-bold">${space.name}</span>
  //                   <span>${space.size.size.toLocaleString("en-US")} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"} ${space.seats && space.seats > 0 ? "| " + space.seats + " seats" : ''}</span>
  //                   ${space.style && space.size.dimension ? `
  //                       <div class="mt-0 mb-1">
  //                         <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
  //                         <span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>
  //                       </div>
  //                     ` : space.style ? `
  //                       <div class="mt-0 mb-1">
  //                         <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
  //                       </div>
  //                     ` : space.size.dimension ? `
  //                       <div class="mt-0 mb-1">
  //                         <span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>
  //                       </div>
  //                     ` : ``
  //                   }
  //                 </div>  
  //                 <div class="col-2 d-flex justify-content-end align-items-center">
  //                   <i class="fa-solid fa-circle-plus removeSpace" data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title="Add space to scenario" data-space-id="${space.id}"></i>
  //                 </div>
                  
  //               </div>
  //             </div>
  //           `
  //           // Append each of these spaces to accordionItem
  //           accordionItem.appendChild(turnedOffSpace);

  //           const removeSpace = turnedOffSpace.querySelector('.removeSpace');
  //           if (removeSpace) {
  //             removeSpace.addEventListener('click', function() {
  //               toggleOnByDefault(spaceId);
  //             });
  //           }
            
  //         })
  //       } else {
  //         const spaceElementId = `space-${space._id}`;
  //         let spaceElement = document.getElementById(spaceElementId);
    
  //         if (spaceElement) {
  //           spaceElement.parentNode.removeChild(spaceElement);
  //         }
    
  //         let newSpaceElement = document.createElement('li');
  //         newSpaceElement.className = 'list-group-item';
  //         newSpaceElement.id = spaceElementId;
    
  //         newSpaceElement.innerHTML = `
  //               <div class="ms-2">
  //                   <div class="row">
  //                       <div class="col-10">
  //                           <a class="h6 fw-bold" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space._id}">${space.name}</a>
  //                           <span>${space.size.size.toLocaleString("en-US")} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"} ${space.seats && space.seats > 0 ? "| " + space.seats + " seats" : ''}</span>
  //                           <div class="mt-0 mb-1">
  //                               ${space.subcategory ? `<span class="badge text-bg-light">${space.subcategory.length > 0 ? space.subcategory : ''}</span>` : ''}
  //                               ${space.style ? `<span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>` : ''}
  //                               ${space.size.dimension ? `<span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>` : ''}  
  //                           </div>
  //                       </div>
  //                       <div class="col-2 d-flex justify-content-end align-items-center">
  //                           <i class="fa-solid fa-circle-plus removeSpace" data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title="Add space to scenario" data-space-id="${space._id}"></i>
  //                       </div>
  //                   </div>
  //               </div>
  //           `;
    
  //         // Append the new space element to the "Show turned off spaces" section for the respective category
  //         let turnedOffSpacesList = document.getElementById(`turnedOffSpaces-${space.category.replace(/\s+/g, '-')}`);
  //         turnedOffSpacesList.appendChild(newSpaceElement);
    
  //         const removeSpace = newSpaceElement.querySelector('.removeSpace');
  //         if (removeSpace) {
  //           removeSpace.addEventListener('click', function() {
  //             toggleOnByDefault(spaceId);
  //           });
  //         }
  //       }
  //     }

  //     letThereBeColor();

  //     // Don't forget to add event listeners !!!!!!!!!!!!!!!!!
  //     const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
  //     const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
    
  //     if (space.category === 'Collaboration' && categorySpaces.collaborationAllocation === "Target Collaboration Ratio") {
      
  //       const tabs = document.querySelectorAll('.nav-link');
  
  //       console.log("Should display collaborative")
  //       tabs.forEach(tab => {
  //         console.log(tab.getAttribute('href'))
  //         if (tab.getAttribute('href') === "#collaboration") {
  //           console.log("Found it")
  //           // Activate this tab
  //           new bootstrap.Tab(tab).show(); // Using Bootstrap's Tab component
  //           showAlert("Important: Make sure to update your composition of collaboration space.", "warning")
  //         }
  //       });
  //     } else {
  //       showAlert(`Updated`, 'success');
  //     }
  //   })
  //   .catch(error => {
  //     showAlert(`Error updating space`, 'danger');
  //     console.log(error)
  //     // 'Error updating collaboration space: '
  //   })
  //   .finally(() => {
  //     endOperation();
  //   });
  // }

  // New (4/8/25) - Remove Space From Scenario
  
  async function toggleOnByDefault(spaceId) {
    // Guard clause to prevent multiple operations
    if (!beginOperation()) {
      return; // Operation already in progress
    }
    
    try {
      showAlert('Updating...', 'primary', true);
      console.log("Hit remove space from scenario **********");
      
      // Step 1: Remove space from scenario
      await removeSpaceFromScenario(spaceId);
      showAlert('Scenario assumption updated successfully', 'success');
      
      // Step 2: Fetch updated area data with delay to allow server-side processing
      const areaData = await fetchAreaDataWithDelay();
      updateAreaDisplay(areaData);
      
      // Step 3: Get space info
      const categorySpaces = await fetchSpaceInfo(spaceId);
      const space = categorySpaces.space;
      
      // Step 4: Handle special allocation cases
      handleSpecialAllocation(space);
      
      // Step 5: Update UI based on space status
      updateCategoryTotal(space, categorySpaces);
      
      // Step 6: Update UI elements based on on/off status
      if (space.onByDefault === true) {
        handleSpaceTurnedOn(space, categorySpaces);
        addToWorkpoints(planningMethodology, space, true);
      } else {
        handleSpaceTurnedOff(space, categorySpaces);
        addToWorkpoints(planningMethodology, space, false);
      }
      
      // Step 7: Final UI updates
      applyFinalUIUpdates(space, categorySpaces);
      
    } catch (error) {
      showAlert(`Error updating space`, 'danger');
      console.log(error);
    } finally {
      endOperation();
    }
  }
  
  // Step 1: Remove space from scenario
  async function removeSpaceFromScenario(spaceId) {
    const response = await fetch(`/api/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/removeSpaceFromScenario`, {
      method: 'PUT'
    });
    
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    
    return response.json();
  }
  
  // Step 2: Fetch updated area data with delay
  async function fetchAreaDataWithDelay() {
    const urlGet = `/api/user/projects/${projectId}/scenarios/${scenarioId}/area`;
    
    // Wait 500ms to allow server-side processing to complete
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const response = await fetch(urlGet, {
      method: 'GET',
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      }
    });
    
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    
    return response.json();
  }
  
  // Function to update the area display with fetched data
  function updateAreaDisplay(areaData) {
    console.log("AREA DATA RECEIVED", areaData);
    
    // Update area display
    document.getElementById('actualAreaDisplay').textContent = 
      `${Math.round(areaData.dynamicArea).toLocaleString("en-US")} ${areaData.unitOfMeasurement === "Square Feet" ? 'RSF' : 'RSqM'}`;
    
    // Calculate and update estimated floors
    let estimatedFloors;
    if (Math.ceil(areaData.dynamicArea / areaPerFloor) > Math.floor(areaData.dynamicArea / areaPerFloor)) {
      if (Math.floor(areaData.dynamicArea / areaPerFloor) === 0) {
        estimatedFloors = "Estimated Number of Floors: 1";
      } else {
        estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)} - ${Math.ceil(areaData.dynamicArea / areaPerFloor)}`;
      }
    } else {
      estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)}`;
    }
    document.getElementById("estNumFloors").textContent = estimatedFloors;
    
    // Update headcount display
    document.getElementById('projectedHeadcountDisplay').textContent = 
      `${areaData.dynamicHeadcount} people | ${areaData.totalSeats} Seats`;
    
    // Update tables if needed
    if (areaData.collaborationAllocation === "Target Collaboration Ratio") {
      // Recreate Tables
      updateMeetingRoomsTable(areaData.meetingRooms);
      updateOpenCollabTable(areaData.openCollab);
      
      // Add the event listeners back to new table
      updateInputEventListeners();
    }
  }
  
  // Step 3: Fetch space info
  async function fetchSpaceInfo(spaceId) {
    const response = await fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/categorySpaces/${spaceId}`, {
      method: 'GET',
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      }
    });
    
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    
    return response.json();
  }
  
  // Step 4: Handle special allocation
  function handleSpecialAllocation(space) {
    const allocationUnit = space.usePrimary ? space.primaryAllocation.allocationUnit : space.alternativeAllocation.allocationUnit;
    
    console.log("Allocation Unit: ", allocationUnit);
    
    if (allocationUnit === 'specific departments') {
      addSpaceToSpecialtyAllocationSpaces(space);
      prepareSpecialtySpaceModal();
      specialtySpaceModal.show();
    }
  }
  
  // Step 5: Update category total
  function updateCategoryTotal(space, categorySpaces) {
    let categoryTotalId = `categoryTotal-${space.category.replace(/\s+/g, '-')}`;
    let categoryTotalElement = document.getElementById(categoryTotalId);
    
    if (categoryTotalElement) {
      categoryTotalElement.innerText = categorySpaces.categoryTotal.toLocaleString("en-us");
    }
  }
  
  // Step 6a: Handle when a space is turned on
  function handleSpaceTurnedOn(space, categorySpaces) {
    // Remove space from turned off spaces
    const spaceListGroupItemId = `space-${space._id}`;
    const spaceElementToRemove = document.getElementById(spaceListGroupItemId);
    if (spaceElementToRemove) {
      spaceElementToRemove.remove();
    }
    
    // Find the list group for said category
    let olId = `list-group-${space.category.replace(/\s+/g, '-')}`;
    let olElement = document.getElementById(olId);
    
    let cardId = `card-${space.category.replace(/\s+/g, '-')}`;
    let cardElement = document.getElementById(cardId);
    
    // If category card already exists
    if (cardElement) {
      updateExistingCategoryCard(olElement, cardElement, space, categorySpaces);
    } else {
      createNewCategoryCard(space, categorySpaces);
    }
  }
  
  // Helper for updating existing category card
  function updateExistingCategoryCard(olElement, cardElement, space, categorySpaces) {
    olElement.remove();
    
    let olId = `list-group-${space.category.replace(/\s+/g, '-')}`;
    let newOlElement = document.createElement('ol');
    newOlElement.className = 'list-group';
    newOlElement.id = olId;
    newOlElement.style.overflowY = 'auto';
    newOlElement.style.minHeight = '350px';
    newOlElement.style.maxHeight = '350px';
    
    const spaces = categorySpaces.spaces;
    
    // Add spaces with no subcategory
    if (spaces.noSubcategory && spaces.noSubcategory.length) {
      spaces.noSubcategory.forEach(spaceItem => {
        let spaceElement = createSpaceElement(spaceItem, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabOn);
        newOlElement.appendChild(spaceElement);
      });
    }
    
    // Add spaces with subcategories
    addSpacesWithSubcategories(newOlElement, spaces, categorySpaces.collaborationAllocation, categorySpaces.numMeetingRoomsOn, categorySpaces.numOpenCollabOn);
    
    // Add the new ol in replacement of the old
    cardElement.insertBefore(newOlElement, cardElement.firstElementChild.nextElementSibling);
  }
  
  // Helper to add spaces with subcategories
  function addSpacesWithSubcategories(olElement, spaces, collaborationAllocation, numMeetingRoomsOn, numOpenCollabOn) {
    // Check if any spaces have subcategories
    let hasSubcategories = false;
    Object.keys(spaces).forEach(key => {
      if (key !== 'noSubcategory') {
        hasSubcategories = true;
      }
    });
    
    if (hasSubcategories) {
      Object.entries(spaces).forEach(([subcategory, spacesArray]) => {
        if (subcategory.length > 0 && subcategory !== "noSubcategory") {
          // Create Subcategory Header
          let subcategoryListItem = document.createElement('li');
          subcategoryListItem.className = 'subcategory-header';
          
          let subcategoryHeader = document.createElement('h5');
          subcategoryHeader.className = 'ms-4 mt-3';
          subcategoryHeader.innerText = subcategory;
          
          subcategoryListItem.appendChild(subcategoryHeader);
          olElement.appendChild(subcategoryListItem);
        }
        
        spacesArray.forEach(spaceItem => {
          if (spaceItem.subcategory && spaceItem.subcategory.length > 0) {
            let spaceElement = createSpaceElement(spaceItem, collaborationAllocation);
            olElement.appendChild(spaceElement);
          }
        });
      });      
    }
  }
  
  // Helper to create a new category card
  function createNewCategoryCard(space, categorySpaces) {
    console.log("Need to create a category card");
    // Remove accordion section for this category from turnedOffSpaces
    const turnedOffAccordion = document.getElementById(`turnedOffAccordion-${categorySpaces.category.replace(/\s+/g, '-')}`);
    if (turnedOffAccordion) {
      turnedOffAccordion.remove();
    }
    
    let newCategoryCard = document.createElement('div');
    newCategoryCard.className = 'col-xl-4 col-lg-6 col-12';
    newCategoryCard.id = `parentCategoryCard-${categorySpaces.category.replace(/\s+/g, '-')}`;
    
    // Create card HTML structure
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
    
    // Add turned off spaces to the collapse container
    addTurnedOffSpacesToCard(categorySpaces);
    
    // Add the space to the category list
    let spaceElement = createSpaceElement(space, categorySpaces.collaborationAllocation);
    let olId = `list-group-${space.category.replace(/\s+/g, '-')}`;
    let olElement = document.getElementById(olId);
    olElement.appendChild(spaceElement);
    
    // Make sure the turned off spaces accordion is at the bottom
    turnedOffCategories.remove();
    categoryRow.appendChild(turnedOffCategories);
  }
  
  // Helper to add turned off spaces to a card
  function addTurnedOffSpacesToCard(categorySpaces) {
    const turnedOffSpaceCollapse = document.getElementById(`turnedOffSpaces-${categorySpaces.category.replace(/\s+/g, '-')}`);
    
    if (categorySpaces.turnedOffSpaces && categorySpaces.turnedOffSpaces.length > 0) {
      categorySpaces.turnedOffSpaces.forEach(space => {
        const newTurnedOffSpace = createTurnedOffSpaceElement(space);
        turnedOffSpaceCollapse.appendChild(newTurnedOffSpace);
        
        // Add event listener to the add button
        const removeSpace = newTurnedOffSpace.querySelector('.removeSpace');
        if (removeSpace) {
          removeSpace.addEventListener('click', function() {
            toggleOnByDefault(space.id);
          });
        }
      });
    }
  }
  
  // Helper to create a turned off space element
  function createTurnedOffSpaceElement(space) {
    const newTurnedOffSpace = document.createElement('li');
    newTurnedOffSpace.classList = "list-group-item";
    newTurnedOffSpace.id = `space-${space.id}`;
    
    newTurnedOffSpace.innerHTML = `
      <div class="ms-2">
        <div class="row">
          <div class="col-10">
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
      </div>
    `;
    
    return newTurnedOffSpace;
  }
  
  // Step 6b: Handle when a space is turned off
  function handleSpaceTurnedOff(space, categorySpaces) {
    // If all spaces are turned off, add the category to turned off spaces
    if (categorySpaces.allOff === true) {
      handleAllSpacesTurnedOff(space, categorySpaces);
    } else {
      handleSomeSpacesTurnedOff(space, categorySpaces);
    }
  }
  
  // Helper when all spaces in a category are turned off
  function handleAllSpacesTurnedOff(space, categorySpaces) {
    const parentCategoryCard = document.getElementById(`parentCategoryCard-${categorySpaces.category.replace(/\s+/g, '-')}`);
    if (parentCategoryCard) {
      parentCategoryCard.remove();
    }
    
    // Make sure the turned off categories card is visible
    turnedOffCategories.classList.remove('d-none');
    const categoryAccordion = document.getElementById('categoryAccordion');
    
    // Create accordion item for the new turned off category
    const newAccordionItem = createTurnedOffCategoryAccordion(categorySpaces);
    categoryAccordion.appendChild(newAccordionItem);
    
    // Get the list group for the turned off spaces
    const accordionItem = document.getElementById(`turned-off-list-group-${categorySpaces.category.replace(/\s+/g, '-')}`);
    
    // Add each turned off space to the accordion
    if (categorySpaces.turnedOffSpaces && categorySpaces.turnedOffSpaces.length > 0) {
      categorySpaces.turnedOffSpaces.forEach(space => {
        const turnedOffSpace = createTurnedOffSpaceElement(space);
        accordionItem.appendChild(turnedOffSpace);
        
        // Add event listener to the add button
        const removeSpace = turnedOffSpace.querySelector('.removeSpace');
        if (removeSpace) {
          removeSpace.addEventListener('click', function() {
            toggleOnByDefault(space.id);
          });
        }
      });
    }
  }
  
  // Helper to create a turned off category accordion
  function createTurnedOffCategoryAccordion(categorySpaces) {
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
    
    return newAccordionItem;
  }
  
  // Helper when only some spaces in a category are turned off
  function handleSomeSpacesTurnedOff(space, categorySpaces) {
    const spaceElementId = `space-${space._id}`;
    let spaceElement = document.getElementById(spaceElementId);
  
    if (spaceElement) {
      spaceElement.parentNode.removeChild(spaceElement);
    }
  
    // Create new space element for the turned off space
    let newSpaceElement = document.createElement('li');
    newSpaceElement.className = 'list-group-item';
    newSpaceElement.id = spaceElementId;
  
    newSpaceElement.innerHTML = `
      <div class="ms-2">
          <div class="row">
              <div class="col-10">
                  <a class="h6 fw-bold" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space._id}">${space.name}</a>
                  <span>${space.size.size.toLocaleString("en-US")} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"} ${space.seats && space.seats > 0 ? "| " + space.seats + " seats" : ''}</span>
                  <div class="mt-0 mb-1">
                      ${space.subcategory ? `<span class="badge text-bg-light">${space.subcategory.length > 0 ? space.subcategory : ''}</span>` : ''}
                      ${space.style ? `<span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>` : ''}
                      ${space.size.dimension ? `<span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>` : ''}  
                  </div>
              </div>
              <div class="col-2 d-flex justify-content-end align-items-center">
                  <i class="fa-solid fa-circle-plus removeSpace" data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title="Add space to scenario" data-space-id="${space._id}"></i>
              </div>
          </div>
      </div>
    `;
  
    // Append to the "Show turned off spaces" section for this category
    let turnedOffSpacesList = document.getElementById(`turnedOffSpaces-${space.category.replace(/\s+/g, '-')}`);
    if (turnedOffSpacesList) {
      turnedOffSpacesList.appendChild(newSpaceElement);
  
      // Add event listener to the add button
      const removeSpace = newSpaceElement.querySelector('.removeSpace');
      if (removeSpace) {
        removeSpace.addEventListener('click', function() {
          toggleOnByDefault(space._id);
        });
      }
    }
  }
  
  // Step 7: Apply final UI updates
  function applyFinalUIUpdates(space, categorySpaces) {
    // Apply color styling
    letThereBeColor();
    
    // Initialize tooltips
    const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
    const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
    
    // Handle collaboration spaces specially
    if (space.category === 'Collaboration' && categorySpaces.collaborationAllocation === "Target Collaboration Ratio") {
      const tabs = document.querySelectorAll('.nav-link');
      
      console.log("Should display collaborative");
      tabs.forEach(tab => {
        if (tab.getAttribute('href') === "#collaboration") {
          console.log("Found it");
          // Activate this tab
          new bootstrap.Tab(tab).show();
          showAlert("Important: Make sure to update your composition of collaboration space.", "warning");
        }
      });
    } else {
      showAlert(`Updated`, 'success');
    }
  }

// END New (4/8/25) - Remove Space From Scenario

  function createSpaceElement(space, collaborationAllocation, numMeetingRoomsOn = 0, numOpenCollabsOn = 0) {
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
      <div class="ms-2 me-auto">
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
                  space.composition != null ? 
                    `${space.composition}% of <u>${space.subcategory} seats</u> will be a${['a', 'e', 'i', 'o', 'u'].includes(space.name[0].toLowerCase()) ? 'n' : ''} ${space.name}` 
                  : 
                    `<span class='btn btn-danger btn-sm m-0 p-1 missingCompInfo'>Missing Composition Info</span>` 
                : planningMethodology === "Advanced" && space.allocationMethod === "Advanced" ?
                    `<span class="allocationDescription">${space.composition}% of ${space.category} workpoints will be a ${space.name}</span>`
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
      </div>
    `
    
    // Attach decrement button event listener
    const decrementButton = li.querySelector('.decrement');
    if (decrementButton) {
        decrementButton.addEventListener('click', function() {
            const spaceId = this.getAttribute('data-space-id');
            showAlert('Updating quantity...', 'primary', true);
            updateEscalations(projectId, scenarioId, spaceId, -1);
        });
    }
  
    // Attach increment button event listener
    const incrementButton = li.querySelector('.increment');
    if (incrementButton) {
        incrementButton.addEventListener('click', function() {
            const spaceId = this.getAttribute('data-space-id');
            showAlert('Updating quantity...', 'primary', true);
            updateEscalations(projectId, scenarioId, spaceId, 1);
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
            
            toggleOnByDefault(spaceId);
        });
    }
  
    return li;
  }


  // Space Quantity Escalations
  function updateEscalations(projectId, scenarioId, spaceId, delta) {
    if (!beginOperation()) {
      // If beginOperation returns false, it means an operation is already in progress.
      return;
    }

    // console.log("Hit update escalations")
    // console.log("SpaceId: ", spaceId)
    console.log("Delta: ", delta)

    if (delta === -1) {
      const decrementButton = document.querySelector(`.decrement[data-space-id="${spaceId}"]`)
  
      if (decrementButton.getAttribute("current-qty") === "1") {
        showAlert("Can't deduct below a quantity of 1. Click red 'Remove' button if you desire to remove it.", 'danger');
        endOperation();
        return
      }
    }

    showAlert('Updating quantity...', 'primary', true);

    let collaborationAllocation;
    // Here we construct the URL based on the IDs passed to the function.
    const url = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/escalations`;
    
    fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ delta: delta }),
    })
    .then(response => {
      if (!response.ok) {
        throw new Error('Network response was not ok');
      }
      console.log("YAY")
      return response.json();
    })
    .then(data => {
        showAlert('Scenario assumption updated successfully', 'success');
        console.log("First get")
        // Initial fetch to potentially allow backend processes to complete
        const urlGet = `/api/user/projects/${projectId}/scenarios/${scenarioId}/area`;
        return fetch(urlGet, {
            method: 'GET',
            headers: {
                'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
            }
        });
    })
    .then(response => response.json()) // Assuming this fetch is successful but might not get the latest
    .then(data => {
        // Optional: process or log the first GET request data
        console.log("Second get")
        // Second fetch, hoping backend processing has completed
        return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/area`, {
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
    .then(areaData => {
      
      // console.log("AREA DATA RECEIVED", areaData);
      document.getElementById('actualAreaDisplay').textContent = `${Math.round(areaData.dynamicArea).toLocaleString("en-US")} ${areaData.unitOfMeasurement === "Square Feet" ? 'RSF' : 'RSqM'}`;
      
      let estimatedFloors;
      if (Math.ceil(areaData.dynamicArea / areaPerFloor) > Math.floor(areaData.dynamicArea / areaPerFloor)) {
        if (Math.floor(areaData.dynamicArea / areaPerFloor) === 0) {
          estimatedFloors = "Estimated Number of Floors: 1";
        } else {
          estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)} - ${Math.ceil(areaData.dynamicArea / areaPerFloor)}`;
        }
      } else {
        estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)}`;
      }

      document.getElementById("estNumFloors").textContent = estimatedFloors;

      document.getElementById('projectedHeadcountDisplay').textContent = `${areaData.dynamicHeadcount} people | ${areaData.totalSeats} Seats`;
      
      collaborationAllocation = areaData.collaborationAllocation;

      if (collaborationAllocation === "Target Collaboration Ratio") {
        // Now we make the AJAX call to the PUT endpoint.
          
          let meetingRoomCompTotal = 0;
          let openCollabCompTotal = 0;

          // Collab Stuff
          //// Meeting Rooms 
          let allMeetingHasComposition = true;
          areaData.meetingRooms.array.forEach((meetingRoom, index) => {
            meetingRoomCompTotal += meetingRoom.composition
            const explainerElement = document.getElementById(`meetingRoomExplainer${index}`);
            const qtyElement = document.getElementById(`meetingRoomQty${index}`);
            if (meetingRoom.composition != null) {
              if (explainerElement && qtyElement) {
                explainerElement.textContent = `${meetingRoom.composition}% of meeting room seats will be a ${meetingRoom.fullName}`;
                qtyElement.textContent = `${Math.max(1, meetingRoom.qty.initialQty)} room${meetingRoom.qty.initialQty === 1 ? '' : 's'} ${(meetingRoom.qty.escalations && meetingRoom.qty.escalations > 0) ? '+ '+meetingRoom.qty.escalations+' escalation' : ''}`;
              }
            } else {
              allMeetingHasComposition = false;
            }
            
            const warningMeetingRoomCompTotal = document.getElementById('warningMeetingRoomCompTotal')
            
            if (meetingRoomCompTotal != 100) {
              // If the total composition does not add up to 100%, show the warning and update its message
              warningMeetingRoomCompTotal.classList.add('d-block');
              warningMeetingRoomCompTotal.classList.remove('d-none');
              warningMeetingRoomCompTotal.textContent = `Composition of meeting rooms does not add up to 100%. Currently: ${meetingRoomCompTotal}%`;
            } else {
              // If the total composition equals 100%, hide the warning
              warningMeetingRoomCompTotal.classList.remove('d-block');
              warningMeetingRoomCompTotal.classList.add('d-none');
            }
            
          });

          //// Open Collaboration
          const warningMeetingRoomComps = document.getElementById('warningMeetingRoomComps')
          if (allMeetingHasComposition === false) {
            warningMeetingRoomComps.classList.add('d-block');
            warningMeetingRoomComps.classList.remove('d-none');
          } else {
            warningMeetingRoomComps.classList.add('d-none');
            warningMeetingRoomComps.classList.remove('d-block');
          }

        
          let allOpenHasComposition = true;
          areaData.openCollab.array.forEach((openCollab, index) => {
            openCollabCompTotal += openCollab.composition
            const explainerElement = document.getElementById(`openCollabExplainer${index}`);
            const qtyElement = document.getElementById(`openCollabQty${index}`);
            if (openCollab.composition != null) {
              if (explainerElement && qtyElement) {
                explainerElement.textContent = `${openCollab.composition}% of meeting room seats will be a ${openCollab.fullName}`;
                qtyElement.textContent = `${Math.max(1, openCollab.qty.initialQty)} room${openCollab.qty.initialQty === 1 ? '' : 's'} ${(openCollab.qty.escalations && meetingRoom.qty.escalations > 0) ? '+ '+openCollab.qty.escalations+' escalation' : ''}`;
              } 
            } else {
              allOpenHasComposition = false;
            }
            
            const warningMeetingOpenCollabTotal = document.getElementById('warningOpenCollabCompTotal')
            
            if (openCollabCompTotal != 100) {
              // If the total composition does not add up to 100%, show the warning and update its message
              warningMeetingOpenCollabTotal.classList.add('d-block');
              warningMeetingOpenCollabTotal.classList.remove('d-none');
              warningMeetingOpenCollabTotal.textContent = `Composition of open collaboration does not add up to 100%. Currently: ${openCollabCompTotal}%`;
            } else {
              // If the total composition equals 100%, hide the warning
              warningMeetingOpenCollabTotal.classList.remove('d-block');
              warningMeetingOpenCollabTotal.classList.add('d-none');
            }
          });
          
          const warningOpenCollabComps = document.getElementById('warningOpenCollabComps')
          if (allOpenHasComposition === false) {
            warningOpenCollabComps.classList.add('d-block');
            warningOpenCollabComps.classList.remove('d-none');
          } else {
            warningOpenCollabComps.classList.add('d-none');
            warningOpenCollabComps.classList.remove('d-block');
          }
      }

    })
    .then(data => {
        // Optional: process or log the first GET request data
        console.log("Get Space Info")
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
      console.log("Space Data:")
      console.log(space)

      let categoryTotalId = `categoryTotal-${space.space.category.replace(/\s+/g, '-')}`;
      let categoryTotalElement = document.getElementById(categoryTotalId);
      if (categoryTotalElement) {
        categoryTotalElement.innerText = space.categoryTotal.toLocaleString("en-us");
      }

      let selector = `#space-${spaceId} .qty-badge`;
      let qtyBadgeElement = document.querySelector(selector);
      qtyBadgeElement.textContent = `Qty: ${space.space.finalQty}`

      selector = `#space-${spaceId} .rsf-badge`;
      let rsfBadgeElement = document.querySelector(selector);
      rsfBadgeElement.textContent = `${space.space.rentableArea.toLocaleString("en-us")} ${space.space.size.unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"}`
      // const spaceElementId = `space-${spaceData._id}`;
      // let spaceElement = document.getElementById(spaceElementId);

      // // Remove the existing space element if it's already in the DOM
      // if (spaceElement) {
      //     spaceElement.parentNode.removeChild(spaceElement);
      // }
      // Don't forget to add event listeners !!!!!!!!!!!!!!!!!
      const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
      const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
      
      showAlert('Quantity updated', 'success');
    })
    .catch(error => {
      console.error('There has been a problem with your fetch operation:', error);
      showAlert('Error updating quantity', 'danger');
    })
    .finally(() => {
      endOperation();
    });
  }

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
        showAlert('Scenario assumption updated successfully', 'success');
        console.log("First get")
        // Initial fetch to potentially allow backend processes to complete
        const urlGet = `/api/user/projects/${projectId}/scenarios/${scenarioId}/area`;
        return fetch(urlGet, {
            method: 'GET',
            headers: {
                'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
            }
        });
    })
    .then(response => response.json()) // Assuming this fetch is successful but might not get the latest
    .then(data => {
        // Optional: process or log the first GET request data
        console.log("Second get")
        // Second fetch, hoping backend processing has completed
        return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/area`, {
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
    .then(areaData => {
      console.log("AREA DATA RECEIVED", areaData);
      document.getElementById('actualAreaDisplay').textContent = `${Math.round(areaData.dynamicArea).toLocaleString("en-US")} ${areaData.unitOfMeasurement === "Square Feet" ? 'RSF' : 'RSqM'}`;
      
      let estimatedFloors;
      if (Math.ceil(areaData.dynamicArea / areaPerFloor) > Math.floor(areaData.dynamicArea / areaPerFloor)) {
        if (Math.floor(areaData.dynamicArea / areaPerFloor) === 0) {
          estimatedFloors = "Estimated Number of Floors: 1";
        } else {
          estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)} - ${Math.ceil(areaData.dynamicArea / areaPerFloor)}`;
        }
      } else {
        estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)}`;
      }

      document.getElementById("estNumFloors").textContent = estimatedFloors;

      document.getElementById('projectedHeadcountDisplay').textContent = `${areaData.dynamicHeadcount} people | ${areaData.totalSeats} Seats`;
      
      let meetingRoomCompTotal = 0;
      let openCollabCompTotal = 0;

      // Collab Stuff
      //// Meeting Rooms 
      let allMeetingHasComposition = true;
      areaData.meetingRooms.array.forEach((meetingRoom, index) => {
        meetingRoomCompTotal += meetingRoom.composition
        const explainerElement = document.getElementById(`meetingRoomExplainer${index}`);
        const qtyElement = document.getElementById(`meetingRoomQty${index}`);
        if (meetingRoom.composition != null) {
          if (explainerElement && qtyElement) {
            explainerElement.textContent = `${meetingRoom.composition}% of meeting room seats will be a ${meetingRoom.fullName}`;
            qtyElement.textContent = `${Math.max(1, meetingRoom.qty.initialQty)} room${meetingRoom.qty.initialQty === 1 ? '' : 's'} ${(meetingRoom.qty.escalations && meetingRoom.qty.escalations > 0) ? '+ '+meetingRoom.qty.escalations+' escalation' : ''}`;
          }
        } else {
          allMeetingHasComposition = false;
        }
        
        const warningMeetingRoomCompTotal = document.getElementById('warningMeetingRoomCompTotal')
        
        if (meetingRoomCompTotal != 100) {
          // If the total composition does not add up to 100%, show the warning and update its message
          warningMeetingRoomCompTotal.classList.add('d-block');
          warningMeetingRoomCompTotal.classList.remove('d-none');
          warningMeetingRoomCompTotal.textContent = `Composition of meeting rooms does not add up to 100%. Currently: ${meetingRoomCompTotal}%`;
        } else {
          // If the total composition equals 100%, hide the warning
          warningMeetingRoomCompTotal.classList.remove('d-block');
          warningMeetingRoomCompTotal.classList.add('d-none');
        }
        
      });

      //// Open Collaboration
      const warningMeetingRoomComps = document.getElementById('warningMeetingRoomComps')
      if (allMeetingHasComposition === false) {
        warningMeetingRoomComps.classList.add('d-block');
        warningMeetingRoomComps.classList.remove('d-none');
      } else {
        warningMeetingRoomComps.classList.add('d-none');
        warningMeetingRoomComps.classList.remove('d-block');
      }

    
      let allOpenHasComposition = true;
      areaData.openCollab.array.forEach((openCollab, index) => {
        openCollabCompTotal += openCollab.composition
        const explainerElement = document.getElementById(`openCollabExplainer${index}`);
        const qtyElement = document.getElementById(`openCollabQty${index}`);
        if (openCollab.composition != null) {
          if (explainerElement && qtyElement) {
            explainerElement.textContent = `${openCollab.composition}% of meeting room seats will be a ${openCollab.fullName}`;
            qtyElement.textContent = `${Math.max(1, openCollab.qty.initialQty)} room${openCollab.qty.initialQty === 1 ? '' : 's'} ${(openCollab.qty.escalations && meetingRoom.qty.escalations > 0) ? '+ '+openCollab.qty.escalations+' escalation' : ''}`;
          } 
        } else {
          allOpenHasComposition = false;
        }
        
        const warningMeetingOpenCollabTotal = document.getElementById('warningOpenCollabCompTotal')
        
        if (openCollabCompTotal != 100) {
          // If the total composition does not add up to 100%, show the warning and update its message
          warningMeetingOpenCollabTotal.classList.add('d-block');
          warningMeetingOpenCollabTotal.classList.remove('d-none');
          warningMeetingOpenCollabTotal.textContent = `Composition of open collaboration does not add up to 100%. Currently: ${openCollabCompTotal}%`;
        } else {
          // If the total composition equals 100%, hide the warning
          warningMeetingOpenCollabTotal.classList.remove('d-block');
          warningMeetingOpenCollabTotal.classList.add('d-none');
        }
      });
      
      const warningOpenCollabComps = document.getElementById('warningOpenCollabComps')
      if (allOpenHasComposition === false) {
        warningOpenCollabComps.classList.add('d-block');
        warningOpenCollabComps.classList.remove('d-none');
      } else {
        warningOpenCollabComps.classList.add('d-none');
        warningOpenCollabComps.classList.remove('d-block');
      }

      console.log("all open has composition: ",allOpenHasComposition)
      console.log("all meeting has composition: ",allMeetingHasComposition)

      if (allOpenHasComposition === true && allMeetingHasComposition === true ) {
        console.log("Hiding stuff")
        const missingInfobadge = document.querySelector('.missingCollabInfo')
        if (openCollabCompTotal === 100 && meetingRoomCompTotal === 100) {
          missingInfobadge.classList.add('d-none')
          document.querySelectorAll('.missingCompInfo').forEach(badge => {
            badge.classList.add('d-none');
          })
        } else {
          missingInfobadge.classList.remove('d-none')
          missingInfobadge.innerText = "Not fully allocated"
        }
      }

    })
    .then(data => {
        // Optional: process or log the first GET request data
        console.log("Get Space Info")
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
      // console.log("Space Data:")
      // console.log(space)

      let categoryTotalId = `categoryTotal-${space.space.category.replace(/\s+/g, '-')}`;
      let categoryTotalElement = document.getElementById(categoryTotalId);
      if (categoryTotalElement) {
        categoryTotalElement.innerText = space.categoryTotal.toLocaleString("en-us");
      }

      let selector = `#space-${spaceId} .allocationDescription`;
      let allocationDescription = document.querySelector(selector);
      selector = `#space-${spaceId} .otherAllocationDescription`;
      let alternativeAllocationDescription = document.querySelector(selector);
      if (space.space.usePrimary === true) {
        console.log("Switch to primary")
        allocationDescription.textContent = `${space.space.primaryAllocationDescription}`
        alternativeAllocationDescription.textContent = `${space.alternativeAllocationDescription}`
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
      // Don't forget to add event listeners !!!!!!!!!!!!!!!!!
      const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
      const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));

      showAlert(`Allocation updated`, 'success');
    })
    .catch(error => {
      showAlert(`Error updating allocation`, 'danger');
      // 'Error updating collaboration space: '
    })
    .finally(() => {
      endOperation();
    });
  }

  // Collaboration Stuff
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
        }, 2000); // Adjust the delay as needed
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
        showAlert('Scenario assumption updated successfully', 'success');
        console.log("First get")
        // Initial fetch to potentially allow backend processes to complete
        const urlGet = `/api/user/projects/${projectId}/scenarios/${scenarioId}/area`;
        return fetch(urlGet, {
            method: 'GET',
            headers: {
                'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
            }
        });
    })
    .then(response => response.json()) // Assuming this fetch is successful but might not get the latest
    .then(data => {
        // Optional: process or log the first GET request data
      console.log("Second get")
        // Second fetch, hoping backend processing has completed
        return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/area`, {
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
    .then(areaData => {
      // console.log("AREA DATA RECEIVED", areaData);
      document.getElementById('actualAreaDisplay').textContent = `${Math.round(areaData.dynamicArea).toLocaleString("en-US")} ${areaData.unitOfMeasurement === "Square Feet" ? 'RSF' : 'RSqM'}`;
      
      let estimatedFloors;
      if (Math.ceil(areaData.dynamicArea / areaPerFloor) > Math.floor(areaData.dynamicArea / areaPerFloor)) {
        if (Math.floor(areaData.dynamicArea / areaPerFloor) === 0) {
          estimatedFloors = "Estimated Number of Floors: 1";
        } else {
          estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)} - ${Math.ceil(areaData.dynamicArea / areaPerFloor)}`;
        }
      } else {
        estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)}`;
      }

      document.getElementById("estNumFloors").textContent = estimatedFloors;

      document.getElementById('projectedHeadcountDisplay').textContent = `${areaData.dynamicHeadcount} people | ${areaData.totalSeats} Seats`;
      
      let meetingRoomCompTotal = 0;
      let openCollabCompTotal = 0;

      // Collab Stuff
      //// Meeting Rooms 
      let allMeetingHasComposition = true;
      areaData.meetingRooms.array.forEach((meetingRoom, index) => {
        meetingRoomCompTotal += meetingRoom.composition
        const explainerElement = document.getElementById(`meetingRoomExplainer${index}`);
        const qtyElement = document.getElementById(`meetingRoomQty${index}`);
        console.log("meeting room composition:", meetingRoom.composition)
        if (meetingRoom.composition != null && meetingRoom.composition > 0) {
          if (explainerElement && qtyElement) {
            explainerElement.textContent = `${meetingRoom.composition}% of meeting room seats will be a ${meetingRoom.fullName}`;
            qtyElement.textContent = `${Math.max(1, meetingRoom.qty.initialQty)} room${meetingRoom.qty.initialQty === 1 ? '' : 's'} ${(meetingRoom.qty.escalations && meetingRoom.qty.escalations > 0) ? '+ '+meetingRoom.qty.escalations+' escalation' : ''}`;
          }
        } else {
          allMeetingHasComposition = false;
        }
        
        const warningMeetingRoomCompTotal = document.getElementById('warningMeetingRoomCompTotal')
        
        if (meetingRoomCompTotal != 100) {
          // If the total composition does not add up to 100%, show the warning and update its message
          warningMeetingRoomCompTotal.classList.add('d-block');
          warningMeetingRoomCompTotal.classList.remove('d-none');
          warningMeetingRoomCompTotal.textContent = `Composition of meeting rooms does not add up to 100%. Currently: ${meetingRoomCompTotal}%`;
        } else {
          // If the total composition equals 100%, hide the warning
          warningMeetingRoomCompTotal.classList.remove('d-block');
          warningMeetingRoomCompTotal.classList.add('d-none');
        }
        
      });

      //// Open Collaboration
      const warningMeetingRoomComps = document.getElementById('warningMeetingRoomComps')
      if (allMeetingHasComposition === false) {
        warningMeetingRoomComps.classList.add('d-block');
        warningMeetingRoomComps.classList.remove('d-none');
      } else {
        warningMeetingRoomComps.classList.add('d-none');
        warningMeetingRoomComps.classList.remove('d-block');
      }

    
      let allOpenHasComposition = true;
      areaData.openCollab.array.forEach((openCollab, index) => {
        openCollabCompTotal += openCollab.composition
        const explainerElement = document.getElementById(`openCollabExplainer${index}`);
        const qtyElement = document.getElementById(`openCollabQty${index}`);
        if (openCollab.composition != null && openCollab.composition > 0) {
          if (explainerElement && qtyElement) {
            explainerElement.textContent = `${openCollab.composition}% of meeting room seats will be a ${openCollab.fullName}`;
            qtyElement.textContent = `${Math.max(1, openCollab.qty.initialQty)} room${openCollab.qty.initialQty === 1 ? '' : 's'} ${(openCollab.qty.escalations && meetingRoom.qty.escalations > 0) ? '+ '+openCollab.qty.escalations+' escalation' : ''}`;
          } 
        } else {
          allOpenHasComposition = false;
        }
        
        const warningMeetingOpenCollabTotal = document.getElementById('warningOpenCollabCompTotal')
        
        if (openCollabCompTotal != 100) {
          // If the total composition does not add up to 100%, show the warning and update its message
          warningMeetingOpenCollabTotal.classList.add('d-block');
          warningMeetingOpenCollabTotal.classList.remove('d-none');
          warningMeetingOpenCollabTotal.textContent = `Composition of open collaboration does not add up to 100%. Currently: ${openCollabCompTotal}%`;
        } else {
          // If the total composition equals 100%, hide the warning
          warningMeetingOpenCollabTotal.classList.remove('d-block');
          warningMeetingOpenCollabTotal.classList.add('d-none');
        }
      });
      
      const warningOpenCollabComps = document.getElementById('warningOpenCollabComps')
      if (allOpenHasComposition === false) {
        warningOpenCollabComps.classList.add('d-block');
        warningOpenCollabComps.classList.remove('d-none');
      } else {
        warningOpenCollabComps.classList.add('d-none');
        warningOpenCollabComps.classList.remove('d-block');
      }

      // console.log("all open has composition: ",allOpenHasComposition)
      // console.log("all meeting has composition: ",allMeetingHasComposition) 

      // Remove "Missing Composition" buttons for meetingRooms with composition
      areaData.meetingRooms.array.forEach((meetingRoom) => {
        if (meetingRoom.composition != null && meetingRoom.composition > 0) { // Check if the meetingRoom has a composition
          const missingCompBtn = document.getElementById(`missingCompWarning-${meetingRoom._id}`);
          if (missingCompBtn) missingCompBtn.remove(); // Remove the button if it exists
        }
      });

      // Remove "Missing Composition" buttons for openCollab spaces with composition
      areaData.openCollab.array.forEach((openCollab) => {
        if (openCollab.composition != null && openCollab.composition > 0 ) { // Check if the openCollab space has a composition
          const missingCompBtn = document.getElementById(`missingCompWarning-${openCollab._id}`);
          if (missingCompBtn) missingCompBtn.remove(); // Remove the button if it exists
        }
      });
      // Don't forget to add event listeners !!!!!!!!!!!!!!!!!

      if (allOpenHasComposition === true && allMeetingHasComposition === true ) {
        console.log("Hiding stuff")
        const missingInfobadge = document.querySelector('.missingCollabInfo')
        if (openCollabCompTotal === 100 && meetingRoomCompTotal === 100) {
          missingInfobadge.classList.add('d-none')
          document.querySelectorAll('.missingCompInfo').forEach(badge => {
            badge.classList.add('d-none');
          })
        } else {
          missingInfobadge.classList.remove('d-none')
          missingInfobadge.innerText = "Not fully allocated"
        }
      }

      if (areaData.collaborationAllocation === "Allocation Ratio") {
        const missingInfobadge = document.querySelector('.missingCollabInfo')
        missingInfobadge.classList.add('d-none')
        document.querySelectorAll('.missingCompInfo').forEach(badge => {
          badge.classList.add('d-none');
        })
      }
    
      const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
      const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));

      showAlert(`Collaboration composition updated`, 'success');
    })
    .catch(error => {
      console.log(error)
      showAlert(`Error updating collaboration composition`, 'danger');
    })
    .finally(() => {
      endOperation();
      unlockInputs('collaborationComposition')
    });
  }

  // Update Meeting Room Table
  function updateMeetingRoomsTable(meetingRooms) {
    const table = document.getElementById('meetingRoomsTable');
    const tbody = table.querySelector('tbody');
    const thead = table.querySelector('thead');

    // Assuming `missingMeetingRoomData` and `meetingRoomCompositionTotal` are known or calculated
    const missingMeetingRoomData = meetingRooms.array.some(room => !room.composition || room.composition <= 0);
    const meetingRoomCompositionTotal = meetingRooms.array.reduce((total, room) => total + (room.composition || 0), 0);

    // Clear existing table content except the first header row
    thead.querySelectorAll('tr:not(:first-child)').forEach(tr => tr.remove());
    tbody.innerHTML = '';

    // Header row for room names
    const headerRow = document.createElement('tr');
    const emptyHeaderCell = document.createElement('th'); // Placeholder for alignment
    headerRow.appendChild(emptyHeaderCell);

    meetingRooms.array.forEach((room, i) => {
        const missing = !(room.composition >= 0 && room.composition != null);
        const th = document.createElement('th');
        th.className = 'py-0 text-center bottomBorder';
        th.innerHTML = `<a class="h6" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${room._id}">${room.fullName}</a> <div class="p">(${room.seats} seats per room)</div>` + (missing ? "<div class='btn btn-danger btn-sm my-1 py-1'>Missing Composition</div>" : '');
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

    let backupComposition = missingMeetingRoomData ? (100 / meetingRooms.array.length) : 0;

    meetingRooms.array.forEach((room, i) => {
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
        const calculatedQty = Math.max(1, Math.round((meetingRooms.seatTarget * (isMissingComposition ? (backupComposition / 100) : room.composition / 100)) / room.seats));
        qtyTd.innerHTML = `<strong>${calculatedQty} room${calculatedQty === 1 ? '' : 's'} ${room.qty.escalations && room.qty.escalations > 0 ? '+ ' + room.qty.escalations + ' escalation' : ''}</strong>`;
        qtyRow.appendChild(qtyTd);
    });

    tbody.appendChild(compositionRow);
    tbody.appendChild(qtyRow);

    
  }

  // Update Open Collab Table
  function updateOpenCollabTable(openCollab) {
      const table = document.getElementById('openCollabTable'); // Consider renaming this ID to match openCollab context
      const tbody = table.querySelector('tbody');
      const thead = table.querySelector('thead');

      // Assuming `missingOpenCollabData` and `openCollabCompositionTotal` are known or calculated
      const missingOpenCollabData = openCollab.array.some(setting => !setting.composition || setting.composition <= 0);
      const openCollabCompositionTotal = openCollab.array.reduce((total, setting) => total + (setting.composition || 0), 0);

      // Clear existing table content except the first header row
      thead.querySelectorAll('tr:not(:first-child)').forEach(tr => tr.remove());
      tbody.innerHTML = '';

      // Header row for setting names
      const headerRow = document.createElement('tr');
      const emptyHeaderCell = document.createElement('th'); // Placeholder for alignment
      headerRow.appendChild(emptyHeaderCell);

      openCollab.array.forEach((setting, i) => {
          const missing = !(setting.composition >= 0 && setting.composition != null);
          const th = document.createElement('th');
          th.className = 'py-0 text-center bottomBorder';
          th.innerHTML = `<a class="h6" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${setting._id}">${setting.fullName}</a> <div class="p">(${setting.seats} seats per setting)</div>` + (missing ? "<div class='btn btn-danger btn-sm my-1 py-1'>Missing Composition</div>" : '');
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

      let backupComposition = missingOpenCollabData ? (100 / openCollab.array.length) : 0;

      openCollab.array.forEach((setting, i) => {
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
          const calculatedQty = Math.max(1, Math.round((openCollab.seatTarget * (isMissingComposition ? (backupComposition / 100) : setting.composition / 100)) / setting.seats));
          qtyTd.innerHTML = `<strong>${calculatedQty} setting${calculatedQty === 1 ? '' : 's'} ${setting.qty.escalations && setting.qty.escalations > 0 ? '+ ' + setting.qty.escalations + ' escalation' : ''}</strong>`;
          qtyRow.appendChild(qtyTd);
      });

      tbody.appendChild(compositionRow);
      tbody.appendChild(qtyRow);
  }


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
        }, 2000); // Adjust the delay as needed
      });
    });
  }

  

  async function updateScenarioSettings() {
    if (!beginOperation()) {
      // If beginOperation returns false, it means an operation is already in progress.
      return;
    }
    lockInputs('scenario-setting')
    lockInputs('advancedIndividual')
    showAlert('Updating scenario settings...', 'primary', true);

    const somethingWasBlank = preventBlankInputs();

    if (somethingWasBlank) {
      showAlert("Please don't leave assumptions blank.", 'warning');
      unlockInputs('scenario-setting');
      unlockInputs('advancedIndividual')
      endOperation();
      return
    } else {
      console.log("Nothing was blank")
    }

    let collaborationAllocation;
    // Directly retrieve the currently selected value for collaboration allocation
    const selectedCollaborationAllocation = document.querySelector('input[name="scenario[designAssumptions][collaborationAllocation]"]:checked').value;
    console.log("Selected Collaboration Allocation: ", selectedCollaborationAllocation);

    const scenarioData = {
      scenario: {
        targetArea: {
          area: parseFloat(document.getElementById('targetArea').value.replace(/,/g, ''))
        },
        designAssumptions: {},
        defaultSeating: {
          percentAssigned: document.getElementById('seatAssignmentInput').value,
          dsr: document.getElementById('levelOfSharingInput').value,
          assignedPercentEnclosed: document.getElementById('assignedPopulationInput').value,
          sharedPercentEnclosed: document.getElementById('sharingPopulationInput').value,
        }
      },
      defaultWorkstation: document.getElementById('defaultWorkstation').value,
      defaultOffice: document.getElementById('defaultOffice').value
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

    function getSelectedRadioValue(name) {
      const radios = document.querySelectorAll(`input[name="${name}"]`);
      for (let radio of radios) {
          if (radio.checked) {
              return radio.value;
          }
      }
      return null; // or a default value if needed
    }
    
    const individualAllocation = getSelectedRadioValue('scenario[designAssumptions][individualAllocation]')

    scenarioData.scenario.designAssumptions.individualAllocation = individualAllocation;

    const newCollaborationAllocation = scenarioData.scenario.designAssumptions.collaborationAllocation;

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

    const urlPut = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/assumptions`;

    fetch(urlPut, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
        },
        body: JSON.stringify(scenarioData),
    })
    .then(response => {
      return response.json().then(data => ({
          status: response.status,
          ok: response.ok,
          body: data
      }));
    })
    .then(({ status, ok, body }) => {
      console.log("data:", body);
  
      // Check for backend success message
      if (!ok || !body.success) {
          showAlert(body.message || 'Error updating scenario settings', 'danger');
          unlockInputs('scenario-setting');
          endOperation();
          throw new Error(body.message || `HTTP Error ${status}`);
      }

      showAlert('Scenario assumption updated successfully', 'success');
      
      // Initial fetch to potentially allow backend processes to complete
      const urlGet = `/api/user/projects/${projectId}/scenarios/${scenarioId}/area`;
      return fetch(urlGet, {
          method: 'GET',
          headers: {
              'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
          }
      });
    })
    .then(response => response.json()) // Assuming this fetch is successful but might not get the latest
    .then(data => {
        // Optional: process or log the first GET request data
    
        // Second fetch, hoping backend processing has completed
        return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/area`, {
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
    .then(areaData => {
        console.log("AREA DATA RECEIVED", areaData);
        document.getElementById('actualAreaDisplay').textContent = `${Math.round(areaData.dynamicArea).toLocaleString("en-US")} ${areaData.unitOfMeasurement === "Square Feet" ? 'RSF' : 'RSqM'}`;
        
        let estimatedFloors;
        if (Math.ceil(areaData.dynamicArea / areaPerFloor) > Math.floor(areaData.dynamicArea / areaPerFloor)) {
          if (Math.floor(areaData.dynamicArea / areaPerFloor) === 0) {
            estimatedFloors = "Estimated Number of Floors: 1";
          } else {
            estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)} - ${Math.ceil(areaData.dynamicArea / areaPerFloor)}`;
          }
        } else {
          estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)}`;
        }
  
        document.getElementById("estNumFloors").textContent = estimatedFloors;

        document.getElementById('projectedHeadcountDisplay').textContent = `${areaData.dynamicHeadcount} people | ${areaData.totalSeats} Seats`;
        document.getElementById('meetingRoomSeatTarget').textContent = `Targeting ${areaData.meetingRooms.seatTarget} seats`;
        document.getElementById('openCollabSeatsTarget').textContent = `Targeting ${areaData.openCollab.seatTarget} seats`;
        
        collaborationAllocation = areaData.collaborationAllocation;

        if (collaborationAllocation === "Target Collaboration Ratio") {

          let meetingRoomCompTotal = 0;
          let openCollabCompTotal = 0;

          // Collab Stuff
          //// Meeting Rooms 
          let allMeetingHasComposition = true;
          areaData.meetingRooms.array.forEach((meetingRoom, index) => {
            meetingRoomCompTotal += meetingRoom.composition
            const explainerElement = document.getElementById(`meetingRoomExplainer${index}`);
            const qtyElement = document.getElementById(`meetingRoomQty${index}`);
            if (meetingRoom.composition != null) {
              if (explainerElement && qtyElement) {
                explainerElement.textContent = `${meetingRoom.composition}% of meeting room seats will be a ${meetingRoom.fullName}`;
                qtyElement.textContent = `${Math.max(1, meetingRoom.qty.initialQty)} room${meetingRoom.qty.initialQty === 1 ? '' : 's'} ${(meetingRoom.qty.escalations && meetingRoom.qty.escalations > 0) ? '+ '+meetingRoom.qty.escalations+' escalation' : ''}`;
              }
            } else {
              allMeetingHasComposition = false;
            }
            
            const warningMeetingRoomCompTotal = document.getElementById('warningMeetingRoomCompTotal')
            
            if (meetingRoomCompTotal != 100) {
              // If the total composition does not add up to 100%, show the warning and update its message
              warningMeetingRoomCompTotal.classList.add('d-block');
              warningMeetingRoomCompTotal.classList.remove('d-none');
              warningMeetingRoomCompTotal.textContent = `Composition of meeting rooms does not add up to 100%. Currently: ${meetingRoomCompTotal}%`;
            } else {
              // If the total composition equals 100%, hide the warning
              warningMeetingRoomCompTotal.classList.remove('d-block');
              warningMeetingRoomCompTotal.classList.add('d-none');
            }
            
          });

          //// Open Collaboration
          const warningMeetingRoomComps = document.getElementById('warningMeetingRoomComps')
          if (allMeetingHasComposition === false) {
            warningMeetingRoomComps.classList.add('d-block');
            warningMeetingRoomComps.classList.remove('d-none');
          } else {
            warningMeetingRoomComps.classList.add('d-none');
            warningMeetingRoomComps.classList.remove('d-block');
          }

        
          let allOpenHasComposition = true;
          areaData.openCollab.array.forEach((openCollab, index) => {
            openCollabCompTotal += openCollab.composition
            const explainerElement = document.getElementById(`openCollabExplainer${index}`);
            const qtyElement = document.getElementById(`openCollabQty${index}`);
            if (openCollab.composition != null) {
              if (explainerElement && qtyElement) {
                explainerElement.textContent = `${openCollab.composition}% of open collaboration seats will be a ${openCollab.fullName}`;
                qtyElement.textContent = `${Math.max(1, openCollab.qty.initialQty)} room${openCollab.qty.initialQty === 1 ? '' : 's'} ${(openCollab.qty.escalations && meetingRoom.qty.escalations > 0) ? '+ '+openCollab.qty.escalations+' escalation' : ''}`;
              } 
            } else {
              allOpenHasComposition = false;
            }
            
            const warningMeetingOpenCollabTotal = document.getElementById('warningOpenCollabCompTotal')
            
            if (openCollabCompTotal != 100) {
              // If the total composition does not add up to 100%, show the warning and update its message
              warningMeetingOpenCollabTotal.classList.add('d-block');
              warningMeetingOpenCollabTotal.classList.remove('d-none');
              warningMeetingOpenCollabTotal.textContent = `Composition of open collaboration does not add up to 100%. Currently: ${openCollabCompTotal}%`;
            } else {
              // If the total composition equals 100%, hide the warning
              warningMeetingOpenCollabTotal.classList.remove('d-block');
              warningMeetingOpenCollabTotal.classList.add('d-none');
            }
          });
          
          const warningOpenCollabComps = document.getElementById('warningOpenCollabComps')
          if (allOpenHasComposition === false) {
            warningOpenCollabComps.classList.add('d-block');
            warningOpenCollabComps.classList.remove('d-none');
          } else {
            warningOpenCollabComps.classList.add('d-none');
            warningOpenCollabComps.classList.remove('d-block');
          }
        } 

        let selector;
        let categoryTotals = {}
        areaData.spaces.forEach(s => {
          if (s.onByDefault === true) {
            selector = `#space-${s._id} .qty-badge`;
            let qtyBadgeElement = document.querySelector(selector);
            if (qtyBadgeElement) {
              qtyBadgeElement.textContent = `Qty: ${s.finalQty}`
            }

            selector = `#space-${s._id} .rsf-badge`;
            let rsfBadgeElement = document.querySelector(selector);
            if (rsfBadgeElement) {
              rsfBadgeElement.textContent = `${s.rentableArea.toLocaleString("en-us")} ${s.size.unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"}`   
            }

            // For categoryTotals
            if (!categoryTotals[s.category]) {
              categoryTotals[s.category] = s.rentableArea; // Initialize with the first rentableArea for this category
            } else {
              categoryTotals[s.category] += s.rentableArea; // Add to the existing total
            }
          }
        })

        // console.log("Category Totals: ")
        // console.log(categoryTotals)
        // Update the category totals for each card
        for (let category in categoryTotals) {
          if (category !== "Individual") {
            let categoryTotalId = `categoryTotal-${category.replace(/\s+/g, '-')}`;
            let categoryTotalElement = document.getElementById(categoryTotalId);
            if (categoryTotalElement) {
              categoryTotalElement.innerText = categoryTotals[category].toLocaleString("en-us");
            }
          }
        }

        // Don't forget to add event listeners !!!!!!!!!!!!!!!!!
        const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
        const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
    })
    .then(data => {
      console.log("Getting Space Info")
      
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
      // console.log("Collaboration Spaces Data:")
      // console.log(categorySpaces)
      
      // const space = categorySpaces.space
      const spaces = categorySpaces.spaces    
  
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
          newSpaceElement.className = 'ms-4 mt-3';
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
        
          let newSpaceElement = document.createElement('li');
          newSpaceElement.className = 'list-group-item justify-content-between align-items-start';
          newSpaceElement.id = spaceElementId;
          
          newSpaceElement.innerHTML = `
              <div class="ms-2 me-auto">
              <div class="row d-flex">
                <div class="col-9">
                  <div class="row">
                    <div class="col-12">
                      <p id="pointNineRem" class="mb-0"><span class="h6 fw-bold">${space.name}</span> ${space.size.size.toLocaleString("en-US")} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"} ${space.seats && space.seats > 0 ? `| ${space.seats} seats` : ''}</p>
                      ${space.style && space.size.dimensionL && space.size.dimensionW ? `
                        <div class="additional-info mt-0 mb-1">
                          <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
                          <span class="badge text-bg-light">${space.size.dimensionL}x${space.size.dimensionW}</span>
                        </div>
                      ` : space.style ? `
                        <div class="additional-info mt-0 mb-1">
                          <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
                        </div>
                      ` : space.size.dimensionL && space.size.dimensionW ? `
                        <div class="additional-info mt-0 mb-1">
                          <span class="badge text-bg-light">${space.size.dimensionL}x${space.size.dimensionW}</span>
                        </div>
                      ` : ''}
                      ${space.category === "Collaboration" && categorySpaces.collaborationAllocation === "Target Collaboration Ratio" ? space.composition != null ? `
                        ${space.composition}% of <u>${space.subcategory} seats</u> will be a${['a', 'e', 'i', 'o', 'u'].includes(space.name[0].toLowerCase()) ? 'n' : ''} ${space.name}
                      ` : `
                        <span class='btn btn-danger btn-sm m-0 p-1'>Missing Composition Info</span>
                      ` : space.usePrimary ? `
                        <span class="allocationDescription">${space.primaryAllocationDescription}</span>
                      ` : `
                        <span class="allocationDescription">${space.alternativeAllocationDescription}</span>
                      `}
                    </div>  
                    <div class="col-12">
                      <!-- Additional Info (hidden initially) -->
                      <div class="additional-info">
                        <div class="row">
                          ${space.usePrimary ? space.alternativeAllocation && space.alternativeAllocation.x > 0 && space.alternativeAllocation.y > 0 && space.alternativeAllocation.allocationUnit.length > 0 ? `
                            <hr class="mt-1 mb-0">
                            <p id="pointNineRem" class="text-secondary">Or: <span class="otherAllocationDescription">${space.alternativeAllocationDescription}</span> <i class="fa-solid fa-shuffle toggleAllocation" data-bs-toggle="tooltip" data-bs-title="Switch to this allocation" data-space-id="${space._id}"></i></p>
                          ` : '' : space.primaryAllocation && space.primaryAllocation.x > 0 && space.primaryAllocation.y > 0 && space.primaryAllocation.allocationUnit.length > 0 ? `
                            <hr class="mt-1 mb-0">
                            <p id="pointNineRem" class="text-secondary">Or: <span class="otherAllocationDescription">${space.primaryAllocationDescription}</span> <i class="fa-solid fa-shuffle toggleAllocation" data-bs-toggle="tooltip" data-bs-title="Switch to this allocation" data-space-id="${space._id}"></i></p>
                          ` : ''}
                        </div>
                        
                        <a data-bs-toggle="tooltip" title="View Space Details" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space._id}" style="text-decoration: none" class="badge text-bg-secondary">View</a>
                        
                          ${!(space.category === "Collaboration") || !((space.openEnclosed === "Enclosed" && space.onByDefault === true && categorySpaces.numMeetingRoomsOn === 1) || (space.openEnclosed === "Open" && space.onByDefault === true && categorySpaces.numOpenCollabsOn === 1)) ? `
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
            </div>
        
          `
          
          olElement.appendChild(newSpaceElement);
  
          const decrementButton = newSpaceElement.querySelector('.decrement');
          if (decrementButton) {
              decrementButton.addEventListener('click', function() {
                  const spaceId = this.getAttribute('data-space-id');
                  showAlert('Updating quantity...', 'primary', true);
                  updateEscalations(projectId, scenarioId, spaceId, -1);
              });
          }
  
          const incrementButton = newSpaceElement.querySelector('.increment');
          if (incrementButton) {
              incrementButton.addEventListener('click', function() {
                  const spaceId = this.getAttribute('data-space-id');
                  showAlert('Updating quantity...', 'primary', true);
                  updateEscalations(projectId, scenarioId, spaceId, 1);
              });
          }
  
          const toggleButton = newSpaceElement.querySelector('.toggleAllocation');
          if (toggleButton) {
              toggleButton.addEventListener('click', function() {
                  const spaceId = this.getAttribute('data-space-id');
                  showAlert('Updating allocation...', 'primary', true);
                  togglePrimaryUse(spaceId);
              });
          }
  
          const removeSpace = newSpaceElement.querySelector('.removeSpace');
          if (removeSpace) {
            removeSpace.addEventListener('click', function() {
                  const spaceId = this.getAttribute('data-space-id');
                  showAlert('Updating space...', 'primary', true);
                  toggleOnByDefault(spaceId);
              });
          }
        })
      });  
      
      showAlert('Scenario settings updated', 'success');
    })
    .catch(error => {
      // Check if the error was thrown with a custom message
      const errorMessage = error.message || 'Error updating scenario settings';
      showAlert(errorMessage, 'danger');
      console.error("Error:", error);
    })
    .finally(() => {
      unlockInputs('scenario-setting')
      unlockInputs('advancedIndividual')
      endOperation();

      if (newCollaborationAllocation === "Allocation Ratio" && planningMethodology === "Advanced") {
        location.reload();
      }
    });
  }


  

  async function saveAdvancedIndividual(scenarioId) {
    if (!beginOperation()) {
      // If beginOperation returns false, it means an operation is already in progress.
      return;
    }
    lockInputs('scenario-setting')
    lockInputs('advancedIndividual')
    showAlert('Updating assumptions...', 'primary', true);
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
        showAlert("Saved", "success");
        return data; // Return the data to be used in the next then block
    })
    .then(data => {
        if (document.getElementById('individualAdvanced').checked) {
            console.log("Confirmed we're using advanced assumptions");
    
            if (assignedTotal !== 100 && document.getElementById("seatAssignmentInput").value !== 0) {
                if (sharedTotal !== 100 && document.getElementById("seatAssignmentInput").value !== 0 && document.getElementById("levelOfSharingInput").value > 1) {
                    showAlert('Incomplete composition information: Both your assigned and sharing populations are missing composition information. Make sure that the percentages total to 100%', 'danger');
                    return Promise.reject(new Error('Incomplete composition information: Both your assigned and sharing populations are missing composition information. Make sure that the percentages total to 100%'));
                } else {
                    showAlert('Incomplete composition information: Your assigned population is missing composition information. Make sure that the percentages total to 100%', 'danger');
                    return Promise.reject(new Error('Incomplete composition information: Your assigned population is missing composition information. Make sure that the percentages total to 100%'));
                }
            } else if (sharedTotal !== 100 && document.getElementById("seatAssignmentInput").value !== 0 && document.getElementById("levelOfSharingInput").value > 1) {
                showAlert('Incomplete composition information: Your sharing population is missing composition information. Make sure that the percentages total to 100%', 'danger');
                return Promise.reject(new Error('Incomplete composition information: Your sharing population is missing composition information. Make sure that the percentages total to 100%'));
            }
        }
    
        console.log("Got Passed Filters");
        
        // Optional: process or log the first GET request data
        showAlert('Now recalculating actual area, headcount and seats...', 'primary', true);
        // Second fetch, hoping backend processing has completed
        return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/area`, {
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
    .then(areaData => {
        console.log("AREA DATA RECEIVED", areaData);
        document.getElementById('actualAreaDisplay').textContent = `${Math.round(areaData.dynamicArea).toLocaleString("en-US")} ${areaData.unitOfMeasurement === "Square Feet" ? 'RSF' : 'RSqM'}`;
        
        let estimatedFloors;
        if (Math.ceil(areaData.dynamicArea / areaPerFloor) > Math.floor(areaData.dynamicArea / areaPerFloor)) {
          if (Math.floor(areaData.dynamicArea / areaPerFloor) === 0) {
            estimatedFloors = "Estimated Number of Floors: 1";
          } else {
            estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)} - ${Math.ceil(areaData.dynamicArea / areaPerFloor)}`;
          }
        } else {
          estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)}`;
        }
  
        document.getElementById("estNumFloors").textContent = estimatedFloors;

        document.getElementById('projectedHeadcountDisplay').textContent = `${areaData.dynamicHeadcount} people | ${areaData.totalSeats} Seats`;
        document.getElementById('meetingRoomSeatTarget').textContent = `Targeting ${areaData.meetingRooms.seatTarget} seats`;
        document.getElementById('openCollabSeatsTarget').textContent = `Targeting ${areaData.openCollab.seatTarget} seats`;
        
        collaborationAllocation = areaData.collaborationAllocation;

        if (collaborationAllocation === "Target Collaboration Ratio") {
            // (Your existing logic for handling meeting rooms and open collaboration seats)
        } 

        let selector;
        let categoryTotals = {};
        areaData.spaces.forEach(s => {
          if (s.onByDefault === true) {
            selector = `#space-${s._id} .qty-badge`;
            let qtyBadgeElement = document.querySelector(selector);
            if (qtyBadgeElement) {
              qtyBadgeElement.textContent = `Qty: ${s.finalQty}`;
            }

            selector = `#space-${s._id} .rsf-badge`;
            let rsfBadgeElement = document.querySelector(selector);
            if (rsfBadgeElement) {
              rsfBadgeElement.textContent = `${s.rentableArea.toLocaleString("en-us")} ${s.size.unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"}`;   
            }

            // For categoryTotals
            if (!categoryTotals[s.category]) {
              categoryTotals[s.category] = s.rentableArea; // Initialize with the first rentableArea for this category
            } else {
              categoryTotals[s.category] += s.rentableArea; // Add to the existing total
            }
          }
        });

        // Update the category totals for each card
        for (let category in categoryTotals) {
          if (category !== "Individual") {
            let categoryTotalId = `categoryTotal-${category.replace(/\s+/g, '-')}`;
            let categoryTotalElement = document.getElementById(categoryTotalId);
            if (categoryTotalElement) {
              categoryTotalElement.innerText = categoryTotals[category].toLocaleString("en-us");
            }
          }
        }

        // Add event listeners
        const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
        const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));

        showAlert("Scenario recalculated successfully", "success");
    })
    .catch(error => {
      showAlert(`Error recalculating actual area, headcount and seats: ${error.message}`, "danger");
      console.log("Error: ", error);
    })
    .finally(() => {
      unlockInputs('scenario-setting')
      unlockInputs('advancedIndividual')
      endOperation();
    });
  }

  
  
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


  // Put request for individual seat allocation
  // UPDATE SCENARIO ASSUMPTIONS AUTO IN SCENARIO
  let scenarioDebounceTimer;

  document.addEventListener('DOMContentLoaded', () => {
    const scenarioInputs = document.querySelectorAll('.scenario-setting');
    scenarioInputs.forEach(input => {
      input.addEventListener('input', (event) => {
        clearTimeout(scenarioDebounceTimer);
        scenarioDebounceTimer = setTimeout(async () => {
          await updateScenarioSettings(); // Ensure this function is asynchronous
        }, 2000);
      });
    });

    document.querySelectorAll(".advancedIndividual").forEach(input => {
      input.addEventListener('input', () => {
        clearTimeout(scenarioDebounceTimer);
        scenarioDebounceTimer = setTimeout(async () => {
          await saveAdvancedIndividual(scenarioId); // Ensure this function is asynchronous
        }, 2500);
      })
    });
  });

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
      if (!(planningMethodology === "Advanced" && 
           (input.id === "levelOfSharingInput" || 
            input.id === "levelOfSharingSlider" ||
            input.id === "targetCollaborationRatio"))) {
        input.disabled = false; // Enable the input
      }
      // console.log("Input enabled: ", input);
    });
  }


////////////////////////////////
// Event Listeners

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

// Assigned Seat Percent
  // Number
  document.getElementById('seatAssignmentInput').addEventListener('input', function() {
    updateRangeInput('seatAssignmentSlider', this.value);
  });

  // Slider
  document.getElementById('seatAssignmentSlider').addEventListener('input', function() {
    updateTextInput('seatAssignmentInput', this.value);
  });

// Level of Sharing
  // Number
  // document.getElementById('levelOfSharingInput').addEventListener('input', function() {
  //   updateLevelOfSharing(this.value);
  // });

  document.getElementById('levelOfSharingInput').addEventListener('input', function() {
    document.getElementById('levelOfSharingSlider').value = this.value
    document.getElementById('sharingRatioText').innerText = `${this.value} people for every 1 individual seat (workstations + offices)`;
  });
  

  // Slider
  document.getElementById('levelOfSharingSlider').addEventListener('input', function() {
    document.getElementById('levelOfSharingInput').value = this.value
    document.getElementById('sharingRatioText').innerText = `${this.value} people for every 1 individual seat (workstations + offices)`;
  });

// Percent Offices - Assigned
  // Number
  document.getElementById('assignedPopulationInput').addEventListener('input', function() {
    updateRangeInput('assignedPopulationSlider', this.value);
  });

  // Slider
  document.getElementById('assignedPopulationSlider').addEventListener('input', function() {
    updateTextInput('assignedPopulationInput', this.value);
  });

// Percent Offices - Shared
  // Number
  document.getElementById('sharingPopulationInput').addEventListener('input', function() {
    updateRangeInput('sharingPopulationSlider', this.value);
  });

  // Slider
  document.getElementById('sharingPopulationSlider').addEventListener('input', function() {
    updateTextInput('sharingPopulationInput', this.value);
  });


// On-Click Evewnt Listeners
  document.querySelectorAll('.decrement').forEach(element => {
    element.addEventListener('click', function() {
      const spaceId = this.getAttribute('data-space-id');
      showAlert('Updating quantity...', 'primary', true);
      updateEscalations(projectId, scenarioId, spaceId, -1);
    });
  });

  document.querySelectorAll('.increment').forEach(element => {
    element.addEventListener('click', function() {
      const spaceId = this.getAttribute('data-space-id');
      showAlert('Updating quantity...', 'primary', true);
      updateEscalations(projectId, scenarioId, spaceId, 1);
    });
  });

  document.querySelectorAll('.toggleAllocation').forEach(element => {
    element.addEventListener('click', function() {
      const spaceId = this.getAttribute('data-space-id');
      showAlert('Updating allocation...', 'primary', true);
      togglePrimaryUse(spaceId);
    });
  });

  document.querySelectorAll('.removeSpace').forEach(element => {
    element.addEventListener('click', function() {
      const spaceId = this.getAttribute('data-space-id');
      showAlert('Updating space...', 'primary', true);
      toggleOnByDefault(spaceId);
    });
  });
  
//   Color the cards
  document.addEventListener('DOMContentLoaded', () => {
    letThereBeColor();
  });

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

    // console.log("CATEGORY COLORS: ")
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
  
// Prevent people from ever entering a negative number
// document.addEventListener("DOMContentLoaded", function() {
//   // Find all input elements of type number
//   const inputs = document.querySelectorAll('input[type="number"]');

//   // Add event listeners to each input
//   inputs.forEach(input => {
//       let lastValidValue = input.value; // Store the initial value
//       let timer; // Declare a timer variable for tracking the timeout

//       input.addEventListener('input', function() {
//           // Clear any existing timer when the input changes
//           clearTimeout(timer);

//           if (this.value < 0) {
//               showAlert("Important: Assumptions can't accept negative numbers.", "danger"); // Show alert
//               this.value = lastValidValue; // Revert to last valid value
//           } else if (this.value === '') {
//               // Set a timer to change the value to 0 if input is blank for 2 seconds
//               timer = setTimeout(() => {
//                   this.value = 0;
//                   lastValidValue = 0; // Update last valid value to 0
//               }, 1400);
//           } else {
//               lastValidValue = this.value; // Update last valid value if positive
//           }
//       });

//       // Also clear the timer when the input is no longer focused to avoid unexpected behavior
//       input.addEventListener('blur', function() {
//           clearTimeout(timer);
//           if (this.value === '') {
//               this.value = 0;
//               lastValidValue = 0;
//           }
//       });
//   });
// });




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
    const videoHTML = '<iframe width="100%" height="100%" src="https://www.youtube.com/embed/0TubIsjGaN0?si=WfFP7ObVMEL_xLJ-"   title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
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



//////////////////////////////////////////////////
// AI STUFF Below

// AI Testing
// Create Bootstrap modal instance


// // Show modal when the button is clicked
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
    const data = await fetchData("/poky/sortingHat", "POST", { chatHistory, pageSpecificPrompt: 'areaAssumptions' });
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
    const data = await fetchData("/poky/question/intent", "POST", { chatHistory, page: "areaAssumptions" });
    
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
    const data = await fetchData("/poky/question/answer", "POST", { chatHistory, intent, context, page: "areaAssumptions" });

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
    const data = await fetchData(`/user/projects/${projectId}/scenarios/${scenarioId}/area/ai-helper`, "POST", { chatHistory });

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

    // Display successful actions
    if (data.actions) {
      // If assigned composition is changing, zero them all out
      const isAdjustingAssignedComposition = data.actions.some(action =>
        action.action === "assignedComposition"
      );

      if (isAdjustingAssignedComposition) {
        // Zero out inputs
        document.querySelectorAll('.assignedCompositionInput').forEach(input => {
          input.value = 0;
        })
      }

      // If shared composition is changing, zero them all out
      const isAdjustingSharedComposition = data.actions.some(action =>
        action.action === "sharedComposition"
      );

      if (isAdjustingSharedComposition) {
        // Zero out inputs
        document.querySelectorAll('.sharedCompositionInput').forEach(input => {
          input.value = 0;
        })
      }

      let weUpdatedScenarioSettings = false;
      let weUpdatedAdvancedIndividualSeating = false;
      let weUpdatedWorkpoints = false;
      let weUpdatedCollabComposition = false;

      data.actions.forEach((a) => {
        const { action, data, moreData, message } = a
        
        // Feedback Message
        // const actionMessage = `${message} <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
        // addMessage(actionMessage, "ai", true);
        // chatHistory.push({ role: "assistant", content: actionMessage })

        // Update DOM
        switch (action) {
          case "collaborationAllocationMethod":
            const contentToHide = document.getElementById('contentToHide');  
          
            if (data.value === 'Allocation Ratio') {
              document.getElementById("allocationRatioRadio").checked = true 
              contentToHide.style.display = 'none';
    
              weUpdatedScenarioSettings = true;
            } else if (data.value === 'Target Collaboration Ratio') {
              document.getElementById("targetCollaborationRatioRadio").checked = true
              contentToHide.style.display = 'block';
              weUpdatedScenarioSettings = true;
            } else {
              console.error("Something went wrong setting collab allocation method.")
            }
            break;
          case "openCirculation": {
            const input = document.getElementById("openCircNumber")
            const slider = document.getElementById("openCircSlider")

            input.value = parseInt(data.value)
            slider.value = parseInt(data.value)
            weUpdatedScenarioSettings = true;
            break;
          }
          case "enclosedCirculation": {
            const input = document.getElementById("enclosedCircNumber")
            const slider = document.getElementById("enclosedCircSlider")

            input.value = parseInt(data.value)
            slider.value = parseInt(data.value)
            weUpdatedScenarioSettings = true;
            break;
          }
          case "lossFactor": {
            const input = document.getElementById("lossFactorNumber")
            const slider = document.getElementById("lossFactorSlider")

            input.value = parseInt(data.value)
            slider.value = parseInt(data.value)
            weUpdatedScenarioSettings = true;
            break;
          }
          case "floors": {
            const input = document.getElementById("floors")

            input.value = parseInt(data.value)

            weUpdatedScenarioSettings = true;
            break;
          }
          case "targetCollaborationRatio": {
            const input = document.getElementById("targetCollaborationRatio")
            input.value = parseFloat(data.value)
            weUpdatedScenarioSettings = true;
            break;
          }
          case "percentEnclosedCollaboration": {
            const input = document.getElementById("percentEnclosedCollaborationNumber")

            input.value = parseInt(data.value)
            weUpdatedScenarioSettings = true;
            break;
          }
          case "percentOpenCollaboration": {
            const input = document.getElementById("percentEnclosedCollaborationNumber")

            input.value = 100 - parseInt(data.value)
            weUpdatedScenarioSettings = true;
            break;
          }
          case "spaceComposition": {
            const spaceId = data.value
            const input = document.querySelector(`.collaborationComposition[space-id="${spaceId}"]`);

            input.value = parseInt(moreData.value)

            weUpdatedCollabComposition = true;
            break;
          }
          case 'individualAllocationMethod':
            if (data.value === 'Standard') {
              document.getElementById("individualStandard").checked = true
              // document.getElementById("advancedSeatingAllocationSection").classList.add("d-none")
              // document.getElementById("hideIfAdvanced").classList.add("d-none")

              weUpdatedScenarioSettings = true;
            } else if (data.value === 'Advanced') {
              document.getElementById("individualAdvanced").checked = true
              // document.getElementById("advancedSeatingAllocationSection").classList.remove("d-none")
              // document.getElementById("hideIfAdvanced").classList.remove("d-none")

              weUpdatedScenarioSettings = true;
              weUpdatedAdvancedIndividualSeating = true;
              
            } else {
              console.error("Something went wrong setting individual allocation method.")
            }
            break;
          case 'defaultWorkstation': {
            document.querySelector(`#defaultWorkstation`).value = data.value;
            weUpdatedScenarioSettings = true;
            break;
          }
          case 'defaultOffice': {
            document.querySelector(`#defaultOffice`).value = data.value;
            weUpdatedScenarioSettings = true;
            break;
          }
          case 'percentAssigned':
            document.getElementById("seatAssignmentInput").value = data.value  
            document.getElementById("seatAssignmentSlider").value = data.value  
            weUpdatedScenarioSettings = true;
            break;
          case 'percentEnclosedAssigned':
            document.getElementById("assignedPopulationInput").value = data.value  
            document.getElementById("assignedPopulationSlider").value = data.value  
            weUpdatedScenarioSettings = true;
            break;
          case 'percentEnclosedShared':
            document.getElementById("sharingPopulationInput").value = data.value  
            document.getElementById("sharingPopulationSlider").value = data.value  
            weUpdatedScenarioSettings = true;
            break;
          case 'dsr':
            document.getElementById("levelOfSharingInput").value = data.value  
            document.getElementById("levelOfSharingSlider").value = data.value  
            document.getElementById("sharingRatioText").innerText = `${data.value} people for every 1 individual seat (workstations + offices)`  
            weUpdatedScenarioSettings = true;
            break;
          case 'assignedComposition': {
            if (document.getElementById(`advancedAssignedWorkstation-${data.value}`)) {
              document.getElementById(`advancedAssignedWorkstation-${data.value}`).value = moreData.value
              weUpdatedAdvancedIndividualSeating = true;
            }
            if (document.getElementById(`advancedAssignedOffice-${data.value}`)) {
              document.getElementById(`advancedAssignedOffice-${data.value}`).value = moreData.value
              weUpdatedAdvancedIndividualSeating = true;
            }
            break;
          }
          case 'sharedComposition': {
            if (document.getElementById(`advancedSharedWorkstation-${data.value}`)) {
              document.getElementById(`advancedSharedWorkstation-${data.value}`).value = moreData.value
              weUpdatedAdvancedIndividualSeating = true;
            }
            if (document.getElementById(`advancedSharedOffice-${data.value}`)) {
              document.getElementById(`advancedSharedOffice-${data.value}`).value = moreData.value
              weUpdatedAdvancedIndividualSeating = true;
            }
            break;
          }
          case 'workpoint':
            // Find the input for 
            // if (found input) {}
            // Set field and update boolean
            weUpdatedWorkpoints = true;
            break;
          case 'spaceOnByDefault': {
            toggleOnByDefault(data.value)  
            
            break;
          }
          case 'spaceSpecificQty': {
            updateEscalations(projectId, scenarioId, data.value, moreData.value)
            break;
          }
          case 'spaceEscalation': {
            updateEscalations(projectId, scenarioId, data.value, moreData.value)  
            break;
          }
          case 'spaceToggleAllocation': {
            togglePrimaryUse(data.value)  
            break;
          }
          case 'targetArea': {
            document.getElementById("targetArea") = data.value
            weUpdatedScenarioSettings = true;
            break;
          }
          default: 
            console.log(`Something went wrong for ${action} action.`)
        }
      });

      if (weUpdatedScenarioSettings) {
        await updateScenarioSettings()
      }

      if (weUpdatedAdvancedIndividualSeating) {
        await saveAdvancedIndividual(scenarioId);
        updatePopulationTotal();
      }

      if (weUpdatedWorkpoints) {
        await saveWorkpoints();
      }

      if (weUpdatedCollabComposition) {
        await updateCollabComposition();
        setTimeout(async () => {
          await updateCollabSpacesCard();
        }, 2000); // 2 second delay before updateCollabSpacesCard runs
      }
      
    }
    
    if (data.message) {
      addMessage(data.message, "ai", true);  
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
  const numberInputs = document.querySelectorAll('input[type="number"][max="100"]');
  
  numberInputs.forEach(input => {
    input.addEventListener('input', () => {
      if (Number(input.value) > 100) {
        showAlert("Percent inputs can't be over 100%", "warning")
        input.value = 100;
      }
    });
  });

  const factors = document.querySelectorAll('input[type="number"][max="60"]');
  factors.forEach(input => {
    input.addEventListener('input', () => {
      if (Number(input.value) > 60) {
        showAlert("These inputs can't be over 60%", "warning")
        input.value = 60;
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



// 4/10/25 - Starting to compartmentalize better key parts of functions
async function updateQuantitiesAndTotals(areaPerFloor) {
  try {
    // First fetch (preserving the first fetch that was in the original code)
    const response = await fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/area`, {
      method: 'GET',
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      }
    });
    
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    
    const areaData = await response.json();
    console.log("AREA DATA RECEIVED", areaData);
    
    // Update area display
    document.getElementById('actualAreaDisplay').textContent = 
      `${Math.round(areaData.dynamicArea).toLocaleString("en-US")} ${areaData.unitOfMeasurement === "Square Feet" ? 'RSF' : 'RSqM'}`;
    
    // Calculate and update estimated floors
    let estimatedFloors;
    if (Math.ceil(areaData.dynamicArea / areaPerFloor) > Math.floor(areaData.dynamicArea / areaPerFloor)) {
      if (Math.floor(areaData.dynamicArea / areaPerFloor) === 0) {
        estimatedFloors = "Estimated Number of Floors: 1";
      } else {
        estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)} - ${Math.ceil(areaData.dynamicArea / areaPerFloor)}`;
      }
    } else {
      estimatedFloors = `Estimated Number of Floors: ${Math.floor(areaData.dynamicArea / areaPerFloor)}`;
    }
    document.getElementById("estNumFloors").textContent = estimatedFloors;
    
    // Update headcount and seat displays
    document.getElementById('projectedHeadcountDisplay').textContent = 
      `${areaData.dynamicHeadcount} people | ${areaData.totalSeats} Seats`;
    document.getElementById('meetingRoomSeatTarget').textContent = 
      `Targeting ${areaData.meetingRooms.seatTarget} seats`;
    document.getElementById('openCollabSeatsTarget').textContent = 
      `Targeting ${areaData.openCollab.seatTarget} seats`;
    
    const collaborationAllocation = areaData.collaborationAllocation;
    
    if (collaborationAllocation === "Target Collaboration Ratio") {
      let meetingRoomCompTotal = 0;
      let openCollabCompTotal = 0;
      
      // Meeting Rooms
      let allMeetingHasComposition = true;
      areaData.meetingRooms.array.forEach((meetingRoom, index) => {
        meetingRoomCompTotal += meetingRoom.composition;
        const explainerElement = document.getElementById(`meetingRoomExplainer${index}`);
        const qtyElement = document.getElementById(`meetingRoomQty${index}`);
        
        if (meetingRoom.composition != null) {
          if (explainerElement && qtyElement) {
            explainerElement.textContent = `${meetingRoom.composition}% of meeting room seats will be a ${meetingRoom.fullName}`;
            qtyElement.textContent = `${Math.max(1, meetingRoom.qty.initialQty)} room${meetingRoom.qty.initialQty === 1 ? '' : 's'} ${(meetingRoom.qty.escalations && meetingRoom.qty.escalations > 0) ? '+ '+meetingRoom.qty.escalations+' escalation' : ''}`;
          }
        } else {
          allMeetingHasComposition = false;
        }
      });
      
      // Update warning for meeting room composition
      const warningMeetingRoomCompTotal = document.getElementById('warningMeetingRoomCompTotal');
      if (meetingRoomCompTotal != 100) {
        warningMeetingRoomCompTotal.classList.add('d-block');
        warningMeetingRoomCompTotal.classList.remove('d-none');
        warningMeetingRoomCompTotal.textContent = `Composition of meeting rooms does not add up to 100%. Currently: ${meetingRoomCompTotal}%`;
      } else {
        warningMeetingRoomCompTotal.classList.remove('d-block');
        warningMeetingRoomCompTotal.classList.add('d-none');
      }
      
      // Update warning for meeting room composition missing
      const warningMeetingRoomComps = document.getElementById('warningMeetingRoomComps');
      if (allMeetingHasComposition === false) {
        warningMeetingRoomComps.classList.add('d-block');
        warningMeetingRoomComps.classList.remove('d-none');
      } else {
        warningMeetingRoomComps.classList.add('d-none');
        warningMeetingRoomComps.classList.remove('d-block');
      }
      
      // Open Collaboration
      let allOpenHasComposition = true;
      areaData.openCollab.array.forEach((openCollab, index) => {
        openCollabCompTotal += openCollab.composition;
        const explainerElement = document.getElementById(`openCollabExplainer${index}`);
        const qtyElement = document.getElementById(`openCollabQty${index}`);
        
        if (openCollab.composition != null) {
          if (explainerElement && qtyElement) {
            explainerElement.textContent = `${openCollab.composition}% of open collaboration seats will be a ${openCollab.fullName}`;
            qtyElement.textContent = `${Math.max(1, openCollab.qty.initialQty)} room${openCollab.qty.initialQty === 1 ? '' : 's'} ${(openCollab.qty.escalations && openCollab.qty.escalations > 0) ? '+ '+openCollab.qty.escalations+' escalation' : ''}`;
          }
        } else {
          allOpenHasComposition = false;
        }
      });
      
      // Update warning for open collab composition
      const warningOpenCollabCompTotal = document.getElementById('warningOpenCollabCompTotal');
      if (openCollabCompTotal != 100) {
        warningOpenCollabCompTotal.classList.add('d-block');
        warningOpenCollabCompTotal.classList.remove('d-none');
        warningOpenCollabCompTotal.textContent = `Composition of open collaboration does not add up to 100%. Currently: ${openCollabCompTotal}%`;
      } else {
        warningOpenCollabCompTotal.classList.remove('d-block');
        warningOpenCollabCompTotal.classList.add('d-none');
      }
      
      // Update warning for open collab composition missing
      const warningOpenCollabComps = document.getElementById('warningOpenCollabComps');
      if (allOpenHasComposition === false) {
        warningOpenCollabComps.classList.add('d-block');
        warningOpenCollabComps.classList.remove('d-none');
      } else {
        warningOpenCollabComps.classList.add('d-none');
        warningOpenCollabComps.classList.remove('d-block');
      }
    }
    
    // Update space quantities and totals
    let selector;
    let categoryTotals = {};
    
    areaData.spaces.forEach(s => {
      if (s.onByDefault === true) {
        selector = `#space-${s._id} .qty-badge`;
        let qtyBadgeElement = document.querySelector(selector);
        if (qtyBadgeElement) {
          qtyBadgeElement.textContent = `Qty: ${s.finalQty}`;
        }
        
        selector = `#space-${s._id} .rsf-badge`;
        let rsfBadgeElement = document.querySelector(selector);
        if (rsfBadgeElement) {
          rsfBadgeElement.textContent = `${s.rentableArea.toLocaleString("en-us")} ${s.size.unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"}`;
        }
        
        // For categoryTotals
        if (!categoryTotals[s.category]) {
          categoryTotals[s.category] = s.rentableArea;
        } else {
          categoryTotals[s.category] += s.rentableArea;
        }
      }
    });
    
    // Update category totals
    for (let category in categoryTotals) {
      if (category !== "Individual") {
        let categoryTotalId = `categoryTotal-${category.replace(/\s+/g, '-')}`;
        let categoryTotalElement = document.getElementById(categoryTotalId);
        if (categoryTotalElement) {
          categoryTotalElement.innerText = categoryTotals[category].toLocaleString("en-us");
        }
      }
    }
    
    // Initialize tooltips
    const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
    const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
    
    return areaData; // Return the data for any additional processing if needed
  } catch (error) {
    console.error('Error updating quantities and totals:', error);
    throw error; // Re-throw to allow calling code to handle the error
  }
}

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
        newSpaceElement.className = 'ms-4 mt-3';
        newSpaceElement.innerHTML = subcategory;
        
        olElement.appendChild(newSpaceElement);
      }
      
      spaces.forEach(space => {
        console.log(space);
        const spaceElementId = `space-${space._id}`;
        
        let newSpaceElement = document.createElement('li');
        newSpaceElement.className = 'list-group-item justify-content-between align-items-start';
        newSpaceElement.id = spaceElementId;
        
        newSpaceElement.innerHTML = `
          <div class="ms-2 me-auto">
            <div class="row d-flex">
              <div class="col-9">
                <div class="row">
                  <div class="col-12">
                    <p id="pointNineRem" class="mb-0"><span class="h6 fw-bold">${space.name}</span> ${space.size.size.toLocaleString("en-US")} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"} ${space.seats && space.seats > 0 ? `| ${space.seats} seats` : ''}</p>
                    ${space.style && space.size.dimensionL && space.size.dimensionW ? `
                      <div class="additional-info mt-0 mb-1">
                        <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
                        <span class="badge text-bg-light">${space.size.dimensionL}x${space.size.dimensionW}</span>
                      </div>
                    ` : space.style ? `
                      <div class="additional-info mt-0 mb-1">
                        <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
                      </div>
                    ` : space.size.dimensionL && space.size.dimensionW ? `
                      <div class="additional-info mt-0 mb-1">
                        <span class="badge text-bg-light">${space.size.dimensionL}x${space.size.dimensionW}</span>
                      </div>
                    ` : ''}
                    ${space.category === "Collaboration" && categorySpaces.collaborationAllocation === "Target Collaboration Ratio" ? space.composition != null ? `
                      ${space.composition}% of <u>${space.subcategory} seats</u> will be a${['a', 'e', 'i', 'o', 'u'].includes(space.name[0].toLowerCase()) ? 'n' : ''} ${space.name}
                    ` : `
                      <span class='btn btn-danger btn-sm m-0 p-1'>Missing Composition Info</span>
                    ` : space.usePrimary ? `
                      <span class="allocationDescription">${space.primaryAllocationDescription}</span>
                    ` : `
                      <span class="allocationDescription">${space.alternativeAllocationDescription}</span>
                    `}
                  </div>  
                  <div class="col-12">
                    <!-- Additional Info (hidden initially) -->
                    <div class="additional-info">
                      <div class="row">
                        ${space.usePrimary ? space.alternativeAllocation && space.alternativeAllocation.x > 0 && space.alternativeAllocation.y > 0 && space.alternativeAllocation.allocationUnit.length > 0 ? `
                          <hr class="mt-1 mb-0">
                          <p id="pointNineRem" class="text-secondary">Or: <span class="otherAllocationDescription">${space.alternativeAllocationDescription}</span> <i class="fa-solid fa-shuffle toggleAllocation" data-bs-toggle="tooltip" data-bs-title="Switch to this allocation" data-space-id="${space._id}"></i></p>
                        ` : '' : space.primaryAllocation && space.primaryAllocation.x > 0 && space.primaryAllocation.y > 0 && space.primaryAllocation.allocationUnit.length > 0 ? `
                          <hr class="mt-1 mb-0">
                          <p id="pointNineRem" class="text-secondary">Or: <span class="otherAllocationDescription">${space.primaryAllocationDescription}</span> <i class="fa-solid fa-shuffle toggleAllocation" data-bs-toggle="tooltip" data-bs-title="Switch to this allocation" data-space-id="${space._id}"></i></p>
                        ` : ''}
                      </div>
                      
                      <a data-bs-toggle="tooltip" title="View Space Details" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space._id}" style="text-decoration: none" class="badge text-bg-secondary">View</a>
                      
                      ${!(space.category === "Collaboration") || !((space.openEnclosed === "Enclosed" && space.onByDefault === true && categorySpaces.numMeetingRoomsOn === 1) || (space.openEnclosed === "Open" && space.onByDefault === true && categorySpaces.numOpenCollabsOn === 1)) ? `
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
          </div>
        `;
        
        olElement.appendChild(newSpaceElement);

        // Add event listeners
        const decrementButton = newSpaceElement.querySelector('.decrement');
        if (decrementButton) {
          decrementButton.addEventListener('click', function() {
            const spaceId = this.getAttribute('data-space-id');
            showAlert('Updating quantity...', 'primary', true);
            updateEscalations(projectId, scenarioId, spaceId, -1);
          });
        }

        const incrementButton = newSpaceElement.querySelector('.increment');
        if (incrementButton) {
          incrementButton.addEventListener('click', function() {
            const spaceId = this.getAttribute('data-space-id');
            showAlert('Updating quantity...', 'primary', true);
            updateEscalations(projectId, scenarioId, spaceId, 1);
          });
        }

        const toggleButton = newSpaceElement.querySelector('.toggleAllocation');
        if (toggleButton) {
          toggleButton.addEventListener('click', function() {
            const spaceId = this.getAttribute('data-space-id');
            showAlert('Updating allocation...', 'primary', true);
            togglePrimaryUse(spaceId);
          });
        }

        const removeSpace = newSpaceElement.querySelector('.removeSpace');
        if (removeSpace) {
          removeSpace.addEventListener('click', function() {
            const spaceId = this.getAttribute('data-space-id');
            showAlert('Updating space...', 'primary', true);
            toggleOnByDefault(spaceId);
          });
        }
      });
    });
    
    return categorySpaces;
  } catch (error) {
    console.error('Error updating collaboration spaces card:', error);
    showAlert('Failed to update spaces. Please try again.', 'danger');
    throw error;
  }
}