import { ELEMENTS } from "../constants.js";
import { t } from "../util.js";
import { art } from "./native.js";
import { elementText } from "./blocks.js";
import { newRecipe, describeRecipe, briefRecipe, compileEffects } from "./recipes.js";
import { runeUuid } from "./compendium.js";
import { DUO_HYBRIDS } from "./duo-hybrids.js";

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
    passives: [stat("damage", "bolt", 3), stat("damage", "ice", 3)]
  },
  emberstorm: {
    pair: ["air", "fire"],
    img: "compendium/classes/elementalist/spells/vortex.png",
    passives: [stat("damage", "fire", 2), stat("defense", "init", 3)]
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
    then: [extra(4)],
    who: "target"
  },
  miasma: {
    pair: ["earth", "poison"],
    img: "compendium/technospheres/hoplospheres/toxic.png",
    when: anywhere("crit"),
    then: [status("poisoned"), extra(2)],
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
    then: [extra(4)],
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
  },

  // 24 novos Duos cobrindo TODOS os pares restantes de elementos
  phantomGale: {
    pair: ["air", "dark"],
    img: "compendium/classes/elementalist/spells/elemental_shroud_air.png",
    passives: [stat("accuracy", "accuracyRanged", 1)],
    when: anywhere("crit"),
    then: [status("shaken")],
    who: "target"
  },
  sandstorm: {
    pair: ["air", "earth"],
    img: "compendium/classes/elementalist/spells/boulder.png",
    passives: [stat("defense", "init", 4)],
    when: anywhere("crit"),
    then: [status("dazed")],
    who: "target"
  },
  solarWind: {
    pair: ["air", "light"],
    img: "compendium/classes/spiritist/spells/lux.png",
    passives: [stat("defense", "init", 3)],
    when: { id: "combatStart" },
    then: [status("aura")]
  },
  noxiousDraft: {
    pair: ["air", "poison"],
    img: "compendium/technospheres/hoplospheres/poisonous.png",
    passives: [stat("damage", "poison", 3)],
    when: anywhere("cause"),
    if: [{ id: "element", element: "poison" }],
    then: [status("slow")],
    who: "target"
  },
  abyssalArc: {
    pair: ["bolt", "dark"],
    img: "compendium/classes/entropist/spells/anomaly.png",
    when: anywhere("cause"),
    if: [{ id: "weakness" }],
    then: [extra(4)],
    who: "target"
  },
  plasmaSurge: {
    pair: ["bolt", "fire"],
    img: "compendium/technospheres/hoplospheres/voltaic.png",
    passives: [stat("damage", "bolt", 2), stat("damage", "fire", 2)],
    when: anywhere("crit"),
    then: [extra(4)],
    who: "target"
  },
  astralRadiance: {
    pair: ["bolt", "light"],
    img: "compendium/technospheres/hoplospheres/radiant.png",
    passives: [stat("accuracy", "magicCheck", 1), pool("mp", 10)]
  },
  neuroshock: {
    pair: ["bolt", "poison"],
    img: "compendium/technospheres/hoplospheres/dazing.png",
    passives: [immune("dazed")],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "dazed" }],
    then: [extra(4)],
    who: "target"
  },
  obsidianShell: {
    pair: ["dark", "earth"],
    img: "compendium/technospheres/hoplospheres/dark.png",
    passives: [stat("guard", "physical", 3), stat("guard", "dark", 3)],
    when: { id: "hurt" },
    then: [lose("mp", 5)],
    who: "source"
  },
  hellfire: {
    pair: ["dark", "fire"],
    img: "compendium/classes/darkblade/darkblade_dark_blood.png",
    passives: [stat("damage", "all", 4)],
    crisis: "active"
  },
  eternalFrost: {
    pair: ["dark", "ice"],
    img: "compendium/technospheres/hoplospheres/arctic.png",
    passives: [stat("damage", "ice", 2), stat("damage", "dark", 2)],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "slow" }],
    then: [lose("mp", 8)],
    who: "target"
  },
  moltenCore: {
    pair: ["earth", "fire"],
    img: "compendium/technospheres/hoplospheres/volcanic.png",
    passives: [pool("hp", 10)],
    when: { id: "hurt" },
    then: [{ id: "retaliate", amount: 5, element: "fire" }],
    who: "source"
  },
  causticFlame: {
    pair: ["fire", "poison"],
    img: "compendium/technospheres/hoplospheres/tiring.png",
    passives: [immune("poisoned")],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "poisoned" }],
    then: [extra(4)],
    who: "target"
  },
  glacialPrism: {
    pair: ["ice", "light"],
    img: "compendium/technospheres/hoplospheres/crystaline.png",
    passives: [stat("defense", "mdef", 1)],
    when: { id: "combatStart" },
    then: [status("barrier")]
  },
  frostbiteVenom: {
    pair: ["ice", "poison"],
    img: "compendium/technospheres/hoplospheres/snaring.png",
    passives: [immune("slow")],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "weak" }],
    then: [extra(4)],
    who: "target"
  },
  panacea: {
    pair: ["light", "poison"],
    img: "compendium/classes/spiritist/spells/cleanse.png",
    passives: [{ id: "recovery", amount: 5, resource: "hp", side: "outgoing" }],
    when: { id: "afflicted", status: "poisoned" },
    then: [{ id: "cleanse" }]
  },
  cycloneEdge: {
    pair: ["air", "physical"],
    img: "compendium/technospheres/hoplospheres/agile.png",
    passives: [stat("damage", "physical", 2), stat("damage", "air", 2), stat("accuracy", "openCheck", 2)]
  },
  kineticDriver: {
    pair: ["bolt", "physical"],
    img: "compendium/technospheres/hoplospheres/quick.png",
    when: anywhere("crit"),
    then: [extra(5), status("dazed")],
    who: "target"
  },
  shadowrender: {
    pair: ["dark", "physical"],
    img: "compendium/technospheres/hoplospheres/draining.png",
    passives: [stat("damage", "physical", 2)],
    when: anywhere("cause"),
    then: [gain("hp", 4)]
  },
  titansteel: {
    pair: ["earth", "physical"],
    img: "compendium/technospheres/hoplospheres/steadfast.png",
    passives: [stat("defense", "def", 1), stat("guard", "physical", 3), immune("weak")]
  },
  livingForge: {
    pair: ["fire", "physical"],
    img: "compendium/technospheres/hoplospheres/mighty.png",
    passives: [stat("damage", "melee", 2)],
    when: { id: "hurt" },
    then: [{ id: "retaliate", amount: 4, element: "fire" }],
    who: "source"
  },
  cryoEdge: {
    pair: ["ice", "physical"],
    img: "compendium/classes/arcanist/arcanum/arcanum-of-the-frost.png",
    passives: [stat("defense", "def", 1)],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "slow" }],
    then: [extra(4)],
    who: "target"
  },
  consecratedSteel: {
    pair: ["light", "physical"],
    img: "compendium/technospheres/hoplospheres/knightly.png",
    passives: [stat("damage", "demon", 4), stat("damage", "undead", 4), immune("shaken")]
  },
  venomfang: {
    pair: ["physical", "poison"],
    img: "compendium/technospheres/hoplospheres/predator.png",
    passives: [stat("damage", "physical", 2)],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "poisoned" }],
    then: [extra(4)],
    who: "target"
  }
};
const ECHO = "echo-";
const echo = element => ({
  pair: [element, element],
  img: `affinities/icons/${element}.png`,
  passives: [stat("damage", element, 2), stat("guard", element, 2)]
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
// resolve resumo curto no lang; se não existir, cai para o texto completo
const maybeText = (key, data) => {
  const value = t(key, data);
  return value === key ? "" : value;
};

// Duos Híbridos: 36 combinações de dois núcleos híbridos de elementos diferentes (faixa intermediária)
export function duoHybridOf(a, b) {
  if (!a || !b || a === b) return null;
  const key = [a, b].sort().join();
  return Object.keys(DUO_HYBRIDS).find(id => DUO_HYBRIDS[id].pair.join() === key) ?? null;
}
const duoHybridRecipe = id => {
  const { pair, ...recipe } = DUO_HYBRIDS[id];
  return build("DuoHybrid", id, recipe);
};
export const duoHybridIds = () => Object.keys(DUO_HYBRIDS);
export const duoHybridInfo = id => {
  const recipe = duoHybridRecipe(id);
  const { pair } = DUO_HYBRIDS[id];
  const detail = describeRecipe(recipe);
  const brief = maybeText(`FUF.Rules.DuoHybridBrief.${id}`) || detail;
  return {
    id,
    name: recipe.name,
    pair,
    elements: pair,
    img: recipe.img,
    brief,
    summary: detail,
    detail,
    uuid: runeUuid("duoHybrid", id),
    hybrid: true
  };
};
export const duoHybridEffects = id => compileEffects(duoHybridRecipe(id), { flag: { kind: "duo", id, hybrid: true } });

export const duoInfo = (id, hybrid = false) => {
  if (hybrid || (id in DUO_HYBRIDS && !(id in DUOS))) return duoHybridInfo(id);
  const recipe = duoRecipe(id);
  const { pair } = duoData(id);
  const detail = describeRecipe(recipe);
  const brief =
    (id in DUOS
      ? maybeText(`FUF.Rules.DuoBrief.${id}`)
      : maybeText("FUF.Rules.DuoBrief.echo", { element: elementText(pair[0]) })) || detail;
  return {
    id,
    name: recipe.name,
    pair,
    elements: pair,
    img: recipe.img,
    brief,
    summary: detail,
    detail,
    uuid: runeUuid("duo", id),
    hybrid: false
  };
};
export const duoIds = () => [...Object.keys(DUOS), ...Object.keys(ELEMENTS).map(id => ECHO + id)];
export const duoEffects = (id, hybrid = false) =>
  hybrid || (id in DUO_HYBRIDS && !(id in DUOS))
    ? duoHybridEffects(id)
    : compileEffects(duoRecipe(id), { flag: { kind: "duo", id } });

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
    passives: [stat("damage", "all", 3)],
    when: anywhere("cause"),
    if: [{ id: "self", state: "crisis" }],
    then: [extra(5)],
    who: "target",
    apex: { riteId: "ragnarokApex", species: "demon", minTier: 3 }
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
    then: [extra(6), status("shaken")],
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
    passives: [stat("damage", "physical", 3), stat("damage", "bolt", 4)],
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
    passives: [{ id: "keraunos", amount: 12 }]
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
    passives: [{ id: "bloodlust", amount: 8 }]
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
    passives: [{ id: "workshop", amount: 6, items: 2 }]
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
    passives: [{ id: "ecstasy", amount: 2 }]
  },
  zephyr: {
    pantheon: "olympus",
    sequence: ["air", "air"],
    img: "compendium/technospheres/hoplospheres/cyclonic.png",
    passives: [stat("defense", "init", 4), stat("accuracy", "accuracyCheck", 1)]
  },
  // Escolhido do Olimpo: Hércules (Os Doze Trabalhos!)
  heracles: {
    pantheon: "olympus",
    sequence: ["physical", "fire", "light"],
    img: "compendium/technospheres/hoplospheres/mighty.png",
    passives: [{ id: "heraclesBase" }],
    apex: { riteId: "heraclesApex", species: "monster", minTier: 3 }
  },
  hades: {
    pantheon: "underworld",
    sequence: ["dark", "earth", "dark"],
    img: "compendium/classes/arcanist/arcanum/arcanum-of-the-gate.png",
    passives: [{ id: "obol", amount: 10 }],
    apex: { riteId: "hadesApex", species: "undead", minTier: 3 }
  },
  persephone: {
    pantheon: "underworld",
    sequence: ["light", "earth", "dark"],
    img: "compendium/classes/floralist/verdant_sway.png",
    passives: [{ id: "seasons", amount: 10, winter: 5 }]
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
    passives: [{ id: "hubris", amount: 14 }]
  },
  tyche: {
    pantheon: "underworld",
    sequence: ["light", "bolt", "poison"],
    img: "compendium/classes/entropist/spells/gamble.png",
    passives: [{ id: "fortune", amount: 2 }]
  },

  // --- Ecos do Cosmos (10 novas Palavras) ---
  chronos: {
    pantheon: "cosmos",
    sequence: ["ice", "air", "dark"],
    img: "compendium/classes/entropist/spells/stop.png",
    passives: [{ id: "hourglass", amount: 8, bonus: 2 }],
    apex: { riteId: "chronosApex", species: "construct", minTier: 3 }
  },
  prometheus: {
    pantheon: "cosmos",
    sequence: ["fire", "air", "light"],
    img: "compendium/classes/elementalist/spells/flare.png",
    passives: [{ id: "stolenFire", amount: 4, mind: 5 }]
  },
  atlas: {
    pantheon: "cosmos",
    sequence: ["earth", "physical", "earth"],
    img: "compendium/classes/guardian/guardian_fortress.png",
    passives: [{ id: "worldPillar", amount: 10, guard: 3 }]
  },
  nyx: {
    pantheon: "cosmos",
    sequence: ["dark", "ice", "dark"],
    img: "compendium/classes/entropist/spells/umbra.png",
    passives: [{ id: "nightVeil", amount: 5 }]
  },
  hyperion: {
    pantheon: "cosmos",
    sequence: ["light", "fire", "bolt"],
    img: "compendium/classes/spiritist/spells/lux.png",
    passives: [{ id: "solarZenith", amount: 3 }]
  },
  aether: {
    pantheon: "cosmos",
    sequence: ["bolt", "air", "light"],
    img: "compendium/classes/elementalist/spells/ultimagic.png",
    passives: [{ id: "etherWeave", amount: 5, mind: 5 }]
  },
  omega: {
    pantheon: "cosmos",
    sequence: ["bolt", "dark", "physical"],
    img: "compendium/classes/entropist/spells/omega.png",
    passives: [{ id: "finalProtocol", amount: 6 }]
  },
  gaia: {
    pantheon: "cosmos",
    sequence: ["earth", "poison", "light"],
    img: "compendium/classes/floralist/chloromancy.png",
    passives: [{ id: "telluricPulse", amount: 8 }]
  },
  erebus: {
    pantheon: "cosmos",
    sequence: ["dark", "poison", "ice"],
    img: "compendium/classes/necromancer/fear_is_the_key.png",
    passives: [{ id: "silentAbyss", amount: 3 }]
  },
  celestialAegis: {
    pantheon: "cosmos",
    sequence: ["physical", "light", "earth"],
    img: "compendium/classes/guardian/guardian_protect.png",
    passives: [{ id: "skyBastion", amount: 6 }]
  },

  // --- Lendas do Oriente (8 novas Palavras) ---
  amaterasu: {
    pantheon: "orient",
    sequence: ["light", "light", "fire"],
    img: "compendium/classes/spiritist/spells/hope.png",
    passives: [{ id: "sunMirror", amount: 5, mind: 5 }],
    apex: { riteId: "amaterasuApex", species: "elemental", minTier: 3 }
  },
  susanoo: {
    pantheon: "orient",
    sequence: ["air", "bolt", "physical"],
    img: "compendium/classes/weaponmaster/weaponmaster_bladestorm.png",
    passives: [{ id: "stormBlade", amount: 7 }]
  },
  tsukuyomi: {
    pantheon: "orient",
    sequence: ["ice", "dark", "light"],
    img: "compendium/classes/entropist/spells/mirror.png",
    passives: [{ id: "waxingMoon", amount: 10 }]
  },
  kagutsuchi: {
    pantheon: "orient",
    sequence: ["fire", "fire", "earth"],
    img: "compendium/classes/elementalist/spells/volcano.png",
    passives: [{ id: "emberCrucible", amount: 2 }]
  },
  izanagi: {
    pantheon: "orient",
    sequence: ["light", "earth", "ice"],
    img: "compendium/classes/tinkerer/tinkerer_secret_formula.png",
    passives: [{ id: "creationBreath", amount: 5, items: 1 }]
  },
  izanami: {
    pantheon: "orient",
    sequence: ["poison", "dark", "fire"],
    img: "compendium/classes/necromancer/beyond_the_realms_of_death.png",
    passives: [{ id: "yomiVeil" }]
  },
  raijin: {
    pantheon: "orient",
    sequence: ["bolt", "bolt", "air"],
    img: "compendium/classes/elementalist/spells/fulgur.png",
    passives: [{ id: "thunderDrums", amount: 3, bolt: 5 }]
  },
  fujin: {
    pantheon: "orient",
    sequence: ["air", "air", "physical"],
    img: "compendium/classes/elementalist/spells/ventus.png",
    passives: [{ id: "galeBag", amount: 3, bonus: 1 }]
  },

  // --- Monstros da Cultura Popular (14 Palavras; Escolhido: Cthulhu) ---
  cthulhu: {
    pantheon: "popMonsters",
    sequence: ["dark", "dark", "ice"],
    img: "compendium/classes/entropist/spells/anomaly.png",
    passives: [{ id: "riteOfRlyeh" }],
    apex: { riteId: "riteOfTheSunkenStar", species: "monster", minTier: 3 }
  },
  dracula: {
    pantheon: "popMonsters",
    sequence: ["dark", "fire", "poison"],
    img: "compendium/classes/entropist/spells/drain_vigor.png",
    passives: [{ id: "riteOfCrimsonCount" }]
  },
  frankensteinMonster: {
    pantheon: "popMonsters",
    sequence: ["bolt", "physical", "dark"],
    img: "compendium/classes/elementalist/spells/thunderbolt.png",
    passives: [{ id: "riteOfGalvanicSpark" }]
  },
  godzilla: {
    pantheon: "popMonsters",
    sequence: ["fire", "bolt", "earth"],
    img: "compendium/classes/elementalist/spells/volcano.png",
    passives: [{ id: "riteOfAtomicCrown" }]
  },
  werewolf: {
    pantheon: "popMonsters",
    sequence: ["physical", "dark", "air"],
    img: "compendium/technospheres/hoplospheres/reaping.png",
    passives: [{ id: "riteOfBloodMoon" }]
  },
  mummy: {
    pantheon: "popMonsters",
    sequence: ["earth", "dark", "poison"],
    img: "compendium/classes/necromancer/children_of_the_grave.png",
    passives: [{ id: "riteOfPharaohsCurse" }]
  },
  xenomorph: {
    pantheon: "popMonsters",
    sequence: ["poison", "dark", "physical"],
    img: "compendium/technospheres/hoplospheres/toxic.png",
    passives: [{ id: "riteOfAcidBlood" }]
  },
  yautjaPredator: {
    pantheon: "popMonsters",
    sequence: ["air", "dark", "bolt"],
    img: "compendium/technospheres/hoplospheres/predator.png",
    passives: [{ id: "riteOfApexHunt" }]
  },
  banshee: {
    pantheon: "popMonsters",
    sequence: ["air", "dark", "ice"],
    img: "compendium/classes/arcanist-rework/arcanum/banshee.png",
    passives: [{ id: "riteOfMourningWail" }]
  },
  pragueGolem: {
    pantheon: "popMonsters",
    sequence: ["earth", "physical", "light"],
    img: "compendium/classes/elementalist/spells/boulder.png",
    passives: [{ id: "riteOfEmetSeal" }]
  },
  wendigo: {
    pantheon: "popMonsters",
    sequence: ["ice", "poison", "dark"],
    img: "compendium/classes/elementalist/spells/iceberg.png",
    passives: [{ id: "riteOfEndlessHunger" }]
  },
  krampus: {
    pantheon: "popMonsters",
    sequence: ["fire", "ice", "dark"],
    img: "compendium/classes/necromancer/for_whom_the_bell_tolls.png",
    passives: [{ id: "riteOfNaughtyList" }]
  },
  gorgonMedusa: {
    pantheon: "popMonsters",
    sequence: ["poison", "earth", "physical"],
    img: "compendium/technospheres/hoplospheres/poisonous.png",
    passives: [{ id: "riteOfObsidianGaze" }]
  },
  slenderPhantom: {
    pantheon: "popMonsters",
    sequence: ["dark", "air", "poison"],
    img: "compendium/technospheres/hoplospheres/ghastly.png",
    passives: [{ id: "riteOfEightPages" }]
  },

  // --- Mitologia Chinesa (14 Palavras; Escolhido: Sun Wukong) ---
  sunWukong: {
    pantheon: "china",
    sequence: ["air", "physical", "fire"],
    img: "compendium/classes/elementalist/spells/soaring_strike.png",
    passives: [{ id: "riteSunWukong" }],
    apex: { riteId: "riteSunWukongApex", species: "beast", minTier: 3 }
  },
  nezha: {
    pantheon: "china",
    sequence: ["fire", "air", "physical"],
    img: "compendium/classes/elementalist/spells/flare.png",
    passives: [{ id: "riteNezha" }]
  },
  guanYu: {
    pantheon: "china",
    sequence: ["physical", "earth", "light"],
    img: "compendium/technospheres/hoplospheres/knightly.png",
    passives: [{ id: "riteGuanYu" }]
  },
  aoGuang: {
    pantheon: "china",
    sequence: ["ice", "bolt", "air"],
    img: "compendium/classes/elementalist/spells/vortex.png",
    passives: [{ id: "riteAoGuang" }]
  },
  changE: {
    pantheon: "china",
    sequence: ["light", "ice", "air"],
    img: "compendium/classes/spiritist/spells/lux.png",
    passives: [{ id: "riteChangE" }]
  },
  houYi: {
    pantheon: "china",
    sequence: ["fire", "light", "physical"],
    img: "compendium/technospheres/hoplospheres/radiant.png",
    passives: [{ id: "riteHouYi" }]
  },
  nuwa: {
    pantheon: "china",
    sequence: ["earth", "light", "poison"],
    img: "compendium/classes/invoker/elemental_harmony.png",
    passives: [{ id: "riteNuwa" }]
  },
  pangu: {
    pantheon: "china",
    sequence: ["earth", "physical", "fire"],
    img: "compendium/technospheres/hoplospheres/mighty.png",
    passives: [{ id: "ritePangu" }]
  },
  guanyin: {
    pantheon: "china",
    sequence: ["light", "ice", "earth"],
    img: "compendium/classes/spiritist/spells/mercy.png",
    passives: [{ id: "riteGuanyin" }]
  },
  baiZe: {
    pantheon: "china",
    sequence: ["light", "air", "ice"],
    img: "compendium/classes/arcanist-rework/arcanum/kuzunoha.png",
    passives: [{ id: "riteBaiZe" }]
  },
  jiangZiya: {
    pantheon: "china",
    sequence: ["bolt", "light", "earth"],
    img: "compendium/classes/entropist/spells/divination.png",
    passives: [{ id: "riteJiangZiya" }]
  },
  yanluo: {
    pantheon: "china",
    sequence: ["dark", "earth", "fire"],
    img: "compendium/classes/necromancer/for_whom_the_bell_tolls.png",
    passives: [{ id: "riteYanluo" }]
  },
  erlangShen: {
    pantheon: "china",
    sequence: ["bolt", "light", "physical"],
    img: "compendium/technospheres/hoplospheres/revealing.png",
    passives: [{ id: "riteErlangShen" }]
  },
  qilin: {
    pantheon: "china",
    sequence: ["fire", "poison", "light"],
    img: "compendium/classes/arcanist-rework/arcanum/qilin.png",
    passives: [{ id: "riteQilin" }]
  },

  // --- Mitologia Cristã, Angelologia e Apocalipse (14 Palavras; Escolhido: Arcanjo Miguel) ---
  archangelMichael: {
    pantheon: "christian",
    sequence: ["light", "fire", "light"],
    img: "compendium/classes/spiritist/spells/soul_weapon.png",
    passives: [{ id: "michaelQuisUtDeus" }],
    apex: { riteId: "michaelSevenTrumpets", species: "demon", minTier: 3 }
  },
  archangelGabriel: {
    pantheon: "christian",
    sequence: ["air", "light", "air"],
    img: "compendium/classes/spiritist/spells/awaken.png",
    passives: [{ id: "gabrielAnnunciationTrumpet" }]
  },
  archangelRafael: {
    pantheon: "christian",
    sequence: ["light", "poison", "light"],
    img: "compendium/classes/arcanist-rework/arcanum/caladrius.png",
    passives: [{ id: "rafaelDivineMedicine" }]
  },
  archangelUriel: {
    pantheon: "christian",
    sequence: ["fire", "light", "earth"],
    img: "compendium/classes/elementalist/spells/flare.png",
    passives: [{ id: "urielEdenFlame" }]
  },
  metatron: {
    pantheon: "christian",
    sequence: ["light", "bolt", "light"],
    img: "compendium/classes/arcanist/arcanum/arcanum-of-the-grimoire.png",
    passives: [{ id: "metatronBookOfLife" }]
  },
  lucifer: {
    pantheon: "christian",
    sequence: ["light", "dark", "fire"],
    img: "compendium/classes/entropist/spells/comet.png",
    passives: [{ id: "luciferMorningstarFall" }]
  },
  behemothLeviathan: {
    pantheon: "christian",
    sequence: ["ice", "dark", "earth"],
    img: "compendium/classes/entropist/spells/omega.png",
    passives: [{ id: "primordialBeastsDuality" }]
  },
  seraphim: {
    pantheon: "christian",
    sequence: ["fire", "light", "fire"],
    img: "compendium/classes/arcanist-rework/arcanum/serafin.png",
    passives: [{ id: "seraphimSixWings" }]
  },
  ophanimThrones: {
    pantheon: "christian",
    sequence: ["bolt", "earth", "light"],
    img: "compendium/classes/arcanist/arcanum/arcanum-of-the-wheel.png",
    passives: [{ id: "ophanimEzekielWheel" }]
  },
  paleHorseman: {
    pantheon: "christian",
    sequence: ["dark", "poison", "physical"],
    img: "compendium/classes/necromancer/for_whom_the_bell_tolls.png",
    passives: [{ id: "fourthSealReaping" }]
  },
  longinus: {
    pantheon: "christian",
    sequence: ["physical", "dark", "light"],
    img: "compendium/technospheres/hoplospheres/piercing.png",
    passives: [{ id: "longinusSpearOfDestiny" }]
  },
  arkOfTheCovenant: {
    pantheon: "christian",
    sequence: ["light", "bolt", "earth"],
    img: "compendium/technospheres/hoplospheres/blessed.png",
    passives: [{ id: "arkWrathOfMercySeat" }]
  },
  samson: {
    pantheon: "christian",
    sequence: ["physical", "earth", "physical"],
    img: "compendium/classes/arcanist/arcanum/arcanum-of-the-tower.png",
    passives: [{ id: "samsonGazaPillars" }]
  },
  solomonSeal: {
    pantheon: "christian",
    sequence: ["light", "physical", "bolt"],
    img: "compendium/classes/symbolist/symbolist_magic_symbols.png",
    passives: [{ id: "solomonGoeticSeal" }]
  },

  // --- Mitologia Anglo-Saxã (14 Palavras; Escolhido: Beowulf) ---
  beowulf: {
    pantheon: "angloSaxon",
    sequence: ["physical", "physical", "fire"],
    img: "compendium/technospheres/hoplospheres/gladiator.png",
    passives: [{ id: "riteOfBeowulf" }],
    apex: { riteId: "apexRiteOfBeowulf", species: "monster", minTier: 3 }
  },
  grendel: {
    pantheon: "angloSaxon",
    sequence: ["dark", "physical", "poison"],
    img: "compendium/classes/necromancer/fear_is_the_key.png",
    passives: [{ id: "riteOfGrendel" }]
  },
  woden: {
    pantheon: "angloSaxon",
    sequence: ["air", "dark", "light"],
    img: "compendium/classes/entropist/spells/divination.png",
    passives: [{ id: "riteOfWoden" }]
  },
  thunor: {
    pantheon: "angloSaxon",
    sequence: ["bolt", "physical", "earth"],
    img: "compendium/classes/elementalist/spells/thunderbolt.png",
    passives: [{ id: "riteOfThunor" }]
  },
  tiw: {
    pantheon: "angloSaxon",
    sequence: ["physical", "light", "dark"],
    img: "compendium/technospheres/hoplospheres/steadfast.png",
    passives: [{ id: "riteOfTiw" }]
  },
  frige: {
    pantheon: "angloSaxon",
    sequence: ["light", "ice", "physical"],
    img: "compendium/classes/spiritist/spells/reinforce.png",
    passives: [{ id: "riteOfFrige" }]
  },
  wayland: {
    pantheon: "angloSaxon",
    sequence: ["fire", "earth", "physical"],
    img: "compendium/classes/arcanist/arcanum/arcanum-of-the-forge.png",
    passives: [{ id: "riteOfWayland" }]
  },
  wyrd: {
    pantheon: "angloSaxon",
    sequence: ["dark", "air", "light"],
    img: "compendium/classes/entropist/spells/gamble.png",
    passives: [{ id: "riteOfWyrd" }]
  },
  barrowWyrm: {
    pantheon: "angloSaxon",
    sequence: ["fire", "poison", "earth"],
    img: "compendium/classes/arcanist-rework/arcanum/dahaka.png",
    passives: [{ id: "riteOfBarrowWyrm" }]
  },
  eostre: {
    pantheon: "angloSaxon",
    sequence: ["light", "air", "earth"],
    img: "compendium/classes/spiritist/spells/awaken.png",
    passives: [{ id: "riteOfEostre" }]
  },
  herne: {
    pantheon: "angloSaxon",
    sequence: ["air", "earth", "physical"],
    img: "compendium/classes/arcanist/arcanum/arcanum-of-the-oak.png",
    passives: [{ id: "riteOfHerne" }]
  },
  nicor: {
    pantheon: "angloSaxon",
    sequence: ["ice", "poison", "physical"],
    img: "compendium/technospheres/hoplospheres/arctic.png",
    passives: [{ id: "riteOfNicor" }]
  },
  seaxneat: {
    pantheon: "angloSaxon",
    sequence: ["physical", "bolt", "physical"],
    img: "compendium/classes/arcanist/arcanum/arcanum-of-the-sword.png",
    passives: [{ id: "riteOfSeaxneat" }]
  },
  grendelsMother: {
    pantheon: "angloSaxon",
    sequence: ["ice", "dark", "physical"],
    img: "compendium/classes/necromancer/children_of_the_grave.png",
    passives: [{ id: "riteOfGrendelsMother" }]
  },

  // --- Folclore e Mitologia da Europa Medieval (14 Palavras; Escolhido: Rei Artur) ---
  kingArthur: {
    pantheon: "medieval",
    sequence: ["light", "physical", "light"],
    img: "compendium/classes/arcanist/arcanum/arcanum-of-the-sword.png",
    passives: [{ id: "riteKingArthur" }],
    apex: { riteId: "riteKingArthurApex", species: "humanoid", minTier: 3 }
  },
  merlin: {
    pantheon: "medieval",
    sequence: ["air", "bolt", "light"],
    img: "compendium/classes/arcanist/arcanum/arcanum-of-the-grimoire.png",
    passives: [{ id: "riteMerlin" }]
  },
  morganaLeFay: {
    pantheon: "medieval",
    sequence: ["dark", "ice", "poison"],
    img: "compendium/classes/entropist/spells/mirror.png",
    passives: [{ id: "riteMorganaLeFay" }]
  },
  sirLancelot: {
    pantheon: "medieval",
    sequence: ["physical", "light", "air"],
    img: "compendium/technospheres/hoplospheres/knightly.png",
    passives: [{ id: "riteSirLancelot" }]
  },
  ladyOfTheLake: {
    pantheon: "medieval",
    sequence: ["ice", "light", "ice"],
    img: "compendium/classes/arcanist-rework/arcanum/nimue.png",
    passives: [{ id: "riteLadyOfTheLake" }]
  },
  greenKnight: {
    pantheon: "medieval",
    sequence: ["poison", "earth", "light"],
    img: "compendium/classes/arcanist/arcanum/arcanum-of-the-oak.png",
    passives: [{ id: "riteGreenKnight" }]
  },
  robinHood: {
    pantheon: "medieval",
    sequence: ["air", "physical", "earth"],
    img: "compendium/technospheres/hoplospheres/agile.png",
    passives: [{ id: "riteRobinHood" }]
  },
  saintGeorge: {
    pantheon: "medieval",
    sequence: ["fire", "physical", "light"],
    img: "compendium/technospheres/hoplospheres/brave.png",
    passives: [{ id: "riteSaintGeorge" }]
  },
  faust: {
    pantheon: "medieval",
    sequence: ["dark", "fire", "bolt"],
    img: "compendium/classes/entropist/spells/gamble.png",
    passives: [{ id: "riteFaust" }]
  },
  tarasque: {
    pantheon: "medieval",
    sequence: ["earth", "poison", "fire"],
    img: "compendium/classes/arcanist-rework/arcanum/dahaka.png",
    passives: [{ id: "riteTarasque" }]
  },
  melusine: {
    pantheon: "medieval",
    sequence: ["ice", "air", "poison"],
    img: "compendium/classes/arcanist-rework/arcanum/lorelei.png",
    passives: [{ id: "riteMelusine" }]
  },
  piedPiper: {
    pantheon: "medieval",
    sequence: ["air", "poison", "bolt"],
    img: "compendium/classes/necromancer/rondo_of_nightmare.png",
    passives: [{ id: "ritePiedPiper" }]
  },
  wildHunt: {
    pantheon: "medieval",
    sequence: ["dark", "poison", "air"],
    img: "compendium/classes/arcanist-rework/arcanum/banshee.png",
    passives: [{ id: "riteWildHunt" }]
  },
  headlessHorseman: {
    pantheon: "medieval",
    sequence: ["fire", "dark", "physical"],
    img: "compendium/classes/elementalist/spells/ignis.png",
    passives: [{ id: "riteHeadlessHorseman" }]
  }
};
export const wordIds = () => Object.keys(WORDS);
export const wordOf = elements => wordIds().find(id => WORDS[id].sequence.join() === elements.join()) ?? null;

