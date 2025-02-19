const unitOfMeasurement = document.getElementById("data-container").getAttribute("data-unitOfMeasurement");
const scenarioHasDepartments = document.getElementById("data-container").getAttribute("scenarioHasDepartments");
const spaceHasDepartments = document.getElementById("data-container").getAttribute("spaceHasDepartments");

const protect = document.getElementById("data-container").getAttribute("protect");

const spaceObjectString = document.getElementById("data-container").getAttribute("spaceObject");
const space = JSON.parse(spaceObjectString);

const spaceName = document.getElementById('name')

const projectId = document.getElementById("data-container").getAttribute("data-projectId");
const scenarioId = document.getElementById("data-container").getAttribute("data-scenarioId");
const spaceId = document.getElementById("data-container").getAttribute("data-spaceId");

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

const sizeType = document.getElementById("sizeType");
const sizeTypeContainer = document.getElementById("sizeTypeContainer")
const fixedSize = document.getElementById("fixedSize");
const fixedSizeContainer = document.querySelector(".fixedSize");
const variableSize = document.querySelectorAll(".variableSize");

const attributeContainer = document.getElementById("attributeContainer");
const addAnotherAttribute = document.getElementById("addAnotherAttribute");
const newAttributeForm = document.getElementById("newAttributeForm");


const attributeName = document.getElementById("attributeName")
const attributeCategory = document.getElementById("attributeCategory")
const attributeQty = document.getElementById("attributeQty")
const attributePrice = document.getElementById("attributePrice")
const attributeLink = document.getElementById("attributeLink")
const attributeNotes = document.getElementById("attributeNotes")

const attributeModal = document.getElementById('attributeModal');
const myModal = new bootstrap.Modal(attributeModal);
const modalHeader = document.querySelector(".modal-header")

const specialtySpacePopup = document.getElementById('specialtySpaceModal');
const specialtySpaceModal = new bootstrap.Modal(specialtySpacePopup);
const specialtySpaceModalBody = document.getElementById("specialtySpaceModalBody");
const saveSpecialtySpacesButton = document.getElementById("saveSpecialtySpaces")

const primaryAllocationButtons = document.getElementById("primaryAllocationButtons")
const alternativeAllocationButtons = document.getElementById("alternativeAllocationButtons")

const subcategory = document.getElementById('subcategory')
const subcategoryList = document.getElementById('subcategoryList');

const categoryMapString = document.getElementById("data-container").getAttribute("categoryMap");
const categoryMap = JSON.parse(categoryMapString);

const fixedSizeInput = document.getElementById('fixedSize');
const variableSizeX = document.getElementById('variableSizeX')
const variableSizeY = document.getElementById('variableSizeY')
const variableSizeUnit = document.getElementById('variableSizeUnit')

const fixedSizeRadio = document.getElementById('btnradioFixed');
const variableSizeRadio = document.getElementById('btnradioVariable');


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

 // Function to toggle the 'required' attribute for size stuff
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
    console.log("heyoo");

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

// Fixed Size Only Required Fixed Size Radio checked
document.addEventListener('DOMContentLoaded', function() {
  // Initial check in case the variable size is selected by default
  toggleRequiredAttribute();

  // Add event listeners to both radio buttons to handle changes
  fixedSizeRadio.addEventListener('change', toggleRequiredAttribute);
  variableSizeRadio.addEventListener('change', toggleRequiredAttribute);
});

// Hiding Space Allocation For Individual Spaces
const category = document.getElementById("category");
const spaceAllocationHeader = document.querySelector('.spaceAllocationHeader')
const allocationRow = document.querySelectorAll('.allocationRow')

// Function to update the subcategory datalist based on the selected category
function updateSubcategoryList() {
  const selectedCategory = category.value;
  const subcategories = categoryMap[selectedCategory] || [];
  console.log("Category Map")
  console.log(categoryMap)
  console.log("Subcategorires")

  // Clear current options
  subcategoryList.innerHTML = '';

  // Add new options
  subcategories.forEach(subcat => {
    const option = document.createElement('option');
    option.value = subcat;
    subcategoryList.appendChild(option);
  });

}

