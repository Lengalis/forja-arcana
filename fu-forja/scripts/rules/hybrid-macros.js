// Execução de macros individuais e seletor rápido para os 36 Duos Híbridos.
import { MODULE_ID, FLAGS, ELEMENTS } from "../constants.js";
import { t, escapeHTML } from "../util.js";
import { effectFlag } from "./native.js";
import { readForge, isEquipped } from "./forge.js";
import { duoHybridIds, duoHybridInfo, duoHybridEffects } from "./pacts.js";
import { runeLink, formatDetailHtml } from "./compendium.js";

const resolveActor = actor =>
  actor ?? canvas?.tokens?.controlled?.map(tk => tk.actor).find(a => a?.isOwner) ?? game.user?.character ?? null;

const hybridMacroEffects = (actor, id) =>
  actor.effects.filter(e => {
    const f = effectFlag(e);
    return f?.kind === "duo" && f?.hybrid && f?.id === id && f?.macro;
  });

const forgedItemWith = (actor, id) =>
  actor.items?.find(item => {
    if (!isEquipped(item)) return false;
    const duo = readForge(item)?.duo;
    return !!duo?.hybrid && duo.id === id;
  }) ?? null;

async function postHybridDuoCard(actor, info, { statusKey, itemName = "" }) {
  const pairText = info.elements.map(e => t(ELEMENTS[e]?.label ?? e)).join(" + ");
  const badge = t("FUF.Grimoire.hybridDuos");
  const statusLine = itemName
    ? t(statusKey, { name: info.name, actor: actor.name, item: itemName })
    : t(statusKey, { name: info.name, actor: actor.name });
  const link = runeLink("duoHybrid", info.id, info.name);
  const content = `<div class="fuf-chat-card fuf-hybrid-card">
    <header style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
      <img src="${escapeHTML(info.img)}" width="36" height="36" style="border:0;border-radius:4px;flex:none;" alt="">
      <div>
        <div style="font-weight:700;font-size:1.05em;">${link}</div>
        <div style="font-size:0.82em;opacity:0.82;">${escapeHTML(badge)} · ${escapeHTML(pairText)}</div>
      </div>
    </header>
    <p style="margin:0 0 6px;font-size:0.88em;"><em>${escapeHTML(statusLine)}</em></p>
    <div style="font-size:0.88em;">${formatDetailHtml(info.detail)}</div>
  </div>`;
  if (typeof ChatMessage?.create === "function") {
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content
    });
  }
}

// Aplica ou alterna o efeito de um Duo Híbrido no ator selecionado (ou anuncia no chat se já estiver forjado em item equipado).
export async function runHybridDuoMacro(id, { actor = null, mode = "toggle", silent = false } = {}) {
  if (!duoHybridIds().includes(id)) {
    ui?.notifications?.warn?.(t("FUF.Macro.unknownHybridDuo", { id }));
    return null;
  }
  const target = resolveActor(actor);
  if (!target || !target.isOwner) {
    ui?.notifications?.warn?.(t("FUF.Macro.noActor"));
    return null;
  }
  const info = duoHybridInfo(id);
  const carried = forgedItemWith(target, id);
  if (carried) {
    await postHybridDuoCard(target, info, { statusKey: "FUF.Macro.alreadyForged", itemName: carried.name });
    if (!silent) ui?.notifications?.info?.(t("FUF.Macro.alreadyForged", { name: info.name, item: carried.name }));
    return { active: true, source: "item", item: carried, actor: target, info };
  }

  const existing = hybridMacroEffects(target, id);
  if (!game.user?.isGM) {
    ui?.notifications?.warn?.(t("FUF.Rules.Error.gmOnly"));
    return null;
  }
  if (existing.length && mode !== "apply") {
    await target.deleteEmbeddedDocuments(
      "ActiveEffect",
      existing.map(e => e.id)
    );
    if (!silent) ui?.notifications?.info?.(t("FUF.Macro.removed", { name: info.name, actor: target.name }));
    return { active: false, source: "macro", actor: target, info };
  }
  if (!existing.length && mode !== "remove") {
    const compiled = duoHybridEffects(id).map(e => ({
      ...e,
      flags: {
        ...(e.flags ?? {}),
        [MODULE_ID]: {
          ...(e.flags?.[MODULE_ID] ?? {}),
          [FLAGS.EFFECT]: { ...(effectFlag(e) ?? {}), macro: true }
        }
      }
    }));
    await target.createEmbeddedDocuments("ActiveEffect", compiled);
    await postHybridDuoCard(target, info, { statusKey: "FUF.Macro.applied" });
    if (!silent) ui?.notifications?.info?.(t("FUF.Macro.applied", { name: info.name, actor: target.name }));
    return { active: true, source: "macro", actor: target, info };
  }
  return { active: !!existing.length, source: "macro", actor: target, info };
}

// Diálogo rápido para escolher e alternar qualquer um dos 36 Duos Híbridos no personagem selecionado.
export async function openHybridDuoDialog({ actor = null } = {}) {
  const target = resolveActor(actor);
  if (!target || !target.isOwner) {
    ui?.notifications?.warn?.(t("FUF.Macro.noActor"));
    return null;
  }
  const entries = duoHybridIds()
    .map(duoHybridInfo)
    .sort((a, b) => a.name.localeCompare(b.name));
  const options = entries
    .map(d => {
      const pair = d.elements.map(e => t(ELEMENTS[e]?.label ?? e)).join(" + ");
      const on = !!forgedItemWith(target, d.id) || hybridMacroEffects(target, d.id).length > 0;
      const mark = on ? " ✓" : "";
      return `<option value="${escapeHTML(d.id)}">${escapeHTML(d.name)} (${escapeHTML(pair)})${mark}</option>`;
    })
    .join("");
  const picked = await foundry.applications.api.DialogV2.prompt({
    window: { title: t("FUF.Macro.pickerTitle"), icon: "fa-solid fa-atom" },
    content: `<form>
      <p style="margin:0 0 8px;">${escapeHTML(t("FUF.Macro.pickerHint", { actor: target.name }))}</p>
      <div class="form-group">
        <label>${escapeHTML(t("FUF.Grimoire.hybridDuos"))}</label>
        <select name="duoId">${options}</select>
      </div>
    </form>`,
    ok: {
      label: t("FUF.Macro.pickerApply"),
      callback: (ev, btn) => new FormData(btn.form).get("duoId")
    }
  });
  if (!picked) return null;
  return runHybridDuoMacro(String(picked), { actor: target });
}
