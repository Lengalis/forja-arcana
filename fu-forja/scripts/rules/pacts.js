import { ELEMENTS } from "../constants.js";
import { t } from "../util.js";
import { art } from "./native.js";
import { elementText } from "./blocks.js";
import { newRecipe, describeRecipe, briefRecipe, compileEffects } from "./recipes.js";

const stat = (id, scope, amount) => ({ id, scope, amount });
const pool = (resource, amount) => ({ id: "resource", resource, amount });
const gain = (resource, amount) => ({ id: "recover", resource, amount });
const lose = (resource, amount) => ({ id: "lose", resource, amount });
const affinity = (element, level) => ({ id: "affinity", element, level });
const immune = status => ({ id: "immunity", status });
const extra = amount => ({ id: "extra", amount });
const status = id => ({ id: "status", status: id });
const anywhere = id => ({ id, local: "any" });

// nome traduzido na hora
const build = (group, id, { img, ...recipe }, data) => ({
  ...newRecipe(),
  name: t(`FUF.Rules.${group}.${id}`, data),
  img: art(img),
  ...recipe
});

const DUOS = {
  superconductor: {
    pair: ["bolt", "ice"],
    img: "compendium/classes/elementalist/spells/thunderbolt.png",
    passives: [stat("damage", "bolt", 4), stat("damage", "ice", 4)]
  },
  emberstorm: {
    pair: ["air", "fire"],
    img: "compendium/classes/elementalist/spells/vortex.png",
    passives: [stat("damage", "fire", 3), stat("defense", "init", 4)]
  },
  eclipse: {
    pair: ["dark", "light"],
    img: "compendium/classes/entropist/spells/umbra.png",
    when: anywhere("crit"),
    then: [gain("hp", 10), gain("mp", 10)]
  },
  thermalShock: {
    pair: ["fire", "ice"],
    img: "compendium/classes/elementalist/spells/volcano.png",
    when: anywhere("cause"),
    if: [{ id: "foe", state: "slow" }],
    then: [extra(6)],
    who: "target"
  },
  miasma: {
    pair: ["earth", "poison"],
    img: "compendium/technospheres/hoplospheres/toxic.png",
    when: anywhere("crit"),
    then: [status("poisoned"), extra(3)],
    who: "target"
  },
  tempest: {
    pair: ["air", "bolt"],
    img: "compendium/classes/elementalist/spells/fulgur.png",
    passives: [stat("accuracy", "accuracyCheck", 1), stat("defense", "init", 2)]
  },
  permafrost: {
    pair: ["earth", "ice"],
    img: "compendium/classes/elementalist/spells/iceberg.png",
    passives: [stat("guard", "all", 2), stat("defense", "def", 1)]
  },
  phoenix: {
    pair: ["fire", "light"],
    img: "compendium/classes/elementalist/spells/flare.png",
    when: { id: "crisis" },
    then: [gain("hp", 20)]
  },
  plague: {
    pair: ["dark", "poison"],
    img: "compendium/technospheres/hoplospheres/ghastly.png",
    when: anywhere("cause"),
    if: [{ id: "foe", state: "crisis" }],
    then: [extra(5)],
    who: "target"
  },
  sanctuary: {
    pair: ["earth", "light"],
    img: "compendium/classes/spiritist/spells/reinforce.png",
    passives: [immune("shaken"), immune("dazed"), { id: "recovery", amount: 3, resource: "hp", side: "outgoing" }]
  },
  magnetism: {
    pair: ["bolt", "earth"],
    img: "compendium/technospheres/hoplospheres/seismic.png",
    passives: [{ id: "pierce", what: "resistances", local: "any" }]
  },
  mirage: {
    pair: ["air", "ice"],
    img: "compendium/classes/entropist/spells/mirror.png",
    passives: [stat("defense", "mdef", 1), stat("accuracy", "opposedCheck", 2)]
  }
};
const ECHO = "echo-";
const echo = element => ({
  pair: [element, element],
  img: `affinities/icons/${element}.png`,
  passives: [stat("damage", element, 3), stat("guard", element, 3)]
});

const duoData = id => DUOS[id] ?? (id.startsWith(ECHO) && id.slice(ECHO.length) in ELEMENTS ? echo(id.slice(ECHO.length)) : null);
// elementos iguais viram eco
export function duoOf(a, b) {
  if (a === b) return ECHO + a;
  const key = [a, b].sort().join();
  return Object.keys(DUOS).find(id => DUOS[id].pair.join() === key) ?? null;
}
const duoRecipe = id => {
  const { pair, ...recipe } = duoData(id);
  return id in DUOS ? build("Duo", id, recipe) : build("Duo", "echo", recipe, { element: elementText(pair[0]) });
};
export const duoInfo = id => {
  const recipe = duoRecipe(id);
  const { pair } = duoData(id);
  return { id, name: recipe.name, pair, elements: pair, img: recipe.img, summary: describeRecipe(recipe) };
};
export const duoIds = () => [...Object.keys(DUOS), ...Object.keys(ELEMENTS).map(id => ECHO + id)];
export const duoEffects = id => compileEffects(duoRecipe(id), { flag: { kind: "duo", id } });

