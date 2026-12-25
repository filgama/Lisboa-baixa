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
  cc('Mochila', 'Old Soviet Backpack', 'twilightfox', 'bb89dfa7ec13478e85645497dfeafdcd'),
  cc('M1911-S', 'Colt 1911', 'AlexChuchvaga', '561fccb5b3314feda06da315b8d36553'),
  cc('Bruiser', 'Remington 870', 'tris09', '26e37df4c38c4e8a9da8adeb4b66bff6'),
  cc('Hunter-06', 'Kar98k', 'I_Live', 'c383b7ac23854314989773776e6c76ff'),
  cc('Vanguard', 'Fire Axe', 'kegor', 'd1fc9213f66c4440ad16b2e2862e2b09'),
  cc('Incinerator MK-I', 'Apocalyptic Flamethrower', 'Nazareno_rojas', '3f3ed85845574db48b4c943161469d14'),
  { use: 'Sobrevivente e roupa dos infetados', title: 'Microsoft Rocketbox Avatar Library', author: 'Microsoft', url: 'https://github.com/microsoft/Microsoft-Rocketbox', licence: 'MIT' },
];
export const CHANGES = 'Todos os modelos foram alterados: pose, cores, texturas, menos polígonos e peças novas por cima.';
