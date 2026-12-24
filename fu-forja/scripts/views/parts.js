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
import { gradeCap } from "../rules/index.js";

const MILESTONES = [
  { at: 5, key: "link1", done: forge => forge.links[0] },
  { at: 12, key: "slot2", done: forge => forge.slots >= 2 },
  { at: 25, key: "slot3", done: forge => forge.slots >= 3 },
  { at: 40, key: "link2", done: forge => forge.links[1] }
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
const GAUGE = { from: 156, sweep: 228, max: 40 };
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
    <p class="fuf-soft">${resonanceText(forge)}${
      forge.temper.heat
        ? html` <span class="fuf-heat" data-tooltip="${t("FUF.Heat.hint")}"><i class="fa-solid fa-fire-flame-curved" inert></i>${t("FUF.Heat.label", { heat: forge.temper.heat, points: forge.temper.heat * 3 })}</span>`
        : ""
    }</p></div>`;
}

const textOf = description =>
  Object.assign(document.createElement("template"), { innerHTML: description ?? "" }).content.textContent.trim();

// uma receita pode ter virado dois efeitos, mostra uma vez
export function effectLines(effects) {
  const seen = new Map();
  for (const effect of effects)
    if (effect.flags?.[MODULE_ID]?.[FLAGS.EFFECT]) seen.set(`${effect.name}${textOf(effect.description)}`, effect);
  return html`<ul class="fuf-effects">${[...seen.values()].map(
    effect => html`<li><strong>${effect.name}</strong><span>${textOf(effect.description)}</span></li>`
  )}</ul>`;
}

// Map de id pra ordem mostrada
export function coreTray(cores, chosen, { action = "pickCore", detail = true } = {}) {
  const title = t("FUF.Cores.title");
  const single = [...chosen.keys()].at(-1);
  const shown = cores.find(c => c.item.id === single);
  return html`${heading(title, game.user.isGM ? iconButton("makeCore", "fa-solid fa-plus", t("FUF.Cores.make")) : "")}
    ${
      cores.length
        ? html`<div class="fuf-tray" role="listbox" aria-label="${title}"${chosen.size > 1 ? html` aria-multiselectable="true"` : ""} data-roving="grid" data-scroll="cores">${cores.map(
            ({ item, core, disabled }) => {
              const on = chosen.has(item.id);
              return html`<button type="button" role="option" class="fuf-core${on ? " is-on" : ""}" aria-selected="${String(on)}" draggable="true" data-action="${action}" data-id="${item.id}" data-drag-core="${item.id}" aria-label="${`${item.name}: ${coreLine(core)}`}" data-tooltip="${`${item.name}: ${coreLine(core)}`}"${disabled ? raw(" disabled") : ""}>${gem(core, { size: 42 })}<small>${tierName(core.tier)}</small>${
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

function coreDetail({ item, core }) {
  return html`<div class="fuf-core-detail"><strong>${item.name}</strong><p>${coreLine(core)}</p>
    <dl><div data-tooltip="${t("FUF.Core.purityHint")}"><dt>${t("FUF.Core.purity")}</dt><dd>${percent(core.purity)}</dd></div>
    <div data-tooltip="${t("FUF.Core.instabilityHint")}"><dt>${t("FUF.Core.instability")}</dt><dd>${percent(core.instability)}</dd></div></dl></div>`;
}

export function offerList(offers, quality) {
  return html`${heading(t("FUF.Offers.title"))}<div class="fuf-offers" role="listbox" aria-label="${t("FUF.Offers.title")}" data-roving data-scroll="offers">${offers.map(
    o => html`
    <button type="button" role="option" class="fuf-offer${o === quality ? " is-on" : ""}" aria-selected="${String(o === quality)}" data-action="pickQuality" data-id="${o.id}"${o.disabled ? raw(" disabled") : ""}>
      <i class="${o.icon}" inert></i><span class="fuf-row-text"><span class="fuf-row-name">${o.name}${
        o.trigger
          ? html` <i class="fa-solid fa-bolt fuf-trigger" data-tooltip="${t("FUF.Offers.trigger")}" role="img" aria-label="${t("FUF.Offers.trigger")}"></i>`
          : ""
      }</span><small>${o.disabled || o.summary}</small></span>
    </button>`
  )}</div>`;
}

// tier do núcleo, mais um por complicação (item já encantado, efeito com gatilho). O modo acessível fica no nível 0.
export function challengeOf(core, ...extras) {
  if (setting(SETTINGS.ACCESSIBLE)) return 0;
  const fixed = setting(SETTINGS.CHALLENGE);
  return fixed === "auto" ? Math.min(CHALLENGES - 1, core.tier - 1 + extras.filter(Boolean).length) : Number(fixed);
}

export const challengeBadge = level =>
  html`<span class="fuf-challenge" data-tooltip="${t("FUF.Challenge.hint")}"><span>${t("FUF.Challenge.label")}</span><b>${t(`FUF.Challenge.${level}`)}</b><span class="fuf-flames" inert>${Array.from(
    { length: CHALLENGES },
    (_, i) => html`<i class="fa-solid fa-fire${i <= level ? " is-lit" : ""}"></i>`
  )}</span></span>`;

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
  return html`<label class="fuf-game-choice"><span>${t("FUF.Choice.label")}</span>${select(
    { field: "gameChoice" },
    [
      {
        value: "species",
        label: species ? t("FUF.Choice.speciesNamed", { game: t(`FUF.Game.${species}.name`) }) : t("FUF.Choice.species")
      },
      { value: "random", label: t("FUF.Choice.random") },
      ...Object.keys(GAMES).map(id => ({ value: id, label: t(`FUF.Game.${id}.name`) }))
    ],
    setting(SETTINGS.GAME_CHOICE)
  )}</label>`;
}

export function chooseGame(core) {
  const choice = setting(SETTINGS.GAME_CHOICE);
  const ids = Object.keys(GAMES);
  if (choice === "random") return ids[Math.floor(Math.random() * ids.length)];
  if (ids.includes(choice)) return choice;
  return SPECIES[core.species]?.game ?? ids[0];
}

// hint: falta escolher algo, não é erro
export function actionBar({ actor, cost = null, check = null, note = "", core = null, level = null, direct = false, extra = "", primary }) {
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
          ? html`<p class="fuf-bar-note"><span>${check.hint}</span></p>`
          : blocked
            ? html`<p class="fuf-bar-note tone-danger" role="status"><i class="fa-solid fa-circle-exclamation" inert></i><span>${check.error}</span></p>`
            : (check?.warnings?.length ? check.warnings : note ? [note] : [])
                .slice(0, 2)
                .map(w => html`<p class="fuf-bar-note"><span>${w}</span></p>`)
      }
    </div>
    <div class="fuf-bar-actions">
      ${
        core
          ? html`${level === null ? "" : challengeBadge(level)}${gameSelect(core)}${button("train", "fa-solid fa-dumbbell", t("FUF.Bar.train"), {}, { kind: "quiet", tooltip: t("FUF.Bar.trainHint") })}`
          : ""
      }
      ${direct && game.user.isGM ? button("direct", "fa-solid fa-hand-sparkles", t("FUF.Bar.direct"), {}, { kind: "quiet", disabled: blocked, tooltip: t("FUF.Bar.directHint") }) : ""}
      ${button(primary.action, primary.icon, primary.label, {}, { kind: primary.danger ? "danger" : "primary", disabled: blocked || primary.disabled })}
    </div>`;
}
