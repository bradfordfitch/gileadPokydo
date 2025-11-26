document.addEventListener('DOMContentLoaded', function() {
    console.log('Preventing double click');

    const links = document.querySelectorAll('a[href]:not([href="#"]):not([href^="javascript:"]):not([href^="#"])');
    
    const submitButtons = document.querySelectorAll('form button[type="submit"]');

    // console.log("Links: ")
    // console.log(links)
    // console.log(submitButtons)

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

    function disableLinks() {
        links.forEach(link => {
            link.style.pointerEvents = 'none'; 
            link.style.opacity = '0.5';
        });
    }

    links.forEach(link => {
        link.addEventListener('click', function(event) {
            event.preventDefault();
            disableLinks();
            showSpinner();
            setTimeout(() => {
                window.location.href = this.href;
            }, 100); // Adding a small delay to show the spinner
        });
    });

    if (document.getElementById("acceptSharingRatio")) {
        document.getElementById("acceptSharingRatio").addEventListener("click", () => {
            disableLinks();
            showSpinner();
        })
    }

    if (document.getElementById("acceptPlanningShowUp")) {
        document.getElementById("acceptPlanningShowUp").addEventListener("click", () => {
            disableLinks();
            showSpinner();
        })
    }

    


    document.querySelectorAll('form').forEach(form => {
        form.addEventListener('submit', function(event) {

            console.log("Form submitted")

            if (!form.hasAttribute('novalidate') && form.id !== 'reportIssueForm') {
                console.log("A form was submitted!")
                disableAndSpin(form);
            }
                        
            // if (form.hasAttribute('novalidate')) {
            //     console.log("Classlist")
            //     console.log(form.classList)
            //     console.log(form.classList.contains('was-validated'))
            //     if (!form.classList.contains('.was-validated')) {
            //         console.log("Form was invalid")
            //         submitButtons.forEach(button => {
            //             button.disabled = false;
            //             // button.style.opacity = '0.5';
            //         });
            //     } else {
            //         console.log("Form was valid")
            //     }
            //     setTimeout(() => {
            //         if (!form.checkValidity()) {
            //             event.preventDefault();
            //             return;
            //         }
            //     }, 0);
            // } 
        });
    });

    function disableAndSpin(form) {
        const submitButton = form.querySelector('button[type="submit"]'); // Get the specific submit button for the form

        // Disable the specific submit button
        submitButton.disabled = true;
        submitButton.style.opacity = '0.5';
        showSpinner();
    }

    // Hide spinner when navigating back via browser back button (bfcache restoration)
    window.addEventListener('pageshow', function(event) {
        if (event.persisted) {
            // Page was restored from bfcache - hide spinner and re-enable elements
            const spinnerOverlay = document.getElementById('spinner-overlay');
            if (spinnerOverlay) {
                spinnerOverlay.remove();
            }

            // Re-enable links
            document.querySelectorAll('a[href]').forEach(link => {
                link.style.pointerEvents = '';
                link.style.opacity = '';
            });

            // Re-enable submit buttons
            document.querySelectorAll('form button[type="submit"]').forEach(button => {
                button.disabled = false;
                button.style.opacity = '';
            });
        }
    });
});

function disableAndSpin(form) {
    const submitButton = form.querySelector('button[type="submit"]'); // Get the specific submit button for the form

    // Disable the specific submit button
    submitButton.disabled = true;
    submitButton.style.opacity = '0.5';
    showSpinner();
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

