// parts-crt-tube 「흑백 브라운관」(창업 세대): 유리 관을 크게 키운 모형(안이 보이는 투명 유리) — 뒤쪽 전자총에서 전자가 나와 앞면 안쪽 형광면에 닿는다.
// 체험: 「공기 넣기」 — 공기 알갱이에 부딪힌 전자가 흩어져 화면이 어두워진다 / 「공기 빼기」 — 곧게 날아가 환하게 켜진다.
// 모형은 약 3.6배(실제의 숫자는 쓰지 않고 「아주 크게 키운 모형」으로만 밝힌다).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { glowSprite } from '../../../../musk/kit/fx';
import { type Ctx, type TagItem, boxPlinth, clamp01, light, BLUE } from '../common';
import { CAP } from '../data';
import { focusFit } from '../cell/util';
import { crtBulb, glassMat, bake } from './shared';
import { head, tail } from './ui';

const CX = -7.4;
const CZ = -8.4;
const PLAT_H = 0.55;
const S = 3.6;
const YAW = Math.PI / 2 - 0.5;
const DIR = new THREE.Vector3(Math.sin(YAW), 0, Math.cos(YAW));
export const TUBE_STATION: [number, number] = [CX, -5.6];
const HW = 0.23;
const HH = 0.175;
const TH = 0.03;
const LEN = 0.32;
const GUN_Z = -(TH + LEN + 0.12);
const NE = 64;
const NA = 140;

