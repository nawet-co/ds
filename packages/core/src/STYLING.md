# Nawet styling contract

Styling is independent of the optional framework components. The installation
imports `src/nawet/styles.css`; it includes tokens, typography, light/dark themes,
base styles, and the shared recipes' Tailwind source declarations.

## Public interface

- Semantic variables such as `--background`, `--foreground`, `--primary`,
  `--border`, and `--ring` express visual intent. Use their Tailwind utilities
  (`bg-background`, `text-foreground`, etc.) for app compositions.
- `buttonVariants({ variant, size })` in `core/recipes/button` owns button
  appearance and states. Variants: `default`, `secondary`, `outline`, `ghost`,
  `destructive`, `link`. Sizes: `default`, `xs`, `sm`, `lg`, `icon`, `icon-xs`,
  `icon-sm`, `icon-lg`.
- `inputClassName(className?)` in `core/recipes/input` owns input appearance
  and states. Its argument is an optional app-specific override.
- `.dark`, `data-density="compact|default|comfortable"`, and
  `data-motion="reduced"` are existing theme settings.

Use the same recipes for supplied components and app-owned controls. For example,
from an app file next to the `nawet` directory (adjust the import for its location):

```tsx
import { buttonVariants } from "./nawet/core/recipes/button";
import { inputClassName } from "./nawet/core/recipes/input";

<button type="submit" className={buttonVariants({ variant: "default" })}>
  Save changes
</button>
<label>
  Name
  <input name="name" className={inputClassName()} />
</label>
```

These functions return class strings; they do not require React. The behavior
library owns keyboard handling, focus, roles, IDs, and state. Keep its attributes,
including `data-slot`, intact. Native controls use native `disabled`,
`aria-invalid`, and `:focus-visible`; do not invent competing state attributes.

## Central appearance settings

Override these after the Nawet import in the app stylesheet:

```css
:root {
  --nawet-button-radius: 0.5rem;
  --nawet-input-radius: 0.5rem;
  --nawet-borders: 0; /* DS borders off; use 1 for on. */
  --nawet-control-border-color: var(--border);
}
```

`--nawet-borders` is the single master switch for decorative borders across the
supplied component catalog, including outline rings on cards, dialogs, menus,
avatars, and sidebar outlines. Set it once on `:root` after the Nawet import:
`0` disables borders, `1` restores each component's designed border. It can also
be scoped to a subtree. Focus, validation, and interaction feedback rings remain
independent; elevation shadows and functional separator elements are unchanged.

Component-specific width settings tune the enabled appearance, but the master
switch multiplies those widths, so `0` also disables explicit width overrides.
Use `border-[length:calc(var(--nawet-borders)*1px)]` (or its directional form) for
borders on app-owned elements, and `ring-[length:calc(var(--nawet-borders)*1px)]`
for decorative outlines. New recipes must use this same switch. Arbitrary app
classes such as plain `border` are not automatically rewritten by the stylesheet.

The default control border width is `1px` with transparent borders for filled buttons and
inputs. `outline` buttons use the semantic border color. Focus and invalid rings
remain visible when decorative borders are off.

For a scoped exception, set `--nawet-button-border-width`,
`--nawet-button-border-color`, `--nawet-input-border-width`, or
`--nawet-input-border-color` on a containing element. They fall back to the shared
control settings. Radius settings can also be overridden on a containing element.

Prefer these settings to scattering `rounded-*` or border overrides through JSX.
App classes remain an intentional escape hatch and may override recipe styling.

## Nested corner radii

For concentric circular corners with equal top and side insets:

```text
child radius = max(0, parent outer radius - parent border width - inset)
```

`inset` is the distance from the parent's inner border edge to the child's outer
border edge. A 24px card radius, 1px border, and 8px padding produce a 15px child
radius. When the inset exceeds the available radius, the result is square.

The framework-neutral `.nawet-card` class establishes this geometry. It owns the
card radius and border width, and exposes `--card-spacing` for padding. The React
Card already uses this context, including its `sm` spacing. An app-owned card can
use it too:

```tsx
<section className="nawet-card p-(--card-spacing)">
  <button
    type="button"
    className={buttonVariants({ size: "sm", className: "nawet-radius-nested" })}
  >
    Add item
  </button>
</section>
```

Configure the geometry centrally, after importing Nawet:

```css
:root {
  --nawet-card-radius: 24px;
  --nawet-card-border-width: 1px;
  --nawet-card-padding: 8px;
}
```

`.nawet-radius-nested` calculates its radius in CSS and connects the button/input
recipes to that value. It also sets `border-radius` for other app-owned elements
without a recipe. Nested cards establish their own nearest-parent context.

Use the helper only where a child actually aligns with the card's corner. A
button farther down a card or inside an unrelated layout should keep its own
radius. For an equal inset different from the card padding, override
`--nawet-nested-inset` on that child or a wrapper. Include all intervening padding,
gaps, and margins. Extra wrappers do not automatically reveal layout distances to
CSS. Card padding overrides must update the geometry variable as well.

This scalar rule assumes equal insets and circular corners; unequal horizontal
and vertical insets need separate elliptical radii. The browser also limits a
radius to fit the element's dimensions, so extremely small children may not
support the requested concentric curve.

## Extending the interface

Only button and input currently have shared recipes with these appearance
settings. Other optional components still have their own styling; do not assume
the control settings affect every component.

When another pattern is needed, add a shared recipe and document its variants,
parts, native/library states, and variables here. Both optional wrappers and
app-owned implementations should consume it. Do not use global `data-slot`
selectors to restyle unrelated primitive libraries.

Treat recipe names, variant names, and documented variables as public API.
Deprecate before renaming them; maintain old aliases through a migration. Verify
new recipes in light/dark mode, disabled/invalid/focus states, border on/off, and
with a radius override. Keep decorative border/ring widths connected to
`--nawet-borders`; preserve focus and invalid-state feedback independently. Documentation and agent instructions should point to this
contract rather than copy visual values.