document.addEventListener("DOMContentLoaded", async () => {
  // Scripts for adding contextual subccategory dropdown
  category.addEventListener('change', updateSubcategoryList);

  // Initialize subcategory list with the first category's subcategories
  updateSubcategoryList();

  // Hide protected fields if necessary
  protection()

  // If space already is allocated by specific departments or is set to specific departments
  if (space.usePrimary === true && primaryUnitInput.value === "specific departments" && scenarioHasDepartments === 'true') {
    const button = document.createElement('div');
    button.className = 'btn btn-outline-secondary';
    button.innerText = "Add/Remove Departments"
    button.addEventListener("click", async () => {
      await prepareModal();
      specialtySpaceModal.show()
    })
    primaryAllocationButtons.appendChild(button);
  }
  if (space.usePrimary === false && alternativeUnitInput.value === "specific departments" && scenarioHasDepartments === 'true') {
    const button = document.createElement('div');
    button.className = 'btn btn-outline-secondary';
    button.innerText = "Add/Remove Departments"
    button.addEventListener("click", async () => {
      await prepareModal();
      specialtySpaceModal.show()
    })
    alternativeAllocationButtons.appendChild(button);
  }

  // If space needs more info, show popup
  if (space.usePrimary === true && primaryUnitInput.value === "specific departments" && scenarioHasDepartments === 'true' && spaceHasDepartments === 'false') {
    
    await prepareModal();
    specialtySpaceModal.show()
  } 
  if (space.usePrimary === false && alternativeUnitInput.value === "specific departments" && scenarioHasDepartments === 'true' && spaceHasDepartments === 'false') {
    await prepareModal();
    specialtySpaceModal.show()
  }

  primaryUnitInput.addEventListener("input", async () => {
    if (space.usePrimary === true && primaryUnitInput.value === "specific departments" && scenarioHasDepartments === 'true' && spaceHasDepartments === 'false') {
      await prepareModal();
      specialtySpaceModal.show()
    }
  })
  alternativeUnitInput.addEventListener("input", async () => {
    if (space.usePrimary === false && alternativeUnitInput.value === "specific departments" && scenarioHasDepartments === 'true' && spaceHasDepartments === 'false') {
      await prepareModal();
      specialtySpaceModal.show()
    }
  })
})

const createSpecialtySpaceFormCard = (space, departments) => {
  const card = document.createElement('div');
  card.className = 'card card-body';
  
  let optionsHtml;
  for (const department of departments) {
    optionsHtml += `<option headcount="${department.planningHeadcount}" value="${department._id}">${department.name}</option>`;
  }

  card.innerHTML = `
    <div class="row specialtySpaceCard" spaceId="${space.id}">
      <a class="col-4 col-xs-12" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space.id}">${space.name}:</a>  
      <div class="col-8 col-xs-12">
          <div class="row">
              <div class="col-12">
                  <strong class="">${space.specialtySpaceDescription}</strong>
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

// const displaySpecialtySpaceModal = (doesScenarioHaveDepartments) => {
//   if (primaryUnitInput === "specific departments" && doesScenarioHaveDepartments === 'true') {
//     prepareModal();
//     specialtySpaceModal.show()
//   }
//   if (alternativeUnitInput === "specific departments" && doesScenarioHaveDepartments === 'true') {
//     prepareModal();
//     specialtySpaceModal.show()
//   }
// }

const prepareModal = async () => {
  const departments = await getDepartments(scenarioId);
  
  specialtySpaceModalBody.innerHTML=""
    
  const blurbOne = document.createElement('p')
  blurbOne.innerHTML = "This space is currently designated for specific departments. <br><strong>Please specify which department(s) those are.</strong>"
  specialtySpaceModalBody.appendChild(blurbOne)

  createSpecialtySpaceFormCard(space, departments)  

  saveSpecialtySpacesButton.addEventListener("click", async () => {
    specialtySpaceModal.hide();
    // Use the correct class selector with a dot prefix
    document.querySelectorAll(".specialtySpaceCard").forEach(async (space) => {
      const spaceId = space.getAttribute('spaceId');
      // Find the select element within the current space card
      const selectElement = space.querySelector('select');
      const selectedOptions = Array.from(selectElement.selectedOptions);
  
      const departmentIds = selectedOptions.map(option => option.value);

      
      // console.log("DEPARTMENT Ids", departmentIds)
      // console.log("Department value: ", option.value)
      // console.log("Department Label: ", option.text)
      await assignDepartmentsToSpecialtySpace(departmentIds, spaceId);
      
    });
    
    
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


const assignDepartmentsToSpecialtySpace = async (departmentIds, spaceId) => {
  console.log('Starting assignment of departments');
  showAlert('Assigning departments to space...', 'primary', true);

  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/specialtySpace`;

  fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    },
    body: JSON.stringify({ departmentIds }) // Send departmentIds array in the request body
  })
  .then(response => {
    console.log('Response received');
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    return response.json();
  })
  .then(data => {
    console.log("Department tied to specialty space");
    showAlert('Departments assigned to specialty space successfully', 'success');
    
    let disclaimer = document.createElement("btn");
    disclaimer.classList = 'btn btn-md btn-success'
    disclaimer.innerText = "Department list will update on refresh but it has been captured";

    let primaryDepartmentList = document.getElementById("primaryAllocationDepartmentList");
    if (primaryDepartmentList) {
      primaryDepartmentList.innerHTML = '';
      primaryDepartmentList.appendChild(disclaimer);
    }

    let alternativeDepartmentList = document.getElementById("alternativeAllocationDepartmentList");
    if (alternativeDepartmentList) {
      alternativeDepartmentList.innerHTML = '';
      alternativeDepartmentList.appendChild(disclaimer.cloneNode(true)); // Clone disclaimer for use in another list
    }
    
  })
  .catch(error => {
    console.log('Caught an error:', error);
    showAlert('Error assigning department to specialty space', 'danger');
  });
}


