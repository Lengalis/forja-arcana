import { MODULE_ID, SYSTEM_ID, FLAGS } from "../constants.js";
import { t } from "../util.js";
import { transact } from "./transaction.js";
import { settle } from "./awaken.js";
import { report, line } from "./outcome.js";
import { readForge, isForgeable, isEquipped, resonate, milestoneText, FORGE_PATH } from "./forge.js";
import { autoApply, effectFlag } from "./native.js";
import { noteWord } from "./grimoire.js";
import { duoInfo } from "./pacts.js";

const COMBAT_EVENT = "projectfu.events.combat";
const END_OF_COMBAT = "FU.EndOfCombat";

// esse evento só chega no mestre que encerrou o combate
async function onCombat(event) {
  if (event.type !== END_OF_COMBAT) return;
  for (const actor of new Set(event.actors)) {
    try {
      await attune(actor);
    } catch (error) {
      // erro num item não pode parar os outros personagens
      console.error(`${MODULE_ID} | Ressonância de ${actor.name}`, error);
    }
  }
}

async function attune(actor) {
  const quiet = [];
  for (const item of actor.items.filter(i => isForgeable(i) && isEquipped(i))) {
    const before = readForge(item);
    if (!before.sockets.some(Boolean)) continue;
    const { forge, opened } = resonate(before);
    if (!opened.length) {
      quiet.push([item, { [FORGE_PATH]: forge }]);
      continue;
    }
    // o elo novo pode ligar dois núcleos que já estavam lá
    const { duo } = await transact(item, tx => settle(tx, item, forge));
    await report({
      op: "resonance",
      ok: true,
      actor,
      item,
      title: t("FUF.Rules.Outcome.resonance", { item: item.name, count: forge.resonance }),
      lines: [
        ...opened.map(key => line("fa-solid fa-unlock", milestoneText(key), "gold")),
        duo && line("fa-solid fa-link", t("FUF.Rules.Outcome.duo", { name: duoInfo(duo.id).name, text: duo.summary }), "gold")
      ]
    });
  }
  if (quiet.length) await transact(actor, tx => tx.update(quiet));
}

// lê o delta cru, montar o ator de todo token é lento
const carriesForge = token => !token.actorLink && JSON.stringify(token._source.delta ?? null).includes(`"${MODULE_ID}"`);

function* forgedOwners() {
  yield* game.items;
  yield* game.actors;
  for (const scene of game.scenes) for (const token of scene.tokens) if (carriesForge(token) && token.actor) yield token.actor;
}
async function tune(parent, auto) {
  const updates = [];
  for (const effect of parent.effects) {
    const pair = effectFlag(effect)?.pair;
    if (!pair) continue;
    const elements = effect.toObject().system.rules.elements;
    const changes = {};
    for (const [ids, on] of [
      [pair.auto, auto],
      [pair.manual, !auto]
    ])
      for (const id of ids) if (elements[id] && elements[id].enabled !== on) changes[`system.rules.elements.${id}.enabled`] = on;
    if (Object.keys(changes).length) updates.push({ _id: effect.id, ...changes });
  }
  if (updates.length) await parent.updateEmbeddedDocuments("ActiveEffect", updates);
}
export async function syncAutomation() {
  if (!game.users.activeGM?.isSelf) return;
  const auto = autoApply();
  for (const owner of forgedOwners()) {
    await tune(owner, auto);
    for (const item of owner.items ?? []) await tune(item, auto);
  }
}

// palavras despertadas sem mestre online
export async function noteWords() {
  for (const owner of forgedOwners()) for (const item of owner.items ?? [owner]) await noteWord(item);
}

async function catchUp() {
  await syncAutomation();
  await noteWords();
}

export function initRules() {
  Hooks.on(COMBAT_EVENT, onCombat);
  const onSetting = setting => {
    if (setting.key === `${SYSTEM_ID}.automationApplyDamage`) return syncAutomation();
  };
  Hooks.on("updateSetting", onSetting);
  Hooks.on("createSetting", onSetting);
  Hooks.on("updateItem", (item, changes) => {
    if (changes.flags?.[MODULE_ID]?.[FLAGS.FORGE]) return noteWord(item);
  });
  if (game.ready) return catchUp();
  Hooks.once("ready", catchUp);
}
