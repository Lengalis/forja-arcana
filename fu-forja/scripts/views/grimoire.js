import { CHALLENGES, ELEMENTS, SPECIES, gradeOf } from "../constants.js";
import { html, raw, t } from "../util.js";
import { button, elementName, gem, heading, searchKey, select, tierName } from "../ui.js";
import * as rules from "../rules/index.js";
import { GAMES } from "../games/index.js";

const SECTIONS = {
  how: "fa-solid fa-circle-question",
  words: "fa-solid fa-book-open",
  duos: "fa-solid fa-link",
  fusion: "fa-solid fa-circle-nodes",
  games: "fa-solid fa-gamepad"
};
const HOW_STEPS = [
  { id: "drop", icon: "fa-solid fa-skull" },
  { id: "bench", icon: "fa-solid fa-gem" },
  { id: "play", icon: "fa-solid fa-hammer" },
  { id: "wear", icon: "fa-solid fa-shield-halved" }
];
const HOW_NOTES = [
  { key: "heat", icon: "fa-solid fa-fire" },
  { key: "resonance", icon: "fa-solid fa-bullseye" },
  { key: "links", icon: "fa-solid fa-link" },
  { key: "fabula", icon: "fa-solid fa-star" },
  { key: "undo", icon: "fa-solid fa-rotate-left" }
];
const WORD_FILTERS = [
  { id: "all", icon: "" },
  { id: "chosen", icon: "fa-solid fa-crown" },
  { id: "discovered", icon: "fa-solid fa-eye" }
];
const DUO_FILTERS = [
  { id: "all", icon: "" },
  { id: "regular", icon: "fa-solid fa-link" },
  { id: "hybrid", icon: "fa-solid fa-atom" }
];

const sample = (element, tier = 2, echo = null) => ({
  tier,
  element,
  echo,
  hybrid: !!echo,
  purity: 0.8,
  instability: 0.05,
  species: "elemental"
});
const gemOf = (element, size = 26, echo = null) =>
  html`<span data-tooltip="${elementName(element)}" role="img" aria-label="${elementName(element)}">${gem(sample(element, 2, echo), { size })}</span>`;

const PANTHEONS = [
  "olympus",
  "underworld",
  "north",
  "cosmos",
  "orient",
  "popMonsters",
  "china",
  "christian",
  "angloSaxon",
  "medieval"
];

const matchesQuery = (haystack, query) => {
  const words = searchKey(query).split(/\s+/).filter(Boolean);
  return !words.length || words.every(w => haystack.includes(w));
};

function docLink({ name, img, uuid, tip, isApex = false, isChosen = false, isHybrid = false }) {
  return html`<button type="button" class="fuf-doc-link${isApex ? " is-apex" : isChosen ? " is-chosen" : isHybrid ? " is-hybrid" : ""}" data-action="openRune" data-uuid="${uuid}" data-tooltip-html="${tip}" data-tooltip-class="fuf-rune-tip">${
    img ? html`<img class="fuf-doc-icon" src="${img}" alt="" loading="lazy" decoding="async">` : ""
  }${isApex || isChosen ? html`<i class="fa-solid fa-crown fuf-chosen-crown" inert></i>` : isHybrid ? html`<i class="fa-solid fa-atom fuf-hybrid-mark" inert></i>` : ""}<span>${name}</span><i class="fa-solid fa-up-right-from-square fuf-doc-ext" inert></i></button>`;
}

