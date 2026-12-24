import { MODULE_ID, SETTINGS, GRADES } from "../constants.js";
import { t, clamp } from "../util.js";
import { readCore } from "./cores.js";
import { readForge, isForgeable, isLocked, isEquipped, printed, MAX_HEAT } from "./forge.js";
import { qualityIds, qualityOffer, hasQuality, fits, stepFor, STEP_ZENIT } from "./catalog.js";
import { duoFor, wordFor, magicValue } from "./awaken.js";
import { MAX_TEMPER, TEMPER_ZENIT, overloadInfo, duoInfo, wordInfo } from "./pacts.js";
import { isDiscovered } from "./grimoire.js";

const E = "FUF.Rules.Error";
const setting = key => game.settings.get(MODULE_ID, key);

const FORGE_FEE = Object.freeze({ 1: 100, 2: 200, 3: 400, 4: 800 });
const REMOVE_FEE = 50;
const CORRUPT_FEE = 500;
const FUSE_FEE = 100;
// teto do livro por nível, só conta o que a forja somou
const CEILINGS = [
  [40, Infinity],
  [30, 2000],
  [20, 1500],
  [10, 1000],
  [0, 500]
];
export const RISKY_LEVEL = 4;

// npc não tem zenit
const pays = actor => actor?.type === "character" && setting(SETTINGS.COSTS);
export const zenitOf = actor => actor?.system.resources?.zenit?.value ?? 0;
const ceilingAt = level => CEILINGS.find(([from]) => level >= from)[1];
export const ceilingFor = actor =>
  actor?.type === "character" && setting(SETTINGS.LEVEL_CAP) ? ceilingAt(actor.system.level.value) : Infinity;
// a nota pode passar disso, a qualidade gravada não
export const gradeCap = actor =>
  actor?.type === "character" && setting(SETTINGS.QUALITY_LOCK)
    ? Object.keys(GRADES).findLast(grade => actor.system.level.value >= GRADES[grade].level)
    : "mythic";
export const allowedGrade = (actor, grade) => {
  const cap = gradeCap(actor);
  return GRADES[grade].min > GRADES[cap].min ? cap : grade;
};
// 100% de pureza paga metade
const forgeFee = core => Math.round((FORGE_FEE[core.tier] * (1.5 - core.purity)) / 10) * 10;
const roomFor = (actor, forge) => ceilingFor(actor) - magicValue(forge);
const coreOf = value => (value?.tier ? value : readCore(value));

const basePrice = ({ base, actor }) => (!base || (base.actor && base.actor === actor) ? 0 : printed(base).cost);

const PRICES = {
  enchant: ({ core }) => [forgeFee(coreOf(core)), "enchant"],
  craft: params => (params.free ? [0, "free"] : [basePrice(params) + forgeFee(coreOf(params.core)), "craft"]),
  fuse: ({ a, b }) => [FUSE_FEE * Math.max(coreOf(a).tier, coreOf(b).tier), "fuse"],
  temper: ({ item, protect }) => {
    const { level } = readForge(item).temper;
    const step = TEMPER_ZENIT[level + 1] - TEMPER_ZENIT[level];
    return [step * (protect === "zenit" && level + 1 >= RISKY_LEVEL ? 2 : 1), "temper"];
  },
  corrupt: () => [CORRUPT_FEE, "corrupt"],
  overload: () => [0, "none"],
  remove: ({ item, slot }) => [REMOVE_FEE * (readForge(item).sockets[slot]?.core.tier ?? 0), "remove"]
};
export function costOf(op, params) {
  if (!pays(params.actor)) return { zenit: 0, reason: t("FUF.Rules.Cost.free") };
  const [zenit, reason] = PRICES[op](params);
  return { zenit: Number.isFinite(zenit) ? zenit : 0, reason: t(`FUF.Rules.Cost.${reason}`) };
}

