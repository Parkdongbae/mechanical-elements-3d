// 수송기술 박물관 로비(docs/tech-trans-plan.md 1절, docs/tech-text/trans/lobby.md, 판정 docs/tech-text/trans/_rulings.md).
// 통신 로비(둥근 홀 + 가운데 나선)와 달리 길쭉한 네모 홀(기차역 대합실 꼴)이다. 남쪽 = 입구, 북쪽으로 걸어 들어갈수록 요즘.
//  - 가운데: 바닥에 나란한 **세 갈래 연표** 길(서쪽 땅 = 침목·레일 무늬 초록, 가운데 물 = 물결 파랑, 동쪽 하늘과 우주 = 하늘에서 밤하늘로 바뀌는 주황 테두리).
//    사건 27개가 시간 순서로 한 줄(가로줄)에 하나씩 놓이고, 사건마다 받침 위 미니어처와 기울인 카드(연도·이름·한 줄). 가로줄 사이는 고르지 않은 눈금.
//    연표 첫머리 문(「수송의 세 갈래」)에서 「연표 / 발명가 / 사진 출처」 세 탭 창(공용 src/tech/shared/lobbyTabs.ts)을 연다.
//  - 입구: 「수송 기술이란」 판(교과서 뜻풀이), 조작법 판, 안내 로봇, 바닥 띠 「힘은 어디서 왔나」(사람·짐승 → 바람 → 증기 → 내연 기관 → 전기 → 로켓).
//  - 서쪽 벽 문 1~3(바퀴와 돛 · 증기와 철도 · 자동차), 동쪽 벽 문 4~6(하늘 · 우주 · 전기와 물류). 문마다 옆에 미니어처 받침과 요약 판.
//    registry 에서 아직 열리지 않은 관(isTransHallOpen = false)은 닫힌 문(「준비 중」)만 짓는다 — 가까이 가면 「준비 중이에요」, 들어가지지 않는다.
//  - 북쪽 벽: 「그때 → 지금」 견줌 벽 네 칸, 서쪽에 발명가 판(이름과 한 일, 초상 없음), 동쪽에 사진 출처 판.
// 그리기 호출을 줄이려고: 미니어처·받침·카드 기둥·문 옆 받침은 재질 묶음(Pal)을 함께 쓰고 한 번에 mergeStatic, 카드와 갈래 머리판·닫힌 문 이름판은 그림 한 장(아틀라스).

import * as THREE from 'three';
import type { Experience, ExperienceCtx, Hall } from '../../musk/types';
import type { HallKit } from '../../musk/kit/hallkit';
import type { Door, DoorSpec, Wall } from '../../musk/kit/room';
import type { Mini } from '../../musk/kit/minis';
import { mergeStatic } from '../../musk/kit/merge';
import { darkMetal, emissive } from '../../musk/kit/mats';
import { FONT, css, panelMesh, roundRect, wrapText } from '../../musk/kit/text';
import { FlowDots, lightCone, lightPool } from '../../musk/kit/fx';
import { BRIGHT } from '../../musk/kit/theme';
import { sfx } from '../../musk/kit/audio';
import { mergeKitPanels } from '../../chung/halls/mergePanels';
import { ceilingHider } from '../../lee/halls/ceilingHide';
import { mergeLobbyDoors } from '../shared/lobbyMerge';
import { buildLobbyTabs, type LobbyTabsUI } from '../shared/lobbyTabs';
import { guideRobot } from '../shared/robot';
import { NOTE, noteEl } from '../shared/note';
import { TRANS_HALLS, TRANS_LOBBY_COLOR, TRANS_STEAM, isTransHallOpen, transHallInfo } from './registry';
import { BOARDS, COMPARE, EVENTS, INVENTORS, LANES, POWER, TABS_TEXT, TEXT, type Lane, type MiniKey } from './lobbyData';
import { TRANS_PHOTOS } from './photos';
import * as M from './minis';
import { Pal } from './minis';

// ───────── 방 치수 ─────────
const W = 22;
const D = 38;
const H = 7;
const LANE_X: Record<Lane, number> = { land: -5, water: 0, air: 5 };
const LANE_W = 2.2;
const LANE_TOP = 0.05;
/** 첫 사건(남쪽)·마지막 사건(북쪽) 가로줄 */
const Z0 = 10.2;
const Z1 = -13.2;
const LANE_S = Z0 + 1.35;
const LANE_N = Z1 - 0.9;
const LANE_L = LANE_S - LANE_N;
const GATE_Z = 12.05;
const POWER_Z = 13.75;
const POWER_D = 1.3;
/** 옆벽 문 자리(남쪽 +): 서쪽 = 문 1~3, 동쪽 = 문 4~6 */
const DOOR_Z = [6.5, -1.5, -9.5];
const DOOR_W = 2.6;
const DOOR_H = 3.6;

const rowZ = (i: number): number => Z0 - (i * (Z0 - Z1)) / (EVENTS.length - 1);
/** 미니어처 자리(갈래 가운데에서 서쪽으로)·카드 자리(동쪽으로) */
const miniPos = (i: number): [number, number] => [LANE_X[EVENTS[i]!.lane] - 0.45, rowZ(i)];
const cardPos = (i: number): [number, number] => [LANE_X[EVENTS[i]!.lane] + 0.5, rowZ(i)];

const hallColor = (id: string | null | undefined): number => TRANS_HALLS.find((h) => h.id === id)?.color ?? TRANS_LOBBY_COLOR;
const laneColor = (l: Lane): number => LANES.find((x) => x.id === l)!.color;

/** 문 i(0~5)의 벽·벽 위 자리 */
function doorWall(i: number): { wall: Wall; offset: number; x: number; rotY: number; inward: number } {
  const west = i < 3;
  return { wall: west ? 'w' : 'e', offset: DOOR_Z[i % 3]!, x: west ? -W / 2 : W / 2, rotY: west ? Math.PI / 2 : -Math.PI / 2, inward: west ? 1 : -1 };
}

const MINI: Record<MiniKey, (c: number, P: Pal) => Mini> = {
  cart: M.miniCart,
  mapae: M.miniMapae,
  newcomen: M.miniNewcomen,
  watt: M.miniWatt,
  trevithick: M.miniTrevithick,
  rocketLoco: M.miniRocketLoco,
  subway: M.miniSubway,
  benz: M.miniBenz,
  steamLoco: M.miniSteamLoco,
  highway: M.miniHighway,
  dugout: M.miniDugout,
  compass: M.miniCompass,
  panokseon: M.miniPanokseon,
  paddle: M.miniPaddleSteamer,
  screw: M.miniScrewShip,
  lock: M.miniCanalLock,
  container: M.miniContainerShip,
  singijeon: M.miniSingijeon,
  balloon: M.miniBalloon,
  glider: M.miniGlider,
  wright: M.miniWrightFlyer,
  biplane: M.miniBiplane,
  goddard: M.miniGoddard,
  jet: M.miniJetliner,
  sputnik: M.miniSputnik,
  lander: M.miniLander,
  rocket: M.miniRocket
};

function tex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}
const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

/** 판 그림을 비추는 재질(밝은 전시장도 글이 옅어지지 않게 조금 스스로 빛남) */
function boardMat(t: THREE.Texture, bright: boolean, k = 1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: (bright ? 0.1 : 0.75) * k, roughness: 0.65 });
}

// ───────── 갈래 바닥 그림 ─────────

