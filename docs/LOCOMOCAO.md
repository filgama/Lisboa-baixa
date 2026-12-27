# Locomoção e animação

Tudo o que mexe o corpo do sobrevivente e as pernas dos infetados está em `src/ue5/anim/`. Não há animações gravadas: cada pose é calculada a partir de uma tabela de marcha, da velocidade do corpo e do chão.

| Ficheiro | O que faz |
|---|---|
| `marcha.ts` | parâmetros de cada movimento, resposta aos comandos (`acelera`, `roda`) |
| `passada.ts` | pernas e bacia: pé preso ao chão (IK) no apoio, curvas de anca, joelho e tornozelo (FK) no ar |
| `corpo.ts` | tronco, cabeça, braços, mãos, repouso, apanhar, cair |
| `limites.ts` | limites anatómicos; nenhuma pose passa daqui |
| `ritmo.ts` | mesma qualidade a qualquer ritmo de imagem |
| `cenas.ts`, `telemetria.ts` | as 20 cenas de teste e as medições |

## 1. Biomecânica

| Movimento | Fases | Cuidados |
|---|---|---|
| Parado | apoio duplo contínuo | peso muda de perna, 6 respirações em 24 s, olhar em volta |
| Andar | calcanhar → planta → impulso da ponta → balanço; apoio ≈ 60 % | bacia no ponto mais alto a meio do apoio |
| Correr | apoio ≈ 28 %, impulso, voo | bacia no ponto mais baixo a meio do apoio, cotovelos fletidos |
| Travar | apoio adiantado, bacia desce, tronco recua, recupera | o calcanhar de trás não volta ao chão enquanto o corpo avança |
| Saltar | agachar (0,15 s), extensão, voo, procura do chão, amortecimento | a correr assenta um pé e o outro segue em passada |
| Apanhar | descer, toque aos 42 %, subir | joelhos e tronco dividem a descida; a coisa vem ter com os dedos |
| Cair | joelhos, mão esquerda ampara, peito, assentar | um joelho cede primeiro |

Parâmetros principais (a tabela completa, com 17 campos, é `MARCHA`; entre linhas interpola-se):

| Velocidade (m/s) | Cadência (passos/min) | Passada (m) | Apoio | Tronco (rad) | Descida da bacia (m) |
|---|---|---|---|---|---|
| 0,8 | 96 | 1,00 | 0,64 | 0,03 | 0,022 |
| 1,4 | 118 | 1,42 | 0,60 | 0,05 | 0,038 |
| 2,1 | 144 | 1,75 | 0,51 | 0,08 | 0,050 |
| 2,9 | 166 | 2,10 | 0,41 | 0,24 | 0,062 |
| 5,0 | 188 | 3,19 | 0,28 | 0,20 | 0,072 |

Limites (graus): anca −30/125, joelho 0/150, tornozelo −55/35, cotovelo 0/148, pulso −68/72 de flexão e −32/22 de lado. Lista completa em `LIMITES`.

