// telegraph-cable-atlantic 대서양을 잇다 — 대서양 바닥 지도(글자 없는 윤곽) 위에서 시간 막대(1850 → 1869)를 끌어 사건을 보고,
// 배가 케이블을 풀며 가는 모습(1857 실패 · 1858 이음 · 1865 실패 · 1866 오래 쓰인 첫 케이블)을 놓아 보고, 전보 한 통 값(한 낱말 10달러, 적어도 열 낱말 값)을 셈한다.
// 기둥 발명품(해저 케이블)의 「누가·언제 · 어디에 처음 썼나 · 그래서」를 맡는다. 바다 폭은 크게 줄여 그렸다(C.atlantic.seaNote). 배 크기·위치는 단순화한 그림이다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, C_COLOR, TagBag, deskPlinth, addStation, Exp, light, wire, Board, ease, clamp01, lerp } from '../common';
import { C } from '../data';
import { sixCard } from '../../../../shared/sixCard';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { noteEl, note3d } from '../../../../shared/note';
import { emissive } from '../../../../../musk/kit/mats';
import { CT } from './text';
import { seaMats } from './util';

const A = C.atlantic;
const TX = 19.4;
const TZ = -7.4;
const TOP = 0.85;
const MW = 3.4; // 지도 너비 m
const MH = 2.125;
const PXM = 470; // 1 m 당 캔버스 px
const CW = 1600;
const CH = 1000;

const mx = (px: number): number => (px - CW / 2) / PXM;
const mz = (py: number): number => (py - CH / 2) / PXM;

// 지도 위 점(캔버스 px): 아일랜드 쪽 · 뉴펀들랜드 쪽
const P_IRE: [number, number] = [1138, 412];
const P_NFL: [number, number] = [498, 354];
const P_CTL: [number, number] = [800, 262];
const P_DOV0: [number, number] = [1338, 480];
const P_DOV1: [number, number] = [1396, 464];

type Pt = [number, number][];
const LAND_NA: Pt = [[0, 0], [570, 0], [545, 90], [500, 190], [440, 250], [390, 300], [345, 340], [352, 392], [330, 452], [295, 530], [250, 640], [190, 760], [150, 880], [128, 1000], [0, 1000]];
const LAND_NFL: Pt = [[402, 332], [455, 300], [520, 322], [524, 372], [486, 412], [436, 424], [394, 392]];
const LAND_IRE: Pt = [[1118, 372], [1168, 340], [1220, 352], [1236, 402], [1214, 446], [1160, 458], [1120, 438], [1104, 404]];
const LAND_GB: Pt = [[1286, 232], [1342, 248], [1356, 318], [1334, 372], [1360, 424], [1352, 474], [1296, 500], [1250, 492], [1268, 436], [1286, 388], [1262, 330], [1276, 280]];
const LAND_EU: Pt = [[1392, 462], [1450, 440], [1600, 410], [1600, 1000], [1320, 1000], [1336, 880], [1296, 790], [1340, 700], [1328, 610], [1360, 540]];

interface Fx {
  year: number;
}

