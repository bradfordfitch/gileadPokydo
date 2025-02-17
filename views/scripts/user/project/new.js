document.addEventListener("DOMContentLoaded", () => {
    // Select all radio buttons by name
    const radioButtons = document.querySelectorAll('input[name="project[unitOfMeasurement]"]');

    // Function to update the span text based on the selected radio button
    const updateSpanText = (value) => {
    const span = document.getElementById('spanCurrentRentable');
    if (value === 'Square Feet') {
        span.innerText = 'RSF';
    } else if (value === 'Square Meters') {
        span.innerText = 'RSqM';
    }
    };

    // Iterate over each radio button and add a change event listener
    radioButtons.forEach(radio => {
    radio.addEventListener('change', (event) => {
        if (event.target.checked) {
        updateSpanText(event.target.value);
        }
    });
    });

    // Initialize span text based on the currently selected radio button
    const selectedUnit = document.querySelector('input[name="project[unitOfMeasurement]"]:checked');
    if (selectedUnit) {
    updateSpanText(selectedUnit.value);
    }

})
  
  
  