function wordEntry(entry, query = "") {
  const { id, name, lore, img, pantheon, sequence, brief, detail, summary, uuid, discovered, chosen, apex } = entry;
  const { isGM } = game.user;
  const open = discovered || isGM;
  const junction = chosen && apex ? rules.apexJunctionText(apex) : "";
  const panLabel = t(`FUF.Grimoire.pantheon.${pantheon}`);
  // mantém segredo para jogadores sem vazar palavras ocultas via busca
  const searchTokens = open
    ? searchKey(name, lore, brief, summary, panLabel, sequence.map(elementName), apex?.name, apex?.brief)
    : searchKey(t("FUF.Grimoire.unknown"), panLabel);
  const hidden = !matchesQuery(searchTokens, query);

  const baseTip = open
    ? rules.runeTooltipHtml({
        name,
        img,
        badge: panLabel,
        lore,
        sequence,
        detail: detail ?? summary
      })
    : "";
  const apexTip =
    open && chosen && apex
      ? rules.runeTooltipHtml({
          name: apex.name ?? name,
          img,
          badge: t("FUF.Grimoire.apexBadge"),
          lore,
          sequence,
          detail: apex.detail ?? apex.summary,
          junction,
          isApex: true
        })
      : "";
  const gmAction = !isGM
    ? ""
    : html`<span class="fuf-word-act">${
        discovered
          ? html`<span class="fuf-known-pill"><i class="fa-solid fa-check" inert></i>${t("FUF.Grimoire.known")}</span>`
          : button("reveal", "fa-solid fa-eye", t("FUF.Grimoire.reveal"), { id })
      }</span>`;

  return html`<li class="fuf-word-card${discovered ? "" : " is-secret"}${chosen ? " is-chosen" : ""}" data-search="${searchTokens}"${hidden ? raw(" hidden") : ""}>
    <div class="fuf-word-top">
      <span class="fuf-sequence is-tray">${sequence.map(e =>
        open ? gemOf(e, 26) : html`<span class="fuf-pip" style="--size:24px" aria-hidden="true"></span>`
      )}</span>
      <div class="fuf-rune-head">${
        open
          ? html`${docLink({ name, img, uuid, tip: baseTip, isChosen: chosen })}${
              chosen ? html`<span class="fuf-chosen-badge">${t("FUF.Grimoire.chosen")}</span>` : ""
            }${lore ? html`<small class="fuf-rune-lore">${lore}</small>` : ""}`
          : html`<h3>${chosen ? html`<i class="fa-solid fa-crown fuf-chosen-crown" inert></i> ` : ""}${t("FUF.Grimoire.unknown")}${
              chosen ? html` <span class="fuf-chosen-badge">${t("FUF.Grimoire.chosen")}</span>` : ""
            }</h3>`
      }</div>
      ${gmAction}
    </div>
    <p class="fuf-rune-brief">${open ? (brief ?? summary) : t("FUF.Grimoire.secret", { count: sequence.length })}</p>
    ${
      chosen && apex
        ? html`<div class="fuf-apex-strip">
            <div class="fuf-apex-head">${
              open
                ? html`${docLink({ name: apex.name ?? t("FUF.Grimoire.apexTitle"), img, uuid: apex.uuid, tip: apexTip, isApex: true })}<small class="fuf-apex-req"><i class="fa-solid fa-link" inert></i> ${junction}</small>`
                : html`<strong><i class="fa-solid fa-crown" inert></i> ${t("FUF.Grimoire.apexTitle")}</strong><small>${t("FUF.Grimoire.apexSecret")}</small>`
            }</div>
            ${open ? html`<p class="fuf-rune-brief">${apex.brief ?? apex.summary}</p>` : ""}
          </div>`
        : ""
    }
  </li>`;
}

const pageHead = (section, leadKey = "", pill = "") => html`<header class="fuf-page-head">
  <div class="fuf-page-title"><h2>${t(`FUF.Grimoire.${section}`)}</h2>${pill ? html`<span class="fuf-count-pill">${pill}</span>` : ""}</div>
  ${leadKey ? html`<p class="fuf-lead">${t(leadKey)}</p>` : ""}
</header>`;

