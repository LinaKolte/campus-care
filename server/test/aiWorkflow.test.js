import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeComplaint } from '../src/services/aiWorkflow.js';

test('LangGraph fallback classifies a complaint and detects a likely duplicate', async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const result = await analyzeComplaint(
      'Wi-Fi keeps dropping in the reading hall',
      [{ id: 'CC-1200', text: 'Wi-Fi connection drops repeatedly in the reading hall' }]
    );
    assert.equal(result.category, 'IT');
    assert.equal(result.department, 'IT Support');
    assert.equal(result.duplicateOf, 'CC-1200');
    assert.equal(result.fallback, true);
  } finally {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  }
});

test('LangGraph fallback does not mark unrelated complaints as duplicates', async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const result = await analyzeComplaint(
      'The canteen food is cold today',
      [{ id: 'CC-1201', text: 'A projector is broken in the physics classroom' }]
    );
    assert.equal(result.category, 'Canteen');
    assert.equal(result.duplicateOf, null);
  } finally {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  }
});
