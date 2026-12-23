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

export const t = (key, data) => (data ? game.i18n.format(key, data) : game.i18n.localize(key));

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
