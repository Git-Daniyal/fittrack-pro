import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { loginSchema, registerSchema } from '../../../../shared/validation/index.js';
import { User } from '../../models/User.js';
import { SiteSetting } from '../../models/SiteSetting.js';
import { Notification } from '../../models/Notification.js';
import {
  authRateLimiter,
  requireAuth,
  validateBody,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';
import {
  clearAuthCookies,
  generateCsrfToken,
  hashToken,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/tokens.js';
import { recordAudit } from '../../utils/audit.js';

const router = Router();

function serializeUser(user: any) {
  return {
    id: user._id.toString(),
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role,
    status: user.status,
    profile: user.profile,
    preferences: user.preferences,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

router.get('/csrf', (req, res) => {
  const csrfToken = req.cookies?.ft_csrf || generateCsrfToken();
  res.cookie('ft_csrf', csrfToken, {
    httpOnly: false,
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  res.json({ csrfToken });
});

router.post('/register', authRateLimiter, validateBody(registerSchema), async (req, res) => {
  const settings = await SiteSetting.findOne({ key: 'global' });
  if (settings && settings.allowNewRegistrations === false) {
    res.status(403).json({ error: 'New registrations are currently paused by the administrator.' });
    return;
  }

  const { name, username, email, password } = req.body;
  const existing = await User.findOne({
    $or: [{ email: email.toLowerCase() }, { username: username.toLowerCase() }],
  });
  if (existing) {
    res.status(409).json({
      error:
        existing.email === email.toLowerCase()
          ? 'An account with this email already exists.'
          : 'This username is already taken.',
    });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const created = await User.create({
    name,
    username: username.toLowerCase(),
    email: email.toLowerCase(),
    passwordHash,
    role: 'user',
    status: 'active',
    consentAcceptedAt: new Date(),
    profile: {
      dailyCalorieTarget: 2100,
      dailyWaterTargetMl: 2500,
      dailySleepTargetHours: 7.5,
      activityLevel: 'moderate',
      primaryGoal: 'maintenance',
    },
    preferences: {
      language: 'en',
      units: 'metric',
      reducedMotion: false,
      notificationsEnabled: true,
      aiResponseStyle: 'adaptive',
    },
    lastLoginAt: new Date(),
  });

  const payload = {
    sub: created._id.toString(),
    role: created.role,
    username: created.username,
  };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  created.refreshTokenHash = hashToken(refreshToken);
  await created.save();

  await Notification.create({
    userId: created._id,
    type: 'system',
    title: 'Welcome to FitTrack Pro',
    body: 'Set your weight and fitness goals, explore 3D exercise demos, and log your meals with verified nutrition data.',
  });

  await recordAudit({
    actorId: created._id,
    actorRole: 'user',
    action: 'user_register',
    target: `user:${created.username}`,
  });

  const csrfToken = generateCsrfToken();
  setAuthCookies(res, accessToken, refreshToken, csrfToken);

  res.status(201).json({
    user: serializeUser(created),
    accessToken,
    csrfToken,
  });
});

router.post('/login', authRateLimiter, validateBody(loginSchema), async (req, res) => {
  const { identifier, password } = req.body;
  const normalized = identifier.trim().toLowerCase();

  const user = await User.findOne({
    $or: [{ email: normalized }, { username: normalized }],
  }).select('+passwordHash +refreshTokenHash');

  if (!user) {
    res.status(401).json({ error: 'Invalid credentials. Please check your username/email and password.' });
    return;
  }

  if (user.status !== 'active') {
    res.status(403).json({
      error: `Account is currently ${user.status}. Please contact support.`,
    });
    return;
  }

  if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
    const mins = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
    res.status(429).json({
      error: `Too many failed login attempts. Try again in ${mins} minute(s).`,
    });
    return;
  }

  const validPassword = await bcrypt.compare(password, user.passwordHash);
  if (!validPassword) {
    user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
    if (user.failedLoginAttempts >= 8) {
      user.lockUntil = new Date(Date.now() + 10 * 60 * 1000);
      user.failedLoginAttempts = 0;
    }
    await user.save();
    await recordAudit({
      actorId: user._id,
      actorRole: user.role,
      action: 'login_failed',
      target: `user:${user.username}`,
    });
    res.status(401).json({ error: 'Invalid credentials. Please check your username/email and password.' });
    return;
  }

  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  user.lastLoginAt = new Date();

  const payload = {
    sub: user._id.toString(),
    role: user.role,
    username: user.username,
  };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  user.refreshTokenHash = hashToken(refreshToken);
  await user.save();

  await recordAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'user_login',
    target: `user:${user.username}`,
  });

  const csrfToken = generateCsrfToken();
  setAuthCookies(res, accessToken, refreshToken, csrfToken);

  res.json({
    user: serializeUser(user),
    accessToken,
    csrfToken,
  });
});

router.post('/refresh', async (req, res) => {
  const refreshToken = (req.cookies?.ft_refresh as string | undefined) || req.body?.refreshToken;
  if (!refreshToken) {
    res.status(401).json({ error: 'Refresh token missing.' });
    return;
  }

  try {
    const decoded = verifyRefreshToken(refreshToken);
    const user = await User.findById(decoded.sub).select('+refreshTokenHash');
    if (!user || user.status !== 'active' || !user.refreshTokenHash) {
      clearAuthCookies(res);
      res.status(401).json({ error: 'Session expired. Please log in again.' });
      return;
    }

    if (user.refreshTokenHash !== hashToken(refreshToken)) {
      clearAuthCookies(res);
      res.status(401).json({ error: 'Refresh token revoked. Please log in again.' });
      return;
    }

    const payload = {
      sub: user._id.toString(),
      role: user.role,
      username: user.username,
    };
    const newAccess = signAccessToken(payload);
    const newRefresh = signRefreshToken(payload);
    user.refreshTokenHash = hashToken(newRefresh);
    await user.save();

    const csrfToken = generateCsrfToken();
    setAuthCookies(res, newAccess, newRefresh, csrfToken);

    res.json({
      user: serializeUser(user),
      accessToken: newAccess,
      csrfToken,
    });
  } catch {
    clearAuthCookies(res);
    res.status(401).json({ error: 'Invalid or expired refresh token.' });
  }
});

router.post('/logout', async (req, res) => {
  const refreshToken = req.cookies?.ft_refresh as string | undefined;
  if (refreshToken) {
    try {
      const decoded = verifyRefreshToken(refreshToken);
      await User.findByIdAndUpdate(decoded.sub, { $unset: { refreshTokenHash: 1 } });
    } catch {
      // ignore invalid token on logout
    }
  }
  clearAuthCookies(res);
  res.json({ message: 'Logged out successfully.' });
});

router.get('/session', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = await User.findById(req.user!.id);
  if (!user) {
    res.status(401).json({ error: 'User not found.' });
    return;
  }
  res.json({ user: serializeUser(user) });
});

export default router;
