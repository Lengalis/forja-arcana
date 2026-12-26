import { ELEMENTS, FLAGS, MODULE_ID } from "../constants.js";
import { html, raw, t } from "../util.js";
import { data, empty, field, heading, iconButton, portrait, searchKey, select, button } from "../ui.js";
import { art } from "../rules/native.js";
import * as rules from "../rules/index.js";
import { disc, coreTray, noCores, offerList, ladder, actionBar, challengePlan, typeLabel, money, currency, triggersOff } from "./parts.js";
import * as run from "./run.js";

const MODES = ["core", "catalog", "custom"];
const MODE_ICON = Object.freeze({
  core: "fa-solid fa-gem",
  catalog: "fa-solid fa-book-bookmark",
  custom: "fa-solid fa-compass-drafting"
});
const KIND_ICON = Object.freeze({
  weapon: "fa-solid fa-khanda",
  shield: "fa-solid fa-shield-halved",
  armor: "fa-solid fa-vest",
  accessory: "fa-solid fa-ring",
  customWeapon: "fa-solid fa-sliders",
  weaponModule: "fa-solid fa-gears",
  artifact: "fa-solid fa-crown"
});
const TYPES = ["weapon", "shield", "armor", "accessory"];
const FIELDS = ["type", "img", "system.cost", "system.quality", "system.isMartial"];
const kindOf = type => (type === "customWeapon" ? "weapon" : type);
const costOfBase = entry => entry.system?.cost?.value ?? (typeof entry.system?.cost === "number" ? entry.system.cost : 0);
const isPlain = entry => !(typeof entry.system?.quality === "object" ? entry.system.quality.value : entry.system?.quality);

const CATALOG_KINDS = ["weapon", "customWeapon", "armor", "shield", "accessory", "weaponModule", "artifact"];
const CATEGORY_LABEL = Object.freeze({
  arcane: "FU.Arcane",
  bow: "FU.Bow",
  brawling: "FU.Brawling",
  dagger: "FU.Dagger",
  firearm: "FU.Firearm",
  flail: "FU.Flail",
  heavy: "FU.Heavy",
  spear: "FU.Spear",
  sword: "FU.Sword",
  thrown: "FU.Thrown"
});
const ATTR_ABBR = Object.freeze({
  dex: "FU.AttributeDexAbbr",
  ins: "FU.AttributeInsAbbr",
  mig: "FU.AttributeMigAbbr",
  wlp: "FU.AttributeWlpAbbr"
});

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

const modeOf = app => (MODES.includes(app.state.mode) ? app.state.mode : "core");

const blank = (slots = 1) => ({
  slots,
  links: [false, false],
  sockets: [null, null, null],
  temper: { level: 0, heat: 0, corruption: null },
  resonance: 0,
  word: null,
  duo: null
});

// núcleo virtual usado para rodar o minigame quando o usuário forja sem gastar um núcleo de monstro
const virtualCore = (element, tier = 2) => ({
  element: element in ELEMENTS ? element : "physical",
  species: "construct",
  tier: Math.max(1, Math.min(4, tier)),
  purity: 0.75,
  instability: 0.15
});

const modeSwitcher = mode => html`<div class="fuf-craft-modes" role="tablist" aria-label="${t("FUF.Craft.mode.label")}" data-roving>
  ${MODES.map(
    m =>
      html`<button type="button" role="tab" class="${m === mode ? "is-on" : ""}" aria-selected="${String(m === mode)}" data-action="pickMode" data-mode="${m}"><i class="${MODE_ICON[m]}" inert></i><span>${t(`FUF.Craft.mode.${m}`)}</span></button>`
  )}
</div>`;

// =========================================================================
// MODO 1: COM NÚCLEO (fluxo clássico preservado integralmente)
// =========================================================================
async function resolveCore(app, actor) {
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

const commitCore = (app, params) => result => {
  app.state.name = "";
  return rules.craft({ ...params, result });
};

async function renderCore(app, actor) {
  const r = await resolveCore(app, actor);
  const { base, chosen, quality, params } = r;
  const total = r.groups.reduce((sum, g) => sum + g.list.length, 0);
  const left = html`${modeSwitcher("core")}${heading(t("FUF.Craft.base"), html`<span class="fuf-count-pill">${total}</span>`)}
    <div class="fuf-kinds" role="group" aria-label="${t("FUF.Craft.kind")}">${TYPES.map(
      type =>
        html`<button type="button" class="${type === r.kind ? "is-on" : ""}" data-action="pickKind" data-kind="${type}" aria-pressed="${String(type === r.kind)}"><i class="${KIND_ICON[type]}" inert></i><span>${t(`TYPES.Item.${type}`)}</span></button>`
    )}</div>
    <div class="fuf-search-scope" data-search-scope><div class="fuf-search-wrap"><i class="fa-solid fa-magnifying-glass" inert></i><input type="search" data-search-box placeholder="${t("FUF.Search")}" aria-label="${t("FUF.Craft.search")}"></div>
    <div class="fuf-list" role="listbox" aria-label="${t("FUF.Craft.base")}" data-roving data-manual data-scroll="bases">${r.groups
      .filter(g => g.list.length)
      .map(
        g =>
          html`<div role="group" aria-label="${t(g.label)}"><h4><span>${t(g.label)}</span><span class="fuf-count-pill">${g.list.length}</span></h4>${g.list.map(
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
  const plan = ready
    ? challengePlan({ actor, core: chosen.core, extras: [quality.trigger, chosen.core.hybrid], pick: app.state.challengePick ?? null })
    : null;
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
      plan,
      direct: ready,
      extra: game.user.isGM
        ? html`<label class="fuf-check"><input type="checkbox" data-field="free"${params.free ? raw(" checked") : ""}><span>${t("FUF.Craft.free", { currency: currency() })}</span></label>`
        : "",
      primary: { action: "craft", icon: "fa-solid fa-hammer", label: t("FUF.Craft.action") }
    })
  };
}

