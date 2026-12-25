import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models.js';

const makeSession = user => ({
  name: user.name,
  role: user.role,
  token: jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' })
});

export async function register(req, res) {
  const { name, email, password, role } = req.body;
  const normalizedEmail = email.toLowerCase();
  if (await User.exists({ email: normalizedEmail })) return res.status(409).json({ error: 'Email already registered' });
  const user = await User.create({
    name,
    email: normalizedEmail,
    role,
    passwordHash: await bcrypt.hash(password, 12)
  });
  res.status(201).json(makeSession(user));
}

export async function login(req, res) {
  const { email, password, role } = req.body;
  const user = await User.findOne({ email: email.toLowerCase(), role });
  if (!user || !user.isActive || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  res.json(makeSession(user));
}

export async function adminLogin(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase(), role: 'admin', isActive: true });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  res.json(makeSession(user));
}

export async function getSession(req, res) {
  res.json({ id: req.user.id, name: req.user.name, email: req.user.email, role: req.user.role, department: req.user.department });
}

export async function updateSession(req, res) {
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { name: req.body.name },
    { new: true, runValidators: true }
  ).select('name email role department');
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ id: req.user.id, name: user.name, email: user.email, role: user.role, department: user.department });
}
