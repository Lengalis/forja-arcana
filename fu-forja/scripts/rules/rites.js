// Mecânicas das palavras gregas. Não entram no compositor.
// $ e & são expressões do sistema: $bc laços, $tc alvos, $tsc condições, $cc classes, &pg relógio.
import { t, escapeHTML } from "../util.js";
import { TRIGGER, PREDICATE, ACTION, rule } from "./native.js";

const K = "FUF.Rules.Rite";
const number = (key, max, initial, min = 1) => ({ key, label: `FUF.Rules.Field.${key}`, type: "number", min, max, initial });
const ATTACKS = ["accuracy", "magic"];
const ROLLS = [...ATTACKS, "attribute", "open", "opposed", "group", "support", "ritual"];

const clockId = id => `fuf-${id}`;
const filled = id => `&pg(${clockId(id)})`;
// amount pode ser expressão
const tick = (id, amount) => ACTION.track(clockId(id), amount);
// zera no fim do conflito
const emptied = id => rule(TRIGGER.combat("endOfCombat"), [ACTION.untrack(clockId(id))], { selector: "self" });
// par auto/manual, igual ao de blocks.js
const gains = (trigger, list, { auto, name, text, predicates = [] }) => {
  const head = `<strong>${escapeHTML(name)}:</strong> ${escapeHTML(text)}`;
  const buttons = list.map(([resource, amount]) => `@GAIN[${amount} ${resource}]`).join(" ");
  return [
    {
      ...rule(trigger, [ACTION.message(head), ...list.map(([resource, amount]) => ACTION.resource(resource, amount))], {
        predicates,
        selector: "self",
        enabled: auto
      }),
      mode: "auto"
    },
    { ...rule(trigger, [ACTION.message(`${head} ${buttons}`)], { predicates, selector: "self", enabled: !auto }), mode: "manual" }
  ];
};
// npc não tem classe, dá zero
const heroOnly = amount => `min($cc,1)*${amount}`;
const strikes = (amount, { predicates = [], selector = "initial", itemGroups = [] } = {}) =>
  rule(TRIGGER.damageRoll({ itemGroups }), [ACTION.extraDamage(amount)], { predicates, selector });

