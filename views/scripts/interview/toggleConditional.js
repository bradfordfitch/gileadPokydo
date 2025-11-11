// toggleConditional.js - Search functionality for conditional space toggle modal

document.addEventListener('DOMContentLoaded', function() {
    const modalSearchInput = document.getElementById('modalSpaceSearch');
    const spaceItems = document.querySelectorAll('.space-toggle-item');

    if (modalSearchInput) {
        modalSearchInput.addEventListener('input', function() {
            const searchTerm = this.value.toLowerCase().trim();

            spaceItems.forEach(item => {
                const spaceName = item.getAttribute('data-space-name');

                if (spaceName.includes(searchTerm)) {
                    item.style.display = 'block';
                } else {
                    item.style.display = 'none';
                }
            });

            // Show a message if no results
            const visibleItems = Array.from(spaceItems).filter(item => item.style.display !== 'none');
            const noResultsMessage = document.getElementById('modalNoResults');

            if (visibleItems.length === 0 && searchTerm !== '') {
                if (!noResultsMessage) {
                    const message = document.createElement('div');
                    message.id = 'modalNoResults';
                    message.className = 'alert alert-info mt-2';
                    message.textContent = 'No spaces found matching your search.';
                    document.getElementById('conditionalSpacesList').appendChild(message);
                }
            } else {
                if (noResultsMessage) {
                    noResultsMessage.remove();
                }
            }
        });
    }

    // Clear search when modal is closed
    const modal = document.getElementById('conditionalToggleModal');
    if (modal) {
        modal.addEventListener('hidden.bs.modal', function() {
            if (modalSearchInput) {
                modalSearchInput.value = '';
                spaceItems.forEach(item => {
                    item.style.display = 'block';
                });
                const noResultsMessage = document.getElementById('modalNoResults');
                if (noResultsMessage) {
                    noResultsMessage.remove();
                }
            }
        });
    }
});
