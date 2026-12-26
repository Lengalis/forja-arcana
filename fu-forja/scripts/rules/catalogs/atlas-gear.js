// Equipamentos Raros e Módulos de Arma oficiais dos três Atlas:
// Alta Fantasia (pp. 78–81), Fantasia Natural (pp. 84–87) e Fantasia Tecnológica (pp. 82–87).

const W = (book, id, pt, en, cat, cost, martial, attrs, acc, dmg, dmgType, hands, range, img, qPt, qEn, fx = [], extra = {}) => ({
  id,
  book,
  kind: "weapon",
  category: cat,
  pt,
  en,
  cost,
  martial,
  attrs,
  acc,
  dmg,
  dmgType,
  hands,
  range,
  img,
  qPt,
  qEn,
  fx,
  ...extra
});

const ARM = (book, id, pt, en, cost, martial, defAttr, defVal, mdefVal, init, img, qPt, qEn, fx = []) => ({
  id,
  book,
  kind: "armor",
  pt,
  en,
  cost,
  martial,
  defAttr,
  defVal,
  mdefVal,
  init,
  img,
  qPt,
  qEn,
  fx
});

const SHD = (book, id, pt, en, cost, martial, def, mdef, init, img, qPt, qEn, fx = []) => ({
  id,
  book,
  kind: "shield",
  pt,
  en,
  cost,
  martial,
  def,
  mdef,
  init,
  img,
  qPt,
  qEn,
  fx
});

const ACC = (book, id, pt, en, cost, img, qPt, qEn, fx = []) => ({
  id,
  book,
  kind: "accessory",
  pt,
  en,
  cost,
  img,
  qPt,
  qEn,
  fx
});

const MOD = (id, pt, en, cat, cost, attrs, acc, dmg, dmgType, modType, complex, img, qPt, qEn, fx = [], extra = {}) => ({
  id,
  book: "techno",
  kind: "weaponModule",
  category: cat,
  pt,
  en,
  cost,
  attrs,
  acc,
  dmg,
  dmgType,
  modType,
  complex,
  img,
  qPt,
  qEn,
  fx,
  ...extra
});

const _1H = "one-handed";
const _2H = "two-handed";
const M = "melee";
const R = "ranged";

