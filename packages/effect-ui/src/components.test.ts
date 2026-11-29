import assert from "node:assert/strict";
import test from "node:test";

import { UiSchema } from "@effect/ui";
import { Html, HtmlServer } from "@effect/ui/html";
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing";
import { Button } from "@nawet/ds-effect-ui/components/button";
import { Input } from "@nawet/ds-effect-ui/components/input";
import { Separator } from "@nawet/ds-effect-ui/components/separator";
import { Effect, Schema } from "effect";

const Message = UiSchema.TaggedEnum({
  ClickedSave: {},
  EditedName: { value: Schema.String },
});

const Profile = Html.component({
  message: Message,
  model: Schema.Struct({ name: Schema.String, savedName: Schema.String }),
  name: "Profile",
}).make({
  init: () => ({ name: "Ada", savedName: "" }),
  update: {
    ClickedSave: ($) => $.evolve({ savedName: $.model.name }),
    EditedName: ($, { value }) => $.evolve({ name: value }),
  },
  view: (h, model) =>
    h.div(
      h.label.attr("for", "name").children("Name"),
      Input(h, {
        onUpdate: ({ value }) => Message.EditedName({ value }),
        props: { value: model.name },
      }).attr("id", "name"),
      Button(h, {
        className: "px-8",
        onPress: Message.ClickedSave(),
        variant: "secondary",
      }).children("Save"),
      Button(h, {
        onPress: Message.ClickedSave(),
        props: { disabled: true, focusableWhenDisabled: true },
      }).children("Saving"),
      Separator(h, { props: { orientation: "vertical" } }),
      h.output.children(model.savedName)
    ),
});

test("styled controls send messages through Effect UI", () => {
  Effect.gen(function* checkMessages() {
    const scene = yield* HtmlScene.make(Profile, {});

    scene
      .type(HtmlLocator.label("Name"), "Grace")
      .click(HtmlLocator.role("button", { name: "Save" }))
      .expect(HtmlLocator.role("status"))
      .toHaveText("Grace");
  }).pipe(Effect.scoped, Effect.runSync);
});

test("server output preserves theme classes and primitive attributes", async () => {
  const { html } = await Effect.runPromise(
    HtmlServer.renderToHtml(Profile, {})
  );

  assert.match(html, /<input[^>]*class="[^"]*bg-input\/50[^"]*"/u);
  assert.match(html, /<input[^>]*value="Ada"/u);
  const saveButton =
    /<button[^>]*class="(?<classes>[^"]+)"[^>]*>Save<\/button>/u.exec(html);
  const classes = saveButton?.groups?.classes?.split(" ");
  assert.ok(classes);
  assert.ok(classes.includes("bg-secondary"));
  assert.ok(classes.includes("px-8"));
  assert.ok(!classes.includes("px-3"));
  assert.match(html, /<button[^>]*aria-disabled="true"[^>]*>Saving/u);
  assert.match(
    html,
    /<div[^>]*role="separator"[^>]*aria-orientation="vertical"/u
  );
});
