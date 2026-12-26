// Ritos do panteão Folclore e Mitologia da Europa Medieval (14 Ritos Base revisados e auditados para projectfu v4.16.3).
import { t } from "../../util.js";
import { MODE, TRIGGER, PREDICATE, ACTION, change, rule } from "../native.js";
import {
  K,
  ATTACKS,
  clockId,
  filled,
  tick,
  tickCap,
  emptied,
  strikes,
  gains,
  heroOnly,
  forTypes,
  parityClockRules,
  isOddRound,
  isEvenRound,
  msg
} from "./helpers.js";

const BOSSES = ["elite", "champion"];

export const MEDIEVAL_RITES = {
  // 1. Rei Artur (Base: Bainha de Avalon 4)
  riteKingArthur: {
    icon: "fa-solid fa-crown",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      strikes("$bc", { damageTypes: ["light", "physical"] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["light", "physical"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.effect("self", "crisis")],
        selector: "initial"
      }),
      rule(TRIGGER.spent({ resource: "fp" }), [tickCap("riteKingArthur", 1, 4), ACTION.status("aura")], { selector: "self" }),
      ...gains(TRIGGER.spent({ resource: "fp" }), [["hp", "$mbs*4"]], { ...env, text: t(`${K}.riteKingArthur.oath`) }),
      rule(TRIGGER.status("crisis"), [tickCap("riteKingArthur", 2, 4), ACTION.status("barrier")], { selector: "self" }),
      rule(
        TRIGGER.combat("startOfTurn"),
        [
          ACTION.cleanse(),
          msg(env, `${t(`${K}.riteKingArthur.avalon`)} @GAIN[15 hp] @GAIN[10 mp]`),
          ACTION.untrack(clockId("riteKingArthur"))
        ],
        { predicates: [PREDICATE.clock(clockId("riteKingArthur"), 4)], selector: "self" }
      ),
      emptied("riteKingArthur")
    ]
  },

  // 2. Merlin (Profecia de Avalon 4 — Economia Anacrônica de PM + Reescrever com PF)
  riteMerlin: {
    icon: "fa-solid fa-hat-wizard",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      rule(TRIGGER.spellCost({ atLeast: 10 }), [ACTION.expense(`-${filled("riteMerlin")}*3`)], {
        predicates: [PREDICATE.clock(clockId("riteMerlin"), 1)],
        selector: "self"
      }),
      rule(TRIGGER.resolved(["magic"]), [tickCap("riteMerlin", 1, 4)], {
        predicates: [PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      rule(TRIGGER.resolved(["attribute", "open"]), [tickCap("riteMerlin", 1, 4)], {
        predicates: [PREDICATE.check({ outcome: "success", parity: "even" })],
        selector: "self"
      }),
      rule(TRIGGER.spent({ resource: "fp" }), [tickCap("riteMerlin", 2, 4), ACTION.status("aura")], { selector: "self" }),
      ...gains(TRIGGER.spent({ resource: "fp" }), [["mp", "&ats(ins) + &ats(wlp)"]], { ...env, text: t(`${K}.riteMerlin.rewrite`) }),
      strikes("floor((&ats(ins) + &ats(wlp))/2)", { itemGroups: ["spell"], predicates: [PREDICATE.clock(clockId("riteMerlin"), 4)] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["spell"] }), [ACTION.traits("ignore-immunities")], {
        predicates: [PREDICATE.clock(clockId("riteMerlin"), 4)],
        selector: "initial"
      }),
      rule(
        TRIGGER.combat("endOfTurn"),
        [msg(env, `${t(`${K}.riteMerlin.fulfill`)} @GAIN[10 mp]`), ACTION.untrack(clockId("riteMerlin"))],
        { predicates: [PREDICATE.clock(clockId("riteMerlin"), 4)], selector: "self" }
      ),
      emptied("riteMerlin")
    ]
  },

  // 3. Morgana le Fay (Espelho Quebrado — Par/Ímpar + Contra-Maldição quando Inimigo ERRA!)
  riteMorganaLeFay: {
    icon: "fa-solid fa-wand-sparkles",
    fields: [],
    rules: (v, env) => [
      // Par: dazed no alvo + barrier em si
      rule(TRIGGER.resolved(ATTACKS), [ACTION.status("dazed")], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.check({ outcome: "success", parity: "even" })],
        selector: "initial"
      }),
      rule(TRIGGER.resolved(ATTACKS), [ACTION.status("barrier")], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.check({ outcome: "success", parity: "even" })],
        selector: "self"
      }),
      // Ímpar: drena -$hr PM do alvo e restaura $hr PM em si
      rule(TRIGGER.resolved(ATTACKS), [ACTION.resource("mp", "-$hr")], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.check({ outcome: "success", parity: "odd" })],
        selector: "initial"
      }),
      ...gains(TRIGGER.resolved(ATTACKS), [["mp", "$hr"]], {
        ...env,
        text: t(`${K}.riteMorganaLeFay.siphon`),
        predicates: [PREDICATE.targeting("single"), PREDICATE.check({ outcome: "success", parity: "odd" })]
      }),
      // Contra-Maldição quando inimigo ERRA contra você!
      rule(TRIGGER.resolved(ATTACKS, "target"), [ACTION.damage("$hr", "dark", ["ignore-resistances"]), ACTION.status("shaken")], {
        predicates: [PREDICATE.check({ outcome: "failure", quantifier: "all" })],
        selector: "source"
      }),
      // Dano amplificado contra dazed/shaken (mutuamente exclusivo, nunca dobra!)
      strikes("floor(&ats(wlp)/2) + 2", { damageTypes: ["dark", "ice", "poison"], predicates: [PREDICATE.effect("initial", "dazed")] }),
      strikes("floor(&ats(wlp)/2) + 2", {
        damageTypes: ["dark", "ice", "poison"],
        predicates: [PREDICATE.effect("initial", "shaken"), PREDICATE.effect("initial", "dazed", "none")]
      }),
      ...["dazed", "shaken"].map(st =>
        rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["dark", "ice", "poison"] }), [ACTION.traits("ignore-resistances")], {
          predicates: [PREDICATE.effect("initial", st)],
          selector: "initial"
        })
      )
    ]
  },

  // 4. Sir Lancelot (Lança Sem Mácula — (1-min(1,$tsc)) testa ausência de status em si!)
  riteSirLancelot: {
    icon: "fa-solid fa-chess-knight",
    fields: [],
    rules: (v, env) => [
      strikes("$mbs*2", { damageTypes: ["physical", "light", "air"], predicates: [PREDICATE.targeting("single")] }),
      strikes("(1-min(1,$tsc))*3", { damageTypes: ["physical", "light", "air"], predicates: [PREDICATE.targeting("single")], selector: "self" }),
      ...["guard", "aura"].map(st =>
        rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["physical", "light", "air"] }), [ACTION.traits("ignore-resistances")], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.effect("self", st)],
          selector: "initial"
        })
      ),
      ...forTypes(["physical", "light", "air"], dt =>
        gains(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [["mp", "(1-min(1,$tsc))*$hr"]], {
          ...env,
          text: t(`${K}.riteSirLancelot.pure`),
          predicates: [PREDICATE.targeting("single")]
        })
      ).flat(),
      rule(
        TRIGGER.spent({ resource: "fp" }),
        [ACTION.cleanse(), ACTION.status("guard"), msg(env, `${t(`${K}.riteSirLancelot.honor`)} @DMG[10 physical]`)],
        { selector: "self" }
      )
    ]
  },

  // 5. A Dama do Lago (Bênção das Águas de Nimue — Cura dobrada em Crise + Poções brew(10))
  riteLadyOfTheLake: {
    icon: "fa-solid fa-droplet",
    fields: [],
    rules: (v, env) => [
      rule(TRIGGER.healRoll(), [ACTION.extraResource("&ats(wlp)")], { selector: "self" }),
      rule(TRIGGER.healRoll(), [ACTION.extraResource("&ats(wlp)")], { predicates: [PREDICATE.effect("initial", "crisis")], selector: "self" }),
      rule(TRIGGER.consumable(["potion"], "any"), [ACTION.brew(10), ACTION.status("barrier")], { selector: "self" }),
      rule(
        TRIGGER.status("crisis"),
        [ACTION.cleanse(), msg(env, `${t(`${K}.riteLadyOfTheLake.waters`)} @GAIN[15 hp] @EFFECT[barrier]`)],
        { selector: "self" }
      ),
      ...gains(TRIGGER.status("crisis"), [["ip", heroOnly(2)]], { ...env, text: t(`${K}.riteLadyOfTheLake.gift`) })
    ]
  },

  // 6. O Cavaleiro Verde (Pacto da Decapitação 3 — Resist. Veneno/Terra + Golpe de Retorno)
  riteGreenKnight: {
    icon: "fa-solid fa-tree",
    fields: [],
    clock: 3,
    changes: () => [change("affinities.poison", "upgrade", MODE.CUSTOM), change("affinities.earth", "upgrade", MODE.CUSTOM)],
    rules: (v, env) => [
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [tickCap("riteGreenKnight", 1, 3)], { selector: "self" }),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [tickCap("riteGreenKnight", 1, 3)], {
        predicates: [PREDICATE.effect("self", "crisis")],
        selector: "self"
      }),
      ...gains(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [["hp", "floor(&ats(mig)/2)"]], { ...env, text: t(`${K}.riteGreenKnight.sap`) }),
      rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [ACTION.extraDamage(`-${filled("riteGreenKnight")}*2`)], {
        predicates: [PREDICATE.clock(clockId("riteGreenKnight"), 1)],
        selector: "self"
      }),
      // Golpe de Retorno (3/3): dano + poisoned em initial, cura + reset em self!
      rule(
        TRIGGER.striking({ itemGroups: ["attack", "spell"] }),
        [ACTION.damage("$hr + &ats(mig)", "earth"), ACTION.status("poisoned")],
        { predicates: [PREDICATE.clock(clockId("riteGreenKnight"), 3)], selector: "initial" }
      ),
      ...gains(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [["hp", 20]], {
        ...env,
        text: t(`${K}.riteGreenKnight.return`),
        predicates: [PREDICATE.clock(clockId("riteGreenKnight"), 3)]
      }),
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("riteGreenKnight"))], {
        predicates: [PREDICATE.clock(clockId("riteGreenKnight"), 3)],
        selector: "self"
      }),
      emptied("riteGreenKnight")
    ]
  },

  // 7. Robin Hood (Saque de Sherwood — Zenit & PI de Chefes + Partilha em Poções)
  riteRobinHood: {
    icon: "fa-solid fa-bow-arrow",
    fields: [],
    rules: (v, env) => [
      ...forTypes(["air", "physical", "earth"], dt =>
        gains(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [["zenit", heroOnly("$hr*5")]], {
          ...env,
          text: t(`${K}.riteRobinHood.tithe`),
          predicates: [PREDICATE.targeting("single"), PREDICATE.rank(BOSSES)]
        })
      ).flat(),
      ...gains(TRIGGER.resolved(["accuracy"]), [["ip", heroOnly(1)]], {
        ...env,
        text: t(`${K}.riteRobinHood.champIp`),
        predicates: [PREDICATE.rank(["champion"]), PREDICATE.check({ outcome: "critical" })]
      }),
      rule(TRIGGER.resolved(["accuracy"]), [ACTION.damage("$hr + 4", "air"), ACTION.status("slow")], {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "initial"
      }),
      ...gains(TRIGGER.resolved(["accuracy"]), [["zenit", heroOnly(100)]], {
        ...env,
        text: t(`${K}.riteRobinHood.split`),
        predicates: [PREDICATE.check({ outcome: "critical" })]
      }),
      rule(TRIGGER.consumable(["potion"], "any"), [ACTION.brew(10), msg(env, `${t(`${K}.riteRobinHood.share`)} @GAIN[10 hp] @GAIN[10 mp]`)], {
        selector: "self"
      })
    ]
  },

  // 8. São Jorge (Ascalon Mata-Dragões — Relógio Sentinela 6: Clímax em 4 -> pula +2 para 6/6, +1 PF 1x/conflito!)
  riteSaintGeorge: {
    icon: "fa-solid fa-dragon",
    fields: [],
    clock: 6,
    changes: () => [change("affinities.fire", "upgrade", MODE.CUSTOM)],
    rules: (v, env) => [
      strikes(`3 + ${filled("riteSaintGeorge")}`, { damageTypes: ["fire", "physical", "light"], predicates: [PREDICATE.rank(BOSSES)] }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["fire", "physical", "light"] }),
        [ACTION.traits("ignore-resistances")],
        { predicates: [PREDICATE.rank(BOSSES)], selector: "initial" }
      ),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["fire", "physical", "light"] }),
        [ACTION.traits("ignore-immunities")],
        { predicates: [PREDICATE.rank(["champion"])], selector: "initial" }
      ),
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [tickCap("riteSaintGeorge", 1, 4)], {
        predicates: [PREDICATE.rank(BOSSES)],
        selector: "self"
      }),
      rule(TRIGGER.resolved(ATTACKS), [tickCap("riteSaintGeorge", 1, 4)], {
        predicates: [PREDICATE.rank(BOSSES), PREDICATE.check({ outcome: "critical" })],
        selector: "self"
      }),
      rule(TRIGGER.struck({ damageType: "fire", itemGroups: ["attack", "spell"] }), [tickCap("riteSaintGeorge", 1, 4)], { selector: "self" }),
      // Feito Lendário (==4, 1x/conflito -> gains antes de pular +2 para 6/6!)
      ...gains(TRIGGER.combat("startOfTurn"), [["fp", heroOnly(1)]], {
        ...env,
        text: t(`${K}.riteSaintGeorge.legend`),
        predicates: [PREDICATE.clock(clockId("riteSaintGeorge"), 4, "equals")]
      }),
      rule(
        TRIGGER.combat("startOfTurn"),
        [
          ACTION.cleanse("shaken"),
          ACTION.cleanse("weak"),
          ACTION.status("aura"),
          msg(env, `${t(`${K}.riteSaintGeorge.ascalon`)} @DMG[15 light]`),
          tick("riteSaintGeorge", 2)
        ],
        { predicates: [PREDICATE.clock(clockId("riteSaintGeorge"), 4, "equals")], selector: "self" }
      ),
      emptied("riteSaintGeorge")
    ]
  },

  // 9. Fausto (Relógio de Ameaça Dívida de Mefistófeles 6 — Poder Insano com Cobrança Mortal!)
  riteFaust: {
    icon: "fa-solid fa-file-signature",
    fields: [],
    clock: 6,
    rules: (v, env) => [
      rule(TRIGGER.spellCost({ atLeast: 10 }), [ACTION.expense(`-(5 + ${filled("riteFaust")}*2)`)], { selector: "self" }),
      rule(TRIGGER.resolved(["magic"]), [tickCap("riteFaust", 1, 6)], { selector: "self" }),
      rule(TRIGGER.resolved(["magic"]), [tickCap("riteFaust", 1, 6)], {
        predicates: [PREDICATE.check({ outcome: "fumble" })],
        selector: "self"
      }),
      strikes(`${filled("riteFaust")}*2`, { damageTypes: ["dark", "fire", "bolt"] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["dark", "fire", "bolt"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.clock(clockId("riteFaust"), 3)],
        selector: "initial"
      }),
      // Cobrança da Alma (6/6 no fim do turno)
      ...gains(
        TRIGGER.combat("endOfTurn"),
        [
          ["hp", -25],
          ["mp", -15]
        ],
        { ...env, text: t(`${K}.riteFaust.collect`), predicates: [PREDICATE.clock(clockId("riteFaust"), 6)] }
      ),
      rule(
        TRIGGER.combat("endOfTurn"),
        [ACTION.status("shaken"), ACTION.status("weak"), msg(env, t(`${K}.riteFaust.devil`)), ACTION.untrack(clockId("riteFaust"))],
        { predicates: [PREDICATE.clock(clockId("riteFaust"), 6)], selector: "self" }
      ),
      // Desafiar o Demônio com PF (-3 seções!)
      rule(
        TRIGGER.spent({ resource: "fp" }),
        [tick("riteFaust", `-min(3,${filled("riteFaust")})`), ACTION.cleanse("shaken"), ACTION.cleanse("weak")],
        { selector: "self" }
      ),
      ...gains(TRIGGER.spent({ resource: "fp" }), [["mp", 15]], { ...env, text: t(`${K}.riteFaust.defy`) }),
      emptied("riteFaust")
    ]
  },

  // 10. A Tarasca (Carapaça do Ródano — +2 DEF + Quebra de Guarda + Ruptura de Enxofre)
  riteTarasque: {
    icon: "fa-solid fa-shield",
    fields: [],
    changes: () => [
      change("derived.def.bonus", 2),
      change("bonuses.incomingDamage.fire", -5),
      change("bonuses.incomingDamage.poison", -5)
    ],
    rules: (v, env) => [
      rule(TRIGGER.status("guard"), [ACTION.cleanse("slow"), ACTION.cleanse("dazed")], { selector: "self" }),
      ...gains(TRIGGER.status("guard"), [["hp", "&ats(mig)"]], { ...env, text: t(`${K}.riteTarasque.shell`) }),
      // Esmaga inimigos em Guarda (quebra Guard + +Vigor + poisoned!)
      strikes("&ats(mig)", { itemGroups: ["attack"], predicates: [PREDICATE.weapon({ weaponType: "melee" }), PREDICATE.effect("initial", "guard")] }),
      rule(TRIGGER.striking({ itemGroups: ["attack"] }), [ACTION.cleanse("guard"), ACTION.status("poisoned")], {
        predicates: [PREDICATE.weapon({ weaponType: "melee" }), PREDICATE.effect("initial", "guard")],
        selector: "initial"
      }),
      // Ruptura de Enxofre ao perder >=20 PV
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 20 }), [ACTION.damage("&ats(mig) + 5", "poison")], {
        predicates: [PREDICATE.enemy()],
        selector: "source"
      }),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 20 }), [msg(env, `${t(`${K}.riteTarasque.sulfur`)} @DMG[15 fire] @EFFECT[poisoned]`)], {
        selector: "self"
      }),
      ...gains(TRIGGER.spent({ resource: "hp", changeThreshold: 20 }), [["mp", 10]], { ...env, text: t(`${K}.riteTarasque.vent`) })
    ]
  },

  // 11. Melusina (Relógio Binário Ímpar = Dama das Fontes / Par = Serpente Alada!)
  riteMelusine: {
    icon: "fa-solid fa-water-ladder",
    fields: [],
    clock: 1,
    rules: (v, env) => [
      ...parityClockRules("riteMelusine"),
      // Rodada Ímpar: Dama das Fontes
      rule(TRIGGER.round("odd"), [ACTION.cleanse("poisoned"), ACTION.cleanse("enraged"), ACTION.status("aura")], { selector: "self" }),
      ...gains(TRIGGER.round("odd"), [["mp", "&ats(wlp)"]], { ...env, text: t(`${K}.riteMelusine.spring`) }),
      rule(TRIGGER.healRoll(), [ACTION.extraResource("&ats(ins)")], { predicates: [isOddRound("riteMelusine")], selector: "self" }),
      ...forTypes(["ice", "air"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("slow")], {
          predicates: [isOddRound("riteMelusine")],
          selector: "initial"
        })
      ),
      // Rodada Par: Serpente Alada
      rule(TRIGGER.rolling(ATTACKS), [ACTION.bonus(2)], { predicates: [isEvenRound("riteMelusine")], selector: "self" }),
      strikes("&ats(dex)", { damageTypes: ["ice", "air", "poison"], predicates: [isEvenRound("riteMelusine")] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["ice", "air", "poison"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [isEvenRound("riteMelusine")],
        selector: "initial"
      }),
      ...forTypes(["ice", "air", "poison"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("poisoned")], {
          predicates: [isEvenRound("riteMelusine")],
          selector: "initial"
        })
      ),
      // Segredo Descoberto em Crise
      rule(
        TRIGGER.status("crisis"),
        [ACTION.status("barrier"), ACTION.status("aura"), msg(env, `${t(`${K}.riteMelusine.secret`)} @DMG[12 air] @EFFECT[dazed]`)],
        { selector: "self" }
      )
    ]
  },

  // 12. O Flautista de Hamelin (Melodia de Hamelin 4 — Multi-Alvo $tc + Economia de PM)
  ritePiedPiper: {
    icon: "fa-solid fa-music",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      rule(TRIGGER.resolved(ATTACKS), [tickCap("ritePiedPiper", 1, 4)], {
        predicates: [PREDICATE.targeting("multiple"), PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      ...["slow", "dazed"].map(st =>
        rule(TRIGGER.anyStatus(st), [tickCap("ritePiedPiper", 1, 4)], { predicates: [PREDICATE.enemy()], selector: "self" })
      ),
      strikes(`$tc*2 + ${filled("ritePiedPiper")}`, {
        damageTypes: ["air", "poison", "bolt"],
        predicates: [PREDICATE.targeting("multiple")]
      }),
      rule(TRIGGER.spellCost({ atLeast: 10 }), [ACTION.expense(`-${filled("ritePiedPiper")}*2`)], {
        predicates: [PREDICATE.clock(clockId("ritePiedPiper"), 1)],
        selector: "self"
      }),
      ...gains(TRIGGER.combat("startOfTurn"), [["mp", 10]], {
        ...env,
        text: t(`${K}.ritePiedPiper.crescendo`),
        predicates: [PREDICATE.clock(clockId("ritePiedPiper"), 4)]
      }),
      rule(
        TRIGGER.combat("startOfTurn"),
        [
          msg(env, `${t(`${K}.ritePiedPiper.march`)} @DMG[15 air] @LOSS[15 mp] @EFFECT[dazed] @EFFECT[shaken]`),
          ACTION.untrack(clockId("ritePiedPiper"))
        ],
        { predicates: [PREDICATE.clock(clockId("ritePiedPiper"), 4)], selector: "self" }
      ),
      emptied("ritePiedPiper")
    ]
  },

  // 13. A Caçada Selvagem (Trompa 6 — Alimentada por Crises Inimigas, Críticos e Rodadas Pares!)
  riteWildHunt: {
    icon: "fa-solid fa-wind",
    fields: [],
    clock: 6,
    rules: (v, env) => [
      rule(TRIGGER.round("even"), [tickCap("riteWildHunt", 1, 6)], { selector: "self" }),
      rule(TRIGGER.resolved(ATTACKS), [tickCap("riteWildHunt", 1, 6)], {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "self"
      }),
      rule(TRIGGER.anyStatus("crisis"), [tickCap("riteWildHunt", 2, 6)], { predicates: [PREDICATE.enemy()], selector: "self" }),
      // 3+ Aura + +2 Multi-alvo + ignora Resistências
      rule(TRIGGER.combat("startOfTurn"), [ACTION.status("aura")], { predicates: [PREDICATE.clock(clockId("riteWildHunt"), 3)], selector: "self" }),
      rule(TRIGGER.rolling(ATTACKS), [ACTION.bonus(2)], {
        predicates: [PREDICATE.targeting("multiple"), PREDICATE.clock(clockId("riteWildHunt"), 3)],
        selector: "self"
      }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["dark", "poison", "air"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.clock(clockId("riteWildHunt"), 3)],
        selector: "initial"
      }),
      // Meia-Noite (6/6)
      ...gains(
        TRIGGER.combat("startOfTurn"),
        [
          ["hp", "&ats(dex) + &ats(wlp)"],
          ["mp", "&ats(dex) + &ats(wlp)"]
        ],
        { ...env, text: t(`${K}.riteWildHunt.midnight`), predicates: [PREDICATE.clock(clockId("riteWildHunt"), 6)] }
      ),
      rule(
        TRIGGER.combat("startOfTurn"),
        [
          msg(env, `${t(`${K}.riteWildHunt.hunt`)} @DMG[20 dark] @EFFECT[shaken] @EFFECT[slow]`),
          ACTION.untrack(clockId("riteWildHunt"))
        ],
        { predicates: [PREDICATE.clock(clockId("riteWildHunt"), 6)], selector: "self" }
      ),
      emptied("riteWildHunt")
    ]
  },

  // 14. O Cavaleiro Sem Cabeça (Galope Maldito 2 — Ciclo Ultrarrápido de Execução $hr*2!)
  riteHeadlessHorseman: {
    icon: "fa-solid fa-horse-head",
    fields: [],
    clock: 2,
    rules: () => [
      strikes(`${filled("riteHeadlessHorseman")}*3`, {
        damageTypes: ["fire", "dark", "physical"],
        predicates: [PREDICATE.targeting("single")]
      }),
      // <2: avança +1 e aplica Abalado
      ...forTypes(["fire", "dark", "physical"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("shaken")], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteHeadlessHorseman"), 1, "lessThanOrEqual")],
          selector: "initial"
        })
      ),
      ...forTypes(["fire", "dark", "physical"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("riteHeadlessHorseman", 1, 2)], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteHeadlessHorseman"), 1, "lessThanOrEqual")],
          selector: "self"
        })
      ),
      // 2/2: Execução da Abóbora Flamejante ($hr*2 Fogo + weak) e zera em self!
      ...forTypes(["fire", "dark", "physical"], dt =>
        rule(
          TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }),
          [ACTION.damage("$hr + 4", "fire", ["ignore-resistances"]), ACTION.status("weak")],
          { predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteHeadlessHorseman"), 2)], selector: "initial" }
        )
      ),
      ...forTypes(["fire", "dark", "physical"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("riteHeadlessHorseman"))], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteHeadlessHorseman"), 2)],
          selector: "self"
        })
      ),
      // Sem Cabeça para Cair em Crise
      rule(TRIGGER.status("crisis"), [ACTION.cleanse("shaken"), ACTION.cleanse("dazed"), tickCap("riteHeadlessHorseman", 2, 2)], {
        selector: "self"
      }),
      rule(TRIGGER.rolling(["accuracy"]), [ACTION.bonus(2)], { predicates: [PREDICATE.effect("self", "crisis")], selector: "self" }),
      emptied("riteHeadlessHorseman")
    ]
  }
};
