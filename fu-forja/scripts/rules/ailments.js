// Estados temporários elementais e táticos compilados no Compêndio (packs/runes)
// e aplicados nativamente pelo ApplyEffectRuleAction (effects.mjs) do projectfu v4.16.3.
import { MODULE_ID } from "../constants.js";
import { t, escapeHTML } from "../util.js";
import { MODE, TRIGGER, ACTION, change, rule, art } from "./native.js";
import { docId, runeUuid } from "./compendium.js";

const ROMAN = Object.freeze(["I", "II", "III", "IV", "V", "VI"]);

// construtor de regra startOfTurn (dispara antes da expiração em endOfTurn)
const dotRule = (key, amount, element) =>
  rule(TRIGGER.combat("startOfTurn"), [ACTION.damage(amount, element)], {
    selector: "self",
    id: docId("ailment-r", key)
  });

const mpDrainRule = (key, amount, labelFn) =>
  rule(
    TRIGGER.combat("startOfTurn"),
    [ACTION.message(`<strong>${escapeHTML(labelFn())}:</strong> −${amount} PM`), ACTION.resource("mp", -amount)],
    { selector: "self", id: docId("ailment-r", key) }
  );

// 8 estados elementais de 6 graus (0..5) + 1 físico + 5 táticos ofensivos + 6 bênçãos/marcas defensivas = 71 estados
const RAW = {};
const add = (id, def) => {
  RAW[id] = { id, duration: "endOfTurn", ...def };
};

// --- 1. FOGO: Queimando I..VI ---
[
  { dot: 2 },
  { dot: 3 },
  { dot: 4, heal: -3 },
  { dot: 5, heal: -5, amp: 1 },
  { dot: 6, heal: -7, amp: 2 },
  { dot: 8, heal: -10, amp: 3 }
].forEach((d, s) =>
  add(`fire_${s}`, {
    group: "fire",
    element: "fire",
    step: s,
    tier: ROMAN[s],
    img: "compendium/classes/elementalist/spells/ignis.png",
    changes: [
      ...(d.heal ? [change("bonuses.incomingRecovery.hp", d.heal)] : []),
      ...(d.amp ? [change("bonuses.incomingDamage.fire", d.amp)] : [])
    ],
    rules: nameFn => [dotRule(`fire_${s}`, d.dot, "fire")],
    meta: d
  })
);

// --- 2. GELO: Congelado I..VI ---
[
  { acc: -1 },
  { acc: -1, mag: -1 },
  { acc: -1, mag: -1, init: -2 },
  { accAll: -1, init: -3, amp: 1 },
  { accAll: -1, acc: -1, mag: -1, init: -4, amp: 1 },
  { accAll: -2, init: -5, def: -1, amp: 2 }
].forEach((d, s) =>
  add(`ice_${s}`, {
    group: "ice",
    element: "ice",
    step: s,
    tier: ROMAN[s],
    img: "compendium/classes/elementalist/spells/glacies.png",
    changes: [
      ...(d.accAll ? [change("bonuses.accuracy.all", d.accAll)] : []),
      ...(d.acc ? [change("bonuses.accuracy.accuracyCheck", d.acc)] : []),
      ...(d.mag ? [change("bonuses.accuracy.magicCheck", d.mag)] : []),
      ...(d.init ? [change("derived.init.bonus", d.init)] : []),
      ...(d.def ? [change("derived.def.bonus", d.def)] : []),
      ...(d.amp ? [change("bonuses.incomingDamage.ice", d.amp)] : [])
    ],
    meta: d
  })
);

// --- 3. RAIO: Eletrocutado I..VI ---
[
  { mp: 2 },
  { mp: 3, amp: 1 },
  { mp: 4, amp: 2 },
  { mp: 5, amp: 2, mdef: -1 },
  { mp: 6, amp: 3, mdef: -1 },
  { mp: 8, amp: 4, mdef: -2 }
].forEach((d, s) =>
  add(`bolt_${s}`, {
    group: "bolt",
    element: "bolt",
    step: s,
    tier: ROMAN[s],
    img: "compendium/classes/elementalist/spells/fulgur.png",
    changes: [
      ...(d.amp ? [change("bonuses.incomingDamage.bolt", d.amp)] : []),
      ...(d.mdef ? [change("derived.mdef.bonus", d.mdef)] : [])
    ],
    rules: nameFn => [mpDrainRule(`bolt_${s}`, d.mp, nameFn)],
    meta: d
  })
);

