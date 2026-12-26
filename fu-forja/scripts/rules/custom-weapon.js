// Construtor interativo de Armas Customizadas segundo as regras oficiais dos Atlas de Fabula Ultima
// (Alta Fantasia p. 106, Fantasia Natural p. 112, Fantasia Tecnológica p. 112).
import { ELEMENTS, MODULE_ID } from "../constants.js";
import { t, escapeHTML, randomID } from "../util.js";
import { art, TRIGGER, ACTION, rule, effectData } from "./native.js";

export const CUSTOM_BASE_COST = 300;
export const CUSTOM_SLOTS = 3;
export const TRANSFORM_COST = 100;

export const CUSTOM_CATEGORIES = Object.freeze([
  "arcane",
  "bow",
  "brawling",
  "dagger",
  "firearm",
  "flail",
  "heavy",
  "spear",
  "sword",
  "thrown"
]);

export const CUSTOM_ATTR_PAIRS = Object.freeze([
  ["dex", "ins"],
  ["dex", "mig"],
  ["ins", "wlp"],
  ["mig", "wlp"]
]);

export const CUSTOM_ELEMENTS = Object.freeze(Object.keys(ELEMENTS).filter(e => e !== "physical"));

// 7 personalizações oficiais de Armas Customizadas
export const CUSTOMIZATIONS = Object.freeze({
  accurate: { id: "accurate", slots: 1, martial: false, icon: "fa-solid fa-bullseye" },
  defenseBoost: { id: "defenseBoost", slots: 1, martial: false, icon: "fa-solid fa-shield" },
  elemental: { id: "elemental", slots: 1, martial: false, icon: "fa-solid fa-fire" },
  magicDefenseBoost: { id: "magicDefenseBoost", slots: 1, martial: true, icon: "fa-solid fa-shield-halved" },
  powerful: { id: "powerful", slots: 1, martial: true, icon: "fa-solid fa-hammer" },
  quick: { id: "quick", slots: 2, martial: true, icon: "fa-solid fa-bolt" },
  transforming: { id: "transforming", slots: 1, martial: false, icon: "fa-solid fa-arrows-rotate" }
});

// ícones padrão verificados no projectfu v4.16.3 para cada categoria de arma
export const CATEGORY_IMAGES = Object.freeze({
  arcane: "compendium/weapons/staff.png",
  bow: "compendium/weapons/shortbow.png",
  brawling: "compendium/weapons/iron-knuckle.png",
  dagger: "compendium/weapons/steel-dagger.png",
  firearm: "compendium/weapons/pistol.png",
  flail: "compendium/weapons/chain-whip.png",
  heavy: "compendium/weapons/waraxe.png",
  spear: "compendium/weapons/heavy-spear.png",
  sword: "compendium/weapons/bronze-sword.png",
  thrown: "compendium/weapons/shuriken.png"
});

export function defaultForm(index = 0) {
  return {
    name: "",
    category: index === 0 ? "sword" : "bow",
    range: index === 0 ? "melee" : "ranged",
    attrs: ["dex", "ins"],
    customizations: [],
    element: "fire"
  };
}

export function defaultCustomSpec() {
  return {
    name: "",
    img: "",
    primary: defaultForm(0),
    secondary: defaultForm(1),
    // aprimoramentos raros opcionais (Livro Básico p. 268)
    rareDamage: false,
    rareAccuracy: false,
    rareElement: "",
    quality: ""
  };
}

export const isTransforming = spec => !!spec?.primary?.customizations?.includes("transforming");

export function usedSlots(form) {
  return (form?.customizations ?? []).reduce((sum, id) => sum + (CUSTOMIZATIONS[id]?.slots ?? 0), 0);
}

// verifica se uma personalização pode ser marcada na forma atual (retorna chave de erro ou "")
export function customizationBlock(form, id, isSecondary = false) {
  const list = form?.customizations ?? [];
  if (list.includes(id)) return "";
  if (id === "transforming" && isSecondary) return "FUF.Craft.Custom.err.transformAuto";
  if (id === "powerful" && ["arcane", "dagger"].includes(form.category)) return "FUF.Craft.Custom.err.powerfulCat";
  if (id === "powerful" && list.includes("quick")) return "FUF.Craft.Custom.err.powerfulQuick";
  if (id === "quick" && list.includes("powerful")) return "FUF.Craft.Custom.err.powerfulQuick";
  const need = CUSTOMIZATIONS[id]?.slots ?? 1;
  if (usedSlots(form) + need > CUSTOM_SLOTS) return "FUF.Craft.Custom.err.noSlots";
  return "";
}

