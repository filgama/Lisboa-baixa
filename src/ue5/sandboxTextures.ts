import * as THREE from 'three';
import concreteImgUrl from '../assets/images/ue5_weathered_concrete_1798201428994.jpg';
import mossImgUrl from '../assets/images/ue5_overgrown_moss_1798201430299.jpg';
import rustedMetalImgUrl from '../assets/images/ue5_rusted_quarantine_metal_1798201430658.jpg';
import hospitalTilesImgUrl from '../assets/images/ue5_hospital_tiles_1798202731969.jpg';
import peelingPlasterImgUrl from '../assets/images/ue5_peeling_plaster_1798202733886.jpg';
import cordycepsImgUrl from '../assets/images/cordyceps_fungus_plates_1798201020891.jpg';

export interface PbrMaterialMaps {
  albedo: THREE.Texture;
  normal: THREE.Texture;
  roughness: THREE.Texture;
  height: THREE.Texture;
}

export interface SandboxTextureBundle {
  concrete: PbrMaterialMaps;
  moss: PbrMaterialMaps;
  rustedMetal: PbrMaterialMaps;
  hospitalTiles: PbrMaterialMaps;
  peelingPlaster: PbrMaterialMaps;
  cordyceps: PbrMaterialMaps;
  denimWeathered: PbrMaterialMaps;
  packCanvas: PbrMaterialMaps;
  hairStrands: PbrMaterialMaps;
  leatherWorn: PbrMaterialMaps;
  faceSkin: THREE.Texture;
  flashlightIes: THREE.Texture;
  contactShadow: THREE.Texture;
  dispose: () => void;
}

