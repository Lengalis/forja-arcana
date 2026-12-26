// Catálogo completo de itens oficiais pré-feitos de Fabula Ultima (Livro Básico e Atlas de Alta, Natural e Tecno Fantasia)
// e compilador nativo de ActiveEffects / Rule Elements compatível com projectfu v4.16.3.
import { ELEMENTS, MODULE_ID, FLAGS, CHALLENGES } from "../constants.js";
import { t, escapeHTML, randomID } from "../util.js";
import { MODE, STATUSES, art, change, TRIGGER, PREDICATE, ACTION, rule, effectData, autoApply } from "./native.js";
import { CORE_WEAPONS } from "./catalogs/core-weapons.js";
import { CORE_GEAR } from "./catalogs/core-gear.js";
import { ATLAS_GEAR } from "./catalogs/atlas-gear.js";
import { CUSTOM_WEAPONS } from "./catalogs/custom-weapons.js";
import { ARTIFACTS } from "./catalogs/artifacts.js";

export const BLUEPRINTS = Object.freeze([
  ...CORE_WEAPONS,
  ...CORE_GEAR,
  ...ATLAS_GEAR,
  ...CUSTOM_WEAPONS,
  ...ARTIFACTS
]);

const BY_ID = new Map(BLUEPRINTS.map(bp => [bp.id, bp]));

export const BLUEPRINT_BOOKS = Object.freeze(["all", "core", "high", "natural", "techno"]);
export const BLUEPRINT_KINDS = Object.freeze([
  "weapon",
  "customWeapon",
  "armor",
  "shield",
  "accessory",
  "weaponModule",
  "artifact"
]);

const isPt = () => (game.i18n?.lang ?? "pt-BR").toLowerCase().startsWith("pt");

export const blueprintName = bp => (isPt() ? bp.pt : bp.en) || bp.pt || bp.en;
export const blueprintAltName = bp => (isPt() ? bp.en : bp.pt) || "";
export const blueprintQuality = bp => (isPt() ? bp.qPt : bp.qEn) || bp.qPt || bp.qEn || "";
export const getBlueprint = id => BY_ID.get(id) ?? null;

export function blueprintElement(bp) {
  if (bp.element && bp.element in ELEMENTS) return bp.element;
  if (bp.dmgType && bp.dmgType in ELEMENTS) return bp.dmgType;
  if (bp.primary?.damage?.type && bp.primary.damage.type in ELEMENTS) return bp.primary.damage.type;
  const fxList = fxEntries(bp);
  for (const fx of fxList) {
    if (fx.aff?.[0] in ELEMENTS) return fx.aff[0];
    if (fx.overrideSpellType?.[0] in ELEMENTS) return fx.overrideSpellType[0];
    if (fx.meleeRetaliate?.[1] in ELEMENTS) return fx.meleeRetaliate[1];
  }
  return "physical";
}

export function blueprintTier(bp) {
  if (bp.kind === "artifact") return 4;
  const cost = Number(bp.cost) || 0;
  if (cost >= 1400) return 4;
  if (cost >= 800) return 3;
  if (cost >= 450) return 2;
  return 1;
}

// nível base de dificuldade do minigame (1 Brasa .. 7 Apoteose; Centelha 0 é desbloqueada por atributos altos)
export function blueprintLevel(bp, core = null) {
  const tier = core ? Math.max(core.tier, blueprintTier(bp)) : blueprintTier(bp);
  let level = tier;
  const triggered = fxEntries(bp).some(hasAutomatedTrigger);
  if (triggered) level += 1;
  if (bp.kind === "artifact" || bp.kind === "customWeapon" || (Number(bp.cost) || 0) >= 1600) level += 1;
  if ((bp.kind === "artifact" && (triggered || (core?.tier ?? 0) >= 4)) || (Number(bp.cost) || 0) >= 2400) level += 1;
  return Math.min(CHALLENGES - 1, Math.max(1, level));
}

export function listBlueprints({ book = "all", kind = "all", category = "all", includeArtifacts = false } = {}) {
  return BLUEPRINTS.filter(bp => {
    if (bp.kind === "artifact" && !includeArtifacts && kind !== "artifact") return false;
    if (book !== "all" && bp.book !== book) return false;
    if (kind !== "all" && bp.kind !== kind) return false;
    if (category !== "all") {
      const cat = bp.category ?? bp.primary?.category;
      if (cat !== category) return false;
    }
    return true;
  }).sort((a, b) => a.cost - b.cost || blueprintName(a).localeCompare(blueprintName(b)));
}

const fxEntries = bp => (!bp?.fx ? [] : Array.isArray(bp.fx) ? bp.fx : [bp.fx]);

const AFFINITY = {
  rs: ["", MODE.CUSTOM, "upgrade"],
  vu: ["", MODE.CUSTOM, "downgrade"],
  im: [".current", MODE.UPGRADE, "2"],
  ab: [".current", MODE.UPGRADE, "3"]
};

const TRIGGER_KEYS = new Set([
  "slayer",
  "slayerSingle",
  "rankSlayer",
  "vsEffectDmg",
  "vsBondDmg",
  "exprDmg",
  "spellDmg",
  "spellHeal",
  "weaponMultiDmg",
  "pierce",
  "mindLoss",
  "onHitStatus",
  "onSpellStatus",
  "onHitGain",
  "onHitDrain",
  "checkBonus",
  "expenseMod",
  "consumableMod",
  "shardStatus",
  "meleeRetaliate",
  "struckStatus",
  "struckGain",
  "infernalClock",
  "firstStrikeDmg",
  "brainwaveReset",
  "brainwaveErase",
  "voltaicBurst",
  "multi",
  "canHitFlying",
  "promptOn"
]);