// item pode ser só os dados
export function offers({ actor, item, core, slot = 0 }) {
  const forge = readForge(item);
  const spare = (forge.sockets[slot]?.zenit ?? 0) - magicValue(forge);
  const room = ceilingFor(actor) + spare;
  // grau trancado mostra o que vai valer quando o nível chegar
  const cap = GRADES[gradeCap(actor)].min;
  const later = setting(SETTINGS.LEVEL_CAP)
    ? Object.fromEntries(
        Object.entries(GRADES)
          .filter(([, grade]) => grade.min > cap)
          .map(([id, grade]) => [id, ceilingAt(grade.level) + spare])
      )
    : {};
  const taken = new Map(forge.sockets.filter((s, i) => s && i !== slot).map(s => [s.qualityId, s.core]));
  const list = qualityIds()
    .filter(id => fits(id, item, core))
    .map(id => {
      const { blocked, when, ...offer } = qualityOffer(id, core, room, actor, later);
      const twin = taken.get(id);
      // dois bônus com o mesmo nome se sobrescrevem no sistema
      const repeated = twin && qualityOffer(id, twin, room).name === offer.name;
      return { ...offer, disabled: blocked ? t(`${E}.ceiling`, { zenit: ceilingFor(actor) }) : repeated ? t(`${E}.repeated`) : "" };
    });
  // no máximo três recomendadas
  let stars = 3;
  for (const offer of list) offer.recommended &&= !offer.disabled && stars-- > 0;
  return list.sort((a, b) => !!a.disabled - !!b.disabled || b.recommended - a.recommended);
}

// cada check devolve [chave, dados, "warning"?] em ordem de importância
function* itemProblems(item, actor) {
  if (!item) return yield [`${E}.noItem`];
  if (!isForgeable(item)) return yield [`${E}.notForgeable`];
  if (!item.isOwner || (actor && !actor.isOwner)) yield [`${E}.owner`];
  if (isLocked(readForge(item))) yield [`${E}.locked`];
}
function* coreProblems(core) {
  const gone = core?.parent && !core.parent.items.has(core.id);
  if (gone || !readCore(core)) yield [`${E}.noCore`];
}

const CHECKS = {
  *enchant({ actor, item, core, slot, qualityId }) {
    yield* itemProblems(item, actor);
    yield* coreProblems(core);
    const forge = readForge(item);
    if (!(slot >= 0 && slot < forge.slots)) return yield [`${E}.noSlot`];
    if (forge.sockets[slot]) return yield [`${E}.slotUsed`];
    if (readCore(core)) yield* qualityProblems({ actor, item, core: readCore(core), slot, qualityId });
  },
  *craft({ actor, base, core, name, qualityId }) {
    if (!base) return yield [`${E}.noItem`];
    if (!isForgeable(base) || base.type === "basic") return yield [`${E}.notForgeable`];
    if (actor && !actor.isOwner) yield [`${E}.owner`];
    if (readForge(base).sockets.some(Boolean) || printed(base).quality) return yield [`${E}.notPlain`];
    yield* coreProblems(core);
    if (name !== undefined && !String(name).trim()) yield [`${E}.noName`];
    if (readCore(core)) yield* qualityProblems({ actor, item: base, core: readCore(core), slot: 0, qualityId });
  },
  *fuse({ actor, a, b }) {
    if (!readCore(a) || !readCore(b)) return yield [`${E}.needTwo`];
    if (!a.isOwner || !b.isOwner || (actor && !actor.isOwner)) yield [`${E}.owner`];
    if (a === b && (a.system.quantity?.value ?? 1) < 2) yield [`${E}.sameCore`];
  },
  *temper({ actor, item, protect }) {
    yield* itemProblems(item, actor);
    if (!item) return;
    const { level } = readForge(item).temper;
    if (level >= MAX_TEMPER) return yield [`${E}.maxTemper`];
    if (protect === "fabula" && level + 1 >= RISKY_LEVEL && fabulaOf(actor) < 1) yield [`${E}.noFabula`];
    if (level + 1 >= RISKY_LEVEL && !protect) yield ["FUF.Rules.Warn.risky", { level: level - 1 }, "warning"];
  },
  *corrupt({ actor, item, core }) {
    yield* itemProblems(item, actor);
    yield* coreProblems(core);
    if (item?.type === "basic" && !game.user.isGM) yield [`${E}.gmOnly`];
    if (readCore(core) && !corrupts(readCore(core))) yield [`${E}.needDark`];
    yield ["FUF.Rules.Warn.forever", {}, "warning"];
  },
  *overload({ actor, item, slot }) {
    yield* itemProblems(item, actor);
    const socket = item && readForge(item).sockets[slot];
    if (!socket) return yield [`${E}.emptySlot`];
    if (!(actor ?? item.actor)) return yield [`${E}.noActor`];
    if (!isEquipped(item)) yield [`${E}.notEquipped`];
    yield ["FUF.Rules.Warn.overload", { effect: overloadInfo(socket.core.element, socket.core.tier).summary }, "warning"];
  },
  *remove({ actor, item, slot }) {
    yield* itemProblems(item, actor);
    if (item && !readForge(item).sockets[slot]) yield [`${E}.emptySlot`];
  }
};
// o eco de um híbrido também serve
const corrupts = core => core.tier >= 3 && [core.element, core.echo].includes("dark");
export const fabulaOf = actor =>
  actor?.type === "character" || actor?.system.villain?.value ? (actor.system.resources.fp?.value ?? 0) : 0;

