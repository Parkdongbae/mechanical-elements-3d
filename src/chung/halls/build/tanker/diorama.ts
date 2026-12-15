// 방 안 전시 build-seosan-tanker(전용 장면 체험의 입구): 틈 앞에 폐유조선을 댄 물막이 현장 축소 모형.
// 24초 동안 되풀이: 배가 떠 있고 물살이 빠름 → 물을 채워 앉음(물살 잦아듦) → 돌·흙으로 메움 → 배가 떠오름.
// 장면(1 m)을 1/200 로 줄인 묶음(sceneG)에 그린다. 받침 윗면이 y = 0.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { textPlane } from '../../../../musk/kit/text';
import { DIORAMA as T, SIMPLE } from './data';
import { DEPTH, DRAFT_EMPTY, LEVELS, SHIP_B, SHIP_D, SHIP_L, current, judge, type Ship } from './sim';
import { ARM_END, CREST, CREST_HALF, FILL_START, SLOPE } from './world';
import { collapseColors } from './collapse';
import { buildTanker, buildTruck, buildTug, dikeGeometry, dikeHead, dikeSection, rockTexture } from './hull';

const K = 1 / 200;
const HALF_X = 360; // 장면 m(모형 반 길이 1.8 m)
const HALF_Z = 220;

export interface Diorama {
  group: THREE.Group;
  update(dt: number, t: number): void;
}

