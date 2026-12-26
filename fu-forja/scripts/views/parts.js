import { CHALLENGES, FLAGS, GRADES, MAX_SLOTS, MODULE_ID, SETTINGS, SPECIES, SYSTEM_ID } from "../constants.js";
import { html, raw, t } from "../util.js";
import { setting } from "../settings.js";
import {
  button,
  iconButton,
  empty,
  heading,
  gem,
  pips,
  portrait,
  tierName,
  percent,
  coreLine,
  gradeName,
  gradeTone,
  select
} from "../ui.js";
import { GAMES } from "../games/index.js";
import { gradeCap, statsOf, wordInfo, duoInfo, runeTooltipHtml, apexJunctionText } from "../rules/index.js";

const ATTR_LABEL = Object.freeze({
  dex: "FU.AttributeDexAbbr",
  ins: "FU.AttributeInsAbbr",
  mig: "FU.AttributeMigAbbr",
  wlp: "FU.AttributeWlpAbbr"
});

const MILESTONES = [
  { at: 4, key: "slot2", done: forge => forge.slots >= 2 },
  { at: 8, key: "link1", done: forge => forge.links[0] },
  { at: 15, key: "slot3", done: forge => forge.slots >= 3 },
  { at: 24, key: "link2", done: forge => forge.links[1] }
];

const quantityOf = item => item.system.quantity?.value ?? 1;
export const typeLabel = item => t(`TYPES.Item.${item.type}`);
const plain = value => (value && typeof value === "object" ? value.value : value);
const qualityOf = item => plain(item.system.quality) || "";
export const zenitOf = actor => Number(actor?.system.resources?.zenit?.value ?? 0);
export const currency = () => {
  try {
    return game.settings.get(SYSTEM_ID, "optionRenameCurrency") || t("FU.Zenit");
  } catch {
    return t("FU.Zenit");
  }
};
export const money = amount => `${amount} ${currency().toLowerCase()}`;

export function equipmentList(entries, selected) {
  const title = t("FUF.Equipment.title");
  return html`${heading(title)}<div class="fuf-list" role="listbox" aria-label="${title}" data-roving data-scroll="equipment">${entries.map(
    ({ item, forge, equipped, locked }) => html`
    <button type="button" role="option" class="fuf-row${item === selected ? " is-on" : ""}" aria-selected="${String(item === selected)}" data-action="pickItem" data-id="${item.id}">
      ${portrait(item.img, 38)}
      <span class="fuf-row-text"><span class="fuf-row-name">${item.name}${
        forge.temper.level ? html` <b class="fuf-plus">+${forge.temper.level}</b>` : ""
      }</span>${pips(forge)}</span>
      ${
        locked
          ? html`<i class="fa-solid fa-lock fuf-row-mark" data-tooltip="${t("FUF.Equipment.locked")}" role="img" aria-label="${t("FUF.Equipment.locked")}"></i>`
          : equipped
            ? html`<i class="fa-solid fa-hand fuf-row-mark is-equipped" data-tooltip="${t("FUF.Equipment.equipped")}" role="img" aria-label="${t("FUF.Equipment.equipped")}"></i>`
            : ""
      }
    </button>`
  )}</div>`;
}

export const noEquipment = () =>
  empty(
    "fa-solid fa-hand-fist",
    t("FUF.Empty.equipment.title"),
    t("FUF.Empty.equipment.text"),
    button("view", "fa-solid fa-wand-magic-sparkles", t("FUF.Empty.equipment.action"), { tab: "craft" })
  );

const CX = 180;
const CY = 156;
const RIM = 130;
const polar = (degrees, r = RIM) => [CX + Math.cos((degrees * Math.PI) / 180) * r, CY + Math.sin((degrees * Math.PI) / 180) * r];
const arc = (from, to, r = RIM) =>
  `M${polar(from, r)
    .map(n => n.toFixed(1))
    .join(" ")}A${r} ${r} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${to > from ? 1 : 0} ${polar(to, r)
    .map(n => n.toFixed(1))
    .join(" ")}`;
const SOCKET_ANGLES = [128, 90, 52];
const GAUGE = { from: 156, sweep: 228, max: 24 };
const gaugeAngle = value => GAUGE.from + (Math.min(value, GAUGE.max) / GAUGE.max) * GAUGE.sweep;
const place = degrees => {
  const [x, y] = polar(degrees);
  return `left:${((x / 360) * 100).toFixed(2)}%;top:${((y / 316) * 100).toFixed(2)}%`;
};

