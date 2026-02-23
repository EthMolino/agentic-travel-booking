/**
 * Security Module Index
 * Exports all security utilities
 */

// Input Validation
export {
  validateEmail,
  validatePhone,
  validateName,
  validateAirportCode,
  validateDate,
  validateGuests,
  validateCity,
  validateWalletAddress as validateWallet,
  validateBookingRequest,
  type ValidationResult,
  type BookingRequest
} from './input-validator';

// Rate Limiting
export {
  searchLimiter,
  bookingLimiter,
  acpJobLimiter,
  generalLimiter,
  memoryLimiter,
  checkACPJobRateLimit
} from './rate-limiter';

// Audit Logging
export {
  default as logger,
  logAudit,
  logSearch,
  logBooking,
  logPayment,
  logValidationError,
  logRateLimit,
  logSecurityEvent,
  logAPIError,
  logACPJob,
  type AuditEvent
} from './audit-logger';

// Encryption
export {
  encrypt,
  decrypt,
  hash,
  encryptPaymentCard,
  decryptPaymentCard,
  encryptPII,
  decryptPII,
  generateToken,
  maskEmail,
  maskPhone,
  maskCard,
  maskWallet,
  validateEncryptionSetup,
  type PaymentCard,
  type EncryptedCard,
  type PassengerPII,
  type EncryptedPII
} from './encryption';

// Middleware
export {
  helmetConfig,
  forceHTTPS,
  corsMiddleware,
  sanitizeRequest,
  extractIP,
  sanitizeError,
  errorHandler,
  requestTimeout,
  bodySizeLimit,
  securityHeaders,
  validateWalletAddress
} from './middleware';

/**
 * Initialize security (run on startup)
 */
export function initSecurity() {
  // Validate encryption setup
  const encryptionCheck = validateEncryptionSetup();
  if (!encryptionCheck.valid) {
    console.error('⚠️  Security Warning: Encryption setup issues:');
    encryptionCheck.errors.forEach(err => console.error(`  - ${err}`));
    
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Cannot start in production with invalid encryption setup');
    }
  } else {
    console.log('✅ Encryption setup validated');
  }
  
  // Create logs directory
  const fs = require('fs');
  const path = require('path');
  const logsDir = path.join(__dirname, '../../logs');
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
    console.log('✅ Logs directory created');
  }
  
  console.log('✅ Security initialized');
}