/** 갈래 하나의 윗면 그림: 캔버스 위 = 북쪽. 사건 자리마다 연도 글(미니어처 남쪽) */
function laneTexture(lane: Lane, bright: boolean): THREE.CanvasTexture {
  const cw = 352;
  const ch = 4096;
  const pxm = ch / LANE_L;
  const [c, g] = canvas(cw, ch);
  const yOf = (z: number): number => (z - LANE_N) * pxm;
  if (lane === 'land') {
    g.fillStyle = bright ? '#c9cfc0' : '#3a4136';
    g.fillRect(0, 0, cw, ch);
    // 자갈 점
    for (let i = 0; i < 2600; i++) {
      const v = Math.sin(i * 91.7) * 0.5 + 0.5;
      g.fillStyle = bright ? `rgba(90,96,80,${0.08 + v * 0.1})` : `rgba(160,170,150,${0.05 + v * 0.08})`;
      g.fillRect((Math.sin(i * 12.9) * 0.5 + 0.5) * cw, (Math.sin(i * 7.31) * 0.5 + 0.5) * ch, 3, 3);
    }
    // 침목 + 레일 두 줄
    g.fillStyle = bright ? 'rgba(110,80,50,0.45)' : 'rgba(120,90,60,0.5)';
    for (let y = 10; y < ch; y += pxm * 0.55) g.fillRect(cw * 0.12, y, cw * 0.76, pxm * 0.16);
    g.fillStyle = bright ? 'rgba(80,86,92,0.75)' : 'rgba(170,176,184,0.6)';
    for (const x of [0.28, 0.72]) g.fillRect(cw * x - 4, 0, 8, ch);
  } else if (lane === 'water') {
    const gr = g.createLinearGradient(0, 0, cw, 0);
    gr.addColorStop(0, bright ? '#9cc8e6' : '#123650');
    gr.addColorStop(0.5, bright ? '#b9dbf0' : '#1a4a6c');
    gr.addColorStop(1, bright ? '#9cc8e6' : '#123650');
    g.fillStyle = gr;
    g.fillRect(0, 0, cw, ch);
    g.strokeStyle = bright ? 'rgba(255,255,255,0.55)' : 'rgba(140,200,240,0.35)';
    g.lineWidth = 3;
    for (let y = 20; y < ch; y += 46)
      for (let x0 = (y / 46) % 2 ? 0 : 40; x0 < cw; x0 += 90) {
        g.beginPath();
        g.arc(x0 + 22, y, 22, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
      }
  } else {
    // 하늘(남쪽, 오래된 때) → 밤하늘(북쪽, 요즘)
    const gr = g.createLinearGradient(0, ch, 0, 0);
    gr.addColorStop(0, bright ? '#cfe6f6' : '#2a4a66');
    gr.addColorStop(0.55, bright ? '#8fb6dc' : '#1c2e52');
    gr.addColorStop(1, bright ? '#3a3f7a' : '#0c0f2a');
    g.fillStyle = gr;
    g.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 160; i++) {
      const y = (Math.sin(i * 3.7) * 0.5 + 0.5) * ch * 0.45;
      const x = (Math.sin(i * 17.3) * 0.5 + 0.5) * cw;
      g.fillStyle = `rgba(255,255,240,${0.4 + (Math.sin(i * 5.1) * 0.5 + 0.5) * 0.5})`;
      g.beginPath();
      g.arc(x, y, 1.5 + (i % 3), 0, Math.PI * 2);
      g.fill();
    }
  }
  // 가장자리 색 줄
  g.fillStyle = hex(laneColor(lane));
  g.fillRect(0, 0, 10, ch);
  g.fillRect(cw - 10, 0, 10, ch);
  // 사건 자리: 연도 글(미니어처 남쪽 0.42 m) + 가로 눈금
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  EVENTS.forEach((e, i) => {
    if (e.lane !== lane) return;
    const y = yOf(rowZ(i));
    g.fillStyle = hex(laneColor(lane));
    g.fillRect(10, y - 3, cw - 20, 6);
    const ty = yOf(rowZ(i) + 0.42);
    const label = e.year;
    let size = 64;
    g.font = `900 ${size}px ${FONT}`;
    while (g.measureText(label).width > cw - 36 && size > 30) {
      size -= 4;
      g.font = `900 ${size}px ${FONT}`;
    }
    g.lineWidth = 10;
    g.strokeStyle = bright ? 'rgba(255,255,255,0.95)' : 'rgba(0,0,0,0.85)';
    g.strokeText(label, cw / 2, ty);
    g.fillStyle = bright ? '#14181c' : '#ffffff';
    g.fillText(label, cw / 2, ty);
  });
  // 남쪽 끝 갈래 이름
  const L = LANES.find((x) => x.id === lane)!;
  const hy = yOf(LANE_S - 0.55);
  g.font = `900 ${L.name.length > 2 ? 62 : 96}px ${FONT}`;
  g.lineWidth = 10;
  g.strokeStyle = bright ? 'rgba(255,255,255,0.95)' : 'rgba(0,0,0,0.85)';
  g.strokeText(L.name, cw / 2, hy);
  g.fillStyle = hex(laneColor(lane));
  g.fillText(L.name, cw / 2, hy);
  return tex(c);
}

// ───────── 카드 아틀라스(사건 카드 27 + 갈래 머리판 3 + 닫힌 문 이름판 6) ─────────

const CELL_W = 640;
const CELL_H = 400;
const ATLAS_COLS = 6;
const ATLAS_ROWS = 7;

interface Atlas {
  mat: THREE.MeshStandardMaterial;
  /** 칸 k 의 uv 사각형 */
  uv(k: number): [number, number, number, number];
}

function buildAtlas(bright: boolean): Atlas {
  const AW = CELL_W * ATLAS_COLS;
  const AH = CELL_H * ATLAS_ROWS;
  const [c, g] = canvas(AW, AH);
  const ink = bright ? '#15140f' : '#f7f4ea';
  const dim = bright ? '#22211b' : '#e6e0ce';
  const paper = bright ? '#fbf8ef' : '#191c20';
  const cell = (k: number): [number, number] => [(k % ATLAS_COLS) * CELL_W, Math.floor(k / ATLAS_COLS) * CELL_H];
  const frame = (x: number, y: number, color: number): void => {
    g.fillStyle = paper;
    roundRect(g, x + 6, y + 6, CELL_W - 12, CELL_H - 12, 26);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = hex(color);
    roundRect(g, x + 8, y + 8, CELL_W - 16, CELL_H - 16, 24);
    g.stroke();
  };
  g.textBaseline = 'top';
  // 사건 카드
  EVENTS.forEach((e, k) => {
    const [x, y] = cell(k);
    const col = laneColor(e.lane);
    frame(x, y, col);
    g.fillStyle = hex(col);
    roundRect(g, x + 8, y + 8, CELL_W - 16, 92, 24);
    g.fill();
    g.fillRect(x + 8, y + 60, CELL_W - 16, 40);
    let size = 64;
    g.font = `900 ${size}px ${FONT}`;
    while (g.measureText(e.year).width > CELL_W - 230 && size > 34) g.font = `900 ${(size -= 4)}px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(e.year, x + 34, y + 20 + (64 - size) / 2);
    if (e.korea) {
      g.font = `800 30px ${FONT}`;
      const tw = g.measureText(TABS_TEXT.koreaTag).width + 30;
      g.fillStyle = 'rgba(255,255,255,0.92)';
      roundRect(g, x + CELL_W - 36 - tw, y + 30, tw, 46, 23);
      g.fill();
      g.fillStyle = hex(col);
      g.fillText(TABS_TEXT.koreaTag, x + CELL_W - 36 - tw + 15, y + 37);
    }
    g.font = `900 46px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(e.title, x + 34, y + 118);
    g.font = `700 30px ${FONT}`;
    g.fillStyle = dim;
    let yy = y + 182;
    for (const l of wrapText(g, e.line, CELL_W - 70).slice(0, 3)) {
      g.fillText(l, x + 34, yy);
      yy += 40;
    }
    g.font = `800 26px ${FONT}`;
    g.fillStyle = hex(hallColor(e.hall));
    const hn = TRANS_HALLS.find((h) => h.id === e.hall)?.name ?? '';
    g.fillText(`→ ${hn}`, x + 34, y + CELL_H - 58);
  });
  // 갈래 머리판
  LANES.forEach((L, j) => {
    const [x, y] = cell(EVENTS.length + j);
    frame(x, y, L.color);
    g.fillStyle = hex(L.color);
    g.fillRect(x + 8, y + CELL_H - 70, CELL_W - 16, 20);
    g.textAlign = 'center';
    g.font = `900 ${L.name.length > 2 ? 104 : 150}px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(L.name, x + CELL_W / 2, y + (L.name.length > 2 ? 90 : 52));
    g.font = `800 40px ${FONT}`;
    g.fillStyle = hex(L.color);
    g.fillText(L.sub, x + CELL_W / 2, y + 236);
    g.textAlign = 'left';
  });
  // 닫힌 문 이름판(어두운 판 + 흰 글)
  TRANS_HALLS.forEach((h, i) => {
    const [x, y] = cell(EVENTS.length + LANES.length + i);
    g.fillStyle = '#1b1f26';
    roundRect(g, x + 4, y + 4, CELL_W - 8, CELL_H - 8, 20);
    g.fill();
    g.fillStyle = hex(h.color);
    g.fillRect(x + 4, y + CELL_H - 30, CELL_W - 8, 10);
    g.textAlign = 'center';
    g.font = `800 46px ${FONT}`;
    g.fillStyle = hex(h.color);
    g.fillText(`${i + 1}관`, x + CELL_W / 2, y + 34);
    let size = 104;
    g.font = `900 ${size}px ${FONT}`;
    while (g.measureText(h.short).width > CELL_W - 60 && size > 50) g.font = `900 ${(size -= 6)}px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(h.short, x + CELL_W / 2, y + 100 + (104 - size) / 2);
    g.font = `800 50px ${FONT}`;
    g.fillStyle = '#ffd98a';
    g.fillText(TEXT.soonTag, x + CELL_W / 2, y + 260);
    g.textAlign = 'left';
  });
  const t = tex(c);
  const mat = boardMat(t, bright, bright ? 0.3 : 1.1);
  return {
    mat,
    uv(k) {
      const [x, y] = cell(k);
      return [x / AW, 1 - (y + CELL_H) / AH, (x + CELL_W) / AW, 1 - y / AH];
    }
  };
}

