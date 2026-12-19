import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { join } from 'path';

/** The Android fork pins the same counts and hashes in SharedVectorFilesPinTest.kt. */
const read = (name: string) =>
  readFileSync(join(__dirname, '..', '__mocks__', 'dataMocks', name));
const sha256 = (bytes: Buffer) =>
  createHash('sha256').update(bytes).digest('hex');

describe('shared vector files', () => {
  test('Tests that the AQ1 vector file fails the run when its count or SHA-256 drifts from 72 vectors and the pin. The Android fork holds a byte-identical copy.', () => {
    const bytes = read('aq1MemoVectors.json');
    expect(JSON.parse(bytes.toString('utf8'))).toHaveLength(72);
    expect(sha256(bytes)).toBe(
      'bc337d642ba9df0996f9ce651ee4012915d5fdf9426c88ad9a17b55a72e10b3c',
    );
  });

  test('Tests that the donor search vector file fails the run when its count or SHA-256 drifts from 46 cases, 3 codes and the pin. The Android fork holds a byte-identical copy.', () => {
    const bytes = read('donorSearchVectors.json');
    const vectorFile = JSON.parse(bytes.toString('utf8'));
    expect(vectorFile.cases).toHaveLength(46);
    expect(vectorFile.codes).toHaveLength(3);
    expect(sha256(bytes)).toBe(
      'f02203acc7da132603e604b377339d8ded16024b82b4cedc92f1386b9963e43f',
    );
  });
});