// =========================================================================
// MODO 2: ITENS RAROS E PRÉ-FEITOS DE FABULA ULTIMA (378 blueprints)
// =========================================================================
function findEvolvableBase(actor, bp) {
  if (!bp?.evolvesFrom || !actor) return null;
  const baseBp = rules.getBlueprint(bp.evolvesFrom);
  if (!baseBp) return null;
  return (
    actor.items.find(i => {
      if (i.type !== "customWeapon") return false;
      if (i.flags?.[MODULE_ID]?.blueprint?.id === baseBp.id) return true;
      const nm = i.name.toLowerCase();
      return nm === baseBp.pt.toLowerCase() || nm === baseBp.en.toLowerCase();
    }) ?? null
  );
}

function resolveCatalog(app, actor) {
  const { state } = app;
  const book = rules.BLUEPRINT_BOOKS.includes(state.bpBook) ? state.bpBook : "all";
  const allowedKinds = game.user.isGM ? CATALOG_KINDS : CATALOG_KINDS.filter(k => k !== "artifact");
  const kind = allowedKinds.includes(state.bpKind) ? state.bpKind : "weapon";
  const category = state.bpCat ?? "all";
  const list = rules.listBlueprints({ book, kind, category: ["weapon", "customWeapon"].includes(kind) ? category : "all", includeArtifacts: game.user.isGM });
  const bp = rules.getBlueprint(state.bpId) ?? list[0] ?? null;
  const cores = rules.listCores(actor);
  // núcleo é OPCIONAL no catálogo oficial (usado como desconto de zênites + tema do minigame)
  const chosen = state.bpCore ? cores.find(c => c.item.id === state.bpCore) ?? null : null;
  const evolvable = findEvolvableBase(actor, bp);
  const useEvolve = !!evolvable && state.bpEvolve !== false;
  const free = game.user.isGM && !!state.bpFree;
  const name = state.bpName?.trim() || (bp ? rules.blueprintName(bp) : "");
  const img = state.bpImg || (bp ? art(bp.img) : "");
  const params = {
    actor,
    blueprint: bp,
    blueprintId: bp?.id,
    core: chosen?.item ?? null,
    evolveItem: useEvolve ? evolvable : null,
    name,
    img,
    free
  };
  return { book, kind, allowedKinds, category, list, bp, cores, chosen, evolvable, useEvolve, params };
}

function blueprintRanks(bp) {
  const forgeable = ["weapon", "customWeapon", "armor", "shield", "accessory"].includes(bp.kind);
  const ok = t("FUF.Craft.Catalog.rankOk");
  const plus = forgeable ? t("FUF.Craft.Catalog.rankMasterwork") : ok;
  return {
    normal: ok,
    great: ok,
    rare: ok,
    masterwork: plus,
    mythic: forgeable ? t("FUF.Craft.Catalog.rankMythic") : t("FUF.Craft.Catalog.rankMythicPlain")
  };
}

const fmtAttr = a => t(ATTR_ABBR[a] ?? "FU.AttributeDexAbbr");
const fmtElem = el => t(ELEMENTS[el]?.label ?? "FU.DamagePhysical");
const fmtCat = c => t(CATEGORY_LABEL[c] ?? "FU.Sword");
const fmtSigned = n => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