// --- 4. VENENO: Corroído I..VI ---
[
  { dot: 1, heal: -3 },
  { dot: 2, heal: -4 },
  { dot: 3, heal: -6 },
  { dot: 4, heal: -8, def: -1 },
  { dot: 5, heal: -10, def: -1 },
  { dot: 6, heal: -12, def: -1, mdef: -1 }
].forEach((d, s) =>
  add(`poison_${s}`, {
    group: "poison",
    element: "poison",
    step: s,
    tier: ROMAN[s],
    img: "compendium/technospheres/hoplospheres/toxic.png",
    changes: [
      change("bonuses.incomingRecovery.hp", d.heal),
      ...(d.def ? [change("derived.def.bonus", d.def)] : []),
      ...(d.mdef ? [change("derived.mdef.bonus", d.mdef)] : [])
    ],
    rules: () => [dotRule(`poison_${s}`, d.dot, "poison")],
    meta: d
  })
);

// --- 5. LUZ: Ofuscado I..VI ---
[
  { acc: -1, ampLight: 1 },
  { acc: -1, ampAll: 1 },
  { acc: -1, mag: -1, opp: -1, ampAll: 1 },
  { accAll: -1, ampAll: 2 },
  { accAll: -1, acc: -1, ampAll: 2, mdef: -1 },
  { accAll: -2, ampAll: 3, mdef: -1 }
].forEach((d, s) =>
  add(`light_${s}`, {
    group: "light",
    element: "light",
    step: s,
    tier: ROMAN[s],
    img: "compendium/classes/spiritist/spells/lux.png",
    changes: [
      ...(d.accAll ? [change("bonuses.accuracy.all", d.accAll)] : []),
      ...(d.acc ? [change("bonuses.accuracy.accuracyCheck", d.acc)] : []),
      ...(d.mag ? [change("bonuses.accuracy.magicCheck", d.mag)] : []),
      ...(d.opp ? [change("bonuses.accuracy.opposedCheck", d.opp)] : []),
      ...(d.ampLight ? [change("bonuses.incomingDamage.light", d.ampLight)] : []),
      ...(d.ampAll ? [change("bonuses.incomingDamage.all", d.ampAll)] : []),
      ...(d.mdef ? [change("derived.mdef.bonus", d.mdef)] : [])
    ],
    meta: d
  })
);

// --- 6. TERRA: Trincado I..VI ---
[
  { amp: 1 },
  { def: -1, amp: 1 },
  { def: -1, amp: 2 },
  { def: -1, amp: 2, init: -2 },
  { def: -2, amp: 2, init: -2 },
  { def: -2, amp: 3, init: -4 }
].forEach((d, s) =>
  add(`earth_${s}`, {
    group: "earth",
    element: "earth",
    step: s,
    tier: ROMAN[s],
    img: "compendium/classes/elementalist/spells/terra.png",
    changes: [
      ...(d.def ? [change("derived.def.bonus", d.def)] : []),
      change("bonuses.incomingDamage.physical", d.amp),
      change("bonuses.incomingDamage.earth", d.amp),
      ...(d.init ? [change("derived.init.bonus", d.init)] : [])
    ],
    meta: d
  })
);

// --- 7. AR: Desequilibrado I..VI ---
[
  { init: -2, opp: -1 },
  { init: -3, opp: -1, amp: 1 },
  { init: -4, opp: -2, amp: 1 },
  { init: -4, opp: -2, def: -1, amp: 1 },
  { init: -5, opp: -2, def: -1, amp: 2 },
  { init: -6, opp: -3, def: -1, acc: -1, amp: 2 }
].forEach((d, s) =>
  add(`air_${s}`, {
    group: "air",
    element: "air",
    step: s,
    tier: ROMAN[s],
    img: "compendium/classes/elementalist/spells/ventus.png",
    changes: [
      change("derived.init.bonus", d.init),
      change("bonuses.accuracy.opposedCheck", d.opp),
      ...(d.def ? [change("derived.def.bonus", d.def)] : []),
      ...(d.acc ? [change("bonuses.accuracy.accuracyCheck", d.acc)] : []),
      ...(d.amp ? [change("bonuses.incomingDamage.air", d.amp)] : [])
    ],
    meta: d
  })
);

