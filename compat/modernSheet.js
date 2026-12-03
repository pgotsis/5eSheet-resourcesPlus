const moduleId = "resourcesplus";
const resourceNames = [
  "primary", "secondary", "tertiary", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth",
  "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth",
  "eighteenth", "nineteenth", "twentieth"
];

export function registerModernResources() {
  const Character = CONFIG.Actor.dataModels.character;
  const resources = Character.schema.fields.resources;
  const { SchemaField, NumberField, StringField, BooleanField } = foundry.data.fields;
  const limit = game.settings.get(moduleId, "globalLimit") || resourceNames.length;
  const entries = resourceNames.slice(0, limit);

  // The D&D 5e schema may already be cached when module init runs.
  function addField(key, field) {
    if (resources.fields[key]) return;
    field.name = key;
    field.parent = resources;
    resources.fields[key] = field;
  }

  for (const key of entries.slice(3)) {
    addField(key, new SchemaField({
      value: new NumberField({ initial: 0, integer: true, min: 0 }),
      max: new NumberField({ initial: 0, integer: true, min: 0 }),
      label: new StringField(),
      sr: new BooleanField(),
      lr: new BooleanField()
    }));
  }
  addField("count", new SchemaField({
    value: new NumberField({ initial: 3, integer: true, min: 0, max: resourceNames.length }),
    max: new NumberField({ initial: resourceNames.length, integer: true }),
    label: new StringField(),
    sr: new BooleanField(),
    lr: new BooleanField()
  }));

  const paths = entries.slice(3).map(key => `resources.${key}.value`);
  Hooks.once("setup", () => {
    CONFIG.DND5E.consumableResources = [...new Set([...CONFIG.DND5E.consumableResources, ...paths])];
    const bars = CONFIG.Actor.trackableAttributes?.character?.bar;
    if (bars) {
      for (const key of entries.slice(3)) {
        const path = `resources.${key}`;
        if (!bars.includes(path)) bars.push(path);
      }
    }
  });

  Hooks.on("renderCharacterActorSheet", (sheet, html) => {
    const target = html.querySelector('[data-tab="details"] .right')
      ?? html.querySelector('[data-tab="details"] .left');
    const data = sheet.actor.system.resources;
    if (!target || !data || target.querySelector("[data-resourcesplus]")) return;

    const panel = document.createElement("fieldset");
    panel.dataset.resourcesplus = "";
    const legend = document.createElement("legend");
    legend.textContent = game.i18n.localize("DND5E.Resources");
    panel.append(legend);

    const editable = sheet.isEditable;
    const showAll = game.settings.get(moduleId, "showAll");
    const localLimit = game.settings.get(moduleId, "localLimit");
    const count = showAll ? limit : localLimit === -1 ? data.count.value ?? 3 : localLimit;
    if (editable && localLimit === -1 && !showAll) {
      panel.append(makeInput("Resource count", count, "number", "count.value", limit));
    }
    for (const [index, key] of entries.slice(0, count).entries()) {
      if (!data[key]) continue;
      const row = document.createElement("div");
      row.className = "form-group";
      row.append(
        makeInput(`Resource ${index + 1}`, data[key].label, "text", `${key}.label`),
        makeInput("Current", data[key].value, "number", `${key}.value`),
        makeInput("Max", data[key].max, "number", `${key}.max`),
        makeInput("SR", data[key].sr, "checkbox", `${key}.sr`),
        makeInput("LR", data[key].lr, "checkbox", `${key}.lr`)
      );
      panel.append(row);
    }
    target.append(panel);

    function makeInput(label, value, type, path, max) {
      const field = document.createElement("label");
      field.append(label + " ");
      const input = document.createElement("input");
      input.type = type;
      input.disabled = !editable;
      if (type === "checkbox") input.checked = value;
      else input.value = value ?? "";
      if (type === "number") {
        input.min = 0;
        input.step = 1;
        if (max !== undefined) input.max = max;
      }
      input.addEventListener("change", async event => {
        event.stopPropagation();
        if (!input.reportValidity()) return;
        const next = type === "checkbox" ? input.checked : type === "number" ? Number(input.value) : input.value;
        await sheet.actor.update({ [`system.resources.${path}`]: next });
      });
      field.append(input);
      return field;
    }
  });
}
