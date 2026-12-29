// 통신기술 박물관 로비(docs/tech-museum-prd.md 3-0, docs/tech-text/comm/lobby.md): 둥근 홀, 가운데 「다이얼 무대 위 나선 연표」 조형물
// (나선 위 미니어처 열: 봉수대 → 금속 활자 → 완목 신호탑 → 전신기 → 전화기 → 라디오 → 텔레비전 → 컴퓨터 → 통신 위성 → 스마트폰),
// 둘레 문 7개(관 주제색) + 문 옆 미니어처·문패 옆 작은 판, 북쪽 벽 「같은 소식이 가는 데 걸린 시간」 견줌 벽, 박물관 안내 벽판, 문 안내 벽판,
// 출구, 안내 로봇, 조작법 안내판. 인물상·초상·로고 없음. 주제색: 황동색 + 전신 종이 띠의 크림색.
// 체험: 나선 앞 「연표 / 발명가 / 사진 출처」 세 탭 창(공용 부품 src/tech/shared/lobbyTabs.ts), 견줌 벽 창, 안내 로봇(관을 고르면 문까지 길).
//
// 벽 둘레는 36°씩 10칸: 0 = 출구(남쪽, +z), 1·2·3 = 문 1~3(서쪽), 4 = 박물관 안내 벽판과 문 안내 벽판(나란히), 5 = 견줌 벽(북쪽), 6·7·8·9 = 문 4~7(동쪽).
// 문 순서(시간 순서)대로 둘레를 한 바퀴 돈다. 그리기 호출을 줄이려고 가운데 조형물과 문 옆 미니어처는 재질 묶음(Pal)을 함께 쓰고 묶음마다 mergeStatic 한다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx, Hall } from '../../musk/types';
import type { HallKit } from '../../musk/kit/hallkit';
import type { Door, DoorSpec } from '../../musk/kit/room';
import type { Mini } from '../../musk/kit/minis';
import { mergeStatic } from '../../musk/kit/merge';
import { darkMetal, emissive } from '../../musk/kit/mats';
import { FONT, css, panelMesh, roundRect, wrapText } from '../../musk/kit/text';
import { FlowDots, Particles, lightCone, lightPool } from '../../musk/kit/fx';
import { LAYER_NO_REFLECT } from '../../musk/kit/env';
import { BRIGHT } from '../../musk/kit/theme';
import { sfx } from '../../musk/kit/audio';
import { mergeKitPanels } from './halls/mergePanels';
import { mergeLobbyDoors } from '../shared/lobbyMerge';
import { buildLobbyTabs, type LobbyTabsUI } from '../shared/lobbyTabs';
import { guideRobot } from '../shared/robot';
import { NOTE, noteEl } from '../shared/note';
import { COMM_CREAM, COMM_HALLS, COMM_LOBBY_COLOR } from './registry';
import { COMPARE, DOOR_FRAME, EVENTS, INVENTORS, SPIRAL, TABS_TEXT, TEXT } from './lobbyData';
import { COMM_PHOTOS } from './photos';
import { Pal, SPIRAL_MINIS, miniBongsu, miniComputer, miniNeuron, miniRadio, miniSatellite, miniTelegraph, miniTelephone } from './minis';

const R = 16;
const H = 7.5;
const EXIT_ANGLE = Math.PI / 2; // +z(남쪽) = 입구/출구
const SLOT = (Math.PI * 2) / 10;
/** 문 자리(출구에서 36°씩): 4 = 박물관 안내와 문 안내(나란히), 5 = 견줌 벽 */
const DOOR_SLOTS = [1, 2, 3, 6, 7, 8, 9];
/** 4번 칸에 벽판 두 장(폭 3.2 m)이 나란히 선다: 칸 가운데에서 1.8 m 씩 */
const BOARD_OFF = 0.1125;
const SIGN_ANGLE = EXIT_ANGLE + 4 * SLOT - BOARD_OFF;
const GUIDE_ANGLE = EXIT_ANGLE + 4 * SLOT + BOARD_OFF;
const WALL_ANGLE = EXIT_ANGLE + 5 * SLOT; // 북쪽

// ── 가운데 조형물 치수 ──
const STAGE_R = 3.7;
const BASE_H = 0.12;
const STAGE_T = 0.22;
const STAGE_TOP = BASE_H + STAGE_T;
const TURNS = 1.5;
const TH0 = EXIT_ANGLE + 0.55; // 출발점: 입구에서 볼 때 앞 왼쪽
const DECK_W = 1.0;
const FASCIA = 0.3;
const COL_R = 0.2;
const COL_TOP = 4.7;

const spiralTheta = (s: number): number => TH0 - s * TURNS * Math.PI * 2;
const spiralRad = (s: number): number => 2.85 - 0.95 * s;
const spiralTop = (s: number): number => STAGE_TOP + 0.03 + 3.5 * s;
function spiralPoint(s: number, dr = 0, dy = 0): THREE.Vector3 {
  const a = spiralTheta(s);
  const r = spiralRad(s) + dr;
  return new THREE.Vector3(Math.cos(a) * r, spiralTop(s) + dy, Math.sin(a) * r);
}

/** 미니어처 열의 나선 위 자리 */
const MINI_S = SPIRAL.map((_, k) => 0.05 + (k / (SPIRAL.length - 1)) * 0.9);
/** 미니어처 크기 비(나선 위 판이 좁아 위쪽은 조금 작게) */
const MINI_SIZE = [1, 0.92, 0.95, 0.95, 0.9, 0.82, 0.82, 0.8, 0.8, 0.62];

const hallColor = (id: string | null | undefined): number | undefined => COMM_HALLS.find((h) => h.id === id)?.color;
function doorAngle(i: number): number {
  return EXIT_ANGLE + DOOR_SLOTS[i]! * SLOT;
}
/** 연표 사건 i 의 나선 위 자리(0~1) */
function eventS(i: number): number {
  return EVENTS.length > 1 ? 0.03 + (i / (EVENTS.length - 1)) * 0.94 : 0.5;
}
/** 벽 판의 앞면이 방 가운데를 보는 회전 */
const faceIn = (a: number): number => Math.atan2(-Math.cos(a), -Math.sin(a));

// ───────── 다이얼 무대 ─────────

