import { CHALLENGES, MODULE_ID, NAMING_MODES, SETTINGS } from "./constants.js";

const world = { scope: "world", config: true };
const client = { scope: "client", config: true };
const label = key => ({ name: `FUF.Settings.${key}.name`, hint: `FUF.Settings.${key}.hint` });

export const setting = key => game.settings.get(MODULE_ID, key);
export const mayForge = () => game.user.isGM || setting(SETTINGS.OPEN);
export const setSetting = (key, value) => game.settings.set(MODULE_ID, key, value);

export function registerSettings({ onChange, games }) {
  const register = (key, data) => game.settings.register(MODULE_ID, key, { ...(data.config ? label(key) : {}), onChange, ...data });
  // alterna entre Modo Imersão (títulos lendários) e Modo Referência (mitologias originais)
  register(SETTINGS.NAMING_MODE, {
    ...world,
    type: String,
    default: NAMING_MODES.IMMERSION,
    choices: {
      [NAMING_MODES.IMMERSION]: "FUF.Settings.namingMode.immersion",
      [NAMING_MODES.REFERENCE]: "FUF.Settings.namingMode.reference"
    }
  });
  register(SETTINGS.OPEN, { ...world, type: Boolean, default: true });
  register(SETTINGS.COSTS, { ...world, type: Boolean, default: true });
  register(SETTINGS.LEVEL_CAP, { ...world, type: Boolean, default: true });
  register(SETTINGS.QUALITY_LOCK, { ...world, type: Boolean, default: true });
  register(SETTINGS.CHALLENGE, {
    ...world,
    type: String,
    default: "auto",
    choices: {
      auto: "FUF.Settings.challenge.auto",
      ...Object.fromEntries(Array.from({ length: CHALLENGES }, (_, level) => [level, `FUF.Challenge.${level}`]))
    }
  });
  register(SETTINGS.START_SLOTS, {
    ...world,
    type: Number,
    default: 1,
    choices: { 1: "FUF.Settings.startSlots.one", 2: "FUF.Settings.startSlots.two", 3: "FUF.Settings.startSlots.three" }
  });
  register(SETTINGS.CORE_DROPS, { ...world, type: Boolean, default: true });
  register(SETTINGS.PLAYER_COMPOSE, { ...world, type: Boolean, default: false });
  register(SETTINGS.GRIMOIRE, { scope: "world", config: false, type: Object, default: {} });
  register(SETTINGS.RECIPES, { scope: "world", config: false, type: Array, default: [] });
  register(SETTINGS.GAME_CHOICE, {
    ...client,
    type: String,
    default: "species",
    choices: {
      species: "FUF.Choice.species",
      random: "FUF.Choice.random",
      ...Object.fromEntries(Object.keys(games).map(id => [id, `FUF.Game.${id}.name`]))
    }
  });
  register(SETTINGS.SPECTATE, { ...client, type: Boolean, default: true });
  register(SETTINGS.ACCESSIBLE, { ...client, type: Boolean, default: false });
  register(SETTINGS.SOUND, { ...client, type: Boolean, default: true });
}
