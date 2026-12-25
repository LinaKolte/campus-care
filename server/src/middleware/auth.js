import jwt from 'jsonwebtoken';
import { User } from '../models.js';

export function requireAuth(...roles) {
  return async (req, res, next) => {
    try {
      const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
      if (!token) return res.status(401).json({ error: 'Please log in' });
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(payload.id).select('name email role department isActive');
      if (!user || !user.isActive || user.role !== payload.role) return res.status(401).json({ error: 'Please log in' });
      if (roles.length && !roles.includes(user.role)) return res.status(403).json({ error: 'Not allowed' });
      req.user = { id: String(user._id), name: user.name, email: user.email, role: user.role, department: user.department };
      next();
    } catch (error) {
      if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
        return res.status(401).json({ error: 'Please log in' });
      }
      next(error);
    }
  };
}
