# @nawet/ds-cli

Copies Nawet DS source into an app from the public [Nawet GitHub repository](https://github.com/nawet-co/ds).

Run from a design-system checkout with its dependencies installed. Git and Node are required. The same commands are available through the built `nawet-ds` binary.

```sh
node --experimental-strip-types /path/to/ds/packages/cli/src/cli.ts init -c /path/to/app
node --experimental-strip-types /path/to/ds/packages/cli/src/cli.ts init -c /path/to/monorepo apps/web
node --experimental-strip-types /path/to/ds/packages/cli/src/cli.ts doctor -c /path/to/app
```

## Source install

`init` detects the app's framework and package manager. For a monorepo, pass the app path or choose a workspace interactively. The CLI copies the selected adapter, core tokens and styles into that app's `src/nawet`, adds runtime dependencies, and imports the stylesheet in the app's Tailwind entrypoint. Import components from the copied source, and commit it together with the app's lockfile.

| Framework | Implementation flag | Adapter                    |
| --------- | ------------------- | -------------------------- |
| React     | `base-ui`           | shadcn + Base UI (default) |
| React     | `ui-sdk`            | UI SDK                     |
| Effect UI | `effect-ui-kit`     | Effect UI Kit              |
| Solid     | `ui-sdk`            | Reserved for Solid 2.0     |

The installer reads the public repository's `main` branch. The installer records the resolved commit in `src/nawet/registry.json`.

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
    --dry-run
    --no-install
    --no-css
```

`doctor` checks the copied source, runtime, and CSS import. For UI SDK it also checks that `@layer ui-sdk;` appears before the Tailwind import.
