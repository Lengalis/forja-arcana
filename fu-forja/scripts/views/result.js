import { html, t } from "../util.js";
import { button, gem, gradeName, gradeTone } from "../ui.js";
import * as rules from "../rules/index.js";
import { disc, ladder } from "./parts.js";

export function renderResult(result, app) {
  const { outcome, training } = result;
  const item = outcome?.itemUuid ? fromUuidSync(outcome.itemUuid, { strict: false }) : result.item;
  const core = item && rules.readCore(item);
  const grade = outcome?.grade ?? result.grade;
  const score = outcome?.score ?? result.score;
  const ok = training ? grade !== "fail" : outcome.ok;
  const tone = grade ? gradeTone(grade) : ok ? "tone-ok" : "tone-danger";
  const piece = core
    ? html`<div class="fuf-disc is-core is-struck">${gem(core, { size: 170 })}</div>`
    : item
      ? disc({ forge: rules.readForge(item), img: item.img, name: item.name, fresh: ok && !training ? (result.slot ?? -1) : null })
      : outcome
        ? html`<div class="fuf-disc is-core is-struck"><img class="fuf-portrait" style="--size:150px" src="${outcome.img}" alt=""></div>`
        : "";
  return {
    main: html`<div class="fuf-result ${tone}${ok ? " is-ok" : ""}">
      <div class="fuf-result-piece">${piece}</div>
      <div class="fuf-result-text" role="status">
        <p class="fuf-soft">${training ? t("FUF.Result.training") : outcome.title}</p>
        <h2 tabindex="-1" data-focus="result">${grade ? gradeName(grade) : ok ? t("FUF.Result.done") : t("FUF.Result.failed")}${
          Number.isFinite(score) ? html`<span class="fuf-score">${score}<small>/100</small></span>` : ""
        }</h2>
        ${result.remark ? html`<p class="fuf-soft">${result.remark}</p>` : ""}
        ${
          training
            ? html`<p>${result.note ? t("FUF.Result.wouldGive", { text: result.note }) : t("FUF.Result.wouldFail")}</p>${result.ranks ? ladder(result.ranks, { fail: t("FUF.Result.nothing"), reached: grade, actor: app.actor }) : ""}`
            : html`<strong class="fuf-result-name">${outcome.itemName}</strong><ul class="fuf-lines">${outcome.lines.map(
                line => html`<li class="tone-${line.tone ?? "soft"}"><i class="${line.icon}" inert></i><span>${line.text}</span></li>`
              )}</ul>
            ${
              outcome.fabulaGained
                ? html`<p class="fuf-gain tone-gold"><i class="fa-solid fa-star" inert></i>${t("FUF.Result.fabula", { count: outcome.fabulaGained })}</p>`
                : ""
            }`
        }
      </div></div>`,
    bar: html`<div class="fuf-bar-info"></div><div class="fuf-bar-actions">
      ${!training && item ? button("openItem", "fa-solid fa-up-right-from-square", t("FUF.Result.openItem"), { uuid: item.uuid }) : ""}
      ${!training && app.actor ? button("openSheet", "fa-solid fa-user", t("FUF.Result.openSheet")) : ""}
      ${button("again", training ? "fa-solid fa-arrow-left" : "fa-solid fa-hammer", t(training ? "FUF.Result.back" : "FUF.Result.again"), {}, { kind: "primary" })}
    </div>`
  };
}

export const resultActions = {
  again: (target, app) => app.clearResult()
};
