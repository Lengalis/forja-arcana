// Blocos usados por qualidades, duos, palavras e pelo compositor. Cada um gera o texto e o efeito do sistema.
import { ELEMENTS, SPECIES } from "../constants.js";
import { t, escapeHTML } from "../util.js";
import { MODE, STATUSES, TRIGGER, PREDICATE, ACTION, change, rule } from "./native.js";
import { RITES, clockOf } from "./rites.js";
import { ailmentInfo, ailmentUuid } from "./ailments.js";

const K = "FUF.Rules";
const options = entries => entries.map(([value, label]) => ({ value, label }));
const elementOptions = options(Object.entries(ELEMENTS).map(([id, e]) => [id, e.label]));
const speciesOptions = options(Object.entries(SPECIES).map(([id, s]) => [id, s.label]));
const STATUS_LABEL = Object.freeze({
  slow: "FU.Slow",
  dazed: "FU.Dazed",
  weak: "FU.Weak",
  shaken: "FU.Shaken",
  enraged: "FU.Enraged",
  poisoned: "FU.Poisoned",
  crisis: "FU.Crisis"
});
const statusOptions = options(STATUSES.map(id => [id, STATUS_LABEL[id]]));
const conditionOptions = options(["crisis", ...STATUSES].map(id => [id, STATUS_LABEL[id]]));
const attributeOptions = options([
  ["dex", "FU.AttributeDexAbbr"],
  ["ins", "FU.AttributeInsAbbr"],
  ["mig", "FU.AttributeMigAbbr"],
  ["wlp", "FU.AttributeWlpAbbr"]
]);
const resourceOptions = options([
  ["hp", `${K}.Resource.hp`],
  ["mp", `${K}.Resource.mp`],
  ["ip", `${K}.Resource.ip`]
]);
const localOptions = options([
  ["item", `${K}.Scope.item`],
  ["any", `${K}.Scope.any`]
]);
const categoryOptions = options([
  ["arcane", "FU.Arcane"],
  ["bow", "FU.Bow"],
  ["brawling", "FU.Brawling"],
  ["dagger", "FU.Dagger"],
  ["firearm", "FU.Firearm"],
  ["flail", "FU.Flail"],
  ["heavy", "FU.Heavy"],
  ["spear", "FU.Spear"],
  ["sword", "FU.Sword"],
  ["thrown", "FU.Thrown"]
]);
const targetDefenseOptions = options([
  ["mdef", `${K}.Defense.mdef`],
  ["dex", "FU.AttributeDex"]
]);
const brewOptions = options([
  ["potionHp", `${K}.Brew.potionHp`],
  ["potionMp", `${K}.Brew.potionMp`],
  ["potionDmg", `${K}.Brew.potionDmg`],
  ["shard", `${K}.Brew.shard`]
]);
const scoped = (group, ids) => options(ids.map(id => [id, `${K}.${group}.${id}`]));

const number = (key, max, initial, min = 1) => ({ key, label: `${K}.Field.${key}`, type: "number", min, max, initial });
const select = (key, list, initial = list[0].value) => ({ key, label: `${K}.Field.${key}`, type: "select", options: list, initial });
const text = (key, initial = "") => ({ key, label: `${K}.Field.${key}`, type: "text", initial });

const damageScopes = [...scoped("Reach", ["all", "melee", "ranged", "spell"]), ...elementOptions, ...speciesOptions];
const isLocal = value => value.local === "item";
const attackRoll = value => TRIGGER.damageRoll({ local: isLocal(value), itemGroups: ["attack"] });

export const elementText = id => t(`${K}.Element.${id}`);
export const ofElement = id => t(`${K}.OfElement.${id}`);
export const speciesText = id => t(`${K}.Species.${id}`);
export const statusText = id => t(STATUS_LABEL[id]);
const resourceText = id => t(`${K}.Resource.${id}`);
const attributeText = id => t(attributeOptions.find(o => o.value === id).label);
const signed = n => (n < 0 ? `−${Math.abs(n)}` : `+${n}`);
const say = (key, data) => t(`${K}.${key}`, data);
const damageText = (key, scope, n) => {
  if (scope in ELEMENTS) return say(`${key}Element`, { n, of: ofElement(scope) });
  if (scope in SPECIES) return say(`${key}Species`, { n, species: speciesText(scope) });
  return say(key, { n }) + (scope === "all" ? "" : ` ${say(`Of.${scope}`)}`);
};

const AFFINITY = {
  rs: ["", MODE.CUSTOM, "upgrade"],
  vu: ["", MODE.CUSTOM, "downgrade"],
  im: [".current", MODE.UPGRADE, "2"],
  ab: [".current", MODE.UPGRADE, "3"]
};
// a chave muda conforme o tipo do item, escudo não ataca
const OWN = {
  damage: { weapon: "damage.value", basic: "damage.value", customWeapon: "damage.value" },
  accuracy: { weapon: "accuracy.value", basic: "accuracy.value", customWeapon: "accuracy" },
  type: { weapon: "damageType.value", basic: "damageType.value", customWeapon: "damage.type" },
  defense: { weapon: "defense", customWeapon: "defense" }
};
const ownKey = (stat, type) => OWN[stat][type] ?? null;
const categoryText = id => t(categoryOptions.find(o => o.value === id).label).toLowerCase();

