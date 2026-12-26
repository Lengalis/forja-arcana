export const MODULE_ID = "fu-forja";
export const SYSTEM_ID = "projectfu";
export const SOCKET_NAME = `module.${MODULE_ID}`;

// core: item tesouro, forge: equipamento, effect: efeito criado pelo módulo
export const FLAGS = Object.freeze({ CORE: "core", FORGE: "forge", EFFECT: "effect" });

export const SETTINGS = Object.freeze({
  NAMING_MODE: "namingMode",
  OPEN: "open",
  COSTS: "costs",
  START_SLOTS: "startSlots",
  LEVEL_CAP: "levelCap",
  QUALITY_LOCK: "qualityLock",
  CHALLENGE: "challenge",
  CORE_DROPS: "coreDrops",
  PLAYER_COMPOSE: "playerCompose",
  GRIMOIRE: "grimoire",
  RECIPES: "recipes",
  SPECTATE: "spectate",
  ACCESSIBLE: "accessible",
  SOUND: "sound",
  GAME_CHOICE: "gameChoice"
});

export const NAMING_MODES = Object.freeze({
  IMMERSION: "immersion",
  REFERENCE: "reference"
});

// basic = ataque de ficha de npc
export const EQUIP_TYPES = Object.freeze(["weapon", "customWeapon", "shield", "armor", "accessory", "basic"]);

export const ELEMENTS = Object.freeze({
  physical: { label: "FU.DamagePhysical", icon: "fa-solid fa-hammer", color: "#b9bec8", glow: "#f2f4f8" },
  air: { label: "FU.DamageAir", icon: "fa-solid fa-wind", color: "#5fc9b0", glow: "#d3fff2" },
  bolt: { label: "FU.DamageBolt", icon: "fa-solid fa-bolt", color: "#e8c22e", glow: "#fff6b0" },
  dark: { label: "FU.DamageDark", icon: "fa-solid fa-moon", color: "#9a5fd6", glow: "#e6c8ff" },
  earth: { label: "FU.DamageEarth", icon: "fa-solid fa-mountain", color: "#bd8443", glow: "#f6d9a8" },
  fire: { label: "FU.DamageFire", icon: "fa-solid fa-fire", color: "#ec6a2c", glow: "#ffe0a0" },
  ice: { label: "FU.DamageIce", icon: "fa-solid fa-snowflake", color: "#4ea9e6", glow: "#dcf3ff" },
  light: { label: "FU.DamageLight", icon: "fa-solid fa-sun", color: "#f0d98a", glow: "#fffbe6" },
  poison: { label: "FU.DamagePoison", icon: "fa-solid fa-skull-crossbones", color: "#6fae3a", glow: "#dcf7b4" }
});

export const SPECIES = Object.freeze({
  beast: { label: "FU.Beast", game: "orbit" },
  construct: { label: "FU.Construct", game: "circuit" },
  demon: { label: "FU.Demon", game: "duel" },
  elemental: { label: "FU.Elemental", game: "thermal" },
  humanoid: { label: "FU.Humanoid", game: "seals" },
  monster: { label: "FU.Monster", game: "ring" },
  plant: { label: "FU.Plant", game: "prune" },
  undead: { label: "FU.Undead", game: "wave" }
});

// do pior pro melhor, a ordem é usada em gradeOf. level: nível de personagem que libera
export const GRADES = Object.freeze({
  fail: { min: 0, level: 0, label: "FUF.Grade.fail", tone: "danger" },
  normal: { min: 40, level: 0, label: "FUF.Grade.normal", tone: "soft" },
  great: { min: 60, level: 10, label: "FUF.Grade.great", tone: "ok" },
  rare: { min: 75, level: 20, label: "FUF.Grade.rare", tone: "info" },
  masterwork: { min: 88, level: 30, label: "FUF.Grade.masterwork", tone: "epic" },
  mythic: { min: 98, level: 40, label: "FUF.Grade.mythic", tone: "gold" }
});
export const gradeOf = score => Object.keys(GRADES).findLast(key => score >= GRADES[key].min) ?? "fail";

// dificuldade dos minigames, de 0 (Centelha) a 7 (Apoteose)
export const CHALLENGES = 8;

// limite máximo de Pontos de Fabula que podem ser gastos numa mesma forja
export const MAX_CRAFT_FABULA = 2;

export const TIERS = Object.freeze({
  1: { label: "FUF.Tier.1", zenit: 250 },
  2: { label: "FUF.Tier.2", zenit: 500 },
  3: { label: "FUF.Tier.3", zenit: 900 },
  4: { label: "FUF.Tier.4", zenit: 1400 }
});
export const MAX_SLOTS = 3;