// verifica se o item cumpriu a Junção Suprema (2 Elos + espécie/tier exigido pelo Escolhido)
export function isApexMet(id, forge) {
  const apex = WORDS[id]?.apex;
  if (!apex || !forge?.links?.[0] || !forge?.links?.[1]) return false;
  return (forge.sockets ?? []).some(s => s && s.core.species === apex.species && s.core.tier >= (apex.minTier ?? 3));
}

const wordRecipe = (id, apex = false) => {
  const { sequence, pantheon, apex: apexDef, img, ...baseRecipe } = WORDS[id];
  if (apex && apexDef) {
    return {
      ...newRecipe(),
      name: t("FUF.Rules.Word.apexName", { name: t(`FUF.Rules.Word.${id}`) }),
      img: art(img),
      passives: [{ id: apexDef.riteId }]
    };
  }
  return build("Word", id, { img, ...baseRecipe });
};
export const wordInfo = (id, apex = false) => {
  const word = WORDS[id];
  const active = !!(apex && word.apex);
  const recipe = wordRecipe(id, active);
  const { sequence, pantheon = "north" } = word;
  const detail = describeRecipe(recipe);
  const baseRiteId = word.passives?.length === 1 ? word.passives[0].id : null;
  const baseBrief =
    maybeText(`FUF.Rules.WordBrief.${id}`) ||
    (baseRiteId ? maybeText(`FUF.Rules.Rite.${baseRiteId}.brief`) : "") ||
    detail;
  let apexInfo = null;
  if (word.apex) {
    const apexRecipe = wordRecipe(id, true);
    const apexDetail = describeRecipe(apexRecipe);
    const apexBrief = maybeText(`FUF.Rules.Rite.${word.apex.riteId}.brief`) || apexDetail;
    apexInfo = {
      name: apexRecipe.name,
      species: word.apex.species,
      minTier: word.apex.minTier ?? 3,
      brief: apexBrief,
      summary: apexDetail,
      detail: apexDetail,
      uuid: runeUuid("apex", id)
    };
  }
  return {
    id,
    name: recipe.name,
    sequence: [...sequence],
    pantheon,
    // maybeText permite subtítulos evocativos nas 9 palavras do Norte no Modo Imersão sem exibir chave crua no Modo Referência
    lore: maybeText(`FUF.Rules.Lore.${id}`),
    img: recipe.img,
    brief: active && apexInfo ? apexInfo.brief : baseBrief,
    summary: detail,
    detail,
    uuid: runeUuid(active ? "apex" : "word", id),
    chosen: !!word.apex,
    apexActive: active,
    ...(apexInfo && { apex: apexInfo })
  };
};
export const wordEffects = (id, apex = false) => {
  const active = !!(apex && WORDS[id]?.apex);
  return compileEffects(wordRecipe(id, active), { flag: { kind: "word", id, ...(active && { apex: true }) } });
};

