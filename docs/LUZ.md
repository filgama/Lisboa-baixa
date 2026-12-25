# Luz e materiais: o que se usa e onde

Doze métodos, avaliados um a um para este jogo. `?imagem=0`, `1` ou `2` no endereço fixa a qualidade, para comparar.

| Método | Antes | Agora | Ficheiro |
|---|---|---|---|
| Ruído procedimental | sujidade das fachadas, limos | também o nevoeiro (volume 3D de 32³), as cáusticas e o relevo das paredes | `render/post.ts`, `render/shade.ts` |
| Mapas de normais | lugares da história e hospital | fachadas e calçada da Baixa ganham relevo calculado a partir da própria sujidade | `baixa/decay.js`, `baixa/environment.js` |
| Mapas de rugosidade | um valor por material | mapa próprio por superfície: sujo é baço, gasto brilha, ferrugem deixa de ser metal | `story/textures.ts` |
| Oclusão ambiente | não havia | reentrâncias nos mapas e cálculo no ecrã a partir da profundidade | `story/textures.ts`, `render/post.ts` |
| Sombras suaves | filtro fixo | a penumbra alarga com a distância ao obstáculo | `render/shade.ts` |
| Dispersão subsuperficial | não havia | pele e fungo deixam passar luz, com a cor do sangue ou do âmbar | `ue5/creatures/material.ts` |
| Reflexos planos | água da história | água comum a tudo, com nevoeiro, anéis de chuva e reflexo esticado; o Tejo, junto ao cais | `render/water.ts` |
| Cáusticas | não havia | no fundo e nas paredes e tetos perto da água, só onde chega luz | `render/shade.ts`, `story/place.ts` |
| Contraluz de Fresnel | não havia | nas personagens, com a cor e a sombra da luz que está por trás | `ue5/creatures/material.ts` |
| Nevoeiro volumétrico | cone desenhado | percorre o ar em 16 passos: a lanterna projeta sombras no nevoeiro e os candeeiros têm halo | `render/post.ts` |
| Brilho (bloom) | não havia | cinco níveis, só nas fontes mais fortes do que o branco | `render/post.ts` |
| ACES | aplicado em cada material | aplicado uma vez, no fim, sobre a imagem em luz linear | `render/post.ts` |

## Desempenho

- Oclusão e nevoeiro são calculados a metade da resolução e juntos sem passar por cima das arestas.
- Os telemóveis começam no nível 1 (brilho e ACES). Os computadores começam no nível 2.
- Se a imagem não acompanhar, o jogo baixa por esta ordem: resolução até 1, nevoeiro e oclusão, resolução até 0,75, brilho, sombras.
- O Tejo só é espelhado na ponta sul da Baixa.
- Falta medir a fluidez numa placa gráfica e num telemóvel reais.
