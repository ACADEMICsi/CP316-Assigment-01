---
name: design-taste-frontend
description: Anti-slop frontend skill for landing pages, portfolios, and redesigns. The agent reads the brief, infers the right design direction, and ships interfaces that do not look templated. Real design systems when applicable, audit-first on redesigns, strict pre-flight check.
---

# tasteskill: Anti-Slop Frontend Skill

> Landing pages, portfolios, and redesigns. Not dashboards, not data tables, not multi-step product UI.
> Every rule below is **contextual**. None of it fires automatically. First read the brief, then pull only what fits.

---

## Core Workflow & Reference Routing

Load only the matching verbatim reference module(s) below for the user's specific task:

- [`references/0-brief-inference-read-the-room-before-anything.md`](./references/0-brief-inference-read-the-room-before-anything.md) — Read when working on: 0. BRIEF INFERENCE (Read the Room Before Anything Else), 0.A Read these signals first, 0.B Output a one-line "Design Read" before generating (+18 more sections) (verbatim `L13-L174`, 162 lines).
- [`references/4-design-engineering-directives-bias-correction.md`](./references/4-design-engineering-directives-bias-correction.md) — Read when working on: 4. DESIGN ENGINEERING DIRECTIVES (Bias Correction), 4.1 Typography, 4.2 Color Calibration, 4.3 Layout Diversification, 4.4 Materiality, Shadows, Cards (+7 more sections) (verbatim `L175-L365`, 191 lines).
- [`references/5-context-aware-proactivity.md`](./references/5-context-aware-proactivity.md) — Read when working on: 5. CONTEXT-AWARE PROACTIVITY, 5.A Sticky-Stack - Canonical Skeleton, 5.B Horizontal-Pan - Canonical Skeleton (+2 more sections) (verbatim `L366-L532`, 167 lines).
- [`references/6-performance-accessibility-guardrails.md`](./references/6-performance-accessibility-guardrails.md) — Read when working on: 6. PERFORMANCE & ACCESSIBILITY GUARDRAILS, 6.A Hardware Acceleration, 6.B Reduced Motion (mandatory) (+13 more sections) (verbatim `L533-L608`, 76 lines).
- [`references/9-ai-tells-forbidden-patterns.md`](./references/9-ai-tells-forbidden-patterns.md) — Read when working on: 9. AI TELLS (Forbidden Patterns), 9.A Visual & CSS, 9.B Typography, 9.C Layout & Spacing, 9.D Content & Data ("Jane Doe" Effect) (+3 more sections) (verbatim `L609-L718`, 110 lines).
- [`references/10-reference-vocabulary-pattern-names-the-agent.md`](./references/10-reference-vocabulary-pattern-names-the-agent.md) — Read when working on: 10. REFERENCE VOCABULARY (Pattern Names the Agent Should Know), Hero Paradigms, Navigation & Menus, Layout & Grids, Cards & Containers (+12 more sections) (verbatim `L719-L850`, 132 lines).
- [`references/12-the-block-library-contract-implementations-la.md`](./references/12-the-block-library-contract-implementations-la.md) — Read when working on: 12. THE BLOCK LIBRARY (Contract - Implementations Land Here Iteratively), 12.A File Location, 12.B Required Frontmatter, 12.C Required Body Sections (+4 more sections) (verbatim `L851-L1005`, 155 lines).
- [`references/appendix-a-install-commands-per-design-system.md`](./references/appendix-a-install-commands-per-design-system.md) — Read when working on: Appendix A - Install Commands per Design System, Appendix B - Canonical Sources (read these before reinventing), Material Web, Fluent UI, Carbon (+15 more sections) (verbatim `L1006-L1225`, 220 lines).

## Completion Checklist

- [ ] Loaded the relevant reference module(s) before applying domain rules or thresholds.
- [ ] Verified outputs against all constraints and edge cases in the loaded module(s).
