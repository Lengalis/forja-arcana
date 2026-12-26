import { MODULE_ID, SYSTEM_ID } from "./constants.js";
import { registerSettings } from "./settings.js";
import { namingMode, t } from "./util.js";
import { initTheme } from "./theme.js";
import { initChat } from "./chat.js";
import { initLive } from "./live.js";
import { initSheets, overload } from "./sheet.js";
import { openForge, toggleForge, refreshForge } from "./app.js";
import { openExtraction } from "./views/extract.js";
import { GAMES } from "./games/index.js";
import * as rules from "./rules/index.js";

Hooks.once("init", () => {
  registerSettings({ onChange: refreshForge, games: GAMES });
  game.keybindings.register(MODULE_ID, "open", {
    name: "FUF.Keybinding.name",
    hint: "FUF.Keybinding.hint",
    editable: [{ key: "KeyJ", modifiers: ["Shift"] }],
    onDown: () => (toggleForge(), true)
  });
  const { initRules, ...operations } = rules;
  game.modules.get(MODULE_ID).api = Object.freeze({
    ...operations,
    open: openForge,
    extract: openExtraction,
    askOverload: overload,
    namingMode,
    pantheonLabel: id => t(`FUF.Grimoire.pantheon.${id}`)
  });
  if (game.system.id !== SYSTEM_ID) return;
  initRules();
  initChat();
  initSheets();
});

Hooks.once("ready", () => {
  if (game.system.id !== SYSTEM_ID)
    return void console.warn(`${MODULE_ID} | feito para o sistema Fabula Ultima (atual: ${game.system.id}).`);
  initTheme();
  initLive();
});

Hooks.on("getSceneControlButtons", controls => {
  const tools = controls.tokens?.tools;
  if (tools)
    tools[MODULE_ID] = {
      name: MODULE_ID,
      title: "FUF.Open",
      icon: "fa-solid fa-hammer",
      order: Object.keys(tools).length + 1,
      button: true,
      visible: true,
      onChange: () => openForge()
    };
});
