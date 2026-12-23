import { ELEMENTS, SPECIES, TIERS } from "../constants.js";
import { html, raw, t } from "../util.js";
import { coreLine, field, formDialog, gem, percent } from "../ui.js";
import * as rules from "../rules/index.js";

const CONDITIONS = ["normal", "weakness", "overkill"];
const STORES = ["character", "stash", "party"];
const options = (list, value) =>
  list.map(o => html`<option value="${o.value}"${String(o.value) === String(value) ? raw(" selected") : ""}>${o.label}</option>`);
const elements = blank => [
  ...(blank ? [{ value: "", label: blank }] : []),
  ...Object.entries(ELEMENTS).map(([value, e]) => ({ value, label: t(e.label) }))
];

// personagens dos jogadores primeiro
function recipients() {
  const rank = a => (a.type === "character" && a.hasPlayerOwner ? 0 : STORES.indexOf(a.type) + 1);
  return game.actors
    .filter(a => STORES.includes(a.type) && a.isOwner)
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
    .map(a => ({ value: a.uuid, label: a.name }));
}

async function deliver(uuid, itemData) {
  const actor = uuid ? await fromUuid(uuid) : null;
  const item = actor ? await rules.giveItem(actor, itemData) : await foundry.documents.Item.implementation.create(itemData);
  ui.notifications.info(t(actor ? "FUF.Extract.given" : "FUF.Extract.kept", { core: item.name, name: actor?.name }));
  return item;
}

const preview = itemData => {
  const core = rules.readCore(itemData);
  return html`${gem(core, { size: 84 })}<div><strong>${itemData.name}</strong><p>${coreLine(core)}</p><p class="fuf-soft">${t("FUF.Extract.numbers", { purity: percent(core.purity), instability: percent(core.instability) })}</p></div>`;
};

async function askCore({ title, icon, body, build }) {
  let itemData = null;
  const chosen = await formDialog({
    title,
    icon,
    ok: t("FUF.Extract.ok"),
    width: 480,
    body: html`<div class="fuf-extract"><div class="fuf-extract-preview" aria-live="polite"></div>${body}</div>`,
    render: root => {
      const form = root.querySelector("form");
      const draw = () => {
        itemData = build(Object.fromEntries(new FormData(form)));
        root.querySelector(".fuf-extract-preview").innerHTML = String(preview(itemData));
      };
      form.addEventListener("change", draw);
      draw();
    }
  });
  return chosen && { itemData, to: chosen.to };
}

export async function openExtraction(actor) {
  const to = recipients();
  const chosen = await askCore({
    title: t("FUF.Extract.title", { name: actor.name }),
    icon: "fa-solid fa-gem",
    body: html`<fieldset class="fuf-choices"><legend>${t("FUF.Extract.condition")}</legend>${CONDITIONS.map(
      (c, i) =>
        html`<label><input type="radio" name="condition" value="${c}"${i ? "" : raw(" checked")}><span><b>${t(`FUF.Extract.${c}.name`)}</b><small>${t(`FUF.Extract.${c}.text`)}</small></span></label>`
    )}</fieldset>
      <div class="fuf-pair">${field(
        t("FUF.Extract.element"),
        html`<select name="element">${options(elements(t("FUF.Extract.auto")))}</select>`
      )}
      ${field(
        t("FUF.Extract.to"),
        html`<select name="to">${options([...to, { value: "", label: t("FUF.Extract.world") }], to[0]?.value)}</select>`
      )}</div>`,
    build: ({ condition, element }) => rules.coreFromActor(actor, { condition, ...(element ? { element } : {}) })
  });
  return chosen ? deliver(chosen.to, chosen.itemData) : null;
}

export async function openCoreMaker(actor) {
  const chosen = await askCore({
    title: t("FUF.Cores.make"),
    icon: "fa-solid fa-gem",
    body: html`<div class="fuf-pair">${field(
      t("FUF.Extract.element"),
      html`<select name="element">${options(elements(), "fire")}</select>`
    )}
      ${field(
        t("FUF.Extract.tier"),
        html`<select name="tier">${options(
          Object.keys(TIERS).map(value => ({ value, label: t(TIERS[value].label) })),
          2
        )}</select>`
      )}
      ${field(
        t("FUF.Fuse.species"),
        html`<select name="species">${options(
          Object.entries(SPECIES).map(([value, s]) => ({ value, label: t(s.label) })),
          "monster"
        )}</select>`
      )}
      ${field(
        t("FUF.Core.purity"),
        html`<select name="purity">${options(
          [60, 75, 90, 100].map(n => ({ value: n / 100, label: `${n}%` })),
          0.75
        )}</select>`
      )}</div><input type="hidden" name="to" value="${actor.uuid}">`,
    build: ({ element, tier, species, purity }) =>
      rules.coreItemData({
        v: 1,
        tier: Number(tier),
        element,
        species,
        purity: Number(purity),
        instability: 0.05,
        echo: null,
        hybrid: false,
        source: null
      })
  });
  return chosen ? deliver(chosen.to, chosen.itemData) : null;
}
