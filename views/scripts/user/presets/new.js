console.log("So we meet at last")

const submitButton = document.getElementById('submitPreset');

function validateFormSubmit() {
  // Get all necessary elements
  const nameInput = document.getElementById('presetName');
  const presetSelect = document.querySelector('select[name="assumptions"]');
  const copyRadio = document.getElementById('copySpaceLibrary');
  const uploadRadio = document.getElementById('uploadSpaceLibrary');
  const spacesContainer = document.getElementById('spacesContainer');
  const validationContainer = document.getElementById('validationContainer');
  
  // Check conditions
  const hasName = nameInput && nameInput.value.trim() !== '';
  const hasPreset = presetSelect && presetSelect.value !== 'Select';
  
  // Check upload validation if needed
  let uploadValid = true;
  if (uploadRadio && uploadRadio.checked) {
    if (validationContainer) {
      // Check each validation item to determine if spaces are valid
      const hasWorkstation = !document.getElementById('check-workstation').querySelector('.text-danger');
      const hasOffice = !document.getElementById('check-office').querySelector('.text-danger');
      const hasMeetingRoom = !document.getElementById('check-meeting-room').querySelector('.text-danger');
      const hasOpenCollab = !document.getElementById('check-open-collab').querySelector('.text-danger');
      const namesValid = !document.getElementById('check-names').querySelector('.text-danger');
      const categoriesValid = !document.getElementById('check-categories').querySelector('.text-danger');
      const sizesValid = !document.getElementById('check-sizes').querySelector('.text-danger');
      const seatsValid = !document.getElementById('check-seats').querySelector('.text-danger');
      const allocationsValid = !document.getElementById('check-allocations').querySelector('.text-danger');
      
      uploadValid = hasWorkstation && hasOffice && hasMeetingRoom && hasOpenCollab && 
                   namesValid && categoriesValid && sizesValid && seatsValid && allocationsValid;
    } else {
      // If validation container doesn't exist but we're in upload mode,
      // the spaces haven't been processed yet
      uploadValid = false;
    }
  }
  
  // Enable button only if ALL conditions are met
  const shouldEnable = hasName && hasPreset && (copyRadio.checked || uploadValid);
  submitButton.disabled = !shouldEnable;
  
  return shouldEnable;
}

document.addEventListener('DOMContentLoaded', function() {
    // Get DOM elements
    const unitSFRadio = document.getElementById('unitofMeasurementSF');
    const unitSqMRadio = document.getElementById('unitofMeasurementSqM');
    const assumptionsSelect = document.querySelector('select[name="assumptions"]');
    const hideElements = document.querySelectorAll('.hideUntilPresetSelected');
    
    // Get data from data attributes
    const presetsData = document.getElementById('presetsData');
    const defaultSF = presetsData.dataset.defaultSf;
    const defaultSM = presetsData.dataset.defaultSm;
    const restOfSFPresets = JSON.parse(presetsData.dataset.sfPresets);
    const restOfSMPresets = JSON.parse(presetsData.dataset.smPresets);
    
    // Function to update assumption presets based on unit of measurement
    function updateAssumptionPresets(unitType) {
        // Clear existing options
        assumptionsSelect.innerHTML = '';
        
        // Add default "Select" option
        const selectOption = document.createElement('option');
        selectOption.textContent = 'Select';
        selectOption.selected = true;
        assumptionsSelect.appendChild(selectOption);
        
        // Add "Default" option with the appropriate default ID
        const defaultOption = document.createElement('option');
        defaultOption.textContent = 'Default';
        
        if (unitType === 'SF') {
            defaultOption.value = defaultSF;
            assumptionsSelect.appendChild(defaultOption);
            
            // Add SF presets
            Object.entries(restOfSFPresets).forEach(([id, name]) => {
                const option = document.createElement('option');
                option.value = id;
                option.textContent = name;
                assumptionsSelect.appendChild(option);
            });
        } else {
            defaultOption.value = defaultSM;
            assumptionsSelect.appendChild(defaultOption);
            
            // Add SM presets
            Object.entries(restOfSMPresets).forEach(([id, name]) => {
                const option = document.createElement('option');
                option.value = id;
                option.textContent = name;
                assumptionsSelect.appendChild(option);
            });
        }
        
        // Hide elements with hideUntilPresetSelected class
        hideElements.forEach(element => {
            element.classList.add('d-none');
        });
    }
    
    // Add event listeners to radio buttons
    unitSFRadio.addEventListener('change', function() {
        if (this.checked) {
            updateAssumptionPresets('SF');
        }
    });
    
    unitSqMRadio.addEventListener('change', function() {
        if (this.checked) {
            updateAssumptionPresets('SM');
        }
    });
    
    // Add this after the assumptionsSelect change event listener in new.js
    assumptionsSelect.addEventListener('change', async function() {
        if (this.value !== 'Select') {
            hideElements.forEach(element => {
                element.classList.remove('d-none');
            });
        
        } else {
            hideElements.forEach(element => {
                element.classList.add('d-none');
            });
        
            // Disable submit button if no preset is selected
            document.querySelector('button[type="submit"]').disabled = true;
        }
    });
  
    // Initialize with SF selected (as it's the default in the HTML)
    // Make sure hidden elements are initially hidden
    hideElements.forEach(element => {
        element.classList.add('d-none');
    });
});



// Space Library Stuff
// Make entire cards clickable for better UX
//////////////

