// Botões e gemas nas fichas do sistema.
import { EQUIP_TYPES, MODULE_ID, SETTINGS, SYSTEM_ID } from "./constants.js";
import { html, t, escapeHTML, ForgeError } from "./util.js";
import { mayForge, setting } from "./settings.js";
import { coreLine, gem, formDialog, pips } from "./ui.js";
import { openForge, isForged } from "./app.js";
import * as rules from "./rules/index.js";
import * as live from "./live.js";
import { confirmOverload } from "./views/enchant.js";
import { openExtraction } from "./views/extract.js";
import { postHarvest } from "./chat.js";

const ROW = ".fu-table__row-container[data-uuid]";
const NAME = ".cell-item-name__name";
const DEFEAT_EVENT = "projectfu.events.defeat";
const HARVESTABLE = ["soldier", "elite", "champion"];

async function guard(run) {
  try {
    await run();
  } catch (error) {
    ui.notifications.error(escapeHTML(error.text ?? error.message));
  }
}
// senão a ficha abre a linha ou rola o ataque
function onPress(element, run) {
  element.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    guard(run);
  });
}

function headerButton(app, key, icon, label, run) {
  const header = app.element?.querySelector(".window-header");
  if (!header || header.querySelector(`[data-fuf="${key}"]`)) return;
  const el = document.createElement("button");
  el.type = "button";
  el.className = `header-control icon ${icon}`;
  Object.assign(el.dataset, { fuf: key, tooltip: label });
  el.setAttribute("aria-label", label);
  onPress(el, run);
  header.insertBefore(el, header.querySelector('[data-action="toggleControls"], [data-action="copyUuid"], [data-action="close"]'));
}

const fighting = actor => !!game.combat?.started && game.combat.combatants.some(c => c.actor === actor);

function decorateRow(row, actor) {
  const item = actor.items.get(row.dataset.uuid.split(".").at(-1));
  const name = row.querySelector(NAME);
  if (!item || !name || name.querySelector(".fuf-inline")) return;
  const core = rules.readCore(item);
  const equipment = EQUIP_TYPES.includes(item.type) && rules.isForgeable(item);
  // ataque de npc só ganha marca se tiver algo
  if (!core && (!equipment || (actor.type === "npc" && !isForged(item)))) return;
  const box = document.createElement("span");
  box.className = "fuf-ui fuf-inline";
  if (core)
    box.innerHTML = String(
      html`<button type="button" data-tooltip="${t("FUF.Sheet.useCore", { core: coreLine(core) })}" aria-label="${t("FUF.Sheet.useCore", { core: coreLine(core) })}">${gem(core, { size: 20, icon: false })}</button>`
    );
  else {
    const forge = rules.readForge(item);
    box.innerHTML = String(
      html`<button type="button" data-tooltip="${t("FUF.Sheet.forge", { name: item.name })}" aria-label="${t("FUF.Sheet.forge", { name: item.name })}">${
        forge.temper.level ? html`<b>+${forge.temper.level}</b>` : ""
      }${pips(forge, { size: 14 })}</button>${
        fighting(actor) && forge.sockets.some(Boolean) && !forge.temper.corruption
          ? html`<button type="button" class="fuf-inline-burst" data-tooltip="${t("FUF.Overload.button")}" aria-label="${t("FUF.Overload.button")}"><i class="fa-solid fa-burst" inert></i></button>`
          : ""
      }`
    );
    const burst = box.querySelector(".fuf-inline-burst");
    if (burst) onPress(burst, () => overload(actor, item));
  }
  onPress(box.querySelector("button"), () => openForge(core ? { core: item } : { item }));
  name.append(box);
}

export async function overload(actor, item) {
  const forge = rules.readForge(item);
  const filled = forge.sockets.map((socket, slot) => ({ socket, slot })).filter(s => s.socket);
  if (!filled.length) throw new ForgeError("FUF.Rules.Error.emptySlot");
  let [chosen] = filled;
  if (filled.length > 1) {
    const answer = await formDialog({
      title: t("FUF.Overload.button"),
      icon: "fa-solid fa-burst",
      ok: t("FUF.Overload.next"),
      width: 400,
      body: html`<fieldset class="fuf-choices"><legend>${t("FUF.Overload.which")}</legend>${filled.map(
        ({ socket, slot }, i) =>
          html`<label><input type="radio" name="slot" value="${slot}"${i ? "" : html` checked`}>${gem(socket.core, { size: 34 })}<span><b>${socket.core.name}</b><small>${coreLine(socket.core)}</small></span></label>`
      )}</fieldset>`
    });
    if (!answer) return;
    chosen = filled.find(s => s.slot === Number(answer.slot));
  }
  const params = { actor, item, slot: chosen.slot };
  if (await confirmOverload(params, chosen.socket)) await rules.overload(params);
}

