import { SYSTEM_ID } from "../constants.js";
import { fabulaOf } from "./costs.js";

export { fabulaOf };

export const statsOf = actor =>
  Object.fromEntries(["dex", "ins", "mig", "wlp"].map(id => [id, actor?.system.attributes?.[id]?.current ?? 8]));
export const bondsOf = actor => (actor?.system.bonds ?? []).filter(b => b.name).map(b => ({ name: b.name, strength: b.strength ?? 0 }));

// usa a função do sistema, que avisa no chat e conta pra XP
export async function spendFabula(actor) {
  if (fabulaOf(actor) < 1) return false;
  const { PlayerListEnhancements } = await import(
    foundry.utils.getRoute(`systems/${SYSTEM_ID}/module/helpers/player-list-enhancements.mjs`)
  );
  return !!(await PlayerListEnhancements.spendMetaCurrency(actor, true));
}
