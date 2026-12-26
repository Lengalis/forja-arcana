import { ELEMENTS, GRADES, SPECIES, TIERS, SETTINGS, gradeOf } from "../constants.js";
import { t, clamp, clone, randomID, ForgeError } from "../util.js";
import { transact } from "./transaction.js";
import { report, line } from "./outcome.js";
import { readCore, coreItemData, coreName, coreQuantity, fusionElement, twinOf } from "./cores.js";
import { readForge, isEquipped, isForgeable, isLocked, MAX_HEAT } from "./forge.js";
import { settle, effectsOfKind, magicValue } from "./awaken.js";
import { qualityEffects, qualityRecipe, stepFor, STEP_ZENIT, computeDamageScales, computeWornScales } from "./catalog.js";
import { describeRecipe } from "./recipes.js";
import { temperEffects, temperText, corruptionOf, corruptionEffects, corruptionInfo, overloadEffects, overloadInfo } from "./pacts.js";
import { check, costOf, bonusScore, zenitOf, ceilingFor, allowedGrade, fabulaOf, RISKY_LEVEL } from "./costs.js";
import { art, effectFlag } from "./native.js";
import { spendFabula } from "./actor.js";
import { getBlueprint, buildBlueprintItem, blueprintName, describeBlueprintAutomation } from "./blueprints.js";
import { buildCustomWeaponItem, computeCustomWeapon } from "./custom-weapon.js";
import { MODULE_ID, FLAGS } from "../constants.js";

const O = "FUF.Rules.Outcome";
const text = (key, data) => t(`${O}.${key}`, data);
const roman = tier => t(TIERS[tier].label);

function demand(op, params) {
  const { ok, error } = check(op, params);
  if (!ok) throw new ForgeError("FUF.Rules.Error.reason", { reason: error });
}

// sem jogar não soma bônus. Bônus nenhum chega no mítico, esse só na mão
function judge(result, help) {
  const played = result && !result.direct && !result.abandoned;
  const bonus = played ? bonusScore(help).total : 0;
  const raw = Math.round(result?.score ?? GRADES.great.min);
  const score = clamp(raw + bonus, 0, raw < GRADES.mythic.min ? GRADES.mythic.min - 1 : 100);
  return { score, grade: gradeOf(score), bonus, played };
}

// o mestre aplicando direto passa por cima da trava
function lockQuality(verdict, actor, result) {
  const grade = result?.direct && game.user.isGM ? verdict.grade : allowedGrade(actor, verdict.grade);
  if (grade === verdict.grade) return { verdict };
  const names = { earned: t(GRADES[verdict.grade].label), given: t(GRADES[grade].label), level: GRADES[verdict.grade].level };
  return { verdict: { ...verdict, grade }, held: line("fa-solid fa-lock", text("locked", names), "info") };
}

const alive = item => !item.parent || item.parent.items.has(item.id);
async function consume(tx, core, amount = 1) {
  if (!alive(core)) throw new ForgeError("FUF.Rules.Error.noCore");
  const left = coreQuantity(core) - amount;
  if (left > 0) await tx.update([[core, { "system.quantity.value": left }]]);
  else await tx.remove(core.parent, "Item", [core.id]);
}
async function hand(tx, actor, data) {
  const twin = twinOf(actor, data);
  if (twin) return tx.update([[twin, { "system.quantity.value": coreQuantity(twin) + 1 }]]);
  await tx.create(actor ?? null, "Item", [{ ...data, _id: randomID() }]);
}
// perde um tier, no tier 1 some
async function crack(tx, item) {
  const core = readCore(item);
  if (core.tier === 1) {
    await consume(tx, item);
    return line("fa-solid fa-heart-crack", text("shattered", { core: item.name }), "danger");
  }
  const { name } = item;
  const cracked = { ...core, tier: core.tier - 1 };
  const data = coreItemData(cracked, item.name === coreName(core) ? {} : { name: item.name });
  if (coreQuantity(item) > 1) {
    await consume(tx, item);
    await tx.create(item.parent, "Item", [{ ...data, _id: randomID() }]);
  } else {
    await tx.update([
      [
        item,
        {
          name: data.name,
          img: data.img,
          "system.cost.value": data.system.cost.value,
          "system.summary.value": data.system.summary.value,
          "system.description": data.system.description,
          ...flagChange(data)
        }
      ]
    ]);
  }
  return line("fa-solid fa-gem", text("cracked", { core: name, tier: roman(cracked.tier) }), "danger");
}
const flagChange = data => Object.fromEntries(Object.entries(data.flags).map(([scope, flags]) => [`flags.${scope}`, flags]));

