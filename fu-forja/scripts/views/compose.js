import { SETTINGS } from "../constants.js";
import { html, raw, t, clone, ForgeError } from "../util.js";
import { setting } from "../settings.js";
import { button, confirm, data, empty, field, heading, iconButton, portrait, select } from "../ui.js";
import * as rules from "../rules/index.js";
import { triggersOff } from "./parts.js";
import * as run from "./run.js";

const CRISIS = ["none", "active", "inactive"];
const EXAMPLES = [
  { icon: "fa-solid fa-droplet", when: { id: "cause", local: "any" }, then: [{ id: "recover", resource: "hp", amount: 5 }], who: "self" },
  { icon: "fa-solid fa-bolt-lightning", when: { id: "hurt" }, then: [{ id: "retaliate", amount: 5, element: "bolt" }], who: "source" },
  { icon: "fa-solid fa-heart-pulse", when: { id: "crisis" }, then: [{ id: "recover", resource: "hp", amount: 15 }], who: "self" }
];
const exampleRecipe = ({ icon, ...parts }) => ({ ...rules.newRecipe(), ...clone(parts) });
const examples = () =>
  html`<section class="fuf-examples"><h3><i class="fa-solid fa-wand-magic-sparkles" inert></i> ${t("FUF.Compose.examples")}</h3>${EXAMPLES.map(
    (example, i) =>
      html`<button type="button" class="fuf-row" data-action="useExample" data-index="${i}"><i class="${example.icon}" inert></i><span>${rules.describeRecipe(exampleRecipe(example))}</span><i class="fa-solid fa-chevron-right fuf-example-go" inert></i></button>`
  )}</section>`;
const mayCompose = () => game.user.isGM || setting(SETTINGS.PLAYER_COMPOSE);

const entryOf = (part, id) => rules.COMPOSER[part].find(e => e.id === id);
const withDefaults = entry => ({ id: entry.id, ...Object.fromEntries(entry.fields.map(f => [f.key, f.initial])) });
const recipeOf = app => (app.state.recipe ??= rules.newRecipe());

// só o que o gatilho escolhido aceita
function allowed(recipe, part) {
  const list = recipe.when && entryOf("when", recipe.when.id)?.allows?.[part];
  return rules.COMPOSER[part].filter(e => !list || list.includes(e.id));
}

function words(part, value, path) {
  const entry = entryOf(part, value.id);
  return entry.fields.map(f => {
    const attrs = { field: "part", path: `${path}.${f.key}`, kind: f.type };
    if (f.type === "select")
      return html`<span class="fuf-word">${select(
        attrs,
        f.options.map(o => ({ value: o.value, label: t(o.label) })),
        value[f.key]
      )}</span>`;
    return html`<span class="fuf-word is-${f.type}"><input type="${f.type}"${data(attrs)} value="${value[f.key]}"${
      f.type === "number" ? html` min="${f.min}" max="${f.max}"` : ""
    } aria-label="${t(f.label)}" title="${t(f.label)}"></span>`;
  });
}
const chooser = (part, value, path, options, blank) =>
  html`<span class="fuf-word is-lead">${select({ field: "pick", path, part }, [...(blank ? [{ value: "", label: blank }] : []), ...options.map(e => ({ value: e.id, label: t(e.label) }))], value?.id ?? "")}</span>`;

function chain(recipe, part, options, { joiner, add }) {
  return html`${recipe[part].map(
    (value, i) =>
      html`<span class="fuf-clause">${i ? html`<span class="fuf-joint">${joiner}</span>` : ""}${chooser(part, value, `${part}.${i}`, options)}${words(part, value, `${part}.${i}`)}${iconButton("dropPart", "fa-solid fa-xmark", t("FUF.Compose.drop"), { part, index: i })}</span>`
  )}
    ${
      options.length
        ? html`<button type="button" class="fuf-add" data-action="addPart" data-part="${part}"><i class="fa-solid fa-plus" inert></i>${add}</button>`
        : ""
    }`;
}

