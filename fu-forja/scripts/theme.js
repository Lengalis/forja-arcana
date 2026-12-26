// Monta a paleta a partir do tema do sistema (compatível com temas claros, escuros e personalizados do projectfu).
import { MODULE_ID, SYSTEM_ID } from "./constants.js";
import { rgb, hex, rgbTriplet, mix, luminance, contrast } from "./color.js";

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
// inclui #tooltip.fuf-rune-tip para que o mini-popup flutuante no body herde o tema ativo do Fabula Ultima
const SCOPE = ":is(.fuf-app, .fuf-ui, #tooltip.fuf-rune-tip, #fuf-x)";
const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];

// #rgb, #rrggbb, #rrggbbaa ou rgb(r, g, b)
function parse(value) {
  const raw = String(value ?? "").trim();
  const rgbMatch = raw.match(/^rgba?\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)/i);
  if (rgbMatch) return rgbMatch.slice(1, 4).map(Number);
  const s = raw.replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(s)) return rgb(`#${[...s].map(c => c + c).join("")}`);
  return /^[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(s) ? rgb(`#${s.slice(0, 6)}`) : null;
}

// anda até o target só o necessário pro contraste WCAG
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
  const field = light ? mix(ground, WHITE, 0.6) : mix(ground, BLACK, 0.4);

  // hierarquia de 3 níveis (canvas -> barras laterais -> cartões elevados) com contraste garantido em claro e escuro
  let surface = light ? mix(ground, WHITE, 0.72) : readable(mix(panel, raised, 0.55), [strong], 7.5, deep);
  if (!light && luminance(surface) - luminance(ground) < 0.015) surface = mix(ground, WHITE, 0.07);
  let surfaceAlt = light ? mix(panel, BLACK, 0.035) : mix(ground, BLACK, 0.24);
  if (light && luminance(ground) - luminance(surfaceAlt) < 0.02) surfaceAlt = mix(ground, BLACK, 0.05);

  const surfaces = [ground, panel, raised, surface, surfaceAlt];
  const text = readable(c.colorAppBodyContent, [...surfaces, field], 6.5, strong);
  const accent = readable(c.colorMiscBorderHighlight, [ground, panel, surface, surfaceAlt], 4.5, strong);

  // ouro real para Escolhidos / Apex / Mítico (WCAG >= 4.8:1 em qualquer tema)
  const goldTintBase = light ? rgb("#e5a928") : rgb("#f2c75c");
  const goldWashSolid = mix(surface, goldTintBase, light ? 0.13 : 0.14);
  const chosen = [ground, panel, surface].map(o => mix(o, accent, light ? 0.14 : 0.2));
  const legible = [...surfaces, field, ...chosen, goldWashSolid];

  const headDark = luminance(c.colorAppHeaderContent) > 0.18;
  const [headA, headB] = [c.colorAppHeaderFill1, c.colorAppHeaderFill2].map(fill =>
    readable(fill, [c.colorAppHeaderContent], 4.5, headDark ? BLACK : WHITE)
  );
  const headText = readable(c.colorAppHeaderContent, [headA, headB], 4.5, headDark ? WHITE : BLACK);
  const headStrong = headDark ? WHITE : BLACK;
  const headSoft = readable(mix(headText, headA, 0.25), [headA, headB], 4.5, headStrong);
  const headGold = readable(rgb(headDark ? "#f5ce68" : "#804e00"), [headA, headB], 4.8, headStrong);

  const tone = (dark, bright) => readable(rgb(light ? dark : bright), legible, 4.8, strong);
  const gold = tone("#8a5700", "#f2c75c");
  const goldEdge = readable(rgb(light ? "#b87f10" : "#e3b23c"), [surface, ground], 2.8, strong);
  const warn = tone("#9c4d05", "#f5a956");

  const border = readable(mix(c.colorAppControlBorder, panel, 0.35), [surface, panel], 1.6, strong);
  const borderStrong = readable(c.colorAppControlBorder, [surface, field, ground], 3.1, strong);

  const primaryBg = text;
  const primaryText = ground;
  const primaryHover = readable(mix(text, accent, 0.28), [primaryText], 7, strong);

  const out = {
    ground,
    panel,
    raised,
    surface,
    surfaceAlt,
    line: readable(c.colorAppControlBorder, [panel], 2, strong),
    border,
    borderStrong,
    accent,
    bright: readable(accent, legible, 5, strong),
    gold,
    goldEdge,
    warn,
    text,
    soft: readable(mix(text, ground, 0.3), legible, 4.7, strong),
    field,
    danger: tone("#a3281c", "#ff9d85"),
    ok: tone("#1f6b47", "#8fd3b0"),
    info: tone("#2a5a8c", "#93c4f0"),
    epic: tone("#6a3a94", "#cfa9f2"),
    hover: readable(mix(raised, text, 0.14), [strong], 5.5, deep),
    strong,
    primaryBg,
    primaryHover,
    primaryText,
    headA,
    headB,
    headText,
    headSoft,
    headGold,
    empty: mix(ground, text, light ? 0.2 : 0.17)
  };

  const shadowInk = rgbTriplet(light ? mix(ground, BLACK, 0.82) : BLACK);
  const surfaceRgb = rgbTriplet(surface);
  const goldTintRgb = rgbTriplet(goldTintBase);

  return {
    mode: light ? "light" : "dark",
    headDark,
    shadowInk,
    surfaceRgb,
    goldTintRgb,
    ...Object.fromEntries(Object.entries(out).map(([key, value]) => [key, hex(value)]))
  };
}