const PASSIVES = {
  ownDamage: {
    icon: "fa-solid fa-khanda",
    fields: [number("amount", 20, 2, -10)],
    own: { damage: v => [v.amount, MODE.ADD] },
    text: (v, brief) => say(brief ? "Passive.damage" : "Passive.ownDamage", { n: signed(v.amount) })
  },
  ownAccuracy: {
    icon: "fa-solid fa-bullseye",
    fields: [number("amount", 5, 1, -3)],
    own: { accuracy: v => [v.amount, MODE.ADD] },
    text: (v, brief) => say(brief ? "Passive.precision" : "Passive.ownAccuracy", { n: signed(v.amount) })
  },
  ownType: {
    icon: "fa-solid fa-wand-sparkles",
    fields: [select("element", elementOptions, "fire")],
    own: { type: v => [v.element, MODE.OVERRIDE] },
    text: v => say("Passive.ownType", { of: ofElement(v.element) })
  },
  damage: {
    icon: "fa-solid fa-burst",
    fields: [number("amount", 20, 3, -10), select("scope", damageScopes)],
    changes: v => [change(`bonuses.damage.${v.scope}`, v.amount)],
    text: v => damageText("Passive.damage", v.scope, signed(v.amount))
  },
  guard: {
    icon: "fa-solid fa-shield-halved",
    fields: [number("amount", 20, 3, -10), select("scope", damageScopes)],
    changes: v => [change(`bonuses.incomingDamage.${v.scope}`, -v.amount)],
    text: v => damageText(v.amount < 0 ? "Passive.exposed" : "Passive.guard", v.scope, Math.abs(v.amount))
  },
  accuracy: {
    icon: "fa-solid fa-crosshairs",
    fields: [
      number("amount", 5, 1, -3),
      select(
        "scope",
        scoped("Check", ["all", "accuracyCheck", "accuracyMelee", "accuracyRanged", "magicCheck", "opposedCheck", "openCheck"]),
        "accuracyCheck"
      )
    ],
    changes: v => [change(`bonuses.accuracy.${v.scope}`, v.amount)],
    text: v => say("Passive.accuracy", { n: signed(v.amount), scope: say(`Check.${v.scope}`) })
  },
  defense: {
    icon: "fa-solid fa-shield",
    fields: [number("amount", 10, 1, -5), select("scope", scoped("Defense", ["def", "mdef", "init"]))],
    changes: v => [change(`derived.${v.scope}.bonus`, v.amount)],
    text: v => say("Passive.defense", { n: signed(v.amount), scope: say(`Defense.${v.scope}`) })
  },
  resource: {
    icon: "fa-solid fa-heart",
    fields: [number("amount", 100, 10, -50), select("resource", resourceOptions)],
    changes: v => [change(`resources.${v.resource}.bonus`, v.amount)],
    text: v => say("Passive.resource", { n: signed(v.amount), resource: resourceText(v.resource) })
  },
  affinity: {
    icon: "fa-solid fa-yin-yang",
    fields: [select("level", scoped("Affinity", ["rs", "im", "ab", "vu"])), select("element", elementOptions, "fire")],
    changes: v => {
      const [suffix, mode, value] = AFFINITY[v.level];
      return [change(`affinities.${v.element}${suffix}`, value, mode)];
    },
    text: v => say(`Passive.${v.level}`, { element: elementText(v.element), of: ofElement(v.element) })
  },
  immunity: {
    icon: "fa-solid fa-hand-holding-medical",
    fields: [select("status", [...statusOptions, ...scoped("Status", ["all"])])],
    changes: v => (v.status === "all" ? STATUSES : [v.status]).map(id => change(`immunities.${id}.base`, "true", MODE.OVERRIDE)),
    text: v => (v.status === "all" ? say("Passive.immuneAll") : say("Passive.immune", { status: statusText(v.status) }))
  },
  attribute: {
    icon: "fa-solid fa-dice-d10",
    fields: [select("attribute", attributeOptions), select("way", scoped("Way", ["up", "down"]))],
    changes: v => [change(`attributes.${v.attribute}`, v.way === "up" ? "upgrade" : "downgrade", MODE.CUSTOM)],
    text: v => say(`Passive.attribute${v.way === "up" ? "Up" : "Down"}`, { attribute: attributeText(v.attribute) })
  },
  recovery: {
    icon: "fa-solid fa-hand-holding-heart",
    fields: [number("amount", 20, 3), select("resource", resourceOptions), select("side", scoped("Side", ["incoming", "outgoing"]))],
    changes: v => [change(`bonuses.${v.side}Recovery.${v.resource}`, v.amount)],
    text: v => say(`Passive.${v.side}`, { n: v.amount, resource: resourceText(v.resource) })
  },
  convert: {
    icon: "fa-solid fa-arrows-spin",
    fields: [select("scope", scoped("Convert", ["attack", "spell", "all"])), select("element", elementOptions, "fire")],
    changes: v => [change(`overrides.damageType.${v.scope}.normal`, v.element, MODE.OVERRIDE)],
    text: v => say(`Passive.convert.${v.scope}`, { of: ofElement(v.element) })
  },
  critical: {
    icon: "fa-solid fa-star",
    fields: [number("amount", 5, 5, 2)],
    changes: v => [{ key: "flags.projectfu.critThreshold.accuracyCheck.all", mode: MODE.OVERRIDE, value: String(v.amount) }],
    text: v => say("Passive.critical", { n: v.amount })
  },
  // só magias caras, senão as baratas saem de graça
  thrift: {
    icon: "fa-solid fa-droplet",
    fields: [number("amount", 10, 5)],
    rules: v => [rule(TRIGGER.spellCost({ atLeast: v.amount + 5 }), [ACTION.expense(-v.amount)])],
    text: v => say("Passive.thrift", { n: v.amount, least: v.amount + 5 })
  },
  pierce: {
    icon: "fa-solid fa-location-arrow",
    fields: [select("what", scoped("Pierce", ["resistances", "immunities", "all"])), select("local", localOptions)],
    rules: v => [
      rule(attackRoll(v), [
        ACTION.traits(
          "ignore-resistances",
          ...(v.what === "immunities" ? ["ignore-immunities"] : v.what === "all" ? ["ignore-immunities", "ignore-absorption"] : [])
        )
      ])
    ],
    text: v => say(isLocal(v) ? "Passive.pierceItem" : "Passive.pierce", { what: say(`Pierce.${v.what}`) })
  },
  leech: {
    icon: "fa-solid fa-droplet",
    fields: [select("local", localOptions)],
    rules: v => [rule(attackRoll(v), [ACTION.traits("absorb-half")])],
    text: v => say(isLocal(v) ? "Passive.leechItem" : "Passive.leech")
  },
  // blocos adicionais para qualidades oficiais de Fabula Ultima e receitas compostas
  ownDefense: {
    icon: "fa-solid fa-hat-wizard",
    fields: [select("defense", targetDefenseOptions, "mdef")],
    own: { defense: v => [v.defense, MODE.OVERRIDE] },
    text: v => say(`Passive.ownDefense.${v.defense}`)
  },
  mindStrike: {
    icon: "fa-solid fa-brain",
    fields: [select("local", localOptions)],
    rules: v => [rule(attackRoll(v), [ACTION.traits("mind-point-loss")])],
    text: v => say(isLocal(v) ? "Passive.mindStrikeItem" : "Passive.mindStrike")
  },
  spellElementDamage: {
    icon: "fa-solid fa-fire-flame-simple",
    fields: [number("amount", 20, 5), select("element", elementOptions, "fire")],
    rules: v => [rule(TRIGGER.damageRoll({ itemGroups: ["spell"], damageTypes: [v.element] }), [ACTION.extraDamage(v.amount)])],
    text: v => say("Passive.spellElementDamage", { n: signed(v.amount), of: ofElement(v.element) })
  },
  spellHeal: {
    icon: "fa-solid fa-hand-holding-medical",
    fields: [number("amount", 20, 5)],
    rules: v => [rule(TRIGGER.healRoll(), [ACTION.extraResource(v.amount)], { predicates: [PREDICATE.spell()], selector: "self" })],
    text: v => say("Passive.spellHeal", { n: v.amount })
  },
  spellStatus: {
    icon: "fa-solid fa-book-skull",
    fields: [select("status", statusOptions)],
    rules: v => [
      rule(TRIGGER.check({ checkTypes: ["magic"], itemGroups: ["spell"] }), [ACTION.status(v.status)], {
        predicates: [PREDICATE.spell({ offensive: "true" })],
        selector: "initial"
      })
    ],
    text: v => say("Passive.spellStatus", { status: statusText(v.status) })
  },
  weaponAccuracy: {
    icon: "fa-solid fa-crosshairs",
    fields: [number("amount", 5, 1, -3), select("category", categoryOptions, "dagger")],
    changes: v => [change(`bonuses.accuracy.${v.category}`, v.amount)],
    text: v => say("Passive.weaponAccuracy", { n: signed(v.amount), category: categoryText(v.category) })
  },
  weaponDamage: {
    icon: "fa-solid fa-khanda",
    fields: [number("amount", 20, 5, -10), select("category", categoryOptions, "brawling")],
    changes: v => [change(`bonuses.damage.${v.category}`, v.amount)],
    text: v => say("Passive.weaponDamage", { n: signed(v.amount), category: categoryText(v.category) })
  },
  opposedAttr: {
    icon: "fa-solid fa-scale-balanced",
    fields: [number("amount", 5, 2), select("attribute", attributeOptions, "wlp")],
    rules: v => [rule(TRIGGER.rolling(["opposed"]), [ACTION.bonus(v.amount)], { predicates: [PREDICATE.uses(v.attribute)], selector: "self" })],
    text: v => say("Passive.opposedAttr", { n: signed(v.amount), attribute: attributeText(v.attribute) })
  },
  potionBoost: {
    icon: "fa-solid fa-flask",
    fields: [number("amount", 20, 5), select("brew", brewOptions, "potionHp")],
    rules: v => {
      const map = {
        potionHp: [
          TRIGGER.consumable(["potion", "restore", "hit-point"], "all"),
          TRIGGER.consumable(["magisphere", "restore", "hit-point"], "all")
        ],
        potionMp: [
          TRIGGER.consumable(["potion", "restore", "mind-point"], "all"),
          TRIGGER.consumable(["magisphere", "restore", "mind-point"], "all")
        ],
        potionDmg: [TRIGGER.consumable(["potion", "damage"], "all")],
        shard: [TRIGGER.consumable(["elemental-shard"], "any")]
      };
      return (map[v.brew] ?? map.potionHp).map(tr => rule(tr, [ACTION.brew(v.amount)], { selector: "self" }));
    },
    text: v => say(`Passive.potionBoost.${v.brew}`, { n: v.amount })
  },
  titanSlayer: {
    icon: "fa-solid fa-crown",
    fields: [number("amount", 20, 6), select("local", localOptions)],
    rules: v => [
      rule(TRIGGER.striking({ local: isLocal(v) }), [ACTION.extraDamage(v.amount)], {
        predicates: [PREDICATE.rank(["elite", "champion"])],
        selector: "initial"
      })
    ],
    text: v => say(isLocal(v) ? "Passive.titanSlayerItem" : "Passive.titanSlayer", { n: signed(v.amount) })
  }
};

