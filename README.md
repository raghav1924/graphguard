# GraphGuard

> **Developer-First GraphQL Query Complexity Calculator, Depth-Bomb DoS Linter & N+1 Resolver Simulator with Embedded Bento Grid Studio**  
> Built with **zero external runtime dependencies** in TypeScript & Node.js.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript: 5.7](https://img.shields.io/badge/TypeScript-5.7-3178C6.svg)](https://www.typescriptlang.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-10b981.svg)](package.json)
[![Author](https://img.shields.io/badge/Architect-Jatin%20Sharma-f43f5e.svg)](https://jatinsh.netlify.app/)

---

## Why GraphGuard?

Because GraphQL lets clients request arbitrary shapes and nesting depths, a single HTTP POST can trigger a **depth-bomb DoS**, **alias bombing**, or **N+1 SQL amplification**. **GraphGuard** analyzes GraphQL queries statically, estimates naive vs DataLoader DB impact, and generates hardened validation configs.

- **10 Deterministic GraphQL Rules (`GG-001`–`GG-010`):** Detects depth bombs, complexity overruns, alias bombing, N+1 amplification, production introspection, unbounded list arguments, and missing persisted-query allowlists.
- **Naive vs DataLoader N+1 Estimator:** Compares unbatched resolver query counts against DataLoader-batched depth queries.
- **Hardened GraphQL Armor Codegen:** Outputs ready-to-use `EnvelopArmor` validation rules (`maxDepth`, `maxAliases`, `costLimit`).
- **Embedded Bento Grid Studio (`Port 7676`):** Dark-mode glassmorphic UI with Circular SVG Health Gauge, interactive query tester, and JSON export.

---

## Installation & Quickstart

```bash
git clone https://github.com/raghav1924/graphguard.git
cd graphguard
npm install
npm test
```

### Launch the Bento Grid Studio

```bash
npm run studio
# Live at http://localhost:7676
```

### CLI Usage

```bash
node dist/cli.js fixtures
node dist/cli.js audit depth-bomb-circular --fail-under 80
node dist/cli.js audit persisted-safe-query --md
```

---

## License

MIT License. Crafted by **[Jatin Sharma](https://jatinsh.netlify.app/)**.
