# CordClean official cleanup bundle

This bundle is the set of trusted built-in plugins shipped with CordClean. It covers system junk, the recycle bin, disk space, application leftovers, startup entries and AI assistance.

## What is inside

- **Rule pack** turns JSON rules into cleanup tasks for system, browser and developer caches.
- **Scheduled scan** runs on an interval or a fixed time; automatic cleanup requires separate authorization.
- **Broken shortcuts** only reports `.lnk` targets that no longer exist.
- **Recycle bin**, **large files**, **empty directories** and **duplicates** help you review space before deleting anything.
- **Leftover analysis** and **startup** inspect applications and startup entries.
- **AI Plugin Workshop** and **AI Cleanup Advisor** are optional and require a configured model endpoint.

## Manifest and safety

- Membership is declared in `bundle.json` and may reference only already registered built-in plugins.
- The bundle adds no permissions and executes no code from its manifest, locale files or icon.
- Icon, title, description and this document are display metadata only.

## Maintaining the bundle

1. Add existing built-in plugin ids to `plugins` in `bundles/official/bundle.json`.
2. Keep `meta.title`, `meta.description` and `meta.detail` in `bundles/official/locale/*.json`.
3. Run `pnpm plugins:generate`; it validates membership against `scripts/plugins/builtin-plugins.json`.
4. Run `pnpm verify:checks` and the full test suite.
