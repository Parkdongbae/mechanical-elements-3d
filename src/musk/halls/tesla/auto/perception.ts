// 「보고 · 판단 · 조작」: 1/10 축척 교차로 모형 위에 단계별로 덧그림을 켠다.
// ① 앞 카메라 영상(실제 렌더) ② 물체 상자·차로 ③ 점유 격자 ④ 경로(정지선 앞에서 섬) ⑤ 운전대·페달 ⑥ 엔드투엔드 한 덩어리.
// 모형 좌표: 내 차가 +z 로 달린다. 1 = 1 m(모형), 실물의 1/10.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../types';
import type { HallKit } from '../../../kit/hallkit';
import { darkMetal, emissive, matte, hologram } from '../../../kit/mats';
import { FlowDots } from '../../../kit/fx';
import { mergeStatic } from '../../../kit/merge';
import { css, roundRect, textSprite } from '../../../kit/text';
import { sfx } from '../../../kit/audio';
import { carFleet, type CarFleet } from './carinst';
import { bakeToOne } from '../tech/common';
import { AUTO } from './data';
import { font } from './uikit';

const P = AUTO.percept;
const S = 0.1; // 축척
const RED = 0xe8333a;
const HALF = 1.5; // 받침 반 너비
const LANE = 3.5 * S;
const TOP_H = 0.7; // 받침 높이
const TREES: [number, number][] = [
  [-0.62, -1.1],
  [0.62, -0.8],
  [-0.62, -0.2],
  [0.62, 0.1],
  [-0.62, 1.15],
  [0.62, 1.45]
];

/** 단계별로 켜는 것 */
const SHOW = {
  screen: [0, 1, 5],
  boxes: [1, 2],
  lanes: [1, 2, 3],
  grid: [2, 3],
  path: [3, 4],
  controls: [4, 5],
  blob: [5]
} as const;

function person(color: number): THREE.Group {
  const g = new THREE.Group();
  const m = matte(color, 0.7);
  const skin = matte(0xd9b38c, 0.7);
  const H = 1.7 * S;
  const leg = new THREE.CapsuleGeometry(0.012, 0.06, 4, 8);
  const pants = matte(0x2a3550, 0.8);
  for (const sx of [-1, 1]) {
    const l = new THREE.Mesh(leg, pants);
    l.position.set(sx * 0.012, 0.042, sx * 0.008);
    l.rotation.x = sx * 0.3;
    g.add(l);
  }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.045, 4, 10), m);
  torso.position.y = 0.108;
  g.add(torso);
  for (const sx of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.05, 4, 6), m);
    a.position.set(sx * 0.027, 0.105, -sx * 0.006);
    a.rotation.x = -sx * 0.35;
    g.add(a);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.016, 14, 10), skin);
  head.position.y = H - 0.017;
  g.add(head);
  mergeStatic(g);
  return g;
}

/** 모형 받침(받침 하나 + 빛 띠 하나 + 윗판 하나 — 그리기 호출 3) */
function plinth(hw: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, h - 0.02, hw * 2), darkMetal({ color: 0x1d2128, rough: 0.28 }));
  body.position.y = (h - 0.02) / 2;
  g.add(body);
  const band = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.02, 0.02, hw * 2 + 0.02), emissive(RED, 3.5));
  band.position.y = h - 0.03;
  const foot = band.clone();
  foot.position.y = 0.05;
  g.add(band, foot);
  const top = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.04, 0.02, hw * 2 + 0.04), new THREE.MeshPhysicalMaterial({ color: 0x0e1116, metalness: 0.4, roughness: 0.12, clearcoat: 1 }));
  top.position.y = h - 0.01;
  g.add(top);
  mergeStatic(g);
  return g;
}

