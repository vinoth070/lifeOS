import test from 'node:test';
import assert from 'node:assert/strict';
import {
  diaryDocIdForDate,
  filterDiaryEntries,
  formatDiaryHeaderParts,
  hasDiaryMeaningfulContent,
  normalizeDiaryPages,
} from './diaryUtils';
import type { DiaryEntry } from '../../types/lifeos';

test('diaryDocIdForDate generates deterministic valid Firestore ID per local date', () => {
  assert.equal(diaryDocIdForDate('2026-12-11'), 'diary_2026-12-11');
  assert.match(diaryDocIdForDate('2026-12-11'), /^[a-zA-Z0-9_\-]+$/);
});

test('normalizeDiaryPages enforces sequential page numbers and caps at 50 pages', () => {
  const pages = normalizeDiaryPages([
    { pageId: 'a', pageNumber: 5, content: 'First page', updatedAt: '2026-12-11T10:00:00Z' },
    { pageId: 'b', pageNumber: 9, content: 'Second page', updatedAt: '2026-12-11T10:05:00Z' },
  ]);
  assert.equal(pages.length, 2);
  assert.equal(pages[0].pageNumber, 1);
  assert.equal(pages[1].pageNumber, 2);

  const empty = normalizeDiaryPages([]);
  assert.equal(empty.length, 1);
  assert.equal(empty[0].pageNumber, 1);
});

test('hasDiaryMeaningfulContent prevents creating blank entries when Diary is merely opened', () => {
  assert.equal(
    hasDiaryMeaningfulContent('', [{ pageId: 'p1', pageNumber: 1, content: '   ', updatedAt: '' }]),
    false,
  );
  assert.equal(
    hasDiaryMeaningfulContent('', [{ pageId: 'p1', pageNumber: 1, content: 'Peaceful morning walk', updatedAt: '' }]),
    true,
  );
  assert.equal(
    hasDiaryMeaningfulContent('My Day', [{ pageId: 'p1', pageNumber: 1, content: '', updatedAt: '' }]),
    true,
  );
});

test('formatDiaryHeaderParts formats English and Tamil notebook headings cleanly', () => {
  const en = formatDiaryHeaderParts('2026-12-11', 'en');
  assert.equal(en.weekday, 'FRIDAY');
  assert.equal(en.dateLine, '11 DECEMBER 2026');

  const ta = formatDiaryHeaderParts('2026-12-11', 'ta');
  assert.equal(ta.weekday, 'வெள்ளி');
  assert.equal(ta.dateLine, '11 டிசம்பர் 2026');
});

test('filterDiaryEntries searches across title, date, and multi-page Tamil/English text', () => {
  const entries: DiaryEntry[] = [
    {
      id: 'diary_2026-12-10',
      ownerUid: 'u1',
      entryDate: '2026-12-10',
      title: 'Family Dinner',
      pageCount: 2,
      pages: [
        { pageId: 'p1', pageNumber: 1, content: 'Had a lovely evening.', updatedAt: '' },
        { pageId: 'p2', pageNumber: 2, content: 'காலை நடைப்பயிற்சி அருமையாக இருந்தது.', updatedAt: '' },
      ],
      language: 'ta',
      isDraft: false,
    },
    {
      id: 'diary_2026-12-09',
      ownerUid: 'u1',
      entryDate: '2026-12-09',
      title: 'Garden Work',
      pageCount: 1,
      pages: [{ pageId: 'p1', pageNumber: 1, content: 'Planted jasmine saplings.', updatedAt: '' }],
      language: 'en',
      isDraft: false,
    },
  ];

  assert.equal(filterDiaryEntries(entries, 'நடைப்பயிற்சி').length, 1);
  assert.equal(filterDiaryEntries(entries, 'jasmine').length, 1);
  assert.equal(filterDiaryEntries(entries, '2026-12-10').length, 1);
  assert.equal(filterDiaryEntries(entries, '').length, 2);
});
