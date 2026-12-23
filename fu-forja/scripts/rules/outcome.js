import { gradeOf } from "../constants.js";
import { postOutcome } from "../chat.js";

export const line = (icon, text, tone = "soft") => ({ icon, text, tone });

export async function report({ op, ok, score = null, actor, item = null, target = item, title, lines = [], fabulaGained = 0, ...extra }) {
  const outcome = {
    op,
    ok,
    score,
    grade: score === null ? null : gradeOf(score),
    actorUuid: actor?.uuid ?? null,
    itemUuid: item?.uuid ?? null,
    itemName: target?.name ?? "",
    img: target?.img ?? "",
    title,
    lines: lines.filter(Boolean),
    fabulaGained,
    ...extra
  };
  await postOutcome(outcome);
  return outcome;
}
