// Handle filter selection change
document.addEventListener('DOMContentLoaded', function() {
    const filterSelect = document.getElementById('filterSelect');

    if (filterSelect) {
        filterSelect.addEventListener('change', function() {
            const selectedFilter = this.value;
            // Redirect to the same page with the new filter, reset to page 1
            window.location.href = `/poky/chats?filter=${selectedFilter}&page=1`;
        });
    }

    // Initialize Bootstrap tooltips
    const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
    tooltipTriggerList.map(function (tooltipTriggerEl) {
        return new bootstrap.Tooltip(tooltipTriggerEl);
    });
});
