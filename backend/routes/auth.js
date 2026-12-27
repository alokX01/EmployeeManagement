const express = require('express');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const { signToken, requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

const VALID_ROLES = ['super_admin', 'hr_admin', 'manager', 'employee'];

// GET /api/auth/status: tells the UI whether initial Super Admin setup is needed.
router.get('/status', async (req, res, next) => {
  try {
    const count = await User.countDocuments();
    return res.json({ initialized: count > 0 });
  } catch (error) {
    return next(error);
  }
});

// POST /api/auth/setup: creates the very first Super Admin account when no users exist.
router.post('/setup', async (req, res, next) => {
  try {
    const existingCount = await User.countDocuments();
    if (existingCount > 0) {
      return res.status(403).json({ message: 'System is already initialized. Please sign in.' });
    }

    const { name, email, password } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      passwordHash,
      role: 'super_admin',
      isActive: true,
      lastLoginAt: new Date()
    });

    const token = signToken(user);
    return res.status(201).json({ token, user: user.toJSON() });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }
    return next(error);
  }
});

// POST /api/auth/login: authenticate an existing user.
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() })
      .select('+passwordHash')
      .populate('employeeId', 'name email department designation status');

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    if (!user.isActive) {
      return res.status(403).json({ message: 'Your account is deactivated. Contact your administrator.' });
    }

    const matches = await bcrypt.compare(String(password), user.passwordHash);
    if (!matches) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    return res.json({ token, user: user.toJSON() });
  } catch (error) {
    return next(error);
  }
});

// GET /api/auth/me: return the currently authenticated user.
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toJSON() });
});

// PUT /api/auth/change-password: update the current user's password.
router.put('/change-password', requireAuth, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new passwords are required' });
    }
    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters' });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    const matches = await bcrypt.compare(String(currentPassword), user.passwordHash);
    if (!matches) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    return res.json({ message: 'Password updated successfully' });
  } catch (error) {
    return next(error);
  }
});

// GET /api/auth/users: list all accounts (Super Admin & HR Admin).
router.get('/users', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    const users = await User.find()
      .populate('employeeId', 'name email department designation status')
      .sort({ createdAt: -1 });
    return res.json({ data: users });
  } catch (error) {
    return next(error);
  }
});

// POST /api/auth/users: create a new user account (Super Admin & HR Admin).
router.post('/users', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    const { name, email, password, role = 'employee', employeeId = null } = req.body || {};

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters' });
    }
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ message: 'Invalid role specified' });
    }
    if (req.user.role === 'hr_admin' && role === 'super_admin') {
      return res.status(403).json({ message: 'Only a Super Admin can assign the Super Admin role' });
    }
    if (employeeId && !mongoose.Types.ObjectId.isValid(employeeId)) {
      return res.status(400).json({ message: 'Invalid employee ID' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await User.create({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      passwordHash,
      role,
      employeeId: employeeId || null,
      isActive: true
    });

    const populated = await User.findById(created._id).populate(
      'employeeId',
      'name email department designation status'
    );
    return res.status(201).json({ data: populated });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }
    return next(error);
  }
});

// PATCH /api/auth/users/:id: update role, status, linked employee, or reset password.
router.patch('/users/:id', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }

    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ message: 'User account not found' });
    }

    if (req.user.role === 'hr_admin' && target.role === 'super_admin') {
      return res.status(403).json({ message: 'Only a Super Admin can modify a Super Admin account' });
    }

    const { name, role, isActive, employeeId, password } = req.body || {};

    if (name !== undefined) target.name = String(name).trim();

    if (role !== undefined) {
      if (!VALID_ROLES.includes(role)) {
        return res.status(400).json({ message: 'Invalid role specified' });
      }
      if (req.user.role === 'hr_admin' && role === 'super_admin') {
        return res.status(403).json({ message: 'Only a Super Admin can assign the Super Admin role' });
      }
      if (target._id.equals(req.user._id) && role !== target.role) {
        return res.status(400).json({ message: 'You cannot change your own role' });
      }
      target.role = role;
    }

    if (isActive !== undefined) {
      if (target._id.equals(req.user._id) && isActive === false) {
        return res.status(400).json({ message: 'You cannot deactivate your own account' });
      }
      target.isActive = Boolean(isActive);
    }

    if (employeeId !== undefined) {
      if (employeeId && !mongoose.Types.ObjectId.isValid(employeeId)) {
        return res.status(400).json({ message: 'Invalid employee ID' });
      }
      target.employeeId = employeeId || null;
    }

    if (password !== undefined && String(password).trim() !== '') {
      if (typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({ message: 'Password must be at least 8 characters' });
      }
      target.passwordHash = await bcrypt.hash(password, 10);
    }

    await target.save();
    const updated = await User.findById(target._id).populate(
      'employeeId',
      'name email department designation status'
    );
    return res.json({ data: updated });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
