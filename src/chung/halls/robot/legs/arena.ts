// 네 발 로봇 시험장(방 북서쪽, x −19.7~−8.6, z −12.8~−3.4): 고무 바닥, 울타리, 계단·발판·경사로, 울퉁불퉁한 바닥,
// 계기 셋(벽·발판 위·울타리 기둥). 실물 크기 네 발 로봇 한 대가 길을 따라 대각선 두 발씩 걸으며 계기 앞에서 멈춰 살핀다.

import * as THREE from 'three';
import type { Ctx } from '../common';
import { canvasTex, tagSheet, SAFETY, clamp } from '../common';
import { FONT, css } from '../../../../musk/kit/text';
import { Beam, glowSprite } from '../../../../musk/kit/fx';
import { emissive } from '../../../../musk/kit/mats';
import { Quad, SPOT_STYLE, quadMats } from './quad';
import { PathWalker, type Stop } from './walker';

export const ARENA = { x0: -19.7, x1: -8.6, z0: -12.8, z1: -3.4 };
const MAT_Y = 0.015;
/** 계단·발판·경사로(북쪽 길) */
const ST = { x0: -16.4, tread: 0.32, rise: 0.17, n: 3, top: -15.44, plat1: -13.4, ramp1: -11.5, z0: -12.4, z1: -10.8 };
/** 울퉁불퉁한 바닥(남쪽 길) */
const RG = { x0: -16.2, x1: -12.4, z0: -5.4, z1: -3.8, cell: 0.38 };

function hash(i: number, j: number): number {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** 시험장 바닥 높이 */
export function arenaGround(x: number, z: number): number {
  if (z >= ST.z0 && z <= ST.z1) {
    if (x >= ST.x0 && x < ST.top) return MAT_Y + (Math.floor((x - ST.x0) / ST.tread) + 1) * ST.rise;
    if (x >= ST.top && x <= ST.plat1) return MAT_Y + ST.n * ST.rise;
    if (x > ST.plat1 && x <= ST.ramp1) return MAT_Y + ST.n * ST.rise * (1 - (x - ST.plat1) / (ST.ramp1 - ST.plat1));
  }
  if (x >= RG.x0 && x <= RG.x1 && z >= RG.z0 && z <= RG.z1) {
    const i = Math.floor((x - RG.x0) / RG.cell);
    const j = Math.floor((z - RG.z0) / RG.cell);
    return MAT_Y + 0.015 + hash(i, j) * 0.075;
  }
  return MAT_Y;
}

const PATH: [number, number][] = [
  [-11, -4.6],
  [-14, -4.6],
  [-17, -4.6],
  [-18.3, -5.2],
  [-18.6, -6.5],
  [-18.6, -8.2],
  [-18.6, -9.9],
  [-18.3, -11.1],
  [-17.1, -11.6],
  [-14.4, -11.6],
  [-11.4, -11.6],
  [-9.9, -11.2],
  [-9.4, -9.9],
  [-9.4, -8.2],
  [-9.4, -6.5],
  [-9.8, -5.0]
];

interface Gauge {
  pos: THREE.Vector3;
  needle: THREE.Mesh;
  ring: THREE.Mesh;
  ringMat: THREE.MeshStandardMaterial;
  checked: number;
}

export interface Arena {
  walker: PathWalker;
  quad: Quad;
  /** 순찰: 살펴본 계기 수 */
  checked(): number;
  resetPatrol(): void;
  showSensor(on: boolean): void;
  onCheck: ((n: number) => void) | null;
  update(dt: number, t: number): void;
  dispose(): void;
}

function matTexture(): THREE.CanvasTexture {
  const w = ARENA.x1 - ARENA.x0;
  const d = ARENA.z1 - ARENA.z0;
  const px = 96;
  return canvasTex(Math.round(w * px), Math.round(d * px), (g) => {
    g.fillStyle = '#3a4048';
    g.fillRect(0, 0, w * px, d * px);
    // 고무 알갱이
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      g.fillRect(Math.random() * w * px, Math.random() * d * px, 2, 2);
    }
    // 1 m 격자
    g.strokeStyle = 'rgba(200,220,240,0.16)';
    g.lineWidth = 2;
    for (let x = 0; x <= w; x += 1) {
      g.beginPath();
      g.moveTo(x * px, 0);
      g.lineTo(x * px, d * px);
      g.stroke();
    }
    for (let z = 0; z <= d; z += 1) {
      g.beginPath();
      g.moveTo(0, z * px);
      g.lineTo(w * px, z * px);
      g.stroke();
    }
    // 가장자리 노랑·검정 띠
    const bw = 0.22 * px;
    g.save();
    g.beginPath();
    g.rect(0, 0, w * px, d * px);
    g.rect(bw, bw, w * px - 2 * bw, d * px - 2 * bw);
    g.clip('evenodd');
    g.fillStyle = css(SAFETY);
    g.fillRect(0, 0, w * px, d * px);
    g.fillStyle = '#16181b';
    for (let k = -d * px; k < w * px + d * px; k += 40) {
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k + 20, 0);
      g.lineTo(k + 20 + d * px, d * px);
      g.lineTo(k + d * px, d * px);
      g.closePath();
      g.fill();
    }
    g.restore();
    // 걸어가는 길(점선)
    g.strokeStyle = 'rgba(159,208,255,0.55)';
    g.setLineDash([22, 18]);
    g.lineWidth = 5;
    g.beginPath();
    const curve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
    const pts = curve.getSpacedPoints(240);
    pts.forEach((p, i) => {
      const X = (p.x - ARENA.x0) * px;
      const Y = (p.z - ARENA.z0) * px;
      if (i) g.lineTo(X, Y);
      else g.moveTo(X, Y);
    });
    g.stroke();
    g.setLineDash([]);
  });
}

