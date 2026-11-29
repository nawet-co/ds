# @nawet/ds-effect-ui

Nawet web components for [Effect UI](https://ui.effect.website/article.md). Button, Input, and Separator are native Effect UI view helpers built on Effect UI Kit. They inherit Nawet's shared colors, typography, spacing, and radii from `@nawet/ds-core`.

## Setup

Run the Nawet CLI from an Effect UI app:

```sh
nawet-ds init --framework effect-ui
```

The installer copies the components and stylesheet to `src/nawet` and installs the matching Effect UI and Effect UI Kit snapshots. Use `strict` and `exactOptionalPropertyTypes` in the app's TypeScript configuration.

The stylesheet includes Nawet's light theme by default. Add `class="dark"` to the document root for the dark theme. Density and reduced motion settings use the same `data-density` and `data-motion` attributes as the other web packages.

## DevTools

Install the inspector in the consuming app with the same snapshot as Effect UI and Effect UI Kit.

```sh
pnpm add -D @effect/ui-devtools@https://pkg.pr.new/Effect-TS/ui/@effect/ui-devtools@b54eb81e7
```

In a Vite app, provide the inspector layer to the browser host during development.

```ts
import { BrowserHost } from "@effect/ui/html";
import { Effect, Layer } from "effect";
import { App } from "./App.ts";

const root = document.getElementById("app");

if (root) {
  Effect.gen(function* startApp() {
    const inspector = import.meta.env.DEV
      ? yield* Effect.promise(() => import("@effect/ui-devtools")).pipe(
          Effect.map(({ DevTools }) => DevTools.layer())
        )
      : Layer.empty;

    yield* Layer.launch(
      BrowserHost.mount(App, {}, root).pipe(Layer.provide(inspector))
    );
  }).pipe(Effect.runFork);
}
```

Open the Effect UI button in the bottom-right corner to inspect messages and state changes. The optional local MCP server uses the Vite plugin and requires `@effect/platform-node`. [Effect UI DevTools guide](https://github.com/Effect-TS/ui/blob/b54eb81e7/packages/ui-devtools/README.md)

## Usage

Use these helpers in an `Html.component` view. Effect UI Kit handles native form semantics and dispatches messages to your component's `update`.

```ts
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Button } from "./nawet/components/button.ts";
import { Input } from "./nawet/components/input.ts";
import { Separator } from "./nawet/components/separator.ts";
import { Schema } from "effect";

const Message = UiSchema.TaggedEnum({
  ClearedName: {},
  EditedName: { value: Schema.String },
});

export const Profile = Html.component({
  name: "Profile",
  model: Schema.Struct({ name: Schema.String }),
  message: Message,
}).make({
  init: () => ({ name: "" }),
  update: {
    ClearedName: ($) => $.evolve({ name: "" }),
    EditedName: ($, { value }) => $.evolve({ name: value }),
  },
  view: (h, model) =>
    h.div(
      h.label(
        "Name",
        Input(h, {
          props: { value: model.name },
          onUpdate: ({ value }) => Message.EditedName({ value }),
        })
      ),
      Separator(h),
      Button(h, {
        variant: "outline",
        onPress: Message.ClearedName(),
      }).children("Clear")
    ),
});
```