document.addEventListener('DOMContentLoaded', function() {
    const presetSelect = document.querySelector('select[name="assumptions"]');
    const copySpaceLibraryRadio = document.getElementById('copySpaceLibrary');
    const uploadSpaceLibraryRadio = document.getElementById('uploadSpaceLibrary');
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('spaceLibraryFile');
    const selectedFileDisplay = document.getElementById('selectedFileDisplay');
    const copyCard = document.getElementById('copyCard');
    const uploadCard = document.getElementById('uploadCard');
    const uploadCardContent = document.getElementById('uploadCardContent');
    const uploadBtnContainer = document.getElementById('uploadBtnContainer');
    const optionBtns = document.querySelectorAll('.option-btn');
    
    // Function to show space library options once a preset is selected
    presetSelect.addEventListener('change', function() {
      if (this.value !== 'Select') {
        // Show all elements with hideUntilPresetSelected class
        document.querySelectorAll('.hideUntilPresetSelected').forEach(el => {
          el.classList.remove('d-none');
        });
      } else {
        // Hide elements with hideUntilPresetSelected class if "Select" is chosen
        document.querySelectorAll('.hideUntilPresetSelected').forEach(el => {
          el.classList.add('d-none');
        });
      }
      
      // Validate the form instead of directly enabling/disabling button
      validateFormSubmit();
    });
    
    // Handle option card selection and visual states
    function updateCardStates() {
      if (copySpaceLibraryRadio.checked) {
        uploadArea.classList.add('d-none');
        uploadCardContent.classList.remove('d-none');
        uploadBtnContainer.classList.remove('d-none');
        
        if (document.getElementById("spacesContainer")) {
          document.getElementById("spacesContainer").classList.add("d-none");
        }

        if (document.getElementById("validationContainer")) {
          document.getElementById("validationContainer").classList.add("d-none");
        }

        // Update button text to "Selected" when the option is checked
        document.querySelector('[data-target="copySpaceLibrary"]').textContent = "Selected";
        const uploadBtn1 = document.querySelector('[data-target="uploadSpaceLibrary"]');
        if (uploadBtn1) uploadBtn1.textContent = "Select";
      } else {
        if (uploadArea) uploadArea.classList.remove('d-none');
        if (uploadCardContent) uploadCardContent.classList.add('d-none');
        if (uploadBtnContainer) uploadBtnContainer.classList.add('d-none');

        if (document.getElementById("spacesContainer")) {
          document.getElementById("spacesContainer").classList.remove("d-none");
        }

        if (document.getElementById("validationContainer")) {
          document.getElementById("validationContainer").classList.remove("d-none");
        }

        // Update button text to "Selected" when the option is checked
        document.querySelector('[data-target="copySpaceLibrary"]').textContent = "Select";
        const uploadBtn2 = document.querySelector('[data-target="uploadSpaceLibrary"]');
        if (uploadBtn2) uploadBtn2.textContent = "Selected";
      }
    }
    
    // Toggle visibility of upload area based on radio selection
    if (copySpaceLibraryRadio && uploadSpaceLibraryRadio) {
      copySpaceLibraryRadio.addEventListener('change', updateCardStates);
      uploadSpaceLibraryRadio.addEventListener('change', updateCardStates);
      
      // Add these lines right here
      copySpaceLibraryRadio.addEventListener('change', validateFormSubmit);
      uploadSpaceLibraryRadio.addEventListener('change', validateFormSubmit);
    }
    
    // Make the entire cards clickable
    if (copyCard) {
      copyCard.addEventListener('click', function(e) {
        // Don't trigger if clicking on input or button elements
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') {
          return;
        }
        copySpaceLibraryRadio.checked = true;
        // Trigger the change event
        copySpaceLibraryRadio.dispatchEvent(new Event('change'));
      });
    }
    
    if (uploadCard) {
      uploadCard.addEventListener('click', function(e) {
        // Don't trigger if clicking on input or button elements
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') {
          return;
        }
        uploadSpaceLibraryRadio.checked = true;
        // Trigger the change event
        uploadSpaceLibraryRadio.dispatchEvent(new Event('change'));
      });
    }
    
    // Make the "Select" buttons work
    optionBtns.forEach(btn => {
      btn.addEventListener('click', function() {
        const targetId = this.getAttribute('data-target');
        const radioBtn = document.getElementById(targetId);
        if (radioBtn) {
          radioBtn.checked = true;
          radioBtn.dispatchEvent(new Event('change'));
        }
      });
    });
    
    // NEW CODE: Process Excel file when it's selected (not on form submit)
    async function processExcelFile(file) {
      console.log('Processing file...');

      if (!file) return;
      
      // Check if the file is an Excel file
      const fileName = file.name.toLowerCase();
      if (!fileName.endsWith('.xlsx') && !fileName.endsWith('.xls')) {
        showAlert('Please upload an Excel file (.xlsx or .xls)', 'danger');
        return;
      }
      
      // Create FormData and append the file
      const formData = new FormData();
      formData.append('spaceLibraryFile', file);
      
      // Show loading state
      const processingMessage = document.createElement('div');
      processingMessage.className = 'text-center mt-3';
      processingMessage.innerHTML = '<div class="spinner-border text-success" role="status"></div><p class="mt-2">Processing spreadsheet</p> <br> <p class="text-muted">This may take a few minutes...</p>';
      uploadArea.appendChild(processingMessage);
      
      try {
        // Send file to server for processing
        const response = await fetch('/user/assumptions/presets/spaceLibrary/upload', {
          method: 'POST',
          body: formData
        });
        
        const result = await response.json();

        console.log('File processing result:', result);
        
        // Remove the processing message
        uploadArea.removeChild(processingMessage);
        
        if (result.success) {
          // Store the processed spaces in a hidden input to be submitted with the form
          // let spacesInput = document.querySelector('input[name="spaces"]');
          // if (!spacesInput) {
          //   spacesInput = document.createElement('input');
          //   spacesInput.type = 'hidden';
          //   spacesInput.name = 'spaces';
          //   document.querySelector('form').appendChild(spacesInput);
          // }
          // spacesInput.value = JSON.stringify(result.spaces);

          renderSpacesTable(result.spaces, result.partialSpaces || []);
          
          // Update visual indicator that file is selected and processed
          uploadArea.classList.add('border-success');
          uploadArea.classList.remove('border-dashed');
          
          // Add a success icon and message
          const successIndicator = document.createElement('div');
          successIndicator.className = 'text-center mt-3';
          successIndicator.innerHTML = '<i class="bi bi-check-circle-fill text-success fs-1"></i><p class="mt-2">Spreadsheet processed successfully!</p>';
          uploadArea.appendChild(successIndicator);
          
          // If there are partial spaces, inform the user
          if (result.partialSpaces && result.partialSpaces.length > 0) {
            showAlert(`${result.message} Some spaces were missing information and will not be included.`, 'warning');
          } else {
            showAlert(result.message, 'success');
          }
          
          // Enable the submit button
          // submitButton.disabled = false;
        } else {
          showAlert(result.error || 'Error processing file', 'danger');
          // Reset the file input
          fileInput.value = '';
          selectedFileDisplay.classList.add('d-none');
          uploadArea.classList.remove('border-success');
          uploadArea.classList.add('border-dashed');
        }
      } catch (error) {
        console.error('Error processing file:', error);
        // Remove the processing message
        if (processingMessage && uploadArea.contains(processingMessage)) {
          uploadArea.removeChild(processingMessage);
        }
        showAlert('An error occurred while processing the file. Please try again.', 'danger');
        
        // Reset the file input
        fileInput.value = '';
        selectedFileDisplay.classList.add('d-none');
        uploadArea.classList.remove('border-success');
        uploadArea.classList.add('border-dashed');
      }
    }
    
    // Handle file selection display and process file immediately
    if (fileInput) {
      fileInput.addEventListener('change', function() {
        if (this.files.length > 0) {
          const file = this.files[0];
          const fileName = file.name;
          
          // Update the UI to show the file name
          selectedFileDisplay.textContent = fileName;
          selectedFileDisplay.classList.remove('d-none');
          
          // Process the Excel file immediately
          processExcelFile(file);
        } else {
          selectedFileDisplay.classList.add('d-none');
          uploadArea.classList.remove('border-success');
          uploadArea.classList.add('border-dashed');
        }
      });
    }
    
    // Set up drag and drop functionality
    if (uploadArea) {
      const browseFilesBtn = document.getElementById('browseFilesBtn');
      if (browseFilesBtn) {
        browseFilesBtn.addEventListener('click', function() {
          if (fileInput) {
            fileInput.click();
          }
        });
      }

      // Prevent default behavior for drag events (important!)
      ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        uploadArea.addEventListener(eventName, preventDefaults, false);
      });
      
      function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
      }
      
      // Add visual feedback for drag events
      ['dragenter', 'dragover'].forEach(eventName => {
        uploadArea.addEventListener(eventName, function() {
          uploadArea.classList.add('highlight');
        }, false);
      });
      
      ['dragleave', 'drop'].forEach(eventName => {
        uploadArea.addEventListener(eventName, function() {
          uploadArea.classList.remove('highlight');
        }, false);
      });
      
      // Handle the actual drop and process file immediately
      uploadArea.addEventListener('drop', function(e) {
        const dt = e.dataTransfer;
        const files = dt.files;
        
        if (files.length > 0) {
          const file = files[0];
          
          // Set the file input's files property
          fileInput.files = files;
          
          // Update the UI to show the file name
          selectedFileDisplay.textContent = file.name;
          selectedFileDisplay.classList.remove('d-none');
          
          // Process the Excel file immediately
          processExcelFile(file);
        }
      }, false);
    }
    
    // Check if there's any file already being dragged when the page loads
    document.addEventListener('dragover', function(e) {
      if (uploadSpaceLibraryRadio && !uploadSpaceLibraryRadio.checked) {
        uploadSpaceLibraryRadio.checked = true;
        uploadSpaceLibraryRadio.dispatchEvent(new Event('change'));
      }
    });
    
    // Update the form submit handler to not re-process the file
    document.querySelector('form').addEventListener('submit', function(event) {
      // If upload option is selected but no file has been processed yet, prevent submit
      const uploadRadioEl = document.getElementById('uploadSpaceLibrary');
      if (uploadRadioEl && uploadRadioEl.checked &&
          !document.querySelector('input[name="spaces"]')) {
        event.preventDefault();
        showAlert('Please select and process an Excel file first.', 'danger');
      }
      // Otherwise, let the form submit normally
    });
    
    // Initialize the card states
    updateCardStates();
});

// Helper function to show alerts
function showAlert(message, type) {
    const alertPlaceholder = document.getElementById('alertPlaceholder');
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} alert-dismissible fade show`;
    alert.role = 'alert';
    alert.innerHTML = `
    ${message}
    <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;
    alertPlaceholder.appendChild(alert);
    
    // Auto-dismiss after 5 seconds
    setTimeout(() => {
    if (alert) {
        const bsAlert = new bootstrap.Alert(alert);
        bsAlert.close();
    }
    }, 5000);
}

// Add this function to detect if a space is a Collaboration space
function isCollaborationSpace(category, subcategory) {
  const collaborationCategory = category.toLowerCase() === 'collaboration';
  const collaborationSubcategory = 
    subcategory.toLowerCase().includes('meeting') || 
    (subcategory.toLowerCase().includes('open') && subcategory.toLowerCase().includes('collab'));
  return collaborationCategory || collaborationSubcategory;
}

// Populate space inputs after parsing excel file

