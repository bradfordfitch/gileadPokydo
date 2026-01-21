// SSO Settings JavaScript
// Handles provider selection, form validation, change tracking, and save functionality

document.addEventListener('DOMContentLoaded', function() {
    // Get data from hidden element
    const ssoDataEl = document.getElementById('ssoData');
    if (!ssoDataEl) return; // Not on settings page or not an owner

    // Current saved values from server
    const currentProvider = ssoDataEl.dataset.currentProvider;
    const hasAuth0Secret = ssoDataEl.dataset.hasAuth0Secret === 'true';
    const hasAzureSecret = ssoDataEl.dataset.hasAzureSecret === 'true';
    const hasGoogleSecret = ssoDataEl.dataset.hasGoogleSecret === 'true';
    const hasOktaSecret = ssoDataEl.dataset.hasOktaSecret === 'true';

    // Initial values for change detection
    const initialValues = {
        provider: currentProvider,
        // Password policy
        passwordPolicyEnabled: ssoDataEl.dataset.passwordPolicyEnabled === 'true',
        passwordPolicyExpiration: ssoDataEl.dataset.passwordPolicyExpiration,
        // Auth0
        auth0Domain: ssoDataEl.dataset.auth0Domain || '',
        auth0ClientId: ssoDataEl.dataset.auth0ClientId || '',
        // Azure
        azureTenantId: ssoDataEl.dataset.azureTenantId || '',
        azureClientId: ssoDataEl.dataset.azureClientId || '',
        // Google
        googleClientId: ssoDataEl.dataset.googleClientId || '',
        googleHdDomain: ssoDataEl.dataset.googleHdDomain || '',
        // Okta
        oktaDomain: ssoDataEl.dataset.oktaDomain || '',
        oktaClientId: ssoDataEl.dataset.oktaClientId || '',
        oktaAuthServerId: ssoDataEl.dataset.oktaAuthServerId || ''
    };

    // DOM Elements
    const providerRadios = document.querySelectorAll('input[name="ssoProvider"]');
    const passwordConfigSection = document.getElementById('passwordConfigSection');
    const auth0ConfigSection = document.getElementById('auth0ConfigSection');
    const azureConfigSection = document.getElementById('azureConfigSection');
    const googleConfigSection = document.getElementById('googleConfigSection');
    const oktaConfigSection = document.getElementById('oktaConfigSection');
    const ssoActionButtons = document.getElementById('ssoActionButtons');
    const testSSOConnectionBtn = document.getElementById('testSSOConnection');
    const saveSSOConfigBtn = document.getElementById('saveSSOConfig');
    const ssoTestResult = document.getElementById('ssoTestResult');

    // Password policy elements
    const passwordExpirationEnabled = document.getElementById('passwordExpirationEnabled');
    const policyEnabledHidden = document.getElementById('policyEnabledHidden');
    const expirationRadios = document.querySelectorAll('input[name="passwordPolicy[expirationDays]"]');

    // Modal Elements
    const ssoConfirmModal = document.getElementById('ssoConfirmModal');
    const ssoConfirmInput = document.getElementById('ssoConfirmInput');
    const confirmSSOChangeBtn = document.getElementById('confirmSSOChange');

    let pendingConfig = null; // Store config to save after confirmation

    // Show/hide config sections based on provider selection
    function updateConfigSections(provider) {
        // Hide all config sections
        if (passwordConfigSection) passwordConfigSection.style.display = 'none';
        if (auth0ConfigSection) auth0ConfigSection.style.display = 'none';
        if (azureConfigSection) azureConfigSection.style.display = 'none';
        if (googleConfigSection) googleConfigSection.style.display = 'none';
        if (oktaConfigSection) oktaConfigSection.style.display = 'none';

        // Show the relevant section
        if (provider === 'password' && passwordConfigSection) {
            passwordConfigSection.style.display = 'block';
            // Hide test button for password
            if (testSSOConnectionBtn) {
                testSSOConnectionBtn.style.display = 'none';
            }
        } else if (provider === 'auth0' && auth0ConfigSection) {
            auth0ConfigSection.style.display = 'block';
            if (testSSOConnectionBtn) testSSOConnectionBtn.style.display = 'inline-block';
        } else if (provider === 'azure' && azureConfigSection) {
            azureConfigSection.style.display = 'block';
            if (testSSOConnectionBtn) testSSOConnectionBtn.style.display = 'inline-block';
        } else if (provider === 'google' && googleConfigSection) {
            googleConfigSection.style.display = 'block';
            if (testSSOConnectionBtn) testSSOConnectionBtn.style.display = 'inline-block';
        } else if (provider === 'okta' && oktaConfigSection) {
            oktaConfigSection.style.display = 'block';
            if (testSSOConnectionBtn) testSSOConnectionBtn.style.display = 'inline-block';
        }

        // Update button states based on changes and validation
        updateButtonStates();
    }

    // Check if there are any changes from initial values
    function hasChanges() {
        const selectedProvider = document.querySelector('input[name="ssoProvider"]:checked')?.value;

        // Provider changed
        if (selectedProvider !== initialValues.provider) {
            return true;
        }

        // Check changes based on current provider
        if (selectedProvider === 'password') {
            // Check password policy changes
            const currentEnabled = passwordExpirationEnabled?.checked;
            const currentExpiration = document.querySelector('input[name="passwordPolicy[expirationDays]"]:checked')?.value;

            if (currentEnabled !== initialValues.passwordPolicyEnabled) {
                return true;
            }
            if (currentExpiration !== initialValues.passwordPolicyExpiration) {
                return true;
            }
        } else if (selectedProvider === 'auth0') {
            const domain = document.getElementById('auth0Domain')?.value?.trim() || '';
            const clientId = document.getElementById('auth0ClientId')?.value?.trim() || '';
            const clientSecret = document.getElementById('auth0ClientSecret')?.value?.trim() || '';

            if (domain !== initialValues.auth0Domain) return true;
            if (clientId !== initialValues.auth0ClientId) return true;
            if (clientSecret) return true; // Any new secret is a change
        } else if (selectedProvider === 'azure') {
            const tenantId = document.getElementById('azureTenantId')?.value?.trim() || '';
            const clientId = document.getElementById('azureClientId')?.value?.trim() || '';
            const clientSecret = document.getElementById('azureClientSecret')?.value?.trim() || '';

            if (tenantId !== initialValues.azureTenantId) return true;
            if (clientId !== initialValues.azureClientId) return true;
            if (clientSecret) return true; // Any new secret is a change
        } else if (selectedProvider === 'google') {
            const clientId = document.getElementById('googleClientId')?.value?.trim() || '';
            const clientSecret = document.getElementById('googleClientSecret')?.value?.trim() || '';
            const hdDomain = document.getElementById('googleHdDomain')?.value?.trim() || '';

            if (clientId !== initialValues.googleClientId) return true;
            if (hdDomain !== initialValues.googleHdDomain) return true;
            if (clientSecret) return true; // Any new secret is a change
        } else if (selectedProvider === 'okta') {
            const domain = document.getElementById('oktaDomain')?.value?.trim() || '';
            const clientId = document.getElementById('oktaClientId')?.value?.trim() || '';
            const clientSecret = document.getElementById('oktaClientSecret')?.value?.trim() || '';
            const authServerId = document.getElementById('oktaAuthServerId')?.value?.trim() || '';

            if (domain !== initialValues.oktaDomain) return true;
            if (clientId !== initialValues.oktaClientId) return true;
            if (authServerId !== initialValues.oktaAuthServerId) return true;
            if (clientSecret) return true; // Any new secret is a change
        }

        return false;
    }

    // Validate SSO form fields (check if required fields are filled)
    function isFormValid() {
        const selectedProvider = document.querySelector('input[name="ssoProvider"]:checked')?.value;

        // Password is always valid (no required fields beyond what's already filled)
        if (selectedProvider === 'password') {
            return true;
        }

        if (selectedProvider === 'auth0') {
            const domain = document.getElementById('auth0Domain')?.value?.trim();
            const clientId = document.getElementById('auth0ClientId')?.value?.trim();
            const clientSecret = document.getElementById('auth0ClientSecret')?.value?.trim();
            // Secret is valid if there's a new value OR there's an existing saved secret
            const hasValidSecret = clientSecret || (currentProvider === 'auth0' && hasAuth0Secret);
            return domain && clientId && hasValidSecret;
        } else if (selectedProvider === 'azure') {
            const tenantId = document.getElementById('azureTenantId')?.value?.trim();
            const clientId = document.getElementById('azureClientId')?.value?.trim();
            const clientSecret = document.getElementById('azureClientSecret')?.value?.trim();
            const hasValidSecret = clientSecret || (currentProvider === 'azure' && hasAzureSecret);
            return tenantId && clientId && hasValidSecret;
        } else if (selectedProvider === 'google') {
            const clientId = document.getElementById('googleClientId')?.value?.trim();
            const clientSecret = document.getElementById('googleClientSecret')?.value?.trim();
            const hasValidSecret = clientSecret || (currentProvider === 'google' && hasGoogleSecret);
            return clientId && hasValidSecret;
        } else if (selectedProvider === 'okta') {
            const domain = document.getElementById('oktaDomain')?.value?.trim();
            const clientId = document.getElementById('oktaClientId')?.value?.trim();
            const clientSecret = document.getElementById('oktaClientSecret')?.value?.trim();
            const hasValidSecret = clientSecret || (currentProvider === 'okta' && hasOktaSecret);
            return domain && clientId && hasValidSecret;
        }

        return false;
    }

    // Update button states based on changes and validation
    function updateButtonStates() {
        const selectedProvider = document.querySelector('input[name="ssoProvider"]:checked')?.value;
        const changed = hasChanges();
        const valid = isFormValid();

        // Test button: enabled only for SSO providers when form is valid
        if (testSSOConnectionBtn) {
            testSSOConnectionBtn.disabled = selectedProvider === 'password' || !valid;
        }

        // Save button: enabled only when there are changes AND form is valid
        if (saveSSOConfigBtn) {
            saveSSOConfigBtn.disabled = !changed || !valid;
        }
    }

    // Get current config values
    function getCurrentConfig() {
        const provider = document.querySelector('input[name="ssoProvider"]:checked')?.value;
        const config = {};

        if (provider === 'password') {
            // Include password policy settings
            config.passwordPolicyEnabled = passwordExpirationEnabled?.checked ? 'true' : 'false';
            config.passwordPolicyExpiration = document.querySelector('input[name="passwordPolicy[expirationDays]"]:checked')?.value || '90';
        } else if (provider === 'auth0') {
            config.auth0Domain = document.getElementById('auth0Domain')?.value?.trim();
            config.auth0ClientId = document.getElementById('auth0ClientId')?.value?.trim();
            const secret = document.getElementById('auth0ClientSecret')?.value?.trim();
            config.auth0ClientSecret = secret || (hasAuth0Secret ? '***********' : '');
        } else if (provider === 'azure') {
            config.azureTenantId = document.getElementById('azureTenantId')?.value?.trim();
            config.azureClientId = document.getElementById('azureClientId')?.value?.trim();
            const secret = document.getElementById('azureClientSecret')?.value?.trim();
            config.azureClientSecret = secret || (hasAzureSecret ? '***********' : '');
        } else if (provider === 'google') {
            config.googleClientId = document.getElementById('googleClientId')?.value?.trim();
            const secret = document.getElementById('googleClientSecret')?.value?.trim();
            config.googleClientSecret = secret || (hasGoogleSecret ? '***********' : '');
            config.googleHdDomain = document.getElementById('googleHdDomain')?.value?.trim();
        } else if (provider === 'okta') {
            config.oktaDomain = document.getElementById('oktaDomain')?.value?.trim();
            config.oktaClientId = document.getElementById('oktaClientId')?.value?.trim();
            const secret = document.getElementById('oktaClientSecret')?.value?.trim();
            config.oktaClientSecret = secret || (hasOktaSecret ? '***********' : '');
            config.oktaAuthServerId = document.getElementById('oktaAuthServerId')?.value?.trim();
        }

        return { provider, config };
    }

    // Test SSO connection
    async function testSSOConnection() {
        const { provider, config } = getCurrentConfig();

        if (ssoTestResult) {
            ssoTestResult.innerHTML = '<span class="text-info">Testing connection...</span>';
        }

        try {
            const response = await fetch('/user/settings/sso/test', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ provider, config })
            });

            const result = await response.json();

            if (result.success) {
                if (ssoTestResult) {
                    ssoTestResult.innerHTML = `<span class="text-success">${result.message}</span>`;
                }
            } else {
                if (ssoTestResult) {
                    ssoTestResult.innerHTML = `<span class="text-danger">${result.message}</span>`;
                }
            }
        } catch (error) {
            console.error('Test connection error:', error);
            if (ssoTestResult) {
                ssoTestResult.innerHTML = '<span class="text-danger">Failed to test connection. Please try again.</span>';
            }
        }
    }

    // Show confirmation modal
    function showConfirmationModal() {
        pendingConfig = getCurrentConfig();

        // Reset modal state
        if (ssoConfirmInput) {
            ssoConfirmInput.value = '';
        }
        if (confirmSSOChangeBtn) {
            confirmSSOChangeBtn.disabled = true;
        }

        // Show modal
        const modal = new bootstrap.Modal(ssoConfirmModal);
        modal.show();
    }

    // Save SSO configuration
    async function saveSSOConfiguration() {
        if (!pendingConfig) return;

        try {
            // Create a form and submit it (to handle the PUT method override)
            const form = document.createElement('form');
            form.method = 'POST';
            form.action = '/user/settings/sso?_method=PUT';

            // Add provider field
            const providerInput = document.createElement('input');
            providerInput.type = 'hidden';
            providerInput.name = 'provider';
            providerInput.value = pendingConfig.provider;
            form.appendChild(providerInput);

            // Add config fields
            for (const [key, value] of Object.entries(pendingConfig.config)) {
                if (value !== undefined && value !== null) {
                    const input = document.createElement('input');
                    input.type = 'hidden';
                    input.name = `config[${key}]`;
                    input.value = value;
                    form.appendChild(input);
                }
            }

            document.body.appendChild(form);
            form.submit();
        } catch (error) {
            console.error('Save error:', error);
            alert('Failed to save SSO configuration. Please try again.');
        }
    }

    // Event Listeners

    // Provider selection change - just update UI, no modal
    providerRadios.forEach(radio => {
        radio.addEventListener('change', function() {
            updateConfigSections(this.value);
            // Clear test result
            if (ssoTestResult) {
                ssoTestResult.innerHTML = '';
            }
        });
    });

    // SSO field input changes
    const ssoFields = document.querySelectorAll('.sso-field');
    ssoFields.forEach(field => {
        field.addEventListener('input', updateButtonStates);
    });

    // Google hosted domain field (optional, so also needs listener)
    const googleHdDomain = document.getElementById('googleHdDomain');
    if (googleHdDomain) {
        googleHdDomain.addEventListener('input', updateButtonStates);
    }

    // Okta auth server ID field (optional, so also needs listener)
    const oktaAuthServerId = document.getElementById('oktaAuthServerId');
    if (oktaAuthServerId) {
        oktaAuthServerId.addEventListener('input', updateButtonStates);
    }

    // Password policy toggle
    if (passwordExpirationEnabled) {
        passwordExpirationEnabled.addEventListener('change', function() {
            // Update hidden input for form submission
            if (policyEnabledHidden) {
                policyEnabledHidden.value = this.checked ? 'true' : 'false';
            }
            updateButtonStates();
        });
    }

    // Password policy expiration radio buttons
    expirationRadios.forEach(radio => {
        radio.addEventListener('change', updateButtonStates);
    });

    // Test connection button
    if (testSSOConnectionBtn) {
        testSSOConnectionBtn.addEventListener('click', testSSOConnection);
    }

    // Save button - always shows confirmation modal
    if (saveSSOConfigBtn) {
        saveSSOConfigBtn.addEventListener('click', showConfirmationModal);
    }

    // Confirmation input
    if (ssoConfirmInput) {
        ssoConfirmInput.addEventListener('input', function() {
            if (confirmSSOChangeBtn) {
                confirmSSOChangeBtn.disabled = this.value.toLowerCase() !== 'switch';
            }
        });
    }

    // Confirm button in modal
    if (confirmSSOChangeBtn) {
        confirmSSOChangeBtn.addEventListener('click', function() {
            // Close modal
            const modalEl = bootstrap.Modal.getInstance(ssoConfirmModal);
            if (modalEl) {
                modalEl.hide();
            }

            // Save the configuration
            saveSSOConfiguration();
        });
    }

    // Reset modal state when hidden
    if (ssoConfirmModal) {
        ssoConfirmModal.addEventListener('hidden.bs.modal', function() {
            if (ssoConfirmInput) {
                ssoConfirmInput.value = '';
            }
            if (confirmSSOChangeBtn) {
                confirmSSOChangeBtn.disabled = true;
            }
            pendingConfig = null;
        });
    }

    // Initialize - buttons start disabled (no changes yet)
    updateButtonStates();
});
