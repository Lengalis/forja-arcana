import { MODULE_ID, SETTINGS, FLAGS } from "./constants.js";
import { html, t, escapeHTML, ForgeError } from "./util.js";
import { mayForge, setSetting } from "./settings.js";
import { searchKey, portrait } from "./ui.js";
import { onTheme } from "./theme.js";
import * as rules from "./rules/index.js";
import { currency, openAutomation, zenitOf } from "./views/parts.js";
import { Play } from "./views/play.js";
import { renderResult, resultActions } from "./views/result.js";
import { openCoreMaker } from "./views/extract.js";
import enchant from "./views/enchant.js";
import craft from "./views/craft.js";
import fuse from "./views/fuse.js";
import temper from "./views/temper.js";
import compose from "./views/compose.js";
import grimoire from "./views/grimoire.js";

const { ApplicationV2 } = foundry.applications.api;
const VIEWS = new Map([enchant, craft, fuse, temper, compose, grimoire].map(v => [v.id, v]));
const MEMORY = `${MODULE_ID}.window`;
const DEFAULT_SIZE = { width: 1120, height: 740 };
const FORGERS = ["character", "npc"];

const remembered = () => {
  try {
    return JSON.parse(localStorage.getItem(MEMORY)) ?? {};
  } catch {
    return {};
  }
};
const remember = changes => localStorage.setItem(MEMORY, JSON.stringify({ ...remembered(), ...changes }));

// acha de novo o elemento que tinha foco, pelos data-*
function focusSelector(el) {
  const attrs = [...el.attributes].filter(a => a.name.startsWith("data-") && !a.name.startsWith("data-tooltip"));
  return attrs.length ? el.localName + attrs.map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join("") : null;
}
// scrollIntoView rolaria a coluna inteira; cobre todas as 4 direções
function reveal(list, item) {
  const [box, row] = [list.getBoundingClientRect(), item.getBoundingClientRect()];
  if (row.bottom > box.bottom) list.scrollTop += row.bottom - box.bottom;
  else if (row.top < box.top) list.scrollTop -= box.top - row.top;
  if (row.right > box.right) list.scrollLeft += row.right - box.right;
  else if (row.left < box.left) list.scrollLeft -= box.left - row.left;
}
const isText = el => el.matches("textarea, input:is([type=text], [type=search], [type=number])");

