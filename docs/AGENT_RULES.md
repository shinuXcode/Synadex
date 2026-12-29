# Synadex — Mandatory Implementation Instructions

## 1. Preserve the original specification

- Treat every requirement in the original master prompt as part of the product specification.
- Do not silently remove, simplify, or replace features.
- Distinguish between MVP features, advanced features, and future features.
- Maintain a requirement traceability matrix mapping every requirement to its implementation phase, files, tests, and completion status.
- Never mark a feature complete if it is only a mockup or placeholder.

## 2. Architecture and engineering

- Follow modular, maintainable, offline-first architecture.
- Separate UI, business logic, storage, synchronization, and integrations.
- Use shared components and a consistent design system.
- Define database schemas, migrations, API contracts, and integration interfaces before implementation.
- Support local persistence, conflict resolution, backup, restore, and data export.
- Avoid unnecessary dependencies, paid services, mandatory subscriptions, and credit-card requirements.
- Never expose credentials or API keys in frontend code.

## 3. Platform compatibility

- Explicitly document which features work on Web, Android, Windows, macOS, and iOS.
- Do not pretend that browser applications have native OS-level capabilities.
- Implement platform-specific adapters where necessary.
- Provide graceful fallbacks for unsupported features.
- Optimize for low-end laptops, Android phones, and tablets.

## 4. UI/UX requirements

- Maintain a minimalist, modern, professional interface.
- Prioritize typography, visual hierarchy, spacing, readability, and accessibility.
- Avoid clutter, excessive animations, unnecessary 3D elements, and inconsistent icons.
- Use device-adaptive layouts for portrait, landscape, desktop, and tablet.
- Include loading, empty, error, offline, and success states.
- Include first-time onboarding, About section, user manual, and contextual help.
- Detect supported integrations where technically possible and offer an explicit connection flow.
- Never automatically connect external accounts without user consent.

## 5. Integration requirements

- Treat Snotee as a separate, modular integration.
- Define integration contracts instead of tightly coupling both applications.
- Support BYOC with clear connection, disconnection, synchronization, and recovery flows.
- Preserve offline functionality when external services are unavailable.
- Clearly distinguish working integrations from planned integrations.
- Do not fabricate API capabilities.

## 6. Performance requirements

- Implement a low-resource mode.
- Use lazy loading, code splitting, virtualization, and efficient rendering where appropriate.
- Avoid unnecessary background processes.
- Adapt visual effects to device capabilities and reduced-motion preferences.
- Measure startup time, memory consumption, and rendering performance.
- Do not sacrifice functionality merely to improve visual appearance.

## 7. Focus Shield and automation

- Specify website and app blocking capabilities separately for each platform.
- Explain OS permission requirements and limitations.
- Include configurable focus sessions, distraction tracking, schedules, and safe recovery controls.
- Provide a global command center and modular automation engine.
- Require user confirmation for destructive or irreversible actions.
- Never implement fake blocking or fake automation.

## 8. Exam engine and analytics

- Define structured question schemas, exam configurations, marking rules, attempts, solutions, and analytics.
- Support mathematical notation, diagrams, and multiple question formats.
- Include JEE Main and Advanced-specific exam behavior where applicable.
- Track accuracy, time spent, weak topics, revision needs, and progress.
- Use legitimate, properly attributed question sources.
- Never fabricate PYQs or label generated questions as actual previous-year questions.

## 9. AI and extensibility

- Keep AI optional; core functionality must work without an AI provider.
- Support configurable providers and local models where feasible.
- Do not require paid APIs.
- Clearly indicate when AI-generated content may be inaccurate.
- Use a modular plugin architecture with explicit permissions.
- Do not send private user data to external services without consent.

## 10. Implementation workflow

- Begin with Phase 0: repository audit, requirements mapping, architecture, and implementation plan.
- Implement one approved phase at a time.
- Do not rewrite the entire repository unnecessarily.
- Preserve existing working functionality.
- Before each phase, identify dependencies and acceptance criteria.
- After each phase, run relevant tests and verify actual behavior.
- Fix regressions before proceeding.
- Maintain a persistent progress document so work can resume across sessions.

## 11. Testing and quality assurance

- Include unit, integration, end-to-end, and responsive UI tests.
- Test offline behavior, synchronization, data persistence, and recovery.
- Test on available real devices whenever possible.
- Verify keyboard navigation, touch interactions, and accessibility.
- Report tests that could not be performed.
- Never claim successful testing without actually running the tests.

## 12. Deliverables

Maintain the following documentation:

- `docs/PRODUCT_SPEC.md`
- `docs/REQUIREMENTS_MATRIX.md`
- `docs/ARCHITECTURE.md`
- `docs/DESIGN_SYSTEM.md`
- `docs/INTEGRATIONS.md`
- `docs/IMPLEMENTATION_ROADMAP.md`
- `docs/TESTING.md`
- `docs/PROGRESS.md`
- `docs/USER_MANUAL.md`

At the end of every phase, report:

1. Implemented features.
2. Modified files.
3. Tests executed and results.
4. Remaining issues.
5. Platform limitations.
6. Next phase and dependencies.

## 13. Execution rules

- Do not build all phases simultaneously.
- Do not use fake data as production functionality.
- Do not leave non-functional buttons in completed features.
- Do not claim production readiness without verification.
- Ask for approval before destructive changes, paid services, or major architectural changes.
- Preserve all original requirements in the roadmap, even if deferred.

## 14. Final acceptance

Synadex must be a functional, maintainable, offline-first study operating system, not merely a visually impressive dashboard.

Every completed feature must have working behavior, persistent data where required, appropriate error handling, and verified acceptance criteria.
