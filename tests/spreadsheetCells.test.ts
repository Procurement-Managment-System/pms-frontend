import assert from 'node:assert/strict';
import test from 'node:test';
import { csvCell, spreadsheetCell } from '../src/api/reports/spreadsheetCells.ts';

test('neutralizes every formula prefix in both spreadsheet export formats', () => {
  for (const prefix of ['=', '+', '-', '@', '\t', '\r']) {
    const input = prefix + 'SUM(1,2)';
    assert.equal(csvCell(input), `"'${input}"`);
    assert.deepEqual(spreadsheetCell(input), { type: 'String', text: "'" + input });
  }
});

test('retains real numbers and preserves identifiers with leading zeros as text', () => {
  assert.equal(csvCell(-500), '-500');
  assert.equal(csvCell('-500'), "\"'-500\"");
  assert.equal(csvCell('000123'), "\"'000123\"");
  assert.equal(csvCell('comma, "quote"'), '"comma, ""quote"""');
  assert.deepEqual(spreadsheetCell(-500), { type: 'Number', text: '-500' });
  assert.deepEqual(spreadsheetCell('000123'), { type: 'String', text: '000123' });
  assert.deepEqual(spreadsheetCell('-500'), { type: 'String', text: "'-500" });
});
