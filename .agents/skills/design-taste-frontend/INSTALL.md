# Install Taste Skill: Give Your Agent Better Taste (Cross-Agent Guide)

Copy the `design-taste-frontend/` folder into your coding agent's skills directory.

## 1. Google Antigravity

- **Project-scoped (recommended)**: place `design-taste-frontend/` at `.agents/skills/design-taste-frontend/` in your repository root (verified against Antigravity CLI 1.5.21 and built-in `agy-customizations/SKILL.md`).
- **Global (machine-wide)**: place `design-taste-frontend/` at `~/.gemini/config/skills/design-taste-frontend/` (documented in built-in `agy-customizations/SKILL.md`; machine-global reload not live-tested in this build).

## 2. Claude Code

- **Project-scoped**: place `design-taste-frontend/` at `.claude/skills/design-taste-frontend/` (docs: https://code.claude.com/docs/en/skills).
- **Global**: place `design-taste-frontend/` at `~/.claude/skills/design-taste-frontend/` (docs: https://code.claude.com/docs/en/skills).

## 3. OpenAI Codex / Cursor (Not Locally Live-Tested)

- **OpenAI Codex**: place `design-taste-frontend/` at `.agents/skills/design-taste-frontend/` (docs: https://developers.openai.com/codex/skills; not locally live-tested by this package).
- **Cursor**: reference `design-taste-frontend/SKILL.md` from `.cursor/rules/` or `AGENTS.md` (not locally live-tested; confirm discovery path in Cursor docs: https://docs.cursor.com/context/rules).

## 4. Verify Installation (Read-Only)

Run `scripts/verify.sh` using the directory where you installed `design-taste-frontend`:

```bash
# Antigravity / Codex project install:
bash .agents/skills/design-taste-frontend/scripts/verify.sh

# Antigravity global install:
bash ~/.gemini/config/skills/design-taste-frontend/scripts/verify.sh

# Claude Code project install:
bash .claude/skills/design-taste-frontend/scripts/verify.sh

# Claude Code global install:
bash ~/.claude/skills/design-taste-frontend/scripts/verify.sh
```
