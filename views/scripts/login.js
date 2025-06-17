const resetPasswordModal = document.getElementById("resetPasswordModal");
const myResetPasswordModal = new bootstrap.Modal(resetPasswordModal);
const triggerResetPasswordModal = document.getElementById("triggerResetPasswordModal");
const sessionModal = new bootstrap.Modal(document.getElementById('sessionModal'));

document.addEventListener("DOMContentLoaded", () => {
  triggerResetPasswordModal.addEventListener("click", () => {
    myResetPasswordModal.show();
  });
});

document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  const loginButton = loginForm.querySelector('button[type="submit"]');
  const confirmLoginButton = document.getElementById('confirmLogin');

  loginForm.addEventListener('submit', function(event) {
    event.preventDefault();
    
    // Disable login button and change text
    loginButton.disabled = true;
    loginButton.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Logging in...';

    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    fetch('/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ username, password })
    })
    .then(response => response.json())
    .then(data => {
      console.log(data);
      if (data.success) {
        // Redirect to a protected route or handle login success
        window.location.href = '/user/projects';
      } else if (data.showModal) {
        // Show the modal for device switching
        sessionModal.show();
        confirmLoginButton.dataset.userId = data.userId;
        
        // Re-enable login button on modal show
        loginButton.disabled = false;
        loginButton.textContent = 'Login';
      } else if (data.showDeviceLimitModal) {
        // NEW: Handle device limit reached
        showDeviceLimitModal(data);
        
        // Re-enable login button
        loginButton.disabled = false;
        loginButton.textContent = 'Login';
      } else {
        showAlert(data.message || "Incorrect password", 'danger');
        
        // Re-enable login button on error
        loginButton.disabled = false;
        loginButton.textContent = 'Login';
      }
    })
    .catch(error => {
      console.error('Login Error:', error);
      
      // Re-enable login button on error
      loginButton.disabled = false;
      loginButton.textContent = 'Login';
      
      showAlert("An error occurred. Please try again.", 'danger');
    });
  });

  if (confirmLoginButton) {
    confirmLoginButton.addEventListener('click', () => {
      // Disable confirm button and add spinner
      confirmLoginButton.disabled = true;
      confirmLoginButton.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Processing...';
      
      const userId = confirmLoginButton.dataset.userId;
      fetch('/force-login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ userId })
      })
        .then(response => response.json())
        .then(data => {
          if (data.success) {
            sessionModal.hide();
            
            // Updated message for device switching
            showAlert(data.message || "Device switched successfully. You are now logged in on this device.", 'success');
            
            // Re-enable both buttons
            confirmLoginButton.disabled = false;
            confirmLoginButton.textContent = 'Log In';
            loginButton.disabled = false;
            loginButton.textContent = 'Login';
            
            // Redirect after successful device switch
            setTimeout(() => {
              window.location.href = '/user/projects';
            }, 1500);
          } else {
            showAlert(data.message || "Failed to switch devices.", 'danger');
            
            // Re-enable confirm button on error
            confirmLoginButton.disabled = false;
            confirmLoginButton.textContent = 'Log In';
          }
        })
        .catch(error => {
          console.error('Force Login Error:', error);
          
          // Re-enable confirm button on error
          confirmLoginButton.disabled = false;
          confirmLoginButton.textContent = 'Log In';
          
          showAlert("An error occurred. Please try again.", 'danger');
        });
    });
  }
});

// NEW: Function to handle device limit modal (placeholder for Phase 2)
function showDeviceLimitModal(data) {
  // For now, just show an alert since Phase 2 will implement the full UI
  showAlert('You have reached the maximum number of devices (3). Device management will be available in the next update.', 'warning');
  
  // Log the devices for debugging
  console.log('User devices:', data.devices);
  
  // TODO: In Phase 2, this will show a modal with:
  // - List of current devices
  // - Option to remove a device
  // - Email verification for device removal
}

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
  }, 3000);
}