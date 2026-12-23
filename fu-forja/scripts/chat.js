import { MODULE_ID } from "./constants.js";
import { html, t } from "./util.js";
import { button, gem, gradeName, gradeTone, portrait } from "./ui.js";
import { readCore } from "./rules/index.js";
import { openForge } from "./app.js";
import { openExtraction } from "./views/extract.js";

const CARD = "card";
const HARVEST = "harvest";

// o cartão é montado a partir da flag, o content é só o que sobra sem o módulo
export async function postOutcome(outcome) {
  const actor = outcome.actorUuid ? await fromUuid(outcome.actorUuid) : null;
  const Message = foundry.documents.ChatMessage.implementation;
  return Message.create({
    speaker: Message.getSpeaker({ actor }),
    content: String(
      html`<p><strong>${outcome.title}</strong> ${outcome.itemName}</p><ul>${outcome.lines.map(l => html`<li>${l.text}</li>`)}</ul>`
    ),
    flags: { [MODULE_ID]: { [CARD]: outcome } }
  });
}

function outcomeCard(outcome) {
  const item = outcome.itemUuid ? fromUuidSync(outcome.itemUuid, { strict: false }) : null;
  const core = item && readCore(item);
  return html`<article class="fuf-ui fuf-card ${outcome.grade ? gradeTone(outcome.grade) : outcome.ok ? "tone-ok" : "tone-danger"}">
    <header>${core ? gem(core, { size: 44 }) : portrait(outcome.img, 44)}<div><strong>${outcome.itemName}</strong><p class="fuf-soft">${outcome.title}</p></div>
      ${
        outcome.grade
          ? html`<p class="fuf-card-grade"><b class="fuf-tone">${gradeName(outcome.grade)}</b>${
              Number.isFinite(outcome.score) ? html`<span>${outcome.score}</span>` : ""
            }</p>`
          : ""
      }</header>
    <ul class="fuf-lines">${outcome.lines.map(
      l => html`<li class="tone-${l.tone ?? "soft"}"><i class="${l.icon}" inert></i><span>${l.text}</span></li>`
    )}</ul>
    ${
      item?.isOwner
        ? html`<footer>${button("fufSheet", "fa-solid fa-up-right-from-square", t("FUF.Result.openItem"), {}, { kind: "quiet" })}${button("fufForge", "fa-solid fa-hammer", t("FUF.Chat.open"))}</footer>`
        : ""
    }</article>`;
}

export function postHarvest(actors) {
  const Message = foundry.documents.ChatMessage.implementation;
  return Message.create({
    speaker: { alias: t("FUF.Title") },
    whisper: Message.getWhisperRecipients("GM").map(u => u.id),
    content: String(html`<p>${t("FUF.Harvest.title")} ${actors.map(a => a.name).join(", ")}</p>`),
    flags: {
      [MODULE_ID]: { [HARVEST]: actors.map(a => ({ uuid: a.uuid, name: a.name, img: a.token?.texture.src ?? a.img, done: false })) }
    }
  });
}

const harvestCard = fallen => html`<article class="fuf-ui fuf-card is-harvest"><p class="fuf-soft">${t("FUF.Harvest.title")}</p>
  <ul>${fallen.map(
    (f, i) =>
      html`<li>${portrait(f.img, 32)}<strong>${f.name}</strong>${
        f.done
          ? html`<small><i class="fa-solid fa-check" inert></i> ${t("FUF.Harvest.done")}</small>`
          : button("fufHarvest", "fa-solid fa-gem", t("FUF.Harvest.extract"), { index: i })
      }</li>`
  )}</ul></article>`;

const actions = {
  fufSheet: async outcome => (await fromUuid(outcome.itemUuid))?.sheet.render(true),
  fufForge: async outcome => {
    const item = await fromUuid(outcome.itemUuid);
    await openForge(readCore(item) ? { core: item } : { item });
  },
  fufHarvest: async (fallen, target, message) => {
    const entry = fallen[Number(target.dataset.index)];
    const actor = await fromUuid(entry.uuid);
    if (!actor) return void ui.notifications.warn(t("FUF.Harvest.gone", { name: entry.name }));
    if (!(await openExtraction(actor))) return;
    await message.setFlag(
      MODULE_ID,
      HARVEST,
      fallen.map(f => (f === entry ? { ...f, done: true } : f))
    );
  }
};

export function initChat() {
  Hooks.on("renderChatMessageHTML", (message, element) => {
    const { [CARD]: outcome, [HARVEST]: fallen } = message.flags?.[MODULE_ID] ?? {};
    const source = outcome ?? (game.user.isGM ? fallen : null);
    const body = element.querySelector(".message-content");
    if (!source || !body) return;
    body.innerHTML = String(outcome ? outcomeCard(outcome) : harvestCard(fallen));
    body.addEventListener("click", event => {
      const target = event.target.closest("[data-action]");
      const run = actions[target?.dataset.action];
      if (!run) return;
      event.preventDefault();
      event.stopPropagation();
      run(source, target, message);
    });
  });
}
