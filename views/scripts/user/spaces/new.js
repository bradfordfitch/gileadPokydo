const unitOfMeasurement = document.getElementById("data-container").getAttribute("data-unitOfMeasurement");

const pageId = "spaceNew";

const categoryMapString = document.getElementById("data-container").getAttribute("categoryMap");
const categoryMap = JSON.parse(categoryMapString);

const spaceName = document.getElementById('name')

const minInput = document.getElementById("minSize")
const maxInput = document.getElementById("maxSize")

// Primary Allocation
const primaryXInput = document.getElementById("x");
const primaryYInput = document.getElementById("y");
const primaryUnitInput = document.getElementById("unit");
const primaryAllocationExplainer = document.getElementById("primaryAllocationExplainer");

// Alternative Allocation
const alternativeXInput = document.getElementById("alternativeX");
const alternativeYInput = document.getElementById("alternativeY");
const alternativeUnitInput = document.getElementById("alternativeUnit");
const alternativeAllocationExplainer = document.getElementById("alternativeAllocationExplainer");

const compositionInput = document.getElementById("composition");

const primaryAllocationCard = document.getElementById('primaryAllocationCard');
const alternativeAllocationCard = document.getElementById('alternativeAllocationCard');

// Radio buttons for allocation method (assuming they exist)
const allocationRatioButton = document.getElementById("allocationRatioButton");
const compositionButton = document.getElementById("compositionButton");

const sizeType = document.getElementById("sizeType");
const fixedSize = document.getElementById("fixedSize");
const fixedSizeContainer = document.querySelector(".fixedSize");
const variableSize = document.querySelectorAll(".variableSize");

const attributeContainer = document.getElementById("attributeContainer");
const addAnotherAttribute = document.getElementById("addAnotherAttribute");

const collapseAddAttributeButton = document.getElementById("collapseAddAttributeButton")

// Hiding Space Allocation For Individual Spaces
const category = document.getElementById("category");
const subcategory = document.getElementById('subcategory')
const spaceAllocationHeader = document.getElementById('spaceAllocationHeader')
const allocationRow = document.querySelectorAll('.allocationRow')
const subcategoryList = document.getElementById('subcategoryList');

const fixedSizeInput = document.getElementById('fixedSize');
const variableSizeX = document.getElementById('variableSizeX')
const variableSizeY = document.getElementById('variableSizeY')
const variableSizeUnit = document.getElementById('variableSizeUnit')

const fixedSizeRadio = document.getElementById('btnradioFixed');
const variableSizeRadio = document.getElementById('btnradioVariable');

const categoriesUsingWorkpointCoverage = JSON.parse(document.getElementById("data-container").getAttribute("categoriesUsingWorkpointCoverage"));
const planningMethodology = document.getElementById("data-container").getAttribute("planningMethodology");
const collaborationAllocation = document.getElementById("data-container").getAttribute("collaborationAllocation");

const seatsInput = document.getElementById('seats');
const seatsLabel = document.querySelector('label[for="seats"]');

console.log("categoriesUsingWorkpointCoverage: ", categoriesUsingWorkpointCoverage)
console.log("planningMethodology: ", planningMethodology)
console.log("collaborationAllocation: ", collaborationAllocation)

let attributeCounter = 0;

let attributeButtonClicked = false;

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

document.addEventListener("DOMContentLoaded", () => {
  const numberInputs = document.querySelectorAll("input[type='number']")

  numberInputs.forEach(input => {
    input.addEventListener("input", () => {
      let value = parseFloat(input.value);
      if (value < 0) {
        input.value = 1;
        showAlert("Cannot be below zero.", 'warning')
      }
    })
  })
})

document.addEventListener("DOMContentLoaded", () => {
  function validateInput(event) {
    const input = event.target;
    // console.log("heyoo");

    // Regular expression to allow only specific characters
    const allowedChars = /^[a-zA-Z0-9 \-]*$/;

    // Checking after updating the input might not catch the last character in time, so use a timeout
    setTimeout(() => {
        if (!allowedChars.test(input.value)) {
            const forMessage = input.value
            // Correct the value by removing any character not allowed
            input.value = input.value.replace(/[^a-zA-Z0-9 \-]/g, '');
            showAlert(`Special characters like ${forMessage} are not allowed.`, 'danger');
        }
    }, 0);
  }

  document.getElementById("name").addEventListener("input", validateInput);
  document.getElementById("category").addEventListener("input", validateInput);
  document.getElementById("subcategory").addEventListener("input", validateInput);
})