// Add this function to handle Individual category spaces
function handleSpaceConstraints(row, index) {
  // Get all relevant fields
  const fixedInput = row.querySelector(`#fixed-${index}`);
  const variableInput = row.querySelector(`#variable-${index}`);
  const categoryInput = row.querySelector(`input[name="spaces[${index}][category]"]`);
  const allocXInput = row.querySelector(`input[name="spaces[${index}][primaryAllocation][x]"]`);
  const allocYInput = row.querySelector(`input[name="spaces[${index}][primaryAllocation][y]"]`);
  const allocUnitSelect = row.querySelector(`select[name="spaces[${index}][primaryAllocation][allocationUnit]"]`);
  const allocRoundSelect = row.querySelector(`select[name="spaces[${index}][primaryAllocation][round]"]`);
  const compositionInput = row.querySelector(`input[name="spaces[${index}][composition]"]`);
  const onByDefaultInput = row.querySelector(`#onByDefault-${index}`);
  
  const category = categoryInput.value.trim().toLowerCase();
  
  // First, reset all constraints
  fixedInput.disabled = false;
  variableInput.disabled = false;
  allocXInput.disabled = false;
  allocYInput.disabled = false;
  allocUnitSelect.disabled = false;
  allocRoundSelect.disabled = false;
  compositionInput.disabled = false;
  onByDefaultInput.disabled = false;
  
  // Then apply constraints based on current category
  if (category === 'individual') {
    // Force size type to "Fixed"
    fixedInput.checked = true;
    variableInput.checked = false;
    
    // Disable size type radios
    fixedInput.disabled = true;
    variableInput.disabled = true;
    
    // Disable allocation fields
    allocXInput.disabled = true;
    allocYInput.disabled = true;
    allocUnitSelect.disabled = true;
    allocRoundSelect.disabled = true;
    
    // Disable composition field
    compositionInput.disabled = true;
    
    // Disable onByDefault
    onByDefaultInput.disabled = true;
    
    // Apply "disabled" visual style
    row.querySelectorAll('.variable-size-input').forEach(input => {
      input.disabled = true;
    });
  } else if (category === 'collaboration') {
    // For Collaboration spaces, just lock the size type to fixed
    // Force size type to "Fixed"
    fixedInput.checked = true;
    variableInput.checked = false;
    
    // Disable size type radios
    fixedInput.disabled = true;
    variableInput.disabled = true;
    
    // Apply "disabled" visual style to variable inputs
    row.querySelectorAll('.variable-size-input').forEach(input => {
      input.disabled = true;
    });
    
    // But keep other fields enabled
  } else {
    // Re-apply variable size field state based on fixed/variable selection
    const variableInputs = row.querySelectorAll('.variable-size-input');
    variableInputs.forEach(input => {
      input.disabled = fixedInput.checked;
    });
  }

  const seatsInput = row.querySelector(`input[name="spaces[${index}][seats]"]`);
  if (seatsInput) {
    if (category === 'individual') {
      // Set minimum seats to 1 for Individual spaces
      seatsInput.min = '1';
      // Set default value of 1 if empty
      if (!seatsInput.value || seatsInput.value === '0') {
        seatsInput.value = '1';
      }
    } else if (category === 'collaboration') {
      // Set minimum seats to 1 for Collaboration spaces
      seatsInput.min = '1';
      // Don't set a default - flag as required
    } else {
      // For other categories, seats are optional
      seatsInput.min = '0';
    }
  }
}

// Function to suggest categories based on name/subcategory
function suggestCategory(name, subcategory) {
  name = name.toLowerCase();
  subcategory = subcategory.toLowerCase();
  
  // Look for workstation or office indicators
  if (subcategory.includes('workstation') || name.includes('workstation') || name.includes('bench')) {
    return 'Individual';
  }
  
  if (subcategory.includes('office') || name.includes('office')) {
    return 'Individual';
  }
  
  // Look for meeting room or open collaboration indicators
  if (subcategory.includes('meeting') || name.includes('meeting')) {
    return 'Collaboration';
  }
  
  if ((subcategory.includes('open') && subcategory.includes('collab')) || 
      (name.includes('open') && name.includes('collab'))) {
    return 'Collaboration';
  }
  
  // No strong suggestion
  return null;
}

