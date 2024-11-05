document.addEventListener("DOMContentLoaded", () => {
    const colorPicker = document.getElementById("colorValue"); // Ensure this is the ID of your color input in the modal
    const color = '#7ac8e5';
    colorPicker.value = color;
    colorPicker.jscolor.fromString(color);
})