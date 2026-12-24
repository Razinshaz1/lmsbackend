import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../config/db';
import { REFRESH_TOKEN_TTL_MS } from '../../config/security';
import { AppError } from '../../middleware/errorHandler';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt';
import { comparePassword, hashPassword } from '../../utils/password';
import { LoginInput, RegisterInput } from './auth.schema';

interface UserRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  created_at: Date;
}

interface RefreshTokenRow extends RowDataPacket {
  id: number;
  user_id: number;
  token_hash: string;
  expires_at: Date;
  revoked_at: Date | null;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: {
    id: number;
    name: string;
    email: string;
  };
}

async function storeRefreshToken(userId: number, tokenHash: string): Promise<void> {
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
  await pool.execute<ResultSetHeader>(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)`,
    [userId, tokenHash, expiresAt]
  );
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const [existing] = await pool.execute<UserRow[]>(
    `SELECT id FROM users WHERE email = ? LIMIT 1`,
    [input.email]
  );

  if (existing.length > 0) {
    throw new AppError('An account with this email already exists', 409);
  }

  const passwordHash = await hashPassword(input.password);

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)`,
    [input.name, input.email, passwordHash]
  );

  const user = {
    id: Number(result.insertId),
    name: input.name,
    email: input.email,
  };

  const accessToken = signAccessToken(user);
  const { token: refreshToken, tokenHash } = signRefreshToken(user.id);
  await storeRefreshToken(user.id, tokenHash);

  return { accessToken, refreshToken, user };
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const [rows] = await pool.execute<UserRow[]>(
    `SELECT id, name, email, password_hash FROM users WHERE email = ? LIMIT 1`,
    [input.email]
  );

  const userRow = rows[0];
  if (!userRow) {
    throw new AppError('Invalid email or password', 401);
  }

  const passwordValid = await comparePassword(input.password, userRow.password_hash);
  if (!passwordValid) {
    throw new AppError('Invalid email or password', 401);
  }

  const user = {
    id: Number(userRow.id),
    name: userRow.name,
    email: userRow.email,
  };

  const accessToken = signAccessToken(user);
  const { token: refreshToken, tokenHash } = signRefreshToken(user.id);
  await storeRefreshToken(user.id, tokenHash);

  return { accessToken, refreshToken, user };
}

export async function refreshUserSession(rawRefreshToken: string | undefined): Promise<AuthResult> {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token missing', 401);
  }

  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  const tokenHash = hashToken(rawRefreshToken);

  const [tokenRows] = await pool.execute<RefreshTokenRow[]>(
    `SELECT id, user_id, token_hash, expires_at, revoked_at
     FROM refresh_tokens
     WHERE token_hash = ?
     LIMIT 1`,
    [tokenHash]
  );

  const stored = tokenRows[0];
  if (!stored || stored.revoked_at !== null || new Date(stored.expires_at).getTime() <= Date.now()) {
    throw new AppError('Refresh token is invalid or revoked', 401);
  }

  const userId = Number(payload.sub);
  if (Number(stored.user_id) !== userId) {
    throw new AppError('Refresh token mismatch', 401);
  }

  const [userRows] = await pool.execute<UserRow[]>(
    `SELECT id, name, email FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );

  const userRow = userRows[0];
  if (!userRow) {
    throw new AppError('User not found', 401);
  }

  // Rotate refresh token: revoke old token, issue a new one
  await pool.execute<ResultSetHeader>(
    `UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = ? AND revoked_at IS NULL`,
    [stored.id]
  );

  const user = {
    id: Number(userRow.id),
    name: userRow.name,
    email: userRow.email,
  };

  const accessToken = signAccessToken(user);
  const { token: newRefreshToken, tokenHash: newTokenHash } = signRefreshToken(user.id);
  await storeRefreshToken(user.id, newTokenHash);

  return { accessToken, refreshToken: newRefreshToken, user };
}

export async function logoutUser(rawRefreshToken: string | undefined): Promise<void> {
  if (!rawRefreshToken) {
    return;
  }

  const tokenHash = hashToken(rawRefreshToken);
  await pool.execute<ResultSetHeader>(
    `UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = ? AND revoked_at IS NULL`,
    [tokenHash]
  );
}
