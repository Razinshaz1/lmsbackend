import { NextFunction, Request, Response } from 'express';
import {
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
  REFRESH_COOKIE_NAME,
} from '../../config/security';
import { loginSchema, registerSchema } from './auth.schema';
import { loginUser, logoutUser, refreshUserSession, registerUser } from './auth.service';

export async function registerHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const input = registerSchema.parse(req.body);
    const result = await registerUser(input);

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    res.status(201).json({
      accessToken: result.accessToken,
      user: result.user,
    });
  } catch (err) {
    next(err);
  }
}

export async function loginHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const input = loginSchema.parse(req.body);
    const result = await loginUser(input);

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    res.json({
      accessToken: result.accessToken,
      user: result.user,
    });
  } catch (err) {
    next(err);
  }
}

export async function refreshHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const result = await refreshUserSession(rawRefreshToken);

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    res.json({
      accessToken: result.accessToken,
      user: result.user,
    });
  } catch (err) {
    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
    next(err);
  }
}

export async function logoutHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await logoutUser(rawRefreshToken);

    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
}
