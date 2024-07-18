document.addEventListener("DOMContentLoaded", () => {
    console.log("Running no special characters")
    const inputs = document.querySelectorAll(".noSpecialCharacter");

    inputs.forEach(input => {
        input.addEventListener("input", (event) => {
            const value = event.target.value;
            const newValue = value.replace(/[^a-zA-Z0-9 ]/g, ""); // Removes special characters except alphanumeric and space

            if (value !== newValue) {
                event.target.value = newValue;
                specialCharacterShowAlert("You can't use special characters or HTML for this form input", "warning");
            }
        });
    });
});

function specialCharacterShowAlert(message, type) {
    let alertPlaceholder;

    if (document.getElementById('alertPlaceholder')) {
        alertPlaceholder = document.getElementById('alertPlaceholder');
    } else {
        console.log("Alert placeholder not present. Creating one now")
        alertPlaceholder = document.createElement('div');
        alertPlaceholder.id = "alertPlaceholder";
        alertPlaceholder.style = "position: fixed; top: 20px; right: 20px; z-index: 1050;";
        document.querySelector("main").appendChild(alertPlaceholder);
    }

    const alert = document.createElement('div');
    alert.className = `alert alert-${type} alert-dismissible fade show`;
    alert.role = 'alert';
    alert.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;

    alertPlaceholder.appendChild(alert);

    setTimeout(() => {
        alert.remove();
    }, 3000);
}