function roadTex(): THREE.CanvasTexture {
  // 3 m × 3 m 판(1024 px): 가운데 남북 도로 2차로 + 횡단보도 + 정지선 + 인도
  const W = 1024;
  const k = W / (HALF * 2);
  const c = document.createElement('canvas');
  c.width = c.height = W;
  const g = c.getContext('2d')!;
  g.fillStyle = '#4a6a34';
  g.fillRect(0, 0, W, W);
  const X = (x: number): number => (x + HALF) * k;
  const Z = (z: number): number => (HALF + z) * k; // 판을 눕히면 캔버스 아래쪽이 +z(앞)
  // 인도
  g.fillStyle = '#9ca3ab';
  g.fillRect(X(-0.75), 0, (0.75 - 0.4) * k, W);
  g.fillRect(X(0.4), 0, (0.75 - 0.4) * k, W);
  // 도로
  g.fillStyle = '#34373c';
  g.fillRect(X(-0.4), 0, 0.8 * k, W);
  for (let i = 0; i < 6000; i++) {
    const v = 45 + Math.random() * 35;
    g.fillStyle = `rgba(${v},${v},${v},0.5)`;
    g.fillRect(X(-0.4) + Math.random() * 0.8 * k, Math.random() * W, 1.5, 1.5);
  }
  // 가운데 노란 겹선
  g.fillStyle = '#f2c230';
  g.fillRect(X(0) - 5, 0, 3, W);
  g.fillRect(X(0) + 2, 0, 3, W);
  // 가장자리 흰 선
  g.fillStyle = '#eeeeea';
  g.fillRect(X(-LANE) - 2, 0, 3, W);
  g.fillRect(X(LANE) - 1, 0, 3, W);
  // 횡단보도(z 0.5~0.75)
  for (let x = -0.38; x < 0.38; x += 0.08) g.fillRect(X(x), Z(0.75), 0.045 * k, 0.25 * k);
  // 정지선(내 차로, z 0.42)
  g.fillRect(X(-LANE), Z(0.43), LANE * k, 0.03 * k);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function boxLines(w: number, h: number, d: number, color: number): THREE.LineSegments {
  const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
  const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95, depthTest: true }));
  return l;
}

export class PerceptionModel {
  readonly object = new THREE.Group();
  stage = 0;
  private fleet: CarFleet;
  private walker: THREE.Group;
  private layers: Record<keyof typeof SHOW, THREE.Group>;
  private fade: Record<keyof typeof SHOW, number>;
  private rt: THREE.WebGLRenderTarget;
  private cam: THREE.PerspectiveCamera;
  private screen: THREE.Mesh;
  private boardG: CanvasRenderingContext2D;
  private boardTex: THREE.CanvasTexture;
  private flows: FlowDots[] = [];
  private wheel: THREE.Group;
  private brake: THREE.Mesh;
  private blobMat: THREE.ShaderMaterial;
  private blob: THREE.Mesh;
  private gridGroup: THREE.Group;
  private frame = 0;
  private autoT = 0;

