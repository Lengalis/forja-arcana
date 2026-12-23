import { MODULE_ID, FLAGS, ELEMENTS, SPECIES, TIERS } from "../constants.js";
import { t, clone, clamp, ForgeError, escapeHTML } from "../util.js";
import { art } from "./native.js";
import { elementText, ofElement } from "./blocks.js";
import { capital } from "./recipes.js";

const VULNERABLE = -1,
  RESISTANT = 1,
  IMMUNE = 2,
  ABSORBS = 3;
const INSTABILITY = { base: 0.05, [RESISTANT]: 0.05, [IMMUNE]: 0.15, [ABSORBS]: 0.25, echo: -0.1 };
const LIMITS = { min: 0.05, max: 0.45 };
const RANKS = { 1: [0.5, 0.7], 2: [0.7, 0.85], 3: [0.85, 0.95], 4: [0.95, 1] };
const SPECIES_ELEMENT = Object.freeze({
  beast: "physical",
  construct: "earth",
  demon: "fire",
  elemental: "air",
  humanoid: "light",
  monster: "bolt",
  plant: "poison",
  undead: "dark"
});
// cristal nos tiers 1 e 2, orbe nos 3 e 4
const IMAGES = Object.freeze({
  physical: ["claw-white", "star-iron"],
  air: ["crystal-green", "orb-green"],
  bolt: ["crystal-gold", "orb-elemental-lightning"],
  dark: ["crystal-black", "orb-elemental-shadow"],
  earth: ["crystal-orange", "orb-fossil"],
  fire: ["crystal-red", "orb-elemental-fire"],
  ice: ["crystal-blue", "orb-elemental-water"],
  light: ["crystal-whitecool", "orb-elemental-radiance"],
  poison: ["crystal-purple", "orb-elemental-slime"]
});
const coreImage = core => art(`compendium/rare-equipment/accessories/${IMAGES[core.element][core.tier > 2 ? 1 : 0]}.png`);
const round2 = n => Math.round(n * 100) / 100;

function normalizeCore(core) {
  return {
    v: 1,
    tier: clamp(Math.trunc(Number(core.tier)) || 1, 1, 4),
    element: core.element in ELEMENTS ? core.element : "physical",
    species: core.species in SPECIES ? core.species : "monster",
    purity: round2(clamp(Number(core.purity) || 0, 0, 1)),
    instability: round2(clamp(Number(core.instability) || 0, 0, LIMITS.max)),
    echo: core.echo in ELEMENTS ? core.echo : null,
    hybrid: !!core.hybrid,
    source: core.source
      ? { name: core.source.name ?? "", img: core.source.img ?? "", level: core.source.level ?? null, rank: core.source.rank ?? null }
      : null
  };
}

export const readCore = item => {
  const core = item?.flags?.[MODULE_ID]?.[FLAGS.CORE];
  return core ? normalizeCore(core) : null;
};
export const listCores = actor => (actor?.items ?? []).map(item => ({ item, core: readCore(item) })).filter(e => e.core);
export const coreQuantity = item => item.system?.quantity?.value ?? 1;
export const coreValue = core => Math.round((TIERS[core.tier].zenit * (0.5 + core.purity / 2)) / 10) * 10;

const percent = n => `${Math.round(n * 100)}%`;
const speciesLabel = core => t(SPECIES[core.species].label);

// o sistema empilha tesouro pelo nome, então o nome tem que diferenciar um núcleo do outro
export const coreName = core =>
  capital(
    t("FUF.Rules.Core.name", {
      tier: t(TIERS[core.tier].label),
      of: ofElement(core.element),
      from: core.source?.name || speciesLabel(core),
      purity: percent(core.purity)
    })
  );

export function coreItemData(source, { name, img } = {}) {
  const core = normalizeCore(source);
  const data = {
    element: elementText(core.element),
    species: speciesLabel(core),
    purity: percent(core.purity),
    instability: percent(core.instability),
    tier: core.tier,
    from: escapeHTML(core.source?.name ?? "")
  };
  return {
    name: name || coreName(core),
    type: "treasure",
    img: img || coreImage(core),
    system: {
      subtype: { value: "material" },
      cost: { value: coreValue(core) },
      quantity: { value: 1 },
      origin: { value: core.source?.name ?? "" },
      summary: { value: t("FUF.Rules.Core.summary", data) },
      description: `<p>${t(core.source?.name ? "FUF.Rules.Core.fromMonster" : core.hybrid ? "FUF.Rules.Core.fromFusion" : "FUF.Rules.Core.fromNowhere", data)}</p><p>${t("FUF.Rules.Core.use")}</p>`
    },
    flags: { [MODULE_ID]: { [FLAGS.CORE]: core } }
  };
}

