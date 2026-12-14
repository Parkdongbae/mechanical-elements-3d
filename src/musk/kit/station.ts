// 전시대(받침·조명·빛 원뿔·말풍선 자리·접근 감지)와 벽 전시 패널, 전시 조명.

import * as THREE from 'three';
import type { HallKit } from './hallkit';
import type { Station } from '../types';
import { darkMetal, emissive } from './mats';
import { lightCone, lightPool } from './fx';
import { panelMesh, type PanelSpec } from './text';
import { isSeen } from '../progress';
import { LAYER_NO_REFLECT } from './env';
import { BRIGHT } from './theme';

export interface StationHandle {
  spec: Station;
  /** 받침 + 전시물 묶음(월드 위치 = pos) */
  group: THREE.Group;
  /** 받침 윗면 높이 */
  top: number;
  /** 말풍선 자리(월드) */
  anchor: THREE.Vector3;
  seen: boolean;
}

export interface SpotOpts {
  /** 비출 곳(월드) */
  target: [number, number, number];
  /** 조명 위치(기본: target 바로 위 천장 5.2 m) */
  from?: [number, number, number];
  color?: number;
  /** 세기(칸델라, 기본 120) */
  intensity?: number;
  /** 원뿔 반각(rad, 기본 0.32) */
  angle?: number;
  /** 그림자(비싸다 — 관마다 3~4개까지) */
  shadow?: boolean;
  /** 보이는 빛 원뿔(기본 true) */
  cone?: boolean;
  coneOpacity?: number;
}

/** 전시 조명: 진짜 스포트라이트 + 천장 등기구 + (선택) 보이는 빛 원뿔 */
export function addSpot(kit: HallKit, o: SpotOpts): THREE.SpotLight {
  const [tx, ty, tz] = o.target;
  const [fx, fy, fz] = o.from ?? [tx, 5.2, tz];
  const color = o.color ?? 0xfff1de;
  const angle = o.angle ?? 0.32;
  const s = new THREE.SpotLight(color, o.intensity ?? 120, 0, angle, 0.55, 2);
  s.position.set(fx, fy, fz);
  s.target.position.set(tx, ty, tz);
  if (o.shadow && kit.quality === 'high' && kit.shadowBudget > 0) {
    kit.shadowBudget--;
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.bias = -0.0004;
    s.shadow.normalBias = 0.03;
    s.shadow.camera.near = 0.5;
    s.shadow.camera.far = 20;
  }
  kit.root.add(s, s.target);
  // 등기구
  const fix = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.26, 16), darkMetal({ color: 0x15181d }));
  fix.add(can);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), emissive(color, 6));
  lens.rotation.x = Math.PI / 2;
  lens.position.y = -0.131;
  fix.add(lens);
  fix.position.set(fx, fy + 0.1, fz);
  fix.lookAt(tx, ty, tz);
  fix.rotateX(-Math.PI / 2); // 등기구 -y(렌즈)가 비출 곳을 보게
  fix.userData.kitFixture = color; // 관을 다 지은 뒤 kit.finish() 가 등기구를 재질별로 합친다
  kit.root.add(fix);
  // 보이는 빛 원뿔(가산)은 밝은 전시장에서 뿌연 막처럼 떠 보여 뺀다
  if (o.cone !== false && !kit.bright) {
    const d = new THREE.Vector3(tx - fx, ty - fy, tz - fz);
    const len = d.length();
    const cone = lightCone(len, Math.tan(angle) * len * 0.92, color, o.coneOpacity ?? 0.1, 0.1);
    cone.position.set(fx, fy, fz);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize());
    cone.layers.set(LAYER_NO_REFLECT);
    kit.root.add(cone);
  }
  return s;
}

/** 받침 몸통·윗면 재질(밝은 전시장은 흰 받침) */
function plinthMat(bright: boolean): THREE.MeshStandardMaterial {
  return bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, metalness: 0.05, roughness: 0.45 }) : darkMetal({ color: 0x1d2128, rough: 0.28 });
}
function plinthTop(bright: boolean): THREE.MeshPhysicalMaterial {
  return bright
    ? new THREE.MeshPhysicalMaterial({ color: BRIGHT.plinthTop, metalness: 0.05, roughness: 0.3, clearcoat: 0.6 })
    : new THREE.MeshPhysicalMaterial({ color: 0x0e1116, metalness: 0.4, roughness: 0.12, clearcoat: 1 });
}

function roundPedestal(r: number, h: number, color: number, bright: boolean): THREE.Group {
  const g = new THREE.Group();
  const e = Math.min(0.06, h * 0.2);
  const prof = [
    [0, 0],
    [r - 0.06, 0],
    [r - 0.06, 0.08],
    [r, 0.1],
    [r, h - e],
    [r - e * 0.3, h - e * 0.3],
    [r - e, h],
    [0, h]
  ].map(([x, y]) => new THREE.Vector2(x!, y!));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), plinthMat(bright));
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  // 위 판(살짝 밝은 광택면)
  const top = new THREE.Mesh(new THREE.CircleGeometry(r - e - 0.01, 64), plinthTop(bright));
  top.rotation.x = -Math.PI / 2;
  top.position.y = h + 0.002;
  top.receiveShadow = true;
  g.add(top);
  // 아래 빛 줄(바닥 띄워 보이게)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.06, 0.016, 6, 72), emissive(color, bright ? 2.2 : 4));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(r - e * 0.55, 0.008, 6, 72), emissive(color, 2.2));
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = h - e * 0.45;
  g.add(ring2);
  return g;
}