// quiet: evento sem mensagem no chat, não tem onde pôr botão
const local = select("local", localOptions);
const CALM = ["recover", "lose", "damage", "status", "cleanse", "say"];
const WHEN = {
  cause: {
    icon: "fa-solid fa-hand-fist",
    fields: [local],
    who: ["self", "target"],
    then: ["extra", "recover", "lose", "status", "say"],
    if: ["foe", "species", "rank", "bond", "self", "element", "weakness"],
    foe: "initial"
  },
  hurt: {
    icon: "fa-solid fa-heart-crack",
    fields: [],
    who: ["self", "source"],
    then: ["reduce", "retaliate", "recover", "lose", "status", "say"],
    if: ["foe", "species", "self", "element", "weakness"],
    foe: "source"
  },
  hit: {
    icon: "fa-solid fa-bullseye",
    fields: [local],
    who: ["target", "self"],
    then: ["status", "recover", "lose", "say"],
    if: ["foe", "species", "rank", "bond", "self", "count", "parity"],
    foe: "initial",
    outcome: "success"
  },
  crit: {
    icon: "fa-solid fa-star",
    fields: [local],
    who: ["target", "self"],
    then: ["extra", "status", "recover", "lose", "say"],
    if: ["foe", "species", "rank", "bond", "self", "count"],
    foe: "initial",
    outcome: "critical"
  },
  fumble: {
    icon: "fa-solid fa-dice-one",
    fields: [local],
    who: ["self"],
    then: ["recover", "lose", "status", "say"],
    if: ["self"],
    outcome: "fumble"
  },
  spell: {
    icon: "fa-solid fa-hat-wizard",
    fields: [],
    who: ["target", "self"],
    then: ["status", "recover", "lose", "say"],
    if: ["foe", "species", "rank", "bond", "self", "count"],
    foe: "initial"
  },
  turnStart: {
    icon: "fa-solid fa-hourglass-start",
    fields: [],
    who: ["self", "scene"],
    then: CALM,
    if: ["self"],
    quiet: true,
    event: "startOfTurn"
  },
  turnEnd: {
    icon: "fa-solid fa-hourglass-end",
    fields: [],
    who: ["self", "scene"],
    then: CALM,
    if: ["self"],
    quiet: true,
    event: "endOfTurn"
  },
  roundStart: {
    icon: "fa-solid fa-rotate",
    fields: [],
    who: ["self", "scene"],
    then: CALM,
    if: ["self"],
    quiet: true,
    event: "startOfRound"
  },
  combatStart: {
    icon: "fa-solid fa-flag",
    fields: [],
    who: ["self", "scene"],
    then: CALM,
    if: ["self"],
    quiet: true,
    event: "startOfCombat"
  },
  combatEnd: {
    icon: "fa-solid fa-flag-checkered",
    fields: [],
    who: ["self"],
    then: ["recover", "lose", "say"],
    if: ["self"],
    quiet: true,
    event: "endOfCombat"
  },
  crisis: { icon: "fa-solid fa-heart-pulse", fields: [], who: ["self", "scene"], then: CALM, if: ["self"], quiet: true },
  afflicted: {
    icon: "fa-solid fa-skull",
    fields: [select("status", statusOptions)],
    who: ["self"],
    then: ["recover", "lose", "cleanse", "say"],
    if: ["self"],
    quiet: true
  }
};
const CHECKS = ["hit", "crit", "fumble", "spell"];

function triggerOf(when, conditions) {
  const at = conditions.find(c => c.id === "element")?.element ?? "";
  const affinity = conditions.some(c => c.id === "weakness") ? "vulnerability" : "";
  switch (when.id) {
    case "cause":
      return {
        early: TRIGGER.striking({ local: isLocal(when), damageType: at, affinity }),
        late: at || affinity ? null : TRIGGER.wounded({ local: isLocal(when) })
      };
    case "hurt":
      return { early: TRIGGER.struck({ damageType: at, affinity }) };
    case "spell":
      return { early: TRIGGER.check({ checkTypes: [], itemGroups: ["spell"] }) };
    case "crisis":
      return { early: TRIGGER.status("crisis") };
    case "afflicted":
      return { early: TRIGGER.status(when.status) };
  }
  if (CHECKS.includes(when.id)) return { early: TRIGGER.check({ local: isLocal(when) }) };
  return { early: TRIGGER.combat(WHEN[when.id].event) };
}

const IF = {
  foe: {
    icon: "fa-solid fa-skull-crossbones",
    fields: [select("state", conditionOptions)],
    predicate: (v, { foe }) => PREDICATE.effect(foe, v.state),
    text: v => (v.state === "crisis" ? say("If.foeCrisis") : say("If.foe", { status: statusText(v.state) }))
  },
  species: {
    icon: "fa-solid fa-paw",
    fields: [select("species", speciesOptions)],
    predicate: (v, { foe }) => PREDICATE.species(foe, v.species),
    text: v => say("If.species", { species: say(`Kin.${v.species}`) })
  },
  rank: {
    icon: "fa-solid fa-crown",
    fields: [select("rank", scoped("Rank", ["boss", "elite", "champion"]), "boss")],
    predicate: v => PREDICATE.rank(v.rank === "boss" ? ["elite", "champion"] : [v.rank]),
    text: v => say(`If.rank.${v.rank}`)
  },
  bond: { icon: "fa-solid fa-heart", fields: [], predicate: () => PREDICATE.bond(), text: () => say("If.bond") },
  self: {
    icon: "fa-solid fa-user",
    fields: [select("state", conditionOptions)],
    predicate: v => PREDICATE.effect("self", v.state),
    text: v => (v.state === "crisis" ? say("If.selfCrisis") : say("If.self", { status: statusText(v.state) }))
  },
  element: {
    icon: "fa-solid fa-fire",
    fields: [select("element", elementOptions, "fire")],
    text: v => say("If.element", { of: ofElement(v.element) })
  },
  weakness: { icon: "fa-solid fa-crack", fields: [], text: (v, { when }) => say(when.id === "hurt" ? "If.weaknessSelf" : "If.weakness") },
  count: {
    icon: "fa-solid fa-users",
    fields: [select("count", scoped("Count", ["single", "multiple"]))],
    predicate: v => PREDICATE.targeting(v.count),
    text: v => say(`If.${v.count}`)
  },
  parity: { icon: "fa-solid fa-dice", fields: [select("parity", scoped("Parity", ["even", "odd"]))], text: v => say(`If.${v.parity}`) }
};