function renderBlueprintStats(bp) {
  const pills = [];
  if (bp.martial) pills.push({ label: t("FU.Martial"), tone: "warn" });

  if (bp.kind === "weapon") {
    pills.push({ label: fmtCat(bp.category) });
    pills.push({ label: t(bp.hands === "two-handed" ? "FU.TwoHanded" : "FU.OneHanded") });
    pills.push({ label: t(bp.range === "ranged" ? "FU.Ranged" : "FU.Melee") });
    pills.push({
      label: `${t("FU.AccuracyAbbr")} [${fmtAttr(bp.attrs[0])} + ${fmtAttr(bp.attrs[1])}]${bp.acc ? ` ${fmtSigned(bp.acc)}` : ""}`
    });
    pills.push({
      label: `${t("FU.DamageAbbr")} [HR + ${bp.dmg}] ${fmtElem(bp.dmgType)}`,
      tone: "accent"
    });
    if (bp.defense && bp.defense !== "def") pills.push({ label: `${t("FUF.Craft.Catalog.targets")} ${bp.defense.toUpperCase()}` });
  } else if (bp.kind === "armor") {
    pills.push({ label: `DEF ${bp.defAttr ? `${fmtAttr(bp.defAttr)} + ${bp.defVal}` : bp.defVal}` });
    pills.push({ label: `MDEF ${fmtAttr("ins")} + ${bp.mdefVal}` });
    if (bp.init) pills.push({ label: `INIT ${fmtSigned(bp.init)}` });
  } else if (bp.kind === "shield" || bp.kind === "accessory") {
    if (bp.def) pills.push({ label: `DEF ${fmtSigned(bp.def)}` });
    if (bp.mdef) pills.push({ label: `MDEF ${fmtSigned(bp.mdef)}` });
    if (bp.init) pills.push({ label: `INIT ${fmtSigned(bp.init)}` });
  } else if (bp.kind === "weaponModule") {
    if (bp.complex) pills.push({ label: t("FUF.Craft.Catalog.complex"), tone: "warn" });
    if (bp.modType === "shield") {
      pills.push({ label: t("TYPES.Item.shield") });
      pills.push({ label: `DEF +${bp.def ?? 2}` });
      pills.push({ label: `MDEF +${bp.mdef ?? 2}` });
    } else {
      pills.push({ label: fmtCat(bp.category) });
      pills.push({ label: t(bp.modType === "ranged" ? "FU.Ranged" : "FU.Melee") });
      pills.push({ label: `[${fmtAttr(bp.attrs[0])} + ${fmtAttr(bp.attrs[1])}]${bp.acc ? ` ${fmtSigned(bp.acc)}` : ""}` });
      pills.push({ label: `[HR + ${bp.dmg}] ${fmtElem(bp.dmgType)}`, tone: "accent" });
    }
  } else if (bp.kind === "artifact") {
    pills.push({ label: t("FUF.Craft.Catalog.kind.artifact"), tone: "gold" });
  }

  if (bp.kind === "customWeapon") {
    const formBlock = (f, tag) => {
      const custs = (f.customs ?? []).map(c => t(`FUF.Craft.Custom.opt.${c}.name`)).join(", ");
      const nm = f.name ?? "";
      return html`<div class="fuf-cw-form-card">
        <div class="fuf-cw-form-head"><strong>${tag}${nm ? `: ${nm}` : ""}</strong><span>${fmtCat(f.category)} · ${t(f.type === "ranged" ? "FU.Ranged" : "FU.Melee")}</span></div>
        <div class="fuf-bp-pills">
          <span class="fuf-pill">[${fmtAttr(f.attributes.primary)} + ${fmtAttr(f.attributes.secondary)}]${f.accuracy ? ` ${fmtSigned(f.accuracy)}` : ""}</span>
          <span class="fuf-pill is-accent">[HR + ${f.damage.value}] ${fmtElem(f.damage.type)}</span>
          ${f.def ? html`<span class="fuf-pill">DEF +${f.def}</span>` : ""}
          ${f.mdef ? html`<span class="fuf-pill">MDEF +${f.mdef}</span>` : ""}
        </div>
        ${custs ? html`<small class="fuf-soft">${custs}</small>` : ""}
      </div>`;
    };
    return html`<div class="fuf-bp-pills">${pills.map(p => html`<span class="fuf-pill${p.tone ? ` is-${p.tone}` : ""}">${p.label}</span>`)}</div>
      <div class="fuf-cw-forms">
        ${formBlock(bp.primary, t("FUF.Craft.Custom.form1"))}
        ${bp.isTransforming && bp.secondary ? formBlock(bp.secondary, t("FUF.Craft.Custom.form2")) : ""}
      </div>`;
  }

  return pills.length
    ? html`<div class="fuf-bp-pills">${pills.map(p => html`<span class="fuf-pill${p.tone ? ` is-${p.tone}` : ""}">${p.label}</span>`)}</div>`
    : "";
}

const commitBlueprint = (app, params) => result => {
  app.state.bpName = "";
  app.state.bpImg = "";
  return rules.craftBlueprint({ ...params, result });
};

