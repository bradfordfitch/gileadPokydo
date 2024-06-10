// document.addEventListener('DOMContentLoaded', function() {

//     console.log('Preventing double click')
//     // Select all anchor tags
//     const links = document.querySelectorAll('a');

//     // Function to disable all links
//     function disableLinks() {
//         links.forEach(link => {
//             link.style.pointerEvents = 'none';  // Disables clicking
//             link.style.opacity = '0.5';        // Optional: changes the style to indicate it's disabled
//         });
//     }

//     // Attach click event listener to each link
//     links.forEach(link => {
//         link.addEventListener('click', function(event) {
//             // Prevent default action if needed
//             event.preventDefault();

//             // Call function to disable all links
//             disableLinks();

//             // Navigate manually if necessary
//             window.location.href = this.href;
//         });
//     });
// });

// document.addEventListener('DOMContentLoaded', function() {
//     console.log('Preventing double click');

//     const links = document.querySelectorAll('a[href]:not([href="#"]):not([href^="javascript:"]):not([href^="#"])');
//     const submitButtons = document.querySelectorAll('form button[type="submit"]');

//     function showSpinner() {
//         const spinnerOverlay = document.createElement('div');
//         spinnerOverlay.id = 'spinner-overlay';
//         spinnerOverlay.style.position = 'fixed';
//         spinnerOverlay.style.top = '0';
//         spinnerOverlay.style.left = '0';
//         spinnerOverlay.style.width = '100%';
//         spinnerOverlay.style.height = '100%';
//         spinnerOverlay.style.backgroundColor = 'rgba(255, 255, 255, 0.8)';
//         spinnerOverlay.style.zIndex = '1050';
//         spinnerOverlay.style.display = 'flex';
//         spinnerOverlay.style.justifyContent = 'center';
//         spinnerOverlay.style.alignItems = 'center';

//         const spinner = document.createElement('div');
//         spinner.className = 'spinner-border text-primary';
//         spinner.role = 'status';

//         const spinnerText = document.createElement('span');
//         spinnerText.className = 'visually-hidden';
//         spinnerText.textContent = 'Loading...';

//         spinner.appendChild(spinnerText);
//         spinnerOverlay.appendChild(spinner);
//         document.body.appendChild(spinnerOverlay);
//     }

//     function disableLinks() {
//         links.forEach(link => {
//             link.style.pointerEvents = 'none'; 
//             link.style.opacity = '0.5';
//         });
//     }

//     links.forEach(link => {
//         link.addEventListener('click', function(event) {
//             event.preventDefault();
//             disableLinks();
//             showSpinner();
//             setTimeout(() => {
//                 window.location.href = this.href;
//             }, 100); // Adding a small delay to show the spinner
//         });
//     });

//     document.querySelectorAll('form').forEach(form => {
//         form.addEventListener('submit', function(event) {
//             submitButtons.forEach(button => {
//                 button.disabled = true;
//                 button.style.opacity = '0.5';
//             });
//             showSpinner();
//         });
//     });
// });

document.addEventListener('DOMContentLoaded', function() {
    console.log('Preventing double click');

    const links = document.querySelectorAll('a[href]:not([href="#"]):not([href^="javascript:"]):not([href^="#"])');
    const submitButtons = document.querySelectorAll('form button[type="submit"]');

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

    document.querySelectorAll('form').forEach(form => {
        form.addEventListener('submit', function(event) {
            if (form.checkValidity()) {
                submitButtons.forEach(button => {
                    button.disabled = true;
                    button.style.opacity = '0.5';
                });
                showSpinner();
            }
        });
    });
});




