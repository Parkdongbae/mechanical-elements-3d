/// <reference types="vite/client" />
// 에너지 박물관 로비(docs/tech-text/energy/lobby.md, 판정 docs/tech-text/energy/_rulings.md).
// 다른 기술 박물관 로비와 같은 틀(네모 홀, 남쪽 = 입구)에 「물레방앗간과 발전소」 꼴을 입혔다.
//  - 북쪽 벽 전체(길이 약 22 m, 높이 약 6.7 m): **「에너지가 바뀌는 길」 띠**(판정 13). 서쪽에서 동쪽으로
//      ① 물탱크와 나무 물길(물) → ② 물레방아(반지름 1.55 m, 위에서 물을 받음) → 벨트 → ③ 공용 축(풀리 셋 + 큰 톱니)
//      → 맞물린 작은 톱니 → ④ 발전기 → ⑤ 전선(기둥 셋) → ⑥ 전구 여섯.
//    곁가지: 증기 기관(보일러·실린더·크로스헤드·연결봉·플라이휠)이 벨트로, 풍차(반지름 1.35 m, 축 위 탑)가 세운 벨트로 같은 축에 힘을 보탠다.
//    벨트는 모두 납작 벨트 — 넓은 면이 풀리 테를 감싸고, 폭 방향 = 풀리 축(z). 벨트마다 층(z)이 달라 서로 닿지 않는다.
//    큰 톱니(이 40)와 작은 톱니(이 16)는 맞물려 서로 반대로 돈다(인벌류트, 처음 각도는 맞물리는 곳에서 이 ↔ 골).
//    빠르기는 모두 축 각도 하나에서 나온다(벨트 = 풀리 반지름 비, 톱니 = 이 수 비) — 끝까지 이어져 보인다.
//    손잡이 「물길 열기」: 물길 문이 올라가고 떨어지는 물줄기가 굵어져 축이 빨라지고 전구가 밝아진다. 「바람 보내기」「증기 넣기」는 곁가지를 잇는다.
//  - 띠 앞: 기울인 연표 난간(카드 18장, 1.2 m 간격, 때 순서로 왼쪽 → 오른쪽) — 카드마다 꼬리표·소품·「우리나라」 표시.
//  - 입구: 「에너지란」 판·조작법 판(가운데 가까이, 옆 벽을 가리지 않게), 안내 로봇. 바닥 띠 「에너지가 바뀌는 길」.
//  - 문: 서쪽 벽 1관(남쪽)·2관(북쪽), 동쪽 벽 3관(북쪽)·4관(남쪽). 문마다 받침·요약 판은 그 문의 바깥쪽에만(다른 문 것과 섞이지 않게).
//  - 서쪽 벽 남쪽: 「그때 → 지금」 견줌 벽 세 칸(판정 15). 동쪽 벽 남쪽: 사람 판(12줄, 초상 없음). 남쪽 벽: 사진 출처 판·로비 사진(사진이 있을 때).
// 사진 표(src/tech/energy/photos.ts)는 다른 작업자가 만든다 — 파일이 없거나 비어 있으면 사진 자리를 건너뛰고, 파일이 생기면 저절로 읽는다(import.meta.glob).
// 도는 묶음(물레방아·축·풍차·플라이휠·발전기 톱니)은 묶음마다 한 메시(정점 색), 벨트는 벨트마다 한 메시(무늬가 흐름), 나머지는 재질 묶음으로 합친다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx, Hall } from '../../musk/types';
import type { HallKit } from '../../musk/kit/hallkit';
import type { Door, DoorSpec, Wall } from '../../musk/kit/room';
import type { Mini } from '../../musk/kit/minis';
import { mergeStatic } from '../../musk/kit/merge';
import { darkMetal, emissive } from '../../musk/kit/mats';
import { FONT, css, panelMesh, roundRect, textPlane, wrapText } from '../../musk/kit/text';
import { FlowDots, glowSprite, lightPool } from '../../musk/kit/fx';
import { BRIGHT } from '../../musk/kit/theme';
import { sfx } from '../../musk/kit/audio';
import { mergeKitPanels } from '../../chung/halls/mergePanels';
import { ceilingHider } from '../../lee/halls/ceilingHide';
import { mergeLobbyDoors, mergeLobbyTexts } from '../shared/lobbyMerge';
import { buildLobbyTabs, type LobbyTabsUI } from '../shared/lobbyTabs';
import { guideRobot } from '../shared/robot';
import { noteEl } from '../shared/note';
import { licenseOk, photoFrame, type PhotoInfo } from '../shared/photo';
import { ENERGY_HALLS, ENERGY_KOREA, ENERGY_LOBBY_COLOR, ENERGY_STATIONS, energyHallInfo, isEnergyHallOpen } from './registry';
import { BOARDS, CHAIN, COMPARE, EVENTS, PEOPLE, TABS_TEXT, TEXT, type CompareCell, type EnergyEvent, type MiniKey } from './lobbyData';
import * as Mi from './minis';
import { Pal } from './minis';

// ───────── 사진 표(있으면) ─────────

const photoMods = import.meta.glob<Record<string, unknown>>('./photos.ts', { eager: true });
const isPhoto = (v: unknown): v is PhotoInfo => !!v && typeof v === 'object' && typeof (v as PhotoInfo).id === 'string' && typeof (v as PhotoInfo).file === 'string';
/** photos.ts 가 내보낸 사진 배열(이름과 상관없이 첫 배열). 없으면 빈 배열 */
function energyPhotos(): PhotoInfo[] {
  for (const m of Object.values(photoMods))
    for (const v of Object.values(m ?? {})) if (Array.isArray(v) && v.length && v.every(isPhoto)) return (v as PhotoInfo[]).filter((p) => licenseOk(p.license));
  return [];
}
/** 사진 표가 내보낸 「카드 번호 → 사진 id」 표(이름이 LOBBY_PHOTO 로 끝나는 것). 없으면 빈 표 */
function lobbyPhotoMap(): Record<number, string> {
  for (const m of Object.values(photoMods))
    for (const [k, v] of Object.entries(m ?? {})) if (/LOBBY_PHOTO$/.test(k) && v && typeof v === 'object' && !Array.isArray(v)) return v as Record<number, string>;
  return {};
}
/** 연표 카드에 짝지은 로비 사진(짝짓기 표 → 사진 표의 station 이 카드 번호를 가리키는 여러 꼴: E-01, lobby-1, lobby-E-01 …) */
function lobbyPhotoOf(list: PhotoInfo[], e: EnergyEvent): PhotoInfo | undefined {
  const n = e.no;
  const nn = String(n).padStart(2, '0');
  const keys = new Set([`E-${n}`, `E-${nn}`, `lobby-${n}`, `lobby-${nn}`, `lobby-E-${nn}`, `lobby:E-${nn}`, `card-${n}`, `card-${nn}`, `lobby-card-${n}`, `lobby-card-${nn}`]);
  const mapped = lobbyPhotoMap()[n];
  return (mapped ? list.find((p) => p.id === mapped) : undefined) ?? list.find((p) => (p.station && keys.has(p.station)) || keys.has(p.id));
}

// ───────── 방 치수 ─────────
const W = 24;
const D = 28;
const H = 7.2;
/** 북쪽 벽 z */
const WALL_Z = -D / 2;
/** 문 */
const DOOR_W = 2.6;
const DOOR_H = 3.6;

// ───────── 띠 치수 ─────────
/** 무대(띠 받침) 윗면 높이 · 앞 가장자리 z · 좌우 끝 */
const STAGE_Y = 0.4;
const STAGE_Z1 = WALL_Z + 2.8;
const STAGE_X = 11.4;
/** 장치들이 서는 가운데 z */
const MZ = WALL_Z + 1.4;
/** 벨트 층(z): 물 벨트 A(맨 앞) · 증기 벨트 B · 풍차 벨트 C · 톱니 층 G(뒤) */
const ZA = MZ + 0.55;
const ZB = MZ + 0.15;
const ZC = MZ - 0.2;
const ZG = MZ - 0.55;
const BELT_W = 0.2;
const BELT_T = 0.05;

/** 물탱크 · 물길 */
const TANK_X = -10.75;
const TANK_TOP = 4.5;
const FLUME_Y = 4.0;
/** 물레방아 */
const WH_X = -8.0;
const WH_Y = 2.35;
const WH_R = 1.55;
const P1_R = 0.6;
/** 공용 축과 풀리 셋, 큰 톱니 */
const SX = -0.8;
const SY = 3.3;
const SA_R = 0.3;
const SB_R = 0.4;
const SC_R = 0.35;
/** 톱니(모듈 0.05, 이 40 · 16, 압력각 20°) */
const MOD = 0.05;
const N1 = 40;
const N2 = 16;
const PRESS = (20 * Math.PI) / 180;
const BACKLASH = 0.06;
const G_T = 0.12;
const R1 = (MOD * N1) / 2;
const R2 = (MOD * N2) / 2;
/** 발전기(작은 톱니 축) */
const GX = SX + R1 + R2;
const GY = SY;
const GEN_R = 0.72;
/** 증기 기관 플라이휠(벨트를 테에 바로 감는다) · 크랭크 · 연결봉 */
const FW_X = -3.0;
const FW_Y = 1.3;
const FW_R = 0.8;
const CRANK_R = 0.32;
const ROD_L = 0.95;
const BOILER_X = -5.4;
/** 풍차 */
const WM_X = SX;
const WM_Y = 5.35;
const WM_R = 1.35;
const WP_R = 0.55;
/** 전선 기둥 · 전구 */
const POLES = [2.6, 6.6, 10.6];
const POLE_TOP = 4.7;
const BULBS = [3.6, 4.6, 5.6, 7.6, 8.6, 9.6];
const BULB_Y = 3.45;

/** 빠르기(rad/s, 축): 물 조금 · 물 활짝 · 바람 · 증기 */
const W_WATER_LOW = 0.4;
const W_WATER_HIGH = 0.95;
const W_WIND = 0.4;
const W_STEAM = 0.4;
const W_MAX = W_WATER_HIGH + W_WIND + W_STEAM;

// ───────── 연표 난간 ─────────
const CARD_N = EVENTS.length;
const CARD_DX = 1.2;
const cardX = (i: number): number => (i - (CARD_N - 1) / 2) * CARD_DX;
/** 난간 가운데 z · 높이 · 꼬리표 기울기(뒤로 눕힘) */
const RAIL_Z = STAGE_Z1 + 0.45;
const RAIL_H = 0.72;
const TAG_TILT = 0.95;
const TAG_W = 1.05;
const TAG_H = (TAG_W * 300) / 640;
/** 꼬리표 가운데(난간 위 기울인 판) */
const TAG_Y = RAIL_H + Math.cos(TAG_TILT) * TAG_H * 0.5 + 0.02;
const TAG_Z = RAIL_Z + 0.02;
/** 소품 선반(꼬리표 뒤) */
const LEDGE_Y = RAIL_H + Math.cos(TAG_TILT) * TAG_H + 0.05;
const LEDGE_Z = RAIL_Z - Math.sin(TAG_TILT) * TAG_H * 0.5 - 0.14;
const PROP_W = 0.5;
const PROP_H = 0.36;
/** 카드 말풍선 줄 z */
const CARD_Z = RAIL_Z + 1.0;

const hallColor = (id: string | null | undefined): number => ENERGY_HALLS.find((h) => h.id === id)?.color ?? ENERGY_LOBBY_COLOR;
const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
/** 머리글 강조색(밝은 화면은 짙은 황토, 어두운 화면은 호박빛) */
const accent = (bright: boolean): string => (bright ? '#7a4a06' : '#f6c25a');

/** 문 i(0~3)의 벽·자리: 1관 서쪽 벽 남쪽, 2관 서쪽 벽 북쪽, 3관 동쪽 벽 북쪽, 4관 동쪽 벽 남쪽. outer = 같은 벽의 다른 문에서 먼 쪽(z 부호) */
function doorWall(i: number): { wall: Wall; offset: number; x: number; z: number; rotY: number; inward: [number, number]; outer: number } {
  const west = i < 2;
  const rotY = west ? Math.PI / 2 : -Math.PI / 2;
  const z = i === 0 || i === 3 ? 2.5 : -5.5;
  return { wall: west ? 'w' : 'e', offset: z, x: west ? -W / 2 : W / 2, z, rotY, inward: [Math.sin(rotY), Math.cos(rotY)], outer: z > 0 ? 1 : -1 };
}

const MINI: Record<MiniKey, (c: number, P: Pal) => Mini> = {
  hearth: Mi.miniHearth,
  watermill: Mi.miniWaterMill,
  persian: Mi.miniPersianMill,
  beam: Mi.miniBeamEngine,
  watt: Mi.miniWattEngine,
  faraday: Mi.miniFaradayDisk,
  derrick: Mi.miniDerrick,
  station: Mi.miniPowerStation,
  palace: Mi.miniPalaceLamp,
  falls: Mi.miniFalls,
  geo: Mi.miniGeoSteam,
  solar: Mi.miniSolarCell,
  rance: Mi.miniTidalRance,
  dam: Mi.miniDam,
  dome: Mi.miniDomePlant,
  pumped: Mi.miniPumped,
  licell: Mi.miniLiCell,
  seawall: Mi.miniTidalSeawall
};
const DOOR_MINI: Record<string, (c: number, P: Pal) => Mini> = { fire: Mi.miniHandGen, renew: Mi.miniSolarPanel, future: Mi.miniBattery, lab: Mi.miniCircuit };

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
  const g = c.getContext('2d')!;
  // 밝은 종이 위 짙은 글은 줄여 보일 때 바탕빛에 먹혀 가늘어진다 — 같은 색 가는 테를 둘러 굵기를 지킨다(흰 글은 그대로)
  const raw = g.fillText.bind(g);
  g.fillText = (t: string, x: number, y: number): void => {
    raw(t, x, y);
    const f = g.fillStyle;
    if (typeof f !== 'string' || new THREE.Color(f).getHSL({ h: 0, s: 0, l: 0 }).l > 0.6) return;
    const px = Number(/(\d+(?:\.\d+)?)px/.exec(g.font)?.[1] ?? 0);
    const [s, w, j] = [g.strokeStyle, g.lineWidth, g.lineJoin];
    g.strokeStyle = f;
    g.lineWidth = px * 0.045;
    g.lineJoin = 'round';
    g.strokeText(t, x, y);
    g.strokeStyle = s;
    g.lineWidth = w;
    g.lineJoin = j;
  };
  return [c, g];
}
/** 판 그림을 비추는 재질(밝은 전시장도 글이 옅어지지 않게 조금 스스로 빛남) */
function boardMat(t: THREE.Texture, bright: boolean, k = 1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: (bright ? 0.1 : 0.75) * k, roughness: 0.65 });
}
/** 판 테두리(종이 바탕 + 호박빛 테) */
function boardFrame(g: CanvasRenderingContext2D, w: number, h: number, bright: boolean): void {
  g.fillStyle = bright ? '#fbf8f1' : '#17150f';
  roundRect(g, 0, 0, w, h, 30);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = hex(ENERGY_LOBBY_COLOR);
  roundRect(g, 5, 5, w - 10, h - 10, 28);
  g.stroke();
}
function fitFont(g: CanvasRenderingContext2D, text: string, weight: number, size: number, max: number, min: number): number {
  let s = size;
  g.font = `${weight} ${s}px ${FONT}`;
  while (g.measureText(text).width > max && s > min) g.font = `${weight} ${(s -= 2)}px ${FONT}`;
  return s;
}
/** 여러 줄 글(줄 수 제한, 마지막 y 를 돌려준다) */
function para(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines = 99): number {
  for (const l of wrapText(g, text, maxW).slice(0, maxLines)) {
    g.fillText(l, x, y);
    y += lh;
  }
  return y;
}
function arrowRight(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  g.beginPath();
  g.moveTo(x + s, y);
  g.lineTo(x - s * 0.6, y - s * 0.9);
  g.lineTo(x - s * 0.2, y);
  g.lineTo(x - s * 0.6, y + s * 0.9);
  g.closePath();
  g.fill();
}