  constructor(private kit: HallKit) {
    // 받침(높이 TOP_H) + 그 위 모형
    this.object.add(plinth(HALF, TOP_H));
    const o = new THREE.Group();
    o.position.y = TOP_H;
    this.object.add(o);
    // 바닥판(도로)
    const base = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 - 0.04, HALF * 2 - 0.04), new THREE.MeshStandardMaterial({ map: roadTex(), roughness: 0.8 }));
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.004;
    o.add(base);
    // 인도 턱
    const curbM = matte(0xb7bdc4, 0.7);
    const curbs = new THREE.Group();
    for (const sx of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.016, HALF * 2 - 0.04), curbM);
      curb.position.set(sx * 0.575, 0.012, 0);
      curbs.add(curb);
    }
    mergeStatic(curbs);
    o.add(curbs);
    // 가로수
    const treeG = new THREE.ConeGeometry(0.09, 0.32, 8);
    treeG.translate(0, 0.2, 0);
    const trees = new THREE.InstancedMesh(treeG, new THREE.MeshStandardMaterial({ color: 0x356b2a, roughness: 0.85, flatShading: true }), 6);
    [-1.1, -0.2, 1.15].forEach((z, i) => {
      trees.setMatrixAt(i * 2, new THREE.Matrix4().makeTranslation(-0.62, 0.02, z));
      trees.setMatrixAt(i * 2 + 1, new THREE.Matrix4().makeTranslation(0.62, 0.02, z + 0.3));
    });
    o.add(trees);
    // 차 3대(내 차 빨강, 마주 오는 차, 앞서 가는 차)
    this.fleet = carFleet('model3', 3, 0xffffff);
    const f = this.fleet;
    f.set(0, -LANE / 2, 0.005, -0.75, 0, S);
    f.setColor(0, RED);
    f.set(1, LANE / 2, 0.005, 0.95, Math.PI, S);
    f.setColor(1, 0x4a78c8);
    f.set(2, -LANE / 2, 0.005, 1.25, 0, S);
    f.setColor(2, 0xd9dde2);
    f.commit();
    o.add(f.group);
    const carL = f.length * S;
    // 길 건너는 사람
    this.walker = person(0xf0a030);
    this.walker.position.set(-0.1, 0.006, 0.62);
    this.walker.rotation.y = -Math.PI / 2;
    o.add(this.walker);

    const mk = (): THREE.Group => {
      const g = new THREE.Group();
      o.add(g);
      return g;
    };
    this.layers = { screen: mk(), boxes: mk(), lanes: mk(), grid: mk(), path: mk(), controls: mk(), blob: mk() };
    this.fade = { screen: 0, boxes: 0, lanes: 0, grid: 0, path: 0, controls: 0, blob: 0 };
    // ② 물체 상자 + 이름
    const carBox = (x: number, z: number): void => {
      const b = boxLines(0.2, 0.16, carL + 0.03, 0x5fd7ff);
      b.position.set(x, 0.08, z);
      this.layers.boxes.add(b);
      const t = textSprite(P.labels.car, 0.06, { color: '#04121c', bg: '#5fd7ff', size: 48, weight: 900 });
      t.position.set(x, 0.21, z);
      this.layers.boxes.add(t);
    };
    carBox(LANE / 2, 0.95);
    carBox(-LANE / 2, 1.25);
    const pb = boxLines(0.09, 0.19, 0.07, 0xffd23f);
    pb.position.set(0, 0.095, 0);
    const pt = textSprite(P.labels.person, 0.06, { color: '#1c1404', bg: '#ffd23f', size: 48, weight: 900 });
    pt.position.set(0, 0.24, 0);
    const pg = new THREE.Group();
    pg.add(pb, pt);
    pg.position.set(-0.1, 0, 0.62);
    this.layers.boxes.add(pg);
    // 차로(빛나는 선)
    const laneM = emissive(0x5fd7ff, 3);
    for (const x of [-LANE, 0, LANE]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, HALF * 2 - 0.1), laneM);
      s.position.set(x, 0.012, 0);
      this.layers.lanes.add(s);
    }
    mergeStatic(this.layers.lanes);
    const laneT = textSprite(P.labels.lane, 0.055, { color: '#04121c', bg: '#5fd7ff', size: 48, weight: 900 });
    laneT.position.set(-LANE, 0.09, -1.2);
    this.layers.lanes.add(laneT);
    // ③ 점유 격자(1칸 = 실물 1 m)
    this.gridGroup = this.layers.grid;
    const C = 0.1;
    const n = Math.round((HALF * 2 - 0.1) / C);
    const occ: [number, number, number][] = [];
    const free: [number, number][] = [];
    const isCar = (x: number, z: number): boolean =>
      [
        [LANE / 2, 0.95],
        [-LANE / 2, 1.25],
        [-LANE / 2, -0.75]
      ].some(([cx, cz]) => Math.abs(x - cx!) < 0.1 && Math.abs(z - cz!) < carL / 2 + 0.02);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const x = -HALF + 0.05 + C / 2 + i * C;
        const z = -HALF + 0.05 + C / 2 + j * C;
        const ego = Math.abs(x + LANE / 2) < 0.1 && Math.abs(z + 0.75) < carL / 2 + 0.02;
        if (ego) continue;
        if (isCar(x, z)) occ.push([x, z, 2]);
        else if (Math.abs(x + 0.1) < 0.06 && Math.abs(z - 0.62) < 0.06) occ.push([x, z, 2]);
        else if (TREES.some(([tx, tz]) => Math.abs(x - tx) < 0.05 && Math.abs(z - tz) < 0.05)) occ.push([x, z, 3]);
        else if (Math.abs(x) < 0.4) free.push([x, z]);
      }
    const cube = new THREE.BoxGeometry(C * 0.9, C * 0.9, C * 0.9);
    let cubes = 0;
    for (const [, , h] of occ) cubes += h;
    const occM = new THREE.InstancedMesh(cube, new THREE.MeshStandardMaterial({ color: 0xff7a3a, emissive: 0xff5a1a, emissiveIntensity: 0.6, transparent: true, opacity: 0.85, roughness: 0.5 }), cubes);
    let q = 0;
    for (const [x, z, h] of occ) for (let k = 0; k < h; k++) occM.setMatrixAt(q++, new THREE.Matrix4().makeTranslation(x, 0.05 + k * C, z));
    this.gridGroup.add(occM);
    const tile = new THREE.PlaneGeometry(C * 0.86, C * 0.86);
    tile.rotateX(-Math.PI / 2);
    const freeM = new THREE.InstancedMesh(tile, new THREE.MeshBasicMaterial({ color: 0x3fd0ff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }), free.length);
    free.forEach(([x, z], i) => freeM.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0.016, z)));
    this.gridGroup.add(freeM);
    // ④ 경로(정지선 앞까지) + 정지선
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(-LANE / 2, 0.02, -0.75 + carL / 2), new THREE.Vector3(-LANE / 2, 0.02, -0.1), new THREE.Vector3(-LANE / 2, 0.02, 0.36)]);
    const dots = new FlowDots(path, { count: 26, color: 0x6dff8a, size: 0.05, speed: 0.35 });
    this.layers.path.add(dots);
    this.flows.push(dots);
    const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.36 + 0.75 - carL / 2), new THREE.MeshBasicMaterial({ color: 0x6dff8a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    ribbon.rotation.x = -Math.PI / 2;
    ribbon.position.set(-LANE / 2, 0.014, (-0.75 + carL / 2 + 0.36) / 2);
    this.layers.path.add(ribbon);
    const stop = new THREE.Mesh(new THREE.BoxGeometry(LANE, 0.03, 0.02), emissive(0xff3030, 4));
    stop.position.set(-LANE / 2, 0.02, 0.43);
    this.layers.path.add(stop);
    const stopT = textSprite(P.labels.stop, 0.055, { color: '#fff', bg: '#d42a2a', size: 48, weight: 900 });
    stopT.position.set(-LANE / 2 - 0.25, 0.1, 0.43);
    this.layers.path.add(stopT);
    // ⑤ 운전대·페달(모형 옆에 크게)
    const ctrl = new THREE.Group();
    ctrl.position.set(-HALF + 0.3, 0.02, -HALF + 0.36);
    ctrl.scale.setScalar(0.72);
    const wheel = new THREE.Group();
    const wm = darkMetal({ color: 0x272b32, rough: 0.45 });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 12, 48), wm);
    wheel.add(rim);
    for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.17, 0.016), wm);
      sp.position.set(Math.sin(a) * 0.085, -Math.cos(a) * 0.085, 0);
      sp.rotation.z = a;
      wheel.add(sp);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 20), emissive(0x5fd7ff, 2));
    hub.rotation.x = Math.PI / 2;
    wheel.add(hub);
    wheel.position.set(0, 0.42, 0);
    wheel.rotation.x = -0.45;
    mergeStatic(wheel, [hub]);
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.4, 8), wm);
    column.position.set(0, 0.2, 0.08);
    column.rotation.x = -0.45;
    ctrl.add(wheel, column);
    this.wheel = wheel;
    const pedalG = new THREE.BoxGeometry(0.07, 0.11, 0.015);
    const accel = new THREE.Mesh(pedalG, wm);
    accel.position.set(0.14, 0.07, 0.12);
    accel.rotation.x = -0.6;
    const brake = new THREE.Mesh(pedalG, emissive(0xff3a3a, 2.5));
    brake.position.set(0.04, 0.06, 0.12);
    brake.rotation.x = -0.25;
    ctrl.add(accel, brake);
    this.brake = brake;
    const tb = textSprite(P.labels.brake, 0.05, { color: '#fff', bg: '#d42a2a', size: 44, weight: 900 });
    tb.position.set(0.04, 0.17, 0.2);
    const tw = textSprite(P.labels.wheel, 0.05, { color: '#04121c', bg: '#5fd7ff', size: 44, weight: 900 });
    tw.position.set(0, 0.66, 0);
    ctrl.add(tb, tw);
    mergeStatic(ctrl, [wheel, brake]);
    this.layers.controls.add(ctrl);
    // ⑥ 한 덩어리 신경망(빛나는 덩어리) + 영상 → 신경망 → 조작 흐름
    this.blobMat = hologram(0xb07bff, 1.4);
    this.blob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 2), this.blobMat);
    this.blob.position.set(-0.75, 0.62, 0.4);
    this.layers.blob.add(this.blob);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 1), emissive(0xc9a2ff, 4));
    core.position.copy(this.blob.position);
    this.layers.blob.add(core);
    // 앞 카메라 영상(실제 렌더) — 모형 뒤쪽(+z) 끝에 세운 판
    this.rt = new THREE.WebGLRenderTarget(320, 180, { samples: 0 });
    this.cam = new THREE.PerspectiveCamera(48, 320 / 180, 0.01, 12);
    this.cam.position.set(-LANE / 2, 0.13, -0.75 + 0.05);
    this.cam.rotation.set(-0.05, Math.PI, 0, 'YXZ');
    o.add(this.cam);
    const board = new THREE.Group();
    board.position.set(0, 0.95, HALF + 0.12);
    board.rotation.y = Math.PI;
    const BW = 1.9;
    const BH = 1.12;
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = Math.round((1024 * BH) / BW);
    this.boardG = cv.getContext('2d')!;
    this.boardTex = new THREE.CanvasTexture(cv);
    this.boardTex.colorSpace = THREE.SRGBColorSpace;
    const bb = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.06, BH + 0.06, 0.05), darkMetal({ color: 0x101318 }));
    bb.position.z = -0.03;
    const bf = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshBasicMaterial({ map: this.boardTex, toneMapped: false }));
    board.add(bb, bf);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.95 - BH / 2 + TOP_H, 0.05), bb.material);
      leg.position.set(sx * (BW / 2 - 0.15), -(0.95 - BH / 2 + TOP_H) / 2 - BH / 2, -0.03);
      board.add(leg);
    }
    o.add(board);
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.484), new THREE.MeshBasicMaterial({ map: this.rt.texture }));
    this.screen.position.set(-0.42, -0.12, 0.004);
    board.add(this.screen);
    mergeStatic(board, [this.screen, bf]);
    // 화면 → 신경망 → 운전대 흐름
    const sw = new THREE.Vector3();
    this.screen.updateWorldMatrix(true, false);
    board.updateMatrix();
    sw.set(-0.42, -0.12, 0.05).applyMatrix4(board.matrix);
    const fl = new FlowDots(new THREE.CatmullRomCurve3([sw, new THREE.Vector3(-0.6, 0.8, 1.0), this.blob.position.clone(), new THREE.Vector3(-1.0, 0.6, -0.3), new THREE.Vector3(-HALF + 0.35, 0.45, -HALF + 0.42)]), {
      count: 40,
      color: 0xc9a2ff,
      size: 0.05,
      speed: 0.6
    });
    this.layers.blob.add(fl);
    this.flows.push(fl);
    this.drawBoard();
    this.setStage(0);
    // 움직이지 않는 받침·인도 턱·사람·판 다리는 한 덩어리로(단계별 층·차·화면은 그대로)
    bakeToOne(this.object, [...Object.values(this.layers), this.fleet.group, this.screen, bf, this.cam]);
  }

  private drawBoard(): void {
    const g = this.boardG;
    const W = g.canvas.width;
    const H = g.canvas.height;
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#0a0d13';
    roundRect(g, 0, 0, W, H, 20);
    g.fill();
    g.strokeStyle = css(RED);
    g.lineWidth = 4;
    roundRect(g, 2, 2, W - 4, H - 4, 18);
    g.stroke();
    const st = P.steps[this.stage]!;
    g.fillStyle = '#ff6b6b';
    g.font = font(800, 26);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillText(P.title, 34, 26);
    g.fillStyle = '#ffffff';
    g.font = font(900, 50);
    g.fillText(st.title, 34, 62);
    // 단계 칩(오른쪽 세로)
    const x0 = W * 0.66;
    P.steps.forEach((s, i) => {
      const y = 150 + i * 58;
      const on = i === this.stage;
      g.fillStyle = on ? css(RED) : 'rgba(255,255,255,0.07)';
      roundRect(g, x0, y, W - x0 - 30, 46, 12);
      g.fill();
      g.fillStyle = on ? '#fff' : '#9fb0c8';
      g.font = font(on ? 900 : 700, 26);
      g.textBaseline = 'middle';
      g.fillText(s.name, x0 + 18, y + 24);
    });
    // 화면 자리 테두리 + 아래 설명
    const k = W / 1.9;
    const sx = (1.9 / 2 - 0.42 - 0.43) * k;
    const sy = (1.12 / 2 + 0.12 - 0.242) * k;
    const on = (SHOW.screen as readonly number[]).includes(this.stage);
    g.strokeStyle = on ? '#5fd7ff' : 'rgba(255,255,255,0.15)';
    g.lineWidth = 3;
    g.strokeRect(sx - 4, sy - 4, 0.86 * k + 8, 0.484 * k + 8);
    g.fillStyle = on ? '#5fd7ff' : '#55606f';
    g.font = font(800, 22);
    g.textBaseline = 'top';
    g.fillText(P.labels.cam, sx, sy - 34);
    g.fillStyle = '#c9d3e2';
    g.font = font(600, 26);
    g.fillText(st.note, 34, H - 70, W - 68);
    this.boardTex.needsUpdate = true;
  }

  setStage(i: number): void {
    this.stage = i;
    this.drawBoard();
  }

  update(dt: number, t: number, near: boolean, inExp: boolean): void {
    // 걸어 다닐 때는 단계가 저절로 넘어간다
    if (!inExp) {
      this.autoT += dt;
      if (this.autoT > 4) {
        this.autoT = 0;
        this.setStage((this.stage + 1) % P.steps.length);
      }
    } else this.autoT = 0;
    for (const key of Object.keys(SHOW) as (keyof typeof SHOW)[]) {
      const want = (SHOW[key] as readonly number[]).includes(this.stage) ? 1 : 0;
      const f = (this.fade[key] += (want - this.fade[key]) * Math.min(1, dt * 5));
      this.layers[key].visible = f > 0.02;
      if (key === 'grid') this.gridGroup.scale.y = Math.max(0.02, f);
    }
    (this.screen.material as THREE.MeshBasicMaterial).color.setScalar(0.15 + 0.85 * this.fade.screen);
    for (const fl of this.flows) fl.update(dt);
    this.wheel.rotation.z = Math.sin(t * 1.3) * 0.08;
    (this.brake.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.5 + Math.sin(t * 4) * 1;
    this.blob.rotation.y = t * 0.6;
    this.blob.rotation.x = t * 0.3;
    if (this.blobMat.uniforms.uTime) this.blobMat.uniforms.uTime.value = t;
    // 앞 카메라 영상(가까울 때만, 체험 중이면 매 장면)
    if (near && (inExp || this.frame++ % 3 === 0)) {
      const r = this.kit.renderer;
      const prev = r.getRenderTarget();
      const prevAuto = r.shadowMap.autoUpdate;
      r.shadowMap.autoUpdate = false;
      // 내 차는 그리지 않는다(카메라가 차 안에 있으니) — 잠시 아래로 치운다
      this.fleet.set(0, 0, -50, 0, 0, S);
      this.fleet.commit();
      this.cam.layers.mask = this.kit.camera.layers.mask;
      this.object.updateMatrixWorld();
      r.setRenderTarget(this.rt);
      r.clear();
      r.render(this.kit.scene, this.cam);
      r.setRenderTarget(prev);
      r.shadowMap.autoUpdate = prevAuto;
      this.fleet.set(0, -LANE / 2, 0.005, -0.75, 0, S);
      this.fleet.commit();
    }
  }

  dispose(): void {
    this.rt.dispose();
  }
}