// inline: texto com o botão do sistema
const THEN = {
  recover: {
    icon: "fa-solid fa-heart-circle-plus",
    fields: [number("amount", 100, 5), select("resource", resourceOptions)],
    who: ["self", "target", "scene"],
    action: v => ACTION.resource(v.resource, v.amount),
    inline: v => `@GAIN[${v.amount} ${v.resource}]`
  },
  lose: {
    icon: "fa-solid fa-heart-circle-minus",
    fields: [number("amount", 100, 5), select("resource", resourceOptions)],
    who: ["self", "target", "source", "scene"],
    action: v => ACTION.resource(v.resource, -v.amount),
    inline: v => `@LOSS[${v.amount} ${v.resource}]`
  },
  extra: { icon: "fa-solid fa-burst", fields: [number("amount", 50, 5)], who: ["target"], action: v => ACTION.extraDamage(v.amount) },
  reduce: { icon: "fa-solid fa-shield-halved", fields: [number("amount", 50, 3)], who: ["self"] },
  retaliate: {
    icon: "fa-solid fa-bolt-lightning",
    fields: [number("amount", 50, 5), select("element", elementOptions, "fire")],
    who: ["source"],
    action: v => ACTION.damage(v.amount, v.element)
  },
  damage: {
    icon: "fa-solid fa-explosion",
    fields: [number("amount", 50, 5), select("element", elementOptions, "fire")],
    who: ["self", "scene"],
    action: v => ACTION.damage(v.amount, v.element)
  },
  status: {
    icon: "fa-solid fa-biohazard",
    fields: [
      select("status", [
        ...statusOptions,
        ...options([
          ["guard", "FU.Guard"],
          ["barrier", "FU.Barrier"],
          ["aura", "FU.Aura"]
        ])
      ])
    ],
    who: ["self", "target", "source", "scene"],
    action: v => ACTION.status(v.status),
    inline: v => `@EFFECT[${v.status}]`
  },
  cleanse: { icon: "fa-solid fa-broom", fields: [], who: ["self"], action: () => ACTION.cleanse() },
  say: { icon: "fa-solid fa-comment", fields: [text("text")], who: ["self", "target", "source", "scene"] }
};
const BOONS = { guard: "FU.Guard", barrier: "FU.Barrier", aura: "FU.Aura" };

const thenText = (v, who) => {
  if (v.id === "say") return v.text;
  const data = {
    n: v.amount,
    resource: v.resource && resourceText(v.resource),
    of: v.element && ofElement(v.element),
    status: v.status && t(BOONS[v.status] ?? STATUS_LABEL[v.status])
  };
  if (v.id === "status" && v.status in BOONS) return say(`Then.boon.${who}`, data);
  return say(["extra", "reduce", "retaliate", "cleanse"].includes(v.id) ? `Then.${v.id}` : `Then.${v.id}.${who}`, data);
};

const entries = (group, list) =>
  Object.entries(list).map(([id, b]) => ({
    id,
    label: `${K}.Label.${group}.${id}`,
    icon: b.icon,
    fields: b.fields,
    ...(b.then ? { allows: { who: b.who, then: b.then, if: b.if } } : b.who ? { allows: { who: b.who } } : {})
  }));
const plain = (group, ids) => ids.map(id => ({ id, label: `${K}.${group}.${id}`, icon: "", fields: [] }));
export const COMPOSER = Object.freeze({
  passives: entries("passives", PASSIVES),
  when: entries("when", WHEN),
  if: entries("if", IF),
  then: entries("then", THEN),
  who: plain("Who", ["self", "target", "source", "scene"]),
  durations: plain("Duration", ["none", "endOfTurn", "startOfTurn", "endOfRound", "endOfScene", "rest"])
});

// brief: texto curto pra tabela de graus
export const passiveText = (v, brief = false) => passiveBlock(v.id).text(v, brief);
export const whenText = v =>
  say(
    CHECKS.includes(v.id) || v.id === "cause" ? `When.${v.id}${isLocal(v) ? "Item" : ""}` : `When.${v.id}`,
    v.status ? { status: statusText(v.status) } : {}
  );
export const ifText = (v, when) => IF[v.id].text(v, { when });
export { thenText };

// Blocos internos usados pelas qualidades progressivas e pela Têmpera (ficam fora do Compositor do jogador).
const BOON_OR_STATUS = Object.freeze({
  ...STATUS_LABEL,
  guard: "FU.Guard",
  barrier: "FU.Barrier",
  aura: "FU.Aura"
});
const anyStatusText = id => t(BOON_OR_STATUS[id] ?? STATUS_LABEL[id] ?? id);

