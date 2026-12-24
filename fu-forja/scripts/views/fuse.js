import { SPECIES } from "../constants.js";
import { html, t } from "../util.js";
import { coreLine, elementName, gem, heading, percent } from "../ui.js";
import * as rules from "../rules/index.js";
import { actionBar, challengeOf, coreTray, noCores } from "./parts.js";
import * as run from "./run.js";

const stackOf = item => item.system.quantity?.value ?? 1;

function resolve(app, actor) {
  const cores = rules.listCores(actor);
  const picks = (app.state.picks ?? (app.state.core ? [app.state.core] : [])).filter(id => cores.some(c => c.item.id === id));
  const [a, b] = picks.map(id => cores.find(c => c.item.id === id));
  const total = cores.reduce((sum, c) => sum + stackOf(c.item), 0);
  const bonds = rules.bondsOf(actor).filter(bond => bond.strength > 0);
  const bond = bonds.find(x => x.name === app.state.bond) ?? null;
  return { cores, total, picks, a, b, bonds, bond, params: { actor, a: a?.item, b: b?.item, bond } };
}

const vessel = (entry, index) =>
  entry
    ? html`<button type="button" class="fuf-vessel is-filled" data-action="pickPart" data-id="${entry.item.id}" aria-label="${t("FUF.Fuse.remove", { name: entry.item.name })}" data-tooltip>${gem(entry.core, { size: 96 })}<span><strong>${entry.item.name}</strong><small>${coreLine(entry.core)}</small></span></button>`
    : html`<div class="fuf-vessel" data-drop="${index}"><span class="fuf-vessel-hole" aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M30 5h40l25 25v40l-25 25h-40l-25-25v-40z"/></svg></span><span><strong>${t("FUF.Fuse.vessel", { n: index + 1 })}</strong><small>${t("FUF.Fuse.vesselHint")}</small></span></div>`;

function forecast({ a, b, bond }) {
  const { child, rises, risk } = rules.fusionForecast(a.core, b.core, bond?.strength);
  const { tier } = child;
  return html`<div class="fuf-child">${gem(child, { size: 128 })}<h2>${t("FUF.Fuse.child", { element: elementName(child.element) })}</h2>
    <ul class="fuf-facts"><li><b>${t("FUF.Fuse.tier")}</b><span>${rises ? t("FUF.Fuse.tierRise", { tier, next: tier + 1 }) : t("FUF.Core.tier", { tier })}</span></li>
      <li><b>${t("FUF.Fuse.species")}</b><span>${t(SPECIES[child.species].label)}</span></li>
      <li><b>${t("FUF.Core.purity")}</b><span>${t("FUF.Fuse.about", { value: percent(child.purity) })}</span></li>
      <li><b>${t("FUF.Core.instability")}</b><span>${percent(child.instability)}</span></li></ul>
    ${
      risk
        ? html`<p class="fuf-omen tone-danger"><i class="fa-solid fa-dice" inert></i><span>${t("FUF.Fuse.accident", { chance: percent(risk) })}</span></p>`
        : ""
    }</div>`;
}

// só limpa quando a fusão acontece mesmo
const commit = (app, params) => result => {
  app.state.picks = [];
  return rules.fuse({ ...params, result });
};

export default {
  id: "fuse",
  icon: "fa-solid fa-circle-nodes",

  render(app, actor) {
    const r = resolve(app, actor);
    const { a, b, bond, params } = r;
    if (!r.total) return { center: noCores() };
    const both = a && b;
    return {
      left: html`${heading(t("FUF.Fuse.bond"))}<p class="fuf-hint">${t("FUF.Fuse.bondHint")}</p>
        <div class="fuf-list" role="listbox" aria-label="${t("FUF.Fuse.bond")}" data-roving data-scroll="bonds">
          <button type="button" role="option" class="fuf-row${bond ? "" : " is-on"}" aria-selected="${String(!bond)}" data-action="pickBond" data-bond=""><span class="fuf-row-text"><span class="fuf-row-name">${t("FUF.Fuse.noBond")}</span></span></button>
          ${r.bonds.map(
            x =>
              html`<button type="button" role="option" class="fuf-row${x === bond ? " is-on" : ""}" aria-selected="${String(x === bond)}" data-action="pickBond" data-bond="${x.name}"><span class="fuf-row-text"><span class="fuf-row-name">${x.name}</span></span><span class="fuf-hearts" role="img" aria-label="${t("FUF.Fuse.strength", { value: x.strength })}">${Array.from(
                { length: x.strength },
                () => html`<i class="fa-solid fa-heart" inert></i>`
              )}</span></button>`
          )}</div>
        ${r.bonds.length ? "" : html`<p class="fuf-hint">${t("FUF.Fuse.noBonds")}</p>`}`,
      center: html`<div class="fuf-crucible"><div class="fuf-vessels">${vessel(a, 0)}<i class="fa-solid fa-plus" inert></i>${vessel(b, 1)}</div>
        ${both ? forecast(r) : html`<p class="fuf-soft fuf-crucible-hint">${t(a ? "FUF.Fuse.oneMore" : "FUF.Fuse.start")}</p>`}</div>`,
      right: coreTray(r.cores, new Map(r.picks.map((id, i) => [id, r.picks[0] === r.picks[1] ? "2" : String(i + 1)])), {
        action: "pickPart",
        detail: false
      }),
      bar: actionBar({
        actor,
        core: both ? a.core : null,
        cost: both ? rules.costOf("fuse", params) : null,
        direct: both,
        note: t("FUF.Fuse.note"),
        check: both ? rules.check("fuse", params) : { ok: false, hint: t("FUF.Fuse.needTwo") },
        primary: { action: "fuse", icon: "fa-solid fa-circle-nodes", label: t("FUF.Fuse.action") }
      })
    };
  },

  async onDrop(doc, event, app) {
    if (!rules.readCore(doc) || doc.actor !== app.actor) return false;
    if (!(app.state.picks ?? []).includes(doc.id) || stackOf(doc) > 1) await toggle(app, doc.id);
  },

  actions: {
    pickPart: (target, app) => toggle(app, target.dataset.id),
    pickBond: (target, app) => app.set({ bond: target.dataset.bond }),
    fuse: (target, app) => {
      const { a, params } = resolve(app, app.actor);
      return run.forge(app, {
        core: a.core,
        level: challengeOf(a.core),
        title: t("FUF.Fuse.playing", { a: params.a.name, b: params.b.name }),
        commit: commit(app, params)
      });
    },
    train: (target, app) => {
      const { a } = resolve(app, app.actor);
      return run.train(app, { core: a.core, level: challengeOf(a.core), title: a.item.name });
    },
    direct: (target, app) => {
      const { params } = resolve(app, app.actor);
      run.direct(app, target, { commit: commit(app, params) });
    }
  }
};

// Terceiro núcleo substitui o segundo.
// Em pilha, o segundo clique soma (dois iguais).
function toggle(app, id) {
  const { picks } = resolve(app, app.actor);
  const spare = picks.length === 1 && picks[0] === id && stackOf(app.actor.items.get(id)) > 1;
  if (picks.includes(id) && !spare) return app.set({ picks: picks.filter(p => p !== id) });
  return app.set({ picks: [...picks.slice(0, 1), id] });
}