const hasAutomatedTrigger = fx => Object.keys(fx).some(k => TRIGGER_KEYS.has(k));

export function hasBlueprintAutomation(bp) {
  const list = fxEntries(bp);
  if (list.length > 0) return true;
  if (bp.kind === "customWeapon" && (bp.primary?.customs?.includes("quick") || bp.secondary?.customs?.includes("quick"))) return true;
  return false;
}

export function hasBlueprintTriggers(bp) {
  return fxEntries(bp).some(hasAutomatedTrigger);
}

// converte predicados declarativos dos catálogos em Rule Predicates nativos do projectfu
function buildPreds(list = []) {
  const out = [];
  for (const p of list) {
    if (p.species) out.push(PREDICATE.species(p.species[0], p.species[1]));
    if (p.effect) out.push(PREDICATE.effect(p.effect[0], p.effect[1], p.effect[2] ?? "any"));
    if (p.bond !== undefined) out.push(PREDICATE.bond(p.bond));
    if (p.targeting) out.push(PREDICATE.targeting(p.targeting));
    if (p.uses) out.push(PREDICATE.uses(p.uses));
    if (p.rank) out.push(PREDICATE.rank(p.rank));
    if (p.spell) out.push(PREDICATE.spell(p.spell));
    if (p.weapon) out.push(PREDICATE.weapon(p.weapon));
    if (p.traits) out.push(PREDICATE.traits(p.traits[0], p.traits[1] ?? "any"));
    if (p.enemy) out.push(PREDICATE.enemy());
    if (p.ally) out.push(PREDICATE.ally());
  }
  return out;
}

// gera par auto/manual para ações de recurso em eventos sem cartão de chat (sincronizado pelo upkeep.js)
function resourceRulePair(trigger, { res, amount, selector, predicates = [], title, auto }) {
  const positive = amount >= 0;
  const abs = Math.abs(amount);
  const resUpper = res.toUpperCase();
  const verb = positive ? (isPt() ? "recupera" : "regains") : isPt() ? "perde" : "loses";
  const inline = positive ? `@GAIN[${abs} ${res}]` : `@LOSS[${abs} ${res}]`;
  const heading = `<strong>${escapeHTML(title)}:</strong> ${verb} ${abs} ${resUpper}.`;
  return [
    {
      ...rule(trigger, [ACTION.message(heading), ACTION.resource(res, amount)], { predicates, selector, enabled: auto }),
      mode: "auto"
    },
    {
      ...rule(trigger, [ACTION.message(`${heading} ${inline}`)], { predicates, selector, enabled: !auto }),
      mode: "manual"
    }
  ];
}

// mapeia todos os 28 tipos de eventos promptOn dos catálogos para gatilhos nativos do projectfu
function compilePromptRule(eventKey, msgPt, msgEn, title) {
  const text = `<strong>${escapeHTML(title)}:</strong> ${isPt() ? msgPt : msgEn}`;
  const act = [ACTION.message(text)];

  if (eventKey.startsWith("skill:")) {
    const fuid = eventKey.slice(6);
    return rule(TRIGGER.check({ checkTypes: [], identifier: fuid }), act, { selector: "self" });
  }
  if (eventKey.startsWith("feature:")) {
    const trait = eventKey.slice(8);
    return rule(TRIGGER.feature(trait), act, { selector: "self" });
  }

  switch (eventKey) {
    case "hitLocal":
      return rule(TRIGGER.wounded({ local: true }), act, { predicates: [PREDICATE.enemy()], selector: "self" });
    case "hitAny":
      return rule(TRIGGER.wounded({ local: false }), act, { predicates: [PREDICATE.enemy()], selector: "self" });
    case "hitFlying":
      return rule(TRIGGER.check({ local: true, checkTypes: ["accuracy"] }), act, {
        predicates: [PREDICATE.check({ outcome: "success" }), PREDICATE.effect("initial", "flying")],
        selector: "initial"
      });
    case "hitSingle":
      return rule(TRIGGER.check({ local: true, checkTypes: ["accuracy"] }), act, {
        predicates: [PREDICATE.check({ outcome: "success" }), PREDICATE.targeting("single")],
        selector: "initial"
      });
    case "critLocal":
      return rule(TRIGGER.check({ local: true, checkTypes: ["accuracy"] }), act, {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "initial"
      });
    case "critAny":
      return rule(TRIGGER.check({ local: false, checkTypes: ["accuracy", "magic", "attribute", "opposed", "open", "group", "ritual"] }), act, {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "self"
      });
    case "critAgainst":
      return rule(TRIGGER.resolved(["accuracy", "magic"], "target"), act, {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "self"
      });
    case "checkLocal":
      return rule(TRIGGER.check({ local: true, checkTypes: ["accuracy"] }), act, { selector: "self" });
    case "fumble":
      return rule(TRIGGER.check({ local: false, checkTypes: ["accuracy", "magic", "attribute", "opposed", "open", "group", "ritual"] }), act, {
        predicates: [PREDICATE.check({ outcome: "fumble" })],
        selector: "self"
      });
    case "spell":
      return rule(TRIGGER.check({ checkTypes: [], itemGroups: ["spell"] }), act, { selector: "self" });
    case "struckSpell":
      return rule(TRIGGER.struck({ itemGroups: ["spell"] }), act, { selector: "self" });
    case "struckAny":
      return rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), act, { selector: "self" });
    // evita status vazio (projectfu dispara até em buffs/Guarda); escuta apenas as 6 condições negativas oficiais
    case "afflictedAny":
      return ["dazed", "enraged", "poisoned", "shaken", "slow", "weak"].map(st =>
        rule(TRIGGER.status(st), act, { selector: "self" })
      );
    case "healed":
      return rule(TRIGGER.healed({ resource: "hp", eventRelation: "target" }), act, { selector: "self" });
    case "crisis":
      return rule(TRIGGER.status("crisis"), act, { selector: "self" });
    case "turnStart":
      return rule(TRIGGER.combat("startOfTurn"), act, { selector: "self" });
    case "turnEnd":
      return rule(TRIGGER.combat("endOfTurn"), act, { selector: "self" });
    case "combatStart":
      return rule(TRIGGER.combat("startOfCombat"), act, { selector: "self" });
    case "dealPoison":
      return rule(TRIGGER.striking({ damageType: "poison" }), act, { selector: "initial" });
    default:
      return rule(TRIGGER.itemRoll(), act, { selector: "self" });
  }
}