function decorateActor(app, element) {
  const actor = app.document;
  if (!["character", "npc"].includes(actor?.type) || !actor.isOwner || actor.pack || !mayForge()) return;
  headerButton(app, "forge", "fa-solid fa-hammer", t("FUF.Sheet.open"), () => openForge({ actor }));
  if (actor.type === "npc" && game.user.isGM)
    headerButton(app, "extract", "fa-solid fa-gem", t("FUF.Extract.button"), () => openExtraction(actor));
  for (const row of element.querySelectorAll(ROW)) decorateRow(row, actor);
}

function decorateItem(app) {
  const item = app.document;
  if (item?.documentName !== "Item" || !item.actor || !item.isOwner || item.pack || !mayForge()) return;
  if (rules.readCore(item)) headerButton(app, "forge", "fa-solid fa-hammer", t("FUF.Sheet.open"), () => openForge({ core: item }));
  else if (rules.isForgeable(item)) headerButton(app, "forge", "fa-solid fa-hammer", t("FUF.Sheet.open"), () => openForge({ item }));
}

// mensagem de gatilho também tem Item, só o ataque tem Check de precisão
const attackedWith = message => {
  const { Item: uuid, Check: check } = message.flags?.[SYSTEM_ID] ?? {};
  return check?.type === "accuracy" ? uuid : null;
};

function decorateAttack(message, element) {
  const uuid = attackedWith(message);
  if (!uuid || !game.combat?.started) return;
  const item = fromUuidSync(uuid, { strict: false });
  if (!item?.actor?.isOwner || !isForged(item) || !fighting(item.actor) || !mayForge()) return;
  const forge = rules.readForge(item);
  // só no ataque mais recente
  if (game.messages.contents.findLast(m => attackedWith(m) === uuid) !== message) return;
  for (const old of document.querySelectorAll(`.fuf-attack[data-item="${uuid}"]:not([data-message="${message.id}"])`)) old.remove();
  if (!forge.sockets.some(Boolean) || forge.temper.corruption) return;
  const box = document.createElement("div");
  box.className = "fuf-ui fuf-attack";
  Object.assign(box.dataset, { item: uuid, message: message.id });
  box.innerHTML = String(
    html`<button type="button" class="fuf-btn"><i class="fa-solid fa-burst" inert></i><span>${t("FUF.Overload.button")}</span>${pips(forge)}</button>`
  );
  onPress(box.firstElementChild, () => overload(item.actor, item));
  element.querySelector(".message-content")?.append(box);
}

const fallen = new Set();
const announce = foundry.utils.debounce(() => {
  const actors = [...fallen];
  fallen.clear();
  if (actors.length) postHarvest(actors);
}, 1200);

function onDefeat({ actor }) {
  if (
    actor?.type !== "npc" ||
    actor.system.resources.hp.value > 0 ||
    !HARVESTABLE.includes(actor.system.rank?.value) ||
    !setting(SETTINGS.CORE_DROPS)
  )
    return;
  // o evento só dispara pra quem deu o golpe
  if (!game.user.isActiveGM) return live.send({ type: "defeat", uuid: actor.uuid });
  // não repete pro mesmo monstro
  const seen = game.messages.contents.slice(-60).some(m => m.flags?.[MODULE_ID]?.harvest?.some(f => f.uuid === actor.uuid));
  if (seen) return;
  fallen.add(actor);
  announce();
}

export function initSheets() {
  Hooks.on("renderActorSheetV2", decorateActor);
  Hooks.on("renderItemSheetV2", decorateItem);
  Hooks.on("renderChatMessageHTML", decorateAttack);
  Hooks.on(DEFEAT_EVENT, onDefeat);
  live.onMessage("defeat", ({ uuid }) => {
    if (game.user.isActiveGM) onDefeat({ actor: fromUuidSync(uuid, { strict: false }) });
  });
}
