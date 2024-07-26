const loggedIn = document.getElementById("data").getAttribute("logged-in");
// function adjustVisibility() {
//     const mdBreakpoint = 768; // Bootstrap md breakpoint
//     const column = document.querySelector('.hideMe');

//     if (window.innerWidth < mdBreakpoint) {
//         // If the screen size is less than 768px, hide the column
//         column.classList.add('d-none');
//     } else {
//         // Otherwise, show the column
//         column.classList.remove('d-none');
//     }
// }

// // Listen for resize events
// window.addEventListener('resize', adjustVisibility);

// // Call the function on script load to check initial size
// adjustVisibility();

// const myModal = new bootstrap.Modal(document.getElementById('cookiePopup'));

// setTimeout(() => {
    
// }, 3000)

// <!-- Google tag (gtag.js) -->

// Your Google Analytics Tracking ID
var trackingId = 'G-XN546Q3PTG';

// Define the dataLayer and the gtag function
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }

// Consent Mode setup
// Set the default consent to 'denied' for advertising features
// and 'granted' for analytics_storage to track pageviews.
gtag('consent', 'default', {
  'ad_storage': 'denied',
  'analytics_storage': 'granted'
});

// Load the Google Analytics library asynchronously
var gaScript = document.createElement('script');
gaScript.async = true;
gaScript.src = 'https://www.googletagmanager.com/gtag/js?id=' + trackingId;
document.head.appendChild(gaScript);

// Configure Google Analytics with your tracking ID after the library loads
gaScript.onload = function() {
  gtag('js', new Date());
  gtag('config', trackingId, {
    'send_page_view': true // Set to false if you need to wait for user consent
  });
};

// Example function to call when the user grants consent for analytics
// This would need to be triggered by a user action, such as clicking an 'accept' button on a cookie consent banner
// function updateConsentOnUserAction() {
//     console.log("Setting up google analytics")
//   gtag('consent', 'update', {
//     'ad_storage': 'denied',
//     'analytics_storage': 'granted'
//   });
// }



// document.addEventListener("DOMContentLoaded", () => {
//     if (loggedIn === "false") {
//         setTimeout(() => {
//           showAlert('primary')
//           // const consentButton = document.getElementById("consentButton");
//           // consentButton.addEventListener("click", () => {
//           //     updateConsentOnUserAction()
//           // })
//       }, 3000);
//     }
// })

// function showAlert(type) {
//     const alertPlaceholder = document.getElementById('alertPlaceholder');
//     const alert = document.createElement('div');
//     alert.className = `alert alert-${type} alert-dismissible twoThirdP fade show px-2`;
//     alert.role = 'alert';
//     alert.innerHTML = `
//         <h4 class="alert-heading">Cookie Use on Pokydo</h4>
//         <p>We use cookies to enhance your experience on our website and to collect analytics data that helps us improve our services. We employ Google Analytics to gather aggregated data about website usage, such as page views and navigation patterns. These cookies do not track personal information for targeted advertising or marketing purposes.</p>
//         <p>We also embed YouTube videos that may use cookies for their own purposes, such as to track video views and personalize advertising. You can view and manage these cookies in YouTube's settings.</p>
//         <p>Our third-party meeting scheduler, <a href="https://help.calendly.com/hc/en-us/articles/4418236309399-Calendly-cookie-management-and-banner#calendly-cookie-management-and-banner-0-0">Calendly</a>, utilizes cookies as well but only if you interact with the <a href="/contact">Contact</a> page. You can manage these settings from the scheduler interface at the bottom left corner.</p>
//         <p>We value your privacy. By clicking "Ok", you agree to our use of these cookies as described. For more information on how we handle your personal data, please visit our <a href="/privacy-policy" class="alert-link">Privacy Policy</a>.</p>
//         <button id="consentButton" type="button" class="btn btn-primary" data-bs-dismiss="alert" aria-label="Close">Ok</button>
//     `;


  
//     alertPlaceholder.appendChild(alert);
// }