// Add this function to display spaces in a table
function renderSpacesTable(validSpaces, partialSpaces) {
  const spacesContainer = document.getElementById('spacesContainer');
  
  // Combine valid and partial spaces, marking partials for visual indication
  const allSpaces = [
    ...validSpaces.map(space => ({ ...space, isPartial: false })),
    ...partialSpaces.map(space => ({ ...space, isPartial: true }))
  ].filter(space => space && space.name && space.name.trim() !== ''); // Filter out spaces without a name
  
  if (allSpaces.length === 0) {
    return; // No spaces to display
  }

  console.log("All spaces: ", allSpaces);
  
  // Create table header with info
  const tableHeader = document.createElement('div');
  tableHeader.className = 'row mt-4';
  tableHeader.innerHTML = `
    <div class="col-12">
      <hr>
      <h5>Spaces (${allSpaces.length})</h5>
      <p class="text-muted">Review and edit the space library. 
        <span class="badge bg-warning text-dark">Yellow rows</span> indicate spaces with missing information.
      </p>
    </div>
  `;
  
  // Create wrapper for scrollable table
  const tableWrapper = document.createElement('div');
  tableWrapper.className = 'table-responsive';
  tableWrapper.style.maxHeight = '600px'; // Set max height for vertical scrolling
  tableWrapper.style.overflowY = 'auto';
  tableWrapper.style.overflowX = 'auto';
  
  // Create table
  const table = document.createElement('table');
  table.className = 'table table-hover border-top table-bordered';
  
  // Create table header with two rows for better organization
  const thead = document.createElement('thead');
  thead.className = 'sticky-top bg-light';
  
  // First header row (grouping)
  const groupHeaderRow = document.createElement('tr');
  
  // Basic info (Name, Category, Subcategory, Size Type)
  const basicInfoHeader = document.createElement('th');
  basicInfoHeader.colSpan = 5;
  basicInfoHeader.textContent = 'Space Information';
  basicInfoHeader.className = 'text-center';
  groupHeaderRow.appendChild(basicInfoHeader);
  
  // Fixed Size - leave blank as requested
  const fixedSizeHeader = document.createElement('th');
  fixedSizeHeader.colSpan = 1;
  fixedSizeHeader.textContent = '';
  fixedSizeHeader.className = 'text-center border-end';
  groupHeaderRow.appendChild(fixedSizeHeader);
  
  // Variable Size
  const variableSizeHeader = document.createElement('th');
  variableSizeHeader.colSpan = 5;
  variableSizeHeader.textContent = 'Variable Size Space';
  variableSizeHeader.className = 'text-center border-end';
  groupHeaderRow.appendChild(variableSizeHeader);
  
  // Open/Enclosed - change to Circulation
  const openEnclosedHeader = document.createElement('th');
  openEnclosedHeader.colSpan = 1;
  openEnclosedHeader.textContent = 'Circulation';
  openEnclosedHeader.className = 'text-center';
  groupHeaderRow.appendChild(openEnclosedHeader);
  
  // On By Default - leave blank as requested
  const onByDefaultHeader = document.createElement('th');
  onByDefaultHeader.colSpan = 1;
  onByDefaultHeader.textContent = '';
  onByDefaultHeader.className = 'text-center';
  groupHeaderRow.appendChild(onByDefaultHeader);
  
  // Allocation Ratio
  const allocationHeader = document.createElement('th');
  allocationHeader.colSpan = 4;
  allocationHeader.textContent = 'Allocation Ratio';
  allocationHeader.className = 'text-center';
  groupHeaderRow.appendChild(allocationHeader);
  
  // Composition - leave blank as requested
  const compositionHeader = document.createElement('th');
  compositionHeader.colSpan = 1;
  compositionHeader.textContent = '';
  compositionHeader.className = 'text-center';
  groupHeaderRow.appendChild(compositionHeader);
  
  thead.appendChild(groupHeaderRow);
  
  // Second header row (specific columns)
  const detailHeaderRow = document.createElement('tr');
  
  // Create column-specific headers
  const detailHeaders = [
    'Name', 'Category', 'Subcategory', 'Seats', 'Size Type', 'Fixed Size', 
    'Min Size', 'Max Size', 'X (per)', 'Y', 'Unit',
    'Open/Enclosed', 'On By Default', 'X (per)', 'Y', 'Allocation Unit', 'Rounding', 'Composition %'
  ];
  
  detailHeaders.forEach((header, index) => {
    const th = document.createElement('th');
    th.textContent = header;
    th.scope = 'col';
    
    // Add specific styling to columns
    if (index === 4) {
      th.className = 'border-end'; // Add right border after Fixed Size
    } else if (index === 9) {
      th.className = 'border-end'; // Add right border after Variable Unit
    }
    
    detailHeaderRow.appendChild(th);
  });
  
  thead.appendChild(detailHeaderRow);
  table.appendChild(thead);
  
  // Create table body
  const tbody = document.createElement('tbody');
  
  // Add rows for each space
  allSpaces.forEach((space, index) => {
    const row = document.createElement('tr');
    if (space.isPartial) {
      row.className = 'table-warning'; // Highlight partial spaces
    }
    
    // Name column
    const nameCell = document.createElement('td');
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'form-control form-control-sm';
    nameInput.name = `spaces[${index}][name]`;
    nameInput.value = space.name || '';
    nameInput.required = true;
    nameInput.style.width = '150px'; // Make name inputs wider
    nameCell.appendChild(nameInput);
    row.appendChild(nameCell);
    
    // Category column
    const categoryCell = document.createElement('td');
    const categoryInput = document.createElement('input');
    categoryInput.type = 'text';
    categoryInput.className = 'form-control form-control-sm';
    categoryInput.name = `spaces[${index}][category]`;
    categoryInput.value = space.category || '';
    categoryInput.required = true;
    categoryInput.style.width = '150px'; // Make category inputs wider
    categoryCell.appendChild(categoryInput);
    row.appendChild(categoryCell);
    
    // Subcategory column
    const subcategoryCell = document.createElement('td');
    const subcategoryInput = document.createElement('input');
    subcategoryInput.type = 'text';
    subcategoryInput.className = 'form-control form-control-sm';
    subcategoryInput.name = `spaces[${index}][subcategory]`;
    subcategoryInput.value = space.subcategory || '';
    subcategoryInput.style.width = '150px'; // Make subcategory inputs wider
    subcategoryCell.appendChild(subcategoryInput);
    row.appendChild(subcategoryCell);

    // Seats column
    const seatsCell = document.createElement('td');
    const seatsInput = document.createElement('input');
    seatsInput.type = 'number';
    seatsInput.className = 'form-control form-control-sm';
    seatsInput.name = `spaces[${index}][seats]`;
    seatsInput.min = '0';
    seatsInput.style.width = '70px';

    // Set default value for seats based on category and subcategory
    const lowerCat = space.category?.toLowerCase() || '';
    const lowerSubcat = space.subcategory?.toLowerCase() || '';

    // Individual spaces default to 1 seat
    if (lowerCat === 'individual') {
      seatsInput.value = space.seats || '1';
      seatsInput.min = '1'; // Must have at least 1 seat
    } 
    // Collaboration spaces must have at least 1 seat
    else if (lowerCat === 'collaboration') {
      seatsInput.value = space.seats || '';
      seatsInput.min = '1'; // Must have at least 1 seat
    }
    // Other spaces are optional
    else {
      seatsInput.value = space.seats || '';
    }

    seatsCell.appendChild(seatsInput);
    row.appendChild(seatsCell);
    
    // Size Type column (Fixed/Variable radio buttons)
    const sizeTypeCell = document.createElement('td');
    
    const sizeTypeGroup = document.createElement('div');
    sizeTypeGroup.className = 'btn-group btn-group-sm';
    sizeTypeGroup.setAttribute('role', 'group');
    
    const fixedInput = document.createElement('input');
    fixedInput.type = 'radio';
    fixedInput.className = 'btn-check';
    fixedInput.name = `spaces[${index}][size][fixed]`;
    fixedInput.id = `fixed-${index}`;
    fixedInput.value = 'true';
    fixedInput.checked = space.size?.fixed !== false;
    
    const fixedLabel = document.createElement('label');
    fixedLabel.className = 'btn btn-outline-primary btn-sm';
    fixedLabel.htmlFor = `fixed-${index}`;
    fixedLabel.textContent = 'Fixed';
    
    const variableInput = document.createElement('input');
    variableInput.type = 'radio';
    variableInput.className = 'btn-check';
    variableInput.name = `spaces[${index}][size][fixed]`;
    variableInput.id = `variable-${index}`;
    variableInput.value = 'false';
    variableInput.checked = space.size?.fixed === false;
    
    const variableLabel = document.createElement('label');
    variableLabel.className = 'btn btn-outline-primary btn-sm';
    variableLabel.htmlFor = `variable-${index}`;
    variableLabel.textContent = 'Variable';
    
    sizeTypeGroup.appendChild(fixedInput);
    sizeTypeGroup.appendChild(fixedLabel);
    sizeTypeGroup.appendChild(variableInput);
    sizeTypeGroup.appendChild(variableLabel);
    sizeTypeCell.appendChild(sizeTypeGroup);
    row.appendChild(sizeTypeCell);
    
    // Fixed Size column
    const fixedSizeCell = document.createElement('td');
    fixedSizeCell.className = 'border-end'; // Add right border
    const fixedSizeInput = document.createElement('input');
    fixedSizeInput.type = 'number';
    fixedSizeInput.className = 'form-control form-control-sm';
    fixedSizeInput.name = `spaces[${index}][size][size]`;
    fixedSizeInput.value = space.size?.size || '';
    fixedSizeInput.min = '0';
    fixedSizeInput.step='0.01'; // Allow decimal values
    fixedSizeInput.style.width = '70px'; // Make same width as Variable Min
    fixedSizeCell.appendChild(fixedSizeInput);
    row.appendChild(fixedSizeCell);
    
    // Variable Min Size column
    const varMinCell = document.createElement('td');
    const varMinInput = document.createElement('input');
    varMinInput.type = 'number';
    varMinInput.className = 'form-control form-control-sm variable-size-input';
    varMinInput.name = `spaces[${index}][size][min]`;
    varMinInput.value = space.size?.min || '';
    varMinInput.min = '0';
    varMinInput.style.width = '70px';
    varMinCell.appendChild(varMinInput);
    row.appendChild(varMinCell);
    
    // Variable Max Size column
    const varMaxCell = document.createElement('td');
    const varMaxInput = document.createElement('input');
    varMaxInput.type = 'number';
    varMaxInput.className = 'form-control form-control-sm variable-size-input';
    varMaxInput.name = `spaces[${index}][size][max]`;
    varMaxInput.value = space.size?.max || '';
    varMaxInput.min = '0';
    varMaxInput.style.width = '70px';
    varMaxCell.appendChild(varMaxInput);
    row.appendChild(varMaxCell);
    
    // Variable X column
    const varXCell = document.createElement('td');
    const varXInput = document.createElement('input');
    varXInput.type = 'number';
    varXInput.className = 'form-control form-control-sm variable-size-input';
    varXInput.name = `spaces[${index}][size][variableSize][x]`;
    varXInput.value = space.size?.variableSize?.x || '';
    varXInput.min = '0';
    varXInput.step='0.01'; // Allow decimal values
    varXInput.style.width = '70px';
    varXCell.appendChild(varXInput);
    row.appendChild(varXCell);
    
    // Variable Y column
    const varYCell = document.createElement('td');
    const varYInput = document.createElement('input');
    varYInput.type = 'number';
    varYInput.className = 'form-control form-control-sm variable-size-input';
    varYInput.name = `spaces[${index}][size][variableSize][y]`;
    varYInput.value = space.size?.variableSize?.y || '';
    varYInput.min = '0';
    varYInput.style.width = '70px';
    varYCell.appendChild(varYInput);
    row.appendChild(varYCell);
    
    // Variable Unit column
    const varUnitCell = document.createElement('td');
    varUnitCell.className = 'border-end'; // Add right border
    const varUnitSelect = document.createElement('select');
    varUnitSelect.className = 'form-select form-select-sm variable-size-input';
    varUnitSelect.name = `spaces[${index}][size][variableSize][allocationUnit]`;
    varUnitSelect.style.width = '120px';
    
    const unitOptions = [
      '', 'individual seats', 'headcount', 'sharing population', 
      'building', 'floors', 'specific departments'
    ];
    
    unitOptions.forEach(option => {
      const optElement = document.createElement('option');
      optElement.value = option;
      optElement.textContent = option || 'Select...';
      if (option === (space.size?.variableSize?.allocationUnit || 'headcount')) {
        optElement.selected = true;
      }
      varUnitSelect.appendChild(optElement);
    });
    
    varUnitCell.appendChild(varUnitSelect);
    row.appendChild(varUnitCell);
    
    // Open/Enclosed column
    const openEnclosedCell = document.createElement('td');
    const openEnclosedSelect = document.createElement('select');
    openEnclosedSelect.className = 'form-select form-select-sm';
    openEnclosedSelect.name = `spaces[${index}][openEnclosed]`;
    openEnclosedSelect.required = true;
    openEnclosedSelect.style.width = '120px';
    
    const openEnclosedOptions = ['', 'Open', 'Enclosed'];
    
    openEnclosedOptions.forEach(option => {
      const optElement = document.createElement('option');
      optElement.value = option;
      optElement.textContent = option || 'Select...';
      if (option === (space.openEnclosed || '')) {
        optElement.selected = true;
      }
      openEnclosedSelect.appendChild(optElement);
    });
    
    openEnclosedCell.appendChild(openEnclosedSelect);
    row.appendChild(openEnclosedCell);
    
    // On By Default column
    const onByDefaultCell = document.createElement('td');
    const onByDefaultCheckbox = document.createElement('div');
    onByDefaultCheckbox.className = 'form-check form-switch';
    onByDefaultCheckbox.style.textAlign = 'center';
    
    const onByDefaultInput = document.createElement('input');
    onByDefaultInput.className = 'form-check-input';
    onByDefaultInput.type = 'checkbox';
    onByDefaultInput.role = 'switch';
    onByDefaultInput.name = `spaces[${index}][onByDefault]`;
    onByDefaultInput.id = `onByDefault-${index}`;
    onByDefaultInput.checked = space.onByDefault !== false;
    
    onByDefaultCheckbox.appendChild(onByDefaultInput);
    onByDefaultCell.appendChild(onByDefaultCheckbox);
    row.appendChild(onByDefaultCell);
    
    // Allocation X column
    const allocXCell = document.createElement('td');
    const allocXInput = document.createElement('input');
    allocXInput.type = 'number';
    allocXInput.className = 'form-control form-control-sm';
    allocXInput.name = `spaces[${index}][primaryAllocation][x]`;
    allocXInput.value = space.primaryAllocation?.x || 1;
    allocXInput.min = '0';
    allocXInput.style.width = '70px';
    allocXCell.appendChild(allocXInput);
    row.appendChild(allocXCell);
    
    // Allocation Y column
    const allocYCell = document.createElement('td');
    const allocYInput = document.createElement('input');
    allocYInput.type = 'number';
    allocYInput.className = 'form-control form-control-sm';
    allocYInput.name = `spaces[${index}][primaryAllocation][y]`;
    allocYInput.value = space.primaryAllocation?.y || 1;
    allocYInput.min = '0';
    allocYInput.style.width = '70px';
    allocYCell.appendChild(allocYInput);
    row.appendChild(allocYCell);
    
    // Allocation Unit column
    const allocUnitCell = document.createElement('td');
    const allocUnitSelect = document.createElement('select');
    allocUnitSelect.className = 'form-select form-select-sm';
    allocUnitSelect.name = `spaces[${index}][primaryAllocation][allocationUnit]`;
    allocUnitSelect.style.width = '120px';
    
    unitOptions.forEach(option => {
      const optElement = document.createElement('option');
      optElement.value = option;
      optElement.textContent = option || 'Select...';
      if (option === (space.primaryAllocation?.allocationUnit || 'building')) {
        optElement.selected = true;
      }
      allocUnitSelect.appendChild(optElement);
    });
    
    allocUnitCell.appendChild(allocUnitSelect);
    row.appendChild(allocUnitCell);
    
    // Allocation Rounding column
    const allocRoundCell = document.createElement('td');
    const allocRoundSelect = document.createElement('select');
    allocRoundSelect.className = 'form-select form-select-sm';
    allocRoundSelect.name = `spaces[${index}][primaryAllocation][round]`;
    allocRoundSelect.style.width = '120px';
    
    const roundOptions = ['', 'Up', 'Down', 'Nearest'];
    
    roundOptions.forEach(option => {
      const optElement = document.createElement('option');
      optElement.value = option;
      optElement.textContent = option || 'Select...';
      if (option === (space.primaryAllocation?.round || '')) {
        optElement.selected = true;
      } else if (option === 'Nearest' && !space.primaryAllocation?.round) {
        // Default to "Nearest" if not specified
        optElement.selected = true;
      }
      allocRoundSelect.appendChild(optElement);
    });
    
    allocRoundCell.appendChild(allocRoundSelect);
    row.appendChild(allocRoundCell);
    
    // Composition column
    const compositionCell = document.createElement('td');
    const compositionInput = document.createElement('input');
    compositionInput.type = 'number';
    compositionInput.className = 'form-control form-control-sm';
    compositionInput.name = `spaces[${index}][composition]`;
    compositionInput.value = space.composition || '0';
    compositionInput.min = '0';
    compositionInput.style.width = '70px';
    compositionCell.appendChild(compositionInput);
    row.appendChild(compositionCell);
    
    // Add validation listeners for Fixed/Variable toggle
    fixedInput.addEventListener('change', function() {
      if (this.checked) {
        const variableInputs = row.querySelectorAll('.variable-size-input');
        variableInputs.forEach(input => {
          input.disabled = true;
        });
      }
    });
    
    variableInput.addEventListener('change', function() {
      if (this.checked) {
        const variableInputs = row.querySelectorAll('.variable-size-input');
        variableInputs.forEach(input => {
          input.disabled = false;
        });
      }
    });
    
    // Initialize variable inputs state
    const variableInputs = row.querySelectorAll('.variable-size-input');
    variableInputs.forEach(input => {
      input.disabled = fixedInput.checked;
    });

    // Add listeners for category and subcategory changes
    categoryInput.addEventListener('input', function() {
      handleSpaceConstraints(row, index);
    });

    subcategoryInput.addEventListener('input', function() {
      // If category is empty, attempt to suggest a category based on subcategory
      if (categoryInput.value.trim() === '') {
        const suggestedCategory = suggestCategory(nameInput.value, this.value);
        if (suggestedCategory) {
          categoryInput.value = suggestedCategory;
        }
      }
      handleSpaceConstraints(row, index);
    });
    
    tbody.appendChild(row);
  });
  
  table.appendChild(tbody);
  
  // Clear the container and add the new table
  spacesContainer.innerHTML = '';
  spacesContainer.appendChild(tableHeader);
  spacesContainer.appendChild(tableWrapper);
  tableWrapper.appendChild(table);
  
  // Create hidden input to store the original spaces data
  // const originalDataInput = document.createElement('input');
  // originalDataInput.type = 'hidden';
  // originalDataInput.name = 'originalSpaces';
  // originalDataInput.value = JSON.stringify(allSpaces);
  // spacesContainer.appendChild(originalDataInput);
}