function renderCatalog(app, actor) {
  const r = resolveCatalog(app, actor);
  const { bp, chosen, params } = r;
  const showCats = ["weapon", "customWeapon"].includes(r.kind);

  const left = html`${modeSwitcher("catalog")}
    <div class="fuf-books" role="group" aria-label="${t("FUF.Craft.Catalog.books")}">
      ${rules.BLUEPRINT_BOOKS.map(
        b =>
          html`<button type="button" class="${b === r.book ? "is-on" : ""}" data-action="pickBpBook" data-book="${b}" aria-pressed="${String(b === r.book)}">${t(`FUF.Craft.Catalog.book.${b}`)}</button>`
      )}
    </div>
    <div class="fuf-kinds is-wrap" role="group" aria-label="${t("FUF.Craft.kind")}">
      ${r.allowedKinds.map(
        k =>
          html`<button type="button" class="${k === r.kind ? "is-on" : ""}" data-action="pickBpKind" data-kind="${k}" aria-pressed="${String(k === r.kind)}"><i class="${KIND_ICON[k]}" inert></i><span>${t(`FUF.Craft.Catalog.kind.${k}`)}</span></button>`
      )}
    </div>
    ${
      showCats
        ? html`<div class="fuf-bp-cat">${select(
            { field: "bpCat" },
            [
              { value: "all", label: t("FUF.Craft.Catalog.allCategories") },
              ...rules.CUSTOM_CATEGORIES.map(c => ({ value: c, label: fmtCat(c) }))
            ],
            r.category
          )}</div>`
        : ""
    }
    <div class="fuf-search-scope" data-search-scope>
      <div class="fuf-search-wrap"><i class="fa-solid fa-magnifying-glass" inert></i><input type="search" data-search-box placeholder="${t("FUF.Craft.Catalog.search", { count: r.list.length })}" aria-label="${t("FUF.Craft.search")}"></div>
      <div class="fuf-list" role="listbox" aria-label="${t("FUF.Craft.mode.catalog")}" data-roving data-manual data-scroll="catalog">
        ${
          r.list.length
            ? r.list.map(entry => {
                const nm = rules.blueprintName(entry);
                const alt = rules.blueprintAltName(entry);
                const hasTrig = rules.hasBlueprintTriggers(entry);
                const hasAuto = rules.hasBlueprintAutomation(entry);
                return html`<button type="button" role="option" class="fuf-row${entry.id === bp?.id ? " is-on" : ""}" aria-selected="${String(entry.id === bp?.id)}" data-action="pickBp"${data({
                  id: entry.id,
                  search: searchKey(nm, alt, rules.blueprintQuality(entry))
                })}>
                  ${portrait(art(entry.img), 30)}
                  <span class="fuf-row-text">
                    <span class="fuf-row-name">${nm}${
                      hasTrig
                        ? html` <i class="fa-solid fa-bolt fuf-trigger" data-tooltip="${t("FUF.Offers.trigger")}" role="img" aria-label="${t("FUF.Offers.trigger")}"></i>`
                        : hasAuto
                          ? html` <i class="fa-solid fa-sparkles fuf-auto-mark" data-tooltip="${t("FUF.Craft.Catalog.autoPassive")}" role="img" aria-label="${t("FUF.Craft.Catalog.autoPassive")}"></i>`
                          : ""
                    }</span>
                    <small>${t(`FUF.Craft.Catalog.bookShort.${entry.book}`)} · ${entry.kind === "artifact" ? t("FUF.Craft.Catalog.kind.artifact") : money(entry.cost)}</small>
                  </span>
                </button>`;
              })
            : html`<p class="fuf-hint">${t("FUF.Craft.Catalog.empty")}</p>`
        }
      </div>
    </div>`;

  const right = html`${heading(
    t("FUF.Craft.Catalog.optionalCore"),
    html`<span class="fuf-head-tools">${
      chosen ? button("clearBpCore", "fa-solid fa-xmark", t("FUF.Craft.Catalog.noCore"), {}, { kind: "quiet" }) : ""
    }${game.user.isGM ? iconButton("makeCore", "fa-solid fa-plus", t("FUF.Cores.make")) : ""}</span>`
  )}
    <p class="fuf-hint">${t("FUF.Craft.Catalog.coreHint")}</p>
    ${r.cores.length ? coreTray(r.cores, new Map(chosen ? [[chosen.item.id, ""]] : []), { action: "pickBpCore", showHeading: false }) : html`<p class="fuf-soft">${t("FUF.Craft.Catalog.noCoresHint")}</p>`}
    ${
      r.evolvable
        ? html`<div class="fuf-evolve-box">
            <strong><i class="fa-solid fa-arrow-up" inert></i> ${t("FUF.Craft.Catalog.evolveTitle")}</strong>
            <label class="fuf-check"><input type="checkbox" data-field="bpEvolve"${r.useEvolve ? raw(" checked") : ""}><span>${t("FUF.Craft.Catalog.evolveLabel", { item: r.evolvable.name })}</span></label>
          </div>`
        : ""
    }`;

  if (!bp) {
    return {
      left,
      right,
      center: empty("fa-solid fa-book-sparkles", t("FUF.Craft.Catalog.start.title"), t("FUF.Craft.Catalog.start.text"))
    };
  }

  const check = rules.check("blueprint", params);
  const cost = rules.costOf("blueprint", params);
  const autoTags = rules.describeBlueprintAutomation(bp);
  const quality = rules.blueprintQuality(bp);
  const alt = rules.blueprintAltName(bp);
  const playCore = chosen?.core ?? virtualCore(rules.blueprintElement(bp), rules.blueprintTier(bp));
  const plan =
    bp.kind === "artifact"
      ? null
      : challengePlan({ actor, core: playCore, base: rules.blueprintLevel(bp, chosen?.core ?? null), pick: app.state.challengePick ?? null });
  const ranks = blueprintRanks(bp);

  return {
    left,
    right,
    center: html`<div class="fuf-disc-edit">${disc({
      forge: blank(),
      img: params.img,
      name: params.name,
      slot: 0,
      preview: chosen?.core ?? null,
      seat: `bp:${bp.id}:${chosen?.item.id ?? "none"}`
    })}
        <button type="button" class="fuf-icon fuf-disc-image" data-action="pickBpImage" aria-label="${t("FUF.Craft.image")}" data-tooltip><i class="fa-solid fa-image" inert></i></button>
      </div>
      <div class="fuf-name-edit">
        ${field(
          t("FUF.Craft.name"),
          html`<input type="text" data-field="bpName" value="${app.state.bpName ?? ""}" placeholder="${rules.blueprintName(bp)}" maxlength="80">`
        )}
        <p class="fuf-soft">${t(`FUF.Craft.Catalog.book.${bp.book}`)} · ${t(`FUF.Craft.Catalog.kind.${bp.kind}`)}${alt && alt !== rules.blueprintName(bp) ? ` · ${alt}` : ""}</p>
      </div>
      ${renderBlueprintStats(bp)}
      ${quality ? html`<div class="fuf-bp-quality"><h4>${t("FUF.Craft.Catalog.quality")}</h4><p>${quality}</p></div>` : ""}
      ${
        autoTags.length
          ? html`<div class="fuf-bp-auto"><h4><i class="fa-solid fa-bolt" inert></i> ${t("FUF.Craft.Catalog.automation")}</h4><ul>${autoTags.map(tag => html`<li>${tag}</li>`)}</ul></div>`
          : ""
      }
      ${rules.hasBlueprintTriggers(bp) ? triggersOff() : ""}
      ${bp.kind !== "artifact" ? ladder(ranks, { fail: t("FUF.Craft.Catalog.fail"), actor }) : ""}`,
    bar: actionBar({
      actor,
      check,
      cost,
      core: bp.kind === "artifact" ? null : playCore,
      plan,
      direct: bp.kind !== "artifact",
      extra:
        game.user.isGM && bp.kind !== "artifact"
          ? html`<label class="fuf-check"><input type="checkbox" data-field="bpFree"${params.free ? raw(" checked") : ""}><span>${t("FUF.Craft.free", { currency: currency() })}</span></label>`
          : "",
      primary:
        bp.kind === "artifact"
          ? { action: "craftBpDirect", icon: "fa-solid fa-crown", label: t("FUF.Craft.Catalog.createArtifact") }
          : { action: "craftBp", icon: "fa-solid fa-hammer", label: t("FUF.Craft.Catalog.action") }
    })
  };
}

