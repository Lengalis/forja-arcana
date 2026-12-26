import { SYSTEM_ID, MODULE_ID, FLAGS } from "../constants.js";
import { randomID } from "../util.js";

export const MODE = Object.freeze({ CUSTOM: 0, MULTIPLY: 1, ADD: 2, DOWNGRADE: 3, UPGRADE: 4, OVERRIDE: 5 });
export const STATUSES = Object.freeze(["slow", "dazed", "weak", "shaken", "enraged", "poisoned"]);
export const art = path => `systems/${SYSTEM_ID}/styles/static/${path}`;

export const change = (key, value, mode = MODE.ADD) => ({ key: `system.${key}`, mode, value: String(value) });

// o sistema usa objeto com id como chave
const keyed = list =>
  Object.fromEntries(
    list.map(entry => {
      const _id = randomID();
      return [_id, { ...entry, _id }];
    })
  );

export const TRIGGER = Object.freeze({
  // depois do dano aplicado
  wounded: ({ local = false, resource = "hp", change = "decrement", eventRelation = "source", itemGroups = [], changeThreshold } = {}) => ({
    type: "resourceUpdateRuleTrigger",
    eventRelation,
    resource,
    change,
    ...(changeThreshold !== undefined && { changeThreshold: { operator: "greaterThanOrEqual", amount: changeThreshold } }),
    itemGroups,
    local
  }),
  // quando o próprio portador perde/gasta PV, PM, PI ou Ponto de Fábula (com limiar opcional!)
  spent: ({ resource = "hp", changeThreshold, itemGroups = [], local = false } = {}) => ({
    type: "resourceUpdateRuleTrigger",
    eventRelation: "target",
    resource,
    change: "decrement",
    ...(changeThreshold !== undefined && { changeThreshold: { operator: "greaterThanOrEqual", amount: changeThreshold } }),
    itemGroups,
    local
  }),
  // antes do cálculo final
  striking: ({ local = false, damageType = "", affinity = "", itemGroups = [] } = {}) => ({
    type: "damageRuleTrigger",
    eventRelation: "source",
    damageType,
    affinity,
    itemGroups,
    local
  }),
  struck: ({ damageType = "", affinity = "", itemGroups = [] } = {}) => ({
    type: "damageRuleTrigger",
    eventRelation: "target",
    damageType,
    affinity,
    itemGroups,
    local: false
  }),
  check: ({ local = false, checkTypes = ["accuracy"], itemGroups = [], identifier = "" } = {}) => ({
    type: "renderCheckRuleTrigger",
    eventRelation: "source",
    checkTypes,
    itemGroups,
    identifier,
    local
  }),
  damageRoll: ({ local = false, itemGroups = [], damageTypes = [], identifier = "" } = {}) => ({
    type: "calculateDamageRuleTrigger",
    eventRelation: "source",
    itemGroups,
    damageTypes,
    identifier,
    local
  }),
  spellCost: ({ atLeast, atMost, identifier = "", resource = "mp", expenseSource = "spell", traits = [] } = {}) => ({
    type: "calculateExpenseRuleTrigger",
    eventRelation: "source",
    resource,
    expenseSource,
    identifier,
    threshold:
      atLeast !== undefined
        ? { operator: "greaterThanOrEqual", amount: atLeast }
        : atMost !== undefined
          ? { operator: "lessThanOrEqual", amount: atMost }
          : { operator: "", amount: 0 },
    traits: { entries: traits, quantifier: "any" }
  }),
  expense: ({ resource = "mp", expenseSource = "", identifier = "", operator = "", amount = 0, traits = [], quantifier = "any" } = {}) => ({
    type: "calculateExpenseRuleTrigger",
    eventRelation: "source",
    resource,
    expenseSource,
    identifier,
    threshold: { operator, amount },
    traits: { entries: traits, quantifier }
  }),
  // rodada e cena não têm dono, com "source" nunca disparam
  round: parity => ({ type: "combatRuleTrigger", eventRelation: "", eventType: "startOfRound", parity }),
  combat: eventType => ({ type: "combatRuleTrigger", eventRelation: /Turn$/.test(eventType) ? "source" : "", eventType, parity: "" }),
  status: (status, gained = true) => ({ type: "statusRuleTrigger", eventRelation: "source", status, change: gained ? "added" : "removed" }),
  anyStatus: status => ({ type: "statusRuleTrigger", eventRelation: "", status, change: "added" }),
  anyWound: () => ({
    type: "damageRuleTrigger",
    eventRelation: "",
    damageType: "",
    affinity: "",
    itemGroups: ["attack", "spell"],
    local: false
  }),
  healed: ({ resource = "hp", eventRelation = "target", change = "increment", itemGroups = [], local = false, changeThreshold } = {}) => ({
    type: "resourceUpdateRuleTrigger",
    eventRelation,
    resource,
    change,
    ...(changeThreshold !== undefined && { changeThreshold: { operator: "greaterThanOrEqual", amount: changeThreshold } }),
    itemGroups,
    local
  }),
  healRoll: ({ resource = "hp", change = "increment", eventRelation = "source", itemGroups = [], local = false } = {}) => ({
    type: "calculateResourceRuleTrigger",
    eventRelation,
    resource,
    change,
    itemGroups,
    local
  }),
  rolling: (checkTypes, { local = false, identifier = "" } = {}) => ({
    type: "performCheckRuleTrigger",
    eventRelation: "source",
    checkTypes,
    identifier,
    local
  }),
  // uma vez por teste, não repete com Impulso
  resolved: (checkTypes, relation = "source") => ({ type: "resolveCheckRuleTrigger", eventRelation: relation, checkTypes }),
  consumable: (trait, quantifier = "any") => ({
    type: "createConsumableRuleTrigger",
    eventRelation: "source",
    traits: { entries: Array.isArray(trait) ? trait : [trait], quantifier }
  }),
  itemCost: atLeast => ({
    type: "calculateExpenseRuleTrigger",
    eventRelation: "source",
    resource: "ip",
    expenseSource: "item",
    threshold: { operator: "greaterThanOrEqual", amount: atLeast },
    traits: { entries: [], quantifier: "any" }
  }),
  feature: (traits, quantifier = "any") => ({
    type: "featureRuleTrigger",
    eventRelation: "source",
    traits: { entries: Array.isArray(traits) ? traits : [traits], quantifier }
  }),
  itemRoll: () => ({ type: "itemRollRuleTrigger", eventRelation: "source" })
});

export const PREDICATE = Object.freeze({
  species: (selector, species) => ({ type: "speciesRulePredicate", selector, species: Array.isArray(species) ? species : [species] }),
  effect: (selector, effect, quantifier = "any") => ({ type: "targetEffectRulePredicate", selector, quantifier, effect }),
  bond: (bond = "") => ({ type: "bondRulePredicate", bond }),
  enemy: () => ({ type: "factionRelationRulePredicate", relation: "enemy", inclusive: false }),
  ally: () => ({ type: "factionRelationRulePredicate", relation: "ally", inclusive: false }),
  clock: (identifier, atLeast, comparisonOperator = "greaterThanOrEqual") => ({
    type: "progressTrackRulePredicate",
    identifier,
    value: atLeast,
    comparisonOperator
  }),
  clockMax: identifier => ({ type: "progressTrackRulePredicate", identifier, value: 0, comparisonOperator: "max" }),
  uses: attribute => ({
    type: "checkRulePredicate",
    outcome: "",
    parity: "",
    attributes: { primary: { value: attribute }, secondary: { value: "" } },
    result: null,
    quantifier: "any"
  }),
  targeting: rule => ({ type: "targetingRulePredicate", rule }),
  check: ({ outcome = "", parity = "", primary = "", secondary = "", result = null, quantifier = "any" } = {}) => ({
    type: "checkRulePredicate",
    outcome,
    parity,
    attributes: { primary: { value: primary }, secondary: { value: secondary } },
    result,
    quantifier
  }),
  rank: ranks => ({ type: "rankRulePredicate", ranks: Array.isArray(ranks) ? ranks : [ranks] }),
  spell: ({ offensive = "", duration = "" } = {}) => ({ type: "spellRulePredicate", offensive, duration }),
  weapon: ({ selector = "self", martial = "", handedness = "", weaponType = "", categories = [] } = {}) => ({
    type: "weaponRulePredicate",
    selector,
    martial,
    handedness,
    weaponType,
    categories
  }),
  traits: (entries, quantifier = "any") => ({
    type: "traitsRulePredicate",
    traits: { entries: Array.isArray(entries) ? entries : [entries], quantifier }
  })
});

export const ACTION = Object.freeze({
  resource: (resource, amount) => ({ type: "updateResourceRuleAction", resource, amount: String(amount) }),
  damage: (amount, damageType, traits = []) => ({
    type: "applyDamageRuleAction",
    amount: String(amount),
    damageType,
    traits: { entries: traits }
  }),
  extraDamage: (amount, damageTypes = [], traits = []) => ({
    type: "modifyDamageRuleAction",
    amount: String(amount),
    damageTypes,
    traits: { entries: traits },
    cost: { resource: "mp", amount: null },
    variant: ""
  }),
  traits: (...entries) => ({ type: "changeTraitsRuleAction", traits: { entries }, mode: "add" }),
  expense: (amount, operation = "add") => ({ type: "modifyExpenseRuleAction", amount: String(amount), operation }),
  bonus: amount => ({ type: "modifyCheckRuleAction", bonus: String(amount) }),
  extraResource: amount => ({ type: "modifyResourceRuleAction", amount: String(amount) }),
  brew: amount => ({ type: "modifyConsumableRuleAction", bonus: String(amount), multiplier: "" }),
  track: (identifier, amount) => ({ type: "updateTrackRuleAction", action: "update", identifier, amount: String(amount), notify: true }),
  untrack: identifier => ({ type: "updateTrackRuleAction", action: "reset", identifier, amount: "", notify: false }),
  status: effect => ({ type: "applyEffectRuleAction", effect }),
  cleanse: (identifier = "") => ({ type: "clearEffectRuleAction", identifier }),
  message: message => ({ type: "messageRuleAction", message: `<p>${message}</p>` })
});

export const rule = (trigger, actions, { predicates = [], selector = "initial", enabled = true, id = randomID() } = {}) => ({
  type: "ruleElement",
  _id: id,
  enabled,
  selector,
  trigger: { ...trigger, _id: randomID() },
  predicates: keyed(predicates),
  actions: keyed(actions)
});

// own: efeito fica só no item
export const effectData = ({
  name,
  img,
  description,
  changes = [],
  rules = [],
  own = false,
  crisis = "none",
  duration = "none",
  progress = null,
  flag = {}
}) => ({
  _id: randomID(),
  name,
  img,
  description,
  changes,
  transfer: !own,
  disabled: false,
  type: "base",
  system: {
    type: "default",
    predicate: { crisisInteraction: crisis },
    duration: { event: duration, interval: 1, tracking: "self", remaining: 1 },
    rules: {
      elements: Object.fromEntries(rules.map(r => [r._id, r])),
      ...(progress && { progress }),
      stacking: { progress: false, duration: false, increment: 1 }
    }
  },
  flags: { [MODULE_ID]: { [FLAGS.EFFECT]: { v: 1, ...flag } } }
});

export const autoApply = () => !!game.settings.get(SYSTEM_ID, "automationApplyDamage");
export const effectFlag = effect => effect?.flags?.[MODULE_ID]?.[FLAGS.EFFECT] ?? null;
