// 제조기술 박물관 로비(docs/tech-manu-plan.md, docs/tech-text/manu/lobby.md, 판정 docs/tech-text/manu/_rulings.md).
// 수송 로비와 같은 틀(길쭉한 네모 홀, 남쪽 = 입구, 북쪽으로 걸어 들어갈수록 요즘)에 공장 바닥 꼴을 입혔다.
//  - 가운데: 방을 따라 길게 놓인 **컨베이어 띠 두 줄** = 두 갈래 연표(서쪽 = 재료의 길, 동쪽 = 만드는 방법의 길).
//    갈래마다 사건 10개가 같은 간격(2.5 m)으로 띠 위 받침(팔레트)에 미니어처로 놓이고, 띠 바깥쪽에 선 카드(연도·이름·한 줄)가 가운데 통로를 본다.
//    카드는 같은 간격이라 겹치지 않는다(시간 간격은 고르지 않다 — 문 위 글에 밝힘). 띠 끝의 굴림통만 천천히 돌고, 띠와 모형은 멈춰 있어
//    모형이 카드에서 떨어져 흘러가지 않는다. 통로 쪽 띠 옆판에 사건마다 연도 글.
//    연표 첫머리 문(「만드는 길, 두 갈래」)에서 「연표 / 발명가 / 사진 출처」 세 탭 창(공용 src/tech/shared/lobbyTabs.ts)을 연다.
//  - 입구: 「제조 기술이란」 판(교과서 뜻풀이 + 재료를 다루는 네 가지 방법 + 제품 개발 과정), 조작법 판, 안내 로봇, 바닥 띠 「손에서 기계로」.
//  - 서쪽 벽 문 1~3, 동쪽 벽 문 4~6. 문마다 옆에 미니어처 받침과 요약 판. 아직 열리지 않은 관은 닫힌 문(「준비 중」)만 짓는다.
//  - 북쪽 벽: 「그때 → 지금」 견줌 벽 세 칸, 서쪽에 발명가와 장인 판(이름과 한 일, 초상 없음), 동쪽에 사진 출처 판.
// 그리기 호출을 줄이려고: 미니어처·받침·띠 틀·카드 기둥·문 옆 받침은 재질 묶음(Pal)을 함께 쓰고 한 번에 mergeStatic,
// 카드와 갈래 머리판·닫힌 문 이름판은 그림 한 장(아틀라스).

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
import { MANU_HALLS, MANU_LOBBY_COLOR, MANU_SPARK, isManuHallOpen, manuHallInfo } from './registry';
import { BAND, BOARDS, COMPARE, EVENTS, INVENTORS, LANES, NAMELESS, TABS_TEXT, TEXT, type Lane, type MiniKey } from './lobbyData';
import { MANU_PHOTOS } from './photos';
import * as M from './minis';
import { Pal } from './minis';

// ───────── 방 치수 ─────────
const W = 22;
const D = 40;
const H = 7;
/** 띠 가운데 x(서쪽 = 재료, 동쪽 = 방법) */
const LANE_X: Record<Lane, number> = { mat: -3.2, way: 3.2 };
const BELT_W = 1.0;
const BELT_TOP = 0.78;
/** 띠의 남쪽 끝·북쪽 끝 */
const BELT_S = 11.6;
const BELT_N = -13.8;
const BELT_L = BELT_S - BELT_N;
/** 사건 자리: 갈래 안 차례 j 의 z */
const SLOT_Z0 = 10.2;
const SLOT_DZ = 2.5;
/** 카드: 띠 가운데에서 바깥쪽으로 */
const CARD_OUT = 1.0;
const CARD_Y = 1.75;
const CARD_W = 1.3;
const CARD_H = 0.81;
const HEAD_Z = 12.15;
const GATE_Z = 12.9;
const BAND_Z = 14.45;
const BAND_D = 1.3;
const BAND_X0 = -8;
const BAND_X1 = 8;
/** 옆벽 문 자리(남쪽 +): 서쪽 = 문 1~3, 동쪽 = 문 4~6 */
const DOOR_Z = [7, -1, -9];
const DOOR_W = 2.6;
const DOOR_H = 3.6;
/** 안내 빛 길이 지나는 바깥 통로 x */
const CORRIDOR_X = 6.6;

/** 사건 i 의 갈래 안 차례 */
const LANE_IDX: number[] = (() => {
  const n: Record<Lane, number> = { mat: 0, way: 0 };
  return EVENTS.map((e) => n[e.lane]++);
})();
const slotZ = (j: number): number => SLOT_Z0 - j * SLOT_DZ;
/** 통로 쪽(띠 가운데에서 통로로 가는 x 방향 부호) */
const aisleSide = (l: Lane): number => -Math.sign(LANE_X[l]);
/** 미니어처 자리(띠 가운데)·카드 자리(띠 바깥쪽) */
const miniPos = (i: number): [number, number] => [LANE_X[EVENTS[i]!.lane], slotZ(LANE_IDX[i]!)];
const cardPos = (i: number): [number, number] => {
  const l = EVENTS[i]!.lane;
  return [LANE_X[l] - aisleSide(l) * CARD_OUT, slotZ(LANE_IDX[i]!)];
};

const hallColor = (id: string | null | undefined): number => MANU_HALLS.find((h) => h.id === id)?.color ?? MANU_LOBBY_COLOR;
const laneColor = (l: Lane): number => LANES.find((x) => x.id === l)!.color;

/** 문 i(0~5)의 벽·벽 위 자리 */
function doorWall(i: number): { wall: Wall; offset: number; x: number; rotY: number; inward: number } {
  const west = i < 3;
  return { wall: west ? 'w' : 'e', offset: DOOR_Z[i % 3]!, x: west ? -W / 2 : W / 2, rotY: west ? Math.PI / 2 : -Math.PI / 2, inward: west ? 1 : -1 };
}

