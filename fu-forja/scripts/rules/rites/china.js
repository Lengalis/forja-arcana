// Ritos do panteão Mitologia Chinesa (14 Ritos Base revisados e auditados para projectfu v4.16.3).
import { t } from "../../util.js";
import { TRIGGER, PREDICATE, ACTION, change, rule } from "../native.js";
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

export const CHINA_RITES = {
  // 1. Sun Wukong (Base: Bastão Ruyi & Nuvem Voadora)
  riteSunWukong: {
    icon: "fa-solid fa-cloud",
    fields: [],
    rules: (v, env) => [
      rule(TRIGGER.resolved(["accuracy"]), [ACTION.damage("$hr", "air")], {
        predicates: [PREDICATE.weapon({ weaponType: "melee" }), PREDICATE.check({ outcome: "success", parity: "odd" })],
        selector: "initial"
      }),
      ...gains(TRIGGER.resolved(["accuracy"]), [["mp", "&ats(dex)"]], {
        ...env,
        text: t(`${K}.riteSunWukong.odd`),
        predicates: [PREDICATE.weapon({ weaponType: "melee" }), PREDICATE.check({ outcome: "success", parity: "odd" })]
      }),
      rule(TRIGGER.resolved(["accuracy"]), [ACTION.status("dazed")], {
        predicates: [PREDICATE.weapon({ weaponType: "melee" }), PREDICATE.check({ outcome: "success", parity: "even" })],
        selector: "initial"
      }),
      rule(TRIGGER.resolved(["accuracy"]), [ACTION.status("guard")], {
        predicates: [PREDICATE.weapon({ weaponType: "melee" }), PREDICATE.check({ outcome: "success", parity: "even" })],
        selector: "self"
      }),
      rule(TRIGGER.spent({ resource: "fp" }), [ACTION.cleanse(), ACTION.status("aura")], { selector: "self" }),
      ...gains(
        TRIGGER.spent({ resource: "fp" }),
        [
          ["hp", "&ats(dex)*2"],
          ["mp", "&ats(dex)"]
        ],
        { ...env, text: t(`${K}.riteSunWukong.cloud`) }
      )
    ]
  },

  // 2. Nezha (SEM relógio — Velocidade + Multi-alvo + Renascimento do Lótus em Crise)
  riteNezha: {
    icon: "fa-solid fa-fire",
    fields: [],
    changes: () => [change("derived.init.bonus", 3)],
    rules: (v, env) => [
      strikes("&ats(dex)", { damageTypes: ["fire", "air", "physical"], predicates: [PREDICATE.targeting("multiple")] }),
      ...gains(TRIGGER.resolved(ATTACKS), [["mp", "$tc*2"]], {
        ...env,
        text: t(`${K}.riteNezha.wheels`),
        predicates: [PREDICATE.targeting("multiple"), PREDICATE.check({ outcome: "success" })]
      }),
      // Três Cabeças e Seis Braços em Crise
      rule(TRIGGER.rolling(["accuracy"]), [ACTION.bonus(2)], { predicates: [PREDICATE.effect("self", "crisis")], selector: "self" }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.effect("self", "crisis")],
        selector: "initial"
      }),
      rule(TRIGGER.resolved(["accuracy"]), [ACTION.damage("$hr", "fire")], {
        predicates: [PREDICATE.effect("self", "crisis"), PREDICATE.check({ outcome: "success", parity: "even" })],
        selector: "initial"
      }),
      // Renascimento do Lótus ao entrar em Crise
      rule(TRIGGER.status("crisis"), [ACTION.cleanse(), ACTION.status("aura"), msg(env, `${t(`${K}.riteNezha.lotus`)} @DMG[15 fire]`)], {
        selector: "self"
      }),
      ...gains(TRIGGER.status("crisis"), [["hp", "&ats(mig)*2"]], { ...env, text: t(`${K}.riteNezha.rebirth`) })
    ]
  },

  // 3. Guan Yu (Juramento do Dragão Verde — Guarda + Laços + Crise + PF)
  riteGuanYu: {
    icon: "fa-solid fa-dragon",
    fields: [],
    rules: (v, env) => [
      rule(TRIGGER.status("guard"), [ACTION.cleanse("poisoned"), ACTION.cleanse("shaken"), ACTION.status("barrier")], { selector: "self" }),
      ...gains(TRIGGER.status("guard"), [["hp", "$bc*3"]], { ...env, text: t(`${K}.riteGuanYu.calm`) }),
      rule(TRIGGER.rolling(["accuracy"]), [ACTION.bonus("$mbs")], { predicates: [PREDICATE.effect("self", "crisis")], selector: "self" }),
      strikes("$bc + $mbs*2", {
        itemGroups: ["attack"],
        predicates: [PREDICATE.effect("self", "crisis"), PREDICATE.weapon({ weaponType: "melee" })]
      }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.effect("self", "crisis"), PREDICATE.weapon({ weaponType: "melee" })],
        selector: "initial"
      }),
      rule(
        TRIGGER.spent({ resource: "fp" }),
        [ACTION.status("guard"), msg(env, `${t(`${K}.riteGuanYu.oath`)} @GAIN[15 hp] @EFFECT[guard]`)],
        { selector: "self" }
      ),
      ...gains(TRIGGER.spent({ resource: "fp" }), [["mp", "$bc*3"]], { ...env, text: t(`${K}.riteGuanYu.brotherhood`) })
    ]
  },

  // 4. Ao Guang (Maremoto do Mar Oriental — Multi-alvo $tc + Combo Gelo/Ar->Raio)
  riteAoGuang: {
    icon: "fa-solid fa-water",
    fields: [],
    clock: 6,
    rules: (v, env) => [
      rule(TRIGGER.resolved(ATTACKS), [tickCap("riteAoGuang", 1, 6)], {
        predicates: [PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      rule(TRIGGER.resolved(ATTACKS), [tickCap("riteAoGuang", 1, 6)], {
        predicates: [PREDICATE.check({ outcome: "success" }), PREDICATE.targeting("multiple")],
        selector: "self"
      }),
      ...gains(TRIGGER.resolved(ATTACKS), [["mp", "$tc*3"]], {
        ...env,
        text: t(`${K}.riteAoGuang.tide`),
        predicates: [PREDICATE.check({ outcome: "success" })]
      }),
      ...forTypes(["ice", "air"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.status("slow")], { selector: "initial" })
      ),
      strikes(`${filled("riteAoGuang")}*2`, { damageTypes: ["bolt"], predicates: [PREDICATE.effect("initial", "slow")] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["bolt"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.effect("initial", "slow")],
        selector: "initial"
      }),
      rule(
        TRIGGER.combat("startOfTurn"),
        [
          msg(env, `${t(`${K}.riteAoGuang.deluge`)} @DMG[20 ice] @DMG[10 bolt] @EFFECT[slow]`),
          ACTION.untrack(clockId("riteAoGuang"))
        ],
        { predicates: [PREDICATE.clock(clockId("riteAoGuang"), 6)], selector: "self" }
      ),
      emptied("riteAoGuang")
    ]
  },

  // 5. Chang'e (Ciclo da Lua de Jade — Relógio Binário Ímpar/Par)
  riteChangE: {
    icon: "fa-solid fa-moon",
    fields: [],
    clock: 1,
    rules: (v, env) => [
      ...parityClockRules("riteChangE"),
      rule(TRIGGER.round("odd"), [ACTION.status("aura")], { selector: "self" }),
      ...gains(TRIGGER.round("odd"), [["mp", "&ats(wlp)"]], { ...env, text: t(`${K}.riteChangE.waxing`) }),
      rule(TRIGGER.spellCost({ atLeast: 10 }), [ACTION.expense(-5)], { predicates: [isOddRound("riteChangE")], selector: "self" }),
      // Lua Minguante (Par): +&ats(wlp), ignora Resist., aplica slow + dreno PM
      strikes("&ats(wlp)", { damageTypes: ["light", "ice", "air"], predicates: [isEvenRound("riteChangE")] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["light", "ice", "air"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [isEvenRound("riteChangE")],
        selector: "initial"
      }),
      ...forTypes(["light", "ice", "air"], dt =>
        rule(
          TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }),
          [ACTION.damage("&ats(wlp)", "ice", ["mind-point-loss"]), ACTION.status("slow")],
          { predicates: [isEvenRound("riteChangE")], selector: "initial" }
        )
      ),
      rule(TRIGGER.rolling(["magic"]), [ACTION.bonus(1)], { predicates: [PREDICATE.effect("self", "aura")], selector: "self" })
    ]
  },

  // 6. Hou Yi (Os Nove Sóis Abatidos — Relógio Sentinela 8->10/10: +1 PF 1x/conflito!)
  riteHouYi: {
    icon: "fa-solid fa-bullseye",
    fields: [],
    clock: 10,
    rules: (v, env) => [
      rule(TRIGGER.resolved(ATTACKS), [tickCap("riteHouYi", 1, 8)], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      rule(TRIGGER.resolved(ATTACKS), [tickCap("riteHouYi", 1, 8)], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.check({ outcome: "critical" })],
        selector: "self"
      }),
      rule(TRIGGER.resolved(["accuracy"]), [ACTION.damage("$hr", "light")], {
        predicates: [PREDICATE.weapon({ weaponType: "ranged" }), PREDICATE.check({ outcome: "success", parity: "odd" })],
        selector: "initial"
      }),
      strikes(`min(8,${filled("riteHouYi")})`, { itemGroups: ["attack"], predicates: [PREDICATE.weapon({ weaponType: "ranged" })] }),
      rule(TRIGGER.rolling(["accuracy"]), [ACTION.bonus(2)], {
        predicates: [PREDICATE.weapon({ weaponType: "ranged" }), PREDICATE.clock(clockId("riteHouYi"), 4)],
        selector: "self"
      }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.weapon({ weaponType: "ranged" }), PREDICATE.clock(clockId("riteHouYi"), 4)],
        selector: "initial"
      }),
      // A Flecha do Nono Sol (==8, 1x/conflito -> gains antes de pular +2 para 10/10!)
      ...gains(TRIGGER.resolved(ATTACKS), [["fp", heroOnly(1)]], {
        ...env,
        text: t(`${K}.riteHouYi.ninthSun`),
        predicates: [PREDICATE.targeting("single"), PREDICATE.check({ outcome: "success" }), PREDICATE.clock(clockId("riteHouYi"), 8, "equals")]
      }),
      rule(
        TRIGGER.resolved(ATTACKS),
        [ACTION.damage("$hr + 6", "fire", ["ignore-resistances", "ignore-immunities"])],
        {
          predicates: [PREDICATE.targeting("single"), PREDICATE.check({ outcome: "success" }), PREDICATE.clock(clockId("riteHouYi"), 8, "equals")],
          selector: "initial"
        }
      ),
      rule(TRIGGER.resolved(ATTACKS), [tick("riteHouYi", 2)], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.check({ outcome: "success" }), PREDICATE.clock(clockId("riteHouYi"), 8, "equals")],
        selector: "self"
      }),
      emptied("riteHouYi")
    ]
  },

  // 7. Nüwa (Pedras de Cinco Cores — Economia PI + Poções brew(10), sem loop infinito de PI!)
  riteNuwa: {
    icon: "fa-solid fa-gem",
    fields: [],
    clock: 6,
    rules: (v, env) => [
      rule(TRIGGER.itemCost(2), [ACTION.expense(-1)], { selector: "self" }),
      rule(TRIGGER.consumable(["potion"], "any"), [ACTION.brew(10), tickCap("riteNuwa", 1, 6), ACTION.cleanse()], { selector: "self" }),
      rule(TRIGGER.spent({ resource: "ip" }), [tickCap("riteNuwa", 1, 6)], { selector: "self" }),
      ...gains(TRIGGER.spent({ resource: "ip" }), [["hp", `&ats(ins) + ${filled("riteNuwa")}`]], { ...env, text: t(`${K}.riteNuwa.clay`) }),
      ...forTypes(["poison", "dark"], dt =>
        rule(TRIGGER.struck({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("riteNuwa", 1, 6), ACTION.status("barrier")], {
          selector: "self"
        })
      ),
      ...gains(TRIGGER.combat("startOfTurn"), [["ip", heroOnly(1)]], {
        ...env,
        text: t(`${K}.riteNuwa.sky`),
        predicates: [PREDICATE.clock(clockId("riteNuwa"), 6)]
      }),
      rule(
        TRIGGER.combat("startOfTurn"),
        [ACTION.cleanse(), msg(env, `${t(`${K}.riteNuwa.mend`)} @GAIN[20 hp] @GAIN[10 mp]`), ACTION.untrack(clockId("riteNuwa"))],
        { predicates: [PREDICATE.clock(clockId("riteNuwa"), 6)], selector: "self" }
      ),
      emptied("riteNuwa")
    ]
  },

  // 8. Pangu (Ovo Cósmico 4 — Sustentação dentro do Ovo -> Golpe da Separação com sacrifício)
  ritePangu: {
    icon: "fa-solid fa-mountain",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      rule(TRIGGER.combat("startOfRound"), [tickCap("ritePangu", 1, 4)], { selector: "self" }),
      ...gains(TRIGGER.combat("startOfRound"), [["mp", "&ats(mig)"]], {
        ...env,
        text: t(`${K}.ritePangu.egg`),
        predicates: [PREDICATE.clock(clockId("ritePangu"), 3, "lessThanOrEqual")]
      }),
      rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [ACTION.extraDamage("-floor(&ats(mig)/2)")], {
        predicates: [PREDICATE.effect("self", "crisis")],
        selector: "self"
      }),
      // Golpe da Separação (4/4): sacrifício antes de zerar!
      ...gains(TRIGGER.resolved(["accuracy"]), [["hp", "-&ats(mig)"]], {
        ...env,
        text: t(`${K}.ritePangu.sacrifice`),
        predicates: [PREDICATE.weapon({ weaponType: "melee" }), PREDICATE.check({ outcome: "success" }), PREDICATE.clock(clockId("ritePangu"), 4)]
      }),
      rule(
        TRIGGER.resolved(["accuracy"]),
        [
          ACTION.damage("$hr + &ats(mig)", "earth", ["ignore-resistances", "ignore-immunities"]),
          ACTION.status("weak"),
          ACTION.status("slow"),
          msg(env, `${t(`${K}.ritePangu.split`)} @GAIN[15 mp] @GAIN[10 hp]`)
        ],
        {
          predicates: [PREDICATE.weapon({ weaponType: "melee" }), PREDICATE.check({ outcome: "success" }), PREDICATE.clock(clockId("ritePangu"), 4)],
          selector: "initial"
        }
      ),
      rule(TRIGGER.resolved(["accuracy"]), [ACTION.untrack(clockId("ritePangu"))], {
        predicates: [PREDICATE.weapon({ weaponType: "melee" }), PREDICATE.check({ outcome: "success" }), PREDICATE.clock(clockId("ritePangu"), 4)],
        selector: "self"
      }),
      emptied("ritePangu")
    ]
  },

  // 9. Guanyin (Orvalho dos Mil Braços — Cura por Laços + Crise + PF)
  riteGuanyin: {
    icon: "fa-solid fa-hand-holding-heart",
    fields: [],
    rules: (v, env) => [
      rule(TRIGGER.healRoll(), [ACTION.extraResource("$bc*2 + floor(&ats(wlp)/2)")], { selector: "self" }),
      rule(TRIGGER.spellCost({ atLeast: 10 }), [ACTION.expense("-$mbs*2")], { predicates: [PREDICATE.effect("self", "aura")], selector: "self" }),
      rule(TRIGGER.spellCost({ atLeast: 10 }), [ACTION.expense("-$mbs*2")], {
        predicates: [PREDICATE.effect("self", "guard"), PREDICATE.effect("self", "aura", "none")],
        selector: "self"
      }),
      rule(TRIGGER.combat("startOfTurn"), [ACTION.cleanse(), ACTION.status("aura")], {
        predicates: [PREDICATE.effect("self", "crisis")],
        selector: "self"
      }),
      rule(TRIGGER.spent({ resource: "fp" }), [ACTION.cleanse(), msg(env, `${t(`${K}.riteGuanyin.arms`)} @GAIN[20 hp]`)], { selector: "self" }),
      ...gains(
        TRIGGER.spent({ resource: "fp" }),
        [
          ["hp", "$bc*4"],
          ["mp", "$bc*2"]
        ],
        { ...env, text: t(`${K}.riteGuanyin.mercy`) }
      )
    ]
  },

  // 10. Bai Ze (Verdadeiro Nome — Estudo/AST + Clímax 3/3 sem $tsc)
  riteBaiZe: {
    icon: "fa-solid fa-book-open",
    fields: [],
    clock: 3,
    rules: (v, env) => [
      rule(TRIGGER.rolling(["open", "attribute"]), [ACTION.bonus(2)], { predicates: [PREDICATE.uses("ins")], selector: "self" }),
      rule(TRIGGER.resolved(["open", "attribute", "magic"]), [tickCap("riteBaiZe", 1, 3)], {
        predicates: [PREDICATE.check({ outcome: "success" })],
        selector: "self"
      }),
      ...gains(TRIGGER.resolved(["open", "attribute", "magic"]), [["mp", "floor(&ats(ins)/2)"]], {
        ...env,
        text: t(`${K}.riteBaiZe.lore`),
        predicates: [PREDICATE.check({ outcome: "success" })]
      }),
      strikes("&ats(ins)", { predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteBaiZe"), 3)] }),
      rule(
        TRIGGER.damageRoll({ itemGroups: ["attack", "spell"] }),
        [ACTION.traits("ignore-resistances", "ignore-immunities")],
        { predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteBaiZe"), 3)], selector: "initial" }
      ),
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.damage("$hr", "light")], {
        predicates: [
          PREDICATE.targeting("single"),
          PREDICATE.species("initial", ["monster", "demon", "undead"]),
          PREDICATE.clock(clockId("riteBaiZe"), 3)
        ],
        selector: "initial"
      }),
      rule(
        TRIGGER.striking({ itemGroups: ["attack", "spell"] }),
        [ACTION.status("dazed"), ACTION.status("weak")],
        { predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteBaiZe"), 3)], selector: "initial" }
      ),
      rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.untrack(clockId("riteBaiZe"))], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteBaiZe"), 3)],
        selector: "self"
      }),
      emptied("riteBaiZe")
    ]
  },

  // 11. Jiang Ziya (Pescar Sem Anzol — Lucro na Falha + Par/Ímpar)
  riteJiangZiya: {
    icon: "fa-solid fa-scroll",
    fields: [],
    rules: (v, env) => [
      rule(TRIGGER.resolved(ATTACKS), [ACTION.status("aura")], {
        predicates: [PREDICATE.check({ outcome: "failure", quantifier: "all" })],
        selector: "self"
      }),
      ...gains(TRIGGER.resolved(ATTACKS), [["mp", "&ats(ins)"]], {
        ...env,
        text: t(`${K}.riteJiangZiya.hookless`),
        predicates: [PREDICATE.check({ outcome: "failure", quantifier: "all" })]
      }),
      rule(TRIGGER.spellCost({ atLeast: 10 }), [ACTION.expense("-floor(&ats(ins)/2)")], {
        predicates: [PREDICATE.effect("self", "aura")],
        selector: "self"
      }),
      rule(TRIGGER.resolved(ATTACKS), [msg(env, `${t(`${K}.riteJiangZiya.decree`)} @EFFECT[guard] @GAIN[10 mp]`)], {
        predicates: [PREDICATE.check({ outcome: "success", parity: "even" })],
        selector: "self"
      }),
      ...gains(TRIGGER.resolved(ATTACKS), [["mp", "&ats(wlp)"]], {
        ...env,
        text: t(`${K}.riteJiangZiya.even`),
        predicates: [PREDICATE.check({ outcome: "success", parity: "even" })]
      }),
      rule(TRIGGER.resolved(ATTACKS), [ACTION.damage("$hr", "bolt", ["ignore-resistances"]), ACTION.status("shaken")], {
        predicates: [PREDICATE.check({ outcome: "success", parity: "odd" })],
        selector: "initial"
      }),
      rule(TRIGGER.resolved(ATTACKS), [ACTION.status("aura"), ACTION.status("barrier")], {
        predicates: [PREDICATE.check({ outcome: "critical" })],
        selector: "self"
      })
    ]
  },

  // 12. Yanluo (Juiz de Diyu — Relógio alimentado por Crises inimigas + Execução)
  riteYanluo: {
    icon: "fa-solid fa-gavel",
    fields: [],
    clock: 6,
    rules: () => [
      ...forTypes(["dark", "earth", "fire"], dt =>
        rule(TRIGGER.striking({ damageType: dt, itemGroups: ["attack", "spell"] }), [tickCap("riteYanluo", 1, 6)], { selector: "self" })
      ),
      rule(TRIGGER.spent({ resource: "hp", changeThreshold: 10 }), [tickCap("riteYanluo", 1, 6)], { selector: "self" }),
      rule(TRIGGER.anyStatus("crisis"), [tickCap("riteYanluo", 2, 6)], { predicates: [PREDICATE.enemy()], selector: "self" }),
      // Contra alvos em Crise: Trevas ganha +&pg*2, absorb-half, ignore-resistances
      strikes(`${filled("riteYanluo")}*2`, { damageTypes: ["dark"], predicates: [PREDICATE.effect("initial", "crisis")] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["dark"] }), [ACTION.traits("absorb-half", "ignore-resistances")], {
        predicates: [PREDICATE.effect("initial", "crisis")],
        selector: "initial"
      }),
      // Sentença 6/6: risca do Livro da Vida e da Morte
      rule(
        TRIGGER.resolved(ATTACKS),
        [
          ACTION.damage("$hr + &ats(wlp)", "dark", ["ignore-resistances", "ignore-immunities"]),
          ACTION.resource("mp", "-&ats(wlp)*2"),
          ACTION.status("shaken")
        ],
        {
          predicates: [PREDICATE.targeting("single"), PREDICATE.check({ outcome: "success" }), PREDICATE.clock(clockId("riteYanluo"), 6)],
          selector: "initial"
        }
      ),
      rule(TRIGGER.resolved(ATTACKS), [ACTION.untrack(clockId("riteYanluo"))], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.check({ outcome: "success" }), PREDICATE.clock(clockId("riteYanluo"), 6)],
        selector: "self"
      }),
      emptied("riteYanluo")
    ]
  },

  // 13. Erlang Shen (Terceiro Olho Quebra-Buffs + Cão Celestial em Críticos)
  riteErlangShen: {
    icon: "fa-solid fa-eye",
    fields: [],
    rules: () => [
      rule(TRIGGER.rolling(["accuracy"]), [ACTION.bonus(1)], { predicates: [PREDICATE.targeting("single")], selector: "self" }),
      // Quebra de Guarda/Barreira/Aura em alvo único (dano mutuamente exclusivo: nunca acumula 2x/3x!)
      strikes("floor((&ats(ins) + &ats(mig))/2)", { predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", "guard")] }),
      strikes("floor((&ats(ins) + &ats(mig))/2)", {
        predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", "barrier"), PREDICATE.effect("initial", "guard", "none")]
      }),
      strikes("floor((&ats(ins) + &ats(mig))/2)", {
        predicates: [
          PREDICATE.targeting("single"),
          PREDICATE.effect("initial", "aura"),
          PREDICATE.effect("initial", "guard", "none"),
          PREDICATE.effect("initial", "barrier", "none")
        ]
      }),
      ...["guard", "barrier", "aura"].flatMap(buff => [
        rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"] }), [ACTION.traits("ignore-resistances", "ignore-immunities")], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", buff)],
          selector: "initial"
        }),
        rule(TRIGGER.striking({ itemGroups: ["attack", "spell"] }), [ACTION.cleanse(buff)], {
          predicates: [PREDICATE.targeting("single"), PREDICATE.effect("initial", buff)],
          selector: "initial"
        })
      ]),
      // Cão Celestial em Crítico alvo único
      rule(TRIGGER.resolved(["accuracy"]), [ACTION.damage("$hr + floor(&ats(dex)/2)", "physical"), ACTION.status("slow"), ACTION.status("weak")], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.check({ outcome: "critical" })],
        selector: "initial"
      }),
      // Visão Antecipada em Guarda (-6 dano recebido)
      rule(TRIGGER.struck({ itemGroups: ["attack", "spell"] }), [ACTION.extraDamage(-6)], {
        predicates: [PREDICATE.effect("self", "guard")],
        selector: "self"
      })
    ]
  },

  // 14. Qilin (Alvorada da Era Dourada — Purificação + Prosperidade em Zenit)
  riteQilin: {
    icon: "fa-solid fa-horse",
    fields: [],
    clock: 4,
    rules: (v, env) => [
      rule(TRIGGER.healed({ eventRelation: "source" }), [tickCap("riteQilin", 1, 4), ACTION.cleanse("poisoned")], { selector: "self" }),
      rule(TRIGGER.status("guard"), [tickCap("riteQilin", 1, 4), ACTION.cleanse("poisoned")], { selector: "self" }),
      ...forTypes(["poison", "fire"], dt =>
        rule(TRIGGER.struck({ damageType: dt, itemGroups: ["attack", "spell"] }), [ACTION.extraDamage(`-(floor(&ats(wlp)/2) + ${filled("riteQilin")})`)], {
          selector: "self"
        })
      ),
      strikes(`${filled("riteQilin")}*2 + $bc`, { damageTypes: ["light", "fire", "poison"], predicates: [PREDICATE.targeting("single")] }),
      rule(TRIGGER.damageRoll({ itemGroups: ["attack", "spell"], damageTypes: ["light", "fire", "poison"] }), [ACTION.traits("ignore-resistances")], {
        predicates: [PREDICATE.targeting("single"), PREDICATE.clock(clockId("riteQilin"), 3)],
        selector: "initial"
      }),
      rule(
        TRIGGER.spent({ resource: "fp" }),
        [tickCap("riteQilin", 2, 4), ACTION.cleanse("poisoned"), msg(env, `${t(`${K}.riteQilin.grace`)} @GAIN[15 hp]`)],
        { selector: "self" }
      ),
      rule(
        TRIGGER.combat("startOfTurn"),
        [
          ACTION.status("aura"),
          ACTION.status("barrier"),
          msg(env, `${t(`${K}.riteQilin.dawn`)} @GAIN[15 hp] @GAIN[10 mp]`),
          ACTION.untrack(clockId("riteQilin"))
        ],
        { predicates: [PREDICATE.clock(clockId("riteQilin"), 4)], selector: "self" }
      ),
      ...gains(TRIGGER.combat("endOfCombat"), [["zenit", heroOnly("$cl*10")]], {
        ...env,
        text: t(`${K}.riteQilin.prosper`),
        predicates: [PREDICATE.clock(clockId("riteQilin"), 2)]
      }),
      emptied("riteQilin")
    ]
  }
};
