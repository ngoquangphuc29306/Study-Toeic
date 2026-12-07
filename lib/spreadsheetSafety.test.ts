import { describe, expect, it } from 'vitest';
import { sanitizeCellForSpreadsheet } from './spreadsheetSafety';

describe('sanitizeCellForSpreadsheet', () => {
  it('prefixes a leading apostrophe for formula-trigger characters', () => {
    expect(sanitizeCellForSpreadsheet('=HYPERLINK("http://evil.tld","x")')).toBe(
      "'=HYPERLINK(\"http://evil.tld\",\"x\")",
    );
    expect(sanitizeCellForSpreadsheet('+1234')).toBe("'+1234");
    expect(sanitizeCellForSpreadsheet('-1234')).toBe("'-1234");
    expect(sanitizeCellForSpreadsheet('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(sanitizeCellForSpreadsheet('\t=cmd')).toBe("'\t=cmd");
  });

  it('leaves ordinary text untouched', () => {
    expect(sanitizeCellForSpreadsheet('hello world')).toBe('hello world');
    expect(sanitizeCellForSpreadsheet('')).toBe('');
    expect(sanitizeCellForSpreadsheet('note with - in the middle')).toBe(
      'note with - in the middle',
    );
  });
});