function qualityTriggerRules(v, actions, defaultSelector = "initial") {
  const loc = isLocal(v);
  const sel = v.who || defaultSelector;
  const extraPreds = [
    ...(v.species ? [PREDICATE.species(sel === "source" ? "source" : "initial", v.species)] : []),
    ...(v.rank ? [PREDICATE.rank(v.rank === "boss" ? ["elite", "champion"] : [v.rank])] : []),
    ...(v.status && !["spellStatus", "status"].includes(v.on) ? [PREDICATE.effect("initial", v.status)] : [])
  ];
  const mk = (trigger, preds = [], selector = sel) => [rule(trigger, actions, { predicates: [...preds, ...extraPreds], selector })];
  switch (v.on) {
    case "strike":
      return mk(TRIGGER.striking({ local: loc }));
    case "crit":
      return mk(TRIGGER.check({ local: loc, checkTypes: ["accuracy"] }), [PREDICATE.check({ outcome: "critical" })]);
    case "evenOrCrit":
      return [
        ...mk(TRIGGER.check({ local: loc, checkTypes: ["accuracy"] }), [PREDICATE.check({ outcome: "critical" })]),
        ...mk(TRIGGER.check({ local: loc, checkTypes: ["accuracy"] }), [PREDICATE.check({ outcome: "success", parity: "even" })])
      ];
    case "weakness":
      return mk(TRIGGER.striking({ local: loc, affinity: "vulnerability" }));
    case "spell":
      return mk(TRIGGER.striking({ itemGroups: ["spell"] }));
    case "spellSingle":
      return mk(TRIGGER.striking({ itemGroups: ["spell"] }), [PREDICATE.targeting("single")]);
    case "spellCrit":
      return mk(TRIGGER.check({ checkTypes: ["magic"], itemGroups: ["spell"] }), [
        PREDICATE.spell({ offensive: "true" }),
        PREDICATE.check({ outcome: "critical" })
      ]);
    case "spellEvenOrCrit":
      return [
        ...mk(TRIGGER.check({ checkTypes: ["magic"], itemGroups: ["spell"] }), [
          PREDICATE.spell({ offensive: "true" }),
          PREDICATE.check({ outcome: "critical" })
        ]),
        ...mk(TRIGGER.check({ checkTypes: ["magic"], itemGroups: ["spell"] }), [
          PREDICATE.spell({ offensive: "true" }),
          PREDICATE.check({ outcome: "success", parity: "even" })
        ])
      ];
    case "element":
      return mk(TRIGGER.striking({ damageType: v.element }));
    case "elementWeakness":
      return mk(TRIGGER.striking({ damageType: v.element, affinity: "vulnerability" }));
    case "guard":
      return mk(TRIGGER.status("guard"), [], "self");
    case "combatStart":
      return mk(TRIGGER.combat("startOfCombat"), [], "self");
    case "oddRound":
      return mk(TRIGGER.round("odd"), [], "self");
    case "turnEnd":
      return mk(TRIGGER.combat("endOfTurn"), [], "self");
    case "crisis":
      return mk(TRIGGER.status("crisis"), [], "self");
    case "crisisTurnEnd":
      return mk(TRIGGER.combat("endOfTurn"), [PREDICATE.effect("self", "crisis")], "self");
    case "struck":
      return mk(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [], sel);
    case "struckGuard":
      return mk(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [PREDICATE.effect("self", "guard")], sel);
    case "struckElement":
      return mk(TRIGGER.struck({ damageType: v.element, itemGroups: ["attack", "spell"] }), [], sel);
    case "struckPhysGuard":
      return mk(TRIGGER.struck({ damageType: "physical", itemGroups: ["attack"] }), [PREDICATE.effect("self", "guard")], sel);
    case "struckSpecies":
      return mk(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [], sel);
    case "struckCrisis":
      return mk(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [PREDICATE.effect("self", "crisis")], sel);
    case "foeMiss":
      return mk(TRIGGER.resolved(["accuracy"], "target"), [PREDICATE.check({ outcome: "failure", quantifier: "all" })], sel);
    case "foeMissAny":
      return mk(TRIGGER.resolved(["accuracy", "magic"], "target"), [PREDICATE.check({ outcome: "failure", quantifier: "all" })], sel);
    case "foeCrit":
      return mk(TRIGGER.resolved(["accuracy"], "target"), [PREDICATE.check({ outcome: "critical" })], sel);
    case "healAlly":
      return mk(TRIGGER.healed({ resource: "hp", eventRelation: "source" }), [PREDICATE.ally()], sel);
    case "healSpell":
      return mk(TRIGGER.healed({ resource: "hp", eventRelation: "source", itemGroups: ["spell"] }), [], sel);
    case "healSpellCrisis":
      return mk(TRIGGER.healed({ resource: "hp", eventRelation: "source", itemGroups: ["spell"] }), [PREDICATE.effect("initial", "crisis")], sel);
    case "healedHp":
      return mk(TRIGGER.healed({ resource: "hp", eventRelation: "target", changeThreshold: 8 }), [], "self");
    case "healedHpCrisis":
      return mk(TRIGGER.healed({ resource: "hp", eventRelation: "target", changeThreshold: 8 }), [PREDICATE.effect("self", "crisis")], "self");
    case "healedMp":
      return mk(TRIGGER.healed({ resource: "mp", eventRelation: "target", changeThreshold: 5 }), [], "self");
    case "spentMp":
      return mk(TRIGGER.spent({ resource: "mp", changeThreshold: 15 }), [], "self");
    case "opposedWin":
      return mk(TRIGGER.resolved(["opposed"]), [PREDICATE.check({ outcome: "success" })], "self");
    case "magicCrit":
      return mk(TRIGGER.resolved(["magic"]), [PREDICATE.check({ outcome: "critical" })], "self");
    case "shard":
      return mk(TRIGGER.striking(), [PREDICATE.traits(["elemental-shard"])], "initial");
    case "potionHp":
      return [
        rule(TRIGGER.consumable(["potion", "restore", "hit-point"], "all"), actions, { selector: "self" }),
        rule(TRIGGER.consumable(["magisphere", "restore", "hit-point"], "all"), actions, { selector: "self" })
      ];
    case "potionMp":
      return [
        rule(TRIGGER.consumable(["potion", "restore", "mind-point"], "all"), actions, { selector: "self" }),
        rule(TRIGGER.consumable(["magisphere", "restore", "mind-point"], "all"), actions, { selector: "self" })
      ];
    default:
      return [];
  }
}

function recoverRule(v, env) {
  const loc = isLocal(v);
  const act = [ACTION.resource(v.resource, v.amount)];
  const quiet = (trigger, preds = [], selector = "self") => {
    const label = `${v.amount > 0 ? "+" : ""}${v.amount} ${resourceText(v.resource)}`;
    const head = `<strong>${escapeHTML(env?.name || "")}:</strong> ${escapeHTML(label)}`;
    const btn = v.amount >= 0 ? `@GAIN[${v.amount} ${v.resource}]` : `@LOSS[${Math.abs(v.amount)} ${v.resource}]`;
    const auto = !!env?.auto;
    return [
      { ...rule(trigger, [ACTION.message(head), ...act], { predicates: preds, selector, enabled: auto }), mode: "auto" },
      { ...rule(trigger, [ACTION.message(`${head} ${btn}`)], { predicates: preds, selector, enabled: !auto }), mode: "manual" }
    ];
  };
  switch (v.on) {
    case "selfCrisis":
      return [rule(TRIGGER.wounded({ local: loc }), act, { predicates: [PREDICATE.enemy(), PREDICATE.effect("self", "crisis")], selector: "self" })];
    case "foeCrisis":
      return [rule(TRIGGER.wounded({ local: loc }), act, { predicates: [PREDICATE.enemy(), PREDICATE.effect("initial", "crisis")], selector: "self" })];
    case "boss":
      return [rule(TRIGGER.wounded({ local: loc }), act, { predicates: [PREDICATE.enemy(), PREDICATE.rank(["elite", "champion"])], selector: "self" })];
    case "weakness":
      return [rule(TRIGGER.striking({ local: loc, affinity: "vulnerability" }), act, { selector: "self" })];
    case "elementWeakness":
      return [rule(TRIGGER.striking({ damageType: v.element, affinity: "vulnerability" }), act, { selector: "self" })];
    case "spellStatus":
      return [rule(TRIGGER.striking({ itemGroups: ["spell"] }), act, { predicates: [PREDICATE.effect("initial", v.status)], selector: "self" })];
    case "spellCrit":
      return quiet(TRIGGER.resolved(["magic"]), [PREDICATE.spell({ offensive: "true" }), PREDICATE.check({ outcome: "critical" })]);
    case "magicCrit":
      return quiet(TRIGGER.resolved(["magic"]), [PREDICATE.check({ outcome: "critical" })]);
    case "nonAttackCrit":
      return quiet(TRIGGER.resolved(["open", "opposed", "group", "support", "attribute"]), [PREDICATE.check({ outcome: "critical" })]);
    case "opposedGroupWin":
      return quiet(TRIGGER.resolved(["opposed", "group"]), [PREDICATE.check({ outcome: "success" })]);
    case "opposedWin":
      return quiet(TRIGGER.resolved(["opposed"]), [PREDICATE.check({ outcome: "success" })]);
    case "guard":
      return quiet(TRIGGER.status("guard"));
    case "combatStart":
      return quiet(TRIGGER.combat("startOfCombat"));
    case "combatEnd":
      return quiet(TRIGGER.combat("endOfCombat"));
    case "crisis":
      return quiet(TRIGGER.status("crisis"));
    case "crisisTurnStart":
      return quiet(TRIGGER.combat("startOfTurn"), [PREDICATE.effect("self", "crisis")]);
    case "crisisTurnEnd":
      return quiet(TRIGGER.combat("endOfTurn"), [PREDICATE.effect("self", "crisis")]);
    case "struckElement":
      return quiet(TRIGGER.struck({ damageType: v.element, itemGroups: ["attack", "spell"] }));
    case "struckSpell":
      return quiet(TRIGGER.struck({ itemGroups: ["spell"] }));
    case "struckSpecies":
      return quiet(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [PREDICATE.species("source", v.species)]);
    case "foeMissAny":
      return quiet(TRIGGER.resolved(["accuracy", "magic"], "target"), [PREDICATE.check({ outcome: "failure", quantifier: "all" })]);
    case "spentMp":
      return quiet(TRIGGER.spent({ resource: "mp", changeThreshold: 15 }));
    case "healAlly":
      return quiet(TRIGGER.healed({ resource: "hp", eventRelation: "source" }), [PREDICATE.ally()]);
    case "healSpell":
      return quiet(TRIGGER.healed({ resource: "hp", eventRelation: "source", itemGroups: ["spell"] }));
    case "potionHp":
      return [
        ...quiet(TRIGGER.consumable(["potion", "restore", "hit-point"], "all")),
        ...quiet(TRIGGER.consumable(["magisphere", "restore", "hit-point"], "all"))
      ];
    case "potionMp":
      return [
        ...quiet(TRIGGER.consumable(["potion", "restore", "mind-point"], "all")),
        ...quiet(TRIGGER.consumable(["magisphere", "restore", "mind-point"], "all"))
      ];
    default:
      return [];
  }
}