const css = colors => {
  const light = colors.mode === "light";
  const hexEntries = Object.entries(colors)
    .filter(([k]) => !["headDark", "shadowInk", "surfaceRgb", "goldTintRgb"].includes(k))
    .map(([key, value]) => `--fuf-${key.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}:${value};`);

  const extra = [
    `--fuf-surface-card:rgb(${colors.surfaceRgb} / ${light ? "0.94" : "0.91"});`,
    `--fuf-wash:color-mix(in srgb, var(--fuf-accent) ${light ? "14%" : "22%"}, transparent);`,
    `--fuf-gold-wash:rgb(${colors.goldTintRgb} / ${light ? "0.13" : "0.14"});`,
    `--fuf-warn-wash:color-mix(in srgb, var(--fuf-warn) ${light ? "11%" : "16%"}, transparent);`,
    `--fuf-head-chip-bg:${colors.headDark ? "rgb(255 255 255 / 0.15)" : "rgb(0 0 0 / 0.10)"};`,
    `--fuf-focus-ring:color-mix(in srgb, var(--fuf-bright) ${light ? "26%" : "38%"}, transparent);`,
    `--fuf-shadow-ink:${colors.shadowInk};`,
    `--fuf-shadow-sm:${light ? `0 1px 2px rgb(${colors.shadowInk} / 0.08), 0 1px 3px rgb(${colors.shadowInk} / 0.06)` : "0 2px 6px rgb(0 0 0 / 0.36)"};`,
    `--fuf-shadow-md:${light ? `0 4px 12px rgb(${colors.shadowInk} / 0.11), 0 1px 3px rgb(${colors.shadowInk} / 0.06)` : "0 6px 18px rgb(0 0 0 / 0.48)"};`,
    `--fuf-shadow-lg:${light ? `0 12px 30px rgb(${colors.shadowInk} / 0.18), 0 2px 6px rgb(${colors.shadowInk} / 0.10)` : "0 12px 32px rgb(0 0 0 / 0.62)"};`,
    `--fuf-shadow-inset:${light ? `inset 0 1px 4px rgb(${colors.shadowInk} / 0.12)` : "inset 0 2px 8px rgb(0 0 0 / 0.42)"};`,
    `--fuf-shadow-bar:${light ? `0 -2px 10px rgb(${colors.shadowInk} / 0.07)` : "0 -4px 14px rgb(0 0 0 / 0.34)"};`,
    `--fuf-gem-shadow-a:${light ? "0.24" : "0.50"};`,
    `--fuf-disc-shadow-a:${light ? "0.16" : "0.40"};`,
    `--fuf-item-shadow-a:${light ? "0.22" : "0.45"};`,
    `--fuf-scene-opacity:${light ? "0.085" : "0.14"};`,
    `--fuf-scene-opacity-soft:${light ? "0.04" : "0.06"};`
  ];
  return `${SCOPE}{${hexEntries.join("")}${extra.join("")}}`;
};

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
    if (![`${SYSTEM_ID}.theme`, `${SYSTEM_ID}.themePersonal`, `${SYSTEM_ID}.themePlayerChoice`].includes(setting.key)) return;
    systemTheme = null;
    applyTheme();
  });
}