type FallbackKind =
  | 'concrete'
  | 'moss'
  | 'metal'
  | 'tiles'
  | 'plaster'
  | 'cordyceps'
  | 'denim'
  | 'packCanvas'
  | 'hair'
  | 'leather';

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createCanvas(size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function paintFallbackAlbedo(kind: FallbackKind, size = 256): HTMLCanvasElement {
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (kind === 'concrete') {
    ctx.fillStyle = '#535856';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 800; i++) {
      const x = hash2d(i, 1.3) * size;
      const y = hash2d(i, 7.9) * size;
      const r = 2 + hash2d(i, 3.7) * 14;
      const lum = Math.round(56 + hash2d(i, 11.1) * 40);
      ctx.fillStyle = `rgba(${lum}, ${lum + 4}, ${lum + 2}, 0.28)`;
      ctx.fillRect(x, y, r, r);
    }
    // Hospital floor tile seams
    ctx.strokeStyle = 'rgba(22, 27, 25, 0.72)';
    ctx.lineWidth = 2;
    const step = size / 4;
    for (let g = 0; g <= 4; g++) {
      ctx.beginPath();
      ctx.moveTo(0, g * step);
      ctx.lineTo(size, g * step);
      ctx.moveTo(g * step, 0);
      ctx.lineTo(g * step, size);
      ctx.stroke();
    }
  } else if (kind === 'moss') {
    ctx.fillStyle = '#263a24';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1200; i++) {
      const x = hash2d(i, 2.7) * size;
      const y = hash2d(i, 6.4) * size;
      const r = 2 + hash2d(i, 15.2) * 8;
      const g = Math.round(48 + hash2d(i, 19.3) * 56);
      const red = Math.round(g * 0.6);
      const b = Math.round(g * 0.42);
      ctx.fillStyle = `rgba(${red}, ${g}, ${b}, 0.45)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'tiles') {
    ctx.fillStyle = '#757b72';
    ctx.fillRect(0, 0, size, size);
    const rows = 8;
    const cols = 4;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const shade = Math.round(108 + hash2d(r * 7 + c, 4.1) * 38);
        ctx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade - 4})`;
        ctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
      }
    }
    ctx.fillStyle = 'rgba(26, 36, 24, 0.45)';
    ctx.fillRect(0, size * 0.78, size, size * 0.22);
  } else if (kind === 'plaster') {
    ctx.fillStyle = '#6c7264';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 550; i++) {
      const x = hash2d(i, 3.1) * size;
      const y = hash2d(i, 9.4) * size;
      const w = 8 + hash2d(i, 14.3) * 32;
      const h = 8 + hash2d(i, 17.8) * 28;
      const dark = hash2d(i, 21.1) > 0.55;
      ctx.fillStyle = dark ? 'rgba(46, 52, 45, 0.36)' : 'rgba(130, 134, 118, 0.28)';
      ctx.fillRect(x, y, w, h);
    }
  } else if (kind === 'cordyceps') {
    ctx.fillStyle = '#7d5a34';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 500; i++) {
      const x = hash2d(i, 5.2) * size;
      const y = hash2d(i, 8.9) * size;
      const r = 3 + hash2d(i, 13.7) * 14;
      const warm = Math.round(115 + hash2d(i, 19.8) * 70);
      ctx.fillStyle = `rgba(${warm}, ${Math.round(warm * 0.72)}, ${Math.round(warm * 0.36)}, 0.42)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'denim') {
    // Dark slate-indigo denim twill dusted with earthy olive-brown mud stains
    ctx.fillStyle = '#2b3640';
    ctx.fillRect(0, 0, size, size);
    // Fine diagonal denim twill weave
    ctx.strokeStyle = 'rgba(72, 90, 106, 0.24)';
    ctx.lineWidth = 1;
    for (let d = -size; d < size * 2; d += 3) {
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d + size, size);
      ctx.stroke();
    }
    // Worn vertical denim fading streaks
    for (let i = 0; i < 420; i++) {
      const x = hash2d(i, 1.9) * size;
      const y = hash2d(i, 6.7) * size;
      const w = 1 + hash2d(i, 9.2) * 3;
      const h = 8 + hash2d(i, 12.8) * 26;
      const light = hash2d(i, 16.4) > 0.45;
      ctx.fillStyle = light ? 'rgba(90, 108, 124, 0.14)' : 'rgba(22, 28, 34, 0.22)';
      ctx.fillRect(x, y, w, h);
    }
    // Earthy olive-brown mud & dust patches (matches turnaround shoulders/thighs/hem)
    for (let i = 0; i < 240; i++) {
      const x = hash2d(i, 22.3) * size;
      const y = hash2d(i, 27.1) * size;
      const r = 4 + hash2d(i, 31.7) * 18;
      const warm = Math.round(86 + hash2d(i, 35.9) * 34);
      ctx.fillStyle = `rgba(${warm}, ${Math.round(warm * 0.82)}, ${Math.round(warm * 0.54)}, 0.22)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle twin jacket/jean seam topstitching
    ctx.strokeStyle = 'rgba(138, 108, 72, 0.32)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(size * 0.25, 0);
    ctx.lineTo(size * 0.25, size);
    ctx.moveTo(size * 0.75, 0);
    ctx.lineTo(size * 0.75, size);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (kind === 'packCanvas') {
    // Weathered olive-khaki tactical canvas weave
    ctx.fillStyle = '#4e543d';
    ctx.fillRect(0, 0, size, size);
    // Heavy canvas crosshatch weave
    for (let x = 0; x < size; x += 3) {
      ctx.fillStyle = x % 6 === 0 ? 'rgba(105, 110, 82, 0.18)' : 'rgba(34, 38, 28, 0.16)';
      ctx.fillRect(x, 0, 1, size);
    }
    for (let y = 0; y < size; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(98, 104, 78, 0.16)' : 'rgba(30, 34, 24, 0.16)';
      ctx.fillRect(0, y, size, 1);
    }
    // Dust & grime wear blotches
    for (let i = 0; i < 300; i++) {
      const x = hash2d(i, 4.9) * size;
      const y = hash2d(i, 8.3) * size;
      const r = 4 + hash2d(i, 13.1) * 16;
      const dusty = hash2d(i, 19.7) > 0.5;
      ctx.fillStyle = dusty ? 'rgba(128, 118, 92, 0.22)' : 'rgba(38, 40, 29, 0.26)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'hair') {
    // Shaggy layered dark chestnut-brown hair with subtle salt-and-pepper strands
    ctx.fillStyle = '#3f2e21';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 950; i++) {
      const x = hash2d(i, 2.1) * size;
      const y = hash2d(i, 5.8) * size;
      const len = 12 + hash2d(i, 11.4) * 28;
      const tilt = (hash2d(i, 14.9) - 0.5) * 6;
      const pick = hash2d(i, 18.2);
      ctx.strokeStyle =
        pick > 0.92
          ? 'rgba(156, 148, 138, 0.36)' // subtle salt-and-pepper strand
          : pick > 0.45
            ? 'rgba(104, 78, 56, 0.44)'
            : 'rgba(36, 25, 17, 0.52)';
      ctx.lineWidth = 1 + hash2d(i, 23.1) * 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + tilt, y + len);
      ctx.stroke();
    }
  } else if (kind === 'leather') {
    // Rich weathered saddle-brown leather with grain & edge scuffs
    ctx.fillStyle = '#523420';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 650; i++) {
      const x = hash2d(i, 3.7) * size;
      const y = hash2d(i, 7.1) * size;
      const r = 1.5 + hash2d(i, 10.6) * 7;
      const scuff = hash2d(i, 15.9) > 0.62;
      ctx.fillStyle = scuff ? 'rgba(128, 86, 54, 0.24)' : 'rgba(42, 24, 14, 0.26)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#383f3d';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 400; i++) {
      const x = hash2d(i, 4.1) * size;
      const y = hash2d(i, 8.6) * size;
      const w = 6 + hash2d(i, 12.7) * 28;
      const h = 3 + hash2d(i, 18.2) * 18;
      const isRust = hash2d(i, 25.1) > 0.55;
      ctx.fillStyle = isRust ? 'rgba(118, 61, 34, 0.36)' : 'rgba(42, 49, 50, 0.32)';
      ctx.fillRect(x, y, w, h);
    }
  }

  return canvas;
}