// const getModalInfo = async (attributeId) => {
//   const url = `/api/scenarios/${scenarioId}/spaces/${spaceId}/attributes/${attributeId}`;

//   return fetch(url, {
//     method: 'GET',
//     headers: {
//       'X-Requested-With': 'XMLHttpRequest'
//     },
//   })
//   .then(response => {
//     if (!response.ok) {
//       throw new Error('Network response was not ok');
//     }
//     console.log("Attribute Found");
//     return response.json(); // This returns a Promise resolved with the result of parsing the body text as JSON
//   });
// };

// async function updateModalBody(attribute) {
  
//   // Find the modal body element
//   const modalBody = document.getElementById('attributeModalBody');

//   // Clear existing content
//   modalBody.innerHTML = '';

//   // Create a div to hold the form rows
//   const form = document.createElement('div');

//   // First row for name and category
//   const row1 = document.createElement('div');
//   row1.className = 'row';
//   row1.innerHTML = `
//     <div class="col">
//       <input type="text" class="form-control" id="modalAttributeName" placeholder="Name" value="${attribute.name}">
//     </div>
//     <div class="col">
//       <input type="text" class="form-control" id="modalAttributeCategory" placeholder="Category" value="${attribute.category}">
//     </div>
//   `;

//   // Second row for qty, price, and link
//   const row2 = document.createElement('div');
//   row2.className = 'row mt-2';
//   row2.innerHTML = `
//     <div class="col">
//       <input type="number" class="form-control" id="modalAttributeQty" placeholder="Quantity" value="${attribute.qty || ''}">
//     </div>
//     <div class="col">
//       <input type="text" class="form-control" id="modalAttributePrice" placeholder="Price" value="${attribute.price || ''}">
//     </div>
//     <div class="col">
//       <input type="text" class="form-control" id="modalAttributeLink" placeholder="Link" value="${attribute.link || ''}">
//     </div>
//   `;

//   // Third row for notes
//   const row3 = document.createElement('div');
//   row3.className = 'row mt-2';
//   row3.innerHTML = `
//     <div class="col">
//       <textarea class="form-control" id="modalAttributeNotes" placeholder="Notes">${attribute.notes || ''}</textarea>
//     </div>
//   `;

//   // Append rows to the form
//   form.appendChild(row1);
//   form.appendChild(row2);
//   form.appendChild(row3);

//   // Append the form to the modal body
//   modalBody.appendChild(form);
// }

// function removeAttributeRow(attributeId) {
//   const existingItem = document.querySelector(`[attributeId="${attributeId}"]`)
//   existingItem.remove();
// }

// function deleteAttribute(attributeId) {
//   myModal.hide()
//   removeAttributeRow(attributeId);

//   const url = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/attributes/${attributeId}/delete`

//   fetch(url, {
//     method: 'PUT',
//     headers: {
//       'X-Requested-With': 'XMLHttpRequest'
//     }
//   })
//   .then(response => {
//     if (!response.ok) {
//       throw new Error('Network response was not ok');
//     }
//     console.log("Attribute Deleted")
//     return response.json();
//   })
//   .then(data => {
//     console.log("Attribute deleted")
    
