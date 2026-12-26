# Forja Arcana

Módulo de Foundry VTT (v13) para Fabula Ultima, no sistema `projectfu`. O monstro cai, o mestre extrai o núcleo, o jogador grava esse núcleo num equipamento e um minigame decide o quanto deu certo.

Os efeitos são os do próprio sistema (Active Effects e Rule Elements). Equipou, aparece na ficha. Desequipou, some. Se você tirar o módulo do mundo, os itens já feitos continuam funcionando.

## Como abrir

- martelo no cabeçalho da ficha (personagem, adversário ou item)
- martelo nos controles de cena, ou `Shift+J`
- as gemas do lado do nome do equipamento

## Abas

- **Encantar**: põe um núcleo num engaste. A tabela mostra o que cada qualidade dá antes de jogar.
- **Criar**: item novo a partir de uma base comum, arma personalizada ou equipamento dos livros.
- **Fundir**: dois núcleos viram um. Se forem iguais pode dar Acidente.
- **Temperar**: +1 a +5. O nível libera cada passo: 5, 15, 25, 35 e 45. Do +4 em diante, falhar sem proteção desce um nível. Corromper fica aqui também, abre no nível 25 e não tem volta.
- **Compor**: monta um gatilho em forma de frase e aplica num item ou numa ficha.
- **Grimório**: palavras descobertas, duos, tabela de fusão, minigames.

## Qualidade e nível

| Qualidade | Nota | Libera no nível |
|---|---|---|
| Comum | 40 | desde o começo |
| Incomum | 60 | 10 |
| Raro | 75 | 20 |
| Muito Raro | 88 | 30 |
| Mítico | 98 | 40 |

A nota pode passar do limite, a qualidade gravada não. Laço e Calor ajudam na nota, mas não chegam no Mítico: esse só jogando. O mestre pode desligar a trava nas configurações, e quando aplica direto passa por cima dela.

O valor dos encantos também tem teto por nível: 500z no começo, 1000z no 10, 1400z no 20, 2500z no 30 e 4500z no 40.

## Palavras de Núcleo

Uma sequência certa de elementos nos engastes de um item comum desperta uma palavra. São 116, em dez panteões, e dez delas têm forma Suprema. O mestre vê todas no Grimório e pode revelar para o grupo.

Cada personagem sustenta uma Palavra e uma Corrupção por vez, com preferência para a arma.

As que usam relógio mostram o avanço na aba Efeitos da ficha.

Dois núcleos ligados por um elo formam um Duo (45). Dois núcleos híbridos formam um Duo Híbrido (36).

## Compêndios

- **Runas e Palavras**: Palavras, Supremas e Duos com a descrição completa
- **Macros**: um atalho para cada Duo Híbrido e as ferramentas do mestre

## Minigames

São doze. Cada espécie de núcleo puxa um, mas dá para escolher outro ou sortear. `F` gasta um Ponto de Fabula: câmera lenta e um erro perdoado. Treinar não gasta nada. Tem um modo acessível nas configurações.

São oito dificuldades, de Centelha a Apoteose, e elas saem do encanto: tier do núcleo, item já encantado, elos e efeito com gatilho. Atributo d10 ou d12 alivia um pouco. Quanto mais alta, mais rápido e com mais obstáculos. Nas configurações do mundo dá para fixar uma só, e no Grimório dá para treinar em qualquer uma.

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