// Made this so that if you click the button it creates an attribute form the FIRST time but not every time


 // Function to toggle the 'required' attribute
 function toggleRequiredAttribute() {
  if (variableSizeRadio.checked) {
    console.log("Variable")
    // If the variable size is selected, remove the 'required' attribute
    fixedSizeInput.removeAttribute('required');
    variableSizeX.setAttribute('required', 'required');
    variableSizeY.setAttribute('required', 'required');
    variableSizeUnit.setAttribute('required', 'required');
  } else {
    console.log("Fixed")
    // If the fixed size is selected, add the 'required' attribute
    fixedSizeInput.setAttribute('required', 'required');
    console.log("fixed size input required")
    variableSizeX.removeAttribute('required');
    variableSizeY.removeAttribute('required');
    variableSizeUnit.removeAttribute('required');
  }
}

// Fixed Size Only Required Fixed Size Radio checked
document.addEventListener('DOMContentLoaded', function() {
  // Initial check in case the variable size is selected by default
  toggleRequiredAttribute();

  // Add event listeners to both radio buttons to handle changes
  fixedSizeRadio.addEventListener('change', toggleRequiredAttribute);
  variableSizeRadio.addEventListener('change', toggleRequiredAttribute);
});

// Function to update the subcategory datalist based on the selected category
function updateSubcategoryList() {
  const selectedCategory = category.value;
  const subcategories = categoryMap[selectedCategory] || [];

  // Clear current options
  subcategoryList.innerHTML = '';

  // Add new options
  subcategories.forEach(subcat => {
    const option = document.createElement('option');
    option.value = subcat;
    subcategoryList.appendChild(option);
  });

  // Clear the current value in the subcategory input
  subcategory.value = '';
}


// const addNewAttributeForm = (counter) => {
//   console.log("Adding another attribute.")
//   // addAnotherAttribute.remove();

//   let attributeCard = document.createElement('div')
//   attributeCard.className = 'card mb-2'
//   attributeCard.setAttribute('id', `attribute-${attributeContainer}`)

//   attributeCard.innerHTML = `
//     <div class="card-header">
//       Add Attribute
//       <button type="button" class="btn-close" data-remove-id="attribute-${attributeCounter}" aria-label="Close" style="align-items: end;"></button>
//     </div>
//     <div class="card-body pb-2">
//       <div class="row mb-3">
//         <div class="col-6">
//           <input type="text" class="form-control" name="attribute[${attributeCounter}][name]" placeholder="Name" required>
//         </div>
//         <div class="col-6">
//           <input type="text" class="form-control" name="attribute[${attributeCounter}][category]" placeholder="Category" required>
//         </div>
//       </div>
//       <div class="row">
//         <div class="col-3">
//           <input type="text" class="form-control" name="attribute[${attributeCounter}][qty]" placeholder="Qty">
//         </div>
//         <div class="col-3">
//           <input type="text" class="form-control" name="attribute[${attributeCounter}][price]" placeholder="Unit Price">
//         </div>
//         <div class="col-6">
//           <input type="text" class="form-control" name="attribute[${attributeCounter}][link]" placeholder="Link">
//         </div>
//         <div class="col-12">
//           <label for="attribute-0-description" class="form-label mt-3">Notes</label>
//           <textarea class="form-control" id="attribute-${attributeCounter}-description" name="attribute[${attributeCounter}][notes]" rows="3"></textarea>
//         </div>
//       </div>
//     </div>
//   `

//   attributeContainer.appendChild(attributeCard)  

//   attributeCounter += 1;

//   const closeButton = attributeCard.querySelector(`button[data-remove-id="attribute-${attributeCounter-1}"]`);
//   closeButton.addEventListener('click', function() {
//     // This function will remove the card when the close button is clicked
//     attributeCard.remove();
//   });
// }

