// 건설기술 박물관 로비(docs/tech-build-plan.md, docs/tech-text/build/lobby.md, 판정 docs/tech-text/build/_rulings.md).
// 통신·수송·제조 로비와 같은 틀(길쭉한 네모 홀, 남쪽 = 입구)에 「짓고 있는 건물 뼈대」 꼴을 입혔다.
//  - 가운데: 통로(폭 4 m)를 사이에 두고 마주 선 **층층이 올라가는 건물 뼈대 두 동** = 연표(사건 20개, 한 층에 둘, 층 열 개).
//    서쪽 뼈대는 입구에서 안쪽(북쪽)으로 가며 1~5층으로 올라가고, 동쪽 뼈대는 안쪽에서 다시 입구 쪽으로 오며 6~10층으로 올라간다
//    — 통로를 한 바퀴 걸으면 때 순서대로 읽힌다(판정: 층은 때 순서). 층마다 칸(4.6 m) 하나에 바닥판과 기둥, 위에는 노란 쇠기둥으로 「짓는 중」인 윗층 틀.
//    카드(연도·이름·한 줄)는 칸의 통로 쪽 면에 걸려 통로를 보고, 미니어처는 그 위 바닥판 끝에 선다. 카드는 층마다 0.19 m 씩 높아지고
//    조금씩 커지며 아래로 기운다(맨 위 약 26°) — 평평한 바닥을 걸으며 위 카드도 읽힌다. 카드는 한 칸에 둘, 같은 간격이라 겹치지 않는다.
//    층의 높이는 때의 차례를 보이려는 꾸밈(문 위 글에 밝힘). 바닥판 앞 띠에 「n층 · 층 이름」. 동쪽 10층 위에 마감 글 「지금 짓고 있는 층」과 작은 타워 크레인.
//    뼈대 바깥쪽 면에는 그 사건 칸 자리에 로비 사진 다섯 장(photos.ts 의 lobby-*)이 걸린다.
//    연표 첫머리 문(「층층이 올라가는 건설의 길」)에서 「연표 / 사람 / 사진 출처」 세 탭 창(공용 src/tech/shared/lobbyTabs.ts)을 연다.
//  - 입구: 「건설 기술이란」 판(교과서 뜻풀이 + 건축·토목 구조물 + 건설 과정 네 단계), 「힘의 색 약속」 탁자(누르는 힘 = 붉은색, 당기는 힘 = 푸른색,
//    작은 돌 기둥·줄·보·아치 모형에 화살표와 낱말), 조작법 판, 안내 로봇.
//  - 서쪽 벽 문 1~3, 동쪽 벽 문 4~6. 문마다 옆에 미니어처 받침과 요약 판. 아직 열리지 않은 관은 닫힌 문(「준비 중」)만 짓는다.
//  - 북쪽 벽: 「그때 → 지금」 견줌 벽 네 칸, 서쪽에 사람 판(이름과 한 일, 초상 없음), 동쪽에 사진 출처 판.
// 그리기 호출을 줄이려고: 뼈대·미니어처·받침·카드 뒤판은 재질 묶음(Pal)을 함께 쓰고 한 번에 mergeStatic,
// 카드와 닫힌 문 이름판은 그림 한 장(아틀라스), 층 이름 띠도 그림 한 장.

import * as THREE from 'three';
import type { Experience, ExperienceCtx, Hall } from '../../musk/types';
import type { HallKit } from '../../musk/kit/hallkit';
import type { Door, DoorSpec, Wall } from '../../musk/kit/room';
import type { Mini } from '../../musk/kit/minis';
import { mergeStatic } from '../../musk/kit/merge';
import { darkMetal, emissive } from '../../musk/kit/mats';
import { FONT, css, panelMesh, roundRect, textPlane, wrapText } from '../../musk/kit/text';
import { FlowDots, lightCone, lightPool } from '../../musk/kit/fx';
import { BRIGHT } from '../../musk/kit/theme';
import { sfx } from '../../musk/kit/audio';
import { mergeKitPanels } from '../../chung/halls/mergePanels';
import { ceilingHider } from '../../lee/halls/ceilingHide';
import { mergeLobbyDoors } from '../shared/lobbyMerge';
import { buildLobbyTabs, type LobbyTabsUI } from '../shared/lobbyTabs';
import { guideRobot } from '../shared/robot';
import { NOTE, noteEl } from '../shared/note';
import { findPhoto, photoFrame } from '../shared/photo';
import { BUILD_HALLS, BUILD_LOBBY_COLOR, BUILD_SAFETY, FORCE_PULL, FORCE_PUSH, buildHallInfo, isBuildHallOpen } from './registry';
import { BOARDS, COMPARE, EVENTS, FLOORS, FORCES, INVENTORS, NAMELESS, TABS_TEXT, TEXT, type CompareCell, type MiniKey } from './lobbyData';
import { BUILD_PHOTOS } from './photos';
import * as M from './minis';
import { Pal } from './minis';

// ───────── 방 치수 ─────────
const W = 22;
const D = 42;
const H = 7.5;
/** 뼈대 동의 통로 쪽 면 |x| 와 바깥쪽 면 |x| */
const WING_IN = 2.0;
const WING_OUT = 4.2;
/** 칸(한 층) 길이와 맨 남쪽 칸 가운데 z */
const BAY_L = 4.6;
const BAY_Z0 = 9.2;
/** 뼈대 동의 남쪽 끝·북쪽 끝 */
const WING_S = BAY_Z0 + BAY_L / 2;
const WING_N = -WING_S;
/** 한 칸 안 두 카드의 칸 가운데에서의 거리 */
const CARD_DZ = 1.15;
/** 「짓는 중」 윗층 틀 높이 */
const TOP_H = 1.0;
const GATE_Z = 13.4;
/** 옆벽 문 자리(남쪽 +): 서쪽 = 문 1~3, 동쪽 = 문 4~6 */
const DOOR_Z = [7, -1, -9];
const DOOR_W = 2.6;
const DOOR_H = 3.6;
/** 안내 빛 길이 지나는 바깥 통로 x */
const CORRIDOR_X = 6.6;
/** 뼈대 끝을 돌아 나가는 z(남쪽·북쪽) */
const END_S = WING_S + 0.9;
const END_N = WING_N - 0.9;

// ───────── 층 · 사건 자리 ─────────

/** 층 k(0~9)의 뼈대 동: -1 = 서쪽, +1 = 동쪽 */
const wingOf = (k: number): number => (k < 5 ? -1 : 1);
/** 층 k 의 칸 가운데 z(서쪽은 남 → 북으로 1~5층, 동쪽은 북 → 남으로 6~10층) */
const bayZ = (k: number): number => (k < 5 ? BAY_Z0 - k * BAY_L : -BAY_Z0 + (k - 5) * BAY_L);
/** 층 k 를 걷는 방향의 z 부호(서쪽 = 북쪽으로 = -1, 동쪽 = 남쪽으로 = +1) */
const walkDir = (k: number): number => (k < 5 ? -1 : 1);
/** 층 k 의 카드 크기·가운데 높이·기울기·바닥판 윗면 */
const cardW = (k: number): number => 1.5 + 0.03 * k;
const cardH = (k: number): number => cardW(k) * 0.625;
const cardY = (k: number): number => 1.3 + 0.19 * k;
const cardTilt = (k: number): number => 0.05 * k;
const slabY = (k: number): number => cardY(k) + cardH(k) / 2 + 0.36;
const floorOf = (i: number): number => Math.floor(i / 2);
/** 사건 i 의 z(층 안에서 걷는 방향으로 먼저 오는 것이 앞 사건) */
const eventZ = (i: number): number => {
  const k = floorOf(i);
  return bayZ(k) - walkDir(k) * (i % 2 === 0 ? CARD_DZ : -CARD_DZ);
};
/** 사건 i 카드의 가운데(통로 쪽으로 기운 만큼 앞으로) */
function cardCenter(i: number): THREE.Vector3 {
  const k = floorOf(i);
  const s = wingOf(k);
  const face = -s;
  const off = 0.07 + (cardH(k) / 2) * Math.sin(cardTilt(k));
  return new THREE.Vector3(s * WING_IN + face * off, cardY(k), eventZ(i));
}
/** 사건 i 미니어처 자리(바닥판 위 통로 쪽 끝) */
function miniPos(i: number): THREE.Vector3 {
  const k = floorOf(i);
  const s = wingOf(k);
  return new THREE.Vector3(s * (WING_IN + 0.48), slabY(k), eventZ(i));
}

const hallColor = (id: string | null | undefined): number => BUILD_HALLS.find((h) => h.id === id)?.color ?? BUILD_LOBBY_COLOR;

/** 문 i(0~5)의 벽·벽 위 자리 */
function doorWall(i: number): { wall: Wall; offset: number; x: number; rotY: number; inward: number } {
  const west = i < 3;
  return { wall: west ? 'w' : 'e', offset: DOOR_Z[i % 3]!, x: west ? -W / 2 : W / 2, rotY: west ? Math.PI / 2 : -Math.PI / 2, inward: west ? 1 : -1 };
}

