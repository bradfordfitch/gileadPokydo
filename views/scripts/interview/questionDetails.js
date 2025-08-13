document.addEventListener('DOMContentLoaded', function() {
    let dataPointIndex = 0;
    let groupIndex = 0;
    
    const dataPointContainer = document.getElementById('dataPointsContainer');
    const displayLogicGroupsContainer = document.getElementById('displayLogicGroups');
    const addDataPointButton = document.getElementById('addDataPoint');
    const addGroupButton = document.getElementById('addGroup');
    const clearDisplayLogicButton = document.getElementById('clearDisplayLogic');
    
    // Initialize indices based on existing items
    const existingDataPointRows = dataPointContainer.querySelectorAll('.data-point-row');
    const existingLogicGroups = displayLogicGroupsContainer.querySelectorAll('.logic-group');
    
    if (existingDataPointRows.length > 0) {
        dataPointIndex = existingDataPointRows.length;
    }
    
    if (existingLogicGroups.length > 0) {
        groupIndex = existingLogicGroups.length;
    }
    
    // Get all available data points for dropdown options
    let cachedDataPointOptions = '';
    
    // Cache the options on page load
    const firstDataPointSelect = document.querySelector('select[name*="dataPoints"][name*="[dataPoint]"]');
    if (firstDataPointSelect) {
        cachedDataPointOptions = firstDataPointSelect.innerHTML;
    }
    
    // DATA POINTS FUNCTIONALITY
    // Add new data point row
    addDataPointButton.addEventListener('click', function() {
        const newRow = createDataPointRow(dataPointIndex);
        dataPointContainer.appendChild(newRow);
        dataPointIndex++;
        updateDataPointRemoveButtons();
    });
    
    // Handle data point remove button clicks (using event delegation)
    dataPointContainer.addEventListener('click', function(e) {
        if (e.target.classList.contains('remove-data-point') || 
            e.target.parentElement.classList.contains('remove-data-point')) {
            const row = e.target.closest('.data-point-row');
            if (row) {
                row.remove();
                reindexDataPoints();
                updateDataPointRemoveButtons();
            }
        }
    });
    
    // DISPLAY LOGIC GROUPS FUNCTIONALITY
    // Add new logic group
    addGroupButton.addEventListener('click', function() {
        const newGroup = createLogicGroup(groupIndex);
        displayLogicGroupsContainer.appendChild(newGroup);
        groupIndex++;
        updateRemoveGroupButtons();
    });
    
    // Clear all display logic
    clearDisplayLogicButton.addEventListener('click', function() {
        if (confirm('Are you sure you want to remove all display logic? This action cannot be undone.')) {
            // Remove all groups
            const groups = displayLogicGroupsContainer.querySelectorAll('.logic-group');
            groups.forEach(group => group.remove());
            
            // Create one empty group
            const defaultGroup = createLogicGroup(0);
            displayLogicGroupsContainer.appendChild(defaultGroup);
            groupIndex = 1;
            updateRemoveGroupButtons();
        }
    });
    
    // Handle group and condition button clicks (using event delegation)
    displayLogicGroupsContainer.addEventListener('click', function(e) {
        // Remove group
        if (e.target.classList.contains('remove-group') || e.target.closest('.remove-group')) {
            const group = e.target.closest('.logic-group');
            if (group) {
                group.remove();
                reindexGroups();
                updateRemoveGroupButtons();
            }
        }
        
        // Add condition to group
        if (e.target.classList.contains('add-condition') || e.target.closest('.add-condition')) {
            const group = e.target.closest('.logic-group');
            const currentGroupIndex = parseInt(group.dataset.groupIndex);
            const conditionsContainer = group.querySelector('.conditions-container');
            const conditionIndex = conditionsContainer.children.length;
            
            const newCondition = createConditionRow(currentGroupIndex, conditionIndex);
            conditionsContainer.appendChild(newCondition);
            updateRemoveConditionButtons(group);
        }
        
        // Remove condition
        if (e.target.classList.contains('remove-condition') || e.target.closest('.remove-condition')) {
            const condition = e.target.closest('.condition-row');
            const group = e.target.closest('.logic-group');
            if (condition) {
                condition.remove();
                reindexConditionsInGroup(group);
                updateRemoveConditionButtons(group);
            }
        }
    });
    
    // Create a new data point row
    function createDataPointRow(index) {
        const div = document.createElement('div');
        div.className = 'data-point-row border rounded p-2 mb-2';
        div.setAttribute('data-index', index);
        
        div.innerHTML = `
            <div class="row g-2 align-items-center">
                <div class="col-md-2">
                    <div class="form-check">
                        <input class="form-check-input" type="checkbox" 
                               name="dataPoints[${index}][isRequired]" 
                               id="isRequired_${index}" 
                               value="true">
                        <label class="form-check-label" for="isRequired_${index}">
                            Required
                        </label>
                    </div>
                </div>
                <div class="col-md-8">
                    <select class="form-select" name="dataPoints[${index}][dataPoint]" required>
                        ${getDataPointOptions()}
                    </select>
                </div>
                <div class="col-md-2">
                    <button type="button" class="btn btn-danger btn-sm remove-data-point">
                        <i class="bi bi-dash-circle"></i>
                    </button>
                </div>
            </div>
        `;
        
        return div;
    }
    
    // Create a new logic group
    function createLogicGroup(index) {
        const div = document.createElement('div');
        div.className = 'logic-group border rounded p-3 mb-3';
        div.setAttribute('data-group-index', index);
        
        div.innerHTML = `
            <div class="d-flex justify-content-between align-items-center mb-2">
                <h6 class="mb-0">Logic Group ${index + 1}</h6>
                <button type="button" class="btn btn-sm btn-outline-danger remove-group">
                    <i class="bi bi-trash"></i> Remove Group
                </button>
            </div>
            <div class="mb-2">
                <label class="form-label">Within Group Logic</label>
                <select class="form-select group-operator" name="displayLogic[groups][${index}][operator]">
                    <option value="and" selected>AND (all conditions must be true)</option>
                    <option value="or">OR (any condition can be true)</option>
                </select>
            </div>
            <div class="conditions-container">
                ${createConditionRowHTML(index, 0)}
            </div>
            <button type="button" class="btn btn-sm btn-outline-primary add-condition">
                <i class="bi bi-plus"></i> Add Condition
            </button>
        `;
        
        return div;
    }
    
    // Create condition row (returns DOM element)
    function createConditionRow(groupIndex, conditionIndex) {
        const div = document.createElement('div');
        div.className = 'condition-row border-start border-3 border-primary ps-3 mb-2';
        div.setAttribute('data-condition-index', conditionIndex);
        div.innerHTML = createConditionRowHTML(groupIndex, conditionIndex);
        return div;
    }
    
    // Create condition row HTML (returns HTML string)
    function createConditionRowHTML(groupIndex, conditionIndex) {
        return `
            <div class="row g-2 align-items-center">
                <div class="col-md-4">
                    <label class="form-label small">Data Point</label>
                    <select class="form-select form-select-sm" name="displayLogic[groups][${groupIndex}][conditions][${conditionIndex}][dataPoint]">
                        ${getDataPointOptionsForDisplayLogic()}
                    </select>
                </div>
                <div class="col-md-3">
                    <label class="form-label small">Condition</label>
                    <select class="form-select form-select-sm" name="displayLogic[groups][${groupIndex}][conditions][${conditionIndex}][conditionType]">
                        <option value="equals">Equals</option>
                        <option value="doesNotEqual">Does Not Equal</option>
                        <option value="greaterThan">Greater Than</option>
                        <option value="lessThan">Less Than</option>
                        <option value="contains">Contains</option>
                        <option value="missing">Missing/Empty</option>
                    </select>
                </div>
                <div class="col-md-4">
                    <label class="form-label small">Value</label>
                    <input type="text" class="form-control form-control-sm" 
                        name="displayLogic[groups][${groupIndex}][conditions][${conditionIndex}][conditionValue]" 
                        placeholder="Value to compare against">
                </div>
                <div class="col-md-1">
                    <button type="button" class="btn btn-sm btn-outline-danger remove-condition">
                        <i class="bi bi-x"></i>
                    </button>
                </div>
            </div>
        `;
    }
    
    // Get data point options HTML for regular data points
    function getDataPointOptions() {
        if (cachedDataPointOptions) {
            return cachedDataPointOptions;
        }
        
        const firstSelect = document.querySelector('select[name*="dataPoints"]');
        if (firstSelect) {
            cachedDataPointOptions = firstSelect.innerHTML;
            return cachedDataPointOptions;
        }
        return '<option value="">-- Select Data Point --</option>';
    }
    
    // Get data point options HTML for display logic
    function getDataPointOptionsForDisplayLogic() {
        // Use the same cached options
        return getDataPointOptions();
    }
    
    // Reindex all data point rows after removal
    function reindexDataPoints() {
        const rows = dataPointContainer.querySelectorAll('.data-point-row');
        rows.forEach((row, index) => {
            row.setAttribute('data-index', index);
            
            // Update select
            const select = row.querySelector('select');
            select.name = `dataPoints[${index}][dataPoint]`;
            
            // Update checkbox
            const checkbox = row.querySelector('input[type="checkbox"]');
            checkbox.name = `dataPoints[${index}][isRequired]`;
            checkbox.id = `isRequired_${index}`;
            
            // Update label
            const label = row.querySelector('label');
            label.setAttribute('for', `isRequired_${index}`);
        });
        
        dataPointIndex = rows.length;
    }
    
    // Reindex all groups and their conditions
    function reindexGroups() {
        const groups = displayLogicGroupsContainer.querySelectorAll('.logic-group');
        groups.forEach((group, index) => {
            group.setAttribute('data-group-index', index);
            group.querySelector('h6').textContent = `Logic Group ${index + 1}`;
            
            // Update group operator
            const operator = group.querySelector('.group-operator');
            operator.name = `displayLogic[groups][${index}][operator]`;
            
            // Reindex conditions in this group
            reindexConditionsInGroup(group, index);
        });
        
        groupIndex = groups.length;
    }
    
    // Reindex conditions within a specific group
    function reindexConditionsInGroup(group, groupIndexOverride = null) {
        const currentGroupIndex = groupIndexOverride !== null ? 
            groupIndexOverride : 
            parseInt(group.getAttribute('data-group-index'));
        
        const conditions = group.querySelectorAll('.condition-row');
        conditions.forEach((condition, index) => {
            condition.setAttribute('data-condition-index', index);
            
            // Update all form field names - keeping bracket notation to match EJS
            const dataPointSelect = condition.querySelector('select[name*="[dataPoint]"]');
            const conditionTypeSelect = condition.querySelector('select[name*="[conditionType]"]');
            const conditionValueInput = condition.querySelector('input[name*="[conditionValue]"]');
            
            if (dataPointSelect) {
                dataPointSelect.name = `displayLogic[groups][${currentGroupIndex}][conditions][${index}][dataPoint]`;
            }
            if (conditionTypeSelect) {
                conditionTypeSelect.name = `displayLogic[groups][${currentGroupIndex}][conditions][${index}][conditionType]`;
            }
            if (conditionValueInput) {
                conditionValueInput.name = `displayLogic[groups][${currentGroupIndex}][conditions][${index}][conditionValue]`;
            }
        });
    }
    
    // Update visibility of data point remove buttons
    function updateDataPointRemoveButtons() {
        const rows = dataPointContainer.querySelectorAll('.data-point-row');
        const removeButtons = dataPointContainer.querySelectorAll('.remove-data-point');
        
        removeButtons.forEach(button => {
            button.style.display = rows.length === 1 ? 'none' : 'inline-block';
        });
    }
    
    // Update visibility of group remove buttons
    function updateRemoveGroupButtons() {
        const groups = displayLogicGroupsContainer.querySelectorAll('.logic-group');
        const removeButtons = displayLogicGroupsContainer.querySelectorAll('.remove-group');
        
        removeButtons.forEach(button => {
            button.disabled = groups.length === 1;
        });
    }
    
    // Update visibility of condition remove buttons within a group
    function updateRemoveConditionButtons(group) {
        const conditions = group.querySelectorAll('.condition-row');
        const removeButtons = group.querySelectorAll('.remove-condition');
        
        removeButtons.forEach(button => {
            button.style.display = conditions.length === 1 ? 'none' : 'inline-block';
        });
    }
    
    // Initialize button visibility for all groups
    function initializeButtonVisibility() {
        updateDataPointRemoveButtons();
        updateRemoveGroupButtons();
        
        // Update condition buttons for each group
        const groups = displayLogicGroupsContainer.querySelectorAll('.logic-group');
        groups.forEach(group => {
            updateRemoveConditionButtons(group);
        });
    }
    
    // Initialize everything
    initializeButtonVisibility();
});