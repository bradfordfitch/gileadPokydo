document.addEventListener('DOMContentLoaded', function() {
    let enumValueIndex = 0;
    const enumSection = document.getElementById('enumSection');
    const booleanSection = document.getElementById('booleanSection');
    const enumValuesContainer = document.getElementById('enumValuesContainer');
    const addEnumValueButton = document.getElementById('addEnumValue');
    const dataTypeSelect = document.getElementById('dataType');

    // Initialize index based on existing enum values
    const existingEnumRows = enumValuesContainer.querySelectorAll('.enum-value-row');
    if (existingEnumRows.length > 0) {
        enumValueIndex = existingEnumRows.length;
    }

    // Handle data type change to show/hide enum and boolean sections
    dataTypeSelect.addEventListener('change', function() {
        // Handle enum section
        if (this.value === 'enum') {
            enumSection.style.display = 'block';
            // Enable required validation for enum inputs
            const enumInputs = enumValuesContainer.querySelectorAll('input[name*="enumValues"]');
            enumInputs.forEach(input => {
                input.required = true;
            });

            // If no enum values exist, add one
            if (enumValuesContainer.querySelectorAll('.enum-value-row').length === 0) {
                const newRow = createEnumValueRow(0);
                enumValuesContainer.appendChild(newRow);
                enumValueIndex = 1;
                updateRemoveButtons();
            }
        } else {
            enumSection.style.display = 'none';
            // Disable required validation for enum inputs when hidden
            const enumInputs = enumValuesContainer.querySelectorAll('input[name*="enumValues"]');
            enumInputs.forEach(input => {
                input.required = false;
            });
        }

        // Handle boolean section
        if (this.value === 'boolean') {
            booleanSection.style.display = 'block';
        } else {
            booleanSection.style.display = 'none';
        }
    });
    
    // Initialize the enum section state on page load
    const initialDataType = dataTypeSelect.value;
    if (initialDataType !== 'enum') {
        const enumInputs = enumValuesContainer.querySelectorAll('input[name*="enumValues"]');
        enumInputs.forEach(input => {
            input.required = false;
        });
    }
    
    // Add new enum value row
    addEnumValueButton.addEventListener('click', function() {
        const newRow = createEnumValueRow(enumValueIndex);
        enumValuesContainer.appendChild(newRow);
        enumValueIndex++;
        updateRemoveButtons();
        
        // Focus on the new input
        const newInput = newRow.querySelector('input');
        newInput.focus();
    });
    
    // Handle remove button clicks (using event delegation)
    enumValuesContainer.addEventListener('click', function(e) {
        if (e.target.classList.contains('remove-enum-value') || 
            e.target.parentElement.classList.contains('remove-enum-value')) {
            const row = e.target.closest('.enum-value-row');
            if (row) {
                row.remove();
                reindexEnumValues();
                updateRemoveButtons();
            }
        }
    });
    
    // Create a new enum value row
    function createEnumValueRow(index) {
        const div = document.createElement('div');
        div.className = 'enum-value-row mb-2';
        div.setAttribute('data-index', index);
        
        div.innerHTML = `
            <div class="input-group">
                <input type="text" class="form-control" 
                       name="enumValues[${index}]" 
                       placeholder="Enter enum value" required>
                <button type="button" class="btn btn-outline-danger remove-enum-value">
                    <i class="bi bi-dash-circle"></i>
                </button>
            </div>
        `;
        
        return div;
    }
    
    // Reindex all enum value rows after removal
    function reindexEnumValues() {
        const rows = enumValuesContainer.querySelectorAll('.enum-value-row');
        rows.forEach((row, index) => {
            row.setAttribute('data-index', index);
            
            // Update input name
            const input = row.querySelector('input');
            input.name = `enumValues[${index}]`;
        });
        
        // Update the global index
        enumValueIndex = rows.length;
    }
    
    // Update visibility of remove buttons
    function updateRemoveButtons() {
        const rows = enumValuesContainer.querySelectorAll('.enum-value-row');
        const removeButtons = enumValuesContainer.querySelectorAll('.remove-enum-value');
        
        // Show/hide remove buttons based on number of rows
        removeButtons.forEach(button => {
            if (rows.length === 1) {
                button.style.display = 'none';
            } else {
                button.style.display = 'inline-block';
            }
        });
    }
    
    // Initialize remove button visibility
    updateRemoveButtons();
    
    // Form validation to ensure enum values are provided when dataType is enum
    const form = document.querySelector('form');
    form.addEventListener('submit', function(e) {
        const dataType = dataTypeSelect.value;
        
        if (dataType === 'enum') {
            const enumInputs = enumValuesContainer.querySelectorAll('input[name*="enumValues"]');
            let hasValidEnum = false;
            
            enumInputs.forEach(input => {
                if (input.value && input.value.trim() !== '') {
                    hasValidEnum = true;
                }
            });
            
            if (!hasValidEnum) {
                e.preventDefault();
                alert('Please provide at least one enum value when data type is "enum".');
                return false;
            }
        }
    });
});