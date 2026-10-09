# Redesign Plan — Recover Me

Objective
- Redesign the mobile UI for core tabs (`found`, `lost`, `chats-inbox`, `profile`) using the provided HTML prototype and apply a consistent theme across the app.

Safety / Revert strategy
- All work will be done on a new branch named `redesign-ui`. No changes will be made to the `master` branch.
- To return to the previous state: `git checkout master` (or switch branches in your Git GUI). To remove the redesign branch after review: `git branch -D redesign-ui`.

Planned steps
1. Import `recoverme-redesign-working.html` into `design/ui-previews/` and extract assets (images, fonts, icons).
2. Create a theme file with CSS variables (light and optional dark variants) and a small design token set under `design/theme/`.
3. Convert the four screens into reusable React/TSX components under `components/ui-redesign/` (mobile-first). Keep existing page-level logic; wire components into `app/` pages in the `redesign-ui` branch only.
4. Add preview SVG/PNG exports and a short `design/ui-previews/README.md` documenting the palettes and where to find previews.
5. Run quick lint/build checks; provide instructions to test locally and how to revert if needed.

Files/places to modify (branch-only)
- `design/ui-previews/` — imported prototype + previews
- `design/theme/` — CSS variables and tokens
- `components/ui-redesign/` — new components for `found`, `lost`, `chats-inbox`, `profile`
- `app/*` pages — small replacements to mount new components (only in `redesign-ui` branch)

Testing & verification
- Run `npm install` then `npm run dev` (or the project's dev command) to preview changes.
- Smoke test the four tabs on a mobile viewport.

How I'll proceed now
- Create this plan file and switch to a branch named `redesign-ui`. I will wait for your confirmation before importing the HTML and converting pages.

If you want me to proceed immediately with the import and conversion, reply: `go`.

— End of plan