export const RITES = {
  // Zeus
  keraunos: {
    icon: "fa-solid fa-bolt",
    fields: [number("amount", 40, 20)],
    clock: 3,
    rules: v => [
      strikes(v.amount, { predicates: [PREDICATE.clock(clockId("keraunos"), 3)], itemGroups: ["attack", "spell"] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"] }), [ACTION.traits("ignore-resistances", "ignore-immunities")], {
        predicates: [PREDICATE.clock(clockId("keraunos"), 3)]
      }),
      rule(TRIGGER.resolved(ATTACKS), [tick("keraunos", `1-floor(${filled("keraunos")}/3)*4`)], {
        predicates: [PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      emptied("keraunos")
    ]
  },
  // Hera. Só aliados, senão dois itens iguais ficam se respondendo
  vow: {
    icon: "fa-solid fa-ring",
    fields: [number("amount", 20, 7)],
    rules: v => [
      rule(TRIGGER.anyWound(), [ACTION.damage(v.amount, "light")], { predicates: [PREDICATE.ally(), PREDICATE.bond()], selector: "source" })
    ]
  },
  // Posídon
  tide: {
    icon: "fa-solid fa-water",
    fields: [number("amount", 5, 2)],
    clock: 4,
    text: v => ({ steps: new Intl.ListFormat(game.i18n.lang).format([1, 2, 3, 4].map(n => `+${n * v.amount}`)) }),
    rules: v => [
      rule(TRIGGER.combat("startOfRound"), [tick("tide", `1-floor(${filled("tide")}/4)*4`)], { selector: "self" }),
      strikes(`${filled("tide")}*${v.amount}`),
      emptied("tide")
    ]
  },
  // Deméter
  harvest: {
    icon: "fa-solid fa-wheat-awn",
    fields: [number("amount", 20, 5)],
    rules: v => [rule(TRIGGER.healed(), [ACTION.resource("mp", v.amount)], { selector: "self" })]
  },
  // Atena
  strategy: {
    icon: "fa-solid fa-chess-knight",
    fields: [number("amount", 4, 2), number("mind", 30, 10)],
    rules: (v, env) => [
      rule(TRIGGER.rolling(ROLLS), [ACTION.bonus(v.amount)], { predicates: [PREDICATE.uses("ins")], selector: "self" }),
      ...gains(TRIGGER.status("guard"), [["mp", v.mind]], { ...env, text: t(`${K}.strategy.gain`, { n: v.mind }) })
    ]
  },
  // Apolo
  paean: {
    icon: "fa-solid fa-sun",
    fields: [number("amount", 10, 3)],
    rules: v => [rule(TRIGGER.healRoll(), [ACTION.extraResource(`$bc*${v.amount}`)], { selector: "self" })]
  },
  // Ártemis
  hunt: {
    icon: "fa-solid fa-bullseye",
    fields: [number("amount", 3, 1)],
    rules: v => [
      rule(TRIGGER.rolling(["accuracy"]), [ACTION.bonus(v.amount)], { predicates: [PREDICATE.targeting("single")], selector: "self" }),
      strikes("floor($dex/2)", { predicates: [PREDICATE.targeting("single")], itemGroups: ["attack"] })
    ]
  },
  // Ares
  bloodlust: {
    icon: "fa-solid fa-droplet",
    fields: [number("amount", 20, 10)],
    rules: v => [strikes(`min(${v.amount},floor(($mhp-$hp)/10))`)]
  },
  // Afrodite
  girdle: {
    icon: "fa-solid fa-heart",
    fields: [number("amount", 3, 1)],
    rules: v => [rule(TRIGGER.struck(), [ACTION.extraDamage(`0-$bc*${v.amount}`)], { selector: "self" })]
  },
  // Hefesto
  workshop: {
    icon: "fa-solid fa-hammer",
    fields: [number("amount", 20, 10), number("items", 6, 2)],
    rules: (v, env) => [
      rule(TRIGGER.consumable("elemental-shard"), [ACTION.brew(v.amount)], { selector: "self" }),
      ...gains(TRIGGER.combat("startOfCombat"), [["ip", heroOnly(v.items)]], { ...env, text: t(`${K}.workshop.gain`, { n: v.items }) })
    ]
  },
  // Hermes
  talaria: {
    icon: "fa-solid fa-feather",
    fields: [number("amount", 2, 1), number("zenit", 500, 100, 10)],
    rules: (v, env) => [
      rule(TRIGGER.itemCost(v.amount + 1), [ACTION.expense(-v.amount)], { selector: "self" }),
      ...gains(TRIGGER.combat("endOfCombat"), [["zenit", heroOnly(v.zenit)]], { ...env, text: t(`${K}.talaria.gain`, { n: v.zenit }) })
    ]
  },
  // Dioniso. Com self o $tsc conta as condições de quem usa
  ecstasy: {
    icon: "fa-solid fa-wine-glass",
    fields: [number("amount", 10, 3)],
    rules: v => [strikes(`$tsc*${v.amount}`, { selector: "self" })]
  },
  // Hades
  obol: {
    icon: "fa-solid fa-coins",
    fields: [number("amount", 30, 10)],
    rules: (v, env) =>
      gains(
        TRIGGER.anyStatus("crisis"),
        [
          ["hp", v.amount],
          ["mp", v.amount]
        ],
        { ...env, predicates: [PREDICATE.enemy()], text: t(`${K}.obol.gain`, { n: v.amount }) }
      )
  },
  // Perséfone. Relógio cheio = inverno
  seasons: {
    icon: "fa-solid fa-leaf",
    fields: [number("amount", 30, 10), number("winter", 20, 6)],
    clock: 1,
    rules: (v, env) => [
      rule(TRIGGER.round("odd"), [ACTION.untrack(clockId("seasons"))], { selector: "self" }),
      rule(TRIGGER.round("even"), [tick("seasons", 1)], { selector: "self" }),
      ...gains(TRIGGER.round("odd"), [["hp", v.amount]], { ...env, text: t(`${K}.seasons.gain`, { n: v.amount }) }),
      strikes(`${filled("seasons")}*${v.winter}`),
      emptied("seasons")
    ]
  },
  // Hécate
  crossroads: {
    icon: "fa-solid fa-road",
    fields: [number("amount", 10, 2)],
    rules: v => [strikes(`$tc*${v.amount}`, { itemGroups: ["spell"] })]
  },
  // Nêmesis. No renderCheck a condição iria pro alvo errado
  hubris: {
    icon: "fa-solid fa-scale-balanced",
    fields: [number("amount", 50, 20)],
    rules: v => [
      rule(TRIGGER.resolved(ATTACKS, "target"), [ACTION.damage(v.amount, "dark"), ACTION.status("weak")], {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "source"
      })
    ]
  },
  // Tique
  fortune: {
    icon: "fa-solid fa-clover",
    fields: [number("amount", 3, 2)],
    clock: 3,
    rules: v => [
      rule(TRIGGER.rolling(ATTACKS), [ACTION.bonus(`${filled("fortune")}*${v.amount}`)], {
        predicates: [PREDICATE.clock(clockId("fortune"), 1)],
        selector: "self"
      }),
      rule(TRIGGER.resolved(ATTACKS), [tick("fortune", `min(1,3-${filled("fortune")})`)], {
        predicates: [PREDICATE.check({ outcome: "failure", quantifier: "all" })],
        selector: "self"
      }),
      rule(TRIGGER.resolved(ATTACKS), [ACTION.untrack(clockId("fortune"))], {
        predicates: [PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      emptied("fortune")
    ]
  }
};

for (const [id, rite] of Object.entries(RITES)) {
  const extra = rite.text;
  rite.text = v => t(`${K}.${id}.text`, { ...v, ...extra?.(v) });
}

export const clockOf = id =>
  RITES[id]?.clock && {
    enabled: true,
    id: clockId(id),
    name: t(`${K}.${id}.clock`),
    current: 0,
    step: 1,
    max: RITES[id].clock,
    style: "clock"
  };
