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
    initializeSpaceLists();
    toggleSpaceLinkButtons();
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

    document.getElementById("attributeCategory").addEventListener("input", validateInput);
});

function initializeSpaceLists() {
    const linkedSpaceIds = new Set();
    document.querySelectorAll('#associatedSpacesList .spaceListItem').forEach((spaceListItem) => {
        const spaceId = spaceListItem.getAttribute('spaceid');
        linkedSpaceIds.add(spaceId);
        updateButtonToUnlink(spaceListItem);
        
    });

    document.querySelectorAll('.list-group:not(#associatedSpacesList) .spaceListItem').forEach((space, index) => {
        const spaceId = space.getAttribute('spaceid');
        if (!linkedSpaceIds.has(spaceId)) {
            space.setAttribute('data-original-index', index);
        } 
    });
}

function toggleSpaceLinkButtons() {
    document.querySelectorAll(".spaceListLinkButton").forEach(button => {
        button.removeEventListener('click', handleSpaceToggle); 
        button.addEventListener('click', handleSpaceToggle);
    });
}

function handleSpaceToggle(event) {
    const button = event.target.closest('.spaceListLinkButton');
    const spaceListItem = button.closest('.spaceListItem');
    const spaceId = spaceListItem.getAttribute('spaceid');
    const isLinked = spaceListItem.parentNode.id === 'associatedSpacesList';
    const quantityInput = spaceListItem.querySelector(".quantity-controls")

    // Correctly move space and toggle its button
    if (isLinked) {
        moveSpaceToList(spaceListItem, '.list-group:not(#associatedSpacesList)', spaceId);
        removeHiddenInputForSpace(spaceId); // Remove hidden input
        updateButtonToLink(spaceListItem);
        quantityInput.classList.add("d-none")
    } else {
        moveSpaceToList(spaceListItem, '#associatedSpacesList', spaceId);
        addHiddenInputForSpace(spaceId); // Add hidden input
        updateButtonToUnlink(spaceListItem);
        quantityInput.classList.remove("d-none")
    }

    updateHiddenInputs();
}

function updateHiddenInputs() {
    const form = document.getElementById("newAttributeForm");
    // const form = document.querySelector('form');
    // Remove existing hidden inputs for attributes
    document.querySelectorAll('input[name="associatedSpaces[]"]').forEach(input => input.remove());
  
    // Add new hidden inputs for linked components
    document.querySelectorAll('#associatedSpacesList .spaceListItem').forEach(item => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = 'associatedSpaces[]';
        input.value = item.getAttribute('spaceid');
        form.appendChild(input);
    });
}

function setupFormSubmission() {
    const form = document.getElementById("newAttributeForm");
    form.addEventListener('submit', updateHiddenInputs);
}

function moveSpaceToList(spaceListItem, targetListSelector, spaceId) {
    const targetList = document.querySelector(targetListSelector);
    const originalIndex = spaceListItem.getAttribute('data-original-index');
    spaceListItem.remove();
    if (originalIndex && targetListSelector !== '#associatedSpacesList') {
        const allItems = [...targetList.children];
        const referenceItem = allItems.find(item => parseInt(item.getAttribute('data-original-index')) > parseInt(originalIndex));
        targetList.insertBefore(spaceListItem, referenceItem);
    } else {
        targetList.appendChild(spaceListItem);
    }
    toggleSpaceLinkButtons(); // Reinitialize buttons each time we move a space
    updateIconAndTooltip(spaceListItem, targetListSelector === '#associatedSpacesList');
}

function updateButtonToUnlink(spaceListItem) {
    const button = spaceListItem.querySelector('.spaceListLinkButton');
    const icon = button.querySelector('i');
    button.classList.replace('text-bg-success', 'text-bg-danger');
    icon.classList.replace('bi-link-45deg', 'bi-x-lg');
    updateTooltip(button, 'Unlink space from component');
}

function updateButtonToLink(spaceListItem) {
    const button = spaceListItem.querySelector('.spaceListLinkButton');
    const icon = button.querySelector('i');
    button.classList.replace('text-bg-danger', 'text-bg-success');
    icon.classList.replace('bi-x-lg', 'bi-link-45deg');
    updateTooltip(button, 'Link space to your component');
}

function updateIconAndTooltip(spaceListItem, isLinked) {
    if (isLinked) {
        updateButtonToUnlink(spaceListItem);
    } else {
        updateButtonToLink(spaceListItem);
    }
}

function updateTooltip(element, message) {
    const tooltipInstance = bootstrap.Tooltip.getInstance(element);
    if (tooltipInstance) {
        tooltipInstance.dispose();
    }
    element.setAttribute('title', message);
    new bootstrap.Tooltip(element);
}

// function initializeTooltips() {
//     const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
//     tooltipTriggerList.forEach(tooltipTriggerEl => {
//         new bootstrap.Tooltip(tooltipTriggerEl);
//     });
// }

function addHiddenInputForSpace(spaceId) {
    const form = document.getElementById("newAttributeForm");
    let input = document.querySelector(`input[type="hidden"][value="${spaceId}"]`);
    if (!input) {
        input = document.createElement('input');
        input.type = 'hidden';
        input.name = 'associatedSpaces[]';
        input.value = spaceId;
        form.appendChild(input);
    }
}

function removeHiddenInputForSpace(spaceId) {
    const input = document.querySelector(`input[type="hidden"][value="${spaceId}"]`);
    if (input) {
        input.remove();
    }
}

function setupFormSubmission() {
    const form = document.getElementById("newAttributeForm");
    form.addEventListener('submit', (event) => {
        // Remove existing dummy input if any
        const existingDummyInput = document.querySelector('input[name="associatedSpaces[]"][value="none"]');
        if (existingDummyInput) {
            existingDummyInput.remove();
        }

        const linkedSpaces = document.querySelectorAll('#associatedSpacesList .spaceListItem');
        if (linkedSpaces.length === 0) {
            // Add a dummy hidden input with a value of "none" if no spaces are linked
            const input = document.createElement('input');
            input.type = 'hidden';
            input.name = 'associatedSpaces[]';
            input.value = 'none'; // Special value to indicate no spaces are linked
            form.appendChild(input);
        } else {
            // Ensure all linked spaces have a corresponding hidden input
            linkedSpaces.forEach((spaceListItem) => {
                const spaceId = spaceListItem.getAttribute('spaceid');
                addHiddenInputForSpace(spaceId);
            });
        }
    });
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

// Remove Query String
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("newAttributeForm"); // Select the form

    form.addEventListener('submit', (event) => {
        const linkInput = document.getElementById('attributeLink');
        if (linkInput) {
            let url = linkInput.value;
            const cleanedUrl = removeQueryString(url);
            linkInput.value = cleanedUrl;
        }
    });

    function removeQueryString(url) {
        try {
            let urlObj = new URL(url);
            return urlObj.origin + urlObj.pathname;
        } catch (e) {
            return url; // Return the original URL if it's not valid
        }
    }
});







// Help Video
document.getElementById('helpButton').addEventListener('click', function() {
    let videoContainer = document.getElementById('videoContainer');
    
    // Toggle video display logic
    if (videoContainer.style.display === 'none' || videoContainer.style.display === '') {
      const videoHTML = '<iframe width="100%" height="100%" src="https://www.youtube.com/embed/0Le4D2aCNwg?si=yPLuQFPvd5Jiy_ZB"  title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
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