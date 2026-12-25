import 'dotenv/config';
import { createServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import app from './app.js';
import { connectDatabase } from './config/db.js';
import { User } from './models.js';
import { setRealtimeServer } from './services/realtime.js';
import { clientOriginCallback } from './config/clientOrigin.js';

if (!process.env.JWT_SECRET) throw new Error('Set JWT_SECRET in server/.env');
await connectDatabase();

const server = createServer(app);
const io = new Server(server, {
  cors: { origin: clientOriginCallback }
});

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.id).select('role isActive');
    if (!user || !user.isActive || user.role !== payload.role) return next(new Error('Authentication required'));
    socket.data.user = { id: String(user._id), role: user.role };
    next();
  } catch {
    next(new Error('Authentication required'));
  }
});

io.on('connection', socket => {
  socket.join(socket.data.user.id);
  if (socket.data.user.role === 'admin') socket.join('admins');
});
setRealtimeServer(io);

const port = Number(process.env.PORT || 5000);
server.listen(port, () => console.log(`API running on port ${port}`));