// compila todos os ActiveEffects + Rule Elements nativos de um blueprint
export function compileBlueprintEffects(bp, { actor = null, name = null, img = null } = {}) {
  const title = name || blueprintName(bp);
  const icon = img || art(bp.img);
  const desc = blueprintQuality(bp);
  const auto = autoApply();
  const list = fxEntries(bp);

  // agrupa por condição de crise (none, active, inactive)
  const buckets = new Map();
  const bucketOf = crisis => {
    const key = crisis || "none";
    if (!buckets.has(key)) buckets.set(key, { changes: [], own: [], rules: [], progress: null });
    return buckets.get(key);
  };

  for (const fx of list) {
    const crisis = fx.crisis ?? "none";
    const b = bucketOf(crisis);

    if (fx.def) b.changes.push(change("derived.def.bonus", fx.def));
    if (fx.mdef) b.changes.push(change("derived.mdef.bonus", fx.mdef));
    if (fx.init) b.changes.push(change("derived.init.bonus", fx.init));
    if (fx.maxHp) b.changes.push(change("resources.hp.bonus", fx.maxHp));
    if (fx.maxMp) b.changes.push(change("resources.mp.bonus", fx.maxMp));

    if (fx.onionClasses) {
      const classes = Math.max(1, actor?.items?.filter(i => i.type === "class").length || 3);
      const total = fx.onionClasses * classes;
      b.changes.push(change("resources.hp.bonus", total));
      b.changes.push(change("resources.mp.bonus", total));
    }

    if (fx.aff) {
      const [el, lvl] = fx.aff;
      const [suffix, mode, value] = AFFINITY[lvl];
      b.changes.push(change(`affinities.${el}${suffix}`, value, mode));
    }

    if (fx.immune) {
      const targets = fx.immune === "all" ? STATUSES : [fx.immune];
      for (const st of targets) b.changes.push(change(`immunities.${st}.base`, "true", MODE.OVERRIDE));
    }

    if (fx.attrUp) b.changes.push(change(`attributes.${fx.attrUp}`, "upgrade", MODE.CUSTOM));
    if (fx.acc) b.changes.push(change(`bonuses.accuracy.${fx.acc[0]}`, fx.acc[1]));
    if (fx.dmg) b.changes.push(change(`bonuses.damage.${fx.dmg[0]}`, fx.dmg[1]));
    if (fx.incoming) b.changes.push(change(`bonuses.incomingRecovery.${fx.incoming[0]}`, fx.incoming[1]));
    if (fx.outgoing) b.changes.push(change(`bonuses.outgoingRecovery.${fx.outgoing[0]}`, fx.outgoing[1]));

    if (fx.overrideSpellType) {
      const [el, priority] = fx.overrideSpellType;
      b.changes.push(change(`overrides.damageType.spell.${priority ? "priority" : "normal"}`, el, MODE.OVERRIDE));
    }

    if (fx.critFrom) {
      b.changes.push({ key: "flags.projectfu.critThreshold.accuracyCheck.all", mode: MODE.OVERRIDE, value: String(fx.critFrom) });
    }

    // defense já é gravado direto no item quando não depende de Crise; se depender de Crise, entra como own
    if (fx.defense && crisis !== "none") {
      b.own.push(change("defense", fx.defense, MODE.OVERRIDE));
    }

    if (fx.slayer) {
      const [speciesArr, amount, local = true] = fx.slayer;
      b.rules.push(
        rule(TRIGGER.striking({ local }), [ACTION.extraDamage(amount)], {
          predicates: [PREDICATE.species("initial", speciesArr)],
          selector: "initial"
        })
      );
    }

    if (fx.slayerSingle) {
      const [speciesArr, amount, local = true] = fx.slayerSingle;
      b.rules.push(
        rule(TRIGGER.striking({ local }), [ACTION.extraDamage(amount)], {
          predicates: [PREDICATE.species("initial", speciesArr), PREDICATE.targeting("single")],
          selector: "initial"
        })
      );
    }

    if (fx.rankSlayer) {
      const [ranksArr, amount, local = true] = fx.rankSlayer;
      b.rules.push(
        rule(TRIGGER.striking({ local }), [ACTION.extraDamage(amount)], {
          predicates: [PREDICATE.rank(ranksArr)],
          selector: "initial"
        })
      );
    }

    if (fx.vsEffectDmg) {
      const [effect, amount, local = true, preds = []] = fx.vsEffectDmg;
      b.rules.push(
        rule(TRIGGER.striking({ local }), [ACTION.extraDamage(amount)], {
          predicates: [PREDICATE.effect("initial", effect), ...buildPreds(preds)],
          selector: "initial"
        })
      );
    }

    if (fx.vsBondDmg) {
      const [emotion, amount, local = true] = fx.vsBondDmg;
      b.rules.push(
        rule(TRIGGER.striking({ local }), [ACTION.extraDamage(amount)], {
          predicates: [PREDICATE.bond(emotion)],
          selector: "initial"
        })
      );
    }

    if (fx.exprDmg) {
      const [expr, opts = {}] = fx.exprDmg;
      const { local = true, itemGroups = [], damageTypes = [], selector = "initial", preds = [] } = opts;
      b.rules.push(
        rule(TRIGGER.damageRoll({ local, itemGroups, damageTypes }), [ACTION.extraDamage(expr)], {
          predicates: buildPreds(preds),
          selector
        })
      );
    }

    if (fx.spellDmg) {
      const [damageTypes, amount, preds = []] = fx.spellDmg;
      b.rules.push(
        rule(TRIGGER.damageRoll({ itemGroups: ["spell"], damageTypes }), [ACTION.extraDamage(amount)], {
          predicates: buildPreds(preds),
          selector: "initial"
        })
      );
    }

    if (fx.spellHeal) {
      const [amount, preds = []] = fx.spellHeal;
      b.rules.push(
        rule(TRIGGER.healRoll(), [ACTION.extraResource(amount)], {
          predicates: [PREDICATE.spell(), ...buildPreds(preds)],
          selector: "self"
        })
      );
    }

    if (fx.weaponMultiDmg) {
      const [categories, amount] = fx.weaponMultiDmg;
      b.rules.push(
        rule(TRIGGER.damageRoll({ itemGroups: ["attack"] }), [ACTION.extraDamage(amount)], {
          predicates: [PREDICATE.weapon({ selector: "self", categories }), PREDICATE.targeting("multiple")],
          selector: "initial"
        })
      );
    }

    if (fx.pierce) {
      const [traitsArr, opts = {}] = fx.pierce;
      const { local = true, itemGroups = [], damageTypes = [], preds = [] } = opts;
      b.rules.push(
        rule(TRIGGER.damageRoll({ local, itemGroups, damageTypes }), [ACTION.traits(...traitsArr)], {
          predicates: buildPreds(preds),
          selector: "initial"
        })
      );
    }

    if (fx.mindLoss) {
      b.rules.push(rule(TRIGGER.damageRoll({ local: true }), [ACTION.traits("mind-point-loss")], { selector: "initial" }));
    }

    if (fx.onHitStatus) {
      const [status, local = true, preds = []] = fx.onHitStatus;
      b.rules.push(
        rule(TRIGGER.check({ local, checkTypes: ["accuracy"] }), [ACTION.status(status)], {
          predicates: [PREDICATE.check({ outcome: "success" }), ...buildPreds(preds)],
          selector: "initial"
        })
      );
    }

    if (fx.onSpellStatus) {
      b.rules.push(
        rule(TRIGGER.check({ checkTypes: ["magic"], itemGroups: ["spell"] }), [ACTION.status(fx.onSpellStatus)], {
          predicates: [PREDICATE.spell({ offensive: "true" }), PREDICATE.check({ outcome: "success" })],
          selector: "initial"
        })
      );
    }

    if (fx.onHitGain) {
      const [res, amount, local = true, preds = []] = fx.onHitGain;
      b.rules.push(
        ...resourceRulePair(TRIGGER.wounded({ local }), {
          res,
          amount,
          selector: "self",
          predicates: [PREDICATE.enemy(), ...buildPreds(preds)],
          title,
          auto
        })
      );
    }

    if (fx.onHitDrain) {
      const [res, amount, local = true] = fx.onHitDrain;
      b.rules.push(
        ...resourceRulePair(TRIGGER.wounded({ local }), {
          res,
          amount: -Math.abs(amount),
          selector: "initial",
          predicates: [PREDICATE.enemy()],
          title,
          auto
        })
      );
    }

    if (fx.checkBonus) {
      const [checkTypes, bonus, preds = []] = fx.checkBonus;
      b.rules.push(
        rule(TRIGGER.rolling(checkTypes), [ACTION.bonus(bonus)], {
          predicates: buildPreds(preds),
          selector: "self"
        })
      );
    }

    if (fx.expenseMod) {
      const { resource = "mp", expenseSource = "", identifier = "", amount, operation = "add" } = fx.expenseMod;
      b.rules.push(
        rule(TRIGGER.expense({ resource, expenseSource, identifier }), [ACTION.expense(amount, operation)], {
          selector: "self"
        })
      );
    }

    if (fx.consumableMod) {
      const [traits, quantifier = "any", bonus] = fx.consumableMod;
      b.rules.push(rule(TRIGGER.consumable(traits, quantifier), [ACTION.brew(bonus)], { selector: "self" }));
    }

    if (fx.shardStatus) {
      b.rules.push(
        rule(TRIGGER.striking(), [ACTION.status(fx.shardStatus)], {
          predicates: [PREDICATE.traits(["elemental-shard"])],
          selector: "initial"
        })
      );
    }

    if (fx.meleeRetaliate) {
      const [amount, damageType] = fx.meleeRetaliate;
      b.rules.push(
        rule(TRIGGER.struck({ itemGroups: ["attack"] }), [ACTION.damage(amount, damageType)], {
          predicates: [PREDICATE.weapon({ selector: "source", weaponType: "melee" })],
          selector: "source"
        })
      );
    }

    if (fx.struckStatus) {
      b.rules.push(rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [ACTION.status(fx.struckStatus)], { selector: "source" }));
    }

    if (fx.struckGain) {
      const [res, amount, opts = {}] = fx.struckGain;
      const { itemGroups = [], damageType = "" } = opts;
      b.rules.push(
        ...resourceRulePair(TRIGGER.struck({ itemGroups, damageType }), {
          res,
          amount,
          selector: "self",
          title,
          auto
        })
      );
    }

    if (fx.infernalClock) {
      const id = "fuf-infernal-twister";
      b.progress = { enabled: true, id, name: title, current: 0, max: 12, style: "clock" };
      b.rules.push(
        rule(TRIGGER.damageRoll({ local: true }), [ACTION.extraDamage(`&pg(${id})`)], {
          predicates: [PREDICATE.clock(id, 1)],
          selector: "self"
        }),
        rule(TRIGGER.wounded({ local: true }), [ACTION.track(id, 1)], {
          predicates: [PREDICATE.enemy()],
          selector: "self"
        }),
        rule(TRIGGER.combat("endOfCombat"), [ACTION.untrack(id)], { selector: "self" })
      );
    }

    if (fx.firstStrikeDmg) {
      const [amount, local = true] = fx.firstStrikeDmg;
      const id = "fuf-first-strike";
      b.progress = { enabled: true, id, name: title, current: 0, max: 1, style: "clock" };
      b.rules.push(
        rule(TRIGGER.combat("startOfCombat"), [ACTION.untrack(id)], { selector: "self" }),
        rule(TRIGGER.damageRoll({ local }), [ACTION.extraDamage(amount)], {
          predicates: [PREDICATE.clock(id, 0, "equals")],
          selector: "self"
        }),
        rule(TRIGGER.combat("endOfRound"), [ACTION.track(id, 1)], { selector: "self" })
      );
    }

    if (fx.brainwaveReset) {
      const msg = isPt()
        ? `<strong>${escapeHTML(title)}:</strong> Guarda com Relógio de Onda Cerebral cheio — relógio apagado!`
        : `<strong>${escapeHTML(title)}:</strong> Guard with full Brainwave Clock — clock erased!`;
      b.rules.push(
        rule(TRIGGER.status("guard"), [ACTION.untrack("brainwave-clock"), ACTION.message(msg)], {
          predicates: [PREDICATE.clockMax("brainwave-clock")],
          selector: "self"
        })
      );
    }

    if (fx.brainwaveErase) {
      const msg = isPt()
        ? `<strong>${escapeHTML(title)}:</strong> Relógio de Onda Cerebral com 3+ seções — 1 seção apagada!`
        : `<strong>${escapeHTML(title)}:</strong> Brainwave Clock at 3+ sections — 1 section erased!`;
      b.rules.push(
        rule(TRIGGER.wounded({ local: true }), [ACTION.track("brainwave-clock", -1), ACTION.message(msg)], {
          predicates: [PREDICATE.enemy(), PREDICATE.clock("brainwave-clock", 3)],
          selector: "self"
        })
      );
    }

    if (fx.voltaicBurst) {
      const msg = isPt()
        ? `<strong>${escapeHTML(title)}:</strong> Alvo vulnerável a raio atingido! Cause 10 de dano de raio a cada inimigo visível: @DMG[10 bolt]`
        : `<strong>${escapeHTML(title)}:</strong> Bolt-vulnerable target struck! Deal 10 bolt damage to every enemy you can see: @DMG[10 bolt]`;
      b.rules.push(
        rule(TRIGGER.striking({ local: true, damageType: "bolt", affinity: "vulnerability" }), [ACTION.message(msg)], {
          selector: "self"
        })
      );
    }

    if (fx.multi) {
      const msg = isPt()
        ? `<strong>${escapeHTML(title)}:</strong> Propriedade <em>Multi (${fx.multi})</em> — este ataque pode atingir até ${fx.multi} alvos.`
        : `<strong>${escapeHTML(title)}:</strong> <em>Multi (${fx.multi})</em> — this attack may target up to ${fx.multi} creatures.`;
      b.rules.push(rule(TRIGGER.check({ local: true, checkTypes: ["accuracy"] }), [ACTION.message(msg)], { selector: "self" }));
    }

    if (fx.canHitFlying) {
      const msg = isPt()
        ? `<strong>${escapeHTML(title)}:</strong> Este ataque corpo a corpo pode atingir alvos voadores.`
        : `<strong>${escapeHTML(title)}:</strong> This melee attack can target flying creatures.`;
      b.rules.push(rule(TRIGGER.check({ local: true, checkTypes: ["accuracy"] }), [ACTION.message(msg)], { selector: "self" }));
    }

    if (fx.promptOn) {
      const entries = Array.isArray(fx.promptOn[0]) ? fx.promptOn : [fx.promptOn];
      for (const [eventKey, msgPt, msgEn] of entries) {
        const compiled = compilePromptRule(eventKey, msgPt, msgEn, title);
        b.rules.push(...(Array.isArray(compiled) ? compiled : [compiled]));
      }
    }
  }

  // armas customizadas com personalização Rápida recebem lembrete automático de combate com duas armas
  if (bp.kind === "customWeapon") {
    const hasQuick =
      bp.primary?.customs?.includes("quick") || bp.secondary?.customs?.includes("quick");
    if (hasQuick) {
      const b = bucketOf("none");
      const msg = isPt()
        ? `<strong>${escapeHTML(title)}:</strong> <em>Rápida</em> — trata como combate com duas armas (segundo ataque com RA 0).`
        : `<strong>${escapeHTML(title)}:</strong> <em>Quick</em> — counts as two-weapon fighting (second attack treats HR as 0).`;
      b.rules.push(rule(TRIGGER.check({ local: true, checkTypes: ["accuracy"] }), [ACTION.message(msg)], { selector: "self" }));
    }
  }

  const effects = [];
  for (const [crisis, b] of buckets) {
    const pair = { auto: [], manual: [] };
    const clean = b.rules.map(({ mode, ...r }) => {
      if (mode) pair[mode].push(r._id);
      return r;
    });
    const flag = { kind: "blueprint", blueprintId: bp.id, ...(pair.auto.length && { pair }) };
    const shared = {
      name: title,
      img: icon,
      crisis,
      description: `<p>${escapeHTML(desc)}</p>`
    };
    if (b.changes.length || clean.length || b.progress) {
      effects.push(effectData({ ...shared, changes: b.changes, rules: clean, progress: b.progress, flag }));
    }
    if (b.own.length) {
      effects.push(effectData({ ...shared, changes: b.own, own: true, flag: { ...flag, part: true } }));
    }
  }

  return effects;
}

