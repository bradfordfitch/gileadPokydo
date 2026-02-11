document.getElementById('setupAdminForm').addEventListener('submit', function(e) {
  var pw = document.getElementById('password').value;
  var confirmPw = document.getElementById('confirmPassword').value;
  if (pw !== confirmPw) {
    e.preventDefault();
    var alertPlaceholder = document.getElementById('alertPlaceholder');
    var alertEl = document.createElement('div');
    alertEl.className = 'alert alert-danger alert-dismissible fade show';
    alertEl.role = 'alert';
    alertEl.innerHTML = 'Passwords do not match.<button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>';
    alertPlaceholder.appendChild(alertEl);
    setTimeout(function() { alertEl.remove(); }, 3000);
  }
});
