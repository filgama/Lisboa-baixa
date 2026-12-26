# Referências 3D dos elementos do jogo

Estado de cada elemento: o que está no jogo, de onde vem e o que ficou por usar. Os créditos obrigatórios aparecem no ecrã inicial e estão em `src/ue5/models/credits.ts`.

## Em uso

| Elemento | Modelo | Autor | Licença |
| --- | --- | --- | --- |
| Tomás: cara, mãos, botas, mochila | [Hiker](https://grab3d.com/models/characters/hiker/) | Grab3D | CC0 |
| Tomás: cabelo de base, blusão, calças | [Casual Man](https://grab3d.com/models/characters/man/) | Grab3D | CC0 |
| Inês, roupa dos infetados, figuras dos monumentos, transeuntes | [Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) | Microsoft | MIT |
| Monumento a D. José I: cavalos | [Horse Statue 01](https://polyhaven.com/a/horse_statue_01) | Poly Haven | CC0 |
| Monumento a D. José I: elefante | [Carved Wooden Elephant](https://polyhaven.com/a/carved_wooden_elephant) | Poly Haven | CC0 |
| Portal do Carmo | [Pórtico Lateral Carmo](https://sketchfab.com/3d-models/8a1bd901fc7344e0b552da92034ba4db) | Artur Coelho | CC BY 4.0 |
| Hera | [Ivy](https://sketchfab.com/3d-models/fa1fdd0f3f754ed8973426b2ec972b7d) | Nicholas-3D | CC BY 4.0 |
| Rádio | [Walkie Talkie](https://sketchfab.com/3d-models/5d57f97915a844f584157cb86a474eba) | barism09 | CC BY 4.0 |
| Relógio | [Old Wrist Watch DH](https://sketchfab.com/3d-models/438651fc63e84a8aaf5f58202a79c157) | TwilightFox | CC BY 4.0 |
| Cogumelos | [Shelf Mushroom](https://sketchfab.com/3d-models/7da70e1dfdab4d69b505e3983bdc624e) | Xuuya | CC BY 4.0 |
| Lâmpada, candeeiros, ramos, boia | [Poly Haven](https://polyhaven.com/models) | Poly Haven | CC0 |
| Infetados e armas | lista completa em `credits.ts` | vários | CC BY 4.0 |

As páginas da Grab3D dizem que as malhas partem de geração por IA e são retocadas em Blender. O cabelo em cartões, a pele, o couro, as correias, o coldre e o desgaste foram feitos por cima, em `tools/models/hero.py`. O panejamento, a couraça, a capa e a palma do monumento são feitos em `tools/models/estatua.py`.

### Objetos e superfícies: Poly Haven

Licença [CC0](https://polyhaven.com/license): não obriga a creditar, mas ficam aqui os nomes. Entraram para que nenhuma peça ao lado das digitalizadas parecesse de outro jogo.

- **Conjunto `sala` (12 peças):** [sofa_03](https://polyhaven.com/a/sofa_03), [ArmChair_01](https://polyhaven.com/a/ArmChair_01), [Television_01](https://polyhaven.com/a/Television_01), [vintage_cabinet_01](https://polyhaven.com/a/vintage_cabinet_01), [GothicCommode_01](https://polyhaven.com/a/GothicCommode_01), [ClassicConsole_01](https://polyhaven.com/a/ClassicConsole_01), [vintage_grandfather_clock_01](https://polyhaven.com/a/vintage_grandfather_clock_01), [wooden_bookshelf_worn](https://polyhaven.com/a/wooden_bookshelf_worn), [chinese_screen_panels](https://polyhaven.com/a/chinese_screen_panels), [CashRegister_01](https://polyhaven.com/a/CashRegister_01), [metal_office_desk](https://polyhaven.com/a/metal_office_desk), [side_table_tall_01](https://polyhaven.com/a/side_table_tall_01).
- **Conjunto `quarto` (17 peças):** [old_bed_frame](https://polyhaven.com/a/old_bed_frame), [GothicBed_01](https://polyhaven.com/a/GothicBed_01), [vintage_day_bed](https://polyhaven.com/a/vintage_day_bed), [GothicCabinet_01](https://polyhaven.com/a/GothicCabinet_01), [vintage_suitcase](https://polyhaven.com/a/vintage_suitcase), [mantel_clock_01](https://polyhaven.com/a/mantel_clock_01), [fancy_picture_frame_01](https://polyhaven.com/a/fancy_picture_frame_01), [ornate_mirror_01](https://polyhaven.com/a/ornate_mirror_01), [book_encyclopedia_set_01](https://polyhaven.com/a/book_encyclopedia_set_01), [vintage_oil_lamp](https://polyhaven.com/a/vintage_oil_lamp), [marble_bust_01](https://polyhaven.com/a/marble_bust_01), [wooden_crate_02](https://polyhaven.com/a/wooden_crate_02), [tea_set_01](https://polyhaven.com/a/tea_set_01), [throw_pillows_01](https://polyhaven.com/a/throw_pillows_01), [wooden_bucket_01](https://polyhaven.com/a/wooden_bucket_01), [planter_pot_clay](https://polyhaven.com/a/planter_pot_clay).
- **Conjunto `gare` (21 peças):** [modular_street_seating](https://polyhaven.com/a/modular_street_seating), [mounted_fluorescent_lights](https://polyhaven.com/a/mounted_fluorescent_lights), [flood_lights](https://polyhaven.com/a/flood_lights), [propane_tank](https://polyhaven.com/a/propane_tank), [security_camera_01](https://polyhaven.com/a/security_camera_01), [hanging_industrial_lamp](https://polyhaven.com/a/hanging_industrial_lamp), [caged_hanging_light](https://polyhaven.com/a/caged_hanging_light), [vintage_radio_transceiver](https://polyhaven.com/a/vintage_radio_transceiver), [metal_tool_chest](https://polyhaven.com/a/metal_tool_chest), [old_military_compressor](https://polyhaven.com/a/old_military_compressor), [standing_chalkboard_01](https://polyhaven.com/a/standing_chalkboard_01), [planter_box_01](https://polyhaven.com/a/planter_box_01), [medical_box](https://polyhaven.com/a/medical_box), [metal_stool_01](https://polyhaven.com/a/metal_stool_01), [rubber_boots](https://polyhaven.com/a/rubber_boots), [rollershutter_door](https://polyhaven.com/a/rollershutter_door), [industrial_pastic_container](https://polyhaven.com/a/industrial_pastic_container), [hand_truck](https://polyhaven.com/a/hand_truck), [Rockingchair_01](https://polyhaven.com/a/Rockingchair_01), [old_drill_press](https://polyhaven.com/a/old_drill_press).
- **Conjunto `patio` (26 peças):** [exterior_aircon_unit](https://polyhaven.com/a/exterior_aircon_unit), [covered_car](https://polyhaven.com/a/covered_car), [concrete_road_barrier_02](https://polyhaven.com/a/concrete_road_barrier_02), [metal_trash_can](https://polyhaven.com/a/metal_trash_can), [Barrel_01](https://polyhaven.com/a/Barrel_01), [Barrel_02](https://polyhaven.com/a/Barrel_02), [barrel_stove](https://polyhaven.com/a/barrel_stove), [utility_box_01](https://polyhaven.com/a/utility_box_01), [power_box_01](https://polyhaven.com/a/power_box_01), [cement_bag](https://polyhaven.com/a/cement_bag), [compost_bags](https://polyhaven.com/a/compost_bags), [lifebuoy](https://polyhaven.com/a/lifebuoy), [life_jacket](https://polyhaven.com/a/life_jacket), [ocean_buoy](https://polyhaven.com/a/ocean_buoy), [wooden_ladder](https://polyhaven.com/a/wooden_ladder), [painted_wooden_bench](https://polyhaven.com/a/painted_wooden_bench), [metal_toolbox](https://polyhaven.com/a/metal_toolbox), [industrial_storage_cart](https://polyhaven.com/a/industrial_storage_cart), [ladder_sectioned_01](https://polyhaven.com/a/ladder_sectioned_01), [plastic_monobloc_chair_01](https://polyhaven.com/a/plastic_monobloc_chair_01), [outdoor_table_chair_set_01](https://polyhaven.com/a/outdoor_table_chair_set_01), [worn_metal_rack](https://polyhaven.com/a/worn_metal_rack), [old_military_crate](https://polyhaven.com/a/old_military_crate), [wine_barrel_01](https://polyhaven.com/a/wine_barrel_01), [security_light](https://polyhaven.com/a/security_light).
- **Superfícies (`src/assets/materia`):** pedra, estuque, reboco, tijolo, madeira, telha, metal, cimento, azulejo e panos, mais cinco grãos que dão textura às peças de tinta lisa. O nome de cada digitalização está em `tools/models/materia.py`.

### Objetos: PhysicalAI SimReady Assets, da NVIDIA

[Catálogo no Hugging Face](https://huggingface.co/datasets/nvidia/simready-assets), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Li a lista completa: 3285 peças em 1536 famílias. Destas converti 72, em três conjuntos carregados só onde são precisos:

| Conjunto | O que tem | Onde aparece |
| --- | --- | --- |
| `rua` (20) | bicicletas, motas, triciclo, contentores, sacos, caixotes, paletes, barreiras, cones, holofote, gerador, pneus | ruas do jogo livre e do passeio, Rua do Ouro, Terreiro, cais |
| `casa` (33) | cadeiras, louça, pão, candeeiros, relógios, telefonia, guitarra, livros, molduras, malas | casa pombalina, lojas saqueadas, átrio, cofres, torre do relógio |
| `clinica` (19) | camas, cadeira de rodas, carro de medicação, biombo, seringas, caixas, extintores, máquina de venda | hospital, triagem, tendas do Terreiro, metro |

Alterações feitas a todas: menos triângulos, só as faces que se veem, texturas passadas para um atlas por conjunto, uma segunda malha para a distância. A lista exata de origem está em `tools/models/simready_sets.py`; o processo, em `tools/models/README.md`.

O que ficou de fora, e porquê:

- **Armazém e fábrica** (estantes industriais, tapetes, empilhadores, a maior parte do catálogo): não têm lugar na Baixa.
- **Sinalização e mobiliário urbano dos EUA** (bocas de incêndio, sinais, caixas de correio): denunciavam logo que não é Lisboa.
- **Garrafa de azeite e vassoura**: a primeira ficou deformada ao simplificar e saiu do conjunto; a segunda, tal como a porta de madeira e o candeeiro de teto, está convertida mas ainda sem lugar.
- **Física pronta a simular** (massas, atritos, colisões do USD): o jogo usa as suas próprias colisões, por isso só aproveitei a forma e as texturas.

## Construído a partir de documentação

| Elemento | Referência |
| --- | --- |
| Elevador de Santa Justa | [Restauro de Álvaro Siza, 1994 (CCA)](https://www.cca.qc.ca/en/archives/447183/alvaro-siza-fonds/469692/architectural-projects/483715/renovacao-do-elevador-de-santa-justa-restoration-of-santa-justa-lift-lisbon-portugal-1994), [ornamentos sobre a porta](https://imaginoso.com/portugal/lisbon/santa-justa-elevator-ornaments-above-elevator-door) |
| Convento do Carmo | [Reconstrução 3D histórica (ITEFI-CSIC)](https://www.itefi.csic.es/en/publicaciones/3d-reconstruction-carmo-convent-historical-evolution-and-3d-modeling) |
| Arco, Santa Justa, Rossio e Teatro D. Maria II | Fotografias do Wikimedia Commons, só para medir e comparar (nenhuma entra no jogo): Diego Delso (CC BY-SA 3.0 e 4.0), Jakub Hałun (CC BY 4.0), Luca Galuzzi (CC BY-SA 2.5), Simon Burchell (CC BY-SA 4.0), Anton Zelenov (CC BY-SA 3.0), Haydn Blackey (CC BY-SA 2.0), Chabe01 (CC BY-SA 4.0) |
| Fachadas pombalinas | Fotografias de Lusitana (CC BY 2.5) e desenho de Eugénio dos Santos, 1756 (Arquivo Municipal de Lisboa) |
| Estação do Rossio, Cais das Colunas e chão do Terreiro do Paço | Só descrições escritas: não consegui obter fotografias livres |
| Arco da Rua Augusta | Não encontrei modelo livre. Existe um levantamento laser de 2011 da Faculdade de Arquitetura (archc3d.fa.ulisboa.pt), que é preciso pedir. |

## Adaptado de código aberto

| Elemento | Origem | Licença |
| --- | --- | --- |
| Mexilhões, cracas, sargaço e casca das raízes (`src/story/places/mare.ts`) | [TreeGen](https://github.com/SamG-Coder/treegen-native), © 2026 SamG-Coder e colaboradores | MIT |

As formas foram reescritas para o browser a partir da leitura do código; o programa original não foi compilado nem incluído.

## Encontrado e por usar

| Elemento | Modelo | Autor | Licença |
| --- | --- | --- | --- |
| Elétrico | [Lisbon Tram Model](https://sketchfab.com/3d-models/9c1edd7a396b4779bf59057cc75a5336) | Peak_Creation | CC BY 4.0 |
| Elétrico | [Lowpoly Vintage Streetcar](https://sketchfab.com/3d-models/0a5a267ffc814be49592cab5bdcf5d92) | Flovi Studios | CC BY 4.0 |
| Raízes | [Tree Roots](https://sketchfab.com/3d-models/961841eefc0c4896a42648cc8d480482) | falk lochmann | CC BY 4.0 |
| Entulho | [Concrete rubble](https://sketchfab.com/3d-models/0d654a6e33624665ad20c5191f5d9d95) | matousekfoto | CC BY 4.0 |
| Ruínas | [Abbey Wall Ruins](https://sketchfab.com/3d-models/37936ba6a1674f15be60075315469a43) | tonyflanagan | CC BY 4.0 |
| Fungos | [Polyporus mushroom](https://sketchfab.com/3d-models/fc7ef8ede6bd4301a9fb51987c73f10d) | matousekfoto | CC BY 4.0 |
| Lanterna | [Flashlight](https://sketchfab.com/3d-models/a8def4fb92ee4b3383726d053ff0f0e1) | Wenedi | CC BY 4.0 |

Só para consulta: [Tram 28](https://sketchfab.com/3d-models/tram-28-a1ffd89d2cba4a7a82241858db0db5d8) e [Campo das Cebolas](https://sketchfab.com/3d-models/campo-das-cebolas-lisboa-99f92efbbbb749319d5c17fd2ce8eb75). Confirmar a licença na página antes de usar.
