// newWorkStyle.js - Dynamic form management for new work style creation

document.addEventListener('DOMContentLoaded', function() {
    // Load server data from hidden divs with error handling
    let serverData = {};
    
    try {
        const spacesElement = document.getElementById('spacesData');
        const openCollabSpacesElement = document.getElementById('openCollabSpacesData');
        
        if (!spacesElement || !openCollabSpacesElement) {
            console.error('Missing data elements');
            return;
        }
        
        serverData = {
            spaces: JSON.parse(spacesElement.textContent) || [],
            openCollabSpaces: JSON.parse(openCollabSpacesElement.textContent) || []
        };
        
        console.log('Loaded server data:', serverData);
    } catch (error) {
        console.error('Error parsing server data:', error);
        serverData = { spaces: [], openCollabSpaces: [] };
    }

    // Counter variables to ensure unique form field names
    // Initialize counters based on existing items to avoid index conflicts
    let spacesToAddCounter = document.querySelectorAll('#spacesToAdd > .card').length;
    let openCollabSpaceCounter = document.querySelectorAll('#openCollabSpaces > .card').length;
    let followUpQuestionCounter = document.querySelectorAll('#followUpQuestions > .card').length;

    // Add event listeners to add buttons
    document.getElementById('addSpaceToAdd').addEventListener('click', function() {
        addInterviewSpace('spacesToAdd', 'spacesToAdd', spacesToAddCounter++, serverData.spaces);
    });

    document.getElementById('addOpenCollabSpace').addEventListener('click', function() {
        addInterviewSpace('openCollabSpaces', 'openCollabSpaces', openCollabSpaceCounter++, serverData.openCollabSpaces);
    });

    document.getElementById('addFollowUpQuestion').addEventListener('click', function() {
        addFollowUpQuestion('followUpQuestions', 'followUpQuestions', followUpQuestionCounter++);
    });

    // Handle open collaboration checkbox
    const includeOpenCollabCheckbox = document.getElementById('includeOpenCollab');
    const openCollabSpacesSection = document.getElementById('openCollabSpacesSection');

    includeOpenCollabCheckbox.addEventListener('change', function() {
        if (this.checked) {
            openCollabSpacesSection.style.display = 'block';
        } else {
            openCollabSpacesSection.style.display = 'none';
        }
    });

    // Handle work style selection to show/hide non-mobile configurations
    const workStyleSelect = document.getElementById('name');
    const nonMobileConfig = document.getElementById('nonMobileConfig');
    const nonMobileWorkpointConfig = document.getElementById('nonMobileWorkpointConfig');

    workStyleSelect.addEventListener('change', function() {
        const workStylesWithNonMobileConfig = ['Deep Work Haven', 'Traditional Hierarchy'];
        
        if (workStylesWithNonMobileConfig.includes(this.value)) {
            nonMobileConfig.style.display = 'block';
            nonMobileWorkpointConfig.style.display = 'block';
        } else {
            nonMobileConfig.style.display = 'none';
            nonMobileWorkpointConfig.style.display = 'none';
        }
    });

    /**
     * Add an interview space (for spacesToAdd and openCollabSpaces)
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
        const compositionField = newSpace.querySelector('.composition-field');
        
        spaceSelect.name = `${fieldPrefix}[${index}][referenceSpace]`;
        spaceName.name = `${fieldPrefix}[${index}][name]`;
        
        // Handle size requirement inputs - they may vary in number
        if (inputs.length >= 4) {
            inputs[0].name = `${fieldPrefix}[${index}][sizeRequirements][minSf]`;
            inputs[1].name = `${fieldPrefix}[${index}][sizeRequirements][maxSf]`;
            inputs[2].name = `${fieldPrefix}[${index}][sizeRequirements][minHc]`;
            inputs[3].name = `${fieldPrefix}[${index}][sizeRequirements][maxHc]`;
        }
        
        if (compositionField) {
            compositionField.name = `${fieldPrefix}[${index}][composition]`;
        }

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
     * Add a follow-up question
     */
    function addFollowUpQuestion(containerId, fieldPrefix, index) {
        console.log('Adding follow-up question:', { containerId, fieldPrefix, index });
        
        const container = document.getElementById(containerId);
        const template = document.querySelector('#templates .follow-up-question-template');
        
        if (!container) {
            console.error('Container not found:', containerId);
            return;
        }
        
        if (!template) {
            console.error('Template not found: .follow-up-question-template');
            return;
        }
        
        const newQuestion = template.cloneNode(true);
        
        // Update form field names
        const questionInput = newQuestion.querySelector('input[type="text"]');
        questionInput.name = `${fieldPrefix}[${index}]`;
        
        // Add remove event listener
        newQuestion.querySelector('.remove-question').addEventListener('click', function() {
            newQuestion.remove();
        });
        
        container.appendChild(newQuestion);
        
        // Focus on the new input
        questionInput.focus();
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

    /**
     * Initialize existing space selections (for edit mode)
     */
    function initializeExistingSpaceSelections() {
        // For existing spaces, the dropdowns are already populated from the server
        // We just need to add event listeners for the remove buttons
        
        // Add remove event listeners for existing space configurations
        document.querySelectorAll('#spacesToAdd .remove-space').forEach(button => {
            button.addEventListener('click', function() {
                button.closest('.card').remove();
            });
        });

        // Add remove event listeners for existing open collab spaces
        document.querySelectorAll('#openCollabSpaces .remove-space').forEach(button => {
            button.addEventListener('click', function() {
                button.closest('.card').remove();
            });
        });

        // Add remove event listeners for existing follow-up questions
        document.querySelectorAll('#followUpQuestions .remove-question').forEach(button => {
            button.addEventListener('click', function() {
                button.closest('.card').remove();
            });
        });

        // Add auto-populate functionality for existing space selects
        document.querySelectorAll('.space-select').forEach(select => {
            select.addEventListener('change', function() {
                const spaceName = select.closest('.row').querySelector('.space-name');
                const selectedOption = select.options[select.selectedIndex];
                if (selectedOption.value && !spaceName.value) {
                    spaceName.value = selectedOption.text;
                }
            });
        });
    }

    // Form validation enhancement
    const form = document.querySelector('form');
    if (form) {
        form.addEventListener('submit', function(e) {
            const workStyleName = document.getElementById('name').value.trim();
            if (!workStyleName) {
                e.preventDefault();
                alert('Please select a work style name.');
                return;
            }

            const internalMobility = document.getElementById('internalMobility').value;
            if (!internalMobility) {
                e.preventDefault();
                alert('Please select internal mobility setting.');
                return;
            }

            const percentAssigned = document.getElementById('percentAssigned').value;
            if (!percentAssigned || percentAssigned < 0 || percentAssigned > 100) {
                e.preventDefault();
                alert('Please enter a valid percent assigned (0-100).');
                return;
            }

            const individualAssignedElement = document.getElementById('individualSeatsEnclosed.assigned');
            if (individualAssignedElement) {
                const individualAssigned = individualAssignedElement.value;
                if (!individualAssigned || individualAssigned < 0 || individualAssigned > 100) {
                    e.preventDefault();
                    alert('Please enter a valid percentage for individual seats enclosed assigned (0-100).');
                    return;
                }
            }

            const workpointIndividualElement = document.getElementById('workpointCoverage.individual');
            const workpointCollabElement = document.getElementById('workpointCoverage.collab');

            if (workpointIndividualElement) {
                const workpointIndividual = workpointIndividualElement.value;
                if (!workpointIndividual || workpointIndividual < 0) {
                    e.preventDefault();
                    alert('Please enter a valid individual workpoint coverage.');
                    return;
                }
            }

            if (workpointCollabElement) {
                const workpointCollab = workpointCollabElement.value;
                if (!workpointCollab || workpointCollab < 0) {
                    e.preventDefault();
                    alert('Please enter a valid collaboration workpoint coverage.');
                    return;
                }
            }

            const includeOpenCollab = document.getElementById('includeOpenCollab').checked;
            
            // If open collab is included, validate percentage
            if (includeOpenCollab) {
                const openCollabPercentage = document.getElementById('openCollabPercentage').value;
                if (!openCollabPercentage || openCollabPercentage < 0 || openCollabPercentage > 100) {
                    e.preventDefault();
                    alert('Please enter a valid open collaboration percentage (0-100).');
                    return;
                }
            }

            // Validate that all space selects have values
            const allSpaceSelects = document.querySelectorAll('.space-select');
            for (let select of allSpaceSelects) {
                if (!select.value) {
                    e.preventDefault();
                    alert('Please select a space for all space configurations.');
                    select.focus();
                    return;
                }
            }

            // Validate that all space names are filled
            const allSpaceNames = document.querySelectorAll('.space-name');
            for (let input of allSpaceNames) {
                if (!input.value.trim()) {
                    e.preventDefault();
                    alert('Please provide display names for all space configurations.');
                    input.focus();
                    return;
                }
            }

            // Validate percentage fields (including composition)
            const percentageInputs = document.querySelectorAll('input[type="number"][min="0"][max="100"]');
            for (let input of percentageInputs) {
                if (input.value && (input.value < 0 || input.value > 100)) {
                    e.preventDefault();
                    const labelText = input.previousElementSibling ? input.previousElementSibling.textContent : 'percentage field';
                    alert(`Please enter a valid percentage (0-100) for ${labelText}.`);
                    input.focus();
                    return;
                }
            }

            // Validate non-negative number fields
            const numberInputs = document.querySelectorAll('input[type="number"][min="0"]:not([max="100"])');
            for (let input of numberInputs) {
                if (input.value && input.value < 0) {
                    e.preventDefault();
                    const labelText = input.previousElementSibling ? input.previousElementSibling.textContent : 'number field';
                    alert(`Please enter a non-negative value for ${labelText}.`);
                    input.focus();
                    return;
                }
            }
        });
    }

    // Only initialize existing dropdowns if we're on the edit page
    if (document.querySelectorAll('select[name*="spacesToAdd"][name*="referenceSpace"]').length > 0) {
        initializeExistingSpaceSelections();
    }
});