// Armaduras, Escudos e Acessórios raros oficiais do Livro Básico de Fabula Ultima (pp. 281–287).

const ARM = (id, pt, en, cost, martial, defAttr, defVal, mdefVal, init, img, qPt, qEn, fx = []) => ({
  id,
  book: "core",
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

const SHD = (id, pt, en, cost, martial, def, mdef, init, img, qPt, qEn, fx = []) => ({
  id,
  book: "core",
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

const ACC = (id, pt, en, cost, img, qPt, qEn, fx = []) => ({
  id,
  book: "core",
  kind: "accessory",
  pt,
  en,
  cost,
  img,
  qPt,
  qEn,
  fx
});

export const CORE_GEAR = Object.freeze([
  // === ARMADURAS RARAS (pp. 281–282) ===
  ARM(
    "cr-jaqueta-viscosa",
    "Jaqueta Viscosa",
    "Slimy Jacket",
    600,
    false,
    "dex",
    1,
    1,
    -1,
    "compendium/rare-equipment/armor/robe-green.png",
    "Você é imune à condição envenenado.",
    "You are immune to poisoned.",
    [{ immune: "poisoned" }]
  ),
  ARM(
    "cr-traje-de-raposa",
    "Traje de Raposa",
    "Fox Garb",
    650,
    false,
    "dex",
    1,
    1,
    0,
    "compendium/rare-equipment/armor/shirt-red.png",
    "Você é imune à condição lento.",
    "You are immune to slow.",
    [{ immune: "slow" }]
  ),
  ARM(
    "cr-tunica-sombria",
    "Túnica Sombria",
    "Shadow Tunic",
    650,
    false,
    "dex",
    1,
    1,
    4,
    "compendium/rare-equipment/armor/duster-graydark.png",
    "Você recebe um bônus de +4 na sua Iniciativa (já contabilizado).",
    "You gain a +4 bonus to Initiative (already factored in).",
    []
  ),
  ARM(
    "cr-casaco-desperado",
    "Casaco Desperado",
    "Desperado Coat",
    750,
    false,
    "dex",
    1,
    1,
    -1,
    "compendium/rare-equipment/armor/duster-graydark.png",
    "Quando usa o poder Barragem, seu custo de PM é reduzido à metade.",
    "When you use the Barrage Skill, its MP cost is halved.",
    [{ expenseMod: { resource: "mp", expenseSource: "skill", identifier: "barrage", amount: "0.5", operation: "multiply" } }]
  ),
  ARM(
    "cr-traje-de-mordomo",
    "Traje de Mordomo",
    "Butler's Suit",
    800,
    false,
    "dex",
    1,
    2,
    -2,
    "compendium/rare-equipment/armor/robe-professor.png",
    "Quando uma poção ou magisfera criada com os seus PI restaurar PV, o alvo recupera 5 PV adicionais.",
    "When a potion or magisphere created with your IP restores HP, the target recovers 5 extra Hit Points.",
    [
      { consumableMod: [["potion", "restore", "hit-point"], "all", 5] },
      { consumableMod: [["magisphere", "restore", "hit-point"], "all", 5] }
    ]
  ),
  ARM(
    "cr-traje-de-maid",
    "Traje de Maid",
    "Maid's Outfit",
    800,
    false,
    "dex",
    1,
    2,
    -2,
    "compendium/rare-equipment/armor/robe-yellow.png",
    "Quando uma poção ou magisfera criada com os seus PI restaurar PM, o alvo recupera 5 PM adicionais.",
    "When a potion or magisphere created with your IP restores MP, the target recovers 5 extra Mind Points.",
    [
      { consumableMod: [["potion", "restore", "mind-point"], "all", 5] },
      { consumableMod: [["magisphere", "restore", "mind-point"], "all", 5] }
    ]
  ),
  ARM(
    "cr-jaqueta-de-bandido",
    "Jaqueta de Bandido",
    "Brigand's Jacket",
    900,
    false,
    "dex",
    1,
    1,
    -1,
    "compendium/rare-equipment/armor/jacket-brown.png",
    "Você recebe +1 em testes de Precisão com adagas.",
    "You gain a +1 bonus to Accuracy Checks with daggers.",
    [{ acc: ["dagger", 1] }]
  ),
  ARM(
    "cr-placa-de-cristal",
    "Placa de Cristal",
    "Crystal Plate",
    900,
    true,
    "",
    11,
    0,
    -3,
    "compendium/rare-equipment/armor/armor-arcane.png",
    "Você é Resistente a dano de trevas.",
    "You have Resistance to dark damage.",
    [{ aff: ["dark", "rs"] }]
  ),
  ARM(
    "cr-asas-da-valquiria",
    "Asas da Valquíria",
    "Valkyrie Wings",
    900,
    true,
    "",
    11,
    1,
    -3,
    "compendium/rare-equipment/armor/armor-royal.png",
    "Quando lança o feitiço Golpe de Sobrevoo, seu custo de PM é reduzido à metade.",
    "When you cast the Soaring Strike spell, its MP cost is halved.",
    [{ expenseMod: { resource: "mp", expenseSource: "spell", identifier: "soaring-strike", amount: "0.5", operation: "multiply" } }]
  ),
  ARM(
    "cr-armadura-heroica",
    "Armadura Heroica",
    "Heroic Plate",
    1000,
    true,
    "",
    12,
    0,
    -4,
    "compendium/rare-equipment/armor/armor-royal.png",
    "Sucesso crítico em testes de Precisão e testes de Magia não gera oportunidade se você estiver entre os alvos do ataque ou feitiço ofensivo.",
    "Critical successes on Accuracy and Magic Checks do not generate opportunities if you are among the targets.",
    [
      {
        promptOn: [
          "critAgainst",
          "Armadura Heroica: o sucesso crítico contra você NÃO gera oportunidade!",
          "Heroic Plate: this critical success against you does NOT generate an opportunity!"
        ]
      }
    ]
  ),
  ARM(
    "cr-cinto-preto",
    "Cinto Preto",
    "Black Belt",
    1000,
    false,
    "dex",
    0,
    0,
    0,
    "compendium/rare-equipment/armor/armor-rogue.png",
    "Seus ataques com armas de luta causam 5 de dano adicional.",
    "Your attacks with brawling weapons deal 5 extra damage.",
    [{ dmg: ["brawling", 5] }]
  ),
  ARM(
    "cr-traje-de-meditacao",
    "Traje de Meditação",
    "Meditation Garb",
    1000,
    false,
    "dex",
    1,
    2,
    -2,
    "compendium/rare-equipment/armor/robe-blue.png",
    "Sempre que recuperar PM, você recupera 5 PM adicionais.",
    "Whenever you recover Mind Points, you recover 5 extra Mind Points.",
    [{ incoming: ["mp", 5] }]
  ),
  ARM(
    "cr-traje-de-arquimago",
    "Traje de Arquimago",
    "Archmage's Robe",
    1200,
    false,
    "dex",
    1,
    2,
    -2,
    "compendium/rare-equipment/armor/robe-blue.png",
    "Você recebe +1 em testes de Magia.",
    "You gain a +1 bonus to Magic Checks.",
    [{ acc: ["magicCheck", 1] }]
  ),
  ARM(
    "cr-traje-automato",
    "Traje Autômato",
    "Automaton Armor",
    1250,
    true,
    "",
    11,
    1,
    -3,
    "compendium/rare-equipment/armor/armor-storm.png",
    "Você é Imune a dano de terra e veneno, mas Vulnerável a dano de raio.",
    "You are Immune to earth and poison damage, but Vulnerable to bolt damage.",
    [{ aff: ["earth", "im"] }, { aff: ["poison", "im"] }, { aff: ["bolt", "vu"] }]
  ),
  ARM(
    "cr-adamantronco",
    "Adamantronco",
    "Adamantite Plate",
    1300,
    true,
    "",
    12,
    0,
    -4,
    "compendium/rare-equipment/armor/armor-mail-white.png",
    "Você é Resistente a dano físico.",
    "You have Resistance to physical damage.",
    [{ aff: ["physical", "rs"] }]
  ),
  ARM(
    "cr-yoroi-ardente",
    "Yoroi Ardente",
    "Blazing Yoroi",
    1300,
    true,
    "",
    12,
    0,
    -4,
    "compendium/rare-equipment/armor/armor-red.png",
    "Você ganha +1 em testes de Precisão.",
    "You gain a +1 bonus to Accuracy Checks.",
    [{ acc: ["accuracyCheck", 1] }]
  ),
  ARM(
    "cr-riso-demoniaco",
    "Riso Demoníaco",
    "Demon's Laugh",
    1500,
    true,
    "",
    12,
    0,
    -4,
    "compendium/rare-equipment/armor/armor-avenger.png",
    "Quando for atingido com um ataque corpo a corpo, você causa 5 de dano de fogo à criatura que o atingiu (depois que o ataque for resolvido).",
    "When you are hit by a melee attack, you deal 5 fire damage to the attacker after the attack is resolved.",
    [{ meleeRetaliate: [5, "fire"] }]
  ),
  ARM(
    "cr-bioplaca",
    "Bioplaca",
    "Bioplate",
    1700,
    true,
    "",
    11,
    0,
    -3,
    "compendium/rare-equipment/armor/robe-green.png",
    "Você tem Imunidade a dano de veneno.",
    "You are Immune to poison damage.",
    [{ aff: ["poison", "im"] }]
  ),
  ARM(
    "cr-tunica-branca",
    "Túnica Branca",
    "White Robe",
    1700,
    false,
    "dex",
    1,
    2,
    -2,
    "compendium/armor/sage-robe.png",
    "Alvos dos seus feitiços que restauram PV recuperam 5 PV adicionais.",
    "Targets of your spells that restore Hit Points recover 5 extra Hit Points.",
    [{ spellHeal: [5] }]
  ),
  ARM(
    "cr-roupa-de-vovo",
    "Roupa de Vovó",
    "Grandma's Clothes",
    2000,
    false,
    "dex",
    0,
    2,
    -1,
    "compendium/armor/silk-shirt.png",
    "Enquanto estiver usando esta armadura, seu dado atual de Vontade é considerado um passo mais alto (máximo de d12).",
    "While wearing this armor, your Willpower die size is increased by one step (up to d12).",
    [{ attrUp: "wlp" }]
  ),
  ARM(
    "cr-tunica-preta",
    "Túnica Preta",
    "Black Robe",
    2200,
    false,
    "dex",
    1,
    2,
    -2,
    "compendium/rare-equipment/armor/duster-graydark.png",
    "Feitiços ofensivos que você lança causam +5 pontos de dano.",
    "Offensive spells you cast deal 5 extra damage.",
    [{ dmg: ["spell", 5] }]
  ),
  ARM(
    "cr-tunica-vermelha",
    "Túnica Vermelha",
    "Red Robe",
    2500,
    false,
    "dex",
    0,
    2,
    -1,
    "compendium/rare-equipment/armor/robe-red.png",
    "Se o requisito de um poder é estar com uma arma arcana equipada, esta armadura cumpre esse requisito.",
    "If a Skill requires an arcane weapon to be equipped, this armor fulfills that requirement.",
    []
  ),

  // === ESCUDOS RAROS (p. 283) ===
  SHD(
    "cr-egide-fulgur",
    "Égide, Fulgur",
    "Aegis, Fulgur",
    800,
    false,
    2,
    0,
    0,
    "compendium/rare-equipment/shields/shield-knight-gold.png",
    "Você é Resistente a dano de raio.",
    "You have Resistance to bolt damage.",
    [{ aff: ["bolt", "rs"] }]
  ),
  SHD(
    "cr-egide-gelum",
    "Égide, Gelum",
    "Aegis, Gelum",
    800,
    false,
    2,
    0,
    0,
    "compendium/rare-equipment/shields/shield-knight-bluelight.png",
    "Você é Resistente a dano de gelo.",
    "You have Resistance to ice damage.",
    [{ aff: ["ice", "rs"] }]
  ),
  SHD(
    "cr-egide-gorgonis",
    "Égide, Górgonis",
    "Aegis, Gorgonis",
    800,
    false,
    2,
    0,
    0,
    "compendium/rare-equipment/shields/shield-knight-greendark.png",
    "Você é Resistente a dano de veneno.",
    "You have Resistance to poison damage.",
    [{ aff: ["poison", "rs"] }]
  ),
  SHD(
    "cr-egide-ignis",
    "Égide, Ignis",
    "Aegis, Ignis",
    800,
    false,
    2,
    0,
    0,
    "compendium/rare-equipment/shields/shield-knight-red.png",
    "Você é Resistente a dano de fogo.",
    "You have Resistance to fire damage.",
    [{ aff: ["fire", "rs"] }]
  ),
  SHD(
    "cr-egide-lux",
    "Égide, Lux",
    "Aegis, Lux",
    800,
    false,
    2,
    0,
    0,
    "compendium/rare-equipment/shields/shield-knight-white.png",
    "Você é Resistente a dano de luz.",
    "You have Resistance to light damage.",
    [{ aff: ["light", "rs"] }]
  ),
  SHD(
    "cr-egide-terra",
    "Égide, Terra",
    "Aegis, Terra",
    800,
    false,
    2,
    0,
    0,
    "compendium/rare-equipment/shields/shield-knight-bronze.png",
    "Você é Resistente a dano de terra.",
    "You have Resistance to earth damage.",
    [{ aff: ["earth", "rs"] }]
  ),
  SHD(
    "cr-egide-umbra",
    "Égide, Umbra",
    "Aegis, Umbra",
    800,
    false,
    2,
    0,
    0,
    "compendium/rare-equipment/shields/shield-knight-purple.png",
    "Você é Resistente a dano de trevas.",
    "You have Resistance to dark damage.",
    [{ aff: ["dark", "rs"] }]
  ),
  SHD(
    "cr-egide-ventus",
    "Égide, Ventus",
    "Aegis, Ventus",
    800,
    false,
    2,
    0,
    0,
    "compendium/rare-equipment/shields/shield-knight-greendark.png",
    "Você é Resistente a dano de ar.",
    "You have Resistance to air damage.",
    [{ aff: ["air", "rs"] }]
  ),
  SHD(
    "cr-escudo-demoniaco",
    "Escudo Demoníaco",
    "Demon Shield",
    950,
    true,
    2,
    2,
    0,
    "compendium/rare-equipment/shields/shield-skull-brown.png",
    "Quando uma criatura lhe causar dano, e se você estiver em crise, você pode deixar essa criatura abalada.",
    "When a creature deals damage to you while you are in Crisis, you may inflict shaken on that creature.",
    [{ struckStatus: "shaken", crisis: "active" }]
  ),
  SHD(
    "cr-escudo-da-primavera",
    "Escudo da Primavera",
    "Spring Shield",
    1150,
    true,
    2,
    2,
    0,
    "compendium/rare-equipment/shields/shield-crusader.png",
    "Sempre que recuperar PV, você recupera 5 PV adicionais.",
    "Whenever you recover Hit Points, you recover 5 extra Hit Points.",
    [{ incoming: ["hp", 5] }]
  ),
  SHD(
    "cr-escudo-serafico",
    "Escudo Seráfico",
    "Seraphic Shield",
    2050,
    true,
    2,
    2,
    0,
    "compendium/rare-equipment/shields/shield-knight-white.png",
    "Enquanto estiver em crise, você é imune a todas as condições.",
    "While you are in Crisis, you are immune to all status effects.",
    [{ immune: "all", crisis: "active" }]
  ),
  SHD(
    "cr-adamantorre",
    "Adamantorre",
    "Adamant Tower",
    2500,
    true,
    3,
    3,
    0,
    "compendium/rare-equipment/shields/shield-reinforced.png",
    "Sua Defesa e Defesa Mágica aumentam em +1 (já contabilizado).",
    "Your Defense and Magic Defense increase by +1 (already factored in).",
    []
  ),

  // === ACESSÓRIOS RAROS (pp. 285–287) ===
  ACC(
    "cr-cinto-de-explorador",
    "Cinto de Explorador",
    "Explorer's Belt",
    500,
    "compendium/rare-equipment/accessories/belt-skull.png",
    "Você ganha +4 em seu modificador de Iniciativa.",
    "You gain a +4 bonus to your Initiative modifier.",
    [{ init: 4 }]
  ),
  ACC(
    "cr-luvas-elegantes",
    "Luvas Elegantes",
    "Stylish Gloves",
    500,
    "compendium/rare-equipment/accessories/glove-lavender.png",
    "Você é imune à condição atordoado.",
    "You are immune to dazed.",
    [{ immune: "dazed" }]
  ),
  ACC(
    "cr-luvas-gastas",
    "Luvas Gastas",
    "Worn Gloves",
    500,
    "compendium/rare-equipment/accessories/glove-bronze.png",
    "Você é imune à condição fraco.",
    "You are immune to weak.",
    [{ immune: "weak" }]
  ),
  ACC(
    "cr-luvas-sedosas",
    "Luvas Sedosas",
    "Silken Gloves",
    500,
    "compendium/rare-equipment/accessories/glove-lavender.png",
    "Você é imune à condição lento.",
    "You are immune to slow.",
    [{ immune: "slow" }]
  ),
  ACC(
    "cr-luvas-quentes",
    "Luvas Quentes",
    "Warm Gloves",
    500,
    "compendium/rare-equipment/accessories/glove-red.png",
    "Você é imune à condição abalado.",
    "You are immune to shaken.",
    [{ immune: "shaken" }]
  ),
  ACC(
    "cr-botas-de-novato",
    "Botas de Novato",
    "Novice Boots",
    600,
    "compendium/rare-equipment/accessories/shoe-lightbrown-short.png",
    "Se tiver menos de 10 EXP e tirar uma falha crítica, você recebe 1 EXP imediatamente.",
    "If you have less than 10 EXP and roll a fumble, you immediately gain 1 EXP.",
    [
      {
        promptOn: [
          "fumble",
          "Botas de Novato: se você tiver menos de 10 EXP, ganhe 1 EXP imediatamente: @GAIN[1 exp]",
          "Novice Boots: if you have less than 10 EXP, immediately gain 1 EXP: @GAIN[1 exp]"
        ]
      }
    ]
  ),
  ACC(
    "cr-mascara-hannya",
    "Máscara Han'nya",
    "Han'nya Mask",
    700,
    "compendium/rare-equipment/accessories/amulet-pendant-red.png",
    "Todo dano que você causa em criaturas abaladas ignora Resistências.",
    "All damage you deal to shaken creatures ignores Resistances.",
    [{ pierce: [["ignore-resistances"], { local: false, itemGroups: ["attack", "spell"], preds: [{ effect: ["initial", "shaken"] }] }] }]
  ),
  ACC(
    "cr-pingente-ambar",
    "Pingente Âmbar",
    "Amber Pendant",
    700,
    "compendium/rare-equipment/accessories/amulet-goldring-orange.png",
    "Você é Resistente a dano de terra.",
    "You have Resistance to earth damage.",
    [{ aff: ["earth", "rs"] }]
  ),
  ACC(
    "cr-pingente-ametista",
    "Pingente Ametista",
    "Amethyst Pendant",
    700,
    "compendium/rare-equipment/accessories/amulet-goldring-purple.png",
    "Você é Resistente a dano de trevas.",
    "You have Resistance to dark damage.",
    [{ aff: ["dark", "rs"] }]
  ),
  ACC(
    "cr-pingente-diamante",
    "Pingente Diamante",
    "Diamond Pendant",
    700,
    "compendium/rare-equipment/accessories/amulet-goldring-prismatic.png",
    "Você é Resistente a dano de luz.",
    "You have Resistance to light damage.",
    [{ aff: ["light", "rs"] }]
  ),
  ACC(
    "cr-pingente-esmeralda",
    "Pingente Esmeralda",
    "Emerald Pendant",
    700,
    "compendium/rare-equipment/accessories/amulet-goldring-green.png",
    "Você é Resistente a dano de veneno.",
    "You have Resistance to poison damage.",
    [{ aff: ["poison", "rs"] }]
  ),
  ACC(
    "cr-pingente-opala",
    "Pingente Opala",
    "Opal Pendant",
    700,
    "compendium/rare-equipment/accessories/amulet-goldring-green.png",
    "Você é Resistente a dano de ar.",
    "You have Resistance to air damage.",
    [{ aff: ["air", "rs"] }]
  ),
  ACC(
    "cr-pingente-rubi",
    "Pingente Rubi",
    "Ruby Pendant",
    700,
    "compendium/rare-equipment/accessories/amulet-goldring-red.png",
    "Você é Resistente a dano de fogo.",
    "You have Resistance to fire damage.",
    [{ aff: ["fire", "rs"] }]
  ),
  ACC(
    "cr-pingente-safira",
    "Pingente Safira",
    "Sapphire Pendant",
    700,
    "compendium/rare-equipment/accessories/amulet-goldring-blue.png",
    "Você é Resistente a dano de gelo.",
    "You have Resistance to ice damage.",
    [{ aff: ["ice", "rs"] }]
  ),
  ACC(
    "cr-pingente-topazio",
    "Pingente Topázio",
    "Topaz Pendant",
    700,
    "compendium/rare-equipment/accessories/amulet-goldring-yellow.png",
    "Você é Resistente a dano de raio.",
    "You have Resistance to bolt damage.",
    [{ aff: ["bolt", "rs"] }]
  ),
  ACC(
    "cr-anel-de-feiticaria",
    "Anel de Feitiçaria",
    "Sorcery Ring",
    800,
    "compendium/rare-equipment/accessories/ring-blue-white.png",
    "Sua Defesa Mágica aumenta em +1.",
    "Your Magic Defense increases by +1.",
    [{ mdef: 1 }]
  ),
  ACC(
    "cr-botas-de-vagante",
    "Botas de Vagante",
    "Wayfarer's Boots",
    900,
    "compendium/rare-equipment/accessories/shoe-brown-tall.png",
    "Quando o grupo faz uma descoberta em viagem, você imediatamente ganha 1 Ponto de Fabula.",
    "When the group makes a travel discovery, you immediately gain 1 Fabula Point.",
    []
  ),
  ACC(
    "cr-elmo-de-crista",
    "Elmo de Crista",
    "Crested Helm",
    1000,
    "compendium/rare-equipment/accessories/helmet-full-bronze.png",
    "Você recebe +1 em testes de Precisão.",
    "You gain a +1 bonus to Accuracy Checks.",
    [{ acc: ["accuracyCheck", 1] }]
  ),
  ACC(
    "cr-luvas-carmesins",
    "Luvas Carmesins",
    "Crimson Gloves",
    1000,
    "compendium/rare-equipment/accessories/glove-red.png",
    "Quando faz um ataque com multi, você recebe +2 no teste de Precisão.",
    "When you perform an attack with multi, you gain a +2 bonus to your Accuracy Check.",
    [{ checkBonus: [["accuracy"], 2, [{ targeting: "multiple" }]] }]
  ),
  ACC(
    "cr-chapeu-pontudo-amarelo",
    "Chapéu Pontudo Amarelo",
    "Yellow Pointed Hat",
    1000,
    "compendium/rare-equipment/accessories/tophat.png",
    "Você recebe +1 em testes de Magia.",
    "You gain a +1 bonus to Magic Checks.",
    [{ acc: ["magicCheck", 1] }]
  ),
  ACC(
    "cr-anel-do-leao",
    "Anel do Leão",
    "Lion Ring",
    1500,
    "compendium/rare-equipment/accessories/ring-orange-silver.png",
    "Você recebe +2 em testes opostos que usem Vontade.",
    "You gain a +2 bonus to Opposed Checks that use Willpower.",
    [{ checkBonus: [["opposed"], 2, [{ uses: "wlp" }]] }]
  ),
  ACC(
    "cr-anel-da-coruja",
    "Anel da Coruja",
    "Owl Ring",
    1500,
    "compendium/rare-equipment/accessories/ring-blue-bronze.png",
    "Você recebe +2 em testes opostos que usem Astúcia.",
    "You gain a +2 bonus to Opposed Checks that use Insight.",
    [{ checkBonus: [["opposed"], 2, [{ uses: "ins" }]] }]
  ),
  ACC(
    "cr-anel-do-pupilo",
    "Anel do Pupilo",
    "Apprentice's Ring",
    1500,
    "compendium/rare-equipment/accessories/ring-yellow-blue.png",
    "Enquanto tiver pelo menos dois Laços de admiração, sua Defesa e Defesa Mágica aumentam em +1.",
    "As long as you have at least two Bonds of admiration, your Defense and Magic Defense increase by +1.",
    [{ def: 1 }, { mdef: 1 }]
  ),
  ACC(
    "cr-anel-de-contos",
    "Anel de Contos",
    "Ring of Tales",
    1500,
    "compendium/rare-equipment/accessories/ring-blue-white.png",
    "Quando tira um sucesso crítico, você pode gastar a oportunidade gerada para ganhar 1 Ponto de Fabula.",
    "When you score a critical success, you may spend the opportunity to gain 1 Fabula Point.",
    [
      {
        promptOn: [
          "critAny",
          "Anel de Contos: gaste a oportunidade do crítico para ganhar 1 Ponto de Fabula: @GAIN[1 fp]",
          "Ring of Tales: spend the critical opportunity to gain 1 Fabula Point: @GAIN[1 fp]"
        ]
      }
    ]
  ),
  ACC(
    "cr-luvas-de-pele-multicamada",
    "Luvas de Pele Multicamada",
    "Multilayer Skin Gloves",
    2000,
    "compendium/rare-equipment/accessories/glove-lavender.png",
    "Você é imune a todas as condições.",
    "You are immune to all status effects.",
    [{ immune: "all" }]
  ),
  ACC(
    "cr-anel-de-cebolas",
    "Anel de Cebolas",
    "Onion Ring",
    2000,
    "compendium/rare-equipment/accessories/ring-green-red.png",
    "Enquanto estiver usando este acessório, aumente seu máximo de PV e máximo de PM em 2 para cada classe diferente que você tiver.",
    "While wearing this accessory, increase your maximum HP and maximum MP by 2 for each different Class you have.",
    [{ onionClasses: 2 }]
  ),
  ACC(
    "cr-anel-de-gelo",
    "Anel de Gelo",
    "Frost Ring",
    2500,
    "compendium/rare-equipment/accessories/ring-blue-white.png",
    "Você Absorve dano de gelo, mas é Vulnerável a dano de fogo.",
    "You Absorb ice damage, but are Vulnerable to fire damage.",
    [{ aff: ["ice", "ab"] }, { aff: ["fire", "vu"] }]
  ),
  ACC(
    "cr-anel-de-magma",
    "Anel de Magma",
    "Magma Ring",
    2500,
    "compendium/rare-equipment/accessories/ring-red-black.png",
    "Você Absorve dano de fogo, mas é Vulnerável a dano de gelo.",
    "You Absorb fire damage, but are Vulnerable to ice damage.",
    [{ aff: ["fire", "ab"] }, { aff: ["ice", "vu"] }]
  ),
  ACC(
    "cr-anel-do-ovo",
    "Anel do Ovo",
    "Egg Ring",
    3000,
    "compendium/rare-equipment/accessories/ring-blue-bronze.png",
    "Quando fica com 0 PV, você pode escolher resistir e, em vez disso, ficar com 1 PV. Se fizer isso, o anel se quebra (consertá-lo custa 2.000 zênites).",
    "When reduced to 0 HP, you may choose to remain at 1 HP instead; if you do, the ring breaks (repairing it costs 2,000 zenit).",
    [
      {
        promptOn: [
          "crisis",
          "Lembrete (Anel do Ovo): se chegar a 0 PV, você pode ficar com 1 PV (o anel se quebra).",
          "Reminder (Egg Ring): if reduced to 0 HP, you may stay at 1 HP instead (the ring breaks)."
        ]
      }
    ]
  )
]);
