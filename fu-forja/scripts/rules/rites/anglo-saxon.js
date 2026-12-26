// Ritos do panteão Mitologia Anglo-Saxã (14 Ritos Base revisados e auditados para projectfu v4.16.3).
import { t } from "../../util.js";
import { TRIGGER, PREDICATE, ACTION, change, rule } from "../native.js";
import { K, ATTACKS, ROLLS, clockId, filled, tick, tickCap, emptied, strikes, gains, heroOnly, forTypes, msg } from "./helpers.js";

const BOSSES = ["elite", "champion"];

export const ANGLO_SAXON_RITES = {
  // 1. Beowulf (Base: Bēot de Heorot)
  riteOfBeowulf: {
    icon: "fa-solid fa-shield-halved",
    fields: [],
    rules: (v, env) => [
      strikes("floor(&ats(mig)/2) + $mbs", { damageTypes: ["physical", "fire"], predicates: [PREDICATE.rank(BOSSES)] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["physical", "fire"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.rank(BOSSES)],
        selector: "initial"
      }),
      ...forTypes(["physical", "fire"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("weak")], {
          predicates: [PREDICATE.rank(BOSSES), PREDICATE.targeting("single")],
          selector: "initial"
        })
      ),
      ...forTypes(["physical", "fire"], dt =>
        gains(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [["hp", "$hr"]], {
          ...env,
          text: t(`${K}.riteOfBeowulf.grip`),
          predicates: [PREDICATE.rank(BOSSES), PREDICATE.targeting("single")]
        })
      ).flat(),
      rule(
        TRIGGER.status("crisis"),
        [ACTION.cleanse("shaken"), ACTION.cleanse("dazed"), ACTION.status("aura"), msg(env, `${t(`${K}.riteOfBeowulf.boast`)} @GAIN[10 mp]`)],
        { selector: "self" }
      )
    ]
  },

  // 2. Grendel (Frenesi de Caim — sem $tsc; luz/Crise enfurece + golpe par aplica Fraco)
  riteOfGrendel: {
    icon: "fa-solid fa-claw-marks",
    fields: [],
    rules: (v, env) => [
      rule(TRIGGER.struck({ damageType: "light", itemGroups: ["attack", "spell"] }), [ACTION.status("enraged")], { selector: "self" }),
      ...gains(TRIGGER.struck({ damageType: "light", itemGroups: ["attack", "spell"] }), [["mp", 10]], {
        ...env,
        text: t(`${K}.riteOfGrendel.hatred`)
      }),
      rule(TRIGGER.combat("startOfTurn"), [ACTION.status("enraged")], { predicates: [PREDICATE.effect("self", "crisis")], selector: "self" }),
      strikes("&ats(mig)", { damageTypes: ["dark", "physical", "poison"], predicates: [PREDICATE.effect("self", "enraged")] }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["dark", "physical", "poison"] }),
        [ACTION.traits("ignore-resistances")],
        { predicates: [PREDICATE.effect("self", "enraged")], selector: "initial" }
      ),
      ...forTypes(["dark", "physical", "poison"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("shaken")], {
          predicates: [PREDICATE.effect("self", "enraged"), PREDICATE.targeting("single")],
          selector: "initial"
        })
      ),
      ...forTypes(["dark", "physical", "poison"], dt =>
        gains(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [["hp", "$hr"]], {
          ...env,
          text: t(`${K}.riteOfGrendel.feast`),
          predicates: [PREDICATE.effect("self", "enraged"), PREDICATE.targeting("single")]
        })
      ).flat(),
      rule(TRIGGER.resolved(["accuracy"]), [ACTION.damage("$hr", "physical"), ACTION.status("weak")], {
        predicates: [
          PREDICATE.effect("self", "enraged"),
          PREDICATE.targeting("single"),
          PREDICATE.check({ outcome: "success", parity: "even" })
        ],
        selector: "initial"
      })
    ]
  },

  // 3. Woden (Nove Ramos de Glória — Forca/PF + Paridade Rúnica + Dreno Mental)
  riteOfWoden: {
    icon: "fa-solid fa-crow",
    fields: [],
    rules: (v, env) => [
      rule(
        TRIGGER.spent({ resource: "fp" }),
        [ACTION.cleanse("dazed"), ACTION.cleanse("shaken"), ACTION.status("aura"), msg(env, `${t(`${K}.riteOfWoden.gallows`)} @EFFECT[dazed] @GAIN[5 mp]`)],
        { selector: "self" }
      ),
      ...gains(TRIGGER.spent({ resource: "fp" }), [["mp", "&ats(ins)*2"]], { ...env, text: t(`${K}.riteOfWoden.runes`) }),
      rule(TRIGGER.resolved(["magic", "open"]), [ACTION.status("aura")], {
        predicates: [PREDICATE.check({ outcome: "success", parity: "even" })],
        selector: "self"
      }),
      rule(TRIGGER.spellCost({ atLeast: 10 }), [ACTION.expense("-floor(&ats(ins)/2)")], {
        predicates: [PREDICATE.effect("self", "aura")],
        selector: "self"
      }),
      ...forTypes(["air", "dark", "light"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.resource("mp", "-$hr"), ACTION.status("dazed")], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.effect("self", "aura")],
          selector: "initial"
        })
      )
    ]
  },

  // 4. Thunor (Carvalho & Trovão — Guarda -> Sair de Guarda dispara Aura Trovão!)
  riteOfThunor: {
    icon: "fa-solid fa-hammer",
    fields: [],
    rules: (v, env) => [
      ...gains(TRIGGER.status("guard"), [["mp", "&ats(mig)"]], { ...env, text: t(`${K}.riteOfThunor.oak`) }),
      rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [ACTION.damage("&ats(mig)", "bolt"), ACTION.status("slow")], {
        predicates: [PREDICATE.effect("self", "guard")],
        selector: "source"
      }),
      // Sair de Guarda desata o Trovão (Aura + cura Vigor)!
      rule(TRIGGER.status("guard", false), [ACTION.status("aura")], { selector: "self" }),
      ...gains(TRIGGER.status("guard", false), [["hp", "&ats(mig)"]], { ...env, text: t(`${K}.riteOfThunor.storm`) }),
      strikes("&ats(mig)", { damageTypes: ["bolt", "physical", "earth"], predicates: [PREDICATE.effect("self", "aura")] }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["bolt", "physical", "earth"] }),
        [ACTION.traits("ignore-resistances")],
        { predicates: [PREDICATE.effect("self", "aura")], selector: "initial" }
      ),
      ...forTypes(["bolt", "earth"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.damage("$hr", "bolt"), ACTION.status("dazed")], {
          predicates: [PREDICATE.rank(BOSSES)],
          selector: "initial"
        })
      )
    ]
  },

  // 5. Tiw (Pacto da Mão em Penhor — Relógio Sentinela 3->5/5: +1 PF 1x/conflito, sem duplo tick!)
  riteOfTiw: {
    icon: "fa-solid fa-hand",
    fields: [],
    clock: 5,
    rules: (v, env) => [
      rule(TRIGGER.status("guard"), [ACTION.cleanse("shaken"), ACTION.cleanse("enraged"), ACTION.status("barrier")], { selector: "self" }),
      ...[
        [PREDICATE.effect("self", "guard")],
        [PREDICATE.effect("self", "crisis"), PREDICATE.effect("self", "guard", "none")]
      ].flatMap(preds => [
        rule(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [tickCap("riteOfTiw", 1, 3)], {
          predicates: preds,
          selector: "self"
        }),
        ...gains(TRIGGER.spent({ resource: "hp", changeThreshold: 15 }), [["mp", "&ats(wlp)"]], {
          ...env,
          text: t(`${K}.riteOfTiw.bite`),
          predicates: preds
        })
      ]),
      strikes(`min(3,${filled("riteOfTiw")})*2`, { damageTypes: ["physical", "light", "dark"], predicates: [PREDICATE.clock(clockId("riteOfTiw"), 1)] }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["physical", "light", "dark"] }),
        [ACTION.traits("ignore-resistances")],
        { predicates: [PREDICATE.clock(clockId("riteOfTiw"), 1)], selector: "initial" }
      ),
      // Honra Imortal (==3, 1x/conflito -> gains antes de pular +2 para 5/5!)
      ...gains(
        TRIGGER.combat("startOfTurn"),
        [
          ["fp", heroOnly(1)],
          ["hp", "&ats(wlp)*2"]
        ],
        { ...env, text: t(`${K}.riteOfTiw.honor`), predicates: [PREDICATE.clock(clockId("riteOfTiw"), 3, "equals")] }
      ),
      rule(
        TRIGGER.combat("startOfTurn"),
        [ACTION.cleanse(), msg(env, `${t(`${K}.riteOfTiw.verdict`)} @DMG[15 light]`), tick("riteOfTiw", 2)],
        { predicates: [PREDICATE.clock(clockId("riteOfTiw"), 3, "equals")], selector: "self" }
      ),
      emptied("riteOfTiw")
    ]
  },

  // 6. Frige (Roca das Nuvens e do Lar — sem loop PV->PV; cura dá PM + Barreira reduz dano)
  riteOfFrige: {
    icon: "fa-solid fa-cloud-sun",
    fields: [],
    rules: (v, env) => [
      rule(
        TRIGGER.combat("startOfCombat"),
        [ACTION.status("barrier"), ACTION.status("aura"), msg(env, `${t(`${K}.riteOfFrige.hearth`)} @EFFECT[barrier] @GAIN[10 hp]`)],
        { selector: "self" }
      ),
      ...gains(TRIGGER.healed({ resource: "hp" }), [["mp", "$mbs*2"]], { ...env, text: t(`${K}.riteOfFrige.warmth`) }),
      ...forTypes(["light", "ice", "physical"], dt =>
        rule(TRIGGER.struck({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.extraDamage("-$mbs*2")], {
          predicates: [PREDICATE.effect("self", "barrier")],
          selector: "self"
        })
      ),
      rule(TRIGGER.resolved(["support", "group", "magic"]), [msg(env, `${t(`${K}.riteOfFrige.thread`)} @GAIN[10 hp] @EFFECT[aura]`)], {
        predicates: [PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      ...gains(TRIGGER.resolved(["support", "group", "magic"]), [["mp", "$mbs*2"]], {
        ...env,
        text: t(`${K}.riteOfFrige.care`),
        predicates: [PREDICATE.check({ outcome: "success" })]
      })
    ]
  },

  // 7. Wayland, o Ferreiro (Bigorna 4 — Focado em Estilhaços Elementais + Recuperação de 2 PI!)
  riteOfWayland: {
    icon: "fa-solid fa-fire-burner",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      rule(TRIGGER.consumable(["elemental-shard"], "any"), [ACTION.brew(12), tickCap("riteOfWayland", 2, 4)], { selector: "self" }),
      rule(TRIGGER.spent({ resource: "ip" }), [tickCap("riteOfWayland", 1, 4), ACTION.status("barrier")], { selector: "self" }),
      ...forTypes(["physical", "earth"], dt =>
        rule(TRIGGER.struck({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("riteOfWayland", 1, 4)], {
          predicates: [PREDICATE.effect("self", "crisis")],
          selector: "self"
        })
      ),
      strikes(`${filled("riteOfWayland")}*2`, {
        damageTypes: ["fire", "earth", "physical"],
        predicates: [PREDICATE.clock(clockId("riteOfWayland"), 1)]
      }),
      // Obra-Prima (4/4): dano + limpa slow + +2 PI + zera (em self!)
      ...forTypes(["fire", "earth", "physical"], dt =>
        rule(
          TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }),
          [ACTION.damage("$hr + floor(&ats(ins)/2)", "fire", ["ignore-resistances"]), ACTION.status("slow")],
          { predicates: [PREDICATE.clock(clockId("riteOfWayland"), 4)], selector: "initial" }
        )
      ),
      ...forTypes(["fire", "earth", "physical"], dt =>
        gains(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [["ip", heroOnly(2)]], {
          ...env,
          text: t(`${K}.riteOfWayland.wings`),
          predicates: [PREDICATE.clock(clockId("riteOfWayland"), 4)]
        })
      ).flat(),
      ...forTypes(["fire", "earth", "physical"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.cleanse("slow"), ACTION.untrack(clockId("riteOfWayland"))], {
          predicates: [PREDICATE.clock(clockId("riteOfWayland"), 4)],
          selector: "self"
        })
      ),
      emptied("riteOfWayland")
    ]
  },

  // 8. Wyrd (Teia de Wyrd — Relógio Sentinela 6->8/8: +1 PF 1x/conflito!)
  riteOfWyrd: {
    icon: "fa-solid fa-spider",
    fields: [],
    clock: 8,
    rules: (v, env) => [
      // Fumble Redentor!
      rule(
        TRIGGER.resolved(ROLLS),
        [tickCap("riteOfWyrd", 2, 6), ACTION.status("barrier"), msg(env, `${t(`${K}.riteOfWyrd.twist`)} @GAIN[10 hp] @EFFECT[shaken]`)],
        { predicates: [PREDICATE.check({ outcome: "fumble" })], selector: "self" }
      ),
      ...gains(TRIGGER.resolved(ROLLS), [["mp", "&ats(wlp)*2"]], {
        ...env,
        text: t(`${K}.riteOfWyrd.spare`),
        predicates: [PREDICATE.check({ outcome: "fumble" })]
      }),
      // Crítico
      rule(TRIGGER.resolved(ROLLS), [tickCap("riteOfWyrd", 2, 6)], {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "self"
      }),
      ...gains(TRIGGER.resolved(ROLLS), [["hp", "$hr"]], {
        ...env,
        text: t(`${K}.riteOfWyrd.triumph`),
        predicates: [PREDICATE.check({ outcome: "critical" })]
      }),
      // PF
      rule(
        TRIGGER.spent({ resource: "fp" }),
        [tickCap("riteOfWyrd", 1, 6), ACTION.cleanse("slow"), ACTION.cleanse("dazed"), ACTION.cleanse("weak"), ACTION.cleanse("shaken")],
        { selector: "self" }
      ),
      rule(TRIGGER.rolling(ROLLS), [ACTION.bonus(2)], { predicates: [PREDICATE.clock(clockId("riteOfWyrd"), 3)], selector: "self" }),
      strikes(`min(6,${filled("riteOfWyrd")})*2`, { damageTypes: ["dark", "air", "light"], predicates: [PREDICATE.clock(clockId("riteOfWyrd"), 1)] }),
      // Convergência (==6, 1x/conflito -> gains antes de pular +2 para 8/8!)
      ...gains(TRIGGER.combat("startOfTurn"), [["fp", heroOnly(1)]], {
        ...env,
        text: t(`${K}.riteOfWyrd.fate`),
        predicates: [PREDICATE.clock(clockId("riteOfWyrd"), 6, "equals")]
      }),
      rule(
        TRIGGER.combat("startOfTurn"),
        [ACTION.status("aura"), msg(env, `${t(`${K}.riteOfWyrd.doom`)} @DMG[20 dark] @EFFECT[slow]`), tick("riteOfWyrd", 2)],
        { predicates: [PREDICATE.clock(clockId("riteOfWyrd"), 6, "equals")], selector: "self" }
      ),
      emptied("riteOfWyrd")
    ]
  },

  // 9. O Wyrm do Túmulo (Relógio de Ameaça Tesouro Amaldiçoado 6 — Pilhagem no fim do conflito + Doença do Dragão!)
  riteOfBarrowWyrm: {
    icon: "fa-solid fa-coins",
    fields: [],
    clock: 6,
    rules: (v, env) => [
      ...forTypes(["fire", "poison", "earth"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("riteOfBarrowWyrm", 1, 6)], { selector: "self" })
      ),
      ...gains(TRIGGER.combat("endOfCombat"), [["zenit", heroOnly(`50 + ${filled("riteOfBarrowWyrm")}*25`)]], {
        ...env,
        text: t(`${K}.riteOfBarrowWyrm.plunder`),
        predicates: [PREDICATE.clock(clockId("riteOfBarrowWyrm"), 1)]
      }),
      strikes(`${filled("riteOfBarrowWyrm")}*2`, {
        damageTypes: ["fire", "poison", "earth"],
        predicates: [PREDICATE.clock(clockId("riteOfBarrowWyrm"), 1)]
      }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["fire", "poison", "earth"] }),
        [ACTION.traits("ignore-resistances")],
        { predicates: [PREDICATE.clock(clockId("riteOfBarrowWyrm"), 4)], selector: "initial" }
      ),
      // Doença do Dragão (3+): queima -2*seções PV por turno
      ...gains(TRIGGER.combat("endOfTurn"), [["hp", `-${filled("riteOfBarrowWyrm")}*2`]], {
        ...env,
        text: t(`${K}.riteOfBarrowWyrm.sickness`),
        predicates: [PREDICATE.clock(clockId("riteOfBarrowWyrm"), 3)]
      }),
      // Guarda apazigua a febre (-2 seções)
      rule(
        TRIGGER.status("guard"),
        [tick("riteOfBarrowWyrm", `-min(2,${filled("riteOfBarrowWyrm")})`), ACTION.cleanse("poisoned"), ACTION.cleanse("enraged")],
        { selector: "self" }
      ),
      // Erupção do Túmulo (6/6)
      ...gains(TRIGGER.combat("startOfTurn"), [["zenit", heroOnly(150)]], {
        ...env,
        text: t(`${K}.riteOfBarrowWyrm.hoard`),
        predicates: [PREDICATE.clock(clockId("riteOfBarrowWyrm"), 6)]
      }),
      rule(
        TRIGGER.combat("startOfTurn"),
        [
          ACTION.status("enraged"),
          ACTION.status("poisoned"),
          msg(env, `${t(`${K}.riteOfBarrowWyrm.erupt`)} @DMG[15 fire] @EFFECT[poisoned] @LOSS[10 hp]`),
          ACTION.untrack(clockId("riteOfBarrowWyrm"))
        ],
        { predicates: [PREDICATE.clock(clockId("riteOfBarrowWyrm"), 6)], selector: "self" }
      ),
      emptied("riteOfBarrowWyrm")
    ]
  },

  // 10. Eostre (Alvorada Primaveril — Cura em Crise + Renascimento ao SAIR de Crise!)
  riteOfEostre: {
    icon: "fa-solid fa-sun-plant-wilt",
    fields: [],
    rules: (v, env) => [
      rule(TRIGGER.round("odd"), [ACTION.cleanse("slow"), ACTION.cleanse("poisoned")], { selector: "self" }),
      ...gains(TRIGGER.round("odd"), [["hp", "&ats(wlp)"]], { ...env, text: t(`${K}.riteOfEostre.thaw`) }),
      rule(TRIGGER.healRoll({ eventRelation: "target" }), [ACTION.extraResource("&ats(wlp)")], {
        predicates: [PREDICATE.effect("self", "crisis")],
        selector: "self"
      }),
      // Renascimento ao SAIR de Crise!
      rule(
        TRIGGER.status("crisis", false),
        [ACTION.status("aura"), msg(env, `${t(`${K}.riteOfEostre.bloom`)} @GAIN[15 hp] @GAIN[10 mp]`)],
        { selector: "self" }
      ),
      ...gains(TRIGGER.status("crisis", false), [["mp", "&ats(wlp)*2"]], { ...env, text: t(`${K}.riteOfEostre.rebirth`) }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["light", "air", "earth"] }), [ACTION.traits("absorb-half")], {
        predicates: [PREDICATE.effect("self", "aura")],
        selector: "initial"
      })
    ]
  },

  // 11. Herne, o Caçador (Galhada de Windsor 4 — Precisão Crescente, perde 1 se errar!)
  riteOfHerne: {
    icon: "fa-solid fa-deer",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      rule(TRIGGER.resolved(["accuracy", "opposed", "group"]), [tickCap("riteOfHerne", 1, 4)], {
        predicates: [PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      rule(TRIGGER.resolved(["accuracy", "opposed"]), [tick("riteOfHerne", `-min(1,${filled("riteOfHerne")})`)], {
        predicates: [PREDICATE.check({ outcome: "failure", quantifier: "all" })],
        selector: "self"
      }),
      rule(TRIGGER.rolling(["accuracy", "opposed", "group"]), [ACTION.bonus(filled("riteOfHerne"))], {
        predicates: [PREDICATE.clock(clockId("riteOfHerne"), 1)],
        selector: "self"
      }),
      strikes("&ats(dex)", {
        damageTypes: ["air", "earth", "physical"],
        predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfHerne"), 2)]
      }),
      // Abate (4/4): dano + status em initial, MP + reset em self!
      ...forTypes(["air", "earth", "physical"], dt =>
        rule(
          TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }),
          [ACTION.damage("$hr + &ats(dex)", "air", ["ignore-resistances"]), ACTION.status("slow"), ACTION.status("weak")],
          { predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfHerne"), 4)], selector: "initial" }
        )
      ),
      ...forTypes(["air", "earth", "physical"], dt =>
        gains(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [["mp", "&ats(dex)*2"]], {
          ...env,
          text: t(`${K}.riteOfHerne.kill`),
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfHerne"), 4)]
        })
      ).flat(),
      ...forTypes(["air", "earth", "physical"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("riteOfHerne"))], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfHerne"), 4)],
          selector: "self"
        })
      ),
      emptied("riteOfHerne")
    ]
  },

  // 12. Nicor (Escalada de Afogamento em 3 Estágios: Normal -> Slow -> Slow+Poisoned!)
  riteOfNicor: {
    icon: "fa-solid fa-water",
    fields: [],
    rules: () => [
      // Estágio 1: alvo sem slow -> aplica slow
      ...forTypes(["ice", "physical"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("slow")], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", "slow", "none")],
          selector: "initial"
        })
      ),
      // Estágio 2: alvo já slow -> +Vigor, aplica poisoned e drena -$hr PM
      strikes("&ats(mig)", {
        damageTypes: ["ice", "poison", "physical"],
        predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", "slow")]
      }),
      ...forTypes(["ice", "poison", "physical"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("poisoned"), ACTION.resource("mp", "-$hr")], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", "slow")],
          selector: "initial"
        })
      ),
      // Estágio 3: alvo slow E poisoned -> ignora Resist.+Imun. e aplica mind-point-loss!
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["ice", "poison"] }),
        [ACTION.traits("ignore-resistances", "ignore-immunities", "mind-point-loss")],
        { predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", "slow"), PREDICATE.effect("initial", "poisoned")], selector: "initial" }
      )
    ]
  },

  // 13. Seaxneat (Lâmina Curta sob o Muro de Escudos — +3 INIT + Quebra de Guarda + Ímpar Raio)
  riteOfSeaxneat: {
    icon: "fa-solid fa-dagger",
    fields: [],
    changes: () => [change("derived.init.bonus", 3)],
    rules: (v, env) => [
      strikes("$bc + $mbs", { damageTypes: ["physical", "bolt"], predicates: [PREDICATE.targeting("single")] }),
      rule(TRIGGER.resolved(["accuracy"]), [ACTION.damage("&ats(dex)", "bolt", ["ignore-resistances"])], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.check({ outcome: "success", parity: "odd" })],
        selector: "initial"
      }),
      // Quebra o Muro de Escudos (remove Guard do alvo e recupera $hr PM)
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.cleanse("guard")], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", "guard")],
        selector: "initial"
      }),
      ...gains(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [["mp", "$hr"]], {
        ...env,
        text: t(`${K}.riteOfSeaxneat.shieldwall`),
        predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", "guard")]
      })
    ]
  },

  // 14. A Mãe de Grendel (Wergild de Sangue 4 — Vingadora de Aliados com Laço!)
  riteOfGrendelsMother: {
    icon: "fa-solid fa-skull-crossbones",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      rule(TRIGGER.anyWound(), [tickCap("riteOfGrendelsMother", 1, 4)], {
        predicates: [PREDICATE.ally(), PREDICATE.bond()],
        selector: "self"
      }),
      rule(TRIGGER.anyStatus("crisis"), [tickCap("riteOfGrendelsMother", 2, 4), ACTION.status("enraged")], {
        predicates: [PREDICATE.ally()],
        selector: "self"
      }),
      ...gains(TRIGGER.anyStatus("crisis"), [["mp", 15]], {
        ...env,
        text: t(`${K}.riteOfGrendelsMother.grief`),
        predicates: [PREDICATE.ally()]
      }),
      strikes(`${filled("riteOfGrendelsMother")}*2`, {
        damageTypes: ["ice", "dark", "physical"],
        predicates: [PREDICATE.clock(clockId("riteOfGrendelsMother"), 1)]
      }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["ice", "dark", "physical"] }),
        [ACTION.traits("ignore-resistances", "absorb-half")],
        { predicates: [PREDICATE.clock(clockId("riteOfGrendelsMother"), 3)], selector: "initial" }
      ),
      // Cobrança do Wergild (4/4): dano + shaken em initial, cura + 150 Zenit + reset em self!
      ...forTypes(["ice", "dark", "physical"], dt =>
        rule(
          TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }),
          [ACTION.damage("$hr + &ats(mig)", "dark", ["ignore-resistances", "ignore-immunities"]), ACTION.status("shaken")],
          { predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfGrendelsMother"), 4)], selector: "initial" }
        )
      ),
      ...forTypes(["ice", "dark", "physical"], dt =>
        gains(
          TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }),
          [
            ["hp", "$hr + 10"],
            ["zenit", heroOnly(150)]
          ],
          {
            ...env,
            text: t(`${K}.riteOfGrendelsMother.wergild`),
            predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfGrendelsMother"), 4)]
          }
        )
      ).flat(),
      ...forTypes(["ice", "dark", "physical"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("riteOfGrendelsMother"))], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteOfGrendelsMother"), 4)],
          selector: "self"
        })
      ),
      emptied("riteOfGrendelsMother")
    ]
  }
};