const onLabel = v => {
  const key =
    v.on === "strike"
      ? v.species
        ? "strikeSpecies"
        : v.rank
          ? "strikeBoss"
          : v.status === "crisis"
            ? "strikeCrisis"
            : "strike"
      : v.on;
  return say(`QOn.${key}`, {
    element: v.element ? elementText(v.element) : "",
    of: v.element ? ofElement(v.element) : "",
    species: v.species ? speciesText(v.species) : "",
    status: v.status ? anyStatusText(v.status) : ""
  });
};

const QUALITY_BLOCKS = {
  applyAilment: {
    icon: "fa-solid fa-sparkles",
    fields: [text("ailment"), text("on", "strike"), text("who", "initial"), select("local", localOptions, "item"), text("element"), text("species"), text("rank"), text("status")],
    rules: v => qualityTriggerRules(v, [ACTION.status(ailmentUuid(v.ailment))], v.who || "initial"),
    text: (v, brief) => {
      const info = ailmentInfo(v.ailment);
      const label = info ? `${info.name} (${info.brief})` : v.ailment;
      const key = v.who === "self" ? "QBlock.gainAilment" : "QBlock.applyAilment";
      return say(brief ? `${key}Brief` : key, { on: onLabel(v), name: info?.name ?? v.ailment, brief: info?.brief ?? "", full: label });
    }
  },
  applyStatus: {
    icon: "fa-solid fa-biohazard",
    fields: [text("status", "slow"), text("on", "crit"), text("who", "initial"), select("local", localOptions, "item"), text("element"), text("species"), text("rank")],
    rules: v => qualityTriggerRules(v, [ACTION.status(v.status)], v.who || "initial"),
    text: (v, brief) => {
      const key = v.who === "self" ? "QBlock.gainStatus" : "QBlock.applyStatus";
      return say(brief ? `${key}Brief` : key, { on: onLabel(v), status: anyStatusText(v.status) });
    }
  },
  stripBoon: {
    icon: "fa-solid fa-shield-slash",
    fields: [text("boon", "guard"), text("on", "strike"), text("who", "initial"), select("local", localOptions, "item"), text("element"), text("species"), text("rank"), text("status")],
    rules: v => qualityTriggerRules(v, [ACTION.cleanse(v.boon)], v.who || "initial"),
    text: (v, brief) => say(brief ? "QBlock.stripBoonBrief" : "QBlock.stripBoon", { on: onLabel(v), boon: anyStatusText(v.boon) })
  },
  selfCleanse: {
    icon: "fa-solid fa-broom",
    fields: [text("status"), text("on", "crit"), text("who", "self"), select("local", localOptions, "item")],
    rules: v => qualityTriggerRules(v, [ACTION.cleanse(v.status || "")], v.who || "self"),
    text: (v, brief) => {
      const target = v.status ? anyStatusText(v.status) : say("QBlock.allStatuses");
      const key = v.who === "initial" ? "QBlock.cleanseTarget" : "QBlock.cleanseSelf";
      return say(brief ? `${key}Brief` : key, { on: onLabel(v), status: target });
    }
  },
  critExtra: {
    icon: "fa-solid fa-star",
    fields: [number("amount", 20, 2), select("local", localOptions, "item")],
    rules: v => [
      rule(TRIGGER.damageRoll({ local: isLocal(v), itemGroups: ["attack"] }), [ACTION.extraDamage(v.amount)], {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "initial"
      })
    ],
    text: (v, brief) => say(brief ? "QBlock.critExtraBrief" : "QBlock.critExtra", { n: signed(v.amount) })
  },
  evenDamage: {
    icon: "fa-solid fa-dice",
    fields: [number("amount", 20, 2), select("local", localOptions, "item")],
    rules: v => [
      rule(TRIGGER.damageRoll({ local: isLocal(v), itemGroups: ["attack"] }), [ACTION.extraDamage(v.amount)], {
        predicates: [PREDICATE.check({ outcome: "success", parity: "even" })],
        selector: "initial"
      })
    ],
    text: (v, brief) => say(brief ? "QBlock.evenDamageBrief" : "QBlock.evenDamage", { n: signed(v.amount) })
  },
  vsStatusDamage: {
    icon: "fa-solid fa-burst",
    fields: [number("amount", 20, 2), text("status", "guard"), text("scope", "attack"), select("local", localOptions, "item")],
    rules: v => [
      rule(
        TRIGGER.striking({ local: v.scope === "attack" && isLocal(v), itemGroups: v.scope === "spell" ? ["spell"] : [] }),
        [ACTION.extraDamage(v.amount)],
        { predicates: [PREDICATE.effect("initial", v.status)], selector: "initial" }
      )
    ],
    text: (v, brief) =>
      say(brief ? "QBlock.vsStatusDamageBrief" : "QBlock.vsStatusDamage", {
        n: signed(v.amount),
        status: anyStatusText(v.status)
      })
  },
  condPierce: {
    icon: "fa-solid fa-location-arrow",
    fields: [select("what", scoped("Pierce", ["resistances", "immunities"]), "resistances"), text("on", "crit"), select("local", localOptions, "item"), text("element"), text("species"), text("status")],
    rules: v => {
      const traits = v.what === "immunities" ? ["ignore-resistances", "ignore-immunities"] : ["ignore-resistances"];
      const loc = isLocal(v);
      const act = [ACTION.traits(...traits)];
      switch (v.on) {
        case "crit":
          return [rule(TRIGGER.damageRoll({ local: loc, itemGroups: ["attack"] }), act, { predicates: [PREDICATE.check({ outcome: "critical" })], selector: "initial" })];
        case "species":
          return [rule(TRIGGER.damageRoll({ local: loc, itemGroups: ["attack"] }), act, { predicates: [PREDICATE.species("initial", v.species)], selector: "initial" })];
        case "boss":
          return [rule(TRIGGER.damageRoll({ local: loc, itemGroups: ["attack"] }), act, { predicates: [PREDICATE.rank(["elite", "champion"])], selector: "initial" })];
        case "status":
          return [rule(TRIGGER.damageRoll({ local: loc, itemGroups: ["attack"] }), act, { predicates: [PREDICATE.effect("initial", v.status)], selector: "initial" })];
        case "crisis":
          return [rule(TRIGGER.damageRoll({ local: loc, itemGroups: ["attack"] }), act, { predicates: [PREDICATE.effect("initial", "crisis")], selector: "initial" })];
        case "spellStatus":
          return [rule(TRIGGER.damageRoll({ itemGroups: ["spell"] }), act, { predicates: [PREDICATE.effect("initial", v.status)], selector: "initial" })];
        case "spellSingle":
          return [rule(TRIGGER.damageRoll({ itemGroups: ["spell"] }), act, { predicates: [PREDICATE.targeting("single")], selector: "initial" })];
        case "spellCrit":
          return [rule(TRIGGER.damageRoll({ itemGroups: ["spell"] }), act, { predicates: [PREDICATE.check({ outcome: "critical" })], selector: "initial" })];
        case "element":
          return [rule(TRIGGER.damageRoll({ damageTypes: [v.element] }), act, { selector: "initial" })];
        case "shard":
          return [rule(TRIGGER.damageRoll(), act, { predicates: [PREDICATE.traits(["elemental-shard"])], selector: "initial" })];
        default:
          return [];
      }
    },
    text: (v, brief) => say(brief ? "QBlock.condPierceBrief" : "QBlock.condPierce", { on: onLabel(v), what: say(`Pierce.${v.what}`) })
  },
  condLeech: {
    icon: "fa-solid fa-droplet",
    fields: [text("on", "crit"), select("local", localOptions, "item")],
    rules: v => [
      rule(TRIGGER.damageRoll({ local: isLocal(v), itemGroups: ["attack"] }), [ACTION.traits("absorb-half")], {
        predicates: [v.on === "crit" ? PREDICATE.check({ outcome: "critical" }) : PREDICATE.effect("initial", "crisis")],
        selector: "initial"
      })
    ],
    text: (v, brief) => say(brief ? "QBlock.condLeechBrief" : "QBlock.condLeech", { on: onLabel(v) })
  },
  condRecover: {
    icon: "fa-solid fa-heart-circle-plus",
    fields: [select("resource", resourceOptions, "hp"), number("amount", 50, 2), text("on", "selfCrisis"), select("local", localOptions, "item"), text("element"), text("species"), text("status")],
    rules: (v, env) => recoverRule(v, env),
    text: (v, brief) =>
      say(brief ? "QBlock.condRecoverBrief" : "QBlock.condRecover", {
        on: onLabel(v),
        n: v.amount,
        resource: resourceText(v.resource)
      })
  },
  condDrain: {
    icon: "fa-solid fa-heart-circle-minus",
    fields: [select("resource", resourceOptions, "mp"), number("amount", 50, 2), text("on", "hit"), select("local", localOptions, "item"), text("status")],
    rules: v => {
      const act = [ACTION.resource(v.resource, -v.amount)];
      if (v.on === "struck") return [rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), act, { selector: "source" })];
      const preds = [PREDICATE.enemy(), ...(v.on === "status" ? [PREDICATE.effect("initial", v.status)] : [])];
      return [rule(TRIGGER.wounded({ local: isLocal(v) }), act, { predicates: preds, selector: "initial" })];
    },
    text: (v, brief) =>
      say(brief ? "QBlock.condDrainBrief" : "QBlock.condDrain", {
        on: onLabel(v),
        n: v.amount,
        resource: resourceText(v.resource)
      })
  },
  condCheckBonus: {
    icon: "fa-solid fa-crosshairs",
    fields: [number("amount", 5, 1), text("on", "magicSingle"), text("attribute")],
    rules: v => {
      const act = [ACTION.bonus(v.amount)];
      switch (v.on) {
        case "magicSingle":
          return [rule(TRIGGER.rolling(["magic"]), act, { predicates: [PREDICATE.targeting("single")], selector: "self" })];
        case "magicCrisis":
          return [rule(TRIGGER.rolling(["magic"]), act, { predicates: [PREDICATE.effect("initial", "crisis")], selector: "self" })];
        case "magicBoss":
          return [
            rule(TRIGGER.rolling(["magic"]), act, {
              predicates: [PREDICATE.rank(["elite", "champion"]), PREDICATE.effect("initial", "crisis", "none")],
              selector: "self"
            })
          ];
        case "openSupport":
          return [rule(TRIGGER.rolling(["open", "support"]), act, { selector: "self" })];
        case "openSupportGroup":
          return [rule(TRIGGER.rolling(["open", "support", "group"]), act, { selector: "self" })];
        case "opposedAttr":
          return [rule(TRIGGER.rolling(["opposed"]), act, { predicates: [PREDICATE.uses(v.attribute || "wlp")], selector: "self" })];
        default:
          return [];
      }
    },
    text: (v, brief) =>
      say(brief ? `QBlock.check.${v.on}Brief` : `QBlock.check.${v.on}`, {
        n: signed(v.amount),
        attribute: v.attribute ? attributeText(v.attribute) : ""
      })
  },
  condHealBonus: {
    icon: "fa-solid fa-hand-holding-heart",
    fields: [number("amount", 20, 2), text("on", "foeCrisis")],
    rules: v => [
      rule(TRIGGER.healRoll(), [ACTION.extraResource(v.amount)], {
        predicates: [PREDICATE.effect("initial", "crisis")],
        selector: "self"
      })
    ],
    text: (v, brief) => say(brief ? "QBlock.condHealBonusBrief" : "QBlock.condHealBonus", { n: signed(v.amount) })
  },
  crisisGuard: {
    icon: "fa-solid fa-chess-rook",
    fields: [number("amount", 20, 2)],
    rules: v => [
      rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [ACTION.extraDamage(-v.amount)], {
        predicates: [PREDICATE.effect("self", "crisis")],
        selector: "self"
      })
    ],
    text: (v, brief) => say(brief ? "QBlock.crisisGuardBrief" : "QBlock.crisisGuard", { n: v.amount })
  },
  itemThrift: {
    icon: "fa-solid fa-sack-dollar",
    fields: [number("amount", 3, 1), number("atLeast", 6, 3)],
    rules: v => [rule(TRIGGER.itemCost(v.atLeast), [ACTION.expense(-v.amount)], { selector: "self" })],
    text: (v, brief) => say(brief ? "QBlock.itemThriftBrief" : "QBlock.itemThrift", { n: v.amount, least: v.atLeast })
  }
};