// ───────── 아틀라스(꼬리표 18 + 닫힌 문 이름판 4 + 띠 이름표 8) ─────────

const CELL_W = 640;
const CELL_H = 300;
const ATLAS_COLS = 6;
const ATLAS_ROWS = 5;
const DOOR_CELL = CARD_N;
const BAND_CELL = CARD_N + 4;

interface Atlas {
  mat: THREE.MeshStandardMaterial;
  uv(k: number): [number, number, number, number];
}

function buildAtlas(bright: boolean): Atlas {
  const AW = CELL_W * ATLAS_COLS;
  const AH = CELL_H * ATLAS_ROWS;
  const [c, g] = canvas(AW, AH);
  const ink = bright ? '#15120c' : '#faf5ea';
  const sub = bright ? '#2c2820' : '#ece4d2';
  const paper = bright ? '#fdfaf2' : '#1d1b17';
  const cell = (k: number): [number, number] => [(k % ATLAS_COLS) * CELL_W, Math.floor(k / ATLAS_COLS) * CELL_H];
  g.textBaseline = 'top';
  EVENTS.forEach((e, k) => {
    const [x, y] = cell(k);
    const col = e.korea ? ENERGY_KOREA : hallColor(e.hall);
    g.fillStyle = paper;
    roundRect(g, x + 6, y + 6, CELL_W - 12, CELL_H - 12, 26);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = hex(col);
    roundRect(g, x + 9, y + 9, CELL_W - 18, CELL_H - 18, 23);
    g.stroke();
    // 머리 띠: 번호 동그라미 + 연도(흰 글) + 다음 카드 쪽 화살표
    const band = new THREE.Color(col).multiplyScalar(bright ? 0.78 : 0.7);
    g.fillStyle = `#${band.getHexString()}`;
    roundRect(g, x + 9, y + 9, CELL_W - 18, 100, 23);
    g.fill();
    g.fillRect(x + 9, y + 64, CELL_W - 18, 45);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(x + 66, y + 59, 38, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = `#${band.getHexString()}`;
    g.textAlign = 'center';
    g.font = `900 44px ${FONT}`;
    g.fillText(String(e.no), x + 66, y + 36);
    g.textAlign = 'left';
    let right = x + CELL_W - 26;
    if (k < CARD_N - 1) {
      g.fillStyle = '#ffffff';
      arrowRight(g, right - 24, y + 59, 22);
      right -= 60;
    }
    if (e.korea) {
      g.font = `900 30px ${FONT}`;
      const tw = g.measureText(TABS_TEXT.koreaTag).width + 30;
      g.fillStyle = '#ffffff';
      roundRect(g, right - tw, y + 35, tw, 48, 24);
      g.fill();
      g.fillStyle = hex(ENERGY_KOREA);
      g.fillText(TABS_TEXT.koreaTag, right - tw + 15, y + 44);
      right -= tw + 12;
    }
    const ys = fitFont(g, e.year, 900, 56, right - (x + 120), 28);
    g.fillStyle = '#ffffff';
    g.fillText(e.year, x + 120, y + 31 + (56 - ys) / 2);
    // 이름(두 줄까지)
    g.fillStyle = ink;
    let s = 64;
    let lines: string[] = [];
    for (; s >= 40; s -= 2) {
      g.font = `900 ${s}px ${FONT}`;
      lines = wrapText(g, e.tag, CELL_W - 70);
      if (lines.length <= 2 && lines.every((l) => g.measureText(l).width <= CELL_W - 70)) break;
    }
    const lh = s * 1.18;
    const top = y + 116 + (CELL_H - 116 - 16 - lines.length * lh) / 2;
    g.textAlign = 'center';
    lines.slice(0, 2).forEach((l, j) => g.fillText(l, x + CELL_W / 2, top + j * lh));
    g.textAlign = 'left';
  });
  // 닫힌 문 이름판(어두운 판 + 흰 글)
  ENERGY_HALLS.forEach((h, i) => {
    const [x, y] = cell(DOOR_CELL + i);
    g.fillStyle = '#1e1b18';
    roundRect(g, x + 4, y + 4, CELL_W - 8, CELL_H - 8, 20);
    g.fill();
    g.fillStyle = hex(h.color);
    g.fillRect(x + 4, y + CELL_H - 26, CELL_W - 8, 10);
    g.textAlign = 'center';
    g.font = `800 40px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(`${i + 1}관`, x + CELL_W / 2, y + 22);
    const s = fitFont(g, h.short, 900, 80, CELL_W - 60, 40);
    g.fillText(h.short, x + CELL_W / 2, y + 80 + (80 - s) / 2);
    g.font = `800 44px ${FONT}`;
    g.fillStyle = '#ffd98a';
    g.fillText(TEXT.soonTag, x + CELL_W / 2, y + 196);
    g.textAlign = 'left';
  });
  // 띠 이름표 여덟(번호 · 이름 · 한 줄)
  TEXT.band.cells.forEach((b, i) => {
    const [x, y] = cell(BAND_CELL + i);
    const branch = b.no === '곁가지';
    const col = branch ? 0x5f8a9a : ENERGY_LOBBY_COLOR;
    g.fillStyle = paper;
    roundRect(g, x + 6, y + 6, CELL_W - 12, CELL_H - 12, 26);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = hex(col);
    roundRect(g, x + 9, y + 9, CELL_W - 18, CELL_H - 18, 23);
    g.stroke();
    g.fillStyle = hex(col);
    if (branch) {
      g.font = `900 34px ${FONT}`;
      const tw = g.measureText(b.no).width + 36;
      roundRect(g, x + 30, y + 30, tw, 64, 32);
      g.fill();
      g.fillStyle = '#ffffff';
      g.fillText(b.no, x + 48, y + 44);
      g.fillStyle = ink;
      fitFont(g, b.name, 900, 64, CELL_W - tw - 90, 36);
      g.fillText(b.name, x + 30 + tw + 20, y + 30);
    } else {
      g.beginPath();
      g.arc(x + 72, y + 64, 42, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#2a1a04';
      g.textAlign = 'center';
      g.font = `900 52px ${FONT}`;
      g.fillText(b.no, x + 72, y + 37);
      g.textAlign = 'left';
      g.fillStyle = ink;
      fitFont(g, b.name, 900, 70, CELL_W - 170, 36);
      g.fillText(b.name, x + 134, y + 28);
    }
    g.fillStyle = sub;
    g.font = `800 38px ${FONT}`;
    para(g, b.line, x + 32, y + 130, CELL_W - 64, 50, 3);
  });
  const t = tex(c);
  const mat = boardMat(t, bright, bright ? 0.35 : 1.05);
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

// ───────── 판 그림 ─────────

/** 「에너지란」 판 1600 × 1130 */
const FRAME_W = 1600;
const FRAME_H = 1130;
function frameTexture(bright: boolean): THREE.CanvasTexture {
  const F = TEXT.frame;
  const [c, g] = canvas(FRAME_W, FRAME_H);
  const ink = bright ? '#15120c' : '#f8f4ea';
  const sub = bright ? '#2c2820' : '#e8dfcc';
  boardFrame(g, FRAME_W, FRAME_H, bright);
  g.textBaseline = 'top';
  g.font = `800 34px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(F.kicker, 70, 50);
  g.font = `900 84px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.title, 70, 94);
  g.font = `700 40px ${FONT}`;
  let y = 210;
  for (const line of F.lines) y = para(g, line, 70, y, FRAME_W - 140, 54) + 14;
  // 판정 12: 꼴이 바뀌어요(강조 띠)
  y += 4;
  g.fillStyle = bright ? 'rgba(217,154,30,0.18)' : 'rgba(246,194,90,0.16)';
  roundRect(g, 60, y, FRAME_W - 120, 150, 22);
  g.fill();
  g.fillStyle = hex(ENERGY_LOBBY_COLOR);
  g.fillRect(60, y, 14, 150);
  g.font = `900 52px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.keep, 100, y + 20);
  g.font = `700 36px ${FONT}`;
  g.fillStyle = sub;
  para(g, F.keepLine, 100, y + 88, FRAME_W - 200, 44, 1);
  y += 182;
  // 다시 얻는 에너지(두 칸)
  g.font = `900 46px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.pairTitle, 70, y);
  y += 66;
  const gap = 30;
  const kw = (FRAME_W - 140 - gap) / 2;
  const kh = 150;
  F.pair.forEach((p, i) => {
    const x = 70 + i * (kw + gap);
    g.fillStyle = bright ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
    roundRect(g, x, y, kw, kh, 22);
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = i ? hex(0x3f9a4c) : hex(0x8a6a4a);
    roundRect(g, x, y, kw, kh, 22);
    g.stroke();
    fitFont(g, p.name, 900, 44, kw - 56, 28);
    g.fillStyle = ink;
    g.fillText(p.name, x + 28, y + 22);
    fitFont(g, p.what, 800, 40, kw - 56, 26);
    g.fillStyle = sub;
    g.fillText(p.what, x + 28, y + 90);
  });
  y += kh + 36;
  g.font = `700 38px ${FONT}`;
  g.fillStyle = ink;
  para(g, F.halls, 70, y, FRAME_W - 140, 50, 2);
  return tex(c);
}

/** 머리 띠 3200 × 460: 서쪽 = 「에너지가 바뀌는 길」(흐름), 동쪽 = 연표 */
const HEAD_W = 3200;
const HEAD_H = 460;
function bandHeadTexture(bright: boolean): THREE.CanvasTexture {
  const B = TEXT.band;
  const [c, g] = canvas(HEAD_W, HEAD_H);
  const ink = bright ? '#15120c' : '#ffffff';
  boardFrame(g, HEAD_W, HEAD_H, bright);
  g.textBaseline = 'top';
  g.font = `900 118px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(B.title, 80, 44);
  // 흐름 여섯 칸(동그라미 번호 + 이름, 사이 화살표)
  const names = B.cells.filter((x) => x.no !== '곁가지');
  const y0 = 212;
  let x = 80;
  names.forEach((n, i) => {
    g.fillStyle = hex(ENERGY_LOBBY_COLOR);
    g.beginPath();
    g.arc(x + 48, y0 + 48, 48, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2a1a04';
    g.textAlign = 'center';
    g.font = `900 60px ${FONT}`;
    g.fillText(n.no, x + 48, y0 + 17);
    g.textAlign = 'left';
    g.font = `900 80px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(n.name, x + 116, y0 + 6);
    x += 116 + g.measureText(n.name).width + 36;
    if (i < names.length - 1) {
      g.fillStyle = accent(bright);
      arrowRight(g, x + 22, y0 + 48, 32);
      x += 84;
    }
  });
  g.font = `800 60px ${FONT}`;
  g.fillStyle = bright ? '#2c2820' : '#ece4d2';
  g.fillText('곁가지: 풍차와 증기 기관도 같은 축에 힘을 보태요. 손잡이를 눌러 보세요.', 80, y0 + 138);
  return tex(c);
}
function timelineHeadTexture(bright: boolean): THREE.CanvasTexture {
  const T = TEXT.timeline;
  const [c, g] = canvas(HEAD_W, HEAD_H);
  const ink = bright ? '#15120c' : '#ffffff';
  boardFrame(g, HEAD_W, HEAD_H, bright);
  g.textBaseline = 'top';
  g.font = `800 40px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(`연표 · 카드 ${EVENTS.length}장`, 80, 46);
  fitFont(g, T.wall, 900, 96, HEAD_W - 160, 60);
  g.fillStyle = ink;
  g.fillText(T.wall, 80, 98);
  g.font = `700 46px ${FONT}`;
  g.fillStyle = bright ? '#2c2820' : '#ece4d2';
  const subEnd = para(g, T.sub, 80, 214, HEAD_W - 760, 58, 2);
  g.font = `700 44px ${FONT}`;
  para(g, T.note, 80, subEnd + 8, HEAD_W - 760, 52, 2);
  // 오른쪽: 보기(우리나라 · 이어지는 관 색)
  const lx = HEAD_W - 640;
  const item = (yy: number, color: number, label: string): void => {
    g.fillStyle = hex(color);
    roundRect(g, lx, yy, 64, 44, 12);
    g.fill();
    fitFont(g, label, 800, 36, 520, 22);
    g.fillStyle = ink;
    g.fillText(label, lx + 84, yy + 4);
  };
  item(214, ENERGY_KOREA, T.legendKorea);
  ENERGY_HALLS.slice(0, 3).forEach((h, k) => item(274 + k * 56, h.color, `→ ${h.name}`));
  return tex(c);
}

/** 바닥 띠 「에너지가 바뀌는 길」(흐름 여섯 칸) 3200 × 400 */
const PATH_W = 3200;
const PATH_H = 400;
function pathTexture(bright: boolean): THREE.CanvasTexture {
  const B = TEXT.band;
  const [c, g] = canvas(PATH_W, PATH_H);
  g.fillStyle = bright ? '#e2cfa2' : 'rgba(24,22,18,0.94)';
  roundRect(g, 0, 0, PATH_W, PATH_H, 40);
  g.fill();
  g.textBaseline = 'top';
  g.font = `900 46px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(B.title, 60, 26);
  const cells = B.cells.filter((x) => x.no !== '곁가지');
  const n = cells.length;
  const gap = 60;
  const cw = (PATH_W - 120 - gap * (n - 1)) / n;
  cells.forEach((cl, k) => {
    const x = 60 + k * (cw + gap);
    const y = 96;
    g.fillStyle = bright ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.06)';
    roundRect(g, x, y, cw, 270, 24);
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = hex(ENERGY_LOBBY_COLOR);
    roundRect(g, x, y, cw, 270, 24);
    g.stroke();
    g.fillStyle = hex(ENERGY_LOBBY_COLOR);
    g.beginPath();
    g.arc(x + 52, y + 52, 32, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2a1a04';
    g.textAlign = 'center';
    g.font = `900 40px ${FONT}`;
    g.fillText(cl.no, x + 52, y + 32);
    g.textAlign = 'left';
    g.fillStyle = bright ? '#15120c' : '#ffffff';
    fitFont(g, cl.name, 900, 44, cw - 110, 28);
    g.fillText(cl.name, x + 98, y + 30);
    g.font = `700 32px ${FONT}`;
    g.fillStyle = bright ? '#2c2820' : '#ece4d2';
    para(g, cl.line, x + 26, y + 110, cw - 52, 42, 3);
    if (k < n - 1) {
      g.fillStyle = bright ? '#15120c' : '#ffffff';
      arrowRight(g, x + cw + gap / 2, y + 135, 22);
    }
  });
  return tex(c);
}

/** 그때 → 지금 벽(2700 × 1150): 세 칸, 칸마다 그때·지금 + 「들어가는 에너지 → 나오는 에너지」 */
const CMP_W = 2700;
const CMP_H = 1150;
function compareTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(CMP_W, CMP_H);
  const ink = bright ? '#15120c' : '#f8f4ea';
  boardFrame(g, CMP_W, CMP_H, bright);
  g.textBaseline = 'top';
  g.fillStyle = hex(ENERGY_LOBBY_COLOR);
  g.fillRect(70, 58, 14, 84);
  g.font = `900 80px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(COMPARE.title, 104, 56);
  fitFont(g, COMPARE.head, 700, 38, CMP_W - 200, 26);
  g.fillText(COMPARE.head, 104, 160);
  const top = 232;
  const n = COMPARE.cells.length;
  const gap = 40;
  const cw = (CMP_W - 140 - (n - 1) * gap) / n;
  COMPARE.cells.forEach((cell, i) => {
    const x = 70 + i * (cw + gap);
    const hc = hallColor(cell.hall);
    g.fillStyle = bright ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
    roundRect(g, x, top, cw, CMP_H - top - 46, 24);
    g.fill();
    g.fillStyle = hex(hc);
    g.fillRect(x, top + 24, 10, 60);
    g.font = `900 58px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(`${i + 1}  ${cell.title}`, x + 30, top + 22);
    let yy = top + 112;
    const say = (label: string, name: string, text: string, flow: [string, string]): void => {
      g.font = `900 46px ${FONT}`;
      g.fillStyle = accent(bright);
      g.fillText(`${label} · ${name}`, x + 30, yy);
      yy += 62;
      g.font = `700 42px ${FONT}`;
      g.fillStyle = ink;
      yy = para(g, text, x + 30, yy, cw - 60, 53, 3) + 10;
      // 들어가는 에너지 → 나오는 에너지
      const bw = (cw - 60 - 70) / 2;
      for (const [k, t] of flow.entries()) {
        const bx = x + 30 + k * (bw + 70);
        g.fillStyle = k ? hex(hc) : bright ? '#cfc4ae' : '#5d5547';
        roundRect(g, bx, yy, bw, 74, 14);
        g.fill();
        g.fillStyle = k ? '#ffffff' : ink;
        g.textAlign = 'center';
        const fs = fitFont(g, t, 800, 40, bw - 20, 24);
        g.fillText(t, bx + bw / 2, yy + 37 - fs * 0.52);
        g.textAlign = 'left';
      }
      g.fillStyle = ink;
      arrowRight(g, x + 30 + bw + 35, yy + 37, 20);
      yy += 110;
    };
    say('그때', cell.thenName, cell.then, cell.thenFlow);
    say('지금', cell.nowName, cell.now, cell.nowFlow);
  });
  return tex(c);
}

/** 사람 판(2400 × 1400): 머리 + 「이어서 만든 기술들」 + 두 줄 칸(이름·때·한 일) — 초상 없음 */
const PPL_W = 2400;
const PPL_H = 1400;
function peopleTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(PPL_W, PPL_H);
  const ink = bright ? '#15120c' : '#f8f4ea';
  boardFrame(g, PPL_W, PPL_H, bright);
  g.textBaseline = 'top';
  g.font = `800 34px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(BOARDS.people.kicker, 60, 42);
  g.font = `900 70px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(BOARDS.people.title, 60, 84);
  g.fillStyle = bright ? 'rgba(122,74,12,0.1)' : 'rgba(240,191,106,0.12)';
  roundRect(g, 60, 178, PPL_W - 120, 150, 20);
  g.fill();
  g.font = `900 38px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(CHAIN.title, 90, 194);
  g.font = `700 31px ${FONT}`;
  para(g, CHAIN.text, 90, 246, PPL_W - 180, 40, 2);
  const cols = 2;
  const rows = Math.ceil(PEOPLE.length / cols);
  const colW = (PPL_W - 120 - 60 * (cols - 1)) / cols;
  PEOPLE.forEach((v, i) => {
    const col = Math.floor(i / rows);
    const row = i % rows;
    const x = 60 + col * (colW + 60);
    const y = 360 + row * 170;
    g.fillStyle = hex(hallColor(v.hall));
    g.fillRect(x, y + 6, 10, 140);
    fitFont(g, v.name, 900, 44, colW - 300, 26);
    g.fillStyle = ink;
    g.fillText(v.name, x + 28, y);
    g.font = `800 34px ${FONT}`;
    g.fillStyle = accent(bright);
    g.textAlign = 'right';
    g.fillText(v.year, x + colW, y + 6);
    g.textAlign = 'left';
    g.font = `700 36px ${FONT}`;
    g.fillStyle = ink;
    para(g, v.did, x + 28, y + 60, colW - 40, 44, 2);
  });
  return tex(c);
}

/** 물 무늬(흐름 방향 = u) */
function waterTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 64);
  const gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, '#3f86c8');
  gr.addColorStop(0.5, '#6fb3e8');
  gr.addColorStop(1, '#3f86c8');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 64);
  g.strokeStyle = 'rgba(255,255,255,0.7)';
  g.lineWidth = 3;
  let seed = 3;
  const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 14; k++) {
    const y = rnd() * 64;
    const x = rnd() * 256;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 30 + rnd() * 40, y + (rnd() - 0.5) * 4);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** 벨트 무늬(가죽 + 밝은 이음 자국 — 흐르는 것이 보이게) */
function beltTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 32);
  g.fillStyle = '#5a3a22';
  g.fillRect(0, 0, 256, 32);
  g.fillStyle = '#e9c48a';
  g.fillRect(0, 0, 26, 32);
  g.fillStyle = '#7a5434';
  g.fillRect(128, 0, 10, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ───────── 도는 묶음 만들기(정점 색으로 한 메시) ─────────

/** geo 를 m 만큼 옮기고 색을 칠한 겹치지 않는 지오메트리(위치·법선·색만) */
function part(geo: THREE.BufferGeometry, color: number, m?: THREE.Matrix4): THREE.BufferGeometry {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  if (m) g.applyMatrix4(m);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.getAttribute('position'));
  out.setAttribute('normal', g.getAttribute('normal'));
  const n = (g.getAttribute('position') as THREE.BufferAttribute).count;
  const col = new Float32Array(n * 3);
  const cc = new THREE.Color(color);
  for (let i = 0; i < n; i++) col.set([cc.r, cc.g, cc.b], i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g = out;
  return g;
}
const mat4 = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
/** 축 = z 인 원기둥(가운데 (x,y,z), 길이 len) */
const cylZGeo = (r: number, len: number, seg = 32): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2);

const invo = (a: number): number => Math.tan(a) - a;
/** 인벌류트 톱니 바깥선(바퀴 가운데 기준, 이 0 의 가운데 = 각도 0) */
function gearOutline(N: number): THREE.Vector2[] {
  const r = (MOD * N) / 2;
  const rb = r * Math.cos(PRESS);
  const ra = r + MOD;
  const rf = r - 1.25 * MOD;
  const psi = (Math.PI / (2 * N)) * (1 - BACKLASH);
  const beta = (rho: number): number => psi + invo(PRESS) - invo(Math.acos(Math.min(1, rb / Math.max(rho, rb))));
  const flank: number[] = [];
  const r0 = Math.max(rb, rf);
  if (rf < rb) flank.push(rf);
  for (let k = 0; k <= 6; k++) flank.push(r0 + ((ra - r0) * k) / 6);
  const pts: THREE.Vector2[] = [];
  const P = (rho: number, a: number): THREE.Vector2 => new THREE.Vector2(rho * Math.cos(a), rho * Math.sin(a));
  for (let t = 0; t < N; t++) {
    const c = (t / N) * Math.PI * 2;
    for (const rho of flank) pts.push(P(rho, c - beta(rho)));
    const bt = beta(ra);
    pts.push(P(ra, c - bt * 0.33), P(ra, c + bt * 0.33));
    for (let k = flank.length - 1; k >= 0; k--) pts.push(P(flank[k]!, c + beta(flank[k]!)));
    const a0 = c + beta(rf);
    const a1 = c + (Math.PI * 2) / N - beta(rf);
    for (let k = 1; k <= 2; k++) pts.push(P(rf, a0 + ((a1 - a0) * k) / 3));
  }
  return pts;
}
function gearGeo(N: number, holeR: number): THREE.BufferGeometry {
  const s = new THREE.Shape(gearOutline(N));
  const h = new THREE.Path();
  h.absarc(0, 0, holeR, 0, Math.PI * 2, true);
  s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: G_T, bevelEnabled: false, curveSegments: 12 });
  g.translate(0, 0, -G_T / 2);
  return g;
}