const MINI: Record<MiniKey, (c: number, P: Pal) => Mini> = {
  pithouse: M.miniPithouse,
  pyramid: M.miniPyramid,
  dolmen: M.miniDolmen,
  colonnade: M.miniColonnade,
  aqueduct: M.miniAqueduct,
  dome: M.miniDome,
  hongye: M.miniHongye,
  gudeul: M.miniGudeul,
  icehouse: M.miniIcehouse,
  geojunggi: M.miniGeojunggi,
  shield: M.miniShield,
  kiln: M.miniKiln,
  rcBeam: M.miniRcBeam,
  elevator: M.miniElevator,
  sewer: M.miniSewer,
  suspension: M.miniSuspension,
  steelFrame: M.miniSteelFrame,
  waterworks: M.miniWaterworks,
  cableSpin: M.miniCableSpin,
  isolated: M.miniIsolated
};
/** 문 옆 미니어처(registry 의 mini 와 같은 것을 같은 재질 묶음으로) */
const DOOR_MINI: Record<string, (c: number, P: Pal) => Mini> = {
  stone: M.miniDolmen,
  arch: M.miniCheomseongdae,
  wood: M.miniHanokFrame,
  steel: M.miniSteelFrame,
  bridge: M.miniCableStayed,
  city: M.miniIsolated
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
/** 머리글 강조색(밝은 화면은 짙은 황토, 어두운 화면은 안전 노랑) */
const accent = (bright: boolean): string => (bright ? '#8a6200' : '#f2c230');
const PUSH = hex(FORCE_PUSH);
const PULL = hex(FORCE_PULL);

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
  g.strokeStyle = hex(BUILD_SAFETY);
  roundRect(g, 5, 5, w - 10, h - 10, 28);
  g.stroke();
}
/** 화살표(머리 = 끝 x2,y2) */
function arrow(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, w = 10, head = 26): void {
  const a = Math.atan2(y2 - y1, x2 - x1);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2 - Math.cos(a) * head * 0.8, y2 - Math.sin(a) * head * 0.8);
  g.stroke();
  g.beginPath();
  g.moveTo(x2, y2);
  g.lineTo(x2 - Math.cos(a - 0.45) * head, y2 - Math.sin(a - 0.45) * head);
  g.lineTo(x2 - Math.cos(a + 0.45) * head, y2 - Math.sin(a + 0.45) * head);
  g.closePath();
  g.fill();
}
/** 마주 보는 화살표(눌림) 한 쌍: 가운데 cx 를 향해 */
function pushPair(g: CanvasRenderingContext2D, cx: number, cy: number, gap: number, len: number, w = 10, head = 26): void {
  arrow(g, cx - gap - len, cy, cx - gap, cy, PUSH, w, head);
  arrow(g, cx + gap + len, cy, cx + gap, cy, PUSH, w, head);
}
/** 벌어지는 화살표(당김) 한 쌍 */
function pullPair(g: CanvasRenderingContext2D, cx: number, cy: number, gap: number, len: number, w = 10, head = 26): void {
  arrow(g, cx - gap, cy, cx - gap - len, cy, PULL, w, head);
  arrow(g, cx + gap, cy, cx + gap + len, cy, PULL, w, head);
}
function fitFont(g: CanvasRenderingContext2D, text: string, weight: number, size: number, max: number, min: number): number {
  let s = size;
  g.font = `${weight} ${s}px ${FONT}`;
  while (g.measureText(text).width > max && s > min) g.font = `${weight} ${(s -= 2)}px ${FONT}`;
  return s;
}

// ───────── 카드 아틀라스(사건 카드 20 + 닫힌 문 이름판 6) ─────────

const CELL_W = 640;
const CELL_H = 400;
const ATLAS_COLS = 6;
const ATLAS_ROWS = 5;

interface Atlas {
  mat: THREE.MeshStandardMaterial;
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
  g.textBaseline = 'top';
  EVENTS.forEach((e, k) => {
    const [x, y] = cell(k);
    const col = hallColor(e.hall);
    g.fillStyle = paper;
    roundRect(g, x + 6, y + 6, CELL_W - 12, CELL_H - 12, 26);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = hex(col);
    roundRect(g, x + 8, y + 8, CELL_W - 16, CELL_H - 16, 24);
    g.stroke();
    // 머리 띠: 연도(흰 글) — 띠는 관 색을 짙게
    const band = new THREE.Color(col).multiplyScalar(bright ? 0.78 : 0.7);
    g.fillStyle = `#${band.getHexString()}`;
    roundRect(g, x + 8, y + 8, CELL_W - 16, 92, 24);
    g.fill();
    g.fillRect(x + 8, y + 60, CELL_W - 16, 40);
    const ys = fitFont(g, e.year, 900, 58, CELL_W - 70, 30);
    g.fillStyle = '#ffffff';
    g.fillText(e.year, x + 34, y + 24 + (58 - ys) / 2);
    fitFont(g, e.title, 900, 52, CELL_W - 70, 34);
    g.fillStyle = ink;
    g.fillText(e.title, x + 34, y + 118);
    g.font = `700 35px ${FONT}`;
    g.fillStyle = dim;
    let yy = y + 188;
    for (const l of wrapText(g, e.line, CELL_W - 70).slice(0, 3)) {
      g.fillText(l, x + 34, yy);
      yy += 44;
    }
    // 아래: 관 이름 · 우리나라 표시
    const hn = BUILD_HALLS.find((h) => h.id === e.hall)?.name ?? '';
    g.fillStyle = hex(col);
    roundRect(g, x + 34, y + CELL_H - 60, 14, 30, 4);
    g.fill();
    g.font = `800 27px ${FONT}`;
    g.fillStyle = bright ? '#2a2c30' : '#e8e2d2';
    g.fillText(`→ ${hn}`, x + 58, y + CELL_H - 60);
    if (e.korea) {
      g.font = `800 28px ${FONT}`;
      const tw = g.measureText(TABS_TEXT.koreaTag).width + 30;
      g.fillStyle = bright ? '#7a3c08' : '#ffd98a';
      roundRect(g, x + CELL_W - 34 - tw, y + CELL_H - 66, tw, 42, 21);
      g.fill();
      g.fillStyle = bright ? '#ffffff' : '#2a1a04';
      g.fillText(TABS_TEXT.koreaTag, x + CELL_W - 34 - tw + 15, y + CELL_H - 59);
    }
  });
  // 닫힌 문 이름판(어두운 판 + 흰 글)
  BUILD_HALLS.forEach((h, i) => {
    const [x, y] = cell(EVENTS.length + i);
    g.fillStyle = '#1b1f26';
    roundRect(g, x + 4, y + 4, CELL_W - 8, CELL_H - 8, 20);
    g.fill();
    g.fillStyle = hex(h.color);
    g.fillRect(x + 4, y + CELL_H - 30, CELL_W - 8, 10);
    g.textAlign = 'center';
    g.font = `800 46px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(`${i + 1}관`, x + CELL_W / 2, y + 34);
    const s = fitFont(g, h.short, 900, 100, CELL_W - 60, 50);
    g.fillStyle = '#ffffff';
    g.fillText(h.short, x + CELL_W / 2, y + 100 + (100 - s) / 2);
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

/** 그림의 한 칸(u0,v0)-(u1,v1)을 붙인 판 */
function uvPlane(mat: THREE.Material, uvr: [number, number, number, number], w: number, h: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, h);
  const [u0, v0, u1, v1] = uvr;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
  uv.needsUpdate = true;
  const m = new THREE.Mesh(geo, mat);
  m.userData.noAO = true;
  return m;
}

// ───────── 층 이름 띠(층 10 개, 그림 한 장) ─────────

const STRIP_W = 2048;
const STRIP_H = 128;
function stripTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(STRIP_W, STRIP_H * 10);
  for (let k = 0; k < 10; k++) {
    const y = k * STRIP_H;
    g.fillStyle = bright ? '#2b2e33' : '#1a1c20';
    g.fillRect(0, y, STRIP_W, STRIP_H);
    // 안전 노랑 빗금(왼쪽 끝)
    for (let x = 0; x < 120; x += 40) {
      g.fillStyle = hex(BUILD_SAFETY);
      g.beginPath();
      g.moveTo(x, y + STRIP_H);
      g.lineTo(x + 20, y + STRIP_H);
      g.lineTo(x + 40, y);
      g.lineTo(x + 20, y);
      g.closePath();
      g.fill();
    }
    g.textBaseline = 'middle';
    g.font = `900 78px ${FONT}`;
    g.fillStyle = hex(BUILD_SAFETY);
    const tag = TEXT.timeline.floorTag(k + 1);
    g.fillText(tag, 150, y + STRIP_H / 2 + 3);
    const tw = g.measureText(tag).width;
    fitFont(g, FLOORS[k]!, 800, 66, STRIP_W - 220 - tw, 40);
    g.fillStyle = '#f4f1e8';
    g.fillText(FLOORS[k]!, 150 + tw + 44, y + STRIP_H / 2 + 3);
  }
  return tex(c);
}

// ───────── 입구 판·문 위 글·벽 그림 ─────────

/** 「건설 기술이란」 판 1600 × 1180: 뜻풀이 + 건축·토목 구조물 + 건설 과정 네 단계 + 시공의 차례 */
const FRAME_W = 1600;
const FRAME_H = 1180;
function frameTexture(bright: boolean): THREE.CanvasTexture {
  const F = TEXT.frame;
  const [c, g] = canvas(FRAME_W, FRAME_H);
  const ink = bright ? '#14130e' : '#f7f5ee';
  const sub = bright ? '#2a2c30' : '#e8e2d2';
  boardFrame(g, FRAME_W, FRAME_H, bright);
  g.textBaseline = 'top';
  g.font = `800 32px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(F.kicker, 70, 50);
  g.font = `900 74px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.title, 70, 92);
  g.font = `700 36px ${FONT}`;
  let y = 196;
  for (const line of F.lines)
    for (const l of wrapText(g, line, FRAME_W - 140)) {
      g.fillText(l, 70, y);
      y += 50;
    }
  // 두 갈래 구조물
  y += 18;
  const gap = 30;
  const kw = (FRAME_W - 140 - gap) / 2;
  const kh = 190;
  F.kinds.forEach((kd, i) => {
    const x = 70 + i * (kw + gap);
    g.fillStyle = bright ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
    roundRect(g, x, y, kw, kh, 22);
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = i ? '#2a9d8f' : '#9b7b55';
    roundRect(g, x, y, kw, kh, 22);
    g.stroke();
    g.font = `900 46px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(kd.name, x + 30, y + 22);
    g.font = `700 30px ${FONT}`;
    g.fillText(kd.what, x + 30, y + 84);
    g.font = `800 28px ${FONT}`;
    g.fillStyle = sub;
    const ex = wrapText(g, `${F.exLabel}: ${kd.ex}`, kw - 60);
    ex.slice(0, 2).forEach((l, j) => g.fillText(l, x + 30, y + 128 + j * 34));
  });
  y += kh + 40;
  // 건설 과정 네 단계
  g.font = `900 42px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.stepTitle, 70, y);
  y += 62;
  const n = F.steps.length;
  const agap = 52;
  const sw = (FRAME_W - 140 - agap * (n - 1)) / n;
  const sh = 176;
  F.steps.forEach((st, k) => {
    const x = 70 + k * (sw + agap);
    g.fillStyle = hex(BUILD_SAFETY);
    roundRect(g, x, y, sw, 64, 16);
    g.fill();
    g.textAlign = 'center';
    g.font = `900 36px ${FONT}`;
    g.fillStyle = '#1a1208';
    g.fillText(`${k + 1}. ${st.name}`, x + sw / 2, y + 13);
    g.font = `700 27px ${FONT}`;
    g.fillStyle = ink;
    wrapText(g, st.what, sw - 20)
      .slice(0, 3)
      .forEach((l, j) => g.fillText(l, x + sw / 2, y + 80 + j * 34));
    g.textAlign = 'left';
    if (k < n - 1) {
      const ax = x + sw + agap / 2;
      g.fillStyle = ink;
      g.beginPath();
      g.moveTo(ax + 16, y + 32);
      g.lineTo(ax - 12, y + 14);
      g.lineTo(ax - 12, y + 50);
      g.closePath();
      g.fill();
    }
  });
  y += sh + 14;
  g.font = `700 29px ${FONT}`;
  g.fillStyle = sub;
  for (const l of wrapText(g, F.build, FRAME_W - 140)) {
    g.fillText(l, 70, y);
    y += 40;
  }
  g.fillStyle = ink;
  g.font = `800 30px ${FONT}`;
  g.fillText(F.people, 70, y + 6);
  y += 56;
  g.font = `700 29px ${FONT}`;
  for (const l of wrapText(g, F.example, FRAME_W - 140)) {
    if (y > FRAME_H - 60) break;
    g.fillText(l, 70, y);
    y += 40;
  }
  return tex(c);
}

/** 「힘의 색 약속」 판 1600 × 760: 두 줄 약속(색 + 화살표 + 낱말) + 한 줄 */
const FORCE_W = 1600;
const FORCE_H = 760;
function forceTexture(bright: boolean): THREE.CanvasTexture {
  const F = TEXT.force;
  const [c, g] = canvas(FORCE_W, FORCE_H);
  const ink = bright ? '#14130e' : '#f7f5ee';
  boardFrame(g, FORCE_W, FORCE_H, bright);
  g.textBaseline = 'top';
  g.font = `800 32px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(F.kicker, 70, 46);
  g.font = `900 72px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.title, 70, 88);
  const rows: [string, string, 'push' | 'pull'][] = [
    [F.push, F.pushArrow, 'push'],
    [F.pull, F.pullArrow, 'pull']
  ];
  rows.forEach(([word, how, kind], i) => {
    const y = 210 + i * 200;
    const col = kind === 'push' ? PUSH : PULL;
    g.fillStyle = kind === 'push' ? (bright ? 'rgba(216,69,46,0.1)' : 'rgba(216,69,46,0.18)') : bright ? 'rgba(47,116,208,0.1)' : 'rgba(47,116,208,0.2)';
    roundRect(g, 70, y, FORCE_W - 140, 170, 24);
    g.fill();
    g.fillStyle = col;
    roundRect(g, 70, y, 22, 170, 11);
    g.fill();
    // 그림: 덩이 + 화살표
    const cx = 330;
    const cy = y + 85;
    g.fillStyle = bright ? '#8d877c' : '#b9b4aa';
    if (kind === 'push') roundRect(g, cx - 70, cy - 34, 140, 68, 10);
    else roundRect(g, cx - 90, cy - 9, 180, 18, 9);
    g.fill();
    if (kind === 'push') pushPair(g, cx, cy, 82, 90, 14, 34);
    else pullPair(g, cx, cy, 102, 80, 14, 34);
    g.font = `900 76px ${FONT}`;
    g.fillStyle = kind === 'pull' && !bright ? '#6aa6ff' : col;
    g.fillText(word, 600, y + 22);
    g.font = `800 34px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(how, 604, y + 116);
  });
  g.font = `700 32px ${FONT}`;
  g.fillStyle = ink;
  let y = 630;
  for (const l of wrapText(g, F.head, FORCE_W - 140)) {
    g.fillText(l, 70, y);
    y += 42;
  }
  return tex(c);
}

