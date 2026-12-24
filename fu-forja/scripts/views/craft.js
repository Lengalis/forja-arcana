import { ELEMENTS, FLAGS, MODULE_ID } from "../constants.js";
import { html, raw, t } from "../util.js";
import { data, empty, field, heading, portrait, searchKey } from "../ui.js";
import * as rules from "../rules/index.js";
import { disc, coreTray, noCores, offerList, ladder, actionBar, challengeOf, typeLabel, money, currency, triggersOff } from "./parts.js";
import * as run from "./run.js";

const TYPES = ["weapon", "shield", "armor", "accessory"];
const FIELDS = ["type", "img", "system.cost", "system.quality", "system.isMartial"];
const kindOf = type => (type === "customWeapon" ? "weapon" : type);
const costOfBase = entry => entry.system?.cost?.value ?? (typeof entry.system?.cost === "number" ? entry.system.cost : 0);
const isPlain = entry => !(typeof entry.system?.quality === "object" ? entry.system.quality.value : entry.system?.quality);

let shelf = null;
// lido uma vez por sessão
async function compendiumBases() {
  const packs = game.packs.filter(p => p.documentName === "Item" && p.visible);
  // allSettled: um compêndio quebrado não derruba os outros
  const lists = await Promise.allSettled(
    packs.map(async pack =>
      [...(await pack.getIndex({ fields: FIELDS }))].map(e => ({ ...e, uuid: e.uuid ?? `Compendium.${pack.collection}.Item.${e._id}` }))
    )
  );
  return lists.flatMap(l => l.value ?? []).filter(e => (TYPES.includes(e.type) || e.type === "customWeapon") && isPlain(e));
}

async function bases(actor) {
  shelf ??= compendiumBases();
  const usable = item =>
    rules.isForgeable(item) && item.type !== "basic" && isPlain(item) && !item.flags?.[MODULE_ID]?.[FLAGS.FORGE]?.sockets?.some(Boolean);
  const own = actor.items.filter(usable);
  const world = game.items.filter(i => usable(i) && i.testUserPermission(game.user, "OBSERVER"));
  return [
    ["FUF.Craft.own", own],
    ["FUF.Craft.world", world],
    ["FUF.Craft.shelf", await shelf]
  ].map(([label, list]) => ({ label, list: [...list].sort((a, b) => a.name.localeCompare(b.name)) }));
}

async function resolve(app, actor) {
  const { state } = app;
  const kind = state.kind ?? "weapon";
  const groups = (await bases(actor)).map(g => ({ ...g, list: g.list.filter(e => kindOf(e.type) === kind) }));
  const base = state.base ? await fromUuid(state.base) : null;
  const cores = rules.listCores(actor);
  const chosen = cores.find(c => c.item.id === state.core) ?? [...cores].sort((a, b) => b.core.tier - a.core.tier)[0];
  const offers = base && chosen ? rules.offers({ actor, item: base, core: chosen.core, slot: 0 }) : [];
  const quality =
    offers.find(o => o.id === state.quality && !o.disabled) ??
    offers.find(o => o.recommended && !o.disabled) ??
    offers.find(o => !o.disabled) ??
    null;
  const suggested = base && chosen ? t("FUF.Craft.autoName", { base: base.name, element: t(ELEMENTS[chosen.core.element].label) }) : "";
  const params = {
    actor,
    base,
    core: chosen?.item,
    qualityId: quality?.id,
    name: state.name?.trim() || suggested,
    img: state.img || base?.img,
    free: game.user.isGM && !!state.free
  };
  return { kind, groups, base, cores, chosen, offers, quality, suggested, params };
}

const commit = (app, params) => result => {
  app.state.name = "";
  return rules.craft({ ...params, result });
};

const blank = (slots = 1) => ({
  slots,
  links: [false, false],
  sockets: [null, null, null],
  temper: { level: 0, heat: 0, corruption: null },
  resonance: 0,
  word: null,
  duo: null
});

