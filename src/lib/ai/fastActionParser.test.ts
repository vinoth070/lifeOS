import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSimpleUserRequest } from './fastActionParser';

const TODAY = '2026-12-11';

test('parses simple expense instantly without AI', () => {
  const res = parseSimpleUserRequest('Today I spent 250 rupees on vegetables', TODAY);
  assert.ok(res);
  assert.equal(res.kind, 'expense');
  assert.equal(res.actionType, 'ADD_EXPENSE');
  assert.equal(res.amountPaise, 25000);
  assert.equal(res.expenseCategory, 'food');
  assert.equal(res.date, TODAY);
  assert.equal(res.handledLocally, true);
});

test('parses Tamil expense and reminder requests accurately', () => {
  const exp = parseSimpleUserRequest('இன்னைக்கு 500 ரூபாய் மளிகை செலவு', TODAY);
  assert.ok(exp);
  assert.equal(exp.kind, 'expense');
  assert.equal(exp.actionType, 'ADD_EXPENSE');
  assert.equal(exp.amountPaise, 50000);
  assert.equal(exp.expenseCategory, 'food');

  const rem = parseSimpleUserRequest('நாளைக்கு மாலை கரண்ட் பில் கட்ட ரிமைண்டர் வை', TODAY);
  assert.ok(rem);
  assert.equal(rem.kind, 'reminder');
  assert.equal(rem.actionType, 'CREATE_REMINDER');
  assert.equal(rem.date, '2026-12-12');
  assert.equal(rem.time, '18:00');
  assert.equal(rem.reminderType, 'expense');
});

test('parses Tamil and Tanglish morning tasks with exact clock times', () => {
  const taTask = parseSimpleUserRequest('நாளைக்கு காலை 6 மணிக்கு வாக்கிங் போகணும்', TODAY);
  assert.ok(taTask);
  assert.equal(taTask.kind, 'task');
  assert.equal(taTask.actionType, 'CREATE_TASK');
  assert.equal(taTask.date, '2026-12-12');
  assert.equal(taTask.time, '06:00');
  assert.equal(taTask.taskCategory, 'fitness');

  const tanglishTask = parseSimpleUserRequest('nalai morning 6 am walking poganum', TODAY);
  assert.ok(tanglishTask);
  assert.equal(tanglishTask.kind, 'task');
  assert.equal(tanglishTask.date, '2026-12-12');
  assert.equal(tanglishTask.time, '06:00');
});

test('parses diary draft and personal goal intents in English and Tamil', () => {
  const diary = parseSimpleUserRequest('Write in my diary: Peaceful evening walk with family', TODAY);
  assert.ok(diary);
  assert.equal(diary.kind, 'diary');
  assert.equal(diary.actionType, 'CREATE_DIARY_DRAFT');
  assert.equal(diary.title, 'Peaceful evening walk with family');

  const goal = parseSimpleUserRequest('புதிய இலக்கு: தினமும் 6000 அடி நடப்பது', TODAY);
  assert.ok(goal);
  assert.equal(goal.kind, 'goal');
  assert.equal(goal.actionType, 'CREATE_GOAL');
});

test('parses completed task and reflection mistake instantly', () => {
  const done = parseSimpleUserRequest('இன்று முக்கியமான வேலை முடித்துவிட்டேன்', TODAY);
  assert.ok(done);
  assert.equal(done.kind, 'task');
  assert.equal(done.actionType, 'COMPLETE_TASK');
  assert.equal(done.completed, true);

  const mistake = parseSimpleUserRequest('I made a mistake today because I forgot an important task', TODAY);
  assert.ok(mistake);
  assert.equal(mistake.kind, 'reflection');
});

test('routes analytical questions and complex Tamil rescheduling to server AI', () => {
  assert.equal(parseSimpleUserRequest('Summarize my recent progress and give tips?', TODAY), null);
  assert.equal(parseSimpleUserRequest('இந்த வாரம் எவ்வளவு செலவு ஆச்சு?', TODAY), null);
  assert.equal(parseSimpleUserRequest('நான் நேற்று திட்டமிட்டதை முடிக்கல. அதை நாளைக்கு மாற்று.', TODAY), null);
});