/** 힘 탁자 앞 이름표 띠(2048 × 180, 모형 넷) */
function forceStripTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(2048, 180);
  g.fillStyle = bright ? '#f8f7f3' : '#15171a';
  roundRect(g, 0, 0, 2048, 180, 22);
  g.fill();
  const lab = TEXT.force.labels;
  const cw = 2048 / lab.length;
  g.textBaseline = 'middle';
  lab.forEach((l, i) => {
    const x = cw * i + cw / 2;
    const [a, b] = l.split(': ') as [string, string];
    g.textAlign = 'center';
    g.font = `900 52px ${FONT}`;
    g.fillStyle = bright ? '#14130e' : '#ffffff';
    g.fillText(a, x, 52);
    const parts = b.split(/(눌리고|눌려요|당겨져요)/).filter((p) => p);
    const fontOf = (p: string): string => (p.startsWith('눌') || p.startsWith('당') ? `900 34px ${FONT}` : `800 34px ${FONT}`);
    let total = 0;
    for (const p of parts) {
      g.font = fontOf(p);
      total += g.measureText(p).width;
    }
    let px = x - total / 2;
    g.textAlign = 'left';
    for (const p of parts) {
      g.font = fontOf(p);
      g.fillStyle = p.startsWith('눌') ? PUSH : p.startsWith('당') ? (bright ? PULL : '#6aa6ff') : bright ? '#26282c' : '#e2e0da';
      g.fillText(p, px, 126);
      px += g.measureText(p).width;
    }
    if (i) {
      g.fillStyle = bright ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.15)';
      g.fillRect(cw * i - 2, 24, 4, 132);
    }
  });
  return tex(c);
}

/** 연표 첫머리 문 위 글 판(2048 × 260) */
function gateTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(2048, 260);
  g.fillStyle = bright ? '#f8f7f3' : '#15171a';
  roundRect(g, 0, 0, 2048, 260, 26);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = hex(BUILD_SAFETY);
  roundRect(g, 5, 5, 2038, 250, 22);
  g.stroke();
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.font = `900 92px ${FONT}`;
  g.fillStyle = bright ? '#14130e' : '#ffffff';
  g.fillText(TEXT.timeline.gate, 1024, 76);
  g.fillStyle = bright ? '#26282c' : '#e2e0da';
  fitFont(g, TEXT.timeline.gateSub, 800, 40, 1960, 26);
  g.fillText(TEXT.timeline.gateSub, 1024, 162);
  fitFont(g, TEXT.timeline.note, 700, 30, 1960, 20);
  g.fillText(TEXT.timeline.note, 1024, 216);
  return tex(c);
}

