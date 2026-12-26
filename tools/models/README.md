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
