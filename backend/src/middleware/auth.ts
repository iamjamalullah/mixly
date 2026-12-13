import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export interface AdminTokenPayload {
  sub: number;
  email: string;
  name: string;
  role: string;
}

export interface AuthenticatedRequest extends Request {
  admin?: AdminTokenPayload;
}

export function signAdminToken(payload: AdminTokenPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: 'Authentication required. Missing or invalid Authorization header.',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({
      success: false,
      error: 'Authentication required. Empty token.',
    });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as unknown as AdminTokenPayload;
    if (!decoded || decoded.role !== 'admin') {
      res.status(403).json({
        success: false,
        error: 'Forbidden. Admin privileges required.',
      });
      return;
    }
    req.admin = decoded;
    next();
  } catch {
    res.status(401).json({
      success: false,
      error: 'Invalid or expired authentication token.',
    });
  }
}