/** 열린 납작 벨트(두 풀리 바깥을 감음, 중심 c1·c2, 반지름 r1·r2, 층 z): 넓은 면이 풀리 테를 감싸고 폭 = z. u = 둘레 길이(m)/0.6 */
function beltGeometry(c1: THREE.Vector2, r1: number, c2: THREE.Vector2, r2: number, z: number): { geo: THREE.BufferGeometry; len: number } {
  const d = c1.distanceTo(c2);
  const th = Math.atan2(c2.y - c1.y, c2.x - c1.x);
  const be = Math.acos((r1 - r2) / d);
  const pts: { p: THREE.Vector2; n: THREE.Vector2 }[] = [];
  const arc = (c: THREE.Vector2, r: number, a0: number, a1: number): void => {
    const steps = Math.max(6, Math.ceil(((a1 - a0) * r) / 0.06));
    for (let k = 0; k <= steps; k++) {
      const a = a0 + ((a1 - a0) * k) / steps;
      const n = new THREE.Vector2(Math.cos(a), Math.sin(a));
      pts.push({ p: c.clone().addScaledVector(n, r), n });
    }
  };
  // 풀리 1 바깥(먼 쪽) → 곧은 길 → 풀리 2 바깥 → 곧은 길(처음으로)
  arc(c1, r1, th + be, th - be + Math.PI * 2);
  arc(c2, r2, th - be, th + be);
  pts.push({ ...pts[0]! });
  const L: number[] = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1]! + pts[i]!.p.distanceTo(pts[i - 1]!.p));
  const len = L[L.length - 1]!;
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const hw = BELT_W / 2;
  // 네 면(바깥 · 안 · 앞 · 뒤) — 면마다 따로 정점(각진 법선)
  const faces: [number, number, number, number, number][] = [
    // [안/바깥 a(0=안,1=바깥), z a, 안/바깥 b, z b, 법선 종류(0 바깥 1 안 2 앞 3 뒤)]
    [1, -1, 1, 1, 0],
    [0, 1, 0, -1, 1],
    [0, 1, 1, 1, 2],
    [1, -1, 0, -1, 3]
  ];
  for (const [oa, za, ob, zb, kind] of faces) {
    const base = pos.length / 3;
    for (let i = 0; i < pts.length; i++) {
      const { p, n } = pts[i]!;
      for (const [o, zz] of [
        [oa, za],
        [ob, zb]
      ] as const) {
        const rr = o ? BELT_T : 0.004;
        pos.push(p.x + n.x * rr, p.y + n.y * rr, z + zz * hw);
        if (kind === 0) nor.push(n.x, n.y, 0);
        else if (kind === 1) nor.push(-n.x, -n.y, 0);
        else nor.push(0, 0, kind === 2 ? 1 : -1);
        uv.push(L[i]! / 0.6, o);
      }
    }
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = base + i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return { geo, len };
}

// ───────── 체험: 세 탭 창 ─────────

class TabsExperience implements Experience {
  private group = new THREE.Group();
  private marker = new THREE.Group();
  private halo: THREE.Sprite | null = null;
  private path: FlowDots | null = null;
  private pulse: THREE.Mesh | null = null;
  private x: ExperienceCtx | null = null;
  private ui: LobbyTabsUI | null = null;
  private idx = 0;
  private tab: number;

  constructor(
    private lobby: EnergyLobby,
    private startTab = 0
  ) {
    this.tab = startTab;
  }

  enter(x: ExperienceCtx): void {
    this.x = x;
    this.tab = this.startTab;
    const want = this.lobby.takePending();
    if (want !== null) {
      this.idx = want;
      this.tab = 0;
    }
    x.panel.el.classList.add('mk-tl-exp', 'tm-tabs-exp');
    x.panel.title(TEXT.timeline.title, TEXT.museum);
    this.ui = buildLobbyTabs(
      x.panel.body,
      {
        events: EVENTS,
        inventors: PEOPLE,
        photos: this.lobby.photos,
        halls: ENERGY_HALLS.map((h) => ({ id: h.id, name: h.name, short: h.short, color: h.color })),
        stationName: stationName,
        text: TABS_TEXT,
        color: ENERGY_LOBBY_COLOR
      },
      {
        tab: (t) => this.setTab(t),
        event: (i) => this.select(i),
        inventor: (i) => this.lightHall(PEOPLE[i]?.hall ?? null, true)
      }
    );
    // 고른 카드: 둘레 빛 테 + 위 빛
    const frameM = emissive(0xffffff, 4);
    const fw = TAG_W + 0.1;
    const fh = TAG_H + 0.1;
    for (const [w, h, px, py] of [
      [fw, 0.03, 0, fh / 2],
      [fw, 0.03, 0, -fh / 2],
      [0.03, fh, -fw / 2, 0],
      [0.03, fh, fw / 2, 0]
    ] as const) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), frameM);
      m.position.set(px, py, 0.02);
      this.marker.add(m);
    }
    this.marker.rotation.x = -TAG_TILT;
    this.halo = glowSprite(0xffc46a, 0.9, 0.7);
    this.group.add(this.halo);
    this.group.add(this.marker);
    x.kit.root.add(this.group);
    x.setOrbitLimits(1.4, 16);
    this.ui.showTab(this.tab);
    this.marker.visible = this.tab === 0;
    if (this.tab === 0) this.select(this.idx, true);
    else this.overview(1.0);
  }

  private overview(dur: number): void {
    this.clearPath();
    const narrow = (this.x?.layer.clientWidth ?? 1000) < 760;
    if (this.startTab === 1 && this.tab === 1) {
      this.x?.focus({ pos: [W / 2 - (narrow ? 8.0 : 6.6), 2.5, PPL_Z], target: [W / 2, 2.4, PPL_Z] }, dur);
      return;
    }
    this.x?.focus({ pos: [0, narrow ? 3.6 : 3.2, narrow ? WALL_Z + 19 : WALL_Z + 14.5], target: [0, 2.9, WALL_Z] }, dur);
  }

  private setTab(t: number): void {
    if (!this.ui || t === this.tab) return;
    this.tab = t;
    sfx('blip', 0.5);
    this.ui.showTab(t);
    this.marker.visible = t === 0;
    if (this.halo) this.halo.visible = t === 0;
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
    const cx = cardX(i);
    const narrow = x.layer.clientWidth < 760;
    x.focus({ pos: [cx + 0.1, narrow ? 2.1 : 1.85, RAIL_Z + (narrow ? 3.4 : 2.3)], target: [cx, 1.25, RAIL_Z - 0.8] }, first ? 1.1 : 0.8);
    this.marker.position.set(cx, TAG_Y, TAG_Z + 0.01);
    for (const c of this.marker.children) ((c as THREE.Mesh).material as THREE.MeshStandardMaterial).emissive.set(EVENTS[i]!.korea ? ENERGY_KOREA : hallColor(EVENTS[i]!.hall));
    this.halo?.position.set(cx, LEDGE_Y + PROP_H + 0.15, LEDGE_Z + 0.1);
    this.lightHall(EVENTS[i]!.hall, false, new THREE.Vector3(cx, 0.08, CARD_Z));
  }

  /** 관 문까지 빛 점 길. look: 카메라를 그 문 쪽으로 */
  private lightHall(id: string | null, look: boolean, from?: THREE.Vector3): void {
    this.clearPath();
    const f = id ? this.lobby.fronts.get(id) : undefined;
    const x = this.x;
    if (!f || !x) return;
    const start = from ?? new THREE.Vector3(0, 0.08, CARD_Z + 2.5);
    const r = this.lobby.lightDoor(this.group, f, start, hallColor(id));
    this.path = r.path;
    this.pulse = r.pulse;
    if (look) {
      const narrow = x.layer.clientWidth < 760;
      const k = narrow ? 7.5 : 6.2;
      x.focus({ pos: [f.x + f.ix * k, 3.0, f.z + f.iz * k + 0.01], target: [f.x - f.ix * 1.4, 1.8, f.z - f.iz * 1.4] }, 0.9);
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
    if (this.halo) this.halo.material.opacity = 0.55 + 0.25 * Math.sin(t * 4);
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
    this.halo = null;
    this.ui = null;
    this.x = null;
  }
}

