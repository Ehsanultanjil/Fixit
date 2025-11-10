import express from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { signToken } from '../utils/jwt.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// POST /auth/register { name, studentId, password }
router.post('/register', async (req, res) => {
  try {
    const { name, studentId, password } = req.body || {};
    if (!name || !studentId || !password) {
      return res.status(400).json({ error: 'name, studentId, password required' });
    }

    const existing = await User.findOne({ studentId });
    if (existing) return res.status(409).json({ error: 'User already exists' });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      role: 'student',
      studentId,
      passwordHash,
    });

    const token = signToken({ id: user.id });
    return res.status(201).json({ token, user: user.toJSON() });
  } catch (e) {
    console.error('Register error', e);
    return res.status(500).json({ error: 'Internal error' });
  }
});

// POST /auth/register-admin { name, password } (admin-only endpoint)
router.post('/register-admin', requireAuth, async (req, res) => {
  try {
    // Verify that the requester is an admin
    const admin = await User.findById(req.user.id);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { name, password } = req.body || {};
    if (!name || !password) {
      return res.status(400).json({ error: 'name, password required' });
    }

    // Auto-generate sequential staffId starting from 9001 for admins
    // Only look at admin IDs that are in the 9000+ range
    const agg = await User.aggregate([
      { $match: { role: 'admin', staffId: { $type: 'string', $exists: true } } },
      { $addFields: { staffNum: { $toInt: '$staffId' } } },
      { $match: { staffNum: { $gte: 9001, $lt: 10000 } } }, // Only consider IDs 9001-9999
      { $sort: { staffNum: -1 } },
      { $limit: 1 },
    ]);
    
    console.log('📊 Admin ID aggregation result:', agg);
    
    let nextIdNum;
    if (Array.isArray(agg) && agg.length > 0 && Number.isFinite(agg[0].staffNum)) {
      nextIdNum = agg[0].staffNum + 1;
      console.log('✅ Found existing admin in 9000 range, incrementing:', agg[0].staffNum, '->', nextIdNum);
    } else {
      nextIdNum = 9001; // Start from 9001 if no admins exist in 9000+ range
      console.log('🆕 No admins in 9000 range, starting at 9001');
    }
    const staffId = String(nextIdNum);
    
    console.log('🆔 Generated Admin ID:', staffId);

    const existing = await User.findOne({ staffId });
    if (existing) return res.status(409).json({ error: 'Admin already exists' });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      role: 'admin',
      staffId,
      passwordHash,
    });

    console.log('✅ Admin created:', { name: user.name, staffId: user.staffId });

    const token = signToken({ id: user.id });
    const userJson = user.toJSON();
    console.log('📤 Sending response:', { token: '***', user: userJson });
    return res.status(201).json({ token, user: userJson });
  } catch (e) {
    console.error('Register-admin error', e);
    return res.status(500).json({ error: 'Internal error' });
  }
});

// POST /auth/register-staff { staffId, name, password } (admin-only)
router.post('/register-staff', requireAuth, async (req, res) => {
  try {
    const admin = await User.findById(req.user.id);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const { name, password } = req.body || {};
    if (!name || !password) {
      return res.status(400).json({ error: 'name, password required' });
    }

    // Auto-generate sequential staffId starting from 5551
    const agg = await User.aggregate([
      { $match: { role: 'staff', staffId: { $type: 'string', $exists: true } } },
      { $addFields: { staffNum: { $toInt: '$staffId' } } },
      { $match: { staffNum: { $gte: 5551, $lt: 9001 } } }, // Only consider IDs 5551-9000
      { $sort: { staffNum: -1 } },
      { $limit: 1 },
    ]);
    
    console.log('📊 Staff ID aggregation result:', agg);
    
    let nextIdNum;
    if (Array.isArray(agg) && agg.length > 0 && Number.isFinite(agg[0].staffNum)) {
      nextIdNum = agg[0].staffNum + 1;
      console.log('✅ Found existing staff in 5551-9000 range, incrementing:', agg[0].staffNum, '->', nextIdNum);
    } else {
      nextIdNum = 5551; // Start from 5551 if no staff exist
      console.log('🆕 No staff in 5551-9000 range, starting at 5551');
    }
    const staffId = String(nextIdNum);
    
    console.log('🆔 Generated Staff ID:', staffId);

    const existing = await User.findOne({ staffId });
    if (existing) return res.status(409).json({ error: 'Staff already exists' });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      role: 'staff',
      staffId,
      passwordHash,
      createdBy: req.user.id, // Track which admin created this staff
    });

    const token = signToken({ id: user.id });
    return res.status(201).json({ token, user: user.toJSON() });
  } catch (e) {
    console.error('Register-staff error', e);
    return res.status(500).json({ error: 'Internal error' });
  }
});

