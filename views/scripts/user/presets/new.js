console.log("So we meet at last")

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
        
            // Fetch the scenario data when a preset is selected
            // try {
            //     const response = await fetch(`/user/assumptions/presets/${this.value}/retrieve`);
            //     const result = await response.json();
                
            //     if (result.success) {
            //         const scenarioData = result.data;

            //         console.log('Scenario Data:', scenarioData);
                    
            //         // Populate form fields with scenario data
            //         document.getElementById('presetName').value = '';  // Keep this empty for new preset
                    
            //         // Set currency symbol if available
            //         if (scenarioData.financials && scenarioData.financials.currencySymbol) {
            //             document.getElementById('currencySymbol').value = scenarioData.financials.currencySymbol || '$';
            //         }
                                
            //         // Enable submit button once data is loaded
            //         document.querySelector('button[type="submit"]').disabled = false;
            //     } else {
            //         // Show error in alert
            //         showAlert('Error loading preset data. Please try again.', 'danger');
            //     }
            // } catch (error) {
            //     console.error('Error fetching preset data:', error);
            //     showAlert('Failed to load preset data. Please try again.', 'danger');
            // }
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
    const spaceLibrarySection = document.getElementById('spaceLibrarySection');
    const copySpaceLibraryRadio = document.getElementById('copySpaceLibrary');
    const uploadSpaceLibraryRadio = document.getElementById('uploadSpaceLibrary');
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('spaceLibraryFile');
    const submitButton = document.querySelector('button[type="submit"]');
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
        
        // Enable submit button
        submitButton.disabled = false;
      } else {
        // Hide elements with hideUntilPresetSelected class if "Select" is chosen
        document.querySelectorAll('.hideUntilPresetSelected').forEach(el => {
          el.classList.add('d-none');
        });
        
        // Disable submit button
        submitButton.disabled = true;
      }
    });
    
    // Handle option card selection and visual states
    function updateCardStates() {
      if (copySpaceLibraryRadio.checked) {
        uploadArea.classList.add('d-none');
        uploadCardContent.classList.remove('d-none');
        uploadBtnContainer.classList.remove('d-none');
        
        // Update button text to "Selected" when the option is checked
        document.querySelector('[data-target="copySpaceLibrary"]').textContent = "Selected";
        document.querySelector('[data-target="uploadSpaceLibrary"]').textContent = "Select";
      } else {
        uploadArea.classList.remove('d-none');
        uploadCardContent.classList.add('d-none');
        uploadBtnContainer.classList.add('d-none');
        
        // Update button text to "Selected" when the option is checked
        document.querySelector('[data-target="copySpaceLibrary"]').textContent = "Select";
        document.querySelector('[data-target="uploadSpaceLibrary"]').textContent = "Selected";
      }
    }
    
    // Toggle visibility of upload area based on radio selection
    if (copySpaceLibraryRadio && uploadSpaceLibraryRadio) {
      copySpaceLibraryRadio.addEventListener('change', updateCardStates);
      uploadSpaceLibraryRadio.addEventListener('change', updateCardStates);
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
    
    // Handle file selection display
    if (fileInput) {
      fileInput.addEventListener('change', function() {
        if (this.files.length > 0) {
          const fileName = this.files[0].name;
          selectedFileDisplay.textContent = fileName;
          selectedFileDisplay.classList.remove('d-none');
          
          // Add visual indicator that file is selected
          uploadArea.classList.add('border-success');
          uploadArea.classList.remove('border-dashed');
        } else {
          selectedFileDisplay.classList.add('d-none');
          uploadArea.classList.remove('border-success');
          uploadArea.classList.add('border-dashed');
        }
      });
    }
    
    // Set up drag and drop functionality
    if (uploadArea) {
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
      
      // Handle the actual drop
      uploadArea.addEventListener('drop', function(e) {
        const dt = e.dataTransfer;
        const files = dt.files;
        
        if (files.length > 0) {
          // Check if the file is an Excel file
          const file = files[0];
          const fileName = file.name.toLowerCase();
          
          if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
            fileInput.files = files;
            // Trigger the change event
            const event = new Event('change');
            fileInput.dispatchEvent(event);
          } else {
            showAlert('Please upload an Excel file (.xlsx or .xls)', 'danger');
          }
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
    
    // Function to show alerts
    function showAlert(message, alertType) {
      const alertPlaceholder = document.getElementById('alertPlaceholder');
      const wrapper = document.createElement('div');
      wrapper.innerHTML = `
        <div class="alert alert-${alertType} alert-dismissible fade show" role="alert">
          ${message}
          <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
        </div>
      `;
      alertPlaceholder.appendChild(wrapper);
      
      // Auto-dismiss after 3 seconds
      setTimeout(() => {
        const alert = wrapper.querySelector('.alert');
        if (alert) {
          const bsAlert = bootstrap.Alert.getOrCreateInstance(alert);
          bsAlert.close();
        }
      }, 3000);
    }
    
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