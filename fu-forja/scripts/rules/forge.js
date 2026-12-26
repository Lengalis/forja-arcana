import { MODULE_ID, FLAGS, SETTINGS, EQUIP_TYPES, MAX_SLOTS } from "../constants.js";
import { t, clone, clamp, escapeHTML } from "../util.js";

const setting = key => game.settings.get(MODULE_ID, key);
export const FORGE_PATH = `flags.${MODULE_ID}.${FLAGS.FORGE}`;
export const MAX_HEAT = 5;
// Patamares acelerados em ordem útil: 2º engaste -> 1º elo -> 3º engaste -> 2º elo
export const MILESTONES = Object.freeze({ slot2: 4, link1: 8, slot3: 15, link2: 24 });

export const isForgeable = item => !!item && EQUIP_TYPES.includes(item.type);

// aceita item ou dados de item, sempre devolve tudo preenchido
export function readForge(item) {
  const raw = item?.flags?.[MODULE_ID]?.[FLAGS.FORGE] ?? {};
  const slots = clamp(Number(raw.slots) || Number(setting(SETTINGS.START_SLOTS)) || 1, 1, MAX_SLOTS);
  return {
    v: 1,
    slots,
    links: [!!raw.links?.[0], !!raw.links?.[1]],
    sockets: Array.from({ length: MAX_SLOTS }, (_, i) => clone(raw.sockets?.[i] ?? null)),
    temper: {
      level: clamp(raw.temper?.level ?? 0, 0, 5),
      heat: clamp(raw.temper?.heat ?? 0, 0, MAX_HEAT),
      effectId: raw.temper?.effectId ?? null,
      corruption: clone(raw.temper?.corruption ?? null)
    },
    resonance: Math.max(0, Number(raw.resonance) || 0),
    word: clone(raw.word ?? null),
    duo: clone(raw.duo ?? null),
    original: clone(raw.original ?? null),
    // o que a forja somou, pra depois tirar só isso
    mark: { cost: Number(raw.mark?.cost) || 0, quality: raw.mark?.quality ?? "", name: raw.mark?.name ?? null, img: raw.mark?.img ?? null }
  };
}

// ataque de npc não se equipa
export const isEquipped = item => item.type === "basic" || !!item.isEquipped;
export const isLocked = forge => !!forge.temper.corruption;

export function listEquipment(actor) {
  return (actor?.items ?? [])
    .filter(isForgeable)
    .map(item => {
      const forge = readForge(item);
      return { item, forge, equipped: isEquipped(item), locked: isLocked(forge) };
    })
    .sort((a, b) => b.equipped - a.equipped || a.item.name.localeCompare(b.item.name));
}

// customWeapon guarda em outro lugar
const costPath = type => (type === "customWeapon" ? "system.cost" : "system.cost.value");
const qualityPath = type => (type === "customWeapon" ? "system.quality" : "system.quality.value");
// valor gravado: com tecnosferas o sistema mostra outro texto
export const printed = item => {
  const source = item.toObject?.() ?? item;
  return {
    name: source.name,
    img: source.img,
    cost: Number(foundry.utils.getProperty(source, costPath(source.type))) || 0,
    quality: foundry.utils.getProperty(source, qualityPath(source.type)) || ""
  };
};
const SEPARATOR = " · ";
const RUNES_BLOCK = /\s*<!--\s*fuf-runes:start\s*-->[\s\S]*?<!--\s*fuf-runes:end\s*-->/g;

// insere ou remove o bloco gerenciado de links @UUID das runas sem tocar no texto escrito pelo jogador
function mergeRuneLinks(description, runeLinks) {
  const base = String(description ?? "").replace(RUNES_BLOCK, "").trimEnd();
  if (!runeLinks?.length) return base;
  const label = escapeHTML(t("FUF.Rules.LinkedRunes"));
  const block = `<!-- fuf-runes:start --><section class="fuf-linked-runes"><p><strong>${label}:</strong> ${runeLinks.join(" · ")}</p></section><!-- fuf-runes:end -->`;
  return base ? `${base}\n${block}` : block;
}

// mexe só na parte que a forja escreveu, o que foi editado à mão fica
export function reprint(item, mark, { cost, names, runeLinks } = {}) {
  const now = printed(item);
  const untouched = !mark.quality || now.quality.endsWith(mark.quality);
  const text = mark.quality && untouched ? now.quality.slice(0, -mark.quality.length) : now.quality;
  const quality = untouched && names.length ? (text ? SEPARATOR : "") + names.join(SEPARATOR) : "";
  const source = item.toObject?.() ?? item;
  const currentDesc = foundry.utils.getProperty(source, "system.description");
  const nextDesc = runeLinks !== undefined && typeof currentDesc === "string" ? mergeRuneLinks(currentDesc, runeLinks) : undefined;
  return {
    changes: {
      [costPath(item.type)]: Math.max(0, now.cost - mark.cost + cost),
      ...(untouched && { [qualityPath(item.type)]: text + quality }),
      ...(nextDesc !== undefined && nextDesc !== currentDesc && { "system.description": nextDesc })
    },
    mark: { ...mark, cost, quality }
  };
}

export function resonate(forge, amount = 1) {
  const next = { ...forge, links: [...forge.links], resonance: forge.resonance + amount };
  const opened = [];
  const reach = (key, done, apply) => {
    if (next.resonance < MILESTONES[key] || done) return;
    apply();
    opened.push(key);
  };
  reach("slot2", next.slots >= 2, () => (next.slots = 2));
  reach("link1", next.links[0], () => (next.links[0] = true));
  reach("slot3", next.slots >= 3, () => (next.slots = 3));
  reach("link2", next.links[1], () => (next.links[1] = true));
  return { forge: next, opened };
}
export const milestoneText = key => t(`FUF.Rules.Resonance.${key}`);
