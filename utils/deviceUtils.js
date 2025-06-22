const crypto = require('crypto');
const { UAParser } = require('ua-parser-js');
const { User } = require('../models/user'); // Import User model
const sgMail = require('@sendgrid/mail');

/**
 * Generates a cryptographically secure device token
 * Uses 32 random bytes converted to hexadecimal string (64 characters)
 * 
 * @returns {string} A unique 64-character hexadecimal device token
 */
function generateDeviceToken() {
  try {
    const token = crypto.randomBytes(32).toString('hex');
    
    if (!token || token.length !== 64) {
      throw new Error('Failed to generate valid device token');
    }
    
    return token;
  } catch (error) {
    console.error('Device token generation failed:', error.message);
    throw new Error('Unable to generate device token');
  }
}

/**
 * Generates a consistent device fingerprint from request headers
 * Uses ua-parser-js to extract browser, OS, and device information
 * 
 * @param {Object} req - Express request object
 * @returns {string} JSON string representing device fingerprint
 */
function generateDeviceFingerprint(req) {
  try {
    const userAgent = req.headers['user-agent'] || '';
    
    if (!userAgent) {
      return JSON.stringify({
        browser: 'Unknown Browser',
        os: 'Unknown OS', 
        device: 'unknown'
      });
    }
    
    const parser = new UAParser(userAgent);
    const result = parser.getResult();
    
    const fingerprint = {
      browser: result.browser.name && result.browser.version 
        ? `${result.browser.name} ${result.browser.version.split('.')[0]}.0`
        : 'Unknown Browser',
      os: result.os.name && result.os.version
        ? `${result.os.name} ${result.os.version}`
        : 'Unknown OS',
      device: result.device.type || 'desktop'
    };
    
    if (!fingerprint.browser || !fingerprint.os || !fingerprint.device) {
      throw new Error('Incomplete device fingerprint generated');
    }
    
    return JSON.stringify(fingerprint);
    
  } catch (error) {
    console.error('Device fingerprint generation failed:', error.message);
    
    return JSON.stringify({
      browser: 'Unknown Browser',
      os: 'Unknown OS',
      device: 'unknown'
    });
  }
}

/**
 * Generates a user-friendly device name from user agent with timestamp
 * Creates readable names like "Chrome on Windows (Dec 15, 2024)" 
 * Users can rename these later in device management UI
 * 
 * @param {string} userAgent - User agent string from request headers
 * @param {Date} [registrationDate] - Optional date for timestamp (defaults to now)
 * @returns {string} Human-readable device name with date
 */
function generateDeviceName(userAgent, registrationDate = new Date()) {
  try {
    if (!userAgent) {
      return `Unknown Device (${formatDeviceDate(registrationDate)})`;
    }
    
    const parser = new UAParser(userAgent);
    const result = parser.getResult();
    
    // Get browser name (fallback to 'Browser')
    const browserName = result.browser.name || 'Browser';
    
    // Get OS name with device-specific logic
    let osName = result.os.name || 'Unknown OS';
    
    let baseName;
    
    // Special handling for mobile devices
    if (result.device.type === 'mobile') {
      if (result.device.vendor && result.device.model) {
        // For specific devices like "Apple iPhone"
        baseName = `${browserName} on ${result.device.vendor} ${result.device.model}`;
      } else if (osName === 'iOS') {
        baseName = `${browserName} on iPhone`;
      } else if (osName === 'Android') {
        baseName = `${browserName} on Android`;
      } else {
        baseName = `${browserName} on Mobile`;
      }
    }
    // Special handling for tablets
    else if (result.device.type === 'tablet') {
      if (osName === 'iOS') {
        baseName = `${browserName} on iPad`;
      } else if (osName === 'Android') {
        baseName = `${browserName} on Android Tablet`;
      } else {
        baseName = `${browserName} on Tablet`;
      }
    }
    // Desktop/laptop devices - use OS name
    else {
      if (osName === 'Mac OS') {
        osName = 'macOS';
      }
      baseName = `${browserName} on ${osName}`;
    }
    
    // Add timestamp to help distinguish similar devices
    const dateStr = formatDeviceDate(registrationDate);
    return `${baseName} (${dateStr})`;
    
  } catch (error) {
    console.error('Device name generation failed:', error.message);
    return `Unknown Device (${formatDeviceDate(registrationDate)})`;
  }
}

/**
 * Formats a date for device naming (e.g., "Dec 15, 2024")
 * 
 * @param {Date} date - Date to format
 * @returns {string} Formatted date string
 */