//     showAlert('Attribute Deleted', 'success');
//   })
//   .catch(error => {
//     showAlert('Error deleting attribute', 'danger');
//   });
// }

// function updateAttribute(attributeId) {
//   myModal.hide()
  
//   console.log("Hit update attribute")
  
//   const modalAttributeName = document.getElementById("modalAttributeName")
//   const modalAttributeCategory = document.getElementById("modalAttributeCategory")
//   const modalAttributeQty = document.getElementById("modalAttributeQty")
//   const modalAttributePrice = document.getElementById("modalAttributePrice")
//   const modalAttributeLink = document.getElementById("modalAttributeLink")
//   const modalAttributeNotes = document.getElementById("modalAttributeNotes")

//   if (! (modalAttributeName.value.length > 0 && modalAttributeCategory.value.length > 0)) {
//     const warning = document.createElement('div')
//     warning.setAttribute('class', 'btn btn-sm btn-danger')
//     warning.setAttribute('id', 'attributeWarning')
//     warning.innerText = "Attributes must have a name and category."
//     modalHeader.appendChild(warning)
//     return
//   }

  

//   const attributeForm = {
//     name: modalAttributeName.value,
//     category: modalAttributeCategory.value,
//     qty: modalAttributeQty.value,
//     price: modalAttributePrice.value,
//     link: modalAttributeLink.value,
//     notes: modalAttributeNotes.value 
//   }

//   const url = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/attributes/${attributeId}`

//   fetch(url, {
//     method: 'PUT',
//     headers: {
//       'Content-Type': 'application/json',
//       'X-Requested-With': 'XMLHttpRequest'
//     },
//     body: JSON.stringify(attributeForm)
//   })
//   .then(response => {
//     if (!response.ok) {
//       throw new Error('Network response was not ok');
//     }
//     console.log("Attribute Created")
//     return response.json();
//   })
//   .then(data => {
//     showAlert('Attribute Updated', 'success');
//   })
//   .catch(error => {
//     showAlert('Error creating attribute', 'danger');
//   });

//   // Const Remove Old List Group Item
//   removeAttributeRow(attributeId);

//   // Check to see if the attribute category already exists
//   const existingCategoryCard = document.querySelector(`[attribute-category="${attributeForm.category}"]`)
//   console.log(existingCategoryCard)

//   const attributeRow = document.createElement('li')
//   attributeRow.classList.add("list-group-item");
//   attributeRow.setAttribute('attributeId', `${attributeId}`)
//   attributeRow.innerHTML=`
//     ${attributeForm.name}
//     ${attributeForm.qty > 0 ? `<span class="btn btn-secondary btn-sm p-1 py-0">x${attributeForm.qty}</span>` : ''}
//   `

//   if (existingCategoryCard) {
//     existingCategoryCard.appendChild(attributeRow);
    
//     attributeRow.addEventListener("click", () => {
//       attributeModalFunctions(attributeId);
//     })
//   } else {
//     const newCategoryCard = document.createElement('div')
//     newCategoryCard.classList.add("col-4", "mb-3")
//     newCategoryCard.innerHTML=`
//       <div class="card">
//         <div class="card-header">
//           ${attributeForm.category}
//         </div>
//         <ul class="list-group list-group-flush" attribute-category="${attributeForm.category}">
//         <li class="list-group-item" attributeId="${attributeId}">
//           ${attributeForm.name}
//           ${attributeForm.qty > 0 ? `<span class="btn btn-secondary btn-sm p-1 py-0">x${attributeForm.qty}</span>` : ''}
//           </li>
//         </ul>
//       </div>
//     `
//     attributeContainer.appendChild(newCategoryCard);

//     const attribute = document.querySelector(`[attributeId="${attributeId}"`)
//     attribute.addEventListener("click", () => {
//       attributeModalFunctions(attributeId);  
//     })
//   }

  

//   const attributeWarning = document.getElementById("attributeWarning")
//   if (attributeWarning) {
//     attributeWarning.remove();
//   }



//   console.log("Yay you made it")
// }

// function updateModalFooter(attributeId) {
//   // Find the modal-footer element
//   const modalFooter = document.querySelector('.modal-footer');

//   // Clear existing buttons (if any)
//   modalFooter.innerHTML = '';

