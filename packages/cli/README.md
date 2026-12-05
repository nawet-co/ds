# @nawet/ds-cli

Installs Nawet styling and an agent skill, optionally with framework components, into an app from the public [Nawet GitHub repository](https://github.com/nawet-co/ds).

Run from a design-system checkout with its dependencies installed. Git and Node are required. The same commands are available through the built `nawet-ds` binary.

```sh
node --experimental-strip-types /path/to/ds/packages/cli/src/cli.ts init -c /path/to/app
node --experimental-strip-types /path/to/ds/packages/cli/src/cli.ts init -c /path/to/monorepo apps/web
node --experimental-strip-types /path/to/ds/packages/cli/src/cli.ts doctor -c /path/to/app
```

## Installation paths

Interactive `init` offers:

- **Styling + agent skill**: framework-neutral core, recipes, typography, tokens,
  stylesheet, styling contract, and `.agents/skills/nawet-design/SKILL.md`.
  Keep your existing components; the skill guides agents to apply the shared styles.
  No framework adapter or adapter runtime dependencies are copied or installed.
- **Styling + agent skill + components**: the same foundation and skill, plus the
  selected framework adapter and its dependencies.

```sh
nawet-ds init --mode styles
nawet-ds init --mode components
nawet-ds init --mode styles --yes --package-manager pnpm
```

`--yes` defaults to `components` for a new installation. Refreshes remember the
recorded mode and implementation. Changing modes in an existing destination is
rejected to preserve local files; migrate it explicitly or use a fresh destination.
Framework and implementation flags apply only to component installations.

The skill is discoverable by agents supporting project `.agents/skills`. For other
agents, point them to that file explicitly. Existing customized skills receive the
same overwrite protection as copied component source. Agent skills guide applying
the styles; merely importing variables does not automatically style every existing
component.

See the [styling contract](../core/src/STYLING.md) for recipes and central radius
and border settings. After installation, the contract is at
`src/nawet/core/STYLING.md`.

## Source install

In components mode, `init` detects the app's framework and package manager. For a monorepo, pass the app path or choose a workspace interactively. The CLI copies the selected adapter, core tokens and styles into that app's `src/nawet`, adds runtime dependencies, and imports the stylesheet in the app's Tailwind entrypoint. Import components from the copied source, and commit it together with the app's lockfile.

| Framework | Implementation flag | Adapter                    |
| --------- | ------------------- | -------------------------- |
| React     | `base-ui`           | shadcn + Base UI (default) |
| React     | `ui-sdk`            | UI SDK                     |
| Effect UI | `effect-ui-kit`     | Effect UI Kit              |
| Solid     | `ui-sdk`            | Reserved for Solid 2.0     |

Both modes read the public repository's `main` branch; CLI and source changes must be published there together. The installer records the resolved commit in `src/nawet/registry.json`.

Rerun `init` to refresh. The installer preserves local edits by stopping if a file would be overwritten. Use `--dry-run` to check the source, destination, and dependency list first.

## Workspace packages

To refresh source inside an existing local workspace package, target the package directory and pass `--no-css`. Export the copied components and stylesheet from the package, then import them by package name in your apps.

```sh
nawet-ds init packages/ds --framework effect-ui --no-css
```

## Flags

```text
-c, --cwd <path>
-f, --framework <react|solid|effect-ui>
-i, --implementation <base-ui|ui-sdk|effect-ui-kit>
-p, --package-manager <pnpm|npm|yarn|bun>
-y, --yes
    --mode <styles|components>
    --dry-run
    --no-install
    --no-css
```

`doctor` checks the copied source, runtime, and CSS import. For UI SDK it also checks that `@layer ui-sdk;` appears before the Tailwind import.