/** 아틀라스 칸 k 를 붙인 판(가로 w, 세로 h) */
function atlasPlane(a: Atlas, k: number, w: number, h: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, h);
  const [u0, v0, u1, v1] = a.uv(k);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
  uv.needsUpdate = true;
  const m = new THREE.Mesh(geo, a.mat);
  m.userData.noAO = true;
  return m;
}

// ───────── 입구 판·띠·벽 그림 ─────────

/** 「수송 기술이란」 판 1600 × 1000 */
function frameTexture(bright: boolean): THREE.CanvasTexture {
  const F = TEXT.frame;
  const Wc = 1600;
  const Hc = 1000;
  const [c, g] = canvas(Wc, Hc);
  const ink = bright ? '#14130e' : '#f7f5ee';
  const green = hex(TRANS_LOBBY_COLOR);
  g.fillStyle = bright ? '#f8f8f3' : '#121814';
  roundRect(g, 0, 0, Wc, Hc, 30);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = green;
  roundRect(g, 5, 5, Wc - 10, Hc - 10, 28);
  g.stroke();
  g.textBaseline = 'top';
  g.font = `800 32px ${FONT}`;
  g.fillStyle = bright ? '#1f6a40' : '#7fd3a0';
  g.fillText(F.kicker, 70, 54);
  g.font = `900 72px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.title, 70, 96);
  g.font = `700 34px ${FONT}`;
  let y = 200;
  for (const line of F.lines) {
    for (const l of wrapText(g, line, Wc - 140)) {
      g.fillText(l, 70, y);
      y += 48;
    }
    y += 10;
  }
  const top = Math.max(y + 20, 470);
  const bw = 440;
  const gap = (Wc - 140 - bw * 3) / 2;
  F.steps.forEach((st, i) => {
    const x = 70 + i * (bw + gap);
    const col = LANES[i]!.color;
    g.fillStyle = bright ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
    roundRect(g, x, top, bw, 250, 24);
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = hex(col);
    roundRect(g, x, top, bw, 250, 24);
    g.stroke();
    g.textAlign = 'center';
    g.font = `900 ${st.verb.length > 2 ? 48 : 58}px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(st.verb, x + bw / 2, top + 28);
    g.font = `800 30px ${FONT}`;
    g.fillStyle = hex(col);
    g.fillText(st.who, x + bw / 2, top + 104);
    g.font = `700 29px ${FONT}`;
    g.fillStyle = ink;
    let yy = top + 154;
    for (const l of wrapText(g, st.what, bw - 40)) {
      g.fillText(l, x + bw / 2, yy);
      yy += 38;
    }
    g.textAlign = 'left';
  });
  g.font = `700 29px ${FONT}`;
  g.fillStyle = ink;
  y = top + 285;
  for (const l of wrapText(g, F.example, Wc - 140)) {
    g.fillText(l, 70, y);
    y += 40;
  }
  return tex(c);
}

/** 바닥 띠 「힘은 어디서 왔나」: 머리 칸 + 여섯 칸 + 칸 사이 화살표. 캔버스 위 = 북쪽 */
const POWER_X0 = -9;
const POWER_X1 = 9;
function powerTexture(bright: boolean): THREE.CanvasTexture {
  const len = POWER_X1 - POWER_X0;
  const Wc = 4096;
  const Hc = Math.round((Wc * POWER_D) / len);
  const pxm = Wc / len;
  const [c, g] = canvas(Wc, Hc);
  g.fillStyle = bright ? '#eef1ec' : '#141a16';
  g.fillRect(0, 0, Wc, Hc);
  const head = 2.4 * pxm;
  const cw = (Wc - head) / POWER.length;
  g.fillStyle = hex(TRANS_LOBBY_COLOR);
  g.fillRect(0, 0, head - 6, Hc);
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillStyle = '#ffffff';
  g.font = `900 58px ${FONT}`;
  g.fillText('힘은', head / 2, Hc * 0.34);
  g.fillText('어디서 왔나', head / 2, Hc * 0.68);
  POWER.forEach((p, i) => {
    const x = head + i * cw;
    const col = hallColor(p.hall);
    g.fillStyle = bright ? '#ffffff' : '#1c2420';
    g.fillRect(x + 10, 10, cw - 20, Hc - 20);
    g.fillStyle = hex(col);
    g.fillRect(x + 10, 10, 14, Hc - 20);
    g.textAlign = 'left';
    g.font = `900 52px ${FONT}`;
    g.fillStyle = bright ? '#121310' : '#ffffff';
    g.fillText(`${i + 1}. ${p.title}`, x + 44, 52);
    g.font = `700 30px ${FONT}`;
    g.fillStyle = bright ? '#26282a' : '#e6e8e4';
    let yy = 112;
    for (const l of wrapText(g, p.line, cw - 80).slice(0, 3)) {
      g.fillText(l, x + 44, yy);
      yy += 38;
    }
    g.font = `800 28px ${FONT}`;
    g.fillStyle = hex(col);
    g.fillText(`→ ${p.hallName}`, x + 44, Hc - 44);
    if (i < POWER.length - 1) {
      // 칸 사이 화살표(동쪽으로)
      const ax = x + cw - 10;
      g.fillStyle = hex(TRANS_LOBBY_COLOR);
      g.beginPath();
      g.moveTo(ax + 18, Hc / 2);
      g.lineTo(ax - 14, Hc / 2 - 26);
      g.lineTo(ax - 14, Hc / 2 + 26);
      g.closePath();
      g.fill();
    }
  });
  return tex(c);
}

/** 연표 첫머리 문 위 글 판(2048 × 240) */
function gateTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(2048, 240);
  g.fillStyle = bright ? '#f8f8f3' : '#121814';
  roundRect(g, 0, 0, 2048, 240, 26);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = hex(TRANS_LOBBY_COLOR);
  roundRect(g, 5, 5, 2038, 230, 22);
  g.stroke();
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.font = `900 92px ${FONT}`;
  g.fillStyle = bright ? '#14130e' : '#ffffff';
  g.fillText(TEXT.timeline.gate, 1024, 82);
  g.font = `700 40px ${FONT}`;
  g.fillStyle = bright ? '#24302a' : '#d8e6dc';
  g.fillText(`${TEXT.timeline.gateSub} · ${NOTE.scale}`, 1024, 178);
  return tex(c);
}

