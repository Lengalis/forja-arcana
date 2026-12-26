// Cada qualidade tem seis degraus distintos (500z a 2500z). Tier do núcleo + grau escolhem o degrau.
// Nenhum degrau repete o anterior: o poder escala em mecânicas táticas (estados elementais, marcas,
// quebra de buffs e ritmo de combate) mantendo o dano bruto em faixa saudável para Fabula Ultima.
import { MODULE_ID, SETTINGS, GRADES } from "../constants.js";
import { t } from "../util.js";
import { art } from "./native.js";
import { elementText, speciesText, statusText, withoutIP } from "./blocks.js";
import { newRecipe, normalizeRecipe, briefRecipe, triggerText, describeRecipe, compileEffects, scaleRecipe, fitsItem } from "./recipes.js";
import { AILMENT_FOR_ELEMENT } from "./ailments.js";

export const STEP_ZENIT = Object.freeze([500, 700, 1000, 1500, 2000, 2500]);
// retorno exponencial decrescente para múltiplos engastes de dano na mesma peça (1º 100%, 2º 40%, 3º 20%)
export const DAMAGE_SCALES = Object.freeze([1, 0.4, 0.2]);
// retorno decrescente em múltiplos engastes de mitigação/sustentação na mesma peça defensiva (1º 100%, 2º 50%, 3º 25%)
export const GUARD_SCALES = Object.freeze([1, 0.5, 0.25]);

const DAMAGE_PASSIVE_IDS = new Set([
  "ownDamage",
  "damage",
  "titanSlayer",
  "spellElementDamage",
  "weaponDamage",
  "critExtra",
  "evenDamage",
  "vsStatusDamage"
]);
const MITIGATION_PASSIVE_IDS = new Set(["guard", "crisisGuard"]);
const SUSTAIN_PASSIVE_IDS = new Set(["spellHeal"]);

export function recipeDamageValue(recipe) {
  if (!recipe) return 0;
  let total = 0;
  for (const p of recipe.passives ?? []) {
    if (DAMAGE_PASSIVE_IDS.has(p.id) && p.amount > 0) total += p.amount;
  }
  for (const th of recipe.then ?? []) {
    if (th.id === "extra" && th.amount > 0) total += th.amount;
  }
  return total;
}

export function scaleDamageRecipe(recipe, scale = 1) {
  if (!recipe || scale >= 1) return recipe;
  const cut = n => (n > 0 ? Math.max(1, Math.round(n * scale)) : n);
  return {
    ...recipe,
    passives: (recipe.passives ?? []).map(p => (DAMAGE_PASSIVE_IDS.has(p.id) ? { ...p, amount: cut(p.amount) } : p)),
    then: (recipe.then ?? []).map(th => (th.id === "extra" ? { ...th, amount: cut(th.amount) } : th))
  };
}

function recipeMitigationValue(recipe) {
  if (!recipe) return 0;
  let total = 0;
  for (const p of recipe.passives ?? []) {
    if (MITIGATION_PASSIVE_IDS.has(p.id) && p.amount > 0) total += p.amount;
  }
  return total;
}

function recipeSustainValue(recipe) {
  if (!recipe) return 0;
  let total = 0;
  for (const p of recipe.passives ?? []) {
    if (SUSTAIN_PASSIVE_IDS.has(p.id) && p.amount > 0) total += p.amount;
    if (p.id === "resource" && p.resource === "hp" && p.amount > 0) total += p.amount;
    if (p.id === "recovery" && p.resource === "hp" && p.amount > 0) total += p.amount;
  }
  for (const th of recipe.then ?? []) {
    if (th.id === "recover" && th.resource === "hp" && th.amount > 0) total += th.amount;
  }
  return total;
}

export function scaleWornRecipe(recipe, { mitigation = 1, sustain = 1 } = {}) {
  if (!recipe || (mitigation >= 1 && sustain >= 1)) return recipe;
  const cut = (n, s) => (s < 1 && n > 0 ? Math.max(1, Math.round(n * s)) : n);
  return {
    ...recipe,
    passives: (recipe.passives ?? []).map(p => {
      if (MITIGATION_PASSIVE_IDS.has(p.id)) return { ...p, amount: cut(p.amount, mitigation) };
      if (SUSTAIN_PASSIVE_IDS.has(p.id)) return { ...p, amount: cut(p.amount, sustain) };
      if (p.id === "resource" && p.resource === "hp") return { ...p, amount: cut(p.amount, sustain) };
      if (p.id === "recovery" && p.resource === "hp") return { ...p, amount: cut(p.amount, sustain) };
      return p;
    }),
    then: (recipe.then ?? []).map(th => (th.id === "recover" && th.resource === "hp" ? { ...th, amount: cut(th.amount, sustain) } : th))
  };
}

// o degrau 5 só sai com mítico no tier 4
const STEPS = Object.freeze({
  1: { normal: 0, great: 0, rare: 1, masterwork: 1, mythic: 2 },
  2: { normal: 0, great: 1, rare: 1, masterwork: 2, mythic: 3 },
  3: { normal: 0, great: 1, rare: 2, masterwork: 3, mythic: 4 },
  4: { normal: 1, great: 2, rare: 3, masterwork: 4, mythic: 5 }
});
export const RANKS = Object.freeze(Object.keys(GRADES).filter(g => g !== "fail"));

const STATUS_OF = Object.freeze({
  physical: "weak",
  air: "dazed",
  bolt: "dazed",
  dark: "shaken",
  earth: "slow",
  fire: "enraged",
  ice: "slow",
  light: "dazed",
  poison: "poisoned"
});
const ATTRIBUTE_OF = Object.freeze({
  beast: "dex",
  construct: "mig",
  demon: "wlp",
  elemental: "ins",
  humanoid: "ins",
  monster: "mig",
  plant: "mig",
  undead: "wlp"
});
const shielded = (element, count) => {
  const order = ["slow", "dazed", "weak", "shaken", "enraged", "poisoned"];
  const from = order.indexOf(STATUS_OF[element]);
  return Array.from({ length: count }, (_, i) => ({ id: "immunity", status: order[(from + i) % order.length] }));
};

const WEAPON = ["weapon", "customWeapon", "basic"];
const GUARD = ["armor", "shield"];
const CHARM = ["accessory"];
const WORN = [...GUARD, ...CHARM];

const own = (stat, amount) => ({ id: `own${stat}`, amount });
const stat = (id, scope, amount) => ({ id, scope, amount });
const pool = (resource, amount) => ({ id: "resource", resource, amount });
const cause = { id: "cause", local: "item" };
const crit = { id: "crit", local: "item" };
const gain = (resource, amount) => ({ id: "recover", resource, amount });
const extra = amount => ({ id: "extra", amount });

// atalhos declarativos para QUALITY_BLOCKS
const ail = (ailment, on, extraOpts = {}) => ({ id: "applyAilment", ailment, on, who: "initial", local: "item", ...extraOpts });
const boon = (ailment, on, extraOpts = {}) => ({ id: "applyAilment", ailment, on, who: "self", local: "any", ...extraOpts });
const st = (status, on, who = "initial", local = "item", extraOpts = {}) => ({ id: "applyStatus", status, on, who, local, ...extraOpts });
const strip = (b, on, extraOpts = {}) => ({ id: "stripBoon", boon: b, on, who: "initial", local: "item", ...extraOpts });
const cleanse = (on, status = "", who = "self", local = "any") => ({ id: "selfCleanse", on, status, who, local });
const prc = (on, what = "resistances", extraOpts = {}) => ({ id: "condPierce", what, on, local: "item", ...extraOpts });
const rec = (resource, amount, on, extraOpts = {}) => ({ id: "condRecover", resource, amount, on, local: "item", ...extraOpts });
const drn = (resource, amount, on, extraOpts = {}) => ({ id: "condDrain", resource, amount, on, local: "item", ...extraOpts });
const chk = (amount, on, attribute = "") => ({ id: "condCheckBonus", amount, on, attribute });

