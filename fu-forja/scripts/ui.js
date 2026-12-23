import { MODULE_ID, ELEMENTS, GRADES, SPECIES } from "./constants.js";
import { html, raw, t, escapeHTML } from "./util.js";
import { rgb, hex, mix } from "./color.js";

const flag = (name, on) => (on ? raw(` ${name}`) : "");
export const data = attrs =>
  raw(
    Object.entries(attrs ?? {})
      .filter(([, v]) => v !== undefined && v !== null && v !== false)
      .map(([k, v]) => ` data-${k}="${escapeHTML(v)}"`)
      .join("")
  );

// attrs vira data-*
export const button = (action, icon, label, attrs, { kind = "", disabled = false, tooltip = "" } = {}) =>
  html`<button type="button" class="fuf-btn${kind ? ` is-${kind}` : ""}" data-action="${action}"${data(attrs)}${tooltip ? html` data-tooltip="${tooltip}"` : ""}${flag("disabled", disabled)}>${icon ? html`<i class="${icon}" inert></i>` : ""}<span>${label}</span></button>`;

export const iconButton = (action, icon, label, attrs) =>
  html`<button type="button" class="fuf-icon" data-action="${action}" aria-label="${label}" data-tooltip${data(attrs)}><i class="${icon}" inert></i></button>`;

export const heading = (text, extra = "") => html`<header class="fuf-heading"><h3>${text}</h3>${extra}</header>`;

export const empty = (icon, title, text, action = "") =>
  html`<div class="fuf-empty"><i class="${icon}" inert></i><strong>${title}</strong><p>${text}</p>${action}</div>`;

export const portrait = (img, size = 32) =>
  html`<img class="fuf-portrait" style="--size:${size}px" src="${img}" alt="" loading="lazy" decoding="async">`;

