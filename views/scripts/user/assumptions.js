const projectId = document.getElementById("data").getAttribute("data-project-id");
const scenarioId = document.getElementById("data").getAttribute("data-scenario-id");
const numWorkstationsOn = document.getElementById("data").getAttribute("data-numWorkstationsOn");
const numOfficesOn = document.getElementById("data").getAttribute("data-numOfficesOn");
const numMeetingRoomsOn = document.getElementById("data").getAttribute("data-numMeetingRoomsOn");
const numOpenCollabsOn = document.getElementById("data").getAttribute("data-numOpenCollabsOn"); 

const pageId = "preset";

const categoryColorsString = document.getElementById("data").getAttribute("categoryColors");
let categoryColors = JSON.parse(categoryColorsString);

categoryColors.forEach(c => {
  c.category = c.category.replace(/\s+/g, '-'); // Assign the modified value back
});

console.log("Category Colors in script")
console.log(categoryColors)

const customizeColorModal = document.getElementById('customizeColorModal');
const myCustomizeColorModal = new bootstrap.Modal(customizeColorModal);

const deleteModal = document.getElementById('deleteModal');
const myModal = new bootstrap.Modal(deleteModal);

const deleteAttributeModal = document.getElementById("deleteAttributeModal");
const myDeleteAttributeModal = new bootstrap.Modal(deleteAttributeModal);

const updateScenarioNameModal = document.getElementById("updateScenarioNameModal");
const myUpdateScenarioNameModal = new bootstrap.Modal(updateScenarioNameModal);
let currentUpdateFunction = null; // Store the current update function

let planningMethodology = document.getElementById("data").getAttribute("planningMethodology")

const workpointActionNeededSpan = document.getElementById("workpointActionNeeded")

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

const disableSharingAndCollabRatio = (disable = true) => {
  const sharingRatioInput = document.getElementById("levelOfSharingInput")
  const collaborationRatioInput = document.getElementById("targetCollaborationRatio")

  if (disable) {
    sharingRatioInput.disabled = true
    const iWantBtn = document.getElementById("iWantToAdjustDeskSharing");
    if (iWantBtn) iWantBtn.classList.remove("d-none")
    collaborationRatioInput.disabled = true
    document.getElementById("iWantToAdjustCollaborationRatio").classList.remove("d-none")
  } else {
    sharingRatioInput.disabled = false
    const iWantBtn = document.getElementById("iWantToAdjustDeskSharing");
    if (iWantBtn) iWantBtn.classList.add("d-none")
    collaborationRatioInput.disabled = false
    document.getElementById("iWantToAdjustCollaborationRatio").classList.add("d-none")
  }
}


// Stuff Relating to Update Scenario Name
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
      scenarioHeader.innerText = `Assumptions: ${newNameInput.value}`; // Update with the input's value
  })
  .catch(error => {
      showAlert('Error renaming scenario', 'danger');
  });
}



// This adds the query string or whatever
document.querySelectorAll('.menu.nav-link').forEach(tab => {
  tab.addEventListener('click', function() {
    const selectedTab = this.getAttribute('href').substring(1); // Get the tab name from href attribute
    window.history.pushState({}, '', `#${selectedTab}`);
  });
});
  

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



// Customize Color Stuff
document.addEventListener('DOMContentLoaded', () => {
  // Select all your customizeColor icons
  const customizeColorIcons = document.querySelectorAll('.customizeColor');

  // Loop through each icon
  customizeColorIcons.forEach(icon => {
    // Mouse enter event
    icon.addEventListener('mouseenter', (e) => {
      // Find the closest parent button that triggers the accordion
      let accordionButton = icon.closest('.accordion-button');
      if (accordionButton) {
        // Temporarily remove the attribute to disable accordion toggle
        accordionButton.setAttribute('data-bs-toggle', '');
      }
    });

    // Mouse leave event
    icon.addEventListener('mouseleave', (e) => {
      // Find the closest parent button that triggers the accordion
      let accordionButton = icon.closest('.accordion-button');
      if (accordionButton) {
        // Re-add the attribute to re-enable accordion toggle
        accordionButton.setAttribute('data-bs-toggle', 'collapse');
      }
    });

    // Click event on your icon
    icon.addEventListener('click', (e) => {
      // Stop the event from propagating to prevent triggering the accordion
      e.stopPropagation();

      // Implement your custom click logic here
      console.log('Palette icon clicked!');
    });
  });
});


// Customize Color Stuff
document.addEventListener('DOMContentLoaded', () => {
  letThereBeColor();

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
        await updateCategoryColor();
        setTimeout(() => {
          letThereBeColor(document.getElementById('colorValue').value);
        }, 3000);
      })

      myCustomizeColorModal.show();
    });
  });
});

// This is the function that would be called on successful response from your PUT AJAX call.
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

const updateCategoryColor = async () => {
  if (!beginOperation()) {
    // If beginOperation returns false, it means an operation is already in progress.
    return;
  }
  myCustomizeColorModal.hide();
  showAlert('Updating assumptions...', 'primary', true);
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
    showAlert('Color updated', 'success');
  })
  .catch(error => {
    console.error('Error:', error);
    showAlert('Error updating scenario', 'danger');
  })
  .finally(() => {
    endOperation();
  });

  // Close the modal, assuming 'myCustomizeColorModal' is your modal instance
  
}

const setFilterListeners = () => {
  document.querySelectorAll(".filterSubcategory").forEach(subcategoryFilter => {
    subcategoryFilter.addEventListener("click", () => filterSubcategory(subcategoryFilter));
  });
  document.querySelectorAll(".filterOnByDefault").forEach(filter => {
    filter.addEventListener("click", () => filterOnByDefault(filter));
  });
  document.querySelectorAll(".filterOffByDefault").forEach(filter => {
    filter.addEventListener("click", () => filterOffByDefault(filter));
  });
}

// This script assumes the CSS hover effects are sufficient for visual change
// and does not add or remove classes but could offer a visual cue for the active state.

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














document.addEventListener("DOMContentLoaded", () => {
  setFilterListeners();
})

const filterOnByDefault = (onByDefaultFilter) => {
  const category = onByDefaultFilter.getAttribute("category");
  let filterStatus = onByDefaultFilter.getAttribute("filterStatus");

  // console.log("Hit filter onByDefault");
  // console.log(category);
  // console.log(filterStatus);
  document.querySelectorAll(`.space-card[category="${category.replace(/\s+/g, '-')}"][onByDefault="true"]`).forEach(space => {
    const subcategory = space.getAttribute("subcategory");
    const subcategoryFilter = document.querySelector(`.filterSubcategory[category="${category.replace(/\s+/g, '-')}"][subcategory="${subcategory}"]`);
    const subcategoryFilterStatus = subcategoryFilter ? subcategoryFilter.getAttribute("filterStatus") : 'on';

    // console.log(space.id);
    if (filterStatus === 'on') {
      // console.log("TRUE TO FALSE");
      space.classList.add('d-none');
    } else if (filterStatus === 'off' && subcategoryFilterStatus === 'on') {
      // console.log("FALSE TO TRUE");
      space.classList.remove('d-none');
    }
  });

  // Toggle filterStatus and classes based on the current filterStatus
  if (filterStatus === 'on') {
    onByDefaultFilter.setAttribute('filterStatus', 'off');
    onByDefaultFilter.classList.remove('btn-secondary');
    onByDefaultFilter.classList.add('btn-outline-secondary');
  } else if (filterStatus === 'off') {
    onByDefaultFilter.setAttribute('filterStatus', 'on');
    onByDefaultFilter.classList.remove('btn-outline-secondary');
    onByDefaultFilter.classList.add('btn-secondary');
  }
};

const filterOffByDefault = (offByDefaultFilter) => {
  const category = offByDefaultFilter.getAttribute("category");
  let filterStatus = offByDefaultFilter.getAttribute("filterStatus");

  // console.log("Hit filter offByDefault");
  // console.log(category);
  // console.log(filterStatus);
  document.querySelectorAll(`.space-card[category="${category.replace(/\s+/g, '-')}"][onByDefault="false"]`).forEach(space => {
    const subcategory = space.getAttribute("subcategory");
    const subcategoryFilter = document.querySelector(`.filterSubcategory[category="${category.replace(/\s+/g, '-')}"][subcategory="${subcategory}"]`);
    const subcategoryFilterStatus = subcategoryFilter ? subcategoryFilter.getAttribute("filterStatus") : 'on';

    // console.log(space.id);
    if (filterStatus === 'on') {
      // console.log("TRUE TO FALSE");
      space.classList.add('d-none');
    } else if (filterStatus === 'off' && subcategoryFilterStatus === 'on') {
      // console.log("FALSE TO TRUE");
      space.classList.remove('d-none');
    }
  });

  // Toggle filterStatus and classes based on the current filterStatus
  if (filterStatus === 'on') {
    offByDefaultFilter.setAttribute('filterStatus', 'off');
    offByDefaultFilter.classList.remove('btn-secondary');
    offByDefaultFilter.classList.add('btn-outline-secondary');
  } else if (filterStatus === 'off') {
    offByDefaultFilter.setAttribute('filterStatus', 'on');
    offByDefaultFilter.classList.remove('btn-outline-secondary');
    offByDefaultFilter.classList.add('btn-secondary');
  }
};

const filterSubcategory = (subcategoryFilter) => {
  const category = subcategoryFilter.getAttribute("category");
  const subcategory = subcategoryFilter.getAttribute("subcategory");
  let filterStatus = subcategoryFilter.getAttribute("filterStatus");

  const onByDefaultFilter = document.querySelector(`.filterOnByDefault[category='${category}']`)
  const onByDefaultFilterStatus = onByDefaultFilter.getAttribute("filterStatus")
  console.log("onByDefaultFilterStatus: ", onByDefaultFilterStatus)

  const offByDefaultFilter = document.querySelector(`.filterOffByDefault[category='${category}']`)
  const offByDefaultFilterStatus = offByDefaultFilter.getAttribute("filterStatus")


  const filterLogicHelper = (space, oldSubcategoryStatus, onByDefaultFilterStatus, offByDefaultFilterStatus) => {
    const onByDefault = space.getAttribute("onByDefault") === "true" ? true : false

    // Switch everything off temporarily
    space.classList.add('d-none');

    if (oldSubcategoryStatus === "off") {
      // Switch back on what needs to be on
      if (onByDefaultFilterStatus === "on" && offByDefaultFilterStatus === "on") {
        space.classList.remove('d-none')
      } else if (onByDefaultFilterStatus === "on" && offByDefaultFilterStatus === "off") {
        if (onByDefault === true) {
          space.classList.remove('d-none')
        }
      } else if (onByDefaultFilterStatus === "off" && offByDefaultFilterStatus === "on") {
        if (onByDefault === false) {
          space.classList.remove('d-none')
        }
      }
    }
  }

  console.log("Hit filter subcategory");
  document.querySelectorAll(`.space-card[category="${category.replace(/\s+/g, '-')}"][subcategory="${subcategory.replace(/\s+/g, '-')}"]`).forEach(space => {
    filterLogicHelper(space, filterStatus, onByDefaultFilterStatus, offByDefaultFilterStatus);
    
    // if (filterStatus === 'on') {
    //   // Switching off, hide those spaces
    //   space.classList.add('d-none');
    // } else if (filterStatus === 'off') {
    //    // Switching on, show those spaces
    //   if (space.getAttribute("onByDefault") === 'true') {
    //     space.classList.remove('d-none');
    //   }
    // }
  });
  document.querySelectorAll(`.subcategoryHeader[category="${category.replace(/\s+/g, '-')}"][subcategory="${subcategory.replace(/\s+/g, '-')}"]`).forEach(header => {
    if (filterStatus === 'on') {
      header.classList.add('d-none');
    } else if (filterStatus === 'off') {
      header.classList.remove('d-none');
    }
  });
  if (filterStatus === 'on') {
    subcategoryFilter.setAttribute('filterStatus', 'off');
    subcategoryFilter.classList.remove('btn-secondary');
    subcategoryFilter.classList.add('btn-outline-secondary');
  } else if (filterStatus === 'off') {
    subcategoryFilter.setAttribute('filterStatus', 'on');
    subcategoryFilter.classList.remove('btn-outline-secondary');
    subcategoryFilter.classList.add('btn-secondary');
  }
};

