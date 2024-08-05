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
});
