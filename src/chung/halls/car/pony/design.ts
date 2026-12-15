// 「스케치에서 차체까지」(design-to-body): 북쪽 벽을 따라 스케치 이젤 → 점토 모형(1/4) → 금형 → 큰 프레스 → 찍어 낸 문짝 걸이.
// 체험: 누르는 방법(한 번에 / 세 번에 나눠)과 힘을 골라 위 금형을 내려 철판을 문짝 모양으로 찍는다.
// 한 번에 깊게 누르면 금이 가고, 너무 세면 찢어진다(일반 원리, 단순하게 나타낸 모형). 철판 색 = 늘어난 정도.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { mergeStatic } from '../../../../musk/kit/merge';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { type Ctx, canvasTex, light, floorDecal, tagSheet, smooth, CAR_COLOR } from '../common';
import { TEXT } from '../data';
import { buildPony } from './model';

const ZW = -15; // 북쪽 벽
const PX = -12.2; // 프레스 가운데
const PZ = -12.7;
/** 프레스 기둥 높이 — 벽 띠(BANNER_Y)를 가리지 않게 낮춤 */
const COLH = 2.3;
/** 벽 띠 가운데 높이(프레스 머리 위) */
const BANNER_Y = 5.75;
const BED = 1.12; // 아래 금형 윗면 높이
const SW = 1.1; // 철판 가로(x)
const SD = 0.72; // 철판 세로(z)

/** 문짝 모양 깊이(0~1) — 둥근 네모 오목 + 창 자리 단 */
function doorShape(u: number, v: number): number {
  // u,v ∈ [0,1]. 가장자리 띠(플랜지)는 0, 안쪽으로 부드럽게 1
  const e = (t: number, a: number): number => smooth(a, a + 0.12, t) * smooth(a, a + 0.12, 1 - t);
  const body = e(u, 0.06) * e(v, 0.08);
  // 창 자리(위쪽 1/3)는 얕게
  const win = smooth(0.62, 0.7, v) * e(u, 0.16) * 0.55;
  return Math.max(0, body - win);
}