// =========================================================================
// MODO 3: CONSTRUTOR DE ARMA CUSTOMIZADA (Atlas Oficial)
// =========================================================================
function customSpecOf(app) {
  app.state.customSpec = rules.normalizeCustomSpec(app.state.customSpec ?? rules.defaultCustomSpec());
  return app.state.customSpec;
}

function resolveCustom(app, actor) {
  const spec = customSpecOf(app);
  const calc = rules.computeCustomWeapon(spec);
  const activeForm = calc.transforming && app.state.customForm === "secondary" ? "secondary" : "primary";
  const cores = rules.listCores(actor);
  const chosen = app.state.customCore ? cores.find(c => c.item.id === app.state.customCore) ?? null : null;
  const free = game.user.isGM && !!app.state.customFree;
  const params = { actor, spec: calc.spec, core: chosen?.item ?? null, free };
  return { spec: calc.spec, calc, activeForm, cores, chosen, params };
}

const commitCustom = (app, params) => result => rules.craftCustomWeapon({ ...params, result });

function renderCustom(app, actor) {
  const r = resolveCustom(app, actor);
  const { spec, calc, activeForm, chosen, params } = r;
  const form = spec[activeForm];
  const isSecondary = activeForm === "secondary";
  const slotsUsed = rules.usedSlots(form);

  const left = html`${modeSwitcher("custom")}
    <div class="fuf-kinds" role="tablist" aria-label="${t("FUF.Craft.Custom.forms")}" data-roving>
      <button type="button" role="tab" class="${activeForm === "primary" ? "is-on" : ""}" aria-selected="${String(activeForm === "primary")}" data-action="pickCustomForm" data-form="primary"><i class="fa-solid fa-khanda" inert></i><span>${t("FUF.Craft.Custom.form1")}</span></button>
      <button type="button" role="tab" class="${activeForm === "secondary" ? "is-on" : ""}" aria-selected="${String(activeForm === "secondary")}" data-action="pickCustomForm" data-form="secondary"${calc.transforming ? "" : raw(" disabled")}><i class="fa-solid fa-repeat" inert></i><span>${t("FUF.Craft.Custom.form2")}</span></button>
    </div>
    <div class="fuf-custom-editor" data-scroll="customLeft">
      ${field(
        t("FUF.Craft.Custom.formName"),
        html`<input type="text" data-field="cwFormName" data-form="${activeForm}" value="${form.name}" placeholder="${t(isSecondary ? "FUF.Craft.Custom.form2" : "FUF.Craft.Custom.form1")}" maxlength="60">`
      )}
      <div class="fuf-cw-row2">
        ${field(
          t("FUF.Craft.Custom.category"),
          select(
            { field: "cwCategory", form: activeForm },
            rules.CUSTOM_CATEGORIES.map(c => ({ value: c, label: fmtCat(c) })),
            form.category
          )
        )}
        ${field(
          t("FUF.Craft.Custom.range"),
          select(
            { field: "cwRange", form: activeForm },
            [
              { value: "melee", label: t("FU.Melee") },
              { value: "ranged", label: t("FU.Ranged") }
            ],
            form.range
          )
        )}
      </div>
      ${field(
        t("FUF.Craft.Custom.attrs"),
        select(
          { field: "cwAttrs", form: activeForm },
          rules.CUSTOM_ATTR_PAIRS.map(([a, b]) => ({ value: `${a}+${b}`, label: `[${fmtAttr(a)} + ${fmtAttr(b)}]` })),
          form.attrs.join("+")
        )
      )}
      <div class="fuf-cw-slots-head">
        <h4>${t("FUF.Craft.Custom.customizations")}</h4>
        <span class="fuf-slot-meter" aria-label="${slotsUsed} / ${rules.CUSTOM_SLOTS}">${Array.from(
          { length: rules.CUSTOM_SLOTS },
          (_, i) => html`<i class="fuf-slot-pip${i < slotsUsed ? " is-used" : ""}" aria-hidden="true"></i>`
        )}<b>${slotsUsed}/${rules.CUSTOM_SLOTS}</b></span>
      </div>
      <div class="fuf-cw-opts">
        ${Object.values(rules.CUSTOMIZATIONS).map(opt => {
          const on = form.customizations.includes(opt.id);
          const blockKey = rules.customizationBlock(form, opt.id, isSecondary);
          const locked = !on && !!blockKey;
          const lockedAuto = isSecondary && opt.id === "transforming";
          return html`<button type="button" class="fuf-cw-opt${on ? " is-on" : ""}" data-action="toggleCustomOpt" data-opt="${opt.id}" data-form="${activeForm}" aria-pressed="${String(on)}"${locked || lockedAuto ? raw(" disabled") : ""}${blockKey ? html` data-tooltip="${t(blockKey)}"` : ""}>
            <i class="${opt.icon}" inert></i>
            <span class="fuf-row-text">
              <span class="fuf-row-name"><span>${t(`FUF.Craft.Custom.opt.${opt.id}.name`)}</span><span class="fuf-cw-cost">${opt.slots}${opt.martial ? html` · <i class="fa-solid fa-shield" inert></i>` : ""}</span></span>
              <small>${t(`FUF.Craft.Custom.opt.${opt.id}.desc`)}</small>
            </span>
          </button>`;
        })}
      </div>
      ${
        form.customizations.includes("elemental")
          ? field(
              t("FUF.Craft.Custom.element"),
              select(
                { field: "cwElement", form: activeForm },
                rules.CUSTOM_ELEMENTS.map(el => ({ value: el, label: fmtElem(el) })),
                form.element
              )
            )
          : ""
      }
    </div>`;

  const right = html`${heading(
    t("FUF.Craft.Catalog.optionalCore"),
    html`<span class="fuf-head-tools">${
      chosen ? button("clearCustomCore", "fa-solid fa-xmark", t("FUF.Craft.Catalog.noCore"), {}, { kind: "quiet" }) : ""
    }${game.user.isGM ? iconButton("makeCore", "fa-solid fa-plus", t("FUF.Cores.make")) : ""}</span>`
  )}
    <p class="fuf-hint">${t("FUF.Craft.Catalog.coreHint")}</p>
    ${r.cores.length ? coreTray(r.cores, new Map(chosen ? [[chosen.item.id, ""]] : []), { action: "pickCustomCore", showHeading: false }) : html`<p class="fuf-soft">${t("FUF.Craft.Catalog.noCoresHint")}</p>`}
    <div class="fuf-cw-rare-box">
      <h4>${t("FUF.Craft.Custom.rareTitle")}</h4>
      <label class="fuf-check" data-tooltip="${t("FUF.Craft.Custom.rareDamageHint")}"><input type="checkbox" data-field="cwRareDamage"${spec.rareDamage ? raw(" checked") : ""}><span>${t("FUF.Craft.Custom.rareDamage")}</span></label>
      <label class="fuf-check"><input type="checkbox" data-field="cwRareAccuracy"${spec.rareAccuracy ? raw(" checked") : ""}${spec.primary.customizations.includes("accurate") ? raw(" disabled") : ""}><span>${t("FUF.Craft.Custom.rareAccuracy")}</span></label>
      ${field(
        t("FUF.Craft.Custom.rareElement"),
        select(
          { field: "cwRareElement" },
          [{ value: "", label: t("FUF.Craft.Custom.noElement") }, ...rules.CUSTOM_ELEMENTS.map(el => ({ value: el, label: fmtElem(el) }))],
          spec.rareElement
        )
      )}
      ${field(
        t("FUF.Craft.Custom.quality"),
        html`<input type="text" data-field="cwQuality" value="${spec.quality}" placeholder="${t("FUF.Craft.Custom.qualityHint")}" maxlength="180">`
      )}
      ${button("resetCustom", "fa-solid fa-rotate-left", t("FUF.Craft.Custom.reset"), {}, { kind: "quiet" })}
    </div>`;

  const formSummary = (f, label) => html`<div class="fuf-cw-form-card">
    <div class="fuf-cw-form-head"><strong>${label}${f.name ? `: ${f.name}` : ""}</strong><span>${fmtCat(f.category)} · ${t(f.type === "ranged" ? "FU.Ranged" : "FU.Melee")}</span></div>
    <div class="fuf-bp-pills">
      <span class="fuf-pill">[${fmtAttr(f.attributes.primary)} + ${fmtAttr(f.attributes.secondary)}]${f.accuracy ? ` ${fmtSigned(f.accuracy)}` : ""}</span>
      <span class="fuf-pill is-accent">[HR + ${f.damage.value}] ${fmtElem(f.damage.type)}</span>
      ${f.def ? html`<span class="fuf-pill">DEF +${f.def}</span>` : ""}
      ${f.mdef ? html`<span class="fuf-pill">MDEF +${f.mdef}</span>` : ""}
      ${f.hasQuick ? html`<span class="fuf-pill is-accent">⚡ ${t("FUF.Craft.Custom.opt.quick.name")}</span>` : ""}
    </div>
  </div>`;

  const check = rules.check("customWeapon", params);
  const cost = rules.costOf("customWeapon", params);
  const playCore = chosen?.core ?? virtualCore(calc.element, calc.cost >= 600 ? 3 : 2);
  const plan = challengePlan({
    actor,
    core: playCore,
    extras: [calc.transforming, calc.cost >= 800, !!spec.rareDamage || !!spec.rareAccuracy],
    pick: app.state.challengePick ?? null
  });
  const ranks = blueprintRanks({ kind: "customWeapon" });

  return {
    left,
    right,
    center: html`<div class="fuf-disc-edit">${disc({
      forge: blank(),
      img: calc.img,
      name: spec.name || t("FUF.Craft.Custom.defaultName"),
      slot: 0,
      preview: chosen?.core ?? null,
      seat: `cw:${calc.primary.category}:${chosen?.item.id ?? "none"}`
    })}
        <button type="button" class="fuf-icon fuf-disc-image" data-action="pickCustomImage" aria-label="${t("FUF.Craft.image")}" data-tooltip><i class="fa-solid fa-image" inert></i></button>
      </div>
      <div class="fuf-name-edit">
        ${field(
          t("FUF.Craft.name"),
          html`<input type="text" data-field="cwName" value="${spec.name}" placeholder="${t("FUF.Craft.Custom.defaultName")}" maxlength="80">`
        )}
        <p class="fuf-soft">${t("TYPES.Item.customWeapon")} · ${t("FU.TwoHanded")}${calc.isMartial ? ` · ${t("FU.Martial")}` : ""} · ${money(calc.cost)}</p>
      </div>
      <div class="fuf-cw-forms">
        ${formSummary(calc.primary, t("FUF.Craft.Custom.form1"))}
        ${calc.transforming ? formSummary(calc.secondary, t("FUF.Craft.Custom.form2")) : ""}
      </div>
      ${ladder(ranks, { fail: t("FUF.Craft.Catalog.fail"), actor })}`,
    bar: actionBar({
      actor,
      check,
      cost,
      core: playCore,
      plan,
      direct: true,
      extra: game.user.isGM
        ? html`<label class="fuf-check"><input type="checkbox" data-field="customFree"${params.free ? raw(" checked") : ""}><span>${t("FUF.Craft.free", { currency: currency() })}</span></label>`
        : "",
      primary: { action: "craftCustom", icon: "fa-solid fa-hammer", label: t("FUF.Craft.Custom.action") }
    })
  };
}

