# Desempenho

Como o jogo gasta o tempo de cada fotograma e o que faz para não gastar mais do que se vê.

## O que se foi buscar às referências

- [DOOM (2016), análise de Adrian Courrèges](https://www.adriancourreges.com/blog/2016/09/09/doom-2016-graphics-study/): refazer só as sombras que mudam, saltar as luzes que não chegam a cada píxel, calcular oclusão e brilho a resolução reduzida.
- [Sixty Frames for the Record, Codrops](https://tympanus.net/codrops/2026/08/22/sixty-frames-for-the-record-a-three-js-game-seven-fly-throughs-and-a-wall-of-crts/): medir os piores fotogramas e não a média, limitar píxeis em absoluto, apagar luzes pela intensidade para não recompilar programas.
- [Slow Roads, web.dev](https://web.dev/case-studies/slow-roads): pormenor só à volta do jogador e tudo preparado antes de ser preciso.

## Geometria

**Peças da cidade** (`src/baixa/field.js`). Janelas, portas, varandas e algerozes são milhares de repetições de poucos moldes. Em cada fotograma só seguem para a placa as que o olhar apanha, de frente para a câmara, em três níveis de pormenor. As trocas dão-se aos 18 e aos 45 metros a 1080 linhas e afastam-se com a resolução e com a mira.

**Malhas únicas** (`src/ue5/render/lod.ts`). Cada malha pesada ganha até cinco listas de triângulos mais leves sobre os mesmos vértices, com o desvio máximo em metros. Em cada passagem escolhe-se a mais leve cujo desvio fica abaixo de meio píxel no ecrã; o reflexo, que a ondulação desfaz, aceita 1,6 e a sombra 9 mm. As malhas sem índice são compactadas pelo caminho. O trabalho corre num Worker (`simplify.worker.ts`), para um infetado que surja a meio do jogo não prender a página; sem Worker, só se faz com o ecrã escuro.

**Repetições soltas** (telhas, sargaço, hera, lancis). As marcadas com `userData.espalhado` são escolhidas peça a peça, e as que partilham molde, material e pai seguem num só envio.

**Chão** (`buildGround`). Vinte e cinco talhões com as bordas presas, cada um com o seu pormenor.

**Poças** (`mirrorOnce`, em `src/story/city.ts`). O reflexo da rua renova-se a cada 34 metros, uma face por fotograma, com uma lista própria de peças leves.

## Píxeis

- Uma luz com intensidade zero, fora de alcance ou por trás da superfície não corre o modelo de reflexão (`skipDarkLights`, em `shade.ts`).
- Com o protagonista a encher o ecrã, a profundidade do corpo desenha-se antes (`depthOnly`), para a pele e o pano se pintarem uma vez só.
- Os opacos desenham-se de perto para longe, por faixas de distância, com o protagonista primeiro, o chão perto do fim e o céu no fim.
- O material dos corpos só lê as texturas da matéria em causa.
- O reflexo da água desenha-se antes da cena, a metade da resolução, e só quando está à vista. A sombra da lua só existe durante o clarão.
- O brilho e o reflexo usam 32 bits por píxel em vez de 64, onde a placa o permite.

## Resolução dinâmica

`src/ue5/render/governor.ts` lê o tempo que a placa levou (`EXT_disjoint_timer_query_webgl2`), ou o intervalo entre fotogramas onde o navegador não o diz, e percorre uma escada: 100, 87, 76 e 66 % da resolução; depois nevoeiro e oclusão com menos passos; por último, e só com atraso continuado, sem sombras, nevoeiro nem oclusão. Volta a subir quando há folga. Se descer não ajudar, porque o atraso é do processador ou o ecrã só faz 30 Hz, devolve a qualidade. Cada nova tentativa inútil espera quatro vezes mais do que a anterior.

A tela tem sempre os píxeis do ecrã. Num ecrã Retina ou 4K a cena começa em 3,7 milhões de píxeis (2,1 num telemóvel) e só sobe se a placa medir folga. A ampliação segue as arestas, segundo a ideia do FSR 1, e o nevoeiro junta-se antes dela para não recortar as silhuetas.

O comportamento está coberto por `src/ue5/governor.test.ts`.

## Entrada em cada lugar

Com o ecrã ainda escuro compilam-se os programas em paralelo, preparam-se as malhas leves e fazem-se três desenhos escondidos. O primeiro mostra tudo o que está escondido ou fora do ecrã, um infetado de cada e os achados que podem cair, para as malhas e as texturas seguirem já para a placa (`warmUp`, `reveal` e `rehearse`, em `SurvivalHorrorSandbox.ts`). Se demorar mais de 12 segundos, abre assim mesmo.

## Medições

Feitas a 640×360 num computador **sem placa gráfica** (SwiftShader). Os milissegundos só servem para comparar as duas versões; os triângulos e as chamadas são contagens exatas, com sombras e reflexos incluídos.

| Lugar | Triângulos antes | Agora | Chamadas antes | Agora | Custo antes | Agora |
|---|---|---|---|---|---|---|
| Cais das Colunas | 3,00 M | 1,32 M | 400 | 357 | 1929 | 868 |
| Terreiro do Paço | 4,85 M | 2,02 M | 983 | 658 | 2092 | 726 |
| Elevador | 3,78 M | 0,73 M | 805 | 423 | 1692 | 920 |
| Cofres | 0,80 M | 0,23 M | 146 | 146 | 1842 | 736 |
| Rua | 3,72 M | 0,45 M | 688 | 373 | 1368 | 733 |
| Carmo | 2,07 M | 0,91 M | 795 | 455 | 2679 | 866 |

Processador por fotograma, mediana e pior caso: Rua 3,7 e 7,7 ms antes, 3,0 e 6,9 agora; Terreiro 5,0 e 11,3 antes, 3,5 e 9,8 agora.

## Por verificar

- Fotogramas por segundo numa placa verdadeira, num telemóvel e num ecrã de 120 Hz.
- O relógio da placa e a compilação em paralelo: as duas extensões não existem no ambiente de ensaio, e o regulador só foi provado com placas simuladas.
- O alvo é 60 fotogramas por segundo; em ecrãs mais rápidos não se tenta mais.