// // Add inputs for another attribute when button is clicked
// addAnotherAttribute.addEventListener("click", () => addNewAttributeForm(attributeCounter));


const displaySize = () => {
    // Check which radio button is checked
    const isFixedSize = document.getElementById("btnradioFixed").checked;
    
    if (isFixedSize) {
        // Hide variable size elements and show fixed size element
        variableSize.forEach(element => element.style.display = 'none'); // Hides all elements with class 'variableSize'
        fixedSizeContainer.style.display = ''; // Shows the element with id 'fixedSize'
    } else {
        // Hide fixed size element and show variable size elements
        fixedSizeContainer.style.display = 'none'; // Hides the element with id 'fixedSize'
        variableSize.forEach(element => element.style.display = ''); // Shows all elements with class 'variableSize'
    }
};

// Attach event listeners to the radio buttons to call displaySize when their state changes
document.getElementById("btnradioFixed").addEventListener('change', displaySize);
document.getElementById("btnradioVariable").addEventListener('change', displaySize);

// Call displaySize initially in case the page is loaded with a selection already made (for example, "Fixed" is checked by default)
displaySize();

// Function to generate explainer text based on allocation type and values
const generateExplainerText = (xValue, yValue, unitValue, spaceName) => {
  if (xValue.length===0) {
    xValue = "X"
  }
  if (yValue.length===0) {
    yValue = "Y"
  }
  return `${xValue} ${spaceName} for every ${yValue} ${unitValue}`;
};

const updateExplainerTexts = () => {
  
  primaryAllocationExplainer.textContent = generateExplainerText(primaryXInput.value, primaryYInput.value, primaryUnitInput.value, spaceName.value);
  alternativeAllocationExplainer.textContent = generateExplainerText(alternativeXInput.value, alternativeYInput.value, alternativeUnitInput.value, spaceName.value);

};



const toggleSpaceAllocationVisibility = () => {
  console.log("HIT HIDE ALLOCATION")
  const isIndividual = category.value.toLowerCase().includes('individual');
  spaceAllocationHeader.style.display = isIndividual ? 'none' : '';
  allocationRow.forEach(element => {
    element.style.display = isIndividual ? 'none' : '';
  })

  // if (!isIndividual) {
  //   document.getElementById("x").setAttribute('required', 'required');
  //   document.getElementById("y").setAttribute('required', 'required');
  // }
  
};
    
const compositionCard = document.getElementById("compositionCard"); // Corrected method call
  
function showAllocations() {
  // Corrected comparison operator
  toggleRequired(primaryXInput, false)  
  toggleRequired(primaryYInput, false)
  toggleRequired(primaryUnitInput, false)
  toggleRequired(compositionInput, false)
  toggleRequired(seatsInput, false)
  
  if (category.value === 'Individual') {
    document.querySelectorAll('.allocationRow').forEach(section => {
      section.classList.add('d-none'); // Hide all allocation rows
    })
    toggleRequired(seatsInput, true);
    seatsInput.value = 1;
  } else {
    document.querySelectorAll('.allocationRow').forEach(section => {
      section.classList.remove('d-none'); // Unhide all allocation rows
    })

    if (category.value === "Collaboration") {
      toggleRequired(seatsInput, true)
      document.getElementById("advancedRadioSection").classList.add("d-none")
  
      if (collaborationAllocation === "Target Collaboration Ratio") {
        // Assuming you want to modify compositionCard's classes based on your logic,
        // but your current logic modifies the category element itself, which might not be what you intended.
        compositionCard.classList.remove('d-none');
        primaryAllocationCard.classList.add('d-none');
        alternativeAllocationCard.classList.add('d-none');
        toggleRequired(compositionInput, true)
        document.getElementById("compositionRadio").checked = true
        document.getElementById("standardRadio").checked = false
      } else {
        compositionCard.classList.add('d-none');
        primaryAllocationCard.classList.remove('d-none');
        alternativeAllocationCard.classList.remove('d-none');
        toggleRequired(primaryXInput, true)  
        toggleRequired(primaryYInput, true)
        toggleRequired(primaryUnitInput, true)
        document.getElementById("standardRadio").checked = true
        document.getElementById("compositionRadio").checked = false
      }
    } else if (planningMethodology === "Advanced" && (categoriesUsingWorkpointCoverage.includes(category.value) || document.getElementById("seats").value > 0)) {
      console.log("Yo")
      document.getElementById("advancedRadioSection").classList.remove("d-none")
      if (document.getElementById("compositionRadio").checked === true) {
        compositionCard.classList.remove('d-none');
        primaryAllocationCard.classList.add('d-none');
        alternativeAllocationCard.classList.add('d-none');
        toggleRequired(compositionInput, true)
        toggleRequired(seatsInput, true)
      } else {
        compositionCard.classList.add('d-none');
        primaryAllocationCard.classList.remove('d-none');
        alternativeAllocationCard.classList.remove('d-none');
        toggleRequired(primaryXInput, true)  
        toggleRequired(primaryYInput, true)
        toggleRequired(primaryUnitInput, true)
      }
    } else {
      compositionCard.classList.add('d-none');
      primaryAllocationCard.classList.remove('d-none');
      alternativeAllocationCard.classList.remove('d-none');
      toggleRequired(primaryXInput, true)  
      toggleRequired(primaryYInput, true)
      toggleRequired(primaryUnitInput, true)
      document.getElementById("advancedRadioSection").classList.add("d-none")
      document.getElementById("standardRadio").checked = true
      document.getElementById("compositionRadio").checked = false 
    }
  }
}

