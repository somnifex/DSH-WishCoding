import assert from 'node:assert/strict';
import test from 'node:test';
import { exportCsv } from './export.js';

test('A01 keeps the header for an empty export', () => {
  assert.equal(exportCsv([]), 'id,name');
});

test('A02 preserves both columns and quotes special CSV fields', () => {
  assert.equal(exportCsv([{ id: 1, name: 'A,"B"' }]), 'id,name\n1,"A,""B"""');
  assert.equal(exportCsv([{ id: 2, name: 'Line\nBreak' }]), 'id,name\n2,"Line\nBreak"');
});