// POST /auth/login { id, password, role }
router.post('/login', async (req, res) => {
  try {
    // TEMP DEBUG: log incoming headers and body
    console.log('[DEBUG] /auth/login headers:', req.headers);
    console.log('[DEBUG] /auth/login body:', req.body);
    const { id, password, role } = req.body || {};
    if (!id || !password || !role) {
      return res.status(400).json({ error: 'id, password, role required' });
    }

    // Find user by their ID based on role
    let user;
    if (role === 'student') {
      user = await User.findOne({ studentId: id, role: 'student' });
    } else if (role === 'admin' || role === 'staff') {
      user = await User.findOne({ staffId: id, role });
    }
    
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    const token = signToken({ id: user.id });
    return res.json({ token, user: user.toJSON() });
  } catch (e) {
    console.error('Login error', e);
    return res.status(500).json({ error: 'Internal error' });
  }
});

// GET /auth/me (requires Bearer token)
router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'Not found' });
    return res.json({ user: user.toJSON() });
  } catch (e) {
    console.error('Me error', e);
    return res.status(500).json({ error: 'Internal error' });
  }
});

// POST /auth/change-password { currentPassword, newPassword }
router.post('/change-password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }

    // Get current user
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Allow all authenticated users to change passwords
    if (user.role !== 'admin' && user.role !== 'staff' && user.role !== 'student') {
      return res.status(403).json({ error: 'Invalid user role' });
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    // Hash new password
    const newPasswordHash = await bcrypt.hash(newPassword, 12);

    // Update password
    await User.findByIdAndUpdate(req.user.id, { passwordHash: newPasswordHash });

    return res.json({ message: 'Password changed successfully' });
  } catch (e) {
    console.error('Change password error', e);
    return res.status(500).json({ error: 'Internal error' });
  }
});

// POST /auth/delete-reports { password } - DANGEROUS: Delete all reports (admin only)
router.post('/delete-reports', requireAuth, async (req, res) => {
  try {
    const { password } = req.body || {};
    
    if (!password) {
      return res.status(400).json({ error: 'Password required' });
    }

    // Get current user and verify admin role
    const user = await User.findById(req.user.id);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    // Verify admin password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(400).json({ error: 'Invalid password' });
    }

    console.log('🚨 REPORTS DELETION INITIATED by admin:', user.name, user.email);

    // Import Report model
    const Report = (await import('../models/Report.js')).default;
    
    // Count reports before deletion
    const reportCount = await Report.countDocuments();
    
    // Delete all reports
    const result = await Report.deleteMany({});
    
    console.log(`🗑️ Deleted ${result.deletedCount} reports`);
    console.log('💥 ALL REPORTS DELETED');

    return res.json({ 
      message: 'All reports deleted successfully',
      deletedCount: result.deletedCount,
      previousCount: reportCount
    });
  } catch (e) {
    console.error('Delete reports error', e);
    return res.status(500).json({ error: 'Internal error' });
  }
});

// POST /auth/get-next-admin-id - Get next available admin ID (admin-only)
router.post('/get-next-admin-id', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    // Find the highest admin ID (only IDs in 9001-9999 range)
    const agg = await User.aggregate([
      { $match: { role: 'admin', staffId: { $type: 'string', $exists: true } } },
      { $addFields: { staffNum: { $toInt: '$staffId' } } },
      { $match: { staffNum: { $gte: 9001, $lt: 10000 } } }, // Only consider IDs 9001-9999
      { $sort: { staffNum: -1 } },
      { $limit: 1 },
    ]);
    
    let nextIdNum;
    if (Array.isArray(agg) && agg.length > 0 && Number.isFinite(agg[0].staffNum)) {
      nextIdNum = agg[0].staffNum + 1;
    } else {
      nextIdNum = 9001; // Start from 9001 if no admins exist in 9000+ range
    }
    const nextAdminId = String(nextIdNum);
    
    console.log('🔮 Next Admin ID will be:', nextAdminId);

    return res.json({ nextAdminId });
  } catch (e) {
    console.error('Get next admin ID error', e);
    return res.status(500).json({ error: 'Internal error' });
  }
});

// POST /auth/get-next-staff-id - Get next available staff ID (admin-only)
router.post('/get-next-staff-id', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    // Find the highest staff ID (only IDs in 5551-9000 range)
    const agg = await User.aggregate([
      { $match: { role: 'staff', staffId: { $type: 'string', $exists: true } } },
      { $addFields: { staffNum: { $toInt: '$staffId' } } },
      { $match: { staffNum: { $gte: 5551, $lt: 9001 } } }, // Only consider IDs 5551-9000
      { $sort: { staffNum: -1 } },
      { $limit: 1 },
    ]);
    
    let nextIdNum;
    if (Array.isArray(agg) && agg.length > 0 && Number.isFinite(agg[0].staffNum)) {
      nextIdNum = agg[0].staffNum + 1;
    } else {
      nextIdNum = 5551; // Start from 5551 if no staff exist in range
    }
    const nextStaffId = String(nextIdNum);
    
    console.log('🔮 Next Staff ID will be:', nextStaffId);

    return res.json({ nextStaffId });
  } catch (e) {
    console.error('Get next staff ID error', e);
    return res.status(500).json({ error: 'Internal error' });
  }
});

export default router;