// resumo curto das automações/gatilhos presentes no blueprint (para a prévia da Forja)
export function describeBlueprintAutomation(bp) {
  const tags = [];
  const pt = isPt();
  const list = fxEntries(bp);
  for (const fx of list) {
    const cr = fx.crisis === "active" ? (pt ? " (Crise)" : " (Crisis)") : fx.crisis === "inactive" ? (pt ? " (fora de Crise)" : " (not in Crisis)") : "";
    if (fx.def) tags.push(`${fx.def > 0 ? "+" : ""}${fx.def} DEF${cr}`);
    if (fx.mdef) tags.push(`${fx.mdef > 0 ? "+" : ""}${fx.mdef} MDEF${cr}`);
    if (fx.init) tags.push(`${fx.init > 0 ? "+" : ""}${fx.init} INIT${cr}`);
    if (fx.maxHp) tags.push(`+${fx.maxHp} ${pt ? "PV máx." : "max HP"}${cr}`);
    if (fx.maxMp) tags.push(`+${fx.maxMp} ${pt ? "PM máx." : "max MP"}${cr}`);
    if (fx.onionClasses) tags.push(pt ? `+${fx.onionClasses} PV/PM por classe` : `+${fx.onionClasses} HP/MP per class`);
    if (fx.aff) tags.push(`${t(`FUF.Rules.Affinity.${fx.aff[1]}`)} ${t(`FUF.Rules.Element.${fx.aff[0]}`)}${cr}`);
    if (fx.immune) tags.push(fx.immune === "all" ? (pt ? "Imune a todos status" : "Immune to all statuses") : `${pt ? "Imune:" : "Immune:"} ${t(`FU.${fx.immune[0].toUpperCase()}${fx.immune.slice(1)}`)}${cr}`);
    if (fx.attrUp) tags.push(`${fx.attrUp.toUpperCase()} ↑${cr}`);
    if (fx.acc) tags.push(`+${fx.acc[1]} ${pt ? "Precisão" : "Accuracy"} (${fx.acc[0]})${cr}`);
    if (fx.dmg) tags.push(`+${fx.dmg[1]} ${pt ? "Dano" : "Damage"} (${fx.dmg[0]})${cr}`);
    if (fx.incoming) tags.push(`+${fx.incoming[1]} ${fx.incoming[0].toUpperCase()} ${pt ? "recebido" : "incoming"}${cr}`);
    if (fx.outgoing) tags.push(`+${fx.outgoing[1]} ${fx.outgoing[0].toUpperCase()} ${pt ? "concedido" : "outgoing"}${cr}`);
    if (fx.overrideSpellType) tags.push(`${pt ? "Feitiços →" : "Spells →"} ${t(`FUF.Rules.Element.${fx.overrideSpellType[0]}`)}${cr}`);
    if (fx.critFrom) tags.push(`${pt ? "Crítico a partir de" : "Crit on"} ${fx.critFrom}+${cr}`);
    if (fx.defense) tags.push(`${pt ? "Alvo:" : "Target:"} ${fx.defense.toUpperCase()}${cr}`);
    if (fx.slayer) tags.push(`⚡ +${fx.slayer[1]} vs ${fx.slayer[0].join("/")}${cr}`);
    if (fx.slayerSingle) tags.push(`⚡ +${fx.slayerSingle[1]} vs ${fx.slayerSingle[0].join("/")} (${pt ? "alvo único" : "single target"})${cr}`);
    if (fx.rankSlayer) tags.push(`⚡ +${fx.rankSlayer[1]} vs ${fx.rankSlayer[0].join("/")}${cr}`);
    if (fx.vsEffectDmg) tags.push(`⚡ +${fx.vsEffectDmg[1]} vs ${fx.vsEffectDmg[0]}${cr}`);
    if (fx.vsBondDmg) tags.push(`⚡ +${fx.vsBondDmg[1]} (${fx.vsBondDmg[0]})${cr}`);
    if (fx.exprDmg) tags.push(`⚡ ${pt ? "Dano dinâmico" : "Dynamic damage"} (${fx.exprDmg[0]})${cr}`);
    if (fx.spellDmg) tags.push(`⚡ +${fx.spellDmg[1]} ${pt ? "dano mágico" : "spell damage"}${cr}`);
    if (fx.spellHeal) tags.push(`⚡ +${fx.spellHeal[0]} ${pt ? "cura de feitiço" : "spell healing"}${cr}`);
    if (fx.weaponMultiDmg) tags.push(`⚡ +${fx.weaponMultiDmg[1]} Multi (${fx.weaponMultiDmg[0].join("/")})${cr}`);
    if (fx.pierce) tags.push(`⚡ ${pt ? "Perfuração:" : "Pierce:"} ${fx.pierce[0].join(", ")}${cr}`);
    if (fx.mindLoss) tags.push(pt ? "⚡ Dano em PM" : "⚡ MP Loss");
    if (fx.onHitStatus) tags.push(`⚡ ${pt ? "Ao acertar:" : "On hit:"} ${fx.onHitStatus[0]}${cr}`);
    if (fx.onSpellStatus) tags.push(`⚡ ${pt ? "Feitiço aplica:" : "Spell inflicts:"} ${fx.onSpellStatus}${cr}`);
    if (fx.onHitGain) tags.push(`⚡ ${pt ? "Ao ferir:" : "On hit:"} +${fx.onHitGain[1]} ${fx.onHitGain[0].toUpperCase()}${cr}`);
    if (fx.onHitDrain) tags.push(`⚡ ${pt ? "Drena:" : "Drains:"} ${fx.onHitDrain[1]} ${fx.onHitDrain[0].toUpperCase()}${cr}`);
    if (fx.checkBonus) tags.push(`⚡ +${fx.checkBonus[1]} (${fx.checkBonus[0].join("/")})${cr}`);
    if (fx.expenseMod) tags.push(`⚡ ${pt ? "Custo" : "Cost"} ${fx.expenseMod.resource.toUpperCase()} ${fx.expenseMod.operation === "multiply" ? `×${fx.expenseMod.amount}` : fx.expenseMod.amount}${cr}`);
    if (fx.consumableMod) tags.push(`⚡ ${pt ? "Consumível" : "Consumable"} +${fx.consumableMod[2]}${cr}`);
    if (fx.shardStatus) tags.push(`⚡ ${pt ? "Estilhaço:" : "Shard:"} ${fx.shardStatus}${cr}`);
    if (fx.meleeRetaliate) tags.push(`⚡ ${pt ? "Revide" : "Retaliate"} ${fx.meleeRetaliate[0]} ${fx.meleeRetaliate[1]}${cr}`);
    if (fx.struckStatus) tags.push(`⚡ ${pt ? "Ao ser ferido:" : "When hit:"} ${fx.struckStatus}${cr}`);
    if (fx.struckGain) tags.push(`⚡ ${pt ? "Ao ser ferido:" : "When hit:"} +${fx.struckGain[1]} ${fx.struckGain[0].toUpperCase()}${cr}`);
    if (fx.infernalClock) tags.push(pt ? "⚡ Relógio de acertos na cena (+dano)" : "⚡ Scene hit clock (+damage)");
    if (fx.firstStrikeDmg) tags.push(pt ? `⚡ +${fx.firstStrikeDmg[0]} dano na 1ª rodada` : `⚡ +${fx.firstStrikeDmg[0]} dmg on Round 1`);
    if (fx.brainwaveReset) tags.push(pt ? "⚡ Guarda apaga Relógio de Onda Cerebral" : "⚡ Guard erases Brainwave Clock");
    if (fx.brainwaveErase) tags.push(pt ? "⚡ Ao acertar: apaga 1 seção de Onda Cerebral (3+)" : "⚡ On hit: erase 1 Brainwave section (3+)");
    if (fx.voltaicBurst) tags.push(pt ? "⚡ Vulnerável a raio → 10 raio em todos inimigos" : "⚡ Bolt Vulnerable → 10 bolt to all enemies");
    if (fx.multi) tags.push(`⚡ Multi (${fx.multi})`);
    if (fx.canHitFlying) tags.push(pt ? "⚡ Atinge voadores" : "⚡ Hits flying");
    if (fx.promptOn) {
      const entries = Array.isArray(fx.promptOn[0]) ? fx.promptOn : [fx.promptOn];
      tags.push(pt ? `⚡ ${entries.length} gatilho(s) interativo(s) no chat` : `⚡ ${entries.length} interactive chat trigger(s)`);
    }
  }
  return tags;
}

