
document.addEventListener('DOMContentLoaded', (event) => {
const alerts = document.querySelectorAll('.auto-dismiss');
alerts.forEach(alert => {
    setTimeout(() => {
    const bsAlert = new bootstrap.Alert(alert);
    bsAlert.close();
    }, 5000); // Dismiss after 3000 milliseconds (3 seconds)
});
});

