document.addEventListener("DOMContentLoaded", () => {
    const forms = document.querySelectorAll('form');
    if (!forms) return;

    forms.forEach(form => {
        const submitButton = form.querySelector('button[type="submit"]');
        // Store isSubmitting on the form element so it can be reset from pageshow handler
        form.isSubmitting = false;

        form.addEventListener('submit', function (event) {
            if (form.isSubmitting) {
                event.preventDefault();
                return;
            }

            if (!form.checkValidity()) {
                event.preventDefault();
                event.stopPropagation();
                console.log("Form was invalid");
                form.classList.add('was-validated');
                return;
            }

            console.log("Form is being submitted!");
            disableButtonAndShowSpinner(submitButton);
            form.isSubmitting = true;

            // Let the form submit naturally
            console.log("Form is valid and will be submitted");
        });

        submitButton.addEventListener('click', function (event) {
            if (form.isSubmitting) {
                return;
            }

            console.log("Submit button clicked!");
        });
    })

    // Reset form state when navigating back via browser back button (bfcache restoration)
    window.addEventListener('pageshow', function(event) {
        if (event.persisted) {
            // Reset isSubmitting flag on all forms
            document.querySelectorAll('form').forEach(form => {
                form.isSubmitting = false;
            });

            // Remove validation classes from all forms
            document.querySelectorAll('form.was-validated').forEach(form => {
                form.classList.remove('was-validated');
            });

            // Re-enable submit buttons
            document.querySelectorAll('form button[type="submit"]').forEach(button => {
                button.disabled = false;
                button.style.opacity = '';
            });

            // Remove spinner overlay (in case it's showing)
            const spinnerOverlay = document.getElementById('spinner-overlay');
            if (spinnerOverlay) {
                spinnerOverlay.remove();
            }
        }
    });

});

function disableButtonAndShowSpinner(button) {
    button.disabled = true;
    button.style.opacity = '0.5';
    showSpinner(); // Uses global showSpinner from preventDoubleClick.js
}
