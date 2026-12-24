import { html, raw, t } from "../util.js";
import { button, confirm, gem, heading } from "../ui.js";
import * as rules from "../rules/index.js";
import { actionBar, challengeOf, disc, equipmentList, money, nameplate, noEquipment } from "./parts.js";
import { askRestore } from "./enchant.js";
import * as run from "./run.js";

const MAX_LEVEL = 5;
const RISKY = 4;
const PROTECTIONS = [
  { id: null, icon: "fa-solid fa-ban", key: "none" },
  { id: "zenit", icon: "fa-solid fa-coins", key: "zenit" },
  { id: "fabula", icon: "fa-solid fa-star", key: "fabula" }
];
const CORRUPTIBLE = ({ core }) => core.tier >= 3 && [core.element, core.echo].includes("dark");

function resolve(app, actor) {
  const equipment = rules.listEquipment(actor);
  const entry = equipment.find(e => e.item.id === app.state.item) ?? equipment.find(e => e.equipped && !e.locked) ?? equipment[0];
  if (!entry) return { equipment };
  const { item, forge, locked } = entry;
  const next = forge.temper.level + 1;
  const risky = next >= RISKY && next <= MAX_LEVEL;
  const protect = risky ? (app.state.protect ?? null) : null;
  const element = forge.sockets.find(Boolean)?.core.element ?? "fire";
  // têmpera não usa núcleo, esse aqui é só pro minigame
  const ember = {
    v: 1,
    tier: Math.min(4, next),
    element,
    species: "elemental",
    purity: 0.8,
    instability: 0.05 * forge.temper.level,
    echo: null,
    hybrid: false
  };
  const dark = rules.listCores(actor).filter(CORRUPTIBLE);
  return { equipment, item, forge, locked, next, risky, protect, ember, dark, params: { actor, item, protect } };
}

const steps = (item, forge) =>
  html`<ol class="fuf-steps" aria-label="${t("FUF.Temper.steps")}">${Array.from({ length: MAX_LEVEL }, (_, i) => i + 1).map(level => {
    const { level: now } = forge.temper;
    const state = level <= now ? " is-done" : level === now + 1 ? " is-next" : "";
    return html`<li class="fuf-step${state}${level >= RISKY ? " is-risky" : ""}"${level === now + 1 ? raw(' aria-current="step"') : ""}><b>+${level}</b><span>${rules.temperText(item.type, level)}</span>${
      level > now ? html`<small>${t(level >= RISKY ? "FUF.Temper.risky" : "FUF.Temper.safe")}</small>` : ""
    }</li>`;
  })}</ol>`;