async function settleAccounts(tx, actor, { zenit = 0, fabula = 0 }) {
  if (!actor) return;
  const changes = {};
  if (zenit) changes["system.resources.zenit.value"] = zenitOf(actor) - zenit;
  if (fabula) changes["system.resources.fp.value"] = fabulaOf(actor) + fabula;
  await tx.update([[actor, changes]]);
}
// mítico jogado dá 1 PF
const reward = (actor, { grade, played }) => (played && grade === "mythic" && actor?.type === "character" ? 1 : 0);

const paidLine = ({ zenit }) => (zenit ? line("fa-solid fa-coins", text("paid", { zenit })) : null);
const heatLine = forge => line("fa-solid fa-fire", text("heat", { heat: forge.temper.heat, points: forge.temper.heat * 3 }), "info");
const wakeLines = ({ word, duo }) => [
  word &&
    line(
      word.apexActive ? "fa-solid fa-crown" : "fa-solid fa-book-open",
      text(word.apexActive ? "apexWord" : "word", { name: word.name, text: word.brief ?? word.summary }),
      "gold"
    ),
  duo &&
    line(
      duo.hybrid ? "fa-solid fa-atom" : "fa-solid fa-link",
      text(duo.hybrid ? "hybridDuo" : "duo", { name: duo.name, text: duo.brief ?? duo.summary }),
      "gold"
    )
];
const equipLine = item => (isEquipped(item) ? null : line("fa-solid fa-hand", text("equip")));
const warmer = forge => ({ ...forge, temper: { ...forge.temper, heat: Math.min(MAX_HEAT, forge.temper.heat + 1) } });

async function engrave(tx, { actor, item, core, slot, qualityId, grade, score, changes = {}, mark = {} }) {
  const forge = readForge(item);
  const data = readCore(core);
  const step = stepFor(data, grade, ceilingFor(actor) - magicValue(forge));
  const previewSockets = forge.sockets.with(slot, { core: data, qualityId, grade, step });
  const damageScale = computeDamageScales(previewSockets, item.actor)[slot];
  const wornScales = computeWornScales(previewSockets, item.actor)[slot];
  const effects = qualityEffects(qualityId, data, step, grade, item.type, { slot, step }, item.actor, damageScale, wornScales);
  const socket = {
    id: randomID(),
    core: { ...data, name: core.name, img: core.img },
    qualityId,
    grade,
    score,
    step,
    damageScale,
    wornScales,
    effectIds: effects.map(e => e._id),
    zenit: STEP_ZENIT[step]
  };
  const next = {
    ...forge,
    sockets: forge.sockets.with(slot, socket),
    temper: { ...forge.temper, heat: 0 },
    mark: { ...forge.mark, ...mark }
  };
  const born = await settle(tx, item, next, { create: effects, changes });
  return { ...born, recipe: qualityRecipe(qualityId, data, step, grade, item.actor, damageScale, wornScales), name: effects[0].name };
}

export async function enchant({ actor, item, core, slot, qualityId, result = null, bond }) {
  actor ??= item.actor;
  const params = { actor, item, core, slot, qualityId };
  demand("enchant", params);
  const earned = judge(result, { item, bond, helpers: result?.helpers });
  const { verdict, held } = lockQuality(earned, actor, result);
  const cost = costOf("enchant", params);
  const fabulaGained = reward(actor, earned);
  const ok = verdict.grade !== "fail";
  const coreLabel = core.name;
  const lines = await transact([actor, item, core], async tx => {
    if (!ok) {
      const forge = warmer(readForge(item));
      await settle(tx, item, forge);
      const broken = await crack(tx, core);
      await settleAccounts(tx, actor, cost);
      return [broken, heatLine(forge), paidLine(cost)];
    }
    const made = await engrave(tx, { actor, item, core, slot, qualityId, ...verdict });
    await consume(tx, core);
    await settleAccounts(tx, actor, { ...cost, fabula: fabulaGained });
    return [
      line("fa-solid fa-wand-magic-sparkles", `${made.name}: ${describeRecipe(made.recipe)}`, "ok"),
      held,
      ...wakeLines(made),
      equipLine(item),
      paidLine(cost)
    ];
  });
  const forge = readForge(item);
  return report({
    op: "enchant",
    ok,
    score: verdict.score,
    grade: verdict.grade,
    actor,
    item,
    fabulaGained,
    lines,
    title: text(ok ? "enchant" : "enchantFail", { core: coreLabel, item: item.name }),
    ...(ok && forge.word && { word: forge.word.id }),
    ...(ok && forge.duo && { duo: forge.duo.id })
  });
}

