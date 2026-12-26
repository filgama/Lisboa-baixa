# Conversor de modelos

Transforma os originais nos ficheiros de `src/assets/models/`: um `.bin` compacto, uma textura de cor (`_a`) e uma de relevo, rugosidade e metal (`_n`).

```sh
python -m venv .venv && .venv/bin/pip install bpy numpy pillow
.venv/bin/python bodies.py  <pasta GLB> <pasta Microsoft-Rocketbox> ../../src/assets/models [nome]
.venv/bin/python weapons.py <pasta GLB> ../../src/assets/models [nome]
.venv/bin/python props.py   <pasta dos originais> ../../src/assets/props [nome]
.venv/bin/python estatua.py <pasta Poly Haven> <Female_Adult_03.fbx> ../../src/assets/props
.venv/bin/python arco.py    <argumentos no cabeçalho do ficheiro>   # estátuas do Arco, Rossio e Teatro
.venv/bin/python gente.py   <pasta Adults do Rocketbox> ../../src/assets/props   # transeuntes
.venv/bin/pip install scipy   # só para o Tomás
.venv/bin/python hero.py <pasta com hiker.glb e man.glb> <pasta de trabalho> 4096 ../../src/assets/models
.venv/bin/python hero.py <idem> <idem> 4096 ../../src/assets/models pintar
```

`hero.py` corre em dois passos por causa da memória: o primeiro monta e coze, o segundo pinta, faz o cabelo em cartões e as peças de couro, e escreve os ficheiros.

Os originais não estão no repositório. As páginas de cada um estão em `src/ue5/models/credits.ts`; os nomes de ficheiro esperados (`E6.glb`, `P20.glb`...) estão em `CFG`, em `bodies.py` e `weapons.py`.

`preview.html` mostra o resultado com `bun run dev`: `/tools/models/preview.html?m=runner,survivor,w:pistol&v=0,1.57&zoom=2`.

## Objetos SimReady

`simready.py` transforma peças USD do [catálogo da NVIDIA](https://huggingface.co/datasets/nvidia/simready-assets) num conjunto leve: um `.bin` com as malhas e três texturas (cor, relevo, oclusão/rugosidade/metal). `simready_sets.py` diz que peças entram, com quantos triângulos e viradas para onde. A frente de cada peça fica sempre em +z.

1. Tira o que não se vê de nenhuma de 80 direções (interiores, parafusos escondidos).
2. Simplifica com meshoptimizer, preservando normais e cores.
3. Desdobra tudo com xatlas para um só atlas e coze lá as texturas originais.
4. `longe.py <conjunto>.bin` junta a malha de longe: os mesmos vértices, cerca de um sexto dos triângulos. Corre-se uma vez, no fim.

`pecas.html`, com o servidor de desenvolvimento ligado, mostra a folha de cada conjunto.

## Objetos e superfícies do Poly Haven

Os conjuntos `sala`, `quarto`, `gare` e `patio` seguem o mesmo processo, mas partem de glTF (`gltf=True` em `simready_sets.py`).

```bash
PH_DIR=ph python3 phmod.py sofa_03 Television_01     # modelos, para ph/mod
PH_DIR=ph python3 phtex.py medieval_blocks_03        # texturas
```

`materia.py` junta as digitalizações aos desenhos de `src/story/textures.ts` e escreve `src/assets/materia`. Coze-se um conjunto de cada vez: dois em paralelo não cabem em 15 GB de memória.
