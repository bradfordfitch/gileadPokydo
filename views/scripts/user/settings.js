document.addEventListener('DOMContentLoaded', function() {
    const deleteButtons = document.querySelectorAll('.btn-danger[user-id]');
    const deleteUserModal = new bootstrap.Modal(document.getElementById('deleteUserModal'));
    const confirmDeletionButton = document.getElementById('confirmDeletion');
    const form = document.getElementById("deleteUserForm");

    deleteButtons.forEach(button => {
        button.addEventListener('click', function() {
            const userIdToDelete = this.getAttribute("user-id");

            if (userIdToDelete) {
                form.action = `/user/owner/${userIdToDelete}?_method=DELETE`;
                deleteUserModal.show();
            }
        });
    });

    // Password Policy Form Handler
    const passwordExpirationEnabled = document.getElementById('passwordExpirationEnabled');
    const expirationFrequencySection = document.getElementById('expirationFrequencySection');
    const policyEnabledHidden = document.getElementById('policyEnabledHidden');

    if (passwordExpirationEnabled && expirationFrequencySection) {
        function updateFrequencyVisibility() {
            expirationFrequencySection.style.display = passwordExpirationEnabled.checked ? 'block' : 'none';
            if (policyEnabledHidden) {
                policyEnabledHidden.value = passwordExpirationEnabled.checked ? 'true' : 'false';
            }
        }

        updateFrequencyVisibility();
        passwordExpirationEnabled.addEventListener('change', updateFrequencyVisibility);
    }
});
