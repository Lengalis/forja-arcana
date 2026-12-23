// Transmissão da forja pros outros jogadores. Se alguém cair o jogo de quem forja continua.
import { MODULE_ID, SOCKET_NAME, SETTINGS } from "./constants.js";
import { html, t, clamp } from "./util.js";
import { setting } from "./settings.js";
import { button, coreLine, gem, gradeName, gradeTone, portrait, searchKey } from "./ui.js";
import { bondsOf } from "./rules/index.js";

const { ApplicationV2 } = foundry.applications.api;
// 4 mensagens por segundo já bastam
const SEND_EVERY = 250;
// sem mensagem por esse tempo, considera que caiu
const SILENCE = 20000;
const POINTS_PER_BOND = 5;
const MAX_POINTS = 15;

const emit = message => game.socket.emit(SOCKET_NAME, message);

let session = null;

// strength 0 é só torcida
export function begin({ actor, core, game: id, title, onHelp }) {
  session = { id: foundry.utils.randomID(), actor, helpers: [], cheered: new Set(), onHelp, sent: 0 };
  const own = session;
  emit({
    type: "begin",
    id: own.id,
    actor: { uuid: actor.uuid, name: actor.name, img: actor.img },
    core: { ...core, source: null },
    game: id,
    title
  });
  return {
    get helpers() {
      return own.helpers;
    },
    state(state) {
      const now = performance.now();
      if (session !== own || now - own.sent < SEND_EVERY) return;
      own.sent = now;
      emit({ type: "state", id: own.id, state });
    }
  };
}

export function end(outcome) {
  if (!session) return;
  emit({
    type: "end",
    id: session.id,
    outcome: outcome && { ok: outcome.ok, grade: outcome.grade, score: outcome.score, itemName: outcome.itemName }
  });
  session = null;
}

const sameName = (a, b) => searchKey(a).trim() === searchKey(b).trim();

const bondWith = (actor, name) => bondsOf(actor).find(b => b.strength > 0 && sameName(b.name, name)) ?? null;
const pointsOf = bond => clamp(bond.strength * POINTS_PER_BOND, POINTS_PER_BOND, MAX_POINTS);

// só vale se quem mandou é dono do personagem e o laço existe mesmo
function receiveHelp({ id, actorUuid }, user) {
  if (!session || session.id !== id) return;
  if (!actorUuid) {
    if (session.cheered.has(user.id)) return;
    session.cheered.add(user.id);
    return session.onHelp({ user: user.name, strength: 0 });
  }
  const actor = fromUuidSync(actorUuid, { strict: false });
  if (!actor || actor === session.actor || !actor.testUserPermission(user, "OWNER")) return;
  if (session.helpers.some(h => h.userId === user.id || h.actorUuid === actorUuid)) return;
  const bond = bondWith(actor, session.actor.name);
  if (!bond) return;
  const strength = Math.min(pointsOf(bond), MAX_POINTS - session.helpers.reduce((sum, h) => sum + h.points, 0));
  if (strength <= 0) return;
  session.helpers.push({ userId: user.id, actorUuid, name: actor.name, strength: bond.strength, points: strength });
  session.onHelp({ name: actor.name, user: user.name, strength });
}

const shows = new Map();

