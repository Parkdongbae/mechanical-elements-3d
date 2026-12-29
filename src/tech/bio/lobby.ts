/// <reference types="vite/client" />
// 생명기술 박물관 로비(docs/tech-text/bio/lobby.md, 판정 docs/tech-text/bio/_rulings.md).
// 다른 기술 박물관 로비와 같은 틀(네모 홀, 남쪽 = 입구)에 「밝은 실험실」 꼴(연초록 바닥, 위 벽의 들판 → 세포 → 이중 나선 그림)을 입혔다.
//  - 방 가운데: **이중 나선 기둥**(판정 14). 두 가닥이 2바퀴 꼬여 0.6 m 에서 6.5 m 까지 오르고(나선 반지름 1.15 m, 한 바퀴 오름 2.94 m),
//    두 가닥을 잇는 가로대 20개(10개마다 한 바퀴 — 0.29 m 간격, 36°씩 돌아감)가 사건 20개다. 맨 아래 가로대가 1번(옛날), 맨 위가 20번(요즘).
//    기둥(가닥·가로대·마디 공·위아래 돌림판)은 한 메시(꼭짓점 색)로 천천히 돈다. 아래 팔각 받침과 천장의 팔각 통은 돌지 않는다(「아래가 옛날」「위가 요즘」 글).
//  - 기둥 둘레: **낮은 띠 선반**(반지름 3.3 m, 폭 0.44 m)이 한 바퀴를 감아 돌며 1.3 m 에서 2.02 m 로 오른다. 남쪽 「여기부터」 판 다음 자리에서 1번이 시작해
//    위에서 보아 시계 반대 방향(남 → 동 → 북 → 서)으로 20번까지. 칸마다 바깥 면에 꼬리표(0.86 m), 선반 위에 소품.
//    선반은 두 칸마다 선반 아래로 숨는 가는 흰 기둥이 받친다(밖으로 삐져나오는 막대 없음). 고른 카드의 가로대에 불이 들어오고, 꼬리표에서 그 가로대까지 빛 점이 오른다.
//  - 입구: 서쪽 벽 남쪽에 「생명기술이란」 판(벽에 붙임 — 방 안에 서 있지 않아 다른 벽을 가리지 않는다), 남쪽 벽 출구 옆 조작법 판, 바닥 띠 「생명 기술의 네 갈래」, 안내 로봇.
//  - 문: 서쪽 벽 1관(남쪽)·2관(북쪽), 동쪽 벽 3관(북쪽)·4관(남쪽). 요약 판은 닫힌 문은 문짝 위에(열리면 문 위 벽에) — 다른 문 것과 섞이지 않게 문마다 자기 문에 붙인다.
//    소품 받침은 같은 벽의 다른 문에서 먼 쪽에 둔다. 열리지 않은 관은 닫힌 문 + 「준비 중」(눌러도 안내 글만).
//  - 동쪽 벽 남쪽: 「그때 → 지금」 견줌 벽 세 칸(판정 15). 북쪽 벽: 사람 판(이름과 한 일, 초상 없음). 남쪽 벽 서편: 사진 출처 판(사진이 있을 때).
// 사진 표(src/tech/bio/photos.ts)는 다른 작업자가 만든다 — 파일이 없거나 비어 있으면 사진 자리를 건너뛰고, 파일이 생기면 저절로 읽는다(import.meta.glob).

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
import { mergeLobbyDoors } from '../shared/lobbyMerge';
import { buildLobbyTabs, type LobbyTabsUI } from '../shared/lobbyTabs';
import { guideRobot } from '../shared/robot';
import { noteEl } from '../shared/note';
import { licenseOk, type PhotoInfo } from '../shared/photo';
import { BIO_HALLS, BIO_KOREA, BIO_LOBBY_COLOR, BIO_STATIONS, bioHallInfo, isBioHallOpen } from './registry';
import { BOARDS, CHAIN, COMPARE, EVENTS, PEOPLE, TABS_TEXT, TEXT, type CompareCell, type MiniKey } from './lobbyData';
import * as Mi from './minis';
import { BASE_COLORS, Pal } from './minis';

// ───────── 사진 표(있으면) ─────────

const photoMods = import.meta.glob<Record<string, unknown>>('./photos.ts', { eager: true });
const isPhoto = (v: unknown): v is PhotoInfo => !!v && typeof v === 'object' && typeof (v as PhotoInfo).id === 'string' && typeof (v as PhotoInfo).file === 'string';
/** photos.ts 가 내보낸 사진 배열(이름과 상관없이 첫 배열). 없으면 빈 배열 */
function bioPhotos(): PhotoInfo[] {
  for (const m of Object.values(photoMods))
    for (const v of Object.values(m ?? {})) if (Array.isArray(v) && v.length && v.every(isPhoto)) return (v as PhotoInfo[]).filter((p) => licenseOk(p.license));
  return [];
}

// ───────── 방 치수 ─────────
const W = 24;
const D = 28;
const H = 7.6;
/** 문 */
const DOOR_W = 2.6;
const DOOR_H = 3.6;

// ───────── 이중 나선 기둥 치수 ─────────
/** 기둥 가운데(x, z) */
const PX = 0;
const PZ = -2.0;
/** 나선 반지름(가닥 가운데까지) · 가닥 굵기 · 오르는 높이(아래 끝 ~ 위 끝) · 꼬임 수 */
const HR = 1.15;
const STRAND_R = 0.12;
const Y0 = 0.62;
const Y1 = 6.5;
const TURNS = 2;
/** 가로대(사건) 수 = 사건 수, 가로대 굵기, 마디 공 반지름 */
const RUNGS = 20;
const RUNG_R = 0.055;
const KNOB_R = 0.15;
/** 도는 빠르기(rad/s) */
const OMEGA = 0.1;
/** 아래 팔각 받침 높이·반지름, 위 팔각 통 아래 끝 */
const PLINTH_H = 0.5;
const PLINTH_R = 1.7;
const COLLAR_Y = 6.78;
/** 가로대 k 의 높이와 각도 */
const rungY = (k: number): number => Y0 + ((k + 0.5) * (Y1 - Y0)) / RUNGS;
const rungA = (k: number): number => ((rungY(k) - Y0) / (Y1 - Y0)) * TURNS * Math.PI * 2;

// ───────── 띠 선반 치수 ─────────
/** 선반 가운데 반지름 · 폭 · 두께 */
const RING_R = 3.3;
const BAND_W = 0.44;
const BAND_T = 0.06;
/** 칸 간격(한 바퀴를 22 칸 — 사건 20 + 「여기부터」 판 자리 2) */
const SLOT_D = (Math.PI * 2) / 22;
/** 칸 k 의 각도(남쪽 = 0, 위에서 보아 시계 반대 방향으로 늘어남 — 남 → 동 → 북 → 서) */
const slotA = (k: number): number => (k + 1.5) * SLOT_D;
/** 선반 윗면 높이: 1번 칸 1.3 m → 20번 칸 2.02 m */
const SH0 = 1.3;
const SH1 = 2.02;
const shelfY = (a: number): number => SH0 + ((a - slotA(0)) / (slotA(RUNGS - 1) - slotA(0))) * (SH1 - SH0);
/** 꼬리표(아틀라스 칸 640 × 300) */
const TAG_W = 0.86;
const TAG_H = (TAG_W * 300) / 640;
const TAG_R = RING_R + BAND_W / 2 + 0.035;
/** 소품 최대 너비·높이·깊이 */
const PROP_W = 0.4;
const PROP_H = 0.3;
const PROP_D = 0.34;
/** 걷는 눈높이 · 꼬리표 앞 거리 */
const EYE_Y = 1.6;
const EYE_D = 1.6;
/** 카드 말풍선 반지름 · 기둥 둘레 막이 반지름 */
const CARD_R = 4.3;
const BLOCK_R = 3.75;
/** 「여기부터」 판(남쪽, 선반이 끊긴 자리) */
const PLAQUE_W = 1.6;
const PLAQUE_H = 1.0;

/** 기둥 가운데에서 각도 a(남쪽 = 0), 반지름 r 인 바닥 자리 */
const around = (a: number, r: number): [number, number] => [PX + r * Math.sin(a), PZ + r * Math.cos(a)];

const hallColor = (id: string | null | undefined): number => BIO_HALLS.find((h) => h.id === id)?.color ?? BIO_LOBBY_COLOR;
const hallName = (id: string): string => BIO_HALLS.find((h) => h.id === id)?.name ?? '';

/** 문 i(0~3)의 벽·자리: 1관 서쪽 벽 남쪽, 2관 서쪽 벽 북쪽, 3관 동쪽 벽 북쪽, 4관 동쪽 벽 남쪽 */
function doorWall(i: number): { wall: Wall; offset: number; x: number; z: number; rotY: number; inward: [number, number] } {
  const west = i < 2;
  const rotY = west ? Math.PI / 2 : -Math.PI / 2;
  const z = i === 0 || i === 3 ? 2.5 : -5.5;
  return { wall: west ? 'w' : 'e', offset: z, x: west ? -W / 2 : W / 2, z, rotY, inward: [Math.sin(rotY), Math.cos(rotY)] };
}

const MINI: Record<MiniKey, (c: number, P: Pal) => Mini> = {
  farm: Mi.miniFarm,
  onggi: Mi.miniOnggi,
  book: Mi.miniBook,
  scope: Mi.miniScope,
  handscope: Mi.miniHandScope,
  cow: Mi.miniCow,
  flask: Mi.miniFlask,
  pea: Mi.miniPea,
  dish: Mi.miniDish,
  vialbox: Mi.miniVialBox,
  xray: Mi.miniXray,
  blood: Mi.miniBloodType,
  molecule: Mi.miniMolecule,
  cabbage: Mi.miniCabbage,
  helix: Mi.miniHelix,
  ct: Mi.miniCT,
  plasmid: Mi.miniPlasmid,
  sheep: Mi.miniSheep,
  genome: Mi.miniGenome,
  scissors: Mi.miniScissors
};
const DOOR_MINI: Record<string, (c: number, P: Pal) => Mini> = { grow: Mi.miniPea, germ: Mi.miniScope, body: Mi.miniSteth, gene: Mi.miniScissors };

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
/** 머리글 강조색(밝은 화면은 짙은 풀색, 어두운 화면은 연두) */
const accent = (bright: boolean): string => (bright ? '#2f6a22' : '#a8e08a');

