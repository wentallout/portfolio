# Project Rules

## Instructions maintenance

Every time you make a mistake, add a rule to this file so the same mistake cannot happen again.

## Code & data

- Text sizing: `text-xs` is not allowed. Always use `text-sm` (`14px` / `0.875rem`) or larger. NEVER use extra small sizes (`text-xs`, `text-[10px]`, `font-size-2xs`, etc.) across UI components and typography.
- Data loading: Strictly use SvelteKit Remote Functions (`query`/`form`/`command`/`prerender` from `$app/server` in `*.remote.ts` files with `await` in components) for all data fetching and mutations. Do not use `+page.server.ts`/`+layout.server.ts` `load` functions or `fetch('/api/...')` for internal data — only leave `*.server.ts` files behind when they cannot be replaced (e.g., `hooks.server.ts`, redirects, XML endpoints like `rss.xml`/`sitemap.xml`, or raw `+server.ts` API routes that must stay as external HTTP endpoints).
- OG images (Satori via `@ethercorps/sveltekit-og`) must load static font files from `static/fonts`. Satori rejects the variable `AlloVariable.woff2`; use `Allo-Regular.otf`, `Allo-Medium.otf`, and `Allo-Bold.otf` instead.

## Styling

- Never create custom brand color variable aliases (like `--brand-yellow` or `--brand-gold`). Always rely directly on native shadcn theme tokens (`var(--primary)`, `bg-primary`, `text-primary`, etc.).

## Canvas scenes

- Draw in depth order: sky, distant skyline, ground, roadside props far to near, cars, then overlays. Anything distant must never paint after near props.
- Every decorative shape must contrast with the page background in both modes. A silhouette tinted near the background is invisible: in dark mode use a lifted accent (aqua/neon), not the foreground eased toward the page.
- Keep decorative art out of the copy's column: the hero veil must leave text on a calm, high-contrast plate.
- Any canvas that animates must stop when off-screen or on a hidden tab, and print one static frame under `prefers-reduced-motion`.

## Svelte MCP

You are able to use the Svelte MCP server, where you have access to comprehensive Svelte 5 and SvelteKit documentation. Here's how to use the available tools effectively:

### 1. list-sections

Use this FIRST to discover all available documentation sections. Returns a structured list with titles, use_cases, and paths.
When asked about Svelte or SvelteKit topics, ALWAYS use this tool at the start of the chat to find relevant sections.

### 2. get-documentation

Retrieves full documentation content for specific sections. Accepts single or multiple sections.
After calling the list-sections tool, you MUST analyze the returned documentation sections (especially the use_cases field) and then use the get-documentation tool to fetch ALL documentation sections that are relevant for the user's task.

### 3. svelte-autofixer

Analyzes Svelte code and returns issues and suggestions.
You MUST use this tool whenever writing Svelte code before sending it to the user. Keep calling it until no issues or suggestions are returned.

### 4. playground-link

Generates a Svelte Playground link with the provided code.
After completing the code, ask the user if they want a playground link. Only call this tool after user confirmation and NEVER if code was written to files in their project.
