// Artefatos oficiais de Fabula Ultima (exclusivos do Mestre na Forja):
// Livro Básico (pp. 288–291), Alta Fantasia (pp. 83–87), Fantasia Natural (pp. 89–93) e Fantasia Tecnológica (pp. 89–93).

const ART = (book, id, pt, en, img, element, qPt, qEn, fx = []) => ({
  id,
  book,
  kind: "artifact",
  pt,
  en,
  cost: 0,
  element,
  img,
  qPt,
  qEn,
  fx
});

export const ARTIFACTS = Object.freeze([
  // === LIVRO BÁSICO (pp. 288–291) ===
  ART(
    "core",
    "art-astroscopio",
    "Astroscópio",
    "Astroscope",
    "compendium/rare-equipment/accessories/orb-elemental-radiance.png",
    "air",
    "Manipula o ciclo dia/noite e o clima em um raio de 1 dia de viagem (como rituais de Entropismo ou Elementalismo sem gastar PM).",
    "Manipulates day/night cycle and weather within 1 day's travel (like Entropism or Elementalism rituals without spending MP)."
  ),
  ART(
    "core",
    "art-sangue-preto",
    "Sangue Preto",
    "Black Blood",
    "compendium/rare-equipment/accessories/potion-green-tall.png",
    "dark",
    "Quem bebe este líquido oleoso não retorna ao rio das almas ao morrer: sua consciência etérea permanece vinculada ao mundo dos vivos.",
    "Whoever drinks this viscous black substance does not return to the stream of souls upon death, remaining bound to the living world."
  ),
  ART(
    "core",
    "art-zenite-do-morto",
    "Zênite do Morto",
    "Dead Man's Zenit",
    "compendium/ui/coins_5.png",
    "dark",
    "Moeda de ouro indestrutível com uma caveira no verso; lendas dizem que seu portador pode comandar piratas fantasmagóricos em troca da própria alma.",
    "An indestructible gold coin bearing a skull; legends say its bearer can command an army of ghostly pirates in exchange for their soul."
  ),
  ART(
    "core",
    "art-pena-final",
    "Pena Final",
    "Final Feather",
    "compendium/rare-equipment/accessories/rainbow-petal.png",
    "light",
    "Pena arco-íris que, ao ser esmagada e destruída em pó de luz, é capaz de ressuscitar uma criatura morta recentemente.",
    "An iridescent feather that can be crushed and destroyed into glowing dust capable of resurrecting a recently deceased creature."
  ),
  ART(
    "core",
    "art-elmo-dos-pensamentos",
    "Elmo dos Pensamentos",
    "Helm of Thoughts",
    "compendium/rare-equipment/accessories/helmet-full-bronze.png",
    "dark",
    "Permite sentir emoções e pensamentos superficiais ao redor; gastando uma ação, lê os pensamentos de uma criatura sem que ela perceba.",
    "Senses nearby surface emotions and thoughts; spend an action to read a creature's mind without them realizing."
  ),
  ART(
    "core",
    "art-bastao-da-terra-ascendente",
    "Bastão da Terra Ascendente",
    "Rod of the Rising Earth",
    "compendium/rare-equipment/weapons/staff-wooden-yellow.png",
    "earth",
    "Feito de oricalco com espíritos da terra cristalizados; no centro do Anel de Oricalco, ergue e faz flutuar massas inteiras de terra.",
    "Made of orichalcum housing crystallized earth spirits; placed in the Ring of Orichalcum, lifts entire landmasses into the sky."
  ),
  ART(
    "core",
    "art-rasga-almas",
    "Rasga-Almas",
    "Soulrender",
    "compendium/rare-equipment/weapons/sword-swipe.png",
    "dark",
    "Lâmina quebrada capaz de isolar e cortar uma consciência do rio das almas (efeito de Ritualismo de potência extrema).",
    "A broken blade able to isolate and sever a consciousness from the stream of souls (Ritualism effect of extreme potency)."
  ),
  ART(
    "core",
    "art-tomo-do-portao",
    "Tomo do Portão",
    "Tome of the Gate",
    "compendium/rare-equipment/weapons/spellbook-ornamental-black.png",
    "dark",
    "Sob a luz da lua cheia, a tinta carmim se ergue em tentáculos e rasga a realidade, abrindo um caminho para o Cosmos até o amanhecer.",
    "Under the full moon, crimson ink rises into reality-tearing tentacles, opening a path to the Cosmos until dawn."
  ),
  ART(
    "core",
    "art-fragmento-de-voz",
    "Fragmento de Voz",
    "Voice Shard",
    "compendium/rare-equipment/accessories/crystal-whitecool.png",
    "light",
    "Cristal que sussurra sabedoria de deuses esquecidos ou de outra era apenas para quem o segura.",
    "A vitreous crystal whispering wisdom of forgotten gods or another era exclusively to whoever holds it."
  ),
  ART(
    "core",
    "art-varinha-dos-ermos",
    "Varinha dos Ermos",
    "Wand of the Wilds",
    "compendium/weapons/staff.png",
    "earth",
    "Use uma ação para transformar uma criatura voluntária (ou a si mesmo) em uma pequena fera, ou reverter a transformação.",
    "Spend an action to transform a willing creature (including yourself) into a small beast, or revert the transformation."
  ),
  ART(
    "core",
    "art-escama-do-vento",
    "Escama do Vento",
    "Wind Scale",
    "compendium/rare-equipment/accessories/crystal-gold.png",
    "air",
    "Concede a habilidade de voar e levitar à vontade enquanto permanecer em contato com a pele (uso prolongado altera a fisiologia).",
    "Grants the ability to fly and levitate at will while touching the skin (prolonged contact permanently alters physiology)."
  ),

  // === ALTA FANTASIA (pp. 83–87) ===
  ART(
    "high",
    "art-armor-of-supremacy",
    "Armadura da Supremacia",
    "Armor of Supremacy",
    "compendium/rare-equipment/armor/armor-avenger.png",
    "fire",
    "Armadura negra senciente com cabeça de dragão: após formar vínculo, use uma ação para causar dano pesado de fogo ignorando Imunidades e Resistências.",
    "Sentient black dragon armor: once bonded, use an action to inflict heavy fire damage ignoring Immunities and Resistances.",
    [
      {
        promptOn: [
          "combatStart",
          "Armadura da Supremacia: use uma ação para desferir sopro dracônico (dano pesado de fogo ignorando Imunidades e Resistências): @DMG[heavy fire]",
          "Armor of Supremacy: use an action to inflict heavy fire damage ignoring Immunities and Resistances: @DMG[heavy fire]"
        ]
      }
    ]
  ),
  ART(
    "high",
    "art-behemoths-heart",
    "Coração de Behemoth",
    "Behemoth's Heart",
    "compendium/rare-equipment/accessories/orb-elemental-fire.png",
    "fire",
    "Coração preservado do Senhor dos Dragões; concede a quem conquistar sua aprovação o poder de se transformar em dragão.",
    "Preserved heart of the Lord of Dragons; grants those approved by its spirit the ability to transform into a dragon."
  ),
  ART(
    "high",
    "art-chalice-of-youth",
    "Cálice da Juventude",
    "Chalice of Youth",
    "compendium/rare-equipment/accessories/amulet-pendant-red.png",
    "light",
    "Rejuvenesce quem dele bebe por alguns dias, mas a gema carmesim absorve e distorce gradualmente suas emoções.",
    "Rejuvenates whoever drinks from it for a few days, while its crimson gem twists and absorbs their emotions."
  ),
  ART(
    "high",
    "art-elemental-stones",
    "Pedras Elementais",
    "Elemental Stones",
    "compendium/rare-equipment/accessories/amulet-goldring-prismatic.png",
    "air",
    "Quatro pedras (água, fogo, terra, ar) que permitem Rituais de Elementalismo sem gastar PM e sem teste de Magia; juntas revelam o Quinto Elemento.",
    "Four stones (water, fire, earth, air) allowing Elementalism Rituals without MP or Magic Checks; combined they unlock the Fifth Element."
  ),
  ART(
    "high",
    "art-emarillion",
    "Emarillion",
    "Emarillion",
    "compendium/weapons/tome.png",
    "light",
    "Tomo encadernado em couro vermelho que transcreve instantaneamente toda a história do universo — escolhendo quem pode suportar lê-lo.",
    "A red leather tome that instantaneously transcribes all events across universal history, choosing who is allowed to read it."
  ),
  ART(
    "high",
    "art-eye-of-awakening",
    "Olho do Despertar",
    "Eye of Awakening",
    "compendium/rare-equipment/accessories/crystal-green.png",
    "light",
    "Aloja-se na testa como terceiro olho: concede ao portador um Poder Heroico de uma de suas Classes dominadas.",
    "Lodges in the forehead as a third eye, granting a Heroic Skill normally available to one of the owner's mastered Classes."
  ),
  ART(
    "high",
    "art-lantern-of-discovery",
    "Lanterna da Descoberta",
    "Lantern of Discovery",
    "compendium/rare-equipment/accessories/orb-elemental-radiance.png",
    "fire",
    "Chama inextinguível que traduz instantaneamente qualquer texto, símbolo ou glifo banhado por sua luz.",
    "An undying flame that translates any text, word, or glyph bathed in its light in dancing flames."
  ),
  ART(
    "high",
    "art-mirror-of-appearances",
    "Espelho das Aparências",
    "Mirror of Appearances",
    "compendium/rare-equipment/accessories/medallion-gold.png",
    "light",
    "Permite ao portador alterar livremente suas feições, tornando-se idêntico a outra pessoa.",
    "Allows the owner to freely change their features, becoming identical to another person."
  ),
  ART(
    "high",
    "art-orichalcum-chess",
    "Xadrez de Oricalco",
    "Orichalcum Chess",
    "compendium/rare-equipment/accessories/medallion-gray.png",
    "earth",
    "Tabuleiro com 6 peças de oricalco; após vinculação ritualística, invoca uma criatura por vez (como o Cavaleiro ou a Rainha).",
    "An ebony chessboard with 6 indestructible orichalcum pieces; once bound via Ritualism, summons one piece at a time as a servant creature."
  ),
  ART(
    "high",
    "art-red-lion-key",
    "Chave do Leão Vermelho",
    "Red Lion Key",
    "compendium/rare-equipment/accessories/amulet-goldring-red.png",
    "fire",
    "Chave-mestra universal que abre acesso a um salão seguro para descanso e, através das portas laterais, viaja para outros destinos (como Entropismo sem PM).",
    "Universal master key opening a safe resting hall whose side doors travel elsewhere (like an Entropism Ritual with no MP cost)."
  ),
  ART(
    "high",
    "art-soulpiercing-spectacles",
    "Óculos Perfura-Almas",
    "Soulpiercing Spectacles",
    "compendium/rare-equipment/accessories/crystal-blue.png",
    "ice",
    "Use uma ação de Poder para revelar integralmente o perfil, habilidades, história e segredos de uma criatura viva (enquanto desperta uma presença alienígena).",
    "Use a Skill action to reveal everything about a living creature, including its entire NPC profile and darkest secrets."
  ),
  ART(
    "high",
    "art-tiara-of-control",
    "Tiara do Controle",
    "Tiara of Control",
    "compendium/rare-equipment/accessories/amulet-goldring-prismatic.png",
    "light",
    "Permite controlar mentes de seres vivos, mas a divindade tirânica selada nas joias ameaça substituir a consciência do portador.",
    "Allows mind control over living beings, though the ancient deity within its jewels seeks to replace the wearer's consciousness."
  ),
  ART(
    "high",
    "art-time-wand",
    "Varinha do Tempo",
    "Time Wand",
    "compendium/rare-equipment/weapons/staff-sceptre-white.png",
    "bolt",
    "Move um objeto ou ser vivo para frente ou para trás no tempo (Ritual de Entropismo de potência extrema e área grande, sem gastar PM).",
    "Moves a target back and forth through time (Entropism Ritual of extreme power and large area, requiring no MP)."
  ),
  ART(
    "high",
    "art-timebreaker-bracers",
    "Braçadeiras Quebra-Tempo",
    "Timebreaker Bracers",
    "compendium/rare-equipment/accessories/glove-bronze.png",
    "bolt",
    "Use uma ação para parar o tempo fora de uma esfera para até 2 criaturas realizarem 1 ação/teste; cada uso reduz permanentemente PV e PM máximos em 5 (1× por cena).",
    "Use an action to stop time outside a sphere for up to 2 creatures (1 action/check each); permanently reduces max HP and MP by 5 per use (once/scene)."
  ),
  ART(
    "high",
    "art-wine-of-sorrow",
    "Vinho da Tristeza",
    "Wine of Sorrow",
    "compendium/rare-equipment/accessories/potion-green-tall.png",
    "poison",
    "Licor rubro-sangue letal que dissolve a alma de quem o bebe conscientemente — lendas dizem que um sobrevivente se tornaria divino.",
    "Deadly blood-red liquor that dissolves the soul of anyone who drinks it consciously; legends say surviving grants godhood."
  ),

  // === FANTASIA NATURAL (pp. 89–93) ===
  ART(
    "natural",
    "art-cardinal-kylix",
    "Cílice Cardeal",
    "Cardinal Kylix",
    "compendium/rare-equipment/accessories/orb-elemental-water.png",
    "ice",
    "Taça metálica gélida da Civilização das Estátuas, capaz de extinguir e domesticar a fúria das forças elementais.",
    "Freezing shallow metal cup of the Statue Civilization capable of extinguishing and pacifying elemental forces."
  ),
  ART(
    "natural",
    "art-egg-of-illuyanka",
    "Ovo de Illuyanka",
    "Egg of Illuyanka",
    "compendium/rare-equipment/accessories/orb-fossil.png",
    "earth",
    "Último ovo dos lendários dragões da Floresta de Cedro, guardado pelos ascetas do Clã Capa-Amarela.",
    "Last egg of the mighty draconic Illuyanka of Cedar Forest, preserved in anticipation of an ancient prophecy."
  ),
  ART(
    "natural",
    "art-gemshorn-of-tranquility",
    "Chifre da Tranquilidade",
    "Gemshorn of Tranquility",
    "compendium/rare-equipment/accessories/claw-white.png",
    "air",
    "Flauta de chifre que acalma medo e fúria de feras, monstros e plantas (Ritual de Quimerismo/Espiritismo sem PM ou teste; requer Relógio em conflito).",
    "A horn flute that soothes fear and rage of beasts, monsters, and plants (Chimerism/Spiritism Ritual with no MP or Check; needs a Clock in conflict)."
  ),
  ART(
    "natural",
    "art-havenbell",
    "Sino do Refúgio",
    "Havenbell",
    "compendium/rare-equipment/accessories/medallion-gold.png",
    "light",
    "Ao tocar, invoca uma casa segura protegida por uma silkie para descanso completo; ao fim, role 1d6 (1–2: ela faz um pedido bizarro).",
    "Ringing summons a safe rustic house guarded by a silkie for resting; at rest's end roll 1d6 (1–2: satisfy her bizarre request or lose the bell)."
  ),
  ART(
    "natural",
    "art-keys-of-the-harmonist",
    "Chaves do Harmonista",
    "Keys of the Harmonist",
    "compendium/rare-equipment/accessories/ring-blue-bronze.png",
    "light",
    "Anel de prata com nove chaves capazes de despertar espíritos animais como Arcanos invocáveis por qualquer membro do grupo.",
    "Silver ring with nine keys able to reawaken animal spirits as Arcana summonable by any member of the group (one at a time)."
  ),
  ART(
    "natural",
    "art-moon-mirror",
    "Espelho da Lua",
    "Moon Mirror",
    "compendium/rare-equipment/accessories/crystal-whitecool.png",
    "light",
    "À noite, refletindo o luar numa planta, realiza um Ritual como se possuísse Domínio Verdejante sem gastar PM.",
    "At night, reflecting moonlight onto a plant performs a Ritual as if you had Verdant Sway without spending MP."
  ),
  ART(
    "natural",
    "art-reidys-journal",
    "Diário de Reidy",
    "Reidy's Journal",
    "compendium/weapons/tome.png",
    "earth",
    "Uma vez por descanso, inicie ou avance um Relógio de pesquisa (4–10 seções) com Teste em Grupo DL 10 para obter respostas confiáveis de lendas e história.",
    "Once per rest, start or advance a research Clock (4–10 sections) via a DL 10 Group Check for precise historical/folklore answers."
  ),
  ART(
    "natural",
    "art-resin-tear",
    "Lágrima de Resina",
    "Resin Tear",
    "compendium/rare-equipment/weapons/sword-long-gold.png",
    "bolt",
    "Espada curva esculpida em âmbar capaz de comandar relâmpagos (como Ritual de Elementalismo sem custo de PM).",
    "Curved amber blade able to command lightning (like an Elementalism Ritual costing no Mind Points)."
  ),
  ART(
    "natural",
    "art-seal-of-the-second-sun",
    "Selo do Segundo Sol",
    "Seal of the Second Sun",
    "compendium/rare-equipment/accessories/crystal-blue.png",
    "ice",
    "Cilindro de lápis-lazúli da era imperial: “Nas mãos da Rainha do Inverno, abre-se um caminho para o novo Sol.”",
    "Lapis lazuli imperial cylinder inscribed: “In the hands of the Winter Queen, a path opens to the new Sun.”"
  ),
  ART(
    "natural",
    "art-skull-of-salamander",
    "Crânio da Deusa-Salamandra",
    "Skull of the Salamander-Goddess",
    "compendium/rare-equipment/accessories/belt-skull.png",
    "fire",
    "Crânio colossal com dentes de topázio que emite calor intenso e alimenta chamas — vínculo terreno do espírito dos Três Vulcões.",
    "Massive topaz-toothed salamander skull that emits heat and fuels flames; the earthly bond of the Three Volcanoes' spirit."
  ),
  ART(
    "natural",
    "art-sky-oil",
    "Óleo Celeste",
    "Sky Oil",
    "compendium/rare-equipment/accessories/orb-elemental-slime.png",
    "poison",
    "Líquido verde viscoso e condutor elemental extraordinário que comprime milênios de evolução dolorosa em horas.",
    "Dense green elemental conductor that compresses millennia of painful evolution into mere hours."
  ),
  ART(
    "natural",
    "art-three-knot-rope",
    "Corda dos Três Nós",
    "Three-Knot Rope",
    "compendium/weapons/chain-whip.png",
    "air",
    "1º nó: lança Ventus sem PM; 2º nó: Ritual de Elementalismo do vento sem PM; 3º nó: concede audiência com a Princesa do Vento.",
    "1st knot: cast Ventus for 0 MP; 2nd knot: Elementalism wind Ritual for 0 MP; 3rd knot: audience with the Wind Princess."
  ),
  ART(
    "natural",
    "art-tome-of-the-meteor",
    "Tomo do Meteoro",
    "Tome of the Meteor",
    "compendium/rare-equipment/weapons/spellbook-ornamental-black.png",
    "bolt",
    "Grimório com um mecanismo de relojoaria embutido na capa cujos ponteiros em forma de cometa marcam um calendário desconhecido.",
    "Heavy tome with an encased clockwork device whose comet pointers trace unknown dates and seasons."
  ),
  ART(
    "natural",
    "art-undoven",
    "Desforno",
    "Undoven",
    "compendium/rare-equipment/accessories/orb-elemental-fire.png",
    "fire",
    "Uma vez por descanso, coloque qualquer equipamento dentro para desmontá-lo em dois materiais diferentes cujo valor somado iguala o item destruído.",
    "Once per rest, place any piece of equipment inside to disassemble it into two materials whose combined value equals the destroyed item."
  ),
  ART(
    "natural",
    "art-white-mask-fragment",
    "Fragmento da Máscara Branca",
    "White Mask Fragment",
    "compendium/rare-equipment/accessories/medallion-gray.png",
    "light",
    "Metade direita de uma máscara com chifres; nenhum morto-vivo, exceto Vilões, pode ferir quem a veste.",
    "Right half of a horned wooden mask; no undead, except Villains, may harm the one who wears it."
  ),

  // === FANTASIA TECNOLÓGICA (pp. 89–93) ===
  ART(
    "techno",
    "art-aion",
    "Aion",
    "Aion",
    "compendium/rare-equipment/armor/armor-mail-white.png",
    "light",
    "Mecha colossal branco-neve com incrustações de ouro e prata resgatado do espaço profundo, aguardando despertar.",
    "Towering snow-white mecha with gold and silver inlays recovered from deep space, awaiting its true pilot or key."
  ),
  ART(
    "techno",
    "art-alien-umbilical-cord",
    "Cordão Umbilical Alienígena",
    "Alien Umbilical Cord",
    "compendium/rare-equipment/weapons/flail-triple-green.png",
    "dark",
    "Restos de uma criatura de outro universo; seu material genético fortalece o corpo mas provoca mutações físicas e comportamentais irreversíveis.",
    "Extradimensional genetic organ whose cells strengthen the body while causing sudden, irreversible mutations."
  ),
  ART(
    "techno",
    "art-ark-of-hope",
    "Arca da Esperança",
    "Ark of Hope",
    "compendium/rare-equipment/accessories/compass-white.png",
    "bolt",
    "Nave estelar alienígena à deriva que só responde a um código genético específico e guarda uma consciência adormecida no núcleo selado.",
    "Ancient adrift alien spaceship responsive only to a specific genetic makeup, hiding a sleeping consciousness in its sealed core."
  ),
  ART(
    "techno",
    "art-the-black-gear",
    "A Engrenagem Negra",
    "The Black Gear",
    "compendium/rare-equipment/accessories/crystal-black.png",
    "dark",
    "Disco dentado que absorve toda a luz; ao tocar uma máquina, subjuga-a completamente e espalha sua corrupção para unidades próximas.",
    "Light-absorbing toothed disk that subjugates any machine it touches and spreads corruption to nearby damaged units."
  ),
  ART(
    "techno",
    "art-cloning-vat",
    "Tanque de Clonagem",
    "Cloning Vat",
    "compendium/rare-equipment/accessories/potion-green-tall.png",
    "poison",
    "Clona qualquer criatura viva (o clone se liquefaz ao chegar a 0 PV ou 0 PM), mas fragmenta a alma do original a cada uso.",
    "Clones any living creature (liquefies at 0 HP or 0 MP), fragmenting the original's soul with each use."
  ),
  ART(
    "techno",
    "art-demon-downloader",
    "Baixador de Demônios",
    "Demon Downloader",
    "compendium/rare-equipment/accessories/amulet-goldring-black.png",
    "dark",
    "Bracelete com Lemegeton.apk: invoca demônios da rede de almas (Ritualismo médio/maior) para negociar contratos por feitiços ou zerar custo de PM.",
    "Smartwatch running Lemegeton.apk: summons demons from the soul network to negotiate contracts for spells, rituals, or 0-MP casting."
  ),
  ART(
    "techno",
    "art-euscal-folder",
    "Dossiê Euscal Inc.",
    "Euscal Inc. Folder",
    "compendium/rare-equipment/accessories/scroll-star.png",
    "physical",
    "Coleção única de provas incriminadoras contra a megacorporação química Euscal Inc. e suas fórmulas perigosas.",
    "Single-copy collection of incriminating evidence exposing the crimes and dangerous formulae of Euscal Inc."
  ),
  ART(
    "techno",
    "art-m-dyad-model",
    "Modelo M-Díade",
    "M-Dyad Model",
    "compendium/rare-equipment/weapons/sword-great.png",
    "light",
    "Empunhadura que testa o portador (indignos caem a 0 PV); para dignos, manifesta uma espada transformável rara (luz / trevas) que absorve e estilhaça magia como Entropismo sem PM.",
    "Hilt that tests its wielder (unworthy drop to 0 HP); for the worthy, becomes a rare transforming light/dark sword that absorbs/shatters magic (0-MP Entropism)."
  ),
  ART(
    "techno",
    "art-nephele-plans",
    "Planos do Sistema Nephele",
    "Nephele System Plans",
    "compendium/rare-equipment/accessories/orb-elemental-shadow.png",
    "poison",
    "Disco do tamanho da palma contendo os poucos pontos fracos da estação orbital Nephele, capaz de sufocar planetas inteiros.",
    "Palm-sized disk holding intel on the few weak points of the planet-choking Nephele orbital station."
  ),
  ART(
    "techno",
    "art-pulsar-morphmodule",
    "Morfomódulo Pulsar",
    "Pulsar Morphmodule",
    "compendium/rare-equipment/accessories/orb-elemental-lightning.png",
    "bolt",
    "Funde-se a qualquer transporte removendo Vulnerabilidades, dando +2 em testes abertos/opostos e 1 segundo de velocidade da luz (recarrega com calor extremo).",
    "Fuses with any transport removing Vulnerabilities, granting +2 to Open/Opposed Checks and 1 second of lightspeed (recharges via extreme heat)."
  ),
  ART(
    "techno",
    "art-scarlet-key",
    "Chave Escarlate",
    "Scarlet Key",
    "compendium/rare-equipment/accessories/amulet-goldring-red.png",
    "fire",
    "Cartão de circuitos que permite entrar numa bolha ciberespacial dentro de qualquer dispositivo conectado à rede de almas e sair por outro.",
    "Circuit card letting users enter a cyberspace dungeon inside any soul-network device and exit from another connected device."
  ),
  ART(
    "techno",
    "art-spiritual-reconstruction",
    "Protocolo de Reconstrução Espiritual",
    "Spiritual Reconstruction Protocol",
    "compendium/rare-equipment/accessories/crystal-purple.png",
    "dark",
    "Tablete paradoxal que remodela mentes e memórias a partir da rede de almas, mas nunca consegue criar uma alma verdadeira.",
    "Paradoxical tablet reshaping minds and memories from the soul network, though it can never create a true soul."
  ),
  ART(
    "techno",
    "art-universal-source-code",
    "Código-Fonte Universal",
    "Universal Source Code",
    "compendium/rare-equipment/accessories/orb-green.png",
    "light",
    "Esfera de código condensado da rede de almas capaz de reescrever o espaço e o tempo — ficando mais pesada e densa a cada uso.",
    "Sphere of condensed soul-network code capable of reshaping space and time, growing heavier and denser with every use."
  ),
  ART(
    "techno",
    "art-warpslice-engine",
    "Motor Corta-Dobra",
    "Warpslice Engine",
    "compendium/weapon-modules/cannon-module.png",
    "dark",
    "Sistema de projeção de força que anula a partição do espaço em um tetraedro quadridimensional, abrindo fendas dimensionais.",
    "Force-projection engine that nullifies the partition of space across a 4D tetrahedron, tearing open dimensional rifts."
  ),
  ART(
    "techno",
    "art-world-tear",
    "Lágrima do Mundo",
    "World Tear",
    "compendium/rare-equipment/accessories/crystal-whitecool.png",
    "light",
    "Pedra de alabastro rachada que permite sentir a dor e a alegria do planeta e realizar Rituais de Espiritismo com o fluxo das almas.",
    "Cracked alabaster stone allowing its holder to feel the planet's joy and pain and perform Spiritism Rituals with the soul stream."
  )
]);