async function saveChangesAndRedirect(scenarioId) {
  if (!beginOperation()) {
    // If beginOperation returns false, it means an operation is already in progress.
    return;
  }

  // If Sharing Ratio is Blank, make it 1
  if (document.getElementById('levelOfSharingInput').value === '' || document.getElementById('levelOfSharingInput').value === '0') {
    document.getElementById('levelOfSharingInput').value = 1
  } else {
    console.log("Level of sharing fine")
  }

  lockInputs("scenario-setting");
  showAlert('Updating assumptions...', 'primary', true);

  const somethingWasBlank = preventBlankInputs();

  if (somethingWasBlank) {
    showAlert("Please don't leave assumptions blank.", 'warning');
    unlockInputs('scenario-setting');
    endOperation();
    return
  } else {
    console.log("Nothing was blank")
  }

  // console.log("HIT SAVE CHANGES AND REDIRECT")
    // Prevent the default form submission
    // event.preventDefault();

  // Prepare data for submission
  const jsonData = prepareDataForSubmission();
  // console.log("DATA")
  // console.log(jsonData)

  try {
      // Perform a fetch request to send the JSON data
      let response = await fetch(`/user/updateAssumptions/${scenarioId}`, {
          method: 'PUT',
          headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'XMLHttpRequest'
          },
          body: JSON.stringify(jsonData)
      });

      // Process the response
      if (response.ok) {
          let data = await response.json();

          // Logic after successful response
          if (data.success) {
              showAlert("Saved", "success")
          } else {
              console.error('Form submission failed:', data.message);
              showAlert("Error updating assumptions", "danger")
          }
      } else {
          // Handle HTTP errors
          showAlert("Error updating assumptions", "danger")
          // throw new Error(`HTTP error: ${response.status}`);
      }


      const collaborationSpaces = document.querySelectorAll('.space-card[category="Collaboration"]');

      // Update collab cards allocation, if need be
      if (jsonData.scenario.designAssumptions.collaborationAllocation === "Target Collaboration Ratio") {
        collaborationSpaces.forEach(space => {
          // Find the span with the class 'collabComposition' and remove the 'd-none' class
          const collabComp = space.querySelector('.collabComposition');
          if (collabComp) {
              collabComp.classList.remove('d-none');
          }
      
          // Find all spans with the class 'traditionalAllocation' and add the 'd-none' class
          const traditionalAllocations = space.querySelectorAll('.traditionalAllocation');
          traditionalAllocations.forEach(span => {
              span.classList.add('d-none');
          });
        });
      } else {
        // If collaboration allocation is my allocation ratio and planning methodology is advanced, reload page
        if (planningMethodology === "Advanced") {
          location.reload();
        }

        // Collaboration allocation: allocation ratio, planning methodology: standard
        collaborationSpaces.forEach(space => {
          // Find the span with the class 'collabComposition' and add the 'd-none' class
          const collabComp = space.querySelector('.collabComposition');
          if (collabComp) {
              collabComp.classList.add('d-none');
          }
      
          // Find all spans with the class 'traditionalAllocation' and add the 'd-none' class
          const traditionalAllocations = space.querySelectorAll('.traditionalAllocation');
          traditionalAllocations.forEach(span => {
              span.classList.remove('d-none');
          });
        });

        // Set planning methodology to standard because it can't be advanced with collab allocated by allocation ratios
        planningMethodology = "Standard";

        const button = document.querySelector('.planningMethodologyButton[methodology="Standard"]')
        const otherButton = document.querySelector('.planningMethodologyButton[methodology="Advanced"]')

        let newCard = document.getElementById("standardMethodologyCard")
        let oldCard = document.getElementById("advancedMethodologyCard")

        otherButton.classList.remove('btn-primary')
        otherButton.classList.add('btn-outline-primary')
        otherButton.querySelector('.select').innerText = 'Select'

        oldCard.querySelector('.card-header').classList.remove("text-bg-primary", "border-primary")
        oldCard.classList.remove("border-primary")

        button.classList.remove('btn-outline-primary')
        button.classList.add('btn-primary')
        button.querySelector('.select').innerText = 'Selected'
        
        newCard.querySelector('.card-header').classList.add("text-bg-primary", "border-primary")
        newCard.classList.add("border-primary")

        // Also show the standard methodology workpoint subsection
        disableSharingAndCollabRatio(false)
        document.getElementById("advancedWorkpointSection").classList.add("d-none");
        document.getElementById("standardWorkpointSection").classList.remove("d-none");
      }

      // Update individual allocation cards, if need be
      if (jsonData.scenario.designAssumptions.individualAllocation === "Standard") {
        document.querySelectorAll(".hideIfAdvanced").forEach(section => {
          section.classList.remove("d-none")
        })

        const advancedSection = document.getElementById("assumptionsAdvancedSection");
        if (advancedSection) advancedSection.classList.add("d-none")
      } else {
        document.querySelectorAll(".hideIfAdvanced").forEach(section => {
          section.classList.add("d-none")
        })
        const advancedSection = document.getElementById("assumptionsAdvancedSection");
        if (advancedSection) advancedSection.classList.remove("d-none")
      }

      await updateCollabUI()
    } catch (error) {
        // Handle any errors that occur during fetch
        showAlert("Error updating assumptions", "danger")
        console.error('Error:', error);
    }
    unlockInputs("scenario-setting")
    endOperation();
}

function prepareDataForSubmission() {
    const formData = new FormData(document.querySelector('form'));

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

    

    // Get individualAllocation from hidden input (new UI) or radio buttons (old UI fallback)
    const individualAllocationHidden = document.getElementById('assumptionsAllocationHidden');
    const individualAllocationValue = individualAllocationHidden
        ? individualAllocationHidden.value
        : getSelectedRadioValue('scenario[designAssumptions][individualAllocation]');

    const jsonData = {
        defaultWorkstation: document.getElementById('defaultWorkstation').value,
        defaultOffice:  document.getElementById('defaultOffice').value,
        scenario: {
            designAssumptions: {
                individualAllocation: individualAllocationValue,
                collaborationAllocation: getSelectedRadioValue('scenario[designAssumptions][collaborationAllocation]'),
                targetCollaborationRatio: document.getElementById('targetCollaborationRatio').value,
                percentEnclosedCollaboration: document.getElementById('percentEnclosedCollaborationNumber').value,
                openCirculation: document.getElementById('openCircNumber').value,
                enclosedCirculation: document.getElementById('enclosedCircNumber').value,
                lossFactor: document.getElementById('lossFactorNumber').value
            },
            defaultSeating: {
                percentAssigned: document.getElementById('seatAssignmentInput').value,
                dsr: document.getElementById('levelOfSharingInput').value,
                assignedPercentEnclosed: document.getElementById('assignedPopulationInput').value,
                sharedPercentEnclosed: document.getElementById('sharingPopulationInput').value
            },
            financials: {
              rentalRate: document.getElementById('rentalRate').value,
              leaseTerm: document.getElementById('leaseTerm').value,
              costToBuild: document.getElementById('costToBuild').value,
              currencySymbol: document.getElementById('currencySymbol').value
            }
        },
    };
    return jsonData;
}




async function saveAdvancedIndividual(scenarioId) {
  if (!beginOperation()) {
    // If beginOperation returns false, it means an operation is already in progress.
    return;
  }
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
      showAlert("Saved", "success")
  })
  .catch(error => {
      showAlert("Error updating assumptions", "danger")
  })
  .finally(() => {
      endOperation();
  });
}


function updatePopulationTotal() {
  // This function is for the old Advanced Mode UI - now handled by assumptionsUpdateMultiTotals()
  // Safely check if old elements exist before updating
  const assignedTotalSpan = document.getElementById("assignedPopulationAdvancedSeatingPercentTotal");
  const sharedTotalSpan = document.getElementById("sharingPopulationAdvancedSeatingPercentTotal");

  // If old elements don't exist, skip this function (new UI uses different elements)
  if (!assignedTotalSpan && !sharedTotalSpan) return;

  let assignedTotal = 0;
  let sharedTotal = 0;

  // Sum up all assigned population percentages
  document.querySelectorAll("#advancedSeatingAllocationSection input[id*='Assigned']").forEach(input => {
      assignedTotal += Number(input.value);
  });

  // Update the displayed total for assigned population
  if (assignedTotalSpan) {
    assignedTotalSpan.textContent = `(Currently: ${assignedTotal}%)`;
    assignedTotalSpan.className = assignedTotal !== 100 ? 'btn btn-danger' : '';
  }

  // Similarly, sum up all shared population percentages
  document.querySelectorAll("#advancedSeatingAllocationSection input[id*='Shared']").forEach(input => {
      sharedTotal += Number(input.value);
  });

  // Update the displayed total for sharing population
  if (sharedTotalSpan) {
    sharedTotalSpan.textContent = `(Currently: ${sharedTotal}%)`;
    sharedTotalSpan.className = sharedTotal !== 100 ? 'btn btn-danger' : '';
  }
}

// Call this function on page load
document.addEventListener("DOMContentLoaded", () => {
  updatePopulationTotal();

  // Add event listeners to all percentage input fields to update totals when changed (old UI)
  document.querySelectorAll("#advancedSeatingAllocationSection .advancedIndividual").forEach(input => {
      input.addEventListener('input', updatePopulationTotal);
  });
});



let scenarioDebounceTimer;
let advancedCompositionDebounceTimer; // Separate timer for advanced composition saves

document.addEventListener("DOMContentLoaded", () => {
  
  const scenarioInputs = document.querySelectorAll('.scenario-setting');
  scenarioInputs.forEach(input => {
    input.addEventListener('input', (event) => {
      clearTimeout(scenarioDebounceTimer);
      scenarioDebounceTimer = setTimeout(() => {
        saveChangesAndRedirect(scenarioId);
      }, 1500); // Adjust delay as needed
    });
  });

  document.querySelectorAll(".advancedIndividual").forEach(input => {
    input.addEventListener('input', () => {
      clearTimeout(scenarioDebounceTimer);
      scenarioDebounceTimer = setTimeout(() => {
        saveAdvancedIndividual(scenarioId);
      }, 1500);
    })
  })
  
  

  // Listen for click events on all links
  document.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', function(event) {

      // Check if the link is for tab navigation (starts with '#')
      if (this.getAttribute('href').startsWith('#')) {
      // It's a tab navigation link, so don't do anything special.
      return;
      }
      // Store the intended URL
      intendedNavigationUrl = this.getAttribute('href');
      // If the form has changed, show the modal and store the intended URL
      if (window.isFormChanged) {
        console.log("FORM CHANGE")
        event.preventDefault();
        $('#unsavedChangesModal').modal('show');
      }
    });
  });
})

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


function updateTextInput(inputId, value) {
  document.getElementById(inputId).value = value;
  if (inputId === 'levelOfSharingInput') {
    updateLevelOfSharingInput(value);
  }
}

function updateRangeInput(rangeId, value) {
  const el = document.getElementById(rangeId);
  if (el) el.value = value;
}

function updateLevelOfSharingInput(value) {
  const input = document.getElementById('levelOfSharingInput');
  if (input) input.value = value;

  // Update explainer text (supports both old and new UI)
  const oldText = document.getElementById('sharingRatioText');
  if (oldText) oldText.innerText = `${value} people for every 1 individual seat (workstations + offices)`;

  const dsrValueEl = document.getElementById('assumptionsDsrValue');
  if (dsrValueEl) dsrValueEl.textContent = value;
}

function updateLevelOfSharingSlider(value) {
  // Slider removed - just update the explainer text
  const oldText = document.getElementById('sharingRatioText');
  if (oldText) oldText.innerText = `${value} people for every 1 individual seat (workstations + offices)`;

  const dsrValueEl = document.getElementById('assumptionsDsrValue');
  if (dsrValueEl) dsrValueEl.textContent = value;
}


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
  // const highlightSpace = "<%= highlightSpace %>";
  // if (highlightSpace) {
  //   const cardToHighlight = document.getElementById(`space-card-${highlightSpace}`);
  //   if (cardToHighlight) {
  //     // Get the card body
  //     const cardBody = cardToHighlight.querySelector(".card-body");

  //     // Add the text-bg-success class to the card's body
  //     if (cardBody) {
  //       cardBody.classList.add("text-bg-success");

  //       // Remove the text-bg-success class after 3 seconds (3000ms)
  //       setTimeout(() => {
  //         cardBody.classList.remove("text-bg-success");
  //       }, 3000);
  //     }

  //     // Open the accordion section
  //     const accordionItem = cardToHighlight.closest(".accordion-item");
  //     if (accordionItem) {
  //       const accordionButton = accordionItem.querySelector(".accordion-button");
  //       const accordionCollapse = accordionItem.querySelector(".accordion-collapse");
  //       if (accordionButton && accordionCollapse) {
  //         accordionButton.classList.remove("collapsed");
  //         accordionCollapse.classList.add("show");
  //       }
  //     }

  //     // Scroll to the highlighted card
  //     cardToHighlight.scrollIntoView({ behavior: "smooth", block: "center" });
  //   }
  // }

  // *******************************************************
  // Show/Hide sections based on % Assigned value
  // *******************************************************
  const seatAssignmentInput = document.getElementById('seatAssignmentInput');
  const levelOfSharingInput = document.getElementById('levelOfSharingInput');

  // Function to update visibility of sections based on seat assignment
  function updateSectionsBasedOnAssignment() {
    const seatAssignmentValue = parseInt(seatAssignmentInput.value, 10) || 0;

    // Get section elements (use new IDs if present, fallback to old for backward compat)
    const dsrSection = document.getElementById('assumptionsDsrSection') || document.querySelector('.levelOfSharing');
    const sharingPopSection = document.getElementById('assumptionsSharingPopulationSection') || document.getElementById('sharingPopulationSection');
    const assignedPopSection = document.getElementById('assumptionsAssignedPopulationSection');
    const multiSharedSection = document.getElementById('assumptionsMultiSharedSection');
    const multiAssignedSection = document.getElementById('assumptionsMultiAssignedSection');

    if (seatAssignmentValue === 100) {
      // Fully assigned - hide DSR and sharing sections
      levelOfSharingInput.value = 1;
      if (dsrSection) dsrSection.classList.add('greyOut');
      if (sharingPopSection) sharingPopSection.classList.add('greyOut');
      if (multiSharedSection) multiSharedSection.classList.add('greyOut');
      // Show assigned sections
      if (assignedPopSection) assignedPopSection.classList.remove('greyOut');
      if (multiAssignedSection) multiAssignedSection.classList.remove('greyOut');
    } else if (seatAssignmentValue === 0) {
      // All sharing - hide assigned sections
      if (dsrSection) dsrSection.classList.remove('greyOut');
      if (sharingPopSection) sharingPopSection.classList.remove('greyOut');
      if (multiSharedSection) multiSharedSection.classList.remove('greyOut');
      // Grey out assigned sections
      if (assignedPopSection) assignedPopSection.classList.add('greyOut');
      if (multiAssignedSection) multiAssignedSection.classList.add('greyOut');
    } else {
      // Mixed - show all sections
      if (dsrSection) dsrSection.classList.remove('greyOut');
      if (sharingPopSection) sharingPopSection.classList.remove('greyOut');
      if (assignedPopSection) assignedPopSection.classList.remove('greyOut');
      if (multiSharedSection) multiSharedSection.classList.remove('greyOut');
      if (multiAssignedSection) multiAssignedSection.classList.remove('greyOut');
    }
  }

  // Event listener for changes in seat assignment
  seatAssignmentInput.addEventListener('change', updateSectionsBasedOnAssignment);
  seatAssignmentInput.addEventListener('input', updateSectionsBasedOnAssignment);

  // Initial check
  updateSectionsBasedOnAssignment();

});
  

// UPDATE THE COLLABORATION COMPOSITION ASSUMPTIONS AJAX
let debounceTimer;

