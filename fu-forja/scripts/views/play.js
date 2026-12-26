import { ELEMENTS, MAX_CRAFT_FABULA, SETTINGS } from "../constants.js";
import { html, raw, t } from "../util.js";
import { setting } from "../settings.js";
import { button, confirm, gem } from "../ui.js";
import { challengeBadge } from "./parts.js";
import { palette } from "../theme.js";
import { GAMES } from "../games/index.js";
import * as sound from "../games/sound.js";
import * as rules from "../rules/index.js";
import * as live from "../live.js";

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.pfuAnim === "off";
const ATTRIBUTES = { dex: "FU.AttributeDexAbbr", ins: "FU.AttributeInsAbbr", mig: "FU.AttributeMigAbbr", wlp: "FU.AttributeWlpAbbr" };

export class Play {
  #game = null;
  // só existe com transmissão
  #session = null;
  #abort = new AbortController();
  #leaving = false;
  #controls = "";

  constructor({ app, actor, game, core, title, level = 0, fabulaSpent = 0, plan = null, training = false }) {
    Object.assign(this, { app, actor, id: game, Game: GAMES[game], core, title, level, plan, training });
    this.fabula = training ? MAX_CRAFT_FABULA : rules.fabulaOf(actor);
    this.fabulaSpent = Math.max(0, Math.min(MAX_CRAFT_FABULA, Math.floor(Number(fabulaSpent) || 0)));
  }

  get fabulaLeft() {
    return Math.min(this.fabula, Math.max(0, MAX_CRAFT_FABULA - this.fabulaSpent));
  }

  html() {
    const { Game, id, core } = this;
    const stats = rules.statsOf(this.actor);
    const die = stats[Game.attribute];
    const attrLabel = t(ATTRIBUTES[Game.attribute]);
    const relief = this.plan?.relief ?? (die >= 12 ? 2 : die >= 10 ? 1 : 0);
    const perks = [];
    if (relief > 0) perks.push(t("FUF.Play.attrRelief", { n: relief }));
    if (!setting(SETTINGS.ACCESSIBLE) && die >= 12) perks.push(t("FUF.Play.attrShield"));
    const dieTip = perks.length
      ? t("FUF.Play.attributeMaster", { attr: attrLabel, die, perks: perks.join(" · ") })
      : t("FUF.Play.attributeHint", { attr: attrLabel, die });
    const left = this.fabulaLeft;
    return html`<div class="fuf-play">
      <header class="fuf-play-head">${gem(core, { size: 38 })}
        <div><h2>${t(`FUF.Game.${id}.name`)}${
          this.training ? html` <small>${t("FUF.Play.training")}</small>` : ""
        }</h2><p>${t(`FUF.Game.${id}.how`)}</p></div>
        ${challengeBadge(this.level)}
        <span class="fuf-play-die${die >= 10 ? " is-master" : ""}" data-tooltip="${dieTip}">${attrLabel} d${die}${
          die >= 12 ? html` <i class="fa-solid fa-shield-halved" inert></i>` : ""
        }</span>
        ${button("leavePlay", "fa-solid fa-door-open", t("FUF.Play.leave"), {}, { kind: "quiet" })}
      </header>
      <div class="fuf-room"><div class="fuf-stage" role="application" aria-label="${t(`FUF.Game.${id}.name`)}. ${t(`FUF.Game.${id}.keys`)}"></div></div>
      <div class="fuf-hud">
        <div class="fuf-meter" role="progressbar" aria-label="${t("FUF.Play.progress")}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div>
        <output class="fuf-hud-label" aria-live="polite"></output>
        <span class="fuf-hud-score"></span>
        <span class="fuf-hud-shields" hidden><i class="fa-solid fa-shield-halved" inert></i><b></b></span>
        <span class="fuf-hud-time" hidden><i class="fa-regular fa-clock" inert></i><b></b></span>
      </div>
      <footer class="fuf-play-foot">
        <p class="fuf-play-keys">${t(`FUF.Game.${id}.keys`)}</p>
        <div class="fuf-play-controls"></div>
        <ul class="fuf-helpers" aria-live="polite"></ul>
        <button type="button" class="fuf-btn fuf-fabula" data-action="fabula" data-tooltip="${t("FUF.Play.fabulaHint", { max: MAX_CRAFT_FABULA })}"${left < 1 ? raw(" disabled") : ""}><i class="fa-solid fa-star" inert></i><span>${t("FUF.Play.fabula")}</span><b>${left}/${MAX_CRAFT_FABULA}</b><kbd>F</kbd></button>
      </footer>
    </div>`;
  }

