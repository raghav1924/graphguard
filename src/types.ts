/**
 * GraphGuard Core Domain Types
 * Author: Jatin Sharma (https://jatinsh.netlify.app/)
 */

export type Severity = 'critical' | 'high' | 'medium' | 'low';

export interface GraphQLAuditInput {
  name: string;
  query: string;
  maxDepth: number;
  maxComplexity: number;
  maxAliases: number;
  introspectionEnabled: boolean;
  persistedQueriesOnly: boolean;
  dataLoaderEnabled: boolean;
}

export interface QueryMetrics {
  depth: number;
  fieldCount: number;
  aliasCount: number;
  maxListArg: number;
  complexityScore: number;
  estimatedDbQueriesNaive: number;
  estimatedDbQueriesDataLoader: number;
  hasIntrospection: boolean;
}

export interface GraphQLFinding {
  id: string;
  ruleId: string;
  severity: Severity;
  title: string;
  description: string;
  remediation: string;
}

export interface GraphQLAuditReport {
  name: string;
  healthScore: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'F';
  metrics: QueryMetrics;
  findings: GraphQLFinding[];
  hardenedArmorConfig: string;
}