// make(valor do degrau, { element, species }, degrau)
// suits: recomendada pra esse núcleo, needs: quando aparece, uniquePerItem: no máximo 1 por item
const LIST = {
  // =========================================================================
  // QUALIDADES OFENSIVAS E DE ARMA (16)
  // =========================================================================
  edge: {
    types: WEAPON,
    icon: "fa-solid fa-khanda",
    img: "compendium/technospheres/hoplospheres/sharpening.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const dmg = [1, 1, 2, 2, 3, 4][s];
      const riders = [
        [],
        [ail("bleeding_1", "crit")],
        [ail("bleeding_2", "crit")],
        [ail("bleeding_1", "strike")],
        [ail("bleeding_2", "strike")],
        [ail("bleeding_3", "strike"), prc("crit")]
      ][s];
      return { passives: [own("Damage", dmg), ...riders] };
    },
    suits: ({ element, species }) => element === "physical" || species === "monster"
  },
  imbue: {
    types: WEAPON,
    icon: "fa-solid fa-wand-sparkles",
    img: ({ element }) => `affinities/icons/${element}.png`,
    ladder: [0, 1, 2, 3, 4, 5],
    needs: ({ element }) => element !== "physical",
    make: (s, { element }) => ({
      passives: [
        { id: "ownType", element },
        ...(s >= 3 ? [own("Damage", s === 5 ? 2 : 1)] : []),
        ail(`${element}_${s}`, "strike"),
        ...(s === 4 ? [{ id: "critExtra", amount: 2, local: "item" }] : []),
        ...(s === 5 ? [{ id: "critExtra", amount: 3, local: "item" }, prc("crit")] : [])
      ]
    }),
    suits: ({ species }) => species === "elemental"
  },
  precise: {
    types: WEAPON,
    icon: "fa-solid fa-bullseye",
    img: "statuses/AccuracyUp.webp",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const acc = s >= 4 ? 2 : 1;
      const dmg = [0, 0, 1, 1, 1, 2][s];
      const riders = [
        [],
        [ail("marked_1", "crit")],
        [ail("marked_1", "strike")],
        [{ id: "vsStatusDamage", amount: 2, status: "guard", scope: "attack", local: "item" }, ail("marked_2", "strike")],
        [{ id: "vsStatusDamage", amount: 2, status: "guard", scope: "attack", local: "item" }, ail("marked_3", "strike")],
        [{ id: "vsStatusDamage", amount: 2, status: "guard", scope: "attack", local: "item" }, ail("marked_4", "strike"), strip("guard", "strike")]
      ][s];
      return { passives: [own("Accuracy", acc), ...(dmg ? [own("Damage", dmg)] : []), ...riders] };
    },
    suits: ({ species, element }) => species === "beast" || element === "air"
  },
  hunter: {
    types: WEAPON,
    icon: "fa-solid fa-paw",
    img: ({ species }) => `icons/${species}.svg`,
    ladder: [0, 1, 2, 3, 4, 5],
    make: (s, { species }) => {
      const dmg = [2, 2, 3, 4, 5, 6][s];
      const passives = [
        [],
        [ail("marked_1", "strike", { species })],
        [ail("marked_1", "strike", { species }), stat("guard", species, 2)],
        [ail("marked_2", "strike", { species }), stat("guard", species, 3)],
        [prc("species", "resistances", { species }), ail("marked_2", "strike", { species }), stat("guard", species, 4)],
        [prc("species", "resistances", { species }), ail("marked_3", "strike", { species }), strip("guard", "strike", { species }), stat("guard", species, 5)]
      ][s];
      return { passives, when: cause, if: [{ id: "species", species }], then: [extra(dmg)], who: "target" };
    },
    suits: ({ species }) => species === "beast" || species === "humanoid"
  },
  vampire: {
    types: WEAPON,
    icon: "fa-solid fa-droplet",
    img: "compendium/classes/entropist/spells/drain_vigor.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const hp = [2, 3, 4, 5, 6, 7][s];
      const passives = [
        [],
        [rec("hp", 2, "selfCrisis")],
        [rec("hp", 2, "selfCrisis"), ail("bleeding_1", "crit")],
        [rec("hp", 3, "selfCrisis"), { id: "recovery", amount: 2, resource: "hp", side: "incoming" }, ail("bleeding_2", "crit")],
        [rec("hp", 4, "selfCrisis"), { id: "recovery", amount: 2, resource: "hp", side: "incoming" }, { id: "condLeech", on: "crit", local: "item" }, ail("bleeding_2", "crit")],
        [rec("hp", 5, "selfCrisis"), { id: "recovery", amount: 3, resource: "hp", side: "incoming" }, { id: "condLeech", on: "crit", local: "item" }, ail("bleeding_3", "strike")]
      ][s];
      return { passives, when: cause, then: [gain("hp", hp)] };
    },
    suits: ({ element, species }) => element === "dark" || species === "undead"
  },
  siphon: {
    types: WEAPON,
    icon: "fa-solid fa-brain",
    img: "compendium/classes/entropist/spells/drain_spirit.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const mp = [2, 2, 3, 4, 5, 6][s];
      const passives = [
        [],
        [pool("mp", 5)],
        [pool("mp", 5), ail("drained_1", "crit")],
        [pool("mp", 8), drn("mp", 2, "hit"), ail("drained_1", "crit")],
        [pool("mp", 10), drn("mp", 3, "hit"), ail("drained_1", "strike")],
        [pool("mp", 12), drn("mp", 4, "hit"), ail("drained_2", "strike"), strip("aura", "crit")]
      ][s];
      return { passives, when: cause, then: [gain("mp", mp)] };
    },
    suits: ({ species }) => species === "demon" || species === "undead"
  },
  pierce: {
    types: WEAPON,
    icon: "fa-solid fa-location-arrow",
    img: "compendium/technospheres/hoplospheres/piercing.png",
    ladder: [0, 1, 2, 3, 4, 5],
    // limitado a Resistências (+ Imunidades só em Crítico Mítico); jamais ignora Absorção
    make: s => {
      const dmg = [0, 0, 1, 1, 2, 3][s];
      const riders = [
        [],
        [ail("sundered_1", "crit")],
        [ail("sundered_1", "strike")],
        [ail("sundered_2", "strike"), strip("barrier", "crit")],
        [ail("sundered_2", "strike"), strip("barrier", "strike")],
        [ail("sundered_3", "strike"), strip("barrier", "strike"), prc("crit", "immunities")]
      ][s];
      return { passives: [{ id: "pierce", what: "resistances", local: "item" }, ...(dmg ? [own("Damage", dmg)] : []), ...riders] };
    },
    suits: ({ species, element }) => species === "construct" || element === "bolt"
  },
  affliction: {
    types: WEAPON,
    icon: "fa-solid fa-biohazard",
    img: ({ element }) => `statuses/${statusArt(element)}.webp`,
    ladder: [0, 1, 2, 3, 4, 5],
    make: (s, { element }) => {
      const S = STATUS_OF[element];
      // bônus contra alvo já afligido vêm ANTES de applyStatus para só ativarem em combo
      const passives = [
        [st(S, "crit")],
        [{ id: "vsStatusDamage", amount: 2, status: S, scope: "attack", local: "item" }, st(S, "crit")],
        [{ id: "vsStatusDamage", amount: 2, status: S, scope: "attack", local: "item" }, st(S, "evenOrCrit")],
        [{ id: "vsStatusDamage", amount: 2, status: S, scope: "attack", local: "item" }, st(S, "strike")],
        [{ id: "vsStatusDamage", amount: 3, status: S, scope: "attack", local: "item" }, drn("mp", 3, "status", { status: S }), st(S, "strike")],
        [{ id: "vsStatusDamage", amount: 4, status: S, scope: "attack", local: "item" }, prc("status", "resistances", { status: S }), drn("mp", 5, "status", { status: S }), st(S, "strike")]
      ][s];
      return { passives };
    },
    suits: ({ element, species }) => element === "poison" || element === "ice" || species === "plant"
  },
  execution: {
    types: WEAPON,
    icon: "fa-solid fa-star",
    img: "compendium/technospheres/hoplospheres/reaping.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const dmg = [2, 3, 4, 4, 5, 6][s];
      const passives = [
        [],
        [st("shaken", "crit")],
        [st("shaken", "crit"), prc("crit")],
        [st("shaken", "crit"), prc("crit"), st("guard", "crit", "self")],
        [st("shaken", "crit"), st("weak", "crit"), prc("crit"), st("guard", "crit", "self")],
        [st("shaken", "crit"), st("weak", "crit"), prc("crit", "immunities"), strip("guard", "crit"), strip("barrier", "crit"), st("guard", "crit", "self")]
      ][s];
      return { passives, when: crit, then: [extra(dmg)], who: "target" };
    },
    suits: ({ element, species }) => element === "light" || species === "humanoid"
  },
  predator: {
    types: WEAPON,
    icon: "fa-solid fa-heart-crack",
    img: "compendium/technospheres/hoplospheres/predator.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const dmg = [2, 2, 3, 4, 5, 6][s];
      const passives = [
        [],
        [rec("hp", 2, "foeCrisis")],
        [rec("hp", 3, "foeCrisis"), ail("bleeding_1", "strike", { status: "crisis" })],
        [rec("hp", 4, "foeCrisis"), ail("bleeding_2", "strike", { status: "crisis" })],
        [prc("crisis"), rec("hp", 5, "foeCrisis"), ail("bleeding_2", "strike", { status: "crisis" })],
        [prc("crisis"), { id: "condLeech", on: "foeCrisis", local: "item" }, ail("bleeding_3", "strike", { status: "crisis" }), strip("guard", "strike", { status: "crisis" })]
      ][s];
      return { passives, when: cause, if: [{ id: "foe", state: "crisis" }], then: [extra(dmg)], who: "target" };
    },
    suits: ({ species }) => species === "beast" || species === "demon"
  },
  // entra antes da vulnerabilidade dobrar (+4 vira +8 em fraqueza)
  breach: {
    types: WEAPON,
    icon: "fa-solid fa-chain-broken",
    img: "compendium/technospheres/hoplospheres/disrupting.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const dmg = [1, 1, 2, 2, 3, 4][s];
      const passives = [
        [],
        [rec("mp", 3, "weakness")],
        [rec("mp", 4, "weakness"), ail("sundered_1", "weakness")],
        [rec("mp", 5, "weakness"), ail("sundered_1", "weakness"), st("dazed", "weakness")],
        [rec("mp", 6, "weakness"), ail("sundered_2", "weakness"), st("dazed", "weakness"), strip("guard", "weakness"), strip("barrier", "weakness")],
        [rec("mp", 8, "weakness"), ail("sundered_3", "weakness"), st("dazed", "weakness"), st("slow", "weakness"), strip("guard", "weakness"), strip("barrier", "weakness"), strip("aura", "weakness")]
      ][s];
      return { passives, when: cause, if: [{ id: "weakness" }], then: [extra(dmg)], who: "target" };
    },
    suits: ({ species, element }) => species === "elemental" || element === "earth"
  },
  frenzy: {
    types: WEAPON,
    icon: "fa-solid fa-fire-flame-curved",
    img: "compendium/technospheres/hoplospheres/brave.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const steps = [
        { passives: [own("Damage", 2)] },
        { passives: [own("Damage", 2), stat("defense", "init", 2)] },
        { passives: [own("Damage", 3), own("Accuracy", 1), stat("defense", "init", 2)] },
        { passives: [own("Damage", 4), own("Accuracy", 1), stat("defense", "init", 3), { id: "pierce", what: "resistances", local: "item" }] },
        { passives: [own("Damage", 5), own("Accuracy", 1), stat("defense", "init", 4), { id: "pierce", what: "resistances", local: "item" }, { id: "critical", amount: 5 }] },
        { passives: [own("Damage", 6), own("Accuracy", 2), stat("defense", "init", 4), { id: "pierce", what: "resistances", local: "item" }, { id: "critical", amount: 5 }], when: cause, then: [gain("hp", 4)] }
      ];
      return { ...steps[s], crisis: "active" };
    },
    suits: ({ element, species }) => element === "fire" || species === "demon"
  },
  destiny: {
    types: WEAPON,
    icon: "fa-solid fa-dice",
    img: "compendium/technospheres/hoplospheres/quick.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const passives = [
        [{ id: "critical", amount: 5 }],
        [{ id: "critical", amount: 5 }, stat("defense", "init", 2)],
        [{ id: "critical", amount: 5 }, stat("defense", "init", 2), { id: "evenDamage", amount: 2, local: "item" }],
        [{ id: "critical", amount: 4 }, stat("defense", "init", 2), { id: "evenDamage", amount: 2, local: "item" }],
        [{ id: "critical", amount: 4 }, stat("defense", "init", 3), stat("accuracy", "openCheck", 1), { id: "evenDamage", amount: 2, local: "item" }, st("aura", "crit", "self")],
        [{ id: "critical", amount: 4 }, stat("defense", "init", 4), stat("accuracy", "openCheck", 2), { id: "evenDamage", amount: 3, local: "item" }, st("aura", "crit", "self"), st("barrier", "crit", "self"), cleanse("crit", "", "self", "item")]
      ][s];
      return { passives };
    },
    suits: ({ element }) => element === "air" || element === "light"
  },
  magical: {
    types: ["weapon", "customWeapon"],
    icon: "fa-solid fa-hat-wizard",
    img: "statuses/Magic.webp",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const dmg = [0, 0, 1, 1, 2, 3][s];
      const riders = [
        [],
        [ail("arcaneMark_1", "strike")],
        [ail("arcaneMark_1", "strike"), strip("aura", "crit")],
        [ail("arcaneMark_2", "strike"), strip("aura", "crit")],
        [ail("arcaneMark_2", "strike"), strip("aura", "strike")],
        [ail("arcaneMark_3", "strike"), strip("aura", "strike"), prc("crit")]
      ][s];
      return { passives: [{ id: "ownDefense", defense: "mdef" }, ...(dmg ? [own("Damage", dmg)] : []), ...riders] };
    },
    suits: ({ element, species }) => species === "elemental" || element === "light" || element === "dark"
  },
  manaBurn: {
    types: WEAPON,
    icon: "fa-solid fa-bolt-lightning",
    img: "compendium/classes/entropist/spells/drain_spirit.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const mp = [2, 3, 4, 5, 6, 8][s];
      const passives = [
        [],
        [ail("drained_1", "crit")],
        [ail("drained_1", "strike")],
        [ail("drained_2", "strike")],
        [ail("drained_2", "strike"), strip("aura", "strike")],
        [ail("drained_3", "strike"), strip("aura", "strike"), st("dazed", "crit")]
      ][s];
      return { passives, when: cause, then: [{ id: "lose", resource: "mp", amount: mp }], who: "target" };
    },
    suits: ({ element, species }) => element === "dark" || species === "demon"
  },
  titanSlayer: {
    types: WEAPON,
    icon: "fa-solid fa-crown",
    img: "compendium/technospheres/hoplospheres/gladiator.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const dmg = [2, 2, 3, 4, 5, 6][s];
      const riders = [
        [],
        [ail("sundered_1", "strike", { rank: "boss" })],
        [ail("sundered_1", "strike", { rank: "boss" }), rec("hp", 3, "boss")],
        [ail("sundered_2", "strike", { rank: "boss" }), rec("hp", 4, "boss")],
        [prc("boss"), ail("sundered_2", "strike", { rank: "boss" }), rec("hp", 5, "boss")],
        [prc("boss"), ail("sundered_3", "strike", { rank: "boss" }), strip("guard", "strike", { rank: "boss" }), rec("hp", 6, "boss")]
      ][s];
      return { passives: [{ id: "titanSlayer", amount: dmg, local: "item" }, ...riders] };
    },
    suits: ({ species }) => species === "monster" || species === "demon"
  },

  // =========================================================================
  // QUALIDADES ARCANAS / ELEMENTAIS DE DANO (4)
  // =========================================================================
  spellAfflict: {
    types: WEAPON,
    icon: "fa-solid fa-book-skull",
    img: ({ element }) => `statuses/${statusArt(element)}.webp`,
    ladder: [0, 1, 2, 3, 4, 5],
    make: (s, { element }) => {
      const S = STATUS_OF[element];
      const base = s >= 3 ? 2 : 1;
      const riders = [
        [st(S, "spellCrit", "initial", "any")],
        [st(S, "spellEvenOrCrit", "initial", "any")],
        [{ id: "vsStatusDamage", amount: 2, status: S, scope: "spell", local: "any" }, st(S, "spellEvenOrCrit", "initial", "any")],
        [{ id: "vsStatusDamage", amount: 2, status: S, scope: "spell", local: "any" }, st(S, "spell", "initial", "any")],
        [{ id: "vsStatusDamage", amount: 2, status: S, scope: "spell", local: "any" }, rec("mp", 3, "spellStatus", { local: "any", status: S }), st(S, "spell", "initial", "any")],
        [{ id: "vsStatusDamage", amount: 3, status: S, scope: "spell", local: "any" }, prc("spellStatus", "resistances", { local: "any", status: S }), rec("mp", 4, "spellStatus", { local: "any", status: S }), st(S, "spell", "initial", "any")]
      ][s];
      return { passives: [stat("damage", "spell", base), ...riders] };
    },
    suits: ({ element, species }) => element === "poison" || element === "dark" || species === "undead"
  },
  // restrito a Armas e Acessórios (impede acúmulo 4x em Armadura/Escudo)
  spellPower: {
    types: [...WEAPON, ...CHARM],
    icon: "fa-solid fa-wand-sparkles",
    img: "statuses/SpellUp.webp",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const dmg = [1, 1, 2, 2, 3, 4][s];
      const riders = [
        [],
        [ail("arcaneMark_1", "spellSingle", { local: "any" })],
        [ail("arcaneMark_1", "spellSingle", { local: "any" })],
        [ail("arcaneMark_2", "spell", { local: "any" })],
        [ail("arcaneMark_2", "spell", { local: "any" }), prc("spellSingle", "resistances", { local: "any" })],
        [ail("arcaneMark_3", "spell", { local: "any" }), prc("spellSingle", "resistances", { local: "any" }), strip("aura", "spellCrit", { local: "any" }), rec("mp", 5, "spellCrit", { local: "any" })]
      ][s];
      return { passives: [stat("damage", "spell", dmg), ...riders] };
    },
    suits: ({ species, element }) => species === "elemental" || element === "fire" || element === "bolt"
  },
  channel: {
    types: CHARM,
    icon: "fa-solid fa-hat-wizard",
    img: ({ element }) => `affinities/icons/${element}.png`,
    ladder: [0, 1, 2, 3, 4, 5],
    needs: ({ element }) => element !== "physical",
    make: (s, { element }) => {
      const dmg = [1, 1, 2, 2, 3, 4][s];
      const riders = [
        [],
        [stat("guard", element, 2)],
        [stat("guard", element, 2), ail(`${element}_0`, "element", { local: "any", element })],
        [stat("guard", element, 3), ail(`${element}_1`, "element", { local: "any", element })],
        [stat("guard", element, 4), ail(`${element}_2`, "element", { local: "any", element }), rec("mp", 3, "elementWeakness", { local: "any", element })],
        [stat("guard", element, 5), prc("element", "resistances", { local: "any", element }), ail(`${element}_3`, "element", { local: "any", element }), rec("mp", 5, "elementWeakness", { local: "any", element })]
      ][s];
      return { passives: [stat("damage", element, dmg), ...riders] };
    },
    suits: ({ species, element }) => species === "elemental" || element === "fire"
  },
  attunement: {
    types: CHARM,
    icon: "fa-solid fa-arrows-spin",
    img: ({ element }) => `affinities/icons/${element}.png`,
    ladder: [0, 1, 2, 3, 4, 5],
    needs: ({ element }) => element !== "physical",
    make: (s, { element }) => {
      const dmg = [0, 1, 1, 2, 2, 3][s];
      const riders = [
        [],
        [],
        [pool("mp", 5), ail(`${element}_1`, "elementWeakness", { local: "any", element })],
        [pool("mp", 8), ail(`${element}_2`, "elementWeakness", { local: "any", element }), rec("mp", 3, "elementWeakness", { local: "any", element })],
        [pool("mp", 10), prc("element", "resistances", { local: "any", element }), ail(`${element}_3`, "elementWeakness", { local: "any", element }), rec("mp", 4, "elementWeakness", { local: "any", element })],
        [pool("mp", 12), prc("element", "resistances", { local: "any", element }), ail(`${element}_4`, "elementWeakness", { local: "any", element }), strip("barrier", "elementWeakness", { local: "any", element }), strip("aura", "elementWeakness", { local: "any", element }), rec("mp", 6, "elementWeakness", { local: "any", element })]
      ][s];
      return { passives: [{ id: "convert", scope: "all", element }, ...(dmg ? [stat("damage", element, dmg)] : []), ...riders] };
    },
    suits: ({ species }) => species === "elemental"
  },

  // =========================================================================
  // QUALIDADES DEFENSIVAS DE ARMADURA, ESCUDO E ACESSÓRIO (13)
  // =========================================================================
  aegis: {
    types: WORN,
    uniquePerItem: true,
    icon: "fa-solid fa-yin-yang",
    img: ({ element }) => `affinities/icons/${element}.png`,
    ladder: [0, 1, 2, 3, 4, 5],
    needs: ({ element }) => element !== "physical",
    make: (s, { element }) => {
      const S = STATUS_OF[element];
      const passives = [
        [stat("guard", element, 3)],
        [{ id: "affinity", level: "rs", element }],
        [{ id: "affinity", level: "rs", element }, { id: "immunity", status: S }],
        [{ id: "affinity", level: "rs", element }, { id: "immunity", status: S }, boon("boon-ward", "struckElement", { element }), rec("mp", 3, "struckElement", { local: "any", element })],
        [{ id: "affinity", level: "im", element }, { id: "immunity", status: S }],
        [{ id: "affinity", level: "im", element }, { id: "immunity", status: S }, rec("hp", 6, "struckElement", { local: "any", element }), rec("mp", 5, "struckElement", { local: "any", element })]
      ][s];
      return { passives };
    },
    suits: ({ species }) => species === "elemental" || species === "demon"
  },
  ironhide: {
    types: WORN,
    icon: "fa-solid fa-hammer",
    img: "affinities/icons/physical.png",
    ladder: [0, 1, 2, 3, 4, 5],
    needs: ({ element }) => element === "physical",
    make: s => {
      const passives = [
        [stat("guard", "physical", 2)],
        [stat("guard", "physical", 3), { id: "immunity", status: "weak" }],
        [{ id: "affinity", level: "rs", element: "physical" }, { id: "immunity", status: "weak" }],
        [{ id: "affinity", level: "rs", element: "physical" }, { id: "immunity", status: "weak" }, stat("guard", "physical", 1)],
        [{ id: "affinity", level: "rs", element: "physical" }, { id: "immunity", status: "weak" }, stat("guard", "physical", 2), ail("physical_2", "struckPhysGuard", { who: "source", local: "any" })],
        [{ id: "affinity", level: "rs", element: "physical" }, { id: "immunity", status: "weak" }, stat("guard", "physical", 3), ail("physical_2", "struckPhysGuard", { who: "source", local: "any" }), ail("debuff-exposed", "struckPhysGuard", { who: "source", local: "any" }), st("weak", "foeCrit", "source", "any"), boon("boon-ward", "foeCrit")]
      ][s];
      return { passives };
    },
    suits: () => true
  },
  stoneskin: {
    types: GUARD,
    icon: "fa-solid fa-mountain",
    img: "compendium/classes/elementalist/spells/terra.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const dr = [1, 1, 2, 2, 3, 3][s];
      const riders = [
        [],
        [boon("boon-ward", "guard")],
        [boon("boon-ward", "guard")],
        [boon("boon-ward", "guard"), rec("hp", 4, "guard", { local: "any" })],
        [boon("boon-ward", "guard"), rec("hp", 5, "guard", { local: "any" })],
        [{ id: "immunity", status: "slow" }, boon("boon-ward", "guard"), st("barrier", "guard", "self", "any"), rec("hp", 6, "guard", { local: "any" })]
      ][s];
      return { passives: [stat("guard", "all", dr), ...riders] };
    },
    suits: ({ element, species }) => element === "earth" || species === "construct"
  },
  // teto rígido +1 DEF / +1 Def.M por peça (ancorado na Adamantorre 2500z do livro!)
  bulwark: {
    types: GUARD,
    icon: "fa-solid fa-shield",
    img: "statuses/Barrier.webp",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const passives = [
        [pool("hp", 3), boon("boon-bulwark-stance", "guard")],
        [stat("defense", "def", 1), boon("boon-bulwark-stance", "guard")],
        [stat("defense", "def", 1), pool("hp", 4), ail("debuff-exposed", "foeMiss", { who: "source", local: "any" })],
        [stat("defense", "def", 1), stat("defense", "mdef", 1), ail("debuff-exposed", "foeMiss", { who: "source", local: "any" })],
        [stat("defense", "def", 1), stat("defense", "mdef", 1), pool("hp", 5), ail("debuff-exposed", "foeMissAny", { who: "source", local: "any" }), rec("mp", 3, "foeMissAny", { local: "any" })],
        [stat("defense", "def", 1), stat("defense", "mdef", 1), pool("hp", 8), ail("debuff-exposed", "foeMissAny", { who: "source", local: "any" }), rec("mp", 4, "foeMissAny", { local: "any" }), boon("boon-ward", "foeMissAny")]
      ][s];
      return { passives };
    },
    suits: ({ species, element }) => species === "construct" || element === "ice"
  },
  vitality: {
    types: WORN,
    icon: "fa-solid fa-heart",
    img: "statuses/HPUp.webp",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const passives = [
        [pool("hp", 3)],
        [pool("hp", 5), rec("hp", 6, "combatEnd", { local: "any" })],
        [pool("hp", 6), { id: "recovery", amount: 2, resource: "hp", side: "incoming" }, rec("hp", 8, "combatEnd", { local: "any" })],
        [pool("hp", 8), { id: "recovery", amount: 2, resource: "hp", side: "incoming" }, { id: "immunity", status: "poisoned" }, rec("hp", 10, "combatEnd", { local: "any" })],
        [pool("hp", 10), { id: "recovery", amount: 3, resource: "hp", side: "incoming" }, { id: "immunity", status: "poisoned" }, rec("hp", 12, "combatEnd", { local: "any" })],
        [pool("hp", 12), { id: "recovery", amount: 4, resource: "hp", side: "incoming" }, { id: "immunity", status: "poisoned" }, boon("boon-ward", "combatStart"), rec("hp", 15, "combatEnd", { local: "any" })]
      ][s];
      return { passives };
    },
    suits: ({ species }) => species === "monster" || species === "plant"
  },
  thorns: {
    types: WORN,
    uniquePerItem: true,
    icon: "fa-solid fa-bolt-lightning",
    img: "compendium/rare-equipment/shields/shield-spiked.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: (s, { element }) => {
      const dmg = [2, 3, 4, 5, 6, 7][s];
      const A = AILMENT_FOR_ELEMENT[element] ?? "physical_2";
      const S = STATUS_OF[element];
      const passives = [
        [],
        [ail(A, "struckGuard", { who: "source", local: "any" })],
        [ail(A, "struck", { who: "source", local: "any" })],
        [ail(A, "struck", { who: "source", local: "any" }), ail("debuff-exposed", "struck", { who: "source", local: "any" })],
        [strip("guard", "struck", { who: "source", local: "any" }), ail(A, "struck", { who: "source", local: "any" }), ail("debuff-exposed", "struck", { who: "source", local: "any" })],
        [strip("guard", "struck", { who: "source", local: "any" }), strip("barrier", "struck", { who: "source", local: "any" }), strip("aura", "struck", { who: "source", local: "any" }), ail(A, "struck", { who: "source", local: "any" }), ail("debuff-exposed", "struck", { who: "source", local: "any" }), st(S, "struckCrisis", "source", "any")]
      ][s];
      return { passives, when: { id: "hurt" }, then: [{ id: "retaliate", amount: dmg, element }], who: "source" };
    },
    suits: ({ element, species }) => ["fire", "bolt", "poison"].includes(element) || species === "plant"
  },
  secondWind: {
    types: WORN,
    icon: "fa-solid fa-lungs",
    img: "statuses/Regen.webp",
    ladder: [0, 1, 2, 3, 4, 5],
    make: (s, { element }) => {
      const hp = [6, 8, 11, 14, 18, 22][s];
      const S = STATUS_OF[element];
      const passives = [
        [],
        [boon("boon-ward", "crisis")],
        [rec("mp", 4, "crisis", { local: "any" }), boon("boon-ward", "crisis")],
        [rec("mp", 6, "crisis", { local: "any" }), cleanse("crisis", S), boon("boon-ward", "crisis")],
        [rec("mp", 8, "crisis", { local: "any" }), cleanse("crisis"), boon("boon-ward", "crisis")],
        [rec("mp", 10, "crisis", { local: "any" }), cleanse("crisis"), boon("boon-ward", "crisis"), boon("boon-mending", "crisis"), st("aura", "crisis", "self", "any")]
      ][s];
      return { passives, when: { id: "crisis" }, then: [gain("hp", hp)] };
    },
    suits: ({ element, species }) => element === "light" || species === "beast"
  },
  // usa crisisGuard (crisis:"none" no efeito) para que o gatilho de entrada em Crise sempre dispare sem condição de corrida
  bastion: {
    types: GUARD,
    icon: "fa-solid fa-chess-rook",
    img: "compendium/technospheres/hoplospheres/steadfast.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const dr = [2, 2, 3, 3, 4, 4][s];
      const riders = [
        [],
        [st("guard", "crisis", "self", "any")],
        [st("guard", "crisis", "self", "any")],
        [st("guard", "crisis", "self", "any"), st("barrier", "crisis", "self", "any")],
        [st("guard", "crisis", "self", "any"), st("barrier", "crisis", "self", "any"), st("shaken", "struckCrisis", "source", "any")],
        [cleanse("crisis"), st("guard", "crisis", "self", "any"), st("barrier", "crisis", "self", "any"), st("aura", "crisis", "self", "any"), st("shaken", "struckCrisis", "source", "any"), ail("debuff-exposed", "struckCrisis", { who: "source", local: "any" })]
      ][s];
      return { passives: [{ id: "crisisGuard", amount: dr }, ...riders] };
    },
    suits: ({ species, element }) => species === "humanoid" || element === "dark"
  },
  resolve: {
    types: WORN,
    icon: "fa-solid fa-hand-holding-medical",
    img: ({ element }) => `statuses/immunities/${statusArt(element)}Immune.webp`,
    ladder: [0, 1, 2, 3, 4, 5],
    make: (s, { element }) => {
      const passives = [
        [...shielded(element, 1)],
        [...shielded(element, 1), stat("accuracy", "opposedCheck", 1), rec("mp", 4, "guard", { local: "any" })],
        [...shielded(element, 2), stat("accuracy", "opposedCheck", 1), rec("mp", 5, "guard", { local: "any" })],
        [...shielded(element, 3), stat("accuracy", "opposedCheck", 1), cleanse("guard"), rec("mp", 5, "guard", { local: "any" })],
        [{ id: "immunity", status: "all" }, stat("accuracy", "opposedCheck", 1), st("aura", "guard", "self", "any"), rec("mp", 6, "guard", { local: "any" })],
        [{ id: "immunity", status: "all" }, stat("accuracy", "opposedCheck", 2), pool("mp", 6), st("aura", "guard", "self", "any"), boon("boon-ward", "guard"), rec("mp", 8, "guard", { local: "any" })]
      ][s];
      return { passives };
    },
    suits: ({ species }) => species === "plant" || species === "undead"
  },
  nemesis: {
    types: WORN,
    uniquePerItem: true,
    icon: "fa-solid fa-user-shield",
    img: ({ species }) => `icons/${species}.svg`,
    ladder: [0, 1, 2, 3, 4, 5],
    make: (s, { species, element }) => {
      const dr = [2, 3, 4, 4, 5, 6][s];
      const S = STATUS_OF[element];
      const riders = [
        [],
        [ail("debuff-exposed", "struckSpecies", { who: "source", local: "any", species })],
        [ail("debuff-exposed", "struckSpecies", { who: "source", local: "any", species })],
        [ail("debuff-exposed", "struckSpecies", { who: "source", local: "any", species }), rec("mp", 3, "struckSpecies", { local: "any", species })],
        [ail("debuff-exposed", "struckSpecies", { who: "source", local: "any", species }), st(S, "struckSpecies", "source", "any", { species }), rec("mp", 4, "struckSpecies", { local: "any", species })],
        [strip("guard", "struckSpecies", { who: "source", local: "any", species }), strip("barrier", "struckSpecies", { who: "source", local: "any", species }), strip("aura", "struckSpecies", { who: "source", local: "any", species }), ail("debuff-exposed", "struckSpecies", { who: "source", local: "any", species }), st(S, "struckSpecies", "source", "any", { species }), rec("mp", 5, "struckSpecies", { local: "any", species })]
      ][s];
      return { passives: [stat("guard", species, dr), ...riders] };
    },
    suits: ({ species }) => species === "humanoid"
  },
  absorption: {
    types: WORN,
    icon: "fa-solid fa-arrows-to-circle",
    img: "compendium/classes/entropist/entropist_absorb_mp.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const mp = [2, 2, 3, 4, 4, 5][s];
      const passives = [
        [],
        [rec("mp", 2, "struckSpell", { local: "any" })],
        [rec("mp", 2, "struckSpell", { local: "any" })],
        [rec("mp", 2, "struckSpell", { local: "any" }), boon("boon-arcane-surge", "struckCrisis")],
        [rec("mp", 3, "struckSpell", { local: "any" }), boon("boon-arcane-surge", "struck")],
        [rec("mp", 3, "struckSpell", { local: "any" }), boon("boon-arcane-surge", "struck"), drn("mp", 4, "struck", { local: "any" })]
      ][s];
      return { passives, when: { id: "hurt" }, then: [gain("mp", mp)] };
    },
    suits: ({ element }) => element === "dark" || element === "bolt"
  },
  vigil: {
    types: WORN,
    icon: "fa-solid fa-flag",
    img: "statuses/Guard.webp",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const passives = [
        [],
        [stat("defense", "init", 1), boon("boon-ward", "combatStart")],
        [stat("defense", "init", 2), boon("boon-ward", "combatStart"), st("barrier", "combatStart", "self", "any")],
        [stat("defense", "init", 2), boon("boon-ward", "combatStart"), st("barrier", "combatStart", "self", "any"), rec("mp", 4, "combatStart", { local: "any" })],
        [stat("defense", "init", 3), boon("boon-ward", "combatStart"), st("barrier", "combatStart", "self", "any"), st("aura", "combatStart", "self", "any"), rec("mp", 5, "combatStart", { local: "any" })],
        [stat("defense", "init", 4), boon("boon-ward", "combatStart"), st("barrier", "combatStart", "self", "any"), st("aura", "combatStart", "self", "any"), boon("boon-tempo", "combatStart"), rec("mp", 6, "combatStart", { local: "any" }), boon("boon-ward", "oddRound")]
      ][s];
      return { passives, when: { id: "combatStart" }, then: [{ id: "status", status: "guard" }] };
    },
    suits: ({ species, element }) => species === "construct" || element === "ice"
  },
  regrowth: {
    types: WORN,
    icon: "fa-solid fa-seedling",
    img: "compendium/technospheres/hoplospheres/medical.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const hp = [2, 2, 3, 3, 4, 5][s];
      const passives = [
        [],
        [rec("hp", 2, "crisisTurnEnd", { local: "any" })],
        [rec("hp", 2, "crisisTurnEnd", { local: "any" })],
        [rec("hp", 3, "crisisTurnEnd", { local: "any" }), cleanse("turnEnd", "poisoned")],
        [rec("hp", 3, "crisisTurnEnd", { local: "any" }), cleanse("turnEnd", "poisoned"), cleanse("turnEnd", "weak")],
        [rec("hp", 4, "crisisTurnEnd", { local: "any" }), cleanse("turnEnd", "poisoned"), cleanse("turnEnd", "weak"), boon("boon-mending", "crisisTurnEnd")]
      ][s];
      return { passives, when: { id: "turnEnd" }, then: [gain("hp", hp)] };
    },
    suits: ({ species }) => species === "plant" || species === "monster"
  },

  // =========================================================================
  // QUALIDADES DE SUPORTE, RECURSO E AMULETOS (11)
  // =========================================================================
  wellspring: {
    types: CHARM,
    icon: "fa-solid fa-hourglass-start",
    img: "statuses/MPUp.webp",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const mp = [2, 2, 3, 4, 5, 6][s];
      const passives = [
        [],
        [pool("mp", 4)],
        [pool("mp", 5)],
        [pool("mp", 6), rec("mp", 2, "crisisTurnStart", { local: "any" })],
        [pool("mp", 8), rec("mp", 2, "crisisTurnStart", { local: "any" }), st("aura", "oddRound", "self", "any")],
        [pool("mp", 10), rec("mp", 3, "crisisTurnStart", { local: "any" }), rec("mp", 6, "combatStart", { local: "any" }), st("aura", "combatStart", "self", "any"), st("aura", "oddRound", "self", "any")]
      ][s];
      return { passives, when: { id: "turnStart" }, then: [gain("mp", mp)] };
    },
    suits: ({ element, species }) => element === "ice" || species === "elemental"
  },
  thrift: {
    types: CHARM,
    icon: "fa-solid fa-scroll",
    img: "compendium/technospheres/hoplospheres/energizing.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const cut = [2, 3, 3, 4, 5, 5][s];
      const riders = [
        [],
        [],
        [rec("mp", 3, "spentMp", { local: "any" })],
        [rec("mp", 3, "spentMp", { local: "any" })],
        [rec("mp", 4, "spentMp", { local: "any" })],
        [rec("mp", 5, "spentMp", { local: "any" }), boon("boon-arcane-surge", "spentMp"), rec("mp", 8, "magicCrit", { local: "any" })]
      ][s];
      return { passives: [{ id: "thrift", amount: cut }, ...riders] };
    },
    suits: ({ element, species }) => element === "light" || species === "humanoid"
  },
  initiative: {
    types: CHARM,
    icon: "fa-solid fa-person-running",
    img: "statuses/Accelerated.webp",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const passives = [
        [stat("defense", "init", 3)],
        [stat("defense", "init", 4), boon("boon-tempo", "combatStart")],
        [stat("defense", "init", 4), stat("accuracy", "opposedCheck", 1), boon("boon-tempo", "combatStart")],
        [stat("defense", "init", 5), stat("accuracy", "opposedCheck", 1), { id: "immunity", status: "slow" }, boon("boon-tempo", "combatStart")],
        [stat("defense", "init", 5), stat("accuracy", "opposedCheck", 2), { id: "immunity", status: "slow" }, boon("boon-tempo", "combatStart"), rec("mp", 4, "opposedWin", { local: "any" })],
        [stat("defense", "init", 6), stat("accuracy", "opposedCheck", 2), { id: "immunity", status: "slow" }, boon("boon-tempo", "combatStart"), st("guard", "combatStart", "self", "any"), rec("mp", 5, "opposedWin", { local: "any" }), boon("boon-ward", "opposedWin")]
      ][s];
      return { passives };
    },
    suits: ({ element, species }) => element === "air" || element === "bolt" || species === "beast"
  },
  focus: {
    types: CHARM,
    icon: "fa-solid fa-hand-sparkles",
    img: "statuses/MagicUp.webp",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const passives = [
        [pool("mp", 4), chk(1, "magicSingle")],
        [pool("mp", 6), chk(1, "magicSingle"), rec("mp", 5, "magicCrit", { local: "any" })],
        [stat("accuracy", "magicCheck", 1), pool("mp", 6), rec("mp", 6, "magicCrit", { local: "any" })],
        [stat("accuracy", "magicCheck", 1), pool("mp", 8), { id: "immunity", status: "dazed" }, rec("mp", 8, "magicCrit", { local: "any" })],
        [stat("accuracy", "magicCheck", 1), pool("mp", 10), { id: "immunity", status: "dazed" }, chk(1, "magicCrisis"), rec("mp", 8, "magicCrit", { local: "any" }), boon("boon-arcane-surge", "magicCrit")],
        [stat("accuracy", "magicCheck", 1), pool("mp", 12), { id: "immunity", status: "dazed" }, chk(1, "magicCrisis"), chk(1, "magicBoss"), rec("mp", 10, "magicCrit", { local: "any" }), boon("boon-arcane-surge", "magicCrit"), prc("spellCrit", "resistances", { local: "any" })]
      ][s];
      return { passives };
    },
    suits: ({ species, element }) => species === "demon" || element === "dark"
  },
  talent: {
    types: CHARM,
    icon: "fa-solid fa-dice-d12",
    img: ({ species }) => `statuses/${{ dex: "DexUp", ins: "InsUp", mig: "MigUp", wlp: "WlpUp" }[ATTRIBUTE_OF[species]]}.webp`,
    ladder: [0, 1, 2, 3, 4, 5],
    make: (s, { species }) => {
      const attr = ATTRIBUTE_OF[species];
      const passives = [
        [chk(1, "openSupport")],
        [chk(1, "openSupport"), chk(1, "opposedAttr", attr)],
        [chk(1, "openSupport"), chk(2, "opposedAttr", attr), rec("mp", 5, "nonAttackCrit", { local: "any" })],
        [chk(2, "openSupport"), chk(2, "opposedAttr", attr), rec("hp", 6, "nonAttackCrit", { local: "any" }), rec("mp", 6, "nonAttackCrit", { local: "any" })],
        [{ id: "attribute", attribute: attr, way: "up" }, chk(2, "openSupport"), chk(2, "opposedAttr", attr), rec("hp", 6, "nonAttackCrit", { local: "any" }), rec("mp", 6, "nonAttackCrit", { local: "any" })],
        [{ id: "attribute", attribute: attr, way: "up" }, pool("hp", 5), pool("mp", 5), chk(2, "openSupportGroup"), chk(2, "opposedAttr", attr), rec("mp", 5, "opposedGroupWin", { local: "any" }), rec("hp", 6, "nonAttackCrit", { local: "any" }), rec("mp", 6, "nonAttackCrit", { local: "any" })]
      ][s];
      return { passives };
    },
    suits: ({ species }) => species === "humanoid" || species === "monster"
  },
  mercy: {
    types: CHARM,
    icon: "fa-solid fa-hand-holding-heart",
    img: "compendium/classes/spiritist/spells/heal.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const base = [2, 3, 3, 4, 5, 6][s];
      const riders = [
        [],
        [{ id: "condHealBonus", amount: 2, on: "foeCrisis" }],
        [{ id: "condHealBonus", amount: 3, on: "foeCrisis" }, rec("mp", 2, "healAlly", { local: "any" })],
        [{ id: "condHealBonus", amount: 4, on: "foeCrisis" }, rec("mp", 3, "healAlly", { local: "any" })],
        [{ id: "condHealBonus", amount: 5, on: "foeCrisis" }, rec("mp", 4, "healAlly", { local: "any" }), ail("boon-mending", "healAlly", { local: "any" })],
        [{ id: "condHealBonus", amount: 6, on: "foeCrisis" }, ail("boon-ward", "healAlly", { local: "any", status: "crisis" }), rec("mp", 5, "healAlly", { local: "any" }), ail("boon-mending", "healAlly", { local: "any" })]
      ][s];
      return { passives: [{ id: "recovery", amount: base, resource: "hp", side: "outgoing" }, ...riders] };
    },
    suits: ({ element, species }) => element === "light" || species === "plant"
  },
  spoils: {
    types: CHARM,
    icon: "fa-solid fa-sack-dollar",
    img: "statuses/IPUp.webp",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const hpMp = [6, 8, 10, 12, 15, 18][s];
      const ipEnd = [0, 0, 1, 1, 2, 2][s];
      const passives = [
        [],
        [pool("ip", 1)],
        [pool("ip", 1)],
        [pool("ip", 1), { id: "recovery", amount: 1, resource: "ip", side: "incoming" }],
        [pool("ip", 2), { id: "recovery", amount: 1, resource: "ip", side: "incoming" }],
        [pool("ip", 2), { id: "recovery", amount: 1, resource: "ip", side: "incoming" }, { id: "itemThrift", amount: 1, atLeast: 3 }]
      ][s];
      return {
        passives,
        when: { id: "combatEnd" },
        then: [gain("hp", hpMp), gain("mp", hpMp), ...(ipEnd ? [gain("ip", ipEnd)] : [])]
      };
    },
    suits: ({ species }) => species === "monster"
  },
  spellMercy: {
    types: [...WEAPON, ...CHARM],
    icon: "fa-solid fa-hand-holding-medical",
    img: "compendium/classes/spiritist/spells/heal.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: (s, { element }) => {
      const base = [2, 3, 4, 5, 5, 6][s];
      const S = STATUS_OF[element];
      const riders = [
        [],
        [ail("boon-ward", "healSpellCrisis", { local: "any" })],
        [ail("boon-ward", "healSpellCrisis", { local: "any" })],
        [ail("boon-mending", "healSpell", { local: "any" }), ail("boon-ward", "healSpellCrisis", { local: "any" })],
        [ail("boon-mending", "healSpell", { local: "any" }), st("aura", "healSpell", "initial", "any"), ail("boon-ward", "healSpellCrisis", { local: "any" })],
        [cleanse("healSpell", S, "initial", "any"), ail("boon-mending", "healSpell", { local: "any" }), st("aura", "healSpell", "initial", "any"), ail("boon-ward", "healSpellCrisis", { local: "any" }), rec("mp", 3, "healSpell", { local: "any" })]
      ][s];
      return { passives: [{ id: "spellHeal", amount: base }, ...riders] };
    },
    suits: ({ element, species }) => element === "light" || species === "plant"
  },
  brewmaster: {
    types: WORN,
    icon: "fa-solid fa-flask",
    img: "compendium/classes/tinkerer/tinkerer_potion_rain.png",
    ladder: [0, 1, 2, 3, 4, 5],
    make: (s, { element }) => {
      const brew = element === "fire" || element === "bolt" ? "shard" : element === "ice" || element === "dark" ? "potionMp" : "potionHp";
      const boost = [3, 4, 5, 5, 6, 7][s];
      const A = AILMENT_FOR_ELEMENT[element] ?? "physical_2";
      const r1 =
        brew === "shard"
          ? [ail(A, "shard", { local: "any" })]
          : brew === "potionHp"
            ? [boon("boon-mending", "potionHp"), rec("mp", 3, "potionHp", { local: "any" })]
            : [boon("boon-arcane-surge", "potionMp"), rec("hp", 3, "potionMp", { local: "any" })];
      const r2 =
        brew === "shard"
          ? [ail(A, "shard", { local: "any" }), ail("debuff-exposed", "shard", { local: "any" })]
          : brew === "potionHp"
            ? [boon("boon-mending", "potionHp"), boon("boon-ward", "potionHp"), rec("mp", 4, "potionHp", { local: "any" })]
            : [boon("boon-arcane-surge", "potionMp"), st("aura", "potionMp", "self", "any"), rec("hp", 4, "potionMp", { local: "any" })];
      const apex = brew === "shard" ? [prc("shard", "resistances", { local: "any" })] : [rec("ip", 1, "combatEnd", { local: "any" })];
      const riders = [
        [],
        [pool("ip", 1)],
        [pool("ip", 1), ...r1],
        [pool("ip", 1), { id: "recovery", amount: 1, resource: "ip", side: "incoming" }, ...r1],
        [pool("ip", 2), { id: "recovery", amount: 1, resource: "ip", side: "incoming" }, ...r2],
        [pool("ip", 2), { id: "recovery", amount: 1, resource: "ip", side: "incoming" }, { id: "itemThrift", amount: 1, atLeast: 3 }, ...r2, ...apex]
      ][s];
      return { passives: [{ id: "potionBoost", amount: boost, brew }, ...riders] };
    },
    suits: ({ species }) => species === "construct" || species === "humanoid"
  },
  meditation: {
    types: WORN,
    icon: "fa-solid fa-spa",
    img: "statuses/MPUp.webp",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const base = [2, 3, 4, 5, 5, 6][s];
      const riders = [
        [],
        [pool("mp", 4)],
        [pool("mp", 4), st("aura", "healedMp", "self", "any")],
        [pool("mp", 5), { id: "immunity", status: "shaken" }, st("aura", "healedMp", "self", "any")],
        [pool("mp", 6), { id: "immunity", status: "shaken" }, { id: "immunity", status: "dazed" }, st("aura", "healedMp", "self", "any"), boon("boon-arcane-surge", "healedMp")],
        [pool("mp", 8), { id: "immunity", status: "shaken" }, { id: "immunity", status: "dazed" }, st("aura", "healedMp", "self", "any"), boon("boon-arcane-surge", "healedMp"), boon("boon-ward", "healedMp")]
      ][s];
      return { passives: [{ id: "recovery", amount: base, resource: "mp", side: "incoming" }, ...riders] };
    },
    suits: ({ element, species }) => element === "ice" || element === "light" || species === "elemental"
  },
  vitalSurge: {
    types: WORN,
    icon: "fa-solid fa-heart-circle-plus",
    img: "statuses/HPUp.webp",
    ladder: [0, 1, 2, 3, 4, 5],
    make: s => {
      const base = [2, 3, 4, 5, 5, 6][s];
      const riders = [
        [],
        [boon("boon-ward", "healedHp")],
        [boon("boon-ward", "healedHp"), st("barrier", "healedHpCrisis", "self", "any")],
        [boon("boon-ward", "healedHp"), st("barrier", "healedHp", "self", "any")],
        [pool("hp", 5), boon("boon-ward", "healedHp"), st("barrier", "healedHp", "self", "any"), cleanse("healedHp", "poisoned"), cleanse("healedHp", "weak")],
        [pool("hp", 6), boon("boon-ward", "healedHp"), st("barrier", "healedHp", "self", "any"), cleanse("healedHp", "poisoned"), cleanse("healedHp", "weak"), cleanse("healedHp", "slow"), boon("boon-bulwark-stance", "healedHpCrisis")]
      ][s];
      return { passives: [{ id: "recovery", amount: base, resource: "hp", side: "incoming" }, ...riders] };
    },
    suits: ({ element, species }) => element === "earth" || species === "plant"
  }
};
const STATUS_ART = { slow: "Slow", dazed: "Dazed", weak: "Weak", shaken: "Shaken", enraged: "Enraged", poisoned: "Poisoned" };
const statusArt = element => STATUS_ART[STATUS_OF[element]];