**Fontes** para as proporções da marcha e as amplitudes: [Normal Gait, Univ. Missouri](https://medicine.missouri.edu/sites/default/files/pm-r/Normal_Gait.pdf), [PMC555760](https://pmc.ncbi.nlm.nih.gov/articles/PMC555760/table/T3), fração de apoio [PMC8131362](https://pmc.ncbi.nlm.nih.gov/articles/PMC8131362) e [PMC9760857](https://pmc.ncbi.nlm.nih.gov/articles/PMC9760857), amplitudes [CDC](https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html), [Physiopedia](https://www.physio-pedia.com/Range_of_Motion_Normative_Values) e [DVA](https://clik.dva.gov.au/revocation-garp-4/medical-impairment/part-system-specific-assessment/chapter-3-impairment-spine-and-limbs/part-35-ranges-joint-movement/table-351-average-ranges-joint-movements), contra-rotação [PMC7877281](https://pmc.ncbi.nlm.nih.gov/articles/PMC7877281) e [PeerJ 9329](https://peerj.com/articles/9329), aterragem [PMC7727416](https://pmc.ncbi.nlm.nih.gov/articles/PMC7727416/table/T5).

**Sem fonte, afinados a olho e por medição:** travagem, tempos do salto e da queda, estabilização da cabeça, respiração, inclinação nas curvas e todos os limiares dos testes.

## 2. Como funciona

- **Apoio e balanço.** No apoio o pé fica num ponto fixo do mundo e a perna resolve-se até lá. No ar mandam curvas que saem da pose e da velocidade com que o pé largou e chegam ao sítio previsto de pouso.
- **Bacia e tronco** rodam em sentidos opostos (correlação medida ≈ −0,97); a cabeça corrige o que o tronco faz.
- **Atrasos.** Ombro, cotovelo e pulso seguem-se uns aos outros, e nenhuma junta do braço acelera mais do que `FORCA`.
- **Transições.** Não há estados a trocar: a tabela é contínua na velocidade. O comando chega ao corpo por `acelera` (até 22 m/s²); a câmara nunca espera.
- **Lanterna.** Polegar para a frente ao andar, ao contrário quando se aponta.
- **Ritmo.** Acima de 75 imagens por segundo simula-se perto das 60 e mostram-se poses intermédias; abaixo de 45 divide-se o fotograma.

## 3. Laboratório e testes

`laboratorio.html` (com `npm run dev`, `/laboratorio.html?cena=andar`) mostra as cenas com câmara lenta (0,25×), esqueleto, linha de chão e medições.

`src/ue5/locomocao.test.ts` falha se houver:

| Defeito | Limiar |
|---|---|
| pé a deslizar | 12 mm por apoio, ou 0,15 m/s pousado |
| esticão numa junta | 10 rad/s de variação entre fotogramas a 60/s; 24 rad/s de velocidade |
| ciclo que não fecha | 1 cm, ou 0,25 m/s |
| fora dos limites anatómicos | qualquer valor |
| sola enterrada | 12 mm |

O limiar de esticão começou em 6 rad/s e passou a 10 durante o desenvolvimento, antes da primeira avaliação: uma corrida limpa já chega a 8,4. A 30 e a 120 imagens por segundo testam-se 12 cenas, com 15 mm de deslize.

## 4. Avaliação

60 pontos automáticos + 40 de um revisor independente, um agente novo de cada vez, que só viu os fotogramas e a telemetria.

| Iteração | Automático | Revisor | Total | Correção seguinte |
|---|---|---|---|---|
| sistema antigo | 8,4 | – | – | |
| 1 | 60 | 25 | 85 | lanterna longe da cara, salto, travagem |
| 2 | 60 | 26,5 | 86,5 | braços na corrida, queda |
| 3 | 60 | 27 | 87 | tronco reage ao arranque, travagem e curvas |
| 4 | 60 | 27 | 87 | agachar para apanhar, cotovelos atrás |
| 5 | 60 | 29 | 89 | pega da lanterna, travagem recuada |
| 6 | 60 | 29,5 | **89,5** | fim: limite de 6 iterações |

O objetivo de 90 **não** foi atingido, por meio ponto. As notas do revisor variam de agente para agente; diferenças de um ponto dizem pouco.

Os 60/60 são a 60 imagens por segundo:

| Imagens/s | Pior deslize | Maior esticão (rad/s) |
|---|---|---|
| 24 | 4,8 cm (descer o muro) | 9,9 |
| 30 | 0,0 cm | 9,7 |
| 60 | 0,2 cm | 9,9 |
| 90 | 4,4 cm (inverter a marcha) | 19,3 (descer o muro) |
| 120 | 3,9 cm (inverter a marcha) | 9,9 |
| 144 | 5,0 cm (parar e arrancar) | 11,2 (inverter a marcha) |

## 5. O que falta afinar à mão

Por ordem de ganho estimado pelo último revisor:

1. Salto a correr: joelho da frente mais alto, pernas a trocar no ar (`Passada.salto`).
2. Descer de um muro: baixar a bacia antes da beira, braços abertos.
3. Salto parado: mais balanço dos braços, receção mais funda (`SALTO`).
4. Queda: antebraço a travar e um assentamento no fim (`CAIR`).
5. Apanhar: um pé avançado; a andar, não parar (`APANHAR`).
6. Trote: pousar mais perto da bacia (linha de 2,9 m/s de `MARCHA`).
7. Passo lateral: juntar os pés em vez de os cruzar, com menos cadência.
8. Inversões de marcha acima de 75 imagens por segundo.