// normaliza a especificação garantindo que a Forma II sempre inclua "transforming" quando ativa
export function normalizeCustomSpec(raw) {
  const base = defaultCustomSpec();
  const normForm = (f, idx, forceTransform) => {
    const def = defaultForm(idx);
    const category = CUSTOM_CATEGORIES.includes(f?.category) ? f.category : def.category;
    const range = f?.range === "ranged" ? "ranged" : "melee";
    const attrs =
      Array.isArray(f?.attrs) && CUSTOM_ATTR_PAIRS.some(([a, b]) => a === f.attrs[0] && b === f.attrs[1])
        ? [...f.attrs]
        : def.attrs;
    const seen = new Set();
    let customizations = (f?.customizations ?? []).filter(id => id in CUSTOMIZATIONS && !seen.has(id) && seen.add(id));
    if (forceTransform && !customizations.includes("transforming")) customizations = ["transforming", ...customizations];
    if (!forceTransform && idx === 1) customizations = customizations.filter(id => id !== "transforming");
    // limpa conflitos se categoria mudou para arcane/dagger
    if (["arcane", "dagger"].includes(category)) customizations = customizations.filter(id => id !== "powerful");
    const element = CUSTOM_ELEMENTS.includes(f?.element) ? f.element : def.element;
    return { name: String(f?.name ?? ""), category, range, attrs, customizations, element };
  };
  const primary = normForm(raw?.primary, 0, false);
  const transforming = primary.customizations.includes("transforming");
  const secondary = normForm(raw?.secondary, 1, transforming);
  return {
    name: String(raw?.name ?? base.name),
    img: String(raw?.img ?? base.img),
    primary,
    secondary,
    rareDamage: !!raw?.rareDamage,
    rareAccuracy: !!raw?.rareAccuracy,
    rareElement: CUSTOM_ELEMENTS.includes(raw?.rareElement) ? raw.rareElement : "",
    quality: String(raw?.quality ?? "")
  };
}

function computeFormStats(form, spec) {
  const has = id => form.customizations.includes(id);
  const martial = form.customizations.some(id => CUSTOMIZATIONS[id]?.martial);
  const accBase = has("accurate") ? 2 : 0;
  const accRare = spec.rareAccuracy && accBase === 0 ? 1 : 0;
  const dmgPow = has("powerful") ? (form.category === "heavy" ? 7 : 5) : 0;
  const dmgElem = has("elemental") ? 2 : 0;
  const dmgRare = spec.rareDamage ? 4 : 0;
  const dmgType = has("elemental") ? form.element : spec.rareElement || "physical";
  return {
    name: form.name.trim(),
    def: has("defenseBoost") ? 2 : 0,
    mdef: has("magicDefenseBoost") ? 2 : 0,
    attributes: { primary: form.attrs[0], secondary: form.attrs[1] },
    accuracy: accBase + accRare,
    damage: { value: 5 + dmgPow + dmgElem + dmgRare, type: dmgType },
    type: form.range,
    category: form.category,
    martial,
    hasQuick: has("quick"),
    hasShield: has("defenseBoost")
  };
}

export function validateCustomWeapon(raw) {
  const spec = normalizeCustomSpec(raw);
  const errors = [];
  const checkForm = (form, label) => {
    if (usedSlots(form) > CUSTOM_SLOTS) errors.push(t("FUF.Craft.Custom.err.slotsOver", { form: label, max: CUSTOM_SLOTS }));
    if (form.customizations.includes("powerful") && ["arcane", "dagger"].includes(form.category))
      errors.push(t("FUF.Craft.Custom.err.powerfulCat"));
    if (form.customizations.includes("powerful") && form.customizations.includes("quick"))
      errors.push(t("FUF.Craft.Custom.err.powerfulQuick"));
  };
  checkForm(spec.primary, t("FUF.Craft.Custom.form1"));
  if (isTransforming(spec)) checkForm(spec.secondary, t("FUF.Craft.Custom.form2"));
  if (spec.rareAccuracy && spec.primary.customizations.includes("accurate"))
    errors.push(t("FUF.Craft.Custom.err.rareAccTaken"));
  return errors;
}

