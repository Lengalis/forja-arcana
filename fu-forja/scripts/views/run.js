// fluxo de toda forja: joga ou aplica, grava e mostra o resultado
import { GRADES, SETTINGS, gradeOf } from "../constants.js";
import { t } from "../util.js";
import { setting } from "../settings.js";
import { gradeName } from "../ui.js";
import * as sound from "../games/sound.js";
import * as live from "../live.js";
import { allowedGrade } from "../rules/index.js";
import { chooseGame } from "./parts.js";

export function forge(app, { core, level, plan = null, fabulaSpent = 0, title, commit, ranks, view = {} }) {
  return app.once(async () => {
    const result = await app.play({ game: chooseGame(core), core, level, plan, fabulaSpent, title });
    if (!result) return app.render();
    return settle(app, () => commit(result), { ...view, remark: remarkOf(result) }, ranks);
  });
}

export function train(app, { core, level, plan = null, title, ranks, view = {} }) {
  return app.once(async () => {
    const result = await app.play({ game: chooseGame(core), core, level, plan, title, training: true });
    if (!result) return app.render();
    const grade = gradeOf(result.score);
    if (setting(SETTINGS.SOUND)) sound.play(grade === "fail" ? "lose" : "win");
    return app.showResult({
      ...view,
      training: true,
      grade,
      score: result.score,
      remark: remarkOf(result),
      note: ranks?.[allowedGrade(app.actor, grade)] ?? "",
      ranks
    });
  });
}

// mensagem do próprio jogo
const remarkOf = ({ note, data }) => (note ? t(note, data) : "");

export function direct(app, anchor, { commit, ranks, view = {} }) {
  app.popover(anchor, {
    label: t("FUF.Bar.direct"),
    groups: [
      {
        label: t("FUF.Bar.directTitle"),
        items: Object.keys(GRADES)
          .filter(g => g !== "fail")
          .reverse()
          .map(g => ({ id: g, name: gradeName(g), sub: ranks?.[g] }))
      }
    ],
    pick: grade => app.once(() => settle(app, () => commit({ score: GRADES[grade].min, direct: true }), view, ranks))
  });
}

export const apply = (app, commit, view = {}) => app.once(() => settle(app, commit, view));

async function settle(app, commit, view, ranks) {
  let outcome = null;
  try {
    outcome = await commit();
  } catch (error) {
    await app.render();
    throw error;
  } finally {
    live.end(outcome);
  }
  if (setting(SETTINGS.SOUND)) sound.play(outcome.ok ? "win" : "lose");
  return app.showResult({ ...view, outcome, ranks });
}
