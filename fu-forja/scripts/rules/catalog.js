// Cada qualidade tem seis degraus (500z a 2500z). Tier do núcleo + grau escolhem o degrau.
import { MODULE_ID, SETTINGS, GRADES } from "../constants.js";
import { t } from "../util.js";
import { art } from "./native.js";
import { elementText, speciesText, statusText, withoutIP } from "./blocks.js";
import { newRecipe, normalizeRecipe, briefRecipe, triggerText, describeRecipe, compileEffects, scaleRecipe, fitsItem } from "./recipes.js";

export const STEP_ZENIT = Object.freeze([500, 700, 1000, 1500, 2000, 2500]);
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

// make(valor do degrau, { element, species }, degrau)
// suits: recomendada pra esse núcleo, needs: quando aparece
const LIST = {
  edge: {
    types: WEAPON,
    icon: "fa-solid fa-khanda",
    img: "compendium/technospheres/hoplospheres/sharpening.png",
    ladder: [2, 3, 4, 5, 6, 8],
    make: n => ({ passives: [own("Damage", n)] }),
    suits: ({ element, species }) => element === "physical" || species === "monster"
  },
  imbue: {
    types: WEAPON,
    icon: "fa-solid fa-wand-sparkles",
    img: ({ element }) => `affinities/icons/${element}.png`,
    ladder: [0, 1, 2, 3, 5, 7],
    needs: ({ element }) => element !== "physical",
    make: (n, { element }) => ({ passives: [{ id: "ownType", element }, ...(n ? [own("Damage", n)] : [])] }),
    suits: ({ species }) => species === "elemental"
  },
  precise: {
    types: WEAPON,
    icon: "fa-solid fa-bullseye",
    img: "statuses/AccuracyUp.webp",
    ladder: [
      [1, 0],
      [1, 1],
      [1, 3],
      [2, 1],
      [2, 3],
      [3, 3]
    ],
    make: ([hit, damage]) => ({ passives: [own("Accuracy", hit), ...(damage ? [own("Damage", damage)] : [])] }),
    suits: ({ species, element }) => species === "beast" || element === "air"
  },
  hunter: {
    types: WEAPON,
    icon: "fa-solid fa-paw",
    img: ({ species }) => `icons/${species}.svg`,
    ladder: [5, 6, 8, 10, 12, 15],
    make: (n, { species }) => ({ when: cause, if: [{ id: "species", species }], then: [extra(n)], who: "target" }),
    suits: ({ species }) => species === "beast" || species === "humanoid"
  },
  vampire: {
    types: WEAPON,
    icon: "fa-solid fa-droplet",
    img: "compendium/classes/entropist/spells/drain_vigor.png",
    ladder: [3, 5, 7, 10, 12, 15],
    make: n => ({ when: cause, then: [gain("hp", n)] }),
    suits: ({ element, species }) => element === "dark" || species === "undead"
  },
  siphon: {
    types: WEAPON,
    icon: "fa-solid fa-brain",
    img: "compendium/classes/entropist/spells/drain_spirit.png",
    ladder: [2, 3, 4, 5, 7, 10],
    make: n => ({ when: cause, then: [gain("mp", n)] }),
    suits: ({ species }) => species === "demon" || species === "undead"
  },
  pierce: {
    types: WEAPON,
    icon: "fa-solid fa-location-arrow",
    img: "compendium/technospheres/hoplospheres/piercing.png",
    ladder: [0, 1, 3, 0, 3, 5],
    make: (n, ctx, step) => ({
      passives: [{ id: "pierce", what: step < 3 ? "resistances" : "immunities", local: "item" }, ...(n ? [own("Damage", n)] : [])]
    }),
    suits: ({ species, element }) => species === "construct" || element === "bolt"
  },
  affliction: {
    types: WEAPON,
    icon: "fa-solid fa-biohazard",
    img: ({ element }) => `statuses/${statusArt(element)}.webp`,
    ladder: [0, 3, 6, 0, 2, 4],
    spoken: true,
    make: (n, { element }, step) => ({
      ...(step >= 3 && n ? { passives: [own("Damage", n)] } : {}),
      when: { ...crit, id: step < 3 ? "crit" : "hit" },
      then: [...(step < 3 && n ? [extra(n)] : []), { id: "status", status: STATUS_OF[element] }],
      who: "target"
    }),
    suits: ({ element, species }) => element === "poison" || element === "ice" || species === "plant"
  },
  execution: {
    types: WEAPON,
    icon: "fa-solid fa-star",
    img: "compendium/technospheres/hoplospheres/reaping.png",
    ladder: [6, 8, 10, 15, 20, 25],
    make: n => ({ when: crit, then: [extra(n)], who: "target" }),
    suits: ({ element, species }) => element === "light" || species === "humanoid"
  },
  predator: {
    types: WEAPON,
    icon: "fa-solid fa-heart-crack",
    img: "compendium/technospheres/hoplospheres/predator.png",
    ladder: [4, 5, 7, 10, 12, 15],
    make: n => ({ when: cause, if: [{ id: "foe", state: "crisis" }], then: [extra(n)], who: "target" }),
    suits: ({ species }) => species === "beast" || species === "demon"
  },
  // entra antes da vulnerabilidade dobrar, então vale o dobro
  breach: {
    types: WEAPON,
    icon: "fa-solid fa-chain-broken",
    img: "compendium/technospheres/hoplospheres/disrupting.png",
    ladder: [2, 3, 4, 5, 6, 8],
    make: n => ({ when: cause, if: [{ id: "weakness" }], then: [extra(n)], who: "target" }),
    suits: ({ species, element }) => species === "elemental" || element === "earth"
  },
  frenzy: {
    types: WEAPON,
    icon: "fa-solid fa-fire-flame-curved",
    img: "compendium/technospheres/hoplospheres/brave.png",
    ladder: [4, 6, 8, 10, 12, 15],
    make: n => ({ passives: [own("Damage", n)], crisis: "active" }),
    suits: ({ element, species }) => element === "fire" || species === "demon"
  },
  destiny: {
    types: WEAPON,
    icon: "fa-solid fa-dice",
    img: "compendium/technospheres/hoplospheres/quick.png",
    ladder: [
      [5, 0],
      [5, 2],
      [4, 0],
      [4, 3],
      [3, 3],
      [2, 4]
    ],
    make: ([from, damage]) => ({ passives: [{ id: "critical", amount: from }, ...(damage ? [own("Damage", damage)] : [])] }),
    suits: ({ element }) => element === "air" || element === "light"
  },

  aegis: {
    types: WORN,
    icon: "fa-solid fa-yin-yang",
    img: ({ element }) => `affinities/icons/${element}.png`,
    ladder: [[5], [0, "rs"], [3, "rs"], [0, "im"], [0, "ab"], [0, "ab", 15]],
    needs: ({ element }) => element !== "physical",
    make: ([less, level, hp], { element }) => ({
      passives: [
        ...(level ? [{ id: "affinity", level, element }] : []),
        ...(less ? [stat("guard", element, less)] : []),
        ...(hp ? [pool("hp", hp)] : [])
      ]
    }),
    suits: ({ species }) => species === "elemental" || species === "demon"
  },
  // RS física é mais cara no livro
  ironhide: {
    types: WORN,
    icon: "fa-solid fa-hammer",
    img: "affinities/icons/physical.png",
    ladder: [[2], [4], [0, "rs"], [2, "rs"], [4, "rs"], [6, "rs"]],
    needs: ({ element }) => element === "physical",
    make: ([less, level]) => ({
      passives: [...(level ? [{ id: "affinity", level, element: "physical" }] : []), ...(less ? [stat("guard", "physical", less)] : [])]
    }),
    suits: () => true
  },
  stoneskin: {
    types: GUARD,
    icon: "fa-solid fa-mountain",
    img: "compendium/classes/elementalist/spells/terra.png",
    ladder: [1, 2, 3, 4, 5, 6],
    make: n => ({ passives: [stat("guard", "all", n)] }),
    suits: ({ element, species }) => element === "earth" || species === "construct"
  },
  bulwark: {
    types: GUARD,
    icon: "fa-solid fa-shield",
    img: "statuses/Barrier.webp",
    ladder: [
      [1, 0, 0],
      [1, 0, 5],
      [1, 1, 0],
      [1, 1, 10],
      [2, 1, 5],
      [2, 2, 10]
    ],
    make: ([def, mdef, hp]) => ({
      passives: [stat("defense", "def", def), ...(mdef ? [stat("defense", "mdef", mdef)] : []), ...(hp ? [pool("hp", hp)] : [])]
    }),
    suits: ({ species, element }) => species === "construct" || element === "ice"
  },
  vitality: {
    types: WORN,
    icon: "fa-solid fa-heart",
    img: "statuses/HPUp.webp",
    ladder: [5, 8, 10, 15, 20, 30],
    make: n => ({ passives: [pool("hp", n)] }),
    suits: ({ species }) => species === "monster" || species === "plant"
  },
  thorns: {
    types: WORN,
    icon: "fa-solid fa-bolt-lightning",
    img: "compendium/rare-equipment/shields/shield-spiked.png",
    ladder: [3, 5, 7, 10, 12, 15],
    make: (n, { element }) => ({ when: { id: "hurt" }, then: [{ id: "retaliate", amount: n, element }], who: "source" }),
    suits: ({ element, species }) => ["fire", "bolt", "poison"].includes(element) || species === "plant"
  },
  secondWind: {
    types: WORN,
    icon: "fa-solid fa-lungs",
    img: "statuses/Regen.webp",
    ladder: [10, 15, 20, 30, 40, 50],
    make: n => ({ when: { id: "crisis" }, then: [gain("hp", n)] }),
    suits: ({ element, species }) => element === "light" || species === "beast"
  },
  bastion: {
    types: GUARD,
    icon: "fa-solid fa-chess-rook",
    img: "compendium/technospheres/hoplospheres/steadfast.png",
    ladder: [3, 4, 5, 7, 10, 12],
    make: n => ({ passives: [stat("guard", "all", n)], crisis: "active" }),
    suits: ({ species, element }) => species === "humanoid" || element === "dark"
  },
  resolve: {
    types: WORN,
    icon: "fa-solid fa-hand-holding-medical",
    img: ({ element }) => `statuses/immunities/${statusArt(element)}Immune.webp`,
    ladder: [
      [1, 0],
      [1, 5],
      [2, 0],
      [3, 0],
      [4, 0],
      [6, 0]
    ],
    make: ([count, mp], { element }) => ({
      passives: [...(count === 6 ? [{ id: "immunity", status: "all" }] : shielded(element, count)), ...(mp ? [pool("mp", mp)] : [])]
    }),
    suits: ({ species }) => species === "plant" || species === "undead"
  },
  nemesis: {
    types: WORN,
    icon: "fa-solid fa-user-shield",
    img: ({ species }) => `icons/${species}.svg`,
    ladder: [3, 4, 5, 7, 10, 12],
    make: (n, { species }) => ({ passives: [stat("guard", species, n)] }),
    suits: ({ species }) => species === "humanoid"
  },
  absorption: {
    types: WORN,
    icon: "fa-solid fa-arrows-to-circle",
    img: "compendium/classes/entropist/entropist_absorb_mp.png",
    ladder: [2, 3, 4, 5, 7, 10],
    make: n => ({ when: { id: "hurt" }, then: [gain("mp", n)] }),
    suits: ({ element }) => element === "dark" || element === "bolt"
  },
  vigil: {
    types: WORN,
    icon: "fa-solid fa-flag",
    img: "statuses/Guard.webp",
    ladder: [0, 5, 10, 15, 20, 30],
    make: n => ({ passives: n ? [pool("hp", n)] : [], when: { id: "combatStart" }, then: [{ id: "status", status: "guard" }] }),
    suits: ({ species, element }) => species === "construct" || element === "ice"
  },

  wellspring: {
    types: CHARM,
    icon: "fa-solid fa-hourglass-start",
    img: "statuses/MPUp.webp",
    ladder: [2, 3, 5, 7, 10, 12],
    make: n => ({ when: { id: "turnStart" }, then: [gain("mp", n)] }),
    suits: ({ element, species }) => element === "ice" || species === "elemental"
  },
  regrowth: {
    types: WORN,
    icon: "fa-solid fa-seedling",
    img: "compendium/technospheres/hoplospheres/medical.png",
    ladder: [3, 5, 7, 10, 12, 15],
    make: n => ({ when: { id: "turnEnd" }, then: [gain("hp", n)] }),
    suits: ({ species }) => species === "plant" || species === "monster"
  },
  thrift: {
    types: CHARM,
    icon: "fa-solid fa-scroll",
    img: "compendium/technospheres/hoplospheres/energizing.png",
    ladder: [2, 3, 4, 5, 7, 10],
    make: n => ({ passives: [{ id: "thrift", amount: n }] }),
    suits: ({ element, species }) => element === "light" || species === "humanoid"
  },
  initiative: {
    types: CHARM,
    icon: "fa-solid fa-person-running",
    img: "statuses/Accelerated.webp",
    ladder: [
      [3, 0],
      [4, 0],
      [4, 1],
      [6, 1],
      [6, 2],
      [8, 3]
    ],
    make: ([init, duel]) => ({ passives: [stat("defense", "init", init), ...(duel ? [stat("accuracy", "opposedCheck", duel)] : [])] }),
    suits: ({ element, species }) => element === "air" || element === "bolt" || species === "beast"
  },
  channel: {
    types: CHARM,
    icon: "fa-solid fa-hat-wizard",
    img: ({ element }) => `affinities/icons/${element}.png`,
    ladder: [2, 3, 4, 5, 7, 10],
    needs: ({ element }) => element !== "physical",
    make: (n, { element }) => ({ passives: [stat("damage", element, n)] }),
    suits: ({ species, element }) => species === "elemental" || element === "fire"
  },
  focus: {
    types: CHARM,
    icon: "fa-solid fa-hand-sparkles",
    img: "statuses/MagicUp.webp",
    ladder: [
      [0, 5],
      [0, 10],
      [1, 0],
      [1, 10],
      [2, 0],
      [2, 15]
    ],
    make: ([magic, mp]) => ({ passives: [...(magic ? [stat("accuracy", "magicCheck", magic)] : []), ...(mp ? [pool("mp", mp)] : [])] }),
    suits: ({ species, element }) => species === "demon" || element === "dark"
  },
  talent: {
    types: CHARM,
    icon: "fa-solid fa-dice-d12",
    img: ({ species }) => `statuses/${{ dex: "DexUp", ins: "InsUp", mig: "MigUp", wlp: "WlpUp" }[ATTRIBUTE_OF[species]]}.webp`,
    ladder: [[1], [1, 5], [2], [0, 0, 1], [0, 10, 1], [2, 10, 1]],
    make: ([checks = 0, hp = 0, die = 0], { species }) => ({
      passives: [
        ...(die ? [{ id: "attribute", attribute: ATTRIBUTE_OF[species], way: "up" }] : []),
        ...(checks ? [stat("accuracy", "openCheck", checks)] : []),
        ...(hp ? [pool("hp", hp)] : [])
      ]
    }),
    suits: ({ species }) => species === "humanoid" || species === "monster"
  },
  mercy: {
    types: CHARM,
    icon: "fa-solid fa-hand-holding-heart",
    img: "compendium/classes/spiritist/spells/heal.png",
    ladder: [2, 3, 4, 5, 8, 10],
    make: n => ({ passives: [{ id: "recovery", amount: n, resource: "hp", side: "outgoing" }] }),
    suits: ({ element, species }) => element === "light" || species === "plant"
  },
  spoils: {
    types: CHARM,
    icon: "fa-solid fa-sack-dollar",
    img: "statuses/IPUp.webp",
    ladder: [
      [5, 0],
      [10, 0],
      [10, 1],
      [15, 1],
      [20, 2],
      [30, 3]
    ],
    make: ([mp, ip]) => ({ when: { id: "combatEnd" }, then: [gain("mp", mp), ...(ip ? [gain("ip", ip)] : [])] }),
    suits: ({ species }) => species === "monster"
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

// holder: dono do item, se tiver
export function qualityRecipe(id, core, step, grade, holder = null) {
  const entry = entryOf(id);
  if (!entry) return null;
  const ctx = { element: core.element, species: core.species };
  const name = nameOf(id, entry, ctx);
  if (entry.recipe) return scaleRecipe(entry.recipe, RECIPE_SCALE[grade]);
  const img = art(typeof entry.img === "function" ? entry.img(ctx) : entry.img);
  const recipe = { ...newRecipe(), name, img, ...entry.make(entry.ladder[step], ctx, step) };
  return holder?.type === "npc" ? withoutIP(recipe) : recipe;
}

// later: teto de cada grau que o nível ainda não liberou
export function qualityOffer(id, core, ceiling, holder, later = {}) {
  const entry = entryOf(id);
  const steps = Object.fromEntries(RANKS.map(g => [g, stepFor(core, g, later[g] ?? ceiling)]));
  const at = grade => qualityRecipe(id, core, Math.max(0, steps[grade]), grade, holder);
  const first = at("great");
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
    when: triggerText(first)
  };
}

export const qualityEffects = (id, core, step, grade, itemType, flag, holder) =>
  compileEffects(qualityRecipe(id, core, step, grade, holder), { itemType, flag: { kind: "quality", id, ...flag } });
