// Primitivas compartilhadas pelos Ritos nativos (100% validadas contra projectfu v4.16.3).
import { escapeHTML } from "../../util.js";
import { TRIGGER, PREDICATE, ACTION, rule } from "../native.js";

export const K = "FUF.Rules.Rite";
export const ATTACKS = ["accuracy", "magic"];
export const ROLLS = ["accuracy", "magic", "attribute", "opposed", "open", "group", "ritual", "support"];

export const clockId = id => `fuf-${id}`;
export const filled = id => `&pg(${clockId(id)})`;
export const remaining = id => `&pgr(${clockId(id)})`;
export const tick = (id, amount) => ACTION.track(clockId(id), amount);
// avança sem ultrapassar cap (permite Relógios Sentinela 6->8/8 de clímax 1x/conflito)
export const tickCap = (id, step, cap) => tick(id, `max(0,min(${step},${cap}-${filled(id)}))`);
export const emptied = id => rule(TRIGGER.combat("endOfCombat"), [ACTION.untrack(clockId(id))], { selector: "self" });

// dano extra em ataques e/ou feitiços (modifyDamageRuleAction — nunca usar $hr aqui!)
export const strikes = (amount, { predicates = [], itemGroups = ["attack", "spell"], damageTypes = [], selector = "initial" } = {}) =>
  rule(TRIGGER.damageRoll({ itemGroups, damageTypes }), [ACTION.extraDamage(amount)], { predicates, selector });

// par auto/manual para recursos em eventos silenciosos (sincronizado automaticamente pelo upkeep.js)
export function gains(trigger, entries, { name, auto, text, predicates = [], selector = "self" }) {
  const head = `<strong>${escapeHTML(name)}:</strong> ${escapeHTML(text)}`;
  const inline = entries.map(([res, n]) => (String(n).startsWith("-") ? `@LOSS[${String(n).slice(1)} ${res}]` : `@GAIN[${n} ${res}]`)).join(" ");
  return [
    {
      ...rule(trigger, [ACTION.message(head), ...entries.map(([res, n]) => ACTION.resource(res, n))], { predicates, selector, enabled: auto }),
      mode: "auto"
    },
    {
      ...rule(trigger, [ACTION.message(`${head} ${inline}`)], { predicates, selector, enabled: !auto }),
      mode: "manual"
    }
  ];
}

// NPC não tem PI, Zenit nem PF: zera a expressão em NPCs para não quebrar automação
export const heroOnly = expr => `min($cc,1)*(${expr})`;

// gera uma regra por tipo de dano (damageRuleTrigger aceita apenas uma string em damageType)
export const forTypes = (types, fn) => types.map(fn);

// relógio binário de 1 seção alternado por paridade de rodada (0 = ímpar, 1 = par)
export const parityClockRules = id => [
  rule(TRIGGER.round("odd"), [ACTION.untrack(clockId(id))], { selector: "self" }),
  rule(TRIGGER.round("even"), [tick(id, `1-${filled(id)}`)], { selector: "self" }),
  emptied(id)
];
export const isOddRound = id => PREDICATE.clock(clockId(id), 0, "equals");
export const isEvenRound = id => PREDICATE.clock(clockId(id), 1, "greaterThanOrEqual");

// cria mensagem formatada com o nome do rito
export const msg = (env, text) => ACTION.message(`<strong>${escapeHTML(env.name)}:</strong> ${text}`);