// Preset Spaces VALIDATION
// First, let's add a validation display section to the page
// First, let's add a validation display section to the page
function addValidationDisplay() {
  const spacesContainer = document.getElementById('spacesContainer');
  const validationContainer = document.createElement('div');
  validationContainer.id = 'validationContainer';
  validationContainer.className = 'mt-4 mb-3 p-3 border rounded';
  validationContainer.innerHTML = `
    <h5>Space Library Validation</h5>
    <div class="row">
      <div class="col-md-6">
        <ul class="list-group validation-list">
          <li class="list-group-item d-flex align-items-center" id="check-workstation">
            <span class="validation-icon me-2"><i class="bi bi-x-circle-fill text-danger"></i></span>
            <span>At least 1 workstation in "Individual" category</span>
          </li>
          <li class="list-group-item d-flex align-items-center" id="check-office">
            <span class="validation-icon me-2"><i class="bi bi-x-circle-fill text-danger"></i></span>
            <span>At least 1 office in "Individual" category</span>
          </li>
          <li class="list-group-item d-flex align-items-center" id="check-meeting-room">
            <span class="validation-icon me-2"><i class="bi bi-x-circle-fill text-danger"></i></span>
            <span>At least 1 meeting room in "Collaboration" category</span>
          </li>
          <li class="list-group-item d-flex align-items-center" id="check-open-collab">
            <span class="validation-icon me-2"><i class="bi bi-x-circle-fill text-danger"></i></span>
            <span>At least 1 open collaboration in "Collaboration" category</span>
          </li>
        </ul>
      </div>
      <div class="col-md-6">
        <ul class="list-group validation-list">
          <li class="list-group-item d-flex align-items-center" id="check-names">
            <span class="validation-icon me-2"><i class="bi bi-x-circle-fill text-danger"></i></span>
            <span>All spaces have names</span>
          </li>
          <li class="list-group-item d-flex align-items-center" id="check-categories">
            <span class="validation-icon me-2"><i class="bi bi-x-circle-fill text-danger"></i></span>
            <span>All spaces have categories</span>
          </li>
          <li class="list-group-item d-flex align-items-center" id="check-seats">
            <span class="validation-icon me-2"><i class="bi bi-x-circle-fill text-danger"></i></span>
            <span>All Individual and Collaboration spaces have seats</span>
          </li>
          <li class="list-group-item d-flex align-items-center" id="check-sizes">
            <span class="validation-icon me-2"><i class="bi bi-x-circle-fill text-danger"></i></span>
            <span>All spaces have valid sizes</span>
          </li>
          <li class="list-group-item d-flex align-items-center" id="check-allocations">
            <span class="validation-icon me-2"><i class="bi bi-x-circle-fill text-danger"></i></span>
            <span>All non-Individual spaces have allocation info</span>
          </li>
        </ul>
      </div>
    </div>
  `;
  
  // Insert validation container after spaces table but before submit button
  spacesContainer.after(validationContainer);
  
  // Hide it initially until spaces are added
  validationContainer.style.display = 'none';
  
  // Add CSS for invalid fields
  const style = document.createElement('style');
  style.textContent = `
    .field-invalid {
      border-color: #dc3545 !important;
      background-color: rgba(220, 53, 69, 0.1) !important;
    }
    .field-invalid:focus {
      box-shadow: 0 0 0 0.25rem rgba(220, 53, 69, 0.25) !important;
    }
  `;
  document.head.appendChild(style);
}

