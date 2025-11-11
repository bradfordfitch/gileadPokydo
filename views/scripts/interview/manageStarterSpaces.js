// manageStarterSpaces.js - Functionality for Starter Spaces modal

document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('starterSpacesSearch');
    const spaceItems = document.querySelectorAll('.space-item');
    const checkboxes = document.querySelectorAll('.starter-space-checkbox');
    const selectedCountDisplay = document.getElementById('selectedCount');

    // Search functionality
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            const searchTerm = this.value.toLowerCase().trim();

            spaceItems.forEach(item => {
                const spaceName = item.getAttribute('data-space-name');

                if (spaceName.includes(searchTerm)) {
                    item.style.display = 'block';
                } else {
                    item.style.display = 'none';
                }
            });
        });
    }

    // Update selected count when checkboxes change
    if (checkboxes.length > 0 && selectedCountDisplay) {
        checkboxes.forEach(checkbox => {
            checkbox.addEventListener('change', updateSelectedCount);
        });
    }

    function updateSelectedCount() {
        const checkedCount = document.querySelectorAll('.starter-space-checkbox:checked').length;
        if (selectedCountDisplay) {
            selectedCountDisplay.textContent = checkedCount;
        }
    }

    // Clear search when modal is closed
    const modal = document.getElementById('starterSpacesModal');
    if (modal) {
        modal.addEventListener('hidden.bs.modal', function() {
            if (searchInput) {
                searchInput.value = '';
                spaceItems.forEach(item => {
                    item.style.display = 'block';
                });
            }
        });
    }
});