function bakeDerivedCanvases(
  source: HTMLImageElement | HTMLCanvasElement,
  size: number,
  normalStrength: number,
  roughMin: number,
  roughMax: number,
  invertHeight = false
): {
  albedoCanvas: HTMLCanvasElement;
  normalCanvas: HTMLCanvasElement;
  roughnessCanvas: HTMLCanvasElement;
  heightCanvas: HTMLCanvasElement;
} {
  const albedoCanvas = createCanvas(size);
  const aCtx = albedoCanvas.getContext('2d');
  if (!aCtx) {
    return {
      albedoCanvas,
      normalCanvas: createCanvas(size),
      roughnessCanvas: createCanvas(size),
      heightCanvas: createCanvas(size),
    };
  }
  aCtx.drawImage(source, 0, 0, size, size);
  const srcData = aCtx.getImageData(0, 0, size, size).data;

  const heightField = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const r = srcData[i * 4];
    const g = srcData[i * 4 + 1];
    const b = srcData[i * 4 + 2];
    let lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (invertHeight) lum = 1 - lum;
    heightField[i] = lum;
  }

  const normalCanvas = createCanvas(size);
  const nCtx = normalCanvas.getContext('2d');
  const roughnessCanvas = createCanvas(size);
  const rCtx = roughnessCanvas.getContext('2d');
  const heightCanvas = createCanvas(size);
  const hCtx = heightCanvas.getContext('2d');

  if (nCtx && rCtx && hCtx) {
    const nImg = nCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const hImg = hCtx.createImageData(size, size);

    const sampleH = (x: number, y: number): number => {
      const wx = ((x % size) + size) % size;
      const wy = ((y % size) + size) % size;
      return heightField[wy * size + wx];
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = y * size + x;
        const p = idx * 4;
        const h = heightField[idx];

        const tl = sampleH(x - 1, y - 1);
        const t = sampleH(x, y - 1);
        const tr = sampleH(x + 1, y - 1);
        const l = sampleH(x - 1, y);
        const r = sampleH(x + 1, y);
        const bl = sampleH(x - 1, y + 1);
        const b = sampleH(x, y + 1);
        const br = sampleH(x + 1, y + 1);

        const dX = tr + 2 * r + br - (tl + 2 * l + bl);
        const dY = bl + 2 * b + br - (tl + 2 * t + tr);

        let nx = -dX * normalStrength;
        let ny = -dY * normalStrength;
        let nz = 1.0;
        const invLen = 1 / Math.hypot(nx, ny, nz);
        nx *= invLen;
        ny *= invLen;
        nz *= invLen;

        nImg.data[p] = Math.round((nx * 0.5 + 0.5) * 255);
        nImg.data[p + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        nImg.data[p + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        nImg.data[p + 3] = 255;

        const rough = Math.round((roughMin + (1 - h) * (roughMax - roughMin)) * 255);
        rImg.data[p] = rough;
        rImg.data[p + 1] = rough;
        rImg.data[p + 2] = rough;
        rImg.data[p + 3] = 255;

        const hv = Math.round(h * 255);
        hImg.data[p] = hv;
        hImg.data[p + 1] = hv;
        hImg.data[p + 2] = hv;
        hImg.data[p + 3] = 255;
      }
    }

    nCtx.putImageData(nImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    hCtx.putImageData(hImg, 0, 0);
  }

  return { albedoCanvas, normalCanvas, roughnessCanvas, heightCanvas };
}

function configureTexture(
  tex: THREE.Texture,
  isColor: boolean,
  anisotropy: number,
  repeat = 1
): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFlashlightIesTexture(): THREE.Texture {
  const size = 256;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 4, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(255, 250, 238, 1.0)');
    grad.addColorStop(0.24, 'rgba(255, 244, 224, 0.96)');
    grad.addColorStop(0.45, 'rgba(235, 224, 206, 0.58)');
    grad.addColorStop(0.62, 'rgba(246, 238, 224, 0.72)');
    grad.addColorStop(0.76, 'rgba(210, 204, 194, 0.22)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.Texture {
  const size = 128;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 6, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(5, 7, 8, 0.82)');
    grad.addColorStop(0.55, 'rgba(5, 7, 8, 0.36)');
    grad.addColorStop(1.0, 'rgba(5, 7, 8, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createSurvivorFaceTexture(): THREE.Texture {
  // Equirectangular UV map aligned to Three.js SphereGeometry rotated so front (+Z) sits at u = 0.5
  const w = 512;
  const h = 512;
  const canvas = createCanvas(w);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Weathered warm tan skin base with subtle cheek/forehead warmth
    const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
    baseGrad.addColorStop(0.0, '#8d644d');
    baseGrad.addColorStop(0.28, '#be9074');
    baseGrad.addColorStop(0.55, '#c49478');
    baseGrad.addColorStop(0.82, '#9c7159');
    baseGrad.addColorStop(1.0, '#785440');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle organic skin pores & weathered sun-freckling
    for (let i = 0; i < 1600; i++) {
      const px = hash2d(i, 3.1) * w;
      const py = hash2d(i, 8.7) * h;
      const r = 0.8 + hash2d(i, 12.4) * 2.2;
      const warm = hash2d(i, 19.1) > 0.5;
      ctx.fillStyle = warm ? 'rgba(155, 98, 74, 0.09)' : 'rgba(218, 178, 150, 0.08)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const cx = w * 0.5;

    // Forehead grime & furrowed brow shadow
    const browShadow = ctx.createRadialGradient(cx, h * 0.44, 6, cx, h * 0.44, 88);
    browShadow.addColorStop(0, 'rgba(66, 40, 28, 0.36)');
    browShadow.addColorStop(1, 'rgba(66, 40, 28, 0)');
    ctx.fillStyle = browShadow;
    ctx.fillRect(cx - 100, h * 0.34, 200, 95);

    // Forehead expression creases
    ctx.strokeStyle = 'rgba(92, 58, 42, 0.32)';
    ctx.lineWidth = 1.5;
    for (const fy of [0.355, 0.38]) {
      ctx.beginPath();
      ctx.moveTo(cx - 42, h * fy);
      ctx.quadraticCurveTo(cx, h * (fy - 0.006), cx + 42, h * fy);
      ctx.stroke();
    }

    // Deep-set eye sockets + realistic eyes + rugged dark-brown eyebrows
    for (const side of [-1, 1]) {
      const ex = cx + side * 34;
      const ey = h * 0.468;

      // Subtle under-eye fatigue shadow
      const socket = ctx.createRadialGradient(ex, ey + 4, 4, ex, ey + 4, 26);
      socket.addColorStop(0, 'rgba(54, 34, 26, 0.48)');
      socket.addColorStop(1, 'rgba(54, 34, 26, 0)');
      ctx.fillStyle = socket;
      ctx.beginPath();
      ctx.arc(ex, ey + 4, 26, 0, Math.PI * 2);
      ctx.fill();

      // Sclera (almond eye shape)
      ctx.fillStyle = '#ddd3cb';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 11.5, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Warm dark hazel-brown iris + pupil + subtle specular glint
      ctx.fillStyle = '#3c2a1e';
      ctx.beginPath();
      ctx.arc(ex, ey, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#140f0c';
      ctx.beginPath();
      ctx.arc(ex, ey, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,250,242,0.75)';
      ctx.beginPath();
      ctx.arc(ex - 1.6, ey - 1.5, 1.1, 0, Math.PI * 2);
      ctx.fill();

      // Upper eyelid crease
      ctx.strokeStyle = '#2d1c14';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(ex - 13, ey + 0.5);
      ctx.quadraticCurveTo(ex, ey - 7.5, ex + 13, ey + 0.5);
      ctx.stroke();

      // Thick weathered dark-brown eyebrow with subtle downward furrow
      ctx.strokeStyle = '#332318';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - side * 16, ey - 11.5);
      ctx.quadraticCurveTo(ex, ey - 15.5, ex + side * 17, ey - 12.5);
      ctx.stroke();
    }

    // Nose bridge highlight & nostrils shadow
    const noseGrad = ctx.createLinearGradient(cx - 10, h * 0.47, cx + 10, h * 0.47);
    noseGrad.addColorStop(0, 'rgba(92, 58, 42, 0.28)');
    noseGrad.addColorStop(0.5, 'rgba(232, 194, 168, 0.28)');
    noseGrad.addColorStop(1, 'rgba(92, 58, 42, 0.28)');
    ctx.fillStyle = noseGrad;
    ctx.fillRect(cx - 10, h * 0.465, 20, h * 0.088);

    ctx.fillStyle = 'rgba(64, 38, 28, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx - 7, h * 0.556, 4.5, 2.6, 0.2, 0, Math.PI * 2);
    ctx.ellipse(cx + 7, h * 0.556, 4.5, 2.6, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Rugged Full Salt-and-Pepper Beard, Sideburns & Mustache (matches Front & Profile portrait inset!)
    const drawBeardHair = (x: number, y: number, len: number, angle: number, seed: number) => {
      const p = hash2d(seed, 4.3);
      ctx.strokeStyle =
        p > 0.84
          ? 'rgba(176, 170, 162, 0.55)' // salt-and-pepper grey hairs
          : p > 0.42
            ? 'rgba(68, 48, 34, 0.72)'
            : 'rgba(34, 23, 16, 0.78)';
      ctx.lineWidth = 1.4 + hash2d(seed, 9.1) * 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.sin(angle) * len, y + Math.cos(angle) * len);
      ctx.stroke();
    };

    // Soft dark beard under-tone on cheeks, chin, and jaw
    const beardBase = ctx.createRadialGradient(cx, h * 0.65, 22, cx, h * 0.65, 118);
    beardBase.addColorStop(0, 'rgba(42, 30, 22, 0.86)');
    beardBase.addColorStop(0.7, 'rgba(54, 38, 28, 0.68)');
    beardBase.addColorStop(1, 'rgba(54, 38, 28, 0)');
    ctx.fillStyle = beardBase;
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.665, 108, 76, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dense salt-and-pepper beard & cheek stubble strokes
    for (let i = 0; i < 1850; i++) {
      const a = (hash2d(i, 1.7) - 0.5) * Math.PI * 1.15;
      const rad = Math.sqrt(hash2d(i, 6.2));
      const bx = cx + Math.sin(a) * rad * 102;
      const by = h * 0.595 + Math.cos(a * 0.85) * rad * 82;
      // Leave clean opening around mouth/lips
      if (Math.abs(bx - cx) < 22 && by > h * 0.6 && by < h * 0.632) continue;
      if (by < h * 0.53) continue;
      drawBeardHair(bx, by, 5 + hash2d(i, 13.7) * 8, (bx - cx) * 0.004, i);
    }

    // Mustache above upper lip
    for (let i = 0; i < 240; i++) {
      const mx = cx + (hash2d(i, 21.1) - 0.5) * 62;
      const my = h * 0.58 + (hash2d(i, 24.8) - 0.5) * 14 + Math.abs(mx - cx) * 0.16;
      drawBeardHair(mx, my, 5 + hash2d(i, 29.2) * 5, (mx - cx) * 0.012, i + 3000);
    }

    // Weathered stern lips
    ctx.fillStyle = '#8b5b4e';
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.614, 19, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#482820';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 19, h * 0.614);
    ctx.quadraticCurveTo(cx, h * 0.611, cx + 19, h * 0.614);
    ctx.stroke();

    // Dark hair back/top fade for seamless scalp transition
    const hairBackGrad = ctx.createLinearGradient(0, 0, 0, h * 0.34);
    hairBackGrad.addColorStop(0, '#36261b');
    hairBackGrad.addColorStop(0.75, 'rgba(54, 38, 27, 0.88)');
    hairBackGrad.addColorStop(1, 'rgba(54, 38, 27, 0)');
    ctx.fillStyle = hairBackGrad;
    ctx.fillRect(0, 0, w, h * 0.34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSandboxTextures(
  maxAnisotropy: number,
  textureSize = 512,
  onUpgrade?: () => void
): SandboxTextureBundle {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));
  const tracked: THREE.Texture[] = [];
  const pendingImages: HTMLImageElement[] = [];
  let disposed = false;

  const createPack = (
    kind: FallbackKind,
    imgUrl: string,
    normalStrength: number,
    roughMin: number,
    roughMax: number,
    bakeSize: number
  ): PbrMaterialMaps => {
    const fallback = paintFallbackAlbedo(kind, bakeSize);
    const init = bakeDerivedCanvases(fallback, bakeSize, normalStrength, roughMin, roughMax);

    const albedo = configureTexture(new THREE.CanvasTexture(init.albedoCanvas), true, aniso);
    const normal = configureTexture(new THREE.CanvasTexture(init.normalCanvas), false, aniso);
    const roughness = configureTexture(new THREE.CanvasTexture(init.roughnessCanvas), false, aniso);
    const height = configureTexture(new THREE.CanvasTexture(init.heightCanvas), false, aniso);
    tracked.push(albedo, normal, roughness, height);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    pendingImages.push(img);
    img.onload = () => {
      if (disposed) return;
      const upgraded = bakeDerivedCanvases(img, bakeSize, normalStrength, roughMin, roughMax);
      if (disposed) return;
      albedo.image = upgraded.albedoCanvas;
      albedo.needsUpdate = true;
      normal.image = upgraded.normalCanvas;
      normal.needsUpdate = true;
      roughness.image = upgraded.roughnessCanvas;
      roughness.needsUpdate = true;
      height.image = upgraded.heightCanvas;
      height.needsUpdate = true;
      onUpgrade?.();
    };
    img.onerror = () => {
      // Keep procedural PBR fallback maps if asset fails to decode
    };
    img.src = THREE.DefaultLoadingManager.resolveURL(imgUrl);

    return { albedo, normal, roughness, height };
  };

  const createProceduralPack = (
    kind: FallbackKind,
    normalStrength: number,
    roughMin: number,
    roughMax: number,
    bakeSize = 256
  ): PbrMaterialMaps => {
    const src = paintFallbackAlbedo(kind, bakeSize);
    const baked = bakeDerivedCanvases(src, bakeSize, normalStrength, roughMin, roughMax);
    const albedo = configureTexture(new THREE.CanvasTexture(baked.albedoCanvas), true, aniso);
    const normal = configureTexture(new THREE.CanvasTexture(baked.normalCanvas), false, aniso);
    const roughness = configureTexture(new THREE.CanvasTexture(baked.roughnessCanvas), false, aniso);
    const height = configureTexture(new THREE.CanvasTexture(baked.heightCanvas), false, aniso);
    tracked.push(albedo, normal, roughness, height);
    return { albedo, normal, roughness, height };
  };

  const concrete = createPack('concrete', concreteImgUrl, 3.0, 0.56, 0.92, textureSize);
  const moss = createPack('moss', mossImgUrl, 2.6, 0.74, 0.95, textureSize);
  const rustedMetal = createPack('metal', rustedMetalImgUrl, 2.8, 0.4, 0.85, textureSize);
  const hospitalTiles = createPack('tiles', hospitalTilesImgUrl, 3.2, 0.34, 0.76, textureSize);
  const peelingPlaster = createPack('plaster', peelingPlasterImgUrl, 3.4, 0.68, 0.95, textureSize);
  const cordyceps = createPack('cordyceps', cordycepsImgUrl, 3.0, 0.62, 0.9, Math.min(256, textureSize));
  const charTexSize = Math.min(256, textureSize);
  const denimWeathered = createProceduralPack('denim', 2.2, 0.74, 0.94, charTexSize);
  const packCanvas = createProceduralPack('packCanvas', 2.4, 0.78, 0.96, charTexSize);
  const hairStrands = createProceduralPack('hair', 2.8, 0.76, 0.94, charTexSize);
  const leatherWorn = createProceduralPack('leather', 2.0, 0.48, 0.74, charTexSize);
  const faceSkin = createSurvivorFaceTexture();
  const flashlightIes = createFlashlightIesTexture();
  const contactShadow = createContactShadowTexture();
  tracked.push(faceSkin, flashlightIes, contactShadow);

  return {
    concrete,
    moss,
    rustedMetal,
    hospitalTiles,
    peelingPlaster,
    cordyceps,
    denimWeathered,
    packCanvas,
    hairStrands,
    leatherWorn,
    faceSkin,
    flashlightIes,
    contactShadow,
    dispose: () => {
      disposed = true;
      for (const img of pendingImages) {
        img.onload = null;
        img.onerror = null;
      }
      pendingImages.length = 0;
      for (const tex of tracked) {
        tex.dispose();
      }
    },
  };
}