/** 사진 출처 표의 「어느 전시대」: 관 전시대 이름 또는 로비 연표 카드 */
function stationName(id: string): string {
  for (const list of Object.values(ENERGY_STATIONS)) {
    const s = list.find((x) => x.id === id);
    if (s) return s.title;
  }
  const m = /(\d+)$/.exec(id);
  const e = m ? EVENTS.find((x) => x.no === Number(m[1])) : undefined;
  return e && /^(lobby|E|card)/.test(id) ? `로비 연표 ${e.no} · ${e.tag}` : id;
}
const stationTitle = (hall: string, st: string): string => ENERGY_STATIONS[hall as keyof typeof ENERGY_STATIONS]?.find((s) => s.id === st)?.title ?? '';

// ───────── 체험: 견줌 벽 ─────────

class CompareExperience implements Experience {
  enter(x: ExperienceCtx): void {
    x.panel.title(COMPARE.title, TEXT.museum);
    x.panel.text(COMPARE.head);
    // 쉬움(이름 보기) / 보통(스스로 말해 보기)
    const mode = document.createElement('div');
    mode.className = 'tm-filter';
    const list = document.createElement('ol');
    list.className = 'tt-cmp';
    const hint = document.createElement('p');
    hint.className = 'mk-exp-small';
    hint.textContent = COMPARE.guessHint;
    const setMode = (guess: boolean): void => {
      mode.querySelectorAll('button').forEach((b, k) => b.classList.toggle('is-on', (k === 1) === guess));
      list.querySelectorAll<HTMLElement>('.en-flow em').forEach((e) => (e.style.visibility = guess ? 'hidden' : 'visible'));
      hint.hidden = !guess;
    };
    [COMPARE.easy, COMPARE.guess].forEach((label, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', () => {
        sfx('blip', 0.5);
        setMode(k === 1);
      });
      mode.appendChild(b);
    });
    for (const c of COMPARE.cells as CompareCell[]) {
      const li = document.createElement('li');
      const b = document.createElement('b');
      b.textContent = c.title;
      li.appendChild(b);
      for (const [lab, name, txt, flow] of [
        ['그때', c.thenName, c.then, c.thenFlow],
        ['지금', c.nowName, c.now, c.nowFlow]
      ] as const) {
        const p = document.createElement('p');
        const s = document.createElement('strong');
        s.textContent = `${lab} · ${name}: `;
        p.append(s, txt);
        li.appendChild(p);
        const f = document.createElement('p');
        f.className = 'en-flow';
        f.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:2px 0 8px';
        const e1 = document.createElement('em');
        const e2 = document.createElement('em');
        e1.textContent = flow[0];
        e2.textContent = flow[1];
        for (const e of [e1, e2]) e.style.cssText = `font-style:normal;padding:2px 10px;border-radius:10px;border:2px solid ${css(hallColor(c.hall))}`;
        f.append('들어가는 에너지 ', e1, ' → 나오는 에너지 ', e2);
        li.appendChild(f);
      }
      const hp = document.createElement('p');
      const hs = document.createElement('strong');
      hs.textContent = `${TABS_TEXT.hallLabel}: `;
      const names = [`${ENERGY_HALLS.find((q) => q.id === c.hall)?.name ?? ''} · ${stationTitle(c.hall, c.station)}`];
      if (c.also) names.push(`${ENERGY_HALLS.find((q) => q.id === c.also!.hall)?.name ?? ''} · ${stationTitle(c.also.hall, c.also.station)}`);
      hp.append(hs, names.join(', '));
      li.appendChild(hp);
      if (c.foot) li.appendChild(noteEl(c.foot));
      list.appendChild(li);
    }
    x.panel.body.append(mode, hint, list);
    setMode(false);
    x.panel.text(COMPARE.side, 'mk-exp-small');
    const narrow = x.layer.clientWidth < 760;
    x.focus({ pos: [-W / 2 + (narrow ? 8.0 : 6.6), 2.5, CMP_Z], target: [-W / 2, 2.4, CMP_Z] }, 1.0);
    x.setOrbitLimits(3, 12);
  }
  update(): void {}
  exit(): void {}
}

// ───────── 체험: 띠 살펴보기 ─────────

class BandExperience implements Experience {
  constructor(private lobby: EnergyLobby) {}
  enter(x: ExperienceCtx): void {
    const B = TEXT.band;
    x.panel.title(B.title, TEXT.museum);
    x.panel.text(B.flow);
    const ol = document.createElement('ol');
    ol.className = 'tt-cmp';
    for (const c of B.cells) {
      const li = document.createElement('li');
      // 번호는 목록 꾸밈(.tt-cmp b)이 붙인다. 곁가지는 번호 없이
      const b = document.createElement(c.no === '곁가지' ? 'strong' : 'b');
      b.textContent = c.no === '곁가지' ? `곁가지 · ${c.name}` : c.name;
      const p = document.createElement('p');
      p.textContent = c.line;
      li.append(b, p);
      ol.appendChild(li);
    }
    const row = document.createElement('div');
    row.className = 'tm-filter';
    const mk = (on: () => boolean, onLabel: string, offLabel: string, act: () => void): void => {
      const b = document.createElement('button');
      b.type = 'button';
      const sync = (): void => {
        b.textContent = on() ? offLabel : onLabel;
        b.classList.toggle('is-on', on());
      };
      sync();
      b.addEventListener('click', () => {
        act();
        sync();
      });
      row.appendChild(b);
    };
    mk(() => this.lobby.valveOpen, B.valveVerb, B.valveCloseVerb, () => this.lobby.toggleValve());
    mk(() => this.lobby.windOn, B.windVerb, B.windStopVerb, () => this.lobby.toggleWind());
    mk(() => this.lobby.steamOn, B.steamVerb, B.steamStopVerb, () => this.lobby.toggleSteam());
    // 손잡이 단추를 칸 목록보다 위에(휴대폰에서 끌어 내리지 않고 누르게)
    x.panel.body.append(row, ol);
    const narrow = x.layer.clientWidth < 760;
    x.focus({ pos: [-3.6, narrow ? 3.4 : 3.1, narrow ? WALL_Z + 15 : WALL_Z + 10.5], target: [-3.6, 3.0, WALL_Z] }, 1.0);
    x.setOrbitLimits(3, 16);
  }
  update(): void {}
  exit(): void {}
}

// ───────── 체험: 안내 로봇 ─────────

