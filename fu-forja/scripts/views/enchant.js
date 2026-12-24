import { html, t } from "../util.js";
import { button, confirm, coreLine, gem, gradeName, gradeTone, heading, empty } from "../ui.js";
import * as rules from "../rules/index.js";
import {
  equipmentList,
  noEquipment,
  disc,
  nameplate,
  coreTray,
  noCores,
  offerList,
  ladder,
  actionBar,
  challengeOf,
  effectLines,
  money,
  triggersOff
} from "./parts.js";
import * as run from "./run.js";

// completa com a opção mais provável o que não foi escolhido
export function resolve(app, actor) {
  const { state } = app;
  const equipment = rules.listEquipment(actor);
  const free = e => !e.locked && Array.from({ length: e.forge.slots }, (_, i) => i).some(i => !e.forge.sockets[i]);
  const entry =
    equipment.find(e => e.item.id === state.item) ?? equipment.find(e => e.equipped && free(e)) ?? equipment.find(free) ?? equipment[0];
  const cores = rules.listCores(actor);
  if (!entry) return { equipment, cores };
  const { item, forge, locked } = entry;
  const open = Array.from({ length: forge.slots }, (_, i) => i).find(i => !forge.sockets[i]);
  const slot = Number.isInteger(state.slot) && state.slot < forge.slots ? state.slot : (open ?? 0);
  const socket = forge.sockets[slot];
  const chosen =
    cores.find(c => c.item.id === state.core) ?? [...cores].sort((a, b) => b.core.tier - a.core.tier || b.core.purity - a.core.purity)[0];
  const offers = !socket && chosen ? rules.offers({ actor, item, core: chosen.core, slot }) : [];
  const quality =
    offers.find(o => o.id === state.quality && !o.disabled) ??
    offers.find(o => o.recommended && !o.disabled) ??
    offers.find(o => !o.disabled) ??
    null;
  const params = { actor, item, core: chosen?.item, slot, qualityId: quality?.id };
  return { equipment, cores, item, forge, locked, slot, socket, chosen, offers, quality, params, hasFree: open !== undefined };
}

function socketPanel({ socket, slot, item, forge }) {
  // corrompido, só o mestre desfaz
  const corrupted = !!forge.temper.corruption;
  return html`${heading(t("FUF.Socket.title", { n: slot + 1 }))}
    <div class="fuf-core-detail is-socket">${gem(socket.core, { size: 54 })}<div><strong>${socket.core.name}</strong><p>${coreLine(socket.core)}</p>
      <p class="${gradeTone(socket.grade)}"><b class="fuf-tone">${gradeName(socket.grade)}</b> <span class="fuf-soft">${t("FUF.Socket.score", { score: socket.score })}</span></p></div></div>
    ${effectLines(socket.effectIds.map(id => item.effects.get(id)).filter(Boolean))}
    ${
      corrupted && !game.user.isGM
        ? ""
        : html`<div class="fuf-stack">
      ${
        corrupted
          ? ""
          : html`${button("overload", "fa-solid fa-burst", t("FUF.Overload.button"), {}, { tooltip: t("FUF.Overload.hint") })}
      ${button("remove", "fa-solid fa-link-slash", t("FUF.Remove.button"), {}, { kind: "quiet", tooltip: t("FUF.Remove.hint") })}`
      }
      ${button("restore", "fa-solid fa-rotate-left", t("FUF.Restore.button"), {}, { kind: "quiet", tooltip: t("FUF.Restore.hint") })}</div>`
    }`;
}

function links(forge) {
  const names = [
    forge.word && ["fa-solid fa-book-open", rules.listWords().find(w => w.id === forge.word.id)?.name],
    forge.duo && ["fa-solid fa-link", rules.listDuos().find(d => d.id === forge.duo.id)?.name]
  ].filter(n => n?.[1]);
  return names.map(([icon, name]) => html` <span class="fuf-awake tone-gold"><i class="${icon}" inert></i>${name}</span>`);
}

const levelOf = ({ chosen, forge, quality }) => challengeOf(chosen.core, forge.sockets.some(Boolean), quality?.trigger);