const RECIPE_PREFIX = "recipe:";
const RECIPE_SCALE = Object.freeze({ normal: 0.75, great: 1, rare: 1.1, masterwork: 1.25, mythic: 1.5 });

// qualidade do catálogo ou receita do mundo
function entryOf(id) {
  if (id in LIST) return LIST[id];
  if (!id?.startsWith(RECIPE_PREFIX)) return null;
  const recipe = (game.settings.get(MODULE_ID, SETTINGS.RECIPES) ?? []).find(r => r.id === id.slice(RECIPE_PREFIX.length));
  return recipe ? { recipe: normalizeRecipe({ ...recipe, duration: "none" }) } : null;
}
export const qualityIds = () => [
  ...Object.keys(LIST),
  ...(game.settings.get(MODULE_ID, SETTINGS.RECIPES) ?? []).map(r => RECIPE_PREFIX + r.id)
];
export const hasQuality = id => !!entryOf(id);
export const isUniqueQuality = id => !!entryOf(id)?.uniquePerItem;

export const fits = (id, item, core) => {
  const entry = entryOf(id);
  if (!entry) return false;
  if (entry.recipe) return fitsItem(entry.recipe, item);
  return entry.types.includes(item.type) && (entry.needs?.(core) ?? true);
};
export const stepFor = (core, grade, ceiling = Infinity) => {
  const step = STEPS[core.tier][grade];
  const top = STEP_ZENIT.findLastIndex(z => z <= ceiling);
  return top < 0 ? -1 : Math.min(step, top);
};