export default {
  id: "craft",
  icon: "fa-solid fa-wand-magic-sparkles",

  async render(app, actor) {
    const r = await resolve(app, actor);
    const { base, chosen, quality, params } = r;
    const total = r.groups.reduce((sum, g) => sum + g.list.length, 0);
    const left = html`${heading(t("FUF.Craft.base"))}
      <div class="fuf-kinds" role="group" aria-label="${t("FUF.Craft.kind")}">${TYPES.map(
        type =>
          html`<button type="button" class="${type === r.kind ? "is-on" : ""}" data-action="pickKind" data-kind="${type}" aria-pressed="${String(type === r.kind)}">${t(`TYPES.Item.${type}`)}</button>`
      )}</div>
      <div class="fuf-search-scope" data-search-scope><input type="search" data-search-box placeholder="${t("FUF.Search")}" aria-label="${t("FUF.Craft.search")}">
      <div class="fuf-list" role="listbox" aria-label="${t("FUF.Craft.base")}" data-roving data-manual data-scroll="bases">${r.groups
        .filter(g => g.list.length)
        .map(
          g =>
            html`<div role="group" aria-label="${t(g.label)}"><h4>${t(g.label)}</h4>${g.list.map(
              e => html`
        <button type="button" role="option" class="fuf-row${e.uuid === base?.uuid ? " is-on" : ""}" aria-selected="${String(e.uuid === base?.uuid)}" data-action="pickBase"${data({ uuid: e.uuid, search: searchKey(e.name) })}>${portrait(e.img, 30)}<span class="fuf-row-text"><span class="fuf-row-name">${e.name}</span><small>${money(costOfBase(e))}</small></span></button>`
            )}</div>`
        )}
        ${total ? "" : html`<p class="fuf-hint">${t("FUF.Craft.none")}</p>`}</div></div>`;
    const right = html`${coreTray(r.cores, new Map(chosen ? [[chosen.item.id, ""]] : []))}${r.offers.length ? offerList(r.offers, quality) : ""}`;
    if (!base) {
      return {
        left,
        right: r.cores.length ? right : noCores(),
        center: empty("fa-solid fa-hammer", t("FUF.Craft.start.title"), t("FUF.Craft.start.text"))
      };
    }
    const ready = chosen && quality;
    const check = ready ? rules.check("craft", params) : { ok: false, hint: t(chosen ? "FUF.Enchant.noOffer" : "FUF.Craft.needCore") };
    return {
      left,
      right,
      center: html`<div class="fuf-disc-edit">${disc({
        forge: blank(),
        img: params.img,
        name: params.name,
        slot: 0,
        preview: chosen?.core,
        seat: `${base.uuid}:${chosen?.item.id}`
      })}
          <button type="button" class="fuf-icon fuf-disc-image" data-action="pickImage" aria-label="${t("FUF.Craft.image")}" data-tooltip><i class="fa-solid fa-image" inert></i></button></div>
        <div class="fuf-name-edit">${field(
          t("FUF.Craft.name"),
          html`<input type="text" data-field="name" value="${app.state.name ?? ""}" placeholder="${r.suggested}" maxlength="80">`
        )}<p class="fuf-soft">${typeLabel(base)}, ${t("FUF.Craft.from", { base: base.name })}</p></div>
        ${quality ? ladder(quality.ranks, { fail: t("FUF.Craft.fail"), actor }) : ""}${quality?.trigger ? triggersOff() : ""}`,
      bar: actionBar({
        actor,
        check,
        cost: ready ? rules.costOf("craft", params) : null,
        core: chosen?.core,
        level: ready ? challengeOf(chosen.core, quality.trigger) : null,
        direct: ready,
        extra: game.user.isGM
          ? html`<label class="fuf-check"><input type="checkbox" data-field="free"${params.free ? raw(" checked") : ""}><span>${t("FUF.Craft.free", { currency: currency() })}</span></label>`
          : "",
        primary: { action: "craft", icon: "fa-solid fa-hammer", label: t("FUF.Craft.action") }
      })
    };
  },

  onChange(el, app) {
    if (el.dataset.field === "name") return app.set({ name: el.value });
    if (el.dataset.field === "free") return app.set({ free: el.checked });
  },
  async onDrop(doc, event, app) {
    if (!rules.isForgeable(doc) || doc.type === "basic") return false;
    await app.set({ base: doc.uuid, kind: kindOf(doc.type), quality: null, img: null });
  },

  actions: {
    pickKind: (target, app) => app.set({ kind: target.dataset.kind }),
    pickBase: (target, app) => app.set({ base: target.dataset.uuid, quality: null, img: null }),
    pickCore: (target, app) => app.set({ core: target.dataset.id, quality: null }),
    pickQuality: (target, app) => app.set({ quality: target.dataset.id }),
    pickImage: (target, app) =>
      new foundry.applications.apps.FilePicker.implementation({
        type: "image",
        current: app.state.img ?? "",
        callback: img => app.set({ img })
      }).render(true),
    craft: async (target, app) => {
      const { params, chosen, quality } = await resolve(app, app.actor);
      return run.forge(app, {
        core: chosen.core,
        level: challengeOf(chosen.core, quality.trigger),
        title: t("FUF.Craft.playing", { name: params.name }),
        ranks: quality.ranks,
        view: { slot: 0 },
        commit: commit(app, params)
      });
    },
    train: async (target, app) => {
      const { chosen, quality, base } = await resolve(app, app.actor);
      return run.train(app, { core: chosen.core, level: challengeOf(chosen.core, quality?.trigger), title: base.name, ranks: quality?.ranks });
    },
    direct: async (target, app) => {
      const { params, quality } = await resolve(app, app.actor);
      run.direct(app, target, { ranks: quality.ranks, view: { slot: 0 }, commit: commit(app, params) });
    }
  }
};