// as gregas usam rites.js
const WORDS = {
  aurora: {
    sequence: ["air", "ice", "light"],
    img: "compendium/classes/spiritist/spells/aura.png",
    passives: [affinity("light", "rs"), affinity("ice", "rs"), pool("mp", 10)],
    when: { id: "turnStart" },
    then: [gain("hp", 5), gain("mp", 5)]
  },
  ragnarok: {
    sequence: ["fire", "dark", "fire"],
    img: "compendium/classes/entropist/spells/omega.png",
    passives: [stat("damage", "all", 5)],
    when: anywhere("cause"),
    if: [{ id: "self", state: "crisis" }],
    then: [extra(7)],
    who: "target"
  },
  leviathan: {
    sequence: ["ice", "bolt", "ice"],
    img: "compendium/classes/elementalist/spells/glacies.png",
    passives: [stat("defense", "def", 1), stat("defense", "mdef", 1), affinity("bolt", "rs")],
    when: anywhere("cause"),
    then: [gain("mp", 5)]
  },
  yggdrasil: {
    sequence: ["earth", "light", "earth"],
    img: "compendium/technospheres/hoplospheres/blessed.png",
    passives: [pool("hp", 20), immune("poisoned"), immune("weak")],
    when: { id: "turnEnd" },
    then: [gain("hp", 7)]
  },
  fenrir: {
    sequence: ["ice", "dark", "bolt"],
    img: "compendium/technospheres/hoplospheres/scornful.png",
    passives: [{ id: "critical", amount: 4 }, stat("defense", "init", 4)],
    when: anywhere("crit"),
    then: [extra(8), status("shaken")],
    who: "target"
  },
  mimir: {
    sequence: ["light", "air", "dark"],
    img: "compendium/technospheres/hoplospheres/occult.png",
    passives: [stat("accuracy", "magicCheck", 1), pool("mp", 15), { id: "thrift", amount: 5 }]
  },
  hel: {
    sequence: ["dark", "poison", "dark"],
    img: "compendium/classes/entropist/spells/dark_weapon.png",
    passives: [affinity("dark", "rs"), { id: "leech", local: "any" }]
  },
  mjolnir: {
    sequence: ["bolt", "earth", "bolt"],
    img: "compendium/technospheres/hoplospheres/voltaic.png",
    passives: [stat("damage", "physical", 4), stat("damage", "bolt", 6)],
    when: anywhere("crit"),
    then: [status("dazed")],
    who: "target"
  },
  svalinn: {
    sequence: ["physical", "earth", "ice"],
    img: "compendium/classes/spiritist/spells/barrier.png",
    passives: [affinity("physical", "rs"), affinity("fire", "rs"), stat("defense", "def", 1)]
  },

  zeus: {
    pantheon: "olympus",
    sequence: ["bolt", "light", "bolt"],
    img: "compendium/classes/elementalist/spells/thunderbolt.png",
    passives: [{ id: "keraunos", amount: 20 }]
  },
  hera: {
    pantheon: "olympus",
    sequence: ["light", "air", "light"],
    img: "compendium/classes/commander/commander_queens_gambit.png",
    passives: [{ id: "vow", amount: 7 }]
  },
  poseidon: {
    pantheon: "olympus",
    sequence: ["ice", "earth", "ice"],
    img: "compendium/classes/invoker/ripples.png",
    passives: [{ id: "tide", amount: 2 }]
  },
  demeter: {
    pantheon: "olympus",
    sequence: ["earth", "light", "air"],
    img: "compendium/classes/floralist/tree_of_life.png",
    passives: [{ id: "harvest", amount: 5 }]
  },
  athena: {
    pantheon: "olympus",
    sequence: ["physical", "light", "physical"],
    img: "compendium/classes/guardian/guardian_defensive_mastery.png",
    passives: [{ id: "strategy", amount: 2, mind: 10 }]
  },
  apollo: {
    pantheon: "olympus",
    sequence: ["fire", "light", "light"],
    img: "compendium/classes/spiritist/spells/heal.png",
    passives: [{ id: "paean", amount: 3 }]
  },
  artemis: {
    pantheon: "olympus",
    sequence: ["air", "light", "physical"],
    img: "compendium/classes/sharpshooter/sharpshooter_hawkeye.png",
    passives: [{ id: "hunt", amount: 1 }]
  },
  ares: {
    pantheon: "olympus",
    sequence: ["physical", "fire", "dark"],
    img: "compendium/classes/fury/fury_frenzy.png",
    passives: [{ id: "bloodlust", amount: 10 }]
  },
  aphrodite: {
    pantheon: "olympus",
    sequence: ["light", "fire", "ice"],
    img: "compendium/classes/gourmet/made_with_love.png",
    passives: [{ id: "girdle", amount: 1 }]
  },
  hephaestus: {
    pantheon: "olympus",
    sequence: ["fire", "physical", "earth"],
    img: "compendium/classes/arcanist/arcanum/arcanum-of-the-forge.png",
    passives: [{ id: "workshop", amount: 10, items: 2 }]
  },
  hermes: {
    pantheon: "olympus",
    sequence: ["air", "bolt", "air"],
    img: "compendium/classes/merchant/winds_of_trade.png",
    passives: [{ id: "talaria", amount: 1, zenit: 100 }]
  },
  dionysus: {
    pantheon: "olympus",
    sequence: ["poison", "fire", "poison"],
    img: "compendium/classes/tinkerer/tinkerer_potion_rain.png",
    passives: [{ id: "ecstasy", amount: 3 }]
  },
  zephyr: {
    pantheon: "olympus",
    sequence: ["air", "air"],
    img: "compendium/technospheres/hoplospheres/cyclonic.png",
    passives: [stat("defense", "init", 4), stat("accuracy", "accuracyCheck", 1)]
  },
  hades: {
    pantheon: "underworld",
    sequence: ["dark", "earth", "dark"],
    img: "compendium/classes/arcanist/arcanum/arcanum-of-the-gate.png",
    passives: [{ id: "obol", amount: 10 }]
  },
  persephone: {
    pantheon: "underworld",
    sequence: ["light", "earth", "dark"],
    img: "compendium/classes/floralist/verdant_sway.png",
    passives: [{ id: "seasons", amount: 10, winter: 6 }]
  },
  hecate: {
    pantheon: "underworld",
    sequence: ["dark", "fire", "dark"],
    img: "compendium/classes/entropist/spells/divination.png",
    passives: [{ id: "crossroads", amount: 2 }]
  },
  nemesis: {
    pantheon: "underworld",
    sequence: ["dark", "physical", "light"],
    img: "compendium/classes/guardian/guardian_retaliation.png",
    passives: [{ id: "hubris", amount: 20 }]
  },
  tyche: {
    pantheon: "underworld",
    sequence: ["light", "bolt", "poison"],
    img: "compendium/classes/entropist/spells/gamble.png",
    passives: [{ id: "fortune", amount: 2 }]
  }
};
export const wordIds = () => Object.keys(WORDS);
export const wordOf = elements => wordIds().find(id => WORDS[id].sequence.join() === elements.join()) ?? null;
const wordRecipe = id => {
  const { sequence, pantheon, ...recipe } = WORDS[id];
  return build("Word", id, recipe);
};
export const wordInfo = id => {
  const recipe = wordRecipe(id);
  const { sequence, pantheon = "north" } = WORDS[id];
  return {
    id,
    name: recipe.name,
    sequence: [...sequence],
    pantheon,
    lore: pantheon === "north" ? "" : t(`FUF.Rules.Lore.${id}`),
    img: recipe.img,
    summary: describeRecipe(recipe)
  };
};
export const wordEffects = id => compileEffects(wordRecipe(id), { flag: { kind: "word", id } });

