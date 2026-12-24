import { CHALLENGES, ELEMENTS, SPECIES, gradeOf } from "../constants.js";
import { html, t } from "../util.js";
import { button, elementName, gem, heading, select } from "../ui.js";
import * as rules from "../rules/index.js";
import { GAMES } from "../games/index.js";

const SECTIONS = {
  how: "fa-solid fa-circle-question",
  words: "fa-solid fa-book-open",
  duos: "fa-solid fa-link",
  fusion: "fa-solid fa-circle-nodes",
  games: "fa-solid fa-gamepad"
};
const sample = (element, tier = 2) => ({ tier, element, echo: null, hybrid: false, purity: 0.8, instability: 0.05, species: "elemental" });
const gemOf = (element, size = 30) =>
  html`<span data-tooltip="${elementName(element)}" role="img" aria-label="${elementName(element)}">${gem(sample(element), { size })}</span>`;

const PANTHEONS = ["olympus", "underworld", "north"];
function wordEntry({ id, name, lore, sequence, summary, discovered }) {
  const { isGM } = game.user;
  const open = discovered || isGM;
  return html`<li class="${discovered ? "" : "is-secret"}">
    <span class="fuf-sequence">${sequence.map(e =>
      open ? gemOf(e) : html`<span class="fuf-pip" style="--size:26px" aria-hidden="true"></span>`
    )}</span>
    <div><h3>${open ? name : t("FUF.Grimoire.unknown")}${open && lore ? html` <small>${lore}</small>` : ""}</h3><p>${open ? summary : t("FUF.Grimoire.secret", { count: sequence.length })}</p></div>
    ${
      !isGM
        ? ""
        : discovered
          ? html`<small class="fuf-soft">${t("FUF.Grimoire.known")}</small>`
          : button("reveal", "fa-solid fa-eye", t("FUF.Grimoire.reveal"), { id }, { kind: "quiet" })
    }</li>`;
}

const pages = {
  how: () => html`<div class="fuf-how">
    <ol class="fuf-path">${["drop", "bench", "play", "wear"].map(
      step => html`<li><h3>${t(`FUF.How.${step}.title`)}</h3><p>${t(`FUF.How.${step}.text`)}</p></li>`
    )}</ol>
    ${heading(t("FUF.How.cuts"))}<ul class="fuf-cuts">${[1, 2, 3, 4].map(
      tier =>
        html`<li>${gem(sample("ice", tier), { size: 56 })}<strong>${t(`FUF.Tier.${tier}`)}</strong><small>${t(`FUF.How.tier${tier}`)}</small></li>`
    )}</ul>
    <dl class="fuf-notes">${["heat", "resonance", "links", "fabula", "undo"].map(
      key => html`<div><dt>${t(`FUF.How.${key}.title`)}</dt><dd>${t(`FUF.How.${key}.text`)}</dd></div>`
    )}</dl></div>`,

  words: () =>
    html`<p class="fuf-lead">${t("FUF.Grimoire.wordsIntro")}</p>${PANTHEONS.map(pantheon => {
      const words = rules.listWords().filter(w => w.pantheon === pantheon);
      return html`<section class="fuf-pantheon">${heading(
        t(`FUF.Grimoire.pantheon.${pantheon}`),
        html`<small class="fuf-soft">${words.filter(w => w.discovered).length}/${words.length}</small>`
      )}<ul class="fuf-book">${words.map(wordEntry)}</ul></section>`;
    })}`,

  duos: () =>
    html`<p class="fuf-lead">${t("FUF.Grimoire.duosIntro")}</p><ul class="fuf-book">${rules.listDuos().map(
      d => html`<li>
    <span class="fuf-sequence is-linked">${(d.elements ?? d.pair).map(e => gemOf(e))}</span><div><h3>${d.name}</h3><p>${d.summary}</p></div></li>`
    )}</ul>`,

  fusion: () => {
    const keys = Object.keys(ELEMENTS);
    return html`<p class="fuf-lead">${t("FUF.Grimoire.fusionIntro")}</p><div class="fuf-table-scroll"><table class="fuf-fusion"><caption class="fuf-sr">${t("FUF.Grimoire.fusion")}</caption>
      <thead><tr><td></td>${keys.map(k => html`<th scope="col">${gemOf(k, 26)}</th>`)}</tr></thead>
      <tbody>${keys.map(
        a =>
          html`<tr><th scope="row">${gemOf(a, 26)}</th>${keys.map(
            b => html`<td class="${a === b ? "is-same" : ""}">${gemOf(rules.fusionElement(a, b), 26)}</td>`
          )}</tr>`
      )}</tbody></table></div>`;
  },

  games: app =>
    html`<p class="fuf-lead">${t("FUF.Grimoire.gamesIntro")}</p><label class="fuf-practice"><span>${t("FUF.Challenge.label")}</span>${select(
      { field: "practice" },
      Array.from({ length: CHALLENGES }, (_, level) => ({ value: String(level), label: t(`FUF.Challenge.${level}`) })),
      app.state.practice ?? "0"
    )}</label><ul class="fuf-book is-games">${Object.entries(GAMES).map(([id, Game]) => {
      const species = Object.values(SPECIES)
        .filter(s => s.game === id)
        .map(s => t(s.label))
        .join(", ");
      return html`<li><i class="${Game.icon}" inert></i><div><h3>${t(`FUF.Game.${id}.name`)}</h3><p>${t(`FUF.Game.${id}.how`)}</p>${
        species ? html`<small>${t("FUF.Grimoire.gameSpecies", { species })}</small>` : ""
      }</div>${button("practice", "fa-solid fa-dumbbell", t("FUF.Bar.train"), { game: id }, { kind: "quiet" })}</li>`;
    })}</ul>`
};

export default {
  id: "grimoire",
  icon: "fa-solid fa-book",

  render(app) {
    const section = pages[app.state.section] ? app.state.section : "how";
    return {
      left: html`<div class="fuf-list is-index" role="tablist" aria-orientation="vertical" aria-label="${t("FUF.Tab.grimoire")}" data-roving>${Object.entries(
        SECTIONS
      ).map(
        ([id, icon]) =>
          html`<button type="button" role="tab" class="fuf-row${id === section ? " is-on" : ""}" aria-selected="${String(id === section)}" data-action="section" data-section="${id}"><i class="${icon}" inert></i><span class="fuf-row-text"><span class="fuf-row-name">${t(`FUF.Grimoire.${id}`)}</span></span></button>`
      )}</div>`,
      center: html`<article class="fuf-page"><h2>${t(`FUF.Grimoire.${section}`)}</h2>${pages[section](app)}</article>`
    };
  },

  onChange: (el, app) => el.dataset.field === "practice" && app.set({ practice: el.value }),

  actions: {
    section: (target, app) => app.set({ section: target.dataset.section }),
    reveal: async (target, app) => {
      await rules.revealWord(target.dataset.id);
      return app.render();
    },
    practice: async (target, app) => {
      const core = sample(["fire", "ice", "bolt", "dark"][Math.floor(Math.random() * 4)]);
      const result = await app.once(() => app.play({ game: target.dataset.game, core, level: Number(app.state.practice ?? 0), title: "", training: true }));
      await (result ? app.showResult({ training: true, score: result.score, grade: gradeOf(result.score), note: "" }) : app.render());
    }
  }
};
