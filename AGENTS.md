# AGENTS.md

## Build & Validation
- **Build:** `bun run build` (uses WXT)
- **Dev Server:** `bun run dev`
- **Type Check:** `bun run compile` (tsc --noEmit)
- **Test:** No test framework configured

## Code Style
- **Language:** TypeScript strict mode, React 19, WXT, Tailwind CSS v4
- **Imports:** Use `@/` alias. Order: React → lucide-react → @/components → @/hooks → @/lib
- **Components:** Functional with named exports. Props via `interface FooProps {}`. Use `cn()` for conditional classes.
- **Component extraction:** Extract reusable components to `components/`. Keep single-use helpers in the same file to reduce fragmentation.
- **Naming:** PascalCase for components/interfaces/types, camelCase for functions/variables/hooks
- **Types:** Prefer `type` for unions, `interface` for object shapes. Export from `@/lib/types`
- **Error Handling:** Use try/catch with `err instanceof Error` checks. Hooks expose `error: Error | null` state.
- **Async:** Use async/await with AbortController for cancellable operations

## Tailwind CSS v4 & Styling
- **Use semantic tokens:** `bg-background`, `text-foreground`, `bg-muted`, `text-muted-foreground`, `bg-primary`, `text-accent`, etc. Avoid raw colors like `zinc-*` when a token exists.
- **Use component props, not overrides:** Prefer `<Button variant="secondary" size="sm">` over adding Tailwind classes. Only use `className` for layout (margin, flex positioning).
- **Design tokens defined in:** `entrypoints/styles.css` via `@theme` block—check there before adding new colors.

## Project Structure
- `entrypoints/`: WXT entry points (popup, options, content, background)
- `components/ui/`: Reusable primitives (Button, Input, Select, etc.)
- `components/`: Feature components (TranslatorCard, DiffView, etc.)
- `hooks/`: Custom hooks (`useTranslate`, `useSettings`, `useTTS`, etc.)
- `lib/`: Core logic—`ai/` for AI SDK integration, `lang/` for language utils, `tts/` for speech
