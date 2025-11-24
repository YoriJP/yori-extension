# AGENTS.md

## Build & Validation
- **Build:** `bun run build` (uses WXT)
- **Dev Server:** `bun run dev`
- **Type Check:** `bun run compile` (tsc --noEmit)
- **Test:** No test framework currently configured.

## Code Style & Conventions
- **Frameworks:** React 19, WXT (Web Extension), Tailwind CSS (v4).
- **Language:** TypeScript strict mode.
- **Imports:** Use `@/` alias for project root. Group imports: React -> 3rd Party (lucide-react, ai-sdk) -> Local Components -> Hooks -> Lib/Utils.
- **Components:** Functional components with named exports. Use `interface` for Props.
- **Styling:** Tailwind CSS with `tailwind-merge` and `clsx` (via `cn` helper).
- **Naming:** PascalCase for components/interfaces, camelCase for functions/variables/hooks.
- **State:** Custom hooks in `hooks/`, React built-in hooks.
- **AI Integration:** Uses `@ai-sdk` (Google/OpenAI) for translation features.
- **UI:** `lucide-react` for icons, `components/ui` for shadcn-like primitives.

## Project Structure
- `entrypoints/`: WXT entry points (popup, options, content scripts, background).
- `components/`: Reusable UI components.
- `lib/`: Utilities, types, and core logic (AI, translation).
- `hooks/`: Custom React hooks.
