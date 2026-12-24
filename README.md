# Forja Arcana

**O monstro caiu? Arranque o núcleo dele e faça uma espada.**

Módulo de Foundry VTT para Fabula Ultima. O mestre extrai o núcleo do bicho derrotado, o jogador leva para a forja e um minigame decide se o item sai lendário ou se o núcleo racha na mão.

![Foundry VTT v13](https://img.shields.io/badge/Foundry_VTT-v13-e76f51) ![Fabula Ultima](https://img.shields.io/badge/sistema-Fabula_Ultima-7aa2f7) ![Versão 1.2.0](https://img.shields.io/badge/versão-1.2.0-9b6dd6)

## Como funciona

1. **Derrube o monstro.** O mestre recebe um aviso no chat e extrai o núcleo. Vencer pela fraqueza ou com um crítico rende um núcleo melhor.
2. **Escolha o encanto.** Junte um núcleo e um equipamento e veja o que dá para gravar. A tabela mostra o que cada qualidade dá antes de você arriscar.
3. **Jogue.** Quanto melhor a partida, mais forte o item. Se falhar, o núcleo racha e perde um tier.
4. **Equipe e use.** O efeito aparece na ficha, feito com as regras do próprio sistema.

## O que dá para fazer

| | |
|---|---|
| **Encantar** | Prender núcleos nos engastes do equipamento |
| **Criar** | Fazer um item novo a partir de uma base comum |
| **Fundir** | Misturar dois núcleos. Se forem iguais, pode dar Acidente, e nem sempre isso é ruim |
| **Temperar** | Subir o item até +5. A partir do +4, falhar pode custar um nível |
| **Corromper** | Rolar 1d4 e aceitar o que o abismo mandar. Não tem volta |
| **Compor** | Montar um efeito do zero, em forma de frase: *quando* isso, *então* aquilo |

### Do Comum ao Mítico

Quanto maior a nota, melhor a qualidade. Só que as melhores vão se abrindo com o nível do personagem:

| Qualidade | Nota | Nível |
|---|---|---|
| Comum | 40 | 0 a 10 |
| Incomum | 58 | 11 a 20 |
| Raro | 72 | 21 a 30 |
| Muito Raro | 85 | 31 a 40 |
| **Mítico** | **96** | **41 a 50** |

Mítico é para suar: laço e Calor ajudam na nota, mas não levam até lá. Esse só jogando muito bem. Se a sua mesa preferir sem trava, o mestre desliga nas configurações.

### Palavras de Núcleo

Certas sequências de elementos despertam um poder escondido. São 27, inspiradas nos mitos nórdicos e gregos, e cada deus grego tem uma mecânica só dele. Quais são as sequências? Aí é com a mesa. O Grimório vai anotando o que o grupo descobre.

## Doze minigames

Cada espécie de monstro puxa um deles, mas dá para escolher outro ou deixar no sorteio. O elemento do núcleo mexe nas regras da partida, e os atributos do personagem ajudam.

São cinco dificuldades: **Brasa, Chama, Fornalha, Inferno e Abismo**. Quem escolhe é o próprio encanto: núcleo mais forte, item já encantado e efeito com gatilho deixam tudo mais rápido e cheio de obstáculos. O mestre também pode fixar uma só.

Alguns para ficar de olho:

- **Pêndulo de Dualidade:** gemas descendo pela pista em alta velocidade. Umas trocam de lado, outras estão podres e não podem ser tocadas.
- **Duelo de Vontades:** apare as garras do espírito e não caia nas fintas. No choque final, saiba a hora de parar.
- **Circuito de Éter:** ligue os canos correndo, enquanto as peças giram sozinhas e dão curto.
- **Matriz Alquímica:** encaixe as peças com uma regra sorteada a cada partida. Pode vir ampulheta, compasso, névoa ou mercúrio.
- **Cartografia Astral:** trace a rota antes do tempo acabar, com fendas que mudam de lugar.

Apertou? Gaste um Ponto de Fabula: o tempo desacelera e um erro é perdoado. Quem está na mesa pode assistir, torcer e, se tiver um laço com quem está forjando, ajudar na nota.

Quer só treinar? O Grimório deixa treinar qualquer um, em qualquer dificuldade, sem gastar nada. E existe um modo mais calmo nas configurações, com mais tempo e alvos maiores.

## Feito para a mesa

- **Acompanha o tema do sistema.** Trocou o tema, a forja inteira troca junto, até os minigames.
- **O mestre manda.** Dá para fechar a forja, liberar itens de graça ou aplicar um resultado sem jogar.
- **Nada fica preso ao módulo.** Se um dia você tirar a Forja do mundo, os itens prontos continuam funcionando.
- **Português e inglês.**

## Instalar

1. Clique em **Code > Download ZIP** e extraia.
2. Copie a pasta `fu-forja` para `Data/modules/` do seu Foundry.
3. Reinicie o Foundry e ative **Fabula Ultima - Forja Arcana** em *Gerenciar Módulos*.
4. Nas configurações do sistema, deixe a opção de Rule Elements ligada. É ela que faz os gatilhos funcionarem.
5. Aperte **Shift+J** ou clique no martelo da ficha. Boa forja!

Precisa do Foundry VTT v13 e do sistema [Fabula Ultima](https://github.com/League-of-Fabulous-Developers/FoundryVTT-Fabula-Ultima) (`projectfu`) 4.16 ou mais novo. Os detalhes de uso e a API estão no [guia do módulo](fu-forja/README.md).

## Novidades

- **1.2.0:** cinco qualidades liberadas por nível, cinco dificuldades, minigames bem mais difíceis e modos sorteados na Matriz. A Caligrafia de Sigilos ficou mais tranquila.
- **1.1.1:** correções na forja, na Ressonância e em alguns minigames.
- **1.1.0:** dezessete Palavras de Núcleo inspiradas nos deuses gregos.
- **1.0.0:** a forja abriu as portas.

## Autor

Criado por **[Leng](https://github.com/Lengalis)**.

Projeto de fã, sem vínculo oficial. Fabula Ultima é uma criação de Emanuele Galletto, publicada pela Need Games.