// extrai a defesa alvo direta da arma (mdef, dex, etc.) se declarada fora de Crise
function directDefense(bp) {
  if (bp.defense) return bp.defense;
  const fx = fxEntries(bp).find(e => e.defense && (!e.crisis || e.crisis === "none"));
  return fx?.defense ?? "def";
}

// livro de origem formatado para o campo source do item
const SOURCE_TAG = Object.freeze({
  core: "FUCR",
  high: "FUHF",
  natural: "FUNF",
  techno: "FUTF"
});

function formatCustomForm(form) {
  return {
    name: form.name ?? "",
    def: form.def ?? 0,
    mdef: form.mdef ?? 0,
    attributes: { primary: form.attributes?.primary ?? "dex", secondary: form.attributes?.secondary ?? "ins" },
    accuracy: form.accuracy ?? 0,
    damage: { value: form.damage?.value ?? 5, type: form.damage?.type ?? "physical" },
    type: form.type ?? "melee",
    category: form.category ?? "sword"
  };
}

function customWeaponSummary(bp) {
  const parts = [];
  const label = isPt() ? "Personalizações" : "Customizations";
  const fmt = f => {
    const nm = f.name ?? "";
    const cust = (f.customs ?? []).map(c => t(`FUF.Craft.Custom.opt.${c}.name`)).join(", ");
    return cust ? `${nm}: ${cust}` : nm;
  };
  if (bp.primary) parts.push(fmt(bp.primary));
  if (bp.isTransforming && bp.secondary) parts.push(fmt(bp.secondary));
  const q = blueprintQuality(bp);
  const custLine = parts.length ? `<p><strong>${label}:</strong> ${escapeHTML(parts.join(" · "))}</p>` : "";
  const qLine = q ? `<p>${escapeHTML(q)}</p>` : "";
  return custLine + qLine;
}

