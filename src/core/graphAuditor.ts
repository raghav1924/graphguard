/**
 * GraphGuard 10-Rule DoS, Complexity & N+1 Auditor
 * Author: Jatin Sharma (https://jatinsh.netlify.app/)
 */

import { GraphQLAuditInput, GraphQLAuditReport, GraphQLFinding, Severity } from '../types.js';
import { QueryParser } from './queryParser.js';

const SEVERITY_PENALTY: Record<Severity, number> = {
  critical: 24,
  high: 14,
  medium: 8,
  low: 4
};

function computeGrade(score: number): GraphQLAuditReport['grade'] {
  if (score >= 93) return 'A+';
  if (score >= 82) return 'A';
  if (score >= 68) return 'B';
  if (score >= 50) return 'C';
  return 'F';
}

export class GraphAuditor {
  static audit(input: GraphQLAuditInput): GraphQLAuditReport {
    const metrics = QueryParser.analyze(input.query);
    const findings: GraphQLFinding[] = [];

    if (metrics.depth > input.maxDepth) {
      findings.push({
        id: 'gg-001',
        ruleId: 'GG-001',
        severity: 'critical',
        title: `Query Depth Bomb (${metrics.depth} > maxDepth ${input.maxDepth})`,
        description: `Nesting depth ${metrics.depth} exceeds configured limit (${input.maxDepth}), risking cyclic DoS.`,
        remediation: 'Enforce depthLimit(6) in validationRules before execution.'
      });
    }

    if (metrics.complexityScore > input.maxComplexity) {
      findings.push({
        id: 'gg-002',
        ruleId: 'GG-002',
        severity: 'critical',
        title: `Query Complexity Overrun (${metrics.complexityScore} > ${input.maxComplexity})`,
        description: 'Estimated computational & resolver cost exceeds safe server threshold.',
        remediation: 'Attach cost-analysis validation rejecting queries above 1000 complexity points.'
      });
    }

    if (metrics.aliasCount > input.maxAliases) {
      findings.push({
        id: 'gg-003',
        ruleId: 'GG-003',
        severity: 'critical',
        title: `Field Alias Bombing (${metrics.aliasCount} aliases > ${input.maxAliases})`,
        description: 'Excessive field aliases amplify work inside a single HTTP POST bypassing rate limits.',
        remediation: 'Enable maxAliases(8) in GraphQL Armor / validationRules.'
      });
    }

    if (!input.dataLoaderEnabled && metrics.estimatedDbQueriesNaive > 20) {
      findings.push({
        id: 'gg-004',
        ruleId: 'GG-004',
        severity: 'high',
        title: `N+1 Resolver Amplification (~${metrics.estimatedDbQueriesNaive} SQL queries)`,
        description: `Without DataLoader batching, nested selections trigger ~${metrics.estimatedDbQueriesNaive} queries vs ${metrics.estimatedDbQueriesDataLoader} batched.`,
        remediation: 'Wrap nested relation resolvers in per-request DataLoader batches.'
      });
    }

    if (input.introspectionEnabled || metrics.hasIntrospection) {
      findings.push({
        id: 'gg-005',
        ruleId: 'GG-005',
        severity: 'high',
        title: 'GraphQL Introspection Exposed',
        description: '__schema / __type introspection allows attackers to map all mutations and internal types.',
        remediation: 'Disable introspection in production (introspection: false).'
      });
    }

    if (metrics.maxListArg > 100) {
      findings.push({
        id: 'gg-006',
        ruleId: 'GG-006',
        severity: 'high',
        title: `Unbounded List Pagination Argument (first/limit=${metrics.maxListArg})`,
        description: 'Large list multipliers cause memory spikes and DB full-table scans.',
        remediation: 'Clamp pagination arguments (first/limit <= 100) at schema/resolver level.'
      });
    }

    if (!input.persistedQueriesOnly) {
      findings.push({
        id: 'gg-007',
        ruleId: 'GG-007',
        severity: 'medium',
        title: 'Ad-Hoc Arbitrary Queries Permitted',
        description: 'Server executes arbitrary client query documents instead of an allowlisted APQ hash.',
        remediation: 'Enable Automatic Persisted Queries (APQ) or trusted-document allowlists in production.'
      });
    }

    if (input.maxDepth > 8) {
      findings.push({
        id: 'gg-008',
        ruleId: 'GG-008',
        severity: 'medium',
        title: `Permissive Depth Ceiling (maxDepth=${input.maxDepth})`,
        description: 'Depth limits above 8 leave cyclic User->Posts->Author graphs vulnerable.',
        remediation: 'Tighten maxDepth to 5–7.'
      });
    }

    if (metrics.fieldCount > 35) {
      findings.push({
        id: 'gg-009',
        ruleId: 'GG-009',
        severity: 'low',
        title: `High Selection Field Count (${metrics.fieldCount} fields)`,
        description: 'Broad selection sets increase serialization overhead.',
        remediation: 'Split coarse queries into focused view fragments.'
      });
    }

    if (input.maxComplexity > 1500) {
      findings.push({
        id: 'gg-010',
        ruleId: 'GG-010',
        severity: 'low',
        title: `High Complexity Budget (${input.maxComplexity})`,
        description: 'Complexity ceiling above 1500 permits expensive multi-join queries.',
        remediation: 'Lower maxComplexity to 800–1000.'
      });
    }

    let score = 100;
    for (const f of findings) {
      score -= SEVERITY_PENALTY[f.severity];
    }
    score = Math.max(0, Math.min(100, score));

    const hardenedArmorConfig = `// GraphGuard Hardened Validation Config (Apollo / Yoga / Armor)
import { EnvelopArmor } from '@escape.tech/graphql-armor';

export const armor = new EnvelopArmor({
  maxDepth: { n: 6 },
  maxAliases: { n: 8 },
  costLimit: { maxCost: 1000, objectCost: 2, scalarCost: 1 },
  blockFieldSuggestion: { enabled: true },
  maxTokens: { n: 500 }
});`;

    return {
      name: input.name,
      healthScore: score,
      grade: computeGrade(score),
      metrics,
      findings,
      hardenedArmorConfig
    };
  }

  static toMarkdown(report: GraphQLAuditReport): string {
    const lines = [
      `# GraphGuard Audit — \`${report.name}\``,
      '',
      `- **Health Score:** ${report.healthScore}/100 (**Grade ${report.grade}**)`,
      `- **Depth:** ${report.metrics.depth} | **Complexity:** ${report.metrics.complexityScore} | **Aliases:** ${report.metrics.aliasCount}`,
      `- **DB Queries:** ${report.metrics.estimatedDbQueriesNaive} (Naive) vs ${report.metrics.estimatedDbQueriesDataLoader} (DataLoader)`,
      '',
      `## Findings (${report.findings.length})`,
      ''
    ];
    for (const f of report.findings) {
      lines.push(`- **[${f.severity.toUpperCase()}] ${f.ruleId}:** ${f.title} — ${f.remediation}`);
    }
    return lines.join('\n');
  }
}
