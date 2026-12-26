/** Autoria dos modelos externos. A licença CC BY obriga a mostrar isto no jogo. */
export interface Credit { use: string; title: string; author: string; url: string; licence: string }
const cc = (use: string, title: string, author: string, uid: string): Credit => ({ use, title, author, url: `https://sketchfab.com/3d-models/${uid}`, licence: 'CC BY 4.0' });
export const CREDITS: Credit[] = [
  cc('Espreitador', 'Zombie', 'bumstrum', '25c230a1e2f2462fa3de298fc8bca30a'),
  cc('Gritador', 'Ghoul', 'bumstrum', 'f37f43b23fd541df8a2926571acfce70'),
  cc('Tecedor', 'zombie', 'Gowo.Stoyanov', '5255e8c1c264450c94ff28676200bcbb'),
  cc('Inchado', 'zombie', 'Gowo.Stoyanov', 'a344286c1a364d96b08c35a26317e961'),
  cc('Quimera', 'Mutant', 'Dekolator', '849ce817170d42f7adc9c5d8a4b983b4'),
  cc('Crânios da Quimera', 'ZOMBIE CORPSE', 'Colin.Greenall', 'bb2ebca80471423a93a60a6552928abe'),
  cc('M1911-S', 'Colt 1911', 'AlexChuchvaga', '561fccb5b3314feda06da315b8d36553'),
  cc('Bruiser', 'Remington 870', 'tris09', '26e37df4c38c4e8a9da8adeb4b66bff6'),
  cc('Hunter-06', 'Kar98k', 'I_Live', 'c383b7ac23854314989773776e6c76ff'),
  cc('Vanguard', 'Fire Axe', 'kegor', 'd1fc9213f66c4440ad16b2e2862e2b09'),
  cc('Incinerator MK-I', 'Apocalyptic Flamethrower', 'Nazareno_rojas', '3f3ed85845574db48b4c943161469d14'),
  cc('Portal da nave do Carmo', 'Pórtico Lateral, Convento do Carmo', 'Artur Coelho', '8a1bd901fc7344e0b552da92034ba4db'),
  cc('Hera', 'Ivy For Games for Free', 'Nicholas-3D', 'fa1fdd0f3f754ed8973426b2ec972b7d'),
  cc('Rádio de peito', 'Walkie Talkie', 'barism09', '5d57f97915a844f584157cb86a474eba'),
  cc('Relógio de pulso', 'Old Wrist Watch DH', 'TwilightFox', '438651fc63e84a8aaf5f58202a79c157'),
  cc('Cogumelos nas colunas', 'Shelf Mushroom', 'Xuuya', '7da70e1dfdab4d69b505e3983bdc624e'),
  { use: 'Lâmpada da cabina, candeeiros, ramos e boia', title: 'Industrial Wall Lamp, Street Lamp 01, Dry Branches Medium 01, Lifebuoy', author: 'Poly Haven', url: 'https://polyhaven.com/models', licence: 'CC0' },
  { use: 'Monumento a D. José I: cavalos e elefante', title: 'Horse Statue 01, Carved Wooden Elephant', author: 'Poly Haven', url: 'https://polyhaven.com/models', licence: 'CC0' },
  { use: 'Tomás: cara, mãos, botas e mochila', title: 'Hiker (malha de origem gerada por IA, segundo a página)', author: 'Grab3D', url: 'https://grab3d.com/models/characters/hiker/', licence: 'CC0' },
  { use: 'Tomás: cabelo, blusão e calças', title: 'Casual Man (malha de origem gerada por IA, segundo a página)', author: 'Grab3D', url: 'https://grab3d.com/models/characters/man/', licence: 'CC0' },
  { use: 'Inês e roupa dos infetados', title: 'Microsoft Rocketbox Avatar Library', author: 'Microsoft', url: 'https://github.com/microsoft/Microsoft-Rocketbox', licence: 'MIT' },
  { use: 'Objetos das ruas, das casas e do hospital: bicicletas, motas, lixo, louça, relógios, camas e material clínico', title: 'PhysicalAI SimReady Assets', author: 'NVIDIA', url: 'https://huggingface.co/datasets/nvidia/simready-assets', licence: 'CC BY 4.0' },
  { use: 'Mobiliário, objetos de rua e superfícies: pedra, reboco, madeira, telha, metal e tecido', title: 'Modelos e texturas digitalizados (lista em docs/REFERENCIAS-3D.md)', author: 'Poly Haven', url: 'https://polyhaven.com', licence: 'CC0' },
  { use: 'Formas de mexilhões, cracas, sargaço e raízes, reescritas a partir do código', title: 'TreeGen', author: 'SamG-Coder e colaboradores, © 2026', url: 'https://github.com/SamG-Coder/treegen-native', licence: 'MIT' },
];
export const CHANGES = 'Todos os modelos foram alterados: pose, cores, texturas, menos polígonos e peças novas por cima.';