// Function to validate all spaces and update validation display
function validateSpaces() {
  const validationContainer = document.getElementById('validationContainer');
  if (!validationContainer) return;
  
  // Show validation container if we have spaces
  const tableRows = document.querySelectorAll('#spacesContainer table tbody tr');
  if (tableRows.length > 0) {
    validationContainer.style.display = 'block';
  } else {
    validationContainer.style.display = 'none';
    return;
  }
  
  // Initialize validation checks
  let hasWorkstation = false;
  let hasOffice = false;
  let hasMeetingRoom = false;
  let hasOpenCollab = false;
  let allNamesValid = true;
  let allCategoriesValid = true;
  let allSizesValid = true;
  let allAllocationsValid = true;
  let atLeastOneCollabOnByDefault = false;
  let allSeatsValid = true;
  
  // Clear previous invalid field highlights
  document.querySelectorAll('.field-invalid').forEach(field => {
    field.classList.remove('field-invalid');
  });
  
  // Check each space row
  tableRows.forEach((row, index) => {
    // Get elements from the row
    const nameInput = row.querySelector(`input[name="spaces[${index}][name]"]`);
    const categoryInput = row.querySelector(`input[name="spaces[${index}][category]"]`);
    const subcategoryInput = row.querySelector(`input[name="spaces[${index}][subcategory]"]`);
    const fixedRadio = row.querySelector(`input[id="fixed-${index}"]`);
    const fixedSizeInput = row.querySelector(`input[name="spaces[${index}][size][size]"]`);
    const varXInput = row.querySelector(`input[name="spaces[${index}][size][variableSize][x]"]`);
    const varYInput = row.querySelector(`input[name="spaces[${index}][size][variableSize][y]"]`);
    const varUnitSelect = row.querySelector(`select[name="spaces[${index}][size][variableSize][allocationUnit]"]`);
    const allocXInput = row.querySelector(`input[name="spaces[${index}][primaryAllocation][x]"]`);
    const allocYInput = row.querySelector(`input[name="spaces[${index}][primaryAllocation][y]"]`);
    const allocUnitSelect = row.querySelector(`select[name="spaces[${index}][primaryAllocation][allocationUnit]"]`);
    const compositionInput = row.querySelector(`input[name="spaces[${index}][composition]"]`);
    const onByDefaultInput = row.querySelector(`input[id="onByDefault-${index}"]`);
    
    // Get values from inputs
    const name = nameInput.value.trim();
    const category = categoryInput.value.trim().toLowerCase();
    const subcategory = subcategoryInput.value.trim().toLowerCase();
    const fixedSize = fixedSizeInput.value.trim();
    const varX = varXInput.value.trim();
    const varY = varYInput.value.trim();
    const varUnit = varUnitSelect.value;
    const allocX = allocXInput.value.trim();
    const allocY = allocYInput.value.trim();
    const allocUnit = allocUnitSelect.value;
    const composition = compositionInput.value.trim();
    const onByDefault = onByDefaultInput.checked;
    
    // Check for workstation (in Individual category)
    if (category === 'individual' && 
        (subcategory.includes('workstation') || 
         name.toLowerCase().includes('workstation') || 
         name.toLowerCase().includes('bench'))) {
      hasWorkstation = true;
    }
    
    // Check for office (in Individual category)
    if (category === 'individual' && 
        (subcategory.includes('office') || 
         name.toLowerCase().includes('office'))) {
      hasOffice = true;
    }
    
    // Check for meeting room (in Collaboration category)
    if (category === 'collaboration' && 
        (subcategory.includes('meeting') || 
         name.toLowerCase().includes('meeting'))) {
      hasMeetingRoom = true;
      if (onByDefault) atLeastOneCollabOnByDefault = true;
    }
    
    // Check for open collaboration (in Collaboration category)
    if (category === 'collaboration' && 
        (subcategory.includes('open') || 
         name.toLowerCase().includes('open'))) {
      hasOpenCollab = true;
      if (onByDefault) atLeastOneCollabOnByDefault = true;
    }
    
    // Validate name and highlight if invalid
    if (!name) {
      allNamesValid = false;
      nameInput.classList.add('field-invalid');
    }
    
    // Validate category and highlight if invalid
    if (!category) {
      allCategoriesValid = false;
      categoryInput.classList.add('field-invalid');
    }
    
    // Validate size and highlight if invalid
    let sizeValid = true;
    if (fixedRadio.checked) {
      if (!fixedSize || parseFloat(fixedSize) <= 0) {
        sizeValid = false;
        fixedSizeInput.classList.add('field-invalid');
      }
    } else {
      // Variable size validation
      if (!varX || parseFloat(varX) <= 0) {
        sizeValid = false;
        varXInput.classList.add('field-invalid');
      }
      if (!varY || parseFloat(varY) <= 0) {
        sizeValid = false;
        varYInput.classList.add('field-invalid');
      }
      if (!varUnit) {
        sizeValid = false;
        varUnitSelect.classList.add('field-invalid');
      }
    }
    if (!sizeValid) allSizesValid = false;

    // Validate seats for Individual and Collaboration spaces
    if (category === 'individual' || category === 'collaboration') {
      const seatsInput = row.querySelector(`input[name="spaces[${index}][seats]"]`);
      const seatsValue = seatsInput.value.trim();
      
      if (!seatsValue || parseInt(seatsValue) < 1) {
        allSeatsValid = false;
        seatsInput.classList.add('field-invalid');
      }
    }
    
    // Validate allocation info - either allocation ratio OR composition % OR both
    // Skip this validation for Individual category spaces
    if (category !== 'individual') {
      const hasAllocationRatio = !!allocX && parseFloat(allocX) > 0 && 
                                 !!allocY && parseFloat(allocY) > 0 && 
                                 !!allocUnit;
      
      const hasComposition = !!composition && parseFloat(composition) > 0;
      
      if (!hasAllocationRatio && !hasComposition) {
        allAllocationsValid = false;
        
        // Highlight invalid fields
        if (!allocX || parseFloat(allocX) <= 0) allocXInput.classList.add('field-invalid');
        if (!allocY || parseFloat(allocY) <= 0) allocYInput.classList.add('field-invalid');
        if (!allocUnit) allocUnitSelect.classList.add('field-invalid');
        if (!composition || parseFloat(composition) <= 0) compositionInput.classList.add('field-invalid');
      }
    }
  });
  
  // Update validation UI
  updateValidationStatus('check-workstation', hasWorkstation);
  updateValidationStatus('check-office', hasOffice);
  updateValidationStatus('check-meeting-room', hasMeetingRoom);
  updateValidationStatus('check-open-collab', hasOpenCollab);
  updateValidationStatus('check-names', allNamesValid);
  updateValidationStatus('check-categories', allCategoriesValid);
  updateValidationStatus('check-sizes', allSizesValid);
  updateValidationStatus('check-allocations', allAllocationsValid);
  updateValidationStatus('check-seats', allSeatsValid);
  
  // Enable/disable submit button based on validation results
  
  const isValid = hasWorkstation && hasOffice && hasMeetingRoom && hasOpenCollab && 
                  allNamesValid && allCategoriesValid && allSizesValid && allSeatsValid && 
                  allAllocationsValid;

  console.log('Validation result:', isValid);
  
  validateFormSubmit();
  
  return isValid;
}

// Helper function to update validation status UI
function updateValidationStatus(checkId, isValid) {
  const checkItem = document.getElementById(checkId);
  if (!checkItem) return;
  
  const icon = checkItem.querySelector('.validation-icon i');
  if (isValid) {
    icon.className = 'bi bi-check-circle-fill text-success';
    checkItem.classList.remove('list-group-item-danger');
    checkItem.classList.add('list-group-item-success');
  } else {
    icon.className = 'bi bi-x-circle-fill text-danger';
    checkItem.classList.remove('list-group-item-success');
    checkItem.classList.add('list-group-item-danger');
  }
}

