/**
 * GraphGuard Embedded Bento Grid Studio Server (Port 7676)
 * Author: Jatin Sharma (https://jatinsh.netlify.app/)
 */

import http from 'http';
import { GraphAuditor } from '../core/graphAuditor.js';
import { QueryParser } from '../core/queryParser.js';

export class StudioServer {
  private server?: http.Server;

  constructor(private readonly port = 7676) {}

  async start(): Promise<void> {
    return new Promise((resolve) => {
      this.server = http.createServer((req, res) => {
        const url = new URL(req.url || '/', `http://localhost:${this.port}`);

        if (req.method === 'GET' && url.pathname === '/api/health') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, service: 'graphguard', port: this.port }));
          return;
        }

        if (req.method === 'POST' && url.pathname === '/api/audit') {
          let body = '';
          req.on('data', (c) => (body += c));
          req.on('end', () => {
            try {
              const payload = JSON.parse(body || '{}') as { query?: string; name?: string };
              const report = GraphAuditor.audit({
                name: payload.name || 'custom-query',
                query: payload.query || '',
                maxDepth: 6,
                maxComplexity: 1000,
                maxAliases: 8,
                introspectionEnabled: false,
                persistedQueriesOnly: false,
                dataLoaderEnabled: false
              });
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ query: payload.query || '', report }));
            } catch (err) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Invalid payload' }));
            }
          });
          return;
        }

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(this.renderHtml());
      });

      this.server.listen(this.port, () => resolve());
    });
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    await new Promise<void>((resolve) => this.server!.close(() => resolve()));
  }

  private renderHtml(): string {
    const initial = QueryParser.getBuiltInFixtures().map((input) => ({
      input,
      report: GraphAuditor.audit(input)
    }));

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>GraphGuard — GraphQL Complexity &amp; Depth-Bomb Linter Studio</title>
  <style>
    :root {
      --bg: #070a12; --surface: rgba(15, 23, 42, 0.72); --border: rgba(148,163,184,0.16);
      --text: #f8fafc; --muted: #94a3b8; --emerald: #10b981; --cyan: #38bdf8; --amber: #f59e0b; --rose: #f43f5e;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; font-family: Inter, -apple-system, sans-serif; color: var(--text); min-height: 100vh;
      background: radial-gradient(circle at 15% 10%, rgba(244,63,94,0.08), transparent 36%),
                  radial-gradient(circle at 85% 0%, rgba(56,189,248,0.08), transparent 32%), var(--bg);
    }
    .shell { max-width: 1320px; margin: 0 auto; padding: 20px; }
    .topbar {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
      padding: 14px 20px; border-radius: 16px; background: var(--surface); backdrop-filter: blur(16px);
      border: 1px solid var(--border); box-shadow: 6px 6px 18px rgba(0,0,0,0.45);
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .logo {
      width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center;
      background: linear-gradient(135deg, #f43f5e, #38bdf8); color: #fff; font-weight: 800; font-family: monospace;
    }
    .pills { display: flex; flex-wrap: wrap; gap: 8px; }
    .btn {
      border: 1px solid var(--border); background: #0b1220; color: var(--text);
      padding: 7px 13px; border-radius: 999px; font-size: 12px; font-weight: 600; cursor: pointer;
    }
    .btn.active { background: #f8fafc; color: #070a12; border-color: #f8fafc; }
    .bento { display: grid; grid-template-columns: repeat(12, 1fr); gap: 16px; margin-top: 16px; }
    .card {
      background: var(--surface); backdrop-filter: blur(16px); border: 1px solid var(--border);
      border-radius: 16px; padding: 18px; box-shadow: 6px 6px 16px rgba(0,0,0,0.38);
    }
    .span-3 { grid-column: span 3; } .span-4 { grid-column: span 4; }
    .span-6 { grid-column: span 6; } .span-12 { grid-column: span 12; }
    @media (max-width: 960px) { .span-3, .span-4, .span-6 { grid-column: span 12; } }
    .eyebrow { font-family: monospace; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
    .metric { font-size: 28px; font-weight: 700; margin-top: 8px; }
    .sub { font-size: 12px; color: var(--muted); margin-top: 4px; }
    .finding { border: 1px solid var(--border); border-radius: 12px; padding: 12px; margin-top: 10px; background: rgba(7,10,18,0.6); }
    .sev { font-family: monospace; font-size: 10px; padding: 2px 7px; border-radius: 999px; font-weight: 700; text-transform: uppercase; margin-right: 6px; }
    .sev-critical { background: rgba(244,63,94,.18); color: var(--rose); }
    .sev-high { background: rgba(245,158,11,.18); color: var(--amber); }
    .sev-medium { background: rgba(56,189,248,.18); color: var(--cyan); }
    .sev-low { background: rgba(16,185,129,.18); color: var(--emerald); }
    pre, textarea { width: 100%; margin: 10px 0 0; padding: 12px; border-radius: 12px; background: #05070d; border: 1px solid var(--border); overflow-x: auto; font-family: monospace; font-size: 11px; color: #e2e8f0; }
    textarea { min-height: 150px; }
  </style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <div class="logo">GG</div>
        <div>
          <div style="font-weight:700;font-size:15px;">GraphGuard <span style="color:var(--rose);font-family:monospace;font-size:12px;">v1.0</span></div>
          <div style="font-size:11px;color:var(--muted);">GraphQL Complexity · Depth-Bomb &amp; N+1 Resolver Linter</div>
        </div>
      </div>
      <div class="pills" id="tabs"></div>
      <div class="pills"><button class="btn" onclick="exportJson()">Export JSON</button></div>
    </header>

    <section class="bento">
      <div class="card span-3">
        <div class="eyebrow">01 // Health Score</div>
        <div style="display:flex;align-items:center;gap:14px;margin-top:10px;">
          <svg width="84" height="84" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="42" stroke="rgba(148,163,184,0.16)" stroke-width="10" fill="none"></circle>
            <circle id="gaugeRing" cx="50" cy="50" r="42" stroke="#10b981" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="263.89" stroke-dashoffset="263.89" transform="rotate(-90 50 50)"></circle>
            <text id="gaugeScore" x="50" y="55" text-anchor="middle" fill="#f8fafc" font-size="20" font-weight="700">--</text>
          </svg>
          <div><div class="metric" id="gradeText">--</div><div class="sub" id="nameMeta">--</div></div>
        </div>
      </div>
      <div class="card span-3"><div class="eyebrow">02 // Query Depth</div><div class="metric" id="depthMetric">0</div><div class="sub">Max safe depth: 6</div></div>
      <div class="card span-3"><div class="eyebrow">03 // Complexity Cost</div><div class="metric" id="costMetric">0</div><div class="sub" id="aliasSub">Aliases: 0</div></div>
      <div class="card span-3"><div class="eyebrow">04 // DB Queries (Naive → DL)</div><div class="metric" id="dbMetric">1 → 1</div><div class="sub">DataLoader batch reduction</div></div>

      <div class="card span-6">
        <div class="eyebrow">05 // GraphQL Query Document</div>
        <pre id="queryCode" style="max-height:280px;"></pre>
      </div>

      <div class="card span-6">
        <div class="eyebrow">06 // 10-Rule DoS &amp; N+1 Diagnostics</div>
        <div id="findingsList" style="max-height:280px;overflow-y:auto;"></div>
      </div>

      <div class="card span-6">
        <div class="eyebrow">07 // Hardened GraphQL Armor Config</div>
        <pre id="armorCode"></pre>
      </div>

      <div class="card span-6">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div class="eyebrow">08 // Test Custom GraphQL Query</div>
          <button class="btn active" onclick="auditCustom()">Analyze Query</button>
        </div>
        <textarea id="customQuery" placeholder="query { viewer { id posts(first: 50) { title } } }"></textarea>
      </div>
    </section>
  </div>

  <script>
    const DATA = ${JSON.stringify(initial)};
    let idx = 0;
    function renderTabs() {
      document.getElementById('tabs').innerHTML = DATA.map((d, i) =>
        '<button class="btn ' + (i === idx ? 'active' : '') + '" onclick="pick(' + i + ')">' + d.input.name + '</button>'
      ).join('');
    }
    function pick(i) { idx = i; renderTabs(); render(); }
    function render() {
      const { input, report } = DATA[idx];
      const circ = 263.89;
      const ring = document.getElementById('gaugeRing');
      ring.style.strokeDashoffset = String(circ - (circ * report.healthScore) / 100);
      ring.style.stroke = report.healthScore >= 82 ? '#10b981' : report.healthScore >= 60 ? '#f59e0b' : '#f43f5e';
      document.getElementById('gaugeScore').textContent = report.healthScore + '%';
      document.getElementById('gradeText').textContent = 'Grade ' + report.grade;
      document.getElementById('nameMeta').textContent = report.name;
      document.getElementById('depthMetric').textContent = String(report.metrics.depth);
      document.getElementById('costMetric').textContent = String(report.metrics.complexityScore);
      document.getElementById('aliasSub').textContent = 'Aliases: ' + report.metrics.aliasCount;
      document.getElementById('dbMetric').textContent = report.metrics.estimatedDbQueriesNaive + ' → ' + report.metrics.estimatedDbQueriesDataLoader;
      document.getElementById('queryCode').textContent = input.query;
      document.getElementById('armorCode').textContent = report.hardenedArmorConfig;
      document.getElementById('findingsList').innerHTML = report.findings.length === 0
        ? '<div class="sub" style="margin-top:12px;color:var(--emerald);">✔ Zero GraphQL DoS or N+1 issues.</div>'
        : report.findings.map(f => '<div class="finding"><div><span class="sev sev-' + f.severity + '">' + f.severity + '</span><strong>' + f.ruleId + ': ' + f.title + '</strong></div><div class="sub">' + f.description + '</div><div class="sub" style="color:var(--cyan);">Fix: ' + f.remediation + '</div></div>').join('');
    }
    async function auditCustom() {
      const query = document.getElementById('customQuery').value;
      const res = await fetch('/api/audit', { method: 'POST', body: JSON.stringify({ name: 'custom-query', query }) });
      const data = await res.json();
      DATA.unshift({ input: { name: 'custom-query', query }, report: data.report });
      pick(0);
    }
    function exportJson() {
      const blob = new Blob([JSON.stringify(DATA[idx], null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = DATA[idx].input.name + '-graphguard.json'; a.click();
    }
    renderTabs(); render();
  </script>
</body>
</html>`;
  }
}
