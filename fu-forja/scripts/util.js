import { MODULE_ID, NAMING_MODES, SETTINGS } from "./constants.js";

export const escapeHTML = value =>
  String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

class SafeHTML extends String {}
export const raw = text => new SafeHTML(text);
const render = value => {
  if (value instanceof SafeHTML) return String(value);
  if (Array.isArray(value)) return value.map(render).join("");
  return value === null || value === undefined || value === false ? "" : escapeHTML(value);
};
// escapa tudo que entra, menos outro html``
export const html = (parts, ...values) => raw(parts.reduce((out, part, i) => out + render(values[i - 1]) + part));

// prefixos redirecionados para FUF.Immersion.* quando o Modo Imersão está ativo
const IMMERSION_PREFIXES = [
  ["FUF.Grimoire.pantheon.", "FUF.Immersion.pantheon."],
  ["FUF.Rules.Word.", "FUF.Immersion.Word."],
  ["FUF.Rules.Lore.", "FUF.Immersion.Lore."],
  ["FUF.Rules.WordBrief.", "FUF.Immersion.WordBrief."],
  ["FUF.Rules.Rite.", "FUF.Immersion.Rite."]
];

export function namingMode() {
  try {
    return game.settings?.get?.(MODULE_ID, SETTINGS.NAMING_MODE) === NAMING_MODES.REFERENCE
      ? NAMING_MODES.REFERENCE
      : NAMING_MODES.IMMERSION;
  } catch {
    return NAMING_MODES.IMMERSION;
  }
}

const hasI18nKey = key => (typeof game.i18n?.has === "function" ? game.i18n.has(key) : game.i18n?.localize?.(key) !== key);

function resolveKey(key) {
  if (namingMode() !== NAMING_MODES.IMMERSION || typeof key !== "string") return key;
  for (const [from, to] of IMMERSION_PREFIXES) {
    if (!key.startsWith(from)) continue;
    const alt = to + key.slice(from.length);
    if (hasI18nKey(alt)) return alt;
    break;
  }
  return key;
}

export const t = (key, data) => {
  const k = resolveKey(key);
  return data ? game.i18n.format(k, data) : game.i18n.localize(k);
};

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const clone = value => foundry.utils.deepClone(value);
export const randomID = () => foundry.utils.randomID();

export class ForgeError extends Error {
  constructor(key, data = {}) {
    super(key);
    this.key = key;
    this.data = data;
  }
  get text() {
    return t(this.key, this.data);
  }
}

// mesma semente, mesmo jogo
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let n = Math.imul(a ^ (a >>> 15), 1 | a);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}