export async function craft({ actor = null, base, name, img, core, qualityId, result = null, free = false, bond }) {
  if (free && !game.user.isGM) throw new ForgeError("FUF.Rules.Error.gmOnly");
  const params = { actor, base, name, core, qualityId, free };
  demand("craft", params);
  const earned = judge(result, { bond, helpers: result?.helpers });
  const { verdict, held } = lockQuality(earned, actor, result);
  const ok = verdict.grade !== "fail";
  const owned = !!base.actor && base.actor === actor;
  // falhou: não cobra a base
  const cost = ok ? costOf("craft", params) : free ? { zenit: 0 } : costOf("enchant", params);
  const fabulaGained = reward(actor, earned);
  let item = owned ? base : null;
  const title = name?.trim() || base.name;
  const lines = await transact([actor, base, core], async tx => {
    if (!ok) {
      const broken = await crack(tx, core);
      await settleAccounts(tx, actor, cost);
      return [broken, paidLine(cost)];
    }
    if (!owned) [item] = await tx.create(actor, "Item", [freshCopy(base, title, img)]);
    const changes = owned ? { name: title, ...(img && { img }) } : {};
    const made = await engrave(tx, {
      actor,
      item,
      core,
      slot: 0,
      qualityId,
      ...verdict,
      changes,
      mark: owned ? { name: title, img: img ?? null } : {}
    });
    await consume(tx, core);
    await settleAccounts(tx, actor, { ...cost, fabula: fabulaGained });
    return [
      line("fa-solid fa-wand-magic-sparkles", `${made.name}: ${describeRecipe(made.recipe)}`, "ok"),
      held,
      ...wakeLines(made),
      equipLine(item),
      paidLine(cost)
    ];
  });
  return report({
    op: "craft",
    ok,
    score: verdict.score,
    grade: verdict.grade,
    actor,
    item: ok ? item : null,
    target: ok ? item : { name: title, img: img ?? base.img },
    fabulaGained,
    lines,
    title: text(ok ? "craft" : "craftFail", { base: base.name })
  });
}
function freshCopy(base, name, img) {
  const data = base.toObject?.() ?? clone(base);
  for (const key of ["_id", "folder", "sort", "ownership", "_stats"]) delete data[key];
  // o sistema gera outro fuid
  delete data.system.fuid;
  return { ...data, _id: randomID(), name, img: img || data.img };
}

// aplica +1 de têmpera de bônus quando a forja atinge Obra-prima ou Mítico num equipamento forjável
function applyMasterworkTemper(itemData, grade) {
  if (!["masterwork", "mythic"].includes(grade) || !isForgeable(itemData)) return null;
  const bonus = temperEffects(itemData.type, 1);
  if (!bonus.length) return null;
  itemData.effects = [...(itemData.effects ?? []), ...bonus];
  const baseForge = readForge(itemData);
  itemData.flags = {
    ...(itemData.flags ?? {}),
    [MODULE_ID]: {
      ...(itemData.flags?.[MODULE_ID] ?? {}),
      [FLAGS.FORGE]: { ...baseForge, temper: { ...baseForge.temper, level: 1, effectId: bonus[0]._id } }
    }
  };
  return temperText(itemData.type, 1);
}