export default {
  id: "temper",
  icon: "fa-solid fa-fire",

  render(app, actor) {
    const r = resolve(app, actor);
    if (!r.item) return { center: noEquipment() };
    const { item, forge, next, risky, protect, params } = r;
    const maxed = next > MAX_LEVEL;
    const check = maxed ? { ok: false, error: t("FUF.Temper.maxed") } : rules.check("temper", params);
    return {
      left: equipmentList(r.equipment, item),
      center: html`${disc({ forge, img: item.img, name: item.name })}${nameplate(item, forge)}${steps(item, forge)}`,
      right: html`${heading(t("FUF.Temper.protect"))}
        ${
          risky
            ? html`<div class="fuf-list" role="radiogroup" aria-label="${t("FUF.Temper.protect")}" data-roving>${PROTECTIONS.map(
                p =>
                  html`<button type="button" role="radio" class="fuf-row${p.id === protect ? " is-on" : ""}" aria-checked="${String(p.id === protect)}" data-action="pickProtect" data-protect="${p.id ?? ""}"><i class="${p.icon}" inert></i><span class="fuf-row-text"><span class="fuf-row-name">${t(`FUF.Temper.protection.${p.key}.name`)}</span><small>${t(
                    `FUF.Temper.protection.${p.key}.text`,
                    {
                      zenit:
                        rules.costOf("temper", { ...params, protect: "zenit" }).zenit -
                        rules.costOf("temper", { ...params, protect: null }).zenit
                    }
                  )}</small></span></button>`
              )}</div>`
            : html`<p class="fuf-hint">${t(maxed ? "FUF.Temper.maxed" : "FUF.Temper.safeHint")}</p>`
        }
        ${(forge.temper.corruption ? game.user.isGM : forge.temper.level) ? button("restore", "fa-solid fa-rotate-left", t("FUF.Restore.button"), {}, { kind: "quiet", tooltip: t("FUF.Restore.hint") }) : ""}
        <section class="fuf-danger-zone"><h3>${t("FUF.Corrupt.title")}</h3><p class="fuf-hint">${t("FUF.Corrupt.text")}</p>
          <ol class="fuf-fates">${[1, 2, 3, 4]
            .map(face => rules.corruptionInfo(rules.corruptionOf(face)))
            .map(fate => html`<li><b>${fate.name}</b> ${fate.summary}</li>`)}</ol>
          ${
            forge.temper.corruption
              ? html`<p class="fuf-hint">${t("FUF.Corrupt.already")}</p>`
              : r.dark.length
                ? html`<div class="fuf-stack">${r.dark.map(
                    d =>
                      html`<button type="button" class="fuf-btn is-danger" data-action="corrupt" data-id="${d.item.id}">${gem(d.core, { size: 28 })}<span>${t("FUF.Corrupt.with", { core: d.item.name })}</span></button>`
                  )}</div>`
                : html`<p class="fuf-hint tone-soft"><i class="fa-solid fa-moon" inert></i> ${t("FUF.Corrupt.need")}</p>`
          }</section>`,
      bar: actionBar({
        actor,
        check,
        cost: maxed ? null : rules.costOf("temper", params),
        core: maxed ? null : r.ember,
        level: maxed ? null : challengeOf(r.ember, r.next === MAX_LEVEL),
        direct: !maxed,
        note: t(risky ? (protect ? "FUF.Temper.noteProtected" : "FUF.Temper.noteRisky") : "FUF.Temper.noteSafe", {
          level: forge.temper.level - 1
        }),
        primary: {
          action: "temper",
          icon: "fa-solid fa-fire",
          label: maxed ? t("FUF.Temper.actionMax") : t("FUF.Temper.action", { level: next })
        }
      })
    };
  },

  actions: {
    pickItem: (target, app) => app.set({ item: target.dataset.id, protect: null }),
    pickProtect: (target, app) => app.set({ protect: target.dataset.protect || null }),
    temper: (target, app) => {
      const { params, ember, item, next } = resolve(app, app.actor);
      return run.forge(app, {
        core: ember,
        level: challengeOf(ember, next === MAX_LEVEL),
        title: t("FUF.Temper.playing", { item: item.name, level: next }),
        commit: result => rules.temper({ ...params, result })
      });
    },
    train: (target, app) => {
      const { ember, item, next } = resolve(app, app.actor);
      return run.train(app, { core: ember, level: challengeOf(ember, next === MAX_LEVEL), title: item.name, view: { item } });
    },
    direct: (target, app) => {
      const { params } = resolve(app, app.actor);
      run.direct(app, target, { commit: result => rules.temper({ ...params, result }) });
    },
    restore: (target, app) => askRestore(app, resolve(app, app.actor).params),
    corrupt: async (target, app) => {
      const { actor, item } = { ...resolve(app, app.actor), actor: app.actor };
      const core = actor.items.get(target.dataset.id);
      const params = { actor, item, core };
      const { ok, error } = rules.check("corrupt", params);
      if (!ok) return void ui.notifications.warn(error);
      const sure = await confirm(
        t("FUF.Corrupt.confirmTitle", { item: item.name }),
        html`<p>${t("FUF.Corrupt.confirm", { item: item.name, core: core.name })}</p><p class="fuf-soft">${t("FUF.Corrupt.cost", { cost: money(rules.costOf("corrupt", params).zenit) })}</p>`,
        { yes: t("FUF.Corrupt.yes"), danger: true }
      );
      if (!sure) return;
      const seed = rules.readCore(core);
      return run.forge(app, {
        core: seed,
        level: challengeOf(seed, true),
        title: t("FUF.Corrupt.playing", { item: item.name }),
        commit: result => rules.corrupt({ ...params, result })
      });
    }
  }
};