function formatDeviceDate(date) {
  try {
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    });
  } catch (error) {
    return 'Unknown Date';
  }
}

/**
 * Finds a user by their device token
 * Searches through all users' devices array to find matching token
 * 
 * @param {string} token - Device token to search for
 * @returns {Promise<Object|null>} User object if found, null if not found
 * 
 * @example
 * const user = await findUserByDeviceToken('a1b2c3d4...');
 * if (user) {
 *   console.log('Found user:', user.email);
 * }
 */
async function findUserByDeviceToken(token) {
  try {
    // Validate input
    if (!token || typeof token !== 'string' || token.length !== 64) {
      console.warn('Invalid device token provided to findUserByDeviceToken');
      return null;
    }
    
    // Find user with device that has the matching token
    // Using MongoDB's dot notation to search in array subdocuments
    const user = await User.findOne({ 'devices.deviceToken': token })
      .populate('account') // Populate company info if needed
      .exec();
    
    if (!user) {
      return null;
    }
    
    // Optional: Update the last activity for the specific device
    // This could be done here or in a separate function
    const deviceIndex = user.devices.findIndex(device => device.deviceToken === token);
    if (deviceIndex !== -1) {
      user.devices[deviceIndex].lastActivity = new Date();
      // Note: We're not saving here to avoid side effects in a "find" function
      // The calling code should handle saving if needed
    }
    
    return user;
    
  } catch (error) {
    console.error('Database error in findUserByDeviceToken:', error.message);
    return null;
  }
}

/**
 * Checks if user has reached the device limit (3 devices)
 * 
 * @param {Object} user - User document from database
 * @returns {boolean} True if user has 3 or more devices
 * 
 * @example
 * if (isDeviceLimitReached(user)) {
 *   // Show device management modal
 * }
 */
function isDeviceLimitReached(user) {
  try {
    if (!user || !user.devices) {
      return false;
    }
    
    // Check if user has 3 or more devices
    return user.devices.length >= 3;
    
  } catch (error) {
    console.error('Error checking device limit:', error.message);
    return false; // Default to allowing device if error
  }
}

/**
 * Deactivates all devices for a user (sets isActive: false)
 * Useful when forcing logout from all devices or switching active device
 * 
 * @param {Object} user - User document from database
 * @returns {Promise<boolean>} True if successful, false if error
 * 
 * @example
 * await deactivateAllDevices(user);
 * // Now user has no active devices
 */
async function deactivateAllDevices(user) {
  try {
    if (!user || !user.devices) {
      console.warn('Invalid user provided to deactivateAllDevices');
      return false;
    }
    
    // Set all devices to inactive
    user.devices.forEach(device => {
      device.isActive = false;
    });
    
    // Clear the active device token
    user.activeDevice = null;
    
    // Save changes to database
    await user.save();
    
    return true;
    
  } catch (error) {
    console.error('Error deactivating all devices:', error.message);
    return false;
  }
}

/**
 * Sets a specific device as active and deactivates all others
 * Ensures only one device is active at a time per user
 * 
 * @param {Object} user - User document from database
 * @param {string} deviceToken - Token of device to make active
 * @returns {Promise<boolean>} True if successful, false if device not found or error
 * 
 * @example
 * const success = await setActiveDevice(user, deviceToken);
 * if (success) {
 *   // Device is now active, others are inactive
 * }
 */
async function setActiveDevice(user, deviceToken) {
  try {
    if (!user || !user.devices) {
      console.warn('Invalid user provided to setActiveDevice');
      return false;
    }
    
    if (!deviceToken || typeof deviceToken !== 'string' || deviceToken.length !== 64) {
      console.warn('Invalid device token provided to setActiveDevice');
      return false;
    }
    
    // Find the device with the matching token
    const targetDevice = user.devices.find(device => device.deviceToken === deviceToken);
    
    if (!targetDevice) {
      console.warn('Device token not found in user devices');
      return false;
    }
    
    // Deactivate all devices first
    user.devices.forEach(device => {
      device.isActive = false;
    });
    
    // Activate the target device
    targetDevice.isActive = true;
    targetDevice.lastActivity = new Date();
    
    // Set the active device token on user
    user.activeDevice = deviceToken;
    user.lastActivity = new Date();
    
    // Save changes to database
    await user.save();
    
    return true;
    
  } catch (error) {
    console.error('Error setting active device:', error.message);
    return false;
  }
}

