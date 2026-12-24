import crypto from 'crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { jwtConfig } from '../config/security';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  name: string;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  type: 'refresh';
}

export function signAccessToken(user: { id: number; email: string; name: string }): string {
  const payload: AccessTokenPayload = {
    sub: String(user.id),
    email: user.email,
    name: user.name,
    type: 'access',
  };

  return jwt.sign(payload, jwtConfig.accessSecret, {
    expiresIn: jwtConfig.accessExpiresIn as SignOptions['expiresIn'],
  });
}

export function signRefreshToken(userId: number): { token: string; tokenHash: string } {
  const payload: RefreshTokenPayload = {
    sub: String(userId),
    jti: crypto.randomUUID(),
    type: 'refresh',
  };

  const token = jwt.sign(payload, jwtConfig.refreshSecret, {
    expiresIn: jwtConfig.refreshExpiresIn as SignOptions['expiresIn'],
  });

  return { token, tokenHash: hashToken(token) };
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, jwtConfig.accessSecret) as AccessTokenPayload;
  if (decoded.type !== 'access') {
    throw new Error('Invalid token type');
  }
  return decoded;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const decoded = jwt.verify(token, jwtConfig.refreshSecret) as RefreshTokenPayload;
  if (decoded.type !== 'refresh') {
    throw new Error('Invalid token type');
  }
  return decoded;
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
