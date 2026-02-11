document.addEventListener('DOMContentLoaded', () => {
  // Form elements
  const emailCheckForm = document.getElementById('emailCheckForm');
  const loginForm = document.getElementById('loginForm');
  const ssoRedirect = document.getElementById('ssoRedirect');
  const emailInput = document.getElementById('emailInput');
  const usernameDisplay = document.getElementById('usernameDisplay');
  const usernameHidden = document.getElementById('username');
  const changeEmailBtn = document.getElementById('changeEmail');
  const continueBtn = document.getElementById('continueBtn');
  const loginButton = loginForm ? loginForm.querySelector('button[type="submit"]') : null;

  // Step 1: Email check form submission
  if (emailCheckForm) {
    emailCheckForm.addEventListener('submit', async function(event) {
      event.preventDefault();

      const email = emailInput.value.trim();
      if (!email) {
        showAlert('Please enter your email address', 'warning');
        return;
      }

      continueBtn.disabled = true;
      continueBtn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Checking...';

      try {
        const response = await fetch('/auth/check-method', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });

        const data = await response.json();

        if (data.method === 'password') {
          emailCheckForm.style.display = 'none';
          loginForm.style.display = 'block';
          usernameDisplay.value = email;
          usernameHidden.value = email;
          document.getElementById('password').focus();
        } else {
          emailCheckForm.style.display = 'none';
          ssoRedirect.style.display = 'block';
          const ssoUrl = `/auth/${data.method}?companyId=${data.companyId}&email=${encodeURIComponent(email)}`;
          window.location.href = ssoUrl;
        }
      } catch (error) {
        console.error('Auth check error:', error);
        showAlert('An error occurred. Please try again.', 'danger');
      } finally {
        continueBtn.disabled = false;
        continueBtn.textContent = 'Continue';
      }
    });
  }

  // Change email button
  if (changeEmailBtn) {
    changeEmailBtn.addEventListener('click', function() {
      loginForm.style.display = 'none';
      emailCheckForm.style.display = 'block';
      emailInput.focus();
    });
  }

  // Step 2: Password login form submission
  if (loginForm) {
    loginForm.addEventListener('submit', function(event) {
      event.preventDefault();

      loginButton.disabled = true;
      loginButton.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Logging in...';

      const username = document.getElementById('username').value;
      const password = document.getElementById('password').value;

      fetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      })
      .then(response => response.json())
      .then(data => {
        if (data.success) {
          window.location.href = '/user/projects';
        } else {
          showAlert(data.message || "Incorrect password", 'danger');
          loginButton.disabled = false;
          loginButton.textContent = 'Login';
        }
      })
      .catch(error => {
        console.error('Login Error:', error);
        loginButton.disabled = false;
        loginButton.textContent = 'Login';
        showAlert("An error occurred. Please try again.", 'danger');
      });
    });
  }
});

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
