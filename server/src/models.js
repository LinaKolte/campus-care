import mongoose from 'mongoose';
const { Schema, model } = mongoose;

export const User = model('User', new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['student', 'faculty', 'staff', 'admin'], default: 'student' },
  department: { type: String, trim: true, default: '' },
  isActive: { type: Boolean, default: true }
}, { timestamps: true }));

export const Complaint = model('Complaint', new Schema({
  studentId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  submittedBy: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  ticketId: { type: String, required: true, unique: true, index: true },
  by: { type: String, enum: ['student', 'faculty', 'staff'], required: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  category: { type: String, trim: true, default: 'Other' },
  subcategory: { type: String, trim: true, default: '' },
  place: { type: String, required: true, trim: true, maxlength: 160 },
  dept: { type: String, required: true, trim: true },
  department: { type: String, trim: true },
  assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  priority: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'], default: 'Medium' },
  reason: String,
  note: String,
  rating: { type: Number, min: 0, max: 5, default: 0 },
  files: [String],
  image: String,
  summary: String,
  explanation: String,
  missingInfo: [String],
  duplicateOf: { type: Schema.Types.ObjectId, ref: 'Complaint' },
  status: { type: String, enum: ['Submitted', 'Assigned', 'In Progress', 'Resolved', 'Closed', 'Rejected'], default: 'Submitted' },
  timeline: [{ status: String, note: String, by: { type: Schema.Types.ObjectId, ref: 'User' }, at: { type: Date, default: Date.now } }]
}, { timestamps: true }));

export const Notification = model('Notification', new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  ticketId: { type: String, required: true },
  text: { type: String, required: true },
  read: { type: Boolean, default: false },
  readAt: { type: Date, default: null }
}, { timestamps: true }));

export const Feedback = model('Feedback', new Schema({
  complaintId: { type: Schema.Types.ObjectId, ref: 'Complaint', required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, trim: true, maxlength: 2000, default: '' }
}, { timestamps: true }));

const assistantMessageSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  question: { type: String, required: true, maxlength: 2000 },
  answer: { type: String, required: true }
}, { timestamps: true });
assistantMessageSchema.index({ userId: 1, createdAt: -1 });

export const AssistantMessage = model('AssistantMessage', assistantMessageSchema);

export const TicketCounter = model('TicketCounter', new Schema({
  _id: { type: String, required: true },
  seq: { type: Number, required: true, default: 0 }
}, { versionKey: false }));
