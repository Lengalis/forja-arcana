import { MODULE_ID } from "../constants.js";
import { FORGE_PATH, isLocked, printed, reprint, readForge, isForgeable } from "./forge.js";
import { effectFlag } from "./native.js";
import { duoOf, duoHybridOf, duoEffects, duoInfo, wordOf, wordEffects, wordInfo, isApexMet, TEMPER_ZENIT, corruptionInfo } from "./pacts.js";
import { runeLink } from "./compendium.js";
import { qualityRecipe, qualityEffects, computeDamageScales, computeWornScales } from "./catalog.js";
import { transact } from "./transaction.js";
import { t } from "../util.js";

const elementsOf = forge => forge.sockets.slice(0, forge.slots).map(s => s?.core.element ?? null);

// tem que começar no primeiro engaste e não pode ter buraco; armas customizadas com +4 raro também não despertam Palavra
export function wordFor(forge, item) {
  const elements = elementsOf(forge);
  const filled = elements.filter(Boolean);
  if (elements.slice(0, filled.length).some(e => !e)) return null;
  const rareCustom = !!item?.flags?.[MODULE_ID]?.customSpec?.rareDamage;
  const plain = !(forge.original?.quality ?? printed(item).quality) && !rareCustom;
  return plain ? wordOf(filled) : null;
}
// Prioriza Duo Híbrido quando dois núcleos híbridos de elementos diferentes estão ligados por um Elo;
// caso contrário, desperta o Duo comum (ou Eco para elementos iguais).
export function duoPlan(forge) {
  for (const i of [0, 1]) {
    if (!forge.links[i]) continue;
    const a = forge.sockets[i]?.core;
    const b = forge.sockets[i + 1]?.core;
    if (!a?.element || !b?.element) continue;
    if (a.hybrid && b.hybrid && a.element !== b.element) {
      const id = duoHybridOf(a.element, b.element);
      if (id) return { id, hybrid: true };
    }
  }
  const elements = elementsOf(forge);
  for (const i of [0, 1]) {
    if (!forge.links[i] || !elements[i] || !elements[i + 1]) continue;
    const id = duoOf(elements[i], elements[i + 1]);
    if (id) return { id, hybrid: false };
  }
  return null;
}
export function duoFor(forge) {
  return duoPlan(forge)?.id ?? null;
}

// receita apagada: usa o nome do efeito que ficou no item
const socketName = (item, socket) =>
  qualityRecipe(socket.qualityId, socket.core, socket.step ?? 0, socket.grade, item.actor, socket.damageScale ?? 1, socket.wornScales ?? null)?.name ??
  item.effects.get(socket.effectIds[0])?.name ??
  "";
export const magicValue = forge => forge.sockets.reduce((sum, s) => sum + (s?.zenit ?? 0), 0);

const mainId = effects => effects.find(e => !effectFlag(e).part)._id;
export const effectsOfKind = (item, kind) => item.effects.filter(e => effectFlag(e)?.kind === kind);

