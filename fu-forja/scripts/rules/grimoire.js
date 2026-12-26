import { MODULE_ID, SETTINGS, FLAGS } from "../constants.js";
import { ForgeError } from "../util.js";
import { wordIds, wordInfo, duoIds, duoInfo, duoHybridIds, duoHybridInfo } from "./pacts.js";

const stored = () => game.settings.get(MODULE_ID, SETTINGS.GRIMOIRE) ?? {};
export const isDiscovered = id => !!stored().words?.includes(id);
export const listWords = () => wordIds().map(id => ({ ...wordInfo(id), discovered: isDiscovered(id) }));
export const listDuos = () => duoIds().map(id => duoInfo(id, false));
export const listHybridDuos = () => duoHybridIds().map(duoHybridInfo);

// uma por vez, senão a segunda grava por cima da primeira
let writing = Promise.resolve();
export async function revealWord(id) {
  if (!game.user.isGM) throw new ForgeError("FUF.Rules.Error.gmOnly");
  if (!wordIds().includes(id)) return;
  const write = async () => {
    if (isDiscovered(id)) return;
    await game.settings.set(MODULE_ID, SETTINGS.GRIMOIRE, { ...stored(), words: [...(stored().words ?? []), id] });
  };
  await (writing = writing.catch(() => {}).then(write));
}

// só o mestre grava setting de mundo
export function noteWord(item) {
  if (!game.users.activeGM?.isSelf) return;
  const id = item.flags?.[MODULE_ID]?.[FLAGS.FORGE]?.word?.id;
  if (id) return revealWord(id);
}