const MINI: Record<MiniKey, (c: number, P: Pal) => Mini> = {
  handaxe: M.miniHandaxe,
  combPot: M.miniCombPot,
  bronze: M.miniBronze,
  bloomery: M.miniBloomery,
  celadon: M.miniCeladon,
  converter: M.miniConverter,
  plastic: M.miniPlastic,
  wafer: M.miniWafer,
  carbon: M.miniCarbon,
  graphene: M.miniGraphene,
  groundAxe: M.miniGroundAxe,
  mold: M.miniMold,
  forge: M.miniForge,
  loom: M.miniLoom,
  jenny: M.miniJenny,
  lathe: M.miniLathe,
  line: M.miniLine,
  nc: M.miniNC,
  robotArm: M.miniRobotArm,
  printer: M.miniPrinter
};
/** 문 옆 미니어처(관의 기둥 발명품, registry 의 mini 와 같은 것을 같은 재질 묶음으로) */
const DOOR_MINI: Record<string, (c: number, P: Pal) => Mini> = {
  fire: M.miniBloomery,
  craft: M.miniLoom,
  machine: M.miniLathe,
  mass: M.miniConverter,
  chip: M.miniNC,
  new: M.miniPrinter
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
/** 머리글 강조색(밝은 화면은 짙은 주황, 어두운 화면은 밝은 주황) */
const accent = (bright: boolean): string => (bright ? '#a8500e' : '#ffb26a');

/** 판 그림을 비추는 재질(밝은 전시장도 글이 옅어지지 않게 조금 스스로 빛남) */
function boardMat(t: THREE.Texture, bright: boolean, k = 1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: (bright ? 0.1 : 0.75) * k, roughness: 0.65 });
}
/** 판 테두리 */
function boardFrame(g: CanvasRenderingContext2D, w: number, h: number, bright: boolean): void {
  g.fillStyle = bright ? '#f8f7f3' : '#15171a';
  roundRect(g, 0, 0, w, h, 30);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = hex(MANU_SPARK);
  roundRect(g, 5, 5, w - 10, h - 10, 28);
  g.stroke();
}

// ───────── 띠 옆판 그림(통로 쪽, 사건마다 연도) ─────────

/** 띠 옆판: 캔버스 x = 띠 길이 방향. 통로에서 보면 글이 바로 읽히도록 u 의 방향을 갈래마다 맞춘다 */
const SKIRT_H = 0.3;
function skirtTexture(lane: Lane, bright: boolean): THREE.CanvasTexture {
  const cw = 8192;
  const ch = 112;
  const [c, g] = canvas(cw, ch);
  // 서쪽 띠(통로 = +x 쪽)의 옆판은 +x 를 보므로 u 가 남쪽 → 북쪽, 동쪽 띠는 북쪽 → 남쪽
  const uOf = (z: number): number => (lane === 'mat' ? (BELT_S - z) / BELT_L : (z - BELT_N) / BELT_L);
  g.fillStyle = bright ? '#4a4f56' : '#24272c';
  g.fillRect(0, 0, cw, ch);
  // 위·아래 갈래색 줄
  g.fillStyle = hex(laneColor(lane));
  g.fillRect(0, 0, cw, 10);
  g.fillRect(0, ch - 8, cw, 8);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  EVENTS.forEach((e, i) => {
    if (e.lane !== lane) return;
    const x = uOf(slotZ(LANE_IDX[i]!)) * cw;
    let size = 62;
    g.font = `900 ${size}px ${FONT}`;
    while (g.measureText(e.year).width > 2.2 * (cw / BELT_L) && size > 34) g.font = `900 ${(size -= 4)}px ${FONT}`;
    const tw = g.measureText(e.year).width + 40;
    g.fillStyle = bright ? '#fbf6ea' : '#f2ede0';
    roundRect(g, x - tw / 2, 18, tw, ch - 34, 14);
    g.fill();
    g.fillStyle = '#16140f';
    g.fillText(e.year, x, ch / 2 + 2);
  });
  return tex(c);
}

/** 띠 윗면(고무 띠 + 가로 마디) */
function beltMat(bright: boolean): THREE.MeshStandardMaterial {
  const [c, g] = canvas(64, 256);
  g.fillStyle = bright ? '#3b3f45' : '#202327';
  g.fillRect(0, 0, 64, 256);
  g.fillStyle = bright ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.07)';
  for (let y = 0; y < 256; y += 32) g.fillRect(0, y, 64, 4);
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, BELT_L * 2.4);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0.1 });
}

/** 굴림통(줄무늬가 보여 도는 것이 보임) */
function drumMat(): THREE.MeshStandardMaterial {
  const [c, g] = canvas(256, 32);
  g.fillStyle = '#9aa1a8';
  g.fillRect(0, 0, 256, 32);
  g.fillStyle = '#e8862a';
  for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 22, 32);
  const t = tex(c);
  return new THREE.MeshStandardMaterial({ map: t, metalness: 0.6, roughness: 0.35 });
}

// ───────── 카드 아틀라스(사건 카드 20 + 갈래 머리판 2 + 닫힌 문 이름판 6) ─────────

