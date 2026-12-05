import test from 'node:test';
import assert from 'node:assert/strict';
import { vi } from './vi';
import { en } from './en';
import { formatVnd, translate } from './index';

test('Vietnamese and English dictionaries have identical key coverage and no empty strings', () => {
  const viKeys = Object.keys(vi).sort();
  const enKeys = Object.keys(en).sort();
  assert.deepEqual(enKeys, viKeys);

  for (const key of viKeys) {
    assert.ok(vi[key as keyof typeof vi].trim().length > 0, `Empty vi key: ${key}`);
    assert.ok(en[key as keyof typeof en].trim().length > 0, `Empty en key: ${key}`);
  }
});

test('translate interpolates placeholders and formatVnd keeps VND amount invariant across languages', () => {
  assert.equal(translate('vi', 'journal.feedingSaved', { amount: '1,5' }), 'Đã ghi nhận 1,5 kg thức ăn.');
  assert.equal(translate('en', 'journal.feedingSaved', { amount: '1.5' }), '1.5 kg of feed recorded.');

  const viVnd = formatVnd(4500000, 'vi');
  const enVnd = formatVnd(4500000, 'en');
  assert.ok(viVnd.endsWith('VND'));
  assert.ok(enVnd.endsWith('VND'));
  assert.equal(viVnd.replace(/\D/g, ''), enVnd.replace(/\D/g, ''));
});