// Leva o item pro estado next e recalcula escalas decrescentes de dano, palavra e duo.
export async function settle(tx, item, next, { create = [], remove = [], changes = {} } = {}) {
  // sem nada da forja, não guarda original
  const bare = !next.sockets.some(Boolean) && !next.temper.level && !isLocked(next) && !next.mark.name;
  const forge = { ...next, sockets: [...next.sockets], original: bare ? null : (next.original ?? printed(item)) };
  const born = { word: null, duo: null };
  if (!isLocked(forge)) {
    // Retorno decrescente: dano (100% -> 40% -> 20%) e mitigação/sustentação defensiva (100% -> 50% -> 25%)
    const scales = computeDamageScales(forge.sockets, item.actor);
    const worn = computeWornScales(forge.sockets, item.actor);
    const pendingIds = new Set(create.map(e => e._id));
    for (let i = 0; i < forge.sockets.length; i++) {
      const socket = forge.sockets[i];
      if (!socket) continue;
      const scale = scales[i];
      const wScale = worn[i];
      const oldW = socket.wornScales ?? { mitigation: 1, sustain: 1 };
      if ((socket.damageScale ?? 1) === scale && oldW.mitigation === wScale.mitigation && oldW.sustain === wScale.sustain) continue;
      const oldIds = new Set(socket.effectIds ?? []);
      create = create.filter(e => !oldIds.has(e._id));
      for (const eid of oldIds) {
        if (!pendingIds.has(eid) && item.effects?.has?.(eid) && !remove.includes(eid)) remove = [...remove, eid];
      }
      const fresh = qualityEffects(
        socket.qualityId,
        socket.core,
        socket.step ?? 0,
        socket.grade ?? "great",
        item.type,
        { slot: i, step: socket.step ?? 0 },
        item.actor,
        scale,
        wScale
      );
      create = [...create, ...fresh];
      forge.sockets[i] = { ...socket, damageScale: scale, wornScales: wScale, effectIds: fresh.map(e => e._id) };
    }

    // Palavra de Núcleo + verificação da Junção Suprema (Forma Apex do Escolhido)
    const wId = wordFor(forge, item);
    const wApex = !!(wId && isApexMet(wId, forge));
    if ((forge.word?.id ?? null) !== wId || !!forge.word?.apex !== wApex) {
      if (forge.word) remove = [...remove, ...effectsOfKind(item, "word").map(e => e.id)];
      forge.word = null;
      if (wId) {
        const effects = wordEffects(wId, wApex);
        create = [...create, ...effects];
        forge.word = { id: wId, apex: wApex, effectId: mainId(effects) };
        born.word = wordInfo(wId, wApex);
      }
    }
    // Hierarquia exclusiva: quando desperta uma Palavra de Núcleo (3 engastes), ela substitui o Duo
    const dPlan = wId ? null : duoPlan(forge);
    const dId = dPlan?.id ?? null;
    const dHybrid = !!dPlan?.hybrid;
    if ((forge.duo?.id ?? null) !== dId || !!forge.duo?.hybrid !== dHybrid) {
      if (forge.duo) remove = [...remove, ...effectsOfKind(item, "duo").map(e => e.id)];
      forge.duo = null;
      if (dId) {
        const effects = duoEffects(dId, dHybrid);
        create = [...create, ...effects];
        forge.duo = { id: dId, ...(dHybrid && { hybrid: true }), effectId: mainId(effects) };
        born.duo = duoInfo(dId, dHybrid);
      }
    }
  }
  const names = [
    ...forge.sockets.filter(Boolean).map(s => socketName(item, s)),
    forge.word && t(forge.word.apex ? "FUF.Rules.Word.apexLabel" : "FUF.Rules.Word.label", { name: wordInfo(forge.word.id).name }),
    forge.duo && duoInfo(forge.duo.id, !!forge.duo.hybrid).name,
    forge.temper.corruption && corruptionInfo(forge.temper.corruption.id).name,
    forge.temper.level ? t("FUF.Rules.Temper.name", { level: forge.temper.level }) : ""
  ].filter(Boolean);
  // links @UUID do Compêndio gravados na descrição da arma/equipamento para consulta direta na ficha e no chat
  const runeLinks = [
    forge.word && runeLink(forge.word.apex ? "apex" : "word", forge.word.id, wordInfo(forge.word.id, !!forge.word.apex).name),
    forge.duo && runeLink(forge.duo.hybrid ? "duoHybrid" : "duo", forge.duo.id, duoInfo(forge.duo.id, !!forge.duo.hybrid).name)
  ].filter(Boolean);
  const print = reprint(item, forge.mark, { cost: magicValue(forge) + TEMPER_ZENIT[forge.temper.level], names, runeLinks });
  forge.mark = print.mark;
  await tx.create(item, "ActiveEffect", create);
  await tx.remove(item, "ActiveEffect", remove);
  await tx.update([[item, { ...print.changes, ...changes, [FORGE_PATH]: forge }]]);
  return { forge, ...born };
}

