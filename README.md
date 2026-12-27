# Baixa sem luz

Jogo de sobrevivência na terceira pessoa passado na Baixa de Lisboa. As ruas são as verdadeiras: o jogador vai do Rossio ao Cais das Colunas, devolve a luz ao bairro, tira a insulina de uma farmácia e enfrenta a Quimera no Terreiro do Paço.

O jogo abre na história **Preia-Mar**: uma noite, das 22:17 às 04:17, em 12 capítulos e 12 lugares da Baixa, com a maré a subir. Joga-se com Tomás e com Inês e tem dois finais.

**Jogar no navegador:** <https://filgama.github.io/Lisboa-baixa/> · **Só passear pela cidade:** <https://filgama.github.io/Lisboa-baixa/passeio.html>

O repositório junta quatro coisas:

| O quê | Onde |
| --- | --- |
| História Preia-Mar (abre por omissão) | `src/story/`, plano em `docs/PLANO-PREIA-MAR.md` |
| Jogo livre na Baixa | `index.html`, `src/game/levels/baixa.ts` |
| Hospital São Lázaro, o cenário do repositório `jogo-zombies` | `src/game/levels/hospital.ts` |
| "Baixa a pé", passeio pela mesma cidade sem infetados | `passeio.html`, `src/baixa/` |

## Correr

```sh
bun install
bun run dev      # http://localhost:3000
bun run test
bun run lint
bun run build    # versão estática em dist/
```

`?level=preia`, `?level=baixa` ou `?level=hospital` escolhe o cenário; `&autostart=1` salta o ecrã inicial.

### Publicar no GitHub Pages

O fluxo `.github/workflows/pages.yml` compila e publica o jogo a cada envio para o ramo predefinido. Precisa do Pages ligado uma vez, em Settings → Pages → Source: GitHub Actions. Em repositórios privados, o Pages exige um plano pago do GitHub.

## Comandos

WASD anda, Shift corre, C agacha, o rato aponta, o botão direito ou L faz mira, clique ou Espaço dispara, 1 a 6 troca de arma, V dá um golpe rápido, R recarrega, E interage, H cura e F liga a lanterna. Na história não há barras nem minimapa: o relógio de pulso dá a hora, e a opção "Ajudas no ecrã" repõe vida, balas e objetivo (no telemóvel vem ligada). No telemóvel aparecem controlos táteis.

## O que é real e o que não é

- **Medido:** plantas dos edifícios, nomes e traçado das ruas, praças, relevo e margem do rio. O número de pisos vem do OpenStreetMap quando existe.
- **Aproximado:** alturas sem dados no mapa, cores e desenho das fachadas, que seguem regras do estilo pombalino. Os monumentos foram modelados à mão a partir de fotografias; a Estação, a Sé, o Cais das Colunas e o chão do Terreiro do Paço só a partir de descrições.
- **Inspirado em lugares reais, sem planta:** os 12 lugares da história (elevador, sala do relógio, galerias, estacaria, metro, cofres, Carmo) têm proporções e materiais plausíveis, mas não são levantamentos.
- **Inventado:** montras, trânsito, transeuntes, mobiliário urbano, hera, carros abandonados, poças, infetados e a história.

Os dados estão em `public/baixa.json` e são gerados por `tools/build_data.py`, seguido de `node tools/traseiras.cjs`.

## Fontes

- Edifícios e ruas: © contribuidores do [OpenStreetMap](https://www.openstreetmap.org/copyright), licença ODbL.
- Relevo: Terrain Tiles (Mapzen/AWS Open Data).
- Imagem aérea usada para tirar cores: OrtoSat2023, Direção-Geral do Território.

- Modelos 3D (infetados, sobrevivente, armas): lista de autores e licenças em `src/ue5/models/credits.ts`, visível no ecrã inicial. São CC BY 4.0 do Sketchfab a biblioteca Microsoft Rocketbox (MIT), Poly Haven e Grab3D (CC0), convertidos por `tools/models`. O que está em uso e o que ficou por usar: [`docs/REFERENCIAS-3D.md`](docs/REFERENCIAS-3D.md).

## Organização

- [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md): como se constroem os edifícios, as ruas e os interiores.
- [`docs/LUZ.md`](docs/LUZ.md): como a luz, o nevoeiro, a água e a pele são desenhados.
- [`docs/LOCOMOCAO.md`](docs/LOCOMOCAO.md): como o corpo anda, corre, salta e cai, com o laboratório e os testes.
- [`docs/DESEMPENHO.md`](docs/DESEMPENHO.md): o que o jogo faz para ser leve, com as medições.
- `src/story/`: `core.ts` (capítulos, gravação, maré), `place.ts` (base dos lugares e dos guiões), `director.ts` (cortes e gravação), `places/` (um ficheiro por lugar). `walk.test.ts` percorre a história inteira com as colisões verdadeiras.
- `src/ue5/SurvivalHorrorSandbox.ts`: motor do jogo (câmara, combate, missão).
- `src/game/`: regras, colisões e procura de caminho, com testes.
- `src/ue5/creatures/`: crescimentos, equipamento e acessórios montados sobre os modelos.
- `src/ue5/models/`: leitura dos modelos convertidos; `tools/models/`: conversor (ver o README de lá).
- `src/baixa/`: cidade, monumentos, chão, céu e sinais de abandono.
