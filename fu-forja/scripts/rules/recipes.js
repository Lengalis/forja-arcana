import { MODULE_ID, SETTINGS } from "../constants.js";
import { t, clone, randomID, escapeHTML, clamp, ForgeError } from "../util.js";
import { blockOf, compilePassives, compileTrigger, passiveText, whenText, ifText, thenText, problems } from "./blocks.js";
import { art, autoApply, effectData, effectFlag } from "./native.js";
import { formatDetailHtml } from "./compendium.js";
import { transact } from "./transaction.js";
import { report, line } from "./outcome.js";

const K = "FUF.Rules";
const DEFAULT_IMG = art("statuses/Magic.webp");

export const newRecipe = () => ({
  id: randomID(),
  name: "",
  img: DEFAULT_IMG,
  passives: [],
  when: null,
  if: [],
  then: [],
  who: "self",
  crisis: "none",
  duration: "none"
});

// completa receitas antigas e limita os números
export function normalizeRecipe(recipe) {
  const part = (group, value) => {
    const block = value && blockOf(group, value.id);
    if (!block) return null;
    const out = { id: value.id };
    for (const f of block.fields) {
      const given = value[f.key] ?? f.initial;
      if (f.type === "number") out[f.key] = clamp(Math.trunc(Number(given)) || f.initial, f.min, f.max);
      else if (f.type === "select") out[f.key] = f.options.some(o => o.value === given) ? given : f.initial;
      else out[f.key] = String(given);
    }
    return out;
  };
  const list = group => (recipe[group] ?? []).map(v => part(group, v)).filter(Boolean);
  return { ...newRecipe(), ...recipe, passives: list("passives"), when: part("when", recipe.when), if: list("if"), then: list("then") };
}

export const capital = text => text.charAt(0).toUpperCase() + text.slice(1);
const listing = parts => new Intl.ListFormat(game.i18n.lang, { type: "conjunction" }).format(parts);
const join = parts => (parts.some(p => p.includes(",")) ? parts.join("; ") : listing(parts));

// uma linha, sem o gatilho
export function briefRecipe(recipe) {
  const text = capital([...recipe.passives.map(v => passiveText(v, true)), ...recipe.then.map(v => thenText(v, recipe.who))].join(", "));
  return recipe.crisis === "none" ? text : t(`${K}.Phrase.brief.${recipe.crisis}`, { text });
}
export const triggerText = recipe => (recipe.when ? whenText(recipe.when) : "");

const finish = text => (/[.!?]$/.test(text) ? text : `${text}.`);

export function describeRecipe(source) {
  const recipe = normalizeRecipe(source);
  const sentences = [];
  if (recipe.passives.length) sentences.push(finish(capital(join(recipe.passives.map(v => passiveText(v))))));
  if (recipe.when) {
    const conditions = recipe.if.map(c => ifText(c, recipe.when));
    const what = recipe.then.map(v => thenText(v, recipe.who)).filter(Boolean);
    sentences.push(
      finish(
        t(`${K}.Phrase.${conditions.length ? "when" : "always"}`, {
          when: whenText(recipe.when),
          if: listing(conditions),
          then: what.length ? join(what) : "…"
        })
      )
    );
  }
  const body = sentences.join(" ");
  if (!body) return "";
  const crisis = recipe.crisis === "none" ? body : t(`${K}.Phrase.crisis.${recipe.crisis}`, { text: body });
  return recipe.duration === "none" ? crisis : `${crisis} ${t(`${K}.Phrase.duration.${recipe.duration}`)}`;
}

// item null = direto na ficha, undefined = ainda não sei
export function validateRecipe(source, item, actor) {
  const recipe = normalizeRecipe(source);
  const errors = [...problems(recipe, item, actor)];
  if (item && recipe.duration !== "none") errors.push(["durationOnItem"]);
  return errors.map(([key, data]) => t(`${K}.Error.${key}`, data));
}

// o primeiro efeito vai pra quem usa, o segundo (se tiver) muda só o item
export function compileEffects(source, { name, img, itemType = null, flag = {}, description } = {}) {
  const recipe = normalizeRecipe(source);
  name ??= recipe.name || t(`${K}.unnamed`);
  img ??= recipe.img;
  const env = { name, auto: autoApply() };
  const { changes, rules, own, progress } = compilePassives(recipe.passives, itemType, env);
  if (recipe.when) rules.push(...compileTrigger(recipe, env));
  const pair = { auto: [], manual: [] };
  const clean = rules.map(({ mode, ...r }) => (mode && pair[mode].push(r._id), r));
  const shared = {
    name,
    img,
    crisis: recipe.crisis,
    duration: recipe.duration,
    description: formatDetailHtml(description ?? describeRecipe(recipe)) || `<p>${escapeHTML(description ?? describeRecipe(recipe))}</p>`
  };
  const mark = { kind: "recipe", ...flag };
  const effects = [];
  if (changes.length || clean.length || !own.length)
    effects.push(
      effectData({
        ...shared,
        changes,
        rules: clean,
        progress,
        flag: { ...mark, recipe: { ...recipe, name, img }, ...(pair.auto.length && { pair }) }
      })
    );
  if (own.length)
    effects.push(
      effectData({
        ...shared,
        changes: own,
        own: true,
        flag: effects.length ? { ...mark, part: true } : { ...mark, recipe: { ...recipe, name, img } }
      })
    );
  return effects;
}
export const compileRecipe = (recipe, { itemName, itemType = "weapon" } = {}) =>
  compileEffects({ ...recipe, name: recipe.name || itemName }, { itemType })[0];

// null se o efeito não veio da forja
export function recipeFromEffect(effect) {
  const recipe = effectFlag(effect)?.recipe;
  return recipe ? normalizeRecipe({ ...clone(recipe), id: randomID() }) : null;
}

export function scaleRecipe(recipe, factor) {
  const scale = group => value => {
    const field = blockOf(group, value.id).fields.find(f => f.key === "amount");
    // limiar de crítico não escala
    if (!field || value.id === "critical") return value;
    const amount = Math.sign(value.amount) * Math.max(1, Math.round(Math.abs(value.amount) * factor));
    return { ...value, amount: clamp(amount, field.min, field.max) };
  };
  return { ...recipe, passives: recipe.passives.map(scale("passives")), then: recipe.then.map(scale("then")) };
}

export async function applyRecipe({ recipe: source, item = null, actor = null }) {
  const target = item ?? actor;
  if (!target?.isOwner) throw new ForgeError(`${K}.Error.owner`);
  if (!game.user.isGM && !game.settings.get(MODULE_ID, SETTINGS.PLAYER_COMPOSE)) throw new ForgeError(`${K}.Error.gmOnly`);
  const recipe = normalizeRecipe(source);
  const [error] = validateRecipe(recipe, item, actor ?? undefined);
  if (error) throw new ForgeError(`${K}.Error.reason`, { reason: error });
  const effects = compileEffects(recipe, { itemType: item?.type });
  await transact(target, async tx => {
    // flags que o sistema usa em efeito temporário
    if (!item)
      for (const e of effects)
        e.flags.projectfu = {
          Source: { name: e.name, actorUuid: actor.uuid, itemUuid: null, effectUuid: null, fuid: null },
          ...(recipe.duration !== "none" && { Temporary: true })
        };
    await tx.create(target, "ActiveEffect", effects);
  });
  return report({
    op: "compose",
    ok: true,
    actor: actor ?? item.actor,
    item,
    target,
    title: t(`${K}.Outcome.compose`, { effect: effects[0].name, target: target.name }),
    lines: [line("fa-solid fa-feather-pointed", describeRecipe(recipe), "ok")]
  });
}

const stored = () => game.settings.get(MODULE_ID, SETTINGS.RECIPES) ?? [];
export const listRecipes = () => stored().map(normalizeRecipe);
const store = list => {
  if (!game.user.isGM) throw new ForgeError(`${K}.Error.gmOnly`);
  return game.settings.set(MODULE_ID, SETTINGS.RECIPES, list);
};
export async function saveRecipe(source) {
  const recipe = normalizeRecipe(source);
  const [error] = validateRecipe(recipe);
  if (error) throw new ForgeError(`${K}.Error.reason`, { reason: error });
  const list = stored();
  const at = list.findIndex(r => r.id === recipe.id);
  await store(at < 0 ? [...list, recipe] : list.with(at, recipe));
  return recipe;
}
export const deleteRecipe = id => store(stored().filter(r => r.id !== id));

export const fitsItem = (recipe, item) => !validateRecipe(recipe, item).length;