const allocationMethodRadios = document.querySelectorAll('input[name="space[allocationMethod]"]');
allocationMethodRadios.forEach(radio => {
  radio.addEventListener('change', showAllocations);
});

seatsInput.addEventListener('input', () => {
  showAllocations();
})
  
// Function to toggle 'required' on seats input and label
// const toggleSeatsRequirement = (isRequirement) => {
//   if (isRequirement) {
//     seatsInput.setAttribute('required', 'required');
//     if (!seatsLabel.querySelector('.shrinkBadge')) {
//       const requiredBadge = document.createElement('span');
//       requiredBadge.classList.add('ms-1', 'badge', 'bg-primary', 'rounded-pill', 'shrinkBadge');
//       requiredBadge.textContent = 'Required';
//       seatsLabel.appendChild(requiredBadge);
//     }
//   } else {
//     seatsInput.removeAttribute('required');
//     const requiredBadge = seatsLabel.querySelector('.shrinkBadge');
//     if (requiredBadge) {
//       seatsLabel.removeChild(requiredBadge);
//     }
//   }
// };

const primaryAllocationFields = {
  x: document.getElementById('x'),
  y: document.getElementById('y'),
  allocationUnit: document.getElementById('unit')
};

// Function to add or remove the 'required' attribute and badge
const toggleRequired = (element, isRequired) => {
  const label = document.querySelector(`label[for="${element.id}"]`);
  if (isRequired) {
    element.setAttribute('required', 'required');
    // if (!label.querySelector('.shrinkBadge')) {
    //   const requiredBadge = document.createElement('span');
    //   requiredBadge.classList.add('ms-1', 'badge', 'bg-primary', 'rounded-pill', 'shrinkBadge');
    //   requiredBadge.textContent = 'Required';
    //   label.appendChild(requiredBadge);
    // }
  } else {
    element.removeAttribute('required');
    // const requiredBadge = label.querySelector('.shrinkBadge');
    // if (requiredBadge) {
    //   label.removeChild(requiredBadge);
    // }
  }
};

