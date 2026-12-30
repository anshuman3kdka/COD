# Dustline Ops — Workspace Rules

## Documentation Auto-Update on Every Push (Mandatory)

Whenever you commit feature/architecture changes or run `git push`:

1. **Review the diff** before pushing to catch every new module, mechanic, UI element, constant, unlock, or Easter egg.
2. **Update `README.md` in detail** so it always matches the live codebase:
   - Keep **Highlights**, **Architecture** (all `src/` modules and `docs/` files), **Local Development & Portal Builds**, and **Portal Launch Roadmap** accurate and thorough.
   - **Never remove or manually edit** the `<!-- AUTO-UPDATE:START --> ... <!-- AUTO-UPDATE:END -->` block — the GitHub Action (`.github/workflows/update-readme.yml`) manages that commit-history section automatically.
3. **Update relevant `docs/*.md` files** (e.g. `docs/STORY_AND_SKINS_BIBLE.md`, `docs/WORLDBUILDING_AND_RETENTION.md`) whenever narrative copy, skins, archetypes, progression constants, or Easter eggs change.
4. **Commit the documentation updates** alongside (or immediately before) the push so `origin/main` never lags behind the code.
