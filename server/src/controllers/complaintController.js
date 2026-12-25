import { Complaint, Feedback, User } from '../models.js';
import path from 'node:path';
import { notifyUser } from '../services/notifications.js';
import { emitToAdmins, emitToUser } from '../services/realtime.js';
import { nextTicketId } from '../services/tickets.js';

function visibleComplaintsFilter(user) {
  if (user.role === 'admin') return {};
  if (user.role === 'staff') return { assignedTo: user.id };
  return { $or: [{ studentId: user.id }, { submittedBy: user.id }] };
}

export function applyOwnerStatusTransition(complaint, { status, reason }) {
  const canCancel = status === 'Rejected' && complaint.status === 'Submitted';
  const canReopen = status === 'Submitted' && ['Resolved', 'Closed'].includes(complaint.status);
  if (!canCancel && !canReopen) return false;

  complaint.status = status;
  complaint.reason = reason || (canCancel ? 'Cancelled by submitter' : 'Reopened by submitter');
  return true;
}

export function isValidAttachmentFilename(filename) {
  return /^[a-z\d][a-z\d_-]*\.(?:jpg|png|webp|gif|pdf)$/i.test(filename);
}

function serializeComplaint(complaint) {
  const item = complaint.toObject ? complaint.toObject() : complaint;
  return {
    ...item,
    id: item.ticketId,
    desc: item.description,
    dept: item.department || item.dept,
    date: item.createdAt?.toISOString().slice(0, 10),
    assignedTo: item.assignedTo?._id ? {
      id: String(item.assignedTo._id),
      name: item.assignedTo.name,
      department: item.assignedTo.department
    } : item.assignedTo
  };
}

async function notifyAdmins(ticketId, text) {
  const admins = await User.find({ role: 'admin', isActive: true }).select('_id').lean();
  await Promise.all(admins.map(admin => notifyUser(admin._id, ticketId, text)));
}

export async function listComplaints(req, res) {
  const complaints = await Complaint.find(visibleComplaintsFilter(req.user))
    .sort('-createdAt').limit(200).populate('assignedTo', 'name department').lean();
  res.json(complaints.map(serializeComplaint));
}

export async function getComplaint(req, res) {
  const complaint = await Complaint.findOne({
    ticketId: req.params.id.toUpperCase(),
    ...visibleComplaintsFilter(req.user)
  }).populate('assignedTo', 'name department');
  if (!complaint) return res.status(404).json({ error: 'Complaint not found' });
  res.json(serializeComplaint(complaint));
}

export async function downloadAttachment(req, res, next) {
  const filename = req.params.filename;
  if (!isValidAttachmentFilename(filename)) {
    return res.status(404).json({ error: 'Attachment not found' });
  }
  const complaint = await Complaint.findOne({
    ticketId: req.params.id.toUpperCase(),
    ...visibleComplaintsFilter(req.user)
  }).select('files').lean();
  if (!complaint || !complaint.files.some(file => file === `/uploads/${filename}`)) {
    return res.status(404).json({ error: 'Attachment not found' });
  }
  res.sendFile(path.resolve('uploads', filename), { headers: { 'Content-Disposition': `attachment; filename="${filename}"` } }, error => {
    if (error) next(error);
  });
}

export async function createComplaint(req, res) {
  const { title, description, place, category, dept, priority } = req.body;
  const department = dept || 'Civil Maintenance';
  const complaint = await Complaint.create({
    title,
    description,
    place,
    category: category || 'Other',
    dept: department,
    department,
    priority: priority || 'Medium',
    studentId: req.user.id,
    submittedBy: req.user.id,
    by: req.user.role,
    ticketId: await nextTicketId(),
    files: (req.files || []).map(file => `/uploads/${file.filename}`),
    timeline: [{ status: 'Submitted', by: req.user.id }]
  });
  await notifyAdmins(complaint.ticketId, `New complaint ${complaint.ticketId} was submitted.`);
  emitToAdmins('complaint:new', { ticketId: complaint.ticketId });
  res.status(201).json(serializeComplaint(complaint));
}

