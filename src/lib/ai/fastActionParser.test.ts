import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSimpleUserRequest } from './fastActionParser';

const TODAY = '2026-12-11';

test('parses simple expense instantly without AI', () => {
  const res = parseSimpleUserRequest('Today I spent 250 rupees on vegetables', TODAY);
  assert.ok(res);
  assert.equal(res.kind, 'expense');
  assert.equal(res.amountPaise, 25000);
  assert.equal(res.expenseCategory, 'food');
  assert.equal(res.date, TODAY);
  assert.equal(res.handledLocally, true);
});

test('parses tomorrow morning task instantly without AI', () => {
  const res = parseSimpleUserRequest('Tomorrow morning I need to go walking', TODAY);
  assert.ok(res);
  assert.equal(res.kind, 'task');
  assert.equal(res.date, '2026-12-12');
  assert.equal(res.time, '07:00');
  assert.equal(res.taskCategory, 'fitness');
  assert.equal(res.completed, false);
});

test('parses reminder request instantly without AI', () => {
  const res = parseSimpleUserRequest('Remind me to pay the electricity bill tomorrow at 5 pm', TODAY);
  assert.ok(res);
  assert.equal(res.kind, 'reminder');
  assert.equal(res.date, '2026-12-12');
  assert.equal(res.time, '17:00');
  assert.equal(res.reminderType, 'expense');
});

test('parses completed task and reflection mistake instantly', () => {
  const done = parseSimpleUserRequest('I completed my shopping', TODAY);
  assert.ok(done);
  assert.equal(done.kind, 'task');
  assert.equal(done.completed, true);

  const mistake = parseSimpleUserRequest('I made a mistake today because I forgot an important task', TODAY);
  assert.ok(mistake);
  assert.equal(mistake.kind, 'reflection');
});

test('routes analytical advice questions to server AI instead of local parser', () => {
  const advice = parseSimpleUserRequest('Summarize my recent progress and give tips?', TODAY);
  assert.equal(advice, null);
});