export class Forge extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: MODULE_ID,
    classes: ["fuf-app", "fuf-forge"],
    window: { icon: "fa-solid fa-hammer", resizable: true },
    position: DEFAULT_SIZE,
    actions: {}
  };

  view = VIEWS.has(remembered().tab) ? remembered().tab : "enchant";
  #states = {};
  #actorUuid = remembered().actor ?? null;
  #play = null;
  #result = null;
  #popover = null;
  #busy = false;
  #stale = false;
  #hooks = [];

  get title() {
    return t("FUF.Title");
  }
  get state() {
    return (this.#states[this.view] ??= {});
  }
  get playing() {
    return !!this.#play;
  }

  get actor() {
    const chosen = this.#actorUuid ? fromUuidSync(this.#actorUuid, { strict: false }) : null;
    if (chosen && this.#canForge(chosen)) return chosen;
    return this.#defaultActor();
  }
  #canForge(actor) {
    return FORGERS.includes(actor?.type) && actor.isOwner;
  }
  #defaultActor() {
    const token = canvas?.tokens?.controlled?.map(tk => tk.actor).find(a => this.#canForge(a));
    if (game.user.isGM && token) return token;
    if (this.#canForge(game.user.character)) return game.user.character;
    const mine = game.actors.filter(a => this.#canForge(a) && a.type === "character");
    return mine[0] ?? (game.user.isGM ? game.actors.find(a => a.type === "npc") : null) ?? null;
  }
  useActor(actor) {
    if (actor.uuid === this.#actorUuid) return;
    this.#actorUuid = actor.uuid;
    this.#states = {};
    this.#result = null;
    remember({ actor: actor.uuid });
  }

  go(view, state = {}) {
    if (!VIEWS.has(view) || this.#play) return;
    this.view = view;
    this.#result = null;
    Object.assign(this.state, state);
    remember({ tab: view });
    return this.render({ force: true, top: true });
  }
  set(state) {
    Object.assign(this.state, state);
    return this.render();
  }
  focusOn({ actor, item, core, slot, tab } = {}) {
    const owner = actor ?? item?.actor ?? core?.actor;
    if (owner && this.#canForge(owner)) this.useActor(owner);
    else if (game.user.isGM && !this.#play) {
      const token = canvas?.tokens?.controlled?.[0]?.actor;
      if (this.#canForge(token)) this.useActor(token);
    }
    const state = { ...(item ? { item: item.id, slot: slot ?? null } : {}), ...(core ? { core: core.id } : {}) };
    return this.go(tab ?? (item || core ? "enchant" : this.view), state);
  }

  // diálogo aberto antes do jogo pode responder no meio dele, e redesenhar apagaria o canvas
  async render(options, _options) {
    if (!this.#play?.host) return super.render(options, _options);
    this.#stale = true;
    return this;
  }

  async _renderHTML() {
    if (this.#play) return this.#play.html();
    const actor = this.actor;
    const view = VIEWS.get(this.view);
    let regions;
    if (this.#result) regions = renderResult(this.#result, this);
    // mestre fechou a forja com a janela aberta
    else if (!mayForge())
      regions = {
        main: html`<div class="fuf-empty"><i class="fa-solid fa-lock" inert></i><strong>${t("FUF.Error.closed")}</strong></div>`
      };
    else if (!actor)
      regions = {
        main: html`<div class="fuf-empty"><i class="fa-solid fa-user-slash" inert></i><strong>${t("FUF.Empty.actor.title")}</strong><p>${t(game.user.isGM ? "FUF.Empty.actor.gm" : "FUF.Empty.actor.player")}</p></div>`
      };
    else {
      try {
        regions = await view.render(this, actor);
      } catch (error) {
        console.error(`${MODULE_ID} | falha na tela ${this.view}`, error);
        regions = {
          main: html`<div class="fuf-empty"><i class="fa-solid fa-triangle-exclamation" inert></i><strong>${t("FUF.Error.view")}</strong></div>`
        };
      }
    }
    const { left, center, right, main, bar } = regions;
    return html`<header class="fuf-top">
        <nav class="fuf-tabs" role="tablist" aria-label="${t("FUF.Title")}" data-roving>${[...VIEWS.values()].map(
          v =>
            html`<button type="button" role="tab" class="${v === view ? "is-on" : ""}" aria-selected="${String(v === view)}" data-action="view" data-tab="${v.id}"><i class="${v.icon}" inert></i><span>${t(`FUF.Tab.${v.id}`)}</span></button>`
        )}</nav>
        ${actor ? this.#forger(actor) : ""}
      </header>
      <div class="fuf-body view-${this.#result ? "result" : this.view}">${
        main
          ? html`<main class="fuf-main" data-scroll="main">${main}</main>`
          : html`
        ${left ? html`<aside class="fuf-side is-left">${left}</aside>` : ""}
        <main class="fuf-center" data-scroll="center">${center}</main>
        ${right ? html`<aside class="fuf-side is-right" data-scroll="right">${right}</aside>` : ""}`
      }</div>
      ${bar ? html`<footer class="fuf-bar">${bar}</footer>` : ""}`;
  }

  #forger(actor) {
    const fabula = rules.fabulaOf(actor);
    return html`<button type="button" class="fuf-forger" data-action="chooseActor" aria-haspopup="listbox" aria-label="${t("FUF.Forger.choose", { name: actor.name })}">
      <span class="fuf-forger-text"><strong>${actor.name}</strong><small>${
        actor.type === "character"
          ? html`<span class="fuf-forger-metric is-zenit" data-tooltip="${currency()}"><i class="fa-solid fa-coins" inert></i>${zenitOf(actor)}</span>`
          : ""
      }<span class="fuf-forger-metric is-fabula" data-tooltip="${t("FU.FabulaPoints")}"><i class="fa-solid fa-star" inert></i>${fabula}</span></small></span>
      <span class="fuf-forger-avatar">${portrait(actor.img, 34)}</span><i class="fa-solid fa-chevron-down" inert></i></button>`;
  }

  _replaceHTML(result, content, options) {
    const active = document.activeElement;
    const focus = content.contains(active) ? focusSelector(active) : null;
    // evita caixa de :focus-visible em cliques com mouse após recriar o DOM
    const hadFocusVisible = active?.matches?.(":focus-visible") ?? false;
    const selection = focus && isText(active) && active.type !== "number" ? [active.selectionStart, active.selectionEnd] : null;
    const scroll = options.top
      ? new Map()
      : new Map([...content.querySelectorAll("[data-scroll]")].map(el => [el.dataset.scroll, el.scrollTop]));
    const seat = content.querySelector(".fuf-disc")?.dataset.seat;
    this.#closePopover();
    content.innerHTML = String(result);
    content.querySelector(".fuf-disc")?.classList.toggle("is-still", content.querySelector(".fuf-disc").dataset.seat === seat);
    for (const el of content.querySelectorAll("[data-scroll]")) el.scrollTop = scroll.get(el.dataset.scroll) ?? 0;
    // roving tabindex (ignora itens ocultos pelo filtro de busca)
    for (const list of content.querySelectorAll("[data-roving]")) {
      const items = [...list.querySelectorAll("button:not(:disabled):not([hidden])")].filter(b => !b.closest("[hidden]"));
      const current = items.find(b => b.matches(".is-on")) ?? items[0];
      for (const item of items) item.tabIndex = item === current ? 0 : -1;
      if (current && (options.top || !scroll.has(list.dataset.scroll))) reveal(list, current);
    }
    const target = focus && content.querySelector(focus);
    if (target) {
      target.focus({ preventScroll: true });
      if (!hadFocusVisible && !isText(target)) {
        target.classList.add("is-silent-focus");
        target.addEventListener("blur", () => target.classList.remove("is-silent-focus"), { once: true });
      }
      if (selection) target.setSelectionRange(...selection);
    }
  }

  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    const root = this.element;
    // classe temporária, senão a animação recomeça a cada troca de tema
    root.classList.add("is-opening");
    setTimeout(() => root.classList.remove("is-opening"), 400);
    root.addEventListener("change", event => this.#onChange(event));
    root.addEventListener("input", event => event.target.matches("[data-search-box]") && this.#filter(event.target));
    root.addEventListener("keydown", event => this.#onKey(event));
    root.addEventListener("dragstart", event => {
      const id = event.target.closest?.("[data-drag-core]")?.dataset.dragCore;
      const item = id && this.actor?.items.get(id);
      if (!item) return;
      event.dataTransfer.setData("text/plain", JSON.stringify(item.toDragData()));
      root.classList.add("is-dragging");
    });
    root.addEventListener("dragend", () => root.classList.remove("is-dragging"));
    root.addEventListener("dragover", event => event.preventDefault());
    root.addEventListener("drop", event => this.#onDrop(event));
    root.addEventListener(
      "pointerdown",
      event => {
        if (this.#popover && !event.target.closest(".fuf-popover")) this.#closePopover();
      },
      true
    );
    const refresh = doc => {
      const actor = this.actor;
      if (doc === actor || doc?.parent === actor || doc?.parent?.parent === actor) this.refresh();
    };
    const listen = (name, fn) => this.#hooks.push([name, Hooks.on(name, fn)]);
    for (const name of [
      "updateActor",
      "createItem",
      "updateItem",
      "deleteItem",
      "createActiveEffect",
      "updateActiveEffect",
      "deleteActiveEffect"
    ])
      listen(name, refresh);
    listen("controlToken", (token, on) => {
      if (on && game.user.isGM && !this.#play && !this.#result && this.#canForge(token.actor)) {
        this.useActor(token.actor);
        this.refresh();
      }
    });
    this.#hooks.push([null, onTheme(colors => this.#play?.recolor(colors))]);
  }

  // durante o jogo só marca, redesenha depois
  refresh = foundry.utils.debounce(() => {
    if (this.#play || this.#busy) this.#stale = true;
    else if (this.rendered) this.render();
  }, 60);

  _onPosition(position) {
    super._onPosition(position);
    if (!this.minimized && this.rendered)
      remember({ position: { left: position.left, top: position.top, width: position.width, height: position.height } });
  }

  _onClickAction(event, target) {
    if (event.type === "contextmenu" || target.disabled) return;
    const { action } = target.dataset;
    const handler =
      this.#play?.actions[action] ?? (this.#result ? resultActions[action] : VIEWS.get(this.view).actions[action]) ?? this.#common[action];
    if (handler) this.guard(() => handler.call(this, target, this));
  }

  #common = {
    // não usar "tab" aqui, o ApplicationV2 captura essa action
    view: target => this.go(target.dataset.tab),
    chooseActor: target => this.#pickActor(target),
    makeCore: async () => {
      const item = await openCoreMaker(this.actor);
      if (item) this.set({ core: item.id });
    },
    openItem: target =>
      (target.dataset.uuid ? fromUuidSync(target.dataset.uuid) : this.actor.items.get(target.dataset.id))?.sheet.render(true),
    openRune: target => rules.openRune(target.dataset.uuid),
    openSheet: () => this.actor.sheet.render(true),
    openAutomation: () => openAutomation()
  };

  async guard(run) {
    try {
      await run();
    } catch (error) {
      if (!(error instanceof ForgeError)) console.error(`${MODULE_ID} |`, error);
      ui.notifications.error(escapeHTML(error instanceof ForgeError ? error.text : error.message || t("FUF.Error.unknown")));
    }
  }
  async once(run) {
    if (this.#busy) return;
    this.#busy = true;
    this.element?.classList.add("is-busy");
    try {
      return await run();
    } finally {
      this.#busy = false;
      this.element?.classList.remove("is-busy");
      if (this.#stale && !this.#play) {
        this.#stale = false;
        this.refresh();
      }
    }
  }

  #onChange(event) {
    const el = event.target;
    if (this.#play || el.closest(".fuf-popover")) return;
    this.guard(async () => {
      if (el.dataset.field === "gameChoice") {
        this.state.challengePick = null;
        return setSetting(SETTINGS.GAME_CHOICE, el.value);
      }
      if (el.dataset.field === "challengePick") return this.set({ challengePick: el.value === "" ? null : Number(el.value) });
      await VIEWS.get(this.view).onChange?.(el, this);
    });
  }

  #onKey(event) {
    if (["Tab", "ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(event.key)) {
      for (const el of this.element.querySelectorAll(".is-silent-focus")) el.classList.remove("is-silent-focus");
    }
    if (event.key === "Escape" && this.#popover) {
      event.preventDefault();
      event.stopPropagation();
      return this.#closePopover(true);
    }
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      return this.element.querySelector(".fuf-bar .is-primary:not(:disabled), .fuf-bar .is-danger:not(:disabled)")?.click();
    }
    const list = event.target.closest?.("[data-roving]");
    if (!list || !event.target.matches("button") || event.ctrlKey || event.altKey) return;
    const items = [...list.querySelectorAll("button:not(:disabled):not([hidden])")].filter(b => !b.closest("[hidden]"));
    if (!items.length) return;
    const at = items.indexOf(event.target);
    const columns =
      list.dataset.roving === "grid" ? Math.max(1, items.filter(b => b.offsetTop === items[0].offsetTop).length) : 1;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }[event.key];
    const next =
      event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : step ? Math.min(items.length - 1, Math.max(0, at + step)) : null;
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    if (at >= 0) items[at].tabIndex = -1;
    items[next].tabIndex = 0;
    items[next].focus();
    reveal(list, items[next]);
    // na fusão e busca manual a seta só move o foco
    if (!("manual" in list.dataset)) items[next].click();
  }

  async #onDrop(event) {
    this.element.classList.remove("is-dragging");
    let dropped;
    try {
      dropped = JSON.parse(event.dataTransfer.getData("text/plain"));
    } catch {
      return;
    }
    if (!dropped?.uuid || this.#play) return;
    event.preventDefault();
    this.guard(async () => {
      const doc = await fromUuid(dropped.uuid);
      if (doc?.documentName === "Actor" && this.#canForge(doc)) {
        this.useActor(doc);
        return this.go(this.view);
      }
      if (doc?.documentName !== "Item") return;
      this.#result = null;
      const view = VIEWS.get(this.view);
      if (view.onDrop && (await view.onDrop(doc, event, this)) !== false) return;
      if (doc.actor && this.#canForge(doc.actor)) this.useActor(doc.actor);
      if (doc.actor !== this.actor) throw new ForgeError("FUF.Error.notYours", { name: doc.name });
      if (rules.readCore(doc)) return this.set({ core: doc.id });
      if (rules.isForgeable(doc)) return this.set({ item: doc.id, slot: null });
      throw new ForgeError("FUF.Error.notForgeable", { name: doc.name });
    });
  }

  popover(anchor, { label, groups, pick, search = false }) {
    if (this.#popover?.anchor === anchor) return this.#closePopover(true);
    this.#closePopover();
    const box = document.createElement("div");
    box.className = "fuf-popover";
    box.innerHTML = String(html`${
      search ? html`<input type="search" data-search-box placeholder="${t("FUF.Search")}" aria-label="${t("FUF.Search")}">` : ""
    }
      <div class="fuf-list" role="listbox" aria-label="${label}">${groups
        .filter(g => g.items.length)
        .map(
          g =>
            html`<div role="group" aria-label="${g.label ?? label}">${g.label ? html`<h4>${g.label}</h4>` : ""}${g.items.map(
              i => html`
        <button type="button" role="option" class="fuf-row${i.on ? " is-on" : ""}" aria-selected="${String(!!i.on)}" data-pick="${i.id}" data-search="${searchKey(i.name, i.sub)}">${
          i.img ? portrait(i.img, 30) : i.icon ? html`<i class="${i.icon}" inert></i>` : ""
        }<span class="fuf-row-text"><span class="fuf-row-name">${i.name}</span>${i.sub ? html`<small>${i.sub}</small>` : ""}</span></button>`
            )}</div>`
        )}</div>`);
    const content = this.element.querySelector(".window-content");
    content.append(box);
    const outer = content.getBoundingClientRect();
    const near = anchor.getBoundingClientRect();
    const scale = outer.width / content.offsetWidth;
    const below = (outer.bottom - near.bottom) / scale;
    const above = (near.top - outer.top) / scale;
    const up = below < Math.min(box.offsetHeight, 260) && above > below;
    box.style.maxHeight = `${Math.max(140, (up ? above : below) - 14)}px`;
    box.style.left = `${Math.max(8, Math.min((near.right - outer.left) / scale - box.offsetWidth, content.offsetWidth - box.offsetWidth - 8))}px`;
    box.style[up ? "bottom" : "top"] = `${(up ? outer.bottom - near.top : near.bottom - outer.top) / scale + 4}px`;
    box.addEventListener("click", event => {
      const id = event.target.closest("[data-pick]")?.dataset.pick;
      if (!id) return;
      this.#closePopover(true);
      this.guard(() => pick(id));
    });
    box.addEventListener("keydown", event => {
      const rows = [...box.querySelectorAll("[data-pick]:not([hidden])")];
      const at = rows.indexOf(document.activeElement);
      if (event.key === "Tab") return this.#closePopover(true);
      if (event.key === "Enter" && at < 0) rows[0]?.click();
      else if (event.key === "ArrowDown") (rows[at + 1] ?? rows[0])?.focus();
      else if (event.key === "ArrowUp") (rows[at - 1] ?? box.querySelector("input") ?? rows.at(-1))?.focus();
      else return;
      event.preventDefault();
      event.stopPropagation();
    });
    anchor.setAttribute("aria-expanded", "true");
    this.#popover = { box, anchor };
    (box.querySelector("input") ?? box.querySelector(".is-on") ?? box.querySelector("[data-pick]"))?.focus();
  }
  #closePopover(refocus = false) {
    if (!this.#popover) return;
    const { box, anchor } = this.#popover;
    this.#popover = null;
    box.remove();
    anchor.removeAttribute("aria-expanded");
    if (refocus && anchor.isConnected) anchor.focus();
  }
  #filter(input) {
    const words = searchKey(input.value).split(/\s+/).filter(Boolean);
    const scope = input.closest("[data-search-scope], .fuf-popover");
    for (const el of scope.querySelectorAll("[data-search]")) el.hidden = !words.every(w => el.dataset.search.includes(w));
    for (const group of scope.querySelectorAll('[role="group"]')) group.hidden = !group.querySelector("[data-search]:not([hidden])");
  }

  #pickActor(anchor) {
    const current = this.actor;
    const row = a => ({ id: a.uuid, name: a.name, img: a.img, on: a === current });
    const onScene = (canvas?.scene?.tokens.contents ?? []).map(tk => tk.actor).filter(a => this.#canForge(a));
    const scene = [...new Set(onScene)];
    const others = game.actors.filter(a => this.#canForge(a) && !scene.includes(a)).sort((a, b) => a.name.localeCompare(b.name));
    this.popover(anchor, {
      label: t("FUF.Forger.title"),
      search: scene.length + others.length > 8,
      groups: [
        { label: t("FUF.Forger.scene"), items: game.user.isGM ? scene.map(row) : [] },
        {
          label: t("FUF.Forger.characters"),
          items: (game.user.isGM ? others : [...scene, ...others]).filter(a => a.type === "character").map(row)
        },
        { label: t("FUF.Forger.npcs"), items: (game.user.isGM ? others : [...scene, ...others]).filter(a => a.type === "npc").map(row) }
      ],
      pick: uuid => {
        this.useActor(fromUuidSync(uuid));
        return this.go(this.view);
      }
    });
  }

  async play(options) {
    if (this.#play) return null;
    this.#play = new Play({ app: this, actor: this.actor, ...options });
    try {
      await this.render({ force: true });
      return await this.#play.start(this.element.querySelector(".fuf-stage"));
    } catch (error) {
      this.#play = null;
      await this.render();
      throw error;
    } finally {
      this.#play = null;
    }
  }

  // se a janela foi fechada no meio não reabre, o resultado já foi pro chat
  async showResult(result) {
    if (!this.rendered) return;
    this.#result = result;
    await this.render({ force: true, top: true });
    // foco no título: a tecla do jogo ainda pode estar apertada
    this.element.querySelector(".fuf-result h2")?.focus({ preventScroll: true });
  }
  clearResult() {
    this.#result = null;
    return this.render({ top: true });
  }

  // Esc sai do jogo mas não fecha a janela
  async close(options = {}) {
    if (this.#play) {
      if (!(await this.#play.leave())) return this;
      if (options.closeKey) return this;
    }
    if (options.closeKey && this.#popover) return (this.#closePopover(true), this);
    return super.close(options);
  }
  _onClose(options) {
    super._onClose(options);
    for (const [name, id] of this.#hooks) name ? Hooks.off(name, id) : id();
    this.#hooks = [];
    this.#result = null;
    this.#stale = false;
  }
}

let app = null;

export async function openForge(target = {}) {
  if (!mayForge()) return void ui.notifications.warn(t("FUF.Error.closed"));
  const first = !app;
  app ??= new Forge({ position: fit(remembered().position) });
  if (app.rendered && app.minimized) await app.maximize();
  if (app.playing) return void app.bringToFront();
  if (first || !app.rendered || Object.keys(target).length) await app.focusOn(target);
  app.bringToFront();
}
export const toggleForge = () => (app?.rendered && !app.minimized && !app.playing ? app.close() : openForge());

export const refreshForge = () => app?.refresh();

// a janela salva pode não caber mais na tela
function fit(saved) {
  const width = Math.min(saved?.width ?? DEFAULT_SIZE.width, window.innerWidth - 20);
  const height = Math.min(saved?.height ?? DEFAULT_SIZE.height, window.innerHeight - 20);
  if (!saved) return { width, height };
  return {
    width,
    height,
    left: Math.max(0, Math.min(saved.left, window.innerWidth - width)),
    top: Math.max(0, Math.min(saved.top, window.innerHeight - height))
  };
}

export const isForged = item => !!item.flags?.[MODULE_ID]?.[FLAGS.FORGE];