class Gallery extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    classes: ["fuf-app", "fuf-gallery"],
    window: { icon: "fa-solid fa-hammer", resizable: false },
    position: { width: 340, height: "auto", left: 120, top: 80 },
    actions: { cheer: Gallery.#cheer, helpOut: Gallery.#help }
  };
  constructor(show) {
    super({ id: `${MODULE_ID}-live-${show.id}` });
    this.show = show;
  }
  get title() {
    return t("FUF.Live.title", { name: this.show.actor.name });
  }
  async _renderHTML() {
    const { show } = this;
    const helper = show.helped ? null : helperFor(show);
    return html`<div class="fuf-live">
      <div class="fuf-live-head">${portrait(show.actor.img, 44)}<div><strong>${show.title}</strong><small>${t(`FUF.Game.${show.game}.name`)}, ${coreLine(show.core)}</small></div>${gem(show.core, { size: 40 })}</div>
      ${
        show.outcome
          ? html`<p class="fuf-live-end ${show.outcome.grade ? gradeTone(show.outcome.grade) : ""}"><strong>${show.outcome.grade ? gradeName(show.outcome.grade) : t(show.outcome.ok ? "FUF.Result.done" : "FUF.Result.failed")}</strong>${
              Number.isFinite(show.outcome.score) ? html`<span class="fuf-score">${show.outcome.score}<small>/100</small></span>` : ""
            }</p>`
          : show.lost
            ? html`<p class="fuf-soft">${t("FUF.Live.left")}</p>`
            : html`<div class="fuf-meter" role="progressbar" aria-label="${t("FUF.Play.progress")}" aria-valuemin="0" aria-valuemax="100"><span></span></div><p class="fuf-live-label" aria-live="off"></p>
          <div class="fuf-live-actions">${button("cheer", "fa-solid fa-hands-clapping", t("FUF.Live.cheer"), {}, { disabled: show.cheered })}
          ${
            helper
              ? button(
                  "helpOut",
                  "fa-solid fa-heart",
                  t("FUF.Live.help", { points: pointsOf(helper.bond) }),
                  {},
                  { kind: "primary", tooltip: t("FUF.Live.helpHint", { name: helper.actor.name, target: show.actor.name }) }
                )
              : show.helped
                ? html`<p class="fuf-soft">${t("FUF.Live.sent")}</p>`
                : ""
          }</div>`
      }</div>`;
  }
  _replaceHTML(result, content) {
    content.innerHTML = String(result);
    this.update();
  }
  // atualiza só a barra, sem redesenhar os botões
  update() {
    const meter = this.element?.querySelector(".fuf-meter");
    if (!meter) return;
    const { progress = 0, label = "", timeLeft } = this.show.state;
    meter.style.setProperty("--value", clamp(progress, 0, 1));
    meter.setAttribute("aria-valuenow", Math.round(progress * 100));
    this.element.querySelector(".fuf-live-label").textContent = [label, Number.isFinite(timeLeft) ? `${Math.ceil(timeLeft)}s` : ""]
      .filter(Boolean)
      .join("  ");
  }
  static #cheer() {
    this.show.cheered = true;
    emit({ type: "help", id: this.show.id, actorUuid: null });
    this.render();
  }
  static #help() {
    const helper = helperFor(this.show);
    if (!helper) return;
    this.show.helped = true;
    emit({ type: "help", id: this.show.id, actorUuid: helper.actor.uuid });
    this.render();
  }
  _onClose(options) {
    super._onClose(options);
    this.show.app = null;
  }
}

function helperFor(show) {
  const mine = [game.user.character, ...game.actors.filter(a => a.type === "character" && a.testUserPermission(game.user, "OWNER"))];
  for (const actor of new Set(mine)) {
    if (!actor || actor.uuid === show.actor.uuid) continue;
    const bond = bondWith(actor, show.actor.name);
    if (bond) return { actor, bond };
  }
  return null;
}

function toast(show) {
  const box = document.createElement("aside");
  box.className = "fuf-ui fuf-toast";
  box.setAttribute("role", "status");
  box.innerHTML = String(
    html`${gem(show.core, { size: 34 })}<p>${t("FUF.Live.notice", { name: show.actor.name })}</p>${button("watch", "fa-solid fa-eye", t("FUF.Live.watch"))}<button type="button" class="fuf-icon" data-close aria-label="${t("FUF.Close")}"><i class="fa-solid fa-xmark" inert></i></button>`
  );
  box.addEventListener("click", event => {
    if (event.target.closest("[data-action]")) watch(show);
    if (event.target.closest("button")) box.remove();
  });
  document.querySelectorAll(".fuf-toast").forEach(old => old.remove());
  document.body.append(box);
  show.toast = box;
  setTimeout(() => box.remove(), 9000);
}

function watch(show) {
  show.app ??= new Gallery(show);
  show.app.render({ force: true });
}

function drop(show, outcome = null) {
  clearTimeout(show.timer);
  shows.delete(show.id);
  show.toast?.remove();
  Object.assign(show, { outcome, lost: !outcome });
  if (show.app?.rendered) show.app.render();
}

const keepAlive = show => {
  clearTimeout(show.timer);
  show.timer = setTimeout(() => drop(show), SILENCE);
};

const handlers = {
  begin({ id, actor, core, game: gameId, title }, user) {
    if (!setting(SETTINGS.SPECTATE)) return;
    for (const old of shows.values()) if (old.userId === user.id) drop(old);
    const show = { id, userId: user.id, actor, core, game: gameId, title, state: {} };
    shows.set(id, show);
    keepAlive(show);
    toast(show);
  },
  state({ id, state }, user) {
    const show = shows.get(id);
    if (show?.userId !== user.id) return;
    show.state = state;
    keepAlive(show);
    if (show.app?.rendered) show.app.update();
  },
  end({ id, outcome }, user) {
    const show = shows.get(id);
    if (show?.userId === user.id) drop(show, outcome);
  },
  help: (message, user) => receiveHelp(message, user)
};

// tipos de mensagem de outras partes do módulo
export const onMessage = (type, handler) => (handlers[type] = handler);
export const send = emit;

export function initLive() {
  // confiar no sender que o servidor manda, não no conteúdo
  game.socket.on(SOCKET_NAME, (message, sender) => {
    const user = game.users.get(sender);
    if (user && user !== game.user) handlers[message?.type]?.(message, user);
  });
  Hooks.on("userConnected", (user, connected) => {
    if (!connected) for (const show of shows.values()) if (show.userId === user.id) drop(show);
  });
}