const nameOf = (id, entry, { element, species }) => {
  if (entry.recipe) return entry.recipe.name;
  const data = { element: elementText(element), species: speciesText(species), status: statusText(STATUS_OF[element]) };
  return t(`FUF.Rules.Quality.${id}.name`, data);
};

// holder: dono do item; damageScale (1, 0.4, 0.2) e wornScales (1, 0.5, 0.25) aplicam retorno decrescente
export function qualityRecipe(id, core, step, grade, holder = null, damageScale = 1, wornScales = null) {
  const entry = entryOf(id);
  if (!entry) return null;
  const ctx = { element: core.element, species: core.species };
  const name = nameOf(id, entry, ctx);
  if (entry.recipe) return scaleDamageRecipe(scaleRecipe(entry.recipe, RECIPE_SCALE[grade]), damageScale);
  const img = art(typeof entry.img === "function" ? entry.img(ctx) : entry.img);
  const recipe = { ...newRecipe(), name, img, ...entry.make(entry.ladder[step], ctx, step) };
  const base = holder?.type === "npc" ? withoutIP(recipe) : recipe;
  const afterDmg = scaleDamageRecipe(base, damageScale);
  return wornScales ? scaleWornRecipe(afterDmg, wornScales) : afterDmg;
}

// classifica os engastes de dano do maior para o menor e retorna [scale0, scale1, scale2] (100% -> 40% -> 20%)
export function computeDamageScales(sockets, holder = null) {
  const scales = sockets.map(() => 1);
  const ranked = [];
  sockets.forEach((s, index) => {
    if (!s?.qualityId || !s?.core) return;
    const raw = recipeDamageValue(qualityRecipe(s.qualityId, s.core, s.step ?? 0, s.grade ?? "great", holder, 1));
    if (raw > 0) ranked.push({ index, raw });
  });
  ranked.sort((a, b) => b.raw - a.raw || a.index - b.index);
  ranked.forEach((entry, rank) => {
    scales[entry.index] = DAMAGE_SCALES[rank] ?? DAMAGE_SCALES.at(-1);
  });
  return scales;
}