export function computeCustomWeapon(raw) {
  const spec = normalizeCustomSpec(raw);
  const transforming = isTransforming(spec);
  const primary = computeFormStats(spec.primary, spec);
  const secondary = transforming ? computeFormStats(spec.secondary, spec) : primary;
  const isMartial = primary.martial || (transforming && secondary.martial);
  const rareCost = (spec.rareDamage ? 200 : 0) + (spec.rareAccuracy && !spec.primary.customizations.includes("accurate") ? 100 : 0) + (spec.rareElement ? 100 : 0);
  const cost = CUSTOM_BASE_COST + (transforming ? TRANSFORM_COST : 0) + rareCost;
  const img = spec.img || art(CATEGORY_IMAGES[spec.primary.category] ?? CATEGORY_IMAGES.sword);
  const element = primary.damage.type;
  const errors = validateCustomWeapon(spec);
  return { spec, transforming, primary, secondary, isMartial, cost, img, element, errors };
}

export function buildCustomWeaponItem(raw, { actor = null } = {}) {
  const calc = computeCustomWeapon(raw);
  const { spec, transforming, primary, secondary, isMartial, cost, img } = calc;
  const name = spec.name.trim() || t("FUF.Craft.Custom.defaultName");
  const isPt = (game.i18n?.lang ?? "pt-BR").toLowerCase().startsWith("pt");

  const listCust = form => form.customizations.map(id => t(`FUF.Craft.Custom.opt.${id}.name`)).join(", ");
  const descParts = [];
  if (transforming) {
    descParts.push(`<p><strong>${escapeHTML(primary.name || t("FUF.Craft.Custom.form1"))}:</strong> ${escapeHTML(listCust(spec.primary))}</p>`);
    descParts.push(`<p><strong>${escapeHTML(secondary.name || t("FUF.Craft.Custom.form2"))}:</strong> ${escapeHTML(listCust(spec.secondary))}</p>`);
  } else if (spec.primary.customizations.length) {
    descParts.push(`<p><strong>${escapeHTML(t("FUF.Craft.Custom.customizations"))}:</strong> ${escapeHTML(listCust(spec.primary))}</p>`);
  }
  if (primary.hasShield || (transforming && secondary.hasShield)) {
    descParts.push(`<p>${escapeHTML(t("FUF.Craft.Custom.shieldNote"))}</p>`);
  }
  if (spec.quality.trim()) descParts.push(`<p>${escapeHTML(spec.quality.trim())}</p>`);

  const effects = [];
  const rules = [];
  if (primary.hasQuick || (transforming && secondary.hasQuick)) {
    const msg = isPt
      ? `<strong>${escapeHTML(name)}:</strong> <em>Rápida</em> — trata como combate com duas armas (segundo ataque com RA 0).`
      : `<strong>${escapeHTML(name)}:</strong> <em>Quick</em> — counts as two-weapon fighting (second attack treats HR as 0).`;
    rules.push(rule(TRIGGER.check({ local: true, checkTypes: ["accuracy"] }), [ACTION.message(msg)], { selector: "self" }));
  }
  if (rules.length) {
    effects.push(
      effectData({
        name,
        img,
        description: descParts.join(""),
        rules,
        flag: { kind: "customWeapon" }
      })
    );
  }

  const formPayload = (f, fallback) => ({
    name: f.name || fallback,
    def: f.def,
    mdef: f.mdef,
    attributes: f.attributes,
    accuracy: f.accuracy,
    damage: f.damage,
    type: f.type,
    category: f.category
  });

  return {
    _id: randomID(),
    name,
    type: "customWeapon",
    img,
    system: {
      source: "FU-Forja",
      summary: spec.quality.trim(),
      description: descParts.join(""),
      cost,
      isMartial,
      quality: spec.quality.trim(),
      defense: "def",
      isTransforming: transforming,
      activeForm: "primaryForm",
      primaryForm: formPayload(primary, t("FUF.Craft.Custom.form1")),
      secondaryForm: formPayload(secondary, t("FUF.Craft.Custom.form2")),
      traits: []
    },
    effects,
    flags: { [MODULE_ID]: { customSpec: spec } }
  };
}
