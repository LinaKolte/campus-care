import { Complaint, TicketCounter } from '../models.js';

export async function nextTicketId() {
  const [existing] = await Complaint.aggregate([
    { $match: { ticketId: /^CC-\d+$/ } },
    { $project: { number: { $toInt: { $substrBytes: ['$ticketId', 3, 10] } } } },
    { $sort: { number: -1 } },
    { $limit: 1 }
  ]);
  const highest = existing?.number || 1042;
  try {
    await TicketCounter.updateOne({ _id: 'complaint' }, { $max: { seq: highest } }, { upsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  await TicketCounter.updateOne({ _id: 'complaint' }, { $max: { seq: highest } });
  const counter = await TicketCounter.findOneAndUpdate(
    { _id: 'complaint' },
    { $inc: { seq: 1 } },
    { returnDocument: 'after', upsert: true }
  );
  return `CC-${counter.seq}`;
}