/** 그때 → 지금 벽(2400 × 1000): 네 칸, 칸마다 막대(같은 칸 안에서만 같은 눈금) */
function compareTexture(bright: boolean): THREE.CanvasTexture {
  const Wc = 2400;
  const Hc = 1000;
  const [c, g] = canvas(Wc, Hc);
  const ink = bright ? '#14130e' : '#f7f5ee';
  const green = hex(TRANS_LOBBY_COLOR);
  g.fillStyle = bright ? '#f8f8f3' : '#111612';
  roundRect(g, 0, 0, Wc, Hc, 30);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = green;
  roundRect(g, 5, 5, Wc - 10, Hc - 10, 28);
  g.stroke();
  g.textBaseline = 'top';
  g.fillStyle = green;
  g.fillRect(70, 58, 14, 84);
  g.font = `900 80px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(COMPARE.title, 104, 56);
  g.font = `700 32px ${FONT}`;
  let y = 160;
  for (const l of wrapText(g, COMPARE.head, Wc - 180)) {
    g.fillText(l, 104, y);
    y += 42;
  }
  const top = 270;
  const cw = (Wc - 140 - 3 * 40) / 4;
  COMPARE.cells.forEach((cell, i) => {
    const x = 70 + i * (cw + 40);
    g.fillStyle = bright ? 'rgba(47,125,79,0.07)' : 'rgba(120,210,160,0.07)';
    roundRect(g, x, top, cw, Hc - top - 60, 24);
    g.fill();
    g.font = `900 36px ${FONT}`;
    g.fillStyle = ink;
    let yy = top + 26;
    for (const l of wrapText(g, `${i + 1}  ${cell.title}`, cw - 50)) {
      g.fillText(l, x + 26, yy);
      yy += 46;
    }
    yy = Math.max(yy + 16, top + 140);
    const max = Math.max(...cell.bars.map((b) => b.value));
    const bw = cw - 52;
    for (const b of cell.bars) {
      g.font = `800 28px ${FONT}`;
      g.fillStyle = ink;
      g.fillText(b.label, x + 26, yy);
      yy += 38;
      const len = Math.max(14, (b.value / max) * (bw - 10));
      const gr = g.createLinearGradient(x + 26, 0, x + 26 + bw, 0);
      gr.addColorStop(0, '#9fd6b2');
      gr.addColorStop(1, green);
      g.fillStyle = gr;
      roundRect(g, x + 26, yy, len, 34, 10);
      g.fill();
      g.font = `900 30px ${FONT}`;
      g.fillStyle = ink;
      const tw = g.measureText(b.short).width;
      const tx = x + 26 + len + 12 + tw < x + cw - 16 ? x + 26 + len + 12 : x + 26 + len - tw - 12;
      g.fillText(b.short, tx, yy + 2);
      yy += 58;
    }
    if (cell.tag) {
      g.font = `800 26px ${FONT}`;
      const tw = g.measureText(cell.tag).width + 30;
      g.fillStyle = bright ? 'rgba(47,125,79,0.18)' : 'rgba(120,210,160,0.2)';
      roundRect(g, x + 26, yy, tw, 40, 20);
      g.fill();
      g.fillStyle = bright ? '#1c5a36' : '#9fe0b8';
      g.fillText(cell.tag, x + 41, yy + 7);
      yy += 54;
    }
    g.font = `700 27px ${FONT}`;
    g.fillStyle = ink;
    for (const l of wrapText(g, cell.text, cw - 52)) {
      if (yy > Hc - 110) break;
      g.fillText(l, x + 26, yy);
      yy += 37;
    }
  });
  return tex(c);
}

/** 발명가 판(2000 × 1460): 두 칸, 이름·해·한 일(초상 없음) */
function inventorsTexture(bright: boolean): THREE.CanvasTexture {
  const Wc = 2000;
  const Hc = 1460;
  const [c, g] = canvas(Wc, Hc);
  const ink = bright ? '#14130e' : '#f7f5ee';
  const green = hex(TRANS_LOBBY_COLOR);
  g.fillStyle = bright ? '#f8f8f3' : '#111612';
  roundRect(g, 0, 0, Wc, Hc, 30);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = green;
  roundRect(g, 5, 5, Wc - 10, Hc - 10, 28);
  g.stroke();
  g.textBaseline = 'top';
  g.font = `800 32px ${FONT}`;
  g.fillStyle = bright ? '#1f6a40' : '#7fd3a0';
  g.fillText(BOARDS.inventors.kicker, 60, 44);
  g.font = `900 66px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(BOARDS.inventors.title, 60, 84);
  const half = Math.ceil(INVENTORS.length / 2);
  const colW = (Wc - 160) / 2;
  INVENTORS.forEach((v, i) => {
    const col = i < half ? 0 : 1;
    const row = col ? i - half : i;
    const x = 60 + col * (colW + 40);
    const y = 190 + row * 156;
    g.fillStyle = hex(hallColor(v.hall));
    g.fillRect(x, y + 6, 8, 130);
    g.font = `900 32px ${FONT}`;
    g.fillStyle = ink;
    let nm = v.name;
    while (g.measureText(nm).width > colW - 260 && nm.length > 4) nm = nm.slice(0, -1);
    g.fillText(nm === v.name ? nm : `${nm}…`, x + 24, y);
    g.font = `800 28px ${FONT}`;
    g.fillStyle = hex(hallColor(v.hall));
    g.textAlign = 'right';
    g.fillText(v.year, x + colW, y + 4);
    g.textAlign = 'left';
    g.font = `600 25px ${FONT}`;
    g.fillStyle = ink;
    let yy = y + 46;
    const lines = wrapText(g, v.did, colW - 30);
    lines.slice(0, 3).forEach((l, k) => {
      g.fillText(k === 2 && lines.length > 3 ? `${l.slice(0, -1)}…` : l, x + 24, yy);
      yy += 32;
    });
  });
  return tex(c);
}

// ───────── 체험: 세 탭 창 ─────────

class TabsExperience implements Experience {
  private group = new THREE.Group();
  private marker = new THREE.Group();
  private beam: THREE.Mesh | null = null;
  private path: FlowDots | null = null;
  private pulse: THREE.Mesh | null = null;
  private x: ExperienceCtx | null = null;
  private ui: LobbyTabsUI | null = null;
  private idx = 0;
  private tab: number;

  constructor(
    private lobby: TransLobby,
    private startTab = 0
  ) {
    this.tab = startTab;
  }