document.addEventListener("DOMContentLoaded", (event) => {
    console.log("Page loaded, script loaded");
    const form = document.getElementById("newSpaceForm");
    const submitBtn = document.getElementById("submitBtn");

    // When 'Optional: Add Attribute' is clicked for the first time, it creates an attribute
   

    // Event listeners for input changes
    primaryXInput.addEventListener("input", updateExplainerTexts);
    primaryYInput.addEventListener("input", updateExplainerTexts);
    primaryUnitInput.addEventListener("input", updateExplainerTexts);

    alternativeXInput.addEventListener("input", updateExplainerTexts);
    alternativeYInput.addEventListener("input", updateExplainerTexts);
    alternativeUnitInput.addEventListener("input", updateExplainerTexts);

    spaceName.addEventListener("input", updateExplainerTexts)

    // Initialize explainer texts on page load
    updateExplainerTexts();

    // Your existing form and radio button listeners...
    form.addEventListener("change", () => {
      console.log("Something changed.");
      submitBtn.disabled = false;
    });

    const onByDefaultRadios = document.querySelectorAll('input[name="space[onByDefault]"]');
    onByDefaultRadios.forEach(radio => {
      radio.addEventListener('change', () => {
        submitBtn.disabled = false;
      });
    });

    // Hide allocation if the category is individual space
    category.addEventListener('input', toggleSpaceAllocationVisibility);

    showAllocations();

    category.addEventListener("change", showAllocations);
    category.addEventListener("input", showAllocations);

    

    category.addEventListener('input', function(e) {
      const categoryValue = e.target.value.toLowerCase();
      const isIndividualOrCollaboration = categoryValue === 'individual' || categoryValue === 'collaboration';
      if (isIndividualOrCollaboration) {
        sizeTypeContainer.classList.add('d-none')
        toggleRequired(subcategory, true)

      } else {
        toggleRequired(subcategory, false)
        sizeTypeContainer.classList.remove('d-none')
      }
    });

    subcategory.addEventListener('input', (e) => {
      const subcategoryValue = e.target.value.toLowerCase();

      if (subcategoryValue === "workstation") {
        const open = document.getElementById('openSpace')
        open.checked = true
      }
    })

    // Scripts for adding contextual subccategory dropdown
    category.addEventListener('change', updateSubcategoryList);

    // Initialize subcategory list with the first category's subcategories
    updateSubcategoryList();

    // Event listeners
    // category.addEventListener('input', updatePrimaryAllocationRequirements);

    // Initialize on page load
    // updatePrimaryAllocationRequirements();

});


// Latest Attribute Stuff:
document.addEventListener("DOMContentLoaded", () => {
  initializeComponentLists();
  setupFormSubmission();

  document.querySelectorAll('.change-qty').forEach(button => {
    button.addEventListener('click', function() {
      const input = this.parentNode.querySelector('.qty-input');
      let currentValue = parseInt(input.value) || 0;
      if (this.classList.contains('minus')) {
        currentValue = currentValue > 1 ? currentValue - 1 : 1;
      } else if (this.classList.contains('plus')) {
        currentValue += 1;
      }
      console.log("Updated Value: ", currentValue)
      input.value = currentValue;
      

      document.querySelectorAll("#linkedComponents input").forEach(input => {
        console.log(input.value)
      })
    });
  });
});

function initializeComponentLists() {
  // Record the original index of each component in the unlinked list
  document.querySelectorAll('#unlinkedComponents .attributeListItem').forEach((item, index) => {
      item.setAttribute('data-original-index', index);
  });

  document.querySelectorAll(".attributeListLinkButton").forEach(button => {
      button.addEventListener('click', handleComponentToggle);
  });
}

function handleComponentToggle(event) {
  beginOperation();
  const button = event.target.closest('.attributeListLinkButton');
  const componentListItem = button.closest('.attributeListItem');
  const componentId = componentListItem.getAttribute('attributeid');
  console.log(componentId)
  const isLinked = button.classList.contains('text-bg-danger');

  if (isLinked) {
    moveComponentBackToUnlinkedList(componentListItem, componentId); // Move to the original position in the unlinked list
    updateButtonToLink(button);
    const quantityInput = componentListItem.querySelector(".quantity-controls")
    quantityInput.classList.add("d-none")
  } else {
    document.querySelector('#linkedComponents').appendChild(componentListItem); // Move to the bottom of the linked list
    updateButtonToUnlink(button);
    const quantityInput = componentListItem.querySelector(".quantity-controls")
    quantityInput.classList.remove("d-none")
  }

  updateHiddenInputs();
  endOperation();
}