class GuideExperience implements Experience {
  constructor(
    private lobby: EnergyLobby,
    private robot: THREE.Object3D
  ) {}
  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.robot.name, TEXT.museum);
    x.panel.text([TEXT.robot.hello, TEXT.robot.band, TEXT.robot.timeline, TEXT.robot.compare, TEXT.robot.doors]);
    x.panel.text([TEXT.doors.first, TEXT.robot.pick], 'mk-exp-small');
    const list = document.createElement('div');
    list.className = 'mk-exp-halls';
    ENERGY_HALLS.forEach((h, i) => {
      const open = isEnergyHallOpen(h.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.style.setProperty('--mk-hc', css(h.color));
      b.innerHTML = `<strong></strong><small></small>`;
      b.querySelector('strong')!.textContent = `${i + 1}관 · ${h.name}${open ? '' : ` · ${TEXT.soonTag}`}`;
      b.querySelector('small')!.textContent = TEXT.robot.hall[h.id as keyof typeof TEXT.robot.hall] ?? h.blurb;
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

/** 견줌 벽 가운데 z(서쪽 벽) · 사람 판 가운데 z(동쪽 벽) */
const CMP_Z = 10.4;
const PPL_Z = 10.4;

// ───────── 로비 ─────────

export class EnergyLobby implements Hall {
  readonly id = 'lobby' as const;
  readonly name = TEXT.name;
  readonly color = ENERGY_LOBBY_COLOR;
  doors: Door[] = [];
  /** 관 id → 문 앞(닫힌 문 포함)과 방 안쪽 방향 */
  readonly fronts = new Map<string, { x: number; z: number; ix: number; iz: number }>();
  /** 사진 표(있으면) */
  readonly photos: PhotoInfo[] = energyPhotos();
  private minis: Mini[] = [];
  private kit: HallKit | null = null;
  private guide: { dots: FlowDots; until: number } | null = null;
  private updaters: ((dt: number, t: number) => void)[] = [];
  private pending: number | null = null;
  private t = 0;

  // ── 띠 상태 ──
  valveOpen = false;
  windOn = false;
  steamOn = false;
  /** 축 각속도(음수 = 앞에서 보아 시계 방향)와 누적 각도 */
  private ws = -W_WATER_LOW;
  private phiS = 0;
  private phiWheel = 0;
  private phiWind = 0;
  private phiFly = 0;
  /** 곁가지 이음(0 ~ 1, 부드럽게) · 물줄기 굵기(0 ~ 1) · 전구 밝기(전구마다 늦게 따라옴) */
  private eWind = 0;
  private eSteam = 0;
  private flow = 0;
  private bulbB: number[] = BULBS.map(() => 0.2);
  private rig: {
    wheel: THREE.Object3D;
    shaft: THREE.Object3D;
    looseB: THREE.Object3D;
    looseC: THREE.Object3D;
    gen: THREE.Object3D;
    wind: THREE.Object3D;
    fly: THREE.Object3D;
    rod: THREE.Object3D;
    cross: THREE.Object3D;
    gate: THREE.Object3D;
    belts: { mat: THREE.MeshStandardMaterial; speed: () => number }[];
    water: THREE.Texture;
    fullMat: THREE.MeshStandardMaterial;
    waterDots: FlowDots;
    elecDots: FlowDots;
    windDots: FlowDots[];
    bulbMats: THREE.MeshStandardMaterial[];
    bulbGlow: THREE.Sprite[];
    bulbLight: THREE.PointLight;
    puffs: THREE.Sprite[];
  } | null = null;
  private theta2 = Math.PI - Math.PI / N2;

  /** 띠 카드 말풍선이 고른 카드(탭 창이 열릴 때 한 번 읽는다) */
  takePending(): number | null {
    const p = this.pending;
    this.pending = null;
    return p;
  }

  toggleValve(): void {
    this.valveOpen = !this.valveOpen;
    sfx(this.valveOpen ? 'whoosh' : 'blip', 0.6);
    this.kit?.toast(this.valveOpen ? TEXT.band.valveOpen : TEXT.band.valveClose, 'info', 3600);
  }
  toggleWind(): void {
    this.windOn = !this.windOn;
    sfx(this.windOn ? 'whoosh' : 'blip', 0.6);
    this.kit?.toast(this.windOn ? TEXT.band.windOn : TEXT.band.windOff, 'info', 3600);
  }
  toggleSteam(): void {
    this.steamOn = !this.steamOn;
    sfx(this.steamOn ? 'whoosh' : 'blip', 0.6);
    this.kit?.toast(this.steamOn ? TEXT.band.steamOn : TEXT.band.steamOff, 'info', 3600);
  }

  /** 띠 검사(검증 스크립트가 개발 서버에서 window.__energyBand() 로 부른다): 장치마다 각속도·벨트 양쪽 겉 빠르기·톱니 위상 오차·밝기 */
  bandReport(): Record<string, unknown> {
    const ws = this.ws;
    const wWheel = (ws * SA_R) / P1_R;
    const wFly = ((ws * SB_R) / FW_R) * this.eSteam;
    const wWind = ((ws * SC_R) / WP_R) * this.eWind;
    const wGen = (-ws * N1) / N2;
    const t1 = this.phiS;
    const t2 = this.theta2;
    const s = (-t1 * N1) / (Math.PI * 2) + ((Math.PI - t2) * N2) / (Math.PI * 2) - 0.5;
    return {
      valve: this.valveOpen,
      wind: this.windOn,
      steam: this.steamOn,
      shaft: ws,
      wheel: wWheel,
      fly: wFly,
      windmill: wWind,
      gen: wGen,
      beltWater: [wWheel * P1_R, ws * SA_R],
      beltSteam: [wFly * FW_R, ws * SB_R * this.eSteam],
      beltWind: [wWind * WP_R, ws * SC_R * this.eWind],
      gearPhaseErr: Math.abs(s - Math.round(s)),
      gearDist: Math.abs(GX - SX - R1 - R2),
      flow: this.flow,
      bulbs: this.bulbB.slice(),
      phiS: this.phiS,
      // 화면 속 물체의 실제 각도·벨트 무늬 자리(두 때를 견주어 빠르기를 따로 잰다)
      rot: this.rig && Object.fromEntries((['wheel', 'shaft', 'looseB', 'looseC', 'gen', 'wind', 'fly'] as const).map((k) => [k, this.rig![k].rotation.z])),
      beltPos: this.rig?.belts.map((b) => -b.mat.map!.offset.x * 0.6)
    };
  }

  build(kit: HallKit): void {
    this.kit = kit;
    const bright = kit.bright;
    const doors: DoorSpec[] = [];
    ENERGY_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      if (isEnergyHallOpen(h.id)) doors.push({ to: h.id, label: h.short, kicker: `${i + 1}관`, color: h.color, wall: dw.wall, offset: dw.offset, width: DOOR_W, height: DOOR_H });
    });
    doors.push({ to: 'home', label: TEXT.exitLabel, kicker: TEXT.exitKicker, color: 0xf0dcb8, wall: 's', offset: 0, width: 2.4, height: 3.4, verb: TEXT.exitVerb });
    const room = kit.room({
      shape: 'rect',
      width: W,
      depth: D,
      height: H,
      color: ENERGY_LOBBY_COLOR,
      color2: 0xfff3d0,
      floorColor: 0x3a3631,
      wallColor: 0x2c2925,
      brightFloor: 0xdcd5c8,
      brightWall: 0xf3eee4,
      doors,
      reflect: 0.2,
      tile: 1.0,
      pillarEvery: 0
    });
    this.doors = room.doors;
    for (const d of room.doors) if (d.spec.to !== 'home') this.fronts.set(d.spec.to, { x: d.front.x, z: d.front.z, ix: Math.sin(d.front.yaw), iz: Math.cos(d.front.yaw) });
    kit.shadowBudget = 2;

    const atlas = buildAtlas(bright);
    const P = new Pal();
    const statics = new THREE.Group();
    kit.root.add(statics);
    const cards = new THREE.Group();
    const woodM = P.get('lWood', () => new THREE.MeshStandardMaterial({ color: bright ? 0xb98a56 : 0x8a623c, roughness: 0.6 }));
    const darkWoodM = P.get('iDarkWood', () => new THREE.MeshStandardMaterial({ color: 0x6b4526, roughness: 0.6 }));
    const brassM = P.get('iBrass', () => new THREE.MeshStandardMaterial({ color: 0xc9a04a, roughness: 0.32, metalness: 0.85 }));
    const ironM = P.get('lIron', () => darkMetal({ color: 0x2b2a28, rough: 0.4 }));
    const stoneM = P.get('lStone', () => new THREE.MeshStandardMaterial({ color: bright ? 0xcfc6b6 : 0x6a645a, roughness: 0.85 }));
    const plateM = P.get('lPlate', () => new THREE.MeshStandardMaterial({ color: bright ? 0xf1eadb : 0x2c2924, roughness: 0.55 }));
    const backM = P.get('tagBack', () => darkMetal({ color: 0x2a241d, rough: 0.35 }));
    const copperM = P.get('eCopper', () => new THREE.MeshStandardMaterial({ color: 0xc27a4a, roughness: 0.3, metalness: 0.85 }));
    const boilerM = P.get('lBoiler', () => new THREE.MeshStandardMaterial({ color: 0x3d4a3f, roughness: 0.45, metalness: 0.5 }));
    const genM = P.get('lGen', () => new THREE.MeshStandardMaterial({ color: 0x2f5f8a, roughness: 0.4, metalness: 0.4 }));
    const magN = P.get('lMagN', () => new THREE.MeshStandardMaterial({ color: 0xc8463a, roughness: 0.5 }));
    const magS = P.get('lMagS', () => new THREE.MeshStandardMaterial({ color: 0x3a6ac8, roughness: 0.5 }));
    const wireM = P.get('lWire', () => new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.5 }));
    const glassM = P.get('lBulbGlass', () => new THREE.MeshStandardMaterial({ color: 0xfff8e8, roughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false }));
    const addBox = (g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, shadow = true): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = shadow;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const addRod = (g: THREE.Object3D, mat: THREE.Material, r: number, a: THREE.Vector3, b: THREE.Vector3, seg = 8): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), seg), mat);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      m.castShadow = true;
      g.add(m);
      return m;
    };
    const addCylZ = (g: THREE.Object3D, mat: THREE.Material, r: number, len: number, x: number, y: number, z: number, seg = 32): THREE.Mesh => {
      const m = new THREE.Mesh(cylZGeo(r, len, seg), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
    /** A 꼴 받침(두 다리 + 가로대 + 축받이), 위 = (x, y), 층 z */
    const aFrame = (x: number, y: number, z: number, spread: number, mat: THREE.Material = woodM): void => {
      addRod(statics, mat, 0.05, V(x - spread, STAGE_Y, z), V(x, y, z), 8);
      addRod(statics, mat, 0.05, V(x + spread, STAGE_Y, z), V(x, y, z), 8);
      addRod(statics, mat, 0.035, V(x - spread * 0.55, STAGE_Y + (y - STAGE_Y) * 0.45, z), V(x + spread * 0.55, STAGE_Y + (y - STAGE_Y) * 0.45, z), 8);
      addBox(statics, ironM, 0.2, 0.16, 0.14, x, y, z);
    };
    const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25 });

    // ── 무대(띠 받침): 돌 단 + 나무 테 ──
    addBox(statics, stoneM, STAGE_X * 2, STAGE_Y, STAGE_Z1 - WALL_Z, 0, STAGE_Y / 2, (WALL_Z + STAGE_Z1) / 2);
    addBox(statics, darkWoodM, STAGE_X * 2 + 0.04, 0.05, 0.06, 0, STAGE_Y + 0.02, STAGE_Z1);
    // 뒤 벽 판(짙은 바탕) — 장치가 벽에서 또렷하게
    addBox(statics, P.get('lBandBack', () => darkMetal({ color: bright ? 0x4a4642 : 0x23211e, rough: 0.6 })), STAGE_X * 2, H - 0.5, 0.04, 0, STAGE_Y + (H - 0.5 - STAGE_Y) / 2 + 0.2, WALL_Z + 0.03, false);

    // ── ① 물: 물탱크(돌 기둥 위 나무 통) · 물길 문 · 나무 물길 ──
    const waterTex = waterTexture();
    waterTex.repeat.set(1, 1);
    const waterM = new THREE.MeshStandardMaterial({ map: waterTex, color: 0xffffff, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.88, emissive: 0x2a5f90, emissiveIntensity: bright ? 0.15 : 0.45 });
    // 물길 문(손잡이를 누르면 올라간다)
    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.58), P.get('lGate', () => new THREE.MeshStandardMaterial({ color: 0x8a5a2a, roughness: 0.6 })));
    {
      addBox(statics, stoneM, 0.8, 2.2, 0.9, TANK_X, STAGE_Y + 1.1, MZ);
      addBox(statics, woodM, 1.1, TANK_TOP - 2.6, 1.3, TANK_X, (TANK_TOP + 2.6) / 2, MZ);
      for (const y of [2.9, 3.6, 4.3]) addBox(statics, ironM, 1.14, 0.05, 1.34, TANK_X, y, MZ);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.2), waterM);
      top.rotation.x = -Math.PI / 2;
      top.position.set(TANK_X, TANK_TOP - 0.08, MZ);
      statics.add(top);
      // 물길(바닥 + 두 옆 판) · 받침 기둥
      const x0 = TANK_X + 0.55;
      const x1 = WH_X + 0.42;
      const fl = x1 - x0;
      addBox(statics, darkWoodM, fl, 0.05, 0.62, (x0 + x1) / 2, FLUME_Y, MZ);
      for (const s of [-1, 1]) addBox(statics, darkWoodM, fl, 0.24, 0.04, (x0 + x1) / 2, FLUME_Y + 0.12, MZ + s * 0.31);
      const fw = new THREE.Mesh(new THREE.PlaneGeometry(fl, 0.56), waterM);
      fw.rotation.x = -Math.PI / 2;
      fw.position.set((x0 + x1) / 2, FLUME_Y + 0.08, MZ);
      statics.add(fw);
      addRod(statics, woodM, 0.05, V(-9.25, STAGE_Y, MZ - 0.5), V(-9.25, FLUME_Y, MZ - 0.36));
      addBox(statics, woodM, 0.12, 0.08, 0.5, -9.25, FLUME_Y - 0.04, MZ - 0.2);
      gate.position.set(x0 + 0.05, FLUME_Y + 0.2, MZ);
      gate.castShadow = true;
      kit.root.add(gate);
      addBox(statics, ironM, 0.04, 0.9, 0.04, x0 + 0.05, FLUME_Y + 0.45, MZ - 0.33);
      addBox(statics, ironM, 0.04, 0.9, 0.04, x0 + 0.05, FLUME_Y + 0.45, MZ + 0.33);
    }
    // 물받이 못(물레방아 아래)
    {
      const px0 = WH_X - 1.9;
      const px1 = WH_X + 1.9;
      for (const [w, d, x, z] of [
        [px1 - px0 + 0.2, 0.1, (px0 + px1) / 2, MZ + 0.75],
        [px1 - px0 + 0.2, 0.1, (px0 + px1) / 2, MZ - 0.75],
        [0.1, 1.5, px0, MZ],
        [0.1, 1.5, px1, MZ]
      ] as const)
        addBox(statics, stoneM, w, 0.3, d, x, STAGE_Y + 0.15, z);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(px1 - px0, 1.4), waterM);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set((px0 + px1) / 2, STAGE_Y + 0.22, MZ);
      statics.add(pool);
    }

    // ── ② 물레방아(도는 한 메시): 테 둘 · 살 · 물받이 칸 16 · 축 · 앞 풀리 ──
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(WH_X, WH_Y, 0);
    {
      const wood = 0xa9743f;
      const dark = 0x6b4526;
      const iron = 0x3a3b3e;
      const parts: THREE.BufferGeometry[] = [];
      for (const z of [MZ - 0.28, MZ + 0.28]) {
        parts.push(part(new THREE.TorusGeometry(WH_R, 0.055, 8, 64), wood, mat4(0, 0, z)));
        parts.push(part(new THREE.TorusGeometry(WH_R * 0.78, 0.035, 6, 56), dark, mat4(0, 0, z)));
        for (let k = 0; k < 8; k++) parts.push(part(new THREE.BoxGeometry(WH_R * 2, 0.07, 0.06), dark, mat4(0, 0, z, 0, 0, (k / 8) * Math.PI)));
      }
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const r = WH_R * 0.9;
        parts.push(part(new THREE.BoxGeometry(0.34, 0.04, 0.6), wood, mat4(Math.cos(a) * r, Math.sin(a) * r, MZ, 0, 0, a + 0.5)));
      }
      parts.push(part(cylZGeo(0.16, 0.7, 20), dark, mat4(0, 0, MZ)));
      parts.push(part(cylZGeo(0.06, 1.5, 14), iron, mat4(0, 0, MZ + 0.15)));
      parts.push(part(cylZGeo(P1_R, BELT_W + 0.06, 40), 0x8a6a48, mat4(0, 0, ZA)));
      for (let k = 0; k < 4; k++) parts.push(part(new THREE.BoxGeometry(P1_R * 1.9, 0.05, 0.05), iron, mat4(0, 0, ZA + BELT_W / 2 + 0.04, 0, 0, (k / 4) * Math.PI)));
      const m = new THREE.Mesh(mergeGeometries(parts)!, vcMat);
      m.castShadow = true;
      wheelPivot.add(m);
      kit.root.add(wheelPivot);
      aFrame(WH_X, WH_Y, MZ - 0.5, 0.75);
      aFrame(WH_X, WH_Y, ZA + 0.22, 0.75);
    }

    // ── ③ 공용 축(도는 한 메시): 축 · 풀리 셋(A 물 · B 증기 · C 풍차) · 큰 톱니 ──
    const shaftPivot = new THREE.Group();
    shaftPivot.position.set(SX, SY, 0);
    const looseB = new THREE.Group();
    const looseC = new THREE.Group();
    {
      const parts: THREE.BufferGeometry[] = [];
      parts.push(part(cylZGeo(0.06, ZA - ZG + 0.5, 14), 0x8d949b, mat4(0, 0, (ZA + ZG) / 2)));
      const pulley = (r: number, z: number, c: number): THREE.BufferGeometry[] => [part(cylZGeo(r, BELT_W + 0.06, 36), c, mat4(0, 0, z)), part(new THREE.BoxGeometry(r * 1.9, 0.045, 0.03), 0x3a3b3e, mat4(0, 0, z + BELT_W / 2 + 0.035))];
      parts.push(...pulley(SA_R, ZA, 0x8a6a48));
      // 곁가지 풀리 둘은 축에서 풀리고 이어지는 풀리 — 이어 있을 때만 벨트와 함께 돈다(쉬는 벨트 아래에서 풀리만 헛돌지 않게)
      for (const [pv, r, z, c] of [
        [looseB, SB_R, ZB, 0x7a5e42],
        [looseC, SC_R, ZC, 0x8a6a48]
      ] as const) {
        pv.position.set(SX, SY, 0);
        const lm = new THREE.Mesh(mergeGeometries(pulley(r, z, c))!, vcMat);
        lm.castShadow = true;
        pv.add(lm);
        kit.root.add(pv);
      }
      parts.push(part(gearGeo(N1, 0.07), 0xc9a04a, mat4(0, 0, ZG)));
      // 큰 톱니의 살 무늬(도는 것이 보이게)
      for (let k = 0; k < 3; k++) parts.push(part(new THREE.BoxGeometry(R1 * 1.5, 0.08, 0.03), 0x8a6a30, mat4(0, 0, ZG + G_T / 2 + 0.015, 0, 0, (k / 3) * Math.PI)));
      const m = new THREE.Mesh(mergeGeometries(parts)!, vcMat);
      m.castShadow = true;
      shaftPivot.add(m);
      kit.root.add(shaftPivot);
      aFrame(SX, SY, ZG - 0.2, 0.7, ironM);
      aFrame(SX, SY, ZA + 0.22, 0.7, ironM);
    }

    // ── ④ 발전기: 뒤 몸통(자석 고리) + 도는 작은 톱니와 구리 코일 ──
    const genPivot = new THREE.Group();
    genPivot.position.set(GX, GY, 0);
    {
      const z0 = WALL_Z + 0.12;
      const z1 = ZG - G_T / 2 - 0.04;
      addCylZ(statics, genM, GEN_R, z1 - z0, GX, GY, (z0 + z1) / 2, 40);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.03), k % 2 ? magS : magN);
        seg.position.set(GX + Math.cos(a) * (GEN_R - 0.12), GY + Math.sin(a) * (GEN_R - 0.12), z1 + 0.015);
        seg.rotation.z = a;
        statics.add(seg);
      }
      addBox(statics, stoneM, 1.0, GY - GEN_R - STAGE_Y + 0.05, z1 - z0 - 0.05, GX, (STAGE_Y + GY - GEN_R + 0.05) / 2, (z0 + z1 - 0.05) / 2);
      // 꼭지 둘(전선이 나감)
      for (const dx of [-0.18, 0.18]) addRod(statics, brassM, 0.04, V(GX + dx, GY + GEN_R - 0.05, (z0 + z1) / 2), V(GX + dx, GY + GEN_R + 0.12, (z0 + z1) / 2), 12);
      const parts: THREE.BufferGeometry[] = [];
      parts.push(part(gearGeo(N2, 0.05), 0xd8b25a, mat4(0, 0, ZG)));
      parts.push(part(cylZGeo(0.05, 0.4, 12), 0x8d949b, mat4(0, 0, ZG)));
      for (let k = 0; k < 2; k++) {
        parts.push(part(new THREE.BoxGeometry(R2 * 1.6, 0.09, 0.05), 0xc27a4a, mat4(0, 0, ZG + G_T / 2 + 0.03, 0, 0, (k * Math.PI) / 2)));
      }
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        parts.push(part(new THREE.TorusGeometry(0.07, 0.022, 6, 14), 0xb06a3a, mat4(Math.cos(a) * R2 * 0.55, Math.sin(a) * R2 * 0.55, ZG + G_T / 2 + 0.06)));
      }
      const m = new THREE.Mesh(mergeGeometries(parts)!, vcMat);
      m.castShadow = true;
      genPivot.add(m);
      kit.root.add(genPivot);
    }

    // ── 곁가지: 풍차(탑 + 도는 날개 한 메시 + 세운 벨트) ──
    const windPivot = new THREE.Group();
    windPivot.position.set(WM_X, WM_Y, 0);
    {
      // 탑은 큰 톱니 뒤(벽 쪽)에 — 톱니·발전기 받침과 닿지 않게
      const zt = WALL_Z + 0.2;
      for (const s of [-1, 1]) {
        addRod(statics, woodM, 0.06, V(WM_X + s * 0.8, STAGE_Y, zt), V(WM_X + s * 0.2, WM_Y - 0.15, zt + 0.18), 8);
        addRod(statics, woodM, 0.05, V(WM_X + s * 0.8, STAGE_Y, zt + 0.36), V(WM_X + s * 0.2, WM_Y - 0.15, zt + 0.18), 8);
      }
      for (const y of [1.6, 4.4]) {
        const k = 0.8 - (0.6 * (y - STAGE_Y)) / (WM_Y - 0.15 - STAGE_Y);
        addRod(statics, darkWoodM, 0.03, V(WM_X - k, y, zt + 0.08), V(WM_X + k, y, zt + 0.08), 6);
      }
      addBox(statics, darkWoodM, 0.5, 0.36, 0.6, WM_X, WM_Y - 0.1, ZC - 0.5);
      const sail = 0xeee6d2;
      const frame = 0x7a5434;
      const parts: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        parts.push(part(new THREE.BoxGeometry(WM_R, 0.06, 0.05), frame, mat4((ca * WM_R) / 2, (sa * WM_R) / 2, MZ + 0.24, 0, 0, a)));
        // 돛(살 옆에 붙은 천) — 살을 축으로 20° 기울여, 앞에서 온 바람이 시계 방향으로 밀게
        const sw = 0.36;
        const sl = WM_R * 0.72;
        const off = WM_R * 0.62;
        const m = mat4(0, 0, MZ + 0.24, 0, 0, a).multiply(mat4(0, 0, 0, -0.35)).multiply(mat4(off, sw / 2 + 0.03, 0));
        parts.push(part(new THREE.BoxGeometry(sl, sw, 0.015), sail, m));
      }
      parts.push(part(cylZGeo(0.12, 0.42, 16), frame, mat4(0, 0, MZ + 0.11)));
      parts.push(part(cylZGeo(0.05, MZ + 0.38 - (ZC - 0.25), 10), 0x8d949b, mat4(0, 0, (MZ + 0.38 + ZC - 0.25) / 2)));
      parts.push(part(cylZGeo(WP_R, BELT_W + 0.06, 36), 0x8a6a48, mat4(0, 0, ZC)));
      parts.push(part(new THREE.BoxGeometry(WP_R * 1.9, 0.05, 0.03), 0x3a3b3e, mat4(0, 0, ZC + BELT_W / 2 + 0.035)));
      const m = new THREE.Mesh(mergeGeometries(parts)!, vcMat);
      m.castShadow = true;
      windPivot.add(m);
      kit.root.add(windPivot);
    }

    // ── 곁가지: 증기 기관(보일러 · 실린더 · 미끄럼 길 · 크로스헤드 · 연결봉 · 플라이휠) ──
    const flyPivot = new THREE.Group();
    flyPivot.position.set(FW_X, FW_Y, 0);
    const zr = ZB + 0.26;
    const cross = new THREE.Group();
    const rodG = new THREE.Group();
    {
      const bz = MZ - 0.3;
      const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.45, 28), boilerM);
      boiler.position.set(BOILER_X, STAGE_Y + 0.75, bz);
      boiler.castShadow = true;
      statics.add(boiler);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), boilerM);
      dome.position.set(BOILER_X, STAGE_Y + 1.475, bz);
      statics.add(dome);
      for (const y of [0.25, 0.8, 1.35]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.455, 0.018, 6, 36), brassM);
        band.rotation.x = Math.PI / 2;
        band.position.set(BOILER_X, STAGE_Y + y, bz);
        statics.add(band);
      }
      addBox(statics, ironM, 0.4, 0.34, 0.04, BOILER_X, STAGE_Y + 0.3, bz + 0.45);
      // 석탄 더미(작은 덩이)
      const coalM = P.get('lCoal', () => new THREE.MeshStandardMaterial({ color: 0x1d1d20, roughness: 0.8, flatShading: true }));
      for (let k = 0; k < 9; k++) {
        const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09 + (k % 3) * 0.02, 0), coalM);
        c.position.set(BOILER_X - 0.62 + (k % 3) * 0.11, STAGE_Y + 0.07 + Math.floor(k / 3) * 0.07, bz + 0.6 - Math.floor(k / 3) * 0.05);
        c.rotation.set(k, k * 0.7, 0);
        statics.add(c);
      }
      // 실린더(가로) · 받침 · 증기 관
      // 실린더 안 길이 > 피스톤 막대가 가장 멀리 들어갔을 때 — 막대 끝이 늘 실린더 안에 있다
      const cx0 = FW_X - CRANK_R - ROD_L - 1.25;
      const cx1 = FW_X - CRANK_R - ROD_L + 0.0;
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, cx1 - cx0 - 0.4, 24), boilerM);
      cyl.rotation.z = Math.PI / 2;
      cyl.position.set(cx0 + (cx1 - cx0 - 0.4) / 2, FW_Y, zr);
      statics.add(cyl);
      for (const x of [cx0, cx1 - 0.4]) {
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 24), brassM);
        lid.rotation.z = Math.PI / 2;
        lid.position.set(x, FW_Y, zr);
        statics.add(lid);
      }
      addBox(statics, stoneM, FW_X - 0.9 - (cx0 - 0.05), FW_Y - 0.17 - STAGE_Y, 0.36, (FW_X - 0.9 + cx0 - 0.05) / 2, (FW_Y - 0.17 + STAGE_Y) / 2, zr);
      for (const dy of [-0.11, 0.11]) addBox(statics, ironM, 1.2, 0.03, 0.06, cx1 + 0.2, FW_Y + dy, zr);
      addRod(statics, copperM, 0.045, V(BOILER_X, STAGE_Y + 1.6, bz), V(BOILER_X + 0.1, STAGE_Y + 1.85, bz), 10);
      addRod(statics, copperM, 0.045, V(BOILER_X + 0.1, STAGE_Y + 1.85, bz), V(cx0 + 0.3, FW_Y + 0.35, zr), 10);
      addRod(statics, copperM, 0.045, V(cx0 + 0.3, FW_Y + 0.35, zr), V(cx0 + 0.3, FW_Y + 0.17, zr), 10);
      // 플라이휠 받침(뒤)
      addBox(statics, stoneM, 0.34, FW_Y - STAGE_Y, 0.3, FW_X, (FW_Y + STAGE_Y) / 2, ZB - 0.3);
      addBox(statics, ironM, 0.24, 0.16, 0.2, FW_X, FW_Y, ZB - 0.3);
      // 도는 플라이휠(테에 벨트가 감김) + 크랭크 핀
      const parts: THREE.BufferGeometry[] = [];
      parts.push(part(cylZGeo(FW_R, BELT_W + 0.04, 56), 0x3a3b3e, mat4(0, 0, ZB)));
      parts.push(part(cylZGeo(FW_R - 0.1, BELT_W + 0.08, 48), 0x2b2a28, mat4(0, 0, ZB)));
      for (let k = 0; k < 6; k++) parts.push(part(new THREE.BoxGeometry((FW_R - 0.1) * 2, 0.08, 0.05), 0x55585c, mat4(0, 0, ZB + BELT_W / 2 + 0.06, 0, 0, (k / 6) * Math.PI)));
      parts.push(part(cylZGeo(0.12, 0.5, 18), 0x55585c, mat4(0, 0, ZB)));
      parts.push(part(new THREE.BoxGeometry(CRANK_R + 0.12, 0.12, 0.04), 0x8d949b, mat4(CRANK_R / 2, 0, zr - 0.06)));
      parts.push(part(cylZGeo(0.035, 0.12, 12), 0xc9a04a, mat4(CRANK_R, 0, zr)));
      const m = new THREE.Mesh(mergeGeometries(parts)!, vcMat);
      m.castShadow = true;
      flyPivot.add(m);
      kit.root.add(flyPivot);
      // 크로스헤드 + 피스톤 막대(가로로 미끄러짐) · 연결봉(크로스헤드 ↔ 크랭크 핀)
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.1), brassM);
      cross.add(ch);
      const pr = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 10), P.get('lSteelRod', () => new THREE.MeshStandardMaterial({ color: 0xbfc5cc, roughness: 0.28, metalness: 0.9 })));
      pr.rotation.z = Math.PI / 2;
      pr.position.x = -0.575;
      cross.add(pr);
      cross.position.set(0, FW_Y, zr);
      kit.root.add(cross);
      const rod = new THREE.Mesh(new THREE.BoxGeometry(ROD_L, 0.07, 0.05), P.get('lRod', () => new THREE.MeshStandardMaterial({ color: 0x8d949b, roughness: 0.3, metalness: 0.85 })));
      rod.position.x = ROD_L / 2;
      rodG.add(rod);
      rodG.position.set(0, FW_Y, zr + 0.06);
      kit.root.add(rodG);
    }

    // ── 벨트 셋(벨트마다 한 메시, 무늬가 흐름) ──
    const beltTex = beltTexture();
    const belts: { mat: THREE.MeshStandardMaterial; speed: () => number }[] = [];
    const addBelt = (c1: THREE.Vector2, r1: number, c2: THREE.Vector2, r2: number, z: number, speed: () => number): void => {
      const { geo } = beltGeometry(c1, r1, c2, r2, z);
      const t = beltTex.clone();
      t.needsUpdate = true;
      const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: bright ? 0.05 : 0.18 });
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      kit.root.add(m);
      belts.push({ mat, speed });
    };
    // 물 벨트: 물레방아 앞 풀리(큰) ↔ 축 풀리 A(작은) — 겉 빠르기 = 축 각속도 × 풀리 반지름
    addBelt(new THREE.Vector2(WH_X, WH_Y), P1_R + 0.003, new THREE.Vector2(SX, SY), SA_R + 0.003, ZA, () => this.ws * SA_R);
    addBelt(new THREE.Vector2(FW_X, FW_Y), FW_R + 0.003, new THREE.Vector2(SX, SY), SB_R + 0.003, ZB, () => this.ws * SB_R * this.eSteam);
    addBelt(new THREE.Vector2(WM_X, WM_Y), WP_R + 0.003, new THREE.Vector2(SX, SY), SC_R + 0.003, ZC, () => this.ws * SC_R * this.eWind);

    // ── 떨어지는 물줄기(가는 줄기 늘 · 굵은 줄기는 물길을 열면) + 물 빛 점 ──
    const streamPts: THREE.Vector3[] = [new THREE.Vector3(WH_X + 0.42, FLUME_Y + 0.08, MZ), new THREE.Vector3(WH_X + 0.52, FLUME_Y - 0.05, MZ)];
    for (let k = 0; k <= 12; k++) {
      const a = (76 - (150 * k) / 12) * (Math.PI / 180);
      streamPts.push(new THREE.Vector3(WH_X + Math.cos(a) * (WH_R + 0.12), WH_Y + Math.sin(a) * (WH_R + 0.12), MZ));
    }
    streamPts.push(new THREE.Vector3(WH_X + Math.cos(-1.3) * (WH_R + 0.12) + 0.02, STAGE_Y + 0.22, MZ));
    const streamCurve = new THREE.CatmullRomCurve3(streamPts, false, 'centripetal');
    const sLen = streamCurve.getLength();
    waterTex.repeat.set(1, 1);
    const thin = new THREE.Mesh(new THREE.TubeGeometry(streamCurve, 80, 0.07, 10, false), waterM);
    statics.add(thin);
    const streamTex = waterTex.clone();
    streamTex.needsUpdate = true;
    streamTex.repeat.set(sLen / 0.8, 1);
    const fullMat = new THREE.MeshStandardMaterial({ map: streamTex, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0, depthWrite: false, emissive: 0x2a5f90, emissiveIntensity: bright ? 0.15 : 0.45 });
    const full = new THREE.Mesh(new THREE.TubeGeometry(streamCurve, 80, 0.17, 12, false), fullMat);
    full.scale.set(1, 1, 1);
    kit.root.add(full);
    const waterDots = new FlowDots(streamCurve, { count: 36, color: 0xbfe6ff, size: 0.12, speed: 1.2 });
    kit.root.add(waterDots);

    // ── ⑤ 전선(기둥 셋, 두 줄) + 전기 빛 점 ──
    const wireCurves: THREE.CatmullRomCurve3[] = [];
    {
      const zt = (WALL_Z + 0.12 + ZG - G_T / 2 - 0.04) / 2;
      for (const s of [-1, 1]) {
        const zw = MZ + s * 0.18;
        const pts = [V(GX + s * 0.18, GY + GEN_R + 0.1, zt), V(GX + 0.6 + s * 0.05, GY + GEN_R + 0.55, (zt + zw) / 2), V(POLES[0]!, POLE_TOP, zw)];
        for (let k = 1; k < POLES.length; k++) {
          const a = POLES[k - 1]!;
          const b = POLES[k]!;
          pts.push(V((a * 3 + b) / 4, POLE_TOP - 0.22, zw), V((a + b) / 2, POLE_TOP - 0.3, zw), V((a + b * 3) / 4, POLE_TOP - 0.22, zw), V(b, POLE_TOP, zw));
        }
        const cv = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
        wireCurves.push(cv);
        const tube = new THREE.Mesh(new THREE.TubeGeometry(cv, 220, 0.02, 6, false), wireM);
        statics.add(tube);
      }
      for (const x of POLES) {
        addRod(statics, darkWoodM, 0.07, V(x, STAGE_Y, MZ), V(x, POLE_TOP + 0.15, MZ), 10);
        addBox(statics, darkWoodM, 0.08, 0.08, 0.62, x, POLE_TOP + 0.02, MZ);
        for (const s of [-1, 1]) {
          const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.1, 10), P.get('lInsul', () => new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: 0.3 })));
          ins.position.set(x, POLE_TOP + 0.1, MZ + s * 0.18);
          statics.add(ins);
        }
      }
    }
    const elecDots = new FlowDots(wireCurves[1]!, { count: 70, color: 0xffd25a, size: 0.13, speed: 1.5 });
    kit.root.add(elecDots);

    // ── ⑥ 전구 여섯(전선에 매달림, 전구마다 빛 재질 — 전선 앞쪽부터 차례로 밝아짐) ──
    const bulbMats: THREE.MeshStandardMaterial[] = [];
    const bulbGlow: THREE.Sprite[] = [];
    for (const bx of BULBS) {
      // 매다는 줄: 두 전선의 그 x 높이에서 전구 꼭지까지
      let wireY = POLE_TOP;
      let best = 99;
      for (let k = 0; k <= 400; k++) {
        const p = wireCurves[1]!.getPointAt(k / 400);
        if (Math.abs(p.x - bx) < best) {
          best = Math.abs(p.x - bx);
          wireY = p.y;
        }
      }
      for (const s of [-1, 1]) addRod(statics, wireM, 0.008, V(bx, wireY, MZ + s * 0.18), V(bx, BULB_Y + 0.42, MZ), 4);
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.16, 16), brassM);
      socket.position.set(bx, BULB_Y + 0.3, MZ);
      statics.add(socket);
      const glass = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), glassM);
      glass.position.set(bx, BULB_Y, MZ);
      statics.add(glass);
      const bm = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb84a, emissiveIntensity: 0.4, roughness: 0.4 });
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), bm);
      core.position.set(bx, BULB_Y, MZ);
      kit.root.add(core);
      bulbMats.push(bm);
      const gl = glowSprite(0xffc46a, 1.3, 0.2);
      gl.position.set(bx, BULB_Y, MZ + 0.05);
      kit.root.add(gl);
      bulbGlow.push(gl);
    }
    const bulbLight = new THREE.PointLight(0xffc46a, 0, 9, 1.6);
    bulbLight.position.set(6.6, BULB_Y, MZ + 1.2);
    kit.root.add(bulbLight);

    // ── 바람 빛 점(바람을 보내면 풍차 앞으로) · 증기 김(증기를 넣으면 실린더 위로) ──
    // 바람은 앞에서 날개로 불어와(축 방향) 날개를 지나 옆으로 빠진다 — 기울인 날개가 옆으로 밀려 돈다
    const windDots = [45, 135, 225, 315].map((deg) => {
      const cx = Math.cos((deg * Math.PI) / 180);
      const cy = Math.sin((deg * Math.PI) / 180);
      const cv = new THREE.CatmullRomCurve3(
        [V(WM_X - 1.7 + cx * 0.9, WM_Y + cy * 0.75, MZ + 3.2), V(WM_X - 0.7 + cx * 0.9, WM_Y + cy * 0.75, MZ + 1.6), V(WM_X + cx * 0.9, WM_Y + cy * 0.75, MZ + 0.4), V(WM_X + cx * 1.5, WM_Y + cy * 1.1, MZ - 0.5)],
        false,
        'centripetal'
      );
      const d = new FlowDots(cv, { count: 18, color: 0xd8f2ff, size: 0.12, speed: 2.4, opacity: 0 });
      kit.root.add(d);
      return d;
    });
    const puffs: THREE.Sprite[] = [];
    for (let k = 0; k < 3; k++) {
      const s = glowSprite(0xffffff, 0.5, 0);
      kit.root.add(s);
      puffs.push(s);
    }

    this.rig = {
      gate,
      wheel: wheelPivot,
      shaft: shaftPivot,
      looseB,
      looseC,
      gen: genPivot,
      wind: windPivot,
      fly: flyPivot,
      rod: rodG,
      cross,
      belts,
      water: waterTex,
      fullMat,
      waterDots,
      elecDots,
      windDots,
      bulbMats,
      bulbGlow,
      bulbLight,
      puffs
    };
    kit.collider.addBox(0, (WALL_Z + STAGE_Z1) / 2, STAGE_X, (STAGE_Z1 - WALL_Z) / 2 + 0.75, 0);

    // ── 띠 이름표 여덟(뒤 벽) · 머리 띠 둘 ──
    {
      const LW = 1.9;
      const LH = (LW * CELL_H) / CELL_W;
      const spots: [number, number][] = [
        [TANK_X + 0.35, 5.25], // 1 물
        [WH_X + 0.3, 5.25], // 2 물레방아
        [SX + 0.2, 1.65], // 3 축과 벨트(받침 앞에 세움)
        [GX + 0.85, 1.65], // 4 발전기(받침 앞에 세움)
        [4.6, 5.3], // 5 전선
        [8.6, 2.2], // 6 전구
        [2.25, 5.3], // 곁가지 풍차(날개 오른쪽)
        [-4.4, 4.0] // 곁가지 증기 기관
      ];
      TEXT.band.cells.forEach((_, i) => {
        const [x, y] = spots[i]!;
        const lab = uvPlane(atlas.mat, atlas.uv(BAND_CELL + i), LW, LH);
        const front = i === 2 || i === 3;
        const lz = front ? ZA + 0.36 : WALL_Z + 0.08;
        lab.position.set(x, y, lz);
        cards.add(lab);
        addBox(statics, backM, LW + 0.05, LH + 0.05, 0.03, x, y, lz - 0.02, false);
        if (front) for (const s of [-1, 1]) addBox(statics, ironM, 0.04, y - STAGE_Y, 0.03, x + s * 0.6, (y + STAGE_Y) / 2, lz - 0.05);
      });
      const hw = 7.6;
      const hh = (hw * HEAD_H) / HEAD_W;
      const west = new THREE.Mesh(new THREE.PlaneGeometry(hw, hh), boardMat(bandHeadTexture(bright), bright, 0.9));
      west.userData.noAO = true;
      const band = new THREE.Group();
      west.position.set(-7.0 - -6.6, 6.42 - 0, WALL_Z + 0.08 - (WALL_Z + 6.6));
      band.add(west);
      const wb = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.08, hh + 0.08, 0.03), backM);
      wb.position.set(west.position.x, west.position.y, west.position.z - 0.02);
      band.add(wb);
      kit.station({ id: 'band', title: TEXT.band.title, pos: [-6.6, WALL_Z + 6.6], object: band, pedestal: 'none', size: 1, collide: 0, reach: 1.3, bubbleY: 2.0, spot: false, verb: '에너지가 바뀌는 길 살펴보기', experience: new BandExperience(this) });
      const east = new THREE.Mesh(new THREE.PlaneGeometry(hw, hh), boardMat(timelineHeadTexture(bright), bright, 0.9));
      east.userData.noAO = true;
      const head = new THREE.Group();
      east.position.set(6.8 - 5.4, 6.42, WALL_Z + 0.08 - (WALL_Z + 6.4));
      head.add(east);
      const eb = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.08, hh + 0.08, 0.03), backM);
      eb.position.set(east.position.x, east.position.y, east.position.z - 0.02);
      head.add(eb);
      kit.station({ id: 'timeline', title: TEXT.timeline.title, pos: [5.4, WALL_Z + 6.4], object: head, pedestal: 'none', size: 1, collide: 0, reach: 1.3, bubbleY: 2.0, spot: false, verb: TEXT.timeline.verb, experience: new TabsExperience(this, 0) });
    }

    // ── 연표 난간(카드 18장): 기울인 꼬리표 · 뒤 선반의 소품 ──
    {
      const rw = CARD_N * CARD_DX + 0.4;
      addBox(statics, darkWoodM, rw, RAIL_H, 0.5, 0, RAIL_H / 2, RAIL_Z - 0.12);
      addBox(statics, woodM, rw + 0.04, 0.04, 0.54, 0, RAIL_H + 0.02, RAIL_Z - 0.12);
      // 소품 선반(꼬리표 뒤, 조금 높게)
      addBox(statics, darkWoodM, rw, LEDGE_Y - RAIL_H, 0.36, 0, (LEDGE_Y + RAIL_H) / 2, LEDGE_Z);
      addBox(statics, woodM, rw + 0.04, 0.03, 0.4, 0, LEDGE_Y, LEDGE_Z);
      kit.collider.addBox(0, RAIL_Z - 0.1, rw / 2, 0.4, 0);
      EVENTS.forEach((e, i) => {
        const x = cardX(i);
        const holder = new THREE.Group();
        holder.position.set(x, TAG_Y, TAG_Z);
        holder.rotation.x = -TAG_TILT;
        const tag = uvPlane(atlas.mat, atlas.uv(i), TAG_W, TAG_H);
        tag.position.z = 0.012;
        holder.add(tag);
        cards.add(holder);
        const tb = new THREE.Group();
        tb.position.copy(holder.position);
        tb.rotation.copy(holder.rotation);
        addBox(tb, backM, TAG_W + 0.04, TAG_H + 0.04, 0.02, 0, 0, 0, false);
        statics.add(tb);
        // 우리나라 = 붉은 테 받침(소품 아래)
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 32), plateM);
        pad.position.set(x, LEDGE_Y + 0.025, LEDGE_Z);
        statics.add(pad);
        if (e.korea) {
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.018, 6, 36), P.get('lKoreaRim', () => new THREE.MeshStandardMaterial({ color: ENERGY_KOREA, emissive: ENERGY_KOREA, emissiveIntensity: bright ? 0.25 : 0.7, roughness: 0.45 })));
          rim.rotation.x = Math.PI / 2;
          rim.position.set(x, LEDGE_Y + 0.036, LEDGE_Z);
          statics.add(rim);
        }
        const m = MINI[e.mini](hallColor(e.hall), P);
        m.object.rotation.y = -Math.PI / 2 + 0.42;
        m.object.updateMatrixWorld(true);
        const bx = new THREE.Box3().setFromObject(m.object);
        const span = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z);
        const hgt = bx.max.y - bx.min.y;
        m.object.scale.multiplyScalar(Math.min(PROP_W / span, PROP_H / hgt));
        m.object.updateMatrixWorld(true);
        bx.setFromObject(m.object);
        m.object.position.set(x - (bx.max.x + bx.min.x) / 2, LEDGE_Y + 0.036 - bx.min.y + 0.002, LEDGE_Z - (bx.max.z + bx.min.z) / 2);
        statics.add(m.object);
        this.minis.push(m);
        kit.addInteractable({
          id: `card:${e.no}`,
          kind: 'station',
          x,
          z: CARD_Z,
          reach: 0.6,
          anchor: new THREE.Vector3(x, LEDGE_Y + PROP_H + 0.3, LEDGE_Z + 0.2),
          label: `연표 ${e.no} · ${e.year}`,
          action: () => {
            this.pending = i;
            kit.open('timeline');
          }
        });
      });
      // 「여기부터」 바닥 화살표(1번 카드 앞)
      const arrowFloor = new THREE.MeshBasicMaterial({ color: ENERGY_LOBBY_COLOR, transparent: true, opacity: bright ? 0.85 : 0.7, depthWrite: false });
      const sh = new THREE.Shape();
      sh.moveTo(0, 0.5);
      sh.lineTo(0.28, 0.1);
      sh.lineTo(0.1, 0.1);
      sh.lineTo(0.1, -0.45);
      sh.lineTo(-0.1, -0.45);
      sh.lineTo(-0.1, 0.1);
      sh.lineTo(-0.28, 0.1);
      sh.closePath();
      const arrow = new THREE.Mesh(new THREE.ShapeGeometry(sh), arrowFloor);
      arrow.rotation.x = -Math.PI / 2;
      arrow.position.set(cardX(0), 0.014, CARD_Z + 0.4);
      arrow.renderOrder = 1;
      kit.root.add(arrow);
      const lab = textPlane(TEXT.timeline.start, 0.26, { size: 64, weight: 900, color: bright ? '#5a3a00' : '#ffd98a', pad: 6 });
      lab.rotation.x = -Math.PI / 2;
      lab.position.set(cardX(0), 0.016, CARD_Z + 1.1);
      kit.root.add(lab);
    }

    // ── 손잡이 셋(장치 바로 앞 바닥 받침): 물길 열기 · 증기 넣기 · 바람 보내기 ──
    {
      const ctl = (id: string, x: number, color: number, verb: () => string, act: () => void, sign: string): void => {
        const z = CARD_Z + 1.3;
        addBox(statics, ironM, 0.5, 0.9, 0.5, x, 0.45, z);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 24), emissive(color, bright ? 0.6 : 1.4));
        top.position.set(x, 0.94, z);
        kit.root.add(top);
        // 받침 앞면 위쪽 손잡이 이름(밝은 바탕 판) — 뒤 난간 색에 묻히지 않게
        const lab = textPlane(sign, 0.2, { size: 56, weight: 900, color: '#2a1a04', bg: '#ffe9b8', pad: 14 });
        lab.position.set(x, 1.2, z + 0.02);
        addBox(statics, ironM, 0.03, 0.3, 0.03, x, 1.05, z - 0.02);
        kit.root.add(lab);
        kit.collider.addCircle(x, z, 0.4);
        kit.addInteractable({ id, kind: 'station', x, z: z + 0.6, reach: 0.7, anchor: new THREE.Vector3(x, 1.5, z), label: verb(), action: act });
      };
      ctl('valve', WH_X - 0.6, 0x3f86c8, () => TEXT.band.valveVerb, () => this.toggleValve(), TEXT.band.valveVerb);
      ctl('steam', FW_X - 0.9, 0xd0642a, () => TEXT.band.steamVerb, () => this.toggleSteam(), TEXT.band.steamVerb);
      ctl('wind', SX + 0.9, 0x7ac0d8, () => TEXT.band.windVerb, () => this.toggleWind(), TEXT.band.windVerb);
      // 물길 손잡이: 둥근 손바퀴(받침 위)
      const hw = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 28), P.get('lValve', () => new THREE.MeshStandardMaterial({ color: 0xc8463a, roughness: 0.45 })));
      hw.position.set(WH_X - 0.6, 1.0, CARD_Z + 1.3);
      hw.rotation.x = Math.PI / 2;
      statics.add(hw);
    }

    // 띠 비추는 빛(등갓 없이 천장에서)
    for (const x of [-8.5, -3.6, 1.2, 6.8]) kit.spot({ target: [x, 2.8, WALL_Z + 0.6], from: [x, H - 0.25, WALL_Z + 5.5], intensity: bright ? 80 : 130, angle: 0.7, color: 0xfff0dc, cone: false, shadow: x === -8.5 || x === 1.2 });
    kit.spot({ target: [0, 0.9, RAIL_Z], from: [0, H - 0.2, RAIL_Z + 5], intensity: bright ? 60 : 90, angle: 1.0, color: 0xfff0dc, cone: false });

    // ── 바닥 띠 「에너지가 바뀌는 길」(띠 앞) ──
    {
      const pw = 12.0;
      const ph = (pw * PATH_H) / PATH_W;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), boardMat(pathTexture(bright), bright, 0.7));
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.014, -4.8);
      strip.userData.noAO = true;
      strip.renderOrder = 1;
      kit.root.add(strip);
    }

    // ── 문: 닫힌 관은 닫힌 문 + 「준비 중」. 문마다 받침·요약 판은 그 문의 바깥쪽(다른 문에서 먼 쪽)에 ──
    const facade = new THREE.Group();
    const leafDoorM = new THREE.MeshStandardMaterial({ color: bright ? 0x9a7a58 : 0x5e4630, roughness: 0.55 });
    const pedM = bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, roughness: 0.5 }) : darkMetal({ color: 0x221d18, rough: 0.3 });
    ENERGY_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      const open = isEnergyHallOpen(h.id);
      const [ix, iz] = dw.inward;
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
        mk(fw, DOOR_H + fw, -DOOR_W / 2 - fw / 2, (DOOR_H + fw) / 2, stoneM);
        mk(fw, DOOR_H + fw, DOOR_W / 2 + fw / 2, (DOOR_H + fw) / 2, stoneM);
        mk(DOOR_W + fw * 2, fw, 0, DOOR_H + fw / 2, stoneM);
        for (const sx of [-1, 1]) {
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W / 2 - 0.004, DOOR_H, 0.08), leafDoorM);
          leaf.position.set((sx * DOOR_W) / 4, DOOR_H / 2, 0.06);
          g.add(leaf);
          for (const dy of [0.9, 2.6]) {
            const pnl = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W / 2 - 0.3, 1.2, 0.012), darkWoodM);
            pnl.position.set((sx * DOOR_W) / 4, dy, 0.105);
            g.add(pnl);
          }
        }
        const bar = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.1, 0.09, 0.06), brassM);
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
        const plate = uvPlane(atlas.mat, atlas.uv(DOOR_CELL + i), 2.0, (2.0 * CELL_H) / CELL_W);
        plate.position.set(0, DOOR_H + fw + 0.56, dep - 0.02);
        g.add(plate);
        g.position.set(dw.x, 0, dw.z);
        g.rotation.y = dw.rotY;
        facade.add(g);
        const fx = dw.x + ix * 1.6;
        const fz = dw.z + iz * 1.6;
        this.fronts.set(h.id, { x: fx, z: fz, ix, iz });
        kit.collider.addBox(dw.x + ix * 0.15, dw.z + iz * 0.15, DOOR_W / 2 + 0.3, 0.2, dw.rotY);
        kit.addInteractable({
          id: `soon:${h.id}`,
          kind: 'door',
          x: fx,
          z: fz,
          reach: 2.0,
          anchor: new THREE.Vector3(dw.x + ix * 0.6, DOOR_H * 0.62, dw.z + iz * 0.6),
          label: TEXT.soonBubble,
          action: () => {
            sfx('blip', 0.5);
            kit.toast(TEXT.soonToast(h.name), 'info', 3000);
          }
        });
        kit.minimapMarks.push({ x: fx, z: fz, color: h.color, kind: 'door' });
      }
      // 받침 + 소품(문 바로 바깥쪽 앞) · 요약 판(그 뒤 벽) — 둘 다 같은 쪽, 바닥 빛도 그 문 색
      const o = dw.outer;
      const px = dw.x + ix * 1.3;
      const pz = dw.z + o * 2.05;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.85, 40), pedM);
      ped.position.set(px, 0.425, pz);
      ped.castShadow = ped.receiveShadow = true;
      statics.add(ped);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.012, 6, 56), emissive(h.color, bright ? 2.5 : 4));
      rim.rotation.x = Math.PI / 2;
      rim.position.set(px, 0.85, pz);
      facade.add(rim);
      const mm = (DOOR_MINI[h.id] ?? Mi.miniHandGen)(h.color, P);
      mm.object.rotation.y = dw.rotY - Math.PI / 2 + 0.45;
      mm.object.updateMatrixWorld(true);
      const bx = new THREE.Box3().setFromObject(mm.object);
      const span = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z, (bx.max.y - bx.min.y) * 0.75);
      mm.object.scale.multiplyScalar(0.8 / span);
      mm.object.updateMatrixWorld(true);
      bx.setFromObject(mm.object);
      mm.object.position.set(px - (bx.max.x + bx.min.x) / 2, 0.85 - bx.min.y + 0.002, pz - (bx.max.z + bx.min.z) / 2);
      statics.add(mm.object);
      this.minis.push(mm);
      kit.collider.addCircle(px, pz, 0.58);
      const pool = lightPool(1.5, h.color, 0.32);
      pool.position.set(dw.x + ix * 1.0, 0.013, dw.z + o * 1.6);
      facade.add(pool);
      const info = energyHallInfo(h.id);
      kit.panel({
        title: h.name,
        kicker: open ? `${i + 1}관 · ${TEXT.doors.stationsLabel(info.stations)}` : `${i + 1}관 · ${TEXT.soonTag} · ${TEXT.doors.stationsLabel(info.stations)}`,
        body: [h.blurb, `${TEXT.doors.whatLabel}: ${info.what}`, `${TEXT.doors.starLabel}: ${info.star}`].join('\n'),
        color: h.color,
        width: 2.1,
        ratio: 0.72,
        pos: [dw.x + ix * 0.06, dw.z + o * 3.35],
        rotY: dw.rotY,
        y: 2.0
      });
      kit.spot({ target: [dw.x + ix * 0.3, 2.2, dw.z + o * 1.4], from: [dw.x + ix * 3.2, H - 0.3, dw.z + o * 1.4], intensity: 60, angle: 0.7, color: 0xfff0dc, cone: false });
    });
    mergeStatic(facade);
    kit.root.add(facade);

    // ── 서쪽 벽 남쪽: 그때 → 지금 ──
    {
      const cw = 5.4;
      const chh = (cw * CMP_H) / CMP_W;
      const wall = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(cw, chh), boardMat(compareTexture(bright), bright, 0.8));
      face.position.set(0, 0, 0.035);
      face.userData.noAO = true;
      wall.add(face);
      wall.add(new THREE.Mesh(new THREE.BoxGeometry(cw + 0.12, chh + 0.12, 0.05), backM));
      const sx = -W / 2 + 2.6;
      wall.position.set(-W / 2 + 0.06 - sx, 2.4, 0);
      wall.rotation.y = Math.PI / 2;
      const holder = new THREE.Group();
      holder.add(wall);
      kit.station({ id: 'compare', title: COMPARE.title, pos: [sx, CMP_Z], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 2.6, bubbleY: 1.7, spot: false, verb: COMPARE.verb, experience: new CompareExperience() });
      kit.spot({ target: [-W / 2 + 0.2, 2.4, CMP_Z], from: [-W / 2 + 4.6, H - 0.2, CMP_Z], intensity: 85, angle: 0.75, color: 0xfff0dc, cone: false });
    }

    // ── 동쪽 벽 남쪽: 사람과 한 일 ──
    {
      const iw = 5.4;
      const ih = (iw * PPL_H) / PPL_W;
      const board = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(iw, ih), boardMat(peopleTexture(bright), bright, 0.8));
      face.position.z = 0.035;
      face.userData.noAO = true;
      board.add(face);
      board.add(new THREE.Mesh(new THREE.BoxGeometry(iw + 0.1, ih + 0.1, 0.05), backM));
      const sx = W / 2 - 2.6;
      board.position.set(W / 2 - 0.06 - sx, 2.45, 0);
      board.rotation.y = -Math.PI / 2;
      const holder = new THREE.Group();
      holder.add(board);
      kit.station({ id: 'people', title: BOARDS.people.title, pos: [sx, PPL_Z], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 2.6, bubbleY: 1.7, spot: false, verb: BOARDS.people.verb, experience: new TabsExperience(this, 1) });
      kit.spot({ target: [W / 2 - 0.2, 2.5, PPL_Z], from: [W / 2 - 4.6, H - 0.2, PPL_Z], intensity: 85, angle: 0.75, color: 0xfff0dc, cone: false });
    }

    // ── 남쪽 벽: 사진 출처 판(서쪽) · 로비 사진(동쪽, 칸마다 너비·높이 안에 맞춤) — 사진이 있을 때 ──
    if (this.photos.length) {
      const px = -7.4;
      const lp = EVENTS.map((e) => ({ e, p: lobbyPhotoOf(this.photos, e) })).filter((x): x is { e: EnergyEvent; p: PhotoInfo } => !!x.p);
      const ph = new THREE.Group();
      const board = panelMesh({
        title: BOARDS.photos.title,
        kicker: BOARDS.photos.kicker,
        body: [BOARDS.photos.body, BOARDS.photoCount(this.photos.length, lp.length)].join('\n'),
        color: ENERGY_LOBBY_COLOR,
        width: 3.2,
        ratio: 0.5
      });
      board.position.set(0, 2.6, D / 2 - 0.06 - (D / 2 - 2.6));
      board.rotation.y = Math.PI;
      ph.add(board);
      kit.station({ id: 'photos', title: BOARDS.photos.title, pos: [px, D / 2 - 2.6], object: ph, pedestal: 'none', size: 0.8, collide: 0, reach: 2.4, bubbleY: 1.6, spot: false, verb: BOARDS.photos.verb, experience: new TabsExperience(this, 2) });
      kit.spot({ target: [px, 2.6, D / 2 - 0.2], from: [px, H - 0.2, D / 2 - 3.6], intensity: 45, angle: 0.5, color: 0xfff0dc, cone: false });
      const shown = lp.slice(0, 8);
      const perRow = shown.length <= 4 ? Math.max(1, shown.length) : Math.ceil(shown.length / 2);
      const rows = shown.length <= 4 ? 1 : 2;
      const slotW = 8.4 / perRow;
      const boxW = Math.min(1.7, slotW - 0.3);
      const boxH = rows === 1 ? 1.6 : 1.2;
      const pics = new THREE.Group();
      kit.root.add(pics);
      shown.forEach(({ e, p }, k) => {
        const row = Math.floor(k / perRow);
        const col = k % perRow;
        const ar = (p.w ?? 4) / (p.h ?? 3);
        const pw = Math.min(boxW, boxH * ar);
        const fr = photoFrame('energy', p, { width: pw, bright, frameColor: 0x7a5a3a });
        if (!fr) return;
        // 남쪽 벽을 보면 동쪽(+x)이 왼쪽 — 왼쪽에서 오른쪽으로 카드 번호가 늘게 놓는다
        const x = 2.6 + (perRow - col - 0.5) * slotW;
        const y = rows === 1 ? 2.4 : row ? 1.5 : 3.4;
        fr.position.set(x, y, D / 2 - 0.08);
        fr.rotation.y = Math.PI;
        pics.add(fr);
        const tag = textPlane(BOARDS.photoTag(e.no, e.tag), 0.15, { size: 44, weight: 800, color: bright ? '#2a1d04' : '#ffe9a8', pad: 6 });
        tag.position.set(x, y + boxH / 2 + 0.17, D / 2 - 0.07);
        tag.rotation.y = Math.PI;
        const tw = (tag.geometry as THREE.PlaneGeometry).parameters.width;
        if (tw > slotW - 0.1) tag.scale.setScalar((slotW - 0.1) / tw);
        pics.add(tag);
      });
      // 액자 테·속 종이는 사진마다 같으니 재질을 나누어 쓰고 한데 합친다(그리기 호출 줄이기). 꼬리표·출처 글은 그림 한 장으로, 사진은 그대로
      const rims = new THREE.Group();
      kit.root.add(rims);
      pics.updateMatrixWorld(true);
      // 비율이 표에 없는 사진은 읽은 뒤 출처 글 자리가 바뀌므로 그런 사진이 있으면 합치지 않는다
      if (shown.every(({ p }) => p.w && p.h)) mergeLobbyTexts(kit, pics.children.map((o) => (o.name.startsWith('photo:') ? o.children[3] : o) as THREE.Mesh));
      const shared: THREE.Material[] = [];
      for (const fr of pics.children.filter((o) => o.name.startsWith('photo:'))) {
        (fr.children.slice(0, 2) as THREE.Mesh[]).forEach((m, k) => {
          if (shared[k]) (m.material as THREE.Material).dispose();
          m.material = shared[k] ??= m.material as THREE.Material;
          rims.attach(m);
        });
      }
      mergeStatic(rims);
    }

    // ── 입구: 「에너지란」 판(왼쪽) · 조작법 판(오른쪽) — 가운데 가까이, 옆 벽을 가리지 않게 ──
    const entranceBoard = (x: number, z: number, rot: number, makeFace: () => THREE.Object3D, bw: number, legY: number): void => {
      const k = new THREE.Group();
      k.add(makeFace());
      for (const sx of [-bw / 2 + 0.2, bw / 2 - 0.2]) addBox(k, ironM, 0.06, legY, 0.06, sx, legY / 2, -0.03);
      k.position.set(x, 0, z);
      k.rotation.y = rot;
      kit.root.add(k);
      kit.collider.addBox(x, z, bw / 2 + 0.05, 0.15, rot);
    };
    {
      const bw = 2.6;
      const bh = (bw * FRAME_H) / FRAME_W;
      entranceBoard(
        -3.6,
        6.2,
        0.5,
        () => {
          const g = new THREE.Group();
          const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), boardMat(frameTexture(bright), bright, 0.9));
          face.position.set(0, 0.7 + bh / 2, 0.03);
          face.userData.noAO = true;
          g.add(face);
          const back = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.1, bh + 0.1, 0.04), darkMetal({ color: 0x2a2620, rough: 0.35 }));
          back.position.set(0, 0.7 + bh / 2, 0);
          g.add(back);
          mergeStatic(g);
          return g;
        },
        bw,
        0.7
      );
    }
    entranceBoard(
      3.6,
      6.2,
      -0.5,
      () => {
        const board = panelMesh({ title: TEXT.controls.title, body: TEXT.controls.lines.join('\n'), kicker: TEXT.controls.kicker, color: ENERGY_LOBBY_COLOR, width: 2.1, ratio: 0.82 });
        board.position.y = 1.65;
        return board;
      },
      2.1,
      0.85
    );

    // ── 안내 로봇 ──
    const robot = guideRobot(ENERGY_LOBBY_COLOR, 0xfff2c8);
    this.minis.push(robot);
    robot.object.rotation.y = Math.PI * 0.9;
    kit.talk({ id: 'guide', title: TEXT.robot.name, pos: [1.4, 7.4], object: robot.object, collide: 0.45, reach: 2.0, experience: new GuideExperience(this, robot.object), bubbleY: 1.7 });

    // ── 조명: 가운데 ──
    kit.spot({ target: [0, 0.5, 6], from: [0.5, H - 0.2, 9], intensity: 140, angle: 0.8, cone: false });
    kit.spot({ target: [0, 0.5, -3], from: [0, H - 0.2, 0], intensity: 120, angle: 0.85, cone: false });

    kit.root.add(cards);
    mergeStatic(cards);
    mergeStatic(statics);
    mergeKitPanels(kit.root, 'lobby:panels');
    mergeLobbyDoors(kit, room.doors, [facade]);
    this.updaters.push(ceilingHider(kit, H));
    kit.spawn(0, D / 2 - 1.6, Math.PI);
    this.update(0, 0);
    if (import.meta.env.DEV) (window as unknown as { __energyBand?: () => unknown }).__energyBand = () => this.bandReport();
  }

  /** 바닥의 점 from → 문 앞 f 까지 지날 점들 */
  private route(from: THREE.Vector3, f: { x: number; z: number }): THREE.Vector3[] {
    const y = 0.08;
    const pts = [new THREE.Vector3(from.x, y, from.z)];
    pts.push(new THREE.Vector3((from.x + f.x) / 2, y, Math.max(from.z, f.z) - (Math.abs(from.z - f.z) > 2 ? Math.abs(from.z - f.z) * 0.3 : 0)));
    pts.push(new THREE.Vector3(f.x, y, f.z));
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
    const r = this.rig;
    if (r?.wheel) {
      const h = Math.min(dt, 0.1);
      const ease = (cur: number, want: number, tau: number): number => cur + (want - cur) * (1 - Math.exp(-h / tau));
      this.eWind = ease(this.eWind, this.windOn ? 1 : 0, 0.8);
      this.eSteam = ease(this.eSteam, this.steamOn ? 1 : 0, 0.8);
      this.flow = ease(this.flow, this.valveOpen ? 1 : 0, 0.7);
      // 축 빠르기 = 물(물줄기 굵기에 따라) + 이어진 곁가지 — 모두 같은 축에 힘을 보탠다
      const want = -(W_WATER_LOW + (W_WATER_HIGH - W_WATER_LOW) * this.flow + W_WIND * this.eWind + W_STEAM * this.eSteam);
      this.ws = ease(this.ws, want, 1.2);
      this.phiS += this.ws * h;
      this.phiWheel += ((this.ws * SA_R) / P1_R) * h;
      this.phiWind += ((this.ws * SC_R) / WP_R) * this.eWind * h;
      this.phiFly += ((this.ws * SB_R) / FW_R) * this.eSteam * h;
      this.theta2 = Math.PI - Math.PI / N2 - (this.phiS * N1) / N2;
      r.wheel.rotation.z = this.phiWheel;
      r.shaft.rotation.z = this.phiS;
      r.gen.rotation.z = this.theta2;
      r.wind.rotation.z = this.phiWind;
      r.fly.rotation.z = this.phiFly;
      r.looseB.rotation.z = (this.phiFly * FW_R) / SB_R;
      r.looseC.rotation.z = (this.phiWind * WP_R) / SC_R;
      // 크랭크 핀 → 연결봉 → 크로스헤드
      const pinX = FW_X + Math.cos(this.phiFly) * CRANK_R;
      const pinY = FW_Y + Math.sin(this.phiFly) * CRANK_R;
      const dy = pinY - FW_Y;
      const chX = pinX - Math.sqrt(ROD_L * ROD_L - dy * dy);
      r.cross.position.x = chX;
      r.rod.position.x = chX;
      r.rod.rotation.z = Math.atan2(dy, pinX - chX);
      // 벨트 무늬(겉 빠르기)
      for (const b of r.belts) {
        const map = b.mat.map!;
        map.offset.x -= (b.speed() * h) / 0.6;
      }
      // 물: 물길·물받이 무늬 · 굵은 물줄기 · 물 빛 점 · 물길 문
      r.water.offset.x -= h * (0.5 + 1.2 * this.flow);
      const fm = r.fullMat.map!;
      fm.offset.x -= h * (1.6 + 2.2 * this.flow);
      r.fullMat.opacity = 0.85 * this.flow;
      r.fullMat.visible = this.flow > 0.01;
      r.waterDots.speed = 1.0 + 2.0 * this.flow;
      r.waterDots.update(h);
      r.gate.position.y = FLUME_Y + 0.2 + 0.32 * this.flow;
      // 바람 · 증기
      for (const d of r.windDots) {
        (d.material as THREE.ShaderMaterial).uniforms.uOpacity!.value = this.eWind;
        d.visible = this.eWind > 0.01;
        d.update(h);
      }
      const cx0 = FW_X - CRANK_R - ROD_L - 1.25 + 0.3;
      r.puffs.forEach((s, k) => {
        const ph = (t * 0.6 + k / 3) % 1;
        s.position.set(cx0 + ph * 0.25, FW_Y + 0.5 + ph * 1.1, ZB + 0.26);
        s.scale.setScalar(0.3 + ph * 0.7);
        s.material.opacity = this.eSteam * 0.55 * (1 - ph);
        s.visible = this.eSteam > 0.01;
      });
      // 전기 빛 점 · 전구(전선 앞쪽부터 차례로)
      const b = Math.min(1, Math.abs(this.ws) / W_MAX);
      r.elecDots.speed = 0.6 + 4.2 * b;
      r.elecDots.update(h);
      this.bulbB = this.bulbB.map((v, k) => ease(v, b, 0.35 + k * 0.12));
      r.bulbMats.forEach((m, k) => {
        const v = this.bulbB[k]!;
        m.emissiveIntensity = 0.3 + 4.2 * v * v;
        r.bulbGlow[k]!.material.opacity = Math.min(0.95, 0.12 + 0.9 * v);
        r.bulbGlow[k]!.scale.setScalar(0.8 + 1.4 * v);
      });
      r.bulbLight.intensity = 25 * b * b;
    }
    if (this.guide) {
      this.guide.dots.update(dt);
      if (t > this.guide.until) this.clearGuide();
    }
  }

  dispose(): void {
    this.clearGuide();
    this.minis = [];
    this.updaters = [];
    this.rig = null;
    this.kit = null;
    if (import.meta.env.DEV) delete (window as unknown as { __energyBand?: () => unknown }).__energyBand;
  }
}

export function createEnergyLobby(): Hall {
  return new EnergyLobby();
}
