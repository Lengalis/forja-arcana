// 36 Duos Híbridos cobrindo todos os pares de dois elementos diferentes (C(9,2) = 36).
// Despertam quando dois núcleos híbridos de elementos primários diferentes estão ligados por um Elo (e não há Palavra de Núcleo ativa).
// Faixa de poder intermediária rebalanceada: acima de Duos comuns (+2/+3), estritamente abaixo de Palavras de Núcleo (3 elementos).

const stat = (id, scope, amount) => ({ id, scope, amount });
const pool = (resource, amount) => ({ id: "resource", resource, amount });
const gain = (resource, amount) => ({ id: "recover", resource, amount });
const lose = (resource, amount) => ({ id: "lose", resource, amount });
const affinity = (element, level) => ({ id: "affinity", element, level });
const immune = status => ({ id: "immunity", status });
const extra = amount => ({ id: "extra", amount });
const status = id => ({ id: "status", status: id });
const anywhere = id => ({ id, local: "any" });

export const DUO_HYBRIDS = Object.freeze({
  // 1. air + bolt
  ionCyclone: {
    pair: ["air", "bolt"],
    img: "compendium/classes/tinkerer/gadget/infusion/infusion-bolt.png",
    passives: [stat("defense", "init", 4), stat("accuracy", "accuracyCheck", 1), stat("damage", "bolt", 2)],
    when: anywhere("hit"),
    if: [{ id: "count", count: "multiple" }],
    then: [status("dazed")],
    who: "target"
  },
  // 2. air + dark
  wraithGale: {
    pair: ["air", "dark"],
    img: "compendium/classes/arcanist-rework/arcanum/banshee.png",
    passives: [stat("accuracy", "accuracyRanged", 1), affinity("dark", "rs")],
    when: anywhere("crit"),
    then: [extra(4), status("shaken")],
    who: "target"
  },
  // 3. air + earth
  siroccoWall: {
    pair: ["air", "earth"],
    img: "compendium/classes/floralist/magiseeds/desert-dahlia.png",
    passives: [stat("defense", "def", 1), stat("defense", "init", 3), immune("dazed")],
    when: { id: "combatStart" },
    then: [status("guard")]
  },
  // 4. air + fire
  pyroclast: {
    pair: ["air", "fire"],
    img: "compendium/classes/floralist/magiseeds/blazing-chrysanthemum.png",
    passives: [stat("damage", "fire", 3), stat("damage", "air", 2), stat("defense", "init", 4)],
    when: anywhere("crit"),
    then: [extra(5)],
    who: "target"
  },
  // 5. air + ice
  squallFrost: {
    pair: ["air", "ice"],
    img: "compendium/classes/floralist/magiseeds/arctic-narcissus.png",
    passives: [stat("defense", "mdef", 1), stat("accuracy", "opposedCheck", 3), affinity("ice", "rs")],
    when: anywhere("crit"),
    then: [status("slow"), extra(4)],
    who: "target"
  },
  // 6. air + light
  gildedBreeze: {
    pair: ["air", "light"],
    img: "compendium/classes/arcanist/arcanum/arcanum-of-the-sky.png",
    passives: [stat("defense", "init", 4), stat("defense", "mdef", 1), immune("slow")],
    when: { id: "combatStart" },
    then: [status("aura"), gain("mp", 5)]
  },
  // 7. air + physical
  tradewindEdge: {
    pair: ["air", "physical"],
    img: "compendium/classes/elementalist/spells/soaring_strike.png",
    passives: [stat("damage", "physical", 3), stat("damage", "air", 3), stat("accuracy", "openCheck", 2)],
    when: anywhere("hit"),
    if: [{ id: "parity", parity: "even" }],
    then: [gain("mp", 5)],
    who: "self"
  },
  // 8. air + poison
  sporeGale: {
    pair: ["air", "poison"],
    img: "compendium/classes/floralist/magiseeds/prancing-dandelion.png",
    passives: [stat("damage", "poison", 4), immune("poisoned")],
    when: anywhere("cause"),
    if: [{ id: "element", element: "poison" }],
    then: [status("slow"), lose("mp", 5)],
    who: "target"
  },
  // 9. bolt + dark
  voidSpark: {
    pair: ["bolt", "dark"],
    img: "compendium/classes/entropist/spells/drain_spirit.png",
    passives: [stat("damage", "bolt", 3), stat("damage", "dark", 3)],
    when: anywhere("cause"),
    if: [{ id: "weakness" }],
    then: [extra(5), lose("mp", 8)],
    who: "target"
  },
  // 10. bolt + earth
  ferricPulse: {
    pair: ["bolt", "earth"],
    img: "compendium/classes/tinkerer/gadget/magicannon/magicannon-bolt.png",
    passives: [{ id: "pierce", what: "resistances", local: "any" }, stat("defense", "def", 1), stat("guard", "physical", 3)],
    when: { id: "hurt" },
    if: [{ id: "self", state: "crisis" }],
    then: [{ id: "retaliate", amount: 6, element: "bolt" }],
    who: "source"
  },
  // 11. bolt + fire
  arcFurnace: {
    pair: ["bolt", "fire"],
    img: "compendium/rare-equipment/accessories/orb-elemental-lightning.png",
    passives: [stat("damage", "bolt", 3), stat("damage", "fire", 3), { id: "critical", amount: 5 }],
    when: anywhere("crit"),
    then: [extra(5)],
    who: "target"
  },
  // 12. bolt + ice
  cryoCoil: {
    pair: ["bolt", "ice"],
    img: "compendium/rare-equipment/accessories/ring-yellow-blue.png",
    passives: [stat("damage", "bolt", 4), stat("damage", "ice", 4), affinity("bolt", "rs")],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "slow" }],
    then: [extra(5)],
    who: "target"
  },
  // 13. bolt + light
  prismaticArc: {
    pair: ["bolt", "light"],
    img: "compendium/rare-equipment/accessories/amulet-goldring-prismatic.png",
    passives: [stat("accuracy", "magicCheck", 1), pool("mp", 15), { id: "thrift", amount: 3 }],
    when: { id: "spell" },
    if: [{ id: "count", count: "single" }],
    then: [gain("mp", 4)],
    who: "self"
  },
  // 14. bolt + physical
  railStrike: {
    pair: ["bolt", "physical"],
    img: "compendium/classes/tinkerer/gadget/magitech-armament/magitech-armament-bolt.png",
    passives: [stat("accuracy", "accuracyMelee", 1), stat("damage", "physical", 3)],
    when: anywhere("crit"),
    then: [extra(6), status("dazed")],
    who: "target"
  },
  // 15. bolt + poison
  synapticVenom: {
    pair: ["bolt", "poison"],
    img: "compendium/classes/mutant/therioforms/electrophora.png",
    passives: [immune("dazed"), stat("damage", "poison", 3)],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "dazed" }],
    then: [extra(5), status("poisoned")],
    who: "target"
  },
  // 16. dark + earth
  basaltShroud: {
    pair: ["dark", "earth"],
    img: "compendium/rare-equipment/accessories/crystal-black.png",
    passives: [affinity("dark", "rs"), stat("guard", "physical", 3), pool("hp", 10)],
    when: { id: "hurt" },
    then: [lose("mp", 6)],
    who: "source"
  },
  // 17. dark + fire
  cinderOath: {
    pair: ["dark", "fire"],
    img: "compendium/rare-equipment/accessories/ring-red-black.png",
    passives: [stat("damage", "fire", 3), stat("damage", "dark", 3), affinity("dark", "rs")],
    when: anywhere("cause"),
    if: [{ id: "self", state: "crisis" }],
    then: [extra(5)],
    who: "target"
  },
  // 18. dark + ice
  hollowRime: {
    pair: ["dark", "ice"],
    img: "compendium/rare-equipment/accessories/crystal-purple.png",
    passives: [stat("damage", "ice", 3), stat("damage", "dark", 3), affinity("ice", "rs")],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "slow" }],
    then: [lose("mp", 10), extra(3)],
    who: "target"
  },
  // 19. dark + light
  twilightSeal: {
    pair: ["dark", "light"],
    img: "compendium/classes/floralist/magiseeds/lunar-magnolia.png",
    passives: [pool("hp", 10), pool("mp", 10), immune("shaken")],
    when: anywhere("crit"),
    then: [gain("hp", 12), gain("mp", 12)],
    who: "self"
  },
  // 20. dark + physical
  umbralFang: {
    pair: ["dark", "physical"],
    img: "compendium/classes/darkblade/darkblade_shadow_strike.png",
    passives: [stat("damage", "physical", 3), stat("damage", "dark", 3)],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "crisis" }],
    then: [gain("hp", 8)],
    who: "self"
  },
  // 21. dark + poison
  blightBrand: {
    pair: ["dark", "poison"],
    img: "compendium/classes/floralist/magiseeds/grave-asphodel.png",
    passives: [stat("damage", "dark", 3), stat("damage", "poison", 3), immune("poisoned")],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "crisis" }],
    then: [extra(5), status("weak")],
    who: "target"
  },
  // 22. earth + fire
  magmaMantle: {
    pair: ["earth", "fire"],
    img: "compendium/rare-equipment/accessories/crystal-orange.png",
    passives: [pool("hp", 15), affinity("fire", "rs")],
    when: { id: "hurt" },
    then: [{ id: "retaliate", amount: 6, element: "fire" }],
    who: "source"
  },
  // 23. earth + ice
  glacierBulwark: {
    pair: ["earth", "ice"],
    img: "compendium/classes/guardian/guardian_fortress.png",
    passives: [stat("defense", "def", 1), stat("guard", "all", 3), immune("slow")],
    when: { id: "turnEnd" },
    if: [{ id: "self", state: "crisis" }],
    then: [gain("hp", 6)]
  },
  // 24. earth + light
  citadelVow: {
    pair: ["earth", "light"],
    img: "compendium/classes/floralist/magiseeds/golden-ginkgo.png",
    passives: [immune("shaken"), immune("dazed"), { id: "recovery", amount: 5, resource: "hp", side: "outgoing" }, affinity("earth", "rs")],
    when: { id: "combatStart" },
    then: [status("barrier")]
  },
  // 25. earth + physical
  ironheartForge: {
    pair: ["earth", "physical"],
    img: "compendium/classes/weaponmaster/weaponmaster_bone_crusher.png",
    passives: [stat("defense", "def", 1), stat("guard", "physical", 4), immune("weak"), { id: "titanSlayer", amount: 4, local: "any" }]
  },
  // 26. earth + poison
  mireThorn: {
    pair: ["earth", "poison"],
    img: "compendium/classes/floralist/magiseeds/hookleaf-nightshade.png",
    passives: [pool("hp", 10), affinity("poison", "rs")],
    when: anywhere("crit"),
    then: [extra(5), status("poisoned")],
    who: "target"
  },
  // 27. fire + ice
  brittleFlare: {
    pair: ["fire", "ice"],
    img: "compendium/rare-equipment/accessories/ring-orange-silver.png",
    passives: [stat("damage", "fire", 3), stat("damage", "ice", 3)],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "slow" }],
    then: [extra(6)],
    who: "target"
  },
  // 28. fire + light
  dawnPyre: {
    pair: ["fire", "light"],
    img: "compendium/rare-equipment/accessories/orb-elemental-radiance.png",
    passives: [affinity("light", "rs"), stat("damage", "fire", 3)],
    when: { id: "crisis" },
    then: [gain("hp", 20), status("aura")]
  },
  // 29. fire + physical
  slagBreaker: {
    pair: ["fire", "physical"],
    img: "compendium/classes/tinkerer/gadget/magitech-armament/magitech-armament-fire.png",
    passives: [stat("damage", "melee", 3), stat("damage", "fire", 3), { id: "pierce", what: "resistances", local: "any" }],
    when: { id: "hurt" },
    then: [{ id: "retaliate", amount: 5, element: "fire" }],
    who: "source"
  },
  // 30. fire + poison
  alchemicalAsh: {
    pair: ["fire", "poison"],
    img: "compendium/classes/tinkerer/gadget/alchemy.png",
    passives: [immune("poisoned"), { id: "potionBoost", amount: 5, brew: "potionDmg" }],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "poisoned" }],
    then: [extra(6)],
    who: "target"
  },
  // 31. ice + light
  mirrorFrost: {
    pair: ["ice", "light"],
    img: "compendium/rare-equipment/accessories/crystal-whitecool.png",
    passives: [stat("defense", "mdef", 1), affinity("light", "rs"), { id: "spellHeal", amount: 5 }],
    when: { id: "combatStart" },
    then: [status("barrier")]
  },
  // 32. ice + physical
  hailsteelEdge: {
    pair: ["ice", "physical"],
    img: "compendium/classes/tinkerer/gadget/magitech-armament/magitech-armament-ice.png",
    passives: [stat("defense", "def", 1), stat("damage", "physical", 3), stat("damage", "ice", 2)],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "slow" }],
    then: [extra(5)],
    who: "target"
  },
  // 33. ice + poison
  numbingVenom: {
    pair: ["ice", "poison"],
    img: "compendium/classes/mutant/therioforms/toxicophora.png",
    passives: [immune("slow"), stat("damage", "ice", 3), stat("damage", "poison", 3)],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "weak" }],
    then: [extra(5)],
    who: "target"
  },
  // 34. light + physical
  sanctumBlade: {
    pair: ["light", "physical"],
    img: "compendium/classes/tinkerer/gadget/magitech-armament/magitech-armament-light.png",
    passives: [stat("damage", "demon", 5), stat("damage", "undead", 5), immune("shaken"), stat("accuracy", "accuracyMelee", 1)],
    when: anywhere("cause"),
    if: [{ id: "rank", rank: "boss" }],
    then: [extra(4)],
    who: "target"
  },
  // 35. light + poison
  elixirBloom: {
    pair: ["light", "poison"],
    img: "compendium/classes/floralist/magiseeds/remedy-lily.png",
    passives: [
      { id: "recovery", amount: 6, resource: "hp", side: "outgoing" },
      { id: "potionBoost", amount: 6, brew: "potionHp" },
      affinity("poison", "rs")
    ],
    when: { id: "afflicted", status: "poisoned" },
    then: [{ id: "cleanse" }, gain("hp", 10)]
  },
  // 36. physical + poison
  serratedFang: {
    pair: ["physical", "poison"],
    img: "compendium/classes/floralist/magiseeds/serrated-rose.png",
    passives: [stat("damage", "physical", 3), stat("damage", "poison", 3), { id: "critical", amount: 5 }],
    when: anywhere("cause"),
    if: [{ id: "foe", state: "poisoned" }],
    then: [extra(5)],
    who: "target"
  }
});
