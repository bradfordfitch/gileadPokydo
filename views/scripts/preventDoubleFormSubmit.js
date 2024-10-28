document.addEventListener("DOMContentLoaded", () => {
    const forms = document.querySelectorAll('form');
    if (!forms) return;
    
    forms.forEach(form => {
        const submitButton = form.querySelector('button[type="submit"]');
        let isSubmitting = false;
    
    
        form.addEventListener('submit', function (event) {
            if (isSubmitting) {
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
            isSubmitting = true;
    
            // Let the form submit naturally
            console.log("Form is valid and will be submitted");
        });
    
        submitButton.addEventListener('click', function (event) {
            if (isSubmitting) {
                return;
            }
    
            console.log("Submit button clicked!");
        });
    })
    
});

function disableButtonAndShowSpinner(button) {
    button.disabled = true;
    button.style.opacity = '0.5';
    showSpinner(); // Assuming you have a showSpinner function
}

function showSpinner() {
    const spinnerOverlay = document.createElement('div');
    spinnerOverlay.id = 'spinner-overlay';
    spinnerOverlay.style.position = 'fixed';
    spinnerOverlay.style.top = '0';
    spinnerOverlay.style.left = '0';
    spinnerOverlay.style.width = '100%';
    spinnerOverlay.style.height = '100%';
    spinnerOverlay.style.backgroundColor = 'rgba(255, 255, 255, 0.8)';
    spinnerOverlay.style.zIndex = '1050';
    spinnerOverlay.style.display = 'flex';
    spinnerOverlay.style.justifyContent = 'center';
    spinnerOverlay.style.alignItems = 'center';

    const spinner = document.createElement('div');
    spinner.className = 'spinner-border text-primary';
    spinner.role = 'status';

    const spinnerText = document.createElement('span');
    spinnerText.className = 'visually-hidden';
    spinnerText.textContent = 'Loading...';

    spinner.appendChild(spinnerText);
    spinnerOverlay.appendChild(spinner);
    document.body.appendChild(spinnerOverlay);
}

function hideSpinner() {
    const spinnerOverlay = document.getElementById('spinner-overlay');
    if (spinnerOverlay) {
        document.body.removeChild(spinnerOverlay);
    }
}