export async function updateComplaint(req, res) {
  const complaint = await Complaint.findOne({ ticketId: req.params.id });
  if (!complaint) return res.status(404).json({ error: 'Complaint not found' });

  const isOwner = String(complaint.submittedBy || complaint.studentId) === req.user.id;
  const isAdmin = req.user.role === 'admin';
  const isAssignedStaff = req.user.role === 'staff' && String(complaint.assignedTo) === req.user.id;
  const { status, dept, department, priority, note, reason, assignedTo } = req.body;
  const oldStatus = complaint.status;
  const oldAssignee = String(complaint.assignedTo || '');

  if (isOwner && !isAdmin) {
    if (Object.keys(req.body).some(key => !['status', 'reason', 'note'].includes(key)) || !applyOwnerStatusTransition(complaint, req.body)) {
      return res.status(403).json({ error: 'You can only cancel a new complaint or reopen a resolved one' });
    }
  } else if (isAdmin) {
    if (dept || department) {
      complaint.dept = dept || department;
      complaint.department = dept || department;
    }
    if (priority) complaint.priority = priority;
    if (note !== undefined) complaint.note = note;
    if (reason !== undefined) complaint.reason = reason;
    if (assignedTo !== undefined) {
      if (assignedTo === null) {
        complaint.assignedTo = null;
      } else {
        const staff = await User.findOne({ _id: assignedTo, role: 'staff', isActive: true });
        if (!staff) return res.status(400).json({ error: 'Choose an active staff account' });
        complaint.assignedTo = staff._id;
      }
      if (complaint.status === 'Submitted' && complaint.assignedTo) complaint.status = 'Assigned';
    }
    if (status) complaint.status = status;
  } else if (isAssignedStaff) {
    if (Object.keys(req.body).some(key => !['status', 'note'].includes(key))) {
      return res.status(403).json({ error: 'Staff can update only status and internal notes' });
    }
    if (status && !['In Progress', 'Resolved', 'Closed'].includes(status)) {
      return res.status(400).json({ error: 'Staff can move assigned complaints to In Progress, Resolved, or Closed' });
    }
    if (status) complaint.status = status;
    if (note !== undefined) complaint.note = note;
  } else {
    return res.status(403).json({ error: 'Not allowed' });
  }

  if (complaint.status !== oldStatus) {
    complaint.timeline.push({ status: complaint.status, note: note || reason, by: req.user.id });
  }
  await complaint.save();
  const updated = await Complaint.findById(complaint._id).populate('assignedTo', 'name department');
  const result = serializeComplaint(updated);

  if (complaint.status !== oldStatus && !isOwner) {
    await notifyUser(complaint.submittedBy || complaint.studentId, complaint.ticketId, `${complaint.ticketId} is now ${complaint.status}.`);
  }
  if (String(complaint.assignedTo || '') !== oldAssignee && complaint.assignedTo) {
    await notifyUser(complaint.assignedTo, complaint.ticketId, `You were assigned ${complaint.ticketId}.`);
  }
  if (isOwner && complaint.status === 'Submitted' && oldStatus !== 'Submitted') {
    await notifyAdmins(complaint.ticketId, `${complaint.ticketId} was reopened.`);
    if (complaint.assignedTo) await notifyUser(complaint.assignedTo, complaint.ticketId, `${complaint.ticketId} was reopened.`);
  }
  emitToAdmins('complaint:updated', result);
  emitToUser(complaint.submittedBy || complaint.studentId, 'complaint:updated', result);
  if (oldAssignee && oldAssignee !== String(complaint.assignedTo || '')) emitToUser(oldAssignee, 'complaint:updated', result);
  if (complaint.assignedTo) emitToUser(complaint.assignedTo, 'complaint:updated', result);
  res.json(result);
}

export async function submitFeedback(req, res) {
  const complaint = await Complaint.findOne({ ticketId: req.params.id });
  if (!complaint) return res.status(404).json({ error: 'Complaint not found' });
  if (String(complaint.submittedBy || complaint.studentId) !== req.user.id) {
    return res.status(403).json({ error: 'Only the complaint submitter can leave feedback' });
  }
  if (!['Resolved', 'Closed'].includes(complaint.status)) {
    return res.status(400).json({ error: 'Feedback is available after a complaint is resolved' });
  }
  const feedback = await Feedback.findOneAndUpdate(
    { complaintId: complaint._id },
    { userId: req.user.id, rating: req.body.rating, comment: req.body.comment },
    { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  complaint.rating = feedback.rating;
  await complaint.save();
  await notifyAdmins(complaint.ticketId, `Feedback was received for ${complaint.ticketId}.`);
  res.status(200).json({ rating: feedback.rating, comment: feedback.comment });
}

export async function getAnalytics(req, res) {
  const [total, byStatus, byDepartment, byPriority, byCategory, unresolved] = await Promise.all([
    Complaint.countDocuments(),
    Complaint.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Complaint.aggregate([{ $group: { _id: { $ifNull: ['$department', '$dept'] }, count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Complaint.aggregate([
      { $match: { status: { $nin: ['Resolved', 'Closed', 'Rejected'] } } },
      { $group: { _id: '$priority', count: { $sum: 1 } } }
    ]),
    Complaint.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Complaint.countDocuments({ status: { $in: ['Submitted', 'Assigned', 'In Progress'] } })
  ]);
  res.json({
    total,
    unresolved,
    byStatus: Object.fromEntries(byStatus.map(row => [row._id, row.count])),
    byDepartment: byDepartment.map(row => ({ department: row._id || 'Unassigned', count: row.count })),
    byPriority: Object.fromEntries(byPriority.map(row => [row._id, row.count])),
    byCategory: Object.fromEntries(byCategory.map(row => [row._id || 'Other', row.count]))
  });
}