// a ordem é a face do d4
const CORRUPTIONS = {
  hunger: {
    img: "compendium/technospheres/hoplospheres/draining.png",
    passives: [stat("damage", "all", 6), affinity("light", "vu")],
    when: { id: "turnStart" },
    then: [lose("hp", 5)]
  },
  veil: { img: "compendium/technospheres/hoplospheres/dark.png", passives: [affinity("dark", "rs")] },
  gift: {
    img: "compendium/classes/entropist/spells/comet.png",
    passives: [stat("damage", "all", 4), affinity("dark", "rs"), pool("mp", 10)]
  },
  crown: {
    img: "compendium/classes/entropist/spells/anomaly.png",
    passives: [stat("damage", "all", 6), stat("accuracy", "all", 1), affinity("dark", "im")],
    when: { id: "crisis" },
    then: [gain("hp", 20)]
  }
};
export const corruptionOf = roll => Object.keys(CORRUPTIONS)[roll - 1];
const corruptionRecipe = id => build("Corruption", id, CORRUPTIONS[id]);
export const corruptionInfo = id => ({ id, name: corruptionRecipe(id).name, summary: describeRecipe(corruptionRecipe(id)) });
export const corruptionEffects = id => compileEffects(corruptionRecipe(id), { flag: { kind: "corruption", id } });

