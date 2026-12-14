import type { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { ZodError, type ZodSchema } from 'zod';
import { User } from '../models/User.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { safeLog } from '../utils/logger.js';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function stripUnsafeKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => stripUnsafeKeys(item));
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k.startsWith('$') || FORBIDDEN_KEYS.has(k)) {
        continue;
      }
      clean[k] = stripUnsafeKeys(v);
    }
    return clean;
  }
  return value;
}

/**
 * Strips MongoDB operator keys ($gt, $where, etc.) and prototype-pollution keys
 * from incoming body and query payloads before reaching route handlers.
 */
export function sanitizeInput(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object') {
    req.body = stripUnsafeKeys(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = stripUnsafeKeys(req.query) as Request['query'];
  }
  next();
}


export function validateObjectId(paramName = 'id') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const rawId = req.params[paramName];
    const id = Array.isArray(rawId) ? rawId[0] : rawId;

    if (typeof id !== 'string' || !id.trim() || !mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({
        error: `Invalid identifier format for "${paramName}".`,
        fieldErrors: { [paramName]: 'Invalid identifier format.' },
      });
      return;
    }

    next();
  };
}


export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    role: 'user' | 'admin';
    username: string;
    email: string;
    name: string;
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const cookieToken = req.cookies?.ft_access as string | undefined;
    const token = bearerToken || cookieToken;

    if (!token) {
      res.status(401).json({ error: 'Authentication required. Please log in.' });
      return;
    }

    const decoded = verifyAccessToken(token);
    const dbUser = await User.findById(decoded.sub).select('role username email name status');
    if (!dbUser) {
      res.status(401).json({ error: 'Session is no longer valid.' });
      return;
    }
    if (dbUser.status !== 'active') {
      res.status(403).json({ error: `Your account is ${dbUser.status}. Contact support.` });
      return;
    }

    req.user = {
      id: dbUser._id.toString(),
      role: dbUser.role,
      username: dbUser.username,
      email: dbUser.email,
      name: dbUser.name,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired access token.' });
  }
}

export function requireRole(...roles: Array<'user' | 'admin'>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Forbidden: insufficient privileges for this action.' });
      return;
    }
    next();
  };
}

/**
 * CSRF protection for cookie-authenticated state-changing requests.
 * Requests carrying explicit Authorization Bearer headers (e.g. mobile/API clients)
 * are exempt from cookie CSRF, while browser cookie requests must pass matching x-csrf-token.
 */
export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method.toUpperCase())) {
    next();
    return;
  }

  // Exempt initial public auth login/register/refresh/logout bootstrap if no CSRF cookie exists yet
  const authBypassPaths = ['/api/auth/login', '/api/auth/register', '/api/auth/refresh', '/api/auth/logout'];
  if (authBypassPaths.includes(req.originalUrl.split('?')[0])) {
    next();
    return;
  }

  const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
  const hasCookieAuth = Boolean(req.cookies?.ft_access || req.cookies?.ft_refresh);
  if (!hasCookieAuth && hasBearer) {
    next();
    return;
  }

  if (hasCookieAuth) {
    const cookieCsrf = req.cookies?.ft_csrf;
    const headerCsrf = req.headers['x-csrf-token'];
    if (!cookieCsrf || typeof headerCsrf !== 'string' || cookieCsrf !== headerCsrf) {
      res.status(403).json({ error: 'CSRF token missing or invalid. Please refresh and retry.' });
      return;
    }
  }

  next();
}

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const firstIssue = err.issues[0];
        const fieldErrors: Record<string, string> = {};
        const details = err.issues.map((i) => {
          const path = i.path.join('.') || 'form';
          if (!fieldErrors[path]) fieldErrors[path] = i.message;
          return { path, message: i.message };
        });
        res.status(400).json({
          error: firstIssue?.message || 'Invalid request input.',
          details,
          fieldErrors,
        });
        return;
      }
      next(err);
    }
  };
}

const isTestEnv = process.env.NODE_ENV === 'test';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTestEnv ? 500 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again in 15 minutes.' },
});

export const foodSubmissionLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: isTestEnv ? 500 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Custom food submission limit reached. Try again later.' },
});

export const aiRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: isTestEnv ? 500 : 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI Coach rate limit reached. Please wait a few minutes.' },
});

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const errObj = typeof err === 'object' && err !== null ? (err as Record<string, unknown>) : {};
  const errName = typeof errObj.name === 'string' ? errObj.name : '';

  if (errName === 'CastError') {
    res.status(400).json({ error: 'Invalid record identifier supplied.' });
    return;
  }

  if (errName === 'ValidationError') {
    res.status(400).json({ error: 'Submitted data failed database validation.' });
    return;
  }

  const status =
    'status' in errObj ? Number(errObj.status) || 500 : 500;
  const message =
    err instanceof Error && status < 500
      ? err.message
      : 'An unexpected server error occurred. Please try again.';

  safeLog('error', 'Unhandled API error', {
    status,
    error: err instanceof Error ? err.message : 'unknown_error',
  });

  res.status(status).json({ error: message });
}