const CELL_W = 640;
const CELL_H = 400;
const ATLAS_COLS = 6;
const ATLAS_ROWS = 5;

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
    let size = 60;
    g.font = `900 ${size}px ${FONT}`;
    const yearRoom = CELL_W - (e.korea ? 230 : 70);
    while (g.measureText(e.year).width > yearRoom && size > 32) g.font = `900 ${(size -= 4)}px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(e.year, x + 34, y + 22 + (60 - size) / 2);
    if (e.korea) {
      g.font = `800 30px ${FONT}`;
      const tw = g.measureText(TABS_TEXT.koreaTag).width + 30;
      g.fillStyle = 'rgba(255,255,255,0.94)';
      roundRect(g, x + CELL_W - 36 - tw, y + 30, tw, 46, 23);
      g.fill();
      g.fillStyle = bright ? '#7a3c08' : '#7a3c08';
      g.fillText(TABS_TEXT.koreaTag, x + CELL_W - 36 - tw + 15, y + 37);
    }
    g.font = `900 52px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(e.title, x + 34, y + 116);
    g.font = `700 35px ${FONT}`;
    g.fillStyle = dim;
    let yy = y + 186;
    for (const l of wrapText(g, e.line, CELL_W - 70).slice(0, 3)) {
      g.fillText(l, x + 34, yy);
      yy += 44;
    }
    g.font = `800 27px ${FONT}`;
    g.fillStyle = bright ? '#2a2c30' : '#e8e2d2';
    const hn = MANU_HALLS.find((h) => h.id === e.hall)?.name ?? '';
    const hc = hallColor(e.hall);
    g.fillStyle = hex(hc);
    roundRect(g, x + 34, y + CELL_H - 60, 14, 30, 4);
    g.fill();
    g.fillStyle = bright ? '#2a2c30' : '#e8e2d2';
    g.fillText(`→ ${hn}`, x + 58, y + CELL_H - 60);
  });
  // 갈래 머리판
  LANES.forEach((L, j) => {
    const [x, y] = cell(EVENTS.length + j);
    frame(x, y, L.color);
    g.fillStyle = hex(L.color);
    g.fillRect(x + 8, y + CELL_H - 54, CELL_W - 16, 18);
    g.textAlign = 'center';
    let size = 96;
    g.font = `900 ${size}px ${FONT}`;
    while (g.measureText(L.name).width > CELL_W - 70 && size > 50) g.font = `900 ${(size -= 4)}px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(L.name, x + CELL_W / 2, y + 48);
    g.font = `800 31px ${FONT}`;
    g.fillStyle = dim;
    let yy = y + 178;
    for (const l of wrapText(g, L.sub, CELL_W - 80).slice(0, 4)) {
      g.fillText(l, x + CELL_W / 2, yy);
      yy += 42;
    }
    g.textAlign = 'left';
  });
  // 닫힌 문 이름판(어두운 판 + 흰 글)
  MANU_HALLS.forEach((h, i) => {
    const [x, y] = cell(EVENTS.length + LANES.length + i);
    g.fillStyle = '#1b1f26';
    roundRect(g, x + 4, y + 4, CELL_W - 8, CELL_H - 8, 20);
    g.fill();
    g.fillStyle = hex(h.color);
    g.fillRect(x + 4, y + CELL_H - 30, CELL_W - 8, 10);
    g.textAlign = 'center';
    g.font = `800 46px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(`${i + 1}관`, x + CELL_W / 2, y + 34);
    let size = 100;
    g.font = `900 ${size}px ${FONT}`;
    while (g.measureText(h.short).width > CELL_W - 60 && size > 50) g.font = `900 ${(size -= 6)}px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(h.short, x + CELL_W / 2, y + 100 + (100 - size) / 2);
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

/** 「제조 기술이란」 판 1600 × 1120: 뜻풀이 + 네 가지 방법 + 제품 개발 과정(평가해 고치면 설계로 되돌아가는 화살표) */
const FRAME_W = 1600;
const FRAME_H = 1120;
function frameTexture(bright: boolean): THREE.CanvasTexture {
  const F = TEXT.frame;
  const [c, g] = canvas(FRAME_W, FRAME_H);
  const ink = bright ? '#14130e' : '#f7f5ee';
  boardFrame(g, FRAME_W, FRAME_H, bright);
  g.textBaseline = 'top';
  g.font = `800 32px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(F.kicker, 70, 50);
  g.font = `900 72px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.title, 70, 92);
  g.font = `700 33px ${FONT}`;
  let y = 194;
  for (const line of F.lines) {
    for (const l of wrapText(g, line, FRAME_W - 140)) {
      g.fillText(l, 70, y);
      y += 46;
    }
    y += 8;
  }
  // 네 가지 방법
  const top = Math.max(y + 14, 430);
  const gap = 28;
  const bw = (FRAME_W - 140 - gap * 3) / 4;
  const bh = 262;
  const cols = [0xd0542c, 0x3f9a84, 0xb8892e, 0x8a5fd2];
  F.steps.forEach((st, i) => {
    const x = 70 + i * (bw + gap);
    const col = cols[i]!;
    g.fillStyle = bright ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
    roundRect(g, x, top, bw, bh, 22);
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = hex(col);
    roundRect(g, x, top, bw, bh, 22);
    g.stroke();
    g.textAlign = 'center';
    g.font = `900 50px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(st.verb, x + bw / 2, top + 22);
    g.font = `700 28px ${FONT}`;
    let yy = top + 92;
    for (const l of wrapText(g, st.what, bw - 36).slice(0, 2)) {
      g.fillText(l, x + bw / 2, yy);
      yy += 36;
    }
    g.font = `800 27px ${FONT}`;
    g.fillStyle = bright ? '#2a2c30' : '#e8e2d2';
    const ex = wrapText(g, `${F.exLabel}: ${st.ex}`, bw - 36).slice(0, 2);
    let ey = Math.max(yy + 12, top + bh - 22 - ex.length * 34);
    for (const l of ex) {
      g.fillText(l, x + bw / 2, ey);
      ey += 34;
    }
    g.textAlign = 'left';
  });
  // 제품 개발 과정
  let dy = top + bh + 34;
  g.font = `900 38px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.devTitle, 70, dy);
  dy += 58;
  const n = F.dev.length;
  const agap = 52;
  const dw = (FRAME_W - 140 - agap * (n - 1)) / n;
  const dh = 74;
  const boxX = (k: number): number => 70 + k * (dw + agap);
  F.dev.forEach((s, k) => {
    const x = boxX(k);
    g.fillStyle = hex(MANU_SPARK);
    roundRect(g, x, dy, dw, dh, 18);
    g.fill();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 34px ${FONT}`;
    g.fillStyle = '#1a1208';
    g.fillText(s, x + dw / 2, dy + dh / 2 + 1);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    if (k < n - 1) {
      const ax = x + dw + agap / 2;
      g.fillStyle = ink;
      g.beginPath();
      g.moveTo(ax + 16, dy + dh / 2);
      g.lineTo(ax - 12, dy + dh / 2 - 18);
      g.lineTo(ax - 12, dy + dh / 2 + 18);
      g.closePath();
      g.fill();
    }
  });
  // 되돌아가는 화살표: 시제품(2) 아래 → 설계(1) 아래
  {
    const x2 = boxX(2) + dw / 2;
    const x1 = boxX(1) + dw / 2;
    const yb = dy + dh;
    g.strokeStyle = hex(MANU_SPARK);
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(x2, yb + 4);
    g.lineTo(x2, yb + 40);
    g.lineTo(x1, yb + 40);
    g.lineTo(x1, yb + 18);
    g.stroke();
    g.fillStyle = hex(MANU_SPARK);
    g.beginPath();
    g.moveTo(x1, yb + 4);
    g.lineTo(x1 - 14, yb + 24);
    g.lineTo(x1 + 14, yb + 24);
    g.closePath();
    g.fill();
    g.font = `700 28px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(F.devBack, x2 + 24, yb + 22);
    dy = yb + 74;
  }
  g.font = `700 29px ${FONT}`;
  g.fillStyle = ink;
  for (const l of wrapText(g, F.example, FRAME_W - 140)) {
    g.fillText(l, 70, dy);
    dy += 40;
  }
  return tex(c);
}

/** 바닥 띠 「손에서 기계로」: 머리 칸 + 네 칸 + 칸 사이 화살표. 캔버스 위 = 북쪽 */
function bandTexture(bright: boolean): THREE.CanvasTexture {
  const len = BAND_X1 - BAND_X0;
  const Wc = 4096;
  const Hc = Math.round((Wc * BAND_D) / len);
  const pxm = Wc / len;
  const [c, g] = canvas(Wc, Hc);
  g.fillStyle = bright ? '#efeeea' : '#17181b';
  g.fillRect(0, 0, Wc, Hc);
  const head = 2.4 * pxm;
  const cw = (Wc - head) / BAND.length;
  g.fillStyle = hex(MANU_SPARK);
  g.fillRect(0, 0, head - 6, Hc);
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillStyle = '#1a1208';
  g.font = `900 60px ${FONT}`;
  g.fillText('손에서', head / 2, Hc * 0.34);
  g.fillText('기계로', head / 2, Hc * 0.68);
  BAND.forEach((p, i) => {
    const x = head + i * cw;
    const col = hallColor(p.halls[0]);
    g.fillStyle = bright ? '#ffffff' : '#202226';
    g.fillRect(x + 10, 10, cw - 20, Hc - 20);
    g.fillStyle = hex(col);
    g.fillRect(x + 10, 10, 14, Hc - 20);
    g.textAlign = 'left';
    g.font = `900 52px ${FONT}`;
    g.fillStyle = bright ? '#121310' : '#ffffff';
    g.fillText(`${i + 1}. ${p.title}`, x + 44, 54);
    g.font = `700 31px ${FONT}`;
    g.fillStyle = bright ? '#26282a' : '#e6e8e4';
    let yy = 116;
    for (const l of wrapText(g, p.line, cw - 80).slice(0, 3)) {
      g.fillText(l, x + 44, yy);
      yy += 40;
    }
    g.font = `800 28px ${FONT}`;
    g.fillStyle = bright ? '#2a2c30' : '#e8e2d2';
    g.fillText(`→ ${p.hallName}`, x + 44, Hc - 46);
    if (i < BAND.length - 1) {
      const ax = x + cw - 10;
      g.fillStyle = hex(MANU_SPARK);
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
  g.fillStyle = bright ? '#f8f7f3' : '#15171a';
  roundRect(g, 0, 0, 2048, 240, 26);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = hex(MANU_SPARK);
  roundRect(g, 5, 5, 2038, 230, 22);
  g.stroke();
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.font = `900 92px ${FONT}`;
  g.fillStyle = bright ? '#14130e' : '#ffffff';
  g.fillText(TEXT.timeline.gate, 1024, 80);
  g.font = `700 38px ${FONT}`;
  g.fillStyle = bright ? '#26282c' : '#e2e0da';
  let s = `${TEXT.timeline.gateSub} · ${NOTE.scale}`;
  while (g.measureText(s).width > 1960 && s.length > 10) s = s.slice(0, -1);
  g.fillText(s, 1024, 178);
  return tex(c);
}

/** 그때 → 지금 벽(2400 × 1000): 세 칸, 칸마다 막대(같은 칸 안에서만 같은 눈금) */
function compareTexture(bright: boolean): THREE.CanvasTexture {
  const Wc = 2400;
  const Hc = 1000;
  const [c, g] = canvas(Wc, Hc);
  const ink = bright ? '#14130e' : '#f7f5ee';
  const sp = hex(MANU_SPARK);
  boardFrame(g, Wc, Hc, bright);
  g.textBaseline = 'top';
  g.fillStyle = sp;
  g.fillRect(70, 58, 14, 84);
  g.font = `900 80px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(COMPARE.title, 104, 56);
  g.font = `700 36px ${FONT}`;
  let y = 160;
  for (const l of wrapText(g, COMPARE.head, Wc - 180)) {
    g.fillText(l, 104, y);
    y += 42;
  }
  const top = 260;
  const n = COMPARE.cells.length;
  const cw = (Wc - 140 - (n - 1) * 40) / n;
  COMPARE.cells.forEach((cell, i) => {
    const x = 70 + i * (cw + 40);
    const hc = hallColor(cell.hall);
    g.fillStyle = bright ? 'rgba(240,138,36,0.08)' : 'rgba(255,178,106,0.07)';
    roundRect(g, x, top, cw, Hc - top - 50, 24);
    g.fill();
    g.fillStyle = hex(hc);
    g.fillRect(x, top + 24, 10, 60);
    g.font = `900 46px ${FONT}`;
    g.fillStyle = ink;
    let yy = top + 26;
    for (const l of wrapText(g, `${i + 1}  ${cell.title}`, cw - 56)) {
      g.fillText(l, x + 30, yy);
      yy += 54;
    }
    yy = Math.max(yy + 14, top + 100);
    const max = Math.max(...cell.bars.map((b) => b.value));
    const bw = cw - 60;
    for (const b of cell.bars) {
      g.font = `800 33px ${FONT}`;
      g.fillStyle = ink;
      g.fillText(b.label, x + 30, yy);
      yy += 42;
      const len = Math.max(14, (b.value / max) * (bw - 10));
      const gr = g.createLinearGradient(x + 30, 0, x + 30 + bw, 0);
      gr.addColorStop(0, '#f6c690');
      gr.addColorStop(1, sp);
      g.fillStyle = gr;
      roundRect(g, x + 30, yy, len, 36, 10);
      g.fill();
      g.font = `900 33px ${FONT}`;
      const tw = g.measureText(b.short).width;
      const inside = !(x + 30 + len + 12 + tw < x + cw - 16);
      g.fillStyle = inside ? '#1a1208' : ink;
      g.fillText(b.short, inside ? x + 30 + len - tw - 14 : x + 30 + len + 12, yy + 3);
      yy += 58;
    }
    if (cell.tag) {
      g.font = `800 28px ${FONT}`;
      const tw = g.measureText(cell.tag).width + 30;
      g.fillStyle = bright ? 'rgba(168,80,14,0.16)' : 'rgba(255,178,106,0.2)';
      roundRect(g, x + 30, yy, tw, 42, 21);
      g.fill();
      g.fillStyle = accent(bright);
      g.fillText(cell.tag, x + 45, yy + 7);
      yy += 56;
    }
    g.font = `700 32px ${FONT}`;
    g.fillStyle = ink;
    for (const l of wrapText(g, cell.text, cw - 60)) {
      if (yy > Hc - 96) break;
      g.fillText(l, x + 30, yy);
      yy += 43;
    }
  });
  return tex(c);
}

