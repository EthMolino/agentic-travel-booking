/**
 * Audit Logging
 * Track all operations for security, debugging, and fraud detection
 */

import winston from 'winston';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

// ES module __dirname equivalent
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Create logs directory
const logsDir = path.join(__dirname, '../../logs');

// Winston logger configuration
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp({
      format: 'YYYY-MM-DD HH:mm:ss'
    }),
    winston.format.errors({ stack: true }),
    winston.format.splat(),
    winston.format.json()
  ),
  defaultMeta: { service: 'travel-booking' },
  transports: [
    // Write all logs to audit.log
    new winston.transports.File({ 
      filename: path.join(logsDir, 'audit.log'),
      maxsize: 10485760, // 10MB
      maxFiles: 10
    }),
    // Write errors to error.log
    new winston.transports.File({ 
      filename: path.join(logsDir, 'error.log'),
      level: 'error',
      maxsize: 10485760,
      maxFiles: 5
    })
  ]
});

// Console logging in development
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }));
}

export interface AuditEvent {
  action: string;
  walletAddress?: string;
  ip?: string;
  userAgent?: string;
  details?: any;
  result?: 'success' | 'failure' | 'error';
  errorMessage?: string;
}

/**
 * Log audit event
 */
export function logAudit(event: AuditEvent) {
  logger.info('AUDIT', {
    timestamp: new Date().toISOString(),
    ...event
  });
}

/**
 * Log search event
 */
export function logSearch(params: {
  walletAddress: string;
  searchType: 'flight' | 'hotel' | 'combined';
  origin?: string;
  destination?: string;
  city?: string;
  dates?: { from: string; to: string };
  guests?: number;
  resultsCount?: number;
  duration?: number; // milliseconds
  ip?: string;
}) {
  logAudit({
    action: 'search',
    walletAddress: params.walletAddress,
    ip: params.ip,
    details: {
      type: params.searchType,
      origin: params.origin,
      destination: params.destination,
      city: params.city,
      dates: params.dates,
      guests: params.guests,
      resultsCount: params.resultsCount,
      duration: params.duration
    },
    result: 'success'
  });
}

/**
 * Log booking event
 */
export function logBooking(params: {
  walletAddress: string;
  bookingType: 'flight' | 'hotel' | 'combined';
  bookingId?: string;
  pnr?: string;
  confirmationCode?: string;
  passengerEmail: string;
  passengerName: string;
  totalPrice: number;
  currency: string;
  origin?: string;
  destination?: string;
  city?: string;
  dates?: { from: string; to: string };
  result: 'success' | 'failure' | 'error';
  errorMessage?: string;
  ip?: string;
}) {
  logAudit({
    action: 'booking',
    walletAddress: params.walletAddress,
    ip: params.ip,
    details: {
      type: params.bookingType,
      bookingId: params.bookingId,
      pnr: params.pnr,
      confirmationCode: params.confirmationCode,
      passengerEmail: params.passengerEmail,
      passengerName: params.passengerName,
      totalPrice: params.totalPrice,
      currency: params.currency,
      origin: params.origin,
      destination: params.destination,
      city: params.city,
      dates: params.dates
    },
    result: params.result,
    errorMessage: params.errorMessage
  });
}

/**
 * Log payment event
 */
export function logPayment(params: {
  walletAddress: string;
  amount: number;
  currency: string;
  paymentMethod: 'usdc' | 'card';
  status: 'pending' | 'completed' | 'failed';
  transactionId?: string;
  errorMessage?: string;
  ip?: string;
}) {
  logAudit({
    action: 'payment',
    walletAddress: params.walletAddress,
    ip: params.ip,
    details: {
      amount: params.amount,
      currency: params.currency,
      paymentMethod: params.paymentMethod,
      status: params.status,
      transactionId: params.transactionId
    },
    result: params.status === 'completed' ? 'success' : params.status === 'failed' ? 'failure' : undefined,
    errorMessage: params.errorMessage
  });
}

/**
 * Log validation error
 */
export function logValidationError(params: {
  walletAddress?: string;
  action: string;
  errors: string[];
  input?: any;
  ip?: string;
}) {
  logAudit({
    action: 'validation_error',
    walletAddress: params.walletAddress,
    ip: params.ip,
    details: {
      validationAction: params.action,
      errors: params.errors,
      input: params.input
    },
    result: 'error'
  });
}

/**
 * Log rate limit event
 */
export function logRateLimit(params: {
  walletAddress?: string;
  action: string;
  limit: number;
  window: string;
  ip?: string;
}) {
  logAudit({
    action: 'rate_limit_exceeded',
    walletAddress: params.walletAddress,
    ip: params.ip,
    details: {
      limitedAction: params.action,
      limit: params.limit,
      window: params.window
    },
    result: 'failure'
  });
}

/**
 * Log security event (suspicious activity)
 */
export function logSecurityEvent(params: {
  walletAddress?: string;
  eventType: 'duplicate_booking' | 'suspicious_pattern' | 'fraud_attempt' | 'invalid_input' | 'other';
  description: string;
  details?: any;
  ip?: string;
}) {
  logger.warn('SECURITY_EVENT', {
    timestamp: new Date().toISOString(),
    action: 'security_event',
    walletAddress: params.walletAddress,
    ip: params.ip,
    eventType: params.eventType,
    description: params.description,
    details: params.details
  });
}

/**
 * Log API error
 */
export function logAPIError(params: {
  action: string;
  api: 'amadeus' | 'acp' | 'internal';
  endpoint?: string;
  errorCode?: string;
  errorMessage: string;
  statusCode?: number;
  walletAddress?: string;
  ip?: string;
}) {
  logger.error('API_ERROR', {
    timestamp: new Date().toISOString(),
    action: params.action,
    api: params.api,
    endpoint: params.endpoint,
    errorCode: params.errorCode,
    errorMessage: params.errorMessage,
    statusCode: params.statusCode,
    walletAddress: params.walletAddress,
    ip: params.ip
  });
}

/**
 * Log ACP job event
 */
export function logACPJob(params: {
  jobId: string;
  walletAddress: string;
  offeringId: string;
  action: 'received' | 'started' | 'completed' | 'failed';
  details?: any;
  errorMessage?: string;
}) {
  logAudit({
    action: 'acp_job',
    walletAddress: params.walletAddress,
    details: {
      jobId: params.jobId,
      offeringId: params.offeringId,
      jobAction: params.action,
      ...params.details
    },
    result: params.action === 'completed' ? 'success' : params.action === 'failed' ? 'failure' : undefined,
    errorMessage: params.errorMessage
  });
}

export default logger;