// --- 8. TREVAS: Definhado I..VI ---
[
  { dmg: -2 },
  { dmg: -3 },
  { dmg: -3, heal: -4 },
  { dmg: -4, heal: -6 },
  { dmg: -5, heal: -8, amp: 1 },
  { dmg: -6, heal: -10, amp: 2 }
].forEach((d, s) =>
  add(`dark_${s}`, {
    group: "dark",
    element: "dark",
    step: s,
    tier: ROMAN[s],
    img: "compendium/classes/entropist/spells/umbra.png",
    changes: [
      change("bonuses.damage.all", d.dmg),
      ...(d.heal ? [change("bonuses.incomingRecovery.hp", d.heal)] : []),
      ...(d.amp ? [change("bonuses.incomingDamage.dark", d.amp)] : [])
    ],
    meta: d
  })
);

// --- 9. FÍSICO: Aturdido (para revide/estilhaço físico e Couraça de Ferro) ---
add("physical_2", {
  group: "physical",
  element: "physical",
  step: 2,
  tier: "",
  img: "affinities/icons/physical.png",
  changes: [change("bonuses.damage.all", -2), change("bonuses.accuracy.all", -1)],
  meta: { dmg: -2, accAll: -1 }
});

// --- 10. TÁTICOS OFENSIVOS: Marcado I..IV, Sangrando I..III, Armadura Fendida I..III, Ruptura Arcana I..III, Mente Exausta I..III ---
[
  { def: -1 },
  { def: -1, mdef: -1 },
  { def: -2, mdef: -1 },
  { def: -2, mdef: -2, ampAll: 2 }
].forEach((d, idx) =>
  add(`marked_${idx + 1}`, {
    group: "marked",
    step: idx + 1,
    tier: ROMAN[idx],
    img: "compendium/classes/sharpshooter/sharpshooter_hawkeye.png",
    changes: [
      change("derived.def.bonus", d.def),
      ...(d.mdef ? [change("derived.mdef.bonus", d.mdef)] : []),
      ...(d.ampAll ? [change("bonuses.incomingDamage.all", d.ampAll)] : [])
    ],
    meta: d
  })
);

[
  { dot: 2 },
  { dot: 3, heal: -3 },
  { dot: 4, heal: -5 }
].forEach((d, idx) =>
  add(`bleeding_${idx + 1}`, {
    group: "bleeding",
    element: "physical",
    step: idx + 1,
    tier: ROMAN[idx],
    img: "compendium/classes/darkblade/darkblade_dark_blood.png",
    changes: d.heal ? [change("bonuses.incomingRecovery.hp", d.heal)] : [],
    rules: () => [dotRule(`bleeding_${idx + 1}`, d.dot, "physical")],
    meta: d
  })
);

[
  { ampAll: 1 },
  { def: -1, ampAll: 2 },
  { def: -2, ampAll: 2 }
].forEach((d, idx) =>
  add(`sundered_${idx + 1}`, {
    group: "sundered",
    step: idx + 1,
    tier: ROMAN[idx],
    img: "compendium/technospheres/hoplospheres/piercing.png",
    changes: [
      ...(d.def ? [change("derived.def.bonus", d.def)] : []),
      change("bonuses.incomingDamage.all", d.ampAll)
    ],
    meta: d
  })
);

[
  { mdef: -1 },
  { mdef: -1, ampSpell: 2 },
  { mdef: -2, ampSpell: 3 }
].forEach((d, idx) =>
  add(`arcaneMark_${idx + 1}`, {
    group: "arcaneMark",
    step: idx + 1,
    tier: ROMAN[idx],
    img: "statuses/Magic.webp",
    changes: [
      change("derived.mdef.bonus", d.mdef),
      ...(d.ampSpell ? [change("bonuses.incomingDamage.spell", d.ampSpell)] : [])
    ],
    meta: d
  })
);

[
  { mag: -1 },
  { mag: -1, mp: 3 },
  { mag: -2, mp: 5 }
].forEach((d, idx) =>
  add(`drained_${idx + 1}`, {
    group: "drained",
    step: idx + 1,
    tier: ROMAN[idx],
    img: "compendium/classes/entropist/spells/drain_spirit.png",
    changes: [change("bonuses.accuracy.magicCheck", d.mag)],
    rules: d.mp ? nameFn => [mpDrainRule(`drained_${idx + 1}`, d.mp, nameFn)] : undefined,
    meta: d
  })
);