// forja um item oficial pré-feito de Fabula Ultima (arma, armadura, escudo, acessório, arma customizada, módulo ou artefato)
export async function craftBlueprint({ actor = null, blueprintId, core = null, name = "", img = null, result = null, free = false, evolveItem = null, bond } = {}) {
  if (free && !game.user.isGM) throw new ForgeError("FUF.Rules.Error.gmOnly");
  const blueprint = getBlueprint(blueprintId);
  const params = { actor, blueprint, core, free, evolveItem };
  demand("blueprint", params);
  const earned = result ? judge(result, { bond, helpers: result?.helpers }) : { score: GRADES.great.min, grade: "great", bonus: 0, played: false };
  const ok = earned.grade !== "fail";
  const cost = ok ? costOf("blueprint", params) : { zenit: 0 };
  const fabulaGained = reward(actor, earned);
  const title = name?.trim() || blueprintName(blueprint);
  let item = null;
  const targets = [actor, core, evolveItem].filter(Boolean);
  const lines = await transact(targets, async tx => {
    if (!ok) {
      const broken = core ? await crack(tx, core) : null;
      return [broken, line("fa-solid fa-hammer", text("blueprintFailed"), "danger")].filter(Boolean);
    }
    const data = buildBlueprintItem(blueprint, { actor, customName: title, customImg: img });
    const bonusTemper = applyMasterworkTemper(data, earned.grade);
    [item] = await tx.create(actor, "Item", [data]);
    if (evolveItem && evolveItem.parent === actor) await tx.remove(actor, "Item", [evolveItem.id]);
    if (core) await consume(tx, core);
    await settleAccounts(tx, actor, { ...cost, fabula: fabulaGained });
    const autoTags = describeBlueprintAutomation(blueprint);
    return [
      autoTags.length && line("fa-solid fa-bolt", text("blueprintAuto", { count: autoTags.length, summary: autoTags.slice(0, 3).join(" · ") }), "ok"),
      bonusTemper && line("fa-solid fa-fire", text("tempered", { level: 1, text: bonusTemper }), "gold"),
      evolveItem && line("fa-solid fa-arrow-up", text("evolved", { from: evolveItem.name }), "info"),
      core && line("fa-solid fa-gem", text("coreUsed", { core: core.name }), "info"),
      isForgeable(item) && equipLine(item),
      paidLine(cost)
    ].filter(Boolean);
  });
  return report({
    op: "craft",
    ok,
    score: result ? earned.score : undefined,
    grade: result ? earned.grade : undefined,
    actor,
    item: ok ? item : null,
    target: ok ? item : { name: title, img: img || art(blueprint.img) },
    fabulaGained,
    lines,
    title: text(ok ? "blueprint" : "blueprintFail", { name: title })
  });
}

// forja uma Arma Customizada criada no construtor interativo oficial dos Atlas
export async function craftCustomWeapon({ actor = null, spec, core = null, result = null, free = false, bond } = {}) {
  if (free && !game.user.isGM) throw new ForgeError("FUF.Rules.Error.gmOnly");
  const params = { actor, spec, core, free };
  demand("customWeapon", params);
  const calc = computeCustomWeapon(spec);
  const earned = result ? judge(result, { bond, helpers: result?.helpers }) : { score: GRADES.great.min, grade: "great", bonus: 0, played: false };
  const ok = earned.grade !== "fail";
  const cost = ok ? costOf("customWeapon", params) : { zenit: 0 };
  const fabulaGained = reward(actor, earned);
  const title = calc.spec.name.trim() || t("FUF.Craft.Custom.defaultName");
  let item = null;
  const targets = [actor, core].filter(Boolean);
  const lines = await transact(targets, async tx => {
    if (!ok) {
      const broken = core ? await crack(tx, core) : null;
      return [broken, line("fa-solid fa-hammer", text("blueprintFailed"), "danger")].filter(Boolean);
    }
    const data = buildCustomWeaponItem(calc.spec, { actor });
    const bonusTemper = applyMasterworkTemper(data, earned.grade);
    [item] = await tx.create(actor, "Item", [data]);
    if (core) await consume(tx, core);
    await settleAccounts(tx, actor, { ...cost, fabula: fabulaGained });
    return [
      line(
        "fa-solid fa-khanda",
        text(calc.transforming ? "customTransforming" : "customBuilt", {
          name: title,
          cost: calc.cost
        }),
        "ok"
      ),
      bonusTemper && line("fa-solid fa-fire", text("tempered", { level: 1, text: bonusTemper }), "gold"),
      core && line("fa-solid fa-gem", text("coreUsed", { core: core.name }), "info"),
      equipLine(item),
      paidLine(cost)
    ].filter(Boolean);
  });
  return report({
    op: "craft",
    ok,
    score: result ? earned.score : undefined,
    grade: result ? earned.grade : undefined,
    actor,
    item: ok ? item : null,
    target: ok ? item : { name: title, img: calc.img },
    fabulaGained,
    lines,
    title: text(ok ? "customWeapon" : "blueprintFail", { name: title })
  });
}