function sentence(recipe) {
  const thens = allowed(recipe, "then");
  return html`<div class="fuf-sentence">
    <section class="fuf-compose-card is-passive"><header class="fuf-compose-head"><h3><i class="fa-solid fa-infinity" inert></i> ${t("FUF.Compose.passive")}</h3>${recipe.passives.length ? html`<span class="fuf-count-pill">${recipe.passives.length}</span>` : ""}</header><div class="fuf-clause-list">${chain(recipe, "passives", rules.COMPOSER.passives, { joiner: t("FUF.Compose.and"), add: t("FUF.Compose.addPassive") })}</div></section>
    <section class="fuf-compose-card is-trigger${recipe.when ? " is-active" : ""}"><header class="fuf-compose-head"><h3><i class="fa-solid fa-bolt" inert></i> ${t("FUF.Compose.trigger")}</h3></header><p><span class="fuf-joint">${t("FUF.Compose.when")}</span>${chooser("when", recipe.when, "when", rules.COMPOSER.when, t("FUF.Compose.noTrigger"))}${recipe.when ? words("when", recipe.when, "when") : ""}</p>
      ${
        recipe.when
          ? html`<p><span class="fuf-joint">${t("FUF.Compose.if")}</span>${chain(recipe, "if", rules.COMPOSER.if, { joiner: t("FUF.Compose.andIf"), add: t("FUF.Compose.addIf") })}</p>
        <p><span class="fuf-joint">${t("FUF.Compose.then")}</span>${chain(recipe, "then", thens, { joiner: t("FUF.Compose.and"), add: t("FUF.Compose.addThen") })}</p>
        <p><span class="fuf-joint">${t("FUF.Compose.who")}</span><span class="fuf-word is-lead">${select(
          { field: "who" },
          allowed(recipe, "who").map(e => ({ value: e.id, label: t(e.label) })),
          recipe.who
        )}</span></p>`
          : html`<p class="fuf-hint">${t("FUF.Compose.triggerHint")}</p>`
      }</section>
  </div>`;
}

const isEmpty = recipe => !recipe.passives.length && !recipe.when;

