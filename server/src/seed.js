import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from './config/db.js';
import { Complaint, User } from './models.js';

async function seed() {
  if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12) {
    throw new Error('Set ADMIN_PASSWORD to a value of at least 12 characters before seeding');
  }
  await connectDatabase();
  try {
    const password = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
    const users = [
      { name: 'Student', email: 'student@campus.local', role: 'student' },
      { name: 'Faculty', email: 'faculty@campus.local', role: 'faculty' },
      { name: 'Staff', email: 'staff@campus.local', role: 'staff', department: 'Facilities' },
      { name: 'Admin', email: process.env.ADMIN_EMAIL || 'admin@campus.local', role: 'admin' }
    ];
    for (const user of users) {
      await User.updateOne(
        { email: user.email },
        {
          $set: { ...user, passwordHash: password, isActive: true },
          $setOnInsert: { createdAt: new Date() }
        },
        { upsert: true }
      );
    }

    const demoUsers = {
      student: await User.findOne({ role: 'student' }),
      faculty: await User.findOne({ role: 'faculty' })
    };
    const seeds = [
      { ticketId: 'CC-1042', by: 'student', title: 'Wi-Fi drops in reading hall', description: 'The connection drops every few minutes.', place: 'Library', dept: 'IT Support', category: 'IT', priority: 'Medium', status: 'In Progress', createdAt: new Date('2026-12-21') },
      { ticketId: 'CC-1041', by: 'faculty', title: 'Sparking socket near bench 4', description: 'Socket sparks when a charger is plugged in.', place: 'Computer Lab', dept: 'Electrical Maintenance', category: 'Classroom', priority: 'Critical', status: 'Assigned', createdAt: new Date('2026-12-20') },
      { ticketId: 'CC-1038', by: 'student', title: 'No water on second floor', description: 'Taps have been dry since morning.', place: 'Hostel', dept: 'Plumbing', category: 'Hostel', priority: 'High', status: 'Resolved', createdAt: new Date('2026-12-17') }
    ];
    for (const item of seeds) {
      const user = demoUsers[item.by];
      await Complaint.updateOne(
        { ticketId: item.ticketId },
        {
          $setOnInsert: {
            ...item,
            department: item.dept,
            studentId: user?._id,
            submittedBy: user?._id,
            timeline: [{ status: item.status, at: item.createdAt, by: user?._id }]
          }
        },
        { upsert: true }
      );
    }
    console.log('Demo accounts and sample complaints are ready; existing records were preserved.');
  } finally {
    await mongoose.disconnect();
  }
}

await seed();