const passiveBlock = id => PASSIVES[id] ?? QUALITY_BLOCKS[id] ?? RITES[id];

export function compilePassives(list, itemType = null, env = {}) {
  const out = { changes: [], rules: [], own: [], progress: null };
  for (const value of list) {
    const block = passiveBlock(value.id);
    out.progress ??= clockOf(value.id) || null;
    out.changes.push(...(block.changes?.(value) ?? []));
    out.rules.push(...(block.rules?.(value, env) ?? []));
    for (const [stat, get] of Object.entries(block.own ?? {})) {
      const key = ownKey(stat, itemType);
      if (key) out.own.push(change(key, ...get(value)));
    }
  }
  return out;
}

const SELECTOR = { self: "self", target: "initial", source: "source", scene: "scene" };

// Dano extra entra antes do cálculo e recuperar PV só depois, por isso pode sair mais de um gatilho.
export function compileTrigger({ when, if: conditions, then, who }, { name, auto }) {
  const block = WHEN[when.id];
  const { early, late } = triggerOf(when, conditions);
  const { foe } = block;
  const parity = conditions.find(c => c.id === "parity")?.parity ?? "";
  const filters = conditions.map(c => IF[c.id].predicate?.(c, { foe })).filter(Boolean);
  const outcome = block.outcome ? [PREDICATE.check({ outcome: block.outcome, parity })] : [];
  const selector = SELECTOR[who];
  const rules = [];
  const add = (trigger, actions, predicates, at = selector, extra = {}) =>
    actions.length &&
    rules.push({
      ...rule(trigger, actions, { predicates, selector: at, enabled: extra.enabled }),
      ...(extra.mode && { mode: extra.mode })
    });
  const words = v => escapeHTML(thenText(v, who));
  const headed = parts => `<strong>${escapeHTML(name)}:</strong> ${parts.join(". ")}`;
  const buttoned = v => words(v) + (THEN[v.id].inline ? ` ${THEN[v.id].inline(v)}` : "");
  const is =
    (...ids) =>
    v =>
      ids.includes(v.id);

  if (CHECKS.includes(when.id)) {
    // renderCheck repete a cada Impulso/rerrolagem, recuperar aqui contaria em dobro
    const extra = then.filter(is("extra"));
    if (extra.length)
      add(
        attackRoll(when),
        extra.map(v => THEN.extra.action(v)),
        [...outcome, ...filters],
        "initial"
      );
    const statuses = then.filter(v => v.id === "status" && who === "target");
    add(
      early,
      statuses.map(v => ACTION.status(v.status)),
      [...outcome, ...filters],
      "initial"
    );
    const rest = then.filter(v => !extra.includes(v) && !statuses.includes(v));
    if (rest.length) add(early, [ACTION.message(headed(rest.map(buttoned)))], [...outcome, ...filters]);
    return rules;
  }

  if (block.quiet) {
    // com a automação desligada a ação de recurso não faz nada nesses eventos, por isso o par auto/manual
    const resources = then.filter(is("recover", "lose"));
    const others = then.filter(is("damage", "status", "cleanse"));
    add(
      early,
      others.map(v => THEN[v.id].action(v)),
      filters
    );
    if (resources.length) {
      add(early, [ACTION.message(headed(resources.map(words))), ...resources.map(v => THEN[v.id].action(v))], filters, selector, {
        enabled: auto,
        mode: "auto"
      });
      add(early, [ACTION.message(headed(resources.map(buttoned)))], filters, selector, { enabled: !auto, mode: "manual" });
    }
    const speech = then.filter(is("say"));
    if (speech.length) add(early, [ACTION.message(headed(speech.map(words)))], filters);
    return rules;
  }

  // o sistema guarda por nome do efeito, dois modificadores se sobrescrevem
  const shift = then.reduce((sum, v) => sum + (v.id === "extra" ? v.amount : v.id === "reduce" ? -v.amount : 0), 0);
  if (shift) add(early, [ACTION.extraDamage(shift)], filters, "initial");
  // só ataque e magia, senão um revide responde o outro pra sempre
  for (const v of then.filter(is("retaliate")))
    add({ ...early, itemGroups: ["attack", "spell"] }, [THEN.retaliate.action(v)], filters, "source");
  const after = then.filter(v => !["extra", "reduce", "retaliate"].includes(v.id));
  if (after.length) {
    // pagar PV também dispara, por isso só contra inimigo
    const guards = late ? [PREDICATE.enemy()] : [];
    // o sistema troca as flags da mensagem a cada recurso, status vem por último
    const order = [...after.filter(is("recover", "lose")), ...after.filter(is("status"))];
    const spoken = after.filter(v => v.id !== "status").map(words);
    add(
      late ?? early,
      [...(spoken.length ? [ACTION.message(headed(spoken))] : []), ...order.map(v => THEN[v.id].action(v))],
      [...guards, ...filters]
    );
  }
  return rules;
}

