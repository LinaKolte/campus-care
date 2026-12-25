import { Notification } from '../models.js';

export async function listNotifications(req, res) {
  const items = await Notification.find({ userId: req.user.id }).sort('-createdAt').limit(100).lean();
  res.json(items.map(item => ({
    id: String(item._id),
    ticketId: item.ticketId,
    text: item.text,
    read: item.read,
    createdAt: item.createdAt
  })));
}

export async function markNotificationRead(req, res) {
  const item = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    { read: true, readAt: new Date() },
    { returnDocument: 'after' }
  );
  if (!item) return res.status(404).json({ error: 'Notification not found' });
  res.json({ id: String(item._id), read: item.read, readAt: item.readAt });
}

export async function markAllNotificationsRead(req, res) {
  await Notification.updateMany({ userId: req.user.id, read: false }, { read: true, readAt: new Date() });
  res.json({ success: true });
}