export function buildDesign(c: Ctx): { update(dt: number, t: number): void } {
  const T = TEXT.design;
  const P = c.P;
  const S = c.statics;
  const steelDark = P.get('car:pressBody', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x4c6a8a : 0x2f4a66, metalness: 0.55, roughness: 0.45 }));
  const steel = P.get('car:dieSteel', () => new THREE.MeshStandardMaterial({ color: 0x9aa2aa, metalness: 0.9, roughness: 0.28 }));
  const iron = P.get('car:iron', () => new THREE.MeshStandardMaterial({ color: 0x3b3e42, metalness: 0.75, roughness: 0.5 }));
  const yellow = P.get('car:safety', () => new THREE.MeshStandardMaterial({ color: 0xe0b020, metalness: 0.2, roughness: 0.5 }));
  const wood = P.get('car:wood', () => new THREE.MeshStandardMaterial({ color: 0x7a5233, roughness: 0.8 }));
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    S.add(m);
    return m;
  };

  // ── 벽 띠: 다섯 단계 머리글 ──
  const X0 = -21.4;
  const X1 = -8.3;
  const stageX = [-19.8, -17.2, -14.7, PX, -9.4];
  const bannerTex = canvasTex(4096, 400, (g) => {
    g.fillStyle = '#121418';
    roundRect(g, 0, 0, 4096, 400, 30);
    g.fill();
    g.strokeStyle = css(CAR_COLOR) + 'aa';
    g.lineWidth = 6;
    roundRect(g, 3, 3, 4090, 394, 28);
    g.stroke();
    const xOf = (x: number): number => ((x - X0) / (X1 - X0)) * 4096;
    T.stages.forEach((s, i) => {
      const x = xOf(stageX[i]!);
      g.fillStyle = css(CAR_COLOR);
      g.beginPath();
      g.arc(x - 250, 120, 46, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#111';
      g.font = `900 56px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(i + 1), x - 250, 122);
      g.fillStyle = '#ffffff';
      g.font = `900 72px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(s.t, x - 180, 122);
      g.fillStyle = '#c9c0b3';
      g.font = `500 34px ${FONT}`;
      const words = s.n;
      // 세 줄까지, 자기 칸 폭(다음 칸 머리글 앞) 안에서 낱말 단위로 줄을 바꾼다
      let line = '';
      let ly = 215;
      for (const w of words.split(' ')) {
        const t = line ? `${line} ${w}` : w;
        if (g.measureText(t).width > 540 && line) {
          g.fillText(line, x - 250, ly);
          line = w;
          ly += 46;
        } else line = t;
      }
      if (ly <= 330) g.fillText(line, x - 250, ly);
      if (i < 4) {
        const ax = xOf((stageX[i]! + stageX[i + 1]!) / 2) + 40;
        g.fillStyle = '#ffb070';
        g.beginPath();
        g.moveTo(ax - 20, 96);
        g.lineTo(ax + 20, 122);
        g.lineTo(ax - 20, 148);
        g.closePath();
        g.fill();
      }
    });
  });
  const bw = X1 - X0;
  const bh = (bw * 400) / 4096;
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshStandardMaterial({ map: bannerTex, emissive: 0xffffff, emissiveMap: bannerTex, emissiveIntensity: 0.8, roughness: 0.4 }));
  banner.position.set((X0 + X1) / 2, BANNER_Y, ZW + 0.075);
  c.kit.root.add(banner);
  box(bw + 0.1, bh + 0.1, 0.05, c.M.frame, (X0 + X1) / 2, BANNER_Y, ZW + 0.03);

  // ── 바닥: 설계도 격자 ──
  const floorTex = canvasTex(2048, 800, (g) => {
    g.fillStyle = c.bright ? '#c8d6e6' : '#14243a';
    g.fillRect(0, 0, 2048, 800);
    g.strokeStyle = c.bright ? 'rgba(40,80,130,0.35)' : 'rgba(140,190,255,0.22)';
    g.lineWidth = 2;
    for (let x = 0; x < 2048; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 800);
      g.stroke();
    }
    for (let y = 0; y < 800; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(2048, y);
      g.stroke();
    }
    g.strokeStyle = c.bright ? 'rgba(40,80,130,0.6)' : 'rgba(140,190,255,0.5)';
    g.lineWidth = 6;
    g.strokeRect(8, 8, 2032, 784);
  });
  floorDecal(c, (X0 + X1) / 2, -12.35, bw, 5.1, floorTex, 0.007);

  // ── ① 스케치 이젤 ──
  {
    const [x, z] = [stageX[0]!, -13.0];
    const sketch = canvasTex(1024, 680, (g) => {
      g.fillStyle = '#f3efe6';
      g.fillRect(0, 0, 1024, 680);
      g.strokeStyle = '#2b2f36';
      g.lineCap = 'round';
      // 쐐기형 4도어 옆·앞 비스듬한 모습(연필 선) — 엠블럼 없음
      const line = (pts: number[][], w = 4): void => {
        g.lineWidth = w;
        g.beginPath();
        pts.forEach(([a, b], i) => (i ? g.lineTo(a!, b!) : g.moveTo(a!, b!)));
        g.stroke();
      };
      line([[90, 430], [120, 352], [330, 330], [450, 228], [700, 222], [850, 330], [930, 350], [940, 430], [90, 430]], 6);
      line([[470, 238], [440, 330]], 3);
      line([[600, 232], [610, 330]], 3);
      line([[700, 232], [830, 330]], 3);
      line([[120, 360], [930, 362]], 2);
      for (const cx of [250, 770]) {
        g.lineWidth = 6;
        g.beginPath();
        g.arc(cx, 440, 68, Math.PI, 0);
        g.stroke();
        g.lineWidth = 4;
        g.beginPath();
        g.arc(cx, 444, 54, 0, Math.PI * 2);
        g.stroke();
      }
      g.strokeStyle = 'rgba(43,47,54,0.35)';
      g.lineWidth = 2;
      for (let i = 0; i < 14; i++) line([[130 + i * 12, 330 + i * 1.5], [420 + i * 10, 232]], 1.5);
      g.fillStyle = '#d8641e';
      g.globalAlpha = 0.18;
      g.fillRect(120, 352, 810, 76);
      g.globalAlpha = 1;
      g.fillStyle = '#5a5a5a';
      g.font = `600 34px ${FONT}`;
      g.textBaseline = 'top';
      g.fillText(T.sketchCaption, 40, 610);
    });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0), new THREE.MeshStandardMaterial({ map: sketch, roughness: 0.8 }));
    board.position.set(x, 1.55, z + 0.05);
    board.rotation.x = -0.12;
    c.kit.root.add(board);
    box(1.56, 1.06, 0.03, wood, x, 1.55, z + 0.03).rotation.x = -0.12;
    for (const dx of [-0.55, 0.55]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.2, 0.05), wood);
      leg.position.set(x + dx, 1.1, z);
      leg.rotation.x = -0.12;
      S.add(leg);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.1, 0.05), wood);
    back.position.set(x, 1.0, z - 0.45);
    back.rotation.x = 0.32;
    S.add(back);
    box(1.3, 0.05, 0.1, wood, x, 1.02, z + 0.12);
    c.kit.collider.addBox(x, z - 0.15, 0.7, 0.45);
  }

  // ── ② 점토 모형(1/4) ──
  {
    const [x, z] = [stageX[1]!, -12.9];
    box(1.5, 0.06, 0.8, wood, x, 0.86, z);
    for (const dx of [-0.68, 0.68]) for (const dz of [-0.33, 0.33]) box(0.06, 0.83, 0.06, iron, x + dx, 0.415, z + dz);
    const clay = P.get('car:clay', () => new THREE.MeshStandardMaterial({ color: 0x9c6a48, roughness: 0.75, metalness: 0 }));
    const p = buildPony({ step: 0.1, compact: true });
    const old = new Set<THREE.Material>();
    p.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        old.add(m.material as THREE.Material);
        m.material = clay;
      }
    });
    old.forEach((m) => m.dispose());
    mergeStatic(p.group);
    p.group.scale.setScalar(0.25);
    p.group.rotation.y = -Math.PI / 2 + 0.25;
    p.group.position.set(x, 0.89, z);
    c.kit.root.add(p.group);
    // 깎는 도구
    for (let i = 0; i < 3; i++) box(0.22, 0.012, 0.02, iron, x + 0.45, 0.9, z + 0.2 + i * 0.05).rotation.y = 0.3 * i;
    c.kit.collider.addBox(x, z, 0.8, 0.45);
  }

  /** 아래 금형: 오목면 밑의 몸통 + 네 테두리(오목면이 몸통에 묻히지 않게) */
  const lowerDie = (x: number, z: number, y0: number, yTop: number, deep: number): void => {
    const yb = yTop - deep - 0.02;
    box(1.4, yb - y0, 0.95, steel, x, (y0 + yb) / 2, z);
    const hgt = yTop - yb;
    box((1.4 - SW) / 2, hgt, 0.95, steel, x - SW / 2 - (1.4 - SW) / 4, yb + hgt / 2, z);
    box((1.4 - SW) / 2, hgt, 0.95, steel, x + SW / 2 + (1.4 - SW) / 4, yb + hgt / 2, z);
    box(SW, hgt, (0.95 - SD) / 2, steel, x, yb + hgt / 2, z - SD / 2 - (0.95 - SD) / 4);
    box(SW, hgt, (0.95 - SD) / 2, steel, x, yb + hgt / 2, z + SD / 2 + (0.95 - SD) / 4);
    const cav = new THREE.Mesh(shapeGeo(deep), iron);
    cav.position.set(x, yTop + 0.002, z);
    S.add(cav);
  };

  // ── ③ 금형 한 쌍(바닥에 놓인 견본) ──
  const shapeGeo = (depth: number, seg = 1): THREE.BufferGeometry => {
    const g = new THREE.PlaneGeometry(SW, SD, 44 * seg, 30 * seg);
    g.rotateX(-Math.PI / 2);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) / SW + 0.5;
      const v = 0.5 - pos.getZ(i) / SD;
      pos.setY(i, -depth * doorShape(u, v));
    }
    g.computeVertexNormals();
    return g;
  };
  {
    const [x, z] = [stageX[2]!, -12.8];
    lowerDie(x, z, 0, 0.45, 0.1);
    // 위 금형(볼록) — 옆에 세워 둠
    const up = new THREE.Mesh(shapeGeo(-0.1), steel);
    up.rotation.x = Math.PI / 2;
    up.position.set(x, 0.85, z - 0.48);
    S.add(up);
    box(1.2, 0.8, 0.14, steel, x, 0.85, z - 0.62);
    c.kit.collider.addBox(x, z - 0.1, 0.7, 0.6);
  }

  // ── ④ 프레스(받침대·기둥 넷·머리·움직이는 램) ──
  const bedW = 2.4;
  const bedD = 1.6;
  box(bedW + 0.3, 0.5, bedD + 0.3, steelDark, PX, 0.25, PZ);
  box(bedW, 0.38, bedD, steelDark, PX, 0.5 + 0.19, PZ);
  // 아래 금형(받침대 위)
  lowerDie(PX, PZ, 0.88, BED, 0.12);
  for (const dx of [-bedW / 2 + 0.16, bedW / 2 - 0.16])
    for (const dz of [-bedD / 2 + 0.16, bedD / 2 - 0.16]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, COLH, 16), steel);
      col.position.set(PX + dx, 0.88 + COLH / 2, PZ + dz);
      S.add(col);
    }
  box(bedW + 0.4, 0.8, bedD + 0.3, steelDark, PX, 0.88 + COLH + 0.3, PZ);
  box(0.9, 0.5, 0.9, iron, PX, 0.88 + COLH + 0.95, PZ);
  // 노란 안전 띠
  for (const dz of [-bedD / 2 - 0.16, bedD / 2 + 0.16]) box(bedW + 0.3, 0.06, 0.02, yellow, PX, 0.47, PZ + dz);
  c.kit.collider.addBox(PX, PZ, bedW / 2 + 0.2, bedD / 2 + 0.2);
  // 움직이는 램 + 위 금형
  const ram = new THREE.Group();
  const ramBody = new THREE.Mesh(new THREE.BoxGeometry(bedW - 0.5, 0.42, bedD - 0.45), steelDark);
  ramBody.position.y = 0.35;
  ram.add(ramBody);
  const upDie = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 0.9), steel);
  upDie.position.y = 0.07;
  ram.add(upDie);
  const punch = new THREE.Mesh(shapeGeo(0.12), steel);
  punch.position.y = 0.0;
  ram.add(punch);
  const ramTop = 0.88 + COLH - 0.05;
  const ramHome = ramTop - 0.56;
  ram.position.set(PX, ramHome, PZ);
  c.kit.root.add(ram);
  // 피스톤 막대(머리 → 램)
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 16), steel);
  c.kit.root.add(rod);
  const placeRod = (): void => {
    const top = ramTop + 0.05;
    const bot = ram.position.y + 0.56;
    rod.scale.y = Math.max(0.05, top - bot);
    rod.position.set(PX, (top + bot) / 2, PZ);
  };
  placeRod();

  // 철판(눌린 깊이·늘어난 정도를 꼭짓점 색으로)
  const sheetGeo = new THREE.PlaneGeometry(SW + 0.16, SD + 0.12, 48, 32);
  sheetGeo.rotateX(-Math.PI / 2);
  const sp = sheetGeo.getAttribute('position') as THREE.BufferAttribute;
  const base = Float32Array.from(sp.array as Float32Array);
  const col = new Float32Array(sp.count * 3);
  sheetGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const sheetMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.35, side: THREE.DoubleSide });
  const sheet = new THREE.Mesh(sheetGeo, sheetMat);
  sheet.position.set(PX, BED + 0.012, PZ);
  sheet.castShadow = true;
  c.kit.root.add(sheet);
  // 찢어진 틈(검은 지그재그) — 찢어졌을 때만
  const crackTex = canvasTex(512, 128, (g) => {
    g.clearRect(0, 0, 512, 128);
    g.strokeStyle = '#120a06';
    g.lineWidth = 14;
    g.lineJoin = 'round';
    g.beginPath();
    let y = 64;
    g.moveTo(10, y);
    for (let x = 40; x < 500; x += 34) {
      y = 64 + (Math.sin(x * 1.7) * 36 + (x % 3) * 6);
      g.lineTo(x, y);
    }
    g.stroke();
    g.strokeStyle = '#ff5a2a';
    g.lineWidth = 3;
    g.stroke();
  });
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.12), new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }));
  crack.renderOrder = 3;
  crack.rotation.x = -Math.PI / 2;
  crack.visible = false;
  c.kit.root.add(crack);

  let depth = 0; // 0~1(문짝 깊이 비율)
  let strain = 0; // 한 번에 늘어난 정도(0~1+)
  let torn = false;
  let cracked = false;
  const D_FULL = 0.12;
  const shapeSheet = (): void => {
    const c0 = new THREE.Color(0x9aa5b1);
    const c1 = new THREE.Color(0xffc23a);
    const c2 = new THREE.Color(0xe23a1e);
    const tmp = new THREE.Color();
    for (let i = 0; i < sp.count; i++) {
      const x = base[i * 3]!;
      const z = base[i * 3 + 2]!;
      const u = x / SW + 0.5;
      const v = 0.5 - z / SD;
      const sh = u >= 0 && u <= 1 && v >= 0 && v <= 1 ? doorShape(u, v) : 0;
      let y = -D_FULL * depth * sh;
      if (torn && u > 0.55 && v < 0.35) y += 0.02 * smooth(0.55, 0.8, u); // 찢어진 쪽이 들림
      sp.setY(i, y);
      // 늘어난 정도: 모양의 기울기 × 깊이 + 한 번에 늘인 양
      const g1 = u > 0 && u < 1 && v > 0 && v < 1 ? Math.abs(doorShape(Math.min(1, u + 0.03), v) - doorShape(Math.max(0, u - 0.03), v)) + Math.abs(doorShape(u, Math.min(1, v + 0.03)) - doorShape(u, Math.max(0, v - 0.03))) : 0;
      const k = Math.min(1.4, g1 * 3.2 * (depth * 0.6 + strain * 0.9));
      if (k < 0.7) tmp.copy(c0).lerp(c1, k / 0.7);
      else tmp.copy(c1).lerp(c2, Math.min(1, (k - 0.7) / 0.5));
      col[i * 3] = tmp.r;
      col[i * 3 + 1] = tmp.g;
      col[i * 3 + 2] = tmp.b;
    }
    sp.needsUpdate = true;
    (sheetGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    sheetGeo.computeVertexNormals();
    crack.visible = torn || cracked;
    crack.scale.setScalar(torn ? 1 : 0.45);
    // 틈은 철판 겉면 바로 위에(철판 높이를 그 자리에서 다시 셈 — 철판 아래로 묻히지 않게)
    {
      // 앞쪽 벽 바로 안쪽 바닥(가장 많이 늘어나는 모서리 곁)
      const cu = 0.6;
      const cv = 0.27;
      let cy = -D_FULL * depth * doorShape(cu, cv);
      if (torn && cu > 0.55 && cv < 0.35) cy += 0.02 * smooth(0.55, 0.8, cu);
      crack.position.set(PX + SW * (cu - 0.5), BED + 0.012 + cy + 0.01, PZ + SD * (0.5 - cv));
    }
  };
  shapeSheet();

  // ── ⑤ 찍어 낸 문짝 걸이 ──
  {
    const [x, z] = [stageX[4]!, -13.1];
    box(0.06, 2.0, 0.06, iron, x - 0.75, 1.0, z);
    box(0.06, 2.0, 0.06, iron, x + 0.75, 1.0, z);
    box(1.6, 0.06, 0.06, iron, x, 2.0, z);
    box(1.7, 0.06, 0.7, iron, x, 0.03, z);
    const primer = P.get('car:primer', () => new THREE.MeshStandardMaterial({ color: 0x8d949c, metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide }));
    for (let i = 0; i < 3; i++) {
      const d = new THREE.Mesh(shapeGeo(D_FULL), primer);
      d.rotation.x = Math.PI / 2 - 0.08;
      d.position.set(x, 1.3, z + 0.1 + i * 0.12);
      S.add(d);
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 4, 10), iron);
      hook.position.set(x, 1.98 - 0.04, z + 0.1 + i * 0.12);
      S.add(hook);
    }
    c.kit.collider.addBox(x, z, 0.85, 0.4);
  }

  const tags = tagSheet(
    T.stages.map((s, i) => ({ text: `${i + 1} ${s.t}`, pos: [stageX[i]!, i === 3 ? 0.62 : 0.32, -10.95] as [number, number, number], color: CAR_COLOR, pitch: 0.5 })),
    0.1
  );
  c.kit.root.add(tags);

  light(c, [PX + 1.2, 6.4, PZ + 3.6], [PX, 1.3, PZ], { intensity: 330, angle: 0.4, lens: 'cool', color: 0xf0f4ff, cone: 0.06 });
  light(c, [-18.5, 6.4, -10.0], [-18.5, 1.1, -13], { intensity: 240, angle: 0.55, lens: 'warm' });
  light(c, [-9.4, 6.4, -10.5], [-9.4, 1.2, -13], { intensity: 160, angle: 0.35, lens: 'warm' });

  // ── 체험 ──
  let how = 1;
  let force = 1;
  let hits = 0;
  let anim = -1; // 램 움직임 시간(-1 = 쉼)
  let yLow = 0;
  let pending: (() => void) | null = null;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let meter: { set(k: number, text?: string): void } | null = null;
  let pressBtn: HTMLButtonElement | null = null;
  const reset = (): void => {
    depth = 0;
    strain = 0;
    torn = false;
    cracked = false;
    hits = 0;
    shapeSheet();
    meter?.set(0, '0%');
    card?.set(T.stages[3]!.t, T.stages[3]!.n);
    if (pressBtn) pressBtn.disabled = false;
  };
  const press = (): void => {
    if (anim >= 0 || torn || cracked || depth >= 0.999) return;
    const fx = [0.45, 1.0, 1.8][force]!;
    const per = how === 0 ? fx : fx / 3;
    const nd = Math.min(1, depth + per);
    yLow = BED + 0.012 + D_FULL * (1 - nd) + 0.004;
    anim = 0;
    pending = (): void => {
      hits++;
      strain = per;
      const before = depth;
      depth = Math.min(1, depth + per);
      const R = T.results;
      if (per >= 0.55 && force === 2) {
        torn = true;
        card?.set(R.torn.big, R.torn.n);
      } else if (per >= 0.55) {
        cracked = true;
        card?.set(R.crack.big, R.crack.n);
      } else if (depth >= 0.999 && before < 0.999) {
        card?.set(R.ok.big, R.ok.n);
      } else if (how === 1 && hits < 3) {
        card?.set(R.step.big.replace('{n}', String(hits)), R.step.n);
      } else {
        card?.set(R.shallow.big, R.shallow.n);
      }
      strain = per * (torn || cracked ? 1.4 : 0.6);
      shapeSheet();
      meter?.set(depth, `${Math.round(depth * 100)}%`);
      if (pressBtn) pressBtn.disabled = torn || cracked || depth >= 0.999 || (how === 0 && hits >= 1) || (how === 1 && hits >= 3);
    };
  };
  const exp: Experience = {
    enter(x: ExperienceCtx): void {
      x.panel.title(T.title, T.kicker);
      x.panel.text(T.intro);
      x.panel.text([T.howLabel], 'mk-exp-note');
      x.panel.choices(T.hows, (i) => {
        how = i;
        reset();
      }, how);
      x.panel.text([T.forceLabel], 'mk-exp-note');
      x.panel.choices(T.forces, (i) => {
        force = i;
        reset();
      }, force);
      pressBtn = x.panel.button(T.press, press, true);
      x.panel.button(T.reset, reset);
      meter = x.panel.meter(T.depthLabel);
      card = x.panel.card();
      reset();
      x.panel.text([T.principle]);
      x.panel.text([T.know], 'mk-exp-note');
      x.focus({ pos: [PX + 1.0, 2.55, PZ + 3.3], target: [PX, 1.25, PZ] });
      x.setOrbitLimits(2, 8);
    },
    update(): void {},
    exit(): void {
      card = null;
      meter = null;
      pressBtn = null;
      if (anim >= 0) {
        pending?.();
        pending = null;
        anim = -1;
      }
      ram.position.y = ramHome;
      placeRod();
    }
  };
  c.kit.station({
    id: 'design-to-body',
    title: T.title,
    pos: [PX, -10.4],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.6,
    bubbleY: 2.2,
    verb: T.verb,
    experience: exp
  });

  return {
    update(dt: number): void {
      if (anim < 0) return;
      anim += dt;
      // 내려가기 0.9초 → 머물기 0.25초 → 올라가기 0.8초
      let y: number;
      if (anim < 0.9) y = ramHome + (yLow - ramHome) * smooth(0, 0.9, anim);
      else if (anim < 1.15) {
        y = yLow;
        if (pending) {
          pending();
          pending = null;
        }
      } else if (anim < 1.95) y = yLow + (ramHome - yLow) * smooth(1.15, 1.95, anim);
      else {
        y = ramHome;
        anim = -1;
      }
      ram.position.y = y;
      placeRod();
    }
  };
}
