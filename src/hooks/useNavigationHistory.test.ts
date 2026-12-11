import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateRootBackExit,
  popNavStack,
  pushNavStack,
  type NavHistoryEntry,
} from './useNavigationHistory';

test('pushNavStack records multi-step internal journey and avoids consecutive duplicates', () => {
  let stack: NavHistoryEntry[] = [{ section: 'dashboard' }];
  stack = pushNavStack(stack, { section: 'more' });
  stack = pushNavStack(stack, { section: 'diary', diaryDate: '2026-12-11', diaryView: 'notebook' });
  stack = pushNavStack(stack, { section: 'diary', diaryDate: '2026-12-11', diaryView: 'notebook' }); // duplicate ignored
  stack = pushNavStack(stack, { section: 'diary', diaryDate: '2026-12-11', diaryView: 'calendar' });
  stack = pushNavStack(stack, { section: 'diary', diaryDate: '2026-12-09', diaryView: 'notebook' });

  assert.equal(stack.length, 5);
  assert.equal(stack[4].diaryDate, '2026-12-09');
});

test('popNavStack steps cleanly back through Diary Entry -> Calendar -> Diary -> More -> Home', () => {
  let stack: NavHistoryEntry[] = [
    { section: 'dashboard' },
    { section: 'more' },
    { section: 'diary', diaryDate: '2026-12-11', diaryView: 'notebook' },
    { section: 'diary', diaryDate: '2026-12-11', diaryView: 'calendar' },
    { section: 'diary', diaryDate: '2026-12-09', diaryView: 'notebook' },
  ];

  let res = popNavStack(stack);
  assert.equal(res.popped, true);
  assert.equal(res.nextStack[res.nextStack.length - 1].diaryView, 'calendar');

  res = popNavStack(res.nextStack);
  assert.equal(res.popped, true);
  assert.equal(res.nextStack[res.nextStack.length - 1].diaryDate, '2026-12-11');

  res = popNavStack(res.nextStack);
  assert.equal(res.popped, true);
  assert.equal(res.nextStack[res.nextStack.length - 1].section, 'more');

  res = popNavStack(res.nextStack);
  assert.equal(res.popped, true);
  assert.equal(res.nextStack[res.nextStack.length - 1].section, 'dashboard');

  res = popNavStack(res.nextStack);
  assert.equal(res.popped, false);
});

test('evaluateRootBackExit requires second press within 2 seconds and resets after timeout', () => {
  const first = evaluateRootBackExit(null, 1000, 2000);
  assert.equal(first.shouldExit, false);
  assert.equal(first.nextLastPressMs, 1000);

  // Second press within 2s -> exit allowed
  const secondFast = evaluateRootBackExit(first.nextLastPressMs, 2500, 2000);
  assert.equal(secondFast.shouldExit, true);
  assert.equal(secondFast.nextLastPressMs, null);

  // Second press after >2s -> resets, does NOT exit
  const secondSlow = evaluateRootBackExit(1000, 3500, 2000);
  assert.equal(secondSlow.shouldExit, false);
  assert.equal(secondSlow.nextLastPressMs, 3500);
});