/** 꼭대기 「지금 짓고 있는 층」 판(1400 × 520) */
function topTexture(bright: boolean): THREE.CanvasTexture {
  const T = TEXT.timeline.top;
  const [c, g] = canvas(1400, 520);
  boardFrame(g, 1400, 520, bright);
  const ink = bright ? '#14130e' : '#f7f5ee';
  g.textBaseline = 'top';
  g.font = `800 34px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(TEXT.timeline.topTag, 60, 44);
  g.font = `900 70px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(T.title, 60, 88);
  g.font = `700 38px ${FONT}`;
  let y = 196;
  for (const l of wrapText(g, T.line, 1280)) {
    g.fillText(l, 60, y);
    y += 52;
  }
  g.font = `800 34px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(`→ ${T.more}`, 60, Math.max(y + 16, 420));
  return tex(c);
}

/** 견줌 칸 그림(칸 안 x, y 에서 너비 w, 높이 h) */
function drawCell(g: CanvasRenderingContext2D, cell: CompareCell, x: number, y: number, w: number, h: number, bright: boolean): void {
  const ink = bright ? '#14130e' : '#f7f5ee';
  const stone = bright ? '#8d877c' : '#b9b4aa';
  const pullTxt = bright ? PULL : '#6aa6ff';
  g.save();
  g.textBaseline = 'top';
  if (cell.bars) {
    const max = Math.max(...cell.bars.map((b) => b.value));
    const rowH = Math.min(66, h / cell.bars.length);
    cell.bars.forEach((b, j) => {
      const yy = y + j * rowH;
      g.font = `800 28px ${FONT}`;
      g.fillStyle = ink;
      g.fillText(b.label, x, yy);
      const len = Math.max(14, (b.value / max) * (w - 200));
      const gr = g.createLinearGradient(x, 0, x + w, 0);
      gr.addColorStop(0, '#f6dd8a');
      gr.addColorStop(1, '#c99a12');
      g.fillStyle = gr;
      roundRect(g, x, yy + 34, len, 22, 8);
      g.fill();
      g.font = `900 28px ${FONT}`;
      g.fillStyle = ink;
      g.fillText(b.short, x + len + 12, yy + 30);
    });
  } else if (cell.draw === 'wallFrame') {
    // 그때: 두꺼운 벽 집 → 지금: 기둥과 보 뼈대 + 얇은 바깥벽
    const bw = (w - 90) / 2;
    const bh = Math.min(h - 20, 240);
    const by = y + 10;
    g.fillStyle = stone;
    g.fillRect(x, by, bw, bh);
    g.fillStyle = bright ? '#f8f7f3' : '#15171a';
    for (let r = 0; r < 3; r++) for (let q = 0; q < 2; q++) g.fillRect(x + 34 + q * (bw / 2 - 6), by + 22 + r * (bh / 3), bw / 2 - 62, bh / 3 - 44);
    arrow(g, x + bw + 14, by + bh / 2, x + bw + 76, by + bh / 2, ink, 8, 22);
    const fx = x + bw + 90;
    g.strokeStyle = hex(0xc0562a);
    g.lineWidth = 9;
    for (let q = 0; q <= 3; q++) {
      g.beginPath();
      g.moveTo(fx + (q * bw) / 3, by);
      g.lineTo(fx + (q * bw) / 3, by + bh);
      g.stroke();
    }
    for (let r = 0; r <= 4; r++) {
      g.beginPath();
      g.moveTo(fx, by + (r * bh) / 4);
      g.lineTo(fx + bw, by + (r * bh) / 4);
      g.stroke();
    }
    g.strokeStyle = 'rgba(120,170,200,0.9)';
    g.lineWidth = 4;
    g.strokeRect(fx - 8, by - 4, bw + 16, bh + 8);
  } else if (cell.draw === 'girderSusp') {
    const hw = (w - 30) / 2;
    g.textAlign = 'center';
    // 거더: 위 붉은(눌림), 아래 푸른(당김)
    const gy = y + 70;
    g.fillStyle = stone;
    g.fillRect(x, gy, hw, 50);
    g.fillStyle = PUSH;
    g.fillRect(x, gy, hw, 12);
    g.fillStyle = PULL;
    g.fillRect(x, gy + 38, hw, 12);
    g.fillStyle = stone;
    g.fillRect(x + 6, gy + 50, 22, 60);
    g.fillRect(x + hw - 28, gy + 50, 22, 60);
    pushPair(g, x + hw / 2, gy - 22, 18, 44, 7, 18);
    pullPair(g, x + hw / 2, gy + 74, 18, 44, 7, 18);
    g.font = `900 26px ${FONT}`;
    g.fillStyle = PUSH;
    g.fillText('위: 눌려요', x + hw / 2, gy - 68);
    g.fillStyle = pullTxt;
    g.fillText('아래: 당겨져요', x + hw / 2, gy + 92);
    // 현수교: 주탑 붉은(눌림), 케이블 푸른(당김)
    const sx = x + hw + 30;
    const deck = y + 190;
    g.fillStyle = stone;
    g.fillRect(sx, deck, hw, 10);
    g.fillStyle = PUSH;
    g.fillRect(sx + hw * 0.22, y + 40, 14, deck - y - 30);
    g.fillRect(sx + hw * 0.78 - 14, y + 40, 14, deck - y - 30);
    g.strokeStyle = PULL;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(sx, deck - 6);
    g.lineTo(sx + hw * 0.22 + 7, y + 42);
    g.quadraticCurveTo(sx + hw / 2, deck - 60, sx + hw * 0.78 - 7, y + 42);
    g.lineTo(sx + hw, deck - 6);
    g.stroke();
    g.font = `900 26px ${FONT}`;
    g.fillStyle = pullTxt;
    g.fillText('케이블: 당겨져요', sx + hw / 2, y);
    g.fillStyle = PUSH;
    g.fillText('주탑: 눌려요', sx + hw / 2, deck + 20);
    g.textAlign = 'left';
  }
  g.restore();
}

/** 그때 → 지금 벽(2800 × 1150): 네 칸 */
const CMP_W = 2800;
const CMP_H = 1150;
function compareTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(CMP_W, CMP_H);
  const ink = bright ? '#14130e' : '#f7f5ee';
  boardFrame(g, CMP_W, CMP_H, bright);
  g.textBaseline = 'top';
  g.fillStyle = hex(BUILD_SAFETY);
  g.fillRect(70, 58, 14, 84);
  g.font = `900 80px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(COMPARE.title, 104, 56);
  fitFont(g, COMPARE.head, 700, 36, CMP_W - 200, 26);
  g.fillText(COMPARE.head, 104, 160);
  const top = 232;
  const n = COMPARE.cells.length;
  const gap = 36;
  const cw = (CMP_W - 140 - (n - 1) * gap) / n;
  COMPARE.cells.forEach((cell, i) => {
    const x = 70 + i * (cw + gap);
    const hc = hallColor(cell.hall);
    g.fillStyle = bright ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
    roundRect(g, x, top, cw, CMP_H - top - 46, 24);
    g.fill();
    g.fillStyle = hex(hc);
    g.fillRect(x, top + 24, 10, 60);
    g.font = `900 42px ${FONT}`;
    g.fillStyle = ink;
    let yy = top + 26;
    for (const l of wrapText(g, `${i + 1}  ${cell.title}`, cw - 56).slice(0, 2)) {
      g.fillText(l, x + 30, yy);
      yy += 52;
    }
    yy = Math.max(yy + 8, top + 140);
    const say = (label: string, text: string): void => {
      g.font = `900 30px ${FONT}`;
      g.fillStyle = accent(bright);
      g.fillText(label, x + 30, yy);
      yy += 40;
      g.font = `700 29px ${FONT}`;
      g.fillStyle = ink;
      for (const l of wrapText(g, text, cw - 60).slice(0, 4)) {
        g.fillText(l, x + 30, yy);
        yy += 38;
      }
      yy += 10;
    };
    say('그때', cell.then);
    say('지금', cell.now);
    const foot = cell.tag ?? cell.foot;
    g.font = `800 26px ${FONT}`;
    const footLines = foot ? wrapText(g, foot, cw - 80).slice(0, 3) : [];
    const footH = footLines.length ? footLines.length * 34 + 22 : 0;
    const drawH = CMP_H - 46 - 24 - footH - yy - 10;
    drawCell(g, cell, x + 30, yy + 6, cw - 60, Math.max(120, drawH), bright);
    if (footLines.length) {
      const fy = CMP_H - 46 - 18 - footH;
      g.fillStyle = bright ? 'rgba(138,98,0,0.12)' : 'rgba(242,194,48,0.14)';
      roundRect(g, x + 20, fy, cw - 40, footH, 16);
      g.fill();
      g.font = `800 26px ${FONT}`;
      g.fillStyle = accent(bright);
      footLines.forEach((l, j) => g.fillText(l, x + 36, fy + 12 + j * 34));
    }
  });
  return tex(c);
}

/** 사람 판(2000 × 1760): 맨 위 「이름이 남지 않은 목수와 석공들」 + 두 칸, 이름·해·한 일(초상 없음) */
const INV_W = 2000;
const INV_H = 1760;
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
  g.fillStyle = bright ? 'rgba(138,98,0,0.12)' : 'rgba(242,194,48,0.12)';
  roundRect(g, 60, 172, INV_W - 120, 156, 20);
  g.fill();
  g.font = `900 38px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(NAMELESS.title, 90, 188);
  g.font = `700 29px ${FONT}`;
  let ny = 240;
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
    const y = 360 + row * 172;
    g.fillStyle = hex(hallColor(v.hall));
    g.fillRect(x, y + 6, 8, 140);
    g.font = `900 36px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(v.name, x + 24, y);
    g.font = `800 30px ${FONT}`;
    g.fillStyle = accent(bright);
    g.textAlign = 'right';
    g.fillText(v.year, x + colW, y + 4);
    g.textAlign = 'left';
    g.font = `700 28px ${FONT}`;
    g.fillStyle = ink;
    let yy = y + 50;
    const lines = wrapText(g, v.did + (v.also ? ` ${v.also}` : ''), colW - 30);
    lines.slice(0, 3).forEach((l, k) => {
      g.fillText(k === 2 && lines.length > 3 ? `${l.slice(0, -1)}…` : l, x + 24, yy);
      yy += 34;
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
    private lobby: BuildLobby,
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
        photos: BUILD_PHOTOS,
        halls: BUILD_HALLS.map((h) => ({ id: h.id, name: h.name, short: h.short, color: h.color })),
        text: TABS_TEXT,
        color: BUILD_SAFETY
      },
      {
        tab: (t) => this.setTab(t),
        event: (i) => this.select(i),
        inventor: (i) => this.lightHall(INVENTORS[i]?.hall ?? null, true)
      }
    );
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 8, 40), emissive(0xffffff, 5));
    ring.rotation.x = Math.PI / 2;
    this.marker.add(ring);
    this.beam = lightCone(1.6, 0.38, 0xffffff, 0.45, 0.3);
    this.beam.rotation.x = Math.PI;
    this.marker.add(this.beam);
    this.group.add(this.marker);
    x.kit.root.add(this.group);
    x.setOrbitLimits(1.8, 14);
    this.ui.showTab(this.tab);
    this.marker.visible = this.tab === 0;
    if (this.tab === 0) this.select(this.idx, true);
    else this.overview(1.0);
  }

  private overview(dur: number): void {
    this.clearPath();
    const narrow = (this.x?.layer.clientWidth ?? 1000) < 760;
    this.x?.focus({ pos: [0, narrow ? 10 : 8.5, narrow ? 19 : 17.5], target: [0, 1.6, -1] }, dur);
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
    const k = floorOf(i);
    const s = wingOf(k);
    const face = -s;
    const c = cardCenter(i);
    const t = cardTilt(k);
    const narrow = x.layer.clientWidth < 760;
    const dist = narrow ? 3.3 : 2.5;
    // 카드의 앞(기운 쪽)에서 똑바로 — 카드와 그 위 모형이 함께 보이게. 통로 밖으로 나가지 않게
    const px = Math.max(-WING_IN + 0.3, Math.min(WING_IN - 0.3, c.x + face * dist * Math.cos(t)));
    const py = Math.max(1.25, c.y - dist * Math.sin(t) + 0.15);
    x.focus({ pos: [px, py, c.z - walkDir(k) * 0.35], target: [c.x, c.y + 0.32, c.z] }, first ? 1.1 : 0.8);
    const hc = hallColor(EVENTS[i]!.hall);
    const mp = miniPos(i);
    this.marker.position.set(mp.x, mp.y + 0.02, mp.z);
    ((this.marker.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).emissive.set(hc);
    ((this.beam!.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color).set(hc);
    this.lightHall(EVENTS[i]!.hall, false, new THREE.Vector3(s * WING_IN + face * 0.7, 0.08, c.z));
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
      x.focus({ pos: [side * (WING_OUT + 0.6), 3.0, f.z + (narrow ? 5.5 : 4.5)], target: [f.x + side * 1.4, 1.8, f.z] }, 0.9);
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

// ───────── 체험: 견줌 벽 · 힘의 색 약속 ─────────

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
      for (const [lab, txt] of [
        ['그때', c.then],
        ['지금', c.now]
      ] as const) {
        const p = document.createElement('p');
        const s = document.createElement('strong');
        s.textContent = `${lab}: `;
        p.append(s, txt);
        li.appendChild(p);
      }
      if (c.bars) {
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
      }
      if (c.draw === 'girderSusp') {
        const p = document.createElement('p');
        for (const [t, col] of [
          [TEXT.force.push, '#ff7a5c'],
          [' · ', ''],
          [TEXT.force.pull, '#6aa6ff']
        ] as const) {
          const s = document.createElement('span');
          s.textContent = t;
          if (col) s.style.cssText = `color:${col};font-weight:900`;
          p.appendChild(s);
        }
        li.appendChild(p);
      }
      if (c.tag) li.appendChild(noteEl(c.tag));
      if (c.foot) li.appendChild(noteEl(c.foot));
      list.appendChild(li);
    }
    x.panel.body.appendChild(list);
    x.panel.text(COMPARE.side, 'mk-exp-small');
    const narrow = x.layer.clientWidth < 760;
    x.focus({ pos: [0, narrow ? 2.8 : 3.1, -D / 2 + (narrow ? 7.5 : 6.0)], target: [0, narrow ? 2.8 : 3.1, -D / 2] }, 1.0);
    x.setOrbitLimits(3, 12);
  }
  update(): void {}
  exit(): void {}
}