export default {
  id: "compose",
  icon: "fa-solid fa-feather-pointed",

  render(app, actor) {
    const recipes = rules.listRecipes();
    const recipe = recipeOf(app);
    if (!mayCompose()) return { main: empty("fa-solid fa-feather-pointed", t("FUF.Compose.locked.title"), t("FUF.Compose.locked.text")) };
    const equipment = rules.listEquipment(actor).filter(e => !e.locked);
    const target = app.state.target === "actor" || !equipment.length ? "actor" : "item";
    const item = equipment.find(e => e.item.id === app.state.item) ?? equipment.find(e => e.equipped) ?? equipment[0];
    // em item não tem duração
    const errors = isEmpty(recipe)
      ? [t("FUF.Compose.start")]
      : rules.validateRecipe({ ...recipe, ...(target === "item" && { duration: "none" }) }, target === "item" ? item.item : null, actor);
    const place = (id, icon, disabled = false) =>
      html`<button type="button" role="radio" class="fuf-row${target === id ? " is-on" : ""}" aria-checked="${String(target === id)}" data-action="pickTarget" data-target="${id}"${disabled ? raw(" disabled") : ""}><i class="${icon}" inert></i><span class="fuf-row-text"><span class="fuf-row-name">${t(`FUF.Compose.target.${id}.name`)}</span><small>${t(`FUF.Compose.target.${id}.text`, { name: actor.name })}</small></span></button>`;
    return {
      left: html`${heading(t("FUF.Compose.recipes"), iconButton("newRecipe", "fa-solid fa-plus", t("FUF.Compose.new")))}
        ${
          recipes.length
            ? html`<div class="fuf-list" role="listbox" aria-label="${t("FUF.Compose.recipes")}" data-roving data-scroll="recipes">${recipes.map(
                r =>
                  html`<button type="button" role="option" class="fuf-row${r.id === recipe.id ? " is-on" : ""}" aria-selected="${String(r.id === recipe.id)}" data-action="openRecipe" data-id="${r.id}">${portrait(r.img, 30)}<span class="fuf-row-text"><span class="fuf-row-name">${r.name}</span></span></button>`
              )}</div>`
            : html`<div class="fuf-bond-empty"><i class="fa-solid fa-scroll" inert></i><p>${t("FUF.Compose.noRecipes")}</p></div>`
        }`,
      center: html`<div class="fuf-compose">
        <header><button type="button" class="fuf-seal" data-action="pickImage" aria-label="${t("FUF.Compose.image")}" data-tooltip>${portrait(recipe.img, 52)}<span class="fuf-seal-badge" aria-hidden="true"><i class="fa-solid fa-pen"></i></span></button>${field(
          t("FUF.Compose.name"),
          html`<input type="text" data-field="name" value="${recipe.name}" placeholder="${t("FUF.Compose.namePlaceholder")}" maxlength="80">`
        )}</header>
        ${sentence(recipe)}
        ${recipe.when ? triggersOff() : ""}
        ${
          isEmpty(recipe)
            ? examples()
            : html`<blockquote class="fuf-reading"><header class="fuf-reading-head">${portrait(recipe.img, 24)}<strong>${recipe.name.trim() || t("FUF.Compose.namePlaceholder")}</strong><span class="fuf-reading-tag">${t("FUF.Compose.reading")}</span></header><p>${rules.describeRecipe(recipe)}</p></blockquote>`
        }</div>`,
      right: html`${heading(t("FUF.Compose.where"))}<div class="fuf-list fuf-target-radios" role="radiogroup" aria-label="${t("FUF.Compose.where")}">${place("item", "fa-solid fa-gem", !equipment.length)}${place("actor", "fa-solid fa-user", false)}</div>
        <div class="fuf-target-card">
          ${
            target === "item"
              ? field(
                  t("FUF.Compose.item"),
                  select(
                    { field: "item" },
                    equipment.map(e => ({ value: e.item.id, label: e.item.name })),
                    item?.item.id
                  )
                )
              : field(
                  t("FUF.Compose.duration"),
                  select(
                    { field: "duration" },
                    rules.COMPOSER.durations.map(d => ({ value: d.id, label: t(d.label) })),
                    recipe.duration
                  )
                )
          }
          ${field(
            t("FUF.Compose.valid"),
            select(
              { field: "crisis" },
              CRISIS.map(c => ({ value: c, label: t(`FUF.Compose.crisis.${c}`) })),
              recipe.crisis
            )
          )}
        </div>
        <p class="fuf-native-note"><i class="fa-solid fa-circle-info" inert></i><span>${t("FUF.Compose.native")}</span></p>`,
      bar: html`<div class="fuf-bar-info">${
        errors.length
          ? html`<p class="fuf-bar-note${isEmpty(recipe) ? "" : " tone-danger"}" role="status"><span>${errors[0]}</span></p>`
          : ""
      }</div>
        <div class="fuf-bar-actions">
          ${game.user.isGM && recipes.some(r => r.id === recipe.id) ? button("deleteRecipe", "fa-solid fa-trash", t("FUF.Compose.delete"), {}, { kind: "quiet" }) : ""}
          ${game.user.isGM ? button("saveRecipe", "fa-solid fa-bookmark", t("FUF.Compose.save"), {}, { disabled: isEmpty(recipe) || rules.validateRecipe(recipe).length > 0, tooltip: t("FUF.Compose.saveHint") }) : ""}
          ${button("applyRecipe", "fa-solid fa-feather-pointed", target === "item" && item ? t("FUF.Compose.engrave", { item: item.item.name }) : t("FUF.Compose.bless", { name: actor.name }), {}, { kind: "primary", disabled: errors.length > 0 })}
        </div>`
    };
  },

  onChange(el, app) {
    const recipe = recipeOf(app);
    const { field: name, path, part } = el.dataset;
    if (name === "item") return app.set({ item: el.value });
    if (["name", "crisis", "who", "duration"].includes(name)) recipe[name] = el.value;
    else if (name === "pick") {
      const entry = entryOf(part, el.value);
      foundry.utils.setProperty(recipe, path, entry ? withDefaults(entry) : null);
      if (part === "when") settle(recipe);
    } else if (name === "part") foundry.utils.setProperty(recipe, path, el.type === "number" ? Number(el.value) : el.value);
    return app.render();
  },

  actions: {
    newRecipe: (target, app) => app.set({ recipe: rules.newRecipe() }),
    openRecipe: (target, app) => app.set({ recipe: clone(rules.listRecipes().find(r => r.id === target.dataset.id)) }),
    useExample: (target, app) =>
      app.set({ recipe: { ...exampleRecipe(EXAMPLES[target.dataset.index]), name: recipeOf(app).name, img: recipeOf(app).img } }),
    addPart: (target, app) => {
      const recipe = recipeOf(app);
      const { part } = target.dataset;
      const options = part === "then" ? allowed(recipe, "then") : rules.COMPOSER[part];
      const used = recipe[part].map(e => e.id);
      recipe[part].push(withDefaults(options.find(e => !used.includes(e.id)) ?? options[0]));
      return app.render();
    },
    dropPart: (target, app) => {
      recipeOf(app)[target.dataset.part].splice(Number(target.dataset.index), 1);
      return app.render();
    },
    pickTarget: (target, app) => app.set({ target: target.dataset.target }),
    pickImage: (target, app) =>
      new foundry.applications.apps.FilePicker.implementation({
        type: "image",
        current: recipeOf(app).img,
        callback: img => ((recipeOf(app).img = img), app.render())
      }).render(true),
    saveRecipe: async (target, app) => {
      const recipe = recipeOf(app);
      if (!recipe.name.trim()) throw new ForgeError("FUF.Compose.needName");
      await rules.saveRecipe(clone(recipe));
      ui.notifications.info(t("FUF.Compose.saved", { name: recipe.name }));
      return app.render();
    },
    deleteRecipe: async (target, app) => {
      const recipe = recipeOf(app);
      if (
        !(await confirm(t("FUF.Compose.delete"), html`<p>${t("FUF.Compose.deleteConfirm", { name: recipe.name })}</p>`, { danger: true }))
      )
        return;
      await rules.deleteRecipe(recipe.id);
      return app.set({ recipe: rules.newRecipe() });
    },
    applyRecipe: (target, app) => {
      const { actor, state } = app;
      const recipe = clone(recipeOf(app));
      const equipment = rules.listEquipment(actor).filter(e => !e.locked);
      if (state.target === "actor" || !equipment.length) return run.apply(app, () => rules.applyRecipe({ recipe, actor }));
      const { item } = equipment.find(e => e.item.id === state.item) ?? equipment.find(e => e.equipped) ?? equipment[0];
      return run.apply(app, () => rules.applyRecipe({ recipe: { ...recipe, duration: "none" }, item }));
    }
  }
};

// tira o que o gatilho novo não aceita
function settle(recipe) {
  if (!recipe.when) {
    recipe.if = [];
    recipe.then = [];
    return;
  }
  const thens = allowed(recipe, "then");
  recipe.then = recipe.then.filter(e => thens.some(o => o.id === e.id));
  if (!recipe.then.length && thens.length) recipe.then.push(withDefaults(thens[0]));
  const whos = allowed(recipe, "who");
  if (!whos.some(o => o.id === recipe.who)) recipe.who = whos[0]?.id ?? recipe.who;
}
