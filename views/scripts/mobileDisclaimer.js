function showDisclaimer() {
    const alertPlaceholder = document.getElementById('mobileAlertPlaceholder');
    const alert = document.createElement('div');
    alert.className = `alert alert-danger alert-dismissible fade show px-1`;
    alert.role = 'alert';
    alert.innerHTML = `
    
    <h4 class="alert-heading">Not Optimized For Small Screens</h4>
    <p>You are currently using a very narrow screen.</p>
    <p>The Pokydo tool is not optimized for screens this size and may not function optimally.</p>
    <button class="btn btn-secondary" data-bs-dismiss="alert" aria-label="Close">Ok</button>
    `;
  
    alertPlaceholder.appendChild(alert);
}

function checkSize() {
    console.log("Hit check size")
    if (window.innerWidth <= 500) {
        showDisclaimer()
    }
}

document.addEventListener("DOMContentLoaded", () => {
    checkSize();
})