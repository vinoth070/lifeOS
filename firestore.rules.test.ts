import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Static verification test suite for LIFEOS Firestore security rules invariants
const rulesContent = fs.readFileSync('./firestore.rules', 'utf8');

test('rules enforce global default-deny catch-all at top', () => {
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
});

test('rules require email_verified == true on all owner operations', () => {
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
});

test('rules cover all 13 collections from firebase-blueprint.json', () => {
  const collections = [
    'profile', 'tasks', 'habits', 'habitLogs', 'goals', 'reflections',
    'foodLogs', 'fitnessLogs', 'expenses', 'budgets', 'reminders', 'notes', 'diaryEntries',
  ];
  for (const col of collections) {
    assert.match(rulesContent, new RegExp(`match /${col}/\\{`), `Missing match block for ${col}`);
  }
});

test('rules enforce diary privacy, bounded pages array, and immutable entryDate', () => {
  assert.match(rulesContent, /data\.pages\.size\(\) <= 50/);
  assert.match(rulesContent, /incoming\(\)\.entryDate == existing\(\)\.entryDate/);
});

test('rules enforce server timestamps and immutable ownerUid/createdAt', () => {
  assert.match(rulesContent, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesContent, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesContent, /incoming\(\)\.ownerUid == existing\(\)\.ownerUid/);
  assert.match(rulesContent, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
});

test('rules enforce strict owner check on every allow list', () => {
  const listMatches = rulesContent.match(/allow list:[^\n]+/g) || [];
  assert.ok(listMatches.length >= 12, 'Expected list rules for user collections');
  for (const line of listMatches) {
    if (!line.includes('if false')) {
      assert.ok(line.includes('existing().ownerUid == request.auth.uid'), `Weak allow list: ${line}`);
    }
  }
});

test('rules safely allow verified owner getDoc checks on not-yet-created documents', () => {
  const getMatches = rulesContent.match(/allow get:[^\n]+/g) || [];
  assert.equal(getMatches.length, 13, 'Expected allow get rules for all 13 collections');
  for (const line of getMatches) {
    assert.ok(line.includes('isOwner(uid)'), `Missing owner guard on allow get: ${line}`);
    assert.ok(
      line.includes('(resource == null || existing().ownerUid == request.auth.uid)'),
      `Missing resource == null guard on allow get (breaks getDoc on new docs): ${line}`,
    );
  }
});

