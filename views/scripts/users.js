const deleteModal = document.getElementById('deleteModal');
    deleteModal.addEventListener('show.bs.modal', function (event) {
        const button = event.relatedTarget;
        const userId = button.getAttribute('data-user-id');
        const deleteForm = document.getElementById('deleteForm');
        deleteForm.action = `/user/${userId}?_method=DELETE`;
    });

    