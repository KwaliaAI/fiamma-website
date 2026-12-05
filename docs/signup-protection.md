# Shared-project Auth CAPTCHA client

Build-only change for Supabase `mpohvxobtbuuxzhxrbpy`; no server settings are changed by this code.

- Set only the new shared-project widget's public `VITE_TURNSTILE_SITE_KEY` at build time. The secret belongs in Supabase Auth, never in a repo or `VITE_` variable. Do not reuse the facilfacil widget.
- With no key the existing flow works while server enforcement is OFF. With a key the form requires a fresh token, even before server enforcement. Configure and publish BOTH reader and catalogue clients before enabling the shared-project server switch.
- Run `npm run test:captcha`; use `CHROMIUM_PATH` for an existing Chromium executable. All Auth traffic and Cloudflare responses in these browser tests are mocked. No production mail is sent. On the Kwalia workstation, run browser/build jobs under `memcap`, one at a time.
- Preview checks prove client plumbing and layout only. Server enforcement is a project-wide live cut-over requiring GM release, Codex second read, Founder hour notice, a specifically approved self-recipient flow and working settings access for rollback.
- Roll back Auth settings first, then frontend builds. Do not disable the key or restore an old client while the server still requires CAPTCHA.

The [revised plan](https://docs.google.com/document/d/1uOoi_BqkTKbzWWFt87qZqNzO9TSRPuzY/edit) and DD report are in the Fiamma project reports on Drive. Privacy wording belongs to GM/Vera; no privacy text is added here.