// atualiza efeitos de engastes (retorno decrescente + valores rebalanceados), hierarquia Palavra/Duo e links @UUID nos itens do mundo
export async function syncForgedRunes() {
  if (!game.user.isGM) return 0;
  const targets = [
    ...game.items.filter(isForgeable),
    ...game.actors.contents.flatMap(a => a.items.filter(isForgeable))
  ];
  let updated = 0;
  for (const item of targets) {
    const forge = readForge(item);
    if (!forge.sockets.some(Boolean) && !forge.word && !forge.duo) continue;
    const remove = [
      ...effectsOfKind(item, "quality").map(e => e.id),
      ...(forge.word ? effectsOfKind(item, "word").map(e => e.id) : []),
      ...effectsOfKind(item, "duo").map(e => e.id)
    ];
    const scales = computeDamageScales(forge.sockets, item.actor);
    const worn = computeWornScales(forge.sockets, item.actor);
    const sockets = forge.sockets.map((socket, i) => {
      if (!socket) return null;
      const scale = scales[i];
      const wScale = worn[i];
      const fresh = qualityEffects(
        socket.qualityId,
        socket.core,
        socket.step ?? 0,
        socket.grade ?? "great",
        item.type,
        { slot: i, step: socket.step ?? 0 },
        item.actor,
        scale,
        wScale
      );
      return { ...socket, damageScale: scale, wornScales: wScale, effectIds: fresh.map(e => e._id), _fresh: fresh };
    });
    const qualityCreated = sockets.flatMap(s => s?._fresh ?? []);
    const cleanSockets = sockets.map(s => {
      if (!s) return null;
      const { _fresh, ...rest } = s;
      return rest;
    });
    const keepDuo = forge.word ? null : forge.duo;
    const wordCreated = forge.word ? wordEffects(forge.word.id, !!forge.word.apex) : [];
    const duoCreated = keepDuo ? duoEffects(keepDuo.id, !!keepDuo.hybrid) : [];
    const create = [...qualityCreated, ...wordCreated, ...duoCreated];
    const next = {
      ...forge,
      sockets: cleanSockets,
      ...(forge.word && { word: { ...forge.word, effectId: mainId(wordCreated) } }),
      duo: keepDuo ? { ...keepDuo, effectId: mainId(duoCreated) } : null
    };
    const names = [
      ...next.sockets.filter(Boolean).map(s => socketName(item, s)),
      next.word && t(next.word.apex ? "FUF.Rules.Word.apexLabel" : "FUF.Rules.Word.label", { name: wordInfo(next.word.id).name }),
      next.duo && duoInfo(next.duo.id, !!next.duo.hybrid).name,
      next.temper.corruption && corruptionInfo(next.temper.corruption.id).name,
      next.temper.level ? t("FUF.Rules.Temper.name", { level: next.temper.level }) : ""
    ].filter(Boolean);
    const runeLinks = [
      next.word && runeLink(next.word.apex ? "apex" : "word", next.word.id, wordInfo(next.word.id, !!next.word.apex).name),
      next.duo && runeLink(next.duo.hybrid ? "duoHybrid" : "duo", next.duo.id, duoInfo(next.duo.id, !!next.duo.hybrid).name)
    ].filter(Boolean);
    const print = reprint(item, next.mark, { cost: magicValue(next) + TEMPER_ZENIT[next.temper.level], names, runeLinks });
    next.mark = print.mark;
    await transact(item, async tx => {
      await tx.create(item, "ActiveEffect", create);
      await tx.remove(item, "ActiveEffect", remove);
      await tx.update([[item, { ...print.changes, [FORGE_PATH]: next }]]);
    });
    updated++;
  }
  for (const actor of game.actors.contents) await enforceAttunement(actor);
  return updated;
}

// Limite de sintonia por personagem: no máximo 1 Palavra de Núcleo (ou Suprema) e 1 Corrupção ativas simultaneamente.
// Prioriza armas equipadas primeiro; itens excedentes têm seus efeitos de Palavra/Corrupção suspensos automaticamente.
const SLOT_PRIORITY = Object.freeze({ weapon: 0, customWeapon: 0, basic: 0, armor: 1, shield: 2, accessory: 3 });

export async function enforceAttunement(actor) {
  if (!actor?.items || !actor.isOwner) return;
  const equipped = actor.items
    .filter(i => isForgeable(i) && (i.type === "basic" || !!i.isEquipped))
    .sort((a, b) => (SLOT_PRIORITY[a.type] ?? 9) - (SLOT_PRIORITY[b.type] ?? 9) || a.name.localeCompare(b.name));
  let keptWord = false;
  let keptCorrupt = false;
  const equippedSet = new Set(equipped);
  const ordered = [...equipped, ...actor.items.filter(i => isForgeable(i) && !equippedSet.has(i))];
  for (const item of ordered) {
    const isEq = equippedSet.has(item);
    const updates = [];
    for (const kind of ["word", "corruption"]) {
      const list = effectsOfKind(item, kind);
      if (!list.length) continue;
      let shouldDisable = false;
      if (isEq) {
        if (kind === "word") {
          shouldDisable = keptWord;
          keptWord = true;
        } else {
          shouldDisable = keptCorrupt;
          keptCorrupt = true;
        }
      }
      for (const ef of list) {
        if (!!ef.disabled !== shouldDisable) updates.push({ _id: ef.id, disabled: shouldDisable });
      }
    }
    if (updates.length) await item.updateEmbeddedDocuments("ActiveEffect", updates);
  }
}