/** 대서양 길(곡선): 아일랜드 → 뉴펀들랜드 */
function routePoint(u: number): [number, number] {
  const a = P_IRE;
  const b = P_CTL;
  const d = P_NFL;
  const t = u;
  return [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * b[0] + t * t * d[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * b[1] + t * t * d[1]];
}

export function buildAtlantic(c: Ctx): { stations: number; update(dt: number, t: number): void } {
  const k = c.kit;
  const M = c.M;
  const SM = seaMats(c);
  const bright = c.bright;

  deskPlinth(c, TX, TZ, 1.78, 1.18, TOP, 0, true);
  light(c, [TX - 0.8, 4.8, TZ + 2.6], [TX, 0.9, TZ], { intensity: 215, angle: 0.55, lens: 'warm', color: 0xfff0d8 });

  const root = new THREE.Group();
  root.name = 'telegraph:cableAtlantic';
  root.position.set(TX, TOP, TZ);
  k.root.add(root);

  // ─────────── 지도 ───────────
  let year = 1850;
  let layBusy = false;
  const poly = (g: CanvasRenderingContext2D, pts: Pt, fill: string, stroke: string): void => {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = stroke;
    g.lineWidth = 5;
    g.lineJoin = 'round';
    g.stroke();
  };
  const routeLine = (g: CanvasRenderingContext2D, u0: number, u1: number, off = 0): void => {
    g.beginPath();
    for (let i = 0; i <= 48; i++) {
      const u = lerp(u0, u1, i / 48);
      const p = routePoint(u);
      if (i) g.lineTo(p[0], p[1] + off);
      else g.moveTo(p[0], p[1] + off);
    }
    g.stroke();
  };
  const cross = (g: CanvasRenderingContext2D, x: number, y: number, col: string): void => {
    g.strokeStyle = col;
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(x - 22, y - 22);
    g.lineTo(x + 22, y + 22);
    g.moveTo(x + 22, y - 22);
    g.lineTo(x - 22, y + 22);
    g.stroke();
  };
  const RED = bright ? '#c0322a' : '#ff6b5e';
  const AMB = bright ? '#b8731b' : '#ffb341';
  const GRN = bright ? '#1f8a4c' : '#5fe19a';
  const GRY = bright ? 'rgba(40,50,60,0.55)' : 'rgba(210,225,235,0.5)';

  function drawMap(g: CanvasRenderingContext2D, w: number, h: number): void {
    void w;
    void h;
    const sea0 = bright ? '#3f86a8' : '#0d2d42';
    const sea1 = bright ? '#2a6a8a' : '#071a28';
    const grd = g.createLinearGradient(0, 0, CW, CH);
    grd.addColorStop(0, sea0);
    grd.addColorStop(1, sea1);
    g.fillStyle = grd;
    g.fillRect(0, 0, CW, CH);
    // 바다 깊이를 나타내는 겹무늬(윤곽선)
    g.strokeStyle = bright ? 'rgba(255,255,255,0.14)' : 'rgba(120,200,235,0.1)';
    g.lineWidth = 3;
    for (let i = 1; i <= 7; i++) {
      g.beginPath();
      for (let x = 0; x <= CW; x += 40) {
        const y = 140 * i + Math.sin(x / 190 + i * 1.3) * 34 + Math.sin(x / 83 + i) * 10;
        if (x) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
    }
    // 육지
    const landF = bright ? '#d4bf93' : '#6e5f40';
    const landS = bright ? '#8a7448' : '#a89868';
    const shelf = bright ? 'rgba(210,235,245,0.25)' : 'rgba(120,200,235,0.14)';
    for (const l of [LAND_NA, LAND_NFL, LAND_IRE, LAND_GB, LAND_EU]) {
      g.save();
      g.lineWidth = 26;
      g.strokeStyle = shelf;
      g.beginPath();
      l.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.closePath();
      g.stroke();
      g.restore();
    }
    poly(g, LAND_NA, landF, landS);
    poly(g, LAND_NFL, landF, landS);
    poly(g, LAND_IRE, landF, landS);
    poly(g, LAND_GB, landF, landS);
    poly(g, LAND_EU, landF, landS);
    // 사건 선(해마다 다르게)
    g.lineCap = 'round';
    if (!layBusy) {
      if (year === 1850) {
        g.strokeStyle = RED;
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(P_DOV0[0], P_DOV0[1]);
        g.lineTo(P_DOV1[0], P_DOV1[1]);
        g.stroke();
        cross(g, (P_DOV0[0] + P_DOV1[0]) / 2, (P_DOV0[1] + P_DOV1[1]) / 2 - 26, RED);
      } else if (year >= 1851) {
        g.strokeStyle = GRN;
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(P_DOV0[0], P_DOV0[1]);
        g.lineTo(P_DOV1[0], P_DOV1[1]);
        g.stroke();
      }
      if (year === 1857) {
        g.strokeStyle = RED;
        g.lineWidth = 10;
        routeLine(g, 0, 0.36);
        const p = routePoint(0.36);
        cross(g, p[0], p[1], RED);
      }
      if (year === 1858) {
        g.strokeStyle = AMB;
        g.lineWidth = 11;
        routeLine(g, 0, 1);
        const p = routePoint(0.5);
        g.fillStyle = RED;
        g.fillRect(p[0] - 22, p[1] - 38, 16, 54);
        g.fillRect(p[0] + 6, p[1] - 38, 16, 54);
      }
      if (year >= 1859 && year <= 1864) {
        g.setLineDash([4, 22]);
        g.strokeStyle = GRY;
        g.lineWidth = 11;
        routeLine(g, 0, 1);
        g.setLineDash([]);
      }
      if (year === 1865) {
        g.setLineDash([4, 22]);
        g.strokeStyle = GRY;
        g.lineWidth = 11;
        routeLine(g, 0, 1);
        g.setLineDash([]);
        g.strokeStyle = RED;
        g.lineWidth = 11;
        routeLine(g, 0, 0.62, 30);
        const p = routePoint(0.62);
        cross(g, p[0], p[1] + 30, RED);
      }
      if (year >= 1866) {
        g.setLineDash([4, 22]);
        g.strokeStyle = GRY;
        g.lineWidth = 10;
        routeLine(g, 0, 1, -34);
        g.setLineDash([]);
        g.strokeStyle = GRN;
        g.lineWidth = 13;
        routeLine(g, 0, 1);
        if (year >= 1867) {
          g.lineWidth = 11;
          routeLine(g, 0, 1, 30);
        }
      }
    }
    // 이음 자리 점
    g.fillStyle = bright ? '#1c2a33' : '#ffffff';
    for (const p of [P_IRE, P_NFL]) {
      g.beginPath();
      g.arc(p[0], p[1], 12, 0, Math.PI * 2);
      g.fill();
    }
  }
  const map = new Board(CW, CH, MW, MH, (g, w, h) => drawMap(g, w, h), 0.95);
  map.mesh.rotation.x = -Math.PI / 2;
  map.mesh.position.set(0, 0.012, 0);
  root.add(map.mesh);

  // 글자 이름표(지도 위에 눕힌 글)
  const tags = new TagBag(0.075);
  const wp = (p: [number, number], dy = 0): [number, number, number] => [TX + mx(p[0]), TOP + 0.03, TZ + mz(p[1]) + dy];
  tags.add(A.labels.ireland, wp(P_IRE, 0.17), { pitch: Math.PI / 2, color: C_COLOR });
  tags.add(A.labels.newfoundland, wp(P_NFL, 0.2), { pitch: Math.PI / 2, color: C_COLOR });
  tags.add(A.labels.heart, wp(P_NFL, 0.34), { pitch: Math.PI / 2, color: C_COLOR });
  tags.flush(k.root, 'telegraph:atlanticTags');
  const seaTag = note3d(A.seaNote, bright, 0.08);
  seaTag.position.set(-0.9, 0.18, 1.05);
  seaTag.rotation.x = -0.6;
  root.add(seaTag);
  // 지도의 육지는 사실 윤곽만(위치·크기는 단순하게 그린 것)
  const simpleTag = note3d('simple', bright, 0.07);
  simpleTag.position.set(0.5, 0.16, 1.02);
  simpleTag.rotation.x = -0.6;
  root.add(simpleTag);

  // ─────────── 케이블 놓는 배(지도 위) + 풀려 나가는 케이블 ───────────
  const wX = (u: number): number => mx(routePoint(u)[0]);
  const wZ = (u: number): number => mz(routePoint(u)[1]);
  const mkTube = (u0: number, u1: number): THREE.Mesh => {
    const pts: THREE.Vector3[] = [];
    const n = 36;
    for (let i = 0; i <= n; i++) {
      const u = lerp(u0, u1, i / n);
      pts.push(new THREE.Vector3(wX(u), 0.03, wZ(u)));
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.014, 6, false);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffb341 }));
    m.frustumCulled = false;
    m.visible = false;
    root.add(m);
    return m;
  };
  const tubeE = mkTube(0, 1); // 아일랜드 → 뉴펀들랜드(전체)
  const tubeA = mkTube(0.5, 0); // 가운데 → 아일랜드(1858)
  const tubeB = mkTube(0.5, 1); // 가운데 → 뉴펀들랜드(1858)
  const setDraw = (m: THREE.Mesh, f: number): void => {
    const idx = m.geometry.index!.count;
    const per = 6 * 6;
    m.geometry.setDrawRange(0, Math.floor((idx / per) * clamp01(f)) * per);
  };
  const shipGeo = (len: number, wd: number, h: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.moveTo(-len / 2, 0);
    s.bezierCurveTo(-len * 0.3, wd / 2, len * 0.35, wd / 2, len / 2, wd * 0.42);
    s.lineTo(len / 2, -wd * 0.42);
    s.bezierCurveTo(len * 0.35, -wd / 2, -len * 0.3, -wd / 2, -len / 2, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 14 });
    g.rotateX(-Math.PI / 2);
    return g;
  };
  const markGeo = shipGeo(0.2, 0.07, 0.05);
  const mkMark = (): THREE.Mesh => {
    const m = new THREE.Mesh(markGeo, SM.hullDark);
    m.visible = false;
    root.add(m);
    return m;
  };
  const markA = mkMark();
  const markB = mkMark();
  const crossM = new THREE.Mesh(
    mergeGeometries(
      [new THREE.BoxGeometry(0.1, 0.012, 0.022), new THREE.BoxGeometry(0.1, 0.012, 0.022)].map((g, i) => {
        g.rotateY(i ? -Math.PI / 4 : Math.PI / 4);
        return g;
      }),
      false
    )!,
    emissive(0xff4a3a, 3)
  );
  crossM.visible = false;
  root.add(crossM);

  // ─────────── 큰 배 모형(분해 보기) ───────────
  const ship = new THREE.Group();
  ship.position.set(-0.25, 0.012, 0.68);
  ship.scale.setScalar(1.0);
  root.add(ship);
  const LEN = 1.25;
  const hullShape = (inset: number): THREE.Shape => {
    const L = LEN - inset * 2;
    const Wd = 0.28 - inset * 2;
    const s = new THREE.Shape();
    s.moveTo(-L / 2, 0);
    s.bezierCurveTo(-L * 0.3, Wd / 2, L * 0.35, Wd / 2, L / 2, Wd * 0.42);
    s.lineTo(L / 2, -Wd * 0.42);
    s.bezierCurveTo(L * 0.35, -Wd / 2, -L * 0.3, -Wd / 2, -L / 2, 0);
    return s;
  };
  const hullO = hullShape(0);
  const hullI = hullShape(0.022);
  const hole = new THREE.Path(hullI.getPoints(24).reverse());
  hullO.holes.push(hole);
  const hg1 = new THREE.ExtrudeGeometry(hullO, { depth: 0.1, bevelEnabled: false, curveSegments: 20 });
  hg1.rotateX(-Math.PI / 2);
  const hg2 = new THREE.ExtrudeGeometry(hullShape(0.002), { depth: 0.012, bevelEnabled: false, curveSegments: 20 });
  hg2.rotateX(-Math.PI / 2);
  const hull = new THREE.Mesh(mergeGeometries([hg1.toNonIndexed(), hg2.toNonIndexed()], false)!, SM.hullDark);
  hull.name = 'ship:hull';
  // 코일(케이블 뭉치): 가운데 구멍 뚫린 통 세 개
  const coilParts: THREE.BufferGeometry[] = [];
  for (const x of [-0.28, 0.05, 0.38]) {
    const t = new THREE.CylinderGeometry(0.095, 0.095, 0.07, 22, 1, false);
    const hole2 = new THREE.CylinderGeometry(0.03, 0.03, 0.072, 12, 1, false);
    void hole2;
    t.translate(x, 0.05, 0);
    coilParts.push(t.toNonIndexed());
  }
  const coils = new THREE.Mesh(mergeGeometries(coilParts, false)!, SM.cableBlack);
  coils.name = 'ship:coils';
  // 갑판 묶음(덮개·굴뚝·돛대·바퀴 덮개)
  const deck = new THREE.Group();
  deck.name = 'ship:deck';
  const dg = new THREE.ExtrudeGeometry(hullShape(0.004), { depth: 0.014, bevelEnabled: false, curveSegments: 20 });
  dg.rotateX(-Math.PI / 2);
  dg.translate(0, 0.1, 0);
  const deckPlate = new THREE.Mesh(dg, SM.hullRed);
  const funnelParts: THREE.BufferGeometry[] = [];
  for (const x of [-0.3, -0.15, 0.15, 0.3]) {
    const f = new THREE.CylinderGeometry(0.03, 0.033, 0.17, 12);
    f.translate(x, 0.2, 0);
    funnelParts.push(f.toNonIndexed());
  }
  const funnels = new THREE.Mesh(mergeGeometries(funnelParts, false)!, SM.chimney);
  const mastParts: THREE.BufferGeometry[] = [];
  for (const x of [-0.5, -0.38, 0.0, 0.42, 0.52]) {
    const m = new THREE.CylinderGeometry(0.006, 0.008, 0.36, 6);
    m.translate(x, 0.29, 0);
    mastParts.push(m.toNonIndexed());
  }
  const masts = new THREE.Mesh(mergeGeometries(mastParts, false)!, M.woodDark);
  const wheelParts: THREE.BufferGeometry[] = [];
  for (const sz of [-1, 1]) {
    const wgeo = new THREE.CylinderGeometry(0.1, 0.1, 0.03, 18);
    wgeo.rotateX(Math.PI / 2);
    wgeo.translate(0, 0.1, sz * 0.15);
    wheelParts.push(wgeo.toNonIndexed());
  }
  const wheels = new THREE.Mesh(mergeGeometries(wheelParts, false)!, M.iron);
  deck.add(deckPlate, funnels, masts, wheels);
  ship.add(hull, coils, deck);
  root.updateMatrixWorld(true); // 분해 보기 이름표 자리를 바르게 잡도록 부모 행렬을 먼저 맞춘다
  const sx = new Explode(
    [
      { obj: hull, label: A.labels.ship, labelOffset: [-0.35, 0.16, 0.2] },
      { obj: coils, dir: [0, 1, 0], dist: 0.2, label: A.labels.cable, labelOffset: [0.05, 0.12, 0] },
      { obj: deck, dir: [0, 1, 0], dist: 0.5 }
    ],
    { bright, color: C_COLOR, labelH: 0.085 }
  );
  ship.add(sx.labels);
  // 뱃고물에서 풀려 나가는 케이블(바다 위로)
  const outCable = wire([0.6, 0.06, 0], [1.15, 0.0, 0.08], 0.012, SM.cableBlack, 0.03);
  ship.add(outCable);
  ship.userData.len = LEN;

  // ─────────── 전보 한 통(값 셈하기) 종이 ───────────
  let words = 6;
  let code = false;
  let knows = true;
  const wordsShown = (): number => (code ? Math.max(1, Math.round(words / 4)) : words);
  const feeOf = (n: number): number => Math.max(A.exp.minWords, n) * A.exp.perWord;
  const form = new Board(512, 340, 0.9, 0.6, (g, w, h) => {
    g.fillStyle = bright ? '#f6eed8' : '#efe3c2';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = bright ? '#8a6a28' : '#a07d34';
    g.lineWidth = 6;
    g.strokeRect(6, 6, w - 12, h - 12);
    const n = Math.max(1, wordsShown());
    // 낱말 한 칸 = 작은 막대(글자는 없다)
    const cols = 6;
    for (let i = 0; i < Math.min(60, n); i++) {
      const r = Math.floor(i / cols);
      const cx = 36 + (i % cols) * 78;
      const cy = 60 + r * 46;
      g.fillStyle = code ? (bright ? '#1f6f9a' : '#2c85b3') : bright ? '#4a3c22' : '#5a4a2a';
      g.fillRect(cx, cy, 62 - (i % 3) * 10, 18);
    }
  });
  form.mesh.rotation.x = -Math.PI / 2;
  form.mesh.rotation.z = 0.12;
  form.mesh.position.set(0.95, 0.014, 0.62);
  form.mesh.visible = false;
  root.add(form.mesh);
  const expTag = note3d('exp', bright, 0.07);
  expTag.position.set(0.95, 0.2, 0.98);
  expTag.rotation.x = -0.6;
  expTag.visible = false;
  root.add(expTag);


  // ─────────── 체험 ───────────
  let mode = 0; // 0 시간 막대, 1 배 단면, 2 전보 값
  let level = 0;
  let layT = -1; // 놓는 중 진행(0~1), −1 이면 쉬는 중
  let layYear = 0;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let feeCard: { set(big: string, title: string, note?: string): void } | null = null;
  let feeMsg: HTMLElement | null = null;
  let layBtn: HTMLButtonElement | null = null;
  let demoT = -1;
  let demoStage = 0;

  const showYear = (y: number): void => {
    year = y;
    const ev = A.events.find((e) => e.year === y);
    card?.set(String(y), ev ? ev.text : CT.noEvent, ev ? '' : '');
    map.redraw();
  };
  const setMsg = (t: string, ok?: boolean): void => {
    if (!feeMsg) return;
    feeMsg.textContent = t;
    if (t) feeMsg.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    feeMsg.style.color = ok === undefined ? '' : ok ? '#7fe3a8' : '#ff9a8c';
  };
  const showFee = (): void => {
    const n = wordsShown();
    const fee = feeOf(n);
    feeCard?.set(A.exp.feeUnit.replace('{n}', String(fee)), `${A.exp.words} ${n} · ${A.exp.fee}`, A.exp.wage);
    form.redraw();
  };
  const sendFee = (): void => {
    const n = wordsShown();
    const fee = feeOf(n);
    showFee();
    if (code && !knows) setMsg(A.exp.failCode, false);
    else if (n < A.exp.minWords) setMsg(A.exp.failMin, false);
    else if (code && feeOf(words) > fee) setMsg(`${A.exp.success}.`, true);
    else setMsg(`${A.exp.feeUnit.replace('{n}', String(fee))}`);
    if (level === 1 && code && knows && feeOf(words) > fee) setMsg(`${A.exp.success}. ${A.exp.failMin}`, true);
  };
  const startLay = (): void => {
    if (![1857, 1858, 1865, 1866].includes(year)) {
      card?.set(String(year), CT.noEvent);
      return;
    }
    layBusy = true;
    layYear = year;
    layT = 0;
    map.redraw();
    const col = year === 1858 ? 0xffb341 : year === 1866 ? 0x4fe08c : 0xff5a4a;
    for (const t of [tubeE, tubeA, tubeB]) (t.material as THREE.MeshBasicMaterial).color.setHex(col);
    if (layBtn) layBtn.textContent = CT.layBusy;
  };
  const endLay = (): void => {
    layT = -1;
    layBusy = false;
    for (const m of [tubeE, tubeA, tubeB, markA, markB, crossM]) m.visible = false;
    if (layBtn) layBtn.textContent = CT.lay;
    map.redraw();
  };

  const exp = new Exp({
    title: A.title,
    line: A.line,
    desc: [...A.desc],
    note: A.seaNote,
    view: { pos: [TX + 0.2, 3.5, TZ + 2.7], target: [TX, TOP, TZ + 0.05] },
    orbit: [2.0, 7],
    build(x, p) {
      void x;
      mode = 0;
      level = 0;
      words = 6;
      code = false;
      knows = true;
      year = 1850;
      simpleTag.visible = true;
      seaTag.visible = true;
      ship.visible = false;
      const seg = p.choices(CT.atlMode, (i) => setMode(i), 0);
      const grp = (fn: () => void): HTMLElement => {
        const b = p.body.children.length;
        fn();
        const els = Array.from(p.body.children).slice(b);
        const d = document.createElement('div');
        d.append(...els);
        p.body.appendChild(d);
        return d;
      };
      let slider: { set(v: number): void } | null = null;
      const g0 = grp(() => {
        p.text(A.exp.how.split('. ')[0]! + '.');
        slider = p.slider({
          label: A.exp.timeline,
          min: 1850,
          max: 1869,
          step: 1,
          value: year,
          format: (v) => String(v),
          ends: ['1850', '1869'],
          onInput: (v) => {
            if (layT >= 0) endLay();
            showYear(v);
          }
        });
        card = p.card();
        layBtn = p.button(CT.lay, () => {
          if (layT < 0) startLay();
        }, true);
        p.button(CT.demo, () => {
          demoT = 0;
          demoStage = 0;
          if (layT >= 0) endLay();
        });
      });
      const g1 = grp(() => {
        explodeSlider(p, sx);
      });
      const g2 = grp(() => {
        p.choices(CT.level, (i) => {
          level = i;
          words = level === 0 ? 6 : 18;
          code = false;
          wslider?.set(words);
          codeBtn.classList.remove('mk-btn-primary');
          setMsg('');
          showFee();
        }, 0);
        const wslider = p.slider({
          label: A.exp.words,
          min: 1,
          max: 30,
          step: 1,
          value: words,
          onInput: (v) => {
            words = v;
            showFee();
            setMsg('');
          }
        });
        const codeBtn = p.button(A.exp.codeBtn, () => {
          code = !code;
          codeBtn.classList.toggle('mk-btn-primary', code);
          showFee();
          setMsg('');
        });
        p.choices(CT.recvKnows, (i) => {
          knows = i === 0;
        }, 0);
        p.button(C.signal.exp.send, () => sendFee(), true);
        p.button(CT.demo, () => {
          demoT = 0;
          demoStage = 10;
        });
        feeCard = p.card();
        const d = document.createElement('div');
        d.className = 'mk-exp-text';
        feeMsg = document.createElement('p');
        d.appendChild(feeMsg);
        p.body.appendChild(d);
        p.body.appendChild(noteEl('exp'));
        p.text(A.exp.codeNote);
        showFee();
      });
      const groups = [g0, g1, g2];
      const setMode = (i: number): void => {
        mode = i;
        groups.forEach((g, j) => (g.hidden = j !== i));
        seg.set(i);
        form.mesh.visible = i === 2;
        ship.visible = i === 1;
        expTag.visible = i === 2;
        if (i !== 2) {
          // 지도 모드
        }
        if (i === 1) sx.set(sx.value);
      };
      setMode(0);
      showYear(year);
      sixCard(p.body, { ...A.six, next: A.more.replace('더 보기: ', '') }, {
        mode: 'tabs',
        color: C_COLOR,
        start: 'who',
        onShow: (kk) => {
          void slider;
          if (kk === 'who') showYear(1851);
          if (kk === 'first') showYear(1858);
          if (kk === 'after') showYear(1866);
          if (kk === 'build') setMode(1);
          if (mode === 0) slider?.set(year);
        }
      });
    },
    update(dt, t) {
      void t;
      tick(dt);
    },
    exit() {
      endLay();
      mode = 0;
      year = 1850;
      words = 6;
      code = false;
      knows = true;
      level = 0;
      demoT = -1;
      layBtn = null;
      card = null;
      feeCard = null;
      feeMsg = null;
      sx.set(0, true);
      form.mesh.visible = false;
      ship.visible = true;
      expTag.visible = false;
      simpleTag.visible = false;
      seaTag.visible = false;
      map.redraw();
    }
  });
  addStation(c, { id: A.id, title: A.title, pos: [TX, TZ + 1.9], exp, reach: 3.8, bubbleY: 2.0 });
  simpleTag.visible = false;
  seaTag.visible = true;

  // 놓는 배가 지나가는 모양
  const shipAt = (m: THREE.Mesh, u: number, face: number): void => {
    const pt = routePoint(u);
    const q = routePoint(Math.min(1, u + 0.01));
    const dx = q[0] - pt[0];
    const dy = q[1] - pt[1];
    m.position.set(mx(pt[0]), 0.016, mz(pt[1]));
    m.rotation.y = Math.atan2(-dy, dx) + (face < 0 ? Math.PI : 0) + Math.PI;
  };

  const tick = (dt: number): void => {
    sx.update(dt);
    if (demoT >= 0) {
      demoT += dt;
      if (demoStage < 4) {
        // 시간 막대를 1850 → 1866 으로 저절로 밀기
        const target = [1850, 1851, 1857, 1858, 1865, 1866][Math.min(5, Math.floor(demoT / 2.2))]!;
        if (target !== year && layT < 0) {
          showYear(target);
        }
        if (demoT > 2.2 * 6) demoT = -1;
      } else if (demoStage >= 10) {
        if (demoT < 0.1 && demoStage === 10) {
          words = 18;
          code = false;
          showFee();
          sendFee();
          demoStage = 11;
        } else if (demoT > 2.6 && demoStage === 11) {
          code = true;
          showFee();
          sendFee();
          demoStage = 12;
        } else if (demoT > 5.2) {
          demoT = -1;
        }
      }
    }
    if (layT >= 0) {
      layT += dt / 9;
      const f = clamp01(layT);
      const y = layYear;
      markA.visible = true;
      crossM.visible = false;
      if (y === 1858) {
        tubeA.visible = tubeB.visible = true;
        tubeE.visible = false;
        setDraw(tubeA, f);
        setDraw(tubeB, f);
        markB.visible = true;
        shipAt(markA, 0.5 - 0.5 * f, -1);
        shipAt(markB, 0.5 + 0.5 * f, 1);
      } else {
        tubeE.visible = true;
        tubeA.visible = tubeB.visible = false;
        markB.visible = false;
        const lim = y === 1857 ? 0.36 : y === 1865 ? 0.62 : 1;
        const g = Math.min(f * 1.0, 1) * lim;
        setDraw(tubeE, g);
        shipAt(markA, g, 1);
        if (f >= 1 && lim < 1) {
          crossM.visible = true;
          const pt = routePoint(lim);
          crossM.position.set(mx(pt[0]), 0.04, mz(pt[1]));
        }
      }
      if (layT >= 1.25) endLay();
    }
  };
  void ease;

  return {
    stations: 1,
    update() {
      /* 걸을 때는 가만히 */
    }
  };
}

export type { Fx };