/** 발명가와 장인 판(2000 × 1800): 맨 위 「이름이 남지 않은 장인들의 기술」 + 두 칸, 이름·해·한 일(초상 없음) */
const INV_W = 2000;
const INV_H = 1800;
function inventorsTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(INV_W, INV_H);
  const ink = bright ? '#14130e' : '#f7f5ee';
  boardFrame(g, INV_W, INV_H, bright);
  g.textBaseline = 'top';
  g.font = `800 32px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(BOARDS.inventors.kicker, 60, 42);
  g.font = `900 66px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(BOARDS.inventors.title, 60, 82);
  // 이름 없는 장인들
  g.fillStyle = bright ? 'rgba(240,138,36,0.12)' : 'rgba(255,178,106,0.1)';
  roundRect(g, 60, 172, INV_W - 120, 150, 20);
  g.fill();
  g.font = `900 36px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(NAMELESS.title, 90, 188);
  g.font = `700 28px ${FONT}`;
  let ny = 236;
  for (const l of wrapText(g, NAMELESS.text, INV_W - 180).slice(0, 2)) {
    g.fillText(l, 90, ny);
    ny += 38;
  }
  const half = Math.ceil(INVENTORS.length / 2);
  const colW = (INV_W - 160) / 2;
  INVENTORS.forEach((v, i) => {
    const col = i < half ? 0 : 1;
    const row = col ? i - half : i;
    const x = 60 + col * (colW + 40);
    const y = 352 + row * 143;
    g.fillStyle = hex(hallColor(v.hall));
    g.fillRect(x, y + 6, 8, 120);
    g.font = `900 32px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(v.name, x + 24, y);
    g.font = `800 28px ${FONT}`;
    g.fillStyle = accent(bright);
    g.textAlign = 'right';
    g.fillText(v.year, x + colW, y + 4);
    g.textAlign = 'left';
    g.font = `600 26px ${FONT}`;
    g.fillStyle = ink;
    let yy = y + 44;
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
    private lobby: ManuLobby,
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
        photos: MANU_PHOTOS,
        halls: MANU_HALLS.map((h) => ({ id: h.id, name: h.name, short: h.short, color: h.color })),
        text: TABS_TEXT,
        color: MANU_SPARK
      },
      {
        tab: (t) => this.setTab(t),
        event: (i) => this.select(i),
        inventor: (i) => this.lightHall(INVENTORS[i]?.hall ?? null, true)
      }
    );
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 8, 40), emissive(0xffffff, 5));
    ring.rotation.x = Math.PI / 2;
    this.marker.add(ring);
    this.beam = lightCone(2.0, 0.45, 0xffffff, 0.45, 0.3);
    this.beam.rotation.x = Math.PI;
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
    this.x?.focus({ pos: [0, narrow ? 11 : 9, narrow ? 17 : 15.5], target: [0, 0.8, -2.5] }, dur);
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
    const ev = EVENTS[i]!;
    const [mx, mz] = miniPos(i);
    const side = aisleSide(ev.lane);
    const narrow = x.layer.clientWidth < 760;
    const k = narrow ? 1.35 : 1;
    // 통로 쪽 비스듬히 남쪽에서: 띠 위 모형과 그 뒤 카드가 함께 보이게
    // 카메라는 갈래 머리판(HEAD_Z)보다 안쪽에 — 첫 카드 앞을 머리판이 가리지 않게
    x.focus({ pos: [mx + side * 2.4 * k, 1.75 + 0.5 * k, Math.min(mz + 1.8 * k, HEAD_Z - 0.45)], target: [mx - side * 0.35, 1.25, mz] }, first ? 1.1 : 0.8);
    const c = laneColor(ev.lane);
    this.marker.position.set(mx, BELT_TOP + 0.06, mz);
    ((this.marker.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).emissive.set(c);
    ((this.beam!.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color).set(c);
    this.lightHall(ev.hall, false, new THREE.Vector3(mx + side * 1.0, 0.08, mz));
  }

  /** 관 문까지 빛 점 길(from 이 없으면 연표 첫머리). look: 카메라를 그 문 쪽으로 */
  private lightHall(id: string | null, look: boolean, from?: THREE.Vector3): void {
    this.clearPath();
    const f = id ? this.lobby.fronts.get(id) : undefined;
    const x = this.x;
    if (!f || !x) return;
    const start = from ?? new THREE.Vector3(0, 0.08, GATE_Z + 0.6);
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

// ───────── 체험: 견줌 벽 · 손에서 기계로 띠 ─────────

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

class BandExperience implements Experience {
  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.band.title, TEXT.museum);
    x.panel.text(TEXT.band.head);
    const list = document.createElement('ol');
    list.className = 'tt-pow';
    for (const p of BAND) {
      const li = document.createElement('li');
      li.style.setProperty('--tm-hc', css(hallColor(p.halls[0])));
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
    x.focus({ pos: [0, narrow ? 9 : 6.5, BAND_Z + (narrow ? 6.5 : 4.4)], target: [0, 0, BAND_Z - 0.3] }, 1.0);
    x.setOrbitLimits(3, 14);
  }
  update(): void {}
  exit(): void {}
}

// ───────── 체험: 안내 로봇 ─────────

class GuideExperience implements Experience {
  constructor(
    private lobby: ManuLobby,
    private robot: THREE.Object3D
  ) {}
  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.robot.name, TEXT.museum);
    x.panel.text([TEXT.robot.hello, TEXT.robot.timeline, TEXT.robot.compare, TEXT.robot.doors]);
    x.panel.text([TEXT.doors.first, TEXT.robot.pick], 'mk-exp-small');
    const list = document.createElement('div');
    list.className = 'mk-exp-halls';
    MANU_HALLS.forEach((h, i) => {
      const open = isManuHallOpen(h.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.style.setProperty('--mk-hc', css(h.color));
      b.innerHTML = `<strong></strong><small></small>`;
      b.querySelector('strong')!.textContent = `${i + 1}관 · ${h.name}${open ? '' : ` · ${TEXT.soonTag}`}`;
      const info = manuHallInfo(h.id);
      b.querySelector('small')!.textContent = `${h.blurb} · 무엇으로: ${info.material}`;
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

export class ManuLobby implements Hall {
  readonly id = 'lobby' as const;
  readonly name = TEXT.name;
  readonly color = MANU_LOBBY_COLOR;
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
    MANU_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      if (isManuHallOpen(h.id)) doors.push({ to: h.id, label: h.short, kicker: `${i + 1}관`, color: h.color, wall: dw.wall, offset: dw.offset, width: DOOR_W, height: DOOR_H });
    });
    doors.push({ to: 'home', label: TEXT.exitLabel, kicker: TEXT.exitKicker, color: 0xe8dcc8, wall: 's', offset: 0, width: 2.4, height: 3.4, verb: TEXT.exitVerb });
    const room = kit.room({ shape: 'rect', width: W, depth: D, height: H, color: MANU_SPARK, color2: MANU_LOBBY_COLOR, doors, reflect: 0.4, tile: 1.5, pillarEvery: 5 });
    this.doors = room.doors;
    for (const d of room.doors) if (d.spec.to !== 'home') this.fronts.set(d.spec.to, { x: d.front.x, z: d.front.z });
    kit.shadowBudget = 2;

    const atlas = buildAtlas(bright);
    const P = new Pal();
    const statics = new THREE.Group();
    kit.root.add(statics);
    const postM = P.get('post', () => darkMetal({ color: 0x2a2d31, rough: 0.35 }));
    const frameM = P.get('beltFrame', () => new THREE.MeshStandardMaterial({ color: bright ? 0x6f7882 : 0x3a4048, metalness: 0.6, roughness: 0.4 }));
    const palletM = P.get('pallet', () => new THREE.MeshStandardMaterial({ color: bright ? 0xb98d5a : 0x8a6640, roughness: 0.8 }));

    // ── 컨베이어 띠 두 줄 ──
    const cards = new THREE.Group();
    const belt = beltMat(bright);
    const drumM = drumMat();
    const drums: THREE.Mesh[] = [];
    for (const L of LANES) {
      const lx = LANE_X[L.id];
      const side = aisleSide(L.id);
      const zc = (BELT_S + BELT_N) / 2;
      // 띠 윗면
      const surf = new THREE.Mesh(new THREE.BoxGeometry(BELT_W, 0.04, BELT_L), belt);
      surf.position.set(lx, BELT_TOP - 0.02, zc);
      surf.receiveShadow = true;
      kit.root.add(surf);
      // 옆 틀(두 쪽) + 다리
      for (const s of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, SKIRT_H, BELT_L), frameM);
        rail.position.set(lx + s * (BELT_W / 2 + 0.03), BELT_TOP - SKIRT_H / 2 + 0.02, zc);
        rail.castShadow = rail.receiveShadow = true;
        statics.add(rail);
      }
      for (let z = BELT_S - 0.6; z > BELT_N + 0.3; z -= 2.5)
        for (const s of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, BELT_TOP - SKIRT_H + 0.02, 0.07), frameM);
          leg.position.set(lx + s * (BELT_W / 2 - 0.02), (BELT_TOP - SKIRT_H + 0.02) / 2, z);
          statics.add(leg);
          const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.16), postM);
          foot.position.set(lx + s * (BELT_W / 2 - 0.02), 0.01, z);
          statics.add(foot);
        }
      // 통로 쪽 옆판 그림(사건마다 연도)
      const sk = new THREE.Mesh(new THREE.PlaneGeometry(BELT_L, SKIRT_H - 0.02), boardMat(skirtTexture(L.id, bright), bright, bright ? 0.5 : 0.8));
      sk.position.set(lx + side * (BELT_W / 2 + 0.062), BELT_TOP - SKIRT_H / 2 + 0.02, zc);
      sk.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      sk.userData.noAO = true;
      kit.root.add(sk);
      // 갈래색 빛 줄(통로 쪽 윗모서리)
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, BELT_L), emissive(L.color, bright ? 1.4 : 3));
      edge.position.set(lx + side * (BELT_W / 2 + 0.05), BELT_TOP + 0.03, zc);
      kit.root.add(edge);
      // 띠 끝 굴림통(천천히 돈다 — 띠와 모형은 멈춰 있음)
      for (const z of [BELT_S, BELT_N]) {
        const geo = new THREE.CylinderGeometry(0.11, 0.11, BELT_W + 0.04, 24);
        geo.rotateZ(Math.PI / 2);
        const d = new THREE.Mesh(geo, drumM);
        d.position.set(lx, BELT_TOP - 0.11, z);
        d.castShadow = true;
        kit.root.add(d);
        drums.push(d);
        for (const s of [-1, 1]) {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.3), frameM);
          cap.position.set(lx + s * (BELT_W / 2 + 0.06), BELT_TOP - 0.13, z);
          statics.add(cap);
        }
      }
      kit.collider.addBox(lx - side * 0.25, zc, BELT_W / 2 + 0.55, BELT_L / 2 + 0.15, 0);
    }
    this.updaters.push((dt) => {
      for (const d of drums) d.rotation.x -= dt * 0.5;
    });
    // 통로 바닥의 노란 안전선(공장 통로 꼴)
    {
      const lines = new THREE.Group();
      const yM = bright ? new THREE.MeshStandardMaterial({ color: 0xe0b22a, roughness: 0.6 }) : emissive(0xe0b22a, 0.9);
      for (const sx of [-1, 1])
        for (let z = BELT_S - 0.3; z > BELT_N + 0.3; z -= 0.9) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.004, 0.55), yM);
          m.position.set(sx * 2.25, 0.004, z - 0.275);
          lines.add(m);
        }
      mergeStatic(lines);
      kit.root.add(lines);
    }

    // ── 사건: 띠 위 받침(팔레트) + 미니어처, 띠 바깥쪽 선 카드 ──
    EVENTS.forEach((e, i) => {
      const [mx, mz] = miniPos(i);
      const side = aisleSide(e.lane);
      const pal = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.72), palletM);
      pal.position.set(mx, BELT_TOP + 0.025, mz);
      pal.castShadow = pal.receiveShadow = true;
      statics.add(pal);
      const m = MINI[e.mini](hallColor(e.hall), P);
      // 모형의 앞(+x)이 통로를 보고 조금 남쪽으로 돌게
      m.object.rotation.y = side > 0 ? -0.5 : Math.PI + 0.5;
      m.object.updateMatrixWorld(true);
      const bx = new THREE.Box3().setFromObject(m.object);
      const span = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z);
      const hgt = bx.max.y - bx.min.y;
      const s = Math.min(0.66 / span, 0.56 / hgt);
      m.object.scale.multiplyScalar(s);
      m.object.updateMatrixWorld(true);
      bx.setFromObject(m.object);
      // 바닥(bbox 아래)을 받침 윗면에 — 띠에 박히지 않게
      m.object.position.set(mx - (bx.max.x + bx.min.x) / 2, BELT_TOP + 0.05 - bx.min.y + 0.002, mz - (bx.max.z + bx.min.z) / 2);
      statics.add(m.object);
      this.minis.push(m);
      // 카드: 띠 바깥쪽에 서서 통로를 봄
      const [cx, cz] = cardPos(i);
      const card = atlasPlane(atlas, i, CARD_W, CARD_H);
      card.position.set(cx + side * 0.018, CARD_Y, cz);
      card.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      cards.add(card);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.025, CARD_H + 0.06, CARD_W + 0.06), postM);
      back.position.set(cx, CARD_Y, cz);
      statics.add(back);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, CARD_Y - CARD_H / 2, 0.06), postM);
      post.position.set(cx - side * 0.02, (CARD_Y - CARD_H / 2) / 2, cz);
      statics.add(post);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.025, 0.3), postM);
      foot.position.set(cx - side * 0.02, 0.0125, cz);
      statics.add(foot);
    });
    // 바깥쪽 카드 줄도 막음(카드 기둥 사이로 들어가지 않게)
    for (const L of LANES) {
      const cx = LANE_X[L.id] - aisleSide(L.id) * CARD_OUT;
      kit.collider.addBox(cx, (slotZ(0) + slotZ(9)) / 2, 0.2, (slotZ(0) - slotZ(9)) / 2 + 0.75, 0);
    }
    // 갈래 머리판(띠 남쪽 끝, 남쪽을 봄)
    LANES.forEach((L, j) => {
      const x = LANE_X[L.id];
      const plate = atlasPlane(atlas, EVENTS.length + j, 1.5, 0.94);
      plate.position.set(x, 1.55, HEAD_Z + 0.03);
      cards.add(plate);
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.0, 0.03), postM);
      back.position.set(x, 1.55, HEAD_Z);
      statics.add(back);
      for (const s of [-0.65, 0.65]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.05, 0.05), postM);
        leg.position.set(x + s, 0.525, HEAD_Z - 0.02);
        statics.add(leg);
      }
      kit.collider.addBox(x, HEAD_Z, 0.8, 0.1, 0);
    });

    // ── 연표 첫머리 문(세 탭 창 전시대) ──
    {
      const gate = new THREE.Group();
      const gw = 8.6;
      const gh = (gw * 240) / 2048;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), boardMat(gateTexture(bright), bright));
      face.position.set(0, 3.15, 0.04);
      face.userData.noAO = true;
      gate.add(face);
      const beamM = darkMetal({ color: 0x24262a, rough: 0.3 });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.3, gh + 0.2, 0.06), beamM);
      beam.position.set(0, 3.15, 0);
      gate.add(beam);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.3, 0.03, 0.02), emissive(MANU_SPARK, bright ? 1.6 : 3.2));
      glow.position.set(0, 3.15 - gh / 2 - 0.1, 0.04);
      gate.add(glow);
      for (const sx of [-gw / 2 - 0.05, gw / 2 + 0.05]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.15 + gh / 2, 0.16), beamM);
        post.position.set(sx, (3.15 + gh / 2) / 2, 0);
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

    // ── 바닥 띠 「손에서 기계로」 ──
    {
      const bm = new THREE.MeshStandardMaterial({ map: bandTexture(bright), emissive: 0xffffff, roughness: 0.6, emissiveIntensity: bright ? 0.12 : 0.55 });
      bm.emissiveMap = bm.map;
      const band = new THREE.Mesh(new THREE.PlaneGeometry(BAND_X1 - BAND_X0, BAND_D), bm);
      band.rotation.x = -Math.PI / 2;
      band.position.set((BAND_X0 + BAND_X1) / 2, 0.012, 0);
      band.receiveShadow = true;
      band.userData.noAO = true;
      const holder = new THREE.Group();
      holder.add(band);
      kit.station({ id: 'band', title: TEXT.band.title, pos: [0, BAND_Z], object: holder, pedestal: 'none', size: 0.5, collide: 0, reach: 1.6, bubbleY: 1.4, spot: false, verb: TEXT.band.verb, experience: new BandExperience() });
    }

    // ── 옆벽 문: 열린 관은 kit 문, 닫힌 관은 닫힌 문 + 「준비 중」 ──
    const facade = new THREE.Group();
    const dFrameM = darkMetal({ color: 0x1b1f26, rough: 0.3 });
    const leafM = new THREE.MeshStandardMaterial({ color: bright ? 0x59606a : 0x2a313c, metalness: 0.7, roughness: 0.35 });
    const barM = new THREE.MeshStandardMaterial({ color: 0xd9b44a, metalness: 0.9, roughness: 0.3 });
    const pedM = bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, roughness: 0.5 }) : darkMetal({ color: 0x1c1f22, rough: 0.25 });
    MANU_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      const open = isManuHallOpen(h.id);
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
        mk(fw, DOOR_H + fw, -DOOR_W / 2 - fw / 2, (DOOR_H + fw) / 2, dFrameM);
        mk(fw, DOOR_H + fw, DOOR_W / 2 + fw / 2, (DOOR_H + fw) / 2, dFrameM);
        mk(DOOR_W + fw * 2, fw, 0, DOOR_H + fw / 2, dFrameM);
        for (const s of [-1, 1]) {
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W / 2 - 0.02, DOOR_H, 0.08), leafM);
          leaf.position.set((s * DOOR_W) / 4, DOOR_H / 2, 0.06);
          g.add(leaf);
        }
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
      // 문 옆 받침 + 미니어처(문의 북쪽 2.25 m)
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
      const mm = (DOOR_MINI[h.id] ?? M.miniLathe)(h.color, P);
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
      const info = manuHallInfo(h.id);
      kit.panel({
        title: h.name,
        kicker: open ? `${i + 1}관` : `${i + 1}관 · ${TEXT.soonTag}`,
        body: [h.blurb, `무엇으로: ${info.material}`, `어떻게: ${info.how}`, `기둥 발명품: ${info.pillar}`].join('\n'),
        color: h.color,
        width: 2.0,
        ratio: 0.78,
        pos: [dw.x + dw.inward * 0.06, dw.offset + 2.5],
        rotY: dw.rotY,
        y: 1.9
      });
    });
    mergeStatic(facade);
    kit.root.add(facade);
    kit.root.add(cards);
    mergeStatic(cards);

    // ── 북쪽 벽: 그때 → 지금 벽 + 발명가와 장인 판 + 사진 출처 판 ──
    {
      const CMP_Z = -D / 2 + 3.2;
      const cw = 9.0;
      const chh = (cw * 1000) / 2400;
      const wall = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(cw, chh), boardMat(compareTexture(bright), bright, 0.8));
      face.position.set(0, 0, 0.035);
      face.userData.noAO = true;
      wall.add(face);
      wall.add(new THREE.Mesh(new THREE.BoxGeometry(cw + 0.12, chh + 0.12, 0.05), darkMetal({ color: 0x2a2620, rough: 0.35 })));
      wall.position.set(0, 3.0, -D / 2 + 0.06 - CMP_Z);
      const holder = new THREE.Group();
      holder.add(wall);
      kit.station({ id: 'compare', title: COMPARE.title, pos: [0, CMP_Z], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 3.0, bubbleY: 1.9, spot: false, verb: COMPARE.verb, experience: new CompareExperience() });
      for (const dx of [-3, 0, 3]) kit.spot({ target: [dx, 3.0, -D / 2 + 0.2], from: [dx, H - 0.2, -D / 2 + 4.2], intensity: 50, angle: 0.45, color: 0xfff6ea, cone: false });

      // 발명가와 장인 판(서쪽)
      const iw = 5.0;
      const ih = (iw * INV_H) / INV_W;
      const inv = new THREE.Group();
      const iface = new THREE.Mesh(new THREE.PlaneGeometry(iw, ih), boardMat(inventorsTexture(bright), bright, 0.8));
      iface.position.z = 0.035;
      iface.userData.noAO = true;
      inv.add(iface);
      inv.add(new THREE.Mesh(new THREE.BoxGeometry(iw + 0.1, ih + 0.1, 0.05), darkMetal({ color: 0x2a2620, rough: 0.35 })));
      const ix = -7.95;
      const IZ = -D / 2 + 2.8;
      inv.position.set(0, 2.9, -D / 2 + 0.06 - IZ);
      const ih2 = new THREE.Group();
      ih2.add(inv);
      kit.station({ id: 'inventors', title: BOARDS.inventors.title, pos: [ix, IZ], object: ih2, pedestal: 'none', size: 0.8, collide: 0, reach: 2.6, bubbleY: 1.7, spot: false, verb: BOARDS.inventors.verb, experience: new TabsExperience(this, 1) });
      kit.spot({ target: [ix, 2.9, -D / 2 + 0.2], from: [ix, H - 0.2, -D / 2 + 3.6], intensity: 45, angle: 0.5, color: 0xfff6ea, cone: false });

      // 사진 출처 판(동쪽)
      const px = 7.95;
      const ph = new THREE.Group();
      const board = panelMesh({
        title: BOARDS.photos.title,
        kicker: BOARDS.photos.kicker,
        body: [BOARDS.photos.body, `${MANU_PHOTOS.length ? `걸린 사진 ${MANU_PHOTOS.length}장` : TABS_TEXT.photoEmpty}`].join('\n'),
        color: MANU_SPARK,
        width: 4.2,
        ratio: 0.6
      });
      board.position.set(0, 2.7, -D / 2 + 0.06 - IZ);
      ph.add(board);
      kit.station({ id: 'photos', title: BOARDS.photos.title, pos: [px, IZ], object: ph, pedestal: 'none', size: 0.8, collide: 0, reach: 2.6, bubbleY: 1.6, spot: false, verb: BOARDS.photos.verb, experience: new TabsExperience(this, 2) });
      kit.spot({ target: [px, 2.7, -D / 2 + 0.2], from: [px, H - 0.2, -D / 2 + 3.6], intensity: 40, angle: 0.5, color: 0xfff6ea, cone: false });
    }

    // ── 입구: 「제조 기술이란」 판(왼쪽) · 조작법 판(오른쪽) ──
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
      const bw = 3.0;
      const bh = (bw * FRAME_H) / FRAME_W;
      entranceBoard(
        -6.4,
        16.9,
        0.9,
        () => {
          const g = new THREE.Group();
          const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), boardMat(frameTexture(bright), bright, 0.9));
          face.position.set(0, 0.85 + bh / 2, 0.03);
          face.userData.noAO = true;
          g.add(face);
          const back = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.1, bh + 0.1, 0.04), darkMetal({ color: 0x2a2620, rough: 0.35 }));
          back.position.set(0, 0.85 + bh / 2, 0);
          g.add(back);
          mergeStatic(g);
          return g;
        },
        bw,
        0.85
      );
      kit.spot({ target: [-6.4, 1.9, 16.9], from: [-4.6, H - 0.3, 15.2], intensity: 55, angle: 0.42, color: 0xfff6ea, cone: false });
    }
    entranceBoard(
      6.4,
      16.9,
      -0.9,
      () => {
        const board = panelMesh({ title: TEXT.controls.title, body: TEXT.controls.lines.join('\n'), kicker: TEXT.controls.kicker, color: MANU_SPARK, width: 2.3, ratio: 0.82 });
        board.position.y = 1.85;
        return board;
      },
      2.3,
      0.95
    );

    // ── 안내 로봇 ──
    const robot = guideRobot(MANU_SPARK, 0xffe6c8);
    this.minis.push(robot);
    robot.object.rotation.y = Math.PI * 0.9;
    kit.spot({ target: [3.3, 0.9, 16.2], from: [2.6, H - 0.4, 18.0], intensity: 70, angle: 0.22, cone: true, coneOpacity: 0.06 });
    kit.talk({ id: 'guide', title: TEXT.robot.name, pos: [3.3, 16.2], object: robot.object, collide: 0.45, reach: 2.2, experience: new GuideExperience(this, robot.object), bubbleY: 1.7 });

    // ── 조명 ──
    kit.spot({ target: [0, 0.8, 3], from: [3, H - 0.2, 9], intensity: 260, angle: 0.75, shadow: true, cone: false });
    kit.spot({ target: [0, 0.8, -8], from: [-3, H - 0.2, -2], intensity: 220, angle: 0.7, shadow: true, cone: false });
    for (const L of LANES)
      for (const z of [6, -6]) kit.spot({ target: [LANE_X[L.id], 1.0, z], from: [LANE_X[L.id] + aisleSide(L.id) * 1.5, H - 0.2, z + 3], intensity: 70, angle: 0.6, color: 0xfff4e6, cone: false });

    mergeStatic(statics);
    mergeKitPanels(kit.root, 'lobby:panels');
    mergeLobbyDoors(kit, room.doors, [facade]);
    this.updaters.push(ceilingHider(kit, H));
    kit.spawn(0, 18.3, Math.PI);
  }

  /** from(바닥) → 문 앞까지 빛 점 길 + 문 앞 빛 웅덩이. 만든 것은 group 아래에 */
  lightDoor(group: THREE.Group, f: { x: number; z: number }, from: THREE.Vector3, color: number): { path: FlowDots; pulse: THREE.Mesh } {
    const to = new THREE.Vector3(f.x, 0.08, f.z);
    const cx = Math.sign(f.x) * CORRIDOR_X;
    const pts = [from, new THREE.Vector3((from.x + cx) / 2, 0.08, from.z), new THREE.Vector3(cx, 0.08, (from.z + f.z) / 2), to];
    const path = new FlowDots(new THREE.CatmullRomCurve3(pts), { count: 52, color, size: 0.16, speed: 3 });
    group.add(path);
    const pulse = lightPool(2.0, color, 0.9);
    pulse.position.set(f.x, 0.02, f.z);
    group.add(pulse);
    return { path, pulse };
  }

  /** 안내 로봇: 플레이어 → 관 문(닫힌 문이면 문 자리)까지 빛 점 길(14초). 띠 사이 통로에 있으면 띠 끝을 돌아서 */
  guideTo(id: string): void {
    const kit = this.kit;
    const f = this.fronts.get(id);
    if (!kit || !f) return;
    this.clearGuide();
    const p = kit.playerPos();
    const cx = Math.sign(f.x) * CORRIDOR_X;
    const pts = [new THREE.Vector3(p.x, 0.08, p.z)];
    const inAisle = Math.abs(p.x) < 2.6 && p.z < BELT_S + 0.2 && p.z > BELT_N - 0.2;
    if (inAisle) {
      const endZ = p.z > (BELT_S + BELT_N) / 2 ? BELT_S + 0.9 : BELT_N - 0.9;
      pts.push(new THREE.Vector3(p.x * 0.5, 0.08, endZ), new THREE.Vector3(cx, 0.08, endZ));
    } else {
      pts.push(new THREE.Vector3(cx, 0.08, Math.min(p.z, BAND_Z + 1.2)));
    }
    pts.push(new THREE.Vector3(cx, 0.08, f.z + 0.4), new THREE.Vector3(f.x, 0.08, f.z));
    const dots = new FlowDots(new THREE.CatmullRomCurve3(pts), { count: 90, color: hallColor(id), size: 0.2, speed: 3.2 });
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

export function createManuLobby(): Hall {
  return new ManuLobby();
}