// =========================================================================
// EXPORTAÇÃO DA ABA CRAFT
// =========================================================================
export default {
  id: "craft",
  icon: "fa-solid fa-wand-magic-sparkles",

  async render(app, actor) {
    const mode = modeOf(app);
    if (mode === "catalog") return renderCatalog(app, actor);
    if (mode === "custom") return renderCustom(app, actor);
    return renderCore(app, actor);
  },

  onChange(el, app) {
    const { field: f, form } = el.dataset;
    if (f === "name") return app.set({ name: el.value });
    if (f === "free") return app.set({ free: el.checked });
    if (f === "bpName") return app.set({ bpName: el.value });
    if (f === "bpFree") return app.set({ bpFree: el.checked });
    if (f === "bpEvolve") return app.set({ bpEvolve: el.checked });
    if (f === "bpCat") return app.set({ bpCat: el.value, bpId: null });
    if (f === "customFree") return app.set({ customFree: el.checked });

    if (f?.startsWith("cw")) {
      const spec = structuredClone(customSpecOf(app));
      if (f === "cwName") spec.name = el.value;
      else if (f === "cwQuality") spec.quality = el.value;
      else if (f === "cwRareDamage") spec.rareDamage = el.checked;
      else if (f === "cwRareAccuracy") spec.rareAccuracy = el.checked;
      else if (f === "cwRareElement") spec.rareElement = el.value;
      else if (form && spec[form]) {
        if (f === "cwFormName") spec[form].name = el.value;
        else if (f === "cwCategory") spec[form].category = el.value;
        else if (f === "cwRange") spec[form].range = el.value;
        else if (f === "cwAttrs") spec[form].attrs = el.value.split("+");
        else if (f === "cwElement") spec[form].element = el.value;
      }
      return app.set({ customSpec: rules.normalizeCustomSpec(spec) });
    }
  },

  async onDrop(doc, event, app) {
    if (modeOf(app) !== "core") return false;
    if (!rules.isForgeable(doc) || doc.type === "basic") return false;
    await app.set({ base: doc.uuid, kind: kindOf(doc.type), quality: null, img: null });
  },

  actions: {
    pickMode: (target, app) => app.set({ mode: target.dataset.mode, challengePick: null }),

    // --- modo Com Núcleo ---
    pickKind: (target, app) => app.set({ kind: target.dataset.kind, challengePick: null }),
    pickBase: (target, app) => app.set({ base: target.dataset.uuid, quality: null, img: null, challengePick: null }),
    pickCore: (target, app) => app.set({ core: target.dataset.id, quality: null, challengePick: null }),
    pickQuality: (target, app) => app.set({ quality: target.dataset.id, challengePick: null }),
    pickImage: (target, app) =>
      new foundry.applications.apps.FilePicker.implementation({
        type: "image",
        current: app.state.img ?? "",
        callback: img => app.set({ img })
      }).render(true),
    craft: async (target, app) => {
      const { params, chosen, quality } = await resolveCore(app, app.actor);
      const plan = challengePlan({
        actor: app.actor,
        core: chosen.core,
        extras: [quality.trigger, chosen.core.hybrid],
        pick: app.state.challengePick ?? null
      });
      return run.forge(app, {
        core: chosen.core,
        level: plan.level,
        plan,
        title: t("FUF.Craft.playing", { name: params.name }),
        ranks: quality.ranks,
        view: { slot: 0 },
        commit: commitCore(app, params)
      });
    },

    // --- modo Itens Raros (FU) ---
    pickBpBook: (target, app) => app.set({ bpBook: target.dataset.book, bpId: null, bpName: "", bpImg: "", challengePick: null }),
    pickBpKind: (target, app) => app.set({ bpKind: target.dataset.kind, bpCat: "all", bpId: null, bpName: "", bpImg: "", challengePick: null }),
    pickBp: (target, app) => app.set({ bpId: target.dataset.id, bpName: "", bpImg: "", bpEvolve: true, challengePick: null }),
    pickBpCore: (target, app) => app.set({ bpCore: app.state.bpCore === target.dataset.id ? null : target.dataset.id, challengePick: null }),
    clearBpCore: (target, app) => app.set({ bpCore: null, challengePick: null }),
    pickBpImage: (target, app) =>
      new foundry.applications.apps.FilePicker.implementation({
        type: "image",
        current: app.state.bpImg ?? "",
        callback: bpImg => app.set({ bpImg })
      }).render(true),
    craftBp: async (target, app) => {
      const { params, bp, chosen } = resolveCatalog(app, app.actor);
      const core = chosen?.core ?? virtualCore(rules.blueprintElement(bp), rules.blueprintTier(bp));
      const plan = challengePlan({
        actor: app.actor,
        core,
        base: rules.blueprintLevel(bp, chosen?.core ?? null),
        pick: app.state.challengePick ?? null
      });
      return run.forge(app, {
        core,
        level: plan.level,
        plan,
        title: t("FUF.Craft.playing", { name: params.name }),
        ranks: blueprintRanks(bp),
        view: { slot: 0 },
        commit: commitBlueprint(app, params)
      });
    },
    craftBpDirect: async (target, app) => {
      const { params } = resolveCatalog(app, app.actor);
      return run.apply(app, () => commitBlueprint(app, params)(null), { slot: 0 });
    },

    // --- modo Arma Customizada ---
    pickCustomForm: (target, app) => app.set({ customForm: target.dataset.form }),
    pickCustomCore: (target, app) => app.set({ customCore: app.state.customCore === target.dataset.id ? null : target.dataset.id }),
    clearCustomCore: (target, app) => app.set({ customCore: null }),
    toggleCustomOpt: (target, app) => {
      const { opt, form } = target.dataset;
      const spec = structuredClone(customSpecOf(app));
      const list = spec[form].customizations;
      const idx = list.indexOf(opt);
      if (idx >= 0) list.splice(idx, 1);
      else list.push(opt);
      const next = rules.normalizeCustomSpec(spec);
      return app.set({ customSpec: next, customForm: next.primary.customizations.includes("transforming") ? app.state.customForm : "primary" });
    },
    pickCustomImage: (target, app) =>
      new foundry.applications.apps.FilePicker.implementation({
        type: "image",
        current: customSpecOf(app).img ?? "",
        callback: img => {
          const spec = structuredClone(customSpecOf(app));
          spec.img = img;
          app.set({ customSpec: spec });
        }
      }).render(true),
    resetCustom: (target, app) => app.set({ customSpec: rules.defaultCustomSpec(), customForm: "primary", customCore: null }),
    craftCustom: async (target, app) => {
      const { params, calc, chosen, spec } = resolveCustom(app, app.actor);
      const core = chosen?.core ?? virtualCore(calc.element, calc.cost >= 600 ? 3 : 2);
      const plan = challengePlan({
        actor: app.actor,
        core,
        extras: [calc.transforming, calc.cost >= 800, !!spec.rareDamage || !!spec.rareAccuracy],
        pick: app.state.challengePick ?? null
      });
      return run.forge(app, {
        core,
        level: plan.level,
        plan,
        title: t("FUF.Craft.playing", { name: calc.spec.name || t("FUF.Craft.Custom.defaultName") }),
        ranks: blueprintRanks({ kind: "customWeapon" }),
        view: { slot: 0 },
        commit: commitCustom(app, params)
      });
    },

    // --- ações compartilhadas da barra (Treinar e Aplicar Direto) ---
    train: async (target, app) => {
      const mode = modeOf(app);
      if (mode === "catalog") {
        const { bp, chosen } = resolveCatalog(app, app.actor);
        const core = chosen?.core ?? virtualCore(rules.blueprintElement(bp), rules.blueprintTier(bp));
        const plan = challengePlan({
          actor: app.actor,
          core,
          base: rules.blueprintLevel(bp, chosen?.core ?? null),
          pick: app.state.challengePick ?? null
        });
        return run.train(app, { core, level: plan.level, plan, title: rules.blueprintName(bp), ranks: blueprintRanks(bp) });
      }
      if (mode === "custom") {
        const { calc, chosen, spec } = resolveCustom(app, app.actor);
        const core = chosen?.core ?? virtualCore(calc.element, calc.cost >= 600 ? 3 : 2);
        const plan = challengePlan({
          actor: app.actor,
          core,
          extras: [calc.transforming, calc.cost >= 800, !!spec.rareDamage || !!spec.rareAccuracy],
          pick: app.state.challengePick ?? null
        });
        return run.train(app, {
          core,
          level: plan.level,
          plan,
          title: calc.spec.name || t("FUF.Craft.Custom.defaultName"),
          ranks: blueprintRanks({ kind: "customWeapon" })
        });
      }
      const { chosen, quality, base } = await resolveCore(app, app.actor);
      const plan = challengePlan({
        actor: app.actor,
        core: chosen.core,
        extras: [quality?.trigger, chosen.core.hybrid],
        pick: app.state.challengePick ?? null
      });
      return run.train(app, { core: chosen.core, level: plan.level, plan, title: base.name, ranks: quality?.ranks });
    },
    direct: async (target, app) => {
      const mode = modeOf(app);
      if (mode === "catalog") {
        const { params, bp } = resolveCatalog(app, app.actor);
        return run.direct(app, target, { ranks: blueprintRanks(bp), view: { slot: 0 }, commit: commitBlueprint(app, params) });
      }
      if (mode === "custom") {
        const { params } = resolveCustom(app, app.actor);
        return run.direct(app, target, { ranks: blueprintRanks({ kind: "customWeapon" }), view: { slot: 0 }, commit: commitCustom(app, params) });
      }
      const { params, quality } = await resolveCore(app, app.actor);
      run.direct(app, target, { ranks: quality.ranks, view: { slot: 0 }, commit: commitCore(app, params) });
    }
  }
};
