const resetPasswordModal = document.getElementById("resetPasswordModal");
const myResetPasswordModal = new bootstrap.Modal(resetPasswordModal);
const triggerResetPasswordModal = document.getElementById("triggerResetPasswordModal");
const sessionModal = new bootstrap.Modal(document.getElementById('sessionModal'));

// Initialize device limit modal only if it exists - SAFE VERSION
let deviceLimitModal = null;
const deviceLimitModalElement = document.getElementById('deviceLimitModal');
if (deviceLimitModalElement) {
  deviceLimitModal = new bootstrap.Modal(deviceLimitModalElement);
}

document.addEventListener("DOMContentLoaded", () => {
  triggerResetPasswordModal.addEventListener("click", () => {
    myResetPasswordModal.show();
  });
});

document.addEventListener('DOMContentLoaded', () => {
  console.log('DOM loaded, setting up login form'); // DEBUG LINE
  
  const loginForm = document.getElementById('loginForm');
  const loginButton = loginForm.querySelector('button[type="submit"]');
  const confirmLoginButton = document.getElementById('confirmLogin');

  console.log('Login form found:', !!loginForm); // DEBUG LINE

  loginForm.addEventListener('submit', function(event) {
    console.log('Form submit event triggered'); // DEBUG LINE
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
        // Handle device limit reached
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
            loginButton.disabled = true;
            loginButton.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Processing...';
            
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

  // Email verification event listener
  const verifyCodeButton = document.getElementById('verifyCodeButton');
  if (verifyCodeButton) {
    verifyCodeButton.addEventListener('click', () => {
      if (!selectedDeviceInfo) return;
      
      const code = document.getElementById('verificationCodeInput').value;
      const button = document.getElementById('verifyCodeButton');
      
      if (!code || code.length !== 6) {
        showAlert('Please enter a 6-digit verification code', 'warning');
        return;
      }
      
      button.disabled = true;
      button.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Verifying...';
      
      // Also disable the main login button during verification
      loginButton.disabled = true;
      loginButton.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Processing...';
      
      fetch('/verify-device-swap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          userId: selectedDeviceInfo.userId, 
          verificationCode: code 
        })
      })
      .then(response => {
        console.log('Response status:', response.status);
        console.log('Response headers:', response.headers.get('content-type'));
        
        // Check if response is actually JSON
        if (!response.ok) {
          return response.text().then(text => {
            console.error('Server error response:', text);
            throw new Error(`Server error: ${response.status}`);
          });
        }
        
        if (!response.headers.get('content-type')?.includes('application/json')) {
          return response.text().then(text => {
            console.error('Non-JSON response:', text);
            throw new Error('Server returned non-JSON response');
          });
        }
        
        return response.json();
      })
      .then(data => {
        if (data.success) {
          if (deviceLimitModal) {
            deviceLimitModal.hide();
          }
          
          // Keep verification button disabled during redirect - don't re-enable
          showAlert(`Device "${data.addedDevice}" added successfully!`, 'success');
          
          // Redirect after success (button stays disabled)
          setTimeout(() => {
            window.location.href = '/user/projects';
          }, 2000);
        } else {
          // Only re-enable on error
          showAlert(data.message || 'Invalid verification code', 'danger');
          button.disabled = false;
          button.textContent = 'Verify & Login';
          
          // Re-enable main login button on error
          loginButton.disabled = false;
          loginButton.textContent = 'Login';
        }
      })
      .catch(error => {
        console.error('Verification error:', error);
        showAlert('An error occurred. Please try again.', 'danger');
        
        // Re-enable both buttons on error
        button.disabled = false;
        button.textContent = 'Verify & Login';
        loginButton.disabled = false;
        loginButton.textContent = 'Login';
      });
    });
  }
});

// Device limit modal handler
function showDeviceLimitModal(data) {
  if (!deviceLimitModal) {
    console.error('Device limit modal not initialized');
    showAlert('Device limit modal not available', 'error');
    return;
  }

  const deviceList = document.getElementById('deviceList');
  
  // Clear existing content
  deviceList.innerHTML = '';
  
  // Create device cards
  data.devices.forEach((device, index) => {
    const deviceCard = document.createElement('div');
    deviceCard.className = 'card mb-2';
    deviceCard.innerHTML = `
      <div class="card-body d-flex justify-content-between align-items-center">
        <div>
          <strong>${device.deviceName}</strong>
          <br>
          <small class="text-muted">
            Last active: ${new Date(device.lastActivity).toLocaleDateString()}
            ${device.isActive ? ' • <span class="text-success">Currently Active</span>' : ''}
          </small>
        </div>
        <button class="btn btn-danger btn-sm remove-device-btn" 
                data-user-id="${data.userId}" 
                data-device-index="${index}" 
                data-device-name="${device.deviceName}">
          Remove This Device
        </button>
      </div>
    `;
    deviceList.appendChild(deviceCard);
  });
  
  // Add event delegation for remove buttons
  deviceList.addEventListener('click', function(event) {
    if (event.target.classList.contains('remove-device-btn')) {
      const userId = event.target.dataset.userId;
      const deviceIndex = parseInt(event.target.dataset.deviceIndex);
      const deviceName = event.target.dataset.deviceName;
      
      requestDeviceRemoval(userId, deviceIndex, deviceName);
    }
  });
  
  deviceLimitModal.show();
}

// Device removal flow
let selectedDeviceInfo = null;

function requestDeviceRemoval(userId, deviceIndex, deviceName) {
  selectedDeviceInfo = { userId, deviceIndex, deviceName };
  
  // Disable all remove buttons
  document.querySelectorAll('#deviceList button').forEach(btn => {
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Sending...';
  });
  
  fetch('/request-device-removal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, deviceIndex })
  })
  .then(response => response.json())
  .then(data => {
    if (data.success) {
      // Show email verification section
      document.getElementById('emailVerificationSection').style.display = 'block';
      
      // Update remove buttons to show sent status
      document.querySelectorAll('#deviceList button').forEach(btn => {
        btn.disabled = false;
        btn.textContent = 'Remove This Device';
      });
      
      showAlert('Verification code sent to your email', 'info');
    } else {
      showAlert(data.message || 'Failed to send verification code', 'danger');
      
      // Re-enable buttons
      document.querySelectorAll('#deviceList button').forEach(btn => {
        btn.disabled = false;
        btn.textContent = 'Remove This Device';
      });
    }
  })
  .catch(error => {
    console.error('Device removal request error:', error);
    showAlert('An error occurred. Please try again.', 'danger');
  });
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