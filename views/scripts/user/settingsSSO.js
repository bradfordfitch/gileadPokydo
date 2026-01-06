// SSO Settings JavaScript
// Handles provider selection, form validation, and save functionality

document.addEventListener('DOMContentLoaded', function() {
    // Get data from hidden element
    const ssoDataEl = document.getElementById('ssoData');
    if (!ssoDataEl) return; // Not on settings page or not an owner

    const currentProvider = ssoDataEl.dataset.currentProvider;
    const hasAuth0Secret = ssoDataEl.dataset.hasAuth0Secret === 'true';
    const hasAzureSecret = ssoDataEl.dataset.hasAzureSecret === 'true';
    const hasGoogleSecret = ssoDataEl.dataset.hasGoogleSecret === 'true';

    // DOM Elements
    const providerRadios = document.querySelectorAll('input[name="ssoProvider"]');
    const passwordConfigSection = document.getElementById('passwordConfigSection');
    const auth0ConfigSection = document.getElementById('auth0ConfigSection');
    const azureConfigSection = document.getElementById('azureConfigSection');
    const googleConfigSection = document.getElementById('googleConfigSection');
    const ssoActionButtons = document.getElementById('ssoActionButtons');
    const testSSOConnectionBtn = document.getElementById('testSSOConnection');
    const saveSSOConfigBtn = document.getElementById('saveSSOConfig');
    const ssoTestResult = document.getElementById('ssoTestResult');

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

        // Show the relevant section
        if (provider === 'password' && passwordConfigSection) {
            passwordConfigSection.style.display = 'block';
            if (ssoActionButtons) ssoActionButtons.style.display = 'none';
        } else if (provider === 'auth0' && auth0ConfigSection) {
            auth0ConfigSection.style.display = 'block';
            if (ssoActionButtons) ssoActionButtons.style.display = 'block';
        } else if (provider === 'azure' && azureConfigSection) {
            azureConfigSection.style.display = 'block';
            if (ssoActionButtons) ssoActionButtons.style.display = 'block';
        } else if (provider === 'google' && googleConfigSection) {
            googleConfigSection.style.display = 'block';
            if (ssoActionButtons) ssoActionButtons.style.display = 'block';
        }

        // Validate form and update button states
        validateSSOForm();
    }

    // Validate SSO form fields
    function validateSSOForm() {
        const selectedProvider = document.querySelector('input[name="ssoProvider"]:checked')?.value;

        if (selectedProvider === 'password') {
            return true; // Password doesn't need SSO validation
        }

        let isValid = false;

        if (selectedProvider === 'auth0') {
            const domain = document.getElementById('auth0Domain')?.value?.trim();
            const clientId = document.getElementById('auth0ClientId')?.value?.trim();
            const clientSecret = document.getElementById('auth0ClientSecret')?.value?.trim();
            // Secret is valid if there's a new value OR there's an existing saved secret
            const hasValidSecret = clientSecret || (currentProvider === 'auth0' && hasAuth0Secret);
            isValid = domain && clientId && hasValidSecret;
        } else if (selectedProvider === 'azure') {
            const tenantId = document.getElementById('azureTenantId')?.value?.trim();
            const clientId = document.getElementById('azureClientId')?.value?.trim();
            const clientSecret = document.getElementById('azureClientSecret')?.value?.trim();
            const hasValidSecret = clientSecret || (currentProvider === 'azure' && hasAzureSecret);
            isValid = tenantId && clientId && hasValidSecret;
        } else if (selectedProvider === 'google') {
            const clientId = document.getElementById('googleClientId')?.value?.trim();
            const clientSecret = document.getElementById('googleClientSecret')?.value?.trim();
            const hasValidSecret = clientSecret || (currentProvider === 'google' && hasGoogleSecret);
            isValid = clientId && hasValidSecret;
        }

        // Update button states
        if (testSSOConnectionBtn) {
            testSSOConnectionBtn.disabled = !isValid;
        }
        if (saveSSOConfigBtn) {
            saveSSOConfigBtn.disabled = !isValid;
        }

        return isValid;
    }

    // Get current config values
    function getCurrentConfig() {
        const provider = document.querySelector('input[name="ssoProvider"]:checked')?.value;
        const config = {};

        if (provider === 'auth0') {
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
                if (value) {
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

    // Track pending provider change (for cancellation)
    let pendingProviderSwitch = null;

    // Event Listeners

    // Provider selection change
    providerRadios.forEach(radio => {
        radio.addEventListener('change', function() {
            const newProvider = this.value;

            // Check if switching FROM an SSO provider TO password (or any other provider)
            const isSwitchingFromSSO = (currentProvider === 'auth0' || currentProvider === 'azure' || currentProvider === 'google');
            const isDifferentProvider = newProvider !== currentProvider;

            // Always show confirmation when switching away from current SSO provider
            if (isSwitchingFromSSO && isDifferentProvider) {
                // Store the pending switch
                pendingProviderSwitch = newProvider;
                pendingConfig = { provider: newProvider, config: {} };

                // Reset modal state
                if (ssoConfirmInput) {
                    ssoConfirmInput.value = '';
                }
                if (confirmSSOChangeBtn) {
                    confirmSSOChangeBtn.disabled = true;
                }

                // Show confirmation modal
                const modal = new bootstrap.Modal(ssoConfirmModal);
                modal.show();
                return;
            }

            updateConfigSections(newProvider);
            // Clear test result
            if (ssoTestResult) {
                ssoTestResult.innerHTML = '';
            }
        });
    });

    // SSO field input changes
    const ssoFields = document.querySelectorAll('.sso-field');
    ssoFields.forEach(field => {
        field.addEventListener('input', validateSSOForm);
    });

    // Google hosted domain field (optional, so also needs listener)
    const googleHdDomain = document.getElementById('googleHdDomain');
    if (googleHdDomain) {
        googleHdDomain.addEventListener('input', validateSSOForm);
    }

    // Test connection button
    if (testSSOConnectionBtn) {
        testSSOConnectionBtn.addEventListener('click', testSSOConnection);
    }

    // Save button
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
            // Clear the pending switch flag so modal close handler doesn't revert
            const confirmedSwitch = pendingProviderSwitch;
            pendingProviderSwitch = null;

            // Close modal
            const modalEl = bootstrap.Modal.getInstance(ssoConfirmModal);
            if (modalEl) {
                modalEl.hide();
            }

            // If switching to a new SSO provider (not password), update the UI first
            if (confirmedSwitch && confirmedSwitch !== 'password') {
                updateConfigSections(confirmedSwitch);
            }

            // Save the configuration
            saveSSOConfiguration();
        });
    }

    // Reset modal state when hidden (cancel behavior)
    if (ssoConfirmModal) {
        ssoConfirmModal.addEventListener('hidden.bs.modal', function() {
            if (ssoConfirmInput) {
                ssoConfirmInput.value = '';
            }
            if (confirmSSOChangeBtn) {
                confirmSSOChangeBtn.disabled = true;
            }

            // If there was a pending provider switch that wasn't confirmed, revert the radio selection
            if (pendingProviderSwitch) {
                // Revert to the current provider
                const currentRadio = document.getElementById(`provider${currentProvider.charAt(0).toUpperCase() + currentProvider.slice(1)}`);
                if (currentRadio) {
                    currentRadio.checked = true;
                }
                pendingProviderSwitch = null;
                pendingConfig = null;
            }
        });
    }

    // Initialize
    validateSSOForm();
});
