// newIndustry.js - Dynamic form management for new industry creation

document.addEventListener('DOMContentLoaded', function() {
    // Load server data from hidden divs with error handling
    let serverData = {};
    
    try {
        const spacesElement = document.getElementById('spacesData');
        const workstationsElement = document.getElementById('workstationsData');
        const officesElement = document.getElementById('officesData');
        
        if (!spacesElement || !workstationsElement || !officesElement) {
            console.error('Missing data elements');
            return;
        }
        
        serverData = {
            spaces: JSON.parse(spacesElement.textContent) || [],
            workstations: JSON.parse(workstationsElement.textContent) || [],
            offices: JSON.parse(officesElement.textContent) || []
        };
        
        console.log('Loaded server data:', serverData);
    } catch (error) {
        console.error('Error parsing server data:', error);
        serverData = { spaces: [], workstations: [], offices: [] };
    }

    // Counter variables to ensure unique form field names
    let forSureSpaceCounter = 0;
    let conditionalSpaceCounter = 0;
    let workstationCounter = 0;
    let officeCounter = 0;

    // Add event listeners to add buttons
    document.getElementById('addForSureSpace').addEventListener('click', function() {
        addInterviewSpace('forSureSpaces', 'forSureSpaces', forSureSpaceCounter++, serverData.spaces);
    });

    document.getElementById('addConditionalSpace').addEventListener('click', function() {
        addInterviewSpace('conditionalSpaces', 'conditionalSpaces', conditionalSpaceCounter++, serverData.spaces);
    });

    document.getElementById('addWorkstation').addEventListener('click', function() {
        addSimpleSpace('workstationOptions', 'workstationOptions', workstationCounter++, serverData.workstations);
    });

    document.getElementById('addOffice').addEventListener('click', function() {
        addSimpleSpace('officeOptions', 'officeOptions', officeCounter++, serverData.offices);
    });

    /**
     * Add an interview space (for forSureSpaces and conditionalSpaces)
     */
    function addInterviewSpace(containerId, fieldPrefix, index, spaceOptions) {
        console.log('Adding interview space:', { containerId, fieldPrefix, index, spaceOptions });
        
        const container = document.getElementById(containerId);
        const template = document.querySelector('#templates .interview-space-template');
        
        if (!container) {
            console.error('Container not found:', containerId);
            return;
        }
        
        if (!template) {
            console.error('Template not found: .interview-space-template');
            return;
        }
        
        const newSpace = template.cloneNode(true);
        
        // Update form field names
        const spaceSelect = newSpace.querySelector('.space-select');
        const spaceName = newSpace.querySelector('.space-name');
        const inputs = newSpace.querySelectorAll('input[type="number"]');
        
        spaceSelect.name = `${fieldPrefix}[${index}][referenceSpace]`;
        spaceName.name = `${fieldPrefix}[${index}][name]`;
        
        inputs[0].name = `${fieldPrefix}[${index}][sizeRequirements][minSf]`;
        inputs[1].name = `${fieldPrefix}[${index}][sizeRequirements][maxSf]`;
        inputs[2].name = `${fieldPrefix}[${index}][sizeRequirements][minHc]`;
        inputs[3].name = `${fieldPrefix}[${index}][sizeRequirements][maxHc]`;

        // Populate space options
        populateSpaceSelect(spaceSelect, spaceOptions);
        
        // Add remove event listener
        newSpace.querySelector('.remove-space').addEventListener('click', function() {
            newSpace.remove();
        });

        // Auto-populate display name when space is selected
        spaceSelect.addEventListener('change', function() {
            const selectedOption = spaceSelect.options[spaceSelect.selectedIndex];
            if (selectedOption.value && !spaceName.value) {
                spaceName.value = selectedOption.text;
            }
        });
        
        container.appendChild(newSpace);
    }

    /**
     * Add a simple space (for workstationOptions and officeOptions)
     */
    function addSimpleSpace(containerId, fieldPrefix, index, spaceOptions) {
        console.log('Adding simple space:', { containerId, fieldPrefix, index, spaceOptions });
        
        const container = document.getElementById(containerId);
        const template = document.querySelector('#templates .simple-space-template');
        
        if (!container) {
            console.error('Container not found:', containerId);
            return;
        }
        
        if (!template) {
            console.error('Template not found: .simple-space-template');
            return;
        }
        
        const newSpace = template.cloneNode(true);
        
        // Update form field names
        const spaceSelect = newSpace.querySelector('select');
        spaceSelect.name = `${fieldPrefix}[${index}]`;
        
        // Populate space options
        populateSpaceSelect(spaceSelect, spaceOptions);
        
        // Add remove event listener
        newSpace.querySelector('.remove-space').addEventListener('click', function() {
            newSpace.remove();
        });
        
        container.appendChild(newSpace);
    }

    /**
     * Populate a select element with space options
     */
    function populateSpaceSelect(selectElement, spaceOptions) {
        console.log('Populating select with options:', spaceOptions);
        
        // Check if spaceOptions is valid
        if (!Array.isArray(spaceOptions)) {
            console.error('spaceOptions is not an array:', spaceOptions);
            return;
        }
        
        // Clear existing options (except the first placeholder)
        while (selectElement.children.length > 1) {
            selectElement.removeChild(selectElement.lastChild);
        }
        
        // Add space options
        spaceOptions.forEach(space => {
            const option = document.createElement('option');
            option.value = space._id;
            option.textContent = space.fullName;
            selectElement.appendChild(option);
        });
    }

    // Form validation enhancement
    const form = document.querySelector('form');
    form.addEventListener('submit', function(e) {
        const industryName = document.getElementById('name').value.trim();
        if (!industryName) {
            e.preventDefault();
            alert('Please enter an industry name.');
            return;
        }

        // Check if at least one space type has been added
        const hasForSureSpaces = document.querySelectorAll('#forSureSpaces .card').length > 0;
        const hasConditionalSpaces = document.querySelectorAll('#conditionalSpaces .card').length > 0;
        const hasWorkstations = document.querySelectorAll('#workstationOptions .card').length > 0;
        const hasOffices = document.querySelectorAll('#officeOptions .card').length > 0;

        if (!hasForSureSpaces && !hasConditionalSpaces && !hasWorkstations && !hasOffices) {
            e.preventDefault();
            alert('Please add at least one space configuration.');
            return;
        }

        // Validate that all space selects have values
        const allSpaceSelects = document.querySelectorAll('select[name*="Space"], select[name*="Options"]');
        for (let select of allSpaceSelects) {
            if (!select.value) {
                e.preventDefault();
                alert('Please select a space for all space configurations.');
                select.focus();
                return;
            }
        }

        // Validate that all space names are filled for interview spaces
        const allSpaceNames = document.querySelectorAll('input[name*="[name]"]');
        for (let input of allSpaceNames) {
            if (!input.value.trim()) {
                e.preventDefault();
                alert('Please provide display names for all space configurations.');
                input.focus();
                return;
            }
        }
    });
});