const ACCIDENT = { base: 0.25, perBond: 0.05 };
const pick = list => list[Math.floor(Math.random() * list.length)];

// guarda o elemento que se perdeu
const shadow = (element, first, second) => [second.element, first.element].find(e => e !== element && e !== "physical") ?? null;

// usado na prévia e na fusão
export function fusionForecast(a, b, strength = 0) {
  const [first, second] = b.tier > a.tier ? [b, a] : [a, b];
  const twins = first.element === second.element && first.species === second.species;
  const element = fusionElement(first.element, second.element);
  return {
    child: {
      tier: first.tier,
      element,
      species: first.species,
      echo: shadow(element, first, second),
      hybrid: true,
      source: null,
      purity: (first.purity + second.purity) / 2,
      instability: clamp((first.instability + second.instability) / 2 + 0.1 - strength * 0.05, 0.05, 0.45)
    },
    rises: first.tier === second.tier && first.tier < 4,
    risk: twins ? clamp(ACCIDENT.base + first.instability - strength * ACCIDENT.perBond, 0, 1) : 0
  };
}

export async function fuse({ actor = null, a, b, result = null, bond }) {
  const params = { actor, a, b };
  demand("fuse", params);
  const earned = judge(result, { bond, helpers: result?.helpers });
  const { verdict, held } = lockQuality(earned, actor, result);
  const ok = verdict.grade !== "fail";
  const [strong, weak] = readCore(b).tier > readCore(a).tier ? [b, a] : [a, b];
  const [first, second] = [readCore(strong), readCore(weak)];
  const cost = costOf("fuse", params);
  const fabulaGained = 0;
  const names = { a: a.name, b: b.name };
  const lv = actor?.type === "character" && game.settings.get(MODULE_ID, SETTINGS.LEVEL_CAP) ? (actor.system.level?.value ?? 5) : 50;
  const maxTier = lv >= 35 ? 4 : lv >= 20 ? 3 : lv >= 10 ? 2 : 1;
  let made = null;
  let accident = false;
  if (ok) {
    const { child, rises, risk } = fusionForecast(first, second, Math.max(0, bond?.strength ?? 0));
    accident = Math.random() < risk;
    const fine = ["masterwork", "mythic"].includes(verdict.grade);
    const element = accident ? pick(Object.keys(ELEMENTS).filter(e => e !== first.element)) : child.element;
    const desiredTier = Math.min(4, first.tier + (accident || (rises && fine) ? 1 : 0));
    made = {
      ...child,
      element,
      echo: shadow(element, first, second),
      tier: Math.max(first.tier, Math.min(desiredTier, maxTier)),
      species: accident ? pick(Object.keys(SPECIES).filter(s => s !== first.species)) : child.species,
      purity: clamp(child.purity + { normal: -0.05, great: 0, rare: 0.02, masterwork: 0.05, mythic: 0.1 }[verdict.grade], 0.3, 1)
    };
  }
  const data = made && coreItemData(made);
  const lines = await transact([actor, a, ...(a === b ? [] : [b])], async tx => {
    if (!ok) {
      const broken = await crack(tx, weak);
      await settleAccounts(tx, actor, cost);
      return [broken, line("fa-solid fa-gem", text("fuseKept", { core: strong.name })), paidLine(cost)];
    }
    if (a === b) await consume(tx, a, 2);
    else {
      await consume(tx, a);
      await consume(tx, b);
    }
    await hand(tx, actor ?? a.actor, data);
    await settleAccounts(tx, actor, cost);
    return [
      line("fa-solid fa-gem", text("fused", { core: data.name }), "ok"),
      held,
      accident && line("fa-solid fa-burst", text("accident"), "gold"),
      made.tier > first.tier && !accident && line("fa-solid fa-arrow-up", text("rose", { tier: roman(made.tier) }), "ok"),
      paidLine(cost)
    ];
  });
  const born = data && ((actor ?? a.actor)?.items ?? game.items).find(i => i.name === data.name && readCore(i));
  return report({
    op: "fuse",
    ok,
    score: verdict.score,
    actor,
    item: born ?? null,
    target: born ?? { name: strong.name, img: strong.img },
    accident,
    fabulaGained,
    lines,
    title: text(ok ? "fuse" : "fuseFail", names)
  });
}

