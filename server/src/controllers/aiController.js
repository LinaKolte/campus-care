import { answerCampusQuestion } from '../services/aiWorkflow.js';
import { callCampusTool } from '../services/mcpTools.js';
import { AssistantMessage } from '../models.js';

function serializeMessage(message) {
  return {
    id: String(message._id),
    question: message.question,
    answer: message.answer,
    createdAt: message.createdAt
  };
}

export async function listAssistantHistory(req, res) {
  const messages = await AssistantMessage.find({ userId: req.user.id })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  res.json(messages.reverse().map(serializeMessage));
}

export async function assistantReply(req, res) {
  const question = req.body.question.trim().slice(0, 2000);
  const ticketId = question.toUpperCase().match(/CC-\d+/)?.[0];
  let answer;
  if (ticketId) {
    const result = await callCampusTool(req.user, 'get_complaint_status', { ticketId });
    const parsed = JSON.parse(result);
    answer = parsed.found
      ? `${parsed.ticketId} is ${parsed.status}, handled by ${parsed.department}${parsed.assignedTo ? ` (${parsed.assignedTo})` : ''}.`
      : parsed.message;
  } else if (/my complaints|open complaints|my open tickets/i.test(question)) {
    const result = await callCampusTool(req.user, 'list_my_open_complaints', {});
    const complaints = JSON.parse(result);
    answer = complaints.length
      ? complaints.map(item => `${item.ticketId}: ${item.title} — ${item.status}`).join('\n')
      : 'You have no open complaints.';
  } else {
    answer = await answerCampusQuestion(question);
  }
  const message = await AssistantMessage.create({ userId: req.user.id, question, answer });
  res.status(201).json(serializeMessage(message));
}
