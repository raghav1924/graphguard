import test from 'node:test';
import assert from 'node:assert';
import { QueryParser } from '../core/queryParser.js';
import { GraphAuditor } from '../core/graphAuditor.js';
import { StudioServer } from '../studio/server.js';

test('QueryParser: computes depth, aliases, list multipliers, and N+1 estimate', () => {
  const [depthBomb, aliasStorm, safeQuery] = QueryParser.getBuiltInFixtures();

  const m1 = QueryParser.analyze(depthBomb.query);
  assert.ok(m1.depth >= 8);
  assert.ok(m1.complexityScore > 1000);
  assert.strictEqual(m1.maxListArg, 200);

  const m2 = QueryParser.analyze(aliasStorm.query);
  assert.strictEqual(m2.aliasCount, 10);

  const m3 = QueryParser.analyze(safeQuery.query);
  assert.ok(m3.depth <= 4);
});

test('GraphAuditor: detects depth bomb, alias bombing, and grades safe query A+', () => {
  const [depthBomb, aliasStorm, safeQuery] = QueryParser.getBuiltInFixtures();

  const r1 = GraphAuditor.audit(depthBomb);
  assert.ok(r1.findings.some((f) => f.ruleId === 'GG-001'));
  assert.ok(r1.findings.some((f) => f.ruleId === 'GG-002'));
  assert.strictEqual(r1.grade, 'F');

  const r2 = GraphAuditor.audit(aliasStorm);
  assert.ok(r2.findings.some((f) => f.ruleId === 'GG-003'));

  const r3 = GraphAuditor.audit(safeQuery);
  assert.strictEqual(r3.grade, 'A+');
  assert.strictEqual(r3.findings.length, 0);

  const md = GraphAuditor.toMarkdown(r1);
  assert.ok(md.includes('GraphGuard Audit'));
});

test('StudioServer: serves Bento Grid UI and /api/audit endpoint', async () => {
  const studio = new StudioServer(7777);
  await studio.start();
  try {
    const health = await fetch('http://localhost:7777/api/health');
    assert.strictEqual(health.status, 200);

    const html = await fetch('http://localhost:7777/');
    const body = await html.text();
    assert.ok(body.includes('GraphGuard'));

    const auditRes = await fetch('http://localhost:7777/api/audit', {
      method: 'POST',
      body: JSON.stringify({
        name: 'deep-test',
        query: '{ a { b { c { d { e { f { g { id } } } } } } } }'
      })
    });
    const data = (await auditRes.json()) as { report: { findings: Array<{ ruleId: string }> } };
    assert.ok(data.report.findings.some((f) => f.ruleId === 'GG-001'));
  } finally {
    await studio.stop();
  }
});