function strikingElement(actor) {
  for (const item of actor.items ?? []) {
    const { damageType, damage, rollInfo } = item.system;
    const type = damageType?.value ?? rollInfo?.damage?.type?.value ?? damage?.type;
    if (["basic", "weapon", "customWeapon", "spell"].includes(item.type) && type in ELEMENTS && type !== "physical") return type;
  }
  return null;
}

// empate ou nada: usa o ataque, depois a espécie
function dominantElement(actor, affinities, species) {
  const strong = Object.entries(affinities).filter(([, value]) => value > 0);
  const best = Math.max(0, ...strong.map(([, value]) => value));
  const top = strong.filter(([, value]) => value === best).map(([id]) => id);
  const strike = strikingElement(actor);
  if (top.length === 1) return top[0];
  if (top.length) return top.includes(strike) ? strike : top.includes(SPECIES_ELEMENT[species]) ? SPECIES_ELEMENT[species] : top[0];
  return strike ?? SPECIES_ELEMENT[species];
}

function tierOf(rank) {
  if (rank?.value === "elite") return 2;
  if (rank?.value === "champion") return rank.replacedSoldiers >= 4 ? 4 : 3;
  return 1;
}

// condition: como ele caiu
export function coreFromActor(actor, { condition = "normal", element } = {}) {
  const { system } = actor;
  const species = system.species?.value in SPECIES ? system.species.value : actor.type === "character" ? "humanoid" : "monster";
  const affinities = Object.fromEntries(
    Object.keys(ELEMENTS)
      .filter(id => id !== "physical")
      .map(id => [id, Number(system.affinities?.[id]?.current ?? 0)])
  );
  const chosen = element ?? dominantElement(actor, affinities, species);
  const echo = Object.keys(affinities).find(id => affinities[id] === VULNERABLE) ?? null;
  const natural = tierOf(system.rank);
  const [low, high] = RANKS[natural];
  const level = Number(system.level?.value ?? 5);
  const instability =
    INSTABILITY.base + (INSTABILITY[affinities[chosen]] ?? 0) + (echo ? INSTABILITY.echo : 0) + (condition === "weakness" ? 0.05 : 0);
  return coreItemData({
    tier: Math.min(4, natural + (condition === "overkill" ? 1 : 0)),
    element: chosen,
    species,
    echo,
    purity: Math.min(1, low + (high - low) * ((level % 10) / 9) + { normal: 0, weakness: 0.08, overkill: 0.12 }[condition]),
    instability: clamp(instability, LIMITS.min, LIMITS.max),
    source: { name: actor.name, img: actor.img, level, rank: system.rank?.value ?? null }
  });
}

// núcleos iguais empilham
export async function giveItem(actor, itemData) {
  const data = clone(itemData);
  if (!actor) return CONFIG.Item.documentClass.create(data);
  if (!actor.isOwner) throw new ForgeError("FUF.Rules.Error.owner");
  const twin = twinOf(actor, data);
  if (twin) {
    await actor.updateEmbeddedDocuments("Item", [{ _id: twin.id, "system.quantity.value": coreQuantity(twin) + 1 }]);
    return twin;
  }
  const [item] = await actor.createEmbeddedDocuments("Item", [data]);
  return item;
}
export function twinOf(actor, data) {
  const core = readCore(data);
  if (!core) return null;
  const key = JSON.stringify(core);
  return actor?.items.find(i => i.type === "treasure" && i.name === data.name && JSON.stringify(readCore(i)) === key) ?? null;
}

const FUSION = Object.freeze({
  "air+bolt": "light",
  "air+dark": "poison",
  "air+earth": "ice",
  "air+fire": "bolt",
  "air+ice": "bolt",
  "air+light": "fire",
  "air+poison": "dark",
  "bolt+dark": "fire",
  "bolt+earth": "fire",
  "bolt+fire": "light",
  "bolt+ice": "air",
  "bolt+light": "air",
  "bolt+poison": "dark",
  "dark+earth": "poison",
  "dark+fire": "poison",
  "dark+ice": "earth",
  "dark+light": "physical",
  "dark+poison": "earth",
  "earth+fire": "dark",
  "earth+ice": "air",
  "earth+light": "ice",
  "earth+poison": "dark",
  "fire+ice": "air",
  "fire+light": "earth",
  "fire+poison": "dark",
  "ice+light": "bolt",
  "ice+poison": "earth",
  "light+poison": "ice"
});
// físico sempre cede pro outro
export function fusionElement(a, b) {
  if (a === b || b === "physical") return a;
  if (a === "physical") return b;
  return FUSION[[a, b].sort().join("+")];
}
