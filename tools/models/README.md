# Conversor de modelos

Transforma os originais nos ficheiros de `src/assets/models/`: um `.bin` compacto, uma textura de cor (`_a`) e uma de relevo, rugosidade e metal (`_n`).

```sh
python -m venv .venv && .venv/bin/pip install bpy numpy pillow
.venv/bin/python bodies.py  <pasta GLB> <pasta Microsoft-Rocketbox> ../../src/assets/models [nome]
.venv/bin/python weapons.py <pasta GLB> ../../src/assets/models [nome]
```

Os originais não estão no repositório. As páginas de cada um estão em `src/ue5/models/credits.ts`; os nomes de ficheiro esperados (`E6.glb`, `P20.glb`...) estão em `CFG`, em `bodies.py` e `weapons.py`.

`preview.html` mostra o resultado com `bun run dev`: `/tools/models/preview.html?m=runner,survivor,w:pistol&v=0,1.57&zoom=2`.