function moveComponentBackToUnlinkedList(componentListItem, componentId) {
  console.log("hit move component to back to unlinked list")
  const targetList = document.getElementById("unlinkedComponents")
  const originalIndex = parseInt(componentListItem.getAttribute('data-original-index'));

  // Moving back to unlinked list, so place it according to its original index
  const existingItems = Array.from(targetList.querySelectorAll('.attributeListItem'));
  const correctPosition = existingItems.findIndex(item => parseInt(item.getAttribute('data-original-index'), 10) > originalIndex);
  
  if (correctPosition === -1) {
      // Append to the end if no suitable position is found
      targetList.appendChild(componentListItem);
  } else {
      // Insert before the item that now occupies its original position
      targetList.insertBefore(componentListItem, existingItems[correctPosition]);
  }
  
  updateHiddenInputs(); // Ensure the hidden inputs reflect current state after moving
}

function updateButtonToLink(button) {
  button.classList.replace('text-bg-danger', 'text-bg-success');
  button.querySelector('i').classList.replace('bi-x-lg', 'bi-link-45deg');
  // button.setAttribute('data-bs-title', 'Link component to your space');
}

function updateButtonToUnlink(button) {
  button.classList.replace('text-bg-success', 'text-bg-danger');
  button.querySelector('i').classList.replace('bi-link-45deg', 'bi-x-lg');
  // button.setAttribute('data-bs-title', 'Unlink component from your space');
}

function updateHiddenInputs() {
  console.log("Hit update hidden inputs")
  const form = document.querySelector('#newSpaceForm');
  // Remove existing hidden inputs for attributes
  document.querySelectorAll('input[name="attributes[]"]').forEach(input => input.remove());

  // Add new hidden inputs for linked components
  document.querySelectorAll('#linkedComponents .attributeListItem').forEach(item => {
    const attributeId = item.getAttribute('attributeid');
    console.log("attribute id: ", attributeId)
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = 'attributes[]';
    input.value = item.getAttribute('attributeid');
    form.appendChild(input);

    console.log(form)
  });
}

function setupFormSubmission() {
  const form = document.getElementById("newSpaceForm");
  form.addEventListener('submit', updateHiddenInputs);
}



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

document.getElementById('helpButton').addEventListener('click', function() {
  let videoContainer = document.getElementById('videoContainer');
  
  // Toggle video display logic
  if (videoContainer.style.display === 'none' || videoContainer.style.display === '') {
    const videoHTML = '<iframe width="100%" height="100%" src="https://www.youtube.com/embed/Z05LB9kWp2k?si=dhONPgNoLshG7_oG"  title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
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

// Added 3/31/25
// Function to handle category changes


document.querySelectorAll(".sizeInput").forEach(input => {
  input.addEventListener("input", function() {
    console.log("HIT HIT HIT")
    const val = input.value;
    // Check if the string contains a decimal point.
    if (val.indexOf('.') === -1) {
      console.log("Integer")
      // Value is a whole number; set step to 1.
      input.step = "1";
    } else {
      console.log("Has decimal")
      // Value contains a decimal; revert to your desired step.
      input.step = unitOfMeasurement === "Square Feet" ? ".1" : ".01";
    }

    input.value = val
  })
})

// Debounce function
function debounce(func, delay) {
  let timeoutId;
  return function(...args) {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      func.apply(this, args);
    }, delay);
  };
}


// Prevent Min Size From Being Greater Than Max Size
minInput.addEventListener("input", debounce(function() {
  const minVal = parseFloat(minInput.value);
  const maxVal = parseFloat(maxInput.value);

  if (minVal > maxVal) {
    showAlert("Min size cannot be greater than max size.", 'warning');
    minInput.value = maxVal - 1;
  }

  if (minVal === maxVal) {
    showAlert("Min size cannot be equal to max size.", 'warning');
    maxInput.value = minVal + 1;
  }
}, 2000)); // 2 seconds delay

// Prevent Max Size From Being Less Than Min Size
maxInput.addEventListener("input", debounce(function() {
  const minVal = parseFloat(minInput.value);
  const maxVal = parseFloat(maxInput.value);

  if (maxVal < minVal) {
    showAlert("Max size cannot be less than min size.", 'warning');
    maxInput.value = minVal + 1;
  }

  if (maxVal === minVal) {
    showAlert("Max size cannot be equal to min size.", 'warning');
    maxInput.value = minVal + 1;
  }
}, 2000)); // 2 seconds delay