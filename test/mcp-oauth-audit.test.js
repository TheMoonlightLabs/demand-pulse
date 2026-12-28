import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { auditMcpOauth } from '../src/aggregator.js';

test('sig-011 acceptance fixture suite (fixtures/mcp-oauth-audit.json)', () => {
  let fixtureData;
  if (existsSync('/tmp/sig011.json')) {
    fixtureData = readFileSync('/tmp/sig011.json', 'utf8');
  } else if (existsSync('./fixtures/mcp-oauth-audit.json')) {
    fixtureData = readFileSync('./fixtures/mcp-oauth-audit.json', 'utf8');
  } else {
    throw new Error('sig-011 fixture not found at /tmp/sig011.json or ./fixtures/mcp-oauth-audit.json');
  }
  const fixture = JSON.parse(fixtureData);

  assert.equal(fixture.signal_id, 'sig-011');
  assert.ok(fixture.cases.length >= 5, 'Must have at least 5 test cases');

  for (const testCase of fixture.cases) {
    const result = auditMcpOauth(testCase.input);
    assert.equal(
      result.compliant,
      testCase.expected.compliant,
      `Case ${testCase.id} compliant mismatch`
    );
    assert.equal(
      result.severity,
      testCase.expected.severity,
      `Case ${testCase.id} severity mismatch`
    );
    assert.deepEqual(
      result.rule_ids.sort(),
      testCase.expected.rule_ids.sort(),
      `Case ${testCase.id} rule_ids mismatch`
    );
  }
});
