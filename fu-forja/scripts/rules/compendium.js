// Registro determinístico do Compêndio de Runas, links @UUID e mini-popups temáticos de Fabula Ultima.
import { MODULE_ID, ELEMENTS, SPECIES, TIERS } from "../constants.js";
import { html, raw, t, escapeHTML } from "../util.js";

export const RUNES_PACK = `${MODULE_ID}.runes`;
export const MACROS_PACK = `${MODULE_ID}.macros`;

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

// ID determinístico de 16 caracteres alfanuméricos compatível com o padrão do Foundry VTT
export function docId(kind, id) {
  const seed = `${MODULE_ID}:${kind}:${id}`;
  // duas rodadas independentes de FNV-1a 64-bit com sal diferente para gerar 16 chars sem colisões
  let h1 = 0xcbf29ce484222325n;
  let h2 = 0x84222325cbf29ce4n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < seed.length; i++) {
    const c = BigInt(seed.charCodeAt(i));
    h1 = ((h1 ^ c) * prime) & mask;
    h2 = ((h2 ^ (c + BigInt(i * 31 + 17))) * prime) & mask;
  }
  // avalanche final
  h1 = ((h1 ^ (h1 >> 33n)) * 0xff51afd7ed558ccdn) & mask;
  h2 = ((h2 ^ (h2 >> 33n)) * 0xc4ceb9fe1a85ec53n) & mask;
  let combined = (h1 << 64n) | h2;
  let out = "";
  const base = BigInt(ALPHABET.length);
  for (let i = 0; i < 16; i++) {
    out += ALPHABET[Number(combined % base)];
    combined /= base;
  }
  return out;
}

export const runeUuid = (kind, id) => `Compendium.${RUNES_PACK}.Item.${docId(kind, id)}`;
export const runeLink = (kind, id, label) => `@UUID[${runeUuid(kind, id)}]{${label}}`;
export const macroUuid = id => `Compendium.${MACROS_PACK}.Macro.${docId("macro", id)}`;

// abre o documento real da runa no Compêndio (com fallback seguro se o pack não existir)
export async function openRune(uuid) {
  if (!uuid || typeof fromUuid !== "function") return null;
  const doc = await fromUuid(uuid);
  if (!doc) {
    ui?.notifications?.warn?.(t("FUF.Grimoire.compendiumMissing"));
    return null;
  }
  return doc.sheet.render(true);
}

// transforma texto estruturado por quebras de linha em parágrafos limpos no estilo do livro de Fabula Ultima
export function formatDetailHtml(text) {
  const lines = String(text ?? "")
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  if (!lines.length) return "";
  return lines
    .map(line => {
      const m = line.match(/^([^:]{2,52}):\s+(.+)$/);
      if (m) {
        return `<p class="fuf-tip-line"><strong class="fuf-tip-key">${escapeHTML(m[1])}:</strong> ${escapeHTML(m[2])}</p>`;
      }
      return `<p class="fuf-tip-line">${escapeHTML(line)}</p>`;
    })
    .join("");
}

// formata o conteúdo HTML do mini-popup temático de Fabula Ultima (passado em data-tooltip-html)
export function runeTooltipHtml({
  name,
  img = "",
  badge = "",
  lore = "",
  sequence = [],
  detail = "",
  junction = "",
  isApex = false,
  clickable = true
}) {
  const seqHtml = sequence.length
    ? html`<span class="fuf-tip-seq">${sequence.map(
        e => html`<span class="fuf-tip-el"><i class="${ELEMENTS[e]?.icon ?? "fa-solid fa-gem"}" inert></i>${t(ELEMENTS[e]?.label ?? e)}</span>`
      )}</span>`
    : "";
  return String(
    html`<div class="fuf-tip-card${isApex ? " is-apex" : ""}">
      <header class="fuf-tip-head">
        ${img ? html`<img class="fuf-tip-img" src="${img}" alt="">` : ""}
        <div class="fuf-tip-title">
          <div class="fuf-tip-name">${isApex ? html`<i class="fa-solid fa-crown"></i> ` : ""}<strong>${name}</strong></div>
          ${badge || seqHtml ? html`<div class="fuf-tip-meta">${badge ? html`<span class="fuf-tip-tag">${badge}</span>` : ""}${seqHtml}</div>` : ""}
          ${lore ? html`<em class="fuf-tip-lore">${lore}</em>` : ""}
        </div>
      </header>
      ${junction ? html`<div class="fuf-tip-junction"><i class="fa-solid fa-link"></i> <span>${junction}</span></div>` : ""}
      <div class="fuf-tip-body">${raw(formatDetailHtml(detail))}</div>
      ${clickable ? html`<footer class="fuf-tip-foot"><i class="fa-solid fa-book-bookmark"></i> ${t("FUF.Grimoire.openCompendiumHint")}</footer>` : ""}
    </div>`
  );
}

// texto de requisito de Junção Suprema para Escolhidos do Panteão
export function apexJunctionText(apex) {
  if (!apex) return "";
  return t("FUF.Grimoire.apexJunction", {
    species: t(SPECIES[apex.species]?.label ?? apex.species),
    tier: t(TIERS[apex.minTier]?.label ?? apex.minTier)
  });
}

// gera o HTML de descrição completa para o item no Compêndio (type: "rule")
export function buildCompendiumDescription({ lore = "", pantheonLabel = "", sequence = [], brief = "", detail = "", junction = "", isApex = false, baseUuid = "", baseName = "" }) {
  const parts = [];
  if (lore) parts.push(`<p><em>${escapeHTML(lore)}</em></p>`);
  const meta = [];
  if (pantheonLabel) meta.push(`<strong>${escapeHTML(t("FUF.Grimoire.compendiumOrigin"))}:</strong> ${escapeHTML(pantheonLabel)}`);
  if (sequence.length) {
    const labels = sequence.map(e => t(ELEMENTS[e]?.label ?? e)).join(" → ");
    meta.push(`<strong>${escapeHTML(t("FUF.Grimoire.compendiumSequence"))}:</strong> ${escapeHTML(labels)}`);
  }
  if (junction) meta.push(`<strong>${escapeHTML(t("FUF.Grimoire.compendiumJunction"))}:</strong> ${escapeHTML(junction)}`);
  if (isApex && baseUuid && baseName) {
    meta.push(`<strong>${escapeHTML(t("FUF.Grimoire.compendiumBaseWord"))}:</strong> @UUID[${baseUuid}]{${escapeHTML(baseName)}}`);
  }
  if (meta.length) parts.push(`<p>${meta.join("<br>")}</p>`);
  if (brief) parts.push(`<p><strong>${escapeHTML(t("FUF.Grimoire.compendiumSummary"))}:</strong> ${escapeHTML(brief)}</p>`);
  parts.push(`<hr>`);
  parts.push(formatDetailHtml(detail));
  return parts.join("\n");
}