const pages = {
  how: () => html`${pageHead("how")}<div class="fuf-how">
    <ol class="fuf-path">${HOW_STEPS.map(
      (step, i) => html`<li><div class="fuf-step-top"><span class="fuf-step-badge" aria-hidden="true">${i + 1}</span><i class="${step.icon} fuf-step-icon" inert></i></div><h3>${t(`FUF.How.${step.id}.title`)}</h3><p>${t(`FUF.How.${step.id}.text`)}</p></li>`
    )}</ol>
    <section class="fuf-cuts-panel">${heading(t("FUF.How.cuts"))}<ul class="fuf-cuts">${[1, 2, 3, 4].map(
      tier =>
        html`<li data-tier="${tier}">${gem(sample("ice", tier), { size: 54 })}<span class="fuf-tier-pill">${tierName(tier)}</span><strong>${t(`FUF.Tier.${tier}`)}</strong><small>${t(`FUF.How.tier${tier}`)}</small></li>`
    )}</ul></section>
    <dl class="fuf-notes">${HOW_NOTES.map(
      ({ key, icon }) =>
        html`<div><dt><span class="fuf-note-icon" aria-hidden="true"><i class="${icon}" inert></i></span><span>${t(`FUF.How.${key}.title`)}</span></dt><dd>${t(`FUF.How.${key}.text`)}</dd></div>`
    )}</dl></div>`,

  words: (app, { allWords }) => {
    const picked = PANTHEONS.includes(app.state.pantheon) ? app.state.pantheon : "all";
    const wordFilter = WORD_FILTERS.some(f => f.id === app.state.wordFilter) ? app.state.wordFilter : "all";
    const query = app.state.wordQuery ?? "";
    const shown = picked === "all" ? PANTHEONS : [picked];
    const discoveredTotal = allWords.filter(w => w.discovered).length;
    const byMode = list =>
      wordFilter === "chosen" ? list.filter(w => w.chosen) : wordFilter === "discovered" ? list.filter(w => w.discovered) : list;

    return html`${pageHead("words", "FUF.Grimoire.wordsIntro", `${discoveredTotal}/${allWords.length}`)}
      <div class="fuf-grim-scope" data-search-scope>
        <div class="fuf-grim-toolbar">
          <div class="fuf-grim-controls">
            <div class="fuf-search-wrap"><i class="fa-solid fa-magnifying-glass" inert></i><input type="search" data-search-box data-field="wordQuery" value="${query}" placeholder="${t("FUF.Grimoire.searchWords")}" aria-label="${t("FUF.Grimoire.searchWords")}"></div>
            <div class="fuf-seg-filter" role="toolbar" aria-label="${t("FUF.Grimoire.filter.label")}">${WORD_FILTERS.map(
              f =>
                html`<button type="button" class="${f.id === wordFilter ? "is-on" : ""}" data-action="pickWordFilter" data-filter="${f.id}" aria-pressed="${String(f.id === wordFilter)}">${f.icon ? html`<i class="${f.icon}" inert></i>` : ""}<span>${t(`FUF.Grimoire.filter.${f.id}`)}</span></button>`
            )}</div>
          </div>
          <nav class="fuf-pantheon-filter" aria-label="${t("FUF.Grimoire.words")}">
            ${["all", ...PANTHEONS].map(p => {
              const count = p === "all" ? allWords.length : allWords.filter(w => w.pantheon === p).length;
              return html`<button type="button" class="${p === picked ? "is-on" : ""}" data-action="pickPantheon" data-pantheon="${p}" aria-pressed="${String(p === picked)}"><span>${t(`FUF.Grimoire.pantheon.${p}`)}</span><span class="fuf-chip-count">${count}</span></button>`;
            })}
          </nav>
        </div>
        ${shown.map(pantheon => {
          const allInPantheon = allWords.filter(w => w.pantheon === pantheon);
          const words = byMode(allInPantheon).sort((a, b) => Number(!!b.chosen) - Number(!!a.chosen));
          if (!words.length) return "";
          const found = allInPantheon.filter(w => w.discovered).length;
          const total = allInPantheon.length;
          const pct = total ? Math.round((found / total) * 100) : 0;
          const panLabel = t(`FUF.Grimoire.pantheon.${pantheon}`);
          const cards = words.map(w => wordEntry(w, query));
          const anyVisible = words.some(w => {
            const open = w.discovered || game.user.isGM;
            const toks = open
              ? searchKey(w.name, w.lore, w.brief, w.summary, panLabel, w.sequence.map(elementName), w.apex?.name, w.apex?.brief)
              : searchKey(t("FUF.Grimoire.unknown"), panLabel);
            return matchesQuery(toks, query);
          });
          return html`<section class="fuf-pantheon" role="group" aria-label="${panLabel}"${anyVisible ? "" : raw(" hidden")}>
            <header class="fuf-pantheon-head">
              <h3>${panLabel}</h3>
              <div class="fuf-pantheon-prog" aria-label="${found}/${total}">
                <span class="fuf-prog-count">${found}/${total}</span>
                <span class="fuf-prog-track"><span class="fuf-prog-fill${found === total && total > 0 ? " is-complete" : ""}" style="width:${pct}%"></span></span>
              </div>
            </header>
            <ul class="fuf-book is-words">${cards}</ul>
          </section>`;
        })}
        <div class="fuf-empty fuf-search-empty"><i class="fa-solid fa-magnifying-glass" inert></i><strong>${t("FUF.Grimoire.noMatches")}</strong></div>
      </div>`;
  },

  duos: (app, { allDuos, allHybridDuos }) => {
    const elemKeys = Object.keys(ELEMENTS);
    const duoMode = DUO_FILTERS.some(f => f.id === app.state.duoMode) ? app.state.duoMode : "all";
    const pickedEl = elemKeys.includes(app.state.duoElement) ? app.state.duoElement : "all";
    const query = app.state.duoQuery ?? "";
    const combined = duoMode === "regular" ? allDuos : duoMode === "hybrid" ? allHybridDuos : [...allHybridDuos, ...allDuos];
    const totalAll = allDuos.length + allHybridDuos.length;
    const filtered = pickedEl === "all" ? combined : combined.filter(d => (d.elements ?? d.pair).includes(pickedEl));
    const pill = pickedEl === "all" && duoMode === "all" ? String(totalAll) : `${filtered.length}/${totalAll}`;

    return html`${pageHead("duos", "FUF.Grimoire.duosIntro", pill)}
      <div class="fuf-grim-scope" data-search-scope>
        <div class="fuf-grim-toolbar">
          <div class="fuf-grim-controls">
            <div class="fuf-search-wrap"><i class="fa-solid fa-magnifying-glass" inert></i><input type="search" data-search-box data-field="duoQuery" value="${query}" placeholder="${t("FUF.Grimoire.searchDuos")}" aria-label="${t("FUF.Grimoire.searchDuos")}"></div>
            <div class="fuf-seg-filter" role="toolbar" aria-label="${t("FUF.Grimoire.duoFilter.label")}">${DUO_FILTERS.map(
              f =>
                html`<button type="button" class="${f.id === duoMode ? "is-on" : ""}" data-action="pickDuoMode" data-mode="${f.id}" aria-pressed="${String(f.id === duoMode)}">${f.icon ? html`<i class="${f.icon}" inert></i>` : ""}<span>${t(`FUF.Grimoire.duoFilter.${f.id}`)}</span></button>`
            )}</div>
          </div>
          <nav class="fuf-pantheon-filter fuf-el-filter" aria-label="${t("FUF.Grimoire.filterElement")}">
            <button type="button" class="${pickedEl === "all" ? "is-on" : ""}" data-action="pickDuoElement" data-element="all" aria-pressed="${String(pickedEl === "all")}"><span>${t("FUF.Grimoire.filter.all")}</span></button>
            ${elemKeys.map(
              k =>
                html`<button type="button" class="${pickedEl === k ? "is-on" : ""}" data-action="pickDuoElement" data-element="${k}" aria-pressed="${String(pickedEl === k)}">${gem(sample(k), { size: 18, icon: false })}<span>${elementName(k)}</span></button>`
            )}
          </nav>
        </div>
        <ul class="fuf-book is-duos">${filtered.map(d => {
          const isHybrid = !!d.hybrid;
          const pair = d.elements ?? d.pair;
          const searchTokens = searchKey(d.name, d.brief, d.summary, pair.map(elementName), isHybrid ? t("FUF.Grimoire.hybridDuos") : "");
          const hidden = !matchesQuery(searchTokens, query);
          const tip = rules.runeTooltipHtml({
            name: d.name,
            img: d.img,
            badge: t(isHybrid ? "FUF.Grimoire.hybridDuos" : "FUF.Grimoire.duos"),
            sequence: pair,
            detail: d.detail ?? d.summary,
            junction: isHybrid ? t("FUF.Grimoire.hybridDuoReq") : ""
          });
          return html`<li class="${isHybrid ? "is-hybrid" : ""}" data-search="${searchTokens}"${hidden ? raw(" hidden") : ""}>
            <div class="fuf-duo-head">
              <div class="fuf-duo-title">${docLink({ name: d.name, img: d.img, uuid: d.uuid, tip, isHybrid })}${
                isHybrid ? html`<span class="fuf-hybrid-badge">${t("FUF.Grimoire.hybridDuos")}</span>` : ""
              }</div>
              <span class="fuf-sequence is-linked is-duo-pill">${
                isHybrid
                  ? html`${gemOf(pair[0], 24, pair[1])}${gemOf(pair[1], 24, pair[0])}`
                  : pair.map(e => gemOf(e, 24))
              }</span>
            </div>
            <p class="fuf-rune-brief">${d.brief ?? d.summary}</p>
            ${
              isHybrid
                ? html`<footer class="fuf-duo-foot">
                    <small class="fuf-duo-req"><i class="fa-solid fa-atom" inert></i> ${t("FUF.Grimoire.hybridDuoReq")}</small>
                    ${button("runHybridDuo", "fa-solid fa-wand-magic-sparkles", t("FUF.Grimoire.applyMacro"), { id: d.id }, { kind: "quiet", tooltip: t("FUF.Grimoire.applyMacroHint") })}
                  </footer>`
                : ""
            }
          </li>`;
        })}</ul>
        <div class="fuf-empty fuf-search-empty"><i class="fa-solid fa-magnifying-glass" inert></i><strong>${t("FUF.Grimoire.noMatches")}</strong></div>
      </div>`;
  },

  fusion: () => {
    const keys = Object.keys(ELEMENTS);
    return html`${pageHead("fusion", "FUF.Grimoire.fusionIntro")}
      <div class="fuf-fusion-card">
        <div class="fuf-table-scroll"><table class="fuf-fusion"><caption class="fuf-sr">${t("FUF.Grimoire.fusion")}</caption>
          <thead><tr><th class="fuf-fusion-corner" scope="col" aria-label="+"><i class="fa-solid fa-plus" inert></i></th>${keys.map(k => html`<th scope="col">${gemOf(k, 26)}</th>`)}</tr></thead>
          <tbody>${keys.map(
            a =>
              html`<tr><th scope="row">${gemOf(a, 26)}</th>${keys.map(b => {
                const res = rules.fusionElement(a, b);
                const formula = `${elementName(a)} + ${elementName(b)} → ${elementName(res)}`;
                return html`<td class="${a === b ? "is-same" : ""}" data-tooltip="${formula}" aria-label="${formula}">${gem(sample(res), { size: 26 })}</td>`;
              })}</tr>`
          )}</tbody></table></div>
        <footer class="fuf-fusion-legend">
          <span><i class="fuf-legend-swatch" aria-hidden="true"></i>${t("FUF.Grimoire.fusionLegendSame")}</span>
          <span><i class="fa-solid fa-hand-pointer" inert></i>${t("FUF.Grimoire.fusionLegendTip")}</span>
        </footer>
      </div>`;
  },

  games: (app, { gameCount, actor }) => {
    const level = String(app.state.practice ?? "1");
    const stats = actor ? rules.statsOf(actor) : null;
    const attrKeys = { dex: "FU.AttributeDexAbbr", ins: "FU.AttributeInsAbbr", mig: "FU.AttributeMigAbbr", wlp: "FU.AttributeWlpAbbr" };
    return html`${pageHead("games", "FUF.Grimoire.gamesIntro", String(gameCount))}
      <div class="fuf-practice-bar">
        <label class="fuf-practice"><span>${t("FUF.Challenge.label")}</span>${select(
          { field: "practice" },
          Array.from({ length: CHALLENGES }, (_, lv) => ({ value: String(lv), label: t(`FUF.Challenge.${lv}`) })),
          level
        )}</label>
        <span class="fuf-flames" aria-hidden="true" data-tooltip="${t("FUF.Challenge.hint")}">${Array.from(
          { length: CHALLENGES },
          (_, i) => html`<i class="fa-solid fa-fire${i <= Number(level) ? " is-lit" : ""}${i >= CHALLENGES - 2 ? " is-apex-flame" : ""}" inert></i>`
        )}</span>
        <small class="fuf-practice-note"><i class="fa-solid fa-shield-halved" inert></i>${t("FUF.Grimoire.practiceSafe")}</small>
      </div>
      <ul class="fuf-book is-games">${Object.entries(GAMES).map(([id, Game]) => {
        const species = Object.values(SPECIES)
          .filter(s => s.game === id)
          .map(s => t(s.label))
          .join(", ");
        const die = stats?.[Game.attribute] ?? 8;
        const relief = die >= 12 ? 2 : die >= 10 ? 1 : 0;
        const attrLabel = t(attrKeys[Game.attribute] ?? "FU.AttributeDexAbbr");
        return html`<li>
          <div class="fuf-game-head">
            <span class="fuf-game-icon" aria-hidden="true"><i class="${Game.icon}" inert></i></span>
            <div class="fuf-game-meta">
              <h3>${t(`FUF.Game.${id}.name`)}</h3>
              <span class="fuf-game-species${species ? "" : " is-any"}"><i class="fa-solid ${species ? "fa-gem" : "fa-shuffle"}" inert></i>${
                species ? t("FUF.Grimoire.gameSpecies", { species }) : t("FUF.Grimoire.gameAny")
              }</span>
            </div>
            <span class="fuf-stat-relief${die >= 12 ? " is-apex" : ""}" data-tooltip="${t("FUF.Play.attribute")}">${attrLabel} d${die}${
              relief > 0 ? ` −${relief}` : ""
            }</span>
          </div>
          <p class="fuf-game-desc">${t(`FUF.Game.${id}.how`)}</p>
          <footer class="fuf-game-foot">${button("practice", "fa-solid fa-dumbbell", t("FUF.Bar.train"), { game: id })}</footer>
        </li>`;
      })}</ul>`;
  }
};