// a ordem é a face do d4
const CORRUPTIONS = {
  hunger: {
    img: "compendium/technospheres/hoplospheres/draining.png",
    passives: [stat("damage", "all", 3), affinity("light", "vu")],
    when: { id: "turnStart" },
    then: [lose("hp", 5)]
  },
  veil: { img: "compendium/technospheres/hoplospheres/dark.png", passives: [affinity("dark", "rs")] },
  gift: {
    img: "compendium/classes/entropist/spells/comet.png",
    passives: [stat("damage", "all", 2), affinity("dark", "rs"), pool("mp", 10)]
  },
  crown: {
    img: "compendium/classes/entropist/spells/anomaly.png",
    passives: [stat("damage", "all", 2), stat("accuracy", "all", 1), affinity("dark", "rs")],
    when: { id: "crisis" },
    then: [gain("hp", 15)]
  }
};
export const corruptionOf = roll => Object.keys(CORRUPTIONS)[roll - 1];
const corruptionRecipe = id => build("Corruption", id, CORRUPTIONS[id]);
export const corruptionInfo = id => ({ id, name: corruptionRecipe(id).name, summary: describeRecipe(corruptionRecipe(id)) });
export const corruptionEffects = id => compileEffects(corruptionRecipe(id), { flag: { kind: "corruption", id } });

