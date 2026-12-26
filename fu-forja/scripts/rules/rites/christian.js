// Ritos do panteão Mitologia Cristã, Angelologia e Apocalipse (14 Ritos Base revisados e auditados para projectfu v4.16.3).
import { t } from "../../util.js";
import { MODE, TRIGGER, PREDICATE, ACTION, change, rule } from "../native.js";
import {
  K,
  ATTACKS,
  ROLLS,
  clockId,
  filled,
  remaining,
  tick,
  tickCap,
  emptied,
  strikes,
  gains,
  forTypes,
  parityClockRules,
  isOddRound,
  isEvenRound,
  msg
} from "./helpers.js";

const BOSSES = ["elite", "champion"];

export const CHRISTIAN_RITES = {
  // 1. Arcanjo Miguel (Base: Balança do Juízo 4)
  michaelQuisUtDeus: {
    icon: "fa-solid fa-scale-balanced",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      ...forTypes(["light", "fire"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("michaelQuisUtDeus", 1, 4)], { selector: "self" })
      ),
      ...forTypes(["light", "fire"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("michaelQuisUtDeus", 1, 4)], {
          predicates: [PREDICATE.species("initial", ["demon"])],
          selector: "self"
        })
      ),
      strikes(`${filled("michaelQuisUtDeus")}*2`, { damageTypes: ["light", "fire"] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["light", "fire"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.species("initial", ["demon"])],
        selector: "initial"
      }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["light", "fire"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.rank(BOSSES)],
        selector: "initial"
      }),
      // Sentença 4/4 (alvo único, gains antes de zerar)
      ...gains(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [["mp", 10]], {
        ...env,
        text: t(`${K}.michaelQuisUtDeus.verdict`),
        predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("michaelQuisUtDeus"), 4)]
      }),
      rule(
        TRIGGER.striking({ itemGroups: ["attack", "spell"] }),
        [ACTION.damage("$hr + &ats(wlp)", "light", ["ignore-resistances"]), ACTION.status("shaken"), ACTION.status("weak")],
        { predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("michaelQuisUtDeus"), 4)], selector: "initial" }
      ),
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("michaelQuisUtDeus"))], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("michaelQuisUtDeus"), 4)],
        selector: "self"
      }),
      emptied("michaelQuisUtDeus")
    ]
  },

  // 2. Arcanjo Gabriel (Eco da Anunciação 2 — PF enche 2/2 + Redução de PM)
  gabrielAnnunciationTrumpet: {
    icon: "fa-solid fa-bullhorn",
    fields: [],
    clock: 2,
    rules: (v, env) => [
      rule(
        TRIGGER.spent({ resource: "fp" }),
        [tickCap("gabrielAnnunciationTrumpet", 2, 2), ACTION.status("aura"), ACTION.status("barrier"), msg(env, `${t(`${K}.gabrielAnnunciationTrumpet.herald`)} @GAIN[10 mp] @EFFECT[aura]`)],
        { selector: "self" }
      ),
      ...gains(TRIGGER.spent({ resource: "fp" }), [["mp", 15]], { ...env, text: t(`${K}.gabrielAnnunciationTrumpet.fpMp`) }),
      rule(TRIGGER.resolved(ROLLS), [tickCap("gabrielAnnunciationTrumpet", 1, 2)], {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "self"
      }),
      ...gains(TRIGGER.resolved(ROLLS), [["mp", 10]], {
        ...env,
        text: t(`${K}.gabrielAnnunciationTrumpet.crit`),
        predicates: [PREDICATE.check({ outcome: "critical" })]
      }),
      rule(TRIGGER.spellCost({ atLeast: 10 }), [ACTION.expense(`-${filled("gabrielAnnunciationTrumpet")}*5`)], {
        predicates: [PREDICATE.clock(clockId("gabrielAnnunciationTrumpet"), 1)],
        selector: "self"
      }),
      strikes("&ats(ins)", { damageTypes: ["air", "light"], predicates: [PREDICATE.clock(clockId("gabrielAnnunciationTrumpet"), 1)] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["air", "light"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.clock(clockId("gabrielAnnunciationTrumpet"), 1)],
        selector: "initial"
      }),
      ...gains(TRIGGER.resolved(ATTACKS), [["mp", 5]], {
        ...env,
        text: t(`${K}.gabrielAnnunciationTrumpet.even`),
        predicates: [PREDICATE.clock(clockId("gabrielAnnunciationTrumpet"), 1), PREDICATE.check({ outcome: "success", parity: "even" })]
      }),
      ...forTypes(["air", "light"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tick("gabrielAnnunciationTrumpet", -1)], {
          predicates: [PREDICATE.clock(clockId("gabrielAnnunciationTrumpet"), 1)],
          selector: "self"
        })
      ),
      emptied("gabrielAnnunciationTrumpet")
    ]
  },

  // 3. Arcanjo Rafael (A Medicina de Deus — Cura amplificada + Transmutação de Veneno)
  rafaelDivineMedicine: {
    icon: "fa-solid fa-staff-snake",
    fields: [],
    rules: (v, env) => [
      rule(TRIGGER.healRoll(), [ACTION.extraResource("$mbs*2 + $tsc*5")], { predicates: [PREDICATE.targeting("single")], selector: "initial" }),
      rule(TRIGGER.healRoll(), [ACTION.extraResource("&ats(wlp)")], { predicates: [PREDICATE.effect("self", "crisis")], selector: "self" }),
      rule(TRIGGER.struck({ damageType: "poison", itemGroups: ["attack", "spell"] }), [ACTION.cleanse("poisoned")], { selector: "self" }),
      ...gains(
        TRIGGER.struck({ damageType: "poison", itemGroups: ["attack", "spell"] }),
        [
          ["hp", "$hr"],
          ["mp", 5]
        ],
        { ...env, text: t(`${K}.rafaelDivineMedicine.gall`) }
      ),
      ...forTypes(["light", "poison"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.cleanse("poisoned")], {
          predicates: [PREDICATE.effect("initial", "poisoned")],
          selector: "self"
        })
      ),
      ...forTypes(["light", "poison"], dt =>
        gains(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [["hp", "$hr"]], {
          ...env,
          text: t(`${K}.rafaelDivineMedicine.cure`),
          predicates: [PREDICATE.effect("initial", "poisoned")]
        })
      ).flat(),
      rule(
        TRIGGER.healed({ resource: "hp", changeThreshold: 15 }),
        [ACTION.cleanse("poisoned"), ACTION.cleanse("dazed"), ACTION.cleanse("weak"), msg(env, `${t(`${K}.rafaelDivineMedicine.balm`)} @GAIN[10 hp]`)],
        { selector: "self" }
      )
    ]
  },

  // 4. Arcanjo Uriel (A Chama do Éden — Sentinela de Guarda + Contra-Golpe Giratório)
  urielEdenFlame: {
    icon: "fa-solid fa-fire-flame-simple",
    fields: [],
    rules: (v, env) => [
      rule(TRIGGER.status("guard"), [ACTION.status("barrier")], { selector: "self" }),
      ...forTypes(["fire", "light", "dark"], dt =>
        rule(TRIGGER.struck({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.extraDamage(-6)], {
          predicates: [PREDICATE.effect("self", "guard")],
          selector: "self"
        })
      ),
      rule(
        TRIGGER.struck({ itemGroups: ["attack", "spell"] }),
        [ACTION.damage("$hr + &ats(mig)", "fire", ["ignore-resistances"]), ACTION.status("dazed")],
        { predicates: [PREDICATE.effect("self", "guard")], selector: "source" }
      ),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [ACTION.status("guard")], { selector: "self" }),
      ...gains(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [["mp", 10]], { ...env, text: t(`${K}.urielEdenFlame.gate`) }),
      strikes("&ats(ins)", { damageTypes: ["fire", "light", "earth"], predicates: [PREDICATE.effect("initial", "dazed")] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["fire", "light", "earth"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.effect("initial", "dazed")],
        selector: "initial"
      })
    ]
  },

  // 5. Metatron (Escriba Celeste — Relógio Binário Ímpar/Par + Errata em Fumble + mind-point-loss)
  metatronBookOfLife: {
    icon: "fa-solid fa-feather-pointed",
    fields: [],
    clock: 1,
    rules: (v, env) => [
      ...parityClockRules("metatronBookOfLife"),
      ...gains(TRIGGER.round("odd"), [["mp", "&ats(ins)"]], { ...env, text: t(`${K}.metatronBookOfLife.ink`) }),
      rule(TRIGGER.round("even"), [ACTION.status("aura")], { selector: "self" }),
      rule(TRIGGER.spellCost({ atLeast: 10 }), [ACTION.expense(-5)], { predicates: [isOddRound("metatronBookOfLife")], selector: "self" }),
      ...gains(TRIGGER.resolved(ROLLS), [["mp", 8]], {
        ...env,
        text: t(`${K}.metatronBookOfLife.even`),
        predicates: [PREDICATE.check({ outcome: "success", parity: "even" })]
      }),
      rule(TRIGGER.resolved(ATTACKS), [ACTION.status("dazed")], {
        predicates: [PREDICATE.check({ outcome: "success", parity: "odd" })],
        selector: "initial"
      }),
      // Errata Celestial em Fumble
      rule(TRIGGER.resolved(ROLLS), [ACTION.status("barrier")], {
        predicates: [PREDICATE.check({ outcome: "fumble" })],
        selector: "self"
      }),
      ...gains(TRIGGER.resolved(ROLLS), [["mp", 10]], {
        ...env,
        text: t(`${K}.metatronBookOfLife.errata`),
        predicates: [PREDICATE.check({ outcome: "fumble" })]
      }),
      strikes("$mbs*3", { damageTypes: ["light", "bolt"], predicates: [isEvenRound("metatronBookOfLife")] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["light", "bolt"] }), [ACTION.traits("mind-point-loss")], {
        predicates: [isEvenRound("metatronBookOfLife")],
        selector: "initial"
      })
    ]
  },

  // 6. Lúcifer (Coroa da Soberba 4 — Risco-Recompensa que queima PV/turno; sem farm de PF)
  luciferMorningstarFall: {
    icon: "fa-solid fa-meteor",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      rule(TRIGGER.combat("startOfTurn"), [tickCap("luciferMorningstarFall", 1, 4)], { selector: "self" }),
      ...gains(TRIGGER.combat("startOfTurn"), [["hp", -5]], { ...env, text: t(`${K}.luciferMorningstarFall.burn`) }),
      strikes(`${filled("luciferMorningstarFall")}*2`, { damageTypes: ["light", "dark", "fire"] }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["light", "dark", "fire"] }),
        [ACTION.traits("ignore-resistances", "ignore-immunities")],
        { predicates: [PREDICATE.clock(clockId("luciferMorningstarFall"), 2)], selector: "initial" }
      ),
      // A Queda dos Céus (4/4, alvo único): em Crise dá +20 PM + Aura; sempre cobra -15 PV + enraged
      ...forTypes(["light", "dark", "fire"], dt =>
        gains(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [["mp", 20]], {
          ...env,
          text: t(`${K}.luciferMorningstarFall.throne`),
          predicates: [PREDICATE.targeting("single"), PREDICATE.effect("self", "crisis"), PREDICATE.clock(clockId("luciferMorningstarFall"), 4)]
        })
      ).flat(),
      ...forTypes(["light", "dark", "fire"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("aura")], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.effect("self", "crisis"), PREDICATE.clock(clockId("luciferMorningstarFall"), 4)],
          selector: "self"
        })
      ),
      ...forTypes(["light", "dark", "fire"], dt =>
        gains(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [["hp", -15]], {
          ...env,
          text: t(`${K}.luciferMorningstarFall.fall`),
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("luciferMorningstarFall"), 4)]
        })
      ).flat(),
      ...forTypes(["light", "dark", "fire"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("enraged")], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("luciferMorningstarFall"), 4)],
          selector: "self"
        })
      ),
      ...forTypes(["light", "dark", "fire"], dt =>
        rule(
          TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }),
          [ACTION.damage("$hr + &ats(wlp)", "dark", ["ignore-resistances", "ignore-immunities"]), ACTION.status("shaken")],
          { predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("luciferMorningstarFall"), 4)], selector: "initial" }
        )
      ),
      ...forTypes(["light", "dark", "fire"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("luciferMorningstarFall"))], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("luciferMorningstarFall"), 4)],
          selector: "self"
        })
      ),
      emptied("luciferMorningstarFall")
    ]
  },

  // 7. Beemote e Leviatã (Dualidade Fora de Crise vs. Em Crise)
  primordialBeastsDuality: {
    icon: "fa-solid fa-hippo",
    fields: [],
    rules: (v, env) => [
      // Beemote (fora de Crise: quantifier "none")
      strikes("floor(&ats(mig)/2) + 2", { damageTypes: ["earth", "physical"], predicates: [PREDICATE.effect("self", "crisis", "none")] }),
      ...forTypes(["earth", "physical"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("weak")], {
          predicates: [PREDICATE.effect("self", "crisis", "none"), PREDICATE.rank(BOSSES)],
          selector: "initial"
        })
      ),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 20 }), [ACTION.status("guard")], {
        predicates: [PREDICATE.effect("self", "crisis", "none")],
        selector: "self"
      }),
      // Transição: Ao entrar em Crise, Leviatã desperta!
      rule(TRIGGER.status("crisis"), [ACTION.cleanse("slow"), ACTION.cleanse("weak"), msg(env, t(`${K}.primordialBeastsDuality.wake`))], {
        selector: "self"
      }),
      ...gains(TRIGGER.status("crisis"), [["mp", "&ats(mig) + &ats(wlp)"]], { ...env, text: t(`${K}.primordialBeastsDuality.surge`) }),
      // Leviatã (em Crise)
      strikes("floor(&ats(wlp)/2) + 2", { damageTypes: ["ice", "dark"], predicates: [PREDICATE.effect("self", "crisis")] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["ice", "dark"] }), [ACTION.traits("absorb-half", "ignore-resistances")], {
        predicates: [PREDICATE.effect("self", "crisis")],
        selector: "initial"
      }),
      ...forTypes(["ice", "dark"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("slow")], {
          predicates: [PREDICATE.effect("self", "crisis")],
          selector: "initial"
        })
      )
    ]
  },

  // 8. Serafim (As Seis Asas 6 — Purificação pela Brasa sem loop + Escala Multi-Alvo $tc)
  seraphimSixWings: {
    icon: "fa-solid fa-feather",
    fields: [],
    clock: 6,
    rules: (v, env) => [
      rule(TRIGGER.combat("startOfTurn"), [tickCap("seraphimSixWings", 1, 6)], { selector: "self" }),
      ...forTypes(["fire", "light"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("seraphimSixWings", 1, 6)], { selector: "self" })
      ),
      // 2+ Brasa do Altar: triggers específicos shaken/dazed (zero loop!)
      ...["shaken", "dazed"].flatMap(st => [
        rule(TRIGGER.status(st), [ACTION.cleanse(st)], { predicates: [PREDICATE.clock(clockId("seraphimSixWings"), 2)], selector: "self" }),
        ...gains(TRIGGER.status(st), [["hp", -3]], {
          ...env,
          text: t(`${K}.seraphimSixWings.coal`),
          predicates: [PREDICATE.clock(clockId("seraphimSixWings"), 2)]
        })
      ]),
      // 4+ Altar Ardente: +$tc*4 + ignora Resistências
      strikes("$tc*4", { damageTypes: ["fire", "light"], predicates: [PREDICATE.clock(clockId("seraphimSixWings"), 4)] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["fire", "light"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.clock(clockId("seraphimSixWings"), 4)],
        selector: "initial"
      }),
      // 6/6 Sanctus! (alvo único)
      ...forTypes(["fire", "light"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.cleanse(), ACTION.status("aura")], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("seraphimSixWings"), 6)],
          selector: "self"
        })
      ),
      ...forTypes(["fire", "light"], dt =>
        rule(
          TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }),
          [
            ACTION.damage("$hr + &ats(wlp)", "fire", ["ignore-resistances", "ignore-immunities"]),
            msg(env, `${t(`${K}.seraphimSixWings.sanctus`)} @GAIN[15 hp] @EFFECT[aura]`)
          ],
          { predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("seraphimSixWings"), 6)], selector: "initial" }
        )
      ),
      ...forTypes(["fire", "light"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("seraphimSixWings"))], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("seraphimSixWings"), 6)],
          selector: "self"
        })
      ),
      emptied("seraphimSixWings")
    ]
  },

  // 9. Ophanim / Tronos (Roda Dual Precisão [&pg] vs. Escudo [&pgr]!)
  ophanimEzekielWheel: {
    icon: "fa-solid fa-dharmachakra",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      rule(TRIGGER.resolved(ROLLS), [tickCap("ophanimEzekielWheel", 1, 4)], {
        predicates: [PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [tickCap("ophanimEzekielWheel", 1, 4)], { selector: "self" }),
      // Roda Externa (&pg): +1/+2 em testes
      rule(TRIGGER.rolling(ATTACKS), [ACTION.bonus(`floor(${filled("ophanimEzekielWheel")}/2)`)], {
        predicates: [PREDICATE.clock(clockId("ophanimEzekielWheel"), 2)],
        selector: "self"
      }),
      // Roda Interna (&pgr): reduz dano sofrido em -&pgr*2 (até -8 quando vazia!)
      rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [ACTION.extraDamage(`-${remaining("ophanimEzekielWheel")}*2`)], {
        selector: "self"
      }),
      // Revolução Completa (4/4 -> 0/4) ao atacar ou ser atingido
      ...gains(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [["mp", 10]], {
        ...env,
        text: t(`${K}.ophanimEzekielWheel.turn`),
        predicates: [PREDICATE.clock(clockId("ophanimEzekielWheel"), 4)]
      }),
      rule(
        TRIGGER.striking({ itemGroups: ["attack", "spell"] }),
        [ACTION.damage("&ats(ins) + &ats(wlp)", "bolt", ["ignore-resistances"]), ACTION.status("dazed")],
        { predicates: [PREDICATE.clock(clockId("ophanimEzekielWheel"), 4)], selector: "initial" }
      ),
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("ophanimEzekielWheel"))], {
        predicates: [PREDICATE.clock(clockId("ophanimEzekielWheel"), 4)],
        selector: "self"
      }),
      ...gains(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [["mp", 10]], {
        ...env,
        text: t(`${K}.ophanimEzekielWheel.turn`),
        predicates: [PREDICATE.clock(clockId("ophanimEzekielWheel"), 4)]
      }),
      rule(
        TRIGGER.struck({ itemGroups: ["attack", "spell"] }),
        [ACTION.damage("&ats(ins) + &ats(wlp)", "bolt", ["ignore-resistances"]), ACTION.status("dazed")],
        { predicates: [PREDICATE.clock(clockId("ophanimEzekielWheel"), 4)], selector: "source" }
      ),
      rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("ophanimEzekielWheel"))], {
        predicates: [PREDICATE.clock(clockId("ophanimEzekielWheel"), 4)],
        selector: "self"
      }),
      emptied("ophanimEzekielWheel")
    ]
  },

  // 10. O Cavaleiro Pálido (Quarto Selo 4 — Escala $tsc*4 + Anti-Morto-Vivo)
  fourthSealReaping: {
    icon: "fa-solid fa-skull",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      ...forTypes(["dark", "poison", "physical"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("fourthSealReaping", 1, 4)], {
          predicates: [PREDICATE.targeting("single")],
          selector: "self"
        })
      ),
      ...forTypes(["dark", "poison", "physical"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("fourthSealReaping", 1, 4)], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.species("initial", ["undead"])],
          selector: "self"
        })
      ),
      strikes("$tsc*2", {
        damageTypes: ["dark", "poison", "physical"],
        predicates: [PREDICATE.targeting("single")],
        selector: "initial"
      }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["dark", "poison", "physical"] }),
        [ACTION.traits("ignore-resistances")],
        { predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", "poisoned")], selector: "initial" }
      ),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["dark", "poison", "physical"] }),
        [ACTION.traits("ignore-resistances", "ignore-immunities")],
        { predicates: [PREDICATE.species("initial", ["undead"])], selector: "initial" }
      ),
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.status("poisoned")], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("fourthSealReaping"), 2, "equals")],
        selector: "initial"
      }),
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.status("weak")], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("fourthSealReaping"), 3, "equals")],
        selector: "initial"
      }),
      // Rompimento 4/4
      ...gains(
        TRIGGER.striking({ itemGroups: ["attack", "spell"] }),
        [
          ["hp", 15],
          ["mp", 10]
        ],
        {
          ...env,
          text: t(`${K}.fourthSealReaping.hades`),
          predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", "crisis"), PREDICATE.clock(clockId("fourthSealReaping"), 4)]
        }
      ),
      rule(
        TRIGGER.striking({ itemGroups: ["attack", "spell"] }),
        [
          ACTION.damage("$hr + $tsc*3", "dark", ["ignore-resistances", "ignore-immunities"]),
          ACTION.status("slow"),
          ACTION.status("shaken")
        ],
        { predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("fourthSealReaping"), 4)], selector: "initial" }
      ),
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("fourthSealReaping"))], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("fourthSealReaping"), 4)],
        selector: "self"
      }),
      emptied("fourthSealReaping")
    ]
  },

  // 11. Longinus (Lança do Destino — Anti-Imortalidade + Sacrifício de Sangue + PF)
  longinusSpearOfDestiny: {
    icon: "fa-solid fa-location-arrow",
    fields: [],
    rules: (v, env) => [
      rule(TRIGGER.spent({ resource: "fp" }), [ACTION.cleanse("weak"), ACTION.cleanse("dazed"), ACTION.status("aura")], { selector: "self" }),
      ...gains(
        TRIGGER.spent({ resource: "fp" }),
        [
          ["hp", 10],
          ["mp", 10]
        ],
        { ...env, text: t(`${K}.longinusSpearOfDestiny.passion`) }
      ),
      // Mutuamente exclusivo (nunca empilha 2x/3x entre Aura, Crise e Chefe!)
      ...[
        [PREDICATE.effect("self", "aura")],
        [PREDICATE.effect("self", "crisis"), PREDICATE.effect("self", "aura", "none")],
        [PREDICATE.rank(BOSSES), PREDICATE.effect("self", "aura", "none"), PREDICATE.effect("self", "crisis", "none")]
      ].flatMap(preds => [
        strikes("floor(&ats(dex)/2) + 2", { damageTypes: ["physical", "dark", "light"], predicates: preds }),
        rule(
          TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["physical", "dark", "light"] }),
          [ACTION.traits("ignore-resistances", "ignore-immunities")],
          { predicates: preds, selector: "initial" }
        )
      ]),
      // Estocada Regicida em Crítico
      ...gains(TRIGGER.resolved(ATTACKS), [["hp", -5]], {
        ...env,
        text: t(`${K}.longinusSpearOfDestiny.blood`),
        predicates: [PREDICATE.check({ outcome: "critical" })]
      }),
      rule(
        TRIGGER.resolved(ATTACKS),
        [
          ACTION.damage("$hr", "light", ["ignore-resistances", "ignore-immunities", "mind-point-loss"]),
          ACTION.status("weak"),
          ACTION.status("shaken")
        ],
        { predicates: [PREDICATE.check({ outcome: "critical" })], selector: "initial" }
      )
    ]
  },

  // 12. Arca da Aliança (Relógio de Ameaça puramente Reativo 4)
  arkWrathOfMercySeat: {
    icon: "fa-solid fa-box-archive",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      rule(TRIGGER.combat("startOfCombat"), [ACTION.status("barrier")], { selector: "self" }),
      ...gains(TRIGGER.combat("startOfCombat"), [["mp", "$bc*2"]], { ...env, text: t(`${K}.arkWrathOfMercySeat.march`) }),
      rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [tickCap("arkWrathOfMercySeat", 1, 4)], { selector: "self" }),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [tickCap("arkWrathOfMercySeat", 1, 4)], { selector: "self" }),
      // 2+ reduz dano mágico sofrido em -4
      rule(TRIGGER.struck({ itemGroups: ["spell"] }), [ACTION.extraDamage(-4)], {
        predicates: [PREDICATE.clock(clockId("arkWrathOfMercySeat"), 2)],
        selector: "self"
      }),
      // Mão Profana (4/4): fulmina quem ousou tocar a Arca!
      rule(
        TRIGGER.struck({ itemGroups: ["attack", "spell"] }),
        [
          ACTION.damage("$hr + $bc*2", "bolt", ["ignore-resistances", "ignore-immunities"]),
          ACTION.status("dazed"),
          ACTION.status("shaken"),
          msg(env, `${t(`${K}.arkWrathOfMercySeat.smite`)} @GAIN[10 hp] @GAIN[10 mp]`)
        ],
        { predicates: [PREDICATE.enemy(), PREDICATE.clock(clockId("arkWrathOfMercySeat"), 4)], selector: "source" }
      ),
      rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("arkWrathOfMercySeat"))], {
        predicates: [PREDICATE.enemy(), PREDICATE.clock(clockId("arkWrathOfMercySeat"), 4)],
        selector: "self"
      }),
      emptied("arkWrathOfMercySeat")
    ]
  },

  // 13. Sansão (Os Pilares de Gaza 3 — Voto Intacto via (1-min(1,$tsc)) + Desabamento; sem loop PF)
  samsonGazaPillars: {
    icon: "fa-solid fa-landmark",
    fields: [],
    clock: 3,
    rules: (v, env) => [
      // Voto Nazireu Intacto: sem status negativos em si -> +(floor(VIG/2)+$tc*2) dano
      strikes("(1-min(1,$tsc))*(floor(&ats(mig)/2) + $tc*2)", { damageTypes: ["physical", "earth"], selector: "self" }),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [tickCap("samsonGazaPillars", 1, 3)], { selector: "self" }),
      rule(TRIGGER.status("crisis"), [tickCap("samsonGazaPillars", 2, 3)], { selector: "self" }),
      ...["slow", "weak", "shaken"].map(st =>
        rule(TRIGGER.status(st), [tickCap("samsonGazaPillars", 1, 3)], { selector: "self" })
      ),
      rule(TRIGGER.spent({ resource: "fp" }), [ACTION.cleanse(), ACTION.status("enraged"), tickCap("samsonGazaPillars", 3, 3)], {
        predicates: [PREDICATE.effect("self", "crisis")],
        selector: "self"
      }),
      // Desabamento dos Pilares (3/3)
      ...gains(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [["mp", 20]], {
        ...env,
        text: t(`${K}.samsonGazaPillars.grace`),
        predicates: [PREDICATE.effect("self", "crisis"), PREDICATE.clock(clockId("samsonGazaPillars"), 3)]
      }),
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.status("barrier")], {
        predicates: [PREDICATE.effect("self", "crisis"), PREDICATE.clock(clockId("samsonGazaPillars"), 3)],
        selector: "self"
      }),
      rule(
        TRIGGER.striking({ itemGroups: ["attack", "spell"] }),
        [
          ACTION.damage("$hr + &ats(mig)", "earth", ["ignore-resistances", "ignore-immunities"]),
          msg(env, `${t(`${K}.samsonGazaPillars.collapse`)} @DMG[15 earth] @EFFECT[slow]`)
        ],
        { predicates: [PREDICATE.clock(clockId("samsonGazaPillars"), 3)], selector: "initial" }
      ),
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("samsonGazaPillars"))], {
        predicates: [PREDICATE.clock(clockId("samsonGazaPillars"), 3)],
        selector: "self"
      }),
      emptied("samsonGazaPillars")
    ]
  },

  // 14. Selo de Salomão (Selo da Goécia 3 — Aprisionamento de Demônios & Economia Arcana)
  solomonGoeticSeal: {
    icon: "fa-solid fa-ring",
    fields: [],
    clock: 3,
    rules: (v, env) => [
      ...forTypes(["light", "physical", "bolt"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("solomonGoeticSeal", 1, 3)], { selector: "self" })
      ),
      ...forTypes(["light", "physical", "bolt"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("solomonGoeticSeal", 1, 3)], {
          predicates: [PREDICATE.species("initial", ["demon"])],
          selector: "self"
        })
      ),
      rule(TRIGGER.spellCost({ atLeast: 10 }), [ACTION.expense(`-${filled("solomonGoeticSeal")}*3`)], {
        predicates: [PREDICATE.clock(clockId("solomonGoeticSeal"), 2)],
        selector: "self"
      }),
      strikes(`${filled("solomonGoeticSeal")}*2`, {
        damageTypes: ["light", "physical", "bolt"],
        predicates: [PREDICATE.species("initial", ["demon"])]
      }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["light", "physical", "bolt"] }),
        [ACTION.traits("mind-point-loss", "ignore-resistances")],
        { predicates: [PREDICATE.species("initial", ["demon"])], selector: "initial" }
      ),
      // Vaso de Bronze (3/3, alvo único): aprisiona espírito e sifona AST+VON PM + Barreira
      ...gains(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [["mp", "&ats(ins) + &ats(wlp)"]], {
        ...env,
        text: t(`${K}.solomonGoeticSeal.vessel`),
        predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("solomonGoeticSeal"), 3)]
      }),
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.status("barrier")], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("solomonGoeticSeal"), 3)],
        selector: "self"
      }),
      rule(
        TRIGGER.striking({ itemGroups: ["attack", "spell"] }),
        [ACTION.damage("$hr + &ats(ins)", "bolt", ["ignore-resistances", "mind-point-loss"]), ACTION.status("dazed"), ACTION.status("slow")],
        { predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("solomonGoeticSeal"), 3)], selector: "initial" }
      ),
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("solomonGoeticSeal"))], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("solomonGoeticSeal"), 3)],
        selector: "self"
      }),
      emptied("solomonGoeticSeal")
    ]
  }
};