export const MAX_TEMPER = 5;
export const TEMPER_ZENIT = Object.freeze([0, 100, 250, 500, 900, 1500]);
const attack = (damage, accuracy) => [{ id: "ownDamage", amount: damage }, ...(accuracy ? [{ id: "ownAccuracy", amount: accuracy }] : [])];
const guard = (hp, def, mdef) => [
  pool("hp", hp),
  ...(def ? [stat("defense", "def", def)] : []),
  ...(mdef ? [stat("defense", "mdef", mdef)] : [])
];
const charm = (mp, init, mdef) => [
  pool("mp", mp),
  ...(init ? [stat("defense", "init", init)] : []),
  ...(mdef ? [stat("defense", "mdef", mdef)] : [])
];
const TEMPER = {
  attack: [attack(1), attack(2), attack(3), attack(4, 1), attack(6, 1)],
  guard: [guard(3), guard(6), guard(8, 1), guard(12, 1), guard(15, 1, 1)],
  charm: [charm(3), charm(6), charm(8, 2), charm(12, 2), charm(15, 2, 1)]
};
const temperRecipe = (type, level) => {
  const line = type === "accessory" ? "charm" : type === "armor" || type === "shield" ? "guard" : "attack";
  return {
    ...newRecipe(),
    name: t("FUF.Rules.Temper.name", { level }),
    img: art("compendium/technospheres/hoplospheres/volcanic.png"),
    passives: TEMPER[line][level - 1]
  };
};
export const temperText = (type, level) => (level ? briefRecipe(temperRecipe(type, level)) : t("FUF.Rules.Temper.none"));
export const temperEffects = (type, level) =>
  compileEffects(temperRecipe(type, level), { itemType: type, flag: { kind: "temper", level } });

// dura pouco e fica na ficha de quem quebrou
const by = (tier, ...values) => values[tier - 1];
const OVERLOADS = {
  physical: tier => ({
    duration: "endOfTurn",
    img: "compendium/technospheres/hoplospheres/mighty.png",
    passives: [stat("damage", "all", by(tier, 5, 7, 9, 12)), { id: "pierce", what: "resistances", local: "any" }]
  }),
  air: tier => ({
    duration: "endOfScene",
    img: "compendium/technospheres/hoplospheres/agile.png",
    passives: [{ id: "attribute", attribute: "dex", way: "up" }, stat("accuracy", "opposedCheck", by(tier, 1, 2, 3, 4))]
  }),
  bolt: tier => ({
    duration: "endOfTurn",
    img: "compendium/technospheres/hoplospheres/quick.png",
    passives: [stat("accuracy", "all", by(tier, 2, 3, 4, 5)), stat("damage", "bolt", by(tier, 4, 6, 8, 10))]
  }),
  dark: tier => ({
    duration: "endOfTurn",
    img: "compendium/classes/entropist/spells/drain_vigor.png",
    passives: [stat("damage", "all", by(tier, 3, 4, 5, 7)), { id: "leech", local: "any" }]
  }),
  earth: tier => ({
    duration: "startOfTurn",
    img: "compendium/technospheres/hoplospheres/steadfast.png",
    passives: [
      stat("defense", "def", by(tier, 2, 3, 3, 4)),
      stat("defense", "mdef", by(tier, 2, 3, 3, 4)),
      stat("guard", "physical", by(tier, 3, 5, 7, 10))
    ]
  }),
  fire: tier => ({
    duration: "endOfTurn",
    img: "compendium/classes/elementalist/spells/ignis.png",
    passives: [{ id: "convert", scope: "attack", element: "fire" }, stat("damage", "all", by(tier, 6, 8, 10, 15))]
  }),
  ice: tier => ({
    duration: "startOfTurn",
    img: "compendium/classes/elementalist/spells/elemental_shroud_ice.png",
    passives: [stat("guard", "all", by(tier, 5, 7, 10, 15))]
  }),
  light: tier => ({
    duration: "endOfScene",
    img: "compendium/classes/spiritist/spells/lux.png",
    passives: [immune("all"), { id: "recovery", amount: by(tier, 3, 5, 7, 10), resource: "hp", side: "incoming" }]
  }),
  poison: tier => ({
    duration: "endOfScene",
    img: "compendium/technospheres/hoplospheres/poisonous.png",
    passives: [stat("damage", "poison", by(tier, 3, 5, 7, 10))],
    when: anywhere("hit"),
    then: [status("poisoned")],
    who: "target"
  })
};
const overloadRecipe = (element, tier) => build("Overload", element, OVERLOADS[element](tier));
export const overloadInfo = (element, tier) => ({
  name: overloadRecipe(element, tier).name,
  summary: describeRecipe(overloadRecipe(element, tier))
});
export const overloadEffects = (element, tier) =>
  compileEffects(overloadRecipe(element, tier), { flag: { kind: "overload", id: element, tier } });