//   // Create Cancel Button
//   const cancelButton = document.createElement('button');
//   cancelButton.setAttribute('class', 'btn btn-secondary');
//   cancelButton.setAttribute('data-bs-dismiss', 'modal');
//   cancelButton.textContent = 'Cancel';

//   // Create the Delete button
//   const deleteButton = document.createElement('a');
//   deleteButton.setAttribute('class', 'btn btn-danger');
//   deleteButton.textContent = 'Delete';
//   deleteButton.onclick = () => {
//     deleteAttribute(attributeId);
//   }
  

//   // Create the Update button
//   const updateButton = document.createElement('a');
//   updateButton.setAttribute('class', 'btn btn-primary');
//   updateButton.textContent = 'Update';
//   // The href is not directly useful for a PUT request, so we use it for identification here
//   // updateButton.href = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/attributes/${attributeId}`;
//   updateButton.onclick = () => {
//     updateAttribute(attributeId);
//   }

//   // Append buttons to the modal-footer
//   modalFooter.appendChild(cancelButton);
//   modalFooter.appendChild(updateButton);
//   modalFooter.appendChild(deleteButton);
// }

// const attributeSubmit = document.getElementById("attributeSubmit")

// const addAttribute = () => {

//   const attributeForm = {
//     name: attributeName.value,
//     category: attributeCategory.value,
//     qty: attributeQty.value,
//     price: attributePrice.value,
//     link: attributeLink.value,
//     notes: attributeNotes.value 
//   }

//   if (!(attributeForm.name.length > 0 && attributeForm.category.length > 0)) {
//     return showAlert('Attribute must have at least a name and category', 'danger')
//   }

//   const url = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/newAttribute`

//   fetch(url, {
//     method: 'POST',
//     headers: {
//       'Content-Type': 'application/json',
//       'X-Requested-With': 'XMLHttpRequest'
//     },
//     body: JSON.stringify(attributeForm)
//   })
//   .then(response => {
//     if (!response.ok) {
//       throw new Error('Network response was not ok');
//     }
//     console.log("Attribute Created")
//     return response.json();
//   })
//   .then(data => {
//     // Use the attributeId from the response
//     const attributeId = data.attributeId;

//     // Assuming attributeContainer exists and is the container where you append new attributes
//     const attributeRow = document.createElement('li');
//     attributeRow.classList.add("list-group-item");
//     attributeRow.setAttribute("attributeId", attributeId); // Set the attributeId here
//     attributeRow.innerHTML = `
//       ${attributeForm.name}
//       ${attributeForm.qty > 0 ? `<span class="btn btn-secondary btn-sm p-1 py-0">x${attributeForm.qty}</span>` : ''}
//     `;

//     attributeRow.addEventListener("click", () => {
//       attributeModalFunctions(attributeId);
//      })

//     // Check to see if the attribute category already exists
//     const existingCategoryCard = document.querySelector(`[attribute-category="${attributeForm.category}"]`)

//     // Now append attributeRow to the appropriate parent as before
//     if (existingCategoryCard) {
//       existingCategoryCard.appendChild(attributeRow);
//     } else {
//       const newCategoryCard = document.createElement('div');
//       newCategoryCard.classList.add("col-4", "mb-3");
//       newCategoryCard.innerHTML = `
//         <div class="card">
//           <div class="card-header">
//             ${attributeForm.category}
//           </div>
//           <ul class="list-group list-group-flush" attribute-category="${attributeForm.category}">
//           </ul>
//         </div>
//       `;
//       newCategoryCard.querySelector("ul").appendChild(attributeRow);
//       attributeContainer.appendChild(newCategoryCard);
//     }

//     showAlert('Attribute created', 'success');
//     resetAttributeForm();
//   })
//   .catch(error => {
//     showAlert('Error creating attribute', 'danger');
//   });

  

// }

// const attributeModalFunctions = async (attributeId) => {
//   const attribute = await getModalInfo(attributeId);
          
//   // Update the modal body content. For example, just displaying the ID for now.
//   // document.getElementById('attributeModalBody').textContent = `Attribute ID: ${attributeId}`;
  
//   updateModalBody(attribute);
//   updateModalFooter(attributeId);
  
//   // Show the modal
//   myModal.show();
// }