// constrói o objeto Foundry Item completo pronto para criação em ator ou mundo
export function buildBlueprintItem(bp, { actor = null, customName = null, customImg = null } = {}) {
  const name = customName?.trim() || blueprintName(bp);
  const img = customImg || art(bp.img);
  const quality = blueprintQuality(bp);
  const effects = compileBlueprintEffects(bp, { actor, name, img });
  const source = SOURCE_TAG[bp.book] ?? "FU";
  const flags = {
    [MODULE_ID]: {
      blueprint: { id: bp.id, book: bp.book, kind: bp.kind }
    }
  };

  if (bp.kind === "weapon") {
    return {
      _id: randomID(),
      name,
      type: "weapon",
      img,
      system: {
        source: { value: source },
        summary: { value: quality },
        description: quality ? `<p>${escapeHTML(quality)}</p>` : "",
        cost: { value: bp.cost },
        isMartial: { value: !!bp.martial },
        quality: { value: quality },
        attributes: {
          primary: { value: bp.attrs[0] },
          secondary: { value: bp.attrs[1] }
        },
        accuracy: { value: bp.acc ?? 0 },
        defense: directDefense(bp),
        damage: { value: bp.dmg ?? 0 },
        hasDamage: true,
        type: { value: bp.range ?? "melee" },
        category: { value: bp.category ?? "sword" },
        hands: { value: bp.hands ?? "one-handed" },
        damageType: { value: bp.dmgType ?? "physical" },
        traits: bp.traits ?? []
      },
      effects,
      flags
    };
  }

  if (bp.kind === "customWeapon") {
    const primaryForm = formatCustomForm(bp.primary);
    const secondaryForm = bp.isTransforming && bp.secondary ? formatCustomForm(bp.secondary) : formatCustomForm(bp.primary);
    return {
      _id: randomID(),
      name,
      type: "customWeapon",
      img,
      system: {
        source,
        summary: quality,
        description: customWeaponSummary(bp),
        cost: bp.cost,
        isMartial: !!bp.martial,
        quality,
        defense: directDefense(bp),
        isTransforming: !!bp.isTransforming,
        activeForm: "primaryForm",
        primaryForm,
        secondaryForm,
        traits: bp.traits ?? []
      },
      effects,
      flags
    };
  }

  if (bp.kind === "armor") {
    return {
      _id: randomID(),
      name,
      type: "armor",
      img,
      system: {
        source: { value: source },
        summary: { value: quality },
        description: quality ? `<p>${escapeHTML(quality)}</p>` : "",
        cost: { value: bp.cost },
        isMartial: { value: !!bp.martial },
        quality: { value: quality },
        def: { attribute: bp.defAttr ?? "dex", value: bp.defVal ?? 0 },
        mdef: { attribute: "ins", value: bp.mdefVal ?? 0 },
        init: { value: bp.init ?? 0 }
      },
      effects,
      flags
    };
  }

  if (bp.kind === "shield") {
    return {
      _id: randomID(),
      name,
      type: "shield",
      img,
      system: {
        source: { value: source },
        summary: { value: quality },
        description: quality ? `<p>${escapeHTML(quality)}</p>` : "",
        cost: { value: bp.cost },
        isMartial: { value: !!bp.martial },
        quality: { value: quality },
        def: { value: bp.def ?? 0 },
        mdef: { value: bp.mdef ?? 0 },
        init: { value: bp.init ?? 0 }
      },
      effects,
      flags
    };
  }

  if (bp.kind === "accessory") {
    return {
      _id: randomID(),
      name,
      type: "accessory",
      img,
      system: {
        source: { value: source },
        summary: { value: quality },
        description: quality ? `<p>${escapeHTML(quality)}</p>` : "",
        cost: { value: bp.cost },
        quality: { value: quality },
        def: { value: bp.def ?? 0 },
        mdef: { value: bp.mdef ?? 0 },
        init: { value: bp.init ?? 0 }
      },
      effects,
      flags
    };
  }

  if (bp.kind === "weaponModule") {
    const isShield = bp.modType === "shield";
    return {
      _id: randomID(),
      name,
      type: "classFeature",
      img,
      system: {
        source: { value: source },
        featureType: "projectfu.weaponModule",
        summary: { value: quality },
        data: {
          type: bp.modType ?? "melee",
          category: bp.category ?? "heavy",
          complex: !!bp.complex,
          cost: bp.cost,
          quality,
          description: quality ? `<p>${escapeHTML(quality)}</p>` : "",
          accuracy: {
            attr1: bp.attrs?.[0] ?? "dex",
            attr2: bp.attrs?.[1] ?? "mig",
            modifier: bp.acc ?? 0,
            defense: directDefense(bp)
          },
          damage: {
            bonus: bp.dmg ?? 0,
            type: bp.dmgType ?? "physical"
          },
          shield: {
            defense: isShield ? (bp.def ?? 2) : 0,
            magicDefense: isShield ? (bp.mdef ?? 2) : 0
          },
          traits: bp.traits ?? []
        }
      },
      effects,
      flags
    };
  }

  // artifact (Tesouro -> Artefato)
  return {
    _id: randomID(),
    name,
    type: "treasure",
    img,
    system: {
      source: { value: source },
      subtype: { value: "artifact" },
      cost: { value: 0 },
      quantity: { value: 1 },
      origin: { value: t(`FUF.Craft.Catalog.book.${bp.book}`) },
      summary: { value: quality },
      description: quality ? `<p>${escapeHTML(quality)}</p>` : ""
    },
    effects,
    flags
  };
}
