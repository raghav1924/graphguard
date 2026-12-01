/**
 * Zero-Dependency GraphQL Query Lexer, Depth/Alias/Cost Analyzer & Fixtures
 * Author: Jatin Sharma (https://jatinsh.netlify.app/)
 */

import { GraphQLAuditInput, QueryMetrics } from '../types.js';

export class QueryParser {
  static analyze(query: string): QueryMetrics {
    const cleaned = query
      .replace(/#[^\n]*/g, '')
      .trim();

    let depth = 0;
    let maxDepth = 0;
    let nestedBlocks = 0;

    for (const ch of cleaned) {
      if (ch === '{') {
        depth++;
        if (depth > maxDepth) maxDepth = depth;
        if (depth >= 2) nestedBlocks++;
      } else if (ch === '}') {
        depth = Math.max(0, depth - 1);
      }
    }

    const aliasMatches = cleaned.match(/\b[A-Za-z_][A-Za-z0-9_]*\s*:\s*[A-Za-z_]/g) || [];
    const aliasCount = aliasMatches.length;

    const listMatches = [...cleaned.matchAll(/\b(?:first|last|limit|take)\s*:\s*(\d+)/gi)];
    let maxListArg = 0;
    let totalMultiplier = 1;
    for (const m of listMatches) {
      const val = Number(m[1]) || 0;
      if (val > maxListArg) maxListArg = val;
      if (val > 1) {
        totalMultiplier = Math.min(50000, totalMultiplier * Math.min(val, 100));
      }
    }

    const tokens = cleaned
      .replace(/[{}():,0-9"'\[\]]/g, ' ')
      .split(/\s+/)
      .filter((t) => t && !['query', 'mutation', 'subscription', 'fragment', 'on', 'first', 'last', 'limit', 'take'].includes(t));

    const fieldCount = tokens.length;
    const complexityScore = Math.round(fieldCount * Math.max(1, maxDepth) * Math.max(1, Math.sqrt(totalMultiplier)));
    const estimatedDbQueriesNaive = Math.max(1, 1 + nestedBlocks * Math.max(1, Math.min(maxListArg || 10, 100)));
    const estimatedDbQueriesDataLoader = Math.max(1, 1 + maxDepth);
    const hasIntrospection = /\b(__schema|__type)\b/.test(cleaned);

    return {
      depth: maxDepth,
      fieldCount,
      aliasCount,
      maxListArg,
      complexityScore,
      estimatedDbQueriesNaive,
      estimatedDbQueriesDataLoader,
      hasIntrospection
    };
  }

  static getBuiltInFixtures(): GraphQLAuditInput[] {
    return [
      {
        name: 'depth-bomb-circular',
        maxDepth: 6,
        maxComplexity: 1000,
        maxAliases: 10,
        introspectionEnabled: true,
        persistedQueriesOnly: false,
        dataLoaderEnabled: false,
        query: `query CircularDepthBomb {
  users(first: 200) {
    id
    posts(first: 100) {
      id
      author {
        posts(first: 50) {
          author {
            posts {
              comments {
                author {
                  followers {
                    id
                    name
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}`
      },
      {
        name: 'alias-n-plus-one-storm',
        maxDepth: 6,
        maxComplexity: 1000,
        maxAliases: 8,
        introspectionEnabled: false,
        persistedQueriesOnly: false,
        dataLoaderEnabled: false,
        query: `query AliasBomb {
  a1: search(term: "a") { id author { name } }
  a2: search(term: "b") { id author { name } }
  a3: search(term: "c") { id author { name } }
  a4: search(term: "d") { id author { name } }
  a5: search(term: "e") { id author { name } }
  a6: search(term: "f") { id author { name } }
  a7: search(term: "g") { id author { name } }
  a8: search(term: "h") { id author { name } }
  a9: search(term: "i") { id author { name } }
  a10: search(term: "j") { id author { name } }
}`
      },
      {
        name: 'persisted-safe-query',
        maxDepth: 6,
        maxComplexity: 1000,
        maxAliases: 10,
        introspectionEnabled: false,
        persistedQueriesOnly: true,
        dataLoaderEnabled: true,
        query: `query DashboardSummary {
  viewer {
    id
    name
    recentOrders(first: 10) {
      id
      totalCents
    }
  }
}`
      }
    ];
  }
}