// npc não tem PI, mexer nisso quebra a automação do sistema
const usesIP = value => value.resource === "ip" || value.id === "itemThrift";
export const withoutIP = recipe => ({
  ...recipe,
  passives: recipe.passives.filter(v => !usesIP(v)),
  then: recipe.then.filter(v => !usesIP(v))
});

export function* problems(recipe, item, actor = item?.actor) {
  const { passives, when, then, who } = recipe;
  const conditions = recipe.if;
  if (!passives.length && !when) yield ["empty"];
  if (when && !then.length) yield ["noThen"];
  if (actor?.type === "npc" && [...passives, ...then].some(usesIP)) yield ["noIP"];
  const about = [...passives, when].filter(Boolean);
  if (item === null && about.some(b => PASSIVES[b.id]?.own || isLocal(b))) yield ["needsItem"];
  if (item) {
    for (const p of passives)
      for (const stat of Object.keys(PASSIVES[p.id]?.own ?? {}))
        if (!ownKey(stat, item.type)) yield ["notWeapon", { what: passiveText(p) }];
    if (about.some(isLocal) && !ownKey("damage", item.type)) yield ["notWeapon", { what: t(`${K}.Scope.item`) }];
  }
  if (!when) return;
  const block = WHEN[when.id];
  for (const c of conditions) if (!block.if.includes(c.id)) yield ["badIf", { what: t(`${K}.Label.if.${c.id}`) }];
  if (new Set(conditions.map(c => c.id)).size !== conditions.length) yield ["twiceIf"];
  if (!block.who.includes(who)) yield ["badWho", { who: t(`${K}.Who.${who}`) }];
  for (const v of then) {
    if (!block.then.includes(v.id)) yield ["badThen", { what: t(`${K}.Label.then.${v.id}`) }];
    else if (!THEN[v.id].who.includes(who)) yield ["badPair", { what: t(`${K}.Label.then.${v.id}`), who: t(`${K}.Who.${who}`) }];
    if (v.id === "say" && !v.text.trim()) yield ["noText"];
    if (usesIP(v) && who !== "self") yield ["ipOnlySelf"];
  }
  // duas armas assim ficariam se respondendo
  if (item && then.some(v => v.id === "retaliate") && ownKey("damage", item.type)) yield ["weaponRetaliates"];
}
export const blockOf = (part, id) => ({ passives: { ...PASSIVES, ...QUALITY_BLOCKS, ...RITES }, when: WHEN, if: IF, then: THEN })[part]?.[id] ?? null;
