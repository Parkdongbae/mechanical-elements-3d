// 「직접 만든 엔진」(own-engine): 받침 위 직렬 엔진 모형 + 뒤 칸막이 벽의 「시제품 약 300기」(작은 엔진 300개, 하나 = 1기).
// 체험: 단계 슬라이더(1983.9 엔진개발실·알파 프로젝트 → 시제품 약 300기 → 1991 알파 엔진 공개 → 1991.4 공장 준공).
// 진열 엔진은 알파 엔진을 본뜬 것이 아니라 단순하게 나타낸 모형이다(data.ts 에 밝힘).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeStatic } from '../../../../musk/kit/merge';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { type Ctx, canvasTex, light, roundPlinth, farHide, CAR_COLOR } from '../common';
import { TEXT } from '../data';

const WX = -8.7; // 칸막이 가운데
const WZ = -7.4;
const WW = 6.0;
const WH = 2.8;
const PED: [number, number] = [-8.7, -4.7];
const PH = 0.72;

export function buildOwnEngine(c: Ctx): { update(dt: number, t: number): void } {
  const T = TEXT.ownEngine;
  const P = c.P;
  const S = c.statics;
  const wallM = P.get('car:partition', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xdcd6cc : 0x24211d, roughness: 0.8 }));
  // ── 칸막이 벽 ──
  const wall = new THREE.Mesh(new THREE.BoxGeometry(WW, WH, 0.2), wallM);
  wall.position.set(WX, WH / 2, WZ);
  S.add(wall);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(WW + 0.04, 0.05, 0.24), c.M.glowRust);
  trim.position.set(WX, WH + 0.025, WZ);
  S.add(trim);
  c.kit.collider.addBox(WX, WZ, WW / 2 + 0.05, 0.15);
  c.kit.wall(WX - WW / 2, WZ, WX + WW / 2, WZ);

  // 머리글(벽 앞면 위쪽)
  const headTex = canvasTex(2048, 200, (g) => {
    g.fillStyle = '#16120d';
    roundRect(g, 0, 0, 2048, 200, 20);
    g.fill();
    g.fillStyle = css(CAR_COLOR);
    g.fillRect(0, 0, 14, 200);
    g.fillStyle = '#ffffff';
    g.font = `900 86px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(T.shelfTitle, 60, 100);
    g.fillStyle = '#c9b9a2';
    g.font = `600 54px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(T.shelf, 2000, 104);
  });
  const head = new THREE.Mesh(new THREE.PlaneGeometry(WW - 0.3, (WW - 0.3) * (200 / 2048)), new THREE.MeshStandardMaterial({ map: headTex, emissive: 0xffffff, emissiveMap: headTex, emissiveIntensity: 0.75, roughness: 0.4 }));
  head.position.set(WX, WH - 0.36, WZ + 0.105);
  c.kit.root.add(head);

  // 작은 엔진 300개(인스턴스 한 덩어리) — 25 × 12
  const blk = new THREE.BoxGeometry(0.14, 0.08, 0.06);
  blk.translate(0, 0.04, 0);
  const hd = new THREE.BoxGeometry(0.13, 0.03, 0.055);
  hd.translate(0, 0.095, 0);
  const pan = new THREE.BoxGeometry(0.1, 0.02, 0.05);
  pan.translate(0, -0.01, 0);
  const mini = mergeGeometries([blk.toNonIndexed(), hd.toNonIndexed(), pan.toNonIndexed()], false)!;
  [blk, hd, pan].forEach((g) => g.dispose());
  const cols = 25;
  const rows = 12;
  const N = cols * rows;
  const miniMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.6, roughness: 0.4 });
  const minis = new THREE.InstancedMesh(mini, miniMat, N);
  const m4 = new THREE.Matrix4();
  const dim = new THREE.Color(c.bright ? 0x9a9fa6 : 0x4a4f56);
  const lit = new THREE.Color(0xffa24a);
  const x0 = WX - ((cols - 1) * 0.215) / 2;
  for (let i = 0; i < N; i++) {
    const cx = i % cols;
    const ry = Math.floor(i / cols);
    m4.makeTranslation(x0 + cx * 0.215, 0.32 + ry * 0.15, WZ + 0.14);
    minis.setMatrixAt(i, m4);
    minis.setColorAt(i, dim);
  }
  // 줄마다 작은 선반
  for (let r = 0; r < rows; r++) {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(WW - 0.4, 0.012, 0.09), c.M.frame);
    sh.position.set(WX, 0.32 + r * 0.15 - 0.026, WZ + 0.145);
    S.add(sh);
  }
  c.kit.root.add(minis);
  let litN = 0;
  let litTarget = N;
  const paint = (): void => {
    const n = Math.round(litN);
    for (let i = 0; i < N; i++) minis.setColorAt(i, i < n ? lit : dim);
    if (minis.instanceColor) minis.instanceColor.needsUpdate = true;
  };
  litN = N;
  paint();

  // ── 받침 위 직렬 엔진 모형 ──
  roundPlinth(c, PED[0], PED[1], 0.85, PH, true);
  const eng = new THREE.Group();
  const block = P.get('car:block4', () => new THREE.MeshStandardMaterial({ color: 0x5a6068, metalness: 0.7, roughness: 0.4 }));
  const alu = P.get('car:aluB', () => new THREE.MeshStandardMaterial({ color: 0xa8adb3, metalness: 0.8, roughness: 0.35 }));
  const dark = P.get('car:engDark', () => new THREE.MeshStandardMaterial({ color: 0x232528, metalness: 0.7, roughness: 0.4 }));
  const orange = P.get('car:coverOrange', () => new THREE.MeshStandardMaterial({ color: 0xc45a1e, metalness: 0.3, roughness: 0.35 }));
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, rz = 0): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    eng.add(m);
  };
  add(new THREE.BoxGeometry(0.62, 0.1, 0.3), dark, 0, 0.05, 0); // 오일 팬
  add(new THREE.BoxGeometry(0.66, 0.34, 0.36), block, 0, 0.27, 0); // 블록
  add(new THREE.BoxGeometry(0.64, 0.12, 0.33), alu, 0, 0.5, 0); // 헤드
  const cov = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.44, 4, 12), orange);
  cov.rotation.z = Math.PI / 2;
  cov.scale.set(0.55, 1, 1.5);
  cov.position.set(0, 0.6, 0);
  eng.add(cov);
  for (let i = 0; i < 4; i++) {
    const z = -0.24 + i * 0.16;
    add(new THREE.CylinderGeometry(0.028, 0.028, 0.24, 10), alu, z, 0.5, 0.24, Math.PI / 2 - 0.4); // 흡기 관
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10), dark, z, 0.4, -0.25, -(Math.PI / 2 - 0.5)); // 배기 관
  }
  add(new THREE.BoxGeometry(0.5, 0.1, 0.1), alu, 0, 0.6, 0.36); // 흡기 모음통
  add(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 28), dark, -0.36, 0.22, 0, 0, Math.PI / 2); // 플라이휠
  add(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 20), alu, 0.36, 0.2, 0, 0, Math.PI / 2); // 풀리
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 20), alu, 0.36, 0.46, 0.08, 0, Math.PI / 2);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 30), dark);
  belt.rotation.y = Math.PI / 2;
  belt.scale.set(1, 1.15, 0.55);
  belt.position.set(0.385, 0.33, 0.03);
  eng.add(belt);
  eng.scale.setScalar(1.25);
  eng.rotation.y = 0.5;
  eng.position.set(PED[0], PH, PED[1]);
  c.kit.root.add(eng);
  // 엔진 모형은 통째로만 돈다 — 재질별로 합쳐 그리기 호출을 줄인다
  mergeStatic(eng);
  farHide(c.kit, [eng], PED[0], PED[1], 22);

  light(c, [PED[0] + 1.2, 6.4, PED[1] + 2.4], [PED[0], PH + 0.4, PED[1]], { intensity: 230, angle: 0.3, lens: 'warm', cone: 0.06 });
  light(c, [WX, 6.4, WZ + 4.0], [WX, 1.4, WZ], { intensity: 260, angle: 0.55, lens: 'warm' });

  // ── 체험 ──
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  const setStep = (i: number): void => {
    const s = T.steps[i]!;
    card?.set(s.big, s.t, s.n);
    if (i === 0) {
      litTarget = 0;
      litN = 0;
      paint();
    } else if (i === 1) {
      litN = 0;
      litTarget = N;
      paint();
    } else {
      litTarget = N;
      litN = N;
      paint();
    }
  };
  const exp: Experience = {
    enter(x: ExperienceCtx): void {
      x.panel.title(T.title, T.kicker);
      x.panel.text(T.intro);
      card = x.panel.card();
      x.panel.slider({ label: T.slider, min: 1, max: 4, step: 1, value: 1, format: (v) => `${v} / 4`, onInput: (v) => setStep(v - 1) });
      setStep(0);
      x.panel.text([T.principle]);
      x.panel.text([T.know], 'mk-exp-note');
      x.focus({ pos: [WX + 1.2, 2.1, WZ + 6.6], target: [WX, 1.25, WZ + 1.4] });
      x.setOrbitLimits(2.5, 9);
    },
    update(): void {},
    exit(): void {
      card = null;
      litTarget = N;
      litN = N;
      paint();
    }
  };
  c.kit.station({
    id: 'own-engine',
    title: T.title,
    pos: PED,
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.4,
    bubbleY: PH + 1.25,
    verb: T.verb,
    experience: exp
  });

  return {
    update(dt: number): void {
      eng.rotation.y += dt * 0.25;
      if (litN < litTarget) {
        litN = Math.min(litTarget, litN + dt * 140);
        paint();
      }
    }
  };
}
