# Forja Arcana

Módulo de Foundry VTT (v13) para Fabula Ultima, no sistema `projectfu`. O monstro cai, o mestre extrai o núcleo, o jogador grava esse núcleo num equipamento e um minigame decide o quanto deu certo.

Os efeitos são os do próprio sistema (Active Effects e Rule Elements). Equipou, aparece na ficha. Desequipou, some. Se você tirar o módulo do mundo, os itens já feitos continuam funcionando.

## Como abrir

- martelo no cabeçalho da ficha (personagem, adversário ou item)
- martelo nos controles de cena, ou `Shift+J`
- as gemas do lado do nome do equipamento

## Abas

- **Encantar**: põe um núcleo num engaste. A tabela mostra o que cada grau dá antes de jogar.
- **Criar**: item novo a partir de uma base comum.
- **Fundir**: dois núcleos viram um. Se forem iguais pode dar Acidente.
- **Temperar**: +1 a +5. Do +4 em diante, falhar sem proteção desce um nível. Corromper fica aqui também e não tem volta.
- **Compor**: monta um gatilho em forma de frase e aplica num item ou numa ficha.
- **Grimório**: palavras descobertas, duos, tabela de fusão, minigames.

## Palavras de Núcleo

Uma sequência certa de elementos nos engastes de um item comum desperta uma palavra. São 27, nove nórdicas e dezoito gregas. O mestre vê todas no Grimório e pode revelar para o grupo.

As que usam relógio (Zeus, Posídon, Perséfone, Tique) mostram o avanço na aba Efeitos da ficha.

## Minigames

São doze. Cada espécie de núcleo puxa um, mas dá para escolher outro ou sortear. `F` gasta um Ponto de Fabula: câmera lenta e um erro perdoado. Treinar não gasta nada. Tem um modo acessível nas configurações.

Quem está na mesa pode assistir e ajudar se tiver laço com quem está forjando.

## Automação

Os gatilhos precisam da opção de Rule Elements ligada nas configurações do projectfu. Com a aplicação automática de dano desligada, eles viram botão no chat.

## API

```js
const forja = game.modules.get("fu-forja").api;
forja.open({ actor, item });
const nucleo = forja.coreFromActor(adversario, { condition: "overkill" });
await forja.giveItem(actor, nucleo);
```