export function buildCrtTube(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = CAP.crtTube;
  boxPlinth(c, CX, CZ, 2.6, 1.7, PLAT_H, true);

  const cy = PLAT_H + HH * S + 0.22;
  const origin = new THREE.Vector3(CX, cy, CZ).addScaledVector(DIR, 1.4);
  const G = new THREE.Group();
  G.position.copy(origin);
  G.rotation.y = YAW;
  G.scale.setScalar(S);
  c.kit.root.add(G);

  const glass = glassMat(c, 'pt:glass', 0.5, 0x5f8da3);
  const glassThick = glassMat(c, 'pt:glassThick', 0.7, 0x4f8099);
  const faceMat = new THREE.MeshStandardMaterial({ color: 0x0b1210, emissive: 0xaaffd8, emissiveIntensity: 1.6, roughness: 0.25 });
  const bulb = crtBulb({ glass, glassThick, metal: c.M.caseSilver, face: faceMat }, HW, HH, TH, LEN);
  bake(bulb.group);
  G.add(bulb.group);
  bulb.face.visible = true;
  // 전자총(목 속 은색 통 + 고리 셋)
  const gun = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 12), c.M.caseGrey);
  body.rotation.x = Math.PI / 2;
  body.position.z = GUN_Z - 0.02;
  gun.add(body);
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 14), c.M.copper);
    ring.rotation.x = Math.PI / 2;
    ring.position.z = GUN_Z + 0.03 + i * 0.03;
    gun.add(ring);
  }
  bake(gun);
  G.add(gun);

  // 전자(작은 구) — 한 묶음
  const eMat = new THREE.MeshBasicMaterial({ color: 0xffe36a, transparent: true, opacity: 0.95 });
  const eMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0075, 8, 6), eMat, NE);
  eMesh.frustumCulled = false;
  G.add(eMesh);
  // 공기 알갱이(회색 구) — 한 묶음
  const aMat = new THREE.MeshStandardMaterial({ color: 0x8a96a3, roughness: 0.6, transparent: true, opacity: 0.8 });
  const aMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0095, 8, 6), aMat, NA);
  aMesh.frustumCulled = false;
  G.add(aMesh);
  const airPos: THREE.Vector3[] = [];
  const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
  for (let i = 0; i < NA; i++) {
    const t = Math.random();
    const z = -TH - LEN * t;
    const hw = 0.226 + (0.05 - 0.226) * t;
    const hh = 0.17 + (0.05 - 0.17) * t;
    airPos.push(new THREE.Vector3(rnd(-hw, hw) * 0.92, rnd(-hh, hh) * 0.92, z));
  }
  // 불빛 번짐
  const halo = glowSprite(0xaaffd8, 1.2, 0.5);
  halo.position.set(0, 0, 0.05);
  G.add(halo);

  // 받침(틀): 깔때기 아래에 낮은 받침 둘
  for (const lz of [-0.18, -0.4]) {
    const cradle = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.2, 0.1), c.M.frame);
    cradle.position.set(origin.x + DIR.x * lz * S, PLAT_H + 0.1, origin.z + DIR.z * lz * S);
    cradle.rotation.y = YAW;
    c.statics.add(cradle);
  }

  // 전자 상태
  interface El {
    u: number;
    tx: number;
    ty: number;
    hit: number; // 공기에 부딪힐 자리(u), 0 이면 안 부딪힘
    scat: number; // 부딪힌 뒤 지난 시간(−1 이면 날아가는 중)
    vx: number;
    vy: number;
    vz: number;
    sx: number;
    sy: number;
    sz: number;
    speed: number;
  }
  let air = false;
  let airK = 0;
  const els: El[] = Array.from({ length: NE }, () => ({ u: Math.random(), tx: 0, ty: 0, hit: 0, scat: -1, vx: 0, vy: 0, vz: 0, sx: 0, sy: 0, sz: 0, speed: 0.55 + Math.random() * 0.15 }));
  const spawn = (e: El): void => {
    e.u = 0;
    e.tx = rnd(-HW, HW) * 0.82;
    e.ty = rnd(-HH, HH) * 0.82;
    e.scat = -1;
    e.hit = air && Math.random() < 0.9 ? rnd(0.1, 0.85) : 0;
  };
  els.forEach(spawn);
  els.forEach((e) => (e.u = Math.random()));
  let reachRate = 1; // 앞면에 닿는 비율(부드럽게)
  let arrived = 0;
  let spawned = 0;
  let bright = 1;
  let card: { el: HTMLElement; set(big: string, title: string, note?: string): void } | null = null;
  let mBright: { set(k: number, text?: string): void } | null = null;
  let mReach: { set(k: number, text?: string): void } | null = null;
  const m4 = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pp = new THREE.Vector3();
  const gunTip = new THREE.Vector3(0, 0, GUN_Z + 0.1);

  const apply = (): void => {
    card?.set(air ? '!' : '✓', air ? T.cardAir[0]! : T.cardVac[0]!, air ? T.cardAir[1]! : T.cardVac[1]!);
  };
  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      x.panel.button(T.airIn, () => {
        air = true;
        apply();
      }, air);
      x.panel.button(T.airOut, () => {
        air = false;
        apply();
      }, !air);
      mBright = x.panel.meter(T.meterBright);
      mReach = x.panel.meter(T.meterReach);
      card = x.panel.card();
      tail(x, T);
      apply();
      focusFit(x, { pos: [CX + 0.6, 2.6, CZ + 7.0], target: [CX - 0.2, 1.5, CZ - 0.2] });
      x.setOrbitLimits(3, 11);
    },
    update() {},
    exit() {
      card = null;
      mBright = null;
      mReach = null;
      air = false;
    }
  };

  // 이름표
  const wp = (lz: number, ly = 0): [number, number, number] => [origin.x + DIR.x * lz * S, origin.y + ly, origin.z + DIR.z * lz * S];
  tags.push(
    { text: T.tagScreen, pos: wp(0.1, HH * S + 0.55), to: wp(-0.04, HH * S * 0.55) },
    { text: T.tagGun, pos: wp(GUN_Z - 0.05, 0.62), to: wp(GUN_Z + 0.02, 0.06) },
    { text: T.tagGlass, pos: wp(-0.28, HH * S + 0.62), color: 0x8a9aa0, to: wp(-0.2, HH * S * 0.62) },
    { text: T.tagScale, pos: [CX, PLAT_H + 0.02, CZ + 2.2], pitch: 0.6, color: 0x8a9aa0 }
  );
  light(c, [CX + 1.5, 5.9, CZ + 3.5], [CX, 1.4, CZ], { intensity: 220, angle: 0.5, lens: 'warm', color: 0xffe9cf });
  light(c, [CX - 2.5, 5.9, CZ + 1.0], [CX - 0.5, 1.3, CZ - 0.5], { intensity: 120, angle: 0.5, lens: 'warm', color: 0xffe2bd });

  c.kit.station({ id: 'parts-crt-tube', title: T.title, pos: TUBE_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.4, bubbleY: 2.5, desc: T.desc, experience: exp });
  void BLUE;

  return {
    update(dt) {
      airK += ((air ? 1 : 0) - airK) * Math.min(1, dt * 4);
      aMat.opacity = 0.8 * airK;
      aMesh.visible = airK > 0.02;
      if (aMesh.visible) {
        const t = performance.now() * 0.001;
        for (let i = 0; i < NA; i++) {
          const a = airPos[i]!;
          pp.set(a.x + Math.sin(t * 2.1 + i) * 0.006, a.y + Math.cos(t * 1.7 + i * 1.3) * 0.006, a.z);
          m4.compose(pp, q0, sc.setScalar(airK));
          aMesh.setMatrixAt(i, m4);
        }
        aMesh.instanceMatrix.needsUpdate = true;
      }
      const z1 = -TH - 0.004;
      for (let i = 0; i < NE; i++) {
        const e = els[i]!;
        if (e.scat < 0) {
          e.u += dt * e.speed;
          const u = e.u;
          pp.set(gunTip.x + (e.tx - gunTip.x) * u, gunTip.y + (e.ty - gunTip.y) * u, gunTip.z + (z1 - gunTip.z) * u);
          if (e.hit > 0 && u >= e.hit) {
            e.scat = 0;
            e.sx = pp.x;
            e.sy = pp.y;
            e.sz = pp.z;
            const a = Math.random() * Math.PI * 2;
            const b = rnd(-0.6, 0.6);
            e.vx = Math.cos(a) * 0.13;
            e.vy = Math.sin(a) * 0.13;
            e.vz = b * 0.08 - 0.03;
          } else if (u >= 1) {
            arrived++;
            spawned++;
            spawn(e);
            pp.copy(gunTip);
          }
          m4.compose(pp, q0, sc.setScalar(1));
        } else {
          e.scat += dt;
          const s = e.scat;
          pp.set(e.sx + e.vx * s, e.sy + e.vy * s, e.sz + e.vz * s);
          const k = clamp01(1 - s / 0.9);
          m4.compose(pp, q0, sc.setScalar(Math.max(0.001, k)));
          if (s > 0.9) {
            spawned++;
            spawn(e);
          }
        }
        eMesh.setMatrixAt(i, m4);
      }
      eMesh.instanceMatrix.needsUpdate = true;
      if (spawned >= 12) {
        const r = arrived / spawned;
        reachRate += (r - reachRate) * 0.5;
        arrived = 0;
        spawned = 0;
      }
      bright += (reachRate - bright) * Math.min(1, dt * 3);
      faceMat.emissiveIntensity = 0.15 + 1.9 * bright;
      (halo.material as THREE.SpriteMaterial).opacity = 0.65 * bright;
      mBright?.set(bright, '');
      mReach?.set(reachRate, reachRate > 0.6 ? T.reachAll : reachRate < 0.35 ? T.reachNone : '');
    }
  };
}
