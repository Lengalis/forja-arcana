// Armas Customizadas (formas básicas e evoluções raras) oficiais dos três Atlas:
// Alta Fantasia (pp. 109–113), Fantasia Natural (pp. 115–119) e Fantasia Tecnológica (pp. 115–119).

const FORM = ({ name, cat, range, attrs, acc = 0, dmg, dmgType = "physical", def = 0, mdef = 0, customs = [] }) => ({
  name,
  category: cat,
  type: range,
  attributes: { primary: attrs[0], secondary: attrs[1] },
  accuracy: acc,
  damage: { value: dmg, type: dmgType },
  def,
  mdef,
  customs
});

const CW = ({ id, book, pt, en, cost, martial, img, evolvesFrom = null, primary, secondary = null, qPt = "", qEn = "", fx = [], traits = [] }) => ({
  id,
  book,
  kind: "customWeapon",
  category: primary.category,
  pt,
  en,
  cost,
  martial,
  img,
  evolvesFrom,
  isTransforming: !!secondary,
  primary,
  secondary,
  qPt,
  qEn,
  fx,
  traits
});

export const CUSTOM_WEAPONS = Object.freeze([
  // =========================================================================
  // FANTASIA TECNOLÓGICA — ARMAS CUSTOMIZADAS (pp. 115–119)
  // =========================================================================
  CW({
    id: "tf-cw-gladius-shield",
    book: "techno",
    pt: "Escudo Gládio",
    en: "Gladius Shield",
    cost: 300,
    martial: true,
    img: "compendium/rare-equipment/weapons/sword-great.png",
    primary: FORM({ name: "Gladius Shield", cat: "sword", range: "melee", attrs: ["dex", "mig"], acc: 2, dmg: 10, def: 2, customs: ["accurate", "defenseBoost", "powerful"] })
  }),
  CW({
    id: "tf-cw-blazing-aegis",
    book: "techno",
    pt: "Égide Flamejante",
    en: "Blazing Aegis",
    cost: 2000,
    martial: true,
    evolvesFrom: "tf-cw-gladius-shield",
    img: "compendium/rare-equipment/weapons/sword-long-gold.png",
    primary: FORM({ name: "Blazing Aegis", cat: "sword", range: "melee", attrs: ["dex", "mig"], acc: 2, dmg: 14, dmgType: "fire", def: 2, customs: ["accurate", "defenseBoost", "powerful"] }),
    qPt: "Ao entrar no seu veículo pessoal em conflito, seus módulos de arma podem causar +5 de dano e converter todo o dano para fogo (não pode mudar) até você sair do veículo.",
    qEn: "When you enter your personal vehicle during a conflict, its weapon modules may deal 5 extra damage and change all damage to fire (cannot be changed) until you leave.",
    fx: [
      {
        promptOn: [
          "combatStart",
          "Égide Flamejante: ao entrar no veículo pessoal, seus módulos de arma podem ganhar +5 de dano e mudar todo dano para fogo!",
          "Blazing Aegis: when entering your personal vehicle, its weapon modules may deal +5 damage and convert all damage to fire!"
        ]
      }
    ]
  }),
  CW({
    id: "tf-cw-wallbreakers",
    book: "techno",
    pt: "Quebra-Muros",
    en: "Wallbreakers",
    cost: 300,
    martial: true,
    img: "compendium/rare-equipment/weapons/glove-black.png",
    primary: FORM({ name: "Wallbreakers", cat: "brawling", range: "melee", attrs: ["dex", "mig"], acc: 2, dmg: 10, def: 2, customs: ["accurate", "defenseBoost", "powerful"] })
  }),
  CW({
    id: "tf-cw-megaton-boots",
    book: "techno",
    pt: "Botas Megaton",
    en: "Megaton Boots",
    cost: 2100,
    martial: true,
    evolvesFrom: "tf-cw-wallbreakers",
    img: "compendium/rare-equipment/accessories/shoe-brown-tall.png",
    primary: FORM({ name: "Megaton Boots", cat: "brawling", range: "melee", attrs: ["dex", "mig"], acc: 2, dmg: 14, dmgType: "earth", def: 2, customs: ["accurate", "defenseBoost", "powerful"] }),
    qPt: "Criaturas atingidas por esta arma sofrem abalado.",
    qEn: "Creatures hit by this weapon suffer shaken.",
    fx: [{ onHitStatus: ["shaken", true] }]
  }),
  CW({
    id: "tf-cw-combustion-spinner",
    book: "techno",
    pt: "Pião de Combustão",
    en: "Combustion Spinner",
    cost: 300,
    martial: true,
    img: "compendium/weapons/chain-whip.png",
    primary: FORM({ name: "Combustion Spinner", cat: "flail", range: "melee", attrs: ["dex", "ins"], acc: 0, dmg: 7, dmgType: "fire", customs: ["elemental", "quick"] })
  }),
  CW({
    id: "tf-cw-infernal-twister",
    book: "techno",
    pt: "Torvelinho Infernal",
    en: "Infernal Twister",
    cost: 1600,
    martial: true,
    evolvesFrom: "tf-cw-combustion-spinner",
    img: "compendium/rare-equipment/weapons/flail-single-black.png",
    primary: FORM({ name: "Infernal Twister", cat: "flail", range: "melee", attrs: ["dex", "ins"], acc: 1, dmg: 11, dmgType: "fire", customs: ["elemental", "quick"] }),
    qPt: "Causa dano extra igual ao número de vezes que você atingiu uma ou mais criaturas com esta arma durante a cena atual.",
    qEn: "Deals extra damage equal to the number of times you hit one or more creatures with it during the current scene.",
    fx: [{ infernalClock: true }]
  }),
  CW({
    id: "tf-cw-ectorifle",
    book: "techno",
    pt: "Ectorifle",
    en: "Ectorifle",
    cost: 400,
    martial: true,
    img: "compendium/weapon-modules/rifle-module.png",
    primary: FORM({ name: "Forma I (Rifle)", cat: "firearm", range: "ranged", attrs: ["dex", "ins"], acc: 2, dmg: 10, customs: ["accurate", "powerful", "transforming"] }),
    secondary: FORM({ name: "Forma II (Refrator)", cat: "arcane", range: "ranged", attrs: ["dex", "ins"], acc: 2, dmg: 7, dmgType: "light", customs: ["accurate", "elemental", "transforming"] })
  }),
  CW({
    id: "tf-cw-asclepius",
    book: "techno",
    pt: "Asclépio",
    en: "Asclepius",
    cost: 1200,
    martial: true,
    evolvesFrom: "tf-cw-ectorifle",
    img: "compendium/rare-equipment/weapons/staff-wide-silver-red.png",
    primary: FORM({ name: "Forma I (Rifle)", cat: "firearm", range: "ranged", attrs: ["dex", "ins"], acc: 2, dmg: 14, customs: ["accurate", "powerful", "transforming"] }),
    secondary: FORM({ name: "Forma II (Refrator)", cat: "arcane", range: "ranged", attrs: ["dex", "ins"], acc: 2, dmg: 11, dmgType: "light", customs: ["accurate", "elemental", "transforming"] }),
    qPt: "Se você possui o poder Poder Curativo (Healing Power), seu Nível de Habilidade nele aumenta em 1 (máximo NH 3).",
    qEn: "If you have acquired the Healing Power Skill, your Skill Level in it is increased by 1 (max SL 3).",
    fx: []
  }),
  CW({
    id: "tf-cw-gearwrench",
    book: "techno",
    pt: "Chave-Engrenagem",
    en: "Gearwrench",
    cost: 300,
    martial: true,
    img: "compendium/weapons/iron-hammer.png",
    primary: FORM({ name: "Gearwrench", cat: "heavy", range: "melee", attrs: ["dex", "mig"], acc: 0, dmg: 12, def: 2, mdef: 2, customs: ["defenseBoost", "magicDefenseBoost", "powerful"] })
  }),
  CW({
    id: "tf-cw-fixer-grip",
    book: "techno",
    pt: "Chave Reparadora",
    en: "Fixer Grip",
    cost: 1000,
    martial: true,
    evolvesFrom: "tf-cw-gearwrench",
    img: "compendium/rare-equipment/weapons/hammer-black.png",
    primary: FORM({ name: "Fixer Grip", cat: "heavy", range: "melee", attrs: ["dex", "mig"], acc: 0, dmg: 16, def: 2, mdef: 2, customs: ["defenseBoost", "magicDefenseBoost", "powerful"] }),
    qPt: "No fim do seu turno em conflito, você pode fazer um construto que puder ver recuperar 5 PV.",
    qEn: "At the end of your turn during a conflict, you may have a construct you can see recover 5 Hit Points.",
    fx: [
      {
        promptOn: [
          "turnEnd",
          "Chave Reparadora: um construto visível pode recuperar 5 PV: @GAIN[5 hp]",
          "Fixer Grip: a visible construct may recover 5 HP: @GAIN[5 hp]"
        ]
      }
    ]
  }),
  CW({
    id: "tf-cw-blastpike",
    book: "techno",
    pt: "Pique-Morteiro",
    en: "Blastpike",
    cost: 300,
    martial: true,
    img: "compendium/weapon-modules/spear-module.png",
    primary: FORM({ name: "Blastpike", cat: "firearm", range: "melee", attrs: ["dex", "mig"], acc: 2, dmg: 10, def: 2, customs: ["accurate", "defenseBoost", "powerful"] })
  }),
  CW({
    id: "tf-cw-thundermaw",
    book: "techno",
    pt: "Fauce do Trovão",
    en: "Thundermaw",
    cost: 900,
    martial: true,
    evolvesFrom: "tf-cw-blastpike",
    img: "compendium/weapon-modules/cannon-module.png",
    primary: FORM({ name: "Thundermaw", cat: "firearm", range: "melee", attrs: ["dex", "mig"], acc: 2, dmg: 10, dmgType: "bolt", def: 2, customs: ["accurate", "defenseBoost", "powerful"] }),
    qPt: "Causa 5 de dano extra a feras e monstros.",
    qEn: "Deals 5 extra damage to beasts and monsters.",
    fx: [{ slayer: [["beast", "monster"], 5, true] }]
  }),
  CW({
    id: "tf-cw-overnight-caliber",
    book: "techno",
    pt: "Maleta de Calibre",
    en: "Overnight Caliber",
    cost: 400,
    martial: true,
    img: "compendium/rare-equipment/accessories/bag-brown-gold.png",
    primary: FORM({ name: "Forma I (Maleta)", cat: "brawling", range: "melee", attrs: ["dex", "mig"], acc: 0, dmg: 5, def: 2, mdef: 2, customs: ["defenseBoost", "magicDefenseBoost", "transforming"] }),
    secondary: FORM({ name: "Forma II (Pistola)", cat: "firearm", range: "ranged", attrs: ["dex", "mig"], acc: 2, dmg: 10, customs: ["accurate", "powerful", "transforming"] })
  }),
  CW({
    id: "tf-cw-cold-case",
    book: "techno",
    pt: "Caso Arquivado",
    en: "Cold Case",
    cost: 1600,
    martial: true,
    evolvesFrom: "tf-cw-overnight-caliber",
    img: "compendium/rare-equipment/weapons/pistol-eagle.png",
    primary: FORM({ name: "Forma I (Maleta)", cat: "brawling", range: "melee", attrs: ["dex", "mig"], acc: 0, dmg: 9, dmgType: "ice", def: 2, mdef: 2, customs: ["defenseBoost", "magicDefenseBoost", "transforming"] }),
    secondary: FORM({ name: "Forma II (Pistola)", cat: "firearm", range: "ranged", attrs: ["dex", "mig"], acc: 2, dmg: 14, dmgType: "ice", customs: ["accurate", "powerful", "transforming"] }),
    qPt: "Após realizar um teste de Precisão com esta arma, você recupera 1 PI para cada dado mostrando 8 ou mais.",
    qEn: "After you perform an Accuracy Check with this weapon, you regain 1 Inventory Point for each die showing 8 or higher.",
    fx: [
      {
        promptOn: [
          "checkLocal",
          "Caso Arquivado: recupere 1 PI para cada dado com valor 8 ou maior: @GAIN[1 ip]",
          "Cold Case: regain 1 IP for each die showing 8 or higher: @GAIN[1 ip]"
        ]
      }
    ]
  }),

  // =========================================================================
  // ALTA FANTASIA — ARMAS CUSTOMIZADAS (pp. 109–113)
  // =========================================================================
  CW({
    id: "hf-cw-dancing-knives",
    book: "high",
    pt: "Facas Dançantes",
    en: "Dancing Knives",
    cost: 400,
    martial: true,
    img: "compendium/rare-equipment/weapons/dagger-black.png",
    primary: FORM({ name: "Forma I (Adagas)", cat: "dagger", range: "melee", attrs: ["dex", "mig"], acc: 0, dmg: 5, customs: ["quick", "transforming"] }),
    secondary: FORM({ name: "Forma II (Correntes)", cat: "flail", range: "ranged", attrs: ["dex", "mig"], acc: 2, dmg: 10, customs: ["accurate", "powerful", "transforming"] })
  }),
  CW({
    id: "hf-cw-blazing-chains",
    book: "high",
    pt: "Correntes Flamejantes",
    en: "Blazing Chains",
    cost: 1200,
    martial: true,
    evolvesFrom: "hf-cw-dancing-knives",
    img: "compendium/rare-equipment/weapons/flail-single-black.png",
    primary: FORM({ name: "Forma I (Adagas)", cat: "dagger", range: "melee", attrs: ["dex", "mig"], acc: 0, dmg: 9, dmgType: "fire", customs: ["quick", "transforming"] }),
    secondary: FORM({ name: "Forma II (Correntes)", cat: "flail", range: "ranged", attrs: ["dex", "mig"], acc: 2, dmg: 14, dmgType: "fire", customs: ["accurate", "powerful", "transforming"] }),
    qPt: "Causa 5 de dano extra a demônios e mortos-vivos.",
    qEn: "Deals 5 extra damage to demons and undead.",
    fx: [{ slayer: [["demon", "undead"], 5, true] }]
  }),
  CW({
    id: "hf-cw-grimoire-of-force",
    book: "high",
    pt: "Grimório da Força",
    en: "Grimoire of Force",
    cost: 300,
    martial: true,
    img: "compendium/weapons/tome.png",
    primary: FORM({ name: "Grimoire of Force", cat: "arcane", range: "ranged", attrs: ["dex", "ins"], acc: 0, dmg: 5, mdef: 2, customs: ["magicDefenseBoost", "quick"] })
  }),
  CW({
    id: "hf-cw-grimoire-of-wind",
    book: "high",
    pt: "Grimório do Vento",
    en: "Grimoire of Wind",
    cost: 1200,
    martial: true,
    evolvesFrom: "hf-cw-grimoire-of-force",
    img: "compendium/rare-equipment/weapons/spellbook-ornamental-black.png",
    primary: FORM({ name: "Grimoire of Wind", cat: "arcane", range: "ranged", attrs: ["dex", "ins"], acc: 1, dmg: 9, dmgType: "air", mdef: 2, customs: ["magicDefenseBoost", "quick"] }),
    qPt: "Você é imune à condição lento.",
    qEn: "You are immune to slow.",
    fx: [{ immune: "slow" }]
  }),
  CW({
    id: "hf-cw-hoplites-axe",
    book: "high",
    pt: "Machado do Hoplita",
    en: "Hoplite's Axe",
    cost: 400,
    martial: true,
    img: "compendium/weapons/heavy-spear.png",
    primary: FORM({ name: "Forma I (Lança)", cat: "spear", range: "melee", attrs: ["dex", "mig"], acc: 2, dmg: 5, def: 2, customs: ["accurate", "defenseBoost", "transforming"] }),
    secondary: FORM({ name: "Forma II (Machado)", cat: "heavy", range: "melee", attrs: ["dex", "mig"], acc: 0, dmg: 14, dmgType: "bolt", customs: ["elemental", "powerful", "transforming"] })
  }),
  CW({
    id: "hf-cw-dragonspine",
    book: "high",
    pt: "Espinha de Dragão",
    en: "Dragonspine",
    cost: 1600,
    martial: true,
    evolvesFrom: "hf-cw-hoplites-axe",
    img: "compendium/rare-equipment/weapons/spear-bluelight.png",
    primary: FORM({ name: "Forma I (Lança)", cat: "spear", range: "melee", attrs: ["dex", "mig"], acc: 2, dmg: 9, def: 2, customs: ["accurate", "defenseBoost", "transforming"] }),
    secondary: FORM({ name: "Forma II (Machado)", cat: "heavy", range: "melee", attrs: ["dex", "mig"], acc: 0, dmg: 18, dmgType: "bolt", customs: ["elemental", "powerful", "transforming"] }),
    qPt: "Você ganha Resistência a dano de fogo e de gelo.",
    qEn: "You gain Resistance to fire and ice damage.",
    fx: [{ aff: ["fire", "rs"] }, { aff: ["ice", "rs"] }]
  }),
  CW({
    id: "hf-cw-guardian-claymore",
    book: "high",
    pt: "Claymore Guardiã",
    en: "Guardian Claymore",
    cost: 300,
    martial: true,
    img: "compendium/weapons/greatsword.png",
    primary: FORM({ name: "Guardian Claymore", cat: "sword", range: "melee", attrs: ["dex", "mig"], acc: 0, dmg: 10, def: 2, mdef: 2, customs: ["defenseBoost", "magicDefenseBoost", "powerful"] })
  }),
  CW({
    id: "hf-cw-queenswarden",
    book: "high",
    pt: "Guardiã da Rainha",
    en: "Queenswarden",
    cost: 2700,
    martial: true,
    evolvesFrom: "hf-cw-guardian-claymore",
    img: "compendium/rare-equipment/weapons/sword-great.png",
    primary: FORM({ name: "Queenswarden", cat: "sword", range: "melee", attrs: ["dex", "mig"], acc: 1, dmg: 14, dmgType: "light", def: 2, mdef: 2, customs: ["defenseBoost", "magicDefenseBoost", "powerful"] }),
    qPt: "Concede +1 adicional em Defesa e Defesa Mágica (total +3 Defesa e +3 Def.M com as customizações).",
    qEn: "Grants an additional +1 bonus to both Defense and Magic Defense (total +3 Defense and +3 Magic Defense).",
    fx: [{ def: 1 }, { mdef: 1 }]
  }),
  CW({
    id: "hf-cw-somber-memory",
    book: "high",
    pt: "Memória Sombria",
    en: "Somber Memory",
    cost: 300,
    martial: true,
    img: "compendium/weapons/crossbow.png",
    primary: FORM({ name: "Somber Memory", cat: "bow", range: "ranged", attrs: ["dex", "ins"], acc: 2, dmg: 10, mdef: 2, customs: ["accurate", "magicDefenseBoost", "powerful"] })
  }),
  CW({
    id: "hf-cw-angelslayer",
    book: "high",
    pt: "Mata-Anjos",
    en: "Angelslayer",
    cost: 1600,
    martial: true,
    evolvesFrom: "hf-cw-somber-memory",
    img: "compendium/rare-equipment/weapons/crossbow-copperlight.png",
    primary: FORM({ name: "Angelslayer", cat: "bow", range: "ranged", attrs: ["dex", "ins"], acc: 2, dmg: 14, dmgType: "dark", mdef: 2, customs: ["accurate", "magicDefenseBoost", "powerful"] }),
    qPt: "Quando atinge um alvo voador com esta arma, você pode forçá-lo a pousar imediatamente.",
    qEn: "When you hit a flying target with this weapon, you may force them to land immediately.",
    fx: [
      {
        promptOn: [
          "hitFlying",
          "Mata-Anjos: alvo voador atingido — você pode forçá-lo a pousar imediatamente!",
          "Angelslayer: flying target hit — you may force them to land immediately!"
        ]
      }
    ]
  }),
  CW({
    id: "hf-cw-cannon-gauntlets",
    book: "high",
    pt: "Manoplas Canhão",
    en: "Cannon Gauntlets",
    cost: 400,
    martial: true,
    img: "compendium/rare-equipment/weapons/glove-black.png",
    primary: FORM({ name: "Forma I (Manoplas)", cat: "brawling", range: "melee", attrs: ["dex", "mig"], acc: 0, dmg: 5, customs: ["quick", "transforming"] }),
    secondary: FORM({ name: "Forma II (Canhão Curto)", cat: "firearm", range: "melee", attrs: ["dex", "mig"], acc: 2, dmg: 10, customs: ["accurate", "powerful", "transforming"] })
  }),
  CW({
    id: "hf-cw-groundsplitters",
    book: "high",
    pt: "Rachadoras de Solo",
    en: "Groundsplitters",
    cost: 2000,
    martial: true,
    evolvesFrom: "hf-cw-cannon-gauntlets",
    img: "compendium/rare-equipment/accessories/glove-bronze.png",
    primary: FORM({ name: "Forma I (Manoplas)", cat: "brawling", range: "melee", attrs: ["dex", "mig"], acc: 0, dmg: 5, dmgType: "earth", customs: ["quick", "transforming"] }),
    secondary: FORM({ name: "Forma II (Canhão Curto)", cat: "firearm", range: "melee", attrs: ["dex", "mig"], acc: 2, dmg: 10, dmgType: "earth", customs: ["accurate", "powerful", "transforming"] }),
    qPt: "Criaturas atingidas por esta arma sofrem atordoado.",
    qEn: "Creatures hit by this weapon suffer dazed.",
    fx: [{ onHitStatus: ["dazed", true] }]
  }),
  CW({
    id: "hf-cw-giant-shuriken",
    book: "high",
    pt: "Shuriken Gigante",
    en: "Giant Shuriken",
    cost: 300,
    martial: true,
    img: "compendium/weapons/shuriken.png",
    primary: FORM({ name: "Giant Shuriken", cat: "thrown", range: "ranged", attrs: ["dex", "ins"], acc: 2, dmg: 10, def: 2, customs: ["accurate", "defenseBoost", "powerful"] })
  }),
  CW({
    id: "hf-cw-pale-presence",
    book: "high",
    pt: "Presença Pálida",
    en: "Pale Presence",
    cost: 1600,
    martial: true,
    evolvesFrom: "hf-cw-giant-shuriken",
    img: "compendium/rare-equipment/accessories/star-iron.png",
    primary: FORM({ name: "Pale Presence", cat: "thrown", range: "ranged", attrs: ["dex", "ins"], acc: 2, dmg: 14, dmgType: "ice", def: 2, customs: ["accurate", "defenseBoost", "powerful"] }),
    qPt: "Ataques com esta arma têm multi (2).",
    qEn: "Attacks with this weapon have multi (2).",
    fx: [{ multi: 2 }]
  }),

  // =========================================================================
  // FANTASIA NATURAL — ARMAS CUSTOMIZADAS (pp. 115–119)
  // =========================================================================
  CW({
    id: "nf-cw-stake-driver",
    book: "natural",
    pt: "Bate-Estacas",
    en: "Stake Driver",
    cost: 300,
    martial: true,
    img: "compendium/weapons/heavy-spear.png",
    primary: FORM({ name: "Stake Driver", cat: "spear", range: "melee", attrs: ["dex", "ins"], acc: 2, dmg: 10, def: 2, customs: ["accurate", "defenseBoost", "powerful"] })
  }),
  CW({
    id: "nf-cw-autoscrapper",
    book: "natural",
    pt: "Sucateador Automático",
    en: "Autoscrapper",
    cost: 1400,
    martial: true,
    evolvesFrom: "nf-cw-stake-driver",
    img: "compendium/rare-equipment/weapons/spear-green.png",
    primary: FORM({ name: "Autoscrapper", cat: "spear", range: "melee", attrs: ["dex", "ins"], acc: 2, dmg: 14, dmgType: "earth", def: 2, customs: ["accurate", "defenseBoost", "powerful"] }),
    qPt: "Quando reduz um inimigo a 0 PV com esta arma, ganha um material escolhido pelo Mestre valendo até 【seu nível de Inventor × 100】 zênites.",
    qEn: "When you reduce an enemy to 0 HP with this weapon, gain a material worth up to 【your Tinkerer level × 100】 zenit.",
    fx: [
      {
        promptOn: [
          "hitLocal",
          "Sucateador Automático: se reduziu o inimigo a 0 PV, ganhe um material valendo até 【nível de Inventor × 100】 zênites!",
          "Autoscrapper: if you reduced the enemy to 0 HP, gain a material worth up to 【Tinkerer level × 100】 zenit!"
        ]
      }
    ]
  }),
  CW({
    id: "nf-cw-brass-key",
    book: "natural",
    pt: "Chave de Latão",
    en: "Brass Key",
    cost: 300,
    martial: false,
    img: "compendium/rare-equipment/weapons/staff-wooden-yellow.png",
    primary: FORM({ name: "Brass Key", cat: "arcane", range: "ranged", attrs: ["dex", "ins"], acc: 2, dmg: 7, dmgType: "bolt", def: 2, customs: ["accurate", "defenseBoost", "elemental"] })
  }),
  CW({
    id: "nf-cw-oxidized-key",
    book: "natural",
    pt: "Chave Oxidada",
    en: "Oxidized Key",
    cost: 800,
    martial: false,
    evolvesFrom: "nf-cw-brass-key",
    img: "compendium/rare-equipment/weapons/staff-frostbite.png",
    primary: FORM({ name: "Oxidized Key", cat: "arcane", range: "ranged", attrs: ["dex", "ins"], acc: 2, dmg: 7, dmgType: "bolt", def: 2, customs: ["accurate", "defenseBoost", "elemental"] }),
    qPt: "Todo dano causado por seus feitiços torna-se ar e seu tipo não pode mudar. Quando um aliado na cena usa Guarda, você pode trocar esta chave por outra na mochila.",
    qEn: "All damage dealt by your spells becomes air and cannot change. When an ally performs Guard, you may swap this key with another in your backpack.",
    fx: [{ overrideSpellType: ["air", true] }]
  }),
  CW({
    id: "nf-cw-rosenschwert",
    book: "natural",
    pt: "Rosenschwert",
    en: "Rosenschwert",
    cost: 300,
    martial: true,
    img: "compendium/weapons/greatsword.png",
    primary: FORM({ name: "Rosenschwert", cat: "sword", range: "melee", attrs: ["dex", "ins"], acc: 2, dmg: 10, mdef: 2, customs: ["accurate", "magicDefenseBoost", "powerful"] })
  }),
  CW({
    id: "nf-cw-crescent-scissors",
    book: "natural",
    pt: "Tesouras Crescentes",
    en: "Crescent Scissors",
    cost: 1000,
    martial: true,
    evolvesFrom: "nf-cw-rosenschwert",
    img: "compendium/rare-equipment/weapons/sword-swipe.png",
    primary: FORM({ name: "Crescent Scissors", cat: "sword", range: "melee", attrs: ["dex", "ins"], acc: 2, dmg: 10, dmgType: "light", mdef: 2, customs: ["accurate", "magicDefenseBoost", "powerful"] }),
    qPt: "Quando você usa o poder Enxerto (Graft), pode apagar 1 seção do seu Relógio de Crescimento.",
    qEn: "When you use the Graft Skill, you may erase 1 section of your Growth Clock.",
    fx: [
      {
        promptOn: [
          "skill:graft",
          "Tesouras Crescentes: ao usar Enxerto, você pode apagar 1 seção do seu Relógio de Crescimento.",
          "Crescent Scissors: when using Graft, you may erase 1 section of your Growth Clock."
        ]
      }
    ]
  }),
  CW({
    id: "nf-cw-eyre",
    book: "natural",
    pt: "Eyre",
    en: "Eyre",
    cost: 400,
    martial: true,
    img: "compendium/rare-equipment/weapons/rapier.png",
    primary: FORM({ name: "Forma I (Guarda-Chuva)", cat: "dagger", range: "melee", attrs: ["dex", "ins"], acc: 0, dmg: 5, def: 2, mdef: 2, customs: ["defenseBoost", "magicDefenseBoost", "transforming"] }),
    secondary: FORM({ name: "Forma II (Disparo)", cat: "firearm", range: "ranged", attrs: ["dex", "ins"], acc: 2, dmg: 10, customs: ["accurate", "powerful", "transforming"] })
  }),
  CW({
    id: "nf-cw-earnshaw",
    book: "natural",
    pt: "Earnshaw",
    en: "Earnshaw",
    cost: 1000,
    martial: true,
    evolvesFrom: "nf-cw-eyre",
    img: "compendium/rare-equipment/weapons/dagger-black.png",
    primary: FORM({ name: "Forma I (Guarda-Chuva)", cat: "dagger", range: "melee", attrs: ["dex", "ins"], acc: 0, dmg: 9, dmgType: "dark", def: 2, mdef: 2, customs: ["defenseBoost", "magicDefenseBoost", "transforming"] }),
    secondary: FORM({ name: "Forma II (Disparo)", cat: "firearm", range: "ranged", attrs: ["dex", "ins"], acc: 2, dmg: 14, dmgType: "dark", customs: ["accurate", "powerful", "transforming"] }),
    qPt: "Enquanto um aliado com quem você tem Laço de afeto estiver na cena, o dano causado por esta arma ignora Imunidades e Resistências.",
    qEn: "As long as an ally you have a Bond of affection towards is present on the scene, damage dealt by this weapon ignores Immunities and Resistances.",
    fx: [{ pierce: [["ignore-resistances", "ignore-immunities"], { local: true }] }],
    traits: ["ignore-resistances", "ignore-immunities"]
  }),
  CW({
    id: "nf-cw-gastraphetes",
    book: "natural",
    pt: "Gastraphetes",
    en: "Gastraphetes",
    cost: 300,
    martial: true,
    img: "compendium/weapons/crossbow.png",
    primary: FORM({ name: "Gastraphetes", cat: "bow", range: "ranged", attrs: ["dex", "mig"], acc: 2, dmg: 10, def: 2, customs: ["accurate", "defenseBoost", "powerful"] })
  }),
  CW({
    id: "nf-cw-helepolis",
    book: "natural",
    pt: "Helepolis",
    en: "Helepolis",
    cost: 1600,
    martial: true,
    evolvesFrom: "nf-cw-gastraphetes",
    img: "compendium/rare-equipment/weapons/crossbow-copperlight.png",
    primary: FORM({ name: "Helepolis", cat: "bow", range: "ranged", attrs: ["dex", "mig"], acc: 2, dmg: 14, dmgType: "fire", def: 2, customs: ["accurate", "defenseBoost", "powerful"] }),
    qPt: "Causa 5 de dano extra a criaturas sofrendo lento.",
    qEn: "Deals 5 extra damage to creatures suffering from slow.",
    fx: [{ vsEffectDmg: ["slow", 5, true] }]
  }),
  CW({
    id: "nf-cw-copper-rattles",
    book: "natural",
    pt: "Chocalhos de Cobre",
    en: "Copper Rattles",
    cost: 400,
    martial: true,
    img: "compendium/weapons/chain-whip.png",
    primary: FORM({ name: "Forma I (Chocalhos)", cat: "brawling", range: "melee", attrs: ["dex", "mig"], acc: 0, dmg: 5, customs: ["quick", "transforming"] }),
    secondary: FORM({ name: "Forma II (Correntes)", cat: "flail", range: "melee", attrs: ["dex", "mig"], acc: 0, dmg: 12, dmgType: "ice", customs: ["elemental", "powerful", "transforming"] })
  }),
  CW({
    id: "nf-cw-water-toll",
    book: "natural",
    pt: "Sino das Águas",
    en: "Water Toll",
    cost: 1500,
    martial: true,
    evolvesFrom: "nf-cw-copper-rattles",
    img: "compendium/rare-equipment/weapons/flail-triple-green.png",
    primary: FORM({ name: "Forma I (Chocalhos)", cat: "brawling", range: "melee", attrs: ["dex", "mig"], acc: 0, dmg: 9, customs: ["quick", "transforming"] }),
    secondary: FORM({ name: "Forma II (Correntes)", cat: "flail", range: "melee", attrs: ["dex", "mig"], acc: 0, dmg: 16, dmgType: "ice", customs: ["elemental", "powerful", "transforming"] }),
    qPt: "Após resolver uma de suas invocações de água, você pode realizar um ataque gratuito com esta arma (trate RA como 0 no cálculo do dano).",
    qEn: "After you resolve one of your water invocations, you may perform a free attack with this weapon (treat High Roll as 0 for damage).",
    fx: [
      {
        promptOn: [
          "feature:invocation",
          "Sino das Águas: se foi uma invocação de água, faça 1 ataque gratuito com esta arma (RA = 0)!",
          "Water Toll: if this was a water invocation, perform 1 free attack with this weapon (HR = 0)!"
        ]
      }
    ]
  }),
  CW({
    id: "nf-cw-shovelpick",
    book: "natural",
    pt: "Pá-Picareta",
    en: "Shovelpick",
    cost: 300,
    martial: true,
    img: "compendium/weapons/waraxe.png",
    primary: FORM({ name: "Shovelpick", cat: "heavy", range: "melee", attrs: ["dex", "mig"], acc: 2, dmg: 12, def: 2, customs: ["accurate", "defenseBoost", "powerful"] })
  }),
  CW({
    id: "nf-cw-vanguard-spade",
    book: "natural",
    pt: "Pá da Vanguarda",
    en: "Vanguard Spade",
    cost: 1300,
    martial: true,
    evolvesFrom: "nf-cw-shovelpick",
    img: "compendium/rare-equipment/weapons/hammer-black.png",
    primary: FORM({ name: "Vanguard Spade", cat: "heavy", range: "melee", attrs: ["dex", "mig"], acc: 2, dmg: 16, def: 2, customs: ["accurate", "defenseBoost", "powerful"] }),
    qPt: "Você ganha Resistência a dano de terra. Além disso, quando sofre dano de terra, você ganha 50 zênites e recupera 1 PI.",
    qEn: "You gain Resistance to earth damage. Additionally, when you suffer earth damage, you gain 50 zenit and regain 1 Inventory Point.",
    fx: [{ aff: ["earth", "rs"] }, { struckGain: ["zenit", 50, { damageType: "earth" }] }, { struckGain: ["ip", 1, { damageType: "earth" }] }]
  })
]);