export async function temper({ actor, item, result = null, protect = null, bond }) {
  actor ??= item.actor;
  const params = { actor, item, protect };
  demand("temper", params);
  const forge = readForge(item);
  const { level } = forge.temper;
  const risky = level + 1 >= RISKY_LEVEL;
  const verdict = judge(result, { item, bond, helpers: result?.helpers });
  const ok = verdict.grade !== "fail";
  const guarded = risky ? protect : null;
  const cost = costOf("temper", params);
  const fabulaGained = 0;
  const reached = ok ? level + 1 : risky && !guarded ? level - 1 : level;
  const lines = await transact([actor, item], async tx => {
    if (guarded === "fabula") {
      await tx.step(
        async () => {
          if (!(await spendFabula(actor))) throw new ForgeError("FUF.Rules.Error.noFabula");
        },
        () => actor.update({ "system.resources.fp.value": fabulaOf(actor) + 1 })
      );
    }
    const base = ok ? { ...forge, temper: { ...forge.temper, heat: 0 } } : warmer(forge);
    const effects = reached && reached !== level ? temperEffects(item.type, reached) : [];
    const next = {
      ...base,
      temper: { ...base.temper, level: reached, effectId: reached === level ? forge.temper.effectId : (effects[0]?._id ?? null) }
    };
    await settle(tx, item, next, { create: effects, remove: reached === level ? [] : effectsOfKind(item, "temper").map(e => e.id) });
    await settleAccounts(tx, actor, { ...cost, fabula: fabulaGained });
    return [
      ok
        ? line("fa-solid fa-fire", text("tempered", { level: reached, text: temperText(item.type, reached) }), "ok")
        : reached < level
          ? line("fa-solid fa-arrow-down", text("temperLost", { level: reached }), "danger")
          : line("fa-solid fa-shield", text(guarded ? "temperGuarded" : "temperKept", { level }), "info"),
      !ok && heatLine(next),
      paidLine(cost)
    ];
  });
  return report({
    op: "temper",
    ok,
    score: verdict.score,
    actor,
    item,
    fabulaGained,
    lines,
    title: text(ok ? "temper" : "temperFail", { item: item.name })
  });
}

export async function corrupt({ actor, item, core, result = null, bond }) {
  actor ??= item.actor;
  const params = { actor, item, core };
  demand("corrupt", params);
  const verdict = judge(result, { item, bond, helpers: result?.helpers });
  const cost = costOf("corrupt", params);
  const fabulaGained = reward(actor, verdict);
  const formula = { mythic: "2d4kh", fail: "2d4kl" }[verdict.grade] ?? "1d4";
  const { roll, id, lines } = await transact([actor, item, core], async tx => {
    // rola antes de gravar qualquer coisa
    const cast = await new Roll(formula).evaluate();
    await cast.toMessage(
      { speaker: ChatMessage.getSpeaker({ actor }), flavor: text("corruptRoll", { item: item.name }) },
      { rollMode: CONST.DICE_ROLL_MODES.PUBLIC }
    );
    const face = corruptionOf(cast.total);
    const effects = corruptionEffects(face);
    const forge = readForge(item);
    await settle(
      tx,
      item,
      { ...forge, temper: { ...forge.temper, heat: 0, corruption: { id: face, effectId: effects[0]._id } } },
      { create: effects }
    );
    await consume(tx, core);
    await settleAccounts(tx, actor, { ...cost, fabula: fabulaGained });
    const { name, summary } = corruptionInfo(face);
    return {
      roll: cast.total,
      id: face,
      lines: [
        line("fa-solid fa-moon", `${name}: ${summary}`, face === "hunger" ? "danger" : face === "crown" ? "gold" : "ok"),
        line("fa-solid fa-lock", text("sealed"), "danger"),
        paidLine(cost)
      ]
    };
  });
  return report({
    op: "corrupt",
    ok: true,
    score: verdict.score,
    actor,
    item,
    fabulaGained,
    lines,
    roll,
    corruption: id,
    title: text("corrupt", { item: item.name, roll })
  });
}

