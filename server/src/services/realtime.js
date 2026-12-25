let io;

export function setRealtimeServer(server) {
  io = server;
}

export function emitToUser(userId, event, payload) {
  io?.to(String(userId)).emit(event, payload);
}

export function emitToAdmins(event, payload) {
  io?.to('admins').emit(event, payload);
}

export function revokeUserConnections(userId) {
  if (!io) return;
  const room = io.in(String(userId));
  room.emit('account:disabled');
  room.disconnectSockets(true);
}