class ForceExperience implements Experience {
  constructor(private at: { x: number; z: number; rot: number }) {}
  enter(x: ExperienceCtx): void {
    const F = TEXT.force;
    x.panel.title(F.title, TEXT.museum);
    const chips = document.createElement('p');
    chips.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin:0 0 4px';
    const chip = (bg: string, t: string): string => `<span style="background:${bg};color:#fff;font-weight:900;font-size:15px;padding:5px 12px;border-radius:999px">${t}</span>`;
    chips.innerHTML = chip(PUSH, `→ ■ ←  ${F.push}`) + chip(PULL, `← ■ →  ${F.pull}`);
    x.panel.body.appendChild(chips);
    x.panel.text(F.head);
    const list = document.createElement('ol');
    list.className = 'tt-pow';
    for (const f of FORCES) {
      const li = document.createElement('li');
      li.style.setProperty('--tm-hc', f.kind === 'push' ? '#ff7a5c' : f.kind === 'pull' ? '#6aa6ff' : '#e0b43a');
      const b = document.createElement('b');
      b.textContent = f.title;
      const p1 = document.createElement('p');
      p1.textContent = f.what;
      const p2 = document.createElement('p');
      p2.textContent = f.good;
      const p3 = document.createElement('p');
      p3.textContent = f.line;
      const h = document.createElement('small');
      h.textContent = `→ ${f.hallName}`;
      li.append(b, p1, p2, p3, h);
      list.appendChild(li);
    }
    x.panel.body.appendChild(list);
    x.panel.body.appendChild(noteEl(NOTE.simple));
    const narrow = x.layer.clientWidth < 760;
    const d = narrow ? 3.8 : 2.9;
    const fx = Math.sin(this.at.rot);
    const fz = Math.cos(this.at.rot);
    x.focus({ pos: [this.at.x + fx * d, 1.8, this.at.z + fz * d], target: [this.at.x, 1.35, this.at.z] }, 1.0);
    x.setOrbitLimits(1.6, 6);
  }
  update(): void {}
  exit(): void {}
}

// ───────── 체험: 안내 로봇 ─────────

class GuideExperience implements Experience {
  constructor(
    private lobby: BuildLobby,
    private robot: THREE.Object3D
  ) {}
  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.robot.name, TEXT.museum);
    x.panel.text([TEXT.robot.hello, TEXT.robot.focus, TEXT.robot.force, TEXT.robot.timeline, TEXT.robot.compare, TEXT.robot.doors]);
    x.panel.text([TEXT.doors.first, TEXT.robot.pick], 'mk-exp-small');
    const list = document.createElement('div');
    list.className = 'mk-exp-halls';
    BUILD_HALLS.forEach((h, i) => {
      const open = isBuildHallOpen(h.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.style.setProperty('--mk-hc', css(h.color));
      b.innerHTML = `<strong></strong><small></small>`;
      b.querySelector('strong')!.textContent = `${i + 1}관 · ${h.name}${open ? '' : ` · ${TEXT.soonTag}`}`;
      b.querySelector('small')!.textContent = `${h.blurb} · 기둥: ${buildHallInfo(h.id).pillar}`;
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

// ───────── 힘의 색 약속 탁자의 작은 모형 ─────────

/** 화살표 한 개(3D): from → to, 머리가 to */
function arrow3(g: THREE.Object3D, mat: THREE.Material, from: THREE.Vector3, to: THREE.Vector3, r = 0.012): void {
  const dir = to.clone().sub(from);
  const len = dir.length();
  dir.normalize();
  const headL = Math.min(0.06, len * 0.45);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len - headL, 10), mat);
  shaft.position.copy(from).addScaledVector(dir, (len - headL) / 2);
  shaft.quaternion.copy(q);
  g.add(shaft);
  const head = new THREE.Mesh(new THREE.ConeGeometry(r * 2.8, headL, 14), mat);
  head.position.copy(from).addScaledVector(dir, len - headL / 2);
  head.quaternion.copy(q);
  g.add(head);
}

/** 탁자 위 네 모형(탁자 윗면 y = 0 기준, 폭 = x, 앞 = +z): 돌 기둥 · 줄 · 보 · 아치 */
function forceModels(P: Pal, bright: boolean): THREE.Group {
  const g = new THREE.Group();
  const stone = P.get('fStone', () => new THREE.MeshStandardMaterial({ color: 0xa8a294, roughness: 0.85, flatShading: true }));
  const woodM = P.get('fWood', () => new THREE.MeshStandardMaterial({ color: 0x9a6a3e, roughness: 0.7 }));
  const ropeM = P.get('fRope', () => new THREE.MeshStandardMaterial({ color: 0xd8c08a, roughness: 0.9 }));
  const keyM = P.get('fKey', () => new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.8 }));
  const push = P.get('fPush', () => new THREE.MeshStandardMaterial({ color: FORCE_PUSH, emissive: FORCE_PUSH, emissiveIntensity: bright ? 0.35 : 0.9, roughness: 0.5 }));
  const pull = P.get('fPull', () => new THREE.MeshStandardMaterial({ color: FORCE_PULL, emissive: FORCE_PULL, emissiveIntensity: bright ? 0.35 : 0.9, roughness: 0.5 }));
  const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const xs = [-0.96, -0.32, 0.32, 0.96];
  // 1 돌 기둥: 위에서 누르는 짐 + 옆에서 마주 보는 화살표
  {
    const x = xs[0]!;
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.14), stone);
    col.position.set(x, 0.17, 0);
    g.add(col);
    arrow3(g, push, V(x, 0.62, 0), V(x, 0.37, 0), 0.014);
    arrow3(g, push, V(x - 0.24, 0.17, 0), V(x - 0.09, 0.17, 0), 0.012);
    arrow3(g, push, V(x + 0.24, 0.17, 0), V(x + 0.09, 0.17, 0), 0.012);
  }
  // 2 줄: 팔에 매단 줄 + 아래 추, 벌어지는 화살표(위·아래로)
  {
    const x = xs[1]!;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.64, 0.03), woodM);
    post.position.set(x - 0.16, 0.32, -0.06);
    g.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.03), woodM);
    arm.position.set(x - 0.06, 0.625, -0.06);
    g.add(arm);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.36, 8), ropeM);
    r.position.set(x, 0.43, -0.06);
    g.add(r);
    const wt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.1), stone);
    wt.position.set(x, 0.21, -0.06);
    g.add(wt);
    arrow3(g, pull, V(x + 0.06, 0.44, -0.06), V(x + 0.06, 0.6, -0.06), 0.011);
    arrow3(g, pull, V(x + 0.06, 0.42, -0.06), V(x + 0.06, 0.27, -0.06), 0.011);
  }
  // 3 보: 두 받침 위 나무 보(조금 휨) — 윗면 붉은 띠(마주 보는 화살표), 아랫면 푸른 띠(벌어지는 화살표)
  {
    const x = xs[2]!;
    for (const dx of [-0.2, 0.2]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.12), stone);
      s.position.set(x + dx, 0.09, 0);
      g.add(s);
    }
    const curve = (u: number): number => -0.03 * (1 - Math.pow(u / 0.24, 2));
    const seg = 12;
    for (let k = 0; k < seg; k++) {
      const u0 = -0.24 + (k / seg) * 0.48;
      const u1 = -0.24 + ((k + 1) / seg) * 0.48;
      const um = (u0 + u1) / 2;
      const y = 0.18 + 0.03 + curve(um);
      const rz = Math.atan2(curve(u1) - curve(u0), u1 - u0);
      for (const [mat, dy, hh] of [
        [woodM, 0, 0.06],
        [push, 0.026, 0.012],
        [pull, -0.026, 0.012]
      ] as const) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0 + 0.002, hh, mat === woodM ? 0.1 : 0.102), mat);
        b.position.set(x + um, y + dy, 0);
        b.rotation.z = rz;
        g.add(b);
      }
    }
    const load = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.08), stone);
    load.position.set(x, 0.27, 0);
    g.add(load);
    arrow3(g, push, V(x - 0.25, 0.36, 0.07), V(x - 0.08, 0.36, 0.07), 0.01);
    arrow3(g, push, V(x + 0.25, 0.36, 0.07), V(x + 0.08, 0.36, 0.07), 0.01);
    arrow3(g, pull, V(x - 0.04, 0.1, 0.08), V(x - 0.17, 0.1, 0.08), 0.01);
    arrow3(g, pull, V(x + 0.04, 0.1, 0.08), V(x + 0.17, 0.1, 0.08), 0.01);
  }
  // 4 아치: 쐐기 돌 아홉 + 두 받침, 짐이 돌을 따라 받침으로(붉은 화살표)
  {
    const x = xs[3]!;
    const r = 0.17;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI - ((i + 0.5) / 9) * Math.PI;
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.1), i === 4 ? keyM : stone);
      v.position.set(x + Math.cos(a) * r, 0.06 + Math.sin(a) * r, 0);
      v.rotation.z = a - Math.PI / 2;
      g.add(v);
    }
    for (const s of [-1, 1]) {
      const ab = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.12), stone);
      ab.position.set(x + s * (r + 0.01), 0.04, 0);
      g.add(ab);
    }
    for (const s of [-1, 1]) {
      const a0 = Math.PI / 2 + s * 0.35;
      const a1 = Math.PI / 2 + s * 1.3;
      const rr = r + 0.07;
      arrow3(g, push, V(x + Math.cos(a0) * rr, 0.06 + Math.sin(a0) * rr, 0.06), V(x + Math.cos(a1) * rr, 0.06 + Math.sin(a1) * rr, 0.06), 0.01);
    }
    arrow3(g, push, V(x, 0.5, 0), V(x, 0.3, 0), 0.012);
  }
  return g;
}