export const MAX_TEMPER = 5;
export const TEMPER_ZENIT = Object.freeze([0, 100, 250, 500, 900, 1500]);
const attack = (damage, { init = 0, accuracy = 0, critDmg = 0, critPierce = false } = {}) => ({
  passives: [
    { id: "ownDamage", amount: damage },
    ...(accuracy ? [{ id: "ownAccuracy", amount: accuracy }] : []),
    ...(init ? [stat("defense", "init", init)] : []),
    ...(critDmg ? [{ id: "critExtra", amount: critDmg, local: "item" }] : []),
    ...(critPierce ? [{ id: "condPierce", what: "resistances", on: "crit", local: "item" }] : [])
  ]
});
const guardStep = (hp, { incHp = 0, dr = 0, opp = 0, boons = [] } = {}) => ({
  passives: [
    pool("hp", hp),
    ...(incHp ? [{ id: "recovery", amount: incHp, resource: "hp", side: "incoming" }] : []),
    ...(dr ? [stat("guard", "all", dr)] : []),
    ...(opp ? [stat("accuracy", "opposedCheck", opp)] : []),
    ...boons.map(b => ({ id: "applyAilment", ailment: b, on: "guard", who: "self", local: "any" }))
  ]
});
const charmStep = (mp, { init = 0, incMp = 0, opp = 0, start = false } = {}) => ({
  passives: [
    pool("mp", mp),
    ...(init ? [stat("defense", "init", init)] : []),
    ...(incMp ? [{ id: "recovery", amount: incMp, resource: "mp", side: "incoming" }] : []),
    ...(opp ? [stat("accuracy", "opposedCheck", opp)] : [])
  ],
  ...(start ? { when: { id: "combatStart" }, then: [{ id: "status", status: "aura" }, gain("mp", 3)] } : {})
});
const TEMPER = {
  attack: [
    attack(1),
    attack(1, { init: 2 }),
    attack(2, { accuracy: 1, init: 2 }),
    attack(3, { accuracy: 1, init: 2, critDmg: 2 }),
    attack(4, { accuracy: 1, init: 3, critDmg: 3, critPierce: true })
  ],
  guard: [
    guardStep(2),
    guardStep(4, { incHp: 1 }),
    guardStep(5, { incHp: 2, dr: 1 }),
    guardStep(7, { incHp: 2, dr: 1, boons: ["boon-ward"] }),
    guardStep(9, { incHp: 3, dr: 1, opp: 1, boons: ["boon-ward", "boon-bulwark-stance"] })
  ],
  charm: [
    charmStep(2),
    charmStep(4, { init: 1 }),
    charmStep(6, { init: 2, incMp: 1 }),
    charmStep(8, { init: 2, incMp: 2, opp: 1 }),
    charmStep(10, { init: 3, incMp: 3, opp: 1, start: true })
  ]
};
const temperRecipe = (type, level) => {
  const line = type === "accessory" ? "charm" : type === "armor" || type === "shield" ? "guard" : "attack";
  return {
    ...newRecipe(),
    name: t("FUF.Rules.Temper.name", { level }),
    img: art("compendium/technospheres/hoplospheres/volcanic.png"),
    ...TEMPER[line][level - 1]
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