export const searchKey = (...parts) =>
  parts
    .flat()
    .filter(Boolean)
    .join(" ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

let uid = 0;
export function field(label, control) {
  const id = `${MODULE_ID}-f${++uid}`;
  return html`<div class="fuf-field"><label for="${id}">${label}</label>${raw(String(control).replace(/<(input|select|textarea)\b/, `<$1 id="${id}"`))}</div>`;
}
export const select = (attrs, options, value) =>
  html`<select${data(attrs)}>${options.map(
    o =>
      html`<option value="${o.value}"${flag("selected", String(o.value) === String(value))}${flag("disabled", o.disabled)}>${o.label}</option>`
  )}</select>`;

// tier = corte, pureza = miolo mais claro, instabilidade = trinca
const CUTS = {
  1: [
    [-0.2, -0.98],
    [0.5, -0.62],
    [0.72, 0.28],
    [0.16, 0.98],
    [-0.52, 0.66],
    [-0.74, -0.3]
  ],
  2: [
    [-0.42, -0.95],
    [0.42, -0.95],
    [0.86, -0.45],
    [0.86, 0.45],
    [0.42, 0.95],
    [-0.42, 0.95],
    [-0.86, 0.45],
    [-0.86, -0.45]
  ],
  3: Array.from({ length: 10 }, (_, i) => [Math.sin((i * Math.PI) / 5) * 0.97, -Math.cos((i * Math.PI) / 5) * 0.97]),
  4: Array.from({ length: 16 }, (_, i) => [
    Math.sin((i * Math.PI) / 8) * (i % 2 ? 0.8 : 1),
    -Math.cos((i * Math.PI) / 8) * (i % 2 ? 0.8 : 1)
  ])
};
const WHITE = [255, 255, 255];
const NIGHT = [12, 10, 22];
const drawn = new Map();

function gemArt({ tier, element, echo, hybrid, purity, instability }) {
  const base = rgb(ELEMENTS[element].color);
  const glow = rgb(ELEMENTS[element].glow);
  const second = hybrid && echo ? rgb(ELEMENTS[echo].color) : base;
  const outer = CUTS[tier] ?? CUTS[1];
  const table = outer.map(([x, y]) => [x * 0.54, y * 0.54 - 0.03]);
  const at = ([x, y]) => `${(50 + x * 47).toFixed(1)} ${(50 + y * 47).toFixed(1)}`;
  const facets = outer.map((point, i) => {
    const next = (i + 1) % outer.length;
    const [mx, my] = [(point[0] + outer[next][0]) / 2, (point[1] + outer[next][1]) / 2];
    // luz de cima, à esquerda
    const light = (-mx * 0.55 - my * 0.85) * 0.5 + 0.5;
    const own = mx > 0 ? second : base;
    const color = light > 0.5 ? mix(own, glow, (light - 0.5) * 1.3) : mix(own, NIGHT, (0.5 - light) * 1.15);
    return `<path d="M${at(point)}L${at(outer[next])}L${at(table[next])}L${at(table[i])}Z" fill="${hex(color)}"/>`;
  });
  const face = mix(base, glow, 0.25 + purity * 0.45);
  const crack =
    instability >= 0.2
      ? `<path d="M${at([0.62, -0.7])}L${at([0.3, -0.3])}L${at([0.46, -0.08])}L${at([0.12, 0.34])}" fill="none" stroke="${hex(mix(glow, WHITE, 0.6))}" stroke-width="2.6"/>`
      : "";
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${facets.join("")}<path d="M${table.map(at).join("L")}Z" fill="${hex(face)}"/><path d="M${at(table[0])}L${at(table[1])}L${at([table[1][0] * 0.2, 0])}L${at(table.at(-1))}Z" fill="${hex(mix(face, WHITE, 0.4))}" fill-opacity=".55"/>${crack}<path d="M${outer.map(at).join("L")}Z" fill="none" stroke="${hex(mix(base, NIGHT, 0.62))}" stroke-width="3" stroke-linejoin="round"/></svg>`;
}

export function gem(core, { size = 40, icon = size >= 26 } = {}) {
  const key = [core.tier, core.element, core.echo, core.hybrid, Math.round(core.purity * 10), core.instability >= 0.2].join();
  if (!drawn.has(key)) drawn.set(key, gemArt(core));
  return html`<span class="fuf-gem" style="--size:${size}px;--gem:${ELEMENTS[core.element].color};--glow:${ELEMENTS[core.element].glow}">${raw(drawn.get(key))}${
    icon ? html`<i class="${ELEMENTS[core.element].icon}" inert></i>` : ""
  }</span>`;
}

export const elementName = key => t(ELEMENTS[key].label);
export const tierName = tier => t("FUF.Core.tier", { tier });
export const percent = value => `${Math.round(value * 100)}%`;
export const coreLine = core =>
  [
    core.hybrid && core.echo ? `${elementName(core.element)} + ${elementName(core.echo)}` : elementName(core.element),
    tierName(core.tier),
    t(SPECIES[core.species]?.label ?? "FU.Monster")
  ].join(", ");

export function pips(forge, { size = 13 } = {}) {
  return html`<span class="fuf-pips" role="img" aria-label="${pipsLabel(forge)}">${Array.from(
    { length: forge.slots },
    (_, i) =>
      html`${i ? html`<span class="fuf-pip-link${forge.links[i - 1] ? " is-on" : ""}"></span>` : ""}${
        forge.sockets[i] ? gem(forge.sockets[i].core, { size, icon: false }) : html`<span class="fuf-pip" style="--size:${size}px"></span>`
      }`
  )}</span>`;
}
function pipsLabel(forge) {
  const used = forge.sockets.filter(Boolean);
  if (!used.length) return t("FUF.Pips.empty", { count: forge.slots });
  return t("FUF.Pips.used", { used: used.length, count: forge.slots, list: used.map(s => elementName(s.core.element)).join(", ") });
}

export const gradeName = grade => t(GRADES[grade].label);
export const gradeTone = grade => `tone-${GRADES[grade].tone}`;

// elemento em vez de string: o Foundry remove svg de string
const dialogBody = content => Object.assign(document.createElement("div"), { innerHTML: `<div class="fuf-dialog-body">${content}</div>` });

export async function confirm(title, content, { yes, no, danger = false } = {}) {
  return (
    (await foundry.applications.api.DialogV2.confirm({
      classes: ["fuf-app", "fuf-dialog", ...(danger ? ["is-danger"] : [])],
      window: { title },
      position: { width: 420 },
      content: dialogBody(content),
      rejectClose: false,
      ...(yes ? { yes: { label: yes } } : {}),
      no: { label: no ?? t("FUF.Cancel") }
    })) === true
  );
}

// null se cancelou
export async function formDialog({ title, icon, body, ok, width = 460, render }) {
  const result = await foundry.applications.api.DialogV2.wait({
    classes: ["fuf-app", "fuf-dialog"],
    window: { title, icon },
    position: { width },
    rejectClose: false,
    content: dialogBody(body),
    buttons: [
      {
        action: "ok",
        label: ok,
        icon: "fa-solid fa-check",
        default: true,
        callback: (event, target) => Object.fromEntries(new FormData(target.form))
      },
      { action: "cancel", label: t("FUF.Cancel"), icon: "fa-solid fa-xmark", callback: () => false }
    ],
    render: (event, dialog) => render?.(dialog.element ?? dialog)
  });
  // sem callback o Foundry devolve o nome da action
  return result && typeof result === "object" ? result : null;
}