// ───────── 로비 ─────────

export class BuildLobby implements Hall {
  readonly id = 'lobby' as const;
  readonly name = TEXT.name;
  readonly color = BUILD_LOBBY_COLOR;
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
    BUILD_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      if (isBuildHallOpen(h.id)) doors.push({ to: h.id, label: h.short, kicker: `${i + 1}관`, color: h.color, wall: dw.wall, offset: dw.offset, width: DOOR_W, height: DOOR_H });
    });
    doors.push({ to: 'home', label: TEXT.exitLabel, kicker: TEXT.exitKicker, color: 0xe8dcc8, wall: 's', offset: 0, width: 2.4, height: 3.4, verb: TEXT.exitVerb });
    const room = kit.room({ shape: 'rect', width: W, depth: D, height: H, color: BUILD_SAFETY, color2: BUILD_LOBBY_COLOR, doors, reflect: 0.35, tile: 1.5, pillarEvery: 5 });
    this.doors = room.doors;
    for (const d of room.doors) if (d.spec.to !== 'home') this.fronts.set(d.spec.to, { x: d.front.x, z: d.front.z });
    kit.shadowBudget = 2;

    const atlas = buildAtlas(bright);
    const P = new Pal();
    const statics = new THREE.Group();
    kit.root.add(statics);
    const cards = new THREE.Group();
    const postM = P.get('post', () => darkMetal({ color: 0x2a2d31, rough: 0.35 }));
    const concM = P.get('wingConc', () => new THREE.MeshStandardMaterial({ color: bright ? 0xc9c6bd : 0x8a877f, roughness: 0.85 }));
    const slabM = P.get('wingSlab', () => new THREE.MeshStandardMaterial({ color: bright ? 0xb7b3a8 : 0x7a776f, roughness: 0.85 }));
    const yellowM = P.get('wingYellow', () => new THREE.MeshStandardMaterial({ color: BUILD_SAFETY, metalness: 0.35, roughness: 0.45, emissive: BUILD_SAFETY, emissiveIntensity: bright ? 0.05 : 0.18 }));
    const braceM = P.get('wingBrace', () => new THREE.MeshStandardMaterial({ color: 0x5b6068, metalness: 0.7, roughness: 0.4 }));
    const backM = P.get('cardBack', () => darkMetal({ color: 0x24262a, rough: 0.35 }));
    const stripM = boardMat(stripTexture(bright), bright, bright ? 0.6 : 1.0);
    const addBox = (g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, shadow = true): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = shadow;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const addRod = (g: THREE.Object3D, mat: THREE.Material, r: number, a: THREE.Vector3, b: THREE.Vector3): void => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 6), mat);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      g.add(m);
    };

    // ── 층층이 올라가는 건물 뼈대 두 동 ──
    for (let k = 0; k < 10; k++) {
      const s = wingOf(k);
      const face = -s;
      const zc = bayZ(k);
      const S = slabY(k);
      const xi = s * (WING_IN + 0.07);
      const xo = s * (WING_OUT - 0.07);
      const xm = (xi + xo) / 2;
      const zs = [zc - BAY_L / 2 + 0.08, zc + BAY_L / 2 - 0.08];
      // 기둥: 바닥판까지 콘크리트, 그 위 「짓는 중」 노란 쇠기둥
      for (const x of [xi, xo])
        for (const z of zs) {
          addBox(statics, concM, 0.14, S, 0.14, x, S / 2, z);
          addBox(statics, yellowM, 0.09, TOP_H, 0.09, x, S + TOP_H / 2, z);
        }
      // 아래 층 보(바깥쪽 면·옆면) — 층의 높이가 보이게
      for (let y = S - 0.95; y > 0.55; y -= 0.95) {
        addBox(statics, concM, 0.1, 0.12, BAY_L - 0.16, xo, y, zc);
        for (const z of zs) addBox(statics, concM, WING_OUT - WING_IN - 0.14, 0.12, 0.1, xm, y, z);
      }
      // 바깥쪽 면 X 버팀(아래)
      addRod(statics, braceM, 0.018, new THREE.Vector3(xo, 0.2, zs[0]!), new THREE.Vector3(xo, S - 0.12, zs[1]!));
      addRod(statics, braceM, 0.018, new THREE.Vector3(xo, 0.2, zs[1]!), new THREE.Vector3(xo, S - 0.12, zs[0]!));
      // 바닥판 + 통로 쪽 앞 띠(층 이름)
      addBox(statics, slabM, WING_OUT - WING_IN, 0.14, BAY_L - 0.04, xm, S - 0.07, zc);
      addBox(statics, backM, 0.05, 0.34, BAY_L - 0.04, s * WING_IN, S - 0.17, zc, false);
      const sw = BAY_L - 0.3;
      const strip = uvPlane(stripM, [0, 1 - (k + 1) / 10, 1, 1 - k / 10], sw, (sw * STRIP_H) / STRIP_W);
      strip.position.set(s * WING_IN + face * 0.03, S - 0.17, zc);
      strip.rotation.y = face > 0 ? Math.PI / 2 : -Math.PI / 2;
      cards.add(strip);
      // 윗층 틀(노란 테) + 바깥쪽 X 버팀
      const yt = S + TOP_H;
      addBox(statics, yellowM, 0.08, 0.08, BAY_L - 0.1, xi, yt, zc);
      addBox(statics, yellowM, 0.08, 0.08, BAY_L - 0.1, xo, yt, zc);
      for (const z of zs) addBox(statics, yellowM, WING_OUT - WING_IN - 0.1, 0.08, 0.08, xm, yt, z);
      addRod(statics, yellowM, 0.014, new THREE.Vector3(xo, S + 0.05, zs[0]!), new THREE.Vector3(xo, yt - 0.04, zs[1]!));
      addRod(statics, yellowM, 0.014, new THREE.Vector3(xo, S + 0.05, zs[1]!), new THREE.Vector3(xo, yt - 0.04, zs[0]!));
    }
    // 뼈대 동 밑 받침(낮은 턱) + 통로 쪽 노란 빛 줄 + 충돌
    const kerbM = emissive(BUILD_SAFETY, bright ? 0.9 : 2.2);
    for (const s of [-1, 1]) {
      const xm = (s * (WING_IN + WING_OUT)) / 2;
      addBox(statics, slabM, WING_OUT - WING_IN + 0.1, 0.1, WING_S - WING_N + 0.1, xm, 0.05, 0);
      const kerb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, WING_S - WING_N), kerbM);
      kerb.position.set(s * WING_IN - s * 0.02, 0.115, 0);
      statics.add(kerb);
      kit.collider.addBox(xm, 0, (WING_OUT - WING_IN) / 2 + 0.12, (WING_S - WING_N) / 2 + 0.1, 0);
    }

    // ── 사건: 카드(통로 쪽 면) + 바닥판 위 미니어처 + 바깥쪽 면 사진 ──
    const rimM: THREE.Material[] = [];
    EVENTS.forEach((e, i) => {
      const k = floorOf(i);
      const s = wingOf(k);
      const face = -s;
      const c = cardCenter(i);
      const w = cardW(k);
      const h = cardH(k);
      const holder = new THREE.Group();
      holder.position.copy(c);
      holder.rotation.set(cardTilt(k), face > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 'YXZ');
      const card = uvPlane(atlas.mat, atlas.uv(i), w, h);
      card.position.z = 0.016;
      holder.add(card);
      cards.add(holder);
      const back = new THREE.Group();
      back.position.copy(c);
      back.rotation.copy(holder.rotation);
      addBox(back, backM, w + 0.06, h + 0.06, 0.025, 0, 0, 0, false);
      statics.add(back);
      // 카드 위 모서리에서 바닥판 앞 띠 아래까지 걸이 둘
      const hangY = slabY(k) - 0.34;
      for (const dz of [-w / 3, w / 3]) {
        const a = new THREE.Vector3(0, h / 2, -0.01).applyEuler(holder.rotation).add(c);
        a.z = c.z + dz;
        const b = new THREE.Vector3(s * WING_IN + face * 0.02, hangY, c.z + dz);
        if (a.distanceTo(b) > 0.02) addRod(statics, postM, 0.012, a, b);
      }
      // 미니어처
      const m = MINI[e.mini](hallColor(e.hall), P);
      m.object.rotation.y = (face > 0 ? 0 : Math.PI) + walkDir(k) * face * 0.35;
      m.object.updateMatrixWorld(true);
      const bx = new THREE.Box3().setFromObject(m.object);
      const span = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z);
      const hgt = bx.max.y - bx.min.y;
      m.object.scale.multiplyScalar(Math.min(0.66 / span, 0.58 / hgt));
      m.object.updateMatrixWorld(true);
      bx.setFromObject(m.object);
      const mp = miniPos(i);
      m.object.position.set(mp.x - (bx.max.x + bx.min.x) / 2, mp.y - bx.min.y + 0.002, mp.z - (bx.max.z + bx.min.z) / 2);
      statics.add(m.object);
      this.minis.push(m);
      // 로비 사진(뼈대 바깥쪽 면, 그 사건 자리)
      const p = e.photo ? findPhoto(BUILD_PHOTOS, e.photo) : undefined;
      const fr = photoFrame('build', p, { width: 1.15, bright });
      if (fr && p) {
        const ph = (1.15 * (p.h ?? 3)) / (p.w ?? 4);
        const py = 1.75;
        fr.position.set(s * (WING_OUT + 0.06), py, eventZ(i));
        fr.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
        kit.root.add(fr);
        // 액자 테·속 종이는 사진마다 같으니 재질을 나누어 쓰고 뼈대와 함께 합친다(그리기 호출 줄이기). 사진·출처 글은 그대로
        (fr.children.slice(0, 2) as THREE.Mesh[]).forEach((m, j) => {
          if (rimM[j]) (m.material as THREE.Material).dispose();
          m.material = rimM[j] ??= m.material as THREE.Material;
          statics.attach(m);
        });
        // 밝은 방에서는 제목·출처 글이 어두운 색이라 뒤판도 밝게(검은 판에서는 안 읽힌다)
        const photoBackM = bright ? P.get('photoBack', () => new THREE.MeshStandardMaterial({ color: 0xece6d8, roughness: 0.8 })) : backM;
        addBox(statics, photoBackM, 0.04, ph + 0.44, 1.36, s * (WING_OUT + 0.02), py - 0.03, eventZ(i), false);
        const tag = textPlane(BOARDS.photoTag(k + 1, e.title), 0.085, { size: 44, weight: 800, color: bright ? '#2a1d04' : '#ffe9a8', pad: 6 });
        tag.position.set(s * (WING_OUT + 0.065), py + ph / 2 + 0.13, eventZ(i));
        tag.rotation.y = fr.rotation.y;
        kit.root.add(tag);
      }
    });

    // ── 꼭대기: 「지금 짓고 있는 층」 판 + 작은 타워 크레인(동쪽 10층 위) ──
    {
      const k = 9;
      const s = wingOf(k);
      const face = -s;
      const S = slabY(k);
      const zc = bayZ(k);
      const tw = 2.8;
      const th = (tw * 520) / 1400;
      const tilt = 0.4;
      const top = new THREE.Mesh(new THREE.PlaneGeometry(tw, th), boardMat(topTexture(bright), bright, 0.9));
      top.position.set(s * WING_IN + face * (0.12 + (th / 2) * Math.sin(tilt)), S + 0.14 + th / 2, zc);
      top.rotation.set(tilt, face > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 'YXZ');
      top.userData.noAO = true;
      kit.root.add(top);
      const tb = new THREE.Group();
      tb.position.copy(top.position);
      tb.rotation.copy(top.rotation);
      addBox(tb, backM, tw + 0.08, th + 0.08, 0.03, 0, 0, -0.02, false);
      statics.add(tb);
      // 크레인: 칸 바깥쪽 위에 마스트 + 지브 + 평형추
      const cx = s * (WING_OUT - 0.4);
      const cz = zc - walkDir(k) * 1.5;
      const base = S + TOP_H;
      const mh = 1.7;
      for (const dx of [-0.12, 0.12]) for (const dz of [-0.12, 0.12]) addBox(statics, yellowM, 0.04, mh, 0.04, cx + dx, base + mh / 2, cz + dz);
      for (let y = base + 0.2; y < base + mh; y += 0.34) {
        addBox(statics, yellowM, 0.28, 0.025, 0.025, cx, y, cz - 0.12);
        addBox(statics, yellowM, 0.28, 0.025, 0.025, cx, y, cz + 0.12);
      }
      const jy = base + mh + 0.06;
      addBox(statics, yellowM, 0.2, 0.12, 2.6, cx, jy, cz + walkDir(k) * 0.7);
      addBox(statics, braceM, 0.32, 0.22, 0.4, cx, jy, cz - walkDir(k) * 0.55);
      addBox(statics, braceM, 0.3, 0.26, 0.3, cx, jy + 0.18, cz);
      const hookZ = cz + walkDir(k) * 1.6;
      addRod(statics, postM, 0.008, new THREE.Vector3(cx, jy - 0.06, hookZ), new THREE.Vector3(cx, base + 0.45, hookZ));
      addBox(statics, braceM, 0.12, 0.08, 0.08, cx, base + 0.41, hookZ);
    }

    // ── 연표 첫머리 문(세 탭 창 전시대) ──
    {
      const gate = new THREE.Group();
      const gw = 9.0;
      const gh = (gw * 260) / 2048;
      const gy = 3.5;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), boardMat(gateTexture(bright), bright));
      face.position.set(0, gy, 0.04);
      face.userData.noAO = true;
      gate.add(face);
      const beamM = darkMetal({ color: 0x24262a, rough: 0.3 });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.3, gh + 0.2, 0.06), beamM);
      beam.position.set(0, gy, 0);
      gate.add(beam);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.3, 0.03, 0.02), emissive(BUILD_SAFETY, bright ? 1.6 : 3.2));
      glow.position.set(0, gy - gh / 2 - 0.1, 0.04);
      gate.add(glow);
      for (const sx of [-gw / 2 - 0.05, gw / 2 + 0.05]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, gy + gh / 2, 0.16), beamM);
        post.position.set(sx, (gy + gh / 2) / 2, 0);
        post.castShadow = true;
        gate.add(post);
        kit.collider.addCircle(sx, GATE_Z, 0.2);
      }
      mergeStatic(gate);
      kit.station({ id: 'timeline', title: TEXT.timeline.title, pos: [0, GATE_Z], object: gate, pedestal: 'none', size: 1, collide: 0, reach: 3.2, bubbleY: 2.0, spot: false, verb: TEXT.timeline.verb, experience: new TabsExperience(this, 0) });
    }

    // ── 옆벽 문: 열린 관은 kit 문, 닫힌 관은 닫힌 문 + 「준비 중」 ──
    const facade = new THREE.Group();
    const dFrameM = darkMetal({ color: 0x1b1f26, rough: 0.3 });
    const leafM = new THREE.MeshStandardMaterial({ color: bright ? 0x59606a : 0x2a313c, metalness: 0.7, roughness: 0.35 });
    const barM = new THREE.MeshStandardMaterial({ color: 0xd9b44a, metalness: 0.9, roughness: 0.3 });
    const pedM = bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, roughness: 0.5 }) : darkMetal({ color: 0x1c1f22, rough: 0.25 });
    BUILD_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      const open = isBuildHallOpen(h.id);
      if (!open) {
        const g = new THREE.Group();
        const fw = 0.22;
        const dep = 0.3;
        const mk = (w: number, hh: number, px: number, py: number, mat: THREE.Material): void => {
          const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, dep), mat);
          m.position.set(px, py, dep / 2);
          m.castShadow = true;
          g.add(m);
        };
        mk(fw, DOOR_H + fw, -DOOR_W / 2 - fw / 2, (DOOR_H + fw) / 2, dFrameM);
        mk(fw, DOOR_H + fw, DOOR_W / 2 + fw / 2, (DOOR_H + fw) / 2, dFrameM);
        mk(DOOR_W + fw * 2, fw, 0, DOOR_H + fw / 2, dFrameM);
        for (const sx of [-1, 1]) {
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W / 2 - 0.02, DOOR_H, 0.08), leafM);
          leaf.position.set((sx * DOOR_W) / 4, DOOR_H / 2, 0.06);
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
        const plate = uvPlane(atlas.mat, atlas.uv(EVENTS.length + i), 2.2, 1.375);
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
      const mm = (DOOR_MINI[h.id] ?? M.miniDolmen)(h.color, P);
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
      const info = buildHallInfo(h.id);
      kit.panel({
        title: h.name,
        kicker: open ? `${i + 1}관` : `${i + 1}관 · ${TEXT.soonTag}`,
        body: [h.blurb, `어떤 힘을 어떻게 견디나: ${info.force}`, `기둥: ${info.pillar}`].join('\n'),
        color: h.color,
        width: 2.1,
        ratio: 0.82,
        pos: [dw.x + dw.inward * 0.06, dw.offset + 2.55],
        rotY: dw.rotY,
        y: 1.95
      });
    });
    mergeStatic(facade);
    kit.root.add(facade);
    kit.root.add(cards);
    mergeStatic(cards);

    // ── 북쪽 벽: 그때 → 지금 벽 + 사람 판 + 사진 출처 판 ──
    {
      const CMP_Z = -D / 2 + 3.4;
      const cw = 10.0;
      const chh = (cw * CMP_H) / CMP_W;
      const wall = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(cw, chh), boardMat(compareTexture(bright), bright, 0.8));
      face.position.set(0, 0, 0.035);
      face.userData.noAO = true;
      wall.add(face);
      wall.add(new THREE.Mesh(new THREE.BoxGeometry(cw + 0.12, chh + 0.12, 0.05), darkMetal({ color: 0x2a2620, rough: 0.35 })));
      wall.position.set(0, 3.05, -D / 2 + 0.06 - CMP_Z);
      const holder = new THREE.Group();
      holder.add(wall);
      kit.station({ id: 'compare', title: COMPARE.title, pos: [0, CMP_Z], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 3.2, bubbleY: 1.9, spot: false, verb: COMPARE.verb, experience: new CompareExperience() });
      for (const dx of [-3.5, 0, 3.5]) kit.spot({ target: [dx, 3.0, -D / 2 + 0.2], from: [dx, H - 0.2, -D / 2 + 4.4], intensity: 55, angle: 0.45, color: 0xfff6ea, cone: false });

      const iw = 4.6;
      const ih = (iw * INV_H) / INV_W;
      const inv = new THREE.Group();
      const iface = new THREE.Mesh(new THREE.PlaneGeometry(iw, ih), boardMat(inventorsTexture(bright), bright, 0.8));
      iface.position.z = 0.035;
      iface.userData.noAO = true;
      inv.add(iface);
      inv.add(new THREE.Mesh(new THREE.BoxGeometry(iw + 0.1, ih + 0.1, 0.05), darkMetal({ color: 0x2a2620, rough: 0.35 })));
      const ix = -8.1;
      const IZ = -D / 2 + 2.8;
      inv.position.set(0, 2.75, -D / 2 + 0.06 - IZ);
      const ih2 = new THREE.Group();
      ih2.add(inv);
      kit.station({ id: 'inventors', title: BOARDS.inventors.title, pos: [ix, IZ], object: ih2, pedestal: 'none', size: 0.8, collide: 0, reach: 2.6, bubbleY: 1.7, spot: false, verb: BOARDS.inventors.verb, experience: new TabsExperience(this, 1) });
      kit.spot({ target: [ix, 2.9, -D / 2 + 0.2], from: [ix, H - 0.2, -D / 2 + 3.6], intensity: 50, angle: 0.5, color: 0xfff6ea, cone: false });

      const px = 8.1;
      const ph = new THREE.Group();
      const board = panelMesh({
        title: BOARDS.photos.title,
        kicker: BOARDS.photos.kicker,
        body: [BOARDS.photos.body, `걸린 사진 ${BUILD_PHOTOS.length}장 · 로비 사진 다섯 장은 연표 뼈대 바깥쪽 면에 걸려 있어요.`].join('\n'),
        color: BUILD_SAFETY,
        width: 4.0,
        ratio: 0.62
      });
      board.position.set(0, 2.7, -D / 2 + 0.06 - IZ);
      ph.add(board);
      kit.station({ id: 'photos', title: BOARDS.photos.title, pos: [px, IZ], object: ph, pedestal: 'none', size: 0.8, collide: 0, reach: 2.6, bubbleY: 1.6, spot: false, verb: BOARDS.photos.verb, experience: new TabsExperience(this, 2) });
      kit.spot({ target: [px, 2.7, -D / 2 + 0.2], from: [px, H - 0.2, -D / 2 + 3.6], intensity: 45, angle: 0.5, color: 0xfff6ea, cone: false });
    }

    // ── 입구: 「건설 기술이란」 판(왼쪽) · 조작법 판(오른쪽) ──
    const entranceBoard = (x: number, z: number, rot: number, makeFace: () => THREE.Object3D, bw: number, legY: number): void => {
      const k = new THREE.Group();
      k.add(makeFace());
      const legM = P.get('boardLeg', () => darkMetal());
      const legs: THREE.Mesh[] = [];
      for (const sx of [-bw / 2 + 0.2, bw / 2 - 0.2]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, legY, 0.06), legM);
        leg.position.set(sx, legY / 2, -0.03);
        k.add(leg);
        legs.push(leg);
      }
      k.position.set(x, 0, z);
      k.rotation.y = rot;
      kit.root.add(k);
      for (const l of legs) statics.attach(l); // 다리는 두 판 것을 뼈대와 함께 합친다
      kit.collider.addBox(x, z, bw / 2 + 0.05, 0.15, rot);
    };
    {
      const bw = 3.1;
      const bh = (bw * FRAME_H) / FRAME_W;
      entranceBoard(
        -6.7,
        17.9,
        0.85,
        () => {
          const g = new THREE.Group();
          const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), boardMat(frameTexture(bright), bright, 0.9));
          face.position.set(0, 0.8 + bh / 2, 0.03);
          face.userData.noAO = true;
          g.add(face);
          const back = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.1, bh + 0.1, 0.04), darkMetal({ color: 0x2a2620, rough: 0.35 }));
          back.position.set(0, 0.8 + bh / 2, 0);
          g.add(back);
          mergeStatic(g);
          return g;
        },
        bw,
        0.8
      );
      kit.spot({ target: [-6.7, 1.9, 17.9], from: [-4.8, H - 0.3, 15.8], intensity: 60, angle: 0.42, color: 0xfff6ea, cone: false });
    }
    entranceBoard(
      6.7,
      17.9,
      -0.85,
      () => {
        const board = panelMesh({ title: TEXT.controls.title, body: TEXT.controls.lines.join('\n'), kicker: TEXT.controls.kicker, color: BUILD_SAFETY, width: 2.3, ratio: 0.82 });
        board.position.y = 1.85;
        return board;
      },
      2.3,
      0.95
    );

    // ── 입구: 힘의 색 약속 탁자(누르는 힘 = 붉은색, 당기는 힘 = 푸른색) ──
    {
      const at = { x: -3.6, z: 15.9, rot: 0.32 };
      const st = new THREE.Group();
      const tableTop = 0.86;
      const topM = P.get('tableTop', () => new THREE.MeshStandardMaterial({ color: bright ? 0xe9e5da : 0x2c2e33, roughness: 0.6 }));
      addBox(st, topM, 2.6, 0.06, 0.7, 0, tableTop - 0.03, 0);
      addBox(st, P.get('tableBody', () => darkMetal({ color: 0x23262b, rough: 0.4 })), 2.5, tableTop - 0.06, 0.6, 0, (tableTop - 0.06) / 2, 0);
      const models = forceModels(P, bright);
      models.position.set(0, tableTop, -0.02);
      st.add(models);
      // 탁자 앞 이름표 띠(비스듬히)
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(2.5, (2.5 * 180) / 2048), boardMat(forceStripTexture(bright), bright, 0.9));
      strip.position.set(0, tableTop + 0.1, 0.27);
      strip.rotation.x = -Math.PI / 2 + 0.75;
      strip.userData.noAO = true;
      st.add(strip);
      // 탁자 뒤 약속 판(다리 둘)
      const fw = 2.6;
      const fh = (fw * FORCE_H) / FORCE_W;
      const fy = tableTop + 0.62 + fh / 2;
      const ff = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), boardMat(forceTexture(bright), bright, 0.9));
      ff.position.set(0, fy, -0.42);
      ff.userData.noAO = true;
      st.add(ff);
      addBox(st, backM, fw + 0.08, fh + 0.08, 0.03, 0, fy, -0.44, false);
      for (const sx of [-fw / 2 + 0.15, fw / 2 - 0.15]) addBox(st, postM, 0.05, fy - fh / 2, 0.05, sx, (fy - fh / 2) / 2, -0.47);
      // 모형 넷은 움직이지 않는다 — 재질마다 한 메시로(합치지 않으면 화살표·보 조각만 호출 100 가까이)
      mergeStatic(st);
      st.rotation.y = at.rot;
      kit.station({ id: 'force', title: TEXT.force.title, pos: [at.x, at.z], object: st, pedestal: 'none', size: 1.2, collide: 0, reach: 2.4, bubbleY: 2.2, spot: false, verb: TEXT.force.verb, experience: new ForceExperience(at) });
      kit.collider.addBox(at.x, at.z - 0.05, 1.35, 0.5, at.rot);
      kit.spot({ target: [at.x, 1.3, at.z], from: [at.x + 1.0, H - 0.3, at.z + 2.6], intensity: 70, angle: 0.45, color: 0xfff6ea, cone: false });
    }

    // ── 안내 로봇 ──
    const robot = guideRobot(BUILD_SAFETY, 0xfff2c8);
    this.minis.push(robot);
    robot.object.rotation.y = Math.PI * 0.9;
    kit.spot({ target: [3.5, 0.9, 16.0], from: [2.8, H - 0.4, 17.8], intensity: 70, angle: 0.22, cone: true, coneOpacity: 0.06 });
    kit.talk({ id: 'guide', title: TEXT.robot.name, pos: [3.5, 16.0], object: robot.object, collide: 0.45, reach: 2.2, experience: new GuideExperience(this, robot.object), bubbleY: 1.7 });

    // ── 조명 ──
    kit.spot({ target: [0, 1.0, 5], from: [0.5, H - 0.2, 10], intensity: 280, angle: 0.75, shadow: true, cone: false });
    kit.spot({ target: [0, 1.0, -6], from: [-0.5, H - 0.2, -1], intensity: 250, angle: 0.75, shadow: true, cone: false });
    // 뼈대 통로 쪽 면(카드)을 비추는 빛: 층마다 하나
    for (let k = 0; k < 10; k++) {
      const s = wingOf(k);
      kit.spot({ target: [s * WING_IN, cardY(k), bayZ(k)], from: [-s * 1.2, H - 0.2, bayZ(k) + 0.6], intensity: bright ? 45 : 70, angle: 0.6, color: 0xfff4e6, cone: false });
    }
    // 바깥 통로·사진
    for (const s of [-1, 1]) for (const z of [7, -3]) kit.spot({ target: [s * (WING_OUT + 0.3), 1.6, z], from: [s * 7.6, H - 0.2, z + 1], intensity: bright ? 50 : 80, angle: 0.75, color: 0xfff4e6, cone: false });

    mergeStatic(statics);
    mergeKitPanels(kit.root, 'lobby:panels');
    mergeLobbyDoors(kit, room.doors, [facade]);
    this.updaters.push(ceilingHider(kit, H));
    kit.spawn(0, D / 2 - 1.6, Math.PI);
  }

  /** 바닥의 점 from → 문 앞 f 까지 지날 점들(뼈대 동 사이 통로나 맞은편 바깥 통로에 있으면 뼈대 끝을 돌아서) */
  private route(from: THREE.Vector3, f: { x: number; z: number }): THREE.Vector3[] {
    const y = 0.08;
    const cx = Math.sign(f.x) * CORRIDOR_X;
    const pts = [new THREE.Vector3(from.x, y, from.z)];
    const inWing = from.z < WING_S + 0.3 && from.z > WING_N - 0.3;
    const inAisle = Math.abs(from.x) < WING_IN + 0.3 && inWing;
    const otherSide = Math.abs(from.x) > WING_OUT - 0.1 && Math.sign(from.x) !== Math.sign(f.x) && inWing;
    if (inAisle || otherSide) {
      // 가까운 뼈대 끝(남·북)을 돌아서
      const endZ = Math.abs(from.z - END_S) + Math.abs(f.z - END_S) <= Math.abs(from.z - END_N) + Math.abs(f.z - END_N) ? END_S : END_N;
      pts.push(new THREE.Vector3(from.x, y, endZ), new THREE.Vector3(cx, y, endZ));
    } else if (from.z >= WING_S + 0.3) {
      pts.push(new THREE.Vector3(cx, y, Math.min(from.z, END_S + 1.2)));
    } else if (from.z <= WING_N - 0.3) {
      pts.push(new THREE.Vector3(cx, y, Math.max(from.z, END_N - 1.2)));
    } else {
      pts.push(new THREE.Vector3(cx, y, from.z));
    }
    pts.push(new THREE.Vector3(cx, y, f.z + 0.4), new THREE.Vector3(f.x, y, f.z));
    return pts;
  }

  /** from(바닥) → 문 앞까지 빛 점 길 + 문 앞 빛 웅덩이. 만든 것은 group 아래에 */
  lightDoor(group: THREE.Group, f: { x: number; z: number }, from: THREE.Vector3, color: number): { path: FlowDots; pulse: THREE.Mesh } {
    const path = new FlowDots(new THREE.CatmullRomCurve3(this.route(from, f), false, 'centripetal'), { count: 64, color, size: 0.16, speed: 3 });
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
    const dots = new FlowDots(new THREE.CatmullRomCurve3(this.route(new THREE.Vector3(p.x, 0, p.z), f), false, 'centripetal'), { count: 90, color: hallColor(id), size: 0.2, speed: 3.2 });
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

export function createBuildLobby(): Hall {
  return new BuildLobby();
}