// Function to check and add default spaces if needed (workstation and office)
function ensureRequiredSpaces(spaces, unitType) {
  let hasWorkstation = false;
  let hasOffice = false;
  
  // Check if we already have workstation and office
  spaces.forEach(space => {
    const category = space.category?.toLowerCase() || '';
    const subcategory = space.subcategory?.toLowerCase() || '';
    const name = space.name?.toLowerCase() || '';
    
    if (category === 'individual' && 
        (subcategory.includes('workstation') || 
         name.includes('workstation') || 
         name.includes('bench'))) {
      hasWorkstation = true;
    }
    
    if (category === 'individual' && 
        (subcategory.includes('office') || 
         name.includes('office'))) {
      hasOffice = true;
    }
  });
  
  // Add default workstation if needed
  if (!hasWorkstation) {
    const defaultWorkstation = {
      name: unitType === 'SF' ? '6 x 6 Workstation' : '1.2 x .6 Workstation',
      category: 'Individual',
      subcategory: 'Workstation',
      openEnclosed: 'Open',
      onByDefault: true,
      isPlaceholder: true, // Mark as placeholder
      composition: 0,
      seats: 1,
      size: {
        fixed: true,
        size: unitType === 'SF' ? 36 : 0.72,
        dimensionL: unitType === 'SF' ? 6 : 1.2,
        dimensionW: unitType === 'SF' ? 6 : 0.6,
        unitOfMeasurement: unitType === 'SF' ? 'Square Feet' : 'Square Meters'
      },
      primaryAllocation: {
        x: 1,
        y: 1,
        allocationUnit: 'individual seats',
        round: 'Nearest'
      }
    };
    spaces.push(defaultWorkstation);
  }
  
  // Add default office if needed
  if (!hasOffice) {
    const defaultOffice = {
      name: unitType === 'SF' ? '10 x 12 Office' : '3 x 3.6 Office',
      category: 'Individual',
      subcategory: 'Office',
      openEnclosed: 'Enclosed',
      onByDefault: true,
      isPlaceholder: true, // Mark as placeholder
      composition: 0,
      seats: 1,
      size: {
        fixed: true,
        size: unitType === 'SF' ? 120 : 10.8,
        dimensionL: unitType === 'SF' ? 10 : 3,
        dimensionW: unitType === 'SF' ? 12 : 3.6,
        unitOfMeasurement: unitType === 'SF' ? 'Square Feet' : 'Square Meters'
      },
      primaryAllocation: {
        x: 1,
        y: 1,
        allocationUnit: 'individual seats',
        round: 'Nearest'
      }
    };
    spaces.push(defaultOffice);
  }
  
  // Check for meeting room and open collaboration space
  let hasMeetingRoom = false;
  let hasOpenCollab = false;
  
  spaces.forEach(space => {
    const category = space.category?.toLowerCase() || '';
    const subcategory = space.subcategory?.toLowerCase() || '';
    const name = space.name?.toLowerCase() || '';
    
    if (category === 'collaboration' && 
        (subcategory.includes('meeting') || 
         name.includes('meeting'))) {
      hasMeetingRoom = true;
    }
    
    if (category === 'collaboration' && 
        (subcategory.includes('open') || 
         name.includes('open'))) {
      hasOpenCollab = true;
    }
  });
  
  // Add default meeting room if needed
  if (!hasMeetingRoom) {
    const defaultMeetingRoom = {
      name: unitType === 'SF' ? '12 x 12 Meeting Room' : '3.65 x 3.65 Meeting Room',
      category: 'Collaboration',
      subcategory: 'Meeting Room',
      openEnclosed: 'Enclosed',
      onByDefault: true,
      isPlaceholder: true, // Mark as placeholder
      composition: 0,
      seats: 4,
      size: {
        fixed: true,
        size: unitType === 'SF' ? 144 : 13.4,
        dimensionL: unitType === 'SF' ? 12 : 3.65,
        dimensionW: unitType === 'SF' ? 12 : 3.65,
        unitOfMeasurement: unitType === 'SF' ? 'Square Feet' : 'Square Meters'
      },
      primaryAllocation: {
        x: 1,
        y: 25,
        allocationUnit: 'headcount',
        round: 'Nearest'
      }
    };
    spaces.push(defaultMeetingRoom);
  }
  
  // Add default open collaboration space if needed
  if (!hasOpenCollab) {
    const defaultOpenCollab = {
      name: unitType === 'SF' ? '10 x 10 Open Collab' : '3 x 3.1 Open Collab',
      category: 'Collaboration',
      subcategory: 'Open Collaboration',
      openEnclosed: 'Open',
      onByDefault: true,
      isPlaceholder: true, // Mark as placeholder
      composition: 0,
      seats: 4,
      size: {
        fixed: true,
        size: unitType === 'SF' ? 100 : 9.3,
        dimensionL: unitType === 'SF' ? 10 : 3,
        dimensionW: unitType === 'SF' ? 10 : 3.1,
        unitOfMeasurement: unitType === 'SF' ? 'Square Feet' : 'Square Meters'
      },
      primaryAllocation: {
        x: 1,
        y: 30,
        allocationUnit: 'headcount',
        round: 'Nearest'
      }
    };
    spaces.push(defaultOpenCollab);
  }
  
  return spaces;
}

// Add event listeners to input fields
function attachValidationListeners() {
  const spacesContainer = document.getElementById('spacesContainer');
  
  // Use event delegation to handle all input changes
  spacesContainer.addEventListener('input', function(event) {
    const target = event.target;
    
    // If category changes, apply appropriate constraints
    if (target.name && target.name.includes('[category]')) {
      const rowIndex = target.name.match(/\[(\d+)\]/)[1];
      const row = target.closest('tr');
      handleSpaceConstraints(row, rowIndex);
    }
    
    // If subcategory or name changes, suggest a category only if category is empty
    if ((target.name && target.name.includes('[subcategory]')) || 
        (target.name && target.name.includes('[name]'))) {
      const rowIndex = target.name.match(/\[(\d+)\]/)[1];
      const row = target.closest('tr');
      const categoryInput = row.querySelector(`input[name="spaces[${rowIndex}][category]"]`);
      const nameInput = row.querySelector(`input[name="spaces[${rowIndex}][name]"]`);
      const subcategoryInput = row.querySelector(`input[name="spaces[${rowIndex}][subcategory]"]`);
      
      // Only suggest category if the category field is empty
      if (categoryInput.value.trim() === '') {
        const suggestedCategory = suggestCategory(nameInput.value, subcategoryInput.value);
        if (suggestedCategory) {
          categoryInput.value = suggestedCategory;
          handleSpaceConstraints(row, rowIndex);
        }
      }
    }
    
    // For any input change, validate all spaces
    validateSpaces();
  });
  
  // Also handle change events for dropdowns and checkboxes
  spacesContainer.addEventListener('change', function(event) {
    const target = event.target;
    
    // If fixed/variable radio changes, update disabled state of variable fields
    if (target.name && target.name.includes('[size][fixed]')) {
      const rowIndex = target.name.match(/\[(\d+)\]/)[1];
      const row = target.closest('tr');
      const isFixed = row.querySelector(`#fixed-${rowIndex}`).checked;
      
      // Only update if the category isn't Individual or Collaboration
      const categoryInput = row.querySelector(`input[name="spaces[${rowIndex}][category]"]`);
      const category = categoryInput.value.trim().toLowerCase();
      
      if (category !== 'individual' && category !== 'collaboration') {
        const variableInputs = row.querySelectorAll('.variable-size-input');
        variableInputs.forEach(input => {
          input.disabled = isFixed;
        });
      }
    }
    
    // Validate all spaces
    validateSpaces();
  });
}

// Remove the invalid class when user starts typing in a field
function attachInvalidRemoval() {
  const spacesContainer = document.getElementById('spacesContainer');
  
  spacesContainer.addEventListener('focus', function(event) {
    const target = event.target;
    if (target.classList.contains('field-invalid')) {
      target.addEventListener('input', function onInput() {
        target.classList.remove('field-invalid');
        target.removeEventListener('input', onInput);
      });
    }
  }, true); // Use capturing
}