/**
 * Updates the last activity timestamp for a specific device
 * Called on each authenticated request to track device usage
 * 
 * @param {Object} user - User document from database
 * @param {string} deviceToken - Token of device to update
 * @returns {Promise<boolean>} True if successful, false if error
 * 
 * @example
 * await updateDeviceActivity(user, req.cookies.deviceToken);
 */
async function updateDeviceActivity(user, deviceToken) {
  try {
    if (!user || !user.devices || !deviceToken) {
      return false;
    }
    
    const device = user.devices.find(d => d.deviceToken === deviceToken);
    if (!device) {
      return false;
    }
    
    // Update device and user activity timestamps
    device.lastActivity = new Date();
    user.lastActivity = new Date();
    
    // Save changes
    await user.save();
    
    return true;
    
  } catch (error) {
    console.error('Error updating device activity:', error.message);
    return false;
  }
}

/**
 * Removes a specific device from user's device list
 * Used when user removes a device or when cleaning up old devices
 * 
 * @param {Object} user - User document from database  
 * @param {string} deviceToken - Token of device to remove
 * @returns {Promise<boolean>} True if successful, false if error
 * 
 * @example
 * const removed = await removeDevice(user, deviceToken);
 * if (removed) {
 *   // Device was successfully removed
 * }
 */
async function removeDevice(user, deviceToken) {
  try {
    if (!user || !user.devices || !deviceToken) {
      return false;
    }
    
    const initialLength = user.devices.length;
    
    // Remove the device from the array
    user.devices = user.devices.filter(device => device.deviceToken !== deviceToken);
    
    // If this was the active device, clear active device
    if (user.activeDevice === deviceToken) {
      user.activeDevice = null;
    }
    
    // Check if a device was actually removed
    if (user.devices.length === initialLength) {
      console.warn('Device token not found when trying to remove');
      return false;
    }
    
    // Save changes
    await user.save();
    
    return true;
    
  } catch (error) {
    console.error('Error removing device:', error.message);
    return false;
  }
}

/**
 * Generates a cryptographically secure device token
 * Uses 32 random bytes converted to hexadecimal string (64 characters)
 * 
 * @returns {string} A unique 64-character hexadecimal device token
 */
function generateDeviceToken() {
  try {
    const token = crypto.randomBytes(32).toString('hex');
    
    if (!token || token.length !== 64) {
      throw new Error('Failed to generate valid device token');
    }
    
    return token;
  } catch (error) {
    console.error('Device token generation failed:', error.message);
    throw new Error('Unable to generate device token');
  }
}

/**
 * Generates a consistent device fingerprint from request headers
 * Uses ua-parser-js to extract browser, OS, and device information
 * 
 * @param {Object} req - Express request object
 * @returns {string} JSON string representing device fingerprint
 */
function generateDeviceFingerprint(req) {
  try {
    const userAgent = req.headers['user-agent'] || '';
    
    if (!userAgent) {
      return JSON.stringify({
        browser: 'Unknown Browser',
        os: 'Unknown OS', 
        device: 'unknown'
      });
    }
    
    const parser = new UAParser(userAgent);
    const result = parser.getResult();
    
    const fingerprint = {
      browser: result.browser.name && result.browser.version 
        ? `${result.browser.name} ${result.browser.version.split('.')[0]}.0`
        : 'Unknown Browser',
      os: result.os.name && result.os.version
        ? `${result.os.name} ${result.os.version}`
        : 'Unknown OS',
      device: result.device.type || 'desktop'
    };
    
    if (!fingerprint.browser || !fingerprint.os || !fingerprint.device) {
      throw new Error('Incomplete device fingerprint generated');
    }
    
    return JSON.stringify(fingerprint);
    
  } catch (error) {
    console.error('Device fingerprint generation failed:', error.message);
    
    return JSON.stringify({
      browser: 'Unknown Browser',
      os: 'Unknown OS',
      device: 'unknown'
    });
  }
}

/**
 * Generates a user-friendly device name from user agent with timestamp
 * Creates readable names like "Chrome on Windows (Dec 15, 2024)" 
 * Users can rename these later in device management UI
 * 
 * @param {string} userAgent - User agent string from request headers
 * @param {Date} [registrationDate] - Optional date for timestamp (defaults to now)
 * @returns {string} Human-readable device name with date
 */