const emptied = (forge, slot) => ({ ...forge, sockets: forge.sockets.with(slot, null) });

export async function overload({ actor, item, slot }) {
  actor ??= item.actor;
  demand("overload", { actor, item, slot });
  const forge = readForge(item);
  const { core, effectIds } = forge.sockets[slot];
  const effects = overloadEffects(core.element, core.tier);
  for (const e of effects)
    e.flags.projectfu = {
      Source: { name: item.name, actorUuid: actor.uuid, itemUuid: item.uuid, effectUuid: null, fuid: null },
      Temporary: true
    };
  await transact([actor, item], async tx => {
    await tx.create(actor, "ActiveEffect", effects);
    await settle(tx, item, emptied(forge, slot), { remove: effectIds });
  });
  const { name, summary } = overloadInfo(core.element, core.tier);
  return report({
    op: "overload",
    ok: true,
    actor,
    item,
    title: text("overload", { core: core.name }),
    lines: [line("fa-solid fa-burst", `${name}: ${summary}`, "gold"), line("fa-regular fa-circle", text("slotFree"))]
  });
}

export async function remove({ actor, item, slot }) {
  actor ??= item.actor;
  demand("remove", { actor, item, slot });
  const forge = readForge(item);
  const { core, effectIds } = forge.sockets[slot];
  const cost = costOf("remove", { actor, item, slot });
  await transact([actor, item], async tx => {
    await settle(tx, item, emptied(forge, slot), { remove: effectIds });
    await hand(tx, actor, coreItemData(core, { name: core.name, img: core.img }));
    await settleAccounts(tx, actor, cost);
  });
  return report({
    op: "remove",
    ok: true,
    actor,
    item,
    title: text("remove", { item: item.name }),
    lines: [line("fa-solid fa-gem", text("returned", { core: core.name }), "ok"), paidLine(cost)]
  });
}

// devolve os núcleos e mantém o que foi mudado à mão
export async function restore({ actor, item }) {
  actor ??= item.actor;
  if (!isForgeable(item)) throw new ForgeError("FUF.Rules.Error.notForgeable");
  if (!item.isOwner) throw new ForgeError("FUF.Rules.Error.owner");
  const forge = readForge(item);
  if (isLocked(forge) && !game.user.isGM) throw new ForgeError("FUF.Rules.Error.locked");
  const cores = forge.sockets.filter(Boolean).map(s => s.core);
  const { original, mark } = forge;
  const changes = {
    ...(original && mark.name && item.name === mark.name && { name: original.name }),
    ...(original && mark.img && item.img === mark.img && { img: original.img })
  };
  const blank = {
    ...forge,
    sockets: [null, null, null],
    temper: { level: 0, heat: 0, effectId: null, corruption: null },
    word: null,
    duo: null,
    mark: { ...mark, name: null, img: null }
  };
  await transact([actor, item], async tx => {
    await settle(tx, item, blank, { remove: item.effects.filter(effectFlag).map(e => e.id), changes });
    for (const core of cores) await hand(tx, actor, coreItemData(core, { name: core.name, img: core.img }));
  });
  return report({
    op: "restore",
    ok: true,
    actor,
    item,
    title: text("restore", { item: item.name }),
    lines: [
      line("fa-solid fa-rotate-left", text("restored"), "ok"),
      ...cores.map(c => line("fa-solid fa-gem", text("returned", { core: c.name })))
    ]
  });
}

export async function unlock({ item, slots, links }) {
  if (!game.user.isGM) throw new ForgeError("FUF.Rules.Error.gmOnly");
  const forge = readForge(item);
  const wanted = slots === undefined ? forge.slots : clamp(slots, 1, forge.sockets.length);
  if (forge.sockets.some((s, i) => s && i >= wanted)) throw new ForgeError("FUF.Rules.Error.slotBusy");
  await transact(item, tx => settle(tx, item, { ...forge, slots: wanted, links: links ? [!!links[0], !!links[1]] : forge.links }));
  return readForge(item);
}