// Modify the existing renderSpacesTable function to include validation
// Modify the existing renderSpacesTable function to include validation and apply constraints immediately
function modifyRenderSpacesTable() {
  // Store original function
  const originalRenderSpacesTable = window.renderSpacesTable;
  
  // Override with new function that adds validation
  window.renderSpacesTable = function(validSpaces, partialSpaces) {
    // Get current unit type
    const unitType = document.getElementById('unitofMeasurementSF').checked ? 'SF' : 'SqM';
    
    // Combine spaces
    let allSpaces = [
      ...validSpaces.map(space => ({ ...space, isPartial: false })),
      ...partialSpaces.map(space => ({ ...space, isPartial: true }))
    ];
    
    // Ensure required spaces exist
    allSpaces = ensureRequiredSpaces(allSpaces, unitType);
    
    // Call original function with updated spaces
    originalRenderSpacesTable(
      allSpaces.filter(space => !space.isPartial), 
      allSpaces.filter(space => space.isPartial)
    );
    
    // Add validation display if it doesn't exist
    if (!document.getElementById('validationContainer')) {
      addValidationDisplay();
    }
    
    // NEW CODE: Apply constraints to each row immediately after rendering
    allSpaces.forEach((space, index) => {
      const row = document.querySelector(`#spacesContainer table tbody tr:nth-child(${index + 1})`);
      if (row) {
        handleSpaceConstraints(row, index);
      }
    });
    
    // Attach validation listeners
    attachValidationListeners();
    
    // Attach invalid field removal listeners
    attachInvalidRemoval();
    
    // Run initial validation
    validateSpaces();
    
    // Highlight placeholder rows
    allSpaces.forEach((space, index) => {
      if (space.isPlaceholder) {
        const row = document.querySelector(`#spacesContainer table tbody tr:nth-child(${index + 1})`);
        if (row) {
          row.classList.add('table-info');
          
          // Add a badge to indicate this is a placeholder
          const nameCell = row.querySelector('td:first-child');
          const badge = document.createElement('span');
          badge.className = 'badge bg-info ms-2';
          badge.textContent = 'Auto-added';
          nameCell.appendChild(badge);
        }
      }
    });
  };
}

// Initialize everything when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
  // Modify the renderSpacesTable function
  modifyRenderSpacesTable();
  
  // Add unit type change listener to re-validate when unit changes
  document.getElementById('unitofMeasurementSF').addEventListener('change', function() {
    const spacesContainer = document.getElementById('spacesContainer');
    if (spacesContainer.querySelector('table')) {
      validateSpaces();
    }
  });
  
  document.getElementById('unitofMeasurementSqM').addEventListener('change', function() {
    const spacesContainer = document.getElementById('spacesContainer');
    if (spacesContainer.querySelector('table')) {
      validateSpaces();
    }
  });
  
  // Add validation for the preset name field
  const presetNameInput = document.getElementById('presetName');
  if (presetNameInput) {
    presetNameInput.addEventListener('input', function() {
      if (document.getElementById('validationContainer')) {
        validateSpaces();
      }
      
      // Check if the field is valid
      if (this.value.trim() === '') {
        this.classList.add('field-invalid');
      } else {
        this.classList.remove('field-invalid');
      }
      
      // Validate the form instead of directly enabling/disabling button
      validateFormSubmit();
    });
    
    // Initial check
    if (presetNameInput.value.trim() === '') {
      submitButton.disabled = true;
      presetNameInput.classList.add('field-invalid');
    }
  }
});

// Setting up the form for submission
// Add this function to enhance the form submission
function enhanceFormSubmission() {
  console.log("Enhancing form for submission...");
  
  // Get the form
  const form = document.getElementById('newPresetForm');
  
  // Add hidden field for spaceLibraryOption
  const optionField = document.createElement('input');
  optionField.type = 'hidden';
  optionField.name = 'spaceLibraryOption';
  optionField.value = 'copy'; // Default to copy
  form.appendChild(optionField);
  
  // Update option field when radio buttons change
  document.getElementById('copySpaceLibrary').addEventListener('change', function() {
      if (this.checked) optionField.value = 'copy';
  });
  
  const uploadSpaceLibraryEl = document.getElementById('uploadSpaceLibrary');
  if (uploadSpaceLibraryEl) {
    uploadSpaceLibraryEl.addEventListener('change', function() {
        if (this.checked) optionField.value = 'upload';
    });
  }
  
  // Modify form submission
  form.addEventListener('submit', function(event) {
      // Update option value
      optionField.value = document.getElementById('copySpaceLibrary').checked ? 'copy' : 'upload';
      console.log(`Form submitting with option: ${optionField.value}`);
      
      // Handle upload option
      if (optionField.value === 'upload') {
          // Check if spaces table exists
          if (!document.querySelector('#spacesContainer table')) {
              event.preventDefault();
              showAlert('Please upload and process an Excel file first.', 'danger');
              return;
          }
          
          // Create hidden field for spaces if it doesn't exist
      //     let spacesInput = document.querySelector('input[name="spaces"]');
      //     if (!spacesInput) {
      //         spacesInput = document.createElement('input');
      //         spacesInput.type = 'hidden';
      //         spacesInput.name = 'spaces';
      //         form.appendChild(spacesInput);
      //     }
          
      //     // Try to get spaces from originalSpaces hidden field first
      //     const originalSpacesInput = document.querySelector('input[name="originalSpaces"]');
      //     if (originalSpacesInput && originalSpacesInput.value) {
      //         spacesInput.value = originalSpacesInput.value;
      //         console.log("Using spaces data from originalSpaces field");
      //     } else {
      //         // Fall back to collecting spaces from the table
      //         const spaces = collectSpacesFromTable();
      //         spacesInput.value = JSON.stringify(spaces);
      //         console.log(`Collected ${spaces.length} spaces from table`);
      //     }
      }
  });
  
  // Helper function to collect spaces from table
  function collectSpacesFromTable() {
      const spaces = [];
      const rows = document.querySelectorAll('#spacesContainer table tbody tr');
      
      rows.forEach((row, index) => {
          const space = {
              name: row.querySelector(`input[name="spaces[${index}][name]"]`).value,
              category: row.querySelector(`input[name="spaces[${index}][category]"]`).value,
              subcategory: row.querySelector(`input[name="spaces[${index}][subcategory]"]`).value,
              openEnclosed: row.querySelector(`select[name="spaces[${index}][openEnclosed]"]`).value,
              onByDefault: row.querySelector(`#onByDefault-${index}`).checked,
              size: {
                  fixed: row.querySelector(`#fixed-${index}`).checked,
                  size: row.querySelector(`input[name="spaces[${index}][size][size]"]`).value || "",
                  min: row.querySelector(`input[name="spaces[${index}][size][min]"]`).value || "",
                  max: row.querySelector(`input[name="spaces[${index}][size][max]"]`).value || "",
                  variableSize: {
                      x: row.querySelector(`input[name="spaces[${index}][size][variableSize][x]"]`).value || "",
                      y: row.querySelector(`input[name="spaces[${index}][size][variableSize][y]"]`).value || "",
                      allocationUnit: row.querySelector(`select[name="spaces[${index}][size][variableSize][allocationUnit]"]`).value || ""
                  }
              },
              primaryAllocation: {
                  x: row.querySelector(`input[name="spaces[${index}][primaryAllocation][x]"]`).value || "",
                  y: row.querySelector(`input[name="spaces[${index}][primaryAllocation][y]"]`).value || "",
                  allocationUnit: row.querySelector(`select[name="spaces[${index}][primaryAllocation][allocationUnit]"]`).value || "",
                  round: row.querySelector(`select[name="spaces[${index}][primaryAllocation][round]"]`).value || ""
              },
              composition: row.querySelector(`input[name="spaces[${index}][composition]"]`).value || "0"
          };
          
          spaces.push(space);
      });
      
      return spaces;
  }
}

// Add this function to prepare the form before submission
function prepareFormForSubmission() {
  document.getElementById('newPresetForm').addEventListener('submit', function(event) {
    // Find all spaces with disabled radio buttons for fixed/variable
    document.querySelectorAll('#spacesContainer table tbody tr').forEach((row, index) => {
      const fixedInput = row.querySelector(`#fixed-${index}`);
      const categoryInput = row.querySelector(`input[name="spaces[${index}][category]"]`);
      
      // If the fixed input is disabled (for Individual or Collaboration spaces)
      if (fixedInput && fixedInput.disabled) {
        // Create a hidden input to ensure the fixed value is submitted
        const hiddenFixedInput = document.createElement('input');
        hiddenFixedInput.type = 'hidden';
        hiddenFixedInput.name = `spaces[${index}][size][fixed]`;
        hiddenFixedInput.value = fixedInput.checked ? 'true' : 'false';
        
        // Append to the form
        this.appendChild(hiddenFixedInput);
      }
    });
  });
}

// Call this function when the DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
  // Make sure this is called after all the other DOM setup
  enhanceFormSubmission();
  prepareFormForSubmission();
});