// function showAlert(message, type) {
//   const alertPlaceholder = document.getElementById('alertPlaceholder');
//   const alert = document.createElement('div');
//   alert.className = `alert alert-${type} alert-dismissible fade show`;
//   alert.role = 'alert';
//   alert.innerHTML = `
//     ${message}
//     <button type="-button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
//   `;

//   alertPlaceholder.appendChild(alert);

//   setTimeout(() => {
//     alert.remove();
//   }, 3000);
// }
  
// let attributeCounter = 1;

const displaySize = () => {
  console.log("Display size")
    // Check which radio button is checked
    const isFixedSize = document.getElementById("btnradioFixed").checked;
    
    if (isFixedSize) {
      console.log("Fixed so fixed size required")
        fixedSize.setAttribute('required', 'required')
        // Hide variable size elements and show fixed size element
        variableSize.forEach(element => element.style.display = 'none'); // Hides all elements with class 'variableSize'
        fixedSizeContainer.style.display = ''; // Shows the element with id 'fixedSize'
    } else {
        fixedSize.removeAttribute('required')
        // Hide fixed size element and show variable size elements
        fixedSizeContainer.style.display = 'none'; // Hides the element with id 'fixedSize'
        variableSize.forEach(element => element.style.display = ''); // Shows all elements with class 'variableSize'
    }
};

// Attach event listeners to the radio buttons to call displaySize when their state changes
document.getElementById("btnradioFixed").addEventListener('change', displaySize);
document.getElementById("btnradioVariable").addEventListener('change', displaySize);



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

const resetAttributeForm = () => {
  attributeName.value = ''
  attributeCategory.value = ''
  attributeQty.value = ''
  attributePrice.value = ''
  attributeLink.value = ''
  attributeNotes.value = ''
}



const toggleSpaceAllocationVisibility = () => {
  console.log("HIT HIDE ALLOCATION")
  const isIndividual = category.value.toLowerCase().includes('individual');
  spaceAllocationHeader.style.display = isIndividual ? 'none' : '';
  allocationRow.forEach(element => {
    element.style.display = isIndividual ? 'none' : '';
  })
  
  if (!isIndividual) {
    console.log("Not Individual")
    document.getElementById("x").setAttribute('required', 'required');
    document.getElementById("y").setAttribute('required', 'required');
  }

};
    
const compositionCard = document.getElementById("compositionCard"); // Corrected method call
  
function showComposition() {
  // Corrected comparison operator
  if (category.value === "Collaboration") {
    // Assuming you want to modify compositionCard's classes based on your logic,
    // but your current logic modifies the category element itself, which might not be what you intended.
    compositionCard.classList.add('d-block');
    compositionCard.classList.remove('d-none');
  } else {
    compositionCard.classList.add('d-none');
    compositionCard.classList.remove('d-block');
  }
}

function protection() {
  document.querySelectorAll('.protect').forEach(element => {
    if(protect === 'true') {
      element.classList.add('d-none');
    } 
  })
}

const seatsInput = document.getElementById('seats');
const seatsLabel = document.querySelector('label[for="seats"]');
    
// Function to toggle 'required' on seats input and label
const toggleSeatsRequirement = (isRequirement) => {
  if (isRequirement) {
    seatsInput.setAttribute('required', 'required');
    if (!seatsLabel.querySelector('.shrinkBadge')) {
      const requiredBadge = document.createElement('span');
      requiredBadge.classList.add('ms-1', 'badge', 'bg-primary', 'rounded-pill', 'shrinkBadge');
      requiredBadge.textContent = 'Required';
      seatsLabel.appendChild(requiredBadge);
    }
  } else {
    seatsInput.removeAttribute('required');
    const requiredBadge = seatsLabel.querySelector('.shrinkBadge');
    if (requiredBadge) {
      seatsLabel.removeChild(requiredBadge);
    }
  }
};

const primaryAllocationFields = {
  x: document.getElementById('x'),
  y: document.getElementById('y'),
  allocationUnit: document.getElementById('unit')
};

