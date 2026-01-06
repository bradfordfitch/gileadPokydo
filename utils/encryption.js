const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

/**
 * Get encryption key from environment variable
 * Key must be 32 bytes (64 hex characters) for AES-256
 */
function getEncryptionKey() {
    const key = process.env.SSO_ENCRYPTION_KEY;
    if (!key) {
        throw new Error('SSO_ENCRYPTION_KEY environment variable is not set');
    }
    if (key.length !== 64) {
        throw new Error('SSO_ENCRYPTION_KEY must be 64 hex characters (32 bytes)');
    }
    return Buffer.from(key, 'hex');
}

/**
 * Encrypt plaintext using AES-256-GCM
 * @param {string} plaintext - The text to encrypt
 * @returns {string} - Encrypted string in format: iv:authTag:encryptedData (all hex encoded)
 */
function encrypt(plaintext) {
    if (!plaintext) return null;

    const key = getEncryptionKey();
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag();

    // Format: iv:authTag:encryptedData
    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

/**
 * Decrypt ciphertext using AES-256-GCM
 * @param {string} ciphertext - Encrypted string in format: iv:authTag:encryptedData
 * @returns {string} - Decrypted plaintext
 */
function decrypt(ciphertext) {
    if (!ciphertext) return null;

    const key = getEncryptionKey();
    const parts = ciphertext.split(':');

    if (parts.length !== 3) {
        throw new Error('Invalid ciphertext format');
    }

    const iv = Buffer.from(parts[0], 'hex');
    const authTag = Buffer.from(parts[1], 'hex');
    const encryptedData = parts[2];

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
}

/**
 * Check if SSO encryption is configured
 * @returns {boolean}
 */
function isEncryptionConfigured() {
    try {
        getEncryptionKey();
        return true;
    } catch {
        return false;
    }
}

/**
 * Generate a new encryption key (for documentation/setup purposes)
 * @returns {string} - 64 character hex string
 */
function generateEncryptionKey() {
    return crypto.randomBytes(32).toString('hex');
}

module.exports = {
    encrypt,
    decrypt,
    isEncryptionConfigured,
    generateEncryptionKey
};
