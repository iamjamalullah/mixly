import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { dbGet } from '../db/adapter.js';
import {
  type AuthenticatedRequest,
  requireAdmin,
  signAdminToken,
} from '../middleware/auth.js';

const router = Router();

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Username or email is required'),
  password: z.string().min(1, 'Password is required'),
});

interface AdminRow {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  role: string;
}

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid credentials format.',
    });
    return;
  }

  const { email, password } = parsed.data;
  const admin = await dbGet<AdminRow>(
    'SELECT id, email, password_hash, name, role FROM admins WHERE lower(email) = lower(?)',
    [email]
  );

  if (!admin) {
    res.status(401).json({
      success: false,
      error: 'Invalid email or password.',
    });
    return;
  }

  const isMatch = await bcrypt.compare(password, admin.password_hash);
  if (!isMatch) {
    res.status(401).json({
      success: false,
      error: 'Invalid email or password.',
    });
    return;
  }

  const token = signAdminToken({
    sub: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role,
  });

  res.json({
    success: true,
    data: {
      token,
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
      },
    },
  });
});

router.get('/me', requireAdmin, (req: AuthenticatedRequest, res) => {
  res.json({
    success: true,
    data: {
      admin: {
        id: req.admin!.sub,
        email: req.admin!.email,
        name: req.admin!.name,
        role: req.admin!.role,
      },
    },
  });
});

export default router;
