// Mecânicas das palavras gregas. Não entram no compositor.
// $ e & são expressões do sistema: $bc laços, $tc alvos, $tsc condições, $cc classes, &pg relógio.
import { t, escapeHTML } from "../util.js";
import { MODE, TRIGGER, PREDICATE, ACTION, change, rule } from "./native.js";
import { APEX_RITES } from "./rites/apex.js";
import { POP_MONSTER_RITES } from "./rites/pop-monsters.js";
import { CHINA_RITES } from "./rites/china.js";
import { CHRISTIAN_RITES } from "./rites/christian.js";
import { ANGLO_SAXON_RITES } from "./rites/anglo-saxon.js";
import { MEDIEVAL_RITES } from "./rites/medieval.js";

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
  },

  // --- Panteão Ecos do Cosmos ---
  // Cronos
  hourglass: {
    icon: "fa-solid fa-hourglass-half",
    fields: [number("amount", 25, 10), number("bonus", 4, 2)],
    clock: 3,
    rules: v => [
      rule(TRIGGER.combat("startOfTurn"), [tick("hourglass", `min(1,3-${filled("hourglass")})`)], { selector: "self" }),
      rule(TRIGGER.rolling(ATTACKS), [ACTION.bonus(v.bonus)], {
        predicates: [PREDICATE.clock(clockId("hourglass"), 3)],
        selector: "self"
      }),
      strikes(v.amount, { predicates: [PREDICATE.clock(clockId("hourglass"), 3)], itemGroups: ["attack", "spell"] }),
      rule(TRIGGER.resolved(ATTACKS), [ACTION.untrack(clockId("hourglass"))], {
        predicates: [PREDICATE.clock(clockId("hourglass"), 3), PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      emptied("hourglass")
    ]
  },
  // Prometeu
  stolenFire: {
    icon: "fa-solid fa-fire-flame-curved",
    fields: [number("amount", 20, 6), number("mind", 20, 5)],
    rules: (v, env) => [
      rule(TRIGGER.striking({ affinity: "vulnerability" }), [ACTION.extraDamage(v.amount)], { selector: "initial" }),
      ...gains(TRIGGER.striking({ affinity: "vulnerability" }), [["mp", v.mind]], {
        ...env,
        text: t(`${K}.stolenFire.gain`, { n: v.mind })
      })
    ]
  },
  // Atlas
  worldPillar: {
    icon: "fa-solid fa-mountain-sun",
    fields: [number("amount", 30, 10), number("guard", 10, 3)],
    changes: v => [change("bonuses.incomingDamage.all", -v.guard), change("derived.def.bonus", 1), change("derived.mdef.bonus", 1)],
    rules: (v, env) => [...gains(TRIGGER.status("guard"), [["hp", v.amount]], { ...env, text: t(`${K}.worldPillar.gain`, { n: v.amount }) })]
  },
  // Nix
  nightVeil: {
    icon: "fa-solid fa-moon",
    fields: [number("amount", 20, 5)],
    rules: v => [
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.resource("mp", -v.amount)], { selector: "initial" }),
      rule(TRIGGER.resolved(ATTACKS, "target"), [ACTION.status("shaken")], {
        predicates: [PREDICATE.check({ outcome: "failure", quantifier: "all" })],
        selector: "source"
      })
    ]
  },
  // Hipérion
  solarZenith: {
    icon: "fa-solid fa-sun",
    fields: [number("amount", 10, 4)],
    changes: v => [change("bonuses.damage.light", v.amount), change("bonuses.damage.fire", v.amount)],
    rules: () => [
      rule(TRIGGER.resolved(ATTACKS), [ACTION.damage("$hr", "light", ["ignore-resistances"])], {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "initial"
      })
    ]
  },
  // Éter
  etherWeave: {
    icon: "fa-solid fa-sparkles",
    fields: [number("amount", 20, 6), number("mind", 15, 5)],
    rules: v => [
      rule(TRIGGER.spellCost({ atLeast: v.mind + 10 }), [ACTION.expense(-v.mind)], { selector: "self" }),
      strikes(v.amount, {
        predicates: [PREDICATE.targeting("single"), PREDICATE.spell({ offensive: "true" })],
        itemGroups: ["spell"]
      })
    ]
  },
  // Ômega
  finalProtocol: {
    icon: "fa-solid fa-microchip",
    fields: [number("amount", 25, 8)],
    rules: v => [
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.extraDamage(v.amount)], {
        predicates: [PREDICATE.rank(["elite", "champion"])],
        selector: "initial"
      }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"] }), [ACTION.traits("ignore-resistances", "ignore-immunities")], {
        predicates: [PREDICATE.rank(["elite", "champion"])],
        selector: "initial"
      })
    ]
  },
  // Gaia
  telluricPulse: {
    icon: "fa-solid fa-seedling",
    fields: [number("amount", 30, 12)],
    clock: 2,
    rules: v => [
      rule(TRIGGER.healed(), [tick("telluricPulse", `min(1,2-${filled("telluricPulse")})`)], { selector: "self" }),
      strikes(v.amount, { predicates: [PREDICATE.clock(clockId("telluricPulse"), 2)], itemGroups: ["attack", "spell"] }),
      rule(TRIGGER.resolved(ATTACKS), [ACTION.untrack(clockId("telluricPulse")), ACTION.cleanse()], {
        predicates: [PREDICATE.clock(clockId("telluricPulse"), 2), PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      emptied("telluricPulse")
    ]
  },
  // Érebo
  silentAbyss: {
    icon: "fa-solid fa-eye-slash",
    fields: [number("amount", 10, 4)],
    rules: v => [
      strikes(`$tsc*${v.amount}`, {
        predicates: [PREDICATE.targeting("single")],
        itemGroups: ["attack", "spell"],
        selector: "initial"
      })
    ]
  },
  // Égide Celeste
  skyBastion: {
    icon: "fa-solid fa-shield-halved",
    fields: [number("amount", 20, 6)],
    rules: v => [
      rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [ACTION.extraDamage(-v.amount)], {
        predicates: [PREDICATE.effect("self", "crisis")],
        selector: "self"
      }),
      rule(TRIGGER.status("crisis"), [ACTION.status("barrier"), ACTION.status("aura")], { selector: "self" })
    ]
  },

  // --- Panteão Lendas do Oriente ---
  // Amaterasu
  sunMirror: {
    icon: "fa-solid fa-sun-plant-wilt",
    fields: [number("amount", 20, 5), number("mind", 20, 5)],
    rules: (v, env) => [
      rule(TRIGGER.combat("startOfCombat"), [ACTION.status("aura"), ACTION.status("barrier")], { selector: "self" }),
      rule(TRIGGER.healRoll(), [ACTION.extraResource(v.amount)], { predicates: [PREDICATE.spell()], selector: "self" }),
      ...gains(TRIGGER.healed({ eventRelation: "source", itemGroups: ["spell"] }), [["mp", v.mind]], {
        ...env,
        text: t(`${K}.sunMirror.gain`, { n: v.mind })
      })
    ]
  },
  // Susanoo
  stormBlade: {
    icon: "fa-solid fa-khanda",
    fields: [number("amount", 25, 10)],
    changes: () => [{ key: "flags.projectfu.critThreshold.accuracyCheck.all", mode: MODE.OVERRIDE, value: "4" }],
    rules: v => [
      strikes(v.amount, { predicates: [PREDICATE.check({ outcome: "critical" })], itemGroups: ["attack"] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack"] }), [ACTION.traits("ignore-resistances", "ignore-immunities")], {
        predicates: [PREDICATE.check({ outcome: "critical" })]
      })
    ]
  },
  // Tsukuyomi
  waxingMoon: {
    icon: "fa-solid fa-moon",
    fields: [number("amount", 20, 10)],
    clock: 2,
    rules: v => [
      rule(TRIGGER.spellCost({ atLeast: v.amount + 5 }), [ACTION.expense(-v.amount)], {
        predicates: [PREDICATE.clock(clockId("waxingMoon"), 2)],
        selector: "self"
      }),
      rule(TRIGGER.resolved(["magic"]), [tick("waxingMoon", `1-floor(${filled("waxingMoon")}/2)*3`)], { selector: "self" }),
      emptied("waxingMoon")
    ]
  },
  // Kagutsuchi
  emberCrucible: {
    icon: "fa-solid fa-fire",
    fields: [number("amount", 8, 3)],
    clock: 4,
    rules: v => [
      rule(TRIGGER.striking({ damageType: "fire", itemGroups: ["attack", "spell"] }), [tick("emberCrucible", `min(1,4-${filled("emberCrucible")})`)], {
        selector: "self"
      }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["fire"] }), [ACTION.extraDamage(`${filled("emberCrucible")}*${v.amount}`)], {
        selector: "initial"
      }),
      emptied("emberCrucible")
    ]
  },
  // Izanagi
  creationBreath: {
    icon: "fa-solid fa-flask",
    fields: [number("amount", 20, 5), number("items", 4, 1)],
    rules: (v, env) => [
      rule(TRIGGER.consumable(["potion", "restore"], "all"), [ACTION.brew(v.amount)], { selector: "self" }),
      rule(TRIGGER.consumable(["magisphere", "restore"], "all"), [ACTION.brew(v.amount)], { selector: "self" }),
      ...gains(TRIGGER.combat("startOfCombat"), [["ip", heroOnly(v.items)]], {
        ...env,
        text: t(`${K}.creationBreath.gain`, { n: v.items })
      })
    ]
  },
  // Izanami
  yomiVeil: {
    icon: "fa-solid fa-skull",
    fields: [],
    rules: () => [
      rule(TRIGGER.check({ checkTypes: ["accuracy", "magic"], itemGroups: ["attack", "spell"] }), [ACTION.status("poisoned")], {
        predicates: [PREDICATE.effect("initial", "crisis")],
        selector: "initial"
      }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"] }), [ACTION.traits("ignore-resistances", "ignore-immunities")], {
        predicates: [PREDICATE.effect("initial", "crisis")],
        selector: "initial"
      })
    ]
  },
  // Raijin
  thunderDrums: {
    icon: "fa-solid fa-drum",
    fields: [number("amount", 12, 4), number("bolt", 20, 6)],
    changes: v => [change("bonuses.damage.bolt", v.amount)],
    rules: (v, env) => [
      rule(
        TRIGGER.round("odd"),
        [ACTION.message(`<strong>${escapeHTML(env.name)}:</strong> ${escapeHTML(t(`${K}.thunderDrums.strike`, { n: v.bolt }))} @DMG[${v.bolt} bolt]`)],
        { selector: "self" }
      ),
      rule(TRIGGER.check({ checkTypes: ["accuracy", "magic"], itemGroups: ["attack", "spell"] }), [ACTION.status("dazed")], {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "initial"
      })
    ]
  },
  // Fujin
  galeBag: {
    icon: "fa-solid fa-wind",
    fields: [number("amount", 15, 4), number("bonus", 4, 2)],
    changes: () => [change("derived.init.bonus", 4)],
    rules: v => [
      rule(TRIGGER.rolling(["accuracy"]), [ACTION.bonus(v.bonus)], {
        predicates: [PREDICATE.targeting("multiple")],
        selector: "self"
      }),
      strikes(v.amount, { predicates: [PREDICATE.targeting("multiple")], itemGroups: ["attack"] })
    ]
  },

  // --- Rito Base de Hércules + Os 10 Mega Efeitos Supremos (Apex) + 5 Novos Panteões (70 Ritos) ---
  ...APEX_RITES,
  ...POP_MONSTER_RITES,
  ...CHINA_RITES,
  ...CHRISTIAN_RITES,
  ...ANGLO_SAXON_RITES,
  ...MEDIEVAL_RITES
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