export default {
  id: "enchant",
  icon: "fa-solid fa-gem",

  render(app, actor) {
    const r = resolve(app, actor);
    if (!r.item) return { center: noEquipment(), right: coreTray(r.cores, new Map()) };
    const { item, forge, slot, socket, chosen, offers, quality, params } = r;
    const center = html`${disc({
      forge,
      img: item.img,
      name: item.name,
      slot,
      preview: socket ? null : chosen?.core,
      seat: `${item.id}:${chosen?.item.id}`,
      pick: true
    })}${nameplate(item, forge, links(forge))}`;
    const left = equipmentList(r.equipment, item);
    if (socket) {
      return {
        left,
        right: socketPanel(r),
        center: html`${center}<section class="fuf-sum">${heading(t("FUF.Enchant.sum"))}${effectLines(item.effects)}</section>`,
        bar: actionBar({
          actor,
          note: r.hasFree ? t("FUF.Enchant.slotUsed") : t("FUF.Enchant.allUsed"),
          primary: r.hasFree
            ? { action: "freeSlot", icon: "fa-solid fa-gem", label: t("FUF.Enchant.goFree") }
            : { action: "enchant", icon: "fa-solid fa-hammer", label: t("FUF.Enchant.action"), disabled: true }
        })
      };
    }
    if (!chosen) return { left, center, right: noCores() };
    const check = quality ? rules.check("enchant", params) : { ok: false, error: offers[0]?.disabled || t("FUF.Enchant.noOffer") };
    const cost = quality ? rules.costOf("enchant", params) : null;
    return {
      left,
      center: html`${center}${quality ? ladder(quality.ranks, { fail: t(chosen.core.tier > 1 ? "FUF.Enchant.failCrack" : "FUF.Enchant.failShatter", { tier: chosen.core.tier - 1 }), actor }) : ""}${quality?.trigger ? triggersOff() : ""}`,
      right: html`${coreTray(r.cores, new Map([[chosen.item.id, ""]]))}${offers.length ? offerList(offers, quality) : empty("fa-solid fa-ban", t("FUF.Empty.offers.title"), t("FUF.Empty.offers.text"))}`,
      bar: actionBar({
        actor,
        cost,
        check,
        note: t("FUF.Enchant.note"),
        core: chosen.core,
        level: levelOf(r),
        direct: true,
        primary: { action: "enchant", icon: "fa-solid fa-hammer", label: t("FUF.Enchant.action") }
      })
    };
  },

  actions: {
    pickItem: (target, app) => app.set({ item: target.dataset.id, slot: null }),
    pickSlot: (target, app) => app.set({ slot: Number(target.dataset.slot) }),
    pickCore: (target, app) => app.set({ core: target.dataset.id, quality: null }),
    pickQuality: (target, app) => app.set({ quality: target.dataset.id }),
    freeSlot: (target, app) => app.set({ slot: null }),

    unlockSlot: async (target, app) => {
      const { item } = resolve(app, app.actor);
      const slots = Number(target.dataset.slot) + 1;
      if (await confirm(t("FUF.Unlock.title"), html`<p>${t("FUF.Unlock.slot", { name: item.name, slots })}</p>`))
        await rules.unlock({ item, slots });
    },
    unlockLink: async (target, app) => {
      const { item, forge } = resolve(app, app.actor);
      const links = forge.links.map((on, i) => on || i === Number(target.dataset.link));
      await rules.unlock({ item, links });
    },

    enchant: (target, app) => {
      const { actor } = app;
      const r = resolve(app, actor);
      return run.forge(app, {
        core: r.chosen.core,
        level: levelOf(r),
        title: t("FUF.Enchant.playing", { item: r.item.name, quality: r.quality.name }),
        ranks: r.quality.ranks,
        view: { slot: r.slot },
        commit: result => rules.enchant({ ...r.params, result })
      });
    },
    train: (target, app) => {
      const r = resolve(app, app.actor);
      return run.train(app, { core: r.chosen.core, level: levelOf(r), title: r.item.name, ranks: r.quality?.ranks, view: { item: r.item } });
    },
    direct: (target, app) => {
      const r = resolve(app, app.actor);
      run.direct(app, target, { ranks: r.quality.ranks, view: { slot: r.slot }, commit: result => rules.enchant({ ...r.params, result }) });
    },

    remove: async (target, app) => {
      const { params, socket } = resolve(app, app.actor);
      const { zenit } = rules.costOf("remove", params);
      const text = t(zenit ? "FUF.Remove.confirmCost" : "FUF.Remove.confirm", { core: socket.core.name, cost: money(zenit) });
      if (await confirm(t("FUF.Remove.button"), html`<p>${text}</p>`, { yes: t("FUF.Remove.yes") }))
        await run.apply(app, () => rules.remove(params));
    },
    restore: (target, app) => askRestore(app, resolve(app, app.actor).params),
    overload: async (target, app) => {
      const { params, socket } = resolve(app, app.actor);
      if (await confirmOverload(params, socket)) await run.apply(app, () => rules.overload(params));
    }
  }
};

export async function askRestore(app, params) {
  if (
    await confirm(t("FUF.Restore.button"), html`<p>${t("FUF.Restore.confirm", { item: params.item.name })}</p>`, {
      yes: t("FUF.Restore.yes")
    })
  )
    await run.apply(app, () => rules.restore(params));
}

export async function confirmOverload(params, socket) {
  const { ok, error, warnings } = rules.check("overload", params);
  if (!ok) return void ui.notifications.warn(error);
  return confirm(
    t("FUF.Overload.title", { core: socket.core.name }),
    html`${warnings.map(w => html`<p>${w}</p>`)}<p class="fuf-soft">${t("FUF.Overload.confirm")}</p>`,
    { yes: t("FUF.Overload.yes"), danger: true }
  );
}
