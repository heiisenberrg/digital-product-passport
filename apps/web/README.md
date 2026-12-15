# Web

The Next.js app of the Digital Product Passport: the back office and the public passport
pages. Setup, commands and environment variables: the [root README](../../README.md).
How it is built: [docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md).

- `src/app/`: routes (`(app)/…` the signed-in back office, `passport/[publicId]`, `login`)
- `src/features/`: one folder per area, with its API hooks, components and pure helpers
- `src/lib/api/`: the typed API client; `pnpm api:types` regenerates it from `docs/openapi.json`
- `src/theme/`: design tokens and the MUI theme, light and dark
