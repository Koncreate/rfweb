# Forum

A separate Cloudflare Pages project for the community forum.

## Architecture

- **Static-first**: HTML shells are generated at build time and served from Pages.
- **Datastar**: dynamic content (posts, threads, user state) is loaded lazily via Datastar fragments.
- **Shared auth**: uses the same Better Auth session cookie and D1 database as the main `rfweb` project.
- **No Tailwind**: styling uses shared `brand.css` tokens plus forum-specific overrides.

## Structure

```text
apps/forum/
├── functions/        # Pages Functions for fragments and commands
├── public/           # Static build output
├── scripts/          # Build scripts
└── src/
    ├── auth/         # Shared auth re-export
    ├── db/           # Shared db re-export
    ├── pages/        # Static page generators
    └── styles/       # Forum CSS
```

## Development

```bash
# Install dependencies at root (workspaces)
bun install

# Build static files
cd apps/forum
bun run build

# Dev server
bun run dev
```

## Deployment

```bash
cd apps/forum
bun run deploy
```