document.addEventListener('DOMContentLoaded', () => {
  const inputs = document.querySelectorAll('.collabComposition');

  inputs.forEach(input => {
    input.addEventListener('input', (event) => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        updateCollabComposition();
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

// function updateCollabComposition() {
//   lockInputs('collaborationComposition')
//   showAlert('Updating collaboration composition...', 'primary', true);
  
//   const data = packageCollaborationCompositionData();

//   console.log("data")
//   console.log(data)

//   const url = `/user/projects/${projectId}/scenarios/${scenarioId}/collaborationAllocation`;

//   fetch(url, {
//     method: 'PUT',
//     headers: {
//       'Content-Type': 'application/json',
//     },
//     body: JSON.stringify({data}),
//   })
//   .then(response => {
//     if (!response.ok) {
//       throw new Error('Network response was not ok');
//     }
//     return response.json();
//   })
//   .then(data => {
      
//       console.log("First get")
//       // Initial fetch to potentially allow backend processes to complete
//       const urlGet = `/api/user/projects/${projectId}/scenarios/${scenarioId}/headcount`;
//       return fetch(urlGet, {
//           method: 'GET',
//           headers: {
//               'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
//           }
//       });
//   })
//   .then(response => response.json()) // Assuming this fetch is successful but might not get the latest
//   .then(data => {
//     console.log("DATA RECEIVED", data);
    
//     updateCompositionWarnings(data);

//     // Update Collab Composition on Cards
//     updateCollabCardCompositions(data.meetingRooms, data.openCollab);

//     showAlert('Updated collaboration composition successfully', 'success');
//   })
//   .catch(error => {
//     showAlert(`${error}`, 'danger');
//     // 'Error updating collaboration space: '
//   })
//   .finally(() => {
//     unlockInputs('collaborationComposition')
//   });
// }

///////////////////////////////////////////////
// Event Listeners
///////////////////////////////////////////////

async function updateCollabComposition() {
  try {
    lockInputs('collaborationComposition');
    showAlert('Updating collaboration composition...', 'primary', true);
    
    const data = packageCollaborationCompositionData();
    
    console.log("data");
    console.log(data);
    
    const url = `/user/projects/${projectId}/scenarios/${scenarioId}/collaborationAllocation`;
    
    // First PUT request to update the collaboration composition
    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({data}),
    });
    
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    
    await response.json();
    
    // Then call our updateCollabUI function to handle the GET and UI updates
    await updateCollabUI();
    
  } catch (error) {
    showAlert(`${error}`, 'danger');
  } finally {
    unlockInputs('collaborationComposition');
  }
}

document.getElementById('openCircSlider').addEventListener('input', function() {
  updateOpenCircNumberInput(this.value);
});

// Toggle On by Default
document.addEventListener('DOMContentLoaded', function() {
  // Select only checkboxes with the class 'toggleOnByDefault'
  var toggleCheckboxes = document.querySelectorAll('.form-check-input.toggleOnByDefault');

  toggleCheckboxes.forEach(function(checkbox) {
      checkbox.addEventListener('change', function() {
          const spaceId = this.getAttribute('data-space-id')
          toggleOnByDefault(spaceId); // 'this' refers to the checkbox element
      });
  });
});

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
  // Number - updates DSR explainer text when changed
  const seatAssignInput = document.getElementById('seatAssignmentInput');
  if (seatAssignInput) {
    seatAssignInput.addEventListener('input', function() {
      // No slider to sync - handled by updateSectionsBasedOnAssignment
    });
  }

// Level of Sharing
  // Number - update explainer text when changed
  const losInput = document.getElementById('levelOfSharingInput');
  if (losInput) {
    losInput.addEventListener('input', function() {
      const val = parseFloat(this.value) || 1;
      const dsrValueEl = document.getElementById('assumptionsDsrValue');
      if (dsrValueEl) dsrValueEl.textContent = val;

      const explainer = document.getElementById('assumptionsDsrExplainer');
      if (explainer) {
        const word = val === 1 ? 'person' : 'people';
        explainer.innerHTML = `<span id="assumptionsDsrValue">${val}</span> ${word} for every 1 individual seat`;
      }
    });
  }

// Percent Offices - Assigned (handled by initAssumptionsOfficeMixInputs)
// Percent Offices - Shared (handled by initAssumptionsOfficeMixInputs)


// updateDeleteModal.js
// document.addEventListener('DOMContentLoaded', function () {
  
//   deleteModal.addEventListener('show.bs.modal', function (event) {
//     // Button that triggered the modal
//     const button = event.relatedTarget;
//     // Extract info from data-* attributes
//     const spaceId = button.getAttribute('data-space-id');
//     console.log("Space ID to delete: ", spaceId)
        
//     const deleteButton = document.getElementById('deleteSpaceButton')

//     deleteButton.addEventListener('click', () => {
//       deleteSpace(spaceId)
//     })
    
//   });
// });


// Meeting Room Event Listener Helper
function updateInputEventListeners() {
  let debounceTimer;
  const inputs = document.querySelectorAll('.collabComposition');
  console.log("inputs")
  console.log(inputs)

  inputs.forEach(input => {
    input.addEventListener('input', (event) => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        updateCollabComposition();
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
    console.log("Headcount data received", data);
    const collaborationAllocation = data.collaborationAllocation;

    if (collaborationAllocation === "Target Collaboration Ratio") {

      // Recreate Tables
      updateMeetingRoomsTable(data.meetingRooms, data.meetingRoomTarget)
      updateOpenCollabTable(data.openCollab, data.openCollabTarget)

      // Add the event listeners back to new table
      updateInputEventListeners();
    }

    updateCompositionWarnings(data);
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
    console.log("Category Spaces Data:")
    console.log(categorySpaces)
    
    const space = categorySpaces.space
    const spaces = categorySpaces.spaces    

    if (space.category === 'Collaboration' && categorySpaces.collaborationAllocation === "Target Collaboration Ratio") {
      showAlert("Important: Make sure to update your composition of collaboration space.", "warning")

      const tabs = document.querySelectorAll('.nav-link');
      const collaborationtab = "#collaborative"
  
      tabs.forEach(tab => {
        if (tab.getAttribute('href') === collaborationtab) {
          console.log("Found it")
          // Activate this tab
          new bootstrap.Tab(tab).show(); // Using Bootstrap's Tab component
        }
      });
    } else {
      showAlert(`Saved`, 'success');
    }

    // // Remove the space from where it is currently
    // const spaceElementId = `space-card-${space._id}`
    // let spaceElement = document.getElementById(spaceElementId);
    // if (spaceElement) {
    //   spaceElement.parentNode.removeChild(spaceElement);
    // }

    console.log("Space element removed")

    const onByDefaultFilter = document.querySelector(`.filterOnByDefault[category='${space.category.replace(/\s+/g, '-')}']`)
    const onByDefaultFilterStatus = onByDefaultFilter.getAttribute("filterStatus")
    console.log(onByDefaultFilterStatus)

    const offByDefaultFilter = document.querySelector(`.filterOffByDefault[category='${space.category.replace(/\s+/g, '-')}']`)
    const offByDefaultFilterStatus = offByDefaultFilter.getAttribute("filterStatus")
    console.log(offByDefaultFilterStatus)

    const target = "space-card-"+space._id
    const spaceCard = document.getElementById(target)

    if (space.onByDefault === true) {
      spaceCard.setAttribute('onByDefault', 'true')
    } else {
      spaceCard.setAttribute('onByDefault', 'false')
    }

    if (space.onByDefault === false && offByDefaultFilterStatus === "off") {
      spaceCard.classList.add('d-none');
    } 
  
    // Select card-header, card-body, and card-footer within the current spaceCard
    const cardHeader = spaceCard.querySelector('.card-header');
    const cardBody = spaceCard.querySelector('.card-body');
    const cardFooter = spaceCard.querySelector('.card-footer');
  
    // Check 'onByDefault' to toggle 'greyOut' class appropriately
    if (space.onByDefault === true) {
      cardHeader && cardHeader.classList.remove('greyOut');
      cardBody && cardBody.classList.remove('greyOut');
      cardFooter && cardFooter.classList.remove('greyOut');
      addToWorkpoints(planningMethodology, space, true);
    } else {
      cardHeader && cardHeader.classList.add('greyOut');
      cardBody && cardBody.classList.add('greyOut');
      cardFooter && cardFooter.classList.add('greyOut');
      addToWorkpoints(planningMethodology, space, false);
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
      const missing = !(room.composition > 0 && room.composition != null);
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

  
  

  let backupComposition = 0;

  meetingRooms.forEach((room, i) => {
      const compositionTd = document.createElement('td');
      compositionTd.className = 'table-active pb-1 leftRightBottomBorder';
      const isMissingComposition = !(room.composition && room.composition > 0);
      const compositionInputId = isMissingComposition ? `missingMeetingRoomComp${i}` : `meetingRoomComp${i}`;
      compositionTd.innerHTML = `
          <div class="input-group">
              <input space-id="${room._id}" id="${compositionInputId}" type="number" min="0" max="100" name="spaces[${room._id}][composition]" value="${Math.round(isMissingComposition ? backupComposition : room.composition)}" data-space-id="${room._id}" class="form-control text-end collabComposition collaborationComposition" aria-label="compositionMeetingRoomS1" aria-describedby="basic-addon2">
              <span class="input-group-text">%</span>
          </div>
          <p id="meetingRoomExplainer${i}" class="halfP my-0 text-center">${Math.round(isMissingComposition ? backupComposition : room.composition)}% of <u>meeting room seats</u> will be a ${room.fullName}</p>
      `;
      compositionRow.appendChild(compositionTd);
  });

  tbody.appendChild(compositionRow);
 

  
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
        const missing = !(setting.composition > 0 && setting.composition != null);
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

    

    let backupComposition = 0;

    openCollab.forEach((setting, i) => {
        const compositionTd = document.createElement('td');
        compositionTd.className = 'table-active pb-1 leftRightBottomBorder';
        const isMissingComposition = !(setting.composition && setting.composition > 0);
        const compositionInputId = isMissingComposition ? `missingOpenCollabComp${i}` : `openCollabComp${i}`;
        compositionTd.innerHTML = `
            <div class="input-group">
                <input space-id="${setting._id}" id="${compositionInputId}" type="number" min="0" max="100" name="spaces[${setting._id}][composition]" value="${Math.round(isMissingComposition ? backupComposition : setting.composition)}" data-space-id="${setting._id}" class="form-control text-end collabComposition collaborationComposition" aria-label="compositionOpenCollabS1" aria-describedby="basic-addon2">
                <span class="input-group-text">%</span>
            </div>
            <p id="openCollabExplainer${i}" class="halfP my-0 text-center">${Math.round(isMissingComposition ? backupComposition : setting.composition)}% of <u>open collaboration seats</u> will be a ${setting.fullName}</p>
        `;
        compositionRow.appendChild(compositionTd);

        
    });

    tbody.appendChild(compositionRow);
    
}





let currentDeleteFunction = null; // This will hold the current delete function for spaces
let currentDeleteAttributeFunction = null; // This will hold the current delete function for attributes

// Using the same script for the delete space and delete attribute via the if statement
const setDeleteButtons = () => {
  document.querySelectorAll('.btn-close').forEach(item => {
    item.addEventListener('click', async function() {
      const spaceId = this.getAttribute('data-space-id');
      const attributeId = this.getAttribute("attributeId");
      
      if (spaceId) {
        console.log("have spaceId")
        // Define a new delete function specific to this spaceId
        const newDeleteFunction = () => deleteSpace(spaceId);
  
        const deleteButton = document.getElementById('deleteSpaceButton')
  
        // Remove the previous event listener if it exists
        if (currentDeleteFunction) {
          deleteButton.removeEventListener('click', currentDeleteFunction);
        }
  
        // Add the new event listener
        deleteButton.addEventListener('click', newDeleteFunction);
        
        // Update the currentDeleteFunction to the new function
        currentDeleteFunction = newDeleteFunction;
        
        myModal.show();
      } else if (attributeId) {
        const deleteAttributeButton = document.getElementById("deleteAttributeButton");
        
        // Remove the previous event listener if it exists
        if (currentDeleteAttributeFunction) {
          deleteAttributeButton.removeEventListener('click', currentDeleteAttributeFunction);
        }

        // Define a new delete function specific to this attributeId
        const newDeleteAttributeFunction = async () => {
          await deleteAttribute(attributeId);
          
          const selector = `.xButtonAttribute[attributeId='${attributeId}']`;
          const xButton = document.querySelector(selector);
          const category = xButton.getAttribute("attributeCategory")

          const categoryContainer = document.getElementById(category)
          const categoryCount = categoryContainer.getAttribute("categoryCount");
          
          const attributeColumn = document.getElementById(`attributeCard-${attributeId}`)
          attributeColumn.remove();

          if (categoryCount === "1") {
            categoryContainer.remove();
          }
          myDeleteAttributeModal.hide();
        }

        // Add the new event listener
        deleteAttributeButton.addEventListener('click', newDeleteAttributeFunction);

        // Update the currentDeleteAttributeFunction to the new function
        currentDeleteAttributeFunction = newDeleteAttributeFunction;

        myDeleteAttributeModal.show();
      }
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  setDeleteButtons();
});


const deleteAttribute = async (attributeId) => {
  if (!beginOperation()) {
    // If beginOperation returns false, it means an operation is already in progress.
    return;
  }
  showAlert('Deleting component...', 'primary', true);
  const url = `/user/scenarios/${scenarioId}/components/${attributeId}`
  
  fetch(url, {
    method: 'DELETE',
    headers: {
      'X-Requested-With': 'XMLHttpRequest'
    }
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    return response.json();
  })
  .then(data => {
    showAlert('Component Deleted', 'success');
  })
  .catch(error => {
    showAlert('Error deleting component', 'danger');
  })
  .finally(() => {
    endOperation();
  });
}

// Delete Space

function deleteSpace(spaceId) {
  if (!beginOperation()) {
    // If beginOperation returns false, it means an operation is already in progress.
    return;
  }
  myModal.hide()
  console.log("Hit delete space function")
  console.log("Space ID to remove: ", spaceId)
  showAlert('Deleting space...', 'primary', true);
  removeSpaceCard(spaceId);
  
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/`

  fetch(url, {
    method: 'DELETE',
    headers: {
      'X-Requested-With': 'XMLHttpRequest'
    }
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    return response.json();
  })
  .then(data => {
    
    showAlert('Space Deleted', 'success');
  })
  .catch(error => {
    showAlert('Error deleting space', 'danger');
  })
  .finally(() => {
    endOperation();
  });
}

function removeSpaceCard(spaceId) {
  
  const spaceCardId = `space-card-${spaceId}`;
  const spaceCard = document.getElementById(spaceCardId)
  spaceCard.remove();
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

const letThereBeColor = (newColor = '') => {
  const backupColorClasses = ["#007bff", "#6c757d", "#28a745", "#dc3545", "#ffc107", "#17a2b8", "#f8f9fa", "#343a40"]; // Example hex codes
  let backupColorIndex = 0; // Counter for backup colors
  
  const categories = document.querySelectorAll('.spaceCategories');
  
  categories.forEach(cat => {
    const button = cat.querySelector('.categoryButton');
    const customizeButton = cat.querySelector('.customizeColor');
    const spaceCategory = customizeButton.getAttribute('spaceCategory'); // Retrieve the category name
    // const categoryHeaderSpan = cat.querySelector('.categoryCardHeader');
    // const categoryFooter = cat.querySelector('.categoryCardFooter');

    console.log("Category: ", spaceCategory);

    const categoryColorObject = categoryColors.find(cat => cat.category.replace(/\s+/g, '-') === spaceCategory);
    console.log("Category Color Object ", categoryColorObject)
    let finalColor = '';

    if (categoryColorObject && categoryColorObject.color) {
      // If a specific color is set, apply it

      let colorHex;
      const categoryName = document.getElementById('modalHeaderCategory').innerText.replace(/\s+/g, '-');
      console.log("categoryName: ", categoryName)
      console.log("spaceCategory: ", spaceCategory)
      if (newColor && categoryName === spaceCategory) {
        colorHex = newColor;
      } else {
        colorHex = categoryColorObject.color;
      }

      // const colorHex = categoryColorObject.color;
      finalColor = colorHex;
      if (button) {
        button.style.backgroundColor = colorHex
      }
      // if(header && footer) {
      //   header.style.backgroundColor = colorHex;
      //   footer.style.backgroundColor = colorHex;
      // }
      // Set categoryColor attribute to the customizeColor button
      if (customizeButton) {
        customizeButton.setAttribute('categoryColor', colorHex);
      }
    } else {
      // No specific color set, use the next backup color
      const backupColor = backupColorClasses[backupColorIndex % backupColorClasses.length];
      finalColor = backupColor;
      if(button) {
        button.style.backgroundColor = backupColor;
      }
      // Increment the counter for the next card
      backupColorIndex++;
    }

    const textColor = fontColorBasedOnBrightness(finalColor);
  
    if (button) {
      button.style.color = textColor;
      button.style.textDecorationColor  = textColor;
    }
  });
}




// Drag and Drop Test
const draggables = document.querySelectorAll('.accordion-header'); // Key line to update if re-using
const containers = document.querySelectorAll('.accordion'); // Key line to update if re-using

draggables.forEach(draggable => {
    draggable.addEventListener('dragstart', e => {
      // Key line to update if re-using
        e.target.closest('.accordion-item').classList.add('dragging');
    });

    draggable.addEventListener('dragend', e => {
      // Key line to update if re-using
        e.target.closest('.accordion-item').classList.remove('dragging');
        updateCategoryOrderOnServer()
    });
});

containers.forEach(container => {
    container.addEventListener('dragover', e => {
        e.preventDefault();
        const afterElement = getDragAfterElement(container, e.clientY);
        const draggable = container.querySelector('.dragging');
        if (afterElement == null) {
            container.appendChild(draggable);
        } else {
            container.insertBefore(draggable, afterElement);
        }
    });
});

function getDragAfterElement(container, y) {
    // Key line to update if re-using
    const draggableElements = [...container.querySelectorAll('.accordion-item:not(.dragging)')];

    return draggableElements.reduce((closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;
        if (offset < 0 && offset > closest.offset) {
            return { offset: offset, element: child };
        } else {
            return closest;
        }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
}

function updateCategoryOrderOnServer() {
  if (!beginOperation()) {
    // If beginOperation returns false, it means an operation is already in progress.
    return;
  }
  showAlert('Updating order...', 'primary', true);
  // Adjust the selector and method of getting the identifier based on your HTML structure.
  let counter = 0;
  let newCategoryOrderArray = []
  document.querySelectorAll('.spaceCategories').forEach(category => {
    const categoryName = category.getAttribute("space-category");
    newCategoryOrderArray.push({category: categoryName, order: counter});
    counter += 1;
  })


  fetch(`/user/scenarios/${scenarioId}/updateCategoryOrder`, {
      method: 'PUT',
      headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify({ newOrder: newCategoryOrderArray }),
  })
  .then(response => response.json())
  .then(data => {
      console.log('Order update success:', data);
      showAlert("Order updated", "success")
      // Handle success response.
  })
  .catch((error) => {
      console.error('Order update error:', error);
      showAlert("Issue updating order", "danger")
      // Handle error.
  })
  .finally(() => {
    endOperation();
  });
}


const showAlert = (message, type, isLoading = false, long = false) => {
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

  let duration = long ? 10000 : 3000; // Set duration based on long parameter

  if (!isLoading) {
      setTimeout(() => {
          alert.remove();
      }, duration);
  }
};

// Prevent people from ever entering a negative number
document.addEventListener("DOMContentLoaded", function() {
  // Find all input elements of type number
  // const inputs = document.querySelectorAll('input[type="number"]');
  const inputs = document.querySelectorAll('input[type="number"]:not(#openCircNumber):not(#enclosedCircNumber):not(#lossFactorNumber)');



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

// Component Details Modal
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll('.moreDetails').forEach(button => {
      button.addEventListener('click', async function() {
          const attributeId = this.getAttribute('attribute-id');
          const scenarioId = document.querySelector('#data').getAttribute('data-scenario-id');
          const projectId = document.querySelector('#data').getAttribute('data-project-id');
          try {
              const response = await fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/attributes/${attributeId}`);
              if (response.ok) {
                  const data = await response.json();
                  displayComponentDetails(data);
                  const componentDetailsModal = new bootstrap.Modal(document.getElementById('componentDetailsModal'));
                  componentDetailsModal.show();
              } else {
                  console.error('Failed to fetch component details');
              }
          } catch (error) {
              console.error('Error:', error);
          }
      });
  });

  function displayComponentDetails(data) {
      const modalTitle = document.getElementById('componentModalTitle');
      const modalCategory = document.getElementById('componentCategory');
      const modalBody = document.getElementById('componentModalBody');
      
      modalTitle.innerText = data.name;
      modalCategory.innerText = data.category;

      const imagesHTML = data.images && data.images.length > 0 ? data.images.map((image, index) => `
          <div class="carousel-item ${index === 0 ? 'active' : ''}">
              <img src="${image.url}" class="d-block w-100 component-details-img" alt="${data.name} Image">
          </div>
      `).join('') : '';

      const carouselHTML = imagesHTML ? `
          <div id="carouselExampleControls" class="carousel slide" data-bs-ride="carousel">
              <div class="carousel-inner">
                  ${imagesHTML}
              </div>
              <button class="carousel-control-prev" type="button" data-bs-target="#carouselExampleControls" data-bs-slide="prev">
                  <span class="carousel-control-prev-icon" aria-hidden="true"></span>
                  <span class="visually-hidden">Previous</span>
              </button>
              <button class="carousel-control-next" type="button" data-bs-target="#carouselExampleControls" data-bs-slide="next">
                  <span class="carousel-control-next-icon" aria-hidden="true"></span>
                  <span class="visually-hidden">Next</span>
              </button>
          </div>
      ` : '';

      const priceHTML = data.price ? `
        <div class="d-flex align-items-center mb-3">
           <div>Price: ${data.price}</div>
        </div>` : '';

      const linkHTML = data.link ? `
        <div class="d-flex align-items-center mb-3">
          <i class="bi bi-globe me-1"></i> <a href="${data.link.startsWith('http://') || data.link.startsWith('https://') ? data.link : 'https://' + data.link}" target="_blank">Link</a>
        </div>` : '';

      const notesHTML = data.notes ? `
        <div class="d-flex align-items-center mb-3">
          <div>Notes: ${data.notes}</div>
        </div>` : '';

      const linkedSpacesHTML = data.linkedSpaces && data.linkedSpaces.length > 0 ? data.linkedSpaces.map(space => `<div>${space.fullName}</div>`).join('') : '<div>No linked spaces</div>';

      const detailsHTML = `
        ${priceHTML}
        ${priceHTML && linkHTML ? '<hr>' : ''}
        ${linkHTML}
        ${linkHTML && notesHTML ? '<hr>' : ''}
        ${notesHTML}
      `;

      const linkedSpacesSection = `
        <div class="linked-spaces" style="max-height: 200px; overflow-y: auto;">
            <h5>Linked Spaces:</h5>
            ${linkedSpacesHTML}
        </div>
      `;

      if (imagesHTML) {
          modalBody.innerHTML = `
              <div class="container">
                  <div class="row">
                      <div class="col-6">
                          ${carouselHTML}
                      </div>
                      <div class="col-6">
                          ${detailsHTML}
                          ${linkedSpacesSection}
                      </div>
                  </div>
              </div>
          `;
      } else {
          modalBody.innerHTML = `
              <div class="container">
                  <div class="row">
                      <div class="col-6">
                          ${detailsHTML}
                      </div>
                      <div class="col-6">
                          ${linkedSpacesSection}
                      </div>
                  </div>
              </div>
          `;
      }
  }
});



// Help Videos
document.getElementById('helpButton').addEventListener('click', function() {
  let videoContainer = document.getElementById('videoContainer');
  
  // Toggle video display logic
  if (videoContainer.style.display === 'none' || videoContainer.style.display === '') {
    const videoHTML = '<iframe width="100%" height="100%" src="https://www.youtube.com/embed/5NgIMckghIk?si=36Q6t8AVVxHaL4tr"   title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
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


// Current State of Certain Inputs (used for preventing blanks)
let openCirculation = document.getElementById("data").getAttribute("openCirculation");
let enclosedCirculation = document.getElementById("data").getAttribute("enclosedCirculation");
let lossFactor = document.getElementById("data").getAttribute("lossFactor");
let targetCollaborationRatio = document.getElementById("data").getAttribute("targetCollaborationRatio");
let percentEnclosedCollaboration = document.getElementById("data").getAttribute("percentEnclosedCollaboration");
let dsr = document.getElementById("data").getAttribute("dsr");
let percentAssigned = document.getElementById("data").getAttribute("percentAssigned");

function preventBlankInputs () {
  const selectedCollaborationAllocation = document.querySelector('input[name="scenario[designAssumptions][collaborationAllocation]"]:checked').value;
  const openCircInput = document.getElementById("openCircNumber");
  const enclosedCircInput = document.getElementById("enclosedCircNumber");
  const lossFactorInput = document.getElementById("lossFactorNumber");
  const targetCollaborationRatioInput = document.getElementById("targetCollaborationRatio");
  const percentEnclosedCollaborationNumberInput = document.getElementById("percentEnclosedCollaborationNumber");
  const dsrInput = document.getElementById("levelOfSharingInput");
  const percentAssignedInput = document.getElementById("seatAssignmentInput");

  let somethingWasBlank = false;

  if (!percentAssignedInput.value) {
    percentAssignedInput.value = parseInt(percentAssigned)
    somethingWasBlank = true;
  } else {
    percentAssigned = parseInt(percentAssignedInput.value)
  }

  if (!dsrInput.value || dsrInput.value === '0' || parseFloat(dsrInput.value) < 1) {
    dsrInput.value = parseFloat(dsr)
    document.getElementById('sharingRatioText').innerText = `${parseFloat(dsr)} people for every 1 individual seat (workstations + offices)`;
    somethingWasBlank = true;
  } else {
    dsr = parseFloat(dsrInput.value)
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
});


// Stuff Relating to New Programming Methodologies
document.addEventListener("DOMContentLoaded", () => {
    const disableSharingAndCollabRatioLocal = (disable = true) => {
        const sharingRatioInput = document.getElementById("levelOfSharingInput")
        const collaborationRatioInput = document.getElementById("targetCollaborationRatio")

        if (disable) {
          sharingRatioInput.disabled = true
          const iWantBtn = document.getElementById("iWantToAdjustDeskSharing");
          if (iWantBtn) iWantBtn.classList.remove("d-none")
          collaborationRatioInput.disabled = true
          document.getElementById("iWantToAdjustCollaborationRatio").classList.remove("d-none")
        } else {
          sharingRatioInput.disabled = false
          const iWantBtn = document.getElementById("iWantToAdjustDeskSharing");
          if (iWantBtn) iWantBtn.classList.add("d-none")
          collaborationRatioInput.disabled = false
          document.getElementById("iWantToAdjustCollaborationRatio").classList.add("d-none")
        }
    }

    function rotateIcon(element) {
      const icon = element.querySelector("i");
      console.log(icon)
      icon.classList.toggle('rotated-90');
    }
  
    function updateToggleStatus(element) {
      const oldStatus = element.getAttribute("status");
      const newStatus = oldStatus === "open" ? "closed" : "open";
      const category = element.getAttribute("space-category");
      console.log("Category: ", category);
      element.setAttribute("status", newStatus);
  
      // if (oldStatus === "open") {
      //   document.querySelector(`.workpointCategoryCollapse[category="${category}"]`).classList.add("d-none");
      // } else {
      //   document.querySelector(`.workpointCategoryCollapse[category="${category}"]`).classList.remove("d-none");
      // }
    }
  
    document.querySelectorAll(".toggles").forEach(toggle => {
        toggle.addEventListener("click", () => {
            // console.log("toggle clicked")
            rotateIcon(toggle);
            updateToggleStatus(toggle);
        });
    });
  
    const getNewSharingAndCollabRatios = () => {
      const workpointCoverageIndividual = document.querySelector(".workpointCoverage[category='Individual']").value / 100
      const efficiencyIndividual = document.querySelector(".workpointEfficiency[category='Individual']").value / 100
      const adjustedWorkpointCoverageIndividual = workpointCoverageIndividual / efficiencyIndividual
      document.querySelector(".individualAdjustedCoverageIndex").innerText = `${(adjustedWorkpointCoverageIndividual).toFixed(2)}` // Update the adjusted workpoint coverage in the UI
      
      const workpointCoverageCollaboration = document.querySelector(".workpointCoverage[category='Collaboration']").value / 100
      const efficiencyCollaboration = document.querySelector(".workpointEfficiency[category='Collaboration']").value / 100
      const adjustedWorkpointCoverageCollaboration = workpointCoverageCollaboration / efficiencyCollaboration
      document.querySelector(".collaborationAdjustedCapacityIndex").innerText = `${(adjustedWorkpointCoverageCollaboration).toFixed(2)}` // Update the adjusted workpoint coverage in the UI
  
      const percentAssigned = document.getElementById("seatAssignmentInput").value / 100
      document.querySelector(".percentShared").innerText = `${Math.round((1 - percentAssigned) * 100)}` // Update the percent assigned in the UI

      const assignedIndividualSeatExplainer = document.getElementById("assignedIndividualSeatExplainer")

      const planningShowUpRate = document.getElementById("planningShowUpRateInput").value / 100

      if (percentAssigned > 0) {
        document.querySelectorAll(".unhideIfAnyAssigned").forEach(el => {
          el.classList.remove("d-none")
        })

        if (percentAssigned === 1) {
          assignedIndividualSeatExplainer.innerText = "Since the entire population is assigned, everyone is always guaranteed a seat and are excluded from the workpoint calculations."
        } else {
          assignedIndividualSeatExplainer.innerHTML = `Since <span class="percentAssigned"></span>% of the total office population is assigned, these people are always guaranteed a seat and are excluded from the workpoint calculations.`
        }
      } else {
        document.querySelectorAll(".unhideIfAnyAssigned").forEach(el => {
          el.classList.add("d-none")
        })
      }

      if (percentAssigned < 1) {
        document.querySelectorAll('.unhideIfAnySharing').forEach(el => {
          el.classList.remove('d-none');
        })
      } else {
        document.querySelectorAll('.unhideIfAnySharing').forEach(el => {
          el.classList.add('d-none');
        })
      }

      if (percentAssigned === 1) {
        document.querySelectorAll('.hideIfFullyAssigned').forEach(el => {
          el.classList.add('d-none');
        })
      }

      document.querySelectorAll(".planningShowUpRate").forEach(el => {
        el.innerText = `${Math.round(planningShowUpRate * 100)}` // Update the planning show-up rate in the UI
      })

      
      document.querySelectorAll(".percentAssigned").forEach(el => {
        el.innerText = `${Math.round(percentAssigned * 100)}` // Update the percent assigned in the UI
      })

      const sharingRatioSharingPop = (1 / (adjustedWorkpointCoverageIndividual * planningShowUpRate)).toFixed(2);

      const collaborationRatio = ((adjustedWorkpointCoverageCollaboration * planningShowUpRate) / (percentAssigned + adjustedWorkpointCoverageIndividual * (1 - percentAssigned) * planningShowUpRate)).toFixed(2)

      // console.log("Adjusted Workpoint Coverage Individual: ", adjustedWorkpointCoverageIndividual)
      // console.log("Adjusted Workpoint Coverage Collaboration: ", adjustedWorkpointCoverageCollaboration)
  
      document.querySelectorAll(".sharingPopSharingRatio").forEach(el => {
        el.innerText = `${sharingRatioSharingPop}` // Update the sharing ratio in the UI
      })

      document.querySelectorAll(".collaborationRatio").forEach(el => {
        el.innerText = `${collaborationRatio}` // Update the sharing ratio in the UI
      })
  
      document.getElementById("levelOfSharingInput").value = parseFloat(sharingRatioSharingPop);
      // Slider removed - update explainer text for both old and new UI
      const oldSharingText = document.getElementById("sharingRatioText");
      if (oldSharingText) oldSharingText.innerText = `${sharingRatioSharingPop} people for every 1 individual seat (workstations + offices)`;
      const dsrValEl = document.getElementById("assumptionsDsrValue");
      if (dsrValEl) dsrValEl.textContent = sharingRatioSharingPop;
  
      document.getElementById("targetCollaborationRatioRadio").checked = true
      document.getElementById("targetCollaborationRatio").value = parseFloat(collaborationRatio); // Update the collaboration ratio input as well
  
      return {sharingRatioSharingPop, collaborationRatio};
    }
  
    document.querySelectorAll(".planningMethodologyButton").forEach(button => {
      button.addEventListener("click", async () => {
        if (!beginOperation()) {
          // If beginOperation returns false, it means an operation is already in progress.
          return;
        }
  
        document.querySelectorAll(".planningMethodologyButton").forEach(b => {
          b.disabled = true
        })
  
        showAlert('Updating planning methodology...', 'primary', true);
        button.querySelector(".spinner-border").classList.remove("d-none")
  
        const methodology = button.getAttribute("methodology")
  
        console.log("Methodology: ", methodology)
  
        const otherButton = methodology === "Standard" ? document.querySelector('.planningMethodologyButton[methodology="Advanced"]') : document.querySelector('.planningMethodologyButton[methodology="Standard"]')
  
        let newCard;
        let oldCard;
  
        let ratios;
  
        planningMethodology = methodology;
  
        if (methodology === 'Standard'){
          planningMethodology = 'Standard'
          console.log("Methodology standard")
          newCard = document.getElementById("standardMethodologyCard")
          oldCard = document.getElementById("advancedMethodologyCard")
          disableSharingAndCollabRatio(false)
          document.getElementById("advancedWorkpointSection").classList.add("d-none");
          document.getElementById("standardWorkpointSection").classList.remove("d-none");
        } else {
          planningMethodology = 'Advanced'
          console.log("Methodology Advanced")
          newCard = document.getElementById("advancedMethodologyCard")
          oldCard = document.getElementById("standardMethodologyCard")
          disableSharingAndCollabRatio(true)
          document.getElementById("standardWorkpointSection").classList.add("d-none");
          document.getElementById("advancedWorkpointSection").classList.remove("d-none");
          document.getElementById("targetCollaborationRatioRadio").checked = true
          const contentToHide = document.getElementById('contentToHide').style = 'block';
  
          ratios = getNewSharingAndCollabRatios();
        }
        
        otherButton.classList.remove('btn-primary')
        otherButton.classList.add('btn-outline-primary')
        otherButton.querySelector('.select').innerText = 'Select'
  
        oldCard.querySelector('.card-header').classList.remove("text-bg-primary", "border-primary")
        oldCard.classList.remove("border-primary")
  
        button.classList.remove('btn-outline-primary')
        button.classList.add('btn-primary')
        button.querySelector('.select').innerText = 'Selected'
        
        newCard.querySelector('.card-header').classList.add("text-bg-primary", "border-primary")
        newCard.classList.add("border-primary")
  
        try {
            const value = { methodology }; // Store as an object
            console.log("Value: ", value);
  
            const url = `/user/updateAssumptions/planningMethodology/${scenarioId}`;
            let requestBody;
            if (methodology === 'Advanced' && ratios) {
                requestBody = { methodology, ...ratios };  // Combine the objects
            } else {
                requestBody = { methodology };  // Just use methodology
            }
  
            const options = { 
                method: 'PUT', 
                body: JSON.stringify(requestBody), 
                headers: { 
                    'Content-Type': 'application/json', 
                    'X-Requested-With': 'XMLHttpRequest'
                } 
            };
  
            const response = await fetch(url, options);
            const data = await response.json(); // Parse response
  
            if (!response.ok) {
              throw new Error(data.message || "Something went wrong.");
            } else {
              showAlert('Planning methodology updated', 'success');
            }
        } catch (error) {
            showAlert('Something went wrong updating planning methodology', 'danger');
            console.error(`Fetch error: ${error.message}`);
        } finally {
          endOperation();
          button.querySelector(".spinner-border").classList.add("d-none")
          document.querySelectorAll(".planningMethodologyButton").forEach(b => {
            b.disabled = false
          })
          location.reload();
        }
      });
    });
  
    document.getElementById("seatAssignmentInput").addEventListener("input", function() {
      if (planningMethodology === "Advanced") {
        getNewSharingAndCollabRatios();
      }
    })

    // Slider removed - no event listener needed
  
    document.getElementById("planningShowUpRateInput").addEventListener("input", function() {
      getNewSharingAndCollabRatios();
    })
  
  // Update Adjusted Workpoing Coverage in Real Time 
  
    function updateAdjustedCoverage(index) {
      let workpointCoverageInput = document.getElementById(`workpointCoverage${index}`);
      let efficiencyInput = document.getElementById(`efficiency${index}`);
      let adjustedWorkpointCoverageInput = document.getElementById(`adjustedWorkpointCoverage${index}`).querySelector(".coverage");
  
      let workpointCoverage = parseFloat(workpointCoverageInput.value) || 0;
      let efficiency = parseFloat(efficiencyInput.value) || 0;
  
      let adjustedCoverage = efficiency !== 0 
        ? Math.round((workpointCoverage / 100) / (efficiency / 100) * 100) 
        : "N/A";
  
      adjustedWorkpointCoverageInput.innerHTML = `${adjustedCoverage}` + "%";
    }
  
    // Attach event listeners to all input fields
    document.querySelectorAll(".workpointCoverage, .workpointEfficiency").forEach(input => {
      input.addEventListener("input", function () {
        let index = this.getAttribute("data-index");
        updateAdjustedCoverage(index);
  
        if (input.getAttribute("category") === 'Individual' || input.getAttribute("category") === 'Collaboration') {
          console.log("You changed workpoint coverage or efficiency for category: ", input.getAttribute("category"));
          getNewSharingAndCollabRatios();
        }
      });
    });
  
    // Declare a debounce timer variable outside of the loop
    let debounceTimer;
  
    document.querySelectorAll(".advancedWorkpoints").forEach(input => {
      input.addEventListener("input", () => {
        // Clear any previous timer
        clearTimeout(debounceTimer);
        
        // Set a new timer that will execute your code after 3000ms
        debounceTimer = setTimeout(async () => {
          lockInputs("advancedWorkpoints");
          const planningShowUp = document.getElementById("planningShowUpRateInput").value;
          
          let workpointCategories = [];
          let turnedOffWorkpointCategories = [];
          document.querySelectorAll(".workpointCategoryRow").forEach(cat => {
            const category = cat.getAttribute("category");
            const useCoverage = cat.querySelector(".useCoverage").checked;
            if (useCoverage === false) {
              turnedOffWorkpointCategories.push(category)
              showCategoryInputs(cat, false)
            } else {
              showCollapse(category)
              showCategoryInputs(cat, true)
            }
            const workpointCoverage = cat.querySelector(".workpointCoverage").value;
            const workpointEfficiency = cat.querySelector(".workpointEfficiency").value;
      
            workpointCategories.push({ category, useCoverage, workpointCoverage, workpointEfficiency });
          });

          if (turnedOffWorkpointCategories.length > 0) {
            turnedOffWorkpointCategories.forEach(cat => {
              makeAllStandard(cat)
              showCollapse(cat, false)
            })
          }
          
          if (!validateInputs("advancedWorkpoints")) {
            console.log("Invalid inputs, not saving workpoints")
            unlockInputs("advancedWorkpoints")
            disableAdvancedWorkpointInputs();
            return
          } else {
            await saveAdvancedWorkpoints(workpointCategories, planningShowUp);
            disableAdvancedWorkpointInputs();
          }
        }, 3000);
      });
    });
  
  
    const saveAdvancedWorkpoints = async (categories, planningShowUp) => {
      showAlert("Saving advanced workpoint assumptions...", "primary", true);
      let results;

      try {
        const response = await fetch(`/api/scenarios/${scenarioId}/updateWorkpointCoverages`, {
          method: 'PUT',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({categories, planningShowUp})
        })
  
        const data = await response.json();
  
        if (data.status === "error") {
          throw new Error(data.message || "Something went wrong.");
        }

        updateCompositionTotals();

        // Enable the allocation type switches in standard, if necessary
        categories.forEach(cat => {
          const category = cat.category;
          const useCoverage = cat.useCoverage;

          if (useCoverage === true) {
            const standardContainer = document.querySelector(`.standardContainer[category="${category}"]`);
      
            if (standardContainer) {
              standardContainer.querySelectorAll('li').forEach(listItem => {
                const switchInput = listItem.querySelector('.allocationTypeSwitch');
                switchInput.disabled = false;
              })
            }

            if (category !== "Individual" && category !== "Collaboration") {
              document.querySelector(`.cumulativeComposition[category="${category}"]`).classList.remove("d-none")
            }
          }
        })
  
        showAlert("Advanced workpoints assumptions saved", "success")
      } catch (error) {
        console.error('Error:', error);
        showAlert('Error saving advanced workpoint assumptions', 'danger');
      } finally {
        // unlockInputs("advancedWorkpoints")
        unlockInputs("advancedWorkpoints")
      }
      
    }
  
    const disableAdvancedWorkpointInputs = (disable = true) => {
      document.querySelectorAll(".workpointCategoryRow").forEach(cat => {
        const useCoverage = cat.querySelector(".useCoverage").checked
        const category = cat.getAttribute("category");
        
        if (category !== 'Individual' && category !== 'Collaboration') {
          if (!useCoverage) {
            cat.querySelector(".workpointCoverage").disabled = true
            cat.querySelector(".workpointEfficiency").disabled = true
            cat.querySelector(".adjustedWorkpointCoverage").style.color = "grey"
          } else {
            cat.querySelector(".workpointCoverage").disabled = false
            cat.querySelector(".workpointEfficiency").disabled = false
            cat.querySelector(".adjustedWorkpointCoverage").style.color = "black"
          }
        } else {
          cat.querySelector(".useCoverage").disabled = true
        }

      })
    }
  
    disableAdvancedWorkpointInputs();
  
    // Correct way to trigger a Bootstrap tab
    // Trigger the workpoints tab
    const workpointsTab = document.getElementById('workpoints-tab');
  
    document.getElementById("iWantToAdjustDeskSharing").addEventListener("click", () => {
      // Use the show() method to activate the tab
      new bootstrap.Tab(workpointsTab).show();
      showAlert("Adjust the workpoint coverage index and/or efficiency % for individual space and the sharing ratio will adjust accordingly. If you would prefer the sharing ratio to be an input, go to the 'Methodology' tab and select 'Standard.'", "primary", false, true)
    });
  
    document.getElementById("iWantToAdjustCollaborationRatio").addEventListener("click", () => {
      // Use the show() method to activate the tab
      new bootstrap.Tab(workpointsTab).show();
      showAlert("Adjust the workpoint coverage index and/or efficiency % for collaboration space and the sharing ratio will adjust accordingly. If you would prefer the collaboration ratio to be an input, go to the 'Methodology' tab and select 'Standard.'", "primary", false, true)
    })
  
    const saveWorkpoints = async () => {
      const data = []
      document.querySelectorAll(".workpoint").forEach(category => {
        const name = category.getAttribute("category-name")
        data.push({ name, efficiency: category.value})
      })
    
      showAlert("Saving workpoint data...", "primary", true);
    
      try {
        const response = await fetch(`/users/scenarios/${scenarioId}/saveWorkpointEfficiencies`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({data})
        })
    
        if(!response.ok) {
          throw new Error('Network response was not ok');
        }
  
      } catch (error) {
        console.error('Error:', error);
        showAlert('Error saving workpoint data', 'danger');
      } finally {
        unlockInputs("workpoint")
        showAlert("Workpoint data saved", "success")
      }
    }
  
    document.querySelectorAll(".workpoint").forEach(input => {
      input.addEventListener("input", () => {
        // Clear any previous timer
        clearTimeout(debounceTimer);
        
        // Set a new timer that will execute your code after 3000ms
        debounceTimer = setTimeout(async () => {
          lockInputs("workpoint");
          
          showAlert('Saving workpoint data...', 'primary', true);
  
          await saveWorkpoints();
        }, 3000);
      });
    });
  
  });
  
  
  ///////////////
  
  // Global variables for tracking state
  // Global variables for tracking state
  let compositionChangeQueue = [];
  let allocationSwitchQueue = [];
  let isProcessingQueue = false;
  let processingSpaceIds = new Set(); // Track spaces currently being processed
  
  document.addEventListener('DOMContentLoaded', () => {
    // Set up event listeners for allocation type switches
    setupAllocationSwitchListeners();
    
    // Set up event listeners for composition inputs
    setupCompositionInputListeners();
    
    // Initialize the UI state
    updateCompositionTotals();
    checkEmptyContainers();

  });
  
  function setupAllocationSwitchListeners() {
    // Use event delegation for switch changes
    document.addEventListener('change', function(event) {
      if (event.target.classList.contains('allocationTypeSwitch')) {
        handleSwitchChange(event);
      }
    });
  }
  
  function setupCompositionInputListeners() {
    // Use event delegation for composition inputs
    document.addEventListener('input', function(event) {
      if (event.target.classList.contains('composition-input')) {
        handleCompositionInput(event);
      }
    });
  }
  
  function handleCompositionInput(event) {
    const input = event.target;
    // Find the closest list item and then the switch input within it
    const listItem = input.closest('li');
    const switchInput = listItem.querySelector('.form-check-input.allocationTypeSwitch');
    const spaceId = switchInput.getAttribute('space-id');
    const category = input.getAttribute('category');
    const value = parseInt(input.value) || 0;
    
    // Clear existing timeout
    clearTimeout(debounceTimer);
    
    // Add to composition change queue
    const existingIndex = compositionChangeQueue.findIndex(item => item.spaceId === spaceId);
    if (existingIndex !== -1) {
      // Update existing entry
      compositionChangeQueue[existingIndex].value = value;
    } else {
      // Add new entry
      compositionChangeQueue.push({
        spaceId,
        category,
        value,
        input
      });
    }
    
    // Set timeout to process the queue
    debounceTimer = setTimeout(() => {
      if (!isProcessingQueue) {
        processQueues();
      }
    }, 1500);
  }
  
  function handleSwitchChange(event) {
    const switchInput = event.target;
    const spaceId = switchInput.getAttribute('space-id');
    const category = switchInput.getAttribute('category');
    const currentStatus = switchInput.getAttribute('status');
    
    // Prevent duplicate processing
    if (processingSpaceIds.has(spaceId)) {
      return;
    }
    
    // Determine target status and container
    const newStatus = currentStatus === 'advanced' ? 'standard' : 'advanced';
    const targetContainer = document.querySelector(`.${newStatus}Container[category="${category}"]`);
    const sourceContainer = document.querySelector(`.${currentStatus}Container[category="${category}"]`);
    
    if (targetContainer && sourceContainer) {
      const listItem = switchInput.closest('li');
      
      // Mark this space as being processed
      processingSpaceIds.add(spaceId);
      
      // Immediately move the element for better UX
      // Remove from source container
      sourceContainer.removeChild(listItem);
      
      // Update switch attributes before moving
      switchInput.setAttribute('status', newStatus);
      
      // Transform the list item structure
      if (newStatus === 'advanced') {
        transformToAdvancedListItem(listItem);
      } else {
        transformToStandardListItem(listItem);
      }
      
      // Add to target container
      targetContainer.appendChild(listItem);
      
      // Update the UI state
      updateCompositionTotals();
      checkEmptyContainers();
      
      // Queue the API call without visual delay
      allocationSwitchQueue.push({
        spaceId,
        category,
        newStatus,
        switchInput,
        completed: true // Mark as already visually completed
      });
      
      // Trigger the API call after a short delay
      setTimeout(() => {
        if (!isProcessingQueue) {
          processQueues();
        }
      }, 300);
    }
  }
  
  async function processQueues() {
    if (isProcessingQueue || (compositionChangeQueue.length === 0 && allocationSwitchQueue.length === 0)) {
      return;
    }
    
    isProcessingQueue = true;
    const updatedSpaceIds = new Set(); // Track which spaces were updated
    
    try {
      // Process allocation switches first if any
      if (allocationSwitchQueue.length > 0) {
        // Keep track of spaces that will be updated
        allocationSwitchQueue.forEach(item => {
          updatedSpaceIds.add(item.spaceId);
        });
        
        await processAllocationSwitches();
      }
      
      // Process composition changes if any
      if (compositionChangeQueue.length > 0) {
        // Keep track of spaces that will be updated
        compositionChangeQueue.forEach(item => {
          updatedSpaceIds.add(item.spaceId);
        });
        
        // Lock composition inputs while processing
        lockInputs('composition-input');
        await processCompositionChanges();
        unlockInputs('composition-input');
      }
      
      // Now that all updates are complete, update the space cards
      // Add a small delay to ensure the server has processed everything
      setTimeout(async () => {
        for (const spaceId of updatedSpaceIds) {
          await updateSpaceCardAllocationInfo(spaceId);
        }
      }, 500); // 500ms delay should be enough for server-side processing
      
    } catch (error) {
      console.error('Error processing changes:', error);
      showAlert('Error updating allocation settings', 'danger');
    } finally {
      // Clear processing state
      isProcessingQueue = false;
      
      // Check if new items were added to queues while processing
      if (compositionChangeQueue.length > 0 || allocationSwitchQueue.length > 0) {
        setTimeout(processQueues, 100); // Process remaining items
      }
    }
  }
  
  async function processAllocationSwitches() {
    const switchesToProcess = [...allocationSwitchQueue];
    allocationSwitchQueue = []; // Clear the queue
    
    // Prepare batch data for API call
    const batchData = switchesToProcess.map(item => ({
      spaceId: item.spaceId,
      category: item.category,
      allocationType: item.newStatus === 'advanced' ? 'Advanced' : 'Standard'
    }));
    
    // Show alert
    showAlert('Updating allocation types...', 'primary', true);
    
    try {
      // Make the actual API call
      const response = await fetch(`/api/scenarios/${scenarioId}/updateAllocationTypes`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({ changes: batchData })
      });
      
      if (!response.ok) {
        throw new Error(`Server returned ${response.status}: ${response.statusText}`);
      }
      
      const result = await response.json();
      
      if (result.success) {
        showAlert('Allocation types updated successfully', 'success');
      } else {
        throw new Error(result.message || 'Unknown error');
      }
    } catch (error) {
      console.error('Error updating allocation types:', error);
      showAlert('Error updating allocation types: ' + error.message, 'danger');
      throw error; // Re-throw to be caught by the caller
    } finally {
      // Clear processing flags for these spaces
      switchesToProcess.forEach(item => {
        processingSpaceIds.delete(item.spaceId);
      });
    }
  }
  
  function transformToAdvancedListItem(listItem) {
    // Get necessary attributes
    const spaceName = listItem.querySelector('.twoThirdP').textContent.trim();
    const spaceId = listItem.getAttribute('space-id');
    const category = listItem.getAttribute('category');
    
    // Get the current structure of the allocation display element
    const allocationDisplay = listItem.querySelector('.row.halfP, .col-6');
    
    // Create the composition input structure
    const compositionColumn = document.createElement('div');
    compositionColumn.className = 'col-xxl-3 col-lg-4 col-5';
    compositionColumn.innerHTML = `
      <div class="input-group mx-auto">
        <input min="0" max="100" step="1" type="number" 
               class="form-control text-end composition-input"
               value="0"
               aria-label="Composition Percentage"
               category="${category}">
        <span class="input-group-text px-2">%</span>
      </div>
    `;
    
    // Replace the allocation display with the composition input
    if (allocationDisplay) {
      allocationDisplay.parentNode.replaceChild(compositionColumn, allocationDisplay);
    } else {
      // If structure is different, recreate the entire content
      const rowDiv = listItem.querySelector('.row.align-items-center');
      if (rowDiv) {
        rowDiv.innerHTML = `
          <div class="col-auto pe-0">
            <div class="form-check form-switch">
              <input class="form-check-input allocationTypeSwitch" type="checkbox" role="switch" 
                     status="advanced" space-id="${spaceId}" category="${category}" checked>
            </div>
          </div>
          <div class="col ps-2 my-auto twoThirdP">${spaceName}</div>
          <div class="col-xxl-3 col-lg-4 col-5">
            <div class="input-group mx-auto">
              <input min="0" max="100" step="1" type="number" 
                     class="form-control text-end composition-input"
                     value="0"
                     aria-label="Composition Percentage"
                     category="${category}">
              <span class="input-group-text px-2">%</span>
            </div>
          </div>
        `;
      }
    }
  }
  
  function transformToStandardListItem(listItem) {
    // Get necessary attributes
    const spaceName = listItem.querySelector('.twoThirdP').textContent.trim();
    const spaceId = listItem.getAttribute('space-id');
    const category = listItem.getAttribute('category');
    const allocationInfo = listItem.getAttribute('allocation-info') || "Missing allocation info";
    
    // Get the composition input column
    const compositionColumn = listItem.querySelector('.col-xxl-3, .col-lg-4, .col-5');
    
    // Create allocation description display
    const allocationDisplay = document.createElement('div');
    allocationDisplay.className = 'col-6';
    allocationDisplay.innerHTML = `
      <div class="row halfP text-end me-1">
        <div class="px-0"><strong>Primary:</strong> ${allocationInfo}</div>
      </div>
    `;
    
    // Replace the composition input with the allocation display
    if (compositionColumn) {
      compositionColumn.parentNode.replaceChild(allocationDisplay, compositionColumn);
    } else {
      // If structure is different, recreate the entire content
      const rowDiv = listItem.querySelector('.row.align-items-center');
      if (rowDiv) {
        rowDiv.innerHTML = `
          <div class="col-auto pe-0">
            <div class="form-check form-switch">
              <input class="form-check-input allocationTypeSwitch" type="checkbox" role="switch" 
                     status="standard" space-id="${spaceId}" category="${category}">
            </div>
          </div>
          <div class="col ps-2 my-auto twoThirdP">${spaceName}</div>
          <div class="col-6">
            <div class="row halfP text-end me-1">
              <div class="px-0"><strong>Primary:</strong> ${primaryAllocation}</div>
            </div>
          </div>
        `;
      }
    }
  }
  
  async function processCompositionChanges() {
    // Validate composition inputs before processing
    if (!validateInputs('composition-input')) {
      // If validation fails, don't proceed with the PUT request
      compositionChangeQueue = []; // Clear the queue anyway
      unlockInputs("composition-input");
      return; // Exit the function early
    }

    const compositionsToProcess = [...compositionChangeQueue];
    compositionChangeQueue = []; // Clear the queue
    
    // Group by category for batch updates
    const compositionsByCategory = {};
    compositionsToProcess.forEach(item => {
      if (!compositionsByCategory[item.category]) {
        compositionsByCategory[item.category] = [];
      }
      compositionsByCategory[item.category].push({
        spaceId: item.spaceId,
        value: item.value
      });
    });
    
    // Show alert
    showAlert('Updating composition values...', 'primary', true);
    
    try {
      // Process each category batch
      for (const [category, compositions] of Object.entries(compositionsByCategory)) {
        // Make the actual API call
        const response = await fetch(`/api/scenarios/${scenarioId}/updateCompositions`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest'
          },
          body: JSON.stringify({ 
            category,
            compositions
          })
        });
        
        if (!response.ok) {
          throw new Error(`Server returned ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        
        if (!result.success) {
          throw new Error(result.message || 'Unknown error');
        } 
      }
      
      // Update the cumulative composition totals in the UI
      updateCompositionTotals();
      
      showAlert('Composition values updated successfully', 'success');
    } catch (error) {
      console.error('Error updating composition values:', error);
      showAlert('Error updating compositions: ' + error.message, 'danger');
      throw error; // Re-throw to be caught by the caller
    }
  }
  
  function updateCompositionTotals() {
    const warning = document.getElementById("workpointActionNeeded")
    let needsWarning = false;
    
    // For each category, recalculate the cumulative composition total
    document.querySelectorAll('.cumulativeComposition').forEach(totalElement => {
      const category = totalElement.getAttribute('category');
      const inputs = document.querySelectorAll(`.composition-input[category="${category}"]`);
      
      const numInputs = inputs.length;

      let total = 0;
      inputs.forEach(input => {
        total += parseInt(input.value) || 0;
      });
      
      totalElement.textContent = `Total: ${total}%`;
      


      // Highlight if not 100%
      if (total !== 100 && planningMethodology === 'Advanced' && numInputs > 0) {
        console.log("Action needed!")
        totalElement.classList.add('text-danger');

        needsWarning = true;
      } else {
        totalElement.classList.remove('text-danger');
        warning.classList.add("d-none")
      }
    });

    if (needsWarning) {
      warning.classList.remove("d-none")
    } else {
      warning.classList.add("d-none")
    }
  }
  
  function checkEmptyContainers() {
    document.querySelectorAll('.advancedContainer').forEach(container => {
      const category = container.getAttribute('category');
      const totalElement = document.querySelector(`.cumulativeComposition[category="${category}"]`);
      
      // Check if there are any items in the container
      const hasItems = container.querySelectorAll('li').length > 0;
      
      // Hide/show the total based on whether there are items
      if (totalElement) {
        if (hasItems) {
          totalElement.style.display = '';
        } else {
          totalElement.style.display = 'none';
        }
      }
    });
  }

  const updateAllocationInfo = (space) => {
    const spaceCard = document.getElementById(`space-card-${space._id}`);
  
    const allocationMethod = space.allocationMethod
    const allocationInfoSection = spaceCard.querySelector(".allocationInfo")
  
    if (allocationMethod === 'Advanced') {
      allocationInfoSection.innerHTML = `<span class="badge text-bg-light"><u>Composition:</u> ${space.workpointDescription}</span>`
    } else {
      if (space.usePrimary === true) {
        allocationInfoSection.innerHTML = `<span class="badge text-bg-light"><u>Primary Qty Allocation:</u> ${space.primaryAllocationDescription}</span>`
      } else {
        allocationInfoSection.innerHTML = `<span class="badge text-bg-light"><u>Alternative Qty Allocation:</u> ${space.alternativeAllocationDescription}</span>`
      }
    }
  }
  
  const grabSpace = async (spaceId) => {
    const response = await fetch(`/api/${scenarioId}/spaces/${spaceId}`);
    const space = await response.json();
    return space;
  }
  
  const updateSpaceCardAllocationInfo = async (spaceId) => {
    const space = await grabSpace(spaceId);
    updateAllocationInfo(space);
  }
  
  // Function to validate numeric input fields and set defaults if blank
  function validateInputs(inputSelector) {
    let isValid = true;
    const inputs = document.querySelectorAll(`.${inputSelector}`);
    
    inputs.forEach(input => {
      // Check if input is empty or NaN
      if (input.type === "number") {
        if (input.value.trim() === '' || isNaN(parseFloat(input.value))) {
          // Set default value to 100
          input.style.backgroundColor = "#ED4337"
          input.style.color = "white"
          isValid = false;
        } else {
          // Set default value to 100
          input.style.backgroundColor = "white"
          input.style.color = "black"
        }
      }       
    });
    
    // Show alert if any inputs were invalid
    if (!isValid) {
      showAlert("Empty inputs were set to default value (100).", "warning");
    }
    
    return isValid;
  }

  // Make all spaces for a category standard
  function makeAllStandard(category) {
    const advancedContainer = document.querySelector(`.advancedContainer[category="${category}"]`);
    const standardContainer = document.querySelector(`.standardContainer[category="${category}"]`);

    advancedContainer.querySelectorAll('li').forEach(listItem => {
      const switchInput = listItem.querySelector('.allocationTypeSwitch');
     
      // Change Switch Itself
      switchInput.checked = false;
      
      // Set status of switch
      switchInput.setAttribute('status', 'standard');

      // Disable
      switchInput.disabled = true

      advancedContainer.removeChild(listItem);      
       
      // Transform the list item structure to standard
      transformToStandardListItem(listItem);      

      standardContainer.appendChild(listItem); 
    })

    document.querySelector(`.cumulativeComposition[category="${category}"]`).classList.add("d-none")
  }
  
  function showCollapse(category, show = true) {
    console.log("Hit show collapse")

    const toggles = document.querySelector(`.toggles[space-category="${category}"]`);
    const collapse = document.querySelector(`.collapse[category="${category}"]`)
    const icon = toggles.querySelector(".toggle-icon")

    if (show === true) {
      toggles.setAttribute("status", "open");
      toggles.setAttribute("area-expanded", "true");
      toggles.classList.remove("collapsed");
      collapse.classList.add("show");
      icon.classList.add("rotated-90")
    } else {
      toggles.setAttribute("status", "closed");
      toggles.setAttribute("area-expanded", "false");
      toggles.classList.add("collapsed");
      collapse.classList.remove("show");
      icon.classList.remove("rotated-90")
    }
  }

  function showCategoryInputs(workpointCategoryRow, show = true) {
    const workpointCoverageInput = workpointCategoryRow.querySelector(".workpointCoverageInputGroup");
    const workpointEfficiencyInput = workpointCategoryRow.querySelector(".efficiencyInputGroup");
    const adjustedWorkpointCoverage = workpointCategoryRow.querySelector(".coverage");

    if (show === true) {
      workpointCoverageInput.classList.remove("d-none");
      workpointEfficiencyInput.classList.remove("d-none");
      adjustedWorkpointCoverage.classList.remove("d-none");
    } else {
      workpointCoverageInput.classList.add("d-none");
      workpointEfficiencyInput.classList.add("d-none");
      adjustedWorkpointCoverage.classList.add("d-none");
    }
  }
 
  

  function addToWorkpoints (planningMethodology, space, show) {
    console.log("Hit add to workpoints")
    console.log("Category: ", space.category)
    console.log("Space: ", space)
    if (planningMethodology === "Advanced" && space.category !== "Collaboration") {
      console.log("Planning methodology is advanced");
      if (show === true) {
        console.log("Show is true");
        if (space.seats && space.seats > 0) {
          console.log("Space has seats, adding to advanced workpoints");
          const workpointCategoryRow = document.querySelector(`.workpointCategoryRow[category="${space.category}"]`);

          if (workpointCategoryRow) {
            console.log("Found row")
            if (space.allocationMethod === 'Advanced') {
              const advancedContainer = document.querySelector(`.advancedContainer[category="${space.category}"]`);
              const spaceElement = document.createElement("li");
              spaceElement.className = "list-group-item";
              spaceElement.setAttribute("space-id", space._id);
              spaceElement.setAttribute("category", space.category);
              spaceElement.setAttribute("allocation-info", space.primaryAllocationDescription || "Missing allocation info");
              spaceElement.innerHTML = `
                <div class="row align-items-center">
                  <div class="col-auto pe-0">
                    <div class="form-check form-switch">
                      <input class="form-check-input allocationTypeSwitch" type="checkbox" role="switch" status="standard" space-id="${space._id}" category="${space.category}" checked>
                    </div>
                  </div>
                  <div class="col ps-2 my-auto twoThirdP">${space.name}</div>
                  <div class="col-xxl-3 col-lg-4 col-5">
                    <div class="input-group mx-auto">
                      <input min="0" max="100" step="1" type="number" 
                              class="form-control text-end composition-input"
                              id=""
                              value="${space.composition || 0}"
                              aria-label="Composition Percentage"
                              category="${space.category}">
                      <span class="input-group-text px-2">%</span>
                    </div>
                  </div>
                </div>
              `
              advancedContainer.appendChild(spaceElement);
            } else {
              // If the space is using coverage and has seats, add to advanced workpoints
              if (workpointCategoryRow) {
                const standardContainer = document.querySelector(`.standardContainer[category="${space.category}"]`);
                const spaceElement = document.createElement("li");
                spaceElement.className = "list-group-item";
                spaceElement.setAttribute("space-id", space._id);
                spaceElement.setAttribute("category", space.category);
                spaceElement.setAttribute("allocation-info", space.primaryAllocationDescription || "Missing allocation info");
                spaceElement.innerHTML = `
                  <div class="row align-items-center">
                    <div class="col-auto pe-0">
                      <div class="form-check form-switch">
                        <input class="form-check-input allocationTypeSwitch" type="checkbox" role="switch" status="standard" space-id="${space._id}" category="${space.category}">
                      </div>
                    </div>
                    <div class="col ps-2 my-auto twoThirdP">${space.name}</div>
                    <div class="col-6">
                      <div class="row halfP text-end me-1">
                        <div class="px-0"><strong>Primary:</strong> ${space.primaryAllocationDescription}</div>
                        ${space.alternativeAllocation.x && space.alternativeAllocation.y ? 
                        `<div class="px-0"><strong>Alt:</strong> ${space.alternativeAllocationDescription}</div>` 
                        : ''}
                      </div>
                    </div>
                  </div>
                `
                standardContainer.appendChild(spaceElement);
              }
            }
          }
          
          updateCompositionTotals()
        } 
      } else {
        console.log("Show is false");
        // If the space is not using coverage, remove from advanced workpoints
        const workpointCategoryRow = document.querySelector(`.workpointCategoryRow[category="${space.category}"]`);
        
        if (workpointCategoryRow) {
          console.log("Found row")
          const advancedContainer = document.querySelector(`.advancedContainer[category="${space.category}"]`);
          if (advancedContainer.querySelector(`li[space-id="${space._id}"]`)) {
            // If the space is already in the advanced container, remove it
            const spaceElement = advancedContainer.querySelector(`li[space-id="${space._id}"]`);
            if (spaceElement) {
              advancedContainer.removeChild(spaceElement);
            }
          }
          
          const standardContainer = document.querySelector(`.standardContainer[category="${space.category}"]`);
          if (standardContainer.querySelector(`li[space-id="${space._id}"]`)) {
            // If the space is already in the advanced container, remove it
            const spaceElement = standardContainer.querySelector(`li[space-id="${space._id}"]`);
            if (spaceElement) {
              standardContainer.removeChild(spaceElement);
            }
          }

          updateCompositionTotals()
        }
      }
      
    }
  }

  // Added 5.1.25
  const updateCollabCardCompositions = (meetingRooms, openCollabs) => {
    if (meetingRooms && meetingRooms.length > 0) {
      meetingRooms.forEach(room => {
        const card = document.getElementById(`space-card-${room._id}`);
        const badge = card.querySelector(".collabComposition");
        badge.textContent = room.collabCompositionDescription
      })
    }

    if (openCollabs && openCollabs.length > 0) {
      openCollabs.forEach(setting => {
        const card = document.getElementById(`space-card-${setting._id}`);
        const badge = card.querySelector(".collabComposition");
        badge.textContent = setting.collabCompositionDescription
      })
    }
  }

  function updateCompositionWarnings(data) {
    const warningMeetingRoomComps = document.getElementById('warningMeetingRoomComps')
    const warningMeetingRoomCompTotal = document.getElementById('warningMeetingRoomCompTotal')
    
    const warningOpenCollabComps = document.getElementById('warningOpenCollabComps')
    const warningMeetingOpenCollabTotal = document.getElementById('warningOpenCollabCompTotal')
    
    const warningActionNeeded = document.getElementById("warningActionNeeded")
  
    if (data.collaborationAllocation === "Allocation Ratio") {
      warningMeetingRoomComps.classList.add('d-none');
      warningOpenCollabComps.classList.add('d-none');
      warningMeetingRoomCompTotal.classList.add('d-none');
      warningMeetingOpenCollabTotal.classList.add('d-none');
      warningActionNeeded.classList.add('d-none');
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
        if (meetingRoom.composition != null && meetingRoom.composition > 0) {
          if (explainerElement) {
            explainerElement.textContent = `${meetingRoom.composition}% of meeting room seats will be a ${meetingRoom.fullName}`;
          }
  
          const missingCompBtn = document.getElementById(`missingCompWarning-${meetingRoom._id}`);
          if (missingCompBtn) missingCompBtn.remove(); // Remove the button if it exists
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
        if (openCollab.composition != null && openCollab.composition > 0) {
          if (explainerElement) {
            explainerElement.textContent = `${openCollab.composition}% of open collaboration seats will be a ${openCollab.fullName}`;
          } 
  
          const missingCompBtn = document.getElementById(`missingCompWarning-${openCollab._id}`);
          if (missingCompBtn) missingCompBtn.remove(); // Remove the button if it exists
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
    
      // console.log("Meeting Room Comp Total: ", meetingRoomCompTotal)
      // console.log("Open Collab Comp Total: ", openCollabCompTotal)
  
      if (somethingisWrong === true) {
        warningActionNeeded.classList.remove('d-none');
      } else {
        warningActionNeeded.classList.add('d-none');
      }
      
      // Re-Call ToolTips
      const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
      const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
    }
  }


  async function updateCollabUI() {
    try {
      // First get
      console.log("First get");

      // Initial fetch to potentially allow backend processes to complete
      const urlGet = `/api/user/projects/${projectId}/scenarios/${scenarioId}/headcount`;
      const response = await fetch(urlGet, {
        method: 'GET',
        headers: {
          'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
        }
      });

      const data = await response.json();
      console.log("DATA RECEIVED", data);

      updateCompositionWarnings(data);

      // Update Collab Composition on Cards
      updateCollabCardCompositions(data.meetingRooms, data.openCollab);

      // Only show collaboration message if not on Individual Seats tab
      const individualSeatsTab = document.getElementById('seatAllocation');
      const isOnIndividualSeats = individualSeatsTab && individualSeatsTab.classList.contains('active');
      if (!isOnIndividualSeats) {
        showAlert('Updated collaboration composition successfully', 'success');
      }
    } catch (error) {
      console.error("Error updating collaboration UI:", error);
      showAlert('Failed to update collaboration composition', 'error');
    }
  }

// =====================================================================
// Individual Seats Tab - New UI Functions
// =====================================================================

// Helper to trigger debounce save
function triggerAssumptionsDebounce() {
  clearTimeout(scenarioDebounceTimer);
  scenarioDebounceTimer = setTimeout(() => {
    saveChangesAndRedirect(scenarioId);
  }, 1500);
}

// Helper to trigger advanced debounce save (uses separate timer to not conflict with scenario settings)
function triggerAdvancedDebounce() {
  clearTimeout(advancedCompositionDebounceTimer);
  advancedCompositionDebounceTimer = setTimeout(() => {
    saveAdvancedMultiRows();
  }, 1500);
}

// Save advanced multi-row composition data
async function saveAdvancedMultiRows() {
  // If another operation is in progress, retry after a short delay
  if (!beginOperation()) {
    setTimeout(() => saveAdvancedMultiRows(), 500);
    return;
  }
  showAlert('Updating assumptions...', 'primary', true);

  // Start with all spaces set to 0 (so removed rows get their composition cleared)
  const data = [];
  assumptionsSpaces.forEach(space => {
    data.push({ spaceId: space.id, value: 0, type: 'assignedComposition' });
    data.push({ spaceId: space.id, value: 0, type: 'sharedComposition' });
  });

  // Now overwrite with actual values from current rows
  const assignedRows = document.querySelectorAll('#assumptionsMultiAssignedRows .sbg-multi-row');
  const sharedRows = document.querySelectorAll('#assumptionsMultiSharedRows .sbg-multi-row');

  assignedRows.forEach(row => {
    const select = row.querySelector('select');
    const input = row.querySelector('input[type="number"]');
    if (select && input) {
      // Find and update the existing entry for this space
      const entry = data.find(d => d.spaceId === select.value && d.type === 'assignedComposition');
      if (entry) {
        entry.value = parseFloat(input.value) || 0;
      }
    }
  });

  sharedRows.forEach(row => {
    const select = row.querySelector('select');
    const input = row.querySelector('input[type="number"]');
    if (select && input) {
      // Find and update the existing entry for this space
      const entry = data.find(d => d.spaceId === select.value && d.type === 'sharedComposition');
      if (entry) {
        entry.value = parseFloat(input.value) || 0;
      }
    }
  });

  const url = `/user/updateAssumptions/${scenarioId}/advancedIndividualSeating`;

  try {
    const response = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data }),
    });

    if (!response.ok) throw new Error('Network response was not ok');
    showAlert("Saved", "success");
  } catch (error) {
    showAlert("Error updating assumptions", "danger");
  } finally {
    endOperation();
  }
}

// Initialize Individual Seats Tab UI
document.addEventListener('DOMContentLoaded', () => {
  initAssumptionsAllocationToggle();
  initAssumptionsPresetButtons();
  initAssumptionsQuickCalc();
  initAssumptionsOfficeMixInputs();
  initAssumptionsMultiRows();
});

// Allocation Toggle (Standard/Multiple)
function initAssumptionsAllocationToggle() {
  const toggle = document.getElementById('assumptionsAllocationToggle');
  if (!toggle) return;

  toggle.querySelectorAll('.sbg-mix-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      // Update button states
      toggle.querySelectorAll('.sbg-mix-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const mode = btn.dataset.mode;
      const hiddenInput = document.getElementById('assumptionsAllocationHidden');
      if (hiddenInput) hiddenInput.value = mode;

      // Toggle sections
      const standardSections = document.querySelectorAll('.hideIfAdvanced');
      const advancedSection = document.getElementById('assumptionsAdvancedSection');

      if (mode === 'Standard') {
        standardSections.forEach(s => s.classList.remove('d-none'));
        if (advancedSection) advancedSection.classList.add('d-none');
      } else {
        standardSections.forEach(s => s.classList.add('d-none'));
        if (advancedSection) {
          advancedSection.classList.remove('d-none');
          // Initialize multi-rows when switching to Advanced
          initAssumptionsMultiRowsFromData();
        }
      }

      // Trigger debounce save
      triggerAssumptionsDebounce();
    });
  });
}

// Preset Buttons (Fully Assigned / All Sharing)
function initAssumptionsPresetButtons() {
  const fullyAssignedBtn = document.getElementById('assumptionsPresetFullyAssigned');
  const allSharingBtn = document.getElementById('assumptionsPresetAllSharing');
  const seatAssignmentInput = document.getElementById('seatAssignmentInput');

  if (fullyAssignedBtn && seatAssignmentInput) {
    fullyAssignedBtn.addEventListener('click', () => {
      seatAssignmentInput.value = 100;
      // Trigger input event to update sections
      seatAssignmentInput.dispatchEvent(new Event('input'));
      seatAssignmentInput.dispatchEvent(new Event('change'));
      triggerAssumptionsDebounce();
    });
  }

  if (allSharingBtn && seatAssignmentInput) {
    allSharingBtn.addEventListener('click', () => {
      seatAssignmentInput.value = 0;
      // Trigger input event to update sections
      seatAssignmentInput.dispatchEvent(new Event('input'));
      seatAssignmentInput.dispatchEvent(new Event('change'));
      triggerAssumptionsDebounce();
    });
  }
}

// Quick Calculate DSR from Show-Up Rate
function initAssumptionsQuickCalc() {
  const showUpInput = document.getElementById('assumptionsQuickCalcShowUpRate');
  const resultSpan = document.getElementById('assumptionsQuickCalcResult');
  const acceptBtn = document.getElementById('assumptionsQuickCalcAcceptBtn');
  const warningEl = document.getElementById('assumptionsQuickCalcWarning');
  const dsrInput = document.getElementById('levelOfSharingInput');
  const dsrValueSpan = document.getElementById('assumptionsDsrValue');
  const collapseEl = document.getElementById('assumptionsQuickCalcCollapse');

  if (!showUpInput || !resultSpan || !acceptBtn) return;

  showUpInput.addEventListener('input', () => {
    const showUp = parseFloat(showUpInput.value);
    if (!showUp || showUp <= 0 || showUp > 100) {
      resultSpan.textContent = '—';
      resultSpan.className = 'fw-bold';
      acceptBtn.disabled = true;
      if (warningEl) warningEl.style.display = 'none';
      return;
    }

    // Calculate DSR = 100 / showUp
    const dsr = (100 / showUp).toFixed(2);
    resultSpan.textContent = dsr;

    // Color coding based on DSR value
    if (parseFloat(dsr) > 4) {
      resultSpan.className = 'fw-bold text-danger';
      acceptBtn.disabled = true;
      if (warningEl) {
        warningEl.textContent = 'DSR > 4.0 is not recommended. Please enter a higher show-up rate.';
        warningEl.className = 'small mb-0 mt-2 text-danger';
        warningEl.style.display = 'block';
      }
    } else if (parseFloat(dsr) > 2) {
      resultSpan.className = 'fw-bold text-danger';
      acceptBtn.disabled = false;
      if (warningEl) {
        warningEl.textContent = 'Warning: DSR > 2.0 indicates very aggressive sharing.';
        warningEl.className = 'small mb-0 mt-2 text-warning';
        warningEl.style.display = 'block';
      }
    } else if (parseFloat(dsr) > 1.2) {
      resultSpan.className = 'fw-bold text-warning';
      acceptBtn.disabled = false;
      if (warningEl) warningEl.style.display = 'none';
    } else {
      resultSpan.className = 'fw-bold text-success';
      acceptBtn.disabled = false;
      if (warningEl) warningEl.style.display = 'none';
    }
  });

  acceptBtn.addEventListener('click', () => {
    const dsr = parseFloat(resultSpan.textContent);
    if (isNaN(dsr)) return;

    // Update DSR input
    if (dsrInput) {
      dsrInput.value = dsr;
      dsrInput.dispatchEvent(new Event('input'));

      // Flash green
      dsrInput.classList.add('sbg-flash-green');
      setTimeout(() => dsrInput.classList.remove('sbg-flash-green'), 600);
    }

    // Update DSR explainer text
    if (dsrValueSpan) {
      dsrValueSpan.textContent = dsr;
    }

    // Update the explainer sentence
    const explainer = document.getElementById('assumptionsDsrExplainer');
    if (explainer) {
      const word = dsr === 1 ? 'person' : 'people';
      explainer.innerHTML = `<span id="assumptionsDsrValue">${dsr}</span> ${word} for every 1 individual seat`;
    }

    // Collapse the quick calc section
    if (collapseEl) {
      const bsCollapse = bootstrap.Collapse.getInstance(collapseEl) || new bootstrap.Collapse(collapseEl, { toggle: false });
      bsCollapse.hide();
    }

    // Clear inputs
    showUpInput.value = '';
    resultSpan.textContent = '—';
    resultSpan.className = 'fw-bold';
    acceptBtn.disabled = true;

    // Trigger save
    triggerAssumptionsDebounce();
  });
}

// Offices Mix Inputs - Update remaining % text
function initAssumptionsOfficeMixInputs() {
  const assignedInput = document.getElementById('assignedPopulationInput');
  const sharingInput = document.getElementById('sharingPopulationInput');
  const assignedText = document.getElementById('assumptionsAssignedRemainingText');
  const sharingText = document.getElementById('assumptionsSharingRemainingText');

  if (assignedInput && assignedText) {
    assignedInput.addEventListener('input', () => {
      const val = parseInt(assignedInput.value) || 0;
      const remaining = Math.max(0, 100 - val);
      assignedText.textContent = `The remaining ${remaining}% will be workstations`;
    });
  }

  if (sharingInput && sharingText) {
    sharingInput.addEventListener('input', () => {
      const val = parseInt(sharingInput.value) || 0;
      const remaining = Math.max(0, 100 - val);
      sharingText.textContent = `The remaining ${remaining}% will be workstations`;
    });
  }
}

// Multi-Row System for Advanced Mode
let assumptionsSpaces = [];
let assumptionsAssignedData = [];
let assumptionsSharedData = [];

function initAssumptionsMultiRows() {
  const advSection = document.getElementById('assumptionsAdvancedSection');
  if (!advSection) return;

  // Parse composition data
  try {
    assumptionsSpaces = JSON.parse(advSection.dataset.composition || '[]');
  } catch (e) {
    assumptionsSpaces = [];
  }

  // Set up add row buttons
  const addAssignedBtn = document.getElementById('assumptionsAddAssignedRow');
  const addSharedBtn = document.getElementById('assumptionsAddSharedRow');

  if (addAssignedBtn) {
    addAssignedBtn.addEventListener('click', () => {
      assumptionsAddMultiRow('assigned');
    });
  }

  if (addSharedBtn) {
    addSharedBtn.addEventListener('click', () => {
      assumptionsAddMultiRow('shared');
    });
  }

  // Set up split evenly buttons
  const splitAssignedBtn = document.getElementById('assumptionsSplitEvenlyAssigned');
  const splitSharedBtn = document.getElementById('assumptionsSplitEvenlyShared');

  if (splitAssignedBtn) {
    splitAssignedBtn.addEventListener('click', () => assumptionsSplitEvenly('assigned'));
  }
  if (splitSharedBtn) {
    splitSharedBtn.addEventListener('click', () => assumptionsSplitEvenly('shared'));
  }

  // Initialize rows if in Advanced mode
  const toggle = document.getElementById('assumptionsAllocationToggle');
  const isAdvanced = toggle?.querySelector('.sbg-mix-btn.active')?.dataset.mode === 'Advanced';
  if (isAdvanced) {
    initAssumptionsMultiRowsFromData();
  }
}

function initAssumptionsMultiRowsFromData() {
  // Initialize assigned data from spaces with non-zero assigned composition
  assumptionsAssignedData = assumptionsSpaces
    .filter(s => s.assigned > 0)
    .map(s => ({ id: s.id, pct: s.assigned }));

  // Initialize shared data from spaces with non-zero shared composition
  assumptionsSharedData = assumptionsSpaces
    .filter(s => s.shared > 0)
    .map(s => ({ id: s.id, pct: s.shared }));

  // If no data, add one default row for each
  if (assumptionsAssignedData.length === 0 && assumptionsSpaces.length > 0) {
    assumptionsAssignedData.push({ id: assumptionsSpaces[0].id, pct: 100 });
  }
  if (assumptionsSharedData.length === 0 && assumptionsSpaces.length > 0) {
    assumptionsSharedData.push({ id: assumptionsSpaces[0].id, pct: 100 });
  }

  assumptionsRenderMultiRows('assigned');
  assumptionsRenderMultiRows('shared');
}

function assumptionsRenderMultiRows(section) {
  const containerId = section === 'assigned' ? 'assumptionsMultiAssignedRows' : 'assumptionsMultiSharedRows';
  const container = document.getElementById(containerId);
  if (!container) return;

  const data = section === 'assigned' ? assumptionsAssignedData : assumptionsSharedData;
  const usedIds = data.map(d => d.id);

  // Separate spaces into offices and workstations for optgroup labels
  const offices = assumptionsSpaces.filter(s => s.subcategory === 'Office');
  const workstations = assumptionsSpaces.filter(s => s.subcategory === 'Workstation');

  let html = '';
  data.forEach((item, idx) => {
    let optionsHtml = '';
    if (offices.length > 0) {
      optionsHtml += `<optgroup label="Offices">`;
      offices.forEach(s => {
        optionsHtml += `<option value="${s.id}" ${s.id === item.id ? 'selected' : ''}>${s.name}</option>`;
      });
      optionsHtml += `</optgroup>`;
    }
    if (workstations.length > 0) {
      optionsHtml += `<optgroup label="Workstations">`;
      workstations.forEach(s => {
        optionsHtml += `<option value="${s.id}" ${s.id === item.id ? 'selected' : ''}>${s.name}</option>`;
      });
      optionsHtml += `</optgroup>`;
    }

    html += `
      <div class="sbg-multi-row" data-index="${idx}">
        <select class="form-select form-select-sm">
          ${optionsHtml}
        </select>
        <div class="sbg-input-group">
          <input type="number" class="form-control form-control-sm text-end" min="0" max="100" step="0.1" value="${item.pct}">
          <span class="sbg-input-badge">%</span>
        </div>
        ${data.length > 1 ? `<button type="button" class="sbg-multi-remove-btn" data-index="${idx}">&times;</button>` : ''}
      </div>
    `;
  });

  container.innerHTML = html;

  // Add event listeners
  container.querySelectorAll('select').forEach((select, idx) => {
    select.addEventListener('change', () => {
      if (section === 'assigned') {
        assumptionsAssignedData[idx].id = select.value;
      } else {
        assumptionsSharedData[idx].id = select.value;
      }
      triggerAdvancedDebounce();
    });
  });

  container.querySelectorAll('input[type="number"]').forEach((input, idx) => {
    input.addEventListener('input', () => {
      const val = parseFloat(input.value) || 0;
      if (section === 'assigned') {
        assumptionsAssignedData[idx].pct = val;
      } else {
        assumptionsSharedData[idx].pct = val;
      }
      assumptionsUpdateMultiTotals();
      triggerAdvancedDebounce();
    });
  });

  container.querySelectorAll('.sbg-multi-remove-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.index);
      assumptionsRemoveMultiRow(section, idx);
    });
  });

  assumptionsUpdateMultiTotals();
}

function assumptionsAddMultiRow(section) {
  const data = section === 'assigned' ? assumptionsAssignedData : assumptionsSharedData;
  const usedIds = data.map(d => d.id);
  const available = assumptionsSpaces.filter(s => !usedIds.includes(s.id));

  if (available.length === 0) {
    showAlert('All space types have been added', 'warning');
    return;
  }

  data.push({ id: available[0].id, pct: 0 });
  assumptionsRenderMultiRows(section);
  triggerAdvancedDebounce();
}

function assumptionsRemoveMultiRow(section, idx) {
  const data = section === 'assigned' ? assumptionsAssignedData : assumptionsSharedData;
  if (data.length <= 1) return;

  data.splice(idx, 1);
  assumptionsRenderMultiRows(section);
  triggerAdvancedDebounce();
}

function assumptionsUpdateMultiTotals() {
  const assignedTotal = assumptionsAssignedData.reduce((sum, d) => sum + (d.pct || 0), 0);
  const sharedTotal = assumptionsSharedData.reduce((sum, d) => sum + (d.pct || 0), 0);

  // Round for display to avoid floating point ugliness (e.g., 99.9 not 99.90000001)
  const assignedDisplay = Math.round(assignedTotal * 10) / 10;
  const sharedDisplay = Math.round(sharedTotal * 10) / 10;

  // Use tolerance for 100% check to handle floating point precision
  const assignedValid = Math.abs(assignedTotal - 100) < 0.01;
  const sharedValid = Math.abs(sharedTotal - 100) < 0.01;

  const assignedTotalEl = document.getElementById('assumptionsMultiAssignedRunningTotal');
  const sharedTotalEl = document.getElementById('assumptionsMultiSharedRunningTotal');
  const assignedSplitWrap = document.getElementById('assumptionsSplitEvenlyAssignedWrap');
  const sharedSplitWrap = document.getElementById('assumptionsSplitEvenlySharedWrap');

  if (assignedTotalEl) {
    assignedTotalEl.textContent = `${assignedDisplay}%`;
    assignedTotalEl.className = assignedValid ? 'text-end small sbg-running-total-valid' : 'text-end small sbg-running-total-invalid';
  }

  if (sharedTotalEl) {
    sharedTotalEl.textContent = `${sharedDisplay}%`;
    sharedTotalEl.className = sharedValid ? 'text-end small sbg-running-total-valid' : 'text-end small sbg-running-total-invalid';
  }

  // Show/hide split evenly buttons - show when 2+ rows exist
  if (assignedSplitWrap) {
    assignedSplitWrap.style.display = assumptionsAssignedData.length > 1 ? 'block' : 'none';
  }
  if (sharedSplitWrap) {
    sharedSplitWrap.style.display = assumptionsSharedData.length > 1 ? 'block' : 'none';
  }
}

function assumptionsSplitEvenly(section) {
  const data = section === 'assigned' ? assumptionsAssignedData : assumptionsSharedData;
  if (data.length === 0) return;

  const baseVal = Math.floor(100 / data.length);
  const remainder = 100 - (baseVal * data.length);

  data.forEach((d, idx) => {
    d.pct = baseVal + (idx < remainder ? 1 : 0);
  });

  assumptionsRenderMultiRows(section);
  triggerAdvancedDebounce();
}