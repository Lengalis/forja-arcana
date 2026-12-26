import { MODULE_ID, SETTINGS, GRADES } from "../constants.js";
import { t, clamp } from "../util.js";
import { readCore, coreValue } from "./cores.js";
import { readForge, isForgeable, isLocked, isEquipped, printed, MAX_HEAT } from "./forge.js";
import { qualityIds, qualityOffer, hasQuality, isUniqueQuality, fits, stepFor, STEP_ZENIT, computeDamageScales, computeWornScales } from "./catalog.js";
import { duoPlan, wordFor, magicValue } from "./awaken.js";
import { MAX_TEMPER, TEMPER_ZENIT, overloadInfo, duoInfo, wordInfo, isApexMet } from "./pacts.js";
import { SPECIES, TIERS } from "../constants.js";
import { isDiscovered } from "./grimoire.js";
import { computeCustomWeapon, validateCustomWeapon } from "./custom-weapon.js";

const E = "FUF.Rules.Error";
const setting = key => game.settings.get(MODULE_ID, key);

const FORGE_FEE = Object.freeze({ 1: 150, 2: 300, 3: 550, 4: 950 });
const REMOVE_FEE = 50;
const CORRUPT_FEE = 800;
const FUSE_FEE = 100;
const TEMPER_LEVELS = Object.freeze([0, 5, 15, 25, 35, 45]);
const CORRUPT_MIN_LEVEL = 25;
// teto do livro por nível (Lv 20 = 1400z libera Duos/Híbridos; Lv 30 = 2500z libera Palavras; Lv 40 = 4500z libera Supremas/Mítico)
const CEILINGS = [
  [40, 4500],
  [30, 2500],
  [20, 1400],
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
// 100% de pureza concede desconto de até 25% na taxa (sem zerar o valor frente a itens oficiais)
const forgeFee = core => Math.round((FORGE_FEE[core.tier] * (1.15 - core.purity * 0.4)) / 10) * 10;
const roomFor = (actor, forge) => ceilingFor(actor) - magicValue(forge);
const coreOf = value => (value?.tier ? value : readCore(value));

const basePrice = ({ base, actor }) => (!base || (base.actor && base.actor === actor) ? 0 : printed(base).cost);

const PRICES = {
  enchant: ({ core }) => [forgeFee(coreOf(core)), "enchant"],
  craft: params => (params.free ? [0, "free"] : [basePrice(params) + forgeFee(coreOf(params.core)), "craft"]),
  // itens oficiais de Fabula Ultima: desconta valor do núcleo opcional e da arma evoluída
  blueprint: ({ blueprint, core, free, evolveItem }) => {
    if (free || !blueprint || blueprint.kind === "artifact") return [0, "free"];
    const base = Number(blueprint.cost) || 0;
    const credit = evolveItem ? printed(evolveItem).cost : 0;
    const coreCredit = core && readCore(core) ? coreValue(readCore(core)) : 0;
    return [Math.max(0, base - credit - coreCredit), "blueprint"];
  },
  // arma customizada oficial: 300z base (+100z transformável + opcionais raros), desconta núcleo opcional
  customWeapon: ({ spec, core, free }) => {
    if (free) return [0, "free"];
    const base = computeCustomWeapon(spec).cost;
    const coreCredit = core && readCore(core) ? coreValue(readCore(core)) : 0;
    return [Math.max(0, base - coreCredit), "customWeapon"];
  },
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
  const others = forge.sockets.map((s, i) => (i === slot ? null : s));
  const list = qualityIds()
    .filter(id => fits(id, item, core))
    .map(id => {
      const simStep = Math.max(0, stepFor(core, "great", room));
      const simSockets = others.with(slot, { qualityId: id, core, step: simStep, grade: "great" });
      const damageScale = computeDamageScales(simSockets, actor)[slot];
      const wornScales = computeWornScales(simSockets, actor)[slot];
      const { blocked, when, ...offer } = qualityOffer(id, core, room, actor, later, damageScale, wornScales);
      const twin = taken.get(id);
      // impede repetir a mesma qualidade quando única por item (aegis/thorns/nemesis) ou com o mesmo nome
      const repeated = twin && (isUniqueQuality(id) || qualityOffer(id, twin, room).name === offer.name);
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
  *blueprint({ actor, blueprint, core, evolveItem }) {
    if (!blueprint) return yield [`${E}.noItem`];
    if (blueprint.kind === "artifact" && !game.user.isGM) yield [`${E}.gmOnly`];
    if (actor && !actor.isOwner) yield [`${E}.owner`];
    if (core) yield* coreProblems(core);
    if (blueprint.kind !== "artifact" && blueprint.cost > ceilingFor(actor) + 500) {
      yield ["FUF.Rules.Warn.blueprintCeiling", { zenit: ceilingFor(actor) + 500 }, "warning"];
    }
    if (evolveItem) yield ["FUF.Rules.Warn.evolving", { item: evolveItem.name }, "warning"];
  },
  *customWeapon({ actor, spec, core }) {
    if (actor && !actor.isOwner) yield [`${E}.owner`];
    if (core) yield* coreProblems(core);
    for (const reason of validateCustomWeapon(spec)) yield [`${E}.reason`, { reason }];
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
    const reqLevel = TEMPER_LEVELS[level + 1] ?? 0;
    if (actor?.type === "character" && setting(SETTINGS.LEVEL_CAP) && (actor.system.level?.value ?? 0) < reqLevel) {
      yield [`${E}.temperLevel`, { level: reqLevel, temper: level + 1 }];
    }
    if (protect === "fabula" && level + 1 >= RISKY_LEVEL && fabulaOf(actor) < 1) yield [`${E}.noFabula`];
    if (level + 1 >= RISKY_LEVEL && !protect) yield ["FUF.Rules.Warn.risky", { level: level - 1 }, "warning"];
  },
  *corrupt({ actor, item, core }) {
    yield* itemProblems(item, actor);
    yield* coreProblems(core);
    if (item?.type === "basic" && !game.user.isGM) yield [`${E}.gmOnly`];
    if (actor?.type === "character" && setting(SETTINGS.LEVEL_CAP) && (actor.system.level?.value ?? 0) < CORRUPT_MIN_LEVEL) {
      yield [`${E}.corruptLevel`, { level: CORRUPT_MIN_LEVEL }];
    }
    const owner = actor ?? item?.actor;
    if (owner?.items?.some(i => i !== item && isForgeable(i) && isEquipped(i) && isLocked(readForge(i)))) {
      yield [`${E}.corruptLimit`];
    }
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
  // avisa retorno decrescente e o que vai despertar ou se perder
  const simStep = Math.max(0, stepFor(core, cap, room));
  const next = { ...forge, sockets: forge.sockets.with(slot, { qualityId, core, step: simStep, grade: cap }) };
  const simScale = computeDamageScales(next.sockets, actor)[slot];
  const simWorn = computeWornScales(next.sockets, actor)[slot];
  const minWorn = Math.min(simWorn.mitigation, simWorn.sustain);
  if (offer.diminished || simScale < 1 || minWorn < 1) {
    const pct = Math.round(Math.min(simScale, offer.damageScale ?? 1, minWorn) * 100);
    if (pct < 100) yield ["FUF.Rules.Warn.diminishDamage", { pct }, "warning"];
  }
  const word = wordFor(next, item);
  const dPlan = word ? null : duoPlan(next);
  if (forge.word && forge.word.id !== word) yield ["FUF.Rules.Warn.wordLost", { name: wordInfo(forge.word.id).name }, "warning"];
  if (word) {
    const apex = isApexMet(word, next);
    const info = wordInfo(word, apex);
    const owner = actor ?? item?.actor;
    const otherWord = owner?.items?.find(i => i !== item && isForgeable(i) && isEquipped(i) && readForge(i).word);
    if (otherWord) {
      yield ["FUF.Rules.Warn.wordLimit", { item: otherWord.name }, "warning"];
    }
    if (forge.duo) {
      yield ["FUF.Rules.Warn.duoSubsumed", { word: info.name, duo: duoInfo(forge.duo.id, !!forge.duo.hybrid).name }, "warning"];
    }
    if (apex && (!forge.word || forge.word.id !== word || !forge.word.apex)) {
      yield ["FUF.Rules.Warn.apexBorn", { name: info.name }, "warning"];
    } else if (forge.word?.id !== word) {
      yield [isDiscovered(word) ? "FUF.Rules.Warn.wordBorn" : "FUF.Rules.Warn.wordHint", { name: info.name }, "warning"];
      if (info.chosen && !apex) {
        yield [
          "FUF.Rules.Warn.apexHint",
          { name: info.name, species: t(SPECIES[info.apex.species].label), tier: t(TIERS[info.apex.minTier].label) },
          "warning"
        ];
      }
    }
  }
  if (dPlan && (forge.duo?.id !== dPlan.id || !!forge.duo?.hybrid !== dPlan.hybrid))
    yield [dPlan.hybrid ? "FUF.Rules.Warn.hybridDuoBorn" : "FUF.Rules.Warn.duoBorn", { name: duoInfo(dPlan.id, dPlan.hybrid).name }, "warning"];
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
