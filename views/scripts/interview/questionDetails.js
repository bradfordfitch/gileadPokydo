// Script is loading - this should appear immediately
console.log('questionDetails.js FILE IS LOADING');


document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM Content Loaded - starting questionDetails.js execution');

    let dataPointIndex = 0;
    let groupIndex = 0;

    const dataPointContainer = document.getElementById('dataPointsContainer');
    const displayLogicGroupsContainer = document.getElementById('displayLogicGroups');
    const addDataPointButton = document.getElementById('addDataPoint');
    const addDataPointBottomButton = document.getElementById('addDataPointBottom');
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
    // Add new data point row (top button)
    addDataPointButton.addEventListener('click', function() {
        const newRow = createDataPointRow(dataPointIndex);
        dataPointContainer.appendChild(newRow);
        dataPointIndex++;
        updateDataPointRemoveButtons();
    });

    // Add new data point row (bottom button)
    if (addDataPointBottomButton) {
        addDataPointBottomButton.addEventListener('click', function() {
            const newRow = createDataPointRow(dataPointIndex);
            dataPointContainer.appendChild(newRow);
            dataPointIndex++;
            updateDataPointRemoveButtons();
            // Scroll to the new row
            newRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
    }
    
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

    // ==============================================
    // LAYERED EXTRACTION FUNCTIONALITY (WITH BRANCHES)
    // ==============================================

    const hasLayeredExtractionCheckbox = document.getElementById('hasLayeredExtraction');
    const layeredExtractionSection = document.getElementById('layeredExtractionSection');

    // Function to build allDataPoints array from the main data points section
    function buildDataPointsArrayFromMainList() {
        const dataPoints = [];
        const seenIds = new Set(); // Track seen IDs to prevent duplicates
        const dataPointRows = dataPointContainer.querySelectorAll('.data-point-row');

        dataPointRows.forEach(row => {
            const select = row.querySelector('select[name*="dataPoints"][name*="[dataPoint]"]');
            const checkbox = row.querySelector('input[type="checkbox"][name*="isRequired"]');

            if (select && select.value) {
                const selectedOption = select.options[select.selectedIndex];
                if (selectedOption && selectedOption.value) {
                    // Skip if we've already seen this ID (prevents duplicates)
                    if (seenIds.has(selectedOption.value)) {
                        console.warn(`Duplicate data point detected: ${selectedOption.value}, skipping...`);
                        return;
                    }
                    seenIds.add(selectedOption.value);

                    let dpName = selectedOption.dataset.name;
                    let dpDescription = '';

                    if (!dpName) {
                        // Parse the option text to get name and description
                        const text = selectedOption.textContent.trim();
                        const match = text.match(/^(.+?)\s*-\s*(.+)$/);
                        if (match) {
                            dpName = match[1].trim();
                            dpDescription = match[2].trim();
                        } else {
                            dpName = text;
                        }
                    } else {
                        const text = selectedOption.textContent.trim();
                        const match = text.match(/^(.+?)\s*-\s*(.+)$/);
                        if (match) {
                            dpDescription = match[2].trim();
                        }
                    }

                    dataPoints.push({
                        _id: selectedOption.value,
                        name: dpName,
                        description: dpDescription,
                        isRequired: checkbox ? checkbox.checked : false
                    });
                }
            }
        });

        console.log(`Built data points array with ${dataPoints.length} unique items`);
        return dataPoints;
    }

    // Get initial allDataPoints from the page
    let allDataPoints = buildDataPointsArrayFromMainList();

    // Track pending refresh to prevent multiple simultaneous refreshes
    let refreshPending = false;

    // Function to refresh all layer checkboxes when main data points change
    function refreshAllLayerDataPoints() {
        console.log('Refreshing all layer data points...');

        // Rebuild the allDataPoints array from current state
        allDataPoints = buildDataPointsArrayFromMainList();

        // Only refresh if layered extraction is enabled
        if (hasLayeredExtractionCheckbox && hasLayeredExtractionCheckbox.checked) {
            // Refresh Layer 1
            populateLayer1DataPoints(true);

            // Refresh all Layer 2 branches
            const layer2Branches = document.querySelectorAll('#layer2Branches .layer-branch');
            layer2Branches.forEach(branch => populateBranchDataPoints(branch, true));

            // Refresh all Layer 3 branches
            const layer3Branches = document.querySelectorAll('#layer3Branches .layer-branch');
            layer3Branches.forEach(branch => populateBranchDataPoints(branch, true));

            // Update coverage tracking after refresh
            setTimeout(() => {
                if (typeof checkDataPointCoverage === 'function') {
                    checkDataPointCoverage();
                }
            }, 200);
        }
    }

    // Add event listeners to detect changes in main data points
    dataPointContainer.addEventListener('change', function(e) {
        // Check if the change was to a data point select dropdown
        if (e.target.matches('select[name*="dataPoints"][name*="[dataPoint]"]')) {
            if (!refreshPending) {
                console.log('Data point selection changed, refreshing layers...');
                refreshPending = true;
                // Use a small delay to batch multiple rapid changes
                setTimeout(() => {
                    refreshAllLayerDataPoints();
                    refreshPending = false;
                }, 150);
            }
        }
    });

    // Observe when data points are added or removed
    const dataPointObserver = new MutationObserver(function(mutations) {
        let shouldRefresh = false;
        mutations.forEach(mutation => {
            if (mutation.type === 'childList') {
                // Only refresh on removal (not addition) to avoid premature refresh
                // Addition will be handled by the change event when a value is selected
                mutation.removedNodes.forEach(node => {
                    if (node.classList && node.classList.contains('data-point-row')) {
                        shouldRefresh = true;
                    }
                });
            }
        });

        if (shouldRefresh && !refreshPending) {
            console.log('Data point rows removed, refreshing layers...');
            refreshPending = true;
            // Use a small delay to allow the DOM to settle
            setTimeout(() => {
                refreshAllLayerDataPoints();
                refreshPending = false;
            }, 100);
        }
    });

    // Start observing the data points container
    dataPointObserver.observe(dataPointContainer, { childList: true });

    // Toggle layered extraction section visibility
    hasLayeredExtractionCheckbox.addEventListener('change', function() {
        if (this.checked) {
            layeredExtractionSection.style.display = 'block';
            // Only populate if not already populated (prevent duplicates on re-checking)
            const layer1Container = document.getElementById('layer1DataPoints');

            // Check if layers are already populated by checking if layer1 has checkboxes
            const alreadyPopulated = layer1Container && layer1Container.children.length > 0;

            if (!alreadyPopulated) {
                populateLayeredDataPoints();
            }
        } else {
            layeredExtractionSection.style.display = 'none';
        }
    });

    // Initialize visibility and populate on page load if layered extraction is enabled
    if (hasLayeredExtractionCheckbox && hasLayeredExtractionCheckbox.checked) {
        console.log('Layered extraction is checked on page load - initializing...');
        layeredExtractionSection.style.display = 'block';
        populateLayeredDataPoints();
    }

    // Populate data point checkboxes and branches
    function populateLayeredDataPoints() {
        // Populate Layer 1 (single path)
        populateLayer1DataPoints();

        // Populate existing branches for Layers 2 and 3
        populateExistingBranches();
    }

    // Populate Layer 1 data points
    function populateLayer1DataPoints(preserveSelections = false) {
        console.log('=== POPULATING LAYER 1 DATA POINTS ===');
        console.log('allDataPoints array length:', allDataPoints.length);
        console.log('First few data points:', allDataPoints.slice(0, 3));

        const container = document.getElementById('layer1DataPoints');
        if (!container) {
            console.error('Layer 1 container not found!');
            return;
        }

        // Save existing selections if preserving
        const existingSelections = new Set();
        if (preserveSelections) {
            const existingCheckboxes = container.querySelectorAll('input[type="checkbox"]:checked');
            existingCheckboxes.forEach(cb => existingSelections.add(cb.dataset.dpName));
        }

        container.innerHTML = '';

        allDataPoints.forEach((dp, index) => {
            console.log(`Creating checkbox for data point ${index}:`, dp.name);

            const checkboxDiv = document.createElement('div');
            checkboxDiv.className = 'form-check mb-2';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'form-check-input';
            checkbox.id = `layer1_dp_${dp._id}`;
            checkbox.value = dp._id;
            checkbox.dataset.dpName = dp.name;

            // Restore selection if preserving
            if (preserveSelections && existingSelections.has(dp.name)) {
                checkbox.checked = true;
            }

            const label = document.createElement('label');
            label.className = 'form-check-label';
            label.htmlFor = checkbox.id;
            // Add a badge if the data point is marked as required in the main list
            const requiredBadge = dp.isRequired ? '<span class="badge bg-warning text-dark ms-2">Required</span>' : '';
            label.innerHTML = `<strong>${dp.name}</strong> - ${dp.description}${requiredBadge}`;

            checkboxDiv.appendChild(checkbox);
            checkboxDiv.appendChild(label);
            container.appendChild(checkboxDiv);
        });

        console.log('Layer 1 population complete. Container has', container.children.length, 'checkboxes');
        console.log('====================================');

        // Update summary after populating
        updateLayer1Summary();
    }

    // Populate existing branches from saved data
    function populateExistingBranches() {
        console.log('=== POPULATING EXISTING BRANCHES ===');

        // Read saved extraction layers from data attribute
        const extractionLayersDataEl = document.getElementById('extractionLayersData');
        if (!extractionLayersDataEl) {
            console.log('No extractionLayersData element found');
            return;
        }

        const encodedData = extractionLayersDataEl.dataset.layers;
        if (!encodedData) {
            console.log('No layers data found in data attribute');
            return;
        }

        let existingExtractionLayers = [];
        try {
            existingExtractionLayers = JSON.parse(decodeURIComponent(encodedData));
            console.log('Loaded existing extraction layers:', existingExtractionLayers);
        } catch (error) {
            console.error('Error parsing extraction layers data:', error);
            return;
        }

        if (!existingExtractionLayers || existingExtractionLayers.length === 0) {
            console.log('No existing extraction layers to populate');
            return;
        }

        // Group layers by layer number and branch
        const layerGroups = {
            1: [],
            2: [],
            3: []
        };

        existingExtractionLayers.forEach(layer => {
            if (layerGroups[layer.layerNumber]) {
                layerGroups[layer.layerNumber].push(layer);
            }
        });

        console.log('Layer groups:', layerGroups);

        // Populate Layer 1
        if (layerGroups[1].length > 0) {
            const layer1 = layerGroups[1][0];
            console.log('Populating Layer 1:', layer1);

            // Set description
            const layer1Description = document.getElementById('layer1Description');
            if (layer1Description) {
                layer1Description.value = layer1.description || '';
            }

            // Check the appropriate data points
            if (layer1.dataPoints && layer1.dataPoints.length > 0) {
                layer1.dataPoints.forEach(dp => {
                    // Find checkbox by data point name
                    const checkboxes = document.querySelectorAll('#layer1DataPoints input[type="checkbox"]');
                    checkboxes.forEach(checkbox => {
                        if (checkbox.dataset.dpName === dp.dataPointName) {
                            checkbox.checked = true;
                            console.log(`Checked Layer 1 data point: ${dp.dataPointName}`);
                        }
                    });
                });

                // Update summary after checking boxes
                updateLayer1Summary();
            }
        }

        // Populate Layer 2 branches
        if (layerGroups[2].length > 0) {
            console.log(`Populating ${layerGroups[2].length} Layer 2 branches`);
            layerGroups[2].forEach(branch => {
                populateBranch(2, branch);
            });
        }

        // Populate Layer 3 branches
        if (layerGroups[3].length > 0) {
            console.log(`Populating ${layerGroups[3].length} Layer 3 branches`);
            layerGroups[3].forEach(branch => {
                populateBranch(3, branch);
            });
        }

        console.log('=================================');
    }

    // Populate a specific branch with saved data
    function populateBranch(layerNumber, branchData) {
        console.log(`Populating Layer ${layerNumber} branch:`, branchData);

        // Use the saved branchId or generate a new one
        const branchId = branchData.branchId || `branch_${Date.now()}`;
        const container = document.getElementById(`layer${layerNumber}Branches`);

        // Remove "no branches" message if present
        const noMsg = container.querySelector('p.text-muted');
        if (noMsg) {
            noMsg.remove();
        }

        // Create branch card
        const branchCard = document.createElement('div');
        branchCard.className = 'card mb-3 layer-branch';
        branchCard.dataset.layer = layerNumber;
        branchCard.dataset.branchId = branchId;

        const collapseId = `branchCollapse_${branchId}`;

        branchCard.innerHTML = `
            <div class="card-header">
                <div class="d-flex justify-content-between align-items-center mb-2">
                    <input type="text" class="form-control branch-description"
                           placeholder="Branch description (e.g., Peak Method, Manual Method)"
                           value="${branchData.description || ''}" style="max-width: 60%;">
                    <div class="d-flex align-items-center gap-2">
                        <span class="badge bg-success branch-unconditional-badge" style="display: none;">Always Executes</span>
                        <button type="button" class="btn btn-sm btn-link" data-bs-toggle="collapse" data-bs-target="#${collapseId}">
                            <i class="bi bi-chevron-down"></i>
                        </button>
                        <button type="button" class="btn btn-sm btn-outline-danger">
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </div>
                <!-- Selected summary -->
                <div class="branch-selected-summary small text-muted" style="display: none;">
                    <strong>Selected:</strong> <span class="branch-selected-list">None</span>
                </div>
            </div>
            <div class="collapse show" id="${collapseId}">
                <div class="card-body">
                    <div class="mb-3">
                        <label class="form-label">Conditions for this branch</label>
                        <small class="text-muted d-block mb-2">This branch will execute when these conditions are met</small>
                        <div class="branch-conditions" style="max-height: 200px; overflow-y: auto;">
                            <p class="text-muted small">No conditions added yet</p>
                        </div>
                        <button type="button" class="btn btn-sm btn-outline-secondary mt-2">
                            <i class="bi bi-plus"></i> Add Condition
                        </button>
                    </div>

                    <div class="mb-3">
                        <label class="form-label">Data Points to extract in this branch</label>
                        <div class="branch-datapoints border rounded p-3" style="max-height: 250px; overflow-y: auto;">
                            <!-- Data point checkboxes will be populated -->
                        </div>
                    </div>
                </div>
            </div>
        `;

        container.appendChild(branchCard);

        // Populate data points for this branch
        populateBranchDataPoints(branchCard);

        // Populate conditions
        if (branchData.layerConditions && branchData.layerConditions.length > 0) {
            const conditionsContainer = branchCard.querySelector('.branch-conditions');

            // Remove "no conditions" message
            const noCondMsg = conditionsContainer.querySelector('p.text-muted');
            if (noCondMsg) {
                noCondMsg.remove();
            }

            // Get available data points for conditions
            const availableDataPoints = getDataPointsFromPreviousLayers(layerNumber);

            // Add each saved condition
            branchData.layerConditions.forEach(condition => {
                const conditionDiv = document.createElement('div');
                conditionDiv.className = 'condition-row border rounded p-2 mb-2';

                conditionDiv.innerHTML = `
                    <div class="row g-2 align-items-center">
                        <div class="col-md-4">
                            <label class="form-label small">Data Point</label>
                            <select class="form-select form-select-sm layer-condition-datapoint">
                                <option value="">Select data point...</option>
                                ${availableDataPoints.map(dp =>
                                    `<option value="${dp.name}" ${dp.name === condition.dependentDataPoint ? 'selected' : ''}>${dp.name}</option>`
                                ).join('')}
                            </select>
                        </div>
                        <div class="col-md-3">
                            <label class="form-label small">Condition Type</label>
                            <select class="form-select form-select-sm layer-condition-type">
                                <option value="equals" ${condition.conditionType === 'equals' ? 'selected' : ''}>Equals</option>
                                <option value="doesNotEqual" ${condition.conditionType === 'doesNotEqual' ? 'selected' : ''}>Does Not Equal</option>
                                <option value="contains" ${condition.conditionType === 'contains' ? 'selected' : ''}>Contains</option>
                            </select>
                        </div>
                        <div class="col-md-4">
                            <label class="form-label small">Value</label>
                            <input type="text" class="form-control form-control-sm layer-condition-value"
                                   placeholder="Condition value" value="${condition.conditionValue || ''}">
                        </div>
                        <div class="col-md-1">
                            <button type="button" class="btn btn-sm btn-outline-danger remove-branch-condition">
                                <i class="bi bi-x"></i>
                            </button>
                        </div>
                    </div>
                `;

                conditionsContainer.appendChild(conditionDiv);
                console.log(`Added condition: ${condition.dependentDataPoint} ${condition.conditionType} ${condition.conditionValue}`);
            });
        }

        // Check the appropriate data points
        if (branchData.dataPoints && branchData.dataPoints.length > 0) {
            branchData.dataPoints.forEach(dp => {
                const checkboxes = branchCard.querySelectorAll('.branch-datapoints input[type="checkbox"]');
                checkboxes.forEach(checkbox => {
                    if (checkbox.dataset.dpName === dp.dataPointName) {
                        checkbox.checked = true;
                        console.log(`Checked data point in branch: ${dp.dataPointName}`);
                    }
                });
            });
        }

        // Add event listener to update summary when checkboxes change
        setupBranchSummaryUpdater(branchCard);

        // Update summary immediately with loaded data
        updateBranchSummary(branchCard);

        // Update unconditional badge based on whether branch has conditions
        updateBranchConditionalBadge(branchCard);
    }

    // Event delegation for "Add Branch" buttons
    document.addEventListener('click', function(e) {
        // Handle "Add Branch" button clicks
        if (e.target.closest('[data-add-branch]')) {
            const button = e.target.closest('[data-add-branch]');
            const layerNumber = parseInt(button.getAttribute('data-add-branch'));
            addBranch(layerNumber);
        }

        // Handle "Remove Branch" button clicks
        if (e.target.closest('.btn-outline-danger') && e.target.closest('.layer-branch')) {
            const button = e.target.closest('.btn-outline-danger');
            // Check if this is in the card header (branch remove button)
            if (button.closest('.card-header')) {
                removeBranch(button);
            }
        }

        // Handle "Add Condition" button clicks
        if (e.target.closest('.btn-outline-secondary') && e.target.closest('.layer-branch')) {
            const button = e.target.closest('.btn-outline-secondary');
            addConditionToBranch(button);
        }

        // Handle "Remove Condition" button clicks
        if (e.target.closest('.remove-branch-condition')) {
            const button = e.target.closest('.remove-branch-condition');
            const conditionDiv = button.closest('.condition-row');
            const conditionsContainer = button.closest('.branch-conditions');
            const branchCard = button.closest('.layer-branch');

            conditionDiv.remove();

            // If no conditions left, show message
            const remainingConditions = conditionsContainer.querySelectorAll('.condition-row');
            if (remainingConditions.length === 0) {
                conditionsContainer.innerHTML = '<p class="text-muted small">No conditions added yet</p>';
            }

            // Update unconditional badge
            updateBranchConditionalBadge(branchCard);
        }
    });

    // Add a branch to a layer
    function addBranch(layerNumber) {
        const branchId = `branch_${Date.now()}`;
        const container = document.getElementById(`layer${layerNumber}Branches`);

        // Remove "no branches" message if present
        const noMsg = container.querySelector('p.text-muted');
        if (noMsg) {
            noMsg.remove();
        }

        const branchCard = document.createElement('div');
        branchCard.className = 'card mb-3 layer-branch';
        branchCard.dataset.layer = layerNumber;
        branchCard.dataset.branchId = branchId;

        const collapseId = `branchCollapse_${branchId}`;

        branchCard.innerHTML = `
            <div class="card-header">
                <div class="d-flex justify-content-between align-items-center mb-2">
                    <input type="text" class="form-control branch-description"
                           placeholder="Branch description (e.g., Peak Method, Manual Method)" style="max-width: 60%;">
                    <div class="d-flex align-items-center gap-2">
                        <span class="badge bg-success branch-unconditional-badge" style="display: none;">Always Executes</span>
                        <button type="button" class="btn btn-sm btn-link" data-bs-toggle="collapse" data-bs-target="#${collapseId}">
                            <i class="bi bi-chevron-down"></i>
                        </button>
                        <button type="button" class="btn btn-sm btn-outline-danger">
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </div>
                <!-- Selected summary -->
                <div class="branch-selected-summary small text-muted" style="display: none;">
                    <strong>Selected:</strong> <span class="branch-selected-list">None</span>
                </div>
            </div>
            <div class="collapse show" id="${collapseId}">
                <div class="card-body">
                    <div class="mb-3">
                        <label class="form-label">Conditions for this branch</label>
                        <small class="text-muted d-block mb-2">This branch will execute when these conditions are met</small>
                        <div class="branch-conditions" style="max-height: 200px; overflow-y: auto;">
                            <p class="text-muted small">No conditions added yet</p>
                        </div>
                        <button type="button" class="btn btn-sm btn-outline-secondary mt-2">
                            <i class="bi bi-plus"></i> Add Condition
                        </button>
                    </div>

                    <div class="mb-3">
                        <label class="form-label">Data Points to extract in this branch</label>
                        <div class="branch-datapoints border rounded p-3" style="max-height: 250px; overflow-y: auto;">
                            <!-- Data point checkboxes will be populated -->
                        </div>
                    </div>
                </div>
            </div>
        `;

        container.appendChild(branchCard);

        // Populate data points for this branch
        populateBranchDataPoints(branchCard);

        // Add event listener to update summary when checkboxes change
        setupBranchSummaryUpdater(branchCard);

        // Update unconditional badge (new branches have no conditions, so badge should show)
        updateBranchConditionalBadge(branchCard);
    }

    // Remove a branch
    function removeBranch(buttonElement) {
        const branchCard = buttonElement.closest('.layer-branch');
        const container = branchCard.parentElement;

        branchCard.remove();

        // If no branches left, show message
        const remainingBranches = container.querySelectorAll('.layer-branch');
        if (remainingBranches.length === 0) {
            container.innerHTML = '<p class="text-muted text-center py-4">No branches added yet. Click "Add Branch" to create conditional extraction paths.</p>';
        }
    }

    // Add a condition to a branch
    function addConditionToBranch(buttonElement) {
        const branchCard = buttonElement.closest('.layer-branch');
        const layerNumber = parseInt(branchCard.dataset.layer);
        const conditionsContainer = branchCard.querySelector('.branch-conditions');

        // Remove "no conditions" message if present
        const noMsg = conditionsContainer.querySelector('p.text-muted');
        if (noMsg) {
            noMsg.remove();
        }

        // Get available data points from previous layers
        const availableDataPoints = getDataPointsFromPreviousLayers(layerNumber);

        const conditionDiv = document.createElement('div');
        conditionDiv.className = 'condition-row border rounded p-2 mb-2';

        conditionDiv.innerHTML = `
            <div class="row g-2 align-items-center">
                <div class="col-md-4">
                    <label class="form-label small">Data Point</label>
                    <select class="form-select form-select-sm layer-condition-datapoint">
                        <option value="">Select data point...</option>
                        ${availableDataPoints.map(dp => `<option value="${dp.name}">${dp.name}</option>`).join('')}
                    </select>
                </div>
                <div class="col-md-3">
                    <label class="form-label small">Condition Type</label>
                    <select class="form-select form-select-sm layer-condition-type">
                        <option value="equals">Equals</option>
                        <option value="doesNotEqual">Does Not Equal</option>
                        <option value="contains">Contains</option>
                    </select>
                </div>
                <div class="col-md-4">
                    <label class="form-label small">Value</label>
                    <input type="text" class="form-control form-control-sm layer-condition-value"
                           placeholder="Condition value">
                </div>
                <div class="col-md-1">
                    <button type="button" class="btn btn-sm btn-outline-danger remove-branch-condition">
                        <i class="bi bi-x"></i>
                    </button>
                </div>
            </div>
        `;

        conditionsContainer.appendChild(conditionDiv);

        // Update unconditional badge (should hide now that a condition was added)
        updateBranchConditionalBadge(branchCard);
    }

    // Populate data points for a branch
    function populateBranchDataPoints(branchCard, preserveSelections = false) {
        const container = branchCard.querySelector('.branch-datapoints');

        // Save existing selections if preserving
        const existingSelections = new Set();
        if (preserveSelections) {
            const existingCheckboxes = container.querySelectorAll('input[type="checkbox"]:checked');
            existingCheckboxes.forEach(cb => existingSelections.add(cb.dataset.dpName));
        }

        container.innerHTML = '';

        allDataPoints.forEach(dp => {
            const checkboxDiv = document.createElement('div');
            checkboxDiv.className = 'form-check mb-2';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'form-check-input';
            checkbox.id = `${branchCard.dataset.branchId}_dp_${dp._id}`;
            checkbox.value = dp._id;
            checkbox.dataset.dpName = dp.name;

            // Restore selection if preserving
            if (preserveSelections && existingSelections.has(dp.name)) {
                checkbox.checked = true;
            }

            const label = document.createElement('label');
            label.className = 'form-check-label';
            label.htmlFor = checkbox.id;
            // Add a badge if the data point is marked as required in the main list
            const requiredBadge = dp.isRequired ? '<span class="badge bg-warning text-dark ms-2">Required</span>' : '';
            label.innerHTML = `<strong>${dp.name}</strong> - ${dp.description}${requiredBadge}`;

            checkboxDiv.appendChild(checkbox);
            checkboxDiv.appendChild(label);
            container.appendChild(checkboxDiv);
        });

        // Update branch summary after populating
        updateBranchSummary(branchCard);
    }

    // Get data points from previous layers (including branches)
    function getDataPointsFromPreviousLayers(currentLayerNum) {
        const dataPoints = [];

        // Layer 1 data points
        if (currentLayerNum > 1) {
            const layer1Checkboxes = document.querySelectorAll('#layer1DataPoints input[type="checkbox"]:checked');
            layer1Checkboxes.forEach(checkbox => {
                dataPoints.push({
                    name: checkbox.dataset.dpName,
                    _id: checkbox.value
                });
            });
        }

        // Layer 2 branch data points (if we're on layer 3)
        if (currentLayerNum > 2) {
            const layer2Branches = document.querySelectorAll('#layer2Branches .layer-branch');
            layer2Branches.forEach(branch => {
                const checkboxes = branch.querySelectorAll('.branch-datapoints input[type="checkbox"]:checked');
                checkboxes.forEach(checkbox => {
                    // Avoid duplicates
                    if (!dataPoints.find(dp => dp.name === checkbox.dataset.dpName)) {
                        dataPoints.push({
                            name: checkbox.dataset.dpName,
                            _id: checkbox.value
                        });
                    }
                });
            });
        }

        return dataPoints;
    }

    // Collect Layer 1 data
    function collectLayer1Data() {
        const description = document.getElementById('layer1Description').value;
        const allCheckboxes = document.querySelectorAll('#layer1DataPoints input[type="checkbox"]');
        const checkedCheckboxes = document.querySelectorAll('#layer1DataPoints input[type="checkbox"]:checked');

        console.log('=== COLLECT LAYER 1 DATA ===');
        console.log('Layer 1 description:', description);
        console.log('Total checkboxes found:', allCheckboxes.length);
        console.log('Checked checkboxes found:', checkedCheckboxes.length);

        const dataPoints = [];
        checkedCheckboxes.forEach((checkbox, index) => {
            console.log(`Checkbox ${index}:`, {
                value: checkbox.value,
                dpName: checkbox.dataset.dpName,
                checked: checkbox.checked
            });

            // Find the isRequired value from the main dataPoints array
            const mainDataPoint = allDataPoints.find(dp => dp.name === checkbox.dataset.dpName);
            const isRequired = mainDataPoint ? mainDataPoint.isRequired : false;

            dataPoints.push({
                dataPointName: checkbox.dataset.dpName,
                isRequired: isRequired
            });
        });

        console.log('Final Layer 1 data points:', dataPoints);
        console.log('=========================');

        return {
            description: description,
            dataPoints: dataPoints
        };
    }

    // Collect branch data
    function collectBranchData(branchElement, layerNumber) {
        const branchId = branchElement.dataset.branchId;
        const description = branchElement.querySelector('.branch-description').value;

        // Collect conditions
        const conditions = [];
        const conditionRows = branchElement.querySelectorAll('.branch-conditions .condition-row');
        conditionRows.forEach(row => {
            const dataPoint = row.querySelector('.layer-condition-datapoint').value;
            const conditionType = row.querySelector('.layer-condition-type').value;
            const conditionValue = row.querySelector('.layer-condition-value').value;

            if (dataPoint && conditionValue) {
                conditions.push({
                    dependentDataPoint: dataPoint,
                    conditionType: conditionType,
                    conditionValue: conditionValue
                });
            }
        });

        // Collect data points
        const dataPoints = [];
        const checkboxes = branchElement.querySelectorAll('.branch-datapoints input[type="checkbox"]:checked');
        checkboxes.forEach(checkbox => {
            // Find the isRequired value from the main dataPoints array
            const mainDataPoint = allDataPoints.find(dp => dp.name === checkbox.dataset.dpName);
            const isRequired = mainDataPoint ? mainDataPoint.isRequired : false;

            dataPoints.push({
                dataPointName: checkbox.dataset.dpName,
                isRequired: isRequired
            });
        });

        return {
            layerNumber: layerNumber,
            branchId: branchId,
            description: description,
            dataPoints: dataPoints,
            layerConditions: conditions,
            conditionOperator: 'and'
        };
    }

    // Collect layered extraction data for form submission
    function collectLayeredExtractionData() {
        const layers = [];

        // Collect Layer 1 (single path)
        const layer1Data = collectLayer1Data();
        if (layer1Data.dataPoints.length > 0) {
            layers.push({
                layerNumber: 1,
                branchId: 'main',
                description: layer1Data.description,
                dataPoints: layer1Data.dataPoints,
                layerConditions: [],
                conditionOperator: 'and'
            });
        }

        // Collect Layers 2 and 3 (multiple branches)
        for (let layerNum = 2; layerNum <= 3; layerNum++) {
            const branches = document.querySelectorAll(`#layer${layerNum}Branches .layer-branch`);

            branches.forEach(branchElement => {
                const branchData = collectBranchData(branchElement, layerNum);
                if (branchData.dataPoints.length > 0) {
                    layers.push(branchData);
                }
            });
        }

        return layers;
    }

    // Setup summary updater for a branch
    function setupBranchSummaryUpdater(branchCard) {
        const datapointsContainer = branchCard.querySelector('.branch-datapoints');

        datapointsContainer.addEventListener('change', function(e) {
            if (e.target.type === 'checkbox') {
                updateBranchSummary(branchCard);
            }
        });
    }

    // Update branch summary
    function updateBranchSummary(branchCard) {
        const checkboxes = branchCard.querySelectorAll('.branch-datapoints input[type="checkbox"]:checked');
        const summaryDiv = branchCard.querySelector('.branch-selected-summary');
        const summaryList = branchCard.querySelector('.branch-selected-list');

        if (checkboxes.length > 0) {
            const names = Array.from(checkboxes).map(cb => cb.dataset.dpName);
            summaryList.textContent = names.join(', ');
            summaryDiv.style.display = 'block';
        } else {
            summaryList.textContent = 'None';
            summaryDiv.style.display = 'none';
        }
    }

    // Update unconditional branch badge visibility
    function updateBranchConditionalBadge(branchCard) {
        const conditionsContainer = branchCard.querySelector('.branch-conditions');
        const conditionRows = conditionsContainer.querySelectorAll('.condition-row');
        const badge = branchCard.querySelector('.branch-unconditional-badge');

        if (!badge) {
            console.warn('Branch unconditional badge not found in branch card');
            return;
        }

        // Show badge if there are no conditions, hide if there are conditions
        if (conditionRows.length === 0) {
            badge.style.display = 'inline-block';
        } else {
            badge.style.display = 'none';
        }
    }

    // Setup Layer 1 summary updater
    function setupLayer1SummaryUpdater() {
        const layer1Container = document.getElementById('layer1DataPoints');

        if (layer1Container) {
            layer1Container.addEventListener('change', function(e) {
                if (e.target.type === 'checkbox') {
                    updateLayer1Summary();
                }
            });
        }
    }

    // Update Layer 1 summary
    function updateLayer1Summary() {
        const checkboxes = document.querySelectorAll('#layer1DataPoints input[type="checkbox"]:checked');
        const summaryDiv = document.getElementById('layer1SelectedSummary');
        const summaryList = document.querySelector('.layer1-selected-list');

        if (checkboxes.length > 0) {
            const names = Array.from(checkboxes).map(cb => cb.dataset.dpName);
            summaryList.textContent = names.join(', ');
            summaryDiv.style.display = 'block';
        } else {
            summaryList.textContent = 'None';
            summaryDiv.style.display = 'none';
        }
    }

    // Initialize Layer 1 summary updater
    setupLayer1SummaryUpdater();

    // ==============================================
    // DATA POINT COVERAGE TRACKING
    // ==============================================

    // Check which dataPoints from main list are assigned to layers
    function checkDataPointCoverage() {
        if (!hasLayeredExtractionCheckbox || !hasLayeredExtractionCheckbox.checked) {
            // Hide coverage indicators if layered extraction is disabled
            const badge = document.getElementById('dataPointCoverageBadge');
            const alert = document.getElementById('dataPointCoverageAlert');
            if (badge) badge.style.display = 'none';
            if (alert) alert.style.display = 'none';
            return;
        }

        // Get all dataPoints from the main list
        const mainDataPoints = buildDataPointsArrayFromMainList();

        // Track which dataPoints are assigned to layers
        const assignedDataPoints = new Set();

        // Check Layer 1
        const layer1Checkboxes = document.querySelectorAll('#layer1DataPoints input[type="checkbox"]:checked');
        layer1Checkboxes.forEach(cb => {
            if (cb.dataset.dpName) {
                assignedDataPoints.add(cb.dataset.dpName);
            }
        });

        // Check Layer 2 branches
        const layer2Branches = document.querySelectorAll('#layer2Branches .layer-branch');
        layer2Branches.forEach(branch => {
            const branchCheckboxes = branch.querySelectorAll('.branch-datapoints input[type="checkbox"]:checked');
            branchCheckboxes.forEach(cb => {
                if (cb.dataset.dpName) {
                    assignedDataPoints.add(cb.dataset.dpName);
                }
            });
        });

        // Check Layer 3 branches
        const layer3Branches = document.querySelectorAll('#layer3Branches .layer-branch');
        layer3Branches.forEach(branch => {
            const branchCheckboxes = branch.querySelectorAll('.branch-datapoints input[type="checkbox"]:checked');
            branchCheckboxes.forEach(cb => {
                if (cb.dataset.dpName) {
                    assignedDataPoints.add(cb.dataset.dpName);
                }
            });
        });

        // Find unassigned dataPoints
        const unassignedDataPoints = mainDataPoints.filter(dp => !assignedDataPoints.has(dp.name));

        // Update coverage badge
        updateCoverageBadge(mainDataPoints.length, assignedDataPoints.size);

        // Update coverage alert
        updateCoverageAlert(unassignedDataPoints);

        // Update indicators in main dataPoints list
        updateMainListIndicators(assignedDataPoints);

        return {
            total: mainDataPoints.length,
            assigned: assignedDataPoints.size,
            unassigned: unassignedDataPoints
        };
    }

    // Update the coverage badge
    function updateCoverageBadge(total, assigned) {
        const badge = document.getElementById('dataPointCoverageBadge');
        const countSpan = document.getElementById('coverageCount');

        if (!badge || !countSpan) return;

        badge.style.display = 'block';
        countSpan.textContent = `${assigned}/${total}`;

        // Update badge color based on coverage
        badge.className = 'badge';
        if (assigned === total && total > 0) {
            badge.classList.add('bg-success');
            badge.innerHTML = `<i class="bi bi-check-circle-fill"></i> <span id="coverageCount">${assigned}/${total}</span> assigned`;
        } else if (assigned === 0) {
            badge.classList.add('bg-danger');
            badge.innerHTML = `<i class="bi bi-exclamation-circle-fill"></i> <span id="coverageCount">${assigned}/${total}</span> assigned`;
        } else {
            badge.classList.add('bg-warning');
            badge.innerHTML = `<i class="bi bi-exclamation-triangle-fill"></i> <span id="coverageCount">${assigned}/${total}</span> assigned`;
        }
    }

    // Update the coverage alert
    function updateCoverageAlert(unassignedDataPoints) {
        const alert = document.getElementById('dataPointCoverageAlert');
        const list = document.getElementById('unassignedDataPointsList');

        if (!alert || !list) return;

        if (unassignedDataPoints.length > 0) {
            // Show alert with list of unassigned dataPoints
            list.innerHTML = '';
            unassignedDataPoints.forEach(dp => {
                const li = document.createElement('li');
                li.innerHTML = `<strong>${dp.name}</strong> - ${dp.description}`;
                list.appendChild(li);
            });
            alert.style.display = 'block';
        } else {
            // Hide alert if all dataPoints are assigned
            alert.style.display = 'none';
        }
    }

    // Update visual indicators in the main dataPoints list
    function updateMainListIndicators(assignedDataPoints) {
        if (!hasLayeredExtractionCheckbox || !hasLayeredExtractionCheckbox.checked) {
            // Remove all indicators if layered extraction is disabled
            const allIndicators = dataPointContainer.querySelectorAll('.layer-assignment-indicator');
            allIndicators.forEach(indicator => indicator.remove());
            return;
        }

        const dataPointRows = dataPointContainer.querySelectorAll('.data-point-row');
        dataPointRows.forEach(row => {
            const select = row.querySelector('select[name*="dataPoints"][name*="[dataPoint]"]');
            if (!select || !select.value) return;

            const selectedOption = select.options[select.selectedIndex];
            if (!selectedOption) return;

            const dpName = selectedOption.dataset.name || selectedOption.textContent.split('-')[0].trim();

            // Remove existing indicator if present
            const existingIndicator = row.querySelector('.layer-assignment-indicator');
            if (existingIndicator) {
                existingIndicator.remove();
            }

            // Add new indicator
            const indicator = document.createElement('span');
            indicator.className = 'layer-assignment-indicator ms-2';

            if (assignedDataPoints.has(dpName)) {
                indicator.innerHTML = '<span class="badge bg-success" style="font-size: 0.7rem;"><i class="bi bi-check-circle"></i> Assigned</span>';
            } else {
                indicator.innerHTML = '<span class="badge bg-warning text-dark" style="font-size: 0.7rem;"><i class="bi bi-exclamation-triangle"></i> Not in layers</span>';
            }

            // Insert indicator after the select element
            const selectCol = row.querySelector('.col-md-8');
            if (selectCol) {
                selectCol.appendChild(indicator);
            }
        });
    }

    // Setup event listeners to update coverage tracking
    function setupCoverageTracking() {
        // Track changes in Layer 1
        const layer1Container = document.getElementById('layer1DataPoints');
        if (layer1Container) {
            layer1Container.addEventListener('change', function(e) {
                if (e.target.type === 'checkbox') {
                    checkDataPointCoverage();
                }
            });
        }

        // Track changes in Layer 2 branches
        const layer2BranchesContainer = document.getElementById('layer2Branches');
        if (layer2BranchesContainer) {
            layer2BranchesContainer.addEventListener('change', function(e) {
                if (e.target.type === 'checkbox' && e.target.closest('.branch-datapoints')) {
                    checkDataPointCoverage();
                }
            });
        }

        // Track changes in Layer 3 branches
        const layer3BranchesContainer = document.getElementById('layer3Branches');
        if (layer3BranchesContainer) {
            layer3BranchesContainer.addEventListener('change', function(e) {
                if (e.target.type === 'checkbox' && e.target.closest('.branch-datapoints')) {
                    checkDataPointCoverage();
                }
            });
        }

        // Also track when branches are added or removed
        const observer = new MutationObserver(function(mutations) {
            let shouldCheck = false;
            mutations.forEach(mutation => {
                if (mutation.type === 'childList') {
                    const added = Array.from(mutation.addedNodes);
                    const removed = Array.from(mutation.removedNodes);

                    if (added.some(node => node.classList && node.classList.contains('layer-branch')) ||
                        removed.some(node => node.classList && node.classList.contains('layer-branch'))) {
                        shouldCheck = true;
                    }
                }
            });

            if (shouldCheck) {
                setTimeout(() => checkDataPointCoverage(), 100);
            }
        });

        if (layer2BranchesContainer) {
            observer.observe(layer2BranchesContainer, { childList: true });
        }
        if (layer3BranchesContainer) {
            observer.observe(layer3BranchesContainer, { childList: true });
        }

        // Initial coverage check
        checkDataPointCoverage();
    }

    // Initialize coverage tracking
    setupCoverageTracking();

    // Re-check coverage when layered extraction is toggled
    hasLayeredExtractionCheckbox.addEventListener('change', function() {
        checkDataPointCoverage();
    });

    // Intercept form submission to add layered extraction data
    const form = document.getElementById('updateQuestionForm');

    if (!form) {
        console.error('Form element not found!');
    } else {
        console.log('Form element found, attaching submit handler');
    }

    if (!hasLayeredExtractionCheckbox) {
        console.error('hasLayeredExtractionCheckbox not found!');
    } else {
        console.log('hasLayeredExtractionCheckbox found:', hasLayeredExtractionCheckbox);
    }

    // Add this debugging section right after the form event listener code
    console.log('=== FORM SUBMISSION HANDLER DEBUG ===');
    console.log('Form element found:', !!form);
    console.log('Form element:', form);
    console.log('Form action:', form ? form.action : 'N/A');
    console.log('Form method:', form ? form.method : 'N/A');
    console.log('hasLayeredExtractionCheckbox found:', !!hasLayeredExtractionCheckbox);
    console.log('=====================================');


    if (form) {
        form.addEventListener('submit', function(e) {
            console.log('=== FORM SUBMIT HANDLER CALLED ===');
            console.log('hasLayeredExtraction checked:', hasLayeredExtractionCheckbox ? hasLayeredExtractionCheckbox.checked : 'CHECKBOX NOT FOUND');

            if (hasLayeredExtractionCheckbox && hasLayeredExtractionCheckbox.checked) {
                // PREVENT DEFAULT FIRST
                e.preventDefault();

                console.log('Layered extraction is enabled, collecting data...');

                // Check for unassigned dataPoints before submitting
                const coverageResult = checkDataPointCoverage();
                if (coverageResult && coverageResult.unassigned && coverageResult.unassigned.length > 0) {
                    const unassignedNames = coverageResult.unassigned.map(dp => dp.name).join('\n- ');
                    const confirmSubmit = confirm(
                        `Warning: ${coverageResult.unassigned.length} data point(s) are not assigned to any layer:\n\n- ${unassignedNames}\n\n` +
                        `These data points will NOT be extracted during the interview.\n\n` +
                        `Do you want to continue saving anyway?`
                    );

                    if (!confirmSubmit) {
                        console.log('User cancelled submission due to unassigned data points');
                        return false;
                    }
                }

                // Validate and collect data
                const layeredData = collectLayeredExtractionData();
                console.log('Collected layered data:', JSON.stringify(layeredData, null, 2));

                // Validate that Layer 1 exists
                const layer1 = layeredData.filter(l => l.layerNumber === 1);
                console.log('Layer 1 entries found:', layer1.length);

                if (layer1.length !== 1) {
                    const layer1Checkboxes = document.querySelectorAll('#layer1DataPoints input[type="checkbox"]');
                    const layer1CheckedCheckboxes = document.querySelectorAll('#layer1DataPoints input[type="checkbox"]:checked');

                    alert(`Layer 1 must have at least one data point assigned for layered extraction.\n\nDebug info:\n- Total checkboxes in Layer 1: ${layer1Checkboxes.length}\n- Checked checkboxes: ${layer1CheckedCheckboxes.length}\n- Layer 1 entries collected: ${layer1.length}\n\nPlease select at least one data point in Layer 1.`);
                    return false;
                }

                // Log branch counts for debugging
                const layer2Branches = layeredData.filter(l => l.layerNumber === 2);
                const layer3Branches = layeredData.filter(l => l.layerNumber === 3);
                console.log('Layer 2 branches:', layer2Branches.length);
                console.log('Layer 3 branches:', layer3Branches.length);

                // Note: Branches can be unconditional (no conditions required)
                // Unconditional branches always execute and are useful for breaking up extraction for accuracy

                // Remove any existing hidden inputs
                const existingInputs = form.querySelectorAll('input[name="extractionLayersData"]');
                existingInputs.forEach(input => input.remove());

                // Add layered extraction data as hidden input
                const hiddenInput = document.createElement('input');
                hiddenInput.type = 'hidden';
                hiddenInput.name = 'extractionLayersData';
                hiddenInput.value = JSON.stringify(layeredData);
                form.appendChild(hiddenInput);
                
                console.log('Added hidden input with name:', hiddenInput.name);
                console.log('Hidden input value length:', hiddenInput.value.length);
                console.log('Hidden input first 200 chars:', hiddenInput.value.substring(0, 200));
                
                // NOW SUBMIT THE FORM
                setTimeout(() => {
                    console.log('Submitting form programmatically...');
                    form.submit();
                }, 100);
                
            } else {
                console.log('Layered extraction is NOT enabled or checkbox not found - allowing normal submission');
                // Let the form submit normally
            }
        });
    }

    // Log debugging info on page load
    const lastError = localStorage.getItem('lastLayeredExtractionError');
    const lastSuccess = localStorage.getItem('lastLayeredExtractionSuccess');
    if (lastError) {
        console.log('Last layered extraction error:', JSON.parse(lastError));
    }
    if (lastSuccess) {
        console.log('Last layered extraction success:', JSON.parse(lastSuccess));
    }

    // ==============================================
    // ESCAPE CONDITION FUNCTIONALITY
    // ==============================================

    const escapeConditionType = document.getElementById('escapeConditionType');
    const routeEscapeOptions = document.getElementById('routeEscapeOptions');
    const fallbackEscapeOptions = document.getElementById('fallbackEscapeOptions');
    const routeSetsDataPointsContainer = document.getElementById('routeSetsDataPointsContainer');
    const fallbackValuesContainer = document.getElementById('fallbackValuesContainer');
    const addRouteSetsDataPointBtn = document.getElementById('addRouteSetsDataPoint');
    const addFallbackValueBtn = document.getElementById('addFallbackValue');

    let routeSetsDataPointIndex = routeSetsDataPointsContainer ?
        routeSetsDataPointsContainer.querySelectorAll('.sets-datapoint-row').length : 0;
    let fallbackValueIndex = fallbackValuesContainer ?
        fallbackValuesContainer.querySelectorAll('.fallback-value-row').length : 0;

    // Toggle escape type sections
    if (escapeConditionType) {
        escapeConditionType.addEventListener('change', function() {
            const type = this.value;
            const routeConfigTitle = document.getElementById('routeConfigTitle');
            const routeConfigDescription = document.getElementById('routeConfigDescription');

            if (routeEscapeOptions) {
                // Show route options for both 'route' and 'goBack' types
                routeEscapeOptions.style.display = (type === 'route' || type === 'goBack') ? 'block' : 'none';

                // Update title and description based on type
                if (routeConfigTitle) {
                    routeConfigTitle.textContent = type === 'goBack' ? 'Go Back Configuration' : 'Route Configuration';
                }
                if (routeConfigDescription) {
                    routeConfigDescription.style.display = type === 'goBack' ? 'block' : 'none';
                }
            }
            if (fallbackEscapeOptions) {
                fallbackEscapeOptions.style.display = type === 'fallback' ? 'block' : 'none';
            }
        });
    }

    // Add route setsDataPoints row
    if (addRouteSetsDataPointBtn) {
        addRouteSetsDataPointBtn.addEventListener('click', function() {
            const newRow = createSetsDataPointRow(routeSetsDataPointIndex);
            routeSetsDataPointsContainer.appendChild(newRow);
            routeSetsDataPointIndex++;
        });
    }

    // Add fallback value row
    if (addFallbackValueBtn) {
        addFallbackValueBtn.addEventListener('click', function() {
            const newRow = createFallbackValueRow(fallbackValueIndex);
            fallbackValuesContainer.appendChild(newRow);
            fallbackValueIndex++;
        });
    }

    // Remove handlers using event delegation
    if (routeSetsDataPointsContainer) {
        routeSetsDataPointsContainer.addEventListener('click', function(e) {
            if (e.target.classList.contains('remove-sets-datapoint') ||
                e.target.closest('.remove-sets-datapoint')) {
                const row = e.target.closest('.sets-datapoint-row');
                if (row) {
                    row.remove();
                    reindexSetsDataPoints();
                }
            }
        });
    }

    if (fallbackValuesContainer) {
        fallbackValuesContainer.addEventListener('click', function(e) {
            if (e.target.classList.contains('remove-fallback-value') ||
                e.target.closest('.remove-fallback-value')) {
                const row = e.target.closest('.fallback-value-row');
                if (row) {
                    row.remove();
                    reindexFallbackValues();
                }
            }
        });
    }

    function createSetsDataPointRow(index) {
        const div = document.createElement('div');
        div.className = 'sets-datapoint-row border rounded p-2 mb-2';
        div.setAttribute('data-index', index);

        div.innerHTML = `
            <div class="row g-2 align-items-center">
                <div class="col-md-4">
                    <select class="form-select form-select-sm" name="escapeCondition[setsDataPoints][${index}][name]">
                        ${getDataPointOptionsForEscape()}
                    </select>
                </div>
                <div class="col-md-4">
                    <input type="text" class="form-control form-control-sm"
                           name="escapeCondition[setsDataPoints][${index}][value]"
                           placeholder="Value (or 'null')">
                </div>
                <div class="col-md-3">
                    <input type="number" class="form-control form-control-sm"
                           name="escapeCondition[setsDataPoints][${index}][confidence]"
                           value="50"
                           min="0" max="100" step="1"
                           placeholder="Confidence">
                </div>
                <div class="col-md-1">
                    <button type="button" class="btn btn-sm btn-outline-danger remove-sets-datapoint">
                        <i class="bi bi-x"></i>
                    </button>
                </div>
            </div>
        `;

        return div;
    }

    function createFallbackValueRow(index) {
        const div = document.createElement('div');
        div.className = 'fallback-value-row border rounded p-2 mb-2';
        div.setAttribute('data-index', index);

        div.innerHTML = `
            <div class="row g-2 align-items-center">
                <div class="col-md-4">
                    <select class="form-select form-select-sm" name="escapeCondition[fallbackValues][${index}][name]">
                        ${getDataPointOptionsForEscape()}
                    </select>
                </div>
                <div class="col-md-4">
                    <input type="text" class="form-control form-control-sm"
                           name="escapeCondition[fallbackValues][${index}][value]"
                           placeholder="Default value (or 'null')">
                </div>
                <div class="col-md-3">
                    <input type="number" class="form-control form-control-sm"
                           name="escapeCondition[fallbackValues][${index}][confidence]"
                           value="50"
                           min="0" max="100" step="1"
                           placeholder="Confidence">
                </div>
                <div class="col-md-1">
                    <button type="button" class="btn btn-sm btn-outline-danger remove-fallback-value">
                        <i class="bi bi-x"></i>
                    </button>
                </div>
            </div>
        `;

        return div;
    }

    function getDataPointOptionsForEscape() {
        // Get data point options from display logic condition select (reuse existing pattern)
        const firstConditionSelect = document.querySelector('select[name*="displayLogic"][name*="[dataPoint]"]');
        if (firstConditionSelect) {
            // Build options with data point names as values instead of IDs
            const options = ['<option value="">Select data point...</option>'];
            firstConditionSelect.querySelectorAll('option').forEach(opt => {
                if (opt.value) {
                    // Get data-name attribute if available, otherwise use text content
                    const dataName = opt.getAttribute('data-name') || opt.textContent.trim().split(' - ')[0];
                    options.push(`<option value="${dataName}">${opt.textContent}</option>`);
                }
            });
            return options.join('');
        }
        // Fallback: use the main data points select
        if (cachedDataPointOptions) {
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = cachedDataPointOptions;
            const options = ['<option value="">Select data point...</option>'];
            tempDiv.querySelectorAll('option').forEach(opt => {
                if (opt.value) {
                    const dataName = opt.getAttribute('data-name') || opt.textContent.trim().split(' - ')[0];
                    options.push(`<option value="${dataName}">${opt.textContent}</option>`);
                }
            });
            return options.join('');
        }
        return '<option value="">Select data point...</option>';
    }

    function reindexSetsDataPoints() {
        const rows = routeSetsDataPointsContainer.querySelectorAll('.sets-datapoint-row');
        rows.forEach((row, index) => {
            row.setAttribute('data-index', index);
            const nameSelect = row.querySelector('select[name*="[name]"]');
            const valueInput = row.querySelector('input[name*="[value]"]');
            const confidenceInput = row.querySelector('input[name*="[confidence]"]');

            if (nameSelect) nameSelect.name = `escapeCondition[setsDataPoints][${index}][name]`;
            if (valueInput) valueInput.name = `escapeCondition[setsDataPoints][${index}][value]`;
            if (confidenceInput) confidenceInput.name = `escapeCondition[setsDataPoints][${index}][confidence]`;
        });
        routeSetsDataPointIndex = rows.length;
    }

    function reindexFallbackValues() {
        const rows = fallbackValuesContainer.querySelectorAll('.fallback-value-row');
        rows.forEach((row, index) => {
            row.setAttribute('data-index', index);
            const nameSelect = row.querySelector('select[name*="[name]"]');
            const valueInput = row.querySelector('input[name*="[value]"]');
            const confidenceInput = row.querySelector('input[name*="[confidence]"]');

            if (nameSelect) nameSelect.name = `escapeCondition[fallbackValues][${index}][name]`;
            if (valueInput) valueInput.name = `escapeCondition[fallbackValues][${index}][value]`;
            if (confidenceInput) confidenceInput.name = `escapeCondition[fallbackValues][${index}][confidence]`;
        });
        fallbackValueIndex = rows.length;
    }
});