export const ATLAS_GEAR = Object.freeze([
  // =========================================================================
  // ALTA FANTASIA — ARMAS RARAS (pp. 78–79)
  // =========================================================================
  W(
    "high",
    "hf-bringer-of-justice",
    "Portador da Justiça",
    "Bringer of Justice",
    "brawling",
    600,
    false,
    ["dex", "mig"],
    1,
    6,
    "physical",
    _1H,
    M,
    "compendium/rare-equipment/accessories/glove-red.png",
    "Quando você usa o poder Provocar contra uma criatura cujos PV atuais sejam maiores que os seus, o poder tem sucesso automático (sem teste).",
    "When you use the Provoke Skill against a creature whose current Hit Points are higher than yours, the Skill is automatically successful (no Check required).",
    [
      {
        promptOn: [
          "skill:provoke",
          "Portador da Justiça: se os PV atuais do alvo forem maiores que os seus, Provocar tem sucesso automático!",
          "Bringer of Justice: if the target's current HP is higher than yours, Provoke succeeds automatically!"
        ]
      }
    ]
  ),
  W(
    "high",
    "hf-chimera-tail",
    "Cauda de Quimera",
    "Chimera Tail",
    "flail",
    900,
    true,
    ["dex", "dex"],
    0,
    12,
    "physical",
    _2H,
    M,
    "compendium/rare-equipment/weapons/flail-triple-green.png",
    "Ataques com esta arma causam +1 de dano extra para cada Espécie de criatura diferente entre as quais você aprendeu seus feitiços de Quimerista conhecidos.",
    "Attacks with this weapon deal 1 extra damage for every different creature Species among those you learned your known Chimerist spells from.",
    [
      {
        promptOn: [
          "hitLocal",
          "Cauda de Quimera: some +1 de dano extra por Espécie distinta de seus feitiços de Quimerista conhecidos.",
          "Chimera Tail: add +1 extra damage per distinct Species among your known Chimerist spells."
        ]
      }
    ]
  ),
  W(
    "high",
    "hf-major-arcana",
    "Arcano Maior",
    "Major Arcana",
    "thrown",
    900,
    false,
    ["dex", "ins"],
    0,
    4,
    "physical",
    _1H,
    R,
    "compendium/classes/ace-card/ace_cards.png",
    "Enquanto você estiver fundido com um Arcano, seus testes de Precisão com esta arma geram sucesso crítico sempre que ambos os dados mostrarem o mesmo número (exceto falha crítica).",
    "While you are merged with an Arcanum, your Accuracy Checks with this weapon trigger a critical success if both dice show the same number (and it is not a fumble).",
    [{ critFrom: 2 }]
  ),
  W(
    "high",
    "hf-midas",
    "Midas",
    "Midas",
    "dagger",
    900,
    false,
    ["dex", "ins"],
    1,
    4,
    "dark",
    _1H,
    M,
    "compendium/rare-equipment/weapons/dagger-black.png",
    "Quando você usa Roubar Alma com sucesso contra uma criatura elite ou campeã, o valor do tesouro da alma aumenta em 100 zênites.",
    "When you use the Soul Steal Skill successfully against an elite or champion rank creature, the value of their soul treasure increases by 100 zenit.",
    [
      {
        promptOn: [
          "skill:soul-steal",
          "Midas: contra elite ou campeão, o tesouro da alma vale +100 zênites!",
          "Midas: against an elite or champion creature, their soul treasure increases by +100 zenit!"
        ]
      }
    ]
  ),
  W(
    "high",
    "hf-achilles",
    "Aquiles",
    "Achilles",
    "spear",
    1000,
    true,
    ["dex", "mig"],
    0,
    12,
    "physical",
    _1H,
    M,
    "compendium/rare-equipment/weapons/spear-bluelight.png",
    "Enquanto seus PV atuais forem iguais ou maiores que seus PV máximos, você é imune a todas as condições.",
    "As long as your current Hit Points are equal to or greater than your maximum Hit Points, you are immune to all status effects.",
    [{ immune: "all", crisis: "inactive" }]
  ),
  W(
    "high",
    "hf-bestiarium",
    "Bestiarium",
    "Bestiarium",
    "arcane",
    1200,
    false,
    ["ins", "ins"],
    0,
    6,
    "light",
    _2H,
    M,
    "compendium/rare-equipment/weapons/spellbook-ornamental-black.png",
    "Você recebe +2 em testes de Magia contra a Def.M de criaturas das quais conhece dois ou mais Traços, e +2 em testes opostos contra elas.",
    "You gain a +2 bonus to Magic Checks targeting the Magic Defense of creatures of which you know two or more Traits, and +2 to Opposed Checks against them.",
    [
      {
        promptOn: [
          "spell",
          "Bestiarium: se você conhece 2+ Traços do alvo, aplique +2 no teste de Magia ou teste oposto!",
          "Bestiarium: if you know 2+ Traits of the target, apply +2 to your Magic or Opposed Check!"
        ]
      }
    ]
  ),
  W(
    "high",
    "hf-chiaroscuro",
    "Chiaroscuro",
    "Chiaroscuro",
    "arcane",
    1200,
    true,
    ["ins", "wlp"],
    0,
    10,
    "physical",
    _2H,
    M,
    "compendium/classes/symbolist/symbolist_magic_symbols.png",
    "Quando você aplica um símbolo a uma ou mais criaturas, escolha: cada uma recupera 5 PV ou cada uma perde 5 PV.",
    "When you apply a symbol to one or more creatures, choose one: each recovers 5 Hit Points, or each loses 5 Hit Points.",
    [
      {
        promptOn: [
          "skill:symbolism",
          "Chiaroscuro: cada criatura que recebeu o símbolo recupera @GAIN[5 hp] ou perde @LOSS[5 hp].",
          "Chiaroscuro: each creature bearing the symbol recovers @GAIN[5 hp] or loses @LOSS[5 hp]."
        ]
      }
    ]
  ),
  W(
    "high",
    "hf-floating-edge",
    "Lâmina Flutuante",
    "Floating Edge",
    "sword",
    1200,
    true,
    ["dex", "ins"],
    1,
    10,
    "air",
    _2H,
    M,
    "compendium/rare-equipment/weapons/sword-swipe.png",
    "Dano causado por feitiços que você lança com custo total de PM igual ou menor que 20 ignora Imunidades e Resistências.",
    "Damage dealt by spells you cast with a total MP cost equal to or lower than 20 ignores Immunities and Resistances.",
    [{ pierce: [["ignore-resistances", "ignore-immunities"], { local: false, itemGroups: ["spell"] }] }]
  ),
  W(
    "high",
    "hf-grim-waltz",
    "Valsa Sombria",
    "Grim Waltz",
    "spear",
    1200,
    true,
    ["dex", "mig"],
    0,
    12,
    "physical",
    _2H,
    M,
    "compendium/rare-equipment/weapons/spear-green.png",
    "Após reduzir os PV de uma criatura a 0 com esta arma, você pode executar uma dança com duração “Instantânea” (custo mínimo 10 PM).",
    "After you reduce a creature's Hit Points to 0 with this weapon, you may perform a dance with a duration of “Instantaneous” (minimum cost 10 MP).",
    [
      {
        promptOn: [
          "hitLocal",
          "Valsa Sombria: se reduziu a criatura a 0 PV, você pode executar uma dança Instantânea (mínimo 10 PM).",
          "Grim Waltz: if you reduced the creature to 0 HP, you may perform an Instantaneous dance (minimum 10 MP)."
        ]
      }
    ]
  ),
  W(
    "high",
    "hf-heavy-metal",
    "Heavy Metal",
    "Heavy Metal",
    "heavy",
    1200,
    true,
    ["mig", "mig"],
    0,
    14,
    "bolt",
    _2H,
    M,
    "compendium/rare-equipment/weapons/hammer-black.png",
    "Quando você ataca com esta arma usando Vibrato, todo o dano causado passa a ser do tipo da chave do último verso cantado.",
    "When you attack with this weapon using Vibrato, all damage dealt becomes of the same type as the key type of the last verse you sang.",
    [
      {
        promptOn: [
          "feature:verse",
          "Heavy Metal: ao atacar com Vibrato, o dano desta arma muda para o elemento da chave do seu último verso.",
          "Heavy Metal: when attacking with Vibrato, this weapon's damage becomes the key type of your last verse."
        ]
      }
    ]
  ),
  W(
    "high",
    "hf-tametomo",
    "Tametomo",
    "Tametomo",
    "bow",
    1500,
    true,
    ["dex", "dex"],
    0,
    12,
    "ice",
    _2H,
    R,
    "compendium/rare-equipment/weapons/bow-yellow.png",
    "Ataques com esta arma causam 5 de dano extra contra criaturas sofrendo lento e/ou abalado.",
    "Attacks with this weapon deal 5 extra damage against creatures suffering from slow and/or shaken.",
    [{ vsEffectDmg: ["slow", 5, true] }, { vsEffectDmg: ["shaken", 5, true, [{ effect: ["initial", "slow", "none"] }]] }]
  ),
  W(
    "high",
    "hf-immernacht",
    "Immernacht",
    "Immernacht",
    "bow",
    1800,
    false,
    ["dex", "dex"],
    0,
    8,
    "dark",
    _2H,
    R,
    "compendium/weapons/shortbow.png",
    "Quando uma criatura inclui você entre os alvos de um feitiço ofensivo e você está em Crise, ela deve gastar PV em vez de PM para lançar o feitiço.",
    "When a creature includes you among the targets of an offensive spell while you are in Crisis, it must spend Hit Points instead of Mind Points to cast the spell.",
    [
      {
        promptOn: [
          "struckSpell",
          "Immernacht (em Crise): o conjurador deve gastar PV em vez de PM para lançar este feitiço ofensivo!",
          "Immernacht (in Crisis): the caster must spend HP instead of MP to cast this offensive spell!"
        ],
        crisis: "active"
      }
    ]
  ),
  W(
    "high",
    "hf-ultimatum",
    "Ultimato",
    "Ultimatum",
    "firearm",
    1800,
    true,
    ["dex", "ins"],
    1,
    12,
    "earth",
    _1H,
    R,
    "compendium/rare-equipment/weapons/pistol-eagle.png",
    "Quando uma criatura inclui você entre os alvos de um ataque ou feitiço ofensivo, ela deve gastar 5 PM primeiro ou não pode escolher você como alvo.",
    "When a creature includes you among the targets of an attack or offensive spell, they must first spend 5 Mind Points or cannot target you.",
    [
      {
        promptOn: [
          "struckAny",
          "Ultimato: quem escolher você como alvo de ataque ou feitiço ofensivo precisa gastar 5 PM primeiro: @LOSS[5 mp]",
          "Ultimatum: any creature targeting you with an attack or offensive spell must first spend 5 MP: @LOSS[5 mp]"
        ]
      }
    ]
  ),
  W(
    "high",
    "hf-revenger",
    "Vingador",
    "Revenger",
    "heavy",
    2000,
    true,
    ["mig", "mig"],
    0,
    14,
    "fire",
    _1H,
    M,
    "compendium/rare-equipment/weapons/hammer-black.png",
    "Quando uma criatura inflige uma condição em você, ela também sofre a mesma condição (exceto se você for imune ou já estivesse sofrendo dela).",
    "When a creature inflicts a status effect on you, that creature also suffers the same status effect (unless you are immune or already suffered from it).",
    [
      {
        promptOn: [
          "afflictedAny",
          "Vingador: a criatura que infligiu esta condição em você sofre a mesma condição!",
          "Revenger: the creature that inflicted this status effect on you also suffers it!"
        ]
      }
    ]
  ),

  // =========================================================================
  // ALTA FANTASIA — ARMADURAS, ESCUDOS E ACESSÓRIOS (pp. 80–81)
  // =========================================================================
  ARM(
    "high",
    "hf-dancing-dress",
    "Vestido Dançante",
    "Dancing Dress",
    1000,
    false,
    "dex",
    0,
    2,
    -1,
    "compendium/rare-equipment/armor/robe-red.png",
    "Quando você executa uma dança com duração “Até o início do seu próximo turno”, pode se curar de uma condição à sua escolha.",
    "When you perform a dance with duration “Until the start of your next turn”, you may recover from a single status effect of your choice.",
    [
      {
        promptOn: [
          "feature:dance",
          "Vestido Dançante: se a dança durar até o início do seu próximo turno, cure 1 condição à escolha.",
          "Dancing Dress: if the dance lasts until the start of your next turn, recover from 1 status effect of your choice."
        ]
      }
    ]
  ),
  ARM(
    "high",
    "hf-elemental-robe",
    "Manto Elemental",
    "Elemental Robe",
    1800,
    false,
    "dex",
    1,
    2,
    -2,
    "compendium/rare-equipment/armor/armor-arcane.png",
    "Enquanto estiver em Crise, feitiços que você lança causando dano de ar, fogo, raio, gelo ou terra causam 5 de dano extra.",
    "While you are in Crisis, spells you cast that deal air, fire, bolt, ice, or earth damage deal 5 extra damage.",
    [{ spellDmg: [["air", "fire", "bolt", "ice", "earth"], 5], crisis: "active" }]
  ),
  ARM(
    "high",
    "hf-orichalcum",
    "Oricalco",
    "Orichalcum",
    2500,
    true,
    "",
    12,
    0,
    -4,
    "compendium/rare-equipment/armor/armor-frontplate-bronze.png",
    "Enquanto tiver esta armadura equipada, aumente seu máximo de PV em 10. Esta armadura não pode ser destruída.",
    "As long as you have this armor equipped, increase your maximum HP by 10. This armor cannot be destroyed.",
    [{ maxHp: 10 }]
  ),
  SHD(
    "high",
    "hf-bag-shield",
    "Escudo-Mochila",
    "Bag Shield",
    1000,
    false,
    2,
    0,
    0,
    "compendium/rare-equipment/shields/shield-knight-bronze.png",
    "Quando um poder faz você recuperar Pontos de Inventário, você recupera 1 PI adicional.",
    "When a Skill lets you regain Inventory Points, you regain 1 additional Inventory Point.",
    [{ incoming: ["ip", 1] }]
  ),
  SHD(
    "high",
    "hf-drumshield",
    "Escudo-Tambor",
    "Drumshield",
    1700,
    false,
    2,
    0,
    0,
    "compendium/rare-equipment/shields/shield-knight-gold.png",
    "Se você possui o poder Ressonância, considere seu Nível de Habilidade aumentado em 2 (máximo NH 5).",
    "If you have the Resonance Skill, consider your Skill Level in it increased by 2 (up to a maximum of SL 5).",
    []
  ),
  SHD(
    "high",
    "hf-argus",
    "Argus",
    "Argus",
    2000,
    true,
    2,
    2,
    0,
    "compendium/rare-equipment/shields/shield-knight-bluelight.png",
    "Quando você usa Castelo do Rei ou Decreto do Bispo, pode excluir uma criatura que consiga ver de seus efeitos.",
    "When you use the King's Castle or Bishop's Edict Skills, you may exclude one creature you can see from their effects.",
    []
  ),
  SHD(
    "high",
    "hf-shield-of-blades",
    "Escudo de Lâminas",
    "Shield of Blades",
    2000,
    true,
    2,
    2,
    0,
    "compendium/rare-equipment/shields/shield-spiked.png",
    "Quando você ataca com uma arma das categorias pesada, lança ou espada e o ataque tem multi, esse ataque causa 5 de dano extra.",
    "When you attack with a heavy, spear, or sword weapon, if the attack has the multi property, that attack deals 5 extra damage.",
    [{ weaponMultiDmg: [["heavy", "spear", "sword"], 5] }]
  ),
  SHD(
    "high",
    "hf-parry-shield",
    "Escudo Aparador",
    "Parry Shield",
    2500,
    true,
    2,
    2,
    0,
    "compendium/rare-equipment/shields/shield-reinforced.png",
    "Se você possui o poder Contra-ataque, ele também ativa quando o resultado do teste de Precisão do inimigo for ímpar.",
    "If you have the Counterattack Skill, it also triggers when the result of an enemy's Accuracy Check is an odd number.",
    []
  ),
  ACC(
    "high",
    "hf-ring-of-denial",
    "Anel da Negação",
    "Ring of Denial",
    600,
    "compendium/rare-equipment/accessories/ring-blue-white.png",
    "Quando você lança o feitiço Dissipar, seu custo de PM vira “10 × A” e seu alvo vira “Até três criaturas”.",
    "When you cast the Dispel spell, its MP cost becomes “10 × T” and its target becomes “Up to three creatures”.",
    []
  ),
  ACC(
    "high",
    "hf-ring-of-the-occultist",
    "Anel do Ocultista",
    "Ring of the Occultist",
    600,
    "compendium/rare-equipment/accessories/ring-red-black.png",
    "Feitiços com alvo “Até três criaturas” passam a ter alvo “Até quatro criaturas” (gastando PM normalmente pelo quarto alvo).",
    "Spells you cast with a target of “Up to three creatures” instead have a target of “Up to four creatures”.",
    []
  ),
  ACC(
    "high",
    "hf-ivory-ring",
    "Anel de Marfim",
    "Ivory Ring",
    700,
    "compendium/rare-equipment/accessories/ring-orange-silver.png",
    "Quando seu Companheiro Fiel perde PV, você pode escolher perder uma quantidade igual de PV no lugar dele.",
    "When your Faithful Companion loses Hit Points, you may choose to lose an equal amount of Hit Points in their stead.",
    []
  ),
  ACC(
    "high",
    "hf-magic-palette",
    "Paleta Mágica",
    "Magic Palette",
    700,
    "compendium/rare-equipment/accessories/rainbow-petal.png",
    "Quando você causa dano a uma criatura portando um de seus símbolos, esse dano ignora Resistências.",
    "When you deal damage to a creature bearing one of your symbols, that damage ignores Resistances.",
    [
      {
        promptOn: [
          "hitAny",
          "Paleta Mágica: se o alvo porta um de seus símbolos, o dano ignora Resistências!",
          "Magic Palette: if the target bears one of your symbols, the damage ignores Resistances!"
        ]
      }
    ]
  ),
  ACC(
    "high",
    "hf-tacticians-diadem",
    "Diadema do Estrategista",
    "Tactician's Diadem",
    800,
    "compendium/rare-equipment/accessories/medallion-gold.png",
    "Quando um aliado age imediatamente após seu turno na mesma rodada de conflito, ele recupera 5 PM no início daquele turno.",
    "When an ally takes their turn immediately after yours in the same round of conflict, that ally recovers 5 Mind Points at the start of that turn.",
    [
      {
        promptOn: [
          "turnEnd",
          "Diadema do Estrategista: se um aliado agir imediatamente após você nesta rodada, ele recupera @GAIN[5 mp].",
          "Tactician's Diadem: if an ally acts immediately after you this round, they recover @GAIN[5 mp]."
        ]
      }
    ]
  ),
  ACC(
    "high",
    "hf-alchemists-bag",
    "Bolsa do Alquimista",
    "Alchemist's Bag",
    1000,
    "compendium/rare-equipment/accessories/bag-brown-gold.png",
    "Quando você cria uma poção com Bugigangas (Alquimia), pode rolar um d20 adicional.",
    "When you create a potion with the Gadgets (Alchemy) Skill, you may roll an additional d20.",
    []
  ),
  ACC(
    "high",
    "hf-sorcerers-pendant",
    "Pingente do Feiticeiro",
    "Sorcerer's Pendant",
    1200,
    "compendium/rare-equipment/accessories/amulet-goldring-purple.png",
    "Se você possui Golpe Baixo, seu dano extra também se aplica a feitiços ofensivos de alvo único contra criaturas sofrendo ao menos uma condição.",
    "If you have the Cheap Shot Skill, its extra damage also applies to single-target offensive spells against creatures suffering at least one status effect.",
    [
      {
        promptOn: [
          "spell",
          "Pingente do Feiticeiro: em feitiço ofensivo de alvo único contra criatura com condição, some o dano extra de Golpe Baixo!",
          "Sorcerer's Pendant: on a single-target offensive spell against a statused creature, add Cheap Shot extra damage!"
        ]
      }
    ]
  ),
  ACC(
    "high",
    "hf-dancing-ribbon",
    "Fita Dançante",
    "Dancing Ribbon",
    2000,
    "compendium/rare-equipment/accessories/cloak-red.png",
    "Enquanto estiver equipado com este acessório, seu dado de Destreza aumenta em um passo (até no máximo d12).",
    "While equipped with this accessory, your Dexterity is increased by one die size (up to a maximum of d12).",
    [{ attrUp: "dex" }]
  ),

  // =========================================================================
  // FANTASIA NATURAL — ARMAS RARAS (pp. 84–85)
  // =========================================================================
  W(
    "natural",
    "nf-ladle",
    "Concha",
    "Ladle",
    "thrown",
    500,
    false,
    ["dex", "ins"],
    0,
    8,
    "physical",
    _1H,
    R,
    "compendium/classes/gourmet/made_with_love.png",
    "Se você possui o poder Feito com Amor, trate seu Nível de Habilidade como se fosse 1 nível maior (máximo NH 4).",
    "If you have acquired the Made with Love Skill, treat your Skill Level in it as if it were increased by 1 (up to a maximum of SL 4).",
    []
  ),
  W(
    "natural",
    "nf-camera-obscura",
    "Câmara Obscura",
    "Camera Obscura",
    "arcane",
    600,
    false,
    ["ins", "ins"],
    0,
    6,
    "dark",
    _2H,
    M,
    "compendium/rare-equipment/weapons/spellbook-ornamental-black.png",
    "Ao obter 13 ou mais em um teste para examinar o perfil de inimigos, se tiver Mimetismo Mágico, pode aprender um feitiço de um desses inimigos como feitiço de Quimerista.",
    "When you roll 13+ on a Check to examine enemies, if you have Spell Mimic, you may learn one spell known by one of those enemies as a Chimerist spell.",
    []
  ),
  W(
    "natural",
    "nf-memorialis",
    "Memorialis",
    "Memorialis",
    "spear",
    700,
    true,
    ["dex", "mig"],
    1,
    12,
    "physical",
    _2H,
    M,
    "compendium/rare-equipment/weapons/spear-bluelight.png",
    "Quando você usa o poder Ondulações (Ripples), você recupera 5 PM.",
    "When you use the Ripples Skill, you recover 5 Mind Points.",
    [
      {
        promptOn: [
          "skill:ripples",
          "Memorialis: ao usar Ondulações, recupere 5 PM: @GAIN[5 mp]",
          "Memorialis: when using Ripples, recover 5 MP: @GAIN[5 mp]"
        ]
      }
    ]
  ),
  W(
    "natural",
    "nf-blazing-fan",
    "Leque Flamejante",
    "Blazing Fan",
    "brawling",
    800,
    false,
    ["dex", "mig"],
    1,
    6,
    "fire",
    _1H,
    M,
    "compendium/classes/invoker/linked_invocation.png",
    "Suas invocações que atingem duas ou mais criaturas causam dano extra igual ao seu NH em Invocações Ligadas.",
    "Your invocations that target two or more creatures deal extra damage equal to your Skill Level in Linked Invocation.",
    [{ exprDmg: ["&sl(linked-invocation)", { local: false, itemGroups: ["skill"], preds: [{ traits: ["invocation"] }, { targeting: "multiple" }] }] }]
  ),
  W(
    "natural",
    "nf-derringer",
    "Derringer",
    "Derringer",
    "firearm",
    800,
    false,
    ["dex", "ins"],
    1,
    8,
    "physical",
    _1H,
    R,
    "compendium/weapons/pistol.png",
    "O primeiro ataque que você realiza com esta arma em cada cena causa 5 de dano extra. Além disso, não é considerada uma arma marcial.",
    "The first attack you perform with this weapon during each scene deals 5 extra damage. Also, it is not considered a martial weapon.",
    [{ firstStrikeDmg: [5, true] }]
  ),
  W(
    "natural",
    "nf-bronze-libra",
    "Libra de Bronze",
    "Bronze Libra",
    "arcane",
    900,
    false,
    ["ins", "ins"],
    0,
    6,
    "earth",
    _2H,
    M,
    "compendium/classes/merchant/winds_of_trade.png",
    "Após realizar um teste de Magia, se o valor de um dado for múltiplo do outro, recupere PI igual à metade do seu NH em Ventos do Comércio.",
    "After you perform a Magic Check, if the value of one die is a multiple of the other, regain Inventory Points equal to half your Skill Level in Winds of Trade.",
    [
      {
        promptOn: [
          "spell",
          "Libra de Bronze: se um dado do teste de Magia for múltiplo do outro, recupere ⌊NH Ventos do Comércio / 2⌋ PI.",
          "Bronze Libra: if one die of your Magic Check is a multiple of the other, regain floor(Winds of Trade SL / 2) IP."
        ]
      }
    ]
  ),
  W(
    "natural",
    "nf-giant-fork",
    "Garfo Gigante",
    "Giant Fork",
    "spear",
    1000,
    true,
    ["dex", "mig"],
    0,
    16,
    "physical",
    _2H,
    M,
    "compendium/classes/gourmet/knife_and_fork.png",
    "Quando você usa esta arma com o poder Faca e Garfo, pode somar a Rolagem Alta ao dano do ataque (não precisa tratá-la como 0).",
    "When you use this weapon with the Knife and Fork Skill, you may add the High Roll to the attack's damage.",
    []
  ),
  W(
    "natural",
    "nf-viper-bone",
    "Osso de Víbora",
    "Viper Bone",
    "dagger",
    1200,
    false,
    ["dex", "ins"],
    1,
    8,
    "poison",
    _1H,
    M,
    "compendium/rare-equipment/weapons/dagger-black.png",
    "Ataques com esta arma causam 5 de dano extra enquanto não for o seu turno.",
    "Attacks with this weapon deal 5 extra damage as long as it's not your turn.",
    [
      {
        promptOn: [
          "hitLocal",
          "Osso de Víbora: se este ataque ocorreu fora do seu turno, cause +5 de dano extra: @DMG[5 poison]",
          "Viper Bone: if this attack was made outside your turn, deal +5 extra damage: @DMG[5 poison]"
        ]
      }
    ]
  ),
  W(
    "natural",
    "nf-summer-masher",
    "Esmagador de Verão",
    "Summer Masher",
    "heavy",
    1300,
    true,
    ["mig", "mig"],
    0,
    18,
    "ice",
    _2H,
    M,
    "compendium/weapons/iron-hammer.png",
    "Quando atinge apenas uma criatura da espécie planta, causa +10 de dano extra; se ela estiver em Crise, você e cada aliado que o vê recuperam PM igual à sua RA.",
    "When you hit only one plant creature, deals 10 extra damage; if it is in Crisis, you and every ally who can see you recover MP equal to your High Roll.",
    [
      { slayerSingle: [["plant"], 10, true] },
      {
        promptOn: [
          "hitLocal",
          "Esmagador de Verão: se o alvo único for planta e estiver em Crise, você e aliados visíveis recuperam PM igual à sua RA.",
          "Summer Masher: if the single plant target is in Crisis, you and visible allies recover MP equal to your High Roll."
        ]
      }
    ]
  ),
  W(
    "natural",
    "nf-norimitsu",
    "Norimitsu",
    "Norimitsu",
    "sword",
    1400,
    true,
    ["dex", "ins"],
    1,
    14,
    "physical",
    _2H,
    M,
    "compendium/weapons/katana.png",
    "Ataques com esta arma causam 6 de dano extra a inimigos elite ou campeões.",
    "Attacks with this weapon deal 6 extra damage to elite or champion-rank enemies.",
    [{ rankSlayer: [["elite", "champion"], 6, true] }]
  ),
  W(
    "natural",
    "nf-the-barrel",
    "O Barril",
    "The Barrel",
    "heavy",
    1500,
    true,
    ["mig", "mig"],
    0,
    18,
    "physical",
    _2H,
    M,
    "compendium/rare-equipment/weapons/hammer-black.png",
    "Quando você atinge uma ou mais criaturas com esta arma, pode gastar 1 Ponto de Comércio para causar dano extra igual a 【NH em Estoque Privado × 5】.",
    "When you hit one or more creatures with this weapon, you may spend 1 Trade Point to deal extra damage equal to 【Private Stock SL × 5】.",
    [
      {
        promptOn: [
          "hitLocal",
          "O Barril: gaste 1 Ponto de Comércio para causar +【NH Estoque Privado × 5】 de dano extra!",
          "The Barrel: spend 1 Trade Point to deal +【Private Stock SL × 5】 extra damage!"
        ]
      }
    ]
  ),
  W(
    "natural",
    "nf-pinwheel-rod",
    "Cajado Cata-vento",
    "Pinwheel Rod",
    "arcane",
    1600,
    false,
    ["wlp", "wlp"],
    0,
    6,
    "air",
    _2H,
    M,
    "compendium/rare-equipment/weapons/staff-frostbite.png",
    "Enquanto um de seus feitiços ou invocações causar dano de ar, ele causa 10 de dano extra.",
    "As long as one of your spells or invocations deals air damage, it deals 10 extra damage.",
    [{ spellDmg: [["air"], 10] }, { exprDmg: ["10", { local: false, itemGroups: ["skill"], damageTypes: ["air"], preds: [{ traits: ["invocation"] }] }] }]
  ),
  W(
    "natural",
    "nf-voltaic-hound",
    "Cão Voltaico",
    "Voltaic Hound",
    "firearm",
    1600,
    true,
    ["dex", "ins"],
    1,
    16,
    "bolt",
    _2H,
    R,
    "compendium/rare-equipment/weapons/gun-brown.png",
    "Após causar dano com esta arma, se ao menos uma criatura for Vulnerável a raio, você pode causar 10 de dano de raio a cada inimigo que puder ver.",
    "After this weapon deals damage, if at least one creature is Vulnerable to bolt damage, you may deal 10 bolt damage to every enemy you can see.",
    [{ voltaicBurst: true }]
  ),
  W(
    "natural",
    "nf-hirundo",
    "Hirundo",
    "Hirundo",
    "bow",
    1800,
    true,
    ["dex", "dex"],
    0,
    12,
    "light",
    _2H,
    R,
    "compendium/rare-equipment/weapons/bow-yellow.png",
    "Após resolver o poder Encorajar, você pode realizar um ataque gratuito com esta arma (tratando sua Rolagem Alta como 0 no dano).",
    "After resolving your Encourage Skill, you may perform a free attack with this weapon (treating your High Roll as 0 for damage).",
    [
      {
        promptOn: [
          "skill:encourage",
          "Hirundo: após Encorajar, você pode realizar um ataque gratuito com esta arma (RA = 0)!",
          "Hirundo: after Encourage, you may perform a free attack with this weapon (HR = 0)!"
        ]
      }
    ]
  ),

  // =========================================================================
  // FANTASIA NATURAL — ARMADURAS, ESCUDOS E ACESSÓRIOS (pp. 86–87)
  // =========================================================================
  ARM(
    "natural",
    "nf-woolly-cuirass",
    "Couraça Lanosa",
    "Woolly Cuirass",
    800,
    true,
    "",
    11,
    0,
    -3,
    "compendium/armor/bronze-plate.png",
    "Enquanto não estiver em Crise, você tem Resistência a dano de gelo e é imune à condição fraco.",
    "As long as you're not in Crisis, you gain Resistance to ice damage and are immune to weak.",
    [{ aff: ["ice", "rs"], crisis: "inactive" }, { immune: "weak", crisis: "inactive" }]
  ),
  ARM(
    "natural",
    "nf-engineer-jacket",
    "Jaqueta do Engenheiro",
    "Engineer Jacket",
    1000,
    false,
    "dex",
    1,
    1,
    -1,
    "compendium/rare-equipment/armor/jacket-brown.png",
    "Ao usar um estilhaço elemental, pode atingir até três criaturas visíveis e causar 5 de dano extra.",
    "When you use an elemental shard, you may target up to three visible creatures and deal 5 extra damage.",
    [{ consumableMod: [["elemental-shard"], "any", 5] }]
  ),
  ARM(
    "natural",
    "nf-noble-dress",
    "Vestido Nobre",
    "Noble Dress",
    1600,
    false,
    "dex",
    1,
    1,
    0,
    "compendium/rare-equipment/armor/robe-blue.png",
    "Quando um aliado que consegue vê-lo faz você recuperar PV enquanto você está em Crise, esse aliado recupera 5 PM.",
    "When an ally who can see you causes you to recover HP while you are in Crisis, that ally recovers 5 MP.",
    [
      {
        promptOn: [
          "healed",
          "Vestido Nobre (em Crise): o aliado que curou você recupera 5 PM: @GAIN[5 mp]",
          "Noble Dress (in Crisis): the ally who healed you recovers 5 MP: @GAIN[5 mp]"
        ],
        crisis: "active"
      }
    ]
  ),
  ARM(
    "natural",
    "nf-apothecary-robes",
    "Vestes do Boticário",
    "Apothecary Robes",
    1800,
    false,
    "dex",
    1,
    2,
    -2,
    "compendium/rare-equipment/armor/robe-professor.png",
    "Quando você usa o poder Chuva de Poções, o efeito de restauração não é reduzido à metade.",
    "When you use the Potion Rain Skill, the restoring effect is not halved.",
    []
  ),
  ARM(
    "natural",
    "nf-fairy-tunic",
    "Túnica Feérica",
    "Fairy Tunic",
    2000,
    false,
    "dex",
    1,
    2,
    -2,
    "compendium/rare-equipment/armor/robe-green.png",
    "Enquanto estiver afetado por um ou mais feitiços com duração “Cena”, você recebe +2 de bônus na Defesa Mágica.",
    "As long as you are affected by one or more spells with a duration of “Scene”, you gain a +2 bonus to Magic Defense.",
    [{ mdef: 2 }]
  ),
  SHD(
    "natural",
    "nf-plate-manica",
    "Manica de Placas",
    "Plate Manica",
    800,
    false,
    2,
    0,
    0,
    "compendium/rare-equipment/shields/shield-knight-bronze.png",
    "Enquanto não tiver armadura marcial nem outro escudo equipado, você pode aplicar os efeitos do poder Esquiva.",
    "As long as you have no martial armor and no other shield equipped, you may apply the effects of the Dodge Skill.",
    []
  ),
  SHD(
    "natural",
    "nf-lid-shield",
    "Escudo-Tampa",
    "Lid Shield",
    1500,
    true,
    2,
    2,
    0,
    "compendium/rare-equipment/shields/shield-knight-black.png",
    "Quando você causa dano com uma iguaria (Gourmet), causa 5 de dano extra.",
    "When you deal damage with a delicacy, you deal 5 extra damage.",
    []
  ),
  SHD(
    "natural",
    "nf-lily-vambrace",
    "Braçadeira de Lírio",
    "Lily Vambrace",
    2000,
    true,
    2,
    2,
    0,
    "compendium/rare-equipment/shields/shield-knight-greendark.png",
    "Se você possui Jardinagem de Combate, pode usá-la ao plantar uma magissemente com Enxerto.",
    "If you have the Battle Gardening Skill, you can use it when you plant a magiseed with the Graft Skill.",
    []
  ),
  ACC(
    "natural",
    "nf-watering-can",
    "Regador",
    "Watering Can",
    500,
    "compendium/rare-equipment/accessories/liquid-drop-bluelight.png",
    "Quando você realiza uma invocação de água, pode preencher 1 seção do Relógio de Crescimento de um PJ que puder ver.",
    "When you perform a water invocation, you may fill 1 section of the Growth Clock of a Player Character you can see.",
    [
      {
        promptOn: [
          "feature:invocation",
          "Regador: se foi uma invocação de água, preencha 1 seção do Relógio de Crescimento de um PJ visível.",
          "Watering Can: if this was a water invocation, fill 1 section of a visible PC's Growth Clock."
        ]
      }
    ]
  ),
  ACC(
    "natural",
    "nf-spicy-powder",
    "Pó Picante",
    "Spicy Powder",
    600,
    "compendium/rare-equipment/accessories/amulet-pendant-red.png",
    "Quando causa dano com uma iguaria ou poção, você pode mudar o tipo de dano para fogo.",
    "When you deal damage using a delicacy or potion, you may change its type to fire.",
    []
  ),
  ACC(
    "natural",
    "nf-dandelion-obi",
    "Obi Dente-de-Leão",
    "Dandelion Obi",
    700,
    "compendium/rare-equipment/accessories/cloak-blue.png",
    "Quando realiza uma invocação de ar, você pode se curar de uma condição à sua escolha.",
    "When you perform an air invocation, you may recover from a single status effect of your choice.",
    [
      {
        promptOn: [
          "feature:invocation",
          "Obi Dente-de-Leão: se foi uma invocação de ar, cure 1 condição à sua escolha.",
          "Dandelion Obi: if this was an air invocation, recover from 1 status effect of your choice."
        ]
      }
    ]
  ),
  ACC(
    "natural",
    "nf-clockwork-heart",
    "Coração Mecânico",
    "Clockwork Heart",
    800,
    "compendium/rare-equipment/accessories/amulet-goldring-black.png",
    "Você é Resistente a dano de raio e fogo. Se entrar em Crise, o efeito cessa até o próximo descanso.",
    "You are Resistant to bolt and fire damage. If you enter Crisis, this effect ceases until your next rest.",
    [{ aff: ["bolt", "rs"], crisis: "inactive" }, { aff: ["fire", "rs"], crisis: "inactive" }]
  ),
  ACC(
    "natural",
    "nf-needlefrog-mantle",
    "Manto Sapo-Agulha",
    "Needlefrog Mantle",
    900,
    "compendium/rare-equipment/accessories/cloak-gray.png",
    "Quando você causa dano de veneno em conflito, cada criatura que perder PV assim não pode recuperar PV até o início do seu próximo turno.",
    "When you deal poison damage during a conflict, each creature that loses HP cannot recover HP until the start of your next turn.",
    [
      {
        promptOn: [
          "dealPoison",
          "Manto Sapo-Agulha: criaturas que perderam PV para este dano de veneno não podem recuperar PV até o início do seu próximo turno!",
          "Needlefrog Mantle: creatures that lost HP to this poison damage cannot recover HP until the start of your next turn!"
        ]
      }
    ]
  ),
  ACC(
    "natural",
    "nf-handmade-scarf",
    "Cachecol Artesanal",
    "Handmade Scarf",
    1000,
    "compendium/rare-equipment/accessories/cloak-fancy.png",
    "Quando você ganha um ou mais Pontos de Comércio pelo poder Tesouro Real, você também ganha 1 Ponto de Fabula.",
    "When you gain one or more Trade Points via the Real Treasure Skill, you also gain 1 Fabula Point.",
    [
      {
        promptOn: [
          "skill:real-treasure",
          "Cachecol Artesanal: ao ganhar Pontos de Comércio com Tesouro Real, ganhe também @GAIN[1 fp]!",
          "Handmade Scarf: when gaining Trade Points via Real Treasure, also gain @GAIN[1 fp]!"
        ]
      }
    ]
  ),
  ACC(
    "natural",
    "nf-fallen-leaf-amulet",
    "Amuleto Folha Caída",
    "Fallen Leaf Amulet",
    1500,
    "compendium/rare-equipment/accessories/amulet-goldring-orange.png",
    "Ao usar Árvore da Vida estando em Crise em um aliado visível também em Crise, ambos recebem a recuperação de PV.",
    "When you use Tree of Life while in Crisis on a visible ally in Crisis, both you and that ally benefit from the HP recovery.",
    []
  ),
  ACC(
    "natural",
    "nf-eccentrics-cookbook",
    "Livro de Receitas Excêntrico",
    "Eccentric's Cookbook",
    1600,
    "compendium/rare-equipment/accessories/scroll-star.png",
    "Uma vez por descanso, escolha uma combinação de dois sabores já descoberta e role novamente para determinar seu efeito.",
    "Once per rest, you may reroll the effect of a single combination of two tastes you already discovered.",
    []
  ),

  // =========================================================================
  // FANTASIA TECNOLÓGICA — ARMAS RARAS (pp. 82–83)
  // =========================================================================
  W(
    "techno",
    "tf-connector",
    "Conector",
    "Connector",
    "flail",
    600,
    false,
    ["dex", "dex"],
    0,
    8,
    "physical",
    _2H,
    M,
    "compendium/rare-equipment/weapons/flail-single-black.png",
    "Você pode ignorar o custo de PM do poder Sobrecarga Magitec (Magitech Override).",
    "You may ignore the MP cost of the Magitech Override Skill.",
    [{ expenseMod: { resource: "mp", expenseSource: "skill", identifier: "magitech-override", amount: "0", operation: "multiply" } }]
  ),
  W(
    "techno",
    "tf-therion-ripper",
    "Estripador Therion",
    "Therion Ripper",
    "brawling",
    700,
    true,
    ["dex", "mig"],
    1,
    10,
    "physical",
    _1H,
    M,
    "compendium/rare-equipment/accessories/glove-red.png",
    "Causa dano extra igual ao seu NH em Akromorfose; sua Categoria é idêntica à dos seus ataques desarmados e se beneficia de Akromorfose Superior.",
    "Deals extra damage equal to your Skill Level in Akromorphosis; its Category matches your unarmed strikes and benefits from Greater Akromorphosis.",
    [{ exprDmg: ["&sl(akromorphosis)", { local: true }] }]
  ),
  W(
    "techno",
    "tf-carbon-bow",
    "Arco de Carbono",
    "Carbon Bow",
    "bow",
    800,
    false,
    ["dex", "dex"],
    1,
    8,
    "physical",
    _2H,
    R,
    "compendium/weapons/shortbow.png",
    "Ataques com esta arma tratam a Defesa de cada alvo como sendo igual ao tamanho do dado atual de Destreza dele.",
    "Attacks with this weapon treat the Defense of each target as being equal to their current Dexterity die size.",
    [],
    { defense: "dex" }
  ),
  W(
    "techno",
    "tf-grenade-launcher",
    "Lança-Granadas",
    "Grenade Launcher",
    "firearm",
    1000,
    true,
    ["dex", "ins"],
    0,
    16,
    "physical",
    _2H,
    R,
    "compendium/weapon-modules/cannon-module.png",
    "Quando você aplica uma infusão a um ataque feito com esta arma, o ataque causa dano extra igual ao seu NH em Bugigangas (Gadgets).",
    "When you apply an infusion to an attack made with this weapon, that attack deals extra damage equal to your Skill Level in Gadgets.",
    [{ exprDmg: ["&sl(gadgets)", { local: true, preds: [{ traits: ["infusion"] }] }] }]
  ),
  W(
    "techno",
    "tf-ignition-spear",
    "Lança de Ignição",
    "Ignition Spear",
    "spear",
    1000,
    true,
    ["dex", "mig"],
    0,
    16,
    "fire",
    _2H,
    M,
    "compendium/weapon-modules/spear-module.png",
    "Ao usar Tecnologia de Compressão para invocar seu veículo pessoal, você pode pagar 10 PM em vez do custo normal em PI.",
    "When you use Compression Tech to summon your personal vehicle, you can pay 10 Mind Points instead of the normal Inventory Point cost.",
    []
  ),
  W(
    "techno",
    "tf-interface-ring",
    "Anel de Interface",
    "Interface Ring",
    "arcane",
    1000,
    false,
    ["wlp", "wlp"],
    0,
    6,
    "physical",
    _1H,
    M,
    "compendium/rare-equipment/accessories/ring-purple-green.png",
    "Você reduz à metade o custo de PM de todos os Rituais ligados à rede de almas realizados via Fantasma Cognitivo ou Navegador.",
    "You halve the Mind Point cost of all Rituals tied to the soul network performed through Cognitive Ghost or Navigator.",
    []
  ),
  W(
    "techno",
    "tf-scale-thresher",
    "Debulhador de Escamas",
    "Scale Thresher",
    "heavy",
    1100,
    true,
    ["mig", "mig"],
    0,
    14,
    "physical",
    _2H,
    M,
    "compendium/rare-equipment/weapons/hammer-black.png",
    "Ao usar esta arma com o poder Romper (Breach), se acertar pode escolher duas opções em vez de uma; se escolher apenas uma, o alvo perde PV igual à sua RA.",
    "When using this weapon with Breach, on a hit choose two options instead of one; if you choose only one, the target loses HP equal to your High Roll.",
    []
  ),
  W(
    "techno",
    "tf-rngenerator",
    "RNGenerator",
    "RNGenerator",
    "thrown",
    1200,
    false,
    ["dex", "ins"],
    0,
    8,
    "dark",
    _1H,
    R,
    "compendium/rare-equipment/accessories/orb-elemental-shadow.png",
    "Ao lançar o feitiço Aposta (Gamble), se tiver Sete da Sorte, pode usá-lo para substituir um dos dados rolados.",
    "When you cast Gamble, if you have Lucky Seven, you can use it to replace one of the dice rolled.",
    []
  ),
  W(
    "techno",
    "tf-steady-knuckles",
    "Soqueiras Firmes",
    "Steady Knuckles",
    "brawling",
    1200,
    true,
    ["dex", "mig"],
    0,
    10,
    "physical",
    _1H,
    M,
    "compendium/rare-equipment/weapons/glove-black.png",
    "Enquanto o dado atual de um dos seus Atributos for maior que o dado base, ataques com esta arma causam dano extra igual ao seu NH em Resistir (Withstand).",
    "As long as the current die size of one of your Attributes is higher than its base die size, attacks with this weapon deal extra damage equal to your SL in Withstand.",
    [
      {
        promptOn: [
          "hitLocal",
          "Soqueiras Firmes: se algum Atributo seu estiver acima do dado base, some +NH em Resistir ao dano!",
          "Steady Knuckles: if any Attribute die is above its base size, add your Withstand SL to damage!"
        ]
      }
    ]
  ),
  W(
    "techno",
    "tf-butterfly-dream",
    "Sonho da Borboleta",
    "Butterfly Dream",
    "sword",
    1300,
    true,
    ["dex", "ins"],
    1,
    10,
    "air",
    _1H,
    M,
    "compendium/rare-equipment/weapons/sword-swipe.png",
    "Quando você atinge uma ou mais criaturas com esta arma, se seu Relógio de Onda Cerebral tiver três ou mais seções preenchidas, pode apagar 1.",
    "When you hit one or more creatures with this weapon, if your Brainwave Clock has 3+ filled sections, you can erase 1.",
    [{ brainwaveErase: true }]
  ),
  W(
    "techno",
    "tf-azotophore",
    "Azotóforo",
    "Azotophore",
    "dagger",
    1400,
    false,
    ["dex", "ins"],
    1,
    8,
    "ice",
    _1H,
    M,
    "compendium/weapons/steel-dagger.png",
    "Feitiços que você lança causando dano de gelo causam 5 de dano extra.",
    "Spells you cast that deal ice damage deal 5 extra damage.",
    [{ spellDmg: [["ice"], 5] }]
  ),
  W(
    "techno",
    "tf-seismic-pillar",
    "Pilar Sísmico",
    "Seismic Pillar",
    "heavy",
    1600,
    true,
    ["mig", "mig"],
    0,
    18,
    "earth",
    _2H,
    M,
    "compendium/rare-equipment/weapons/hammer-black.png",
    "Dano causado por esta arma a criaturas cujo dado atual de Vigor seja menor que o seu ignora Imunidades e Resistências.",
    "Damage dealt by this weapon to creatures whose current Might die size is lower than yours ignores Immunities and Resistances.",
    [
      {
        promptOn: [
          "hitLocal",
          "Pilar Sísmico: se o dado atual de Vigor do alvo for menor que o seu, este dano ignora Imunidades e Resistências!",
          "Seismic Pillar: if the target's current Might die is lower than yours, this damage ignores Immunities and Resistances!"
        ]
      }
    ]
  ),
  W(
    "techno",
    "tf-sniper-rifle",
    "Rifle de Precisão",
    "Sniper Rifle",
    "firearm",
    1800,
    true,
    ["dex", "ins"],
    1,
    16,
    "physical",
    _2H,
    R,
    "compendium/weapon-modules/rifle-module.png",
    "Se você possui o poder Olho de Águia (Hawkeye), trate seu Nível de Habilidade como se fosse 3 níveis maior (máximo NH 8).",
    "If you have acquired the Hawkeye Skill, treat your Skill Level in it as if it were increased by 3 (up to a maximum of SL 8).",
    []
  ),
  W(
    "techno",
    "tf-thunder-vulcan",
    "Vulcan Trovejante",
    "Thunder Vulcan",
    "firearm",
    3000,
    true,
    ["dex", "ins"],
    1,
    16,
    "bolt",
    _2H,
    R,
    "compendium/weapon-modules/machine-gun-module.png",
    "Você pode usar a ação Poder para realizar até três ataques com esta arma (seguindo as regras de combate com duas armas).",
    "You may perform the Skill action to perform up to three attacks with this weapon (following two-weapon fighting rules).",
    []
  ),

  // =========================================================================
  // FANTASIA TECNOLÓGICA — ARMADURAS, ESCUDOS E ACESSÓRIOS (pp. 84–85)
  // =========================================================================
  ARM(
    "techno",
    "tf-misdirector",
    "Desviador",
    "Misdirector",
    1000,
    false,
    "dex",
    1,
    1,
    -1,
    "compendium/rare-equipment/armor/armor-rogue.png",
    "Enquanto não tiver nenhum escudo equipado, você tem Resistência a dano físico.",
    "As long as you have no shield equipped, you are Resistant to physical damage.",
    [{ aff: ["physical", "rs"] }]
  ),
  ARM(
    "techno",
    "tf-lab-coat",
    "Jaleco de Laboratório",
    "Lab Coat",
    1500,
    false,
    "dex",
    1,
    2,
    -2,
    "compendium/rare-equipment/armor/robe-professor.png",
    "Se você possui Fórmula Secreta, trate seu NH como se fosse 2 níveis maior (máximo NH 7).",
    "If you have acquired the Secret Formula Skill, treat your Skill Level in it as if it were increased by 2 (up to a maximum of SL 7).",
    []
  ),
  ARM(
    "techno",
    "tf-biocloak",
    "Biomanto",
    "Biocloak",
    1800,
    false,
    "dex",
    1,
    1,
    0,
    "compendium/rare-equipment/armor/robe-red.png",
    "Quando você usa um poder que exige gastar PV (como Ecdise ou Vismagus), você reduz esse custo à metade.",
    "When you use a Skill that requires you to spend Hit Points, like Ecdysis or Vismagus, you halve that cost.",
    [{ expenseMod: { resource: "hp", expenseSource: "skill", identifier: "", amount: "0.5", operation: "multiply" } }]
  ),
  ARM(
    "techno",
    "tf-psyskeleton",
    "Psicoesqueleto",
    "Psyskeleton",
    2000,
    true,
    "",
    11,
    1,
    -3,
    "compendium/rare-equipment/armor/armor-storm.png",
    "Após realizar a ação Guarda, se o seu Relógio de Onda Cerebral estiver cheio, você pode apagá-lo completamente.",
    "After you perform the Guard action, if your Brainwave Clock is full, you can erase it completely.",
    [{ brainwaveReset: true }]
  ),
  SHD(
    "techno",
    "tf-icebreaker",
    "Quebra-Gelo",
    "Icebreaker",
    700,
    true,
    2,
    2,
    0,
    "compendium/rare-equipment/shields/shield-knight-black.png",
    "Todo dano físico e de fogo que você causa ignora Resistências.",
    "All physical and fire damage you deal ignores Resistances.",
    [{ pierce: [["ignore-resistances"], { local: false, itemGroups: ["attack", "spell"], damageTypes: ["physical", "fire"] }] }]
  ),
  SHD(
    "techno",
    "tf-ballistic-shield",
    "Escudo Balístico",
    "Ballistic Shield",
    800,
    false,
    2,
    0,
    0,
    "compendium/rare-equipment/shields/shield-reinforced.png",
    "Você recebe +1 de bônus nos testes de Precisão com armas à distância.",
    "You gain a +1 bonus to your Accuracy Checks with ranged weapons.",
    [{ acc: ["accuracyRanged", 1] }]
  ),
  SHD(
    "techno",
    "tf-windshield",
    "Para-Brisa",
    "Windshield",
    1000,
    true,
    2,
    2,
    0,
    "compendium/rare-equipment/shields/shield-knight-bluelight.png",
    "Enquanto pilota seu veículo pessoal, você ganha Resistência a dano de ar e de gelo.",
    "While driving your personal vehicle, you gain Resistance to air and ice damage.",
    [{ aff: ["air", "rs"] }, { aff: ["ice", "rs"] }]
  ),
  SHD(
    "techno",
    "tf-hekat-shield",
    "Escudo Hekat",
    "Hekat Shield",
    2000,
    true,
    2,
    2,
    0,
    "compendium/rare-equipment/shields/shield-crusader.png",
    "Você ganha Resistência a dano causado por feitiços. Quando um feitiço causa dano a você, você recupera 5 PM.",
    "You gain Resistance to damage dealt by spells. When a spell deals damage to you, you recover 5 Mind Points.",
    [{ struckGain: ["mp", 5, { itemGroups: ["spell"] }] }]
  ),
  ACC(
    "techno",
    "tf-spare-magazine",
    "Carregador Reserva",
    "Spare Magazine",
    600,
    "compendium/rare-equipment/accessories/bag-brown-gold.png",
    "Uma vez por cena, após rolar um teste de Precisão com uma Arma de Fogo, você pode rerrolar um dos dados daquele teste.",
    "Once per scene, after rolling an Accuracy Check with a Firearm, you may reroll one of the dice for that Check.",
    []
  ),
  ACC(
    "techno",
    "tf-flashbang-grenades",
    "Granadas de Luz",
    "Flashbang Grenades",
    800,
    "compendium/consumables/elemental-shard.png",
    "Quando você causa dano a uma criatura usando um estilhaço elemental, ela também sofre atordoado.",
    "When you deal damage to a creature using an elemental shard, that creature also suffers dazed.",
    [{ shardStatus: "dazed" }]
  ),
  ACC(
    "techno",
    "tf-gas-mask",
    "Máscara de Gás",
    "Gas Mask",
    900,
    "compendium/rare-equipment/accessories/helmet-full-bronze.png",
    "Você ganha Resistência a dano de veneno e é imune à condição envenenado.",
    "You gain Resistance to poison damage and are immune to poisoned.",
    [{ aff: ["poison", "rs"] }, { immune: "poisoned" }]
  ),
  ACC(
    "techno",
    "tf-maverick-helmet",
    "Capacete Maverick",
    "Maverick Helmet",
    1000,
    "compendium/rare-equipment/accessories/helmet-cap-green.png",
    "No início do seu turno em conflito, se estiver em Crise e pilotando seu veículo pessoal, você pode se curar de uma condição à escolha.",
    "At the start of your turn during a conflict, if you are in Crisis and driving your personal vehicle, you may recover from one status effect.",
    [
      {
        promptOn: [
          "turnStart",
          "Capacete Maverick (em Crise no veículo): você pode se curar de 1 condição à sua escolha!",
          "Maverick Helmet (in Crisis while driving): you may recover from 1 status effect of your choice!"
        ],
        crisis: "active"
      }
    ]
  ),
  ACC(
    "techno",
    "tf-ego-mask",
    "Máscara do Ego",
    "Ego Mask",
    1500,
    "compendium/rare-equipment/accessories/medallion-gray.png",
    "Após invocar um Arcano no seu turno em conflito, realize um ataque gratuito com uma arma equipada (RA = 0; não pode dispensar o Arcano neste turno).",
    "After summoning an Arcanum on your turn during a conflict, perform a free attack with an equipped weapon (HR = 0; cannot willingly dismiss Arcanum this turn).",
    [
      {
        promptOn: [
          "feature:arcanum-summon",
          "Máscara do Ego: realize 1 ataque gratuito com arma equipada (RA = 0; não pode dispensar o Arcano neste turno).",
          "Ego Mask: perform 1 free attack with an equipped weapon (HR = 0; cannot willingly dismiss your Arcanum this turn)."
        ]
      }
    ]
  ),
  ACC(
    "techno",
    "tf-medikit",
    "Medikit",
    "Medikit",
    1500,
    "compendium/consumables/remedy.png",
    "Quando você faz uma ou mais criaturas recuperarem PV com poção ou feitiço, se ao menos uma estiver em Crise, cada uma recupera 5 PV adicionais.",
    "When you cause one or more creatures to recover HP with a potion or spell, if at least one is in Crisis, each recovers 5 additional HP.",
    [{ spellHeal: [5, [{ effect: ["initial", "crisis"] }]] }]
  ),
  ACC(
    "techno",
    "tf-portable-assembler",
    "Montador Portátil",
    "Portable Assembler",
    1500,
    "compendium/rare-equipment/accessories/compass-white.png",
    "Uma vez por cena, quando precisar pagar um custo em Pontos de Inventário, você pode reduzir esse custo à metade.",
    "Once per scene, when you have to pay an Inventory Point cost, you may halve that cost instead.",
    []
  ),
  ACC(
    "techno",
    "tf-omnidex",
    "Omnidex",
    "Omnidex",
    2000,
    "compendium/rare-equipment/accessories/scroll-star.png",
    "Quando realiza um teste para examinar o perfil de um NPC, trate qualquer Resultado de 12 ou menos como 13 (exceto falha crítica).",
    "When you perform a Check to examine an NPC's profile, treat any Result of 12 or lower as 13, unless it is a fumble.",
    []
  ),

  // =========================================================================
  // FANTASIA TECNOLÓGICA — MÓDULOS DE ARMA RAROS PARA PILOTO (pp. 86–87)
  // =========================================================================
  MOD(
    "tf-mod-richter-grasp",
    "Garra Richter",
    "Richter Grasp",
    "brawling",
    800,
    ["dex", "ins"],
    0,
    12,
    "earth",
    "melee",
    false,
    "compendium/weapon-modules/claw-module.png",
    "Esta arma pode ser usada para interagir com a cena como se fosse uma mão livre normal.",
    "This weapon can be used to interact with the scene as if it was a normal free hand.",
    []
  ),
  MOD(
    "tf-mod-scrapper",
    "Sucateiro",
    "Scrapper",
    "heavy",
    900,
    ["dex", "ins"],
    1,
    12,
    "physical",
    "melee",
    false,
    "compendium/weapon-modules/axe-module.png",
    "Esta arma causa 5 de dano extra a construtos.",
    "This weapon deals 5 extra damage to constructs.",
    [{ slayer: [["construct"], 5, true] }]
  ),
  MOD(
    "tf-mod-fimbulvetr-battery",
    "Bateria Fimbulvetr",
    "Fimbulvetr Battery",
    "firearm",
    1000,
    ["dex", "ins"],
    0,
    10,
    "ice",
    "ranged",
    false,
    "compendium/weapon-modules/rifle-module.png",
    "Dano causado por esta arma ignora Resistências.",
    "Damage dealt by this weapon ignores Resistances.",
    [{ pierce: [["ignore-resistances"], { local: true }] }],
    { traits: ["ignore-resistances"] }
  ),
  MOD(
    "tf-mod-emp-cannon",
    "Canhão PEM",
    "EMP Cannon",
    "firearm",
    1100,
    ["dex", "ins"],
    0,
    14,
    "bolt",
    "ranged",
    true,
    "compendium/weapon-modules/cannon-module.png",
    "Cada construto atingido por um ataque com esta arma sofre atordoado. Complexo (não permite outro módulo de arma ativo).",
    "Each construct hit by an attack with this weapon suffers dazed. Complex (cannot have any other weapon module enabled).",
    [{ onHitStatus: ["dazed", true, [{ species: ["initial", ["construct"]] }]] }]
  ),
  MOD(
    "tf-mod-vanguard-pike",
    "Pique da Vanguarda",
    "Vanguard Pike",
    "spear",
    1100,
    ["dex", "ins"],
    1,
    14,
    "physical",
    "melee",
    true,
    "compendium/weapon-modules/spear-module.png",
    "Causa 5 de dano extra durante a primeira rodada de cada conflito. Complexo (não permite outro módulo de arma ativo).",
    "Deals 5 extra damage during the first round of each conflict. Complex (cannot have any other weapon module enabled).",
    [{ firstStrikeDmg: [5, true] }]
  ),
  MOD(
    "tf-mod-crescens",
    "Crescens",
    "Crescens",
    "sword",
    1200,
    ["dex", "ins"],
    1,
    12,
    "physical",
    "melee",
    false,
    "compendium/weapon-modules/sword-module.png",
    "Esta arma causa dano extra igual ao seu NH em Veículo Pessoal.",
    "This weapon deals extra damage equal to your Skill Level in Personal Vehicle.",
    [{ exprDmg: ["&sl(personal-vehicle)", { local: true }] }]
  ),
  MOD(
    "tf-mod-hookclaw",
    "Garra-Gancho",
    "Hookclaw",
    "flail",
    1200,
    ["dex", "ins"],
    0,
    10,
    "physical",
    "melee",
    false,
    "compendium/weapon-modules/flail-module.png",
    "Ataques com esta arma podem atingir criaturas voadoras.",
    "Attacks with this weapon can target flying creatures.",
    [{ canHitFlying: true }]
  ),
  MOD(
    "tf-mod-arbalest-mk2",
    "Arbalesta Mk II",
    "Arbalest Mk II",
    "bow",
    1300,
    ["dex", "ins"],
    1,
    16,
    "physical",
    "ranged",
    true,
    "compendium/weapon-modules/bow-module.png",
    "Causa 5 de dano extra a criaturas voadoras ou no ar. Complexo (não permite outro módulo de arma ativo).",
    "Deals 5 extra damage to flying creatures or those in midair. Complex (cannot have any other weapon module enabled).",
    [{ vsEffectDmg: ["flying", 5, true] }]
  ),
  MOD(
    "tf-mod-reactive-deflector",
    "Defletor Reativo",
    "Reactive Deflector",
    "arcane",
    1500,
    ["dex", "ins"],
    0,
    0,
    "physical",
    "shield",
    false,
    "compendium/weapon-modules/shield-module.png",
    "Enquanto pilota com módulo de suporte Contra-ataque ativo, aplique-o também a ataques corpo a corpo contra ocupantes. Possui todos os efeitos de Módulo de Escudo.",
    "While driving with Counterstrike enabled, apply it even against melee attacks hitting occupants. Has all effects of a Shield module.",
    []
  ),
  MOD(
    "tf-mod-mercurialis",
    "Mercurialis",
    "Mercurialis",
    "arcane",
    1600,
    ["dex", "wlp"],
    0,
    12,
    "fire",
    "melee",
    true,
    "compendium/weapon-modules/arcane-module.png",
    "Quando um feitiço seu causa dano a uma única criatura, causa 5 de dano extra a ela. Complexo (não permite outro módulo de arma ativo).",
    "When a spell you cast deals damage to a single creature, it deals 5 extra damage. Complex (cannot have any other weapon module enabled).",
    [{ spellDmg: [[], 5, [{ targeting: "single" }]] }]
  ),
  MOD(
    "tf-mod-morphshield",
    "Escudo Morfo",
    "Morphshield",
    "arcane",
    1800,
    ["dex", "ins"],
    0,
    0,
    "physical",
    "shield",
    false,
    "compendium/weapon-modules/shield-module.png",
    "No início do seu turno em conflito, pode desativar este módulo para ativar outro módulo de arma até o fim do turno. Possui todos os efeitos de Módulo de Escudo.",
    "At the start of your turn, you may disable this module to enable another disabled weapon module until end of turn. Has all effects of a Shield module.",
    []
  ),
  MOD(
    "tf-mod-plasma-rifle",
    "Rifle de Plasma",
    "Plasma Rifle",
    "firearm",
    1800,
    ["dex", "ins"],
    1,
    14,
    "light",
    "ranged",
    false,
    "compendium/weapon-modules/rifle-module.png",
    "Testes de Precisão com esta arma geram sucesso crítico sempre que ambos os dados mostrarem o mesmo número (exceto falha crítica).",
    "Accuracy Checks with this weapon trigger a critical success if both dice show the same number (and it is not a fumble).",
    [{ critFrom: 2 }]
  ),
  MOD(
    "tf-mod-aerowitzer",
    "Aerobuseiro",
    "Aerowitzer",
    "firearm",
    2000,
    ["dex", "ins"],
    0,
    18,
    "air",
    "ranged",
    true,
    "compendium/weapon-modules/cannon-module.png",
    "Enquanto pilota seu veículo pessoal, você recebe +2 de bônus na Defesa. Complexo (não permite outro módulo de arma ativo).",
    "As long as you are driving your personal vehicle you gain a +2 bonus to Defense. Complex (cannot have any other weapon module enabled).",
    [{ def: 2 }]
  ),
  MOD(
    "tf-mod-warp-cannon",
    "Canhão de Dobra",
    "Warp Cannon",
    "firearm",
    2800,
    ["dex", "ins"],
    1,
    18,
    "dark",
    "ranged",
    true,
    "compendium/weapon-modules/cannon-module.png",
    "Ataques com esta arma têm multi (2) e ignoram Absorções, Imunidades e Resistências. Complexo (não permite outro módulo de arma ativo).",
    "Attacks have multi (2) and ignore Absorptions, Immunities, and Resistances. Complex (cannot have any other weapon module enabled).",
    [{ multi: 2 }, { pierce: [["ignore-resistances", "ignore-immunities", "ignore-absorption"], { local: true }] }],
    { traits: ["ignore-resistances", "ignore-immunities", "ignore-absorption"] }
  )
]);
