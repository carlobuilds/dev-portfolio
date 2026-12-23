@AGENTS.md

# Project rules

- Source of truth for scope and content: `docs/PORTFOLIO_SPEC.md`. README explains structure and conventions.
- **Never invent metrics, clients, testimonials or results.** Missing data stays a visible placeholder: `"[TODO: Carlo, …]"` in JSON/frontmatter/config, `<Todo>…</Todo>` in MDX.
- The site presents Carlo as a **founder and developer of ideas**, not as someone selling services. Ápice and Mariposa go first; client work comes after (spec §0).
- Copy is short and plain. No em dashes, no slogans, no filler ("not X, but Y", lists of three for rhythm, big claims). Say the fact and stop.
- All copy lives in `messages/{en,es}.json` or `content/{en,es}/work/*.mdx`, never hard-coded in components. Every change to copy is made in both languages.
- Case-study slugs are identical across locales; each MDX follows the template order in the README. A section with nothing to say is left out.
- Use `Link` from `@/components/link` (server, locale-aware), not next-intl's client `Link`, to keep i18n code out of the browser bundle.
- Before committing: `npm run lint`, `npm run typecheck`, and `npm run build`.
