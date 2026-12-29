# Contributing to Synadex

Thank you for helping build a free, offline-first study operating system.

## Rules & Standards
1. **Zero-cost-first:** Do not add dependencies requiring paid licenses, API keys, subscriptions, or mandatory cloud services.
2. **Respect licenses:** Record every new dependency and license in `OPEN_SOURCE_NOTICES.md`. Never copy proprietary code.
3. **No fake functionality:** Every enabled button, toggle, and metric must reflect real persistent state. Mark future phases clearly.
4. **Honest platform boundaries:** Do not claim web browsers can perform OS-level blocking or silent app detection.
5. **Architecture boundaries:**
   - `@synadex/shared` imports zero internal packages and zero UI frameworks.
   - Domain packages stay pure TypeScript with persistence strictly through `@synadex/database`.
   - Never dual-write to SQLite WASM and Dexie simultaneously.
6. **Verify before opening a PR:**
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   npm run check:bundle
   ```

## Workflow
- Work on one scoped phase or requirement (`REQ-XXX`) at a time.
- Update `docs/REQUIREMENTS_MATRIX.md`, `docs/PROGRESS.md`, and `docs/USER_MANUAL.md` alongside code changes.
