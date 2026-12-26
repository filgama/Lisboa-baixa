# Desempenho

Como o jogo gasta o tempo de cada fotograma e o que faz para não gastar mais do que se vê.

## O que se foi buscar às referências

- [DOOM (2016), análise de Adrian Courrèges](https://www.adriancourreges.com/blog/2016/09/09/doom-2016-graphics-study/): refazer só as sombras que mudam, saltar as luzes que não chegam a cada píxel, calcular oclusão e brilho a resolução reduzida.
- [Sixty Frames for the Record, Codrops](https://tympanus.net/codrops/2026/08/22/sixty-frames-for-the-record-a-three-js-game-seven-fly-throughs-and-a-wall-of-crts/): medir os piores fotogramas e não a média, limitar píxeis em absoluto, apagar luzes pela intensidade para não recompilar programas.
- [Slow Roads, web.dev](https://web.dev/case-studies/slow-roads): pormenor só à volta do jogador e tudo preparado antes de ser preciso.

## Geometria

**Peças da cidade** (`src/baixa/field.js`). Janelas, portas, varandas e algerozes são milhares de repetições de poucos moldes. Em cada fotograma só seguem para a placa as que o olhar apanha, de frente para a câmara, em três níveis de pormenor (troca aos 18 e aos 45 metros).

**Malhas únicas** (`src/ue5/render/lod.ts`). Cada malha pesada ganha até cinco listas de triângulos mais leves sobre os mesmos vértices, com o desvio máximo em metros. Em cada passagem escolhe-se a mais leve cujo desvio fica abaixo de meio píxel no ecrã; o reflexo, que a ondulação desfaz, aceita 1,6 e a sombra 9 mm. As malhas sem índice são compactadas pelo caminho.

**Repetições soltas** (telhas, sargaço, hera, lancis). As marcadas com `userData.espalhado` são escolhidas peça a peça, e as que partilham molde, material e pai seguem num só envio.

## Píxeis

- Uma luz com intensidade zero, fora de alcance ou por trás da superfície não corre o modelo de reflexão (`skipDarkLights`, em `shade.ts`).
- Os opacos desenham-se de perto para longe, com o protagonista primeiro, o chão perto do fim e o céu no fim.
- O material dos corpos só lê as texturas da matéria em causa.
- O reflexo da água desenha-se antes da cena, a metade da resolução, e só quando está à vista. A sombra da lua só existe durante o clarão.
- O brilho e o reflexo usam 32 bits por píxel em vez de 64, onde a placa o permite.

## Resolução dinâmica

`src/ue5/render/governor.ts` lê o tempo que a placa levou (`EXT_disjoint_timer_query_webgl2`), ou o intervalo entre fotogramas onde o navegador não o diz, e percorre uma escada: 100, 87, 76 e 66 % da resolução; depois nevoeiro e oclusão com menos passos; por último, e só com atraso continuado, sem sombras. Volta a subir quando há folga. Se descer não ajudar, porque o atraso é do processador ou o ecrã só faz 30 Hz, devolve a qualidade. A imagem é ampliada com um filtro de contraste local.

O comportamento está coberto por `src/ue5/governor.test.ts`.

## Entrada em cada lugar

Com o ecrã ainda escuro compilam-se os programas em paralelo, preparam-se as malhas leves e fazem-se três desenhos escondidos (`warmUp`, em `SurvivalHorrorSandbox.ts`). Se demorar mais de 12 segundos, abre assim mesmo.