/** 무대 윗면: 크림색 바탕 + 황동 눈금 고리(다이얼·나침반 꼴, 글자 없음). 캔버스 위 = 북쪽 */
function stageTexture(bright: boolean): THREE.CanvasTexture {
  const S = 2048;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const C = S / 2;
  const rg = g.createRadialGradient(C, C, 0, C, C, C);
  rg.addColorStop(0, bright ? '#f6ecd2' : '#e9d9b0');
  rg.addColorStop(0.85, bright ? '#eadbb4' : '#cdb788');
  rg.addColorStop(1, bright ? '#cbb280' : '#9c8558');
  g.fillStyle = rg;
  g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(120,86,30,0.55)';
  // 동심 고리
  for (const k of [0.97, 0.9, 0.62, 0.35]) {
    g.lineWidth = k > 0.95 ? 10 : 4;
    g.beginPath();
    g.arc(C, C, C * k, 0, Math.PI * 2);
    g.stroke();
  }
  // 눈금(바깥 고리 사이): 긴 눈금 36개, 짧은 눈금 180개
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * Math.PI * 2;
    const long = i % 5 === 0;
    const r0 = C * (long ? 0.9 : 0.93);
    const r1 = C * 0.965;
    g.lineWidth = long ? 6 : 2.5;
    g.beginPath();
    g.moveTo(C + Math.cos(a) * r0, C + Math.sin(a) * r0);
    g.lineTo(C + Math.cos(a) * r1, C + Math.sin(a) * r1);
    g.stroke();
  }
  // 안쪽: 가는 방사선(전파가 퍼지는 느낌)
  g.strokeStyle = 'rgba(120,86,30,0.22)';
  g.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    g.beginPath();
    g.moveTo(C + Math.cos(a) * C * 0.36, C + Math.sin(a) * C * 0.36);
    g.lineTo(C + Math.cos(a) * C * 0.6, C + Math.sin(a) * C * 0.6);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ───────── 나선 길 ─────────

function arcTable(n: number): { u: number[]; total: number } {
  const u = [0];
  let total = 0;
  let prev = spiralPoint(0);
  for (let i = 1; i <= n; i++) {
    const p = spiralPoint(i / n);
    total += p.distanceTo(prev);
    u.push(total);
    prev = p;
  }
  return { u: u.map((x) => x / total), total };
}