function generateDeviceName(userAgent, registrationDate = new Date()) {
  try {
    if (!userAgent) {
      return `Unknown Device (${formatDeviceDate(registrationDate)})`;
    }
    
    const parser = new UAParser(userAgent);
    const result = parser.getResult();
    
    // Get browser name (fallback to 'Browser')
    const browserName = result.browser.name || 'Browser';
    
    // Get OS name with device-specific logic
    let osName = result.os.name || 'Unknown OS';
    
    let baseName;
    
    // Special handling for mobile devices
    if (result.device.type === 'mobile') {
      if (result.device.vendor && result.device.model) {
        // For specific devices like "Apple iPhone"
        baseName = `${browserName} on ${result.device.vendor} ${result.device.model}`;
      } else if (osName === 'iOS') {
        baseName = `${browserName} on iPhone`;
      } else if (osName === 'Android') {
        baseName = `${browserName} on Android`;
      } else {
        baseName = `${browserName} on Mobile`;
      }
    }
    // Special handling for tablets
    else if (result.device.type === 'tablet') {
      if (osName === 'iOS') {
        baseName = `${browserName} on iPad`;
      } else if (osName === 'Android') {
        baseName = `${browserName} on Android Tablet`;
      } else {
        baseName = `${browserName} on Tablet`;
      }
    }
    // Desktop/laptop devices - use OS name
    else {
      if (osName === 'Mac OS') {
        osName = 'macOS';
      }
      baseName = `${browserName} on ${osName}`;
    }
    
    // Add timestamp to help distinguish similar devices
    const dateStr = formatDeviceDate(registrationDate);
    return `${baseName} (${dateStr})`;
    
  } catch (error) {
    console.error('Device name generation failed:', error.message);
    return `Unknown Device (${formatDeviceDate(registrationDate)})`;
  }
}

/**
 * Formats a date for device naming (e.g., "Dec 15, 2024")
 * 
 * @param {Date} date - Date to format
 * @returns {string} Formatted date string
 */
function formatDeviceDate(date) {
  try {
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    });
  } catch (error) {
    return 'Unknown Date';
  }
}

// Helper function for device-related logouts
// Helper function for device-related logouts
const handleDeviceLogout = (req, res, message) => {
  // DON'T clear device token cookie - preserve device identity
  // This allows the browser to re-login to the same device entry
  
  // Just log out the session
  if (req.isAuthenticated()) {
    req.logout((err) => {
      if (err) console.error('Logout error:', err);
    });
  }
  
  req.flash('error', message);
  return res.redirect('/login');
};

// Middleware to check device token and handle device verification
const checkDevice = async (req, res, next) => {
  // Check if user is authenticated first
  if (!req.isAuthenticated()) {
    req.flash('error', 'Please sign in.');
    return res.redirect('/login');
  }

  try {
    // Get device token from httpOnly cookie
    const deviceToken = req.cookies.deviceToken;
    
    if (!deviceToken) {
      console.log('No device token found in cookies');
      return handleDeviceLogout(req, res, 'Please sign in again to verify your device.');
    }

    // Find user by device token
    const user = await findUserByDeviceToken(deviceToken);
    
    if (!user) {
      console.log('No user found for device token');
      return handleDeviceLogout(req, res, 'Device not recognized. Please sign in again.');
    }

    // Verify this is the same user as the authenticated session
    if (user._id.toString() !== req.user._id.toString()) {
      console.log('Device token belongs to different user');
      return handleDeviceLogout(req, res, 'Device verification failed. Please sign in again.');
    }

    // Find the specific device
    const device = user.devices.find(d => d.deviceToken === deviceToken);
    
    if (!device) {
      console.log('Device not found in user devices array');
      return handleDeviceLogout(req, res, 'Device not found. Please sign in again.');
    }

    // Check activity timer (1 hour = 3600000 milliseconds)
    const ONE_HOUR = 60 * 60 * 1000;
    const timeSinceLastActivity = Date.now() - new Date(device.lastActivity).getTime();
    
    // If current device is not active
    if (!device.isActive) {
      // Check if another device became active recently (< 1 hour)
      const activeDevice = user.devices.find(d => d.isActive);
      
      if (activeDevice) {
        const timeSinceActiveDevice = Date.now() - new Date(activeDevice.lastActivity).getTime();
        
        if (timeSinceActiveDevice < ONE_HOUR) {
          // Another device is active and was used recently - force logout
          console.log('Another device is active and was used recently - logging out this device');
          return handleDeviceLogout(req, res, 'You were logged out because another device is actively using your account.');
        } else {
          // Active device is stale (> 1 hour), auto-switch to this device
          console.log('Auto-switching from stale active device');
          await setActiveDevice(user, deviceToken);
        }
      } else {
        // No active device, make this one active
        console.log('No active device found, making this device active');
        await setActiveDevice(user, deviceToken);
      }
    } else {
      // This device is active, check if it's been too long since last activity
      if (timeSinceLastActivity > ONE_HOUR) {
        // Device was inactive for too long, but we'll keep it active for now
        // This is where you could implement additional security measures
        console.log('Device was inactive for over an hour but keeping active');
      }
    }

    // Update device activity
    await updateDeviceActivity(user, deviceToken);
    
    // Refresh user object in session with latest data
    req.user = user;
    
    next();

  } catch (error) {
    console.error('Device check error:', error);
    return handleDeviceLogout(req, res, 'Device verification failed. Please sign in again.');
  }
};

