import bcrypt from 'bcryptjs';
import { User } from '../models.js';
import { revokeUserConnections } from '../services/realtime.js';

export async function listUsers(req, res) {
  const users = await User.find().select('name email role department isActive createdAt').sort('name').limit(500).lean();
  res.json(users.map(user => ({ ...user, id: String(user._id), _id: undefined })));
}

export async function createManagedUser(req, res) {
  const { name, email, password, role, department } = req.body;
  if (!['student', 'faculty', 'staff'].includes(role)) {
    return res.status(400).json({ error: 'Admins can create student, faculty, or staff accounts only' });
  }
  const user = await User.create({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    passwordHash: await bcrypt.hash(password, 12),
    role,
    department: department || ''
  });
  res.status(201).json({ id: String(user._id), name: user.name, email: user.email, role: user.role, department: user.department, isActive: user.isActive });
}

export async function updateManagedUser(req, res) {
  if (req.params.id === req.user.id) return res.status(400).json({ error: 'You cannot deactivate or edit your own account here' });
  const user = await User.findById(req.params.id);
  if (!user || user.role === 'admin') return res.status(404).json({ error: 'User not found' });
  const { role, department, isActive } = req.body;
  const oldRole = user.role;
  if (role !== undefined) {
    if (!['student', 'faculty', 'staff'].includes(role)) return res.status(400).json({ error: 'Invalid user role' });
    user.role = role;
  }
  if (department !== undefined) user.department = department;
  if (isActive !== undefined) user.isActive = isActive;
  await user.save();
  if (user.role !== oldRole || !user.isActive) revokeUserConnections(user._id);
  res.json({ id: String(user._id), name: user.name, email: user.email, role: user.role, department: user.department, isActive: user.isActive });
}
