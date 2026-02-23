/**
 * Rate Limiting
 * Prevents API abuse and spam attacks
 */

import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';

/**
 * Rate limiter for search endpoints
 * Limit: 100 searches per 15 minutes per wallet
 */
export const searchLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  message: 'Too many search requests. Please try again in 15 minutes.',
  standardHeaders: true, // Return rate limit info in headers
  legacyHeaders: false, // Disable X-RateLimit-* headers
  
  // Use wallet address for rate limiting
  keyGenerator: (req: Request) => {
    const walletAddress = (req.body?.walletAddress || req.query?.walletAddress) as string;
    return walletAddress || 'unknown';
  },
  skip: (req: Request) => {
    // Skip rate limiting if no wallet address provided
    const walletAddress = (req.body?.walletAddress || req.query?.walletAddress) as string;
    return !walletAddress;
  },
  
  // Custom handler
  handler: (req: Request, res: Response) => {
    res.status(429).json({
      error: 'Too many search requests',
      message: 'You have exceeded the search limit. Please try again in 15 minutes.',
      retryAfter: req.rateLimit?.resetTime
    });
  }
});

/**
 * Rate limiter for booking endpoints
 * Limit: 5 bookings per hour per wallet
 */
export const bookingLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 bookings per hour
  message: 'Too many booking requests. Please try again in 1 hour.',
  standardHeaders: true,
  legacyHeaders: false,
  
  keyGenerator: (req: Request) => {
    const walletAddress = (req.body?.walletAddress || req.query?.walletAddress) as string;
    return walletAddress || 'unknown';
  },
  skip: (req: Request) => {
    const walletAddress = (req.body?.walletAddress || req.query?.walletAddress) as string;
    return !walletAddress;
  },
  
  handler: (req: Request, res: Response) => {
    res.status(429).json({
      error: 'Too many booking requests',
      message: 'You have exceeded the booking limit. Please try again in 1 hour.',
      retryAfter: req.rateLimit?.resetTime
    });
  }
});

/**
 * Strict rate limiter for ACP job endpoints
 * Limit: 10 jobs per minute per wallet
 */
export const acpJobLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 requests per minute
  message: 'Too many ACP job requests.',
  standardHeaders: true,
  legacyHeaders: false,
  
  keyGenerator: (req: Request) => {
    const walletAddress = (req.body?.walletAddress || req.query?.walletAddress) as string;
    return walletAddress || 'unknown';
  },
  skip: (req: Request) => {
    const walletAddress = (req.body?.walletAddress || req.query?.walletAddress) as string;
    return !walletAddress;
  },
  
  handler: (req: Request, res: Response) => {
    res.status(429).json({
      error: 'Rate limit exceeded',
      message: 'Too many requests. Please slow down.',
      retryAfter: req.rateLimit?.resetTime
    });
  }
});

/**
 * General API rate limiter
 * Limit: 200 requests per 15 minutes (no wallet required)
 */
export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // 200 requests per window
  message: 'Too many requests from this IP.',
  standardHeaders: true,
  legacyHeaders: false,
  
  handler: (req: Request, res: Response) => {
    res.status(429).json({
      error: 'Rate limit exceeded',
      message: 'Too many requests. Please try again later.',
      retryAfter: req.rateLimit?.resetTime
    });
  }
});

/**
 * In-memory rate limiter for non-HTTP contexts (ACP jobs)
 */
class InMemoryRateLimiter {
  private requests: Map<string, number[]> = new Map();
  
  /**
   * Check if request is allowed
   * @param key - Identifier (wallet address, IP, etc.)
   * @param maxRequests - Max requests in window
   * @param windowMs - Time window in milliseconds
   */
  isAllowed(key: string, maxRequests: number, windowMs: number): boolean {
    const now = Date.now();
    const requests = this.requests.get(key) || [];
    
    // Remove old requests outside window
    const validRequests = requests.filter(timestamp => now - timestamp < windowMs);
    
    if (validRequests.length >= maxRequests) {
      return false;
    }
    
    // Add current request
    validRequests.push(now);
    this.requests.set(key, validRequests);
    
    return true;
  }
  
  /**
   * Get time until next allowed request
   */
  getRetryAfter(key: string, windowMs: number): number {
    const requests = this.requests.get(key);
    if (!requests || requests.length === 0) return 0;
    
    const oldestRequest = requests[0];
    const now = Date.now();
    const timeSinceOldest = now - oldestRequest;
    
    if (timeSinceOldest >= windowMs) return 0;
    
    return windowMs - timeSinceOldest;
  }
  
  /**
   * Clear old requests (cleanup)
   */
  cleanup() {
    const now = Date.now();
    for (const [key, requests] of this.requests.entries()) {
      const validRequests = requests.filter(timestamp => now - timestamp < 3600000); // Keep 1 hour
      if (validRequests.length === 0) {
        this.requests.delete(key);
      } else {
        this.requests.set(key, validRequests);
      }
    }
  }
}

export const memoryLimiter = new InMemoryRateLimiter();

// Cleanup every 5 minutes
setInterval(() => {
  memoryLimiter.cleanup();
}, 5 * 60 * 1000);

/**
 * Rate limit for ACP jobs (non-HTTP)
 */
export function checkACPJobRateLimit(walletAddress: string): { allowed: boolean; retryAfter?: number } {
  // Limit: 5 bookings per hour
  const allowed = memoryLimiter.isAllowed(walletAddress, 5, 60 * 60 * 1000);
  
  if (!allowed) {
    const retryAfter = memoryLimiter.getRetryAfter(walletAddress, 60 * 60 * 1000);
    return { allowed: false, retryAfter };
  }
  
  return { allowed: true };
}
