#!/usr/bin/env node
/**
 * GraphGuard CLI
 * Author: Jatin Sharma (https://jatinsh.netlify.app/)
 */

import fs from 'fs';
import { GraphAuditor } from './core/graphAuditor.js';
import { QueryParser } from './core/queryParser.js';
import { StudioServer } from './studio/server.js';

const VERSION = '1.0.0';

function printHelp() {
  console.log(`
GraphGuard v${VERSION} — GraphQL Query Complexity, Depth-Bomb & N+1 Linter

USAGE:
  graphguard <command> [options]

COMMANDS:
  studio [--port 7676]               Launch Embedded Bento Grid Studio
  audit <query.graphql|fixture>      Audit a GraphQL query (--json, --md, --fail-under N)
  fixtures                           List built-in attack/safe query fixtures
  version                            Print version
  help                               Show help
`);
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0] || 'help';

  switch (cmd) {
    case 'fixtures': {
      console.log('\nBuilt-in GraphGuard Fixtures:');
      for (const f of QueryParser.getBuiltInFixtures()) {
        console.log(`  - ${f.name}`);
      }
      console.log('');
      break;
    }
    case 'audit': {
      const target = args[1] || 'depth-bomb-circular';
      const fixture = QueryParser.getBuiltInFixtures().find((f) => f.name === target);
      const input = fixture
        ? fixture
        : {
            name: target,
            query: fs.readFileSync(target, 'utf8'),
            maxDepth: 6,
            maxComplexity: 1000,
            maxAliases: 8,
            introspectionEnabled: false,
            persistedQueriesOnly: false,
            dataLoaderEnabled: false
          };
      const report = GraphAuditor.audit(input);

      if (args.includes('--json')) {
        console.log(JSON.stringify(report, null, 2));
      } else if (args.includes('--md')) {
        console.log(GraphAuditor.toMarkdown(report));
      } else {
        console.log(
          `\nGraphGuard Audit: ${report.name} -> ${report.healthScore}/100 [Grade ${report.grade}]`
        );
        console.log(
          `Depth: ${report.metrics.depth} | Complexity: ${report.metrics.complexityScore} | Aliases: ${report.metrics.aliasCount} | DB (Naive vs DataLoader): ${report.metrics.estimatedDbQueriesNaive} -> ${report.metrics.estimatedDbQueriesDataLoader}\n`
        );
        for (const f of report.findings) {
          console.log(`  [${f.severity.toUpperCase()}] ${f.ruleId}: ${f.title}`);
        }
        console.log('');
      }

      const failIdx = args.indexOf('--fail-under');
      if (failIdx !== -1 && args[failIdx + 1] && report.healthScore < Number(args[failIdx + 1])) {
        process.exit(1);
      }
      break;
    }
    case 'studio': {
      const pIdx = args.indexOf('--port');
      const port = pIdx !== -1 && args[pIdx + 1] ? parseInt(args[pIdx + 1], 10) : 7676;
      const studio = new StudioServer(port);
      await studio.start();
      console.log(`GraphGuard Bento Grid Studio live at http://localhost:${port}`);
      break;
    }
    case 'version':
    case '-v':
    case '--version':
      console.log(`v${VERSION}`);
      break;
    default:
      printHelp();
      break;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
