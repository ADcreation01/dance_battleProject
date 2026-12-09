# Repository spec bundle (pre-code)

Drop these into the root of the new repository when coding starts (after Figma sign-off).

| Path | Purpose |
| --- | --- |
| CLAUDE.md | Project brief for Claude Code: links to BRD/PRD/feature plan, stack, commands, non-negotiables, workflow |
| docs/architecture.md | System design, app structure, data model, SQL functions, realtime, offline, QR, storage, deployment, budgets |
| .claude/rules/*.md | Path-scoped coding rules: frontend (Stage Night theme), database (RLS), judge app, security, testing |
| .claude/skills/*/SKILL.md | Repeatable procedures: new-feature, db-migration, ui-screen, judge-perf-check, release-check |
| .claude/settings.json | Hooks + deny rules |
| .claude/hooks/*.mjs | Block secrets/applied-migration/generated-file edits; block risky commands; auto-format; type-check before finishing |