async function sendNewDeviceNotification(user, newDevice, userIp) {
  try {
    const message = {
      to: user.email,
      from: 'contact@pokydo.com',
      subject: 'New Device Added to Your Account',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">New Device Added to Your Account</h2>
          
          <p>Hello ${user.firstName},</p>
          
          <p>A new device has been added to your Pokydo account:</p>
          
          <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <strong>Device Details:</strong><br>
            <strong>Device:</strong> ${newDevice.deviceName}<br>
            <strong>IP Address:</strong> ${userIp}<br>
            <strong>Time:</strong> ${new Date().toLocaleString()}<br>
          </div>
          
          <p><strong>Was this you?</strong></p>
          <ul>
            <li>If this was you, no action is needed.</li>
            <li>If this wasn't you, please contact support immediately and change your password.</li>
          </ul>
          
          <p>You can manage your devices by logging into your account and visiting your device settings.</p>
          
          <hr style="margin: 30px 0;">
          <p style="color: #666; font-size: 14px;">
            This email was sent because a new device was added to your Pokydo account. 
            If you didn't make this change, please contact support immediately.
          </p>
        </div>
      `,
      text: `
        New Device Added to Your Account
        
        Hello ${user.firstName},
        
        A new device has been added to your Pokydo account:
        
        Device: ${newDevice.deviceName}
        IP Address: ${userIp}
        Time: ${new Date().toLocaleString()}
        
        If this was you, no action is needed. If this wasn't you, please contact support immediately and change your password.
      `
    };

    await sgMail.send(message);
    console.log('New device notification sent to:', user.email);
  } catch (error) {
    console.error('Failed to send new device notification:', error);
  }
}

async function sendDeviceSwitchNotification(user, fromDevice, toDevice, userIp) {
  try {
    const message = {
      to: user.email,
      from: 'contact@pokydo.com',
      subject: 'Device Switch on Your Account',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Device Switch Detected</h2>
          
          <p>Hello ${user.firstName},</p>
          
          <p>Your account was accessed from a different device:</p>
          
          <div style="background-color: #fff3cd; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #ffc107;">
            <strong>Device Switch Details:</strong><br>
            <strong>From:</strong> ${fromDevice?.deviceName || 'Unknown Device'}<br>
            <strong>To:</strong> ${toDevice?.deviceName || 'Unknown Device'}<br>
            <strong>IP Address:</strong> ${userIp}<br>
            <strong>Time:</strong> ${new Date().toLocaleString()}
          </div>
          
          <p><strong>Was this you?</strong></p>
          <ul>
            <li>If this was you switching devices, no action is needed.</li>
            <li>If this wasn't you, please contact support immediately and change your password.</li>
          </ul>
          
          <p>For your security, you can only be logged in on one device at a time. Your previous device has been automatically logged out.</p>
          
          <hr style="margin: 30px 0;">
          <p style="color: #666; font-size: 14px;">
            This email was sent because your account was accessed from a different device. 
            If you didn't make this change, please contact support immediately.
          </p>
        </div>
      `,
      text: `
        Device Switch Detected
        
        Hello ${user.firstName},
        
        Your account was accessed from a different device:
        
        From: ${fromDevice?.deviceName || 'Unknown Device'}
        To: ${toDevice?.deviceName || 'Unknown Device'}
        IP Address: ${userIp}
        Time: ${new Date().toLocaleString()}
        
        If this was you switching devices, no action is needed. If this wasn't you, please contact support immediately.
      `
    };

    await sgMail.send(message);
    console.log('Device switch notification sent to:', user.email);
  } catch (error) {
    console.error('Failed to send device switch notification:', error);
  }
}

module.exports = {
  generateDeviceToken,
  generateDeviceFingerprint,
  generateDeviceName,
  formatDeviceDate,
  findUserByDeviceToken,
  isDeviceLimitReached,
  deactivateAllDevices,
  setActiveDevice,
  updateDeviceActivity,
  removeDevice,
  checkDevice,
  sendDeviceSwitchNotification,
  sendNewDeviceNotification
};