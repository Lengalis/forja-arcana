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
  wounded: ({ local = false } = {}) => ({
    type: "resourceUpdateRuleTrigger",
    eventRelation: "source",
    resource: "hp",
    change: "decrement",
    itemGroups: [],
    local
  }),
  // antes do cálculo final
  striking: ({ local = false, damageType = "", affinity = "" } = {}) => ({
    type: "damageRuleTrigger",
    eventRelation: "source",
    damageType,
    affinity,
    itemGroups: [],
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
  check: ({ local = false, checkTypes = ["accuracy"], itemGroups = [] } = {}) => ({
    type: "renderCheckRuleTrigger",
    eventRelation: "source",
    checkTypes,
    itemGroups,
    local
  }),
  damageRoll: ({ local = false, itemGroups = [], damageTypes = [] } = {}) => ({
    type: "calculateDamageRuleTrigger",
    eventRelation: "source",
    itemGroups,
    damageTypes,
    local
  }),
  spellCost: ({ atLeast }) => ({
    type: "calculateExpenseRuleTrigger",
    eventRelation: "source",
    resource: "mp",
    expenseSource: "spell",
    threshold: { operator: "greaterThanOrEqual", amount: atLeast },
    traits: { entries: [], quantifier: "any" }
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
  healed: () => ({
    type: "resourceUpdateRuleTrigger",
    eventRelation: "target",
    resource: "hp",
    change: "increment",
    itemGroups: [],
    local: false
  }),
  healRoll: () => ({
    type: "calculateResourceRuleTrigger",
    eventRelation: "source",
    resource: "hp",
    change: "increment",
    itemGroups: [],
    local: false
  }),
  rolling: checkTypes => ({ type: "performCheckRuleTrigger", eventRelation: "source", checkTypes, local: false }),
  // uma vez por teste, não repete com Impulso
  resolved: (checkTypes, relation = "source") => ({ type: "resolveCheckRuleTrigger", eventRelation: relation, checkTypes }),
  consumable: trait => ({ type: "createConsumableRuleTrigger", eventRelation: "source", traits: { entries: [trait], quantifier: "any" } }),
  itemCost: atLeast => ({
    type: "calculateExpenseRuleTrigger",
    eventRelation: "source",
    resource: "ip",
    expenseSource: "item",
    threshold: { operator: "greaterThanOrEqual", amount: atLeast },
    traits: { entries: [], quantifier: "any" }
  })
});

export const PREDICATE = Object.freeze({
  species: (selector, species) => ({ type: "speciesRulePredicate", selector, species: [species] }),
  effect: (selector, effect) => ({ type: "targetEffectRulePredicate", selector, quantifier: "any", effect }),
  bond: () => ({ type: "bondRulePredicate", bond: "" }),
  enemy: () => ({ type: "factionRelationRulePredicate", relation: "enemy", inclusive: false }),
  ally: () => ({ type: "factionRelationRulePredicate", relation: "ally", inclusive: false }),
  clock: (identifier, atLeast) => ({
    type: "progressTrackRulePredicate",
    identifier,
    value: atLeast,
    comparisonOperator: "greaterThanOrEqual"
  }),
  uses: attribute => ({
    type: "checkRulePredicate",
    outcome: "",
    parity: "",
    attributes: { primary: { value: attribute }, secondary: { value: "" } },
    result: null,
    quantifier: "any"
  }),
  targeting: rule => ({ type: "targetingRulePredicate", rule }),
  check: ({ outcome = "", parity = "", quantifier = "any" }) => ({ type: "checkRulePredicate", outcome, parity, result: null, quantifier })
});

export const ACTION = Object.freeze({
  resource: (resource, amount) => ({ type: "updateResourceRuleAction", resource, amount: String(amount) }),
  damage: (amount, damageType) => ({ type: "applyDamageRuleAction", amount: String(amount), damageType, traits: { entries: [] } }),
  extraDamage: (amount, damageTypes = []) => ({
    type: "modifyDamageRuleAction",
    amount: String(amount),
    damageTypes,
    traits: { entries: [] },
    cost: { resource: "mp", amount: null },
    variant: ""
  }),
  traits: (...entries) => ({ type: "changeTraitsRuleAction", traits: { entries }, mode: "add" }),
  expense: amount => ({ type: "modifyExpenseRuleAction", amount: String(amount), operation: "add" }),
  bonus: amount => ({ type: "modifyCheckRuleAction", bonus: String(amount) }),
  extraResource: amount => ({ type: "modifyResourceRuleAction", amount: String(amount) }),
  brew: amount => ({ type: "modifyConsumableRuleAction", bonus: String(amount), multiplier: "" }),
  track: (identifier, amount) => ({ type: "updateTrackRuleAction", action: "update", identifier, amount: String(amount), notify: true }),
  untrack: identifier => ({ type: "updateTrackRuleAction", action: "reset", identifier, amount: "", notify: false }),
  status: effect => ({ type: "applyEffectRuleAction", effect }),
  cleanse: () => ({ type: "clearEffectRuleAction", identifier: "" }),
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