/** 판 그림을 비추는 재질(밝은 전시장도 글이 옅어지지 않게 조금 스스로 빛남) */
function boardMat(t: THREE.Texture, bright: boolean, k = 1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: (bright ? 0.1 : 0.75) * k, roughness: 0.65 });
}
/** 판 테두리(종이 바탕 + 초록 테) */
function boardFrame(g: CanvasRenderingContext2D, w: number, h: number, bright: boolean, color = BIO_LOBBY_COLOR): void {
  g.fillStyle = bright ? '#fbfcf7' : '#141a13';
  g.fillRect(0, 0, w, h); // 모서리까지 채운다(투명한 모서리는 검게 보인다)
  g.lineWidth = 8;
  g.strokeStyle = hex(color);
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

// ───────── 아틀라스(꼬리표 20) ─────────

const CELL_W = 640;
const CELL_H = 300;
const ATLAS_COLS = 5;
const ATLAS_ROWS = 4;

interface Atlas {
  mat: THREE.MeshStandardMaterial;
  uv(k: number): [number, number, number, number];
}

function buildAtlas(bright: boolean): Atlas {
  const AW = CELL_W * ATLAS_COLS;
  const AH = CELL_H * ATLAS_ROWS;
  const [c, g] = canvas(AW, AH);
  const ink = bright ? '#10150e' : '#f6faf2';
  const paper = bright ? '#fcfdf8' : '#1a2018';
  const cell = (k: number): [number, number] => [(k % ATLAS_COLS) * CELL_W, Math.floor(k / ATLAS_COLS) * CELL_H];
  g.fillStyle = paper;
  g.fillRect(0, 0, AW, AH);
  g.textBaseline = 'top';
  EVENTS.forEach((e, k) => {
    const [x, y] = cell(k);
    const col = e.korea ? BIO_KOREA : hallColor(e.hall);
    g.fillStyle = paper;
    roundRect(g, x + 6, y + 6, CELL_W - 12, CELL_H - 12, 26);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = hex(col);
    roundRect(g, x + 9, y + 9, CELL_W - 18, CELL_H - 18, 23);
    g.stroke();
    // 머리 띠: 번호 동그라미 + 연도(흰 글) + 다음 칸 화살표(오른쪽)
    const band = new THREE.Color(col).multiplyScalar(bright ? 0.78 : 0.7);
    g.fillStyle = `#${band.getHexString()}`;
    roundRect(g, x + 9, y + 9, CELL_W - 18, 96, 23);
    g.fill();
    g.fillRect(x + 9, y + 64, CELL_W - 18, 41);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(x + 64, y + 57, 36, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = `#${band.getHexString()}`;
    g.textAlign = 'center';
    g.font = `900 42px ${FONT}`;
    g.fillText(String(e.no), x + 64, y + 35);
    g.textAlign = 'left';
    let right = x + CELL_W - 26;
    if (k < EVENTS.length - 1) {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(right, y + 57);
      g.lineTo(right - 36, y + 35);
      g.lineTo(right - 28, y + 57);
      g.lineTo(right - 36, y + 79);
      g.closePath();
      g.fill();
      right -= 52;
    }
    if (e.korea) {
      g.font = `900 30px ${FONT}`;
      const tw = g.measureText(TABS_TEXT.koreaTag).width + 30;
      g.fillStyle = '#ffffff';
      roundRect(g, right - tw, y + 33, tw, 48, 24);
      g.fill();
      g.fillStyle = hex(BIO_KOREA);
      g.fillText(TABS_TEXT.koreaTag, right - tw + 15, y + 42);
      right -= tw + 12;
    }
    const yt = e.yearTag ?? e.year;
    const ys = fitFont(g, yt, 900, 52, right - (x + 116), 26);
    g.fillStyle = '#ffffff';
    g.fillText(yt,x + 116, y + 31 + (52 - ys) / 2);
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
    const top = y + 112 + (CELL_H - 112 - 16 - lines.length * lh) / 2;
    g.textAlign = 'center';
    lines.slice(0, 2).forEach((l, j) => g.fillText(l, x + CELL_W / 2, top + j * lh));
    g.textAlign = 'left';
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

// ───────── 문 요약 판 아틀라스(네 칸 1100 × 800) ─────────

const DCELL_W = 1100;
const DCELL_H = 800;
function doorAtlas(bright: boolean): Atlas {
  const AW = DCELL_W * 2;
  const AH = DCELL_H * 2;
  const [c, g] = canvas(AW, AH);
  const cell = (k: number): [number, number] => [(k % 2) * DCELL_W, Math.floor(k / 2) * DCELL_H];
  g.fillStyle = bright ? '#fbfcf7' : '#141a13';
  g.fillRect(0, 0, AW, AH);
  g.textBaseline = 'top';
  BIO_HALLS.forEach((h, i) => {
    const [x, y] = cell(i);
    const open = isBioHallOpen(h.id);
    const info = bioHallInfo(h.id);
    const ink = bright ? '#10150e' : '#f6faf2';
    const sub = bright ? '#2a3326' : '#dfe8d8';
    g.fillStyle = bright ? '#fbfcf7' : '#141a13';
    roundRect(g, x + 6, y + 6, DCELL_W - 12, DCELL_H - 12, 34);
    g.fill();
    g.lineWidth = 14;
    g.strokeStyle = hex(h.color);
    roundRect(g, x + 12, y + 12, DCELL_W - 24, DCELL_H - 24, 30);
    g.stroke();
    // 머리 띠(관 색) — 번호 · 이름 · 준비 중
    const band = new THREE.Color(h.color).multiplyScalar(bright ? 0.8 : 0.72);
    g.fillStyle = `#${band.getHexString()}`;
    roundRect(g, x + 12, y + 12, DCELL_W - 24, 190, 30);
    g.fill();
    g.fillRect(x + 12, y + 150, DCELL_W - 24, 52);
    g.fillStyle = '#ffffff';
    g.font = `900 46px ${FONT}`;
    g.fillText(`${i + 1}관`, x + 56, y + 40);
    if (!open) {
      g.font = `900 44px ${FONT}`;
      const tw = g.measureText(TEXT.soonTag).width + 44;
      g.fillStyle = '#ffe39a';
      roundRect(g, x + DCELL_W - 56 - tw, y + 32, tw, 66, 33);
      g.fill();
      g.fillStyle = '#3a2a00';
      g.fillText(TEXT.soonTag, x + DCELL_W - 56 - tw + 22, y + 43);
    }
    const ns = fitFont(g, h.name, 900, 78, DCELL_W - 112, 50);
    g.fillStyle = '#ffffff';
    g.fillText(h.name, x + 56, y + 110 + (78 - ns) / 2);
    let yy = y + 226;
    g.font = `800 48px ${FONT}`;
    g.fillStyle = ink;
    yy = para(g, h.blurb, x + 56, yy, DCELL_W - 112, 60, 2) + 12;
    g.font = `900 42px ${FONT}`;
    g.fillStyle = accent(bright);
    g.fillText(TEXT.doors.whatLabel, x + 56, yy);
    g.font = `800 42px ${FONT}`;
    g.fillStyle = sub;
    yy = para(g, info.what, x + 56, yy + 52, DCELL_W - 112, 54, 4) + 14;
    g.font = `900 42px ${FONT}`;
    g.fillStyle = accent(bright);
    const sl = `★ ${TEXT.doors.starLabel}`;
    g.fillText(sl, x + 56, yy);
    const sw = g.measureText(sl).width;
    g.fillStyle = ink;
    fitFont(g, info.star, 900, 42, DCELL_W - 112 - sw - 24, 28);
    g.fillText(info.star, x + 56 + sw + 24, yy);
    g.font = `800 34px ${FONT}`;
    g.fillStyle = sub;
    g.textAlign = 'right';
    g.fillText(TEXT.doors.stationsLabel(info.stations), x + DCELL_W - 56, y + DCELL_H - 64);
    g.textAlign = 'left';
  });
  const t = tex(c);
  const mat = boardMat(t, bright, bright ? 0.3 : 0.95);
  return {
    mat,
    uv(k) {
      const [x, y] = cell(k);
      return [x / AW, 1 - (y + DCELL_H) / AH, (x + DCELL_W) / AW, 1 - y / AH];
    }
  };
}

// ───────── 판 그림: 입구 판·「여기부터」 판·바닥 띠·견줌 벽·사람 판·위 벽 그림 ─────────

/** 「생명기술이란」 판 1600 × 1180 */
const FRAME_W = 1600;
const FRAME_H = 1180;
function frameTexture(bright: boolean): THREE.CanvasTexture {
  const F = TEXT.frame;
  const [c, g] = canvas(FRAME_W, FRAME_H);
  const ink = bright ? '#10150e' : '#f6faf2';
  const sub = bright ? '#2a3326' : '#dfe8d8';
  boardFrame(g, FRAME_W, FRAME_H, bright);
  g.textBaseline = 'top';
  g.font = `800 34px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(F.kicker, 70, 50);
  g.font = `900 92px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.title, 70, 94);
  g.font = `700 41px ${FONT}`;
  let y = 222;
  for (const line of F.lines) y = para(g, line, 70, y, FRAME_W - 140, 56) + 16;
  // 쓰이는 분야(세 칸)
  y += 4;
  g.font = `900 48px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.fieldsTitle, 70, y);
  const tw = g.measureText(F.fieldsTitle).width;
  g.font = `700 34px ${FONT}`;
  g.fillStyle = sub;
  g.fillText(F.fieldsNote, 70 + tw + 30, y + 10);
  y += 72;
  const n = F.fields.length;
  const cg = 24;
  const cw = (FRAME_W - 140 - cg * (n - 1)) / n;
  const fc = [0x4a7fcc, 0xc08a2e, 0x2a9a86];
  F.fields.forEach((w, k) => {
    const x = 70 + k * (cw + cg);
    g.fillStyle = hex(fc[k % 3]!);
    roundRect(g, x, y, cw, 100, 22);
    g.fill();
    g.textAlign = 'center';
    fitFont(g, w, 900, 50, cw - 20, 28);
    g.fillStyle = '#ffffff';
    g.fillText(w, x + cw / 2, y + 24);
    g.textAlign = 'left';
  });
  y += 140;
  // 이 박물관의 그림
  g.fillStyle = bright ? 'rgba(47,106,34,0.09)' : 'rgba(168,224,138,0.1)';
  roundRect(g, 70, y, FRAME_W - 140, FRAME_H - 60 - y, 24);
  g.fill();
  g.font = `900 42px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(F.drawTitle, 104, y + 26);
  g.font = `700 42px ${FONT}`;
  g.fillStyle = ink;
  para(g, F.draw, 104, y + 88, FRAME_W - 208, 56, 3);
  return tex(c);
}

/** 「여기부터」 판(기둥 남쪽) 1600 × 1000 */
const PLQ_W = 1600;
const PLQ_H = 1000;
function plaqueTexture(bright: boolean): THREE.CanvasTexture {
  const T = TEXT.timeline;
  const [c, g] = canvas(PLQ_W, PLQ_H);
  const ink = bright ? '#10150e' : '#ffffff';
  boardFrame(g, PLQ_W, PLQ_H, bright);
  g.textBaseline = 'top';
  g.font = `800 40px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(`연표 · ${EVENTS.length}가지 사건`, 70, 50);
  g.font = `900 120px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(T.wall, 70, 98);
  // 아래 → 위 화살표 + 다짐 글
  g.fillStyle = hex(BIO_LOBBY_COLOR);
  g.fillRect(70, 258, 12, 120);
  g.beginPath();
  g.moveTo(76, 236);
  g.lineTo(52, 272);
  g.lineTo(100, 272);
  g.closePath();
  g.fill();
  g.font = `900 72px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(T.motto, 124, 270);
  g.font = `700 48px ${FONT}`;
  g.fillStyle = bright ? '#2a3326' : '#e2ebdb';
  let y = para(g, T.sub, 70, 398, PLQ_W - 140, 62, 3);
  // 보기(우리나라 · 관 넷)
  y += 24;
  const item = (x: number, yy: number, color: number, label: string): void => {
    g.fillStyle = hex(color);
    roundRect(g, x, yy, 62, 44, 12);
    g.fill();
    g.fillStyle = ink;
    fitFont(g, label, 800, 44, 640, 22);
    g.fillText(label, x + 80, yy);
  };
  item(70, y, BIO_KOREA, T.legendKorea);
  BIO_HALLS.forEach((h, k) => item(70 + (k % 2) * 740, y + 70 * (1 + Math.floor(k / 2)), h.color, h.name));
  g.font = `800 42px ${FONT}`;
  g.fillStyle = accent(bright);
  para(g, T.note, 70, PLQ_H - 130, PLQ_W - 140, 52, 2);
  return tex(c);
}

/** 바닥 띠 「생명 기술의 네 갈래」 3000 × 440 */
const PATH_W = 3000;
const PATH_H = 440;
function pathTexture(bright: boolean): THREE.CanvasTexture {
  const P = TEXT.path;
  const [c, g] = canvas(PATH_W, PATH_H);
  g.fillStyle = bright ? '#fbfcf7' : '#141a13';
  g.fillRect(0, 0, PATH_W, PATH_H);
  g.lineWidth = 10;
  g.strokeStyle = hex(BIO_LOBBY_COLOR);
  g.strokeRect(5, 5, PATH_W - 10, PATH_H - 10);
  g.textBaseline = 'top';
  g.font = `900 48px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(P.title, 60, 28);
  const n = P.cells.length;
  const gap = 80;
  const cw = (PATH_W - 120 - gap * (n - 1)) / n;
  P.cells.forEach((cl, k) => {
    const x = 60 + k * (cw + gap);
    const y = 104;
    const col = hallColor(cl.hall);
    g.fillStyle = bright ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.06)';
    roundRect(g, x, y, cw, 300, 26);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = hex(col);
    roundRect(g, x, y, cw, 300, 26);
    g.stroke();
    g.fillStyle = hex(col);
    g.beginPath();
    g.arc(x + 58, y + 58, 36, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.font = `900 44px ${FONT}`;
    g.fillText(String(k + 1), x + 58, y + 35);
    g.textAlign = 'left';
    g.fillStyle = bright ? '#10150e' : '#ffffff';
    fitFont(g, cl.name, 900, 46, cw - 130, 28);
    g.fillText(cl.name, x + 110, y + 33);
    g.font = `700 32px ${FONT}`;
    g.fillStyle = bright ? '#2a3326' : '#e2ebdb';
    para(g, cl.line, x + 30, y + 114, cw - 60, 42, 3);
    g.font = `800 31px ${FONT}`;
    g.fillStyle = bright ? new THREE.Color(col).multiplyScalar(0.7).getStyle() : hex(col);
    g.fillText(`→ ${hallName(cl.hall)}`, x + 30, y + 248);
    if (k < n - 1) {
      const ax = x + cw + gap / 2;
      g.fillStyle = bright ? '#10150e' : '#ffffff';
      g.beginPath();
      g.moveTo(ax + 24, y + 150);
      g.lineTo(ax - 16, y + 124);
      g.lineTo(ax - 16, y + 176);
      g.closePath();
      g.fill();
    }
  });
  return tex(c);
}

// ───────── 견줌 벽 그림(그때 · 지금) — 벽 그림과 체험 창이 함께 쓴다 ─────────

type PicKind = CompareCell['thenPic'] | CompareCell['nowPic'];
/** (x, y, w, h) 칸 안에 단순한 그림(글자 없음) */
function drawPic(g: CanvasRenderingContext2D, kind: PicKind, x: number, y: number, w: number, h: number, bright: boolean, color: number): void {
  g.save();
  g.fillStyle = bright ? '#eef3e8' : '#1f271d';
  roundRect(g, x, y, w, h, 20);
  g.fill();
  g.beginPath();
  roundRect(g, x, y, w, h, 20);
  g.clip();
  const cx = x + w / 2;
  const by = y + h * 0.86;
  const s = Math.min(w, h) / 300;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // 바닥 선
  g.fillStyle = bright ? '#d7e2cb' : '#2a3427';
  g.fillRect(x, by, w, y + h - by);
  if (kind === 'onggi') {
    // 옹기 둘 + 배추 잎
    for (const [dx, k] of [
      [-60, 1],
      [70, 0.75]
    ] as const) {
      const ox = cx + dx * s;
      const hh = 150 * s * k;
      const ww = 70 * s * k;
      g.fillStyle = '#5a3a26';
      g.beginPath();
      g.moveTo(ox - ww * 0.55, by);
      g.bezierCurveTo(ox - ww * 1.35, by - hh * 0.45, ox - ww * 0.9, by - hh * 0.95, ox - ww * 0.5, by - hh);
      g.lineTo(ox + ww * 0.5, by - hh);
      g.bezierCurveTo(ox + ww * 0.9, by - hh * 0.95, ox + ww * 1.35, by - hh * 0.45, ox + ww * 0.55, by);
      g.closePath();
      g.fill();
      g.fillStyle = '#3e2818';
      g.beginPath();
      g.ellipse(ox, by - hh - 6 * s, ww * 0.62, 12 * s * k, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(255,240,210,0.35)';
      g.lineWidth = 4 * s;
      g.beginPath();
      g.moveTo(ox - ww * 0.8, by - hh * 0.55);
      g.quadraticCurveTo(ox, by - hh * 0.62, ox + ww * 0.8, by - hh * 0.55);
      g.stroke();
    }
    g.fillStyle = '#7cb95a';
    g.beginPath();
    g.ellipse(cx + 135 * s, by - 26 * s, 22 * s, 30 * s, 0.4, 0, Math.PI * 2);
    g.fill();
  } else if (kind === 'tank') {
    // 둥근 지붕의 쇠 탱크 + 관 + 둥근 창 속의 둥근 작은 생물(크게)
    const tw = 150 * s;
    const th = 170 * s;
    const tx = cx - tw / 2 - 20 * s;
    g.fillStyle = '#b9c4cc';
    roundRect(g, tx, by - th, tw, th, 18 * s);
    g.fill();
    g.beginPath();
    g.ellipse(tx + tw / 2, by - th, tw / 2, 30 * s, 0, Math.PI, 0);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(tx + 16 * s, by - th + 10 * s, 14 * s, th - 30 * s);
    g.fillStyle = bright ? '#ffffff' : '#e8f0f4';
    g.beginPath();
    g.ellipse(tx + tw / 2, by - th * 0.55, 42 * s, 42 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = hex(color);
    for (const [ddx, ddy] of [
      [-14, -10],
      [12, 8],
      [10, -18],
      [-12, 16]
    ] as const) {
      g.beginPath();
      g.ellipse(tx + tw / 2 + ddx * s, by - th * 0.55 + ddy * s, 10 * s, 6 * s, 0.5, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = '#8a969e';
    g.lineWidth = 12 * s;
    g.beginPath();
    g.moveTo(tx + tw, by - th * 0.3);
    g.lineTo(tx + tw + 60 * s, by - th * 0.3);
    g.lineTo(tx + tw + 60 * s, by - 10 * s);
    g.stroke();
    g.fillStyle = '#9aa6ae';
    roundRect(g, tx + tw + 40 * s, by - 34 * s, 70 * s, 34 * s, 8 * s);
    g.fill();
  } else if (kind === 'tube') {
    // 말아 쥔 종이 대롱 + 소리 물결 + 하트 꼴(심장 소리)
    g.fillStyle = bright ? '#dcc48c' : '#d9cfb8';
    g.beginPath();
    g.moveTo(cx - 120 * s, by - 110 * s);
    g.lineTo(cx + 20 * s, by - 132 * s);
    g.lineTo(cx + 20 * s, by - 88 * s);
    g.lineTo(cx - 120 * s, by - 96 * s);
    g.closePath();
    g.fill();
    g.strokeStyle = '#b8a888';
    g.lineWidth = 3 * s;
    for (let k = 1; k < 4; k++) {
      g.beginPath();
      g.moveTo(cx - 120 * s + k * 35 * s, by - 110 * s - k * 5 * s);
      g.lineTo(cx - 120 * s + k * 35 * s, by - 96 * s + k * 2 * s);
      g.stroke();
    }
    g.strokeStyle = hex(color);
    g.lineWidth = 6 * s;
    for (let k = 1; k <= 3; k++) {
      g.beginPath();
      g.arc(cx + 40 * s, by - 110 * s, k * 22 * s, -0.6, 0.6);
      g.stroke();
    }
    const hx = cx + 130 * s;
    const hy = by - 110 * s;
    g.fillStyle = '#e0604a';
    g.beginPath();
    g.moveTo(hx, hy + 26 * s);
    g.bezierCurveTo(hx - 44 * s, hy - 6 * s, hx - 22 * s, hy - 40 * s, hx, hy - 16 * s);
    g.bezierCurveTo(hx + 22 * s, hy - 40 * s, hx + 44 * s, hy - 6 * s, hx, hy + 26 * s);
    g.fill();
  } else if (kind === 'scan') {
    // 둥근 고리 촬영 틀 + 옆 화면의 손뼈 도식
    const rx = cx - 70 * s;
    const ry = by - 92 * s;
    g.strokeStyle = bright ? '#ffffff' : '#e8eef2';
    g.lineWidth = 34 * s;
    g.beginPath();
    g.arc(rx, ry, 62 * s, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = hex(color);
    g.lineWidth = 6 * s;
    g.beginPath();
    g.arc(rx, ry, 62 * s, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#cdd6dc';
    g.fillRect(rx - 20 * s, ry + 80 * s, 40 * s, by - ry - 80 * s);
    g.fillStyle = hex(color);
    g.fillRect(rx - 110 * s, ry - 4 * s, 220 * s, 10 * s);
    const sx = cx + 70 * s;
    const sy = by - 190 * s;
    g.fillStyle = '#1f2c44';
    roundRect(g, sx, sy, 110 * s, 140 * s, 10 * s);
    g.fill();
    g.strokeStyle = '#eef4ff';
    g.lineWidth = 6 * s;
    const hx = sx + 55 * s;
    const hy = sy + 118 * s;
    for (const [ddx, len] of [
      [-30, 52],
      [-15, 70],
      [0, 76],
      [15, 70],
      [30, 56]
    ] as const) {
      g.beginPath();
      g.moveTo(hx + ddx * 0.4 * s, hy);
      g.lineTo(hx + ddx * s, hy - len * s);
      g.stroke();
    }
    g.fillStyle = '#9aa6ae';
    g.fillRect(sx + 45 * s, sy + 140 * s, 20 * s, by - sy - 140 * s);
  } else if (kind === 'seeds') {
    // 이삭 + 씨앗 그릇 + 고른 씨앗 하나(빛 테)
    g.strokeStyle = '#c9a24a';
    g.lineWidth = 6 * s;
    for (let k = 0; k < 3; k++) {
      const sx = cx - 120 * s + k * 26 * s;
      g.beginPath();
      g.moveTo(sx, by);
      g.quadraticCurveTo(sx + 10 * s, by - 100 * s, sx + 30 * s, by - 170 * s);
      g.stroke();
      g.fillStyle = '#d8b25a';
      for (let q = 0; q < 5; q++) {
        g.beginPath();
        g.ellipse(sx + 22 * s + q * 2 * s, by - 130 * s - q * 10 * s, 6 * s, 11 * s, 0.4, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.fillStyle = '#b47c46';
    g.beginPath();
    g.ellipse(cx + 40 * s, by - 30 * s, 90 * s, 34 * s, 0, 0, Math.PI);
    g.fill();
    g.fillStyle = '#d8b25a';
    for (let k = 0; k < 14; k++) {
      g.beginPath();
      g.ellipse(cx + 40 * s + ((k % 7) - 3) * 22 * s, by - 34 * s - Math.floor(k / 7) * 12 * s, 9 * s, 6 * s, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#e8cf4a';
    g.beginPath();
    g.ellipse(cx + 110 * s, by - 130 * s, 14 * s, 10 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = hex(color);
    g.lineWidth = 5 * s;
    g.beginPath();
    g.arc(cx + 110 * s, by - 130 * s, 28 * s, 0, Math.PI * 2);
    g.stroke();
  } else {
    // 디엔에이 사다리 + 한 자리를 자르는 가위
    const lx = cx - 140 * s;
    const ly = by - 120 * s;
    g.lineWidth = 10 * s;
    g.strokeStyle = bright ? '#ffffff' : '#e8eef2';
    for (const dy of [-30, 30]) {
      g.beginPath();
      g.moveTo(lx, ly + dy * s);
      g.lineTo(lx + 120 * s, ly + dy * s);
      g.moveTo(lx + 160 * s, ly + dy * s);
      g.lineTo(lx + 280 * s, ly + dy * s);
      g.stroke();
    }
    for (let k = 0; k < 10; k++) {
      const xx = lx + 12 * s + k * 28 * s + (k >= 5 ? 22 * s : 0);
      g.strokeStyle = hex(BASE_COLORS[k % 4]!);
      g.lineWidth = 8 * s;
      g.beginPath();
      g.moveTo(xx, ly - 26 * s);
      g.lineTo(xx, ly + 26 * s);
      g.stroke();
    }
    const kx = lx + 140 * s;
    const ky = ly - 70 * s;
    g.lineWidth = 9 * s;
    for (const sgn of [-1, 1]) {
      g.strokeStyle = '#9aa6ae';
      g.beginPath();
      g.moveTo(kx, ky + 60 * s);
      g.lineTo(kx + sgn * 40 * s, ky - 30 * s);
      g.stroke();
      g.strokeStyle = hex(color);
      g.beginPath();
      g.arc(kx + sgn * 48 * s, ky - 50 * s, 20 * s, 0, Math.PI * 2);
      g.stroke();
    }
  }
  g.restore();
  g.strokeStyle = bright ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.12)';
  g.lineWidth = 3;
  roundRect(g, x, y, w, h, 20);
  g.stroke();
}

/** 그때 → 지금 벽(2700 × 1250): 세 칸, 칸마다 그때 그림 → 지금 그림과 글 */
const CMP_W = 2700;
const CMP_H = 1250;
function compareTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(CMP_W, CMP_H);
  const ink = bright ? '#10150e' : '#f6faf2';
  boardFrame(g, CMP_W, CMP_H, bright);
  g.textBaseline = 'top';
  g.fillStyle = hex(BIO_LOBBY_COLOR);
  g.fillRect(70, 58, 14, 84);
  g.font = `900 84px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(COMPARE.title, 104, 54);
  fitFont(g, COMPARE.head, 700, 38, CMP_W - 200, 26);
  g.fillText(COMPARE.head, 104, 164);
  const top = 236;
  const n = COMPARE.cells.length;
  const gap = 40;
  const cw = (CMP_W - 140 - (n - 1) * gap) / n;
  COMPARE.cells.forEach((cell, i) => {
    const x = 70 + i * (cw + gap);
    const hc = hallColor(cell.to.hall);
    g.fillStyle = bright ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.05)';
    roundRect(g, x, top, cw, CMP_H - top - 46, 24);
    g.fill();
    g.fillStyle = hex(hc);
    g.fillRect(x, top + 24, 10, 60);
    g.font = `900 44px ${FONT}`;
    g.fillStyle = ink;
    let yy = top + 26;
    for (const l of wrapText(g, `${i + 1}  ${cell.title}`, cw - 56).slice(0, 2)) {
      g.fillText(l, x + 30, yy);
      yy += 54;
    }
    yy = Math.max(yy + 8, top + 140);
    // 그림 둘(그때 → 지금)
    const pw = (cw - 60 - 50) / 2;
    const ph = pw * 0.78;
    drawPic(g, cell.thenPic, x + 30, yy, pw, ph, bright, hallColor(cell.from.hall));
    drawPic(g, cell.nowPic, x + 30 + pw + 50, yy, pw, ph, bright, hc);
    g.fillStyle = ink;
    g.beginPath();
    g.moveTo(x + 30 + pw + 42, yy + ph / 2);
    g.lineTo(x + 30 + pw + 10, yy + ph / 2 - 20);
    g.lineTo(x + 30 + pw + 10, yy + ph / 2 + 20);
    g.closePath();
    g.fill();
    yy += ph + 20;
    const say = (label: string, text: string): void => {
      g.font = `900 46px ${FONT}`;
      g.fillStyle = accent(bright);
      g.fillText(label, x + 30, yy);
      g.font = `800 45px ${FONT}`;
      g.fillStyle = ink;
      yy = para(g, text, x + 138, yy, cw - 160, 57, 4) + 16;
    };
    say(COMPARE.thenLabel, cell.then);
    say(COMPARE.nowLabel, cell.now);
    if (cell.foot) {
      g.font = `800 38px ${FONT}`;
      const footLines = wrapText(g, cell.foot, cw - 72).slice(0, 4);
      const footH = footLines.length * 48 + 20;
      const fy = CMP_H - 46 - 18 - footH;
      g.fillStyle = bright ? 'rgba(47,106,34,0.1)' : 'rgba(168,224,138,0.12)';
      roundRect(g, x + 20, fy, cw - 40, footH, 16);
      g.fill();
      g.fillStyle = accent(bright);
      footLines.forEach((l, j) => g.fillText(l, x + 36, fy + 12 + j * 48));
    }
  });
  return tex(c);
}

/** 사람 판(3600 × 1800): 머리 + 「이어서 만든 기술들」 + 네 줄 칸(이름·때·한 일) — 초상 없음 */
const PPL_W = 3600;
const PPL_H = 1800;
function peopleTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(PPL_W, PPL_H);
  const ink = bright ? '#10150e' : '#f6faf2';
  boardFrame(g, PPL_W, PPL_H, bright);
  g.textBaseline = 'top';
  g.font = `800 38px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(BOARDS.people.kicker, 70, 46);
  g.font = `900 84px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(BOARDS.people.title, 70, 92);
  const tw = g.measureText(BOARDS.people.title).width;
  g.fillStyle = bright ? 'rgba(47,106,34,0.09)' : 'rgba(168,224,138,0.1)';
  roundRect(g, 70 + tw + 60, 60, PPL_W - 140 - tw - 60, 140, 20);
  g.fill();
  g.font = `900 38px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(CHAIN.title, 70 + tw + 90, 74);
  g.font = `700 32px ${FONT}`;
  para(g, CHAIN.text, 70 + tw + 90, 124, PPL_W - 140 - tw - 120, 40, 2);
  const cols = 4;
  const rows = Math.ceil(PEOPLE.length / cols);
  const colW = (PPL_W - 140 - 50 * (cols - 1)) / cols;
  const rowH = (PPL_H - 250 - 50) / rows;
  PEOPLE.forEach((v, i) => {
    const col = Math.floor(i / rows);
    const row = i % rows;
    const x = 70 + col * (colW + 50);
    const y = 250 + row * rowH;
    g.fillStyle = hex(hallColor(v.hall));
    g.fillRect(x, y + 6, 9, rowH - 26);
    const yw = v.year ? 170 : 0;
    fitFont(g, v.name, 900, 42, colW - 30 - yw, 26);
    g.fillStyle = ink;
    g.fillText(v.name, x + 26, y);
    if (v.year) {
      g.font = `800 32px ${FONT}`;
      g.fillStyle = accent(bright);
      g.textAlign = 'right';
      g.fillText(v.year, x + colW, y + 6);
      g.textAlign = 'left';
    }
    g.font = `700 32px ${FONT}`;
    g.fillStyle = ink;
    const lines = wrapText(g, v.did, colW - 30);
    lines.slice(0, 2).forEach((l, k) => g.fillText(k === 1 && lines.length > 2 ? `${l.slice(0, -1)}…` : l, x + 26, y + 54 + k * 40));
  });
  return tex(c);
}

/** 위 벽 그림(들판 → 세포 → 이중 나선) — 글자·사람 없음. 벽에 붙는 비율(55.2 × 1.3 m)대로 그리고 캔버스에는 가로로 줄여 담는다(벽에서 다시 펴진다) */
function muralTexture(bright: boolean): THREE.CanvasTexture {
  const MW = 13568;
  const MH = 320;
  const [c, g] = canvas(6144, MH);
  g.scale(6144 / MW, 1);
  const sky = g.createLinearGradient(0, 0, 0, MH);
  sky.addColorStop(0, bright ? '#d9ecf0' : '#16202a');
  sky.addColorStop(1, bright ? '#f2f6e6' : '#1d2a22');
  g.fillStyle = sky;
  g.fillRect(0, 0, MW, MH);
  let seed = 11;
  const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // 왼쪽: 언덕과 밭 이랑과 이삭
  g.fillStyle = bright ? '#b8d39a' : '#2c4a2c';
  g.beginPath();
  g.moveTo(0, MH);
  for (let x = 0; x <= MW * 0.38; x += 40) g.lineTo(x, 170 + 40 * Math.sin(x / 280) + 16 * Math.sin(x / 90));
  g.lineTo(MW * 0.38, MH);
  g.fill();
  g.strokeStyle = bright ? '#8fb46a' : '#3d6a3a';
  g.lineWidth = 6;
  for (let k = 0; k < 6; k++) {
    g.beginPath();
    g.moveTo(40, 230 + k * 14);
    g.quadraticCurveTo(MW * 0.2, 210 + k * 16, MW * 0.36, 236 + k * 13);
    g.stroke();
  }
  // 벼 이삭: 휘어진 줄기 + 알갱이 두 줄
  for (let x = 80; x < MW * 0.36; x += 70 + rnd() * 90) {
    const y0 = 215 + rnd() * 50;
    const hh = 95 + rnd() * 40;
    g.strokeStyle = bright ? '#8a9a3a' : '#6a7a34';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x, y0);
    g.quadraticCurveTo(x + 4, y0 - hh * 0.7, x + 26, y0 - hh);
    g.stroke();
    g.fillStyle = bright ? '#d8b25a' : '#a88a3c';
    for (let q = 0; q < 6; q++) {
      const u = q / 6;
      for (const sd of [-1, 1]) {
        g.beginPath();
        g.ellipse(x + 26 - u * 17 + sd * 7, y0 - hh + u * 48, 5, 10, sd * 0.45 + 0.3, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  // 가운데: 둥근 세포들(핵이 있는 동그라미)
  for (let k = 0; k < 90; k++) {
    const x = MW * 0.38 + rnd() * MW * 0.3;
    const y = 40 + rnd() * 240;
    const r = 20 + rnd() * 36;
    g.fillStyle = bright ? 'rgba(90,168,74,0.18)' : 'rgba(110,200,120,0.16)';
    g.strokeStyle = bright ? 'rgba(60,120,60,0.45)' : 'rgba(140,220,150,0.4)';
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(x, y, r, r * (0.8 + rnd() * 0.3), rnd() * 3, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = bright ? 'rgba(138,90,192,0.35)' : 'rgba(180,140,230,0.35)';
    g.beginPath();
    g.arc(x + r * 0.2, y - r * 0.1, r * 0.28, 0, Math.PI * 2);
    g.fill();
  }
  // 오른쪽: 누운 이중 나선
  // (한 줄로 크게: 두 가닥 곡선 + 가로대)
  {
    const yc = 148;
    const amp = 92;
    const x0 = MW * 0.7;
    const x1 = MW - 40;
    const w = (Math.PI * 2) / 620;
    for (let k = 0, x = x0 + 20; x < x1; x += 44, k++) {
      const d = amp * Math.sin((x - x0) * w);
      if (Math.abs(d) < 18) continue;
      g.strokeStyle = hex(BASE_COLORS[k % 4]!);
      g.globalAlpha = 0.7;
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(x, yc + d);
      g.lineTo(x, yc - d);
      g.stroke();
      g.globalAlpha = 1;
    }
    for (const [sd, col] of [
      [1, bright ? '#4a7fcc' : '#7aa8e8'],
      [-1, bright ? '#5aa84a' : '#8ad87a']
    ] as const) {
      g.strokeStyle = col;
      g.lineWidth = 15;
      g.beginPath();
      for (let x = x0; x <= x1; x += 12) {
        const y = yc + sd * amp * Math.sin((x - x0) * w);
        if (x === x0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
  }
  g.fillStyle = bright ? '#cfdcc0' : '#1a2219';
  g.fillRect(0, MH - 22, MW, 22);
  return tex(c);
}

/** 기둥 둘레 바닥 무늬(동심원과 작은 세포 동그라미, 글자 없음) */
function floorRingTexture(bright: boolean): THREE.CanvasTexture {
  const S = 1024;
  const [c, g] = canvas(S, S);
  g.clearRect(0, 0, S, S);
  g.strokeStyle = bright ? 'rgba(60,120,50,0.5)' : 'rgba(150,220,130,0.4)';
  g.lineWidth = 8;
  for (const r of [0.47, 0.42, 0.3]) {
    g.beginPath();
    g.arc(S / 2, S / 2, S * r, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = 'rgba(90,168,74,0.11)';
  g.beginPath();
  g.arc(S / 2, S / 2, S * 0.42, 0, Math.PI * 2);
  g.fill();
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    const r = S * 0.36;
    g.beginPath();
    g.arc(S / 2 + r * Math.cos(a), S / 2 + r * Math.sin(a), S * 0.022, 0, Math.PI * 2);
    g.stroke();
  }
  return tex(c);
}

// ───────── 기둥 기하(한 메시 · 꼭짓점 색) ─────────

function colorize(geo: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  const n = g.attributes.position!.count;
  const col = new THREE.Color(color);
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = col.r;
    arr[i * 3 + 1] = col.g;
    arr[i * 3 + 2] = col.b;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.getAttribute('position'));
  out.setAttribute('normal', g.getAttribute('normal'));
  out.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return out;
}
/** 나선 가닥 위 점(off = 0 또는 π) */
const strandPt = (y: number, off: number): THREE.Vector3 => {
  const a = ((y - Y0) / (Y1 - Y0)) * TURNS * Math.PI * 2 + off;
  // z 에 빼기: 오른쪽으로 감기는 나선(실제 디엔에이와 같은 방향 — 앞쪽 가닥이 왼쪽 아래에서 오른쪽 위로)
  return new THREE.Vector3(HR * Math.cos(a), y, -HR * Math.sin(a));
};
/** a → b 막대 지오메트리 */
function rodGeo(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 10): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), seg, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q);
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}
function pillarGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const strandCol = [0xe9efe6, 0x3f9a6a];
  [0, Math.PI].forEach((off, s) => {
    const pts: THREE.Vector3[] = [];
    const N = 160;
    for (let k = 0; k <= N; k++) pts.push(strandPt(Y0 - 0.06 + ((Y1 - Y0 + 0.12) * k) / N, off));
    parts.push(colorize(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 320, STRAND_R, 14), strandCol[s]!));
    // 가닥 끝 둥근 마개
    for (const p of [pts[0]!, pts[N]!]) {
      const cap = new THREE.SphereGeometry(STRAND_R, 14, 10);
      cap.translate(p.x, p.y, p.z);
      parts.push(colorize(cap, strandCol[s]!));
    }
  });
  // 가로대(염기 쌍 — 반쪽마다 다른 색) + 가닥 쪽 마디 공
  const pairs: [number, number][] = [
    [0, 1],
    [2, 3],
    [1, 0],
    [3, 2]
  ];
  for (let k = 0; k < RUNGS; k++) {
    const y = rungY(k);
    const a = strandPt(y, 0);
    const b = strandPt(y, Math.PI);
    const mid = new THREE.Vector3(0, y, 0);
    const [ca, cb] = pairs[k % 4]!;
    parts.push(colorize(rodGeo(a, mid, RUNG_R), BASE_COLORS[ca]!));
    parts.push(colorize(rodGeo(mid, b, RUNG_R), BASE_COLORS[cb]!));
    for (const [p, ci] of [
      [a, 0],
      [b, 1]
    ] as const) {
      const knob = new THREE.SphereGeometry(KNOB_R, 14, 10);
      knob.translate(p.x, p.y, p.z);
      parts.push(colorize(knob, strandCol[ci]!));
    }
  }
  // 아래 돌림판 · 위 돌림판(가닥 끝을 받친다)
  const low = new THREE.CylinderGeometry(HR + 0.3, HR + 0.34, 0.08, 48);
  low.translate(0, PLINTH_H + 0.04, 0);
  parts.push(colorize(low, 0xd8e2d0));
  const lowRim = new THREE.TorusGeometry(HR + 0.32, 0.03, 8, 64);
  lowRim.rotateX(Math.PI / 2);
  lowRim.translate(0, PLINTH_H + 0.08, 0);
  parts.push(colorize(lowRim, BIO_LOBBY_COLOR));
  const top = new THREE.CylinderGeometry(HR + 0.3, HR + 0.3, 0.08, 48);
  top.translate(0, COLLAR_Y - 0.06, 0);
  parts.push(colorize(top, 0xd8e2d0));
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((g) => g.dispose());
  return merged;
}

// ───────── 체험: 세 탭 창 ─────────

class TabsExperience implements Experience {
  private group = new THREE.Group();
  private frame: THREE.Mesh | null = null;
  private rung: THREE.Mesh | null = null;
  private rungGlow: THREE.Sprite | null = null;
  private path: FlowDots | null = null;
  private climb: FlowDots | null = null;
  private pulse: THREE.Mesh | null = null;
  private x: ExperienceCtx | null = null;
  private ui: LobbyTabsUI | null = null;
  private idx = 0;
  private tab: number;

  constructor(
    private lobby: BioLobby,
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
        halls: BIO_HALLS.map((h) => ({ id: h.id, name: h.name, short: h.short, color: h.color })),
        stationName: stationName,
        text: TABS_TEXT,
        color: BIO_LOBBY_COLOR
      },
      {
        tab: (t) => this.setTab(t),
        event: (i) => this.select(i),
        inventor: (i) => this.lightHall(PEOPLE[i]?.hall ?? null, true)
      }
    );
    // 고른 꼬리표 둘레 빛 테(네모 고리)
    const s = new THREE.Shape();
    const fw = TAG_W / 2 + 0.06;
    const fh = TAG_H / 2 + 0.06;
    s.moveTo(-fw, -fh);
    s.lineTo(fw, -fh);
    s.lineTo(fw, fh);
    s.lineTo(-fw, fh);
    s.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-fw + 0.035, -fh + 0.035);
    hole.lineTo(-fw + 0.035, fh - 0.035);
    hole.lineTo(fw - 0.035, fh - 0.035);
    hole.lineTo(fw - 0.035, -fh + 0.035);
    hole.closePath();
    s.holes.push(hole);
    this.frame = new THREE.Mesh(new THREE.ShapeGeometry(s), emissive(0xffffff, 3));
    this.group.add(this.frame);
    x.kit.root.add(this.group);
    // 불 켜진 가로대(기둥과 함께 돈다)
    const rg = new THREE.CylinderGeometry(RUNG_R * 1.9, RUNG_R * 1.9, HR * 2 + KNOB_R * 1.6, 12);
    rg.rotateZ(Math.PI / 2);
    this.rung = new THREE.Mesh(rg, emissive(0xffffff, 3.2));
    this.rungGlow = glowSprite(0xfff2c0, 1.4, 0.85);
    this.lobby.pillar?.add(this.rung, this.rungGlow);
    x.setOrbitLimits(1.4, 16);
    this.ui.showTab(this.tab);
    this.showMarks(this.tab === 0);
    if (this.tab === 0) this.select(this.idx, true);
    else this.overview(1.0);
  }

  private showMarks(on: boolean): void {
    if (this.frame) this.frame.visible = on;
    if (this.rung) this.rung.visible = on;
    if (this.rungGlow) this.rungGlow.visible = on;
    if (this.climb) this.climb.visible = on;
  }

  private overview(dur: number): void {
    this.clearPath();
    const narrow = (this.x?.layer.clientWidth ?? 1000) < 760;
    if (this.startTab === 1 && this.tab === 1) {
      // 사람 판(북쪽 벽)에서 열었으면 그 판을 본다
      this.x?.focus({ pos: [0, 3.0, -D / 2 + (narrow ? 11.5 : 8.6)], target: [0, 3.0, -D / 2] }, dur);
      return;
    }
    this.x?.focus({ pos: [0, narrow ? 4.2 : 3.6, PZ + (narrow ? 15 : 11.5)], target: [PX, 3.1, PZ] }, dur);
  }

  private setTab(t: number): void {
    if (!this.ui || t === this.tab) return;
    this.tab = t;
    sfx('blip', 0.5);
    this.ui.showTab(t);
    this.showMarks(t === 0);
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
    const e = EVENTS[i]!;
    const a = slotA(i);
    const tag = this.lobby.tagCenter(i);
    const ry = rungY(i);
    const narrow = x.layer.clientWidth < 760;
    // 꼬리표 앞에서 그 가로대가 함께 보이게: 가로대가 높을수록 뒤로 물러나 올려다본다
    const back = (narrow ? 3.6 : 2.5) + Math.max(0, ry - 2.2) * 0.42;
    const [cx, cz] = around(a, TAG_R + back);
    const ty = tag.y + (ry - tag.y) * (ry > 2.4 ? 0.42 : 0.15);
    x.focus({ pos: [cx, Math.max(1.55, tag.y + 0.35), cz], target: [tag.x * 0.82 + PX * 0.18, ty, tag.z * 0.82 + PZ * 0.18] }, first ? 1.1 : 0.8);
    const col = e.korea ? BIO_KOREA : hallColor(e.hall);
    if (this.frame) {
      this.frame.position.copy(tag);
      this.frame.quaternion.copy(this.lobby.tagQuat(i));
      this.frame.translateZ(0.02);
      (this.frame.material as THREE.MeshStandardMaterial).emissive.set(col);
    }
    if (this.rung) {
      this.rung.position.set(0, ry, 0);
      this.rung.rotation.set(0, rungA(i), 0);
      (this.rung.material as THREE.MeshStandardMaterial).emissive.set(col);
    }
    this.rungGlow?.position.set(0, ry, 0);
    // 꼬리표 위 → 그 가로대(기둥 가운데)까지 빛 점
    this.clearClimb();
    const from = tag.clone().add(new THREE.Vector3(0, TAG_H / 2 + 0.08, 0));
    const [mx, mz] = around(a, RING_R * 0.55);
    const curve = new THREE.CatmullRomCurve3([from, new THREE.Vector3(mx, (from.y + ry) / 2 + 0.3, mz), new THREE.Vector3(PX, ry, PZ)], false, 'centripetal');
    this.climb = new FlowDots(curve, { count: 40, color: col, size: 0.12, speed: 1.6 });
    this.group.add(this.climb);
    const [fx, fz] = around(a, CARD_R);
    this.lightHall(e.hall, false, new THREE.Vector3(fx, 0.08, fz));
  }

  /** 관 문까지 빛 점 길(from 이 없으면 기둥 남쪽 앞). look: 카메라를 그 문 쪽으로 */
  private lightHall(id: string | null, look: boolean, from?: THREE.Vector3): void {
    this.clearPath();
    const f = id ? this.lobby.fronts.get(id) : undefined;
    const x = this.x;
    if (!f || !x) return;
    const [sx, sz] = around(0, CARD_R + 0.6);
    const start = from ?? new THREE.Vector3(sx, 0.08, sz);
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
  private clearClimb(): void {
    if (!this.climb) return;
    this.climb.removeFromParent();
    this.climb.geometry.dispose();
    (this.climb.material as THREE.Material).dispose();
    this.climb = null;
  }

  update(dt: number, t: number): void {
    this.path?.update(dt);
    this.climb?.update(dt);
    if (this.rungGlow) this.rungGlow.material.opacity = 0.55 + 0.3 * Math.sin(t * 4);
    if (this.pulse) (this.pulse.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.4 * Math.sin(t * 5);
  }

  exit(): void {
    this.clearPath();
    this.clearClimb();
    for (const o of [this.rung, this.rungGlow]) {
      if (!o) continue;
      o.removeFromParent();
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
    this.rung = null;
    this.rungGlow = null;
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | undefined;
      if (mat && !Array.isArray(mat)) mat.dispose();
    });
    this.group.removeFromParent();
    this.group = new THREE.Group();
    this.frame = null;
    this.ui = null;
    this.x = null;
  }
}

/** 사진 출처 표의 「어느 전시대」: 관 전시대 이름 또는 로비 연표 카드 */
function stationName(id: string): string {
  for (const list of Object.values(BIO_STATIONS)) {
    const s = list.find((x) => x.id === id);
    if (s) return s.title;
  }
  const m = /(\d+)$/.exec(id);
  const e = m ? EVENTS.find((x) => x.no === Number(m[1])) : undefined;
  return e && /^(lobby|T|card)/.test(id) ? `로비 연표 ${e.no} · ${e.tag}` : id;
}
const stationTitle = (hall: keyof typeof BIO_STATIONS, id: string): string => BIO_STATIONS[hall].find((s) => s.id === id)?.title ?? '';

// ───────── 체험: 견줌 벽 ─────────

class CompareExperience implements Experience {
  enter(x: ExperienceCtx): void {
    x.panel.title(COMPARE.title, TEXT.museum);
    x.panel.text(COMPARE.head);
    const bright = !!x.kit.bright;
    const list = document.createElement('ol');
    list.className = 'tt-cmp';
    (COMPARE.cells as CompareCell[]).forEach((c, k) => {
      const li = document.createElement('li');
      const b = document.createElement('strong');
      b.className = 'bio-cmp-head';
      b.style.cssText = 'display:block;font-weight:900;max-width:100%;';
      b.textContent = `${k + 1}. ${c.title}`;
      li.appendChild(b);
      // 그때 · 지금 그림 나란히
      const pic = document.createElement('div');
      pic.className = 'bio-cmp-pics';
      pic.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0;max-width:100%;';
      for (const [kind, color, lab] of [
        [c.thenPic, hallColor(c.from.hall), COMPARE.thenLabel],
        [c.nowPic, hallColor(c.to.hall), COMPARE.nowLabel]
      ] as const) {
        const fig = document.createElement('figure');
        fig.style.cssText = 'margin:0;min-width:0;';
        const cv = document.createElement('canvas');
        cv.width = 360;
        cv.height = 280;
        cv.style.cssText = 'width:100%;height:auto;display:block;border-radius:10px;';
        drawPic(cv.getContext('2d')!, kind, 0, 0, 360, 280, bright, color);
        const cap = document.createElement('figcaption');
        cap.textContent = lab;
        cap.style.cssText = 'text-align:center;font-weight:800;margin-top:4px;';
        fig.append(cv, cap);
        pic.appendChild(fig);
      }
      li.appendChild(pic);
      for (const [lab, txt] of [
        [COMPARE.thenLabel, c.then],
        [COMPARE.nowLabel, c.now]
      ] as const) {
        const p = document.createElement('p');
        const s = document.createElement('strong');
        s.textContent = `${lab}: `;
        p.append(s, txt);
        li.appendChild(p);
      }
      const hp = document.createElement('p');
      const hs = document.createElement('strong');
      hs.textContent = `${TABS_TEXT.hallLabel}: `;
      const ft = stationTitle(c.from.hall, c.from.station);
      const tt = stationTitle(c.to.hall, c.to.station);
      hp.append(hs, `${hallName(c.from.hall)}${ft ? ` · ${ft}` : ''} → ${hallName(c.to.hall)}${tt ? ` · ${tt}` : ''}`);
      li.appendChild(hp);
      if (c.foot) li.appendChild(noteEl(c.foot));
      list.appendChild(li);
    });
    x.panel.body.append(list);
    x.panel.text(COMPARE.side, 'mk-exp-small');
    const narrow = x.layer.clientWidth < 760;
    x.focus({ pos: [W / 2 - (narrow ? 8.5 : 6.8), 2.6, CMP_Z], target: [W / 2, 2.6, CMP_Z] }, 1.0);
    x.setOrbitLimits(3, 12);
  }
  update(): void {}
  exit(): void {}
}

// ───────── 체험: 안내 로봇 ─────────

class GuideExperience implements Experience {
  constructor(
    private lobby: BioLobby,
    private robot: THREE.Object3D
  ) {}
  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.robot.name, TEXT.museum);
    x.panel.text([TEXT.robot.hello, TEXT.robot.timeline, TEXT.robot.compare, TEXT.robot.doors]);
    x.panel.text([TEXT.doors.first, TEXT.robot.pick], 'mk-exp-small');
    const list = document.createElement('div');
    list.className = 'mk-exp-halls';
    BIO_HALLS.forEach((h, i) => {
      const open = isBioHallOpen(h.id);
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

/** 견줌 벽 가운데 z(동쪽 벽) · 입구 판 가운데 z(서쪽 벽) */
const CMP_Z = 9.3;
const FRAME_Z = 9.4;

// ───────── 로비 ─────────

export class BioLobby implements Hall {
  readonly id = 'lobby' as const;
  readonly name = TEXT.name;
  readonly color = BIO_LOBBY_COLOR;
  doors: Door[] = [];
  /** 관 id → 문 앞(열린 문·닫힌 문 모두)과 방 안쪽 방향 */
  readonly fronts = new Map<string, { x: number; z: number; ix: number; iz: number }>();
  /** 사진 표(있으면) */
  readonly photos: PhotoInfo[] = bioPhotos();
  /** 도는 기둥(가로대 불빛을 자식으로 붙인다) */
  pillar: THREE.Group | null = null;
  private minis: Mini[] = [];
  private kit: HallKit | null = null;
  private guide: { dots: FlowDots; until: number } | null = null;
  private updaters: ((dt: number, t: number) => void)[] = [];
  private pending: number | null = null;
  private tags: { pos: THREE.Vector3; quat: THREE.Quaternion }[] = [];
  private propTop = 0;
  private t = 0;

  /** 꼬리표 말풍선이 고른 카드(탭 창이 열릴 때 한 번 읽는다) */
  takePending(): number | null {
    const p = this.pending;
    this.pending = null;
    return p;
  }
  /** 꼬리표 k 의 가운데(세계 좌표)와 방향 */
  tagCenter(k: number): THREE.Vector3 {
    return this.tags[k]!.pos.clone();
  }
  tagQuat(k: number): THREE.Quaternion {
    return this.tags[k]!.quat.clone();
  }

  /** 검증 스크립트용(개발 서버, window.__bioLobby): 꼬리표 아래·위 끝, 소품 위 끝, 가로대 높이, 기둥 각도 */
  report(): { tagLow: number; tagHigh: number; propHigh: number; rungs: number[]; angle: number } {
    const ys = this.tags.map((t) => t.pos.y);
    return {
      tagLow: Math.min(...ys) - TAG_H / 2,
      tagHigh: Math.max(...ys) + TAG_H / 2,
      propHigh: this.propTop,
      rungs: Array.from({ length: RUNGS }, (_, k) => +rungY(k).toFixed(3)),
      angle: this.pillar?.rotation.y ?? 0
    };
  }

  build(kit: HallKit): void {
    this.kit = kit;
    const bright = kit.bright;
    const doors: DoorSpec[] = [];
    BIO_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      if (isBioHallOpen(h.id)) doors.push({ to: h.id, label: h.short, kicker: `${i + 1}관`, color: h.color, wall: dw.wall, offset: dw.offset, width: DOOR_W, height: DOOR_H });
    });
    doors.push({ to: 'home', label: TEXT.exitLabel, kicker: TEXT.exitKicker, color: 0xe4f0d8, wall: 's', offset: 0, width: 2.4, height: 3.4, verb: TEXT.exitVerb });
    const room = kit.room({
      shape: 'rect',
      width: W,
      depth: D,
      height: H,
      color: BIO_LOBBY_COLOR,
      color2: 0xf2f6ec,
      floorColor: 0x2e3a2e,
      wallColor: 0x263026,
      brightFloor: 0xc2d2b4,
      brightWall: 0xf1f4ec,
      doors,
      reflect: 0.22,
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
    const stoneM = P.get('bStone', () => new THREE.MeshStandardMaterial({ color: bright ? 0xd6ddcd : 0x5d6658, roughness: 0.85 }));
    const plinthM = P.get('bPlinth', () => new THREE.MeshStandardMaterial({ color: bright ? 0xeef2e8 : 0x323b31, roughness: 0.5 }));
    const bandM = P.get('bBand', () => new THREE.MeshStandardMaterial({ color: bright ? 0xf4f6ef : 0x3a4438, roughness: 0.45 }));
    const bandEdgeM = P.get('bBandEdge', () => new THREE.MeshStandardMaterial({ color: BIO_LOBBY_COLOR, roughness: 0.4, emissive: BIO_LOBBY_COLOR, emissiveIntensity: bright ? 0.15 : 0.55 }));
    // 판·꼬리표 뒤와 테: 밝은 전시장에서는 옅은 풀색(고리 건너편 꼬리표 뒷면이 검은 네모로 보이지 않게)
    const backM = P.get('tagBack', () => (bright ? new THREE.MeshStandardMaterial({ color: 0xa9bd98, roughness: 0.6 }) : darkMetal({ color: 0x232a22, rough: 0.35 })));
    const leafM = P.get('lLeaf', () => new THREE.MeshStandardMaterial({ color: bright ? 0x6f9a52 : 0x3d5c34, roughness: 0.8, flatShading: true }));
    const addBox = (g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, shadow = true): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = shadow;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };

    // ── 벽: 연초록 징두리(바닥 ~ 0.9 m)와 위 띠 — 출구 자리와 문 자리는 비운다 ──
    {
      const wh = 0.9;
      const t = 0.05;
      const seg = (x0: number, z0: number, x1: number, z1: number): void => {
        const len = Math.hypot(x1 - x0, z1 - z0);
        if (len < 0.05) return;
        const rot = Math.atan2(-(z1 - z0), x1 - x0);
        const g = new THREE.Group();
        addBox(g, stoneM, len, wh, t, 0, wh / 2, 0, false);
        addBox(g, bandEdgeM, len, 0.05, t + 0.03, 0, wh + 0.025, 0, false);
        g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
        g.rotation.y = rot;
        statics.add(g);
      };
      const e = 0.03;
      const half = DOOR_W / 2 + 0.3;
      for (const x of [-W / 2 + e, W / 2 - e]) {
        seg(x, -D / 2, x, -5.5 - half);
        seg(x, -5.5 + half, x, 2.5 - half);
        seg(x, 2.5 + half, x, D / 2);
      }
      seg(-W / 2, -D / 2 + e, W / 2, -D / 2 + e);
      seg(-W / 2, D / 2 - e, -1.5, D / 2 - e);
      seg(1.5, D / 2 - e, W / 2, D / 2 - e);
    }

    // ── 위 벽 그림: 들판(서쪽) → 세포 → 이중 나선(동쪽) ──
    {
      const mm = new THREE.MeshStandardMaterial({ map: muralTexture(bright), roughness: 0.9, emissive: 0xffffff, emissiveIntensity: bright ? 0.05 : 0.25 });
      mm.emissiveMap = mm.map;
      const mh = 1.3;
      const my = 6.75;
      const west = uvPlane(mm, [0, 0, 0.5, 1], D - 0.4, mh);
      west.position.set(-W / 2 + 0.04, my, 0);
      west.rotation.y = Math.PI / 2;
      cards.add(west);
      const east = uvPlane(mm, [0.5, 0, 1, 1], D - 0.4, mh);
      east.position.set(W / 2 - 0.04, my, 0);
      east.rotation.y = -Math.PI / 2;
      cards.add(east);
      const south = uvPlane(mm, [0.7, 0, 0.3, 1], W - 0.4, mh);
      south.position.set(0, my, D / 2 - 0.04);
      south.rotation.y = Math.PI;
      cards.add(south);
    }

    // ── 가운데: 이중 나선 기둥(도는 한 메시) · 아래 팔각 받침 · 천장 팔각 통 ──
    {
      const pivot = new THREE.Group();
      pivot.position.set(PX, 0, PZ);
      const pm = new THREE.Mesh(pillarGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.08, emissive: 0xffffff, emissiveIntensity: bright ? 0.0 : 0.06 }));
      pm.castShadow = true;
      pm.receiveShadow = true;
      pm.userData.noAO = true;
      pivot.add(pm);
      kit.root.add(pivot);
      this.pillar = pivot;
      // 팔각 받침(돌지 않음) + 네 면 글 「아래가 옛날이에요」
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(PLINTH_R, PLINTH_R + 0.08, PLINTH_H, 8), plinthM);
      plinth.rotation.y = Math.PI / 8;
      plinth.position.set(PX, PLINTH_H / 2, PZ);
      plinth.castShadow = plinth.receiveShadow = true;
      statics.add(plinth);
      const prim = new THREE.Mesh(new THREE.CylinderGeometry(PLINTH_R + 0.01, PLINTH_R + 0.01, 0.05, 8), bandEdgeM);
      prim.rotation.y = Math.PI / 8;
      prim.position.set(PX, PLINTH_H - 0.02, PZ);
      statics.add(prim);
      // 천장 팔각 통(천장에 붙음 — 매단 막대 없음)
      const ch = H - COLLAR_Y;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(HR + 0.42, HR + 0.42, ch, 8), plinthM);
      collar.rotation.y = Math.PI / 8;
      collar.position.set(PX, COLLAR_Y + ch / 2, PZ);
      statics.add(collar);
      const crim = new THREE.Mesh(new THREE.CylinderGeometry(HR + 0.43, HR + 0.43, 0.05, 8), bandEdgeM);
      crim.rotation.y = Math.PI / 8;
      crim.position.set(PX, COLLAR_Y + 0.03, PZ);
      statics.add(crim);
      const apo = (PLINTH_R + 0.04) * Math.cos(Math.PI / 8);
      const cpo = (HR + 0.42) * Math.cos(Math.PI / 8);
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        const low = textPlane('아래가 옛날이에요', 0.22, { size: 72, weight: 900, color: bright ? '#2f5a22' : '#c8f0b0', pad: 6 });
        const [lx, lz] = around(a, apo + 0.045);
        low.position.set(lx, PLINTH_H * 0.5, lz);
        low.rotation.y = a;
        cards.add(low);
        const up = textPlane('위가 요즘이에요', 0.2, { size: 72, weight: 900, color: bright ? '#2f5a22' : '#c8f0b0', pad: 6 });
        const [ux, uz] = around(a, cpo + 0.012);
        up.position.set(ux, COLLAR_Y + ch / 2, uz);
        up.rotation.y = a;
        cards.add(up);
      }
      kit.collider.addCircle(PX, PZ, BLOCK_R);
      // 기둥 비추는 빛(등갓 없이 빛만)
      for (const [x, z] of [
        [PX + 6, PZ + 6],
        [PX - 6, PZ + 5],
        [PX + 0.5, PZ - 7]
      ] as const)
        kit.spot({ target: [PX, 3.2, PZ], from: [x, H - 0.25, z], intensity: bright ? 90 : 160, angle: 0.5, color: 0xfff6e6, cone: false, shadow: x > 0 && z > PZ });
      const gl = glowSprite(0xc8f0b0, 4.5, bright ? 0.08 : 0.2);
      gl.position.set(PX, 3.6, PZ);
      kit.root.add(gl);
    }

    // ── 기둥 둘레: 띠 선반 · 꼬리표 20 · 소품 20 · 받침 기둥 · 바닥 무늬 ──
    {
      // 선반(오르는 띠) — 칸 0 앞 반 칸부터 칸 19 뒤 반 칸까지
      const a0 = slotA(0) - SLOT_D * 0.5;
      const a1 = slotA(RUNGS - 1) + SLOT_D * 0.5;
      const N = 160;
      const r0 = RING_R - BAND_W / 2;
      const r1 = RING_R + BAND_W / 2;
      const pos: number[] = [];
      const quad = (p: THREE.Vector3[], q: [number, number, number, number]): void => {
        const [a, b, c, d] = q.map((k) => p[k]!) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
      };
      const section = (a: number): THREE.Vector3[] => {
        const y = shelfY(a);
        const s = Math.sin(a);
        const c = Math.cos(a);
        return [
          new THREE.Vector3(PX + r0 * s, y, PZ + r0 * c),
          new THREE.Vector3(PX + r1 * s, y, PZ + r1 * c),
          new THREE.Vector3(PX + r1 * s, y - BAND_T, PZ + r1 * c),
          new THREE.Vector3(PX + r0 * s, y - BAND_T, PZ + r0 * c)
        ];
      };
      for (let k = 0; k < N; k++) {
        const A = section(a0 + ((a1 - a0) * k) / N);
        const B = section(a0 + ((a1 - a0) * (k + 1)) / N);
        const p = [...A, ...B];
        quad(p, [0, 4, 5, 1]); // 윗면
        quad(p, [1, 5, 6, 2]); // 바깥 면
        quad(p, [2, 6, 7, 3]); // 아랫면
        quad(p, [3, 7, 4, 0]); // 안쪽 면
      }
      quad(section(a0), [0, 1, 2, 3]);
      quad(section(a1), [0, 3, 2, 1]);
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      bg.computeVertexNormals();
      const band = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: bright ? 0xf4f6ef : 0x3a4438, roughness: 0.45, side: THREE.DoubleSide }));
      band.castShadow = band.receiveShadow = true;
      statics.add(band);
      // 바깥 가장자리 초록 띠(가는 관)
      const edgePts: THREE.Vector3[] = [];
      for (let k = 0; k <= 80; k++) {
        const a = a0 + ((a1 - a0) * k) / 80;
        edgePts.push(new THREE.Vector3(PX + (r1 + 0.005) * Math.sin(a), shelfY(a) - 0.005, PZ + (r1 + 0.005) * Math.cos(a)));
      }
      statics.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edgePts), 160, 0.018, 6), bandEdgeM));

      EVENTS.forEach((e, k) => {
        const a = slotA(k);
        const sy = shelfY(a);
        // 받침 기둥(선반 아랫면 가운데로 숨는다)
        const [bx, bz] = around(a, RING_R);
        // 두 칸마다 하나(양 끝 칸은 늘) — 기둥 아래쪽과 「아래가 옛날이에요」 글을 가리지 않게 성기게 세운다
        if (k % 2 === 0 || k === EVENTS.length - 1) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, sy - BAND_T, 10), bandM);
          post.position.set(bx, (sy - BAND_T) / 2, bz);
          statics.add(post);
          const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.025, 20), bandEdgeM);
          foot.position.set(bx, 0.0125, bz);
          statics.add(foot);
        }
        // 꼬리표(바깥 면 아래로 걸고, 걷는 눈을 보게 기울임)
        const cy = sy - BAND_T - 0.02 - TAG_H / 2;
        const tilt = -Math.atan2(EYE_Y - cy, EYE_D);
        const [tx, tz] = around(a, TAG_R);
        const holder = new THREE.Group();
        holder.position.set(tx, cy, tz);
        holder.rotation.set(0, a, 0);
        const inner = new THREE.Group();
        inner.rotation.x = tilt;
        holder.add(inner);
        const tag = uvPlane(atlas.mat, atlas.uv(k), TAG_W, TAG_H);
        tag.position.z = 0.012;
        inner.add(tag);
        cards.add(holder);
        holder.updateMatrixWorld(true);
        const wp = new THREE.Vector3();
        const wq = new THREE.Quaternion();
        tag.getWorldPosition(wp);
        tag.getWorldQuaternion(wq);
        this.tags.push({ pos: wp, quat: wq });
        const tb = new THREE.Group();
        tb.position.copy(holder.position);
        tb.rotation.copy(holder.rotation);
        const tbi = new THREE.Group();
        tbi.rotation.x = tilt;
        tb.add(tbi);
        addBox(tbi, backM, TAG_W + 0.03, TAG_H + 0.03, 0.016, 0, 0, 0, false);
        // 꼬리표 윗변을 선반 바깥 면에 붙이는 쇠 띠(꼬리표 뒤로 숨는다)
        addBox(tbi, backM, TAG_W * 0.5, 0.06, 0.03, 0, TAG_H / 2 + 0.01, -0.025, false);
        statics.add(tb);
        // 소품(선반 위, 앞 = 바깥)
        const m = MINI[e.mini](hallColor(e.hall), P);
        const o = m.object;
        o.rotation.y = -Math.PI / 2 + 0.38;
        o.updateMatrixWorld(true);
        const bx3 = new THREE.Box3().setFromObject(o);
        const sc = Math.min(PROP_W / (bx3.max.x - bx3.min.x), PROP_H / (bx3.max.y - bx3.min.y), PROP_D / (bx3.max.z - bx3.min.z));
        o.scale.multiplyScalar(sc);
        o.updateMatrixWorld(true);
        bx3.setFromObject(o);
        o.position.set(-(bx3.max.x + bx3.min.x) / 2, -bx3.min.y + 0.002, -(bx3.max.z + bx3.min.z) / 2);
        const ph = new THREE.Group();
        ph.add(o);
        const [mx, mz] = around(a, RING_R);
        ph.position.set(mx, sy, mz);
        ph.rotation.y = a;
        statics.add(ph);
        this.propTop = Math.max(this.propTop, sy + (bx3.max.y - bx3.min.y));
        this.minis.push(m);
        // 말풍선(꼬리표 앞 바닥)
        const [ix, iz] = around(a, CARD_R);
        kit.addInteractable({
          id: `card:${e.no}`,
          kind: 'station',
          x: ix,
          z: iz,
          reach: 0.75,
          anchor: new THREE.Vector3(tx, sy + 0.5, tz),
          label: `연표 ${e.no} · ${e.year}`,
          action: () => {
            this.pending = k;
            kit.open('timeline');
          }
        });
      });
      // 바닥 무늬(기둥 둘레)
      const fm = new THREE.MeshBasicMaterial({ map: floorRingTexture(bright), transparent: true, depthWrite: false });
      const fg = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 9.2), fm);
      fg.rotation.x = -Math.PI / 2;
      fg.position.set(PX, 0.011, PZ);
      fg.renderOrder = 1;
      fg.userData.noAO = true;
      kit.root.add(fg);
      // 「여기부터」 판(남쪽, 선반이 끊긴 자리) — 연표 탭 창을 연다
      const [qx, qz] = around(0, RING_R + 0.05);
      const [sx, sz] = around(0, CARD_R + 0.2);
      const plq = new THREE.Group();
      const pedH = 0.78;
      const ped = new THREE.Mesh(new THREE.BoxGeometry(PLAQUE_W - 0.1, pedH, 0.34), plinthM);
      ped.position.set(qx - sx, pedH / 2, qz - sz - 0.05);
      ped.castShadow = true;
      plq.add(ped);
      const pedRim = new THREE.Mesh(new THREE.BoxGeometry(PLAQUE_W - 0.08, 0.04, 0.36), bandEdgeM);
      pedRim.position.set(qx - sx, pedH - 0.02, qz - sz - 0.05);
      plq.add(pedRim);
      const face = new THREE.Group();
      const fpl = new THREE.Mesh(new THREE.PlaneGeometry(PLAQUE_W, PLAQUE_H), boardMat(plaqueTexture(bright), bright, 0.9));
      fpl.position.z = 0.025;
      fpl.userData.noAO = true;
      face.add(fpl);
      face.add(new THREE.Mesh(new THREE.BoxGeometry(PLAQUE_W + 0.06, PLAQUE_H + 0.06, 0.04), backM));
      face.position.set(qx - sx, pedH + (PLAQUE_H / 2) * Math.cos(0.2) - 0.02, qz - sz + 0.06);
      face.rotation.x = -0.2;
      plq.add(face);
      kit.station({ id: 'timeline', title: TEXT.timeline.title, pos: [sx, sz], object: plq, pedestal: 'none', size: 1, collide: 0, reach: 1.4, bubbleY: 2.2, spot: false, verb: TEXT.timeline.verb, experience: new TabsExperience(this, 0) });
      kit.spot({ target: [qx, 1.2, qz], from: [qx, H - 0.3, qz + 3.4], intensity: 55, angle: 0.4, color: 0xfff0dc, cone: false });
      // 「여기부터」 바닥 화살표(판 앞에서 1번 칸 쪽으로 — 동쪽을 가리킴)
      const arrowFloor = new THREE.MeshBasicMaterial({ color: BIO_LOBBY_COLOR, transparent: true, opacity: bright ? 0.85 : 0.7, depthWrite: false });
      const sh = new THREE.Shape();
      sh.moveTo(0.5, 0);
      sh.lineTo(0.1, 0.28);
      sh.lineTo(0.1, 0.1);
      sh.lineTo(-0.45, 0.1);
      sh.lineTo(-0.45, -0.1);
      sh.lineTo(0.1, -0.1);
      sh.lineTo(0.1, -0.28);
      sh.closePath();
      const ag = new THREE.ShapeGeometry(sh);
      ag.rotateX(-Math.PI / 2);
      const aa = slotA(0) * 0.6;
      ag.rotateY(aa);
      const arrow = new THREE.Mesh(ag, arrowFloor);
      const [ax, az] = around(aa, CARD_R + 0.25);
      arrow.position.set(ax, 0.014, az);
      arrow.renderOrder = 1;
      kit.root.add(arrow);
      const lab = textPlane(TEXT.timeline.start, 0.26, { size: 64, weight: 900, color: bright ? '#2f5a22' : '#c8f0b0', pad: 6 });
      lab.rotation.x = -Math.PI / 2;
      const [lx, lz] = around(aa * 0.2, CARD_R + 1.0);
      lab.position.set(lx, 0.016, lz);
      kit.root.add(lab);
      // 띠 선반 비추는 빛
      for (let k = 0; k < 4; k++) {
        const a = (k + 0.5) * (Math.PI / 2);
        const [fx, fz] = around(a, RING_R + 4.2);
        const [tx2, tz2] = around(a, RING_R);
        kit.spot({ target: [tx2, 1.5, tz2], from: [fx, H - 0.3, fz], intensity: bright ? 45 : 80, angle: 0.62, color: 0xfff0dc, cone: false });
      }
    }

    // ── 문: 열린 관은 kit 문, 닫힌 관은 닫힌 문 + 「준비 중」. 요약 판은 자기 문에 붙인다 ──
    const facade = new THREE.Group();
    const dAtlas = doorAtlas(bright);
    const leafDoorM = new THREE.MeshStandardMaterial({ color: bright ? 0xb8c4ac : 0x46523f, roughness: 0.55 });
    const pedM = bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, roughness: 0.5 }) : darkMetal({ color: 0x1d231c, rough: 0.3 });
    const SIGN_W = 2.2;
    const SIGN_H = (SIGN_W * DCELL_H) / DCELL_W;
    BIO_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      const open = isBioHallOpen(h.id);
      const [ix, iz] = dw.inward;
      const fw = 0.22;
      const dep = 0.3;
      const g = new THREE.Group();
      if (!open) {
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
        }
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
        // 요약 판: 닫힌 문짝 위(눈높이)
        const sign = uvPlane(dAtlas.mat, dAtlas.uv(i), SIGN_W, SIGN_H);
        sign.position.set(0, 2.0, 0.125);
        g.add(sign);
        const sb = new THREE.Mesh(new THREE.BoxGeometry(SIGN_W + 0.06, SIGN_H + 0.06, 0.03), backM);
        sb.position.set(0, 2.0, 0.105);
        g.add(sb);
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
          anchor: new THREE.Vector3(dw.x + ix * 0.6, DOOR_H * 0.85, dw.z + iz * 0.6),
          label: TEXT.soonBubble,
          action: () => {
            sfx('blip', 0.5);
            kit.toast(TEXT.soonToast(h.name), 'info', 3000);
          }
        });
        kit.minimapMarks.push({ x: fx, z: fz, color: h.color, kind: 'door' });
      } else {
        // 요약 판: 열린 문 위 벽
        const sign = uvPlane(dAtlas.mat, dAtlas.uv(i), SIGN_W, SIGN_H);
        sign.position.set(0, DOOR_H + 0.35 + SIGN_H / 2, 0.06);
        g.add(sign);
        const sb = new THREE.Mesh(new THREE.BoxGeometry(SIGN_W + 0.06, SIGN_H + 0.06, 0.03), backM);
        sb.position.set(0, sign.position.y, 0.035);
        g.add(sb);
      }
      g.position.set(dw.x, 0, dw.z);
      g.rotation.y = dw.rotY;
      facade.add(g);
      // 문 앞 관 색 바닥 깔개
      const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.4, DOOR_W + 0.4), new THREE.MeshBasicMaterial({ color: h.color, transparent: true, opacity: bright ? 0.28 : 0.22, depthWrite: false }));
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(dw.x + ix * 0.85, 0.012, dw.z + iz * 0.85);
      rug.renderOrder = 1;
      facade.add(rug);
      // 문 옆 받침 + 소품: 같은 벽의 다른 문에서 먼 쪽
      const away = dw.z > 0 ? 1 : -1;
      const px = dw.x + ix * 1.25;
      const pz = dw.z + away * 2.4;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 0.85, 40), pedM);
      ped.position.set(px, 0.425, pz);
      ped.castShadow = ped.receiveShadow = true;
      statics.add(ped);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.012, 6, 56), emissive(h.color, bright ? 2.5 : 4));
      rim.rotation.x = Math.PI / 2;
      rim.position.set(px, 0.85, pz);
      facade.add(rim);
      const mm = (DOOR_MINI[h.id] ?? Mi.miniScope)(h.color, P);
      mm.object.rotation.y = dw.rotY - Math.PI / 2 + 0.45;
      mm.object.updateMatrixWorld(true);
      const bx = new THREE.Box3().setFromObject(mm.object);
      const span = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z, (bx.max.y - bx.min.y) * 0.75);
      mm.object.scale.multiplyScalar(0.95 / span);
      mm.object.updateMatrixWorld(true);
      bx.setFromObject(mm.object);
      mm.object.position.set(px - (bx.max.x + bx.min.x) / 2, 0.85 - bx.min.y + 0.002, pz - (bx.max.z + bx.min.z) / 2);
      statics.add(mm.object);
      this.minis.push(mm);
      kit.collider.addCircle(px, pz, 0.64);
      const pool = lightPool(1.2, h.color, 0.3);
      pool.position.set(px, 0.013, pz);
      facade.add(pool);
      kit.spot({ target: [dw.x + ix * 0.3, 2.2, dw.z + iz * 0.3], from: [dw.x + ix * 3.2, H - 0.3, dw.z + iz * 3.2], intensity: 60, angle: 0.6, color: 0xfff0dc, cone: false });
    });
    mergeStatic(facade);
    kit.root.add(facade);

    // ── 동쪽 벽 남쪽: 그때 → 지금 ──
    {
      const cw = 6.0;
      const chh = (cw * CMP_H) / CMP_W;
      const wall = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(cw, chh), boardMat(compareTexture(bright), bright, 0.8));
      face.position.set(0, 0, 0.035);
      face.userData.noAO = true;
      wall.add(face);
      wall.add(new THREE.Mesh(new THREE.BoxGeometry(cw + 0.12, chh + 0.12, 0.05), backM));
      const sx = W / 2 - 2.6;
      wall.position.set(W / 2 - 0.06 - sx, 2.55, 0);
      wall.rotation.y = -Math.PI / 2;
      const holder = new THREE.Group();
      holder.add(wall);
      kit.station({ id: 'compare', title: COMPARE.title, pos: [sx, CMP_Z], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 2.8, bubbleY: 1.7, spot: false, verb: COMPARE.verb, experience: new CompareExperience() });
      for (const dz of [-2, 2]) kit.spot({ target: [W / 2 - 0.2, 2.5, CMP_Z + dz], from: [W / 2 - 4.0, H - 0.2, CMP_Z + dz], intensity: 50, angle: 0.5, color: 0xfff0dc, cone: false });
    }

    // ── 북쪽 벽: 사람과 한 일 ──
    {
      const iw = 10.0;
      const ih = (iw * PPL_H) / PPL_W;
      const board = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(iw, ih), boardMat(peopleTexture(bright), bright, 0.8));
      face.position.z = 0.035;
      face.userData.noAO = true;
      board.add(face);
      board.add(new THREE.Mesh(new THREE.BoxGeometry(iw + 0.1, ih + 0.1, 0.05), backM));
      const sz = -D / 2 + 2.8;
      board.position.set(0, 3.15, -D / 2 + 0.06 - sz);
      const holder = new THREE.Group();
      holder.add(board);
      kit.station({ id: 'people', title: BOARDS.people.title, pos: [0, sz], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 3.2, bubbleY: 1.7, spot: false, verb: BOARDS.people.verb, experience: new TabsExperience(this, 1) });
      for (const dx of [-3.5, 0, 3.5]) kit.spot({ target: [dx, 3.1, -D / 2 + 0.2], from: [dx, H - 0.2, -D / 2 + 4.5], intensity: 50, angle: 0.55, color: 0xfff0dc, cone: false });
      // 판 양옆 화분(바닥에 놓인 둥근 화분 + 덤불)
      for (const x of [-6.6, 6.6]) {
        const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.48, 0.55, 24), stoneM);
        tub.position.set(x, 0.275, -D / 2 + 1.0);
        tub.castShadow = tub.receiveShadow = true;
        statics.add(tub);
        for (const [dx, dy, dz, r] of [
          [0, 0.75, 0, 0.42],
          [0.25, 0.68, 0.12, 0.3],
          [-0.22, 0.66, -0.14, 0.3]
        ] as const) {
          const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafM);
          b.position.set(x + dx, dy, -D / 2 + 1.0 + dz);
          b.castShadow = true;
          statics.add(b);
        }
        kit.collider.addCircle(x, -D / 2 + 1.0, 0.6);
      }
    }

    // ── 남쪽 벽 서편: 사진 출처 판(사진이 있을 때) ──
    if (this.photos.length) {
      const px = -6.0;
      const ph = new THREE.Group();
      const board = panelMesh({ title: BOARDS.photos.title, kicker: BOARDS.photos.kicker, body: [BOARDS.photos.body, BOARDS.photoCount(this.photos.length)].join('\n'), color: BIO_LOBBY_COLOR, width: 3.4, ratio: 0.62 });
      board.position.set(0, 2.6, D / 2 - 0.06 - (D / 2 - 2.6));
      board.rotation.y = Math.PI;
      ph.add(board);
      kit.station({ id: 'photos', title: BOARDS.photos.title, pos: [px, D / 2 - 2.6], object: ph, pedestal: 'none', size: 0.8, collide: 0, reach: 2.4, bubbleY: 1.6, spot: false, verb: BOARDS.photos.verb, experience: new TabsExperience(this, 2) });
    }

    // ── 서쪽 벽 남쪽: 「생명기술이란」 판(벽에 붙임) · 남쪽 벽 동편: 조작법 판 · 바닥 띠 ──
    {
      const bw = 4.4;
      const bh = (bw * FRAME_H) / FRAME_W;
      const g = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), boardMat(frameTexture(bright), bright, 0.9));
      face.position.z = 0.035;
      face.userData.noAO = true;
      g.add(face);
      g.add(new THREE.Mesh(new THREE.BoxGeometry(bw + 0.1, bh + 0.1, 0.05), backM));
      g.position.set(-W / 2 + 0.06, 2.45, FRAME_Z);
      g.rotation.y = Math.PI / 2;
      cards.add(g);
      kit.spot({ target: [-W / 2 + 0.2, 2.4, FRAME_Z], from: [-W / 2 + 4.0, H - 0.2, FRAME_Z], intensity: 60, angle: 0.5, color: 0xfff0dc, cone: false });
    }
    {
      const board = panelMesh({ title: TEXT.controls.title, body: TEXT.controls.lines.join('\n'), kicker: TEXT.controls.kicker, color: BIO_LOBBY_COLOR, width: 3.0, ratio: 0.78 });
      board.position.set(5.6, 2.3, D / 2 - 0.08);
      board.rotation.y = Math.PI;
      kit.root.add(board);
      kit.spot({ target: [5.6, 2.3, D / 2 - 0.2], from: [5.6, H - 0.2, D / 2 - 3.6], intensity: 45, angle: 0.5, color: 0xfff0dc, cone: false });
    }
    {
      const pw = 9.0;
      const ph = (pw * PATH_H) / PATH_W;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), boardMat(pathTexture(bright), bright, 0.7));
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.014, 6.8);
      strip.userData.noAO = true;
      strip.renderOrder = 1;
      kit.root.add(strip);
    }

    // ── 안내 로봇 ──
    const robot = guideRobot(BIO_LOBBY_COLOR, 0xeaffd8);
    this.minis.push(robot);
    robot.object.rotation.y = Math.PI * 0.9;
    kit.spot({ target: [2.6, 0.9, 9.6], from: [2.2, H - 0.4, 11.2], intensity: 70, angle: 0.22, cone: true, coneOpacity: 0.06 });
    kit.talk({ id: 'guide', title: TEXT.robot.name, pos: [2.6, 9.6], object: robot.object, collide: 0.45, reach: 2.2, experience: new GuideExperience(this, robot.object), bubbleY: 1.7 });

    // ── 조명: 입구와 방 ──
    kit.spot({ target: [0, 0.5, 8], from: [0.5, H - 0.2, 11], intensity: 150, angle: 0.8, cone: false });
    kit.spot({ target: [0, 0.5, -9], from: [0, H - 0.2, -6], intensity: 110, angle: 0.85, cone: false });

    kit.root.add(cards);
    mergeStatic(cards);
    mergeStatic(statics);
    mergeKitPanels(kit.root, 'lobby:panels');
    mergeLobbyDoors(kit, room.doors, [facade]);
    this.updaters.push(ceilingHider(kit, H));
    kit.spawn(0, D / 2 - 1.6, Math.PI);
    if (import.meta.env.DEV) (window as unknown as { __bioLobby?: () => unknown }).__bioLobby = () => this.report();
  }

  /** 바닥의 점 from → 문 앞 f 까지 지날 점들(기둥 둘레 막이를 돌아서) */
  private route(from: THREE.Vector3, f: { x: number; z: number }): THREE.Vector3[] {
    const y = 0.08;
    const pts = [new THREE.Vector3(from.x, y, from.z)];
    const a = new THREE.Vector2(from.x - PX, from.z - PZ);
    const b = new THREE.Vector2(f.x - PX, f.z - PZ);
    const ab = b.clone().sub(a);
    const t = Math.max(0, Math.min(1, -a.dot(ab) / Math.max(1e-6, ab.lengthSq())));
    const close = a.clone().add(ab.clone().multiplyScalar(t));
    if (close.length() < BLOCK_R + 0.5) {
      // 곧은 길이 기둥 막이를 지나면 막이 바깥으로 비켜 간다
      const dir = close.length() > 1e-3 ? close.normalize() : new THREE.Vector2(-ab.y, ab.x).normalize();
      const m = dir.multiplyScalar(BLOCK_R + 0.9);
      pts.push(new THREE.Vector3(PX + m.x, y, PZ + m.y));
    } else pts.push(new THREE.Vector3((from.x + f.x) / 2, y, (from.z + f.z) / 2));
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
    if (this.pillar) this.pillar.rotation.y -= Math.min(dt, 0.1) * OMEGA;
    if (this.guide) {
      this.guide.dots.update(dt);
      if (t > this.guide.until) this.clearGuide();
    }
  }

  dispose(): void {
    this.clearGuide();
    this.minis = [];
    this.updaters = [];
    this.tags = [];
    this.pillar = null;
    this.kit = null;
    if (import.meta.env.DEV) delete (window as unknown as { __bioLobby?: () => unknown }).__bioLobby;
  }
}

export function createBioLobby(): Hall {
  return new BioLobby();
}