function gaugeTexture(): THREE.CanvasTexture {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#f4f6f8';
    g.beginPath();
    g.arc(128, 128, 120, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 10;
    g.strokeStyle = '#2a2f37';
    g.stroke();
    // 눈금과 초록·빨강 구간
    g.lineWidth = 16;
    g.strokeStyle = '#3cbf6a';
    g.beginPath();
    g.arc(128, 128, 92, Math.PI * 0.75, Math.PI * 1.6);
    g.stroke();
    g.strokeStyle = '#e0523a';
    g.beginPath();
    g.arc(128, 128, 92, Math.PI * 1.85, Math.PI * 2.25);
    g.stroke();
    g.strokeStyle = '#2a2f37';
    g.lineWidth = 4;
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      g.beginPath();
      g.moveTo(128 + Math.cos(a) * 70, 128 + Math.sin(a) * 70);
      g.lineTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84);
      g.stroke();
    }
  });
}

export function buildArena(c: Ctx): Arena {
  const P = c.P;
  const kit = c.kit;
  const S = c.statics;
  const w = ARENA.x1 - ARENA.x0;
  const d = ARENA.z1 - ARENA.z0;
  const cx = (ARENA.x0 + ARENA.x1) / 2;
  const cz = (ARENA.z0 + ARENA.z1) / 2;
  // ── 고무 바닥 ──
  const matTex = matTexture();
  const mat = new THREE.Mesh(new THREE.BoxGeometry(w, MAT_Y, d), [
    P.get('ar:matSide', () => new THREE.MeshStandardMaterial({ color: 0x23272c, roughness: 0.9 })),
    P.get('ar:matSide', () => new THREE.MeshStandardMaterial({ color: 0x23272c, roughness: 0.9 })),
    new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.85, metalness: 0 }),
    P.get('ar:matSide', () => new THREE.MeshStandardMaterial({ color: 0x23272c, roughness: 0.9 })),
    P.get('ar:matSide', () => new THREE.MeshStandardMaterial({ color: 0x23272c, roughness: 0.9 })),
    P.get('ar:matSide', () => new THREE.MeshStandardMaterial({ color: 0x23272c, roughness: 0.9 }))
  ]);
  mat.position.set(cx, MAT_Y / 2, cz);
  mat.receiveShadow = true;
  kit.root.add(mat);

  // ── 계단·발판·경사로 ──
  const conc = P.get('ar:deck', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x353c45 : 0x3e4650, roughness: 0.75, metalness: 0.1 }));
  const nose = P.get('ar:nose', () => new THREE.MeshStandardMaterial({ color: SAFETY, roughness: 0.6 }));
  const frameM = P.get('ar:frame', () => new THREE.MeshStandardMaterial({ color: 0x4a525c, metalness: 0.7, roughness: 0.4 }));
  const zw = ST.z1 - ST.z0;
  const zc = (ST.z0 + ST.z1) / 2;
  for (let k = 0; k < ST.n; k++) {
    const h = (k + 1) * ST.rise;
    const x0 = ST.x0 + k * ST.tread;
    const len = ST.top - x0;
    const b = new THREE.Mesh(new THREE.BoxGeometry(len, ST.rise, zw), conc);
    b.position.set(x0 + len / 2, MAT_Y + h - ST.rise / 2, zc);
    b.castShadow = b.receiveShadow = true;
    S.add(b);
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, zw), nose);
    n.position.set(x0 + 0.03, MAT_Y + h + 0.006, zc);
    S.add(n);
    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.04, zw), nose);
    riser.position.set(x0 - 0.006, MAT_Y + h - 0.02, zc);
    S.add(riser);
  }
  const top = MAT_Y + ST.n * ST.rise;
  const plat = new THREE.Mesh(new THREE.BoxGeometry(ST.plat1 - ST.top, top - MAT_Y, zw), conc);
  plat.position.set((ST.top + ST.plat1) / 2, MAT_Y + (top - MAT_Y) / 2, zc);
  plat.castShadow = plat.receiveShadow = true;
  S.add(plat);
  // 경사로(쐐기)
  const rampLen = ST.ramp1 - ST.plat1;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(rampLen, 0);
  shape.lineTo(0, top - MAT_Y);
  shape.closePath();
  const wedge = new THREE.ExtrudeGeometry(shape, { depth: zw, bevelEnabled: false });
  wedge.translate(0, 0, -zw / 2);
  const ramp = new THREE.Mesh(wedge, conc);
  ramp.position.set(ST.plat1, MAT_Y, zc);
  ramp.castShadow = ramp.receiveShadow = true;
  S.add(ramp);
  // 경사로·발판 옆 가장자리 노랑 띠(밝은 전시장에서도 계단·발판 윤곽이 보이게)
  for (const zz of [ST.z0 + 0.045, ST.z1 - 0.045]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(ST.plat1 - ST.top, 0.012, 0.06), nose);
    edge.position.set((ST.top + ST.plat1) / 2, top + 0.006, zz);
    S.add(edge);
    const rl = Math.hypot(rampLen, top - MAT_Y);
    const redge = new THREE.Mesh(new THREE.BoxGeometry(rl, 0.012, 0.06), nose);
    redge.position.set(ST.plat1 + rampLen / 2, MAT_Y + (top - MAT_Y) / 2 + 0.006, zz);
    redge.rotation.z = -Math.atan2(top - MAT_Y, rampLen);
    S.add(redge);
  }
  // 발판 난간(북쪽·남쪽 가장자리 기둥 + 손잡이)
  for (const z of [ST.z0 + 0.04, ST.z1 - 0.04]) {
    for (let x = ST.top + 0.1; x <= ST.plat1 - 0.05; x += 0.65) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), frameM);
      p.position.set(x, top + 0.25, z);
      S.add(p);
    }
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, ST.plat1 - ST.top - 0.1, 8), nose);
    rail.rotation.z = Math.PI / 2;
    rail.position.set((ST.top + ST.plat1) / 2, top + 0.5, z);
    S.add(rail);
  }

  // ── 울퉁불퉁한 바닥(크기가 다른 돌 판) ──
  const rock = P.get('ar:rock', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x4a4640 : 0x504c46, roughness: 0.95 }));
  const rock2 = P.get('ar:rock2', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x36332f : 0x3d3a35, roughness: 0.95 }));
  for (let i = 0; i * RG.cell < RG.x1 - RG.x0 - 1e-6; i++)
    for (let j = 0; j * RG.cell < RG.z1 - RG.z0 - 1e-6; j++) {
      const h = 0.015 + hash(i, j) * 0.075;
      const b = new THREE.Mesh(new THREE.BoxGeometry(RG.cell - 0.02, h, Math.min(RG.cell, RG.z1 - RG.z0 - j * RG.cell) - 0.02), hash(j, i) > 0.5 ? rock : rock2);
      b.position.set(RG.x0 + (i + 0.5) * RG.cell, MAT_Y + h / 2, RG.z0 + j * RG.cell + (Math.min(RG.cell, RG.z1 - RG.z0 - j * RG.cell)) / 2);
      b.rotation.y = (hash(i + 7, j) - 0.5) * 0.12;
      b.castShadow = b.receiveShadow = true;
      S.add(b);
    }

  // ── 울타리(남쪽·동쪽) ──
  const post = P.get('ar:post', () => new THREE.MeshStandardMaterial({ color: 0x2c3138, metalness: 0.6, roughness: 0.45 }));
  const railY = [0.45, 0.85];
  const fence = (ax: number, az: number, bx: number, bz: number): void => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.ceil(len / 1.4);
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.95, 10), post);
      p.position.set(ax + (bx - ax) * k, 0.475, az + (bz - az) * k);
      S.add(p);
    }
    for (const y of railY) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.04), nose);
      r.position.set((ax + bx) / 2, y, (az + bz) / 2);
      r.rotation.y = -Math.atan2(bz - az, bx - ax);
      S.add(r);
    }
    kit.wall(ax, az, bx, bz);
  };
  fence(ARENA.x0 + 0.05, ARENA.z1, ARENA.x1, ARENA.z1);
  fence(ARENA.x1, ARENA.z1, ARENA.x1, ARENA.z0 + 0.05);
  kit.outlines.push([
    [ARENA.x0, ARENA.z1],
    [ARENA.x1, ARENA.z1],
    [ARENA.x1, ARENA.z0]
  ]);

  // ── 이름표(계단·경사·울퉁불퉁한 바닥) ──
  const tags = tagSheet(
    [
      { text: '계단', pos: [ST.x0 - 0.35, 0.95, ST.z1 + 0.25], yaw: 0, color: SAFETY },
      { text: '경사로', pos: [(ST.plat1 + ST.ramp1) / 2, 0.95, ST.z1 + 0.25], yaw: 0, color: SAFETY },
      { text: '울퉁불퉁한 바닥', pos: [(RG.x0 + RG.x1) / 2, 0.98, ARENA.z1 + 0.06], yaw: 0, color: SAFETY }
    ],
    0.13
  );
  kit.root.add(tags);
  // 계단·경사로 이름표 받침 기둥
  for (const x of [ST.x0 - 0.35, (ST.plat1 + ST.ramp1) / 2]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.85, 6), post);
    p.position.set(x, 0.43, ST.z1 + 0.22);
    S.add(p);
  }

  // ── 계기 셋 ──
  const gTex = gaugeTexture();
  const faceM = new THREE.MeshStandardMaterial({ map: gTex, roughness: 0.4, emissive: 0xffffff, emissiveMap: gTex, emissiveIntensity: 0.25 });
  const needleM = P.get('ar:needle', () => new THREE.MeshStandardMaterial({ color: 0xd0302a, roughness: 0.4 }));
  const gauges: Gauge[] = [];
  const gaugeAt = (x: number, y: number, z: number, yaw: number): void => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    kit.root.add(g);
    const box = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 28).rotateX(Math.PI / 2), post);
    box.position.z = 0.04;
    g.add(box);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.17, 28), faceM);
    face.position.z = 0.0815;
    g.add(face);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.13, 0.006), needleM);
    needle.geometry.translate(0, 0.06, 0);
    needle.position.z = 0.088;
    g.add(needle);
    const ringMat = emissive(0x8fa0b4, 0.6);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.014, 8, 36), ringMat);
    ring.position.z = 0.082;
    g.add(ring);
    // 받침 기둥(벽에 붙지 않은 것)
    gauges.push({ pos: new THREE.Vector3(x, y, z), needle, ring, ringMat, checked: -100 });
  };
  gaugeAt(ARENA.x0 + 0.02, 0.9, -8.2, Math.PI / 2);
  gaugeAt(-14.4, 1.3, ARENA.z0 + 0.02, 0);
  // 동쪽 울타리 기둥 위 계기(안쪽을 봄)
  gaugeAt(ARENA.x1 - 0.045, 1.05, -8.2, -Math.PI / 2);
  {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.08), post);
    p.position.set(ARENA.x1, 0.525, -8.2);
    S.add(p);
  }

  // ── 로봇 ──
  const qm = quadMats();
  const quad = new Quad(SPOT_STYLE, qm, 'arena-quad', kit.quality === 'low');
  kit.root.add(quad.group);
  // 멈춤 자리: 계기에 가장 가까운 길 위 점
  const curve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
  curve.arcLengthDivisions = 600;
  const L = curve.getLength();
  const stops: Stop[] = gauges.map((g, id) => {
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < 600; i++) {
      const p = curve.getPointAt(i / 600);
      const dd = Math.hypot(p.x - g.pos.x, p.z - g.pos.z);
      if (dd < bd) {
        bd = dd;
        best = (i / 600) * L;
      }
    }
    return { s: best, hold: 2.6, id };
  });
  stops.sort((a, b) => a.s - b.s);
  const walker = new PathWalker(quad, PATH, arenaGround, stops, 0.55, 0.5);
  // 감지 범위(360도, 4 m) 띠
  const sensor = new THREE.Group();
  const ringGeo = new THREE.RingGeometry(3.9, 4.0, 96);
  ringGeo.rotateX(-Math.PI / 2);
  const sensorMat = new THREE.MeshBasicMaterial({ color: 0x5fb4ff, transparent: true, opacity: 0.85, depthWrite: false });
  sensor.add(new THREE.Mesh(ringGeo, sensorMat));
  const fillGeo = new THREE.CircleGeometry(3.94, 96);
  fillGeo.rotateX(-Math.PI / 2);
  sensor.add(new THREE.Mesh(fillGeo, new THREE.MeshBasicMaterial({ color: 0x5fb4ff, transparent: true, opacity: c.bright ? 0.16 : 0.12, depthWrite: false })));
  sensor.visible = false;
  sensor.renderOrder = 5;
  kit.root.add(sensor);
  // 살펴보는 빛줄기
  const beam = new Beam(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), { radius: 0.012, color: 0x7fd0ff, pulse: 1 });
  beam.visible = false;
  kit.root.add(beam);
  const beamGlow = glowSprite(0x7fd0ff, 0.5, 0.9);
  beamGlow.visible = false;
  kit.root.add(beamGlow);

  let checkedN = 0;
  let time = 0;
  const api: Arena = {
    walker,
    quad,
    checked: () => checkedN,
    resetPatrol() {
      checkedN = 0;
      for (const g of gauges) g.checked = -100;
    },
    showSensor(on: boolean) {
      sensor.visible = on;
    },
    onCheck: null,
    update(dt: number, t: number) {
      time = t;
      walker.update(dt);
      const b = walker.body();
      sensor.position.set(b.x, arenaGround(b.x, b.z) + 0.03, b.z);
      // 계기 바늘(천천히 떨림)과 확인 고리
      gauges.forEach((g, i) => {
        g.needle.rotation.z = -0.6 + Math.sin(t * (0.7 + i * 0.3) + i) * 0.25;
        const k = clamp(1 - (time - g.checked) / 6, 0, 1);
        g.ringMat.emissive.setHex(k > 0 ? 0x3cff8a : 0x8fa0b4);
        g.ringMat.emissiveIntensity = k > 0 ? 1.2 + k * 2.5 : 0.6;
      });
      const h = walker.holding;
      if (h >= 0) {
        const g = gauges[h]!;
        // 앞 감지 머리에서 계기로
        const yaw = walker.yaw();
        const head = new THREE.Vector3(b.x + Math.cos(yaw) * 0.52, b.y + 0.01, b.z - Math.sin(yaw) * 0.52);
        beam.setEnds(head, g.pos.clone().add(new THREE.Vector3(0, 0, 0)));
        beam.visible = true;
        beamGlow.visible = true;
        beamGlow.position.copy(g.pos);
        beam.update(dt, t);
      } else {
        beam.visible = false;
        beamGlow.visible = false;
      }
    },
    dispose() {
      quad.dispose();
    }
  };
  walker.onStop = (id) => {
    const g = gauges[id]!;
    if (time - g.checked > 1) {
      g.checked = time;
      checkedN = Math.min(gauges.length, checkedN + 1);
      api.onCheck?.(checkedN);
    }
  };
  // 시험장 조명: 그림자 하나 + 채움
  kit.spot({ target: [cx, 0.3, cz], from: [cx + 1.5, kit.ceiling - 0.3, cz + 3.5], angle: 0.75, intensity: 1500, shadow: true, cone: false });
  kit.spot({ target: [-14.4, 0.6, -11.6], from: [-14.4, kit.ceiling - 0.3, -8.5], angle: 0.45, intensity: 700, shadow: false, cone: false });
  void FONT;
  return api;
}