// Function to add or remove the 'required' attribute and badge
const toggleRequired = (element, isRequired) => {
  // const label = document.querySelector(`label[for="${element.id}"]`);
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
    const form = document.getElementById("editSpaceForm");
    const submitBtn = document.getElementById("submitBtn");

    if (category.value === 'Individual' || category.value === 'Collaboration') {
      sizeTypeContainer.classList.add('d-none')
      toggleRequired(primaryXInput, false)  
      toggleRequired(primaryYInput, false)
      toggleRequired(primaryUnitInput, false)
    } else {
      toggleRequired(primaryXInput, true)  
      toggleRequired(primaryYInput, true)
      toggleRequired(primaryUnitInput, true)
    }

    // Call displaySize initially in case the page is loaded with a selection already made (for example, "Fixed" is checked by default)
    displaySize();
    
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

    // Hide Allocation if Individual Space
    toggleSpaceAllocationVisibility();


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

    showComposition();

    category.addEventListener("change", showComposition);
    category.addEventListener("input", showComposition);

    // Event listener for category input
    category.addEventListener('input', function(e) {
      const categoryValue = e.target.value.toLowerCase();
      const isIndividualOrCollaboration = categoryValue === 'individual' || categoryValue === 'collaboration';
      toggleSeatsRequirement(isIndividualOrCollaboration);
      if (isIndividualOrCollaboration) {
        sizeTypeContainer.classList.add('d-none')
        toggleRequired(primaryXInput, false)  
        toggleRequired(primaryYInput, false)
        toggleRequired(primaryUnitInput, false)
      } else {
        sizeTypeContainer.classList.remove('d-none')
        toggleRequired(primaryXInput, true)  
        toggleRequired(primaryYInput, true)
        toggleRequired(primaryUnitInput, true)
      }

      if (categoryValue === 'individual') {
        seatsInput.value = 1
      }
    });

    subcategory.addEventListener('input', (e) => {
      const subcategoryValue = e.target.value.toLowerCase();

      if (subcategoryValue === "workstation") {
        const open = document.getElementById('openSpace')
        open.checked = true
      }
    })

    // Initialize on page load based on the current category value
    const initialCategoryValue = category.value.toLowerCase();
    toggleSeatsRequirement(initialCategoryValue === 'individual' || initialCategoryValue === 'collaboration');

    // Event listeners
    // category.addEventListener('input', updatePrimaryAllocationRequirements);

    // Initialize on page load
    // updatePrimaryAllocationRequirements();

    // attributeSubmit.addEventListener("click", () => {
    //   addAttribute()
    // })

    // Select all <li> elements within the .list-group
    // document.querySelectorAll('.list-group-item').forEach(item => {
    //   item.addEventListener('click', async function() {
    //       // Retrieve the attributeId from the clicked <li>
    //       const attributeId = this.getAttribute('attributeId');
          
    //       await attributeModalFunctions(attributeId)
    //   });
    // });
});

// Attribute Stuff 4.15.24 ---- Probably the latest and greatest for attributes/components:

// ////////////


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
      input.value = currentValue;
    });
  });
});

function initializeComponentLists() {
  // Record the original index of each component in the unlinked list
  document.querySelectorAll('.col-6:first-child .list-group .attributeListItem').forEach((item, index) => {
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
  const quantityInput = componentListItem.querySelector(".quantity-controls")

  if (isLinked) {
    moveComponentToList(componentListItem, '.col-6:first-child .list-group', componentId); // Move to the original position in the unlinked list
    updateButtonToLink(button);
    quantityInput.classList.add("d-none")
  } else {
    document.querySelector('#associatedSpacesList').appendChild(componentListItem); // Move to the bottom of the linked list
    updateButtonToUnlink(button);
    quantityInput.classList.remove("d-none")
  }

  updateHiddenInputs();
  endOperation();
}

function moveComponentToList(componentListItem, targetListSelector, componentId) {
  const targetList = document.querySelector(targetListSelector);
  const originalIndex = parseInt(componentListItem.getAttribute('data-original-index'), 10);

  if (targetListSelector.includes('first-child')) {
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
  } else {
    // Moving to the linked list, so just append
    targetList.appendChild(componentListItem);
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
  const form = document.getElementById("editSpaceForm");
  // Remove existing hidden inputs for attributes
  document.querySelectorAll('input[name="attributes[]"]').forEach(input => input.remove());

  // Add new hidden inputs for linked components
  document.querySelectorAll('#associatedSpacesList .attributeListItem').forEach(item => {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = 'attributes[]';
      input.value = item.getAttribute('attributeid');
      form.appendChild(input);
  });
}

function setupFormSubmission() {
  const form = document.getElementById("editSpaceForm");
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
    const videoHTML = '<iframe width="100%" height="100%" src="https://www.youtube.com/embed/hwbrKoeuwP4?si=Hh5Md09jIN6lV76C"   title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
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