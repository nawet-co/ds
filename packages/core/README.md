# @nawet/ds-core

Framework-neutral foundation for Nawet DS.

## Owns

- design tokens and Tailwind theme
- `globals.css`
- shared `cn`
- framework-neutral CVA recipes
- shared slot/state contracts
- configuration types and defaults
- generated token values in `src/tokens.ts`

## Does not own

- React or Solid components
- hooks, signals, or providers
- framework-specific primitives
- framework-specific icon or motion bindings

Framework packages import tokens and recipes from here and remain responsible for their own component implementations.

## Usage

```css
@import "@nawet/ds-core/globals.css";
```

```ts
import { cn } from "@nawet/ds-core/utils";
import { tokens } from "@nawet/ds-core/tokens";
import { defaultNawetConfig, type NawetConfig } from "@nawet/ds-core";
```

## Styling interface

The [styling contract](src/STYLING.md) documents semantic variables, shared
button/input recipes, and central radius and border settings. The CLI installs
this contract with either installation path, plus a discoverable Nawet agent
skill. Optional framework components consume the same recipes as app-owned
controls. The control settings currently cover those two recipes; other
components can adopt the contract incrementally.

## Token pipeline

```bash
pnpm tokens:generate
pnpm tokens:check
pnpm test
```

Source of truth: `src/styles/tokens/*.css`.