export class PerceptionExperience implements Experience {
  private seg: { set(i: number): void } | null = null;
  private card: { set(a: string, b: string, c?: string): void } | null = null;
  constructor(private model: PerceptionModel, private center: () => THREE.Vector3, private yaw: number) {}

  enter(x: ExperienceCtx): void {
    const p = x.panel;
    p.title(P.title, AUTO.zone);
    p.text(P.intro);
    this.card = p.card();
    this.seg = p.choices(
      P.steps.map((s) => s.name),
      (i) => this.go(i),
      0
    );
    const r = document.createElement('div');
    r.className = 'mk-exp-row';
    r.style.cssText = 'display:flex;gap:8px;';
    const prev = p.button(P.prev, () => this.go(Math.max(0, this.model.stage - 1)));
    const next = p.button(P.next, () => this.go(Math.min(P.steps.length - 1, this.model.stage + 1)), true);
    prev.style.flex = next.style.flex = '1';
    r.append(prev, next);
    p.body.appendChild(r);
    p.text(P.outro, 'mk-exp-small');
    this.go(0);
    // 내 차 뒤 비스듬히 위에서
    const c = this.center();
    const back = new THREE.Vector3(-1.1, 3.0, -3.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    const tgt = new THREE.Vector3(-0.1, 1.25, 0.45).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    x.focus({ pos: [c.x + back.x, back.y, c.z + back.z], target: [c.x + tgt.x, tgt.y, c.z + tgt.z] }, 1);
    x.setOrbitLimits(2, 6);
  }

  private go(i: number): void {
    if (i !== this.model.stage) sfx('blip', 0.6);
    this.model.setStage(i);
    this.seg?.set(i);
    const s = P.steps[i]!;
    this.card?.set(s.name, s.title, s.note);
  }

  update(): void {}

  exit(): void {
    this.seg = null;
    this.card = null;
  }
}
