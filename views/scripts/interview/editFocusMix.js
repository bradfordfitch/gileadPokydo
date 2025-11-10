// editFocusMix.js - Dynamic form management for editing focus mixes

document.addEventListener('DOMContentLoaded', function() {
    // Load server data from hidden divs with error handling
    let serverData = {};
    let existingCounts = {};

    try {
        const focusSpacesElement = document.getElementById('focusSpacesData');
        const existingDataElement = document.getElementById('existingDataCounts');

        if (!focusSpacesElement || !existingDataElement) {
            console.error('Missing data elements');
            return;
        }

        serverData = {
            focusSpaces: JSON.parse(focusSpacesElement.textContent) || []
        };

        existingCounts = JSON.parse(existingDataElement.textContent) || {
            focusSpaces: 0
        };

        console.log('Loaded server data:', serverData);
        console.log('Existing counts:', existingCounts);
    } catch (error) {
        console.error('Error parsing server data:', error);
        serverData = { focusSpaces: [] };
        existingCounts = { focusSpaces: 0 };
    }

    // Counter variable to ensure unique form field names (start from existing count)
    let focusSpaceCounter = existingCounts.focusSpaces;

    // Add event listeners to existing remove buttons
    addRemoveEventListeners();

    // Add event listener to add button
    document.getElementById('addFocusSpace').addEventListener('click', function() {
        addFocusSpace('focusSpaces', 'spaces', focusSpaceCounter++, serverData.focusSpaces);
    });

    /**
     * Add remove event listeners to existing elements
     */
    function addRemoveEventListeners() {
        const removeButtons = document.querySelectorAll('.remove-space');
        removeButtons.forEach(button => {
            button.addEventListener('click', function() {
                const cardElement = button.closest('.card');
                if (cardElement) {
                    cardElement.remove();
                    updateFieldIndices();
                }
            });
        });
    }

    /**
     * Update field indices after removal to maintain proper array structure
     */
    function updateFieldIndices() {
        updateSimpleFieldIndices('spaces', '#focusSpaces .card');
    }

    /**
     * Update field indices for focus spaces
     */
    function updateSimpleFieldIndices(sectionName, selector) {
        const cards = document.querySelectorAll(selector);
        cards.forEach((card, index) => {
            const select = card.querySelector('select');
            if (select) {
                select.name = `${sectionName}[${index}]`;
            }
        });
    }

    /**
     * Add a focus space
     */
    function addFocusSpace(containerId, fieldPrefix, index, spaceOptions) {
        console.log('Adding focus space:', { containerId, fieldPrefix, index, spaceOptions });

        const container = document.getElementById(containerId);
        const template = document.querySelector('#templates .focus-space-template');

        if (!container) {
            console.error('Container not found:', containerId);
            return;
        }

        if (!template) {
            console.error('Template not found: .focus-space-template');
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
            updateFieldIndices();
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
            const sizeUnit = space.size.unitOfMeasurement === 'Square Feet' ? 'SF' : 'SqM';
            option.textContent = `${space.fullName} - ${space.size.size} ${sizeUnit}`;
            selectElement.appendChild(option);
        });
    }

    // Form validation enhancement
    const form = document.querySelector('form');
    form.addEventListener('submit', function(e) {
        // Validate that all space selects have values
        const allSpaceSelects = document.querySelectorAll('select[name*="spaces"]');
        for (let select of allSpaceSelects) {
            if (!select.value) {
                e.preventDefault();
                alert('Please select a space for all space configurations.');
                select.focus();
                return;
            }
        }
    });
});