// --- 11. BÊNÇÃOS E MARCAS DEFENSIVAS / DE SUPORTE (6) ---
add("boon-ward", {
  group: "boonWard",
  tier: "",
  boon: true,
  duration: "startOfTurn",
  img: "statuses/Barrier.webp",
  changes: [change("bonuses.incomingDamage.all", -2)],
  meta: { dr: 2 }
});

add("boon-bulwark-stance", {
  group: "boonBulwark",
  tier: "",
  boon: true,
  duration: "startOfTurn",
  img: "compendium/technospheres/hoplospheres/steadfast.png",
  changes: [change("derived.def.bonus", 1), change("derived.mdef.bonus", 1)],
  meta: { def: 1, mdef: 1 }
});

add("boon-mending", {
  group: "boonMending",
  tier: "",
  boon: true,
  duration: "endOfTurn",
  img: "statuses/Regen.webp",
  changes: [change("bonuses.incomingRecovery.hp", 4)],
  meta: { incHp: 4 }
});

add("boon-arcane-surge", {
  group: "boonSurge",
  tier: "",
  boon: true,
  duration: "endOfTurn",
  img: "statuses/MagicUp.webp",
  changes: [change("bonuses.accuracy.magicCheck", 1), change("bonuses.damage.spell", 2)],
  meta: { mag: 1, spellDmg: 2 }
});

add("boon-tempo", {
  group: "boonTempo",
  tier: "",
  boon: true,
  duration: "endOfTurn",
  img: "statuses/Accelerated.webp",
  changes: [change("derived.init.bonus", 2), change("bonuses.accuracy.opposedCheck", 2)],
  meta: { init: 2, opp: 2 }
});

add("debuff-exposed", {
  group: "debuffExposed",
  tier: "",
  duration: "endOfTurn",
  img: "compendium/technospheres/hoplospheres/disrupting.png",
  changes: [change("bonuses.incomingDamage.all", 2)],
  meta: { ampAll: 2 }
});

export const AILMENTS = Object.freeze(RAW);
export const ailmentIds = () => Object.keys(AILMENTS);
export const ailmentUuid = id => runeUuid("ailment", id);

// mapa elemento -> estado elemental padrão usado por Espinhos / Alquimista
export const AILMENT_FOR_ELEMENT = Object.freeze({
  fire: "fire_2",
  ice: "ice_2",
  bolt: "bolt_2",
  poison: "poison_2",
  light: "light_2",
  earth: "earth_2",
  air: "air_2",
  dark: "dark_2",
  physical: "physical_2"
});

export function ailmentInfo(id) {
  const def = AILMENTS[id];
  if (!def) return null;
  const baseName = t(`FUF.Rules.Ailment.${def.group}.name`);
  const name = def.tier ? `${baseName} ${def.tier}` : baseName;
  const brief = t(`FUF.Rules.Ailment.brief.${id}`);
  const detail = t(`FUF.Rules.Ailment.detail.${id}`);
  return {
    id,
    group: def.group,
    element: def.element ?? null,
    boon: !!def.boon,
    duration: def.duration,
    name,
    brief,
    detail,
    img: art(def.img),
    uuid: ailmentUuid(id)
  };
}

// gera o ActiveEffect embutido no item do Compêndio (transfer: false para ApplyEffectRuleAction)
export function ailmentEffect(id) {
  const def = AILMENTS[id];
  if (!def) return null;
  const info = ailmentInfo(id);
  const rules = def.rules ? def.rules(() => info.name) : [];
  return {
    _id: docId("ailment-fx", id),
    name: info.name,
    img: info.img,
    description: `<p>${escapeHTML(info.detail)}</p>`,
    changes: def.changes ?? [],
    transfer: false,
    disabled: false,
    type: "base",
    system: {
      type: "default",
      predicate: { crisisInteraction: "none" },
      duration: { event: def.duration, interval: 1, tracking: "self", remaining: 1 },
      rules: {
        elements: Object.fromEntries(rules.map(r => [r._id, r])),
        stacking: { progress: false, duration: false, increment: 1 }
      }
    },
    flags: {
      [MODULE_ID]: {
        effect: { v: 1, kind: "ailment", id, group: def.group, ...(def.step !== undefined && { step: def.step }) }
      }
    }
  };
}