function resonanceText(forge) {
  const next = MILESTONES.find(m => !m.done(forge));
  return next ? t(`FUF.Resonance.${next.key}`, { now: forge.resonance, at: next.at }) : t("FUF.Resonance.full", { now: forge.resonance });
}

function rim(forge, { corrupted }) {
  const notches = Array.from({ length: 60 }, (_, i) => i * 6)
    .map(a => {
      const [x1, y1] = polar(a, 101);
      const [x2, y2] = polar(a, a % 30 ? 104.5 : 109);
      return `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
    })
    .join("");
  const marks = MILESTONES.map(m => {
    const [x, y] = polar(gaugeAngle(m.at));
    return `<path class="${forge.resonance >= m.at || m.done(forge) ? "is-done" : ""}" d="M${x} ${y - 7}l7 7l-7 7l-7-7z"/>`;
  }).join("");
  const links = [0, 1]
    .map(i => {
      const open = forge.links[i];
      const joined = open && forge.sockets[i] && forge.sockets[i + 1];
      return `<path class="fuf-link${open ? " is-open" : ""}${joined ? " is-joined" : ""}" d="${arc(SOCKET_ANGLES[i] - 11, SOCKET_ANGLES[i + 1] + 11)}"/>`;
    })
    .join("");
  return raw(`<svg class="fuf-disc-art${corrupted ? " is-corrupted" : ""}" viewBox="0 0 360 316" aria-hidden="true">
    <circle class="fuf-disc-plate" cx="${CX}" cy="${CY}" r="${RIM + 14}"/>
    <circle class="fuf-disc-edge" cx="${CX}" cy="${CY}" r="${RIM + 14}"/><circle class="fuf-disc-edge is-fine" cx="${CX}" cy="${CY}" r="${RIM + 9}"/>
    <circle class="fuf-disc-edge is-fine" cx="${CX}" cy="${CY}" r="${RIM - 12}"/>
    <path class="fuf-disc-notches" d="${notches}"/>
    <circle class="fuf-disc-well" cx="${CX}" cy="${CY}" r="97"/>
    <path class="fuf-gauge" d="${arc(GAUGE.from, GAUGE.from + GAUGE.sweep)}"/>
    ${forge.resonance ? `<path class="fuf-gauge is-filled" d="${arc(GAUGE.from, gaugeAngle(forge.resonance))}"/>` : ""}
    <g class="fuf-marks">${marks}</g>${links}
    ${
      corrupted
        ? `<path class="fuf-disc-crack" d="M96 88l22 16-6 20 30 8 4 24 26 2M268 92l-20 22 4 18-24 10M178 34l6 20-12 14 10 16"/>`
        : ""
    }
  </svg>`);
}

export function disc({ forge, img, name = "", slot = null, preview = null, pick = false, seat = "", fresh = null }) {
  const corrupted = !!forge.temper.corruption;
  const sockets = Array.from({ length: MAX_SLOTS }, (_, i) => {
    const socket = forge.sockets[i];
    const locked = i >= forge.slots;
    const chosen = i === slot && !locked;
    const label = locked
      ? t("FUF.Socket.locked", { n: i + 1, how: resonanceText(forge) })
      : socket
        ? t("FUF.Socket.filled", { n: i + 1, core: coreLine(socket.core) })
        : t("FUF.Socket.empty", { n: i + 1 });
    const content = socket
      ? gem(socket.core, { size: 50 })
      : chosen && preview
        ? gem(preview, { size: 50 })
        : locked
          ? html`<i class="fa-solid fa-lock" inert></i>`
          : "";
    const cls = `fuf-socket${locked ? " is-locked" : ""}${socket ? " is-filled" : ""}${chosen ? " is-on" : ""}${chosen && preview && !socket ? " is-preview" : ""}${fresh === i ? " is-fresh" : ""}`;
    if (!pick || (locked && !game.user.isGM))
      return html`<span class="${cls}" style="${place(SOCKET_ANGLES[i])}" role="img" aria-label="${label}" data-tooltip>${content}</span>`;
    return html`<button type="button" class="${cls}" style="${place(SOCKET_ANGLES[i])}" data-action="${locked ? "unlockSlot" : "pickSlot"}" data-slot="${i}" aria-label="${locked ? t("FUF.Socket.unlock", { n: i + 1 }) : label}" data-tooltip${locked ? "" : html` aria-pressed="${String(chosen)}"`}>${content}</button>`;
  });
  const links =
    pick && game.user.isGM
      ? [0, 1].map(i =>
          forge.links[i] || forge.slots < i + 2
            ? ""
            : html`<button type="button" class="fuf-link-open" style="${place((SOCKET_ANGLES[i] + SOCKET_ANGLES[i + 1]) / 2)}" data-action="unlockLink" data-link="${i}" aria-label="${t("FUF.Socket.unlockLink", { a: i + 1, b: i + 2 })}" data-tooltip><i class="fa-solid fa-link" inert></i></button>`
        )
      : "";
  return html`<div class="fuf-disc${fresh === null ? "" : " is-struck"}" data-seat="${`${seat}:${slot}`}">
    ${rim(forge, { corrupted })}
    <span class="fuf-disc-crest" aria-hidden="true"></span>
    <img class="fuf-disc-item" src="${img}" alt="${name}" draggable="false">
    ${
      forge.temper.level
        ? html`<b class="fuf-disc-plus" aria-label="${t("FUF.Temper.level", { level: forge.temper.level })}">+${forge.temper.level}</b>`
        : ""
    }
    ${sockets}${links}
  </div>`;
}

export function nameplate(item, forge, extra = "") {
  const bits = [typeLabel(item), forge.word || forge.duo ? "" : qualityOf(item)].filter(Boolean);
  return html`<div class="fuf-nameplate"><h2>${item.name}</h2>
    <p>${bits.join(" · ")}${extra}</p>
    <p class="fuf-nameplate-meta"><span class="fuf-res-pill"><i class="fa-solid fa-sparkles" inert></i>${resonanceText(forge)}</span>${
      forge.temper.heat
        ? html` <span class="fuf-heat" data-tooltip="${t("FUF.Heat.hint")}"><i class="fa-solid fa-fire-flame-curved" inert></i>${t("FUF.Heat.label", { heat: forge.temper.heat, points: forge.temper.heat * 3 })}</span>`
        : ""
    }</p></div>`;
}

const linesOf = description => {
  const tpl = Object.assign(document.createElement("template"), { innerHTML: description ?? "" });
  const ps = [...tpl.content.querySelectorAll("p")].map(p => p.textContent.trim()).filter(Boolean);
  return ps.length ? ps.join("\n") : tpl.content.textContent.trim();
};

// uma receita pode ter virado dois efeitos, mostra uma vez com resumo curto e mini-popup temático
export function effectLines(effects) {
  const seen = new Map();
  for (const effect of effects) {
    const meta = effect.flags?.[MODULE_ID]?.[FLAGS.EFFECT];
    if (meta) seen.set(`${effect.name}${linesOf(effect.description)}`, { effect, meta });
  }
  return html`<ul class="fuf-effects">${[...seen.values()].map(({ effect, meta }) => {
    if (meta.kind === "word" && meta.id) {
      const isApex = !!meta.apex;
      const w = wordInfo(meta.id, isApex);
      const tip = runeTooltipHtml({
        name: w.name,
        img: w.img,
        badge: isApex ? t("FUF.Grimoire.apexBadge") : t(`FUF.Grimoire.pantheon.${w.pantheon}`),
        lore: w.lore,
        sequence: w.sequence,
        detail: w.detail,
        junction: isApex ? apexJunctionText(w.apex) : "",
        isApex
      });
      return html`<li><button type="button" class="fuf-doc-link is-compact${isApex ? " is-apex" : ""}" data-action="openRune" data-uuid="${w.uuid}" data-tooltip-html="${tip}" data-tooltip-class="fuf-rune-tip"><img class="fuf-doc-icon" src="${w.img}" alt="">${isApex ? html`<i class="fa-solid fa-crown fuf-chosen-crown" inert></i>` : ""}<span>${w.name}</span></button><span>${w.brief}</span></li>`;
    }
    if (meta.kind === "duo" && meta.id) {
      const isHybrid = !!meta.hybrid;
      const d = duoInfo(meta.id, isHybrid);
      const tip = runeTooltipHtml({
        name: d.name,
        img: d.img,
        badge: t(isHybrid ? "FUF.Grimoire.hybridDuos" : "FUF.Grimoire.duos"),
        sequence: d.elements,
        detail: d.detail,
        junction: isHybrid ? t("FUF.Grimoire.hybridDuoReq") : ""
      });
      return html`<li><button type="button" class="fuf-doc-link is-compact${isHybrid ? " is-hybrid" : ""}" data-action="openRune" data-uuid="${d.uuid}" data-tooltip-html="${tip}" data-tooltip-class="fuf-rune-tip"><img class="fuf-doc-icon" src="${d.img}" alt="">${
        isHybrid ? html`<i class="fa-solid fa-atom fuf-hybrid-mark" inert></i>` : ""
      }<span>${d.name}</span></button><span>${d.brief}</span></li>`;
    }
    const detail = linesOf(effect.description);
    const tip = runeTooltipHtml({ name: effect.name, img: effect.img, detail, clickable: false });
    return html`<li><span class="fuf-doc-link is-static" data-tooltip-html="${tip}" data-tooltip-class="fuf-rune-tip">${
      effect.img ? html`<img class="fuf-doc-icon" src="${effect.img}" alt="">` : ""
    }<span>${effect.name}</span></span><span>${detail.split("\n")[0]}</span></li>`;
  })}</ul>`;
}

// Map de id pra ordem mostrada; showHeading=false evita título duplicado no catálogo oficial
export function coreTray(cores, chosen, { action = "pickCore", detail = true, showHeading = true } = {}) {
  const title = t("FUF.Cores.title");
  const single = [...chosen.keys()].at(-1);
  const shown = cores.find(c => c.item.id === single);
  return html`${showHeading ? heading(title, game.user.isGM ? iconButton("makeCore", "fa-solid fa-plus", t("FUF.Cores.make")) : "") : ""}
    ${
      cores.length
        ? html`<div class="fuf-tray" role="listbox" aria-label="${title}"${chosen.size > 1 ? html` aria-multiselectable="true"` : ""} data-roving="grid" data-scroll="cores">${cores.map(
            ({ item, core, disabled }) => {
              const on = chosen.has(item.id);
              return html`<button type="button" role="option" class="fuf-core${on ? " is-on" : ""}" aria-selected="${String(on)}" draggable="true" data-action="${action}" data-id="${item.id}" data-drag-core="${item.id}" aria-label="${`${item.name}: ${coreLine(core)}`}" data-tooltip="${`${item.name}: ${coreLine(core)}`}"${disabled ? raw(" disabled") : ""}>${gem(core, { size: 38 })}<small>${tierName(core.tier)}</small>${
                chosen.get(item.id)
                  ? html`<b class="fuf-core-order">${chosen.get(item.id)}</b>`
                  : quantityOf(item) > 1
                    ? html`<span class="fuf-core-count">×${quantityOf(item)}</span>`
                    : ""
              }</button>`;
            }
          )}</div>${detail && shown ? coreDetail(shown) : ""}`
        : noCores()
    }`;
}

export const noCores = () =>
  game.user.isGM
    ? empty(
        "fa-regular fa-gem",
        t("FUF.Empty.cores.title"),
        t("FUF.Empty.cores.gm"),
        button("makeCore", "fa-solid fa-plus", t("FUF.Cores.make"))
      )
    : empty("fa-regular fa-gem", t("FUF.Empty.cores.title"), t("FUF.Empty.cores.player"));

// cartão de espécime do núcleo com micro-barras de Pureza e Instabilidade
function coreDetail({ item, core }) {
  const instabTone = core.instability >= 0.3 ? "tone-danger" : core.instability >= 0.15 ? "tone-gold" : "tone-ok";
  return html`<div class="fuf-core-detail">
    <div class="fuf-core-head">
      ${gem(core, { size: 32, icon: false })}
      <div class="fuf-core-title"><strong>${item.name}</strong><p>${coreLine(core)}</p></div>
    </div>
    <dl class="fuf-core-meters">
      <div class="fuf-core-stat tone-info" data-tooltip="${t("FUF.Core.purityHint")}">
        <span class="fuf-core-stat-row"><dt>${t("FUF.Core.purity")}</dt><dd>${percent(core.purity)}</dd></span>
        <span class="fuf-microbar" aria-hidden="true"><span style="--value:${Math.min(1, core.purity).toFixed(2)}"></span></span>
      </div>
      <div class="fuf-core-stat ${instabTone}" data-tooltip="${t("FUF.Core.instabilityHint")}">
        <span class="fuf-core-stat-row"><dt>${t("FUF.Core.instability")}</dt><dd>${percent(core.instability)}</dd></span>
        <span class="fuf-microbar" aria-hidden="true"><span style="--value:${Math.min(1, core.instability).toFixed(2)}"></span></span>
      </div>
    </dl>
  </div>`;
}

export function offerList(offers, quality) {
  const activeCount = offers.filter(o => !o.disabled).length;
  return html`${heading(t("FUF.Offers.title"), html`<span class="fuf-count-pill">${activeCount}</span>`)}<div class="fuf-offers" role="listbox" aria-label="${t("FUF.Offers.title")}" data-roving data-scroll="offers">${offers.map(
    o => html`
    <button type="button" role="option" class="fuf-offer${o === quality ? " is-on" : ""}${o.recommended ? " is-rec" : ""}" aria-selected="${String(o === quality)}" data-action="pickQuality" data-id="${o.id}"${o.disabled ? raw(" disabled") : ""}>
      <i class="${o.icon}" inert></i><span class="fuf-row-text"><span class="fuf-row-name"><span>${o.name}</span><span class="fuf-offer-badges">${
        o.recommended
          ? html`<span class="fuf-offer-rec" data-tooltip="${t("FUF.Offers.recommended")}" role="img" aria-label="${t("FUF.Offers.recommended")}"><i class="fa-solid fa-star" inert></i></span>`
          : ""
      }${
        o.trigger
          ? html`<i class="fa-solid fa-bolt fuf-trigger" data-tooltip="${t("FUF.Offers.trigger")}" role="img" aria-label="${t("FUF.Offers.trigger")}"></i>`
          : ""
      }</span></span><small>${o.disabled || o.summary}</small></span>
    </button>`
  )}</div>`;
}

// tier do núcleo (1 Brasa .. 4 Inferno), mais um por complicação até 7 (Apoteose). Modo acessível fica no nível 0 (Centelha).
export function challengeOf(core, ...extras) {
  if (setting(SETTINGS.ACCESSIBLE)) return 0;
  const fixed = setting(SETTINGS.CHALLENGE);
  const raw = fixed === "auto" ? (core?.tier ?? 1) + extras.filter(Boolean).length : Number(fixed);
  return Math.max(0, Math.min(CHALLENGES - 1, Number.isFinite(raw) ? raw : 1));
}

function plannedGameId(core) {
  const choice = setting(SETTINGS.GAME_CHOICE);
  const ids = Object.keys(GAMES);
  if (choice === "random") return null;
  if (ids.includes(choice)) return choice;
  return SPECIES[core?.species]?.game ?? ids[0];
}

// calcula dificuldade base, desbloqueio por atributos do personagem (d10 = -1, d12 = -2, conjunto veterano = -1 extra) e nível escolhido
export function challengePlan({ actor, core, base = null, extras = [], pick = null }) {
  if (setting(SETTINGS.ACCESSIBLE)) {
    return { base: 0, min: 0, level: 0, relief: 0, fixed: true, attr: null, die: 8, totalDice: 32, statRelief: 0, vetRelief: 0 };
  }
  const fixedSetting = setting(SETTINGS.CHALLENGE);
  const rawBase = fixedSetting === "auto" ? (base ?? (core?.tier ?? 1) + extras.filter(Boolean).length) : Number(fixedSetting);
  const clampedBase = Math.max(0, Math.min(CHALLENGES - 1, Number.isFinite(rawBase) ? rawBase : 1));
  const gameId = core ? plannedGameId(core) : null;
  const attr = gameId ? (GAMES[gameId]?.attribute ?? "dex") : null;
  const stats = actor ? statsOf(actor) : { dex: 8, ins: 8, mig: 8, wlp: 8 };
  const totalDice = Object.values(stats).reduce((sum, n) => sum + Number(n || 6), 0);
  const die = attr ? (stats[attr] ?? 8) : Math.max(6, Math.min(12, Math.floor(totalDice / 8) * 2));
  const statRelief = die >= 12 ? 2 : die >= 10 ? 1 : 0;
  const vetRelief = totalDice >= 38 && die >= 10 ? 1 : 0;
  const relief = fixedSetting === "auto" ? Math.min(3, statRelief + vetRelief) : 0;
  const min = Math.max(0, clampedBase - relief);
  const level = fixedSetting !== "auto" ? clampedBase : Number.isInteger(pick) ? Math.max(min, Math.min(CHALLENGES - 1, pick)) : min;
  return { base: clampedBase, min, level, relief, fixed: fixedSetting !== "auto", attr, die, totalDice, statRelief, vetRelief };
}

export const challengeFlames = level =>
  html`<span class="fuf-flames" inert>${Array.from(
    { length: CHALLENGES },
    (_, i) => html`<i class="fa-solid fa-fire${i <= level ? " is-lit" : ""}${i >= CHALLENGES - 2 ? " is-apex-flame" : ""}"></i>`
  )}</span>`;

export const challengeBadge = level =>
  html`<span class="fuf-challenge" data-tooltip="${t("FUF.Challenge.hint")}"><span>${t("FUF.Challenge.label")}</span><b>${t(`FUF.Challenge.${level}`)}</b>${challengeFlames(level)}</span>`;

export function challengeControl(plan) {
  if (!plan || plan.fixed) return challengeBadge(plan?.level ?? 0);
  const attrName = plan.attr ? t(ATTR_LABEL[plan.attr]) : t("FUF.Challenge.avgAttr");
  const options = Array.from({ length: CHALLENGES }, (_, lv) => {
    const name = t(`FUF.Challenge.${lv}`);
    if (lv < plan.min) {
      const gap = plan.base - lv;
      const req = gap === 1 ? `${attrName} d10` : gap === 2 ? `${attrName} d12` : `${attrName} d12+`;
      return { value: String(lv), label: `🔒 ${name} (${req})`, disabled: true };
    }
    if (lv < plan.base) return { value: String(lv), label: `${name} (${attrName} d${plan.die})` };
    if (lv === plan.base) return { value: String(lv), label: plan.relief > 0 ? `${name} (${t("FUF.Challenge.baseTag")})` : name };
    return { value: String(lv), label: `${name} (+${lv - plan.base})` };
  });
  const tip =
    plan.relief > 0
      ? t("FUF.Challenge.statHint", {
          base: t(`FUF.Challenge.${plan.base}`),
          min: t(`FUF.Challenge.${plan.min}`),
          attr: attrName,
          die: plan.die,
          relief: plan.relief
        })
      : t("FUF.Challenge.unlockHint", { attr: attrName, die: plan.die });
  return html`<label class="fuf-challenge is-picker" data-tooltip="${tip}"><span>${t("FUF.Challenge.label")}</span>${select(
    { field: "challengePick" },
    options,
    String(plan.level)
  )}${challengeFlames(plan.level)}${
    plan.relief > 0 || plan.die >= 10
      ? html`<span class="fuf-stat-relief${plan.die >= 12 ? " is-apex" : ""}">${attrName} d${plan.die}${plan.relief > 0 ? ` −${plan.relief}` : ""}</span>`
      : ""
  }</label>`;
}

export function ladder(ranks, { fail, reached = null, actor = null } = {}) {
  const cap = GRADES[gradeCap(actor)].min;
  const rows = [["fail", fail], ...Object.entries(ranks)];
  return html`<div class="fuf-ladder"><table><caption class="fuf-sr">${t("FUF.Ladder.caption")}</caption><tbody>${rows.map(
    ([grade, text]) => html`
    <tr class="${gradeTone(grade)}${grade === reached ? " is-reached" : ""}${GRADES[grade].min > cap ? " is-locked" : ""}"><th scope="row">${gradeName(grade)}</th><td class="fuf-ladder-min">${
      grade === "fail"
        ? t("FUF.Ladder.below", { max: GRADES.normal.min - 1 })
        : GRADES[grade].min > cap
          ? html`<i class="fa-solid fa-lock" inert></i>${t("FUF.Ladder.level", { level: GRADES[grade].level })}`
          : `${GRADES[grade].min}+`
    }</td><td>${text}</td></tr>`
  )}</tbody></table></div>`;
}

// só o mestre consegue ligar
export const triggersOff = () =>
  !game.user.isGM || game.settings.get(SYSTEM_ID, "optionAutomationRuleElements")
    ? ""
    : html`<p class="fuf-notice" role="note"><i class="fa-solid fa-bolt" inert></i><span>${t("FUF.Triggers.off")}</span>${button("openAutomation", "", t("FUF.Triggers.open"), {}, { kind: "quiet" })}</p>`;
export function openAutomation() {
  const Menu = game.settings.menus.get(`${SYSTEM_ID}.automationOptions`).type;
  return new Menu().render({ force: true });
}

function gameSelect(core) {
  const species = SPECIES[core?.species]?.game;
  const current = setting(SETTINGS.GAME_CHOICE);
  const options = [
    {
      value: "species",
      label: species ? t("FUF.Choice.speciesNamed", { game: t(`FUF.Game.${species}.name`) }) : t("FUF.Choice.species")
    },
    { value: "random", label: t("FUF.Choice.random") },
    ...Object.keys(GAMES).map(id => ({ value: id, label: t(`FUF.Game.${id}.name`) }))
  ];
  const currentLabel = options.find(o => o.value === current)?.label ?? options[0].label;
  return html`<label class="fuf-game-choice" data-tooltip="${currentLabel}"><span>${t("FUF.Choice.label")}</span>${select({ field: "gameChoice" }, options, current)}</label>`;
}

export function chooseGame(core) {
  const choice = setting(SETTINGS.GAME_CHOICE);
  const ids = Object.keys(GAMES);
  if (choice === "random") return ids[Math.floor(Math.random() * ids.length)];
  if (ids.includes(choice)) return choice;
  return SPECIES[core.species]?.game ?? ids[0];
}

// hint: falta escolher algo, não é erro; separa parâmetros de minigame (setup) dos botões de ação (cta)
export function actionBar({ actor, cost = null, check = null, note = "", core = null, level = null, plan = null, direct = false, extra = "", primary }) {
  const blocked = check && !check.ok;
  const have = zenitOf(actor);
  return html`<div class="fuf-bar-info">
      ${
        cost?.zenit
          ? html`<p class="fuf-cost${cost.zenit > have ? " is-short" : ""}"><i class="fa-solid fa-coins" inert></i><strong>${money(cost.zenit)}</strong> <span>${t("FUF.Bar.have", { zenit: have })}</span></p>`
          : cost
            ? html`<p class="fuf-cost"><i class="fa-solid fa-coins" inert></i><span>${cost.reason || t("FUF.Bar.free")}</span></p>`
            : ""
      }${extra}
      ${
        blocked && check.hint
          ? html`<p class="fuf-bar-note"><i class="fa-solid fa-circle-info" inert></i><span>${check.hint}</span></p>`
          : blocked
            ? html`<p class="fuf-bar-note tone-danger" role="status"><i class="fa-solid fa-circle-exclamation" inert></i><span>${check.error}</span></p>`
            : (check?.warnings?.length ? check.warnings : note ? [note] : [])
                .slice(0, 2)
                .map(w => html`<p class="fuf-bar-note"><i class="fa-solid fa-circle-info" inert></i><span>${w}</span></p>`)
      }
    </div>
    <div class="fuf-bar-actions">
      ${
        core
          ? html`<div class="fuf-bar-setup">${plan ? challengeControl(plan) : level === null ? "" : challengeBadge(level)}${gameSelect(core)}</div>`
          : ""
      }
      <div class="fuf-bar-cta">
        ${core ? button("train", "fa-solid fa-dumbbell", t("FUF.Bar.train"), {}, { kind: "quiet", tooltip: t("FUF.Bar.trainHint") }) : ""}
        ${direct && game.user.isGM ? button("direct", "fa-solid fa-hand-sparkles", t("FUF.Bar.direct"), {}, { kind: "quiet", disabled: blocked, tooltip: t("FUF.Bar.directHint") }) : ""}
        ${button(primary.action, primary.icon, primary.label, {}, { kind: primary.danger ? "danger" : "primary", disabled: blocked || primary.disabled })}
      </div>
    </div>`;
}
