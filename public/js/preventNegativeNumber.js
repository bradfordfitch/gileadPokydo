console.log("Preventing negative numbers running")
document.addEventListener('DOMContentLoaded', () => {
    const numberInputs = document.querySelectorAll('input[type="number"]');
  
    numberInputs.forEach(input => {
      // Store initial value if it's valid, otherwise store empty string
      let lastValidValue = input.value && Number(input.value) >= 0 ? input.value : '';
  
      // On input event (real-time validation)
      input.addEventListener('input', () => {
        const currentValue = input.value;
  
        // Check if the value is a valid non-negative number
        if (currentValue === '' || (!isNaN(currentValue) && Number(currentValue) >= 0)) {
          lastValidValue = currentValue; // Update the last valid value
        } else {
          input.value = lastValidValue; // Revert to the last valid value
        }
      });
  
      // On blur event (final correction on leaving the field)
      input.addEventListener('blur', () => {
        if (input.value === '' || Number(input.value) < 0) {
          input.value = lastValidValue;
        }
      });
  
      // On keydown (allow typing numbers but not negative signs or scientific notation)
      input.addEventListener('keydown', (e) => {
        // Prevent minus sign and 'e' for scientific notation
        if (e.key === '-' || e.key === 'e') {
          e.preventDefault();
        }
      });
    });
  });
  
  