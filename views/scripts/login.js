const resetPasswordModal = document.getElementById("resetPasswordModal");
const myResetPasswordModal = new bootstrap.Modal(resetPasswordModal);
const triggerResetPasswordModal = document.getElementById("triggerResetPasswordModal")

document.addEventListener("DOMContentLoaded", () => {
    triggerResetPasswordModal.addEventListener("click", () => {
        myResetPasswordModal.show();
    })
})