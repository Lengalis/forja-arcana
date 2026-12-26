// Rito Base de Hércules + Os 10 Mega Efeitos Supremos (Escolhidos de cada Panteão).
// Cada um dos 10 Escolhidos possui um arquétipo mecânico único em Fabula Ultima.
import { t } from "../../util.js";
import { MODE, TRIGGER, PREDICATE, ACTION, change, rule } from "../native.js";
import { K, ATTACKS, ROLLS, clockId, filled, tick, tickCap, emptied, strikes, gains, heroOnly, forTypes, msg } from "./helpers.js";

const BOSSES = ["elite", "champion"];

export const APEX_RITES = {
  // =========================================================================
  // 1. OLIMPO — HÉRCULES (Base: Pele de Nemeia + Apex: Os Doze Trabalhos [12])
  // =========================================================================
  heraclesBase: {
    icon: "fa-solid fa-dumbbell",
    fields: [],
    changes: () => [change("resources.hp.bonus", 15), change("bonuses.incomingDamage.physical", -4)],
    rules: (v, env) => [
      strikes("floor(&ats(mig)/2)", {
        damageTypes: ["physical", "fire", "light"],
        predicates: [PREDICATE.species("initial", ["monster", "beast"]), PREDICATE.rank(["soldier", "companion"])]
      }),
      strikes("floor(&ats(mig)/2)", {
        damageTypes: ["physical", "fire", "light"],
        predicates: [PREDICATE.rank(BOSSES)]
      }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["physical", "fire", "light"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.species("initial", ["monster", "beast"])],
        selector: "initial"
      }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["physical", "fire", "light"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.rank(BOSSES)],
        selector: "initial"
      }),
      rule(TRIGGER.status("crisis"), [ACTION.cleanse(), ACTION.status("guard")], { selector: "self" }),
      ...gains(TRIGGER.status("crisis"), [["hp", "&ats(mig)*2"]], { ...env, text: t(`${K}.heraclesBase.gain`) })
    ]
  },

  heraclesApex: {
    icon: "fa-solid fa-crown",
    fields: [],
    clock: 14,
    changes: () => [change("resources.hp.bonus", 20), change("bonuses.incomingDamage.physical", -4)],
    rules: (v, env) => [
      // Avanço dos 12 Trabalhos (Relógio Sentinela 12 -> 14/14 para Apoteose 1x/conflito!)
      rule(TRIGGER.resolved(["accuracy"]), [tickCap("heraclesApex", 1, 12)], {
        predicates: [PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      rule(TRIGGER.resolved(["accuracy"]), [tickCap("heraclesApex", 1, 12)], {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "self"
      }),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [tickCap("heraclesApex", 1, 12)], { selector: "self" }),
      ...gains(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [["hp", "floor(&ats(mig)/2)"]], {
        ...env,
        text: t(`${K}.heraclesApex.endure`)
      }),
      rule(TRIGGER.spent({ resource: "fp" }), [tickCap("heraclesApex", 2, 12), ACTION.cleanse(), ACTION.status("guard")], { selector: "self" }),
      rule(TRIGGER.anyStatus("crisis"), [tickCap("heraclesApex", 2, 12)], { predicates: [PREDICATE.enemy()], selector: "self" }),
      // Marco 3+ (Hidra de Lerna): veneno + ignora Resistências
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["physical", "fire", "light"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.clock(clockId("heraclesApex"), 3)],
        selector: "initial"
      }),
      ...forTypes(["physical", "fire", "light"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("poisoned")], {
          predicates: [PREDICATE.clock(clockId("heraclesApex"), 3)],
          selector: "initial"
        })
      ),
      // Marco 6+ (Aves de Estínfalo): +2 precisão/opostos + floor(VIG/2)+2 dano
      rule(TRIGGER.rolling(["accuracy", "opposed"]), [ACTION.bonus(2)], {
        predicates: [PREDICATE.clock(clockId("heraclesApex"), 6)],
        selector: "self"
      }),
      strikes("floor(&ats(mig)/2) + 2", {
        damageTypes: ["physical", "fire", "light"],
        predicates: [PREDICATE.clock(clockId("heraclesApex"), 6)]
      }),
      // Marco 9+ (Cérbero): ignora Imunidades; em Crise ganha Barreira + Aura
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["physical", "fire", "light"] }),
        [ACTION.traits("ignore-immunities")],
        { predicates: [PREDICATE.clock(clockId("heraclesApex"), 9)], selector: "initial" }
      ),
      rule(TRIGGER.combat("startOfTurn"), [ACTION.status("barrier"), ACTION.status("aura")], {
        predicates: [PREDICATE.clock(clockId("heraclesApex"), 9), PREDICATE.effect("self", "crisis")],
        selector: "self"
      }),
      // Marco ==12 (Apoteose Olímpica, 1x/conflito -> gains antes de pular +2 para 14/14!)
      ...gains(
        TRIGGER.resolved(ATTACKS),
        [
          ["hp", "&ats(mig)*3"],
          ["fp", heroOnly(1)]
        ],
        {
          ...env,
          text: t(`${K}.heraclesApex.apotheosis`),
          predicates: [PREDICATE.clock(clockId("heraclesApex"), 12, "equals"), PREDICATE.check({ outcome: "success" })]
        }
      ),
      rule(
        TRIGGER.resolved(ATTACKS),
        [
          ACTION.damage("$hr + &ats(mig)", "light", ["ignore-resistances", "ignore-immunities"]),
          msg(env, `${t(`${K}.heraclesApex.climax`)} @GAIN[25 hp] @EFFECT[barrier]`)
        ],
        { predicates: [PREDICATE.clock(clockId("heraclesApex"), 12, "equals"), PREDICATE.check({ outcome: "success" })], selector: "initial" }
      ),
      rule(TRIGGER.resolved(ATTACKS), [tick("heraclesApex", 2)], {
        predicates: [PREDICATE.clock(clockId("heraclesApex"), 12, "equals"), PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      emptied("heraclesApex")
    ]
  },

  // =========================================================================
  // 2. SUBMUNDO — HADES (Apex SEM Relógio: Soberano da Crise & Sifão do Estige)
  // =========================================================================
  hadesApex: {
    icon: "fa-solid fa-skull-crossbones",
    fields: [],
    changes: () => [
      change("affinities.dark.current", "2", MODE.UPGRADE),
      change("immunities.shaken.base", "true", MODE.OVERRIDE),
      change("immunities.poisoned.base", "true", MODE.OVERRIDE)
    ],
    rules: (v, env) => [
      // Óbolo Supremo quando qualquer inimigo entra em Crise
      rule(
        TRIGGER.anyStatus("crisis"),
        [ACTION.status("barrier"), ACTION.status("aura"), msg(env, `${t(`${K}.hadesApex.obol`)} @LOSS[10 mp] @EFFECT[shaken]`)],
        { predicates: [PREDICATE.enemy()], selector: "self" }
      ),
      ...gains(
        TRIGGER.anyStatus("crisis"),
        [
          ["hp", 20],
          ["mp", 20]
        ],
        { ...env, text: t(`${K}.hadesApex.harvest`), predicates: [PREDICATE.enemy()] }
      ),
      // Execução do Tártaro contra alvos em Crise
      strikes("floor(&ats(wlp)/2) + $mbs", { predicates: [PREDICATE.effect("initial", "crisis")] }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"] }),
        [ACTION.traits("absorb-half", "ignore-resistances", "ignore-immunities")],
        { predicates: [PREDICATE.effect("initial", "crisis")], selector: "initial" }
      ),
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.status("slow"), ACTION.status("weak")], {
        predicates: [PREDICATE.effect("initial", "crisis")],
        selector: "initial"
      }),
      // Sifão do Estige em alvo único (dark/earth)
      ...forTypes(["dark", "earth"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.resource("mp", "-$hr")], {
          predicates: [PREDICATE.targeting("single")],
          selector: "initial"
        })
      ),
      // Portões do Tártaro ao gastar 1 PF
      rule(
        TRIGGER.spent({ resource: "fp" }),
        [ACTION.cleanse(), msg(env, `${t(`${K}.hadesApex.gates`)} @DMG[15 dark] @LOSS[15 mp] @EFFECT[shaken]`)],
        { selector: "self" }
      ),
      ...gains(
        TRIGGER.spent({ resource: "fp" }),
        [
          ["hp", 20],
          ["mp", 20]
        ],
        { ...env, text: t(`${K}.hadesApex.revive`) }
      ),
      // Riquezas de Plutão ao fim do conflito
      ...gains(TRIGGER.combat("endOfCombat"), [["zenit", heroOnly("$cl*15")]], { ...env, text: t(`${K}.hadesApex.pluto`) })
    ]
  },

  // =========================================================================
  // 3. NORTE — RAGNARÖK (Apex Sentinela 6->8/8: Fimbulvetr & Muspelheim Encarnado)
  // =========================================================================
  ragnarokApex: {
    icon: "fa-solid fa-fire-flame-curved",
    fields: [],
    clock: 8,
    changes: () => [
      change("bonuses.damage.all", 4),
      { key: "flags.projectfu.critThreshold.accuracyCheck.all", mode: MODE.OVERRIDE, value: "5" }
    ],
    rules: (v, env) => [
      rule(TRIGGER.combat("startOfRound"), [tickCap("ragnarokApex", 1, 6)], { selector: "self" }),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 12 }), [tickCap("ragnarokApex", 1, 6)], { selector: "self" }),
      rule(TRIGGER.status("crisis"), [tickCap("ragnarokApex", 2, 6)], { selector: "self" }),
      // Fimbulvetr (1-3): +3 dano e Lento
      strikes(3, { predicates: [PREDICATE.clock(clockId("ragnarokApex"), 1), PREDICATE.clock(clockId("ragnarokApex"), 3, "lessThanOrEqual")] }),
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.status("slow")], {
        predicates: [PREDICATE.clock(clockId("ragnarokApex"), 1), PREDICATE.clock(clockId("ragnarokApex"), 3, "lessThanOrEqual")],
        selector: "initial"
      }),
      // Chama de Surtr (4-7, não acumula com 8/8): +(VIG+VON)/2, ignora Resistências e Imunidades; Crítico explode $hr Fogo
      strikes("floor((&ats(mig) + &ats(wlp))/2)", {
        predicates: [PREDICATE.clock(clockId("ragnarokApex"), 4), PREDICATE.clock(clockId("ragnarokApex"), 7, "lessThanOrEqual")]
      }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"] }),
        [ACTION.traits("ignore-resistances", "ignore-immunities")],
        { predicates: [PREDICATE.clock(clockId("ragnarokApex"), 4)], selector: "initial" }
      ),
      rule(TRIGGER.resolved(ATTACKS), [ACTION.damage("$hr", "fire", ["ignore-resistances", "ignore-immunities"])], {
        predicates: [PREDICATE.clock(clockId("ragnarokApex"), 4), PREDICATE.check({ outcome: "critical" })],
        selector: "initial"
      }),
      // Crepúsculo dos Deuses (==6, 1x/conflito -> gains antes de pular +2 para 8/8!)
      ...gains(
        TRIGGER.combat("startOfTurn"),
        [
          ["hp", -15],
          ["fp", heroOnly(1)]
        ],
        { ...env, text: t(`${K}.ragnarokApex.ascend`), predicates: [PREDICATE.clock(clockId("ragnarokApex"), 6, "equals")] }
      ),
      rule(
        TRIGGER.combat("startOfTurn"),
        [
          ACTION.cleanse(),
          ACTION.status("enraged"),
          msg(env, `${t(`${K}.ragnarokApex.twilight`)} @DMG[20 fire] @DMG[10 dark] @EFFECT[weak] @EFFECT[shaken]`),
          tick("ragnarokApex", 2)
        ],
        { predicates: [PREDICATE.clock(clockId("ragnarokApex"), 6, "equals")], selector: "self" }
      ),
      // Estado Ascendido (8/8, substitui 4-7): queima -5 PV/turno mas +8 (+4 passivo = +12 total) até o fim do conflito!
      strikes(8, { predicates: [PREDICATE.clock(clockId("ragnarokApex"), 8)] }),
      ...gains(TRIGGER.combat("endOfTurn"), [["hp", -5]], {
        ...env,
        text: t(`${K}.ragnarokApex.burn`),
        predicates: [PREDICATE.clock(clockId("ragnarokApex"), 8)]
      }),
      emptied("ragnarokApex")
    ]
  },

  // =========================================================================
  // 4. COSMOS — CRONOS (Apex: Singularidade Temporal — Rebobinar & Tempo Parado)
  // =========================================================================
  chronosApex: {
    icon: "fa-solid fa-hourglass-half",
    fields: [],
    clock: 4,
    changes: () => [change("derived.init.bonus", 6), change("immunities.slow.base", "true", MODE.OVERRIDE)],
    rules: (v, env) => [
      rule(TRIGGER.combat("startOfTurn"), [tickCap("chronosApex", 1, 4)], { selector: "self" }),
      rule(TRIGGER.resolved(ROLLS), [tickCap("chronosApex", 1, 4)], {
        predicates: [PREDICATE.check({ outcome: "success", parity: "even" })],
        selector: "self"
      }),
      rule(TRIGGER.spent({ resource: "fp" }), [tickCap("chronosApex", 2, 4)], { selector: "self" }),
      // Rebobinar Catástrofe em Fumble
      rule(TRIGGER.resolved(ROLLS), [tickCap("chronosApex", 2, 4), ACTION.status("barrier")], {
        predicates: [PREDICATE.check({ outcome: "fumble" })],
        selector: "self"
      }),
      ...gains(TRIGGER.resolved(ROLLS), [["mp", 15]], {
        ...env,
        text: t(`${K}.chronosApex.rewind`),
        predicates: [PREDICATE.check({ outcome: "fumble" })]
      }),
      // Distorção Temporal (2+): -10 PM em feitiços caros + +2 em testes
      rule(TRIGGER.spellCost({ atLeast: 15 }), [ACTION.expense(-10)], {
        predicates: [PREDICATE.clock(clockId("chronosApex"), 2)],
        selector: "self"
      }),
      rule(TRIGGER.rolling(["accuracy", "magic", "opposed"]), [ACTION.bonus(2)], {
        predicates: [PREDICATE.clock(clockId("chronosApex"), 2)],
        selector: "self"
      }),
      // Dilatação Defensiva (3+): reduz dano recebido em -8
      rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [ACTION.extraDamage(-8)], {
        predicates: [PREDICATE.clock(clockId("chronosApex"), 3)],
        selector: "self"
      }),
      // Tempo Parado (4/4): gains antes de zerar o relógio!
      ...gains(TRIGGER.resolved(ATTACKS), [["mp", 20]], {
        ...env,
        text: t(`${K}.chronosApex.surge`),
        predicates: [PREDICATE.clock(clockId("chronosApex"), 4), PREDICATE.check({ outcome: "success" })]
      }),
      rule(
        TRIGGER.resolved(ATTACKS),
        [
          ACTION.damage("$hr + &ats(ins)", "ice", ["ignore-resistances", "ignore-immunities", "mind-point-loss"]),
          ACTION.status("slow"),
          ACTION.status("dazed"),
          msg(env, `${t(`${K}.chronosApex.stop`)} @GAIN[15 mp] @EFFECT[aura] @LOSS[15 mp]`)
        ],
        { predicates: [PREDICATE.clock(clockId("chronosApex"), 4), PREDICATE.check({ outcome: "success" })], selector: "initial" }
      ),
      rule(TRIGGER.resolved(ATTACKS), [ACTION.untrack(clockId("chronosApex"))], {
        predicates: [PREDICATE.clock(clockId("chronosApex"), 4), PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      emptied("chronosApex")
    ]
  },

  // =========================================================================
  // 5. ORIENTE — AMATERASU (Apex de Cura/Suporte: Espelho Yata-no-Kagami)
  // =========================================================================
  amaterasuApex: {
    icon: "fa-solid fa-sun",
    fields: [],
    clock: 4,
    changes: () => [
      change("affinities.light.current", "3", MODE.UPGRADE),
      change("affinities.fire", "upgrade", MODE.CUSTOM),
      change("immunities.dazed.base", "true", MODE.OVERRIDE)
    ],
    rules: (v, env) => [
      // Alvorada no início do conflito
      rule(
        TRIGGER.combat("startOfCombat"),
        [ACTION.status("aura"), ACTION.status("barrier"), msg(env, `${t(`${K}.amaterasuApex.dawn`)} @EFFECT[aura] @EFFECT[barrier] @GAIN[15 hp]`)],
        { selector: "self" }
      ),
      // Curas ampliadas + carregam o Espelho (1x por magia lançada, não por alvo)
      rule(TRIGGER.healRoll(), [ACTION.extraResource("floor(&ats(wlp)/2) + $bc")], { selector: "self" }),
      rule(TRIGGER.resolved(["magic"]), [tickCap("amaterasuApex", 1, 4)], {
        predicates: [PREDICATE.spell({ offensive: "false" })],
        selector: "self"
      }),
      ...gains(TRIGGER.resolved(["magic"]), [["mp", 8]], {
        ...env,
        text: t(`${K}.amaterasuApex.grace`),
        predicates: [PREDICATE.spell({ offensive: "false" })]
      }),
      // Gasto de PF invoca Amanhecer
      rule(
        TRIGGER.spent({ resource: "fp" }),
        [
          tickCap("amaterasuApex", 2, 4),
          ACTION.cleanse(),
          ACTION.status("aura"),
          ACTION.status("barrier"),
          msg(env, `${t(`${K}.amaterasuApex.blessing`)} @GAIN[25 hp] @GAIN[15 mp]`)
        ],
        { selector: "self" }
      ),
      // Reflexo Divino sob Aura contra feitiços ou dano de Trevas
      rule(TRIGGER.struck({ itemGroups: ["spell"] }), [ACTION.damage("floor(&ats(wlp)/2) + $hr", "light", ["ignore-resistances"]), ACTION.status("dazed")], {
        predicates: [PREDICATE.effect("self", "aura")],
        selector: "source"
      }),
      rule(TRIGGER.struck({ damageType: "dark", itemGroups: ["attack"] }), [ACTION.damage("floor(&ats(wlp)/2) + $hr", "light", ["ignore-resistances"]), ACTION.status("dazed")], {
        predicates: [PREDICATE.effect("self", "aura")],
        selector: "source"
      }),
      // Sol de Amanoiwato (4/4): gains antes de zerar o relógio!
      ...gains(
        TRIGGER.combat("startOfTurn"),
        [
          ["hp", 15],
          ["mp", 15]
        ],
        { ...env, text: t(`${K}.amaterasuApex.renew`), predicates: [PREDICATE.clock(clockId("amaterasuApex"), 4)] }
      ),
      rule(
        TRIGGER.combat("startOfTurn"),
        [
          ACTION.cleanse(),
          msg(env, `${t(`${K}.amaterasuApex.zenith`)} @GAIN[20 hp] @DMG[15 light] @EFFECT[dazed]`),
          ACTION.untrack(clockId("amaterasuApex"))
        ],
        { predicates: [PREDICATE.clock(clockId("amaterasuApex"), 4)], selector: "self" }
      ),
      emptied("amaterasuApex")
    ]
  },

  // =========================================================================
  // 6. MONSTROS POP — CTHULHU (Apex Sentinela 6->8/8: As Estrelas Estão Certas)
  // =========================================================================
  riteOfTheSunkenStar: {
    icon: "fa-solid fa-eye",
    fields: [],
    clock: 8,
    rules: (v, env) => [
      rule(TRIGGER.combat("startOfCombat"), [msg(env, `${t(`${K}.riteOfTheSunkenStar.dread`)} @EFFECT[shaken]`)], { selector: "self" }),
      rule(TRIGGER.combat("startOfRound"), [tickCap("riteOfTheSunkenStar", 1, 6)], { selector: "self" }),
      // Carne Não-Euclidiana: perder >=15 PV atordoa e drena PM do atacante
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [tickCap("riteOfTheSunkenStar", 1, 6)], { selector: "self" }),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [ACTION.status("dazed"), ACTION.resource("mp", "-&ats(wlp)")], {
        predicates: [PREDICATE.enemy()],
        selector: "source"
      }),
      // Selo de Fábula Cósmica
      rule(
        TRIGGER.spent({ resource: "fp" }),
        [
          tickCap("riteOfTheSunkenStar", 2, 6),
          ACTION.cleanse("dazed"),
          ACTION.cleanse("shaken"),
          ACTION.cleanse("slow"),
          ACTION.cleanse("weak"),
          ACTION.status("aura"),
          msg(env, `${t(`${K}.riteOfTheSunkenStar.rift`)} @DMG[15 dark] @LOSS[10 mp]`)
        ],
        { selector: "self" }
      ),
      // Colapso da Sanidade (alvo único: perda de PM = $hr + $tsc*3!)
      ...forTypes(["dark", "ice"], dt =>
        rule(
          TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }),
          [ACTION.damage("$hr + $tsc*3", "dark", ["mind-point-loss"])],
          { predicates: [PREDICATE.targeting("single")], selector: "initial" }
        )
      ),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["dark", "ice"] }),
        [ACTION.traits("ignore-resistances", "ignore-immunities")],
        { predicates: [PREDICATE.clock(clockId("riteOfTheSunkenStar"), 4)], selector: "initial" }
      ),
      // Ph'nglui mglw'nafh (==6, 1x/conflito -> gains antes de pular +2 para 8/8!)
      ...gains(
        TRIGGER.combat("startOfTurn"),
        [
          ["hp", -10],
          ["mp", "&ats(wlp)*3"],
          ["fp", heroOnly(1)]
        ],
        { ...env, text: t(`${K}.riteOfTheSunkenStar.awaken`), predicates: [PREDICATE.clock(clockId("riteOfTheSunkenStar"), 6, "equals")] }
      ),
      rule(
        TRIGGER.combat("startOfTurn"),
        [
          ACTION.status("shaken"),
          msg(env, `${t(`${K}.riteOfTheSunkenStar.call`)} @DMG[20 dark] @LOSS[20 mp] @EFFECT[dazed] @EFFECT[shaken]`),
          tick("riteOfTheSunkenStar", 2)
        ],
        { predicates: [PREDICATE.clock(clockId("riteOfTheSunkenStar"), 6, "equals")], selector: "self" }
      ),
      // R'lyeh Emersa (8/8): +($bc*2 + 4) em Trevas e Gelo
      strikes("$bc*2 + 4", {
        damageTypes: ["dark", "ice"],
        predicates: [PREDICATE.clock(clockId("riteOfTheSunkenStar"), 8)]
      }),
      emptied("riteOfTheSunkenStar")
    ]
  },

  // =========================================================================
  // 7. CHINA — SUN WUKONG (Apex Sentinela 6->8/8: Rebelião no Palácio Celestial)
  // =========================================================================
  riteSunWukongApex: {
    icon: "fa-solid fa-cloud-bolt",
    fields: [],
    clock: 8,
    changes: () => [change("derived.init.bonus", 4), change("bonuses.accuracy.accuracyMelee", 1)],
    rules: (v, env) => [
      rule(TRIGGER.combat("startOfCombat"), [ACTION.status("barrier")], { selector: "self" }),
      // Bastão Ruyi Supremo (Paridade Melee)
      rule(
        TRIGGER.resolved(["accuracy"]),
        [ACTION.damage("$hr + floor(&ats(dex)/2)", "air", ["ignore-resistances"])],
        { predicates: [PREDICATE.weapon({ weaponType: "melee" }), PREDICATE.check({ outcome: "success", parity: "odd" })], selector: "initial" }
      ),
      ...gains(TRIGGER.resolved(["accuracy"]), [["mp", "&ats(dex)"]], {
        ...env,
        text: t(`${K}.riteSunWukongApex.oddMp`),
        predicates: [PREDICATE.weapon({ weaponType: "melee" }), PREDICATE.check({ outcome: "success", parity: "odd" })]
      }),
      rule(
        TRIGGER.resolved(["accuracy"]),
        [ACTION.status("dazed"), ACTION.status("slow")],
        { predicates: [PREDICATE.weapon({ weaponType: "melee" }), PREDICATE.check({ outcome: "success", parity: "even" })], selector: "initial" }
      ),
      rule(
        TRIGGER.resolved(["accuracy"]),
        [ACTION.status("guard"), ACTION.status("barrier")],
        { predicates: [PREDICATE.weapon({ weaponType: "melee" }), PREDICATE.check({ outcome: "success", parity: "even" })], selector: "self" }
      ),
      // Relógio Sentinela: Caos no Palácio Celestial (cap 6 -> 8/8)
      rule(TRIGGER.resolved(["accuracy"]), [tickCap("riteSunWukongApex", 1, 6)], {
        predicates: [PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      rule(TRIGGER.resolved(["accuracy"]), [tickCap("riteSunWukongApex", 1, 6)], {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "self"
      }),
      rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [tickCap("riteSunWukongApex", 1, 6)], { selector: "self" }),
      // Clones de Cabelo ao gastar 1 PF
      rule(
        TRIGGER.spent({ resource: "fp" }),
        [
          tickCap("riteSunWukongApex", 2, 6),
          ACTION.cleanse(),
          ACTION.status("aura"),
          ACTION.status("barrier"),
          msg(env, `${t(`${K}.riteSunWukongApex.clones`)} @DMG[15 fire]`)
        ],
        { selector: "self" }
      ),
      ...gains(TRIGGER.spent({ resource: "fp" }), [["hp", "&ats(dex)*2"]], { ...env, text: t(`${K}.riteSunWukongApex.cloud`) }),
      // Igual aos Céus! (==6, 1x/conflito -> cleanse e gains antes de pular +2 para 8/8!)
      rule(TRIGGER.resolved(["accuracy"]), [ACTION.cleanse()], {
        predicates: [PREDICATE.clock(clockId("riteSunWukongApex"), 6, "equals"), PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      ...gains(TRIGGER.resolved(["accuracy"]), [["fp", heroOnly(1)]], {
        ...env,
        text: t(`${K}.riteSunWukongApex.fpGain`),
        predicates: [PREDICATE.clock(clockId("riteSunWukongApex"), 6, "equals"), PREDICATE.check({ outcome: "success" })]
      }),
      rule(
        TRIGGER.resolved(["accuracy"]),
        [
          ACTION.damage("$hr + &ats(dex)", "fire", ["ignore-resistances", "ignore-immunities"]),
          msg(env, t(`${K}.riteSunWukongApex.equalHeaven`))
        ],
        { predicates: [PREDICATE.clock(clockId("riteSunWukongApex"), 6, "equals"), PREDICATE.check({ outcome: "success" })], selector: "initial" }
      ),
      rule(TRIGGER.resolved(["accuracy"]), [tick("riteSunWukongApex", 2)], {
        predicates: [PREDICATE.clock(clockId("riteSunWukongApex"), 6, "equals"), PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      // Estado Ascendido (8/8): +floor(DES/2)+4 dano ignorando Resistências e Imunidades
      strikes("floor(&ats(dex)/2) + 4", { itemGroups: ["attack"], predicates: [PREDICATE.clock(clockId("riteSunWukongApex"), 8)] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack"] }), [ACTION.traits("ignore-resistances", "ignore-immunities")], {
        predicates: [PREDICATE.clock(clockId("riteSunWukongApex"), 8)],
        selector: "initial"
      }),
      emptied("riteSunWukongApex")
    ]
  },

  // =========================================================================
  // 8. CRISTÃ — ARCANJO MIGUEL (Apex Sentinela 7->8/8: As Sete Trombetas)
  // =========================================================================
  michaelSevenTrumpets: {
    icon: "fa-solid fa-sun",
    fields: [],
    clock: 8,
    changes: () => [change("affinities.light.current", "2", MODE.UPGRADE), change("bonuses.damage.demon", 5)],
    rules: (v, env) => [
      rule(TRIGGER.combat("startOfCombat"), [tickCap("michaelSevenTrumpets", 1, 7), ACTION.status("aura")], { selector: "self" }),
      rule(TRIGGER.combat("startOfRound"), [tickCap("michaelSevenTrumpets", 1, 7)], { selector: "self" }),
      ...forTypes(["light", "fire"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("michaelSevenTrumpets", 1, 7)], {
          selector: "self"
        })
      ),
      ...forTypes(["light", "fire"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("michaelSevenTrumpets", 1, 7)], {
          predicates: [PREDICATE.species("initial", ["demon"])],
          selector: "self"
        })
      ),
      ...forTypes(["light", "fire"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("michaelSevenTrumpets", 1, 7)], {
          predicates: [PREDICATE.rank(["champion"])],
          selector: "self"
        })
      ),
      // Clamor de Fábula
      rule(TRIGGER.spent({ resource: "fp" }), [tickCap("michaelSevenTrumpets", 2, 7), ACTION.cleanse()], { selector: "self" }),
      ...gains(
        TRIGGER.spent({ resource: "fp" }),
        [
          ["hp", "&ats(wlp) + $mbs*5"],
          ["mp", "&ats(wlp) + $mbs*3"]
        ],
        { ...env, text: t(`${K}.michaelSevenTrumpets.prayer`) }
      ),
      // 3ª Trombeta+: ignora Resistências e Imunidades (mantém Absorção intacta!)
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["light", "fire"] }),
        [ACTION.traits("ignore-resistances", "ignore-immunities")],
        { predicates: [PREDICATE.clock(clockId("michaelSevenTrumpets"), 3)], selector: "initial" }
      ),
      // 5ª Trombeta+: +2 Precisão/Magia + +&ats(wlp) dano
      rule(TRIGGER.rolling(ATTACKS), [ACTION.bonus(2)], {
        predicates: [PREDICATE.clock(clockId("michaelSevenTrumpets"), 5)],
        selector: "self"
      }),
      strikes("&ats(wlp)", {
        damageTypes: ["light", "fire"],
        predicates: [PREDICATE.clock(clockId("michaelSevenTrumpets"), 5)]
      }),
      // A SÉTIMA TROMBETA (==7, alvo único, 1x/conflito -> dano e gains antes de pular +1 para 8/8!)
      ...forTypes(["light", "fire"], dt =>
        rule(
          TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }),
          [
            ACTION.damage("$hr + &ats(wlp) + $bc", "light", ["ignore-resistances", "ignore-immunities"]),
            ACTION.status("dazed"),
            ACTION.status("shaken"),
            msg(env, `${t(`${K}.michaelSevenTrumpets.judgment`)} @GAIN[20 hp] @GAIN[15 mp]`)
          ],
          { predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("michaelSevenTrumpets"), 7, "equals")], selector: "initial" }
        )
      ),
      ...forTypes(["light", "fire"], dt =>
        gains(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [["fp", heroOnly(1)]], {
          ...env,
          text: t(`${K}.michaelSevenTrumpets.triumph`),
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("michaelSevenTrumpets"), 7, "equals"), PREDICATE.rank(BOSSES)]
        })
      ).flat(),
      ...forTypes(["light", "fire"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tick("michaelSevenTrumpets", 1)], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("michaelSevenTrumpets"), 7, "equals")],
          selector: "self"
        })
      ),
      emptied("michaelSevenTrumpets")
    ]
  },

  // =========================================================================
  // 9. ANGLO-SAXÃ — BEOWULF (Apex SEM Relógio: Duelista 1v1 Mata-Chefes!)
  // =========================================================================
  apexRiteOfBeowulf: {
    icon: "fa-solid fa-khanda",
    fields: [],
    changes: () => [
      change("resources.hp.bonus", 20),
      change("bonuses.damage.monster", 5),
      change("bonuses.accuracy.accuracyMelee", 1)
    ],
    rules: (v, env) => [
      // Aperto de Trinta Homens (Duelo 1v1 contra Chefes ou Monstros comuns — mutuamente exclusivo!)
      strikes("floor(&ats(mig)/2) + $mbs", {
        damageTypes: ["physical", "fire"],
        predicates: [PREDICATE.targeting("single"), PREDICATE.rank(BOSSES)]
      }),
      strikes("floor(&ats(mig)/2) + $mbs", {
        damageTypes: ["physical", "fire"],
        predicates: [PREDICATE.targeting("single"), PREDICATE.species("initial", ["monster"]), PREDICATE.rank(["soldier", "companion"])]
      }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["physical", "fire"] }),
        [ACTION.traits("ignore-resistances", "ignore-immunities")],
        { predicates: [PREDICATE.targeting("single"), PREDICATE.rank(BOSSES)], selector: "initial" }
      ),
      rule(TRIGGER.resolved(ATTACKS), [ACTION.status("weak")], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.rank(BOSSES), PREDICATE.check({ outcome: "success" })],
        selector: "initial"
      }),
      ...gains(
        TRIGGER.resolved(ATTACKS),
        [
          ["hp", "$hr"],
          ["mp", "$hr"]
        ],
        {
          ...env,
          text: t(`${K}.apexRiteOfBeowulf.grip`),
          predicates: [PREDICATE.targeting("single"), PREDICATE.rank(BOSSES), PREDICATE.check({ outcome: "success" })]
        }
      ),
      // Juramento do Bēot ao gastar 1 PF
      rule(
        TRIGGER.spent({ resource: "fp" }),
        [ACTION.cleanse(), ACTION.status("guard"), ACTION.status("aura"), msg(env, `${t(`${K}.apexRiteOfBeowulf.beot`)} @GAIN[15 hp] @GAIN[15 mp]`)],
        { selector: "self" }
      ),
      ...gains(TRIGGER.spent({ resource: "fp" }), [["hp", "&ats(mig)*2 + $bc*3"]], {
        ...env,
        text: t(`${K}.apexRiteOfBeowulf.boast`)
      }),
      // Flagelo do Wyrm: Crítico contra Chefe explode em Fogo + Chefe em Crise dá +1 PF!
      rule(
        TRIGGER.resolved(ATTACKS),
        [ACTION.damage("$hr + floor(&ats(mig)/2)", "fire", ["ignore-resistances", "ignore-immunities"]), ACTION.status("shaken"), ACTION.status("weak")],
        { predicates: [PREDICATE.rank(BOSSES), PREDICATE.check({ outcome: "critical" })], selector: "initial" }
      ),
      ...gains(
        TRIGGER.anyStatus("crisis"),
        [
          ["hp", 25],
          ["mp", 25],
          ["fp", heroOnly(1)]
        ],
        { ...env, text: t(`${K}.apexRiteOfBeowulf.glory`), predicates: [PREDICATE.enemy(), PREDICATE.rank(BOSSES)] }
      )
    ]
  },

  // =========================================================================
  // 10. MEDIEVAL — REI ARTUR (Apex Sentinela 6->8/8: Rei de Outrora e do Porvir)
  // =========================================================================
  riteKingArthurApex: {
    icon: "fa-solid fa-crown",
    fields: [],
    clock: 8,
    changes: () => [change("immunities.shaken.base", "true", MODE.OVERRIDE), change("bonuses.outgoingRecovery.hp", 5)],
    rules: (v, env) => [
      rule(
        TRIGGER.combat("startOfCombat"),
        [tickCap("riteKingArthurApex", 2, 6), ACTION.status("aura"), ACTION.status("barrier"), msg(env, t(`${K}.riteKingArthurApex.summon`))],
        { selector: "self" }
      ),
      rule(TRIGGER.resolved(["support", "group"]), [tickCap("riteKingArthurApex", 2, 6)], {
        predicates: [PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      rule(TRIGGER.resolved(ROLLS), [tickCap("riteKingArthurApex", 2, 6)], {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "self"
      }),
      rule(TRIGGER.status("guard"), [tickCap("riteKingArthurApex", 1, 6)], { selector: "self" }),
      ...gains(TRIGGER.status("guard"), [["mp", "$bc*2"]], { ...env, text: t(`${K}.riteKingArthurApex.guardMp`) }),
      // Fábula do Rei
      rule(TRIGGER.spent({ resource: "fp" }), [tickCap("riteKingArthurApex", 2, 6)], { selector: "self" }),
      ...gains(
        TRIGGER.spent({ resource: "fp" }),
        [
          ["hp", "$bc*4"],
          ["mp", "$bc*3"]
        ],
        { ...env, text: t(`${K}.riteKingArthurApex.fable`) }
      ),
      // Excalibur dos Mil Laços
      strikes("$bc + $mbs*2", { damageTypes: ["light", "physical"] }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["light", "physical"] }),
        [ACTION.traits("ignore-resistances", "ignore-immunities")],
        { predicates: [PREDICATE.clock(clockId("riteKingArthurApex"), 4)], selector: "initial" }
      ),
      // Clarão de Excalibur (==6, 1x/conflito -> gains antes de pular +2 para 8/8!)
      ...gains(TRIGGER.combat("startOfTurn"), [["fp", heroOnly(1)]], {
        ...env,
        text: t(`${K}.riteKingArthurApex.crownFp`),
        predicates: [PREDICATE.clock(clockId("riteKingArthurApex"), 6, "equals")]
      }),
      rule(
        TRIGGER.combat("startOfTurn"),
        [
          ACTION.cleanse(),
          msg(env, `${t(`${K}.riteKingArthurApex.excalibur`)} @GAIN[30 hp] @GAIN[20 mp] @EFFECT[aura] @EFFECT[barrier] @DMG[15 light]`),
          tick("riteKingArthurApex", 2)
        ],
        { predicates: [PREDICATE.clock(clockId("riteKingArthurApex"), 6, "equals")], selector: "self" }
      ),
      // Estado Ascendido (8/8 — Rei Eterno): entrar em Guarda protege também um aliado!
      rule(TRIGGER.status("guard"), [msg(env, `${t(`${K}.riteKingArthurApex.eternal`)} @GAIN[10 hp] @EFFECT[guard]`)], {
        predicates: [PREDICATE.clock(clockId("riteKingArthurApex"), 8)],
        selector: "self"
      }),
      emptied("riteKingArthurApex")
    ]
  }
};