function squarePedestal(hw: number, h: number, color: number, bright: boolean): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, h - 0.08, hw * 2), plinthMat(bright));
  body.position.y = 0.08 + (h - 0.08) / 2;
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 - 0.1, 0.08, hw * 2 - 0.1), bright ? new THREE.MeshStandardMaterial({ color: 0x8a9099, roughness: 0.6 }) : darkMetal({ color: 0x111317 }));
  foot.position.y = 0.04;
  g.add(foot);
  const glow = emissive(color, bright ? 2.2 : 4);
  for (const [w, d, x, z] of [
    [hw * 2 - 0.1, 0.02, 0, hw - 0.05],
    [hw * 2 - 0.1, 0.02, 0, -hw + 0.05],
    [0.02, hw * 2 - 0.1, hw - 0.05, 0],
    [0.02, hw * 2 - 0.1, -hw + 0.05, 0]
  ] as const) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), glow);
    s.position.set(x, 0.07, z);
    g.add(s);
  }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 - 0.02, hw * 2 - 0.02), plinthTop(bright));
  top.rotation.x = -Math.PI / 2;
  top.position.y = h + 0.002;
  g.add(top);
  return g;
}

export function createStation(kit: HallKit, spec: Station): StationHandle {
  const size = spec.size ?? 0.9;
  const ped = spec.pedestal ?? 'round';
  const h = ped === 'none' ? 0 : (spec.height ?? 0.6);
  const [x, z] = spec.pos;
  const group = new THREE.Group();
  group.name = `station:${spec.id}`;
  group.position.set(x, 0, z);
  if (ped === 'round') group.add(roundPedestal(size, h, kit.color, kit.bright));
  else if (ped === 'square') group.add(squarePedestal(size, h, kit.color, kit.bright));
  spec.object.position.y += h;
  group.add(spec.object);
  spec.object.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m.material as THREE.Material).transparent) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  kit.root.add(group);

  // 전시물 크기(말풍선·카메라 시점)
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(spec.object);
  const topY = isFinite(box.max.y) ? box.max.y : h + 1;
  const anchor = new THREE.Vector3(x, spec.bubbleY ?? topY + 0.4, z);

  // 바닥 빛 고리(안 본 전시대는 숨 쉬듯 밝아진다)
  const pool = lightPool(size + 0.9, kit.color, 0.22);
  pool.position.set(x, 0.013, z);
  kit.root.add(pool);

  if (spec.spot !== false) {
    const sz = Math.max(box.max.x - box.min.x, box.max.z - box.min.z, 1);
    addSpot(kit, {
      target: [x, h + 0.2, z],
      from: [x + 0.6, kit.ceiling - 0.3, z + 0.9],
      angle: Math.min(0.62, Math.atan((sz * 0.75 + 0.4) / Math.max(1, kit.ceiling - 0.5 - h))),
      shadow: kit.shadowBudget > 0,
      intensity: 140
    });
  }

  const col = spec.collide ?? (ped === 'none' ? 0 : size + 0.12);
  if (col > 0) {
    if (ped === 'square') kit.collider.addBox(x, z, size + 0.08, size + 0.08);
    else kit.collider.addCircle(x, z, col);
  }

  const handle: StationHandle = { spec, group, top: h, anchor, seen: isSeen(kit.hallId, spec.id) };
  kit.addInteractable({
    id: `station:${spec.id}`,
    kind: 'station',
    x,
    z,
    reach: spec.reach ?? size + 1.7,
    anchor,
    label: spec.verb ?? (spec.quiz ? '퀴즈 풀기' : '살펴보기'),
    action: () => kit.openStation(handle)
  });
  const mark = { x, z, color: kit.color, kind: 'station' as const, seen: handle.seen };
  kit.minimapMarks.push(mark);
  const poolMat = pool.material as THREE.MeshBasicMaterial;
  kit.onUpdate((_dt, t) => {
    mark.seen = handle.seen;
    poolMat.opacity = handle.seen ? 0.16 : 0.22 + 0.16 * (0.5 + 0.5 * Math.sin(t * 2.4));
  });
  return handle;
}

/** 벽 전시 패널 — pos 는 평면 좌표, rotY 는 패널 앞면(+z)이 보는 방향 */
export function addPanel(kit: HallKit, spec: PanelSpec & { pos: [number, number]; rotY?: number; y?: number }): THREE.Group {
  const g = panelMesh(spec);
  g.position.set(spec.pos[0], spec.y ?? 1.75, spec.pos[1]);
  g.rotation.y = spec.rotY ?? 0;
  kit.root.add(g);
  return g;
}