  async start(host) {
    this.host = host;
    this.root = host.closest(".fuf-play");
    const { signal } = this.#abort;
    // antes do jogo, pro F e a pausa terem prioridade
    window.addEventListener(
      "keydown",
      event => {
        // no diálogo de saída Espaço e Enter são dos botões
        if (this.#leaving) return void (["Escape", "Tab"].includes(event.code) || event.stopImmediatePropagation());
        if (
          event.code !== "KeyF" ||
          event.ctrlKey ||
          event.altKey ||
          event.metaKey ||
          event.target.closest?.("input, textarea, [contenteditable]")
        )
          return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!event.repeat) this.app.guard(() => this.#spendFabula());
      },
      { capture: true, signal }
    );
    if (!this.training)
      this.#session = live.begin({
        actor: this.actor,
        core: this.core,
        game: this.id,
        title: this.title,
        onHelp: helper => this.#cheer(helper)
      });
    this.#game = new this.Game({
      core: this.core,
      element: ELEMENTS[this.core.element],
      stats: rules.statsOf(this.actor),
      level: this.level,
      fabulaSpent: this.fabulaSpent,
      palette: palette(),
      accessible: setting(SETTINGS.ACCESSIBLE),
      reducedMotion: reducedMotion(),
      sound: setting(SETTINGS.SOUND) ? sound : null,
      onState: state => this.#update(state)
    });
    let result;
    try {
      result = await this.#game.mount(host);
    } catch (error) {
      this.#game.cancel();
      live.end(null);
      throw error;
    } finally {
      this.#abort.abort();
    }
    const helpers = this.#session?.helpers ?? [];
    if (result) return { ...result, helpers };
    // sair no meio conta como falha
    if (this.#leaving === "forfeit") return { score: 0, game: this.id, fabula: this.#game.fabula, helpers: [], abandoned: true };
    live.end(null);
    return null;
  }

  actions = {
    leavePlay: () => this.leave(),
    fabula: () => this.#spendFabula()
  };

  // true se a partida acabou
  async leave() {
    const game = this.#game;
    if (!game || game.phase === "done" || this.#leaving) return !game || game.phase === "done";
    const phase = game.phase;
    const free = this.training || game.time < 1;
    game.phase = "paused";
    this.#leaving = "asking";
    const sure = await confirm(t("FUF.Play.leaveTitle"), html`<p>${t(free ? "FUF.Play.leaveFree" : "FUF.Play.leaveForfeit")}</p>`, {
      yes: t("FUF.Play.leaveYes"),
      no: t("FUF.Play.leaveNo"),
      danger: !free
    });
    if (!sure) {
      this.#leaving = false;
      if (game.phase === "paused") game.phase = phase;
      game.canvas?.focus({ preventScroll: true });
      return false;
    }
    this.#leaving = free ? "free" : "forfeit";
    game.cancel();
    return true;
  }

  recolor(colors) {
    if (this.#game) this.#game.palette = colors;
  }

  #spending = false;
  async #spendFabula() {
    const game = this.#game;
    if (this.#spending || !game || !["play", "count"].includes(game.phase)) return;
    if (this.fabulaSpent >= MAX_CRAFT_FABULA)
      return void ui.notifications.warn(t("FUF.Play.fabulaLimit", { max: MAX_CRAFT_FABULA }));
    if (this.fabula < 1) return void ui.notifications.warn(t("FUF.Play.noFabula", { name: this.actor.name }));
    this.#spending = true;
    try {
      if (!this.training && !(await rules.spendFabula(this.actor))) return;
      if (!game.useFabula()) return;
      this.fabula--;
      this.fabulaSpent++;
      const counter = this.root.querySelector(".fuf-fabula");
      const left = this.fabulaLeft;
      counter.querySelector("b").textContent = `${left}/${MAX_CRAFT_FABULA}`;
      counter.disabled = left < 1;
      game.canvas?.focus({ preventScroll: true });
    } finally {
      this.#spending = false;
    }
  }

  #cheer({ name, strength, user }) {
    const row = document.createElement("li");
    row.innerHTML = String(
      strength
        ? html`<i class="fa-solid fa-heart" inert></i>${t("FUF.Live.helped", { name, points: strength })}`
        : html`<i class="fa-solid fa-hands-clapping" inert></i>${t("FUF.Live.cheered", { name: user })}`
    );
    const list = this.root?.querySelector(".fuf-helpers");
    list?.append(row);
    if (!strength) setTimeout(() => row.remove(), 4000);
    if (setting(SETTINGS.SOUND)) sound.play(strength ? "shield" : "good");
  }

  #update(state) {
    const { progress = 0, timeLeft, label, score, shields, slow } = state;
    const root = this.root;
    const meter = root.querySelector(".fuf-meter");
    meter.style.setProperty("--value", Math.max(0, Math.min(1, progress)));
    meter.setAttribute("aria-valuenow", Math.round(progress * 100));
    const text = (selector, value) => {
      const el = root.querySelector(selector);
      if (el.textContent !== value) el.textContent = value;
    };
    text(".fuf-hud-label", label ?? "");
    text(".fuf-hud-score", Number.isFinite(score) ? t("FUF.Play.score", { score: Math.round(score) }) : "");
    root.querySelector(".fuf-hud-shields").hidden = !shields;
    text(".fuf-hud-shields b", String(shields || ""));
    root.querySelector(".fuf-hud-time").hidden = timeLeft === undefined;
    if (timeLeft !== undefined) {
      text(".fuf-hud-time b", `${Math.max(0, Math.ceil(timeLeft))}s`);
      root.querySelector(".fuf-hud-time").classList.toggle("is-low", timeLeft <= 4);
    }
    root.classList.toggle("is-slow", slow > 0);
    this.#drawControls();
    this.#session?.state({ progress, timeLeft, label, phase: state.phase });
  }

  #drawControls() {
    const list = this.#game?.controls() ?? [];
    const key = JSON.stringify(list);
    if (key === this.#controls) return;
    this.#controls = key;
    const box = this.root.querySelector(".fuf-play-controls");
    // com muitos botões mostra só os ícones
    box.classList.toggle("is-many", list.length > 3);
    box.innerHTML = String(
      html`${list.map(
        c =>
          html`<button type="button" class="fuf-btn" data-control="${c.id}" aria-label="${t(c.label)}"${list.length > 3 ? html` data-tooltip` : ""}${c.hold ? html` data-hold` : ""}><i class="${c.icon}" inert></i><span>${t(c.label)}</span></button>`
      )}`
    );
    const { signal } = this.#abort;
    for (const el of box.children) {
      // na pausa também, senão volta apertado
      const press = down =>
        (this.#game.phase === "play" || (!down && this.#game.phase === "paused")) && this.#game.onControl(el.dataset.control, down);
      if (!("hold" in el.dataset)) {
        el.addEventListener("click", () => press(true), { signal });
        continue;
      }
      el.addEventListener("pointerdown", event => (el.setPointerCapture(event.pointerId), press(true)), { signal });
      for (const type of ["pointerup", "pointercancel"]) el.addEventListener(type, () => press(false), { signal });
      el.addEventListener("keydown", event => [" ", "Enter"].includes(event.key) && !event.repeat && press(true), { signal });
      el.addEventListener("keyup", event => [" ", "Enter"].includes(event.key) && press(false), { signal });
    }
  }
}