function* qualityProblems({ actor, item, core, slot, qualityId }) {
  if (!hasQuality(qualityId)) return yield [`${E}.noQuality`];
  if (!fits(qualityId, item, core)) return yield [`${E}.unfit`];
  const offer = offers({ actor, item, core, slot }).find(o => o.id === qualityId);
  if (offer.disabled) return yield ["FUF.Rules.Error.reason", { reason: offer.disabled }];
  const forge = readForge(item);
  const room = roomFor(actor, forge);
  const cap = gradeCap(actor);
  if (stepFor(core, cap) > stepFor(core, cap, room))
    yield ["FUF.Rules.Warn.ceiling", { zenit: STEP_ZENIT[stepFor(core, cap, room)] }, "warning"];
  // avisa o que vai despertar ou se perder
  const next = { ...forge, sockets: forge.sockets.with(slot, { core }) };
  const word = wordFor(next, item);
  const duo = duoFor(next);
  if (forge.word && forge.word.id !== word) yield ["FUF.Rules.Warn.wordLost", { name: wordInfo(forge.word.id).name }, "warning"];
  if (word && forge.word?.id !== word)
    yield [isDiscovered(word) ? "FUF.Rules.Warn.wordBorn" : "FUF.Rules.Warn.wordHint", { name: wordInfo(word).name }, "warning"];
  if (duo && forge.duo?.id !== duo) yield ["FUF.Rules.Warn.duoBorn", { name: duoInfo(duo).name }, "warning"];
}

export function check(op, params) {
  const found = [...CHECKS[op](params)];
  const errors = found.filter(([, , kind]) => !kind).map(([key, data]) => t(key, data));
  const warnings = found.filter(([, , kind]) => kind).map(([key, data]) => t(key, data));
  if (!errors.length) {
    const { zenit } = costOf(op, params);
    if (zenit > 0 && zenitOf(params.actor) < zenit) errors.push(t(`${E}.noZenit`, { zenit, have: zenitOf(params.actor) }));
  }
  return { ok: !errors.length, ...(errors.length && { error: errors[0] }), warnings };
}

const HEAT_POINTS = 3;
const BOND = { points: 5, max: 15 };
export function bonusScore({ item, bond, helpers = [] } = {}) {
  const heat = item ? clamp(readForge(item).temper.heat, 0, MAX_HEAT) * HEAT_POINTS : 0;
  const parts = heat ? [{ label: t("FUF.Rules.Bonus.heat"), value: heat }] : [];
  let left = BOND.max;
  for (const helper of [bond, ...helpers]) {
    const value = Math.min(left, (helper?.strength ?? 0) * BOND.points);
    if (value <= 0) continue;
    left -= value;
    parts.push({ label: t("FUF.Rules.Bonus.bond", { name: helper.name }), value });
  }
  return { total: parts.reduce((sum, p) => sum + p.value, 0), parts };
}
