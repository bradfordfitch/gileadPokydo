document.addEventListener('DOMContentLoaded', () => {
  const resetPasswordForm = document.getElementById('resetPasswordForm');
  const newPasswordInput = document.getElementById('newPassword');
  const confirmPasswordInput = document.getElementById('confirmNewPassword');
  const resetPasswordBtn = document.getElementById('resetPasswordBtn');
  const passwordStrengthBar = document.getElementById('passwordStrengthBar');
  const passwordStrengthText = document.getElementById('passwordStrengthText');
  const passwordMatchIndicator = document.getElementById('passwordMatchIndicator');
  const confirmPasswordFeedback = document.getElementById('confirmPasswordFeedback');

  // Password requirements elements
  const requirements = {
    length: document.getElementById('req-length'),
    uppercase: document.getElementById('req-uppercase'),
    lowercase: document.getElementById('req-lowercase'),
    number: document.getElementById('req-number'),
    special: document.getElementById('req-special')
  };

  // Password strength validation
  function checkPasswordStrength(password) {
    const checks = {
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      number: /\d/.test(password),
      special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)
    };

    // Update visual indicators
    Object.keys(checks).forEach(key => {
      const element = requirements[key];
      const icon = element.querySelector('i');
      
      if (checks[key]) {
        element.className = 'text-success';
        icon.className = 'fas fa-check';
      } else {
        element.className = 'text-danger';
        icon.className = 'fas fa-times';
      }
    });

    // Calculate strength score
    const score = Object.values(checks).filter(Boolean).length;
    const percentage = (score / 5) * 100;

    // Update progress bar
    passwordStrengthBar.style.width = percentage + '%';
    
    // Update bar color and text based on strength
    if (score < 5) {
      passwordStrengthBar.className = 'progress-bar bg-danger';
      passwordStrengthText.textContent = 'Requirements not met';
      passwordStrengthText.className = 'text-danger small';
    } else {
      passwordStrengthBar.className = 'progress-bar bg-success';
      passwordStrengthText.textContent = 'Strong password - All requirements met';
      passwordStrengthText.className = 'text-success small';
    }

    return score === 5; // Return true if all requirements are met
  }

  // Check if passwords match
  function checkPasswordMatch() {
    const newPassword = newPasswordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    if (confirmPassword === '') {
      passwordMatchIndicator.innerHTML = '';
      return false;
    }

    if (newPassword === confirmPassword) {
      passwordMatchIndicator.innerHTML = '<small class="text-success"><i class="fas fa-check"></i> Passwords match</small>';
      confirmPasswordInput.classList.remove('is-invalid');
      confirmPasswordInput.classList.add('is-valid');
      return true;
    } else {
      passwordMatchIndicator.innerHTML = '<small class="text-danger"><i class="fas fa-times"></i> Passwords do not match</small>';
      confirmPasswordInput.classList.remove('is-valid');
      confirmPasswordInput.classList.add('is-invalid');
      confirmPasswordFeedback.textContent = 'Passwords do not match.';
      return false;
    }
  }

  // Enable/disable submit button
  function updateSubmitButton() {
    const isPasswordStrong = checkPasswordStrength(newPasswordInput.value);
    const doPasswordsMatch = checkPasswordMatch();

    resetPasswordBtn.disabled = !(isPasswordStrong && doPasswordsMatch);
  }

  // Event listeners
  newPasswordInput.addEventListener('input', () => {
    checkPasswordStrength(newPasswordInput.value);
    if (confirmPasswordInput.value) {
      checkPasswordMatch();
    }
    updateSubmitButton();
  });

  confirmPasswordInput.addEventListener('input', () => {
    checkPasswordMatch();
    updateSubmitButton();
  });

  // Form submission with spinner
  resetPasswordForm.addEventListener('submit', function(event) {
    // Check if form is valid before proceeding
    const isPasswordStrong = checkPasswordStrength(newPasswordInput.value);
    const doPasswordsMatch = checkPasswordMatch();

    if (!isPasswordStrong || !doPasswordsMatch) {
      event.preventDefault();
      event.stopPropagation();
      showAlert('Please ensure all password requirements are met and passwords match.', 'danger');
      return;
    }

    // Add spinner and disable button during submission
    resetPasswordBtn.disabled = true;
    resetPasswordBtn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status"></span> Updating Password...';
    
    // Let the form submit normally since this is a traditional POST form
    // The spinner will show until the page redirects/reloads
  });
});

// Alert function for any error messages
function showAlert(message, type) {
  const alertPlaceholder = document.getElementById('alertPlaceholder');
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
  }, 5000);
}