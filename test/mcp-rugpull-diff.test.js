import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { diffMcpSnapshots } from '../src/aggregator.js';

test('sig-010 acceptance fixture (5/5 cases) passes deterministically', () => {
  const p = existsSync('/workspace/demand-pulse/fixtures/mcp-rugpull-diff.json')
    ? '/workspace/demand-pulse/fixtures/mcp-rugpull-diff.json'
    : '/tmp/sig010.json';
  const fixture = JSON.parse(readFileSync(p, 'utf8'));
  for (const c of fixture.cases) {
    const res = diffMcpSnapshots(c.pinned_snapshot, c.current_snapshot);
    assert.equal(res.drift_detected, c.expected.drift_detected, `Case ${c.id} drift_detected mismatch`);
    assert.equal(res.severity, c.expected.severity, `Case ${c.id} severity mismatch`);
    
    // Check that all expected rule_ids are present
    for (const expectedRule of c.expected.rule_ids) {
      assert.ok(
        res.rule_ids.includes(expectedRule),
        `Case ${c.id} missing expected rule_id ${expectedRule}. Found: ${res.rule_ids.join(', ')}`
      );
    }

    if (!c.expected.drift_detected) {
      assert.equal(res.rule_ids.length, 0, `Case ${c.id} should have 0 rules`);
      assert.equal(res.findings.length, 0, `Case ${c.id} should have 0 findings`);
    }
  }
});
