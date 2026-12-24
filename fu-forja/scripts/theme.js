// Monta a paleta a partir do tema do sistema.
import { MODULE_ID, SYSTEM_ID } from "./constants.js";
import { rgb, hex, mix, luminance, contrast } from "./color.js";

// padrão do sistema, se faltar alguma
const SOURCE = Object.freeze({
  colorAppBodyPrimaryFill1: "#112929",
  colorAppBodyPrimaryFill2: "#25544f",
  colorAppBodyContent: "#ebf7af",
  colorAppHeaderFill1: "#23574b",
  colorAppHeaderFill2: "#011f13",
  colorAppHeaderContent: "#ebf7af",
  colorAppControlFill1: "#2b4a42",
  colorAppControlBorder: "#148782",
  colorMiscBorderHighlight: "#e03a3a"
});
const STYLE_ID = `${MODULE_ID}-theme`;
const SCOPE = ":is(.fuf-app, .fuf-ui, #fuf-x)";
const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];

// #rgb, #rrggbb ou #rrggbbaa
function parse(value) {
  const s = String(value ?? "")
    .trim()
    .replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(s)) return rgb(`#${[...s].map(c => c + c).join("")}`);
  return /^[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(s) ? rgb(`#${s.slice(0, 6)}`) : null;
}

// anda até o target só o necessário pro contraste
function readable(color, others, min, target) {
  let c = color;
  for (let i = 0; i < 24 && others.some(o => contrast(luminance(c), luminance(o)) < min); i++) c = mix(c, target, 0.12);
  return c;
}

export function buildPalette(theme) {
  const c = Object.fromEntries(Object.entries(SOURCE).map(([key, fallback]) => [key, parse(theme?.[key]) ?? rgb(fallback)]));
  const light = luminance(c.colorAppBodyPrimaryFill1) > 0.35;
  const [strong, deep] = light ? [BLACK, WHITE] : [WHITE, BLACK];
  const ground = readable(c.colorAppBodyPrimaryFill1, [strong], 8, deep);
  const panel = readable(mix(ground, c.colorAppBodyPrimaryFill2, 0.6), [strong], 9, deep);
  const raised = readable(c.colorAppControlFill1, [strong], 7, deep);
  const surfaces = [ground, panel, raised];
  const text = readable(c.colorAppBodyContent, surfaces, 6.5, strong);
  const accent = readable(c.colorMiscBorderHighlight, [ground, panel], 4.5, strong);
  // fundo da linha selecionada
  const chosen = [ground, panel].map(o => mix(o, accent, 0.2));
  const legible = [...surfaces, ...chosen];
  const headDark = luminance(c.colorAppHeaderContent) > 0.18;
  const [headA, headB] = [c.colorAppHeaderFill1, c.colorAppHeaderFill2].map(fill =>
    readable(fill, [c.colorAppHeaderContent], 4.5, headDark ? BLACK : WHITE)
  );
  const tone = (dark, bright) => readable(rgb(light ? dark : bright), legible, 4.6, strong);
  const out = {
    ground,
    panel,
    raised,
    line: readable(c.colorAppControlBorder, [panel], 2, strong),
    accent,
    bright: readable(accent, legible, 5, strong),
    text,
    soft: readable(mix(text, ground, 0.3), legible, 4.7, strong),
    field: light ? mix(ground, WHITE, 0.6) : mix(ground, BLACK, 0.4),
    danger: tone("#a3281c", "#ff9d85"),
    ok: tone("#1f6b47", "#8fd3b0"),
    info: tone("#2a5a8c", "#93c4f0"),
    epic: tone("#6a3a94", "#cfa9f2"),
    hover: readable(mix(raised, text, 0.14), [strong], 5.5, deep),
    strong,
    headA,
    headB,
    headText: readable(c.colorAppHeaderContent, [headA, headB], 4.5, headDark ? WHITE : BLACK),
    empty: mix(ground, text, light ? 0.2 : 0.17)
  };
  return { mode: light ? "light" : "dark", ...Object.fromEntries(Object.entries(out).map(([key, value]) => [key, hex(value)])) };
}

const css = colors =>
  `${SCOPE}{${Object.entries(colors)
    .map(([key, value]) => `--fuf-${key.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}:${value};`)
    .join("")}}`;

let systemTheme = null;
let current = null;
let applied = "";
const listeners = new Set();

function currentTheme() {
  if (systemTheme) return systemTheme;
  try {
    // tema pessoal
    if (game.settings.settings.has(`${SYSTEM_ID}.themePersonal`) && (game.user.isGM || game.settings.get(SYSTEM_ID, "themePlayerChoice"))) {
      const personal = game.settings.get(SYSTEM_ID, "themePersonal");
      if (personal?.colorAppBodyPrimaryFill1) return personal;
    }
    return game.settings.get(SYSTEM_ID, "theme");
  } catch {
    return null; // versão do sistema sem temas
  }
}

function applyTheme() {
  const colors = buildPalette(currentTheme());
  const text = css(colors);
  if (text === applied) return;
  applied = text;
  current = colors;
  let style = document.getElementById(STYLE_ID);
  if (!style) document.head.append((style = Object.assign(document.createElement("style"), { id: STYLE_ID })));
  style.textContent = text;
  for (const listener of listeners) listener(colors);
}

export const palette = () => (current ??= buildPalette(currentTheme()));

export function onTheme(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function initTheme() {
  applyTheme();
  // dispara também na prévia do menu de temas
  Hooks.on("projectfu.themeApplied", theme => {
    systemTheme = theme;
    applyTheme();
  });
  Hooks.on("updateSetting", setting => {
    if (setting.key !== `${SYSTEM_ID}.theme`) return;
    systemTheme = null;
    applyTheme();
  });
}
