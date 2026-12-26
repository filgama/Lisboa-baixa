/** Objetos que se apanham e farol do objetivo, comuns a todos os níveis. */
import { findModel, glint, looseModel } from './achados';
import * as THREE from 'three';
import type { WeaponId } from '../../game/gameRules';
import { organicMaterial } from '../creatures/material';
import { gunMaps } from '../models/library';
import { weaponGeometry } from '../creatures/weapons';

export type WorldPickupKind =
  | 'fuse'
  | 'keycard'
  | 'insulin'
  | 'ammo_pistol'
  | 'ammo_shotgun'
  | 'ammo_rifle'
  | 'ammo_fuel'
  | 'weapon_shotgun'
  | 'weapon_rifle'
  | 'weapon_flamethrower'
  | 'medkit';

export interface WorldPickupItem {
  id: string;
  kind: WorldPickupKind;
  label: string;
  x: number;
  z: number;
  collected: boolean;
  mesh: THREE.Group;
  beaconMat: THREE.MeshBasicMaterial;
  baseY: number;
}

export type PickupSpawner = (id: string, kind: WorldPickupKind, label: string, x: number, z: number, baseY?: number) => void;

export function createPickupSpawner(
  scene: THREE.Scene,
  pickups: WorldPickupItem[],
  height: (x: number, z: number) => number = () => 0,
  /** na história as coisas estão pousadas, sem anel nem flutuação */
  real = false
): PickupSpawner {
  const steelMat = new THREE.MeshStandardMaterial({ color: '#8b9296', roughness: 0.35, metalness: 0.8 });
  const ringGeo = new THREE.RingGeometry(0.28, 0.36, 20);
  ringGeo.rotateX(-Math.PI / 2);

  const spawnPickup: PickupSpawner = (
    id: string,
    kind: WorldPickupKind,
    label: string,
    x: number,
    z: number,
    baseY = 0.28
  ) => {
    const group = new THREE.Group();
    group.position.set(x, height(x, z), z);

    const isMission = kind === 'fuse' || kind === 'keycard' || kind === 'insulin' || kind.startsWith('weapon_');
    const beaconColor =
      kind === 'fuse'
        ? '#f5a623'
        : kind === 'keycard'
          ? '#38bdf8'
          : kind === 'insulin'
            ? '#22d3ee'
            : kind === 'medkit'
              ? '#4ade80'
              : '#eab308';

    const beaconMat = new THREE.MeshBasicMaterial({
      color: beaconColor,
      transparent: true,
      opacity: isMission ? 0.72 : 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, beaconMat);
    // em cima de um móvel o anel sobe com ele
    const raised = baseY > 0.5; ring.position.y = raised ? baseY + 0.004 : 0.025; if (raised) ring.scale.setScalar(0.5);
    group.add(ring);

    const itemRoot = new THREE.Group();
    itemRoot.name = 'pickupFloat';
    itemRoot.position.y = baseY;

    const model = real ? findModel(kind) : null, loose = real ? null : looseModel(kind);
    if (model) {
      const y = baseY === 0.28 ? 0 : baseY - 0.02; group.remove(ring); model.rotation.y = Math.sin(x * 12.9 + z * 7.3) * 3; itemRoot.add(model); itemRoot.position.y = y;
      const g = glint(); g.name = 'brilho'; g.position.set(0, y + 0.16, 0); group.add(g); group.userData.rest = y;
    } else if (loose) {
      loose.position.y = -0.1;
      itemRoot.add(loose);
    } else if (kind === 'fuse') {
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.065, 0.32, 12),
        new THREE.MeshStandardMaterial({
          color: '#f5b841',
          emissive: '#d97706',
          emissiveIntensity: 1.5,
          roughness: 0.25,
          metalness: 0.4,
        })
      );
      tube.rotation.z = Math.PI / 2;
      const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.07, 10), steelMat);
      capL.rotation.z = Math.PI / 2;
      capL.position.x = -0.17;
      const capR = capL.clone();
      capR.position.x = 0.17;
      itemRoot.add(tube, capL, capR);
    } else if (kind === 'keycard') {
      const card = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.02, 0.16),
        new THREE.MeshStandardMaterial({
          color: '#7dd3fc',
          emissive: '#0284c7',
          emissiveIntensity: 1.6,
          roughness: 0.2,
          metalness: 0.3,
        })
      );
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.242, 0.024, 0.04),
        new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.5 })
      );
      stripe.position.z = -0.04;
      itemRoot.add(card, stripe);
    } else if (kind === 'insulin') {
      const cooler = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.24, 0.24),
        new THREE.MeshStandardMaterial({
          color: '#e0f2fe',
          emissive: '#0891b2',
          emissiveIntensity: 1.2,
          roughness: 0.25,
          metalness: 0.15,
        })
      );
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.06, 0.26),
        new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.35 })
      );
      lid.position.y = 0.13;
      const cross = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.035, 0.25),
        new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 0.8 })
      );
      itemRoot.add(cooler, lid, cross);
    } else if (kind === 'medkit') {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.14, 0.26),
        new THREE.MeshStandardMaterial({
          color: '#dce7df',
          emissive: '#166534',
          emissiveIntensity: 0.5,
          roughness: 0.45,
        })
      );
      const c1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.15, 0.045),
        new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#16a34a', emissiveIntensity: 0.9 })
      );
      const c2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.15, 0.14),
        new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#16a34a', emissiveIntensity: 0.9 })
      );
      itemRoot.add(box, c1, c2);
    } else if (kind.startsWith('weapon_')) {
      const gun = new THREE.Mesh(weaponGeometry(kind.slice(7) as WeaponId), organicMaterial(0.2, gunMaps(kind.slice(7) as WeaponId)));
      gun.rotation.set(0.25, 0, 0);
      gun.position.set(0, 0.45, -0.3);
      gun.castShadow = true;
      itemRoot.add(gun);
    } else if (kind === 'ammo_fuel') {
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.3, 14),
        new THREE.MeshStandardMaterial({ color: '#8f2b22', roughness: 0.45, metalness: 0.5 })
      );
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 10), steelMat);
      cap.position.y = 0.18;
      itemRoot.add(can, cap);
    } else {
      const isShotgun = kind === 'ammo_shotgun';
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.14, 0.2),
        new THREE.MeshStandardMaterial({
          color: isShotgun ? '#8c2d23' : kind === 'ammo_rifle' ? '#5b3a24' : '#6e653a',
          emissive: isShotgun ? '#7f1d1d' : '#713f12',
          emissiveIntensity: 0.5,
          roughness: 0.55,
          metalness: 0.3,
        })
      );
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.31, 0.04, 0.21),
        new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.35, metalness: 0.7 })
      );
      itemRoot.add(crate, band);
    }

    group.add(itemRoot);
    scene.add(group);
    pickups.push({
      id,
      kind,
      label,
      x,
      z,
      collected: false,
      mesh: group,
      beaconMat,
      baseY,
    });
  };

  return spawnPickup;
}

export function createObjectiveBeacon(scene: THREE.Scene): THREE.Group {
  // Subtle vertical objective guide column (moves dynamically to current mission target)
  const objectiveBeacon = new THREE.Group();
  const colGeo = new THREE.CylinderGeometry(0.06, 0.24, 2.2, 12, 1, true);
  const colMat = new THREE.MeshBasicMaterial({
    color: '#f5a623',
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const colMesh = new THREE.Mesh(colGeo, colMat);
  colMesh.position.y = 1.1;
  objectiveBeacon.add(colMesh);
  scene.add(objectiveBeacon);
  return objectiveBeacon;
}