// classifica engastes defensivos de mitigação e sustentação na mesma peça (100% -> 50% -> 25%)
export function computeWornScales(sockets, holder = null) {
  const out = sockets.map(() => ({ mitigation: 1, sustain: 1 }));
  const mit = [];
  const sus = [];
  sockets.forEach((s, index) => {
    if (!s?.qualityId || !s?.core) return;
    const rec = qualityRecipe(s.qualityId, s.core, s.step ?? 0, s.grade ?? "great", holder, 1);
    const m = recipeMitigationValue(rec);
    const su = recipeSustainValue(rec);
    if (m > 0) mit.push({ index, val: m });
    if (su > 0) sus.push({ index, val: su });
  });
  mit.sort((a, b) => b.val - a.val || a.index - b.index);
  mit.forEach((e, r) => (out[e.index].mitigation = GUARD_SCALES[r] ?? GUARD_SCALES.at(-1)));
  sus.sort((a, b) => b.val - a.val || a.index - b.index);
  sus.forEach((e, r) => (out[e.index].sustain = GUARD_SCALES[r] ?? GUARD_SCALES.at(-1)));
  return out;
}

// later: teto de cada grau que o nível ainda não liberou
export function qualityOffer(id, core, ceiling, holder, later = {}, damageScale = 1, wornScales = null) {
  const entry = entryOf(id);
  const steps = Object.fromEntries(RANKS.map(g => [g, stepFor(core, g, later[g] ?? ceiling)]));
  const at = grade => qualityRecipe(id, core, Math.max(0, steps[grade]), grade, holder, damageScale, wornScales);
  const first = at("great");
  const rawGreat = qualityRecipe(id, core, Math.max(0, steps.great), "great", holder, 1);
  const wornCut = wornScales && ((wornScales.mitigation < 1 && recipeMitigationValue(rawGreat) > 0) || (wornScales.sustain < 1 && recipeSustainValue(rawGreat) > 0));
  return {
    id,
    name: nameOf(id, entry, core),
    icon: entry.icon ?? "fa-solid fa-feather-pointed",
    summary: entry.recipe
      ? describeRecipe(first)
      : t(`FUF.Rules.Quality.${id}.text`, {
          element: elementText(core.element),
          species: speciesText(core.species),
          status: statusText(STATUS_OF[core.element])
        }),
    trigger: !!first.when,
    ranks: Object.fromEntries(RANKS.map(g => [g, entry.spoken ? describeRecipe(at(g)) : briefRecipe(at(g))])),
    zenit: Object.fromEntries(RANKS.map(g => [g, STEP_ZENIT[Math.max(0, steps[g])]])),
    recommended: !!entry.suits?.(core),
    blocked: steps.normal < 0,
    diminished: (damageScale < 1 && recipeDamageValue(rawGreat) > 0) || !!wornCut,
    damageScale,
    wornScales,
    when: triggerText(first)
  };
}

export const qualityEffects = (id, core, step, grade, itemType, flag, holder, damageScale = 1, wornScales = null) =>
  compileEffects(qualityRecipe(id, core, step, grade, holder, damageScale, wornScales), {
    itemType,
    flag: {
      kind: "quality",
      id,
      ...(damageScale < 1 && { damageScale }),
      ...(wornScales && (wornScales.mitigation < 1 || wornScales.sustain < 1) && { wornScales }),
      ...flag
    }
  });
