import { MODULE_ID, SYSTEM_ID, FLAGS } from "../constants.js";
import { t } from "../util.js";
import { transact } from "./transaction.js";
import { settle, enforceAttunement } from "./awaken.js";
import { report, line } from "./outcome.js";
import { readForge, isForgeable, isEquipped, resonate, milestoneText, FORGE_PATH } from "./forge.js";
import { autoApply, effectFlag } from "./native.js";
import { noteWord } from "./grimoire.js";
import { duoInfo } from "./pacts.js";

const COMBAT_EVENT = "projectfu.events.combat";
const END_OF_COMBAT = "FU.EndOfCombat";

// calcula ganho de Ressonância do combate: +1 padrão, +2 contra Elites e +3 contra Campeões
export function combatResonance(actors = []) {
  let gain = 1;
  for (const actor of actors) {
    if (actor?.type !== "npc") continue;
    const rank = actor.system?.rank?.value;
    if (rank === "champion") return 3;
    if (rank === "elite") gain = Math.max(gain, 2);
  }
  return gain;
}

// esse evento só chega no mestre que encerrou o combate
async function onCombat(event) {
  if (event.type !== END_OF_COMBAT) return;
  const participants = [...new Set(event.actors ?? [])];
  const bossBonus = combatResonance(participants);
  for (const actor of participants) {
    try {
      await attune(actor, actor.type === "character" ? bossBonus : 1);
    } catch (error) {
      // erro num item não pode parar os outros personagens
      console.error(`${MODULE_ID} | Ressonância de ${actor.name}`, error);
    }
  }
}

async function attune(actor, amount = 1) {
  const quiet = [];
  const forged = actor.items.filter(i => isForgeable(i) && readForge(i).sockets.some(Boolean));
  const equipped = forged.filter(isEquipped);
  // Eco de Arsenal: até 3 armas forjadas guardadas na mochila evoluem em paralelo (metade arredondada para cima)
  const benchWeapons =
    actor.type === "character"
      ? forged.filter(i => !isEquipped(i) && ["weapon", "customWeapon"].includes(i.type)).slice(0, 3)
      : [];
  const entries = [
    ...equipped.map(item => ({ item, gain: amount })),
    ...benchWeapons.map(item => ({ item, gain: Math.ceil(amount / 2) }))
  ];
  for (const { item, gain } of entries) {
    const before = readForge(item);
    const { forge, opened } = resonate(before, gain);
    if (!opened.length) {
      quiet.push([item, { [FORGE_PATH]: forge }]);
      continue;
    }
    // o elo novo pode ligar dois núcleos (Duo) ou concluir a Junção Suprema (Apex)!
    const { word, duo } = await transact(item, tx => settle(tx, item, forge));
    await report({
      op: "resonance",
      ok: true,
      actor,
      item,
      title: t("FUF.Rules.Outcome.resonance", { item: item.name, count: forge.resonance }),
      lines: [
        ...opened.map(key => line("fa-solid fa-unlock", milestoneText(key), "gold")),
        word &&
          line(
            word.apexActive ? "fa-solid fa-crown" : "fa-solid fa-book-open",
            t(word.apexActive ? "FUF.Rules.Outcome.apexWord" : "FUF.Rules.Outcome.word", { name: word.name, text: word.brief ?? word.summary }),
            "gold"
          ),
        duo &&
          line(
            duo.hybrid ? "fa-solid fa-atom" : "fa-solid fa-link",
            t(duo.hybrid ? "FUF.Rules.Outcome.hybridDuo" : "FUF.Rules.Outcome.duo", {
              name: duoInfo(duo.id, !!duo.hybrid).name,
              text: duo.brief ?? duo.summary
            }),
            "gold"
          )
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
    if (changes.flags?.[MODULE_ID]?.[FLAGS.FORGE]) noteWord(item);
    if (
      item.actor &&
      isForgeable(item) &&
      (changes.flags?.[MODULE_ID]?.[FLAGS.FORGE] || changes.system?.isEquipped !== undefined)
    ) {
      enforceAttunement(item.actor);
    }
  });
  if (game.ready) return catchUp();
  Hooks.once("ready", catchUp);
}
