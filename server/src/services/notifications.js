import { Notification } from '../models.js';
import { emitToUser } from './realtime.js';

export async function notifyUser(userId, ticketId, text) {
  const notification = await Notification.create({ userId, ticketId, text });
  const payload = { id: String(notification._id), ticketId, text, read: false, createdAt: notification.createdAt };
  emitToUser(userId, 'notification:new', payload);
  return notification;
}
