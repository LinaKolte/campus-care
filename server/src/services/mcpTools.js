import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { Complaint } from '../models.js';

function complaintScope(user) {
  if (user.role === 'admin') return {};
  if (user.role === 'staff') return { assignedTo: user.id };
  return { $or: [{ studentId: user.id }, { submittedBy: user.id }] };
}

export async function callCampusTool(user, name, args) {
  const server = new McpServer({ name: 'campuscare-tools', version: '1.0.0' });
  server.registerTool('get_complaint_status', {
    title: 'Get complaint status',
    description: 'Read the status of a complaint visible to the authenticated user.',
    inputSchema: { ticketId: z.string().regex(/^CC-\d+$/i) },
    annotations: { readOnlyHint: true, openWorldHint: false }
  }, async ({ ticketId }) => {
    const complaint = await Complaint.findOne({
      ticketId: ticketId.toUpperCase(),
      ...complaintScope(user)
    }).select('ticketId title status department dept priority assignedTo').populate('assignedTo', 'name');
    const text = complaint
      ? JSON.stringify({
        found: true,
        ticketId: complaint.ticketId,
        title: complaint.title,
        status: complaint.status,
        department: complaint.department || complaint.dept,
        priority: complaint.priority,
        assignedTo: complaint.assignedTo?.name || null
      })
      : JSON.stringify({ found: false, message: 'No complaint with that ticket is available to this account.' });
    return { content: [{ type: 'text', text }] };
  });
  server.registerTool('list_my_open_complaints', {
    title: 'List visible open complaints',
    description: 'List up to five open complaints visible to the authenticated user.',
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: false }
  }, async () => {
    const complaints = await Complaint.find({
      ...complaintScope(user),
      status: { $in: ['Submitted', 'Assigned', 'In Progress'] }
    }).select('ticketId title status department dept').sort('-createdAt').limit(5).lean();
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(complaints.map(item => ({
          ticketId: item.ticketId,
          title: item.title,
          status: item.status,
          department: item.department || item.dept
        })))
      }]
    };
  });

  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'campuscare-assistant', version: '1.0.0' });
  try {
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
    const result = await client.callTool({ name, arguments: args });
    if (result.isError) throw new Error('CampusCare tool call failed');
    return result.content.filter(item => item.type === 'text').map(item => item.text).join('\n');
  } finally {
    await Promise.allSettled([client.close(), server.close()]);
  }
}
