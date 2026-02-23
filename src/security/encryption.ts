/**
 * Encryption for Sensitive Data
 * Encrypts payment cards and PII (emails, phone numbers)
 */

import crypto from 'crypto';

// Encryption algorithm
const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32; // 256 bits
const IV_LENGTH = 16; // 128 bits
const AUTH_TAG_LENGTH = 16; // 128 bits
const SALT_LENGTH = 64;

/**
 * Get encryption key from environment
 * In production, use proper key management service (AWS KMS, HashiCorp Vault)
 */
function getEncryptionKey(): Buffer {
  const key = process.env.ENCRYPTION_KEY;
  
  if (!key) {
    throw new Error('ENCRYPTION_KEY not found in environment');
  }
  
  if (key.length < 32) {
    throw new Error('ENCRYPTION_KEY must be at least 32 characters');
  }
  
  // Derive key using PBKDF2
  const salt = Buffer.from(process.env.ENCRYPTION_SALT || 'default-salt-change-in-production');
  return crypto.pbkdf2Sync(key, salt, 100000, KEY_LENGTH, 'sha256');
}

/**
 * Encrypt data
 */
export function encrypt(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  
  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag();
  
  // Format: iv:authTag:encrypted
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

/**
 * Decrypt data
 */
export function decrypt(ciphertext: string): string {
  const key = getEncryptionKey();
  
  // Parse format: iv:authTag:encrypted
  const parts = ciphertext.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid ciphertext format');
  }
  
  const iv = Buffer.from(parts[0], 'hex');
  const authTag = Buffer.from(parts[1], 'hex');
  const encrypted = parts[2];
  
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  
  return decrypted;
}

/**
 * Hash data (one-way, for wallet addresses in DB)
 */
export function hash(data: string): string {
  return crypto
    .createHash('sha256')
    .update(data)
    .digest('hex');
}

/**
 * Encrypt payment card data
 */
export interface PaymentCard {
  number: string;
  expiry: string; // MM/YY
  cvv: string;
  holderName: string;
}

export interface EncryptedCard {
  encryptedNumber: string;
  encryptedCVV: string;
  expiry: string; // Not encrypted (needed for validation)
  holderName: string; // Not encrypted (needed for booking)
  lastFourDigits: string; // For display
}

export function encryptPaymentCard(card: PaymentCard): EncryptedCard {
  // Validate card number
  const cleanNumber = card.number.replace(/\s/g, '');
  if (!/^\d{13,19}$/.test(cleanNumber)) {
    throw new Error('Invalid card number');
  }
  
  // Validate CVV
  if (!/^\d{3,4}$/.test(card.cvv)) {
    throw new Error('Invalid CVV');
  }
  
  // Validate expiry
  if (!/^\d{2}\/\d{2}$/.test(card.expiry)) {
    throw new Error('Invalid expiry format (use MM/YY)');
  }
  
  return {
    encryptedNumber: encrypt(cleanNumber),
    encryptedCVV: encrypt(card.cvv),
    expiry: card.expiry,
    holderName: card.holderName,
    lastFourDigits: cleanNumber.slice(-4)
  };
}

export function decryptPaymentCard(encryptedCard: EncryptedCard): PaymentCard {
  return {
    number: decrypt(encryptedCard.encryptedNumber),
    cvv: decrypt(encryptedCard.encryptedCVV),
    expiry: encryptedCard.expiry,
    holderName: encryptedCard.holderName
  };
}

/**
 * Encrypt PII (email, phone)
 */
export interface PassengerPII {
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
}

export interface EncryptedPII {
  encryptedEmail: string;
  encryptedPhone: string;
  firstName: string; // Not encrypted (needed for booking)
  lastName: string; // Not encrypted (needed for booking)
}

export function encryptPII(pii: PassengerPII): EncryptedPII {
  return {
    encryptedEmail: encrypt(pii.email),
    encryptedPhone: encrypt(pii.phone),
    firstName: pii.firstName,
    lastName: pii.lastName
  };
}

export function decryptPII(encryptedPII: EncryptedPII): PassengerPII {
  return {
    email: decrypt(encryptedPII.encryptedEmail),
    phone: decrypt(encryptedPII.encryptedPhone),
    firstName: encryptedPII.firstName,
    lastName: encryptedPII.lastName
  };
}

/**
 * Generate secure random token
 */
export function generateToken(length: number = 32): string {
  return crypto.randomBytes(length).toString('hex');
}

/**
 * Mask sensitive data for logging
 */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  
  const maskedLocal = local.length > 2 
    ? `${local[0]}***${local[local.length - 1]}`
    : '***';
  
  return `${maskedLocal}@${domain}`;
}

export function maskPhone(phone: string): string {
  if (phone.length < 4) return '***';
  return `***${phone.slice(-4)}`;
}

export function maskCard(cardNumber: string): string {
  if (cardNumber.length < 4) return '****';
  return `****-****-****-${cardNumber.slice(-4)}`;
}

export function maskWallet(address: string): string {
  if (address.length < 10) return '0x***';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

/**
 * Environment validation
 */
export function validateEncryptionSetup(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!process.env.ENCRYPTION_KEY) {
    errors.push('ENCRYPTION_KEY not set in environment');
  } else if (process.env.ENCRYPTION_KEY.length < 32) {
    errors.push('ENCRYPTION_KEY too short (min 32 characters)');
  }
  
  if (!process.env.ENCRYPTION_SALT) {
    errors.push('ENCRYPTION_SALT not set in environment (using default - INSECURE)');
  }
  
  // Test encryption/decryption
  try {
    const testData = 'test-encryption';
    const encrypted = encrypt(testData);
    const decrypted = decrypt(encrypted);
    
    if (decrypted !== testData) {
      errors.push('Encryption test failed: decrypted data does not match');
    }
  } catch (error) {
    errors.push(`Encryption test failed: ${error}`);
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}
