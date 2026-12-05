# Nawet DS

The official design system of Nawet Co. A framework-neutral core with web components for React and Effect UI on Tailwind CSS v4. A package is reserved for Solid 2.0 on UI SDK.

Components are adapted from [shadcn/ui](https://ui.shadcn.com/) (MIT). Nawet owns the design tokens, styling, motion, composition, and original components.

## Packages

```text
@nawet/ds-core            tokens, CSS, recipes, contracts
@nawet/ds-react           React components, hooks, providers (shadcn + Base UI)
@nawet/ds-react-ui-sdk    React components on UI SDK
@nawet/ds-effect-ui       Effect UI components on Effect UI Kit
@nawet/ds-solid-ui-sdk    reserved for Solid 2.0 on UI SDK
@nawet/ds-cli             framework-aware installer and doctor
```

Repository layout:

```text
apps/showcase            documentation / preview app
packages/core            design system core
packages/react           React implementation (shadcn + Base UI)
packages/react-ui-sdk    React implementation on UI SDK
packages/effect-ui      Effect UI web implementation
packages/solid-ui-sdk    reserved Solid 2.0 implementation on UI SDK
packages/cli             installer and doctor CLI
infra                    Alchemy deployment stack
```

`@nawet/ds-core` is framework-neutral. Framework packages own their components, hooks/signals, providers, primitives, Icons, and motion bindings.

## Install source into an app

The CLI offers styling + agent skill, or styling + agent skill + framework components. Styling-only installs keep your app’s components and skip adapter dependencies. Both paths include the shared recipes and [styling contract](packages/core/src/STYLING.md).

The CLI copies Nawet source from the [public GitHub repository](https://github.com/nawet-co/ds) into the selected app's `src/nawet` directory. It installs runtime dependencies and adds a relative stylesheet import to the app's Tailwind CSS entrypoint.

```bash
node --experimental-strip-types /path/to/ds/packages/cli/src/cli.ts init -c /path/to/app
node --experimental-strip-types /path/to/ds/packages/cli/src/cli.ts init -c /path/to/monorepo apps/web
```

Commit the copied files and app lockfile with your project. Import components from their copied paths. To refresh, rerun `init` to copy the latest source from GitHub's `main` branch. See the [CLI guide](packages/cli/README.md) for setup and diagnostics.

## Requirements

- Tailwind CSS v4
- React 19+ for `@nawet/ds-react`
- React Compiler is recommended

## Development

```bash
pnpm tokens:generate   # regenerate tokens.ts from the token CSS
pnpm tokens:check      # fail if the generated token file is stale
pnpm test              # token generator and validation tests
```

Design tokens live in `packages/core/src/styles/tokens/`. See the [tokens README](packages/core/src/styles/tokens/README.md) for the pipeline.

Components and usage: [nawet-ds.abbes.dev](https://nawet-ds.abbes.dev)

MIT licensed.
