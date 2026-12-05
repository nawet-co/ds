---
name: nawet-design
description: Build or restyle UI in an app with Nawet Design System installed, using its shared styles and recipes with either app-owned or supplied components.
---

# Apply Nawet

Read `src/nawet/core/STYLING.md` relative to the app root for the styling contract,
then inspect the relevant copied recipe and the surrounding app UI. Inspect
`src/nawet/registry.json` to see whether components were installed.

- In styling-only mode, keep the app's components and behavior library. Apply
  shared recipes to their rendered elements; do not install a Nawet framework
  adapter unless requested.
- When components are installed, reuse suitable copied components before making
  another implementation of the same pattern.
- Keep appearance decisions in CSS variables and shared recipes. Change radius
  or border settings in the app stylesheet after the Nawet import. Do not copy
  recipe classes into individual components or hard-code visual values there.
- `--nawet-borders` is the single global border switch: `0` off, `1` on. Use
  token-aware border and decorative ring widths from the contract for new
  app-owned components. Do not scatter independent border toggles through
  components. Preserve focus and validation rings when borders are off.
- For a control aligned with a card corner, use the `nawet-card` context and
  `nawet-radius-nested` helper from the styling contract. Its radius is the card's
  outer radius minus the actual border and inset, clamped at zero. Use the real
  equal top/side inset; adjust `--nawet-nested-inset` when extra layout spacing
  intervenes. Do not apply it indiscriminately to every descendant control.
- Preserve the behavior library's roles, IDs, focus handling, state attributes,
  and `data-slot`. Use its existing extension points to attach styling.
- For new compositions, use semantic color utilities, the installed spacing and
  typography scale, and the surrounding app's density. Reuse patterns visible in
  the app instead of inventing a new treatment for each screen.
- For patterns without a shared recipe, follow the contract's extension guidance.
  A new component is not automatically covered by the button/input settings.

When visual verification is available and authorized, check light/dark appearance,
keyboard focus, disabled/invalid states, and radius/border overrides. Confirm the
result against the app's existing approved UI and any references the user gives.
If it cannot be rendered, report that limitation without claiming visual parity.