/** 나선을 따라가는 띠 면. edge(s, t) = 그 s 에서 띠 가로 t(0~1) 자리의 [반지름 더하기, 높이]. uv = (길이 u, t) */
function sweepStrip(n: number, m: number, edge: (s: number, t: number) => [number, number], uTab: number[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const a = spiralTheta(s);
    for (let j = 0; j <= m; j++) {
      const t = j / m;
      const [dr, y] = edge(s, t);
      const r = spiralRad(s) + dr;
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      uv.push(uTab[i]!, t);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = i * (m + 1) + j;
      const b = a + m + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** 길 바깥 띠(짙은 고동색 바탕 + 황동 줄 + 미니어처 이름표 「이름 연도」). 가로는 길 길이에 맞춰 글자가 눌리지 않게 줄여 그린다 */
function fasciaTexture(total: number, uOf: (s: number) => number): THREE.CanvasTexture {
  const Wc = 8192;
  const Hc = 128;
  const c = document.createElement('canvas');
  c.width = Wc;
  c.height = Hc;
  const g = c.getContext('2d')!;
  const lg = g.createLinearGradient(0, 0, Wc, 0);
  lg.addColorStop(0, '#2a1d10');
  lg.addColorStop(1, '#1c1a16');
  g.fillStyle = lg;
  g.fillRect(0, 0, Wc, Hc);
  // 위 황동 줄(시간이 흐를수록 따뜻한 황동 → 유리빛 하늘색)
  const line = g.createLinearGradient(0, 0, Wc, 0);
  line.addColorStop(0, '#c9a24a');
  line.addColorStop(0.6, '#e2cf96');
  line.addColorStop(1, '#cfe6ff');
  g.fillStyle = line;
  g.fillRect(0, 6, Wc, 7);
  g.fillRect(0, Hc - 10, Wc, 3);
  const pxPerM = Wc / total;
  for (let x = 0; x < Wc; x += pxPerM) g.fillRect(x, 13, 2, 10);
  const sx = FASCIA / Hc / (total / Wc);
  SPIRAL.forEach((m, k) => {
    const cx = uOf(MINI_S[k]!) * Wc;
    g.save();
    g.translate(cx, Hc * 0.56);
    g.scale(sx, 1);
    g.font = `800 52px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#f3e6c4';
    g.fillText(`${k + 1}. ${m.name} ${m.year}`, 0, 4);
    g.restore();
    g.fillStyle = '#c9a24a';
    g.beginPath();
    g.ellipse(cx, 10, 10 * sx, 10, 0, 0, Math.PI * 2);
    g.fill();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 길 윗면: 크림색 전신 종이 띠(가장자리 황동 줄 + 가운데 이송 구멍 줄) */
function deckTexture(total: number): THREE.CanvasTexture {
  const Wc = 4096;
  const Hc = 64;
  const c = document.createElement('canvas');
  c.width = Wc;
  c.height = Hc;
  const g = c.getContext('2d')!;
  g.fillStyle = '#efe1bd';
  g.fillRect(0, 0, Wc, Hc);
  g.fillStyle = 'rgba(160,120,50,0.85)';
  g.fillRect(0, 2, Wc, 3);
  g.fillRect(0, Hc - 5, Wc, 3);
  const pxPerM = Wc / total;
  g.fillStyle = 'rgba(120,90,40,0.55)';
  for (let x = pxPerM / 8; x < Wc; x += pxPerM / 4) {
    g.beginPath();
    g.ellipse(x, Hc / 2, 2.2, 3.4, 0, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

interface Sculpture {
  object: THREE.Group;
  live: Mini[];
  tick(t: number): void;
}

/** 가운데 조형물: 받침 + 다이얼 무대 + 가운데 기둥 + 나선 길(윗면·바깥 띠·밑면) + 팔 + 미니어처 열 */
function buildSculpture(bright: boolean): Sculpture {
  const g = new THREE.Group();
  const P = new Pal();
  const baseM = bright ? new THREE.MeshStandardMaterial({ color: 0x3a2c1a, metalness: 0.5, roughness: 0.4 }) : darkMetal({ color: 0x1a140c, rough: 0.3 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(STAGE_R + 0.28, STAGE_R + 0.34, BASE_H, 96), baseM);
  base.position.y = BASE_H / 2;
  base.receiveShadow = true;
  g.add(base);
  const rimM = emissive(COMM_LOBBY_COLOR, bright ? 1.4 : 3);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(STAGE_R + 0.29, 0.016, 8, 160), rimM);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = BASE_H;
  g.add(rim);
  // 무대(위 = 다이얼 그림, 옆 = 황동)
  const brassM = new THREE.MeshStandardMaterial({ color: 0xc9a050, metalness: 1, roughness: 0.28 });
  const topM = new THREE.MeshStandardMaterial({ map: stageTexture(bright), roughness: 0.45, metalness: 0.15 });
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(STAGE_R, STAGE_R, STAGE_T, 128), [brassM, topM, brassM]);
  stage.position.y = BASE_H + STAGE_T / 2;
  stage.receiveShadow = true;
  g.add(stage);
  // 가운데 기둥(짙은 쇠) + 꼭대기·발 황동
  const colM = bright ? darkMetal({ color: 0x2b2620, rough: 0.3 }) : baseM; // 어두운 전시장에서는 거의 같은 짙은 쇠라 한 재질로 그린다(그리기 호출 줄이기)
  const colBot = STAGE_TOP + 0.04;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(COL_R, COL_R * 1.15, COL_TOP - colBot, 48), colM);
  col.position.y = (COL_TOP + colBot) / 2;
  col.castShadow = true;
  g.add(col);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(COL_R * 1.5, COL_R * 1.05, 0.14, 48), brassM);
  crown.position.y = COL_TOP + 0.07;
  g.add(crown);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(COL_R * 1.7, COL_R * 1.9, 0.08, 48), brassM);
  foot.position.y = STAGE_TOP + 0.04;
  g.add(foot);

  // 나선 길
  const N = 280;
  const tab = arcTable(N);
  const uOf = (s: number): number => {
    const f = s * N;
    const i = Math.min(N - 1, Math.floor(f));
    return tab.u[i]! + (tab.u[i + 1]! - tab.u[i]!) * (f - i);
  };
  const hw = DECK_W / 2;
  const deckBot = (s: number): number => Math.max(STAGE_TOP + 0.004, spiralTop(s) - 0.06);
  const fasBot = (s: number): number => Math.max(STAGE_TOP + 0.004, spiralTop(s) - FASCIA);
  const deckM = new THREE.MeshStandardMaterial({ map: deckTexture(tab.total), roughness: 0.55, metalness: 0.05 });
  const fasTex = fasciaTexture(tab.total, uOf);
  const fasM = new THREE.MeshStandardMaterial({ map: fasTex, emissive: 0xffffff, emissiveMap: fasTex, emissiveIntensity: bright ? 0.25 : 0.6, roughness: 0.4, metalness: 0.2 });
  const underM = bright ? new THREE.MeshStandardMaterial({ color: 0x4a3820, metalness: 0.6, roughness: 0.4 }) : darkMetal({ color: 0x1c160e, rough: 0.35 });
  underM.side = THREE.DoubleSide;
  const top = new THREE.Mesh(sweepStrip(N, 2, (s, t) => [hw - t * DECK_W, spiralTop(s)], tab.u), deckM);
  top.receiveShadow = true;
  g.add(top);
  g.add(new THREE.Mesh(sweepStrip(N, 1, (s, t) => [hw, fasBot(s) + t * (spiralTop(s) - fasBot(s))], tab.u), fasM));
  g.add(new THREE.Mesh(sweepStrip(N, 1, (s, t) => [-hw + t * (DECK_W - 0.03), deckBot(s)], tab.u), underM));
  g.add(new THREE.Mesh(sweepStrip(N, 1, (s, t) => [-hw, deckBot(s) + t * (spiralTop(s) - deckBot(s))], tab.u), underM));
  g.add(new THREE.Mesh(sweepStrip(N, 1, (s, t) => [hw - 0.03, fasBot(s) + t * (deckBot(s) - fasBot(s))], tab.u), underM));
  g.add(new THREE.Mesh(sweepStrip(N, 1, (s, t) => [hw - 0.03 + t * 0.03, fasBot(s)], tab.u), underM));
  const edgePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 120; i++) edgePts.push(spiralPoint(i / 120, hw - 0.012, 0.012));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edgePts), 400, 0.014, 6, false), emissive(COMM_LOBBY_COLOR, bright ? 1.2 : 3)));
  // 기둥에서 길 안쪽으로 뻗은 팔
  for (let s = 0.1; s <= 1.001; s += 1 / 16) {
    const a = spiralTheta(s);
    const r0 = COL_R * 0.9;
    const r1 = spiralRad(s) - hw + 0.02;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(r1 - r0, 0.07, 0.06), brassM);
    arm.position.set(Math.cos(a) * ((r0 + r1) / 2), deckBot(s) - 0.04, Math.sin(a) * ((r0 + r1) / 2));
    arm.rotation.y = -a;
    arm.castShadow = true;
    g.add(arm);
  }
  {
    const s = 1;
    const cap = new THREE.Mesh(new THREE.PlaneGeometry(DECK_W, spiralTop(s) - fasBot(s)), underM);
    cap.position.copy(spiralPoint(s, 0, -(spiralTop(s) - fasBot(s)) / 2));
    cap.rotation.y = -spiralTheta(s);
    g.add(cap);
  }

  // 미니어처 열: 길 위 작은 받침 위에, 앞(+x)이 길 바깥쪽을 보게
  const plinthM = bright ? new THREE.MeshStandardMaterial({ color: 0xece2cc, roughness: 0.5 }) : new THREE.MeshStandardMaterial({ color: 0x2a2116, metalness: 0.4, roughness: 0.4 });
  const live: Mini[] = [];
  const keep: THREE.Object3D[] = [];
  SPIRAL_MINIS.forEach((mk, k) => {
    const s = MINI_S[k]!;
    const a = spiralTheta(s);
    const p = spiralPoint(s);
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.12, 40), plinthM);
    pl.position.set(p.x, p.y + 0.01, p.z);
    pl.castShadow = pl.receiveShadow = true;
    g.add(pl);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.445, 0.009, 6, 48), brassM);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(p.x, p.y + 0.07, p.z);
    g.add(ring);
    const m = mk(COMM_LOBBY_COLOR, P);
    const box = new THREE.Box3().setFromObject(m.object);
    const span = Math.max(box.max.x - box.min.x, box.max.z - box.min.z, (box.max.y - box.min.y) * 0.8);
    m.object.scale.multiplyScalar((0.82 * MINI_SIZE[k]!) / span);
    m.object.position.set(p.x, p.y + 0.07, p.z);
    m.object.rotation.y = -a + 0.35;
    g.add(m.object);
    if (m.tick) live.push(m);
    m.object.traverse((o) => {
      if (o.name === 'mini:live') keep.push(o);
    });
  });
  mergeStatic(g, [stage, ...keep]);
  return {
    object: g,
    live,
    tick(t) {
      rimM.emissiveIntensity = (bright ? 1.4 : 3) * (0.9 + Math.sin(t * 0.9) * 0.1);
    }
  };
}

// ───────── 견줌 벽 ─────────

const LOG0 = Math.log10(0.01);
const LOG1 = Math.log10(864000);
const logK = (s: number): number => (Math.log10(s) - LOG0) / (LOG1 - LOG0);

/** 견줌 벽 그림(대서양 한 줄 다섯 칸 — 로그 눈금 막대 + 우리나라 줄). 2048 × 900 px */
function compareTexture(bright: boolean): THREE.CanvasTexture {
  const W = 2048;
  const Hc = 900;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = Hc;
  const g = c.getContext('2d')!;
  const ink = bright ? '#2a2112' : '#f6ecd4';
  const dim = bright ? '#5c4c30' : '#cdbf9c';
  const brass = '#b8902f';
  const bg = g.createLinearGradient(0, 0, W, Hc);
  bg.addColorStop(0, bright ? '#f7eed8' : '#1c160e');
  bg.addColorStop(1, bright ? '#ecdcb6' : '#120e09');
  g.fillStyle = bg;
  roundRect(g, 0, 0, W, Hc, 30);
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = brass;
  roundRect(g, 4, 4, W - 8, Hc - 8, 28);
  g.stroke();
  g.textBaseline = 'top';
  // 제목·머리 글
  g.fillStyle = brass;
  g.fillRect(60, 58, 12, 74);
  g.font = `900 70px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(COMPARE.title, 92, 56);
  g.font = `500 28px ${FONT}`;
  g.fillStyle = dim;
  let y = 150;
  for (const l of wrapText(g, COMPARE.head, 1400)) {
    g.fillText(l, 92, y);
    y += 38;
  }
  // 막대 칸
  const X0 = 92;
  const BW = 1240;
  const rowTop = 300;
  const rowH = 104;
  // 눈금 세로줄
  g.font = `700 24px ${FONT}`;
  for (const tk of COMPARE.ticks) {
    const x = X0 + logK(tk.s) * BW;
    g.fillStyle = bright ? 'rgba(90,70,30,0.22)' : 'rgba(240,220,170,0.16)';
    g.fillRect(x - 1, rowTop - 20, 2, rowH * 5 + 10);
    g.fillStyle = dim;
    g.textAlign = 'center';
    g.fillText(tk.label, x, rowTop + rowH * 5 + 4);
  }
  g.textAlign = 'left';
  // 「눈금이 고르지 않아요」 꼬리표
  const tag = NOTE.scale;
  g.font = `800 26px ${FONT}`;
  const tw = g.measureText(tag).width + 36;
  g.fillStyle = bright ? 'rgba(184,144,47,0.2)' : 'rgba(201,162,74,0.25)';
  roundRect(g, X0 + BW - tw, rowTop - 62, tw, 42, 21);
  g.fill();
  g.fillStyle = bright ? '#6a4c12' : '#f0d58a';
  g.fillText(tag, X0 + BW - tw + 18, rowTop - 54);
  // 1844 표지(칸 위)
  g.font = `800 24px ${FONT}`;
  g.fillStyle = brass;
  g.fillText('1844 · 전기로 글을 보내기 시작한 해', X0, rowTop - 54);
  COMPARE.cells.forEach((cell, i) => {
    const ry = rowTop + i * rowH;
    g.font = `800 28px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(`${i + 1}  ${cell.when}`, X0, ry);
    const k = logK(cell.seconds);
    const bw = Math.max(18, k * BW);
    const grad = g.createLinearGradient(X0, 0, X0 + BW, 0);
    grad.addColorStop(0, '#e9d9a8');
    grad.addColorStop(1, '#b8902f');
    g.fillStyle = grad;
    roundRect(g, X0, ry + 40, bw, 36, 10);
    g.fill();
    g.font = `900 30px ${FONT}`;
    g.fillStyle = ink;
    const sx = X0 + bw + 16;
    g.fillText(cell.short, sx, ry + 42);
    if (cell.note) {
      const nt = NOTE[cell.note];
      g.font = `700 22px ${FONT}`;
      const x2 = sx + g.measureText(cell.short).width * (30 / 22) + 18;
      const nw = g.measureText(nt).width + 24;
      g.fillStyle = bright ? 'rgba(184,144,47,0.2)' : 'rgba(201,162,74,0.25)';
      roundRect(g, x2, ry + 44, nw, 30, 15);
      g.fill();
      g.fillStyle = bright ? '#6a4c12' : '#f0d58a';
      g.fillText(nt, x2 + 12, ry + 49);
    }
  });
  // 오른쪽 날개: 우리나라 줄
  const WX = 1480;
  const WW = W - WX - 70;
  g.fillStyle = bright ? 'rgba(120,90,40,0.08)' : 'rgba(255,240,210,0.05)';
  roundRect(g, WX - 20, 140, WW + 40, Hc - 190, 24);
  g.fill();
  g.font = `900 40px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(COMPARE.koreaTitle, WX, 165);
  y = 230;
  for (const kc of COMPARE.korea) {
    g.font = `800 30px ${FONT}`;
    g.fillStyle = brass;
    g.fillText(kc.when, WX, y);
    y += 44;
    g.font = `500 25px ${FONT}`;
    g.fillStyle = ink;
    for (const l of wrapText(g, kc.text, WW)) {
      g.fillText(l, WX, y);
      y += 35;
    }
    y += 22;
  }
  g.font = `600 22px ${FONT}`;
  g.fillStyle = dim;
  for (const l of wrapText(g, COMPARE.koreaNote, WW)) {
    g.fillText(l, WX, y);
    y += 30;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function compareWall(bright: boolean, width: number): THREE.Group {
  const g = new THREE.Group();
  const h = (width * 900) / 2048;
  const tex = compareTexture(bright);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, h), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: bright ? 0.06 : 0.7, roughness: 0.7 }));
  face.position.z = 0.035;
  face.userData.noAO = true;
  g.add(face);
  const back = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, h + 0.12, 0.05), new THREE.MeshStandardMaterial({ color: 0x8a6a2a, metalness: 0.9, roughness: 0.35 }));
  g.add(back);
  return g;
}

// ───────── 입구 「정보 통신 기술이란」 판(교과서 첫 틀: 보내기 → 전하기 → 받기) ─────────

/** 1600 × 1000 px: 제목 · 뜻 세 줄 · 세 칸 틀 그림(화살표) · 보기 한 줄 */
function frameTexture(bright: boolean): THREE.CanvasTexture {
  const W = 1600;
  const Hc = 1000;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = Hc;
  const g = c.getContext('2d')!;
  const F = TEXT.frame;
  const ink = bright ? '#2a2112' : '#f6ecd4';
  const dim = bright ? '#4a3c22' : '#cdbf9c';
  const brass = '#b8902f';
  const bg = g.createLinearGradient(0, 0, W, Hc);
  bg.addColorStop(0, bright ? '#f7eed8' : '#1c160e');
  bg.addColorStop(1, bright ? '#ecdcb6' : '#120e09');
  g.fillStyle = bg;
  roundRect(g, 0, 0, W, Hc, 30);
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = brass;
  roundRect(g, 4, 4, W - 8, Hc - 8, 28);
  g.stroke();
  g.textBaseline = 'top';
  g.font = `800 30px ${FONT}`;
  g.fillStyle = brass;
  g.fillText(F.kicker, 70, 54);
  g.font = `900 66px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.title, 70, 96);
  g.font = `600 31px ${FONT}`;
  let y = 196;
  for (const line of F.lines) {
    for (const l of wrapText(g, line, W - 140)) {
      g.fillStyle = ink;
      g.fillText(l, 70, y);
      y += 44;
    }
    y += 8;
  }
  // 세 칸 틀
  const top = Math.max(y + 24, 500);
  const bw = 400;
  const gap = (W - 140 - bw * 3) / 2;
  F.steps.forEach((st, i) => {
    const x = 70 + i * (bw + gap);
    g.fillStyle = bright ? 'rgba(184,144,47,0.16)' : 'rgba(201,162,74,0.16)';
    roundRect(g, x, top, bw, 250, 24);
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = brass;
    roundRect(g, x, top, bw, 250, 24);
    g.stroke();
    g.textAlign = 'center';
    g.font = `900 52px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(st.verb, x + bw / 2, top + 30);
    g.font = `800 28px ${FONT}`;
    g.fillStyle = brass;
    g.fillText(st.who, x + bw / 2, top + 104);
    g.font = `600 27px ${FONT}`;
    g.fillStyle = dim;
    let yy = top + 154;
    for (const l of wrapText(g, st.what, bw - 40)) {
      g.fillText(l, x + bw / 2, yy);
      yy += 36;
    }
    g.textAlign = 'left';
    if (i < 2) {
      // 화살표(왼쪽 → 오른쪽, 끝까지 잇기)
      const ax = x + bw + 12;
      const ay = top + 125;
      const len = gap - 24;
      g.fillStyle = brass;
      g.fillRect(ax, ay - 7, len - 26, 14);
      g.beginPath();
      g.moveTo(ax + len, ay);
      g.lineTo(ax + len - 34, ay - 24);
      g.lineTo(ax + len - 34, ay + 24);
      g.closePath();
      g.fill();
    }
  });
  g.font = `700 27px ${FONT}`;
  g.fillStyle = dim;
  y = top + 290;
  for (const l of wrapText(g, F.example, W - 140)) {
    g.fillText(l, 70, y);
    y += 38;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 안내 로봇 창의 틀 그림(HTML) */
function frameEl(): HTMLElement {
  const F = TEXT.frame;
  const box = document.createElement('div');
  box.className = 'tm-frame';
  const h = document.createElement('b');
  h.className = 'tm-frame-t';
  h.textContent = F.title;
  box.appendChild(h);
  for (const l of F.lines) {
    const p = document.createElement('p');
    p.textContent = l;
    box.appendChild(p);
  }
  const row = document.createElement('ol');
  row.className = 'tm-frame-row';
  for (const st of F.steps) {
    const li = document.createElement('li');
    const v = document.createElement('strong');
    v.textContent = st.verb;
    const w = document.createElement('small');
    w.textContent = st.who;
    const d = document.createElement('span');
    d.textContent = st.what;
    li.append(v, w, d);
    row.appendChild(li);
  }
  box.appendChild(row);
  const ex = document.createElement('p');
  ex.className = 'tm-frame-ex';
  ex.textContent = F.example;
  box.appendChild(ex);
  return box;
}

// ───────── 체험: 세 탭 창(연표 / 발명가 / 사진 출처) ─────────

class TabsExperience implements Experience {
  private group = new THREE.Group();
  private marker = new THREE.Group();
  private beam: THREE.Mesh | null = null;
  private path: FlowDots | null = null;
  private pulse: THREE.Mesh | null = null;
  private x: ExperienceCtx | null = null;
  private ui: LobbyTabsUI | null = null;
  private idx = 0;
  private tab = 0;

  constructor(private lobby: CommLobby) {}

  enter(x: ExperienceCtx): void {
    this.x = x;
    x.panel.el.classList.add('mk-tl-exp', 'tm-tabs-exp');
    x.panel.title(TEXT.spiral.title, TEXT.museum);
    this.ui = buildLobbyTabs(
      x.panel.body,
      {
        events: EVENTS,
        inventors: INVENTORS,
        photos: COMM_PHOTOS,
        halls: COMM_HALLS.map((h) => ({ id: h.id, name: h.name, short: h.short, color: h.color })),
        text: TABS_TEXT,
        color: COMM_LOBBY_COLOR
      },
      {
        tab: (t) => this.setTab(t),
        event: (i) => this.select(i),
        inventor: (i) => this.lightHall(INVENTORS[i]?.hall ?? null, true)
      }
    );
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 8, 40), emissive(0xffffff, 5));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    this.marker.add(ring);
    this.beam = lightCone(2.6, 0.34, 0xffffff, 0.5, 0.34);
    this.beam.rotation.x = Math.PI;
    this.beam.position.y = 0.02;
    this.marker.add(this.beam);
    this.group.add(this.marker);
    x.kit.root.add(this.group);
    x.setOrbitLimits(4, 16);
    this.ui.showTab(this.tab);
    this.select(this.idx, true);
  }

  private setTab(t: number): void {
    if (!this.ui || t === this.tab) return;
    this.tab = t;
    sfx('blip', 0.5);
    this.ui.showTab(t);
    this.marker.visible = t === 0;
    if (t === 0) this.select(this.idx, false, true);
    else {
      this.clearPath();
      this.x?.focus({ pos: [0, 6.4, 11.5], target: [0, 1.6, 0] }, 0.9);
    }
  }

  private select(i: number, first = false, force = false): void {
    const x = this.x;
    if (!x || !this.ui) return;
    if (i === this.idx && !first && !force) return;
    if (i !== this.idx) sfx('blip', 0.7);
    this.idx = i;
    this.ui.setEvent(i);
    const s = eventS(i);
    const p = spiralPoint(s);
    const ca = spiralTheta(s) + 0.42;
    const narrow = x.layer.clientWidth < 760;
    const back = narrow ? 11 : 9.6;
    x.focus({ pos: [Math.cos(ca) * back, p.y + 2.2, Math.sin(ca) * back], target: [p.x * 0.7, p.y + 0.2, p.z * 0.7] }, first ? 1.1 : 0.8);
    const ev = EVENTS[i]!;
    const c = hallColor(ev.hall) ?? COMM_LOBBY_COLOR;
    this.marker.position.set(p.x, p.y + 0.075, p.z);
    ((this.marker.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).emissive.set(c);
    ((this.beam!.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color).set(c);
    const a = spiralTheta(s);
    this.lightHall(ev.hall, false, new THREE.Vector3(Math.cos(a) * (STAGE_R + 0.6), 0.06, Math.sin(a) * (STAGE_R + 0.6)));
  }

  /** 관 문까지 빛 점 길(from 이 없으면 무대 앞). look: 카메라를 그 문 쪽으로 */
  private lightHall(id: string | null, look: boolean, from?: THREE.Vector3): void {
    this.clearPath();
    const door = id ? this.lobby.doors.find((d) => d.spec.to === id) : undefined;
    const x = this.x;
    if (!door || !x) return;
    const f = door.front;
    const start = from ?? new THREE.Vector3(f.x, 0, f.z).normalize().multiplyScalar(STAGE_R + 0.7).setY(0.06);
    const r = this.lobby.lightDoor(this.group, door, start, hallColor(id) ?? COMM_LOBBY_COLOR);
    this.path = r.path;
    this.pulse = r.pulse;
    if (look) {
      const narrow = x.layer.clientWidth < 760;
      const a = Math.atan2(f.z, f.x);
      x.focus({ pos: [Math.cos(a) * (narrow ? 4 : 6), 3.4, Math.sin(a) * (narrow ? 4 : 6)], target: [Math.cos(a) * R * 0.95, 2.0, Math.sin(a) * R * 0.95] }, 0.9);
    }
  }

  private clearPath(): void {
    for (const o of [this.path, this.pulse]) {
      if (!o) continue;
      o.removeFromParent();
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
    this.path = null;
    this.pulse = null;
  }

  update(dt: number, t: number): void {
    this.path?.update(dt);
    this.marker.rotation.y = t;
    if (this.pulse) (this.pulse.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.4 * Math.sin(t * 5);
  }

  exit(): void {
    this.clearPath();
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | undefined;
      if (mat && !Array.isArray(mat)) mat.dispose();
    });
    this.group.removeFromParent();
    this.group = new THREE.Group();
    this.marker = new THREE.Group();
    this.beam = null;
    this.ui = null;
    this.x = null;
  }
}

// ───────── 체험: 견줌 벽 ─────────

class CompareExperience implements Experience {
  enter(x: ExperienceCtx): void {
    x.panel.title(COMPARE.title, TEXT.museum);
    x.panel.text(COMPARE.head);
    const list = document.createElement('ol');
    list.className = 'tm-cmp';
    for (const c of COMPARE.cells) {
      const li = document.createElement('li');
      const b = document.createElement('b');
      b.textContent = c.when;
      const p = document.createElement('p');
      p.textContent = c.text;
      const bar = document.createElement('i');
      bar.style.setProperty('--k', `${Math.max(2, logK(c.seconds) * 100)}%`);
      li.append(b, bar, p);
      if (c.note) li.appendChild(noteEl(c.note));
      list.appendChild(li);
    }
    x.panel.body.appendChild(list);
    const sc = x.panel.text(COMPARE.scaleNote, 'mk-exp-small');
    sc.prepend(noteEl('scale'));
    x.panel.text(COMPARE.side, 'mk-exp-small');
    x.panel.text([`${COMPARE.koreaTitle}`], 'mk-exp-note');
    x.panel.text(COMPARE.korea.map((k) => `${k.when}: ${k.text}`));
    x.panel.text(COMPARE.koreaNote, 'mk-exp-small');
    const a = WALL_ANGLE;
    const narrow = x.layer.clientWidth < 760;
    const back = narrow ? 3.2 : 4.2;
    x.focus({ pos: [Math.cos(a) * back, narrow ? 2.6 : 3.0, Math.sin(a) * back], target: [Math.cos(a) * (R - 0.3), narrow ? 2.4 : 3.0, Math.sin(a) * (R - 0.3)] }, 1.0);
    x.setOrbitLimits(3, 12);
  }
  update(): void {}
  exit(): void {}
}

// ───────── 체험: 안내 로봇 ─────────

class GuideExperience implements Experience {
  constructor(
    private lobby: CommLobby,
    private robot: THREE.Object3D
  ) {}
  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.robot.name, TEXT.museum);
    x.panel.body.appendChild(frameEl());
    x.panel.text([TEXT.doors.first, TEXT.robot.pick]);
    const list = document.createElement('div');
    list.className = 'mk-exp-halls';
    COMM_HALLS.forEach((h, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.setProperty('--mk-hc', css(h.color));
      b.innerHTML = `<strong></strong><small></small>`;
      b.querySelector('strong')!.textContent = `${i + 1}관 · ${h.name}`;
      const sm = b.querySelector('small')!;
      sm.append(h.blurb, document.createElement('br'), DOOR_FRAME[h.id as keyof typeof DOOR_FRAME]);
      b.addEventListener('click', () => {
        this.lobby.guideTo(h.id);
        x.kit.toast(TEXT.robot.guide(h.name), 'info', 3200);
        x.close();
      });
      list.appendChild(b);
    });
    x.panel.body.appendChild(list);
    x.panel.text(TEXT.doors.back, 'mk-exp-small');
    x.panel.text(TEXT.controls.lines, 'mk-exp-small');
    const p = this.robot.position;
    const pp = x.kit.playerPos();
    const dx = pp.x - p.x;
    const dz = pp.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    x.focus({ pos: [p.x + (dx / d) * 2.3, 1.45, p.z + (dz / d) * 2.3], target: [p.x, 0.85, p.z] }, 0.9);
    x.setOrbitLimits(1.4, 4);
    this.robot.lookAt(pp.x, this.robot.position.y, pp.z);
  }
  update(): void {}
  exit(): void {}
}

// ───────── 로비 ─────────

/** 모양 하나에 한 가지 색(× mul)을 꼭짓점 색으로 칠한다 */
function tinted(g: THREE.BufferGeometry, color: number, mul = 1): THREE.BufferGeometry {
  const c = new THREE.Color(color).multiplyScalar(mul);
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** tinted 모양들을 하나로 합치고 원래 것은 비운다 */
function joinTinted(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = mergeGeometries(list, false)!;
  list.forEach((g) => g.dispose());
  return out;
}

/** 문 옆 미니어처(관의 기둥 발명품) */
const DOOR_MINI: Record<string, (c: number, P: Pal) => Mini> = {
  signal: miniBongsu,
  telegraph: miniTelegraph,
  phone: miniTelephone,
  radio: miniRadio,
  net: miniComputer,
  mobile: miniSatellite,
  ai: miniNeuron
};

export class CommLobby implements Hall {
  readonly id = 'lobby' as const;
  readonly name = TEXT.name;
  readonly color = COMM_LOBBY_COLOR;
  doors: Door[] = [];
  private minis: Mini[] = [];
  private sculpture: Sculpture | null = null;
  private kit: HallKit | null = null;
  private dust: Particles | null = null;
  private halo: THREE.Mesh | null = null;
  private guide: { dots: FlowDots; until: number } | null = null;
  private t = 0;

  build(kit: HallKit): void {
    this.kit = kit;
    const doors: DoorSpec[] = COMM_HALLS.map((h, i) => ({ to: h.id, label: h.short, kicker: `${i + 1}관`, color: h.color, angle: doorAngle(i), width: 2.6, height: 3.8 }));
    doors.push({ to: 'home', label: TEXT.exitLabel, kicker: TEXT.exitKicker, color: 0xe8dcc8, angle: EXIT_ANGLE, width: 2.4, height: 3.4, verb: TEXT.exitVerb });
    const room = kit.room({ shape: 'round', radius: R, height: H, color: COMM_LOBBY_COLOR, color2: COMM_CREAM, dome: 5.5, pillarEvery: 3.6, doors, reflect: 0.5, tile: 1.6 });
    this.doors = room.doors;
    kit.shadowBudget = 2;

    // ── 가운데: 다이얼 무대 + 나선 연표 ──
    const sc = buildSculpture(kit.bright);
    this.sculpture = sc;
    this.minis.push(...sc.live);
    kit.station({
      id: 'timeline',
      title: TEXT.spiral.title,
      pos: [0, 0],
      object: sc.object,
      pedestal: 'none',
      size: STAGE_R,
      collide: STAGE_R + 0.45,
      reach: STAGE_R + 2.4,
      bubbleY: 2.2,
      spot: false,
      verb: TEXT.spiral.verb,
      experience: new TabsExperience(this)
    });
    const haloY = H + 0.9;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.05, 10, 128), emissive(COMM_LOBBY_COLOR, kit.bright ? 1.6 : 3.4));
    halo.rotation.x = Math.PI / 2;
    halo.position.y = haloY;
    kit.root.add(halo);
    this.halo = halo;
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.11, 10, 128), kit.bright ? new THREE.MeshStandardMaterial({ color: 0x5a4422, metalness: 0.8, roughness: 0.35 }) : darkMetal({ color: 0x1a140c }));
    halo2.rotation.x = Math.PI / 2;
    halo2.position.y = haloY + 0.1;
    const wires = new THREE.Group();
    wires.add(halo2);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.3;
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, H + 5.5 - haloY - 0.4, 6), halo2.material as THREE.Material);
      wire.position.set(Math.cos(a) * 3.0, (haloY + H + 5.5) / 2 - 0.1, Math.sin(a) * 3.0);
      wires.add(wire);
    }
    mergeStatic(wires);
    kit.root.add(wires);
    if (!kit.bright) {
      const cone = lightCone(haloY - STAGE_TOP, 3.4, 0xffe2b0, 0.05, 2.95);
      cone.position.y = haloY - 0.05;
      cone.layers.set(LAYER_NO_REFLECT);
      kit.root.add(cone);
    }
    kit.spot({ target: [0, 1.6, 0], from: [4, H + 2.5, 5.5], intensity: 320, angle: 0.5, shadow: true, cone: false });
    kit.spot({ target: [0, 2.2, 0], from: [-5.5, H + 2, -3.5], intensity: 160, angle: 0.48, color: 0xfff0d8, cone: false });

    // ── 문 옆 미니어처(한 묶음으로 합침) + 문패 옆 작은 판 ──
    const dm = new THREE.Group();
    const P = new Pal();
    const pedM = kit.bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, roughness: 0.5 }) : darkMetal({ color: 0x1c1710, rough: 0.25 });
    const keep: THREE.Object3D[] = [];
    // 받침 테두리 빛과 바닥 빛 웅덩이는 관마다 색만 다르다: 꼭짓점 색으로 한 메시씩만 그린다
    const rims: THREE.BufferGeometry[] = [];
    const pools: THREE.BufferGeometry[] = [];
    const cones: THREE.BufferGeometry[] = [];
    COMM_HALLS.forEach((h, i) => {
      const a = doorAngle(i) - 0.2;
      const rr = R - 1.25;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      const ped = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.85, 48), pedM);
      base.position.y = 0.425;
      base.castShadow = base.receiveShadow = true;
      ped.add(base);
      rims.push(
        tinted(new THREE.TorusGeometry(0.62, 0.012, 6, 64).rotateX(Math.PI / 2).translate(x, 0.845, z), h.color, 4),
        tinted(new THREE.TorusGeometry(0.6, 0.012, 6, 64).rotateX(Math.PI / 2).translate(x, 0.04, z), h.color, 4)
      );
      const m = DOOR_MINI[h.id]!(h.color, P);
      const box = new THREE.Box3().setFromObject(m.object);
      const span = Math.max(box.max.x - box.min.x, box.max.z - box.min.z, (box.max.y - box.min.y) * 0.7);
      m.object.scale.multiplyScalar(Math.min(1.25, 1.05 / span));
      m.object.position.y = 0.85;
      m.object.rotation.y = -a + Math.PI / 2 + 0.6;
      ped.add(m.object);
      ped.position.set(x, 0, z);
      dm.add(ped);
      this.minis.push(m);
      m.object.traverse((o) => {
        if (o.name === 'mini:live') keep.push(o);
      });
      kit.collider.addCircle(x, z, 0.72);
      pools.push(tinted(new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2).translate(x, 0.013, z), h.color));
      if (kit.quality === 'high') kit.spot({ target: [x, 1.2, z], from: [x * 0.86, H - 0.2, z * 0.86], color: 0xfff4e6, intensity: 55, angle: 0.24, cone: false });
      // 보이는 빛 원뿔(어두운 전시장)은 색과 세기가 모두 같으므로 아래에서 한 메시로 그린다
      if (kit.quality === 'high' && !kit.bright) {
        const from = new THREE.Vector3(x * 0.86, H - 0.2, z * 0.86);
        const dir = new THREE.Vector3(x, 1.2, z).sub(from);
        const len = dir.length();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
        cones.push(new THREE.CylinderGeometry(0.1, Math.tan(0.24) * len * 0.92, len, 40, 1, true).translate(0, -len / 2, 0).applyQuaternion(q).translate(from.x, from.y, from.z));
      }
      // 문패 옆 작은 판(관 이름 + 한 줄)
      const pa = doorAngle(i) + 0.19;
      kit.panel({ title: h.name, kicker: `${i + 1}관`, body: `${h.blurb}\n${DOOR_FRAME[h.id as keyof typeof DOOR_FRAME]}`, color: h.color, width: 1.5, ratio: 0.62, pos: [Math.cos(pa) * (R - 0.2), Math.sin(pa) * (R - 0.2)], rotY: faceIn(pa), y: 1.75 });
    });
    mergeStatic(dm, keep);
    kit.root.add(dm);
    kit.root.add(new THREE.Mesh(joinTinted(rims), new THREE.MeshBasicMaterial({ vertexColors: true })));
    const pool = lightPool(1.3, 0xffffff, 0.35);
    pool.geometry.dispose();
    pool.geometry = joinTinted(pools);
    pool.rotation.x = 0;
    pool.position.y = 0;
    (pool.material as THREE.MeshBasicMaterial).vertexColors = true;
    kit.root.add(pool);
    if (cones.length) {
      const cone = lightCone(1, 1, 0xfff4e6, 0.07);
      cone.geometry.dispose();
      cone.geometry = joinTinted(cones);
      cone.layers.set(LAYER_NO_REFLECT);
      kit.root.add(cone);
    }

    // ── 북쪽 벽: 「같은 소식이 가는 데 걸린 시간」 견줌 벽 ──
    {
      const width = 8.2;
      const wall = compareWall(kit.bright, width);
      const a = WALL_ANGLE;
      // 평평한 판(폭 8.2 m)의 양 끝이 둥근 벽(반지름 16 m)에 묻히지 않게: 끝에서 벽이 약 0.53 m 앞으로 나온다
      const wr = R - 0.95;
      const sx = Math.cos(a) * (R - 3.4);
      const sz = Math.sin(a) * (R - 3.4);
      wall.position.set(Math.cos(a) * wr - sx, 3.05, Math.sin(a) * wr - sz);
      wall.rotation.y = faceIn(a);
      const holder = new THREE.Group();
      holder.add(wall);
      kit.station({ id: 'compare', title: COMPARE.title, pos: [sx, sz], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 2.8, bubbleY: 1.9, spot: false, verb: COMPARE.verb, experience: new CompareExperience() });
      for (const dx of [-2.8, 0, 2.8]) {
        const b = a + dx / (R - 0.5);
        kit.spot({ target: [Math.cos(b) * (R - 0.6), 3.0, Math.sin(b) * (R - 0.6)], from: [Math.cos(b) * (R - 4.5), H - 0.2, Math.sin(b) * (R - 4.5)], intensity: 45, angle: 0.42, color: 0xfff1dc, cone: false });
      }
    }

    // ── 4번 칸: 박물관 안내 벽판과 문 안내 벽판 ──
    for (const [a, spec] of [
      [SIGN_ANGLE, { title: TEXT.sign.title, body: TEXT.sign.body, kicker: TEXT.sign.kicker, ratio: 0.92 }],
      [GUIDE_ANGLE, { title: '일곱 관으로 가는 문', body: `${COMM_HALLS.map((h, i) => `${i + 1}관 ${h.short}`).join('\n')}\n${TEXT.doors.first}\n${TEXT.doors.back}`, kicker: '문 안내', ratio: 0.92 }]
    ] as [number, { title: string; body: string; kicker: string; ratio: number }][]) {
      const board = panelMesh({ ...spec, color: COMM_LOBBY_COLOR, width: 3.2 });
      board.position.set(Math.cos(a) * (R - 0.22), 2.7, Math.sin(a) * (R - 0.22));
      board.rotation.y = faceIn(a);
      kit.root.add(board);
      kit.spot({ target: [Math.cos(a) * (R - 0.3), 2.7, Math.sin(a) * (R - 0.3)], from: [Math.cos(a) * (R - 4), H - 0.3, Math.sin(a) * (R - 4)], intensity: 40, angle: 0.4, color: 0xfff1dc, cone: false });
    }

    // ── 입구 조작법 안내판 ──
    {
      const k = new THREE.Group();
      const board = panelMesh({ title: TEXT.controls.title, body: TEXT.controls.lines.slice(0, 3).concat(TEXT.controls.lines[6]!).join('\n'), kicker: TEXT.controls.kicker, color: COMM_LOBBY_COLOR, width: 2.1, ratio: 0.8 });
      const legM = darkMetal();
      for (const sx of [-0.8, 0.8]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), legM);
        leg.position.set(sx, 0.45, -0.03);
        k.add(leg);
      }
      const x = -6.4;
      const z = R - 6.2;
      const rot = 0.95;
      k.position.set(x, 0, z);
      k.rotation.y = rot;
      mergeStatic(k);
      kit.root.add(k);
      // 판은 관 바로 아래에 달아 벽 판들과 한 그림판으로 묶인다(mergeKitPanels)
      board.position.set(x, 1.65, z);
      board.rotation.y = rot;
      kit.root.add(board);
      kit.collider.addBox(x, z, 1.1, 0.15, rot);
    }

    // ── 입구 「정보 통신 기술이란」 판(조작법 판의 맞은편) ──
    {
      const k = new THREE.Group();
      const bw = 2.5;
      const bh = (bw * 1000) / 1600;
      const tex = frameTexture(kit.bright);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: kit.bright ? 0.05 : 0.75, roughness: 0.6 }));
      face.position.set(0, 0.95 + bh / 2, 0.03);
      face.userData.noAO = true;
      k.add(face);
      const back = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.1, bh + 0.1, 0.04), new THREE.MeshStandardMaterial({ color: 0x8a6a2a, metalness: 0.9, roughness: 0.35 }));
      back.position.set(0, 0.95 + bh / 2, 0);
      k.add(back);
      const legM = darkMetal();
      for (const sx of [-1.0, 1.0]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.06), legM);
        leg.position.set(sx, 0.475, -0.03);
        k.add(leg);
      }
      const x = 6.6;
      const z = R - 6.4;
      const rot = -0.95;
      k.position.set(x, 0, z);
      k.rotation.y = rot;
      mergeStatic(k);
      kit.root.add(k);
      kit.collider.addBox(x, z, 1.3, 0.15, rot);
    }

    // ── 안내 로봇 ──
    const robot = guideRobot(COMM_LOBBY_COLOR);
    this.minis.push(robot);
    robot.object.rotation.y = Math.PI * 0.85;
    kit.spot({ target: [3.6, 0.9, R - 5.6], from: [2.6, H - 0.4, R - 3.6], intensity: 70, angle: 0.22, cone: true, coneOpacity: 0.06 });
    kit.talk({ id: 'guide', title: TEXT.robot.name, pos: [3.6, R - 5.6], object: robot.object, collide: 0.45, reach: 2.4, experience: new GuideExperience(this, robot.object), bubbleY: 1.7 });

    // ── 떠다니는 빛 먼지(어두운 전시장만) ──
    this.dust = new Particles({ count: 120, kind: 'glow', color: 0xffe2b0, life: [6, 11], size: [0.05, 0.03], rate: 14, velocity: [0, 0.1, 0], spread: 0.08, gravity: 0, drag: 0.05, radius: 11, opacity: 0.7 });
    this.dust.position.set(0, 1.5, 0);
    kit.root.add(this.dust);
    this.dust.burst(90, 0.3);
    this.dust.visible = !kit.bright;

    // 문패 옆 판 일곱을 한 그림판으로(그리기 호출 줄이기)
    mergeKitPanels(kit.root, 'lobby:panels');
    mergeLobbyDoors(kit, room.doors);
    kit.spawn(0, R - 4.3, Math.PI);
  }

  /** from(바닥) → 문 앞까지 빛 점 길 + 문 앞 빛 웅덩이. 만든 것은 group 아래에 */
  lightDoor(group: THREE.Group, door: Door, from: THREE.Vector3, color: number): { path: FlowDots; pulse: THREE.Mesh } {
    const f = door.front;
    const to = new THREE.Vector3(f.x, 0.06, f.z);
    const mid = from.clone().add(to).multiplyScalar(0.5);
    const out = mid.clone().setY(0);
    if (out.lengthSq() < 0.01) out.set(-(to.z - from.z), 0, to.x - from.x);
    out.normalize().multiplyScalar(Math.max(mid.length(), STAGE_R + 1.6));
    out.y = 0.06;
    const path = new FlowDots(new THREE.CatmullRomCurve3([from, out, to]), { count: 46, color, size: 0.16, speed: 3 });
    group.add(path);
    const pulse = lightPool(2.2, color, 0.9);
    pulse.position.set(f.x, 0.02, f.z);
    group.add(pulse);
    return { path, pulse };
  }

  /** 안내 로봇: 플레이어 → 관 문까지 빛 점 길(14초) */
  guideTo(id: string): void {
    const kit = this.kit;
    const door = this.doors.find((d) => d.spec.to === id);
    if (!kit || !door) return;
    this.clearGuide();
    const p = kit.playerPos();
    const from = new THREE.Vector3(p.x, 0.08, p.z);
    const to = new THREE.Vector3(door.front.x, 0.08, door.front.z);
    const pts = [from];
    const mid = from.clone().add(to).multiplyScalar(0.5);
    if (mid.length() < STAGE_R + 1.2) {
      const side = mid.lengthSq() < 0.01 ? new THREE.Vector3(-(to.z - from.z), 0, to.x - from.x).normalize() : mid.clone().normalize();
      pts.push(side.multiplyScalar(STAGE_R + 1.8).setY(0.08));
    }
    pts.push(to);
    const dots = new FlowDots(new THREE.CatmullRomCurve3(pts), { count: 70, color: hallColor(id) ?? 0xffffff, size: 0.2, speed: 3.2 });
    kit.root.add(dots);
    this.guide = { dots, until: this.t + 14 };
  }

  private clearGuide(): void {
    if (!this.guide) return;
    this.guide.dots.removeFromParent();
    this.guide.dots.geometry.dispose();
    (this.guide.dots.material as THREE.Material).dispose();
    this.guide = null;
  }

  update(dt: number, t: number): void {
    this.t = t;
    for (const m of this.minis) m.tick?.(t, dt);
    this.sculpture?.tick(t);
    this.dust?.update(dt);
    if (this.halo) (this.halo.material as THREE.MeshStandardMaterial).emissiveIntensity = (this.kit?.bright ? 1.6 : 3.4) * (0.9 + Math.sin(t * 0.8) * 0.1);
    if (this.guide) {
      this.guide.dots.update(dt);
      if (t > this.guide.until) this.clearGuide();
    }
  }

  dispose(): void {
    this.clearGuide();
    this.minis = [];
    this.sculpture = null;
    this.halo = null;
    this.kit = null;
  }
}

export function createCommLobby(): Hall {
  return new CommLobby();
}