  enter(x: ExperienceCtx): void {
    this.x = x;
    this.tab = this.startTab;
    x.panel.el.classList.add('mk-tl-exp', 'tm-tabs-exp');
    x.panel.title(TEXT.timeline.title, TEXT.museum);
    this.ui = buildLobbyTabs(
      x.panel.body,
      {
        events: EVENTS,
        inventors: INVENTORS,
        photos: TRANS_PHOTOS,
        halls: TRANS_HALLS.map((h) => ({ id: h.id, name: h.name, short: h.short, color: h.color })),
        text: TABS_TEXT,
        color: TRANS_LOBBY_COLOR
      },
      {
        tab: (t) => this.setTab(t),
        event: (i) => this.select(i),
        inventor: (i) => this.lightHall(INVENTORS[i]?.hall ?? null, true)
      }
    );
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.03, 8, 40), emissive(0xffffff, 5));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    this.marker.add(ring);
    this.beam = lightCone(2.4, 0.4, 0xffffff, 0.45, 0.3);
    this.beam.rotation.x = Math.PI;
    this.beam.position.y = 0.02;
    this.marker.add(this.beam);
    this.group.add(this.marker);
    x.kit.root.add(this.group);
    x.setOrbitLimits(2.5, 14);
    this.ui.showTab(this.tab);
    this.marker.visible = this.tab === 0;
    if (this.tab === 0) this.select(this.idx, true);
    else this.overview(1.0);
  }

  private overview(dur: number): void {
    this.clearPath();
    const narrow = (this.x?.layer.clientWidth ?? 1000) < 760;
    this.x?.focus({ pos: [0, narrow ? 11 : 9, narrow ? 16 : 14.5], target: [0, 0.6, -2.5] }, dur);
  }

  private setTab(t: number): void {
    if (!this.ui || t === this.tab) return;
    this.tab = t;
    sfx('blip', 0.5);
    this.ui.showTab(t);
    this.marker.visible = t === 0;
    if (t === 0) this.select(this.idx, false, true);
    else this.overview(0.9);
  }

  private select(i: number, first = false, force = false): void {
    const x = this.x;
    if (!x || !this.ui) return;
    if (i === this.idx && !first && !force) return;
    if (i !== this.idx) sfx('blip', 0.7);
    this.idx = i;
    this.ui.setEvent(i);
    const [mx, mz] = miniPos(i);
    const narrow = x.layer.clientWidth < 760;
    const k = narrow ? 1.35 : 1;
    x.focus({ pos: [mx + 2.3 * k, 2.1 * k, mz + 2.9 * k], target: [mx + 0.45, 0.55, mz] }, first ? 1.1 : 0.8);
    const ev = EVENTS[i]!;
    const c = laneColor(ev.lane);
    this.marker.position.set(mx, LANE_TOP + 0.005, mz);
    ((this.marker.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).emissive.set(c);
    ((this.beam!.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color).set(c);
    this.lightHall(ev.hall, false, new THREE.Vector3(mx, 0.08, mz));
  }

  /** 관 문까지 빛 점 길(from 이 없으면 연표 첫머리). look: 카메라를 그 문 쪽으로 */
  private lightHall(id: string | null, look: boolean, from?: THREE.Vector3): void {
    this.clearPath();
    const f = id ? this.lobby.fronts.get(id) : undefined;
    const x = this.x;
    if (!f || !x) return;
    const start = from ?? new THREE.Vector3(0, 0.08, GATE_Z - 0.6);
    const r = this.lobby.lightDoor(this.group, f, start, hallColor(id));
    this.path = r.path;
    this.pulse = r.pulse;
    if (look) {
      const narrow = x.layer.clientWidth < 760;
      const side = Math.sign(f.x);
      x.focus({ pos: [f.x - side * (narrow ? 6 : 5), 3.0, f.z + (narrow ? 5 : 4)], target: [f.x + side * 1.4, 1.8, f.z] }, 0.9);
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

// ───────── 체험: 견줌 벽 · 힘의 띠 ─────────

class CompareExperience implements Experience {
  enter(x: ExperienceCtx): void {
    x.panel.title(COMPARE.title, TEXT.museum);
    x.panel.text(COMPARE.head);
    const list = document.createElement('ol');
    list.className = 'tt-cmp';
    for (const c of COMPARE.cells) {
      const li = document.createElement('li');
      const b = document.createElement('b');
      b.textContent = c.title;
      li.appendChild(b);
      const max = Math.max(...c.bars.map((v) => v.value));
      for (const bar of c.bars) {
        const row = document.createElement('div');
        row.className = 'tt-cmp-bar';
        const lab = document.createElement('span');
        lab.textContent = bar.label;
        const i = document.createElement('i');
        i.style.setProperty('--k', `${Math.max(3, (bar.value / max) * 100)}%`);
        const v = document.createElement('em');
        v.textContent = bar.short;
        row.append(lab, i, v);
        li.appendChild(row);
      }
      if (c.tag) li.appendChild(noteEl(c.tag));
      const p = document.createElement('p');
      p.textContent = c.text;
      li.appendChild(p);
      list.appendChild(li);
    }
    x.panel.body.appendChild(list);
    x.panel.text(COMPARE.side, 'mk-exp-small');
    const narrow = x.layer.clientWidth < 760;
    x.focus({ pos: [0, narrow ? 2.6 : 3.0, -D / 2 + (narrow ? 6.5 : 5.2)], target: [0, narrow ? 2.6 : 3.0, -D / 2] }, 1.0);
    x.setOrbitLimits(3, 12);
  }
  update(): void {}
  exit(): void {}
}

class PowerExperience implements Experience {
  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.power.title, TEXT.museum);
    x.panel.text(TEXT.power.head);
    const list = document.createElement('ol');
    list.className = 'tt-pow';
    for (const p of POWER) {
      const li = document.createElement('li');
      li.style.setProperty('--tm-hc', css(hallColor(p.hall)));
      const b = document.createElement('b');
      b.textContent = p.title;
      const s = document.createElement('p');
      s.textContent = p.line;
      const h = document.createElement('small');
      h.textContent = `→ ${p.hallName}`;
      li.append(b, s, h);
      list.appendChild(li);
    }
    x.panel.body.appendChild(list);
    const narrow = x.layer.clientWidth < 760;
    x.focus({ pos: [0, narrow ? 9 : 6.5, POWER_Z + (narrow ? 6.5 : 4.4)], target: [0, 0, POWER_Z - 0.3] }, 1.0);
    x.setOrbitLimits(3, 14);
  }
  update(): void {}
  exit(): void {}
}

// ───────── 체험: 안내 로봇 ─────────

class GuideExperience implements Experience {
  constructor(
    private lobby: TransLobby,
    private robot: THREE.Object3D
  ) {}
  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.robot.name, TEXT.museum);
    x.panel.text([TEXT.robot.hello, TEXT.robot.timeline, TEXT.robot.doors]);
    x.panel.text([TEXT.doors.first, TEXT.robot.pick], 'mk-exp-small');
    const list = document.createElement('div');
    list.className = 'mk-exp-halls';
    TRANS_HALLS.forEach((h, i) => {
      const open = isTransHallOpen(h.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.style.setProperty('--mk-hc', css(h.color));
      b.innerHTML = `<strong></strong><small></small>`;
      b.querySelector('strong')!.textContent = `${i + 1}관 · ${h.name}${open ? '' : ` · ${TEXT.soonTag}`}`;
      const info = transHallInfo(h.id);
      b.querySelector('small')!.textContent = `${h.blurb} · 힘: ${info.power}`;
      b.addEventListener('click', () => {
        this.lobby.guideTo(h.id);
        x.kit.toast(open ? TEXT.robot.guide(h.name) : TEXT.robot.guideSoon(h.name), 'info', 3200);
        x.close();
      });
      list.appendChild(b);
    });
    x.panel.body.appendChild(list);
    x.panel.text(TEXT.doors.soon, 'mk-exp-small');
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

export class TransLobby implements Hall {
  readonly id = 'lobby' as const;
  readonly name = TEXT.name;
  readonly color = TRANS_LOBBY_COLOR;
  doors: Door[] = [];
  /** 관 id → 문 앞(열린 문·닫힌 문 모두) */
  readonly fronts = new Map<string, { x: number; z: number }>();
  private minis: Mini[] = [];
  private kit: HallKit | null = null;
  private guide: { dots: FlowDots; until: number } | null = null;
  private updaters: ((dt: number, t: number) => void)[] = [];
  private t = 0;

  build(kit: HallKit): void {
    this.kit = kit;
    const bright = kit.bright;
    const doors: DoorSpec[] = [];
    TRANS_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      if (isTransHallOpen(h.id)) doors.push({ to: h.id, label: h.short, kicker: `${i + 1}관`, color: h.color, wall: dw.wall, offset: dw.offset, width: DOOR_W, height: DOOR_H });
    });
    doors.push({ to: 'home', label: TEXT.exitLabel, kicker: TEXT.exitKicker, color: 0xe8dcc8, wall: 's', offset: 0, width: 2.4, height: 3.4, verb: TEXT.exitVerb });
    const room = kit.room({ shape: 'rect', width: W, depth: D, height: H, color: TRANS_LOBBY_COLOR, color2: TRANS_STEAM, doors, reflect: 0.45, tile: 1.5, pillarEvery: 4.8 });
    this.doors = room.doors;
    for (const d of room.doors) if (d.spec.to !== 'home') this.fronts.set(d.spec.to, { x: d.front.x, z: d.front.z });
    kit.shadowBudget = 2;

    const atlas = buildAtlas(bright);
    const P = new Pal();
    const statics = new THREE.Group();
    kit.root.add(statics);
    const plinthM = P.get('plinth', () => (bright ? new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.55 }) : new THREE.MeshStandardMaterial({ color: 0x23272a, metalness: 0.4, roughness: 0.4 })));
    const postM = P.get('post', () => darkMetal({ color: 0x2a2d31, rough: 0.35 }));

    // ── 세 갈래 길 ──
    const sideM = bright ? new THREE.MeshStandardMaterial({ color: 0x8c9187, roughness: 0.6 }) : darkMetal({ color: 0x1a1d1b, rough: 0.4 });
    for (const L of LANES) {
      const top = new THREE.MeshStandardMaterial({ map: laneTexture(L.id, bright), roughness: 0.6, metalness: 0.05, emissive: 0xffffff, emissiveIntensity: bright ? 0.05 : 0.25 });
      top.emissiveMap = top.map;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(LANE_W, LANE_TOP, LANE_L), [sideM, sideM, top, sideM, sideM, sideM]);
      slab.position.set(LANE_X[L.id], LANE_TOP / 2, (LANE_S + LANE_N) / 2);
      slab.receiveShadow = true;
      slab.userData.noAO = true;
      kit.root.add(slab);
      const edgeM = emissive(L.color, bright ? 1.4 : 3);
      const edges = new THREE.Group();
      for (const s of [-1, 1]) {
        const e = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, LANE_L), edgeM);
        e.position.set(LANE_X[L.id] + (s * LANE_W) / 2, LANE_TOP + 0.005, (LANE_S + LANE_N) / 2);
        edges.add(e);
      }
      mergeStatic(edges);
      kit.root.add(edges);
    }
    // 가로줄(같은 시간 줄): 갈래 사이 바닥에 가는 줄
    {
      const rows = new THREE.Group();
      const rowM = bright ? new THREE.MeshStandardMaterial({ color: 0x8f9a92, roughness: 0.6 }) : emissive(0x6fa888, 0.6);
      const gaps: [number, number][] = [
        [-7.6, LANE_X.land - LANE_W / 2],
        [LANE_X.land + LANE_W / 2, LANE_X.water - LANE_W / 2],
        [LANE_X.water + LANE_W / 2, LANE_X.air - LANE_W / 2],
        [LANE_X.air + LANE_W / 2, 7.6]
      ];
      EVENTS.forEach((_, i) => {
        for (const [a, b] of gaps) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.004, 0.03), rowM);
          m.position.set((a + b) / 2, 0.004, rowZ(i));
          rows.add(m);
        }
      });
      mergeStatic(rows);
      kit.root.add(rows);
    }

    // ── 사건: 받침 + 미니어처 + 카드 ──
    const cards = new THREE.Group();
    EVENTS.forEach((e, i) => {
      const [mx, mz] = miniPos(i);
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.12, 32), plinthM);
      pl.position.set(mx, LANE_TOP + 0.06, mz);
      pl.castShadow = pl.receiveShadow = true;
      statics.add(pl);
      const m = MINI[e.mini](hallColor(e.hall), P);
      m.object.rotation.y = -0.55;
      m.object.updateMatrixWorld(true);
      const bx = new THREE.Box3().setFromObject(m.object);
      const span = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z, (bx.max.y - bx.min.y) * 0.8);
      const s = 0.62 / span;
      m.object.scale.multiplyScalar(s);
      m.object.updateMatrixWorld(true);
      bx.setFromObject(m.object);
      m.object.position.set(mx - (bx.max.x + bx.min.x) / 2, LANE_TOP + 0.12 - bx.min.y + 0.002, mz - (bx.max.z + bx.min.z) / 2);
      statics.add(m.object);
      this.minis.push(m);
      kit.collider.addCircle(mx, mz, 0.38);
      // 카드: 뒤로 기울인 판 + 기둥
      const [cx, cz] = cardPos(i);
      const card = atlasPlane(atlas, i, 0.82, 0.52);
      card.position.set(cx, 0.72, cz + 0.02);
      card.rotation.x = -0.45;
      cards.add(card);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.05), postM);
      post.position.set(cx, LANE_TOP + 0.25, cz - 0.05);
      statics.add(post);
      const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.56, 0.02), postM);
      backPlate.position.set(cx, 0.72, cz + 0.002);
      backPlate.rotation.x = -0.45;
      statics.add(backPlate);
      kit.collider.addBox(cx, cz, 0.44, 0.1, 0);
    });
    // 갈래 머리판(남쪽 끝, 남쪽을 봄)
    LANES.forEach((L, j) => {
      const x = LANE_X[L.id];
      const plate = atlasPlane(atlas, EVENTS.length + j, 1.3, 0.81);
      plate.position.set(x, 1.25, LANE_S - 0.1 + 0.03);
      cards.add(plate);
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.87, 0.03), postM);
      back.position.set(x, 1.25, LANE_S - 0.1);
      statics.add(back);
      for (const s of [-0.55, 0.55]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.85, 0.05), postM);
        leg.position.set(x + s, 0.42, LANE_S - 0.12);
        statics.add(leg);
      }
      kit.collider.addBox(x, LANE_S - 0.1, 0.7, 0.1, 0);
    });

    // ── 연표 첫머리 문(세 탭 창 전시대) ──
    {
      const gate = new THREE.Group();
      const gw = 7.0;
      const gh = (gw * 240) / 2048;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), boardMat(gateTexture(bright), bright));
      face.position.set(0, 3.05, 0.04);
      face.userData.noAO = true;
      gate.add(face);
      const beamM = darkMetal({ color: 0x1f2624, rough: 0.3 });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.3, gh + 0.2, 0.06), beamM);
      beam.position.set(0, 3.05, 0);
      gate.add(beam);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.3, 0.03, 0.02), emissive(TRANS_LOBBY_COLOR, bright ? 1.6 : 3.2));
      glow.position.set(0, 3.05 - gh / 2 - 0.1, 0.04);
      gate.add(glow);
      for (const sx of [-gw / 2 - 0.05, gw / 2 + 0.05]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.05 + gh / 2, 0.14), beamM);
        post.position.set(sx, (3.05 + gh / 2) / 2, 0);
        post.castShadow = true;
        gate.add(post);
        kit.collider.addCircle(sx, GATE_Z, 0.2);
      }
      mergeStatic(gate);
      kit.station({
        id: 'timeline',
        title: TEXT.timeline.title,
        pos: [0, GATE_Z],
        object: gate,
        pedestal: 'none',
        size: 1,
        collide: 0,
        reach: 3.2,
        bubbleY: 2.0,
        spot: false,
        verb: TEXT.timeline.verb,
        experience: new TabsExperience(this, 0)
      });
    }

    // ── 바닥 띠 「힘은 어디서 왔나」 ──
    {
      const band = new THREE.Mesh(new THREE.PlaneGeometry(POWER_X1 - POWER_X0, POWER_D), new THREE.MeshStandardMaterial({ map: powerTexture(bright), emissive: 0xffffff, roughness: 0.6, emissiveIntensity: bright ? 0.12 : 0.55 }));
      (band.material as THREE.MeshStandardMaterial).emissiveMap = (band.material as THREE.MeshStandardMaterial).map;
      band.rotation.x = -Math.PI / 2;
      band.position.set((POWER_X0 + POWER_X1) / 2, 0.012, POWER_Z);
      band.receiveShadow = true;
      band.userData.noAO = true;
      const holder = new THREE.Group();
      holder.add(band);
      holder.position.set(0, 0, 0);
      band.position.z = 0;
      kit.station({ id: 'power', title: TEXT.power.title, pos: [0, POWER_Z], object: holder, pedestal: 'none', size: 0.5, collide: 0, reach: 1.6, bubbleY: 1.4, spot: false, verb: TEXT.power.verb, experience: new PowerExperience() });
    }

    // ── 옆벽 문: 열린 관은 kit 문, 닫힌 관은 닫힌 문 + 「준비 중」 ──
    const facade = new THREE.Group();
    const frameM = darkMetal({ color: 0x1b1f26, rough: 0.3 });
    const leafM = new THREE.MeshStandardMaterial({ color: bright ? 0x59606a : 0x2a313c, metalness: 0.7, roughness: 0.35 });
    const barM = new THREE.MeshStandardMaterial({ color: 0xd9b44a, metalness: 0.9, roughness: 0.3 });
    const pedM = bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, roughness: 0.5 }) : darkMetal({ color: 0x1c1f22, rough: 0.25 });
    TRANS_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      const open = isTransHallOpen(h.id);
      if (!open) {
        const g = new THREE.Group();
        const fw = 0.22;
        const dep = 0.3;
        const mk = (w: number, hh: number, px: number, py: number, mat: THREE.Material, dz = dep / 2): void => {
          const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, dep), mat);
          m.position.set(px, py, dz);
          m.castShadow = true;
          g.add(m);
        };
        mk(fw, DOOR_H + fw, -DOOR_W / 2 - fw / 2, (DOOR_H + fw) / 2, frameM);
        mk(fw, DOOR_H + fw, DOOR_W / 2 + fw / 2, (DOOR_H + fw) / 2, frameM);
        mk(DOOR_W + fw * 2, fw, 0, DOOR_H + fw / 2, frameM);
        // 닫힌 두 짝
        for (const s of [-1, 1]) {
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W / 2 - 0.02, DOOR_H, 0.08), leafM);
          leaf.position.set((s * DOOR_W) / 4, DOOR_H / 2, 0.06);
          g.add(leaf);
        }
        // 가로 막대(닫힘)
        const bar = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.1, 0.09, 0.06), barM);
        bar.position.set(0, DOOR_H * 0.48, 0.14);
        g.add(bar);
        const edgeM = emissive(h.color, bright ? 1.0 : 1.8);
        for (const [w, hh, px, py] of [
          [0.035, DOOR_H, -DOOR_W / 2 - 0.02, DOOR_H / 2],
          [0.035, DOOR_H, DOOR_W / 2 + 0.02, DOOR_H / 2],
          [DOOR_W + 0.08, 0.035, 0, DOOR_H + 0.02]
        ] as const) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, 0.02), edgeM);
          m.position.set(px, py, dep - 0.04);
          g.add(m);
        }
        // 이름판(아틀라스)
        const plate = atlasPlane(atlas, EVENTS.length + LANES.length + i, 2.2, 1.375);
        plate.position.set(0, DOOR_H + fw + 0.78, dep - 0.02);
        g.add(plate);
        g.position.set(dw.x, 0, dw.offset);
        g.rotation.y = dw.rotY;
        facade.add(g);
        const fx = dw.x + dw.inward * 1.6;
        this.fronts.set(h.id, { x: fx, z: dw.offset });
        kit.collider.addBox(dw.x + dw.inward * 0.15, dw.offset, 0.2, DOOR_W / 2 + 0.3, 0);
        kit.addInteractable({
          id: `soon:${h.id}`,
          kind: 'door',
          x: fx,
          z: dw.offset,
          reach: 2.2,
          anchor: new THREE.Vector3(dw.x + dw.inward * 0.6, DOOR_H * 0.62, dw.offset),
          label: TEXT.soonBubble,
          action: () => {
            sfx('blip', 0.5);
            kit.toast(TEXT.soonToast(h.name), 'info', 3000);
          }
        });
        kit.minimapMarks.push({ x: fx, z: dw.offset, color: h.color, kind: 'door' });
      }
      // 문 옆 받침 + 미니어처(문의 북쪽 2.2 m)
      const px = dw.x + dw.inward * 1.35;
      const pz = dw.offset - 2.25;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.85, 40), pedM);
      ped.position.set(px, 0.425, pz);
      ped.castShadow = ped.receiveShadow = true;
      statics.add(ped);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.012, 6, 56), emissive(h.color, bright ? 2.5 : 4));
      rim.rotation.x = Math.PI / 2;
      rim.position.set(px, 0.85, pz);
      facade.add(rim);
      const m = h.mini!(h.color);
      // 문 옆 미니어처는 같은 재질 묶음(P)을 쓰도록 다시 만든다(그리기 호출 줄이기)
      const mm = (h.id === 'wheel' ? M.miniCart : h.id === 'steam' ? M.miniSteamLoco : h.id === 'car' ? M.miniBenz : h.id === 'sky' ? M.miniWrightFlyer : h.id === 'space' ? M.miniRocket : M.miniFastTrain)(h.color, P);
      m.object.traverse((o) => {
        const me = o as THREE.Mesh;
        if (me.isMesh) me.geometry.dispose();
      });
      mm.object.rotation.y = dw.rotY + Math.PI / 2 + 0.5 * dw.inward;
      mm.object.updateMatrixWorld(true);
      const bx = new THREE.Box3().setFromObject(mm.object);
      const span = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z, (bx.max.y - bx.min.y) * 0.75);
      mm.object.scale.multiplyScalar(0.95 / span);
      mm.object.updateMatrixWorld(true);
      bx.setFromObject(mm.object);
      mm.object.position.set(px - (bx.max.x + bx.min.x) / 2, 0.85 - bx.min.y + 0.002, pz - (bx.max.z + bx.min.z) / 2);
      statics.add(mm.object);
      this.minis.push(mm);
      kit.collider.addCircle(px, pz, 0.66);
      const pool = lightPool(1.2, h.color, 0.3);
      pool.position.set(px, 0.013, pz);
      facade.add(pool);
      // 문 옆 요약 판(문의 남쪽 벽)
      const info = transHallInfo(h.id);
      kit.panel({
        title: h.name,
        kicker: open ? `${i + 1}관` : `${i + 1}관 · ${TEXT.soonTag}`,
        body: `${h.blurb}\n힘: ${info.power}\n기둥 발명품: ${info.pillar}`,
        color: h.color,
        width: 1.8,
        ratio: 0.7,
        pos: [dw.x + dw.inward * 0.06, dw.offset + 2.45],
        rotY: dw.rotY,
        y: 1.85
      });
    });
    mergeStatic(facade);
    kit.root.add(facade);
    kit.root.add(cards);
    mergeStatic(cards);

    // ── 북쪽 벽: 그때 → 지금 벽 + 발명가 판 + 사진 출처 판 ──
    {
      const cw = 9.0;
      const chh = (cw * 1000) / 2400;
      const wall = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(cw, chh), boardMat(compareTexture(bright), bright, 0.8));
      face.position.set(0, 0, 0.035);
      face.userData.noAO = true;
      wall.add(face);
      wall.add(new THREE.Mesh(new THREE.BoxGeometry(cw + 0.12, chh + 0.12, 0.05), darkMetal({ color: 0x1f3a2a, rough: 0.35 })));
      wall.position.set(0, 3.0, -D / 2 + 0.06 - (-D / 2 + 3.2));
      const holder = new THREE.Group();
      holder.add(wall);
      kit.station({ id: 'compare', title: COMPARE.title, pos: [0, -D / 2 + 3.2], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 3.0, bubbleY: 1.9, spot: false, verb: COMPARE.verb, experience: new CompareExperience() });
      for (const dx of [-3, 0, 3]) kit.spot({ target: [dx, 3.0, -D / 2 + 0.2], from: [dx, H - 0.2, -D / 2 + 4.2], intensity: 50, angle: 0.45, color: 0xfff6ea, cone: false });

      // 발명가 판(서쪽)
      const iw = 5.2;
      const ih = (iw * 1460) / 2000;
      const inv = new THREE.Group();
      const iface = new THREE.Mesh(new THREE.PlaneGeometry(iw, ih), boardMat(inventorsTexture(bright), bright, 0.8));
      iface.position.z = 0.035;
      iface.userData.noAO = true;
      inv.add(iface);
      inv.add(new THREE.Mesh(new THREE.BoxGeometry(iw + 0.1, ih + 0.1, 0.05), darkMetal({ color: 0x1f3a2a, rough: 0.35 })));
      const ix = -7.95;
      inv.position.set(0, 2.85, -D / 2 + 0.06 - (-D / 2 + 2.8));
      const ih2 = new THREE.Group();
      ih2.add(inv);
      kit.station({ id: 'inventors', title: BOARDS.inventors.title, pos: [ix, -D / 2 + 2.8], object: ih2, pedestal: 'none', size: 0.8, collide: 0, reach: 2.6, bubbleY: 1.7, spot: false, verb: BOARDS.inventors.verb, experience: new TabsExperience(this, 1) });
      kit.spot({ target: [ix, 2.8, -D / 2 + 0.2], from: [ix, H - 0.2, -D / 2 + 3.6], intensity: 45, angle: 0.5, color: 0xfff6ea, cone: false });

      // 사진 출처 판(동쪽)
      const px = 7.95;
      const ph = new THREE.Group();
      const board = panelMesh({
        title: BOARDS.photos.title,
        kicker: BOARDS.photos.kicker,
        body: `${BOARDS.photos.body}\n${TRANS_PHOTOS.length ? `걸린 사진 ${TRANS_PHOTOS.length}장` : TABS_TEXT.photoEmpty}`,
        color: TRANS_LOBBY_COLOR,
        width: 4.2,
        ratio: 0.6
      });
      board.position.set(0, 2.7, -D / 2 + 0.06 - (-D / 2 + 2.8));
      ph.add(board);
      kit.station({ id: 'photos', title: BOARDS.photos.title, pos: [px, -D / 2 + 2.8], object: ph, pedestal: 'none', size: 0.8, collide: 0, reach: 2.6, bubbleY: 1.6, spot: false, verb: BOARDS.photos.verb, experience: new TabsExperience(this, 2) });
      kit.spot({ target: [px, 2.7, -D / 2 + 0.2], from: [px, H - 0.2, -D / 2 + 3.6], intensity: 40, angle: 0.5, color: 0xfff6ea, cone: false });
    }

    // ── 입구: 「수송 기술이란」 판(왼쪽) · 조작법 판(오른쪽) ──
    const entranceBoard = (x: number, z: number, rot: number, makeFace: () => THREE.Object3D, bw: number, legY: number): void => {
      const k = new THREE.Group();
      k.add(makeFace());
      const legM = darkMetal();
      for (const sx of [-bw / 2 + 0.2, bw / 2 - 0.2]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, legY, 0.06), legM);
        leg.position.set(sx, legY / 2, -0.03);
        k.add(leg);
      }
      k.position.set(x, 0, z);
      k.rotation.y = rot;
      kit.root.add(k);
      kit.collider.addBox(x, z, bw / 2 + 0.05, 0.15, rot);
    };
    {
      const bw = 2.9;
      const bh = (bw * 1000) / 1600;
      entranceBoard(
        -6.4,
        15.9,
        0.9,
        () => {
          const g = new THREE.Group();
          const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), boardMat(frameTexture(bright), bright, 0.9));
          face.position.set(0, 0.9 + bh / 2, 0.03);
          face.userData.noAO = true;
          g.add(face);
          const back = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.1, bh + 0.1, 0.04), darkMetal({ color: 0x1f3a2a, rough: 0.35 }));
          back.position.set(0, 0.9 + bh / 2, 0);
          g.add(back);
          mergeStatic(g);
          return g;
        },
        bw,
        0.9
      );
      kit.spot({ target: [-6.4, 1.8, 15.9], from: [-4.6, H - 0.3, 14.2], intensity: 55, angle: 0.42, color: 0xfff6ea, cone: false });
    }
    entranceBoard(
      6.4,
      15.9,
      -0.9,
      () => {
        const board = panelMesh({ title: TEXT.controls.title, body: TEXT.controls.lines.join('\n'), kicker: TEXT.controls.kicker, color: TRANS_LOBBY_COLOR, width: 2.3, ratio: 0.82 });
        board.position.y = 1.85;
        return board;
      },
      2.3,
      0.95
    );

    // ── 안내 로봇 ──
    const robot = guideRobot(TRANS_LOBBY_COLOR, 0xd8ffe6);
    this.minis.push(robot);
    robot.object.rotation.y = Math.PI * 0.9;
    kit.spot({ target: [3.3, 0.9, 15.4], from: [2.6, H - 0.4, 17.2], intensity: 70, angle: 0.22, cone: true, coneOpacity: 0.06 });
    kit.talk({ id: 'guide', title: TEXT.robot.name, pos: [3.3, 15.4], object: robot.object, collide: 0.45, reach: 2.2, experience: new GuideExperience(this, robot.object), bubbleY: 1.7 });

    // ── 조명 ──
    kit.spot({ target: [0, 0.5, 0], from: [3, H - 0.2, 6], intensity: 260, angle: 0.75, shadow: true, cone: false });
    kit.spot({ target: [0, 0.5, -9], from: [-3, H - 0.2, -3], intensity: 220, angle: 0.7, shadow: true, cone: false });
    for (const L of LANES) kit.spot({ target: [LANE_X[L.id], 0.4, 4], from: [LANE_X[L.id], H - 0.2, 9], intensity: 70, angle: 0.55, color: 0xfff4e6, cone: false });

    mergeStatic(statics);
    mergeKitPanels(kit.root, 'lobby:panels');
    mergeLobbyDoors(kit, room.doors, [facade]);
    this.updaters.push(ceilingHider(kit, H));
    kit.spawn(0, 17.0, Math.PI);
  }

  /** from(바닥) → 문 앞까지 빛 점 길 + 문 앞 빛 웅덩이. 만든 것은 group 아래에 */
  lightDoor(group: THREE.Group, f: { x: number; z: number }, from: THREE.Vector3, color: number): { path: FlowDots; pulse: THREE.Mesh } {
    const to = new THREE.Vector3(f.x, 0.08, f.z);
    // 갈래 사이 길(가로줄 방향)로 꺾어 가기: from → 문과 같은 z 의 통로 → 문 앞
    const corridorX = Math.sign(f.x) * 8.3;
    const pts = [from, new THREE.Vector3((from.x + corridorX) / 2, 0.08, from.z), new THREE.Vector3(corridorX, 0.08, (from.z + f.z) / 2), to];
    const path = new FlowDots(new THREE.CatmullRomCurve3(pts), { count: 52, color, size: 0.16, speed: 3 });
    group.add(path);
    const pulse = lightPool(2.0, color, 0.9);
    pulse.position.set(f.x, 0.02, f.z);
    group.add(pulse);
    return { path, pulse };
  }

  /** 안내 로봇: 플레이어 → 관 문(닫힌 문이면 문 자리)까지 빛 점 길(14초) */
  guideTo(id: string): void {
    const kit = this.kit;
    const f = this.fronts.get(id);
    if (!kit || !f) return;
    this.clearGuide();
    const p = kit.playerPos();
    const from = new THREE.Vector3(p.x, 0.08, p.z);
    const corridorX = Math.sign(f.x) * 8.3;
    const pts = [from, new THREE.Vector3(corridorX, 0.08, Math.min(p.z, POWER_Z + 1.2)), new THREE.Vector3(corridorX, 0.08, f.z + 0.4), new THREE.Vector3(f.x, 0.08, f.z)];
    const dots = new FlowDots(new THREE.CatmullRomCurve3(pts), { count: 80, color: hallColor(id), size: 0.2, speed: 3.2 });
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
    for (const u of this.updaters) u(dt, t);
    if (this.guide) {
      this.guide.dots.update(dt);
      if (t > this.guide.until) this.clearGuide();
    }
  }

  dispose(): void {
    this.clearGuide();
    this.minis = [];
    this.updaters = [];
    this.kit = null;
  }
}

export function createTransLobby(): Hall {
  return new TransLobby();
}