const readSearch = (target, fallback) =>
  target.closest?.("[data-search-scope]")?.querySelector("[data-search-box]")?.value ?? fallback ?? "";

export default {
  id: "grimoire",
  icon: "fa-solid fa-book",

  render(app, actor) {
    const section = pages[app.state.section] ? app.state.section : "how";
    const allWords = rules.listWords();
    const allDuos = rules.listDuos();
    const allHybridDuos = rules.listHybridDuos();
    const gameCount = Object.keys(GAMES).length;
    const indexCounts = {
      words: `${allWords.filter(w => w.discovered).length}/${allWords.length}`,
      duos: String(allDuos.length + allHybridDuos.length),
      games: String(gameCount)
    };
    return {
      left: html`${heading(t("FUF.Tab.grimoire"))}<div class="fuf-list is-index" role="tablist" aria-orientation="vertical" aria-label="${t("FUF.Tab.grimoire")}" data-roving>${Object.entries(
        SECTIONS
      ).map(
        ([id, icon]) =>
          html`<button type="button" role="tab" class="fuf-row${id === section ? " is-on" : ""}" aria-selected="${String(id === section)}" data-action="section" data-section="${id}"><i class="${icon}" inert></i><span class="fuf-row-text"><span class="fuf-row-name">${t(`FUF.Grimoire.${id}`)}</span></span>${
            indexCounts[id] ? html`<span class="fuf-index-count">${indexCounts[id]}</span>` : ""
          }</button>`
      )}</div>`,
      center: html`<article class="fuf-page">${pages[section](app, { allWords, allDuos, allHybridDuos, gameCount, actor })}</article>`
    };
  },

  onChange: (el, app) => {
    if (el.dataset.field === "practice") return app.set({ practice: el.value });
    if (el.dataset.field === "wordQuery") app.state.wordQuery = el.value;
    if (el.dataset.field === "duoQuery") app.state.duoQuery = el.value;
  },

  actions: {
    section: (target, app) => app.set({ section: target.dataset.section }),
    pickPantheon: (target, app) => app.set({ pantheon: target.dataset.pantheon, wordQuery: readSearch(target, app.state.wordQuery) }),
    pickWordFilter: (target, app) => app.set({ wordFilter: target.dataset.filter, wordQuery: readSearch(target, app.state.wordQuery) }),
    pickDuoMode: (target, app) => app.set({ duoMode: target.dataset.mode, duoQuery: readSearch(target, app.state.duoQuery) }),
    pickDuoElement: (target, app) => app.set({ duoElement: target.dataset.element, duoQuery: readSearch(target, app.state.duoQuery) }),
    runHybridDuo: async (target, app) => {
      await rules.runHybridDuoMacro(target.dataset.id, { actor: app.actor });
    },
    reveal: async (target, app) => {
      app.state.wordQuery = readSearch(target, app.state.wordQuery);
      await rules.revealWord(target.dataset.id);
      return app.render();
    },
    practice: async (target, app) => {
      const core = sample(["fire", "ice", "bolt", "dark"][Math.floor(Math.random() * 4)]);
      const result = await app.once(() => app.play({ game: target.dataset.game, core, level: Number(app.state.practice ?? 1), title: "", training: true }));
      await (result ? app.showResult({ training: true, score: result.score, grade: gradeOf(result.score), note: "" }) : app.render());
    }
  }
};
