// Ritos do panteão Monstros da Cultura Popular (14 Ritos Base revisados e auditados para projectfu v4.16.3).
import { t } from "../../util.js";
import { MODE, TRIGGER, PREDICATE, ACTION, change, rule } from "../native.js";
import {
  K,
  ATTACKS,
  clockId,
  filled,
  remaining,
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

export const POP_MONSTER_RITES = {
  // 1. Cthulhu (Base: Sonho de R'lyeh — sem farm de PF)
  riteOfRlyeh: {
    icon: "fa-solid fa-eye",
    fields: [],
    clock: 6,
    rules: (v, env) => [
      rule(TRIGGER.round("odd"), [tickCap("riteOfRlyeh", 1, 6)], { selector: "self" }),
      ...gains(TRIGGER.round("odd"), [["mp", -3]], { ...env, text: t(`${K}.riteOfRlyeh.drain`) }),
      strikes(`${filled("riteOfRlyeh")}*2`, { damageTypes: ["dark", "ice"], predicates: [PREDICATE.targeting("single")] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["dark", "ice"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfRlyeh"), 4)],
        selector: "initial"
      }),
      ...forTypes(["dark", "ice"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("shaken")], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfRlyeh"), 4)],
          selector: "initial"
        })
      ),
      rule(
        TRIGGER.spent({ resource: "fp" }),
        [tickCap("riteOfRlyeh", 2, 6), msg(env, `${t(`${K}.riteOfRlyeh.echo`)} @DMG[15 dark] @EFFECT[dazed]`)],
        { selector: "self" }
      ),
      ...gains(TRIGGER.spent({ resource: "fp" }), [["mp", `${filled("riteOfRlyeh")}*3`]], { ...env, text: t(`${K}.riteOfRlyeh.offer`) }),
      rule(
        TRIGGER.combat("startOfTurn"),
        [
          ACTION.status("shaken"),
          msg(env, `${t(`${K}.riteOfRlyeh.stir`)} @LOSS[15 mp] @EFFECT[dazed] @EFFECT[shaken]`),
          ACTION.untrack(clockId("riteOfRlyeh"))
        ],
        { predicates: [PREDICATE.clock(clockId("riteOfRlyeh"), 6)], selector: "self" }
      ),
      emptied("riteOfRlyeh")
    ]
  },

  // 2. Drácula (Magia de Sangue + Beijo Rubro + Névoa Carmesim)
  riteOfCrimsonCount: {
    icon: "fa-solid fa-droplet",
    fields: [],
    rules: (v, env) => [
      rule(TRIGGER.spellCost({ atLeast: 10 }), [ACTION.expense("-floor(&ats(wlp)/2)")], { selector: "self" }),
      ...gains(TRIGGER.resolved(["magic"]), [["hp", -4]], { ...env, text: t(`${K}.riteOfCrimsonCount.blood`) }),
      strikes("floor(&ats(wlp)/2)", { damageTypes: ["dark", "poison"], predicates: [PREDICATE.targeting("single")] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["dark", "poison"] }), [ACTION.traits("absorb-half")], {
        predicates: [PREDICATE.targeting("single")],
        selector: "initial"
      }),
      rule(TRIGGER.resolved(ATTACKS), [ACTION.status("weak"), ACTION.status("poisoned")], {
        predicates: [PREDICATE.check({ outcome: "critical" }), PREDICATE.targeting("single")],
        selector: "initial"
      }),
      ...gains(TRIGGER.resolved(ATTACKS), [["hp", "$hr*2"]], {
        ...env,
        text: t(`${K}.riteOfCrimsonCount.bite`),
        predicates: [PREDICATE.check({ outcome: "critical" }), PREDICATE.targeting("single")]
      }),
      rule(TRIGGER.spent({ resource: "fp" }), [ACTION.cleanse("poisoned"), ACTION.cleanse("slow"), ACTION.status("guard")], { selector: "self" }),
      ...gains(TRIGGER.spent({ resource: "fp" }), [["hp", "$bc*5"]], { ...env, text: t(`${K}.riteOfCrimsonCount.mist`) })
    ]
  },

  // 3. Monstro de Frankenstein (Capacitor Galvânico Defensivo)
  riteOfGalvanicSpark: {
    icon: "fa-solid fa-bolt",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      rule(TRIGGER.struck({ damageType: "bolt", itemGroups: ["attack", "spell"] }), [tickCap("riteOfGalvanicSpark", 2, 4)], { selector: "self" }),
      ...gains(TRIGGER.struck({ damageType: "bolt", itemGroups: ["attack", "spell"] }), [["hp", "&ats(mig)"]], {
        ...env,
        text: t(`${K}.riteOfGalvanicSpark.boltHeal`)
      }),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 12 }), [tickCap("riteOfGalvanicSpark", 1, 4)], { selector: "self" }),
      ...gains(TRIGGER.spent({ resource: "hp", changeThreshold: 12 }), [["mp", "&ats(mig)"]], {
        ...env,
        text: t(`${K}.riteOfGalvanicSpark.conduct`)
      }),
      rule(TRIGGER.status("crisis"), [tickCap("riteOfGalvanicSpark", 2, 4), ACTION.status("enraged")], { selector: "self" }),
      ...gains(TRIGGER.status("crisis"), [["hp", "&ats(mig)*2"]], { ...env, text: t(`${K}.riteOfGalvanicSpark.alive`) }),
      // Capacitor defensivo (2+ reduz dano recebido em -&pg*2)
      rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [ACTION.extraDamage(`-${filled("riteOfGalvanicSpark")}*2`)], {
        predicates: [PREDICATE.clock(clockId("riteOfGalvanicSpark"), 2)],
        selector: "self"
      }),
      // Sobrecarga Terminal (4/4): descarrega Raio + dazed/slow + recuo -5 PV
      ...forTypes(["physical", "bolt"], dt =>
        gains(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [["hp", -5]], {
          ...env,
          text: t(`${K}.riteOfGalvanicSpark.recoil`),
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfGalvanicSpark"), 4)]
        })
      ).flat(),
      ...forTypes(["physical", "bolt"], dt =>
        rule(
          TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }),
          [ACTION.damage("&ats(mig) + $hr", "bolt", ["ignore-resistances"]), ACTION.status("dazed"), ACTION.status("slow")],
          { predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfGalvanicSpark"), 4)], selector: "initial" }
        )
      ),
      ...forTypes(["physical", "bolt"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("riteOfGalvanicSpark"))], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfGalvanicSpark"), 4)],
          selector: "self"
        })
      ),
      emptied("riteOfGalvanicSpark")
    ]
  },

  // 4. Godzilla (Escada Pura de Penetração Kaiju + Sopro Atômico 6/6)
  riteOfAtomicCrown: {
    icon: "fa-solid fa-radiation",
    fields: [],
    clock: 6,
    rules: (v, env) => [
      rule(TRIGGER.combat("startOfRound"), [tickCap("riteOfAtomicCrown", 1, 6)], { selector: "self" }),
      rule(TRIGGER.status("guard"), [tickCap("riteOfAtomicCrown", 1, 6), ACTION.status("barrier")], { selector: "self" }),
      // Escada de penetração: 2+ Resistências, 4+ Imunidades (mantém Absorção intacta!)
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["fire", "bolt", "earth"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.clock(clockId("riteOfAtomicCrown"), 2)],
        selector: "initial"
      }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["fire", "bolt", "earth"] }), [ACTION.traits("ignore-immunities")], {
        predicates: [PREDICATE.clock(clockId("riteOfAtomicCrown"), 4)],
        selector: "initial"
      }),
      // Sopro Atômico (6/6)
      ...forTypes(["fire", "bolt", "earth"], dt =>
        gains(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [["hp", -8]], {
          ...env,
          text: t(`${K}.riteOfAtomicCrown.heat`),
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfAtomicCrown"), 6)]
        })
      ).flat(),
      ...forTypes(["fire", "bolt", "earth"], dt =>
        rule(
          TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }),
          [
            ACTION.damage("10 + $hr", "bolt", ["ignore-resistances", "ignore-immunities"]),
            ACTION.status("weak"),
            ACTION.status("dazed"),
            msg(env, `${t(`${K}.riteOfAtomicCrown.breath`)} @DMG[15 earth]`)
          ],
          { predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfAtomicCrown"), 6)], selector: "initial" }
        )
      ),
      ...forTypes(["fire", "bolt", "earth"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("riteOfAtomicCrown"))], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfAtomicCrown"), 6)],
          selector: "self"
        })
      ),
      emptied("riteOfAtomicCrown")
    ]
  },

  // 5. Lobisomem (Relógio Binário de Lua Cheia: Ímpar = Caçador, Par = Besta)
  riteOfBloodMoon: {
    icon: "fa-solid fa-moon",
    fields: [],
    clock: 1,
    rules: (v, env) => [
      ...parityClockRules("riteOfBloodMoon"),
      rule(TRIGGER.round("odd"), [ACTION.cleanse("enraged")], { selector: "self" }),
      rule(TRIGGER.rolling(["accuracy"]), [ACTION.bonus(2)], { predicates: [isOddRound("riteOfBloodMoon")], selector: "self" }),
      rule(TRIGGER.round("even"), [ACTION.status("enraged")], { selector: "self" }),
      ...gains(TRIGGER.round("even"), [["hp", "&ats(dex)"]], { ...env, text: t(`${K}.riteOfBloodMoon.regen`) }),
      strikes("&ats(dex)", {
        damageTypes: ["physical", "dark", "air"],
        predicates: [PREDICATE.effect("self", "enraged")]
      }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["physical", "dark", "air"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.effect("self", "enraged")],
        selector: "initial"
      }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["physical", "dark", "air"] }), [ACTION.traits("absorb-half")], {
        predicates: [PREDICATE.effect("self", "crisis")],
        selector: "initial"
      }),
      rule(TRIGGER.resolved(["accuracy"]), [ACTION.status("weak"), ACTION.damage("$hr", "physical")], {
        predicates: [
          PREDICATE.effect("self", "enraged"),
          PREDICATE.targeting("single"),
          PREDICATE.check({ outcome: "success", parity: "even" })
        ],
        selector: "initial"
      }),
      rule(TRIGGER.resolved(["accuracy"]), [ACTION.status("shaken")], {
        predicates: [PREDICATE.effect("self", "enraged"), PREDICATE.check({ outcome: "fumble" })],
        selector: "self"
      }),
      ...gains(TRIGGER.resolved(["accuracy"]), [["hp", -6]], {
        ...env,
        text: t(`${K}.riteOfBloodMoon.fumble`),
        predicates: [PREDICATE.effect("self", "enraged"), PREDICATE.check({ outcome: "fumble" })]
      })
    ]
  },

  // 6. A Múmia (Tributo do Sarcófago — economia de PM + dreno de PM + Décima Praga)
  riteOfPharaohsCurse: {
    icon: "fa-solid fa-ankh",
    fields: [],
    clock: 6,
    rules: (v, env) => [
      rule(TRIGGER.round("odd"), [tickCap("riteOfPharaohsCurse", 1, 6)], { selector: "self" }),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 10 }), [tickCap("riteOfPharaohsCurse", 1, 6)], { selector: "self" }),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 10 }), [ACTION.status("poisoned"), ACTION.status("slow")], {
        predicates: [PREDICATE.enemy()],
        selector: "source"
      }),
      rule(TRIGGER.spellCost({ atLeast: 10 }), [ACTION.expense(`-${filled("riteOfPharaohsCurse")}`)], { selector: "self" }),
      ...forTypes(["earth", "dark", "poison"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.resource("mp", `-${filled("riteOfPharaohsCurse")}*2`)], {
          predicates: [PREDICATE.clock(clockId("riteOfPharaohsCurse"), 1)],
          selector: "initial"
        })
      ),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["earth", "dark", "poison"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.clock(clockId("riteOfPharaohsCurse"), 3)],
        selector: "initial"
      }),
      ...gains(
        TRIGGER.combat("startOfTurn"),
        [
          ["hp", "&ats(wlp)*2"],
          ["mp", "&ats(wlp)*2"]
        ],
        { ...env, text: t(`${K}.riteOfPharaohsCurse.renew`), predicates: [PREDICATE.clock(clockId("riteOfPharaohsCurse"), 6)] }
      ),
      rule(
        TRIGGER.combat("startOfTurn"),
        [
          msg(env, `${t(`${K}.riteOfPharaohsCurse.plague`)} @DMG[15 poison] @DMG[5 dark] @EFFECT[weak]`),
          ACTION.untrack(clockId("riteOfPharaohsCurse"))
        ],
        { predicates: [PREDICATE.clock(clockId("riteOfPharaohsCurse"), 6)], selector: "self" }
      ),
      emptied("riteOfPharaohsCurse")
    ]
  },

  // 7. Xenomorfo (Sangue Ácido Anti-Armadura + Mandíbula Interna Ímpar)
  riteOfAcidBlood: {
    icon: "fa-solid fa-biohazard",
    fields: [],
    changes: () => [change("immunities.poisoned.base", "true", MODE.OVERRIDE)],
    rules: (v, env) => [
      rule(
        TRIGGER.spent({ resource: "hp", changeThreshold: 12 }),
        [ACTION.damage("floor(&ats(mig)/2) + 2", "poison", ["ignore-resistances"]), ACTION.status("poisoned")],
        { predicates: [PREDICATE.enemy()], selector: "source" }
      ),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 12 }), [msg(env, `${t(`${K}.riteOfAcidBlood.spray`)} @DMG[10 poison]`)], {
        predicates: [PREDICATE.effect("self", "crisis")],
        selector: "self"
      }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["physical", "poison"] }),
        [ACTION.traits("ignore-resistances", "ignore-immunities")],
        { predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", "poisoned")], selector: "initial" }
      ),
      ...forTypes(["physical", "poison"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("weak")], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", "poisoned")],
          selector: "initial"
        })
      ),
      rule(TRIGGER.resolved(["accuracy"]), [ACTION.damage("$hr", "poison", ["ignore-resistances", "ignore-immunities"])], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.check({ outcome: "success", parity: "odd" })],
        selector: "initial"
      })
    ]
  },

  // 8. O Predador (Camuflagem Óptica + Caçada de Troféus + Canhão de Plasma — sem farm de PF)
  riteOfApexHunt: {
    icon: "fa-solid fa-crosshairs",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      rule(TRIGGER.combat("startOfCombat"), [ACTION.status("guard"), ACTION.status("aura")], { selector: "self" }),
      strikes(`${filled("riteOfApexHunt")}*2`, { damageTypes: ["bolt", "air", "dark"], predicates: [PREDICATE.targeting("single")] }),
      rule(TRIGGER.resolved(["accuracy"]), [tickCap("riteOfApexHunt", 2, 4)], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.check({ outcome: "critical" })],
        selector: "self"
      }),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [tickCap("riteOfApexHunt", 1, 4)], { selector: "self" }),
      rule(TRIGGER.striking({ damageType: "bolt", itemGroups: ["attack", "spell"] }), [tickCap("riteOfApexHunt", 1, 4)], {
        predicates: [PREDICATE.targeting("single")],
        selector: "self"
      }),
      // Canhão de Plasma (4/4): dano Raio + 1 PI
      ...forTypes(["bolt", "air", "dark"], dt =>
        gains(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [["ip", heroOnly(1)]], {
          ...env,
          text: t(`${K}.riteOfApexHunt.trophy`),
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfApexHunt"), 4)]
        })
      ).flat(),
      ...forTypes(["bolt", "air", "dark"], dt =>
        rule(
          TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }),
          [ACTION.damage("&ats(dex) + $hr", "bolt", ["ignore-resistances", "ignore-immunities"])],
          { predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfApexHunt"), 4)], selector: "initial" }
        )
      ),
      ...forTypes(["bolt", "air", "dark"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("riteOfApexHunt"))], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfApexHunt"), 4)],
          selector: "self"
        })
      ),
      rule(TRIGGER.status("crisis"), [msg(env, `${t(`${K}.riteOfApexHunt.wrist`)} @DMG[20 fire] @EFFECT[dazed]`)], { selector: "self" }),
      rule(TRIGGER.spent({ resource: "fp" }), [ACTION.cleanse("slow"), ACTION.cleanse("dazed"), ACTION.status("guard"), ACTION.status("aura")], {
        predicates: [PREDICATE.effect("self", "crisis")],
        selector: "self"
      }),
      ...gains(TRIGGER.spent({ resource: "fp" }), [["hp", 15]], {
        ...env,
        text: t(`${K}.riteOfApexHunt.medkit`),
        predicates: [PREDICATE.effect("self", "crisis")]
      }),
      emptied("riteOfApexHunt")
    ]
  },

  // 9. Banshee (Lamento Fúnebre & Dreno Espiritual por Laços)
  riteOfMourningWail: {
    icon: "fa-solid fa-ghost",
    fields: [],
    rules: (v, env) => [
      strikes("$mbs*3", { damageTypes: ["air", "dark", "ice"] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["air", "dark", "ice"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.effect("self", "shaken")],
        selector: "initial"
      }),
      ...forTypes(["air", "dark", "ice"], dt =>
        rule(
          TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }),
          [ACTION.damage("$hr + $mbs*2", "dark", ["mind-point-loss"]), ACTION.status("shaken")],
          { predicates: [PREDICATE.targeting("single")], selector: "initial" }
        )
      ),
      rule(
        TRIGGER.spent({ resource: "fp" }),
        [msg(env, `${t(`${K}.riteOfMourningWail.wail`)} @DMG[15 air] @LOSS[15 mp] @EFFECT[shaken] @EFFECT[dazed]`)],
        { selector: "self" }
      ),
      ...gains(TRIGGER.spent({ resource: "fp" }), [["mp", "$bc*3"]], { ...env, text: t(`${K}.riteOfMourningWail.bonds`) }),
      rule(
        TRIGGER.resolved(["magic"]),
        [ACTION.status("shaken"), msg(env, `${t(`${K}.riteOfMourningWail.omen`)} @LOSS[10 mp] @EFFECT[shaken]`)],
        { predicates: [PREDICATE.check({ outcome: "fumble" })], selector: "self" }
      )
    ]
  },

  // 10. Golem de Praga (Selo de EMET — escala INVERSA com &pgr(id)*3!)
  riteOfEmetSeal: {
    icon: "fa-solid fa-cube",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      strikes(`${remaining("riteOfEmetSeal")}*2`, { damageTypes: ["earth", "physical", "light"] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["earth", "light"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.clock(clockId("riteOfEmetSeal"), 0, "equals")],
        selector: "initial"
      }),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [tickCap("riteOfEmetSeal", 1, 4), ACTION.status("barrier")], {
        selector: "self"
      }),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [ACTION.status("slow")], {
        predicates: [PREDICATE.enemy()],
        selector: "source"
      }),
      // Guarda remolda o barro (-1 rachadura)
      rule(
        TRIGGER.status("guard"),
        [tick("riteOfEmetSeal", `-min(1,${filled("riteOfEmetSeal")})`), ACTION.cleanse("weak"), ACTION.cleanse("dazed")],
        { selector: "self" }
      ),
      ...gains(TRIGGER.status("guard"), [["hp", "&ats(mig)"]], { ...env, text: t(`${K}.riteOfEmetSeal.mold`) }),
      // MET (4/4 no fim do turno): explosão de luz e barro
      rule(
        TRIGGER.combat("endOfTurn"),
        [
          ACTION.status("slow"),
          ACTION.status("weak"),
          msg(env, `${t(`${K}.riteOfEmetSeal.met`)} @DMG[15 light] @EFFECT[dazed] @GAIN[10 hp]`),
          ACTION.untrack(clockId("riteOfEmetSeal"))
        ],
        { predicates: [PREDICATE.clock(clockId("riteOfEmetSeal"), 4)], selector: "self" }
      ),
      emptied("riteOfEmetSeal")
    ]
  },

  // 11. Wendigo (Relógio de Fome Infinita 1..6 que nunca zera em combate!)
  riteOfEndlessHunger: {
    icon: "fa-solid fa-icicles",
    fields: [],
    clock: 6,
    rules: (v, env) => [
      rule(TRIGGER.combat("startOfCombat"), [tickCap("riteOfEndlessHunger", 1, 6)], { selector: "self" }),
      rule(TRIGGER.combat("startOfRound"), [tickCap("riteOfEndlessHunger", 1, 6)], { selector: "self" }),
      ...gains(TRIGGER.combat("startOfRound"), [["mp", `-${filled("riteOfEndlessHunger")}*2`]], {
        ...env,
        text: t(`${K}.riteOfEndlessHunger.gnaw`)
      }),
      rule(TRIGGER.resolved(ATTACKS), [tickCap("riteOfEndlessHunger", 1, 6)], {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "self"
      }),
      strikes(`${filled("riteOfEndlessHunger")}*2`, { damageTypes: ["ice", "poison", "dark"] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["ice", "poison", "dark"] }), [ACTION.traits("absorb-half")], {
        predicates: [PREDICATE.clock(clockId("riteOfEndlessHunger"), 3)],
        selector: "initial"
      }),
      ...forTypes(["ice", "poison", "dark"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("slow")], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfEndlessHunger"), 3)],
          selector: "initial"
        })
      ),
      rule(TRIGGER.healRoll({ eventRelation: "target" }), [ACTION.extraResource(5)], {
        predicates: [PREDICATE.clock(clockId("riteOfEndlessHunger"), 4)],
        selector: "self"
      }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["ice", "poison", "dark"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.clock(clockId("riteOfEndlessHunger"), 5)],
        selector: "initial"
      }),
      ...forTypes(["ice", "poison", "dark"], dt =>
        gains(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [["mp", "$hr"]], {
          ...env,
          text: t(`${K}.riteOfEndlessHunger.devour`),
          predicates: [PREDICATE.targeting("single")]
        })
      ).flat(),
      // Fome Rasga a Carne (6/6 fim do turno -> recua para 1/6, NUNCA zera!)
      ...gains(TRIGGER.combat("endOfTurn"), [["hp", -12]], {
        ...env,
        text: t(`${K}.riteOfEndlessHunger.starve`),
        predicates: [PREDICATE.clock(clockId("riteOfEndlessHunger"), 6)]
      }),
      rule(
        TRIGGER.combat("endOfTurn"),
        [
          ACTION.status("enraged"),
          msg(env, `${t(`${K}.riteOfEndlessHunger.howl`)} @DMG[15 ice] @EFFECT[slow] @EFFECT[weak]`),
          tick("riteOfEndlessHunger", -5)
        ],
        { predicates: [PREDICATE.clock(clockId("riteOfEndlessHunger"), 6)], selector: "self" }
      ),
      emptied("riteOfEndlessHunger")
    ]
  },

  // 12. Krampus (Carrasco dos Travessos — pune golpes e críticos inimigos)
  riteOfNaughtyList: {
    icon: "fa-solid fa-bell",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      rule(TRIGGER.combat("startOfCombat"), [msg(env, `${t(`${K}.riteOfNaughtyList.bells`)} @EFFECT[shaken]`)], { selector: "self" }),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 12 }), [tickCap("riteOfNaughtyList", 1, 4)], { selector: "self" }),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 12 }), [ACTION.status("shaken")], {
        predicates: [PREDICATE.enemy()],
        selector: "source"
      }),
      // Crítico inimigo contra você (+2 e pune com shaken/slow!)
      rule(TRIGGER.resolved(ATTACKS, "target"), [tickCap("riteOfNaughtyList", 2, 4)], {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "self"
      }),
      rule(TRIGGER.resolved(ATTACKS, "target"), [ACTION.status("shaken"), ACTION.status("slow")], {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "source"
      }),
      rule(TRIGGER.spent({ resource: "fp" }), [tickCap("riteOfNaughtyList", 2, 4), ACTION.status("barrier"), ACTION.status("aura")], {
        selector: "self"
      }),
      rule(TRIGGER.striking({ damageType: "fire", itemGroups: ["attack", "spell"] }), [ACTION.status("shaken")], { selector: "initial" }),
      rule(TRIGGER.striking({ damageType: "ice", itemGroups: ["attack", "spell"] }), [ACTION.damage("$hr", "ice"), ACTION.status("slow")], {
        predicates: [PREDICATE.effect("initial", "shaken")],
        selector: "initial"
      }),
      ...gains(
        TRIGGER.combat("startOfTurn"),
        [
          ["ip", heroOnly(1)],
          ["mp", "&ats(wlp)*2"]
        ],
        { ...env, text: t(`${K}.riteOfNaughtyList.sack`), predicates: [PREDICATE.clock(clockId("riteOfNaughtyList"), 4)] }
      ),
      rule(
        TRIGGER.combat("startOfTurn"),
        [
          msg(env, `${t(`${K}.riteOfNaughtyList.punish`)} @DMG[15 fire] @DMG[15 ice] @EFFECT[slow] @EFFECT[shaken]`),
          ACTION.untrack(clockId("riteOfNaughtyList"))
        ],
        { predicates: [PREDICATE.clock(clockId("riteOfNaughtyList"), 4)], selector: "self" }
      ),
      emptied("riteOfNaughtyList")
    ]
  },

  // 13. Górgona de Obsidiana (Combo de Petrificação em 3 Fases + Estilhaçar $tsc*5!)
  riteOfObsidianGaze: {
    icon: "fa-solid fa-skull",
    fields: [],
    rules: () => [
      rule(TRIGGER.striking({ damageType: "earth", itemGroups: ["attack", "spell"] }), [ACTION.status("slow")], {
        predicates: [PREDICATE.targeting("single")],
        selector: "initial"
      }),
      rule(TRIGGER.striking({ damageType: "poison", itemGroups: ["attack", "spell"] }), [ACTION.status("dazed")], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", "slow")],
        selector: "initial"
      }),
      // Estilhaçar Estátua: alvo único com status sofre +$tsc*5 (e ignora Resistências/Imunidades se slow+dazed!)
      strikes("$tsc*3", {
        damageTypes: ["physical", "earth", "poison"],
        predicates: [PREDICATE.targeting("single")],
        selector: "initial"
      }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["physical", "earth"] }),
        [ACTION.traits("ignore-resistances", "ignore-immunities")],
        { predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", "slow"), PREDICATE.effect("initial", "dazed")], selector: "initial" }
      )
    ]
  },

  // 14. O Homem Esguio (As Oito Páginas — Relógio Sentinela 8->10/10: +1 PF 1x/conflito!)
  riteOfEightPages: {
    icon: "fa-solid fa-file-lines",
    fields: [],
    clock: 10,
    rules: (v, env) => [
      rule(TRIGGER.combat("startOfRound"), [tickCap("riteOfEightPages", 1, 8)], { selector: "self" }),
      ...forTypes(["dark", "air", "poison"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("riteOfEightPages", 1, 8)], {
          predicates: [PREDICATE.targeting("single")],
          selector: "self"
        })
      ),
      // Piscar Fora de Quadro ao perder >=12 PV
      rule(
        TRIGGER.spent({ resource: "hp", changeThreshold: 12 }),
        [tickCap("riteOfEightPages", 1, 8), ACTION.cleanse("slow"), ACTION.cleanse("weak")],
        { selector: "self" }
      ),
      ...gains(TRIGGER.spent({ resource: "hp", changeThreshold: 12 }), [["mp", -5]], { ...env, text: t(`${K}.riteOfEightPages.blink`) }),
      // Estática (4+): drena min(8,&pg)*2 PM com mind-point-loss
      ...forTypes(["dark", "air", "poison"], dt =>
        rule(
          TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }),
          [ACTION.damage(`min(8,${filled("riteOfEightPages")})*2`, "dark", ["mind-point-loss"])],
          { predicates: [PREDICATE.clock(clockId("riteOfEightPages"), 4)], selector: "initial" }
        )
      ),
      // ==8 Páginas Coletadas (1x/conflito -> gains antes de pular +2 para 10/10!)
      ...gains(
        TRIGGER.combat("startOfTurn"),
        [
          ["mp", "&ats(ins)*2"],
          ["fp", heroOnly(1)]
        ],
        { ...env, text: t(`${K}.riteOfEightPages.found`), predicates: [PREDICATE.clock(clockId("riteOfEightPages"), 8, "equals")] }
      ),
      rule(
        TRIGGER.combat("startOfTurn"),
        [
          msg(env, `${t(`${K}.riteOfEightPages.static`)} @LOSS[20 mp] @DMG[15 dark] @EFFECT[dazed] @EFFECT[shaken]`),
          tick("riteOfEightPages", 2)
        ],
        { predicates: [PREDICATE.clock(clockId("riteOfEightPages"), 8, "equals")], selector: "self" }
      ),
      emptied("riteOfEightPages")
    ]
  }
};
