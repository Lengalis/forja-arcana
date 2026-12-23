import { FORGE_PATH, isLocked, printed, reprint } from "./forge.js";
import { effectFlag } from "./native.js";
import { duoOf, duoEffects, duoInfo, wordOf, wordEffects, wordInfo, TEMPER_ZENIT, corruptionInfo } from "./pacts.js";
import { qualityRecipe } from "./catalog.js";
import { t } from "../util.js";

const elementsOf = forge => forge.sockets.slice(0, forge.slots).map(s => s?.core.element ?? null);

// tem que começar no primeiro engaste e não pode ter buraco
export function wordFor(forge, item) {
  const elements = elementsOf(forge);
  const filled = elements.filter(Boolean);
  if (elements.slice(0, filled.length).some(e => !e)) return null;
  const plain = !(forge.original?.quality ?? printed(item).quality);
  return plain ? wordOf(filled) : null;
}
export function duoFor(forge) {
  const elements = elementsOf(forge);
  for (const i of [0, 1]) {
    if (!forge.links[i] || !elements[i] || !elements[i + 1]) continue;
    const id = duoOf(elements[i], elements[i + 1]);
    if (id) return id;
  }
  return null;
}

// receita apagada: usa o nome do efeito que ficou no item
const socketName = (item, socket) =>
  qualityRecipe(socket.qualityId, socket.core, socket.step ?? 0, socket.grade)?.name ?? item.effects.get(socket.effectIds[0])?.name ?? "";
export const magicValue = forge => forge.sockets.reduce((sum, s) => sum + (s?.zenit ?? 0), 0);

const mainId = effects => effects.find(e => !effectFlag(e).part)._id;
export const effectsOfKind = (item, kind) => item.effects.filter(e => effectFlag(e)?.kind === kind);

// Leva o item pro estado next e recalcula palavra e duo.
export async function settle(tx, item, next, { create = [], remove = [], changes = {} } = {}) {
  // sem nada da forja, não guarda original
  const bare = !next.sockets.some(Boolean) && !next.temper.level && !isLocked(next) && !next.mark.name;
  const forge = { ...next, original: bare ? null : (next.original ?? printed(item)) };
  const born = { word: null, duo: null };
  const swap = (key, id, effectsFor, info) => {
    if ((forge[key]?.id ?? null) === id) return;
    if (forge[key]) remove = [...remove, ...effectsOfKind(item, key).map(e => e.id)];
    forge[key] = null;
    if (!id) return;
    const effects = effectsFor(id);
    create = [...create, ...effects];
    forge[key] = { id, effectId: mainId(effects) };
    born[key] = info(id);
  };
  if (!isLocked(forge)) {
    swap("word", wordFor(forge, item), wordEffects, wordInfo);
    swap("duo", duoFor(forge), duoEffects, duoInfo);
  }
  const names = [
    ...forge.sockets.filter(Boolean).map(s => socketName(item, s)),
    forge.word && t("FUF.Rules.Word.label", { name: wordInfo(forge.word.id).name }),
    forge.duo && duoInfo(forge.duo.id).name,
    forge.temper.corruption && corruptionInfo(forge.temper.corruption.id).name,
    forge.temper.level ? t("FUF.Rules.Temper.name", { level: forge.temper.level }) : ""
  ].filter(Boolean);
  const print = reprint(item, forge.mark, { cost: magicValue(forge) + TEMPER_ZENIT[forge.temper.level], names });
  forge.mark = print.mark;
  await tx.create(item, "ActiveEffect", create);
  await tx.remove(item, "ActiveEffect", remove);
  await tx.update([[item, { ...print.changes, ...changes, [FORGE_PATH]: forge }]]);
  return { forge, ...born };
}