export function buildDiorama(kit: HallKit): Diorama {
  const g = new THREE.Group();
  const sceneG = new THREE.Group();
  sceneG.scale.setScalar(K);
  sceneG.position.y = DEPTH * K; // 물 표면 = 장면 y 0
  g.add(sceneG);
  const stat = new THREE.Group();
  sceneG.add(stat);

  // 바다(판): 위 = 물 표면, 아래 = 바닥
  const sea = new THREE.Mesh(new THREE.BoxGeometry(HALF_X * 2, DEPTH, HALF_Z * 2), new THREE.MeshStandardMaterial({ color: 0x1f5468, roughness: 0.18, metalness: 0.15 }));
  sea.position.y = -DEPTH / 2;
  stat.add(sea);
  // 방조제 두 팔과 머리
  const rock = new THREE.MeshStandardMaterial({ map: rockTexture(0), roughness: 0.95 });
  const sec = dikeSection(CREST_HALF, CREST, -DEPTH, SLOPE);
  const armLen = HALF_X - ARM_END - 1;
  for (const sd of [-1, 1]) {
    const arm = new THREE.Mesh(dikeGeometry(sec, armLen, 0.08), rock);
    arm.position.x = sd > 0 ? ARM_END : -ARM_END;
    if (sd < 0) arm.rotation.y = Math.PI;
    stat.add(arm);
    const head = new THREE.Mesh(dikeHead(CREST_HALF, CREST, -DEPTH, SLOPE, 0.08), rock);
    head.position.x = sd * ARM_END;
    if (sd < 0) head.rotation.y = Math.PI;
    stat.add(head);
  }
  // 다른 메움 둑 단면(배 뒤 안쪽)
  const fs = new THREE.Shape();
  fs.moveTo(-14, -DEPTH + 0.5);
  fs.lineTo(56, -DEPTH + 0.5);
  fs.lineTo(32, 0);
  fs.lineTo(26, CREST + 0.3);
  fs.lineTo(-6, CREST + 0.3);
  fs.lineTo(-10, 0);
  fs.closePath();
  const fillGeo = dikeGeometry(fs, FILL_START, 0.08);
  const fillMat = new THREE.MeshStandardMaterial({ map: rockTexture(0), color: 0xe2d2b0, roughness: 1 });
  const fillL = new THREE.Mesh(fillGeo, fillMat);
  const fillR = new THREE.Mesh(fillGeo, fillMat);
  fillL.position.x = -FILL_START;
  fillR.position.x = FILL_START;
  sceneG.add(fillL, fillR);
  // 덤프트럭 한 대(오른쪽 팔 위, 짐칸을 든 채)
  const truck = buildTruck(0xf2c12e, 1.6);
  truck.group.position.set(ARM_END + 30, CREST, 4);
  truck.bed.rotation.z = 0.6;
  truck.load.removeFromParent();
  stat.add(truck.group);
  // 배 자리(틈 앞에 나란히 닿은 곳)
  const s: Ship = { x: 0, z: -90, psi: 0, vx: 0, vz: 0, w: 0 };
  while (s.z < 0 && !judge(s, LEVELS[0], 0)) s.z += 0.25;
  const seatZ = s.z - 0.25;
  const tug = buildTug(34);
  tug.position.set(SHIP_L / 2 + 75, -1.5, seatZ - 30);
  tug.rotation.y = 0.5;
  stat.add(tug);
  collapseColors(stat);
  mergeStatic(stat);

  // 배(1/200)와 예인선
  const tanker = buildTanker(SHIP_L, SHIP_B, SHIP_D, 0);
  collapseColors(tanker.group);
  mergeStatic(tanker.group);
  sceneG.add(tanker.group);
  tanker.group.position.set(0, -DRAFT_EMPTY, seatZ);

  // 흐름 점(장면 좌표에서 sim 물살대로)
  const N = 160;
  const pos = new Float32Array(N * 3);
  const life = new Float32Array(N);
  const spawn = (i: number, first: boolean): void => {
    const a = -Math.PI * (0.05 + Math.random() * 0.9);
    const r = first ? 20 + Math.random() * 200 : 150 + Math.random() * 70;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = 0.8;
    pos[i * 3 + 2] = -18 + Math.sin(a) * r;
    life[i] = Math.random() * 6;
  };
  for (let i = 0; i < N; i++) spawn(i, true);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const pm = new THREE.PointsMaterial({ color: kit.bright ? 0x0b4f7a : 0xbff0ff, size: 0.02, sizeAttenuation: true, transparent: true, opacity: 0.95, depthWrite: false });
  const dots = new THREE.Points(pg, pm);
  dots.frustumCulled = false;
  dots.renderOrder = 4;
  sceneG.add(dots);

  // 앞 표지(바다 판 앞면보다 조금 앞)
  const sign = textPlane(`${T.sign}   ·   ${T.sub}   ·   ${SIMPLE}`, 0.04, { color: '#eef2f8', weight: 800, size: 36 });
  sign.position.set(0, DEPTH * K * 0.5, HALF_Z * K + 0.004);
  g.add(sign);

  const tmp = { x: 0, z: 0 };
  return {
    group: g,
    update(dt, t) {
      // 24초 되풀이
      const c = t % 24;
      const sm = (a: number, b: number): number => THREE.MathUtils.smoothstep(c, a, b);
      const sink = sm(6, 10) * (1 - sm(18.5, 21.5));
      const fill = sm(10.5, 18) * (1 - sm(23, 23.8));
      const draft = DRAFT_EMPTY + (DEPTH - DRAFT_EMPTY) * sink;
      tanker.group.position.y = -draft + (sink < 0.98 ? Math.sin(t * 0.8) * 0.3 : 0);
      const open = c < 18 ? (1 - 0.88 * sink) * (1 - fill) : 0;
      fillL.visible = fillR.visible = fill > 0.01;
      fillL.scale.x = Math.max(0.001, fill);
      fillR.scale.x = -fillL.scale.x;
      // 흐름 점
      for (let i = 0; i < N; i++) {
        const k = i * 3;
        current(pos[k]!, pos[k + 2]!, 3, open, tmp);
        pos[k] = pos[k]! + tmp.x * dt * 14;
        pos[k + 2] = pos[k + 2]! + tmp.z * dt * 14;
        life[i] = life[i]! + dt;
        const x = pos[k]!;
        const z = pos[k + 2]!;
        if (z > HALF_Z - 5 || Math.abs(x) > HALF_X - 5 || life[i]! > 9 || (Math.abs(x) > 130 && Math.abs(z) < 22)) spawn(i, false);
      }
      (pg.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      pm.opacity = 0.95 * THREE.MathUtils.clamp(open * 1.5, 0, 1);
      dots.visible = open > 0.02;
    }
  };
}
