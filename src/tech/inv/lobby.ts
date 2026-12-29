/// <reference types="vite/client" />
// 발명 박물관 로비(docs/tech-soc-inv-plan.md, docs/tech-text/inv/lobby.md, 판정 docs/tech-text/inv/_rulings.md).
// 다른 기술 박물관 로비와 같은 틀(네모 홀, 남쪽 = 입구)에 「밝은 공방·작업실」 꼴(나무 작업대, 도면 걸이, 따뜻한 빛)을 입혔다.
//  - 가운데: **전구 꼴 큰 기둥**(바닥 받침 → 나사 꼴 쇠 받침 → 유리 구 안의 빛나는 필라멘트)과 그 둘레를 **두 바퀴 감아 오르는 띠 선반** = 연표(판정 16).
//    띠 선반은 서쪽(가장 낮은 자리, 카드 1)에서 시작해 위에서 보아 시계 방향(서 → 북 → 동 → 남)으로 돌며 올라간다. 한 바퀴에 열 자리(36°),
//    선반 윗면 높이 0.8 m(카드 1) → 2.51 m(카드 20), 앞 테 반지름 2.9 m. 자리마다 받침판 위 3D 소품 + 선반 앞 테 아래에 걸린 꼬리표(번호·연도·이름·이어지는 관),
//    꼬리표는 높이마다 걷는 눈높이를 보도록 기울어 있다. 우리나라 사건은 앞 테가 붉은 띠 + 「우리나라」 꼬리표. 자리마다 작은 전구가 있고,
//    카드를 고르면 그 전구에 불이 켜진다. 기둥 둘레(반지름 약 3.9 m)를 걸으며 자리마다 「연표 n」 말풍선으로 카드를 연다.
//    띠의 높이는 때의 차례를 보이려는 꾸밈(연표 머리 판에 밝힘).
//  - 입구: 「발명이란」 판(발명과 발견, 일곱 가지 질문, 세 관), 바닥 띠 「생각에서 권리까지」 세 칸, 조작법 판, 안내 로봇.
//  - 문: 서쪽 벽 1관(발명 기법), 북쪽 벽 가운데 2관(발명 이야기), 동쪽 벽 3관(지식재산). 문마다 옆에 소품 받침과 요약 판.
//    열리지 않은 관은 닫힌 문 + 「준비 중」(눌러도 안내 글만).
//  - 서쪽 벽: 「그때 → 지금」 견줌 벽 세 칸(판정 22). 북쪽 벽: 발명가 판(이름과 한 일, 초상 없음, 판정 17), 사진 출처 판(사진이 있을 때).
//  - 동쪽 벽 남쪽: 긴 나무 작업대와 공구, 도면 걸이. 로비 사진(연표 카드에 짝지은 것)이 있으면 그 위 벽에 줄지어 건다.
// 사진 표(src/tech/inv/photos.ts)는 다른 작업자가 만든다 — 파일이 없거나 비어 있으면 사진 자리를 건너뛰고, 파일이 생기면 저절로 읽는다(import.meta.glob).
// 그리기 호출을 줄이려고: 기둥·선반·소품·받침·꼬리표 뒤판은 재질 묶음(Pal)을 함께 쓰고 한 번에 mergeStatic,
// 꼬리표와 닫힌 문 이름판은 그림 한 장(아틀라스), 도면 걸이 종이도 그림 한 장.

import * as THREE from 'three';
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
import { licenseOk, photoFrame, type PhotoInfo } from '../shared/photo';
import { INV_HALLS, INV_KOREA, INV_LOBBY_COLOR, INV_STATIONS, INV_WOOD, invHallInfo, isInvHallOpen } from './registry';
import { BOARDS, CHAIN, COMPARE, EVENTS, INVENTORS, TABS_TEXT, TEXT, type CompareCell, type InvEvent, type MiniKey } from './lobbyData';
import * as Mi from './minis';
import { Pal } from './minis';

// ───────── 사진 표(있으면) ─────────

const photoMods = import.meta.glob<Record<string, unknown>>('./photos.ts', { eager: true });
const isPhoto = (v: unknown): v is PhotoInfo => !!v && typeof v === 'object' && typeof (v as PhotoInfo).id === 'string' && typeof (v as PhotoInfo).file === 'string';
/** photos.ts 가 내보낸 사진 배열(이름과 상관없이 첫 배열). 없으면 빈 배열 */
function invPhotos(): PhotoInfo[] {
  for (const m of Object.values(photoMods))
    for (const v of Object.values(m ?? {})) if (Array.isArray(v) && v.length && v.every(isPhoto)) return (v as PhotoInfo[]).filter((p) => licenseOk(p.license));
  return [];
}
/** 연표 카드에 짝지은 로비 사진(사진 표의 station 이 카드 번호를 가리키는 여러 꼴을 받는다) */
function lobbyPhotoOf(list: PhotoInfo[], e: InvEvent): PhotoInfo | undefined {
  const n = e.no;
  const nn = String(n).padStart(2, '0');
  const keys = new Set([`lobby-${n}`, `lobby-${nn}`, `C-${n}`, `C-${nn}`, `L-${n}`, `L-${nn}`, `card-${n}`, `card-${nn}`, `lobby:${n}`, `lobby-card-${n}`, `lobby-card-${nn}`, `lobby-${e.mini}`]);
  const mapped = lobbyPhotoMap()[n];
  return (mapped ? list.find((p) => p.id === mapped) : undefined) ?? list.find((p) => (p.station && keys.has(p.station)) || keys.has(p.id));
}
/** 사진 표가 내보낸 「카드 번호 → 사진 id」 표(INV_LOBBY_PHOTO). 없으면 빈 표 */
function lobbyPhotoMap(): Record<number, string> {
  for (const m of Object.values(photoMods)) {
    const v = (m ?? {}).INV_LOBBY_PHOTO;
    if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<number, string>;
  }
  return {};
}

// ───────── 방 치수 ─────────
const W = 24;
const D = 34;
const H = 7.5;
/** 띠 선반: 안쪽·바깥쪽 반지름, 앞 테 반지름, 두께 */
const R_IN = 1.08;
const R_OUT = 2.86;
const R_LIP = 2.9;
const SHELF_T = 0.05;
/** 쇠 받침(나사 꼴) 원통 반지름 */
const R_BASE = 0.96;
/** 소품 받침판 가운데 반지름 */
const R_ITEM = 2.4;
/** 걷는 둘레 반지름(말풍선 자리) */
const R_WALK = 3.9;
/** 기둥 충돌 반지름 */
const R_BLOCK = 3.04;
/** 첫 자리 각도(서쪽 = π)와 한 자리 각도(한 바퀴 열 자리) */
const PHI0 = Math.PI;
const STEP = (Math.PI * 2) / 10;
/** 선반 윗면 높이: 카드 1 = 0.8 m, 한 자리마다 0.09 m(카드 20 = 2.51 m, 한 바퀴 0.9 m — 멀리서도 감아 오르는 띠로 보이게) */
const Y0 = 0.8;
const DY = 0.09;
/** 꼬리표가 바라보는 눈높이·거리 */
const EYE_Y = 1.55;
const EYE_D = 1.5;
/** 꼬리표 크기(아틀라스 칸 640 × 300) */
const TAG_W = 0.7;
const TAG_H = (TAG_W * 300) / 640;
/** 문 */
const DOOR_W = 2.6;
const DOOR_H = 3.6;
/** 연표 머리 판 자리 */
const GATE = { x: -4.75, z: 2.9, rot: 0.36 };

const slotPhi = (i: number): number => PHI0 + i * STEP;
const slotY = (i: number): number => Y0 + i * DY;
const shelfY = (phi: number): number => Y0 + ((phi - PHI0) / STEP) * DY;
const polar = (r: number, phi: number, y = 0): THREE.Vector3 => new THREE.Vector3(r * Math.cos(phi), y, r * Math.sin(phi));
/** 꼬리표 기울기(+ = 아래를 봄) */
const tagTilt = (i: number): number => Math.atan2(slotY(i) - 0.2 - EYE_Y, EYE_D);
/** 소품 받침판 위 자리 */
const itemPos = (i: number): THREE.Vector3 => polar(R_ITEM, slotPhi(i), slotY(i) + 0.025);
/** 자리의 작은 전구 */
const bulbPos = (i: number): THREE.Vector3 => polar(R_OUT - 0.07, slotPhi(i) + 0.13, slotY(i) + 0.03);

const hallColor = (id: string | null | undefined): number => INV_HALLS.find((h) => h.id === id)?.color ?? INV_LOBBY_COLOR;

/** 문 i(0~2)의 벽·자리: 1관 서쪽 벽, 2관 북쪽 벽 가운데, 3관 동쪽 벽 */
function doorWall(i: number): { wall: Wall; offset: number; x: number; z: number; rotY: number; along: [number, number]; inward: [number, number] } {
  const rotY = i === 0 ? Math.PI / 2 : i === 1 ? 0 : -Math.PI / 2;
  const x = i === 0 ? -W / 2 : i === 1 ? 0 : W / 2;
  const z = i === 1 ? -D / 2 : -6;
  return { wall: i === 0 ? 'w' : i === 1 ? 'n' : 'e', offset: i === 1 ? 0 : -6, x, z, rotY, along: [Math.cos(rotY), -Math.sin(rotY)], inward: [Math.sin(rotY), Math.cos(rotY)] };
}

const MINI: Record<MiniKey, (c: number, P: Pal) => Mini> = {
  wheel: Mi.miniWheel,
  paper: Mi.miniPaper,
  type: Mi.miniType,
  rain: Mi.miniRainGauge,
  geojung: Mi.miniGeojunggi,
  pin: Mi.miniSafetyPin,
  pencil: Mi.miniPencil,
  phone: Mi.miniPhone,
  bulb: Mi.miniBulb,
  glider: Mi.miniGlider,
  clasp: Mi.miniClasp,
  zipper: Mi.miniZipper,
  straw: Mi.miniStraw,
  typewriter: Mi.miniTypewriter,
  velcro: Mi.miniVelcro,
  bubble: Mi.miniBubble,
  brick: Mi.miniBrickPhone,
  notes: Mi.miniNotes,
  kimchi: Mi.miniKimchiFridge,
  led: Mi.miniLed
};
const DOOR_MINI: Record<string, (c: number, P: Pal) => Mini> = { idea: Mi.miniPencil, story: Mi.miniZipper, right: Mi.miniPatent };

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
/** 머리글 강조색(밝은 화면은 짙은 황토, 어두운 화면은 전구빛 노랑) */
const accent = (bright: boolean): string => (bright ? '#8a5a00' : '#f2b33d');

/** 판 그림을 비추는 재질(밝은 전시장도 글이 옅어지지 않게 조금 스스로 빛남) */
function boardMat(t: THREE.Texture, bright: boolean, k = 1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: (bright ? 0.1 : 0.75) * k, roughness: 0.65 });
}
/** 판 테두리(종이 바탕 + 전구빛 테) */
function boardFrame(g: CanvasRenderingContext2D, w: number, h: number, bright: boolean): void {
  g.fillStyle = bright ? '#fbf7ee' : '#17140f';
  roundRect(g, 0, 0, w, h, 30);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = hex(INV_LOBBY_COLOR);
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

// ───────── 아틀라스(꼬리표 20 + 닫힌 문 이름판 3) ─────────

const CELL_W = 640;
const CELL_H = 300;
const ATLAS_COLS = 6;
const ATLAS_ROWS = 4;

interface Atlas {
  mat: THREE.MeshStandardMaterial;
  uv(k: number): [number, number, number, number];
}

function buildAtlas(bright: boolean): Atlas {
  const AW = CELL_W * ATLAS_COLS;
  const AH = CELL_H * ATLAS_ROWS;
  const [c, g] = canvas(AW, AH);
  const ink = bright ? '#17130c' : '#f8f2e4';
  const paper = bright ? '#fdf9ef' : '#1c1915';
  const cell = (k: number): [number, number] => [(k % ATLAS_COLS) * CELL_W, Math.floor(k / ATLAS_COLS) * CELL_H];
  g.textBaseline = 'top';
  EVENTS.forEach((e, k) => {
    const [x, y] = cell(k);
    const col = hallColor(e.hall);
    g.fillStyle = paper;
    roundRect(g, x + 6, y + 6, CELL_W - 12, CELL_H - 12, 24);
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = e.korea ? hex(INV_KOREA) : hex(col);
    roundRect(g, x + 8, y + 8, CELL_W - 16, CELL_H - 16, 22);
    g.stroke();
    // 머리 띠: 번호 동그라미 + 연도(흰 글)
    const band = new THREE.Color(col).multiplyScalar(bright ? 0.72 : 0.66);
    g.fillStyle = `#${band.getHexString()}`;
    roundRect(g, x + 8, y + 8, CELL_W - 16, 92, 22);
    g.fill();
    g.fillRect(x + 8, y + 60, CELL_W - 16, 40);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(x + 62, y + 54, 32, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = `#${band.getHexString()}`;
    g.textAlign = 'center';
    g.font = `900 38px ${FONT}`;
    g.fillText(String(e.no), x + 62, y + 34);
    g.textAlign = 'left';
    const ys = fitFont(g, e.year, 900, 56, CELL_W - 150, 30);
    g.fillStyle = '#ffffff';
    g.fillText(e.year, x + 112, y + 26 + (56 - ys) / 2);
    // 이름(한 줄, 길면 줄여 맞춤)
    const ts = fitFont(g, e.title, 900, 58, CELL_W - 64, 30);
    g.fillStyle = ink;
    g.fillText(e.title, x + 32, y + 118 + (58 - ts) / 2);
    // 아래: 이어지는 관 · 우리나라 표시
    const hn = INV_HALLS.find((h) => h.id === e.hall)?.name ?? '';
    g.fillStyle = hex(col);
    roundRect(g, x + 32, y + CELL_H - 74, 14, 34, 4);
    g.fill();
    g.font = `800 31px ${FONT}`;
    g.fillStyle = bright ? '#2a2620' : '#ece4d2';
    g.fillText(`→ ${hn}`, x + 56, y + CELL_H - 72);
    if (e.korea) {
      g.font = `900 30px ${FONT}`;
      const tw = g.measureText(TABS_TEXT.koreaTag).width + 30;
      g.fillStyle = hex(INV_KOREA);
      roundRect(g, x + CELL_W - 30 - tw, y + CELL_H - 80, tw, 46, 23);
      g.fill();
      g.fillStyle = '#ffffff';
      g.fillText(TABS_TEXT.koreaTag, x + CELL_W - 30 - tw + 15, y + CELL_H - 72);
    }
  });
  // 닫힌 문 이름판(어두운 판 + 흰 글)
  INV_HALLS.forEach((h, i) => {
    const [x, y] = cell(EVENTS.length + i);
    g.fillStyle = '#1e1a16';
    roundRect(g, x + 4, y + 4, CELL_W - 8, CELL_H - 8, 20);
    g.fill();
    g.fillStyle = hex(h.color);
    g.fillRect(x + 4, y + CELL_H - 26, CELL_W - 8, 10);
    g.textAlign = 'center';
    g.font = `800 40px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(`${i + 1}관`, x + CELL_W / 2, y + 22);
    const s = fitFont(g, h.short, 900, 92, CELL_W - 60, 50);
    g.fillText(h.short, x + CELL_W / 2, y + 78 + (92 - s) / 2);
    g.font = `800 44px ${FONT}`;
    g.fillStyle = '#ffd98a';
    g.fillText(TEXT.soonTag, x + CELL_W / 2, y + 196);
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

/** 글자 판(textPlane) 여럿을 제자리에 둔 채 그림 한 장·메시 하나로 모은다(그리기 호출 줄이기) */
function gatherText(list: THREE.Mesh[], parent: THREE.Object3D): void {
  if (!list.length) return;
  const src = list.map((m) => (m.material as THREE.MeshBasicMaterial).map!);
  const size = src.map((t) => t.image as HTMLCanvasElement);
  const AW = Math.max(...size.map((c) => c.width));
  const AH = size.reduce((a, c) => a + c.height, 0);
  const cv = document.createElement('canvas');
  cv.width = AW;
  cv.height = AH;
  const g = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = src[0]!.colorSpace;
  tex.anisotropy = src[0]!.anisotropy;
  const mat = (list[0]!.material as THREE.MeshBasicMaterial).clone();
  mat.map = tex;
  const bag = new THREE.Group();
  parent.add(bag);
  let y = 0;
  list.forEach((m, i) => {
    const c = size[i]!;
    g.drawImage(c, 0, y);
    const uv = m.geometry.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * c.width) / AW, 1 - (y + (1 - uv.getY(k)) * c.height) / AH);
    y += c.height;
    (m.material as THREE.Material).dispose();
    src[i]!.dispose();
    m.material = mat;
    bag.attach(m);
  });
  mergeStatic(bag);
  bag.traverse((o) => (o.userData.noAO = true));
}

// ───────── 띠 선반 꼴 ─────────

/** 나선 띠(윗면 높이 top(φ), 두께 thick, 반지름 r0~r1, 각 a0~a1): 윗면·아랫면·안팎 옆면·양 끝 */
function helixBand(r0: number, r1: number, a0: number, a1: number, top: (a: number) => number, thick: number, seg: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const strip = (f: (a: number, s: number) => [number, number, number]): void => {
    const base = pos.length / 3;
    for (let k = 0; k <= seg; k++) {
      const a = a0 + ((a1 - a0) * k) / seg;
      pos.push(...f(a, 0), ...f(a, 1));
    }
    for (let k = 0; k < seg; k++) {
      const i = base + 2 * k;
      idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
    }
  };
  const P = (r: number, a: number, y: number): [number, number, number] => [r * Math.cos(a), y, r * Math.sin(a)];
  strip((a, s) => P(s ? r1 : r0, a, top(a)));
  strip((a, s) => P(s ? r0 : r1, a, top(a) - thick));
  strip((a, s) => P(r1, a, s ? top(a) - thick : top(a)));
  strip((a, s) => P(r0, a, s ? top(a) : top(a) - thick));
  for (const a of [a0, a1]) {
    const b = pos.length / 3;
    pos.push(...P(r0, a, top(a)), ...P(r1, a, top(a)), ...P(r1, a, top(a) - thick), ...P(r0, a, top(a) - thick));
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// ───────── 입구 판·연표 머리 판·바닥 띠·견줌 벽·발명가 판·도면 ─────────

/** 「발명이란」 판 1600 × 1320 */
const FRAME_W = 1600;
const FRAME_H = 1320;
function frameTexture(bright: boolean): THREE.CanvasTexture {
  const F = TEXT.frame;
  const [c, g] = canvas(FRAME_W, FRAME_H);
  const ink = bright ? '#17130c' : '#f8f4ea';
  const sub = bright ? '#2c2820' : '#e8dfcc';
  boardFrame(g, FRAME_W, FRAME_H, bright);
  g.textBaseline = 'top';
  g.font = `800 32px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(F.kicker, 70, 50);
  g.font = `900 78px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.title, 70, 92);
  g.font = `700 34px ${FONT}`;
  let y = 200;
  for (const line of F.lines) y = para(g, line, 70, y, FRAME_W - 140, 47) + 12;
  // 발명과 발견 한눈에(두 칸)
  y += 6;
  g.font = `900 40px ${FONT}`;
  g.fillText(F.pairTitle, 70, y);
  y += 58;
  const gap = 30;
  const kw = (FRAME_W - 140 - gap) / 2;
  const kh = 170;
  F.pair.forEach((p, i) => {
    const x = 70 + i * (kw + gap);
    g.fillStyle = bright ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
    roundRect(g, x, y, kw, kh, 22);
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = i ? '#2f9e8f' : hex(INV_LOBBY_COLOR);
    roundRect(g, x, y, kw, kh, 22);
    g.stroke();
    g.font = `900 46px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(p.name, x + 28, y + 20);
    g.font = `700 29px ${FONT}`;
    g.fillStyle = sub;
    para(g, p.what, x + 28, y + 80, kw - 56, 38, 2);
  });
  y += kh + 36;
  // 일곱 가지 질문(글쇠 꼴 일곱)
  g.font = `900 40px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.sevenTitle, 70, y);
  g.font = `700 30px ${FONT}`;
  g.fillStyle = sub;
  g.fillText(F.seven, 70 + g.measureText(F.sevenTitle).width * 1.35 + 30, y + 8);
  y += 62;
  const n = F.sevenWords.length;
  const cg = 16;
  const cw = (FRAME_W - 140 - cg * (n - 1)) / n;
  F.sevenWords.forEach((w, k) => {
    const x = 70 + k * (cw + cg);
    g.fillStyle = hex(INV_LOBBY_COLOR);
    roundRect(g, x, y, cw, 74, 18);
    g.fill();
    g.textAlign = 'center';
    fitFont(g, w, 900, 34, cw - 16, 22);
    g.fillStyle = '#2a1a04';
    g.fillText(w, x + cw / 2, y + 20);
    g.textAlign = 'left';
  });
  y += 110;
  g.font = `700 31px ${FONT}`;
  g.fillStyle = ink;
  para(g, F.halls, 70, y, FRAME_W - 140, 43, 3);
  return tex(c);
}

/** 연표 머리 판 1600 × 640 */
const GATE_W = 1600;
const GATE_H = 640;
function gateTexture(bright: boolean): THREE.CanvasTexture {
  const T = TEXT.timeline;
  const [c, g] = canvas(GATE_W, GATE_H);
  const ink = bright ? '#17130c' : '#ffffff';
  boardFrame(g, GATE_W, GATE_H, bright);
  g.textBaseline = 'top';
  g.font = `800 34px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(T.title, 70, 46);
  fitFont(g, T.gate, 900, 84, GATE_W - 140, 50);
  g.fillStyle = ink;
  g.fillText(T.gate, 70, 92);
  g.font = `700 38px ${FONT}`;
  g.fillStyle = bright ? '#2c2820' : '#ece4d2';
  let y = para(g, T.gateSub, 70, 214, GATE_W - 140, 52, 2);
  g.font = `700 30px ${FONT}`;
  y = para(g, T.note, 70, y + 14, GATE_W - 140, 42, 2);
  // 띠 그림(낮은 쪽에서 높은 쪽으로 감아 오르는 줄)
  const ox = 70;
  const oy = y + 30;
  const ww = GATE_W - 140;
  g.lineWidth = 12;
  g.lineCap = 'round';
  for (let k = 0; k < 20; k++) {
    const x = ox + (k / 19) * ww;
    const yy = oy + 90 - (k / 19) * 70 + Math.sin((k / 10) * Math.PI * 2) * 0;
    g.fillStyle = hex(hallColor(EVENTS[k]!.hall));
    g.beginPath();
    g.arc(x, yy, EVENTS[k]!.korea ? 15 : 11, 0, Math.PI * 2);
    g.fill();
    if (EVENTS[k]!.korea) {
      g.lineWidth = 5;
      g.strokeStyle = hex(INV_KOREA);
      g.beginPath();
      g.arc(x, yy, 21, 0, Math.PI * 2);
      g.stroke();
    }
  }
  g.font = `800 28px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(`1 · ${EVENTS[0]!.year}`, ox, oy + 116);
  g.textAlign = 'right';
  g.fillText(`20 · ${EVENTS[19]!.year}`, ox + ww, oy + 46 - 30);
  g.textAlign = 'left';
  return tex(c);
}

/** 바닥 띠 「생각에서 권리까지」 2400 × 420 */
const PATH_W = 2400;
const PATH_H = 420;
function pathTexture(bright: boolean): THREE.CanvasTexture {
  const P = TEXT.path;
  const [c, g] = canvas(PATH_W, PATH_H);
  g.fillStyle = bright ? 'rgba(253,249,239,0.96)' : 'rgba(24,21,17,0.94)';
  roundRect(g, 0, 0, PATH_W, PATH_H, 40);
  g.fill();
  g.textBaseline = 'top';
  g.font = `900 46px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(P.title, 60, 30);
  const n = P.cells.length;
  const gap = 90;
  const cw = (PATH_W - 120 - gap * (n - 1)) / n;
  P.cells.forEach((cl, k) => {
    const x = 60 + k * (cw + gap);
    const y = 104;
    const col = hallColor(cl.hall);
    g.fillStyle = bright ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.06)';
    roundRect(g, x, y, cw, 280, 26);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = hex(col);
    roundRect(g, x, y, cw, 280, 26);
    g.stroke();
    g.fillStyle = hex(col);
    g.beginPath();
    g.arc(x + 62, y + 62, 38, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.font = `900 46px ${FONT}`;
    g.fillText(String(k + 1), x + 62, y + 38);
    g.textAlign = 'left';
    g.fillStyle = bright ? '#17130c' : '#ffffff';
    fitFont(g, cl.name, 900, 50, cw - 150, 30);
    g.fillText(cl.name, x + 120, y + 36);
    g.font = `700 32px ${FONT}`;
    g.fillStyle = bright ? '#2c2820' : '#ece4d2';
    para(g, cl.line, x + 34, y + 118, cw - 68, 42, 2);
    g.font = `800 30px ${FONT}`;
    g.fillStyle = bright ? new THREE.Color(col).multiplyScalar(0.7).getStyle() : hex(col);
    g.fillText(`→ ${INV_HALLS.find((h) => h.id === cl.hall)?.name ?? ''}`, x + 34, y + 216);
    if (k < n - 1) {
      const ax = x + cw + gap / 2;
      g.fillStyle = bright ? '#17130c' : '#ffffff';
      g.beginPath();
      g.moveTo(ax + 26, y + 140);
      g.lineTo(ax - 18, y + 112);
      g.lineTo(ax - 18, y + 168);
      g.closePath();
      g.fill();
    }
  });
  return tex(c);
}

/** 견줌 칸 그림 */
function drawCell(g: CanvasRenderingContext2D, cell: CompareCell, x: number, y: number, w: number, h: number, bright: boolean): void {
  const ink = bright ? '#17130c' : '#f8f4ea';
  g.save();
  g.textBaseline = 'top';
  if (cell.draw === 'years' && cell.years) {
    const yy = y + Math.min(h / 2, 90);
    const x0 = x + 40;
    const x1 = x + w - 40;
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, '#f6dd8a');
    gr.addColorStop(1, '#d99a1e');
    g.fillStyle = gr;
    roundRect(g, x0, yy - 12, x1 - x0, 24, 12);
    g.fill();
    for (const [px, lab] of [
      [x0, cell.years[0]],
      [x1, cell.years[1]]
    ] as const) {
      g.fillStyle = ink;
      g.beginPath();
      g.arc(px, yy, 20, 0, Math.PI * 2);
      g.fill();
      g.textAlign = 'center';
      g.font = `900 34px ${FONT}`;
      g.fillText(lab, px, yy + 34);
    }
    if (cell.span) {
      g.font = `900 34px ${FONT}`;
      g.fillStyle = accent(bright);
      g.fillText(cell.span, (x0 + x1) / 2, yy - 66);
    }
    g.textAlign = 'left';
  } else if (cell.draw === 'bulbs') {
    // 그때: 둥근 백열전구(안에 필라멘트) → 지금: 납작한 머리의 발광 다이오드 전구
    const cy = y + Math.min(h / 2, 110);
    const lx = x + w * 0.22;
    const rx = x + w * 0.78;
    const glassC = bright ? 'rgba(120,150,170,0.25)' : 'rgba(200,220,235,0.18)';
    g.fillStyle = glassC;
    g.strokeStyle = ink;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(lx, cy - 20, 62, Math.PI * 0.82, Math.PI * 2.18);
    g.lineTo(lx + 24, cy + 52);
    g.lineTo(lx - 24, cy + 52);
    g.closePath();
    g.fill();
    g.stroke();
    g.strokeStyle = '#e0802c';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(lx - 14, cy + 40);
    g.lineTo(lx - 14, cy - 18);
    g.quadraticCurveTo(lx, cy - 50, lx + 14, cy - 18);
    g.lineTo(lx + 14, cy + 40);
    g.stroke();
    g.fillStyle = bright ? '#8a7a5a' : '#b9a984';
    g.fillRect(lx - 24, cy + 54, 48, 34);
    // 화살표
    g.fillStyle = ink;
    g.beginPath();
    g.moveTo(x + w * 0.56, cy);
    g.lineTo(x + w * 0.46, cy - 24);
    g.lineTo(x + w * 0.46, cy + 24);
    g.closePath();
    g.fill();
    g.fillRect(x + w * 0.4, cy - 7, w * 0.08, 14);
    // 발광 다이오드 전구
    g.fillStyle = bright ? '#fffbe8' : '#fff6da';
    g.strokeStyle = ink;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(rx, cy - 16, 60, Math.PI * 0.9, Math.PI * 2.1);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = bright ? '#d8d4cc' : '#cfcac0';
    g.beginPath();
    g.moveTo(rx - 58, cy - 4);
    g.lineTo(rx + 58, cy - 4);
    g.lineTo(rx + 26, cy + 52);
    g.lineTo(rx - 26, cy + 52);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = bright ? '#8a7a5a' : '#b9a984';
    g.fillRect(rx - 24, cy + 54, 48, 34);
  }
  g.restore();
}

/** 그때 → 지금 벽(2700 × 1150): 세 칸 */
const CMP_W = 2700;
const CMP_H = 1150;
function compareTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(CMP_W, CMP_H);
  const ink = bright ? '#17130c' : '#f8f4ea';
  boardFrame(g, CMP_W, CMP_H, bright);
  g.textBaseline = 'top';
  g.fillStyle = hex(INV_LOBBY_COLOR);
  g.fillRect(70, 58, 14, 84);
  g.font = `900 80px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(COMPARE.title, 104, 56);
  fitFont(g, COMPARE.head, 700, 36, CMP_W - 200, 26);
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
    g.font = `900 44px ${FONT}`;
    g.fillStyle = ink;
    let yy = top + 26;
    for (const l of wrapText(g, `${i + 1}  ${cell.title}`, cw - 56).slice(0, 2)) {
      g.fillText(l, x + 30, yy);
      yy += 54;
    }
    yy = Math.max(yy + 8, top + 140);
    const say = (label: string, text: string): void => {
      g.font = `900 32px ${FONT}`;
      g.fillStyle = accent(bright);
      g.fillText(label, x + 30, yy);
      yy += 42;
      g.font = `700 31px ${FONT}`;
      g.fillStyle = ink;
      yy = para(g, text, x + 30, yy, cw - 60, 41, 4) + 12;
    };
    say('그때', cell.then);
    say('지금', cell.now);
    g.font = `800 27px ${FONT}`;
    const footLines = cell.foot ? wrapText(g, cell.foot, cw - 80).slice(0, 3) : [];
    const footH = footLines.length ? footLines.length * 36 + 24 : 0;
    const drawH = CMP_H - 46 - 24 - footH - yy - 10;
    drawCell(g, cell, x + 30, yy + 6, cw - 60, Math.max(140, drawH), bright);
    if (footLines.length) {
      const fy = CMP_H - 46 - 18 - footH;
      g.fillStyle = bright ? 'rgba(138,90,0,0.12)' : 'rgba(242,179,61,0.14)';
      roundRect(g, x + 20, fy, cw - 40, footH, 16);
      g.fill();
      g.font = `800 27px ${FONT}`;
      g.fillStyle = accent(bright);
      footLines.forEach((l, j) => g.fillText(l, x + 36, fy + 12 + j * 36));
    }
  });
  return tex(c);
}

/** 발명가 판(2400 × 1700): 머리 + 「이어서 고친 발명들」 + 세 줄 칸(이름·때·한 일) — 초상 없음 */
const INV_W = 2400;
const INV_H = 1700;
function inventorsTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(INV_W, INV_H);
  const ink = bright ? '#17130c' : '#f8f4ea';
  boardFrame(g, INV_W, INV_H, bright);
  g.textBaseline = 'top';
  g.font = `800 32px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(BOARDS.inventors.kicker, 60, 42);
  g.font = `900 66px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(BOARDS.inventors.title, 60, 82);
  g.fillStyle = bright ? 'rgba(138,90,0,0.1)' : 'rgba(242,179,61,0.12)';
  roundRect(g, 60, 172, INV_W - 120, 176, 20);
  g.fill();
  g.font = `900 36px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(CHAIN.title, 90, 188);
  g.font = `700 28px ${FONT}`;
  let ny = para(g, CHAIN.text, 90, 238, INV_W - 180, 36, 1);
  para(g, CHAIN.also, 90, ny + 2, INV_W - 180, 36, 2);
  const cols = 3;
  const rows = Math.ceil(INVENTORS.length / cols);
  const colW = (INV_W - 120 - 40 * (cols - 1)) / cols;
  INVENTORS.forEach((v, i) => {
    const col = Math.floor(i / rows);
    const row = i % rows;
    const x = 60 + col * (colW + 40);
    const y = 380 + row * 162;
    g.fillStyle = hex(hallColor(v.hall));
    g.fillRect(x, y + 6, 8, 130);
    fitFont(g, v.name, 900, 36, colW - 220, 24);
    g.fillStyle = ink;
    g.fillText(v.name, x + 24, y);
    g.font = `800 28px ${FONT}`;
    g.fillStyle = accent(bright);
    g.textAlign = 'right';
    g.fillText(v.year, x + colW, y + 5);
    g.textAlign = 'left';
    g.font = `700 27px ${FONT}`;
    g.fillStyle = ink;
    const lines = wrapText(g, v.did, colW - 30);
    lines.slice(0, 3).forEach((l, k) => g.fillText(k === 2 && lines.length > 3 ? `${l.slice(0, -1)}…` : l, x + 24, y + 48 + k * 34));
  });
  return tex(c);
}

/** 도면 걸이 종이 여섯 장(그림 한 장, 2 × 3 칸, 칸 400 × 500) — 선 그림만, 글자 없음 */
function drawingsTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(1200, 1000);
  for (let k = 0; k < 6; k++) {
    const x = (k % 3) * 400;
    const y = Math.floor(k / 3) * 500;
    g.fillStyle = k % 2 ? '#f3ecdc' : '#29497a';
    g.fillRect(x, y, 400, 500);
    const line = k % 2 ? '#2b3a66' : '#e8f0ff';
    g.strokeStyle = line;
    g.lineWidth = 4;
    g.strokeRect(x + 18, y + 18, 364, 464);
    g.lineWidth = 3;
    // 모눈(파란 종이만)
    if (!(k % 2)) {
      g.globalAlpha = 0.18;
      for (let q = 0; q < 12; q++) {
        g.beginPath();
        g.moveTo(x + 18 + q * 30, y + 18);
        g.lineTo(x + 18 + q * 30, y + 482);
        g.stroke();
      }
      for (let q = 0; q < 16; q++) {
        g.beginPath();
        g.moveTo(x + 18, y + 18 + q * 30);
        g.lineTo(x + 382, y + 18 + q * 30);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    g.lineWidth = 4;
    const cx = x + 200;
    const cy = y + 220;
    if (k === 0) {
      // 톱니바퀴 둘
      for (const [ox, oy, r, n] of [
        [-50, -30, 80, 14],
        [70, 70, 52, 10]
      ] as const) {
        g.beginPath();
        for (let i = 0; i <= n * 2; i++) {
          const a = (i / (n * 2)) * Math.PI * 2;
          const rr = i % 2 ? r : r + 16;
          g.lineTo(cx + ox + Math.cos(a) * rr, cy + oy + Math.sin(a) * rr);
        }
        g.stroke();
        g.beginPath();
        g.arc(cx + ox, cy + oy, r * 0.25, 0, Math.PI * 2);
        g.stroke();
      }
    } else if (k === 1) {
      // 전구 단면
      g.beginPath();
      g.arc(cx, cy - 40, 100, Math.PI * 0.8, Math.PI * 2.2);
      g.lineTo(cx + 40, cy + 110);
      g.lineTo(cx - 40, cy + 110);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.moveTo(cx - 20, cy + 100);
      g.lineTo(cx - 20, cy - 40);
      g.quadraticCurveTo(cx, cy - 90, cx + 20, cy - 40);
      g.lineTo(cx + 20, cy + 100);
      g.stroke();
      for (let q = 0; q < 4; q++) g.strokeRect(cx - 40, cy + 112 + q * 22, 80, 18);
    } else if (k === 2) {
      // 도르래와 짐
      g.beginPath();
      g.arc(cx, cy - 90, 50, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.moveTo(cx - 50, cy - 90);
      g.lineTo(cx - 50, cy + 130);
      g.moveTo(cx + 50, cy - 90);
      g.lineTo(cx + 50, cy + 40);
      g.stroke();
      g.strokeRect(cx + 10, cy + 40, 80, 70);
      g.beginPath();
      g.moveTo(cx - 150, cy - 160);
      g.lineTo(cx + 150, cy - 160);
      g.moveTo(cx, cy - 160);
      g.lineTo(cx, cy - 140);
      g.stroke();
    } else if (k === 3) {
      // 지퍼 이빨
      for (let q = 0; q < 9; q++) {
        const s = q % 2 ? 1 : -1;
        g.strokeRect(cx - 30 + s * 14, cy - 170 + q * 38, 60, 30);
      }
      g.beginPath();
      g.moveTo(cx - 70, cy - 190);
      g.lineTo(cx - 70, cy + 180);
      g.moveTo(cx + 70, cy - 190);
      g.lineTo(cx + 70, cy + 180);
      g.stroke();
    } else if (k === 4) {
      // 연필
      g.beginPath();
      g.moveTo(cx - 150, cy + 120);
      g.lineTo(cx + 110, cy - 140);
      g.lineTo(cx + 140, cy - 110);
      g.lineTo(cx - 120, cy + 150);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.moveTo(cx - 150, cy + 120);
      g.lineTo(cx - 175, cy + 175);
      g.lineTo(cx - 120, cy + 150);
      g.stroke();
      g.strokeRect(cx + 100, cy - 180, 40, 40);
    } else {
      // 주름 빨대와 컵
      g.beginPath();
      g.moveTo(cx - 90, cy - 40);
      g.lineTo(cx - 70, cy + 180);
      g.lineTo(cx + 70, cy + 180);
      g.lineTo(cx + 90, cy - 40);
      g.stroke();
      g.beginPath();
      g.moveTo(cx - 10, cy + 160);
      g.lineTo(cx - 10, cy - 120);
      g.quadraticCurveTo(cx - 10, cy - 170, cx + 40, cy - 170);
      g.lineTo(cx + 140, cy - 170);
      g.stroke();
      for (let q = 0; q < 5; q++) {
        g.beginPath();
        g.arc(cx + 40, cy - 120, 34 + q * 4, Math.PI, Math.PI * 1.5);
        g.stroke();
      }
    }
  }
  return tex(c);
}

// ───────── 체험: 세 탭 창 ─────────

class TabsExperience implements Experience {
  private group = new THREE.Group();
  private marker = new THREE.Group();
  private halo: THREE.Sprite | null = null;
  private lamp: THREE.Mesh | null = null;
  private path: FlowDots | null = null;
  private pulse: THREE.Mesh | null = null;
  private x: ExperienceCtx | null = null;
  private ui: LobbyTabsUI | null = null;
  private idx = 0;
  private tab: number;

  constructor(
    private lobby: InvLobby,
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
        inventors: INVENTORS,
        photos: this.lobby.photos,
        halls: INV_HALLS.map((h) => ({ id: h.id, name: h.name, short: h.short, color: h.color })),
        stationName: stationName,
        text: TABS_TEXT,
        color: INV_LOBBY_COLOR
      },
      {
        tab: (t) => this.setTab(t),
        event: (i) => this.select(i),
        inventor: (i) => this.lightHall(INVENTORS[i]?.hall ?? null, true)
      }
    );
    // 고른 자리: 켜진 작은 전구 + 빛 고리 + 위에서 내려오는 빛
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 18, 12), emissive(0xffd27a, 6));
    this.marker.add(this.lamp);
    this.halo = glowSprite(0xffc46a, 0.55, 0.9);
    this.marker.add(this.halo);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.016, 8, 48), emissive(0xffffff, 4));
    ring.rotation.x = Math.PI / 2;
    ring.name = 'ring';
    this.marker.add(ring);
    this.group.add(this.marker);
    x.kit.root.add(this.group);
    x.setOrbitLimits(1.4, 14);
    this.ui.showTab(this.tab);
    this.marker.visible = this.tab === 0;
    if (this.tab === 0) this.select(this.idx, true);
    else this.overview(1.0);
  }

  private overview(dur: number): void {
    this.clearPath();
    const narrow = (this.x?.layer.clientWidth ?? 1000) < 760;
    this.x?.focus({ pos: [0, narrow ? 6.5 : 5.6, narrow ? 12.5 : 10.5], target: [0, 2.2, 0] }, dur);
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
    const phi = slotPhi(i);
    const y = slotY(i);
    const narrow = x.layer.clientWidth < 760;
    const r = narrow ? 5.3 : 4.75;
    const cy = Math.max(1.1, Math.min(2.6, y + 0.15));
    const cam = polar(r, phi - 0.06, cy);
    const tgt = polar(2.6, phi, y + 0.02);
    x.focus({ pos: [cam.x, cam.y, cam.z], target: [tgt.x, tgt.y, tgt.z] }, first ? 1.1 : 0.8);
    const hc = hallColor(EVENTS[i]!.hall);
    const bp = bulbPos(i);
    this.lamp?.position.set(bp.x, bp.y + 0.05, bp.z);
    this.halo?.position.set(bp.x, bp.y + 0.05, bp.z);
    const ring = this.marker.getObjectByName('ring') as THREE.Mesh | undefined;
    const ip = itemPos(i);
    ring?.position.set(ip.x, ip.y + 0.01, ip.z);
    if (ring) (ring.material as THREE.MeshStandardMaterial).emissive.set(hc);
    this.lightHall(EVENTS[i]!.hall, false, polar(R_WALK, phi, 0.08));
  }

  /** 관 문까지 빛 점 길(from 이 없으면 연표 머리 판 앞). look: 카메라를 그 문 쪽으로 */
  private lightHall(id: string | null, look: boolean, from?: THREE.Vector3): void {
    this.clearPath();
    const f = id ? this.lobby.fronts.get(id) : undefined;
    const x = this.x;
    if (!f || !x) return;
    const start = from ?? new THREE.Vector3(GATE.x + 0.6, 0.08, GATE.z + 1.2);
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
    const ring = this.marker.getObjectByName('ring');
    if (ring) ring.rotation.z = t;
    if (this.halo) this.halo.material.opacity = 0.65 + 0.25 * Math.sin(t * 4);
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
    this.lamp = null;
    this.ui = null;
    this.x = null;
  }
}

/** 사진 출처 표의 「어느 전시대」: 관 전시대 이름 또는 로비 연표 카드 */
function stationName(id: string): string {
  for (const list of Object.values(INV_STATIONS)) {
    const s = list.find((x) => x.id === id);
    if (s) return s.title;
  }
  const m = /(\d+)$/.exec(id);
  const e = m ? EVENTS.find((x) => x.no === Number(m[1])) : undefined;
  return e && /^(lobby|C|L|card)/.test(id) ? `로비 연표 ${e.no} · ${e.title}` : id;
}

// ───────── 체험: 견줌 벽 ─────────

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
      if (c.draw === 'years' && c.years) {
        const row = document.createElement('div');
        row.className = 'tt-cmp-bar';
        const lab = document.createElement('span');
        lab.textContent = `${c.years[0]} → ${c.years[1]}`;
        const i = document.createElement('i');
        i.style.setProperty('--k', '100%');
        i.style.background = 'linear-gradient(90deg, #f6dd8a, #d99a1e)';
        const v = document.createElement('em');
        v.textContent = c.span ?? '';
        row.append(lab, i, v);
        li.appendChild(row);
      }
      const halls = [c.hall, c.also].filter((h): h is NonNullable<typeof h> => !!h).map((h) => INV_HALLS.find((q) => q.id === h)?.name ?? '');
      const hp = document.createElement('p');
      const hs = document.createElement('strong');
      hs.textContent = `${TABS_TEXT.hallLabel}: `;
      hp.append(hs, halls.join(' · '));
      li.appendChild(hp);
      if (c.foot) li.appendChild(noteEl(c.foot));
      list.appendChild(li);
    }
    x.panel.body.appendChild(list);
    x.panel.text(COMPARE.side, 'mk-exp-small');
    const narrow = x.layer.clientWidth < 760;
    x.focus({ pos: [-W / 2 + (narrow ? 8.5 : 6.8), narrow ? 2.8 : 3.0, CMP_Z], target: [-W / 2, narrow ? 2.8 : 3.0, CMP_Z] }, 1.0);
    x.setOrbitLimits(3, 12);
  }
  update(): void {}
  exit(): void {}
}

// ───────── 체험: 안내 로봇 ─────────

class GuideExperience implements Experience {
  constructor(
    private lobby: InvLobby,
    private robot: THREE.Object3D
  ) {}
  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.robot.name, TEXT.museum);
    x.panel.text([TEXT.robot.hello, TEXT.robot.timeline, TEXT.robot.compare, TEXT.robot.doors]);
    x.panel.text([TEXT.doors.first, TEXT.robot.pick], 'mk-exp-small');
    const list = document.createElement('div');
    list.className = 'mk-exp-halls';
    INV_HALLS.forEach((h, i) => {
      const open = isInvHallOpen(h.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.style.setProperty('--mk-hc', css(h.color));
      b.innerHTML = `<strong></strong><small></small>`;
      b.querySelector('strong')!.textContent = `${i + 1}관 · ${h.name}${open ? '' : ` · ${TEXT.soonTag}`}`;
      b.querySelector('small')!.textContent = `${h.blurb} · ${TEXT.doors.pillarLabel}: ${invHallInfo(h.id).pillar}`;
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

/** 견줌 벽 가운데 z(서쪽 벽) */
const CMP_Z = 5.4;

// ───────── 로비 ─────────

export class InvLobby implements Hall {
  readonly id = 'lobby' as const;
  readonly name = TEXT.name;
  readonly color = INV_LOBBY_COLOR;
  doors: Door[] = [];
  /** 관 id → 문 앞(열린 문·닫힌 문 모두)과 방 안쪽 방향 */
  readonly fronts = new Map<string, { x: number; z: number; ix: number; iz: number }>();
  /** 사진 표(있으면) */
  readonly photos: PhotoInfo[] = invPhotos();
  private minis: Mini[] = [];
  private kit: HallKit | null = null;
  private guide: { dots: FlowDots; until: number } | null = null;
  private updaters: ((dt: number, t: number) => void)[] = [];
  private pending: number | null = null;
  private filament: THREE.MeshStandardMaterial | null = null;
  private glow: THREE.Sprite | null = null;
  private t = 0;

  /** 띠 선반 말풍선이 고른 카드(탭 창이 열릴 때 한 번 읽는다) */
  takePending(): number | null {
    const p = this.pending;
    this.pending = null;
    return p;
  }

  build(kit: HallKit): void {
    this.kit = kit;
    const bright = kit.bright;
    const doors: DoorSpec[] = [];
    INV_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      if (isInvHallOpen(h.id)) doors.push({ to: h.id, label: h.short, kicker: `${i + 1}관`, color: h.color, wall: dw.wall, offset: dw.offset, width: DOOR_W, height: DOOR_H });
    });
    doors.push({ to: 'home', label: TEXT.exitLabel, kicker: TEXT.exitKicker, color: 0xf0dcb8, wall: 's', offset: 0, width: 2.4, height: 3.4, verb: TEXT.exitVerb });
    const room = kit.room({
      shape: 'rect',
      width: W,
      depth: D,
      height: H,
      color: INV_LOBBY_COLOR,
      color2: INV_WOOD,
      floorColor: 0x2a2219,
      wallColor: 0x2b251f,
      brightFloor: 0xd2b688,
      brightWall: 0xf3e6cf,
      doors,
      reflect: 0.3,
      tile: 1.2,
      pillarEvery: 6
    });
    this.doors = room.doors;
    for (const d of room.doors) if (d.spec.to !== 'home') this.fronts.set(d.spec.to, { x: d.front.x, z: d.front.z, ix: Math.sin(d.front.yaw), iz: Math.cos(d.front.yaw) });
    kit.shadowBudget = 2;

    const atlas = buildAtlas(bright);
    const P = new Pal();
    const statics = new THREE.Group();
    kit.root.add(statics);
    const cards = new THREE.Group();
    const woodM = P.get('lWood', () => new THREE.MeshStandardMaterial({ color: bright ? 0xc08a52 : 0x9a6a3e, roughness: 0.6, side: THREE.DoubleSide }));
    const darkWoodM = P.get('lDarkWood', () => new THREE.MeshStandardMaterial({ color: 0x5e3d22, roughness: 0.6 }));
    const brassM = P.get('iBrass', () => new THREE.MeshStandardMaterial({ color: 0xc9a04a, roughness: 0.32, metalness: 0.85 }));
    const ironM = P.get('lIron', () => darkMetal({ color: 0x2b2a28, rough: 0.4 }));
    const blackGlassM = P.get('lBlackGlass', () => new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 0.2, metalness: 0.2 }));
    const koreaM = P.get('lKorea', () => new THREE.MeshStandardMaterial({ color: INV_KOREA, roughness: 0.45, emissive: INV_KOREA, emissiveIntensity: bright ? 0.15 : 0.45 }));
    const smallGlassM = P.get('iGlass', () => new THREE.MeshStandardMaterial({ color: 0xe6f2f8, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
    const backM = P.get('tagBack', () => darkMetal({ color: 0x2a241d, rough: 0.35 }));
    const addBox = (g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, shadow = true): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = shadow;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const addRod = (g: THREE.Object3D, mat: THREE.Material, r: number, a: THREE.Vector3, b: THREE.Vector3): void => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8), mat);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      m.castShadow = true;
      g.add(m);
    };

    // ── 공방 벽: 나무 징두리(바닥 ~ 1.1 m)와 위 선반 테 — 출구 자리는 비운다 ──
    {
      const wh = 1.1;
      const t = 0.04;
      const seg = (x0: number, z0: number, x1: number, z1: number): void => {
        const len = Math.hypot(x1 - x0, z1 - z0);
        if (len < 0.05) return;
        const rot = Math.atan2(-(z1 - z0), x1 - x0);
        const g = new THREE.Group();
        addBox(g, woodM, len, wh, t, 0, wh / 2, 0, false);
        addBox(g, darkWoodM, len, 0.06, t + 0.03, 0, wh + 0.03, 0, false);
        addBox(g, darkWoodM, len, 0.1, t + 0.01, 0, 0.05, 0, false);
        g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
        g.rotation.y = rot;
        statics.add(g);
      };
      const e = 0.03;
      seg(-W / 2 + e, -D / 2, -W / 2 + e, D / 2);
      seg(W / 2 - e, -D / 2, W / 2 - e, D / 2);
      seg(-W / 2, -D / 2 + e, W / 2, -D / 2 + e);
      seg(-W / 2, D / 2 - e, -1.5, D / 2 - e);
      seg(1.5, D / 2 - e, W / 2, D / 2 - e);
    }

    // ── 전구 꼴 기둥 ──
    {
      // 바닥 받침(나무 원판 + 쇠 테)
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 0.14, 56), darkWoodM);
      plinth.position.y = 0.07;
      plinth.receiveShadow = true;
      statics.add(plinth);
      // 아래 검은 유리 마디(전구 꼭지의 절연 부분)
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(R_BASE - 0.15, R_BASE - 0.05, 0.36, 40), blackGlassM);
      ins.position.y = 0.14 + 0.18;
      statics.add(ins);
      // 나사 꼴 쇠 받침(원통 + 나선 나사산)
      const b0 = 0.5;
      const b1 = 2.78;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(R_BASE, R_BASE, b1 - b0, 56), brassM);
      base.position.y = (b0 + b1) / 2;
      base.castShadow = true;
      statics.add(base);
      const turns = 9;
      const tp: THREE.Vector3[] = [];
      for (let k = 0; k <= turns * 40; k++) {
        const a = (k / 40) * Math.PI * 2;
        tp.push(new THREE.Vector3((R_BASE + 0.01) * Math.cos(a), b0 + 0.1 + (k / (turns * 40)) * (b1 - b0 - 0.2), (R_BASE + 0.01) * Math.sin(a)));
      }
      const thread = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tp), turns * 40, 0.045, 8, false), brassM);
      statics.add(thread);
      // 목(쇠 받침 → 유리 구)
      const neck = new THREE.Mesh(
        new THREE.LatheGeometry(
          [
            [R_BASE - 0.02, b1 - 0.02],
            [R_BASE + 0.08, b1 + 0.04],
            [R_BASE + 0.1, b1 + 0.12],
            [R_BASE + 0.02, b1 + 0.16]
          ].map(([r, y]) => new THREE.Vector2(r, y)),
          48
        ),
        brassM
      );
      statics.add(neck);
      // 유리 구(배 꼴)
      const c = 4.85;
      const R = 1.9;
      const prof: THREE.Vector2[] = [new THREE.Vector2(R_BASE + 0.02, b1 + 0.14), new THREE.Vector2(R_BASE + 0.07, b1 + 0.34)];
      for (let k = 0; k <= 24; k++) {
        const a = -0.95 + (k / 24) * (Math.PI / 2 + 0.95);
        prof.push(new THREE.Vector2(Math.max(0.001, R * Math.cos(a)), c + R * Math.sin(a)));
      }
      const glassM = new THREE.MeshStandardMaterial({
        color: bright ? 0xf3f7fa : 0xfff2dc,
        roughness: 0.05,
        metalness: 0,
        transparent: true,
        opacity: bright ? 0.2 : 0.16,
        emissive: 0xffc77a,
        emissiveIntensity: bright ? 0.05 : 0.22,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const globe = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), glassM);
      globe.renderOrder = 2;
      kit.root.add(globe);
      // 안: 유리 대롱 · 이끄는 줄 둘 · 감긴 필라멘트(빛남)
      const stemTop = c - 0.25;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.16, stemTop - b1, 20), smallGlassM);
      stem.position.y = (b1 + stemTop) / 2;
      statics.add(stem);
      for (const s of [-1, 1]) addRod(statics, P.get('iSteel', () => new THREE.MeshStandardMaterial({ color: 0xbfc5cc, roughness: 0.28, metalness: 0.9 })), 0.014, new THREE.Vector3(s * 0.05, stemTop - 0.1, 0), new THREE.Vector3(s * 0.62, c + 0.2, 0));
      const fp: THREE.Vector3[] = [];
      const coil = 26;
      for (let k = 0; k <= coil * 12; k++) {
        const u = k / (coil * 12);
        const a = Math.PI - u * Math.PI;
        const bx = Math.cos(a) * 0.62;
        const by = c + 0.2 + Math.sin(a) * 0.42;
        const w = u * coil * Math.PI * 2;
        fp.push(new THREE.Vector3(bx + Math.cos(a) * Math.cos(w) * 0.035, by + Math.sin(a) * Math.cos(w) * 0.035, Math.sin(w) * 0.035));
      }
      this.filament = new THREE.MeshStandardMaterial({ color: 0xffd08a, emissive: 0xffa640, emissiveIntensity: bright ? 2.2 : 3.4, roughness: 0.4 });
      const fil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fp), coil * 12, 0.012, 6, false), this.filament);
      kit.root.add(fil);
      this.glow = glowSprite(0xffb555, 3.4, bright ? 0.35 : 0.6);
      this.glow.position.set(0, c + 0.3, 0);
      kit.root.add(this.glow);
      const light = new THREE.PointLight(0xffc98a, bright ? 18 : 30, 16, 1.6);
      light.position.set(0, c + 0.3, 0);
      kit.root.add(light);
      const pool = lightPool(3.6, 0xffc46a, bright ? 0.18 : 0.32);
      pool.position.set(0, 0.012, 0);
      kit.root.add(pool);
      kit.collider.addCircle(0, 0, R_BLOCK);
    }

    // ── 띠 선반(두 바퀴) ──
    const a0 = slotPhi(0) - STEP / 2;
    const a1 = slotPhi(EVENTS.length - 1) + STEP / 2;
    const segs = 160;
    statics.add(new THREE.Mesh(helixBand(R_IN, R_OUT, a0, a1, shelfY, SHELF_T, segs), woodM));
    // 앞 테(황동, 선반 앞면을 덮고 윗면보다 3 cm 높게)
    const lipTop = (a: number): number => shelfY(a) + 0.03;
    // 아래 바퀴는 어두운 나무, 위 바퀴는 황동 — 고리 두 개가 아니라 한 띠가 이어 감아 오르는 것이 멀리서도 보이게, 테 위에 빛 줄 하나를 처음부터 끝까지 잇는다
    const aMid = slotPhi(10) - STEP / 2;
    for (const [f, t, mat] of [
      [a0, aMid, darkWoodM],
      [aMid, a1, brassM]
    ] as const)
      statics.add(new THREE.Mesh(helixBand(R_OUT - 0.02, R_LIP - 0.015, f, t, lipTop, 0.03 + SHELF_T + 0.012, segs / 2), mat));
    kit.root.add(new THREE.Mesh(helixBand(R_OUT - 0.005, R_LIP - 0.008, a0, a1, (a) => lipTop(a) + 0.014, 0.018, segs), emissive(0xffb648, bright ? 1.5 : 2.6)));
    // 안쪽 테(낮은 나무 테)
    statics.add(new THREE.Mesh(helixBand(R_IN, R_IN + 0.03, a0, a1, (a) => shelfY(a) + 0.04, 0.04, segs), darkWoodM));
    // 우리나라 자리: 앞 테 위 붉은 띠
    EVENTS.forEach((e, i) => {
      if (!e.korea) return;
      const p = slotPhi(i);
      statics.add(new THREE.Mesh(helixBand(R_LIP - 0.016, R_LIP - 0.004, p - STEP * 0.42, p + STEP * 0.42, (a) => shelfY(a) + 0.022, 0.06, 24), koreaM));
    });
    // 받침 팔(기둥 → 선반 밑, 어두운 나무 살): 자리 사이마다 하나 — 윗부분은 선반에 묻히고 끝은 앞 테보다 한참 안쪽이라 옆에서 막대로 튀어나와 보이지 않는다
    const armIn = R_BASE - 0.05;
    const armOut = R_OUT - 0.75;
    for (let i = 0; i <= EVENTS.length; i++) {
      const p = slotPhi(i) - STEP / 2 + (i === 0 ? STEP * 0.15 : i === EVENTS.length ? -STEP * 0.15 : 0);
      const y = shelfY(p) - SHELF_T - 0.005;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(armOut - armIn, 0.05, 0.06), darkWoodM);
      arm.position.copy(polar((armIn + armOut) / 2, p, y));
      arm.rotation.y = -p;
      statics.add(arm);
    }

    // ── 자리마다: 받침판 + 소품 + 작은 전구 + 앞 테 아래 꼬리표 ──
    EVENTS.forEach((e, i) => {
      const phi = slotPhi(i);
      const y = slotY(i);
      // 받침판(윗면 y + 0.025, 비탈에 조금 묻힘)
      const ip = polar(R_ITEM, phi, y + 0.025 - 0.0225);
      const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.395, 0.045, 36), darkWoodM);
      coaster.position.copy(ip);
      coaster.receiveShadow = true;
      statics.add(coaster);
      // 소품: 앞(+x)이 바깥을 보게, 걷는 쪽(시계 방향)으로 조금 돌려
      const m = MINI[e.mini](hallColor(e.hall), P);
      m.object.rotation.y = -phi + 0.35;
      m.object.updateMatrixWorld(true);
      const bx = new THREE.Box3().setFromObject(m.object);
      const span = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z);
      const hgt = bx.max.y - bx.min.y;
      m.object.scale.multiplyScalar(Math.min(0.68 / span, 0.5 / hgt));
      m.object.updateMatrixWorld(true);
      bx.setFromObject(m.object);
      const q = itemPos(i);
      m.object.position.set(q.x - (bx.max.x + bx.min.x) / 2, q.y - bx.min.y + 0.002, q.z - (bx.max.z + bx.min.z) / 2);
      statics.add(m.object);
      this.minis.push(m);
      // 작은 전구(꺼진 것 — 고르면 체험이 그 자리에 켜진 전구를 띄운다)
      const bp = bulbPos(i);
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.035, 12), brassM);
      sock.position.set(bp.x, shelfY(phi + 0.13) + 0.03 + 0.0175, bp.z);
      statics.add(sock);
      const glb = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 10), smallGlassM);
      glb.position.set(bp.x, sock.position.y + 0.045, bp.z);
      statics.add(glb);
      // 꼬리표(앞 테 아래에 걸림, 걷는 눈높이를 보게 기울임)
      const t = tagTilt(i);
      const yaw = Math.atan2(Math.cos(phi), Math.sin(phi));
      const topY = y - SHELF_T - 0.02;
      const holder = new THREE.Group();
      holder.rotation.set(t, yaw, 0, 'YXZ');
      const up = new THREE.Vector3(0, 1, 0).applyEuler(holder.rotation);
      const c = polar(R_LIP + 0.012, phi, topY).addScaledVector(up, -TAG_H / 2);
      holder.position.copy(c);
      const tag = uvPlane(atlas.mat, atlas.uv(i), TAG_W, TAG_H);
      tag.position.z = 0.012;
      holder.add(tag);
      cards.add(holder);
      const back = new THREE.Group();
      back.position.copy(c);
      back.rotation.copy(holder.rotation);
      addBox(back, backM, TAG_W + 0.04, TAG_H + 0.04, 0.018, 0, 0, 0, false);
      statics.add(back);
      // 걸이 둘
      for (const dx of [-TAG_W / 3, TAG_W / 3]) {
        const along = new THREE.Vector3(1, 0, 0).applyEuler(holder.rotation);
        const a = c.clone().addScaledVector(up, TAG_H / 2 + 0.01).addScaledVector(along, dx);
        const b = new THREE.Vector3(a.x, y - SHELF_T + 0.005, a.z);
        if (a.distanceTo(b) > 0.012) addRod(statics, ironM, 0.006, a, b);
      }
    });

    // ── 연표 머리 판(세 탭 창 전시대) + 「여기부터」 바닥 화살표 ──
    {
      const gate = new THREE.Group();
      const gw = 2.5;
      const gh = (gw * GATE_H) / GATE_W;
      const gy = 0.75 + gh / 2;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), boardMat(gateTexture(bright), bright));
      face.position.set(0, gy, 0.03);
      face.userData.noAO = true;
      gate.add(face);
      addBox(gate, backM, gw + 0.1, gh + 0.1, 0.04, 0, gy, 0, true);
      for (const sx of [-gw / 2 + 0.2, gw / 2 - 0.2]) addBox(gate, ironM, 0.06, 0.75, 0.06, sx, 0.375, -0.02);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.1, 0.025, 0.02), emissive(INV_LOBBY_COLOR, bright ? 1.4 : 3));
      glow.position.set(0, gy - gh / 2 - 0.07, 0.03);
      gate.add(glow);
      mergeStatic(gate);
      gate.rotation.y = GATE.rot;
      kit.station({ id: 'timeline', title: TEXT.timeline.title, pos: [GATE.x, GATE.z], object: gate, pedestal: 'none', size: 1, collide: 0, reach: 2.6, bubbleY: 2.3, spot: false, verb: TEXT.timeline.verb, experience: new TabsExperience(this, 0) });
      kit.collider.addBox(GATE.x, GATE.z, gw / 2 + 0.05, 0.12, GATE.rot);
      kit.spot({ target: [GATE.x, 1.3, GATE.z], from: [GATE.x + 1.4, H - 0.3, GATE.z + 3.2], intensity: 55, angle: 0.4, color: 0xfff0dc, cone: false });
      // 바닥 화살표: 머리 판 → 첫 자리
      const p1 = polar(R_WALK - 0.2, slotPhi(0) - 0.05, 0.014);
      const arrowM = new THREE.MeshBasicMaterial({ color: INV_LOBBY_COLOR, transparent: true, opacity: bright ? 0.85 : 0.7, depthWrite: false });
      const sh = new THREE.Shape();
      sh.moveTo(0, 0.5);
      sh.lineTo(0.28, 0.1);
      sh.lineTo(0.1, 0.1);
      sh.lineTo(0.1, -0.45);
      sh.lineTo(-0.1, -0.45);
      sh.lineTo(-0.1, 0.1);
      sh.lineTo(-0.28, 0.1);
      sh.closePath();
      const arrow = new THREE.Mesh(new THREE.ShapeGeometry(sh), arrowM);
      arrow.rotation.x = -Math.PI / 2;
      // 화살 끝이 첫 자리(북쪽으로 오르는 쪽)를 가리키게
      arrow.rotation.z = Math.PI;
      arrow.position.set(p1.x, 0.014, p1.z + 0.35);
      arrow.renderOrder = 1;
      kit.root.add(arrow);
      const lab = textPlane(TEXT.timeline.start, 0.2, { size: 64, weight: 900, color: bright ? '#5a3a00' : '#ffd98a', pad: 6 });
      lab.rotation.x = -Math.PI / 2;
      lab.position.set(p1.x - 0.6, 0.016, p1.z + 0.4);
      lab.rotation.z = Math.PI / 2;
      kit.root.add(lab);
    }

    // ── 띠 선반 둘레 말풍선(자리마다 하나: 아래 바퀴는 자리 조금 앞, 위 바퀴는 조금 뒤) ──
    EVENTS.forEach((e, i) => {
      const upper = i >= 10;
      const phi = slotPhi(i) + (upper ? 0.16 : -0.16);
      const at = polar(R_WALK, phi);
      kit.addInteractable({
        id: `card:${e.no}`,
        kind: 'station',
        x: at.x,
        z: at.z,
        reach: 1.15,
        anchor: polar(R_LIP + 0.05, slotPhi(i), slotY(i) + 0.55),
        label: `연표 ${e.no} · ${e.year}`,
        action: () => {
          this.pending = i;
          kit.open('timeline');
        }
      });
    });

    // ── 문: 열린 관은 kit 문, 닫힌 관은 닫힌 문 + 「준비 중」 ──
    const facade = new THREE.Group();
    const dFrameM = darkWoodM;
    const leafM = new THREE.MeshStandardMaterial({ color: bright ? 0xa77b4f : 0x6b4a2c, roughness: 0.55 });
    const barM = brassM;
    const pedM = bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, roughness: 0.5 }) : darkMetal({ color: 0x221d18, rough: 0.3 });
    INV_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      const open = isInvHallOpen(h.id);
      const [ax, az] = dw.along;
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
        mk(fw, DOOR_H + fw, -DOOR_W / 2 - fw / 2, (DOOR_H + fw) / 2, dFrameM);
        mk(fw, DOOR_H + fw, DOOR_W / 2 + fw / 2, (DOOR_H + fw) / 2, dFrameM);
        mk(DOOR_W + fw * 2, fw, 0, DOOR_H + fw / 2, dFrameM);
        for (const sx of [-1, 1]) {
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W / 2 - 0.004, DOOR_H, 0.08), leafM);
          leaf.position.set((sx * DOOR_W) / 4, DOOR_H / 2, 0.06);
          g.add(leaf);
          // 문짝 널 무늬(세로 홈)
          for (const dx of [-0.2, 0.2]) {
            const gr = new THREE.Mesh(new THREE.BoxGeometry(0.02, DOOR_H - 0.3, 0.01), dFrameM);
            gr.position.set((sx * DOOR_W) / 4 + dx, DOOR_H / 2, 0.105);
            g.add(gr);
          }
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
        const plate = uvPlane(atlas.mat, atlas.uv(EVENTS.length + i), 2.2, (2.2 * CELL_H) / CELL_W);
        plate.position.set(0, DOOR_H + fw + 0.62, dep - 0.02);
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
          reach: 2.2,
          anchor: new THREE.Vector3(dw.x + ix * 0.6, DOOR_H * 0.62, dw.z + iz * 0.6),
          label: TEXT.soonBubble,
          action: () => {
            sfx('blip', 0.5);
            kit.toast(TEXT.soonToast(h.name), 'info', 3000);
          }
        });
        kit.minimapMarks.push({ x: fx, z: fz, color: h.color, kind: 'door' });
      }
      // 문 옆 받침 + 소품(문의 오른쪽 2.3 m)
      const px = dw.x + ax * 2.35 + ix * 1.3;
      const pz = dw.z + az * 2.35 + iz * 1.3;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.85, 40), pedM);
      ped.position.set(px, 0.425, pz);
      ped.castShadow = ped.receiveShadow = true;
      statics.add(ped);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.012, 6, 56), emissive(h.color, bright ? 2.5 : 4));
      rim.rotation.x = Math.PI / 2;
      rim.position.set(px, 0.85, pz);
      facade.add(rim);
      const mm = (DOOR_MINI[h.id] ?? Mi.miniPencil)(h.color, P);
      mm.object.rotation.y = dw.rotY - Math.PI / 2 + 0.45;
      mm.object.updateMatrixWorld(true);
      const bx = new THREE.Box3().setFromObject(mm.object);
      const span = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z, (bx.max.y - bx.min.y) * 0.75);
      mm.object.scale.multiplyScalar(1.05 / span);
      mm.object.updateMatrixWorld(true);
      bx.setFromObject(mm.object);
      mm.object.position.set(px - (bx.max.x + bx.min.x) / 2, 0.85 - bx.min.y + 0.002, pz - (bx.max.z + bx.min.z) / 2);
      statics.add(mm.object);
      this.minis.push(mm);
      kit.collider.addCircle(px, pz, 0.66);
      const pool = lightPool(1.2, h.color, 0.3);
      pool.position.set(px, 0.013, pz);
      facade.add(pool);
      // 문 옆 요약 판(문의 왼쪽 벽)
      const info = invHallInfo(h.id);
      kit.panel({
        title: h.name,
        kicker: open ? `${i + 1}관 · ${TEXT.doors.stationsLabel(info.stations)}` : `${i + 1}관 · ${TEXT.soonTag} · ${TEXT.doors.stationsLabel(info.stations)}`,
        body: [h.blurb, `${TEXT.doors.whatLabel}: ${info.what}`, `${TEXT.doors.howLabel}: ${info.how}`, `${TEXT.doors.pillarLabel}: ${info.pillar}`].join('\n'),
        color: h.color,
        width: 2.2,
        ratio: 0.9,
        pos: [dw.x - ax * 2.6 + ix * 0.06, dw.z - az * 2.6 + iz * 0.06],
        rotY: dw.rotY,
        y: 1.95
      });
      kit.spot({ target: [dw.x + ix * 0.3, 2.2, dw.z + iz * 0.3], from: [dw.x + ix * 3.2, H - 0.3, dw.z + iz * 3.2], intensity: 60, angle: 0.6, color: 0xfff0dc, cone: false });
    });
    mergeStatic(facade);
    kit.root.add(facade);

    // ── 서쪽 벽: 그때 → 지금 ──
    {
      const cw = 8.2;
      const chh = (cw * CMP_H) / CMP_W;
      const wall = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(cw, chh), boardMat(compareTexture(bright), bright, 0.8));
      face.position.set(0, 0, 0.035);
      face.userData.noAO = true;
      wall.add(face);
      wall.add(new THREE.Mesh(new THREE.BoxGeometry(cw + 0.12, chh + 0.12, 0.05), darkMetal({ color: 0x2a2620, rough: 0.35 })));
      const sx = -W / 2 + 3.0;
      wall.position.set(-W / 2 + 0.06 - sx, 2.95, 0);
      wall.rotation.y = Math.PI / 2;
      const holder = new THREE.Group();
      holder.add(wall);
      kit.station({ id: 'compare', title: COMPARE.title, pos: [sx, CMP_Z], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 3.2, bubbleY: 1.9, spot: false, verb: COMPARE.verb, experience: new CompareExperience() });
      for (const dz of [-2.8, 0, 2.8]) kit.spot({ target: [-W / 2 + 0.2, 3.0, CMP_Z + dz], from: [-W / 2 + 4.2, H - 0.2, CMP_Z + dz], intensity: 50, angle: 0.45, color: 0xfff0dc, cone: false });
    }

    // ── 북쪽 벽: 발명가 판(서쪽) · 사진 출처 판(동쪽, 사진이 있을 때) ──
    {
      const IZ = -D / 2 + 2.8;
      const iw = 6.0;
      const ih = (iw * INV_H) / INV_W;
      const inv = new THREE.Group();
      const iface = new THREE.Mesh(new THREE.PlaneGeometry(iw, ih), boardMat(inventorsTexture(bright), bright, 0.8));
      iface.position.z = 0.035;
      iface.userData.noAO = true;
      inv.add(iface);
      inv.add(new THREE.Mesh(new THREE.BoxGeometry(iw + 0.1, ih + 0.1, 0.05), darkMetal({ color: 0x2a2620, rough: 0.35 })));
      const ix = -7.6;
      inv.position.set(0, 2.75, -D / 2 + 0.06 - IZ);
      const ih2 = new THREE.Group();
      ih2.add(inv);
      kit.station({ id: 'inventors', title: BOARDS.inventors.title, pos: [ix, IZ], object: ih2, pedestal: 'none', size: 0.8, collide: 0, reach: 2.8, bubbleY: 1.7, spot: false, verb: BOARDS.inventors.verb, experience: new TabsExperience(this, 1) });
      for (const dx of [-1.6, 1.6]) kit.spot({ target: [ix + dx, 2.8, -D / 2 + 0.2], from: [ix + dx, H - 0.2, -D / 2 + 3.6], intensity: 45, angle: 0.5, color: 0xfff0dc, cone: false });

      if (this.photos.length) {
        const px = 7.6;
        const lobbyN = EVENTS.filter((e) => lobbyPhotoOf(this.photos, e)).length;
        const ph = new THREE.Group();
        const board = panelMesh({
          title: BOARDS.photos.title,
          kicker: BOARDS.photos.kicker,
          body: [BOARDS.photos.body, BOARDS.photoCount(this.photos.length, lobbyN)].join('\n'),
          color: INV_LOBBY_COLOR,
          width: 3.8,
          ratio: 0.62
        });
        board.position.set(0, 2.7, -D / 2 + 0.06 - IZ);
        ph.add(board);
        kit.station({ id: 'photos', title: BOARDS.photos.title, pos: [px, IZ], object: ph, pedestal: 'none', size: 0.8, collide: 0, reach: 2.6, bubbleY: 1.6, spot: false, verb: BOARDS.photos.verb, experience: new TabsExperience(this, 2) });
        kit.spot({ target: [px, 2.7, -D / 2 + 0.2], from: [px, H - 0.2, -D / 2 + 3.6], intensity: 45, angle: 0.5, color: 0xfff0dc, cone: false });
      }
    }

    // ── 동쪽 벽 남쪽: 나무 작업대 · 공구 · 도면 걸이 · 로비 사진 ──
    {
      const bx = W / 2 - 0.5;
      const z0 = -1.2;
      const z1 = 11.8;
      const len = z1 - z0;
      const zc = (z0 + z1) / 2;
      addBox(statics, woodM, 0.8, 0.07, len, bx, 0.9, zc);
      addBox(statics, darkWoodM, 0.7, 0.05, len - 0.2, bx, 0.25, zc);
      for (let z = z0 + 0.15; z <= z1 - 0.1; z += len / 5 - 0.06) for (const dx of [-0.32, 0.32]) addBox(statics, darkWoodM, 0.07, 0.86, 0.07, bx + dx, 0.43, z);
      // 작업대 위 공구: 바이스 · 대패 · 곱자 · 컴퍼스 · 망치 · 전등
      const steelM = P.get('iSteel', () => new THREE.MeshStandardMaterial({ color: 0xbfc5cc, roughness: 0.28, metalness: 0.9 }));
      const top = 0.935;
      {
        const z = z0 + 1.0;
        addBox(statics, ironM, 0.2, 0.12, 0.16, bx, top + 0.06, z);
        addBox(statics, ironM, 0.08, 0.1, 0.3, bx + 0.12, top + 0.13, z);
        addRod(statics, steelM, 0.01, new THREE.Vector3(bx + 0.2, top + 0.1, z - 0.15), new THREE.Vector3(bx + 0.2, top + 0.1, z + 0.15));
      }
      {
        const z = z0 + 3.2;
        addBox(statics, woodM, 0.12, 0.07, 0.42, bx - 0.05, top + 0.035, z);
        addBox(statics, darkWoodM, 0.05, 0.08, 0.06, bx - 0.05, top + 0.1, z - 0.12);
        addBox(statics, steelM, 0.08, 0.01, 0.06, bx - 0.05, top + 0.075, z + 0.02);
      }
      {
        const z = z0 + 5.6;
        addBox(statics, steelM, 0.03, 0.006, 0.5, bx - 0.15, top + 0.003, z);
        addBox(statics, steelM, 0.3, 0.006, 0.03, bx - 0.015, top + 0.003, z - 0.235);
        addRod(statics, steelM, 0.006, new THREE.Vector3(bx + 0.1, top + 0.2, z + 0.4), new THREE.Vector3(bx + 0.05, top + 0.005, z + 0.3));
        addRod(statics, steelM, 0.006, new THREE.Vector3(bx + 0.1, top + 0.2, z + 0.4), new THREE.Vector3(bx + 0.15, top + 0.005, z + 0.52));
      }
      {
        const z = z0 + 8.0;
        addRod(statics, woodM, 0.018, new THREE.Vector3(bx - 0.1, top + 0.02, z - 0.2), new THREE.Vector3(bx + 0.05, top + 0.02, z + 0.12));
        addBox(statics, ironM, 0.06, 0.06, 0.16, bx + 0.07, top + 0.03, z + 0.15).rotation.y = 0.45;
      }
      {
        // 전등(팔 + 갓 + 켜진 전구)
        // 작업대 남쪽 끝에 낮게, 갓은 벽 쪽으로 — 작업대 앞에서 전구 기둥(연표)을 볼 때 갓이 앞을 가리지 않게
        const z = z0 + 12.4;
        const lx = bx + 0.34;
        addBox(statics, ironM, 0.16, 0.02, 0.16, bx - 0.1, top + 0.01, z);
        addRod(statics, ironM, 0.012, new THREE.Vector3(bx - 0.1, top + 0.02, z), new THREE.Vector3(bx, top + 0.3, z));
        addRod(statics, ironM, 0.012, new THREE.Vector3(bx, top + 0.3, z), new THREE.Vector3(lx - 0.18, top + 0.24, z));
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.12, 20, 1, true), P.get('lShade', () => new THREE.MeshStandardMaterial({ color: 0x2f5a4a, roughness: 0.5, side: THREE.DoubleSide })));
        shade.position.set(lx - 0.16, top + 0.2, z);
        statics.add(shade);
        const lampG = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), P.get('iGlow', () => new THREE.MeshStandardMaterial({ color: 0xffc46a, emissive: 0xffa640, emissiveIntensity: 2.4, roughness: 0.4 })));
        lampG.position.set(lx - 0.16, top + 0.15, z);
        statics.add(lampG);
      }
      kit.collider.addBox(bx, zc, 0.45, len / 2 + 0.05, 0);
      // 도면 걸이(위 줄): 황동 막대 + 종이 여섯 장(집게)
      const dt = drawingsTexture();
      const dm = new THREE.MeshStandardMaterial({ map: dt, roughness: 0.85, emissive: 0xffffff, emissiveMap: dt, emissiveIntensity: bright ? 0.05 : 0.3 });
      const railY = 4.55;
      addRod(statics, brassM, 0.02, new THREE.Vector3(W / 2 - 0.12, railY, z0 + 0.2), new THREE.Vector3(W / 2 - 0.12, railY, z1 - 0.2));
      for (let k = 0; k < 6; k++) {
        const z = z0 + 1.2 + k * ((len - 2.4) / 5);
        const sheet = uvPlane(dm, [(k % 3) / 3, 1 - (Math.floor(k / 3) + 1) / 2, (k % 3 + 1) / 3, 1 - Math.floor(k / 3) / 2], 0.8, 1.0);
        sheet.position.set(W / 2 - 0.16, railY - 0.56, z);
        sheet.rotation.y = -Math.PI / 2;
        sheet.rotation.z = k % 2 ? 0.015 : -0.015;
        cards.add(sheet);
        addBox(statics, ironM, 0.04, 0.05, 0.08, W / 2 - 0.14, railY - 0.04, z);
      }
      for (const z of [z0 + 2.5, zc, z1 - 2.5]) kit.spot({ target: [W / 2 - 0.3, 1.6, z], from: [W / 2 - 4.0, H - 0.2, z], intensity: bright ? 45 : 70, angle: 0.6, color: 0xffe9c8, cone: false });
      // 로비 사진(연표 카드에 짝지은 것): 작업대 위 벽에 두 줄
      const lp = EVENTS.map((e) => ({ e, p: lobbyPhotoOf(this.photos, e) })).filter((x): x is { e: InvEvent; p: PhotoInfo } => !!x.p);
      const rimM: THREE.Material[] = [];
      const words: THREE.Mesh[] = [];
      const perRow = Math.min(9, Math.max(1, Math.ceil(lp.length / 2)));
      lp.forEach(({ e, p }, k) => {
        const row = Math.floor(k / perRow);
        if (row > 1) return;
        const col = k % perRow;
        // 세로로 긴 사진이 아래 줄과 겹치지 않게: 높이가 0.95 m 를 넘지 않도록 너비를 줄인다
        const pw = Math.min(1.0, (0.95 * (p.w ?? 4)) / (p.h ?? 3));
        const fr = photoFrame('inv', p, { width: pw, bright, frameColor: 0x8a5a32 });
        if (!fr) return;
        const z = z0 + 0.8 + (col + 0.5) * ((len - 1.6) / perRow);
        const y = row ? 1.55 : 2.75;
        fr.position.set(W / 2 - 0.08, y, z);
        fr.rotation.y = -Math.PI / 2;
        kit.root.add(fr);
        const ph = (pw * (p.h ?? 3)) / (p.w ?? 4);
        const tag = textPlane(BOARDS.photoTag(e.no, e.title), 0.07, { size: 44, weight: 800, color: bright ? '#2a1d04' : '#ffe9a8', pad: 6 });
        tag.position.set(W / 2 - 0.07, y + ph / 2 + 0.11, z);
        tag.rotation.y = -Math.PI / 2;
        const tw = (tag.geometry as THREE.PlaneGeometry).parameters.width;
        if (tw > 1.2) tag.scale.setScalar(1.2 / tw);
        kit.root.add(tag);
        // 액자 테·속 종이는 재질을 나누어 쓰고 방 붙박이와 함께, 제목·출처 글은 그림 한 장으로 모은다. 사진만 낱장
        const [frame, paper, , credit] = fr.children as THREE.Mesh[];
        [frame!, paper!].forEach((m, j) => {
          if (rimM[j]) (m.material as THREE.Material).dispose();
          m.material = rimM[j] ??= m.material as THREE.Material;
          statics.attach(m);
        });
        words.push(tag, credit!);
      });
      gatherText(words, kit.root);
    }

    // ── 남쪽 벽: 출구 양옆 도면 걸이(종이 셋씩) ──
    {
      const dt = drawingsTexture();
      const dm = new THREE.MeshStandardMaterial({ map: dt, roughness: 0.85, emissive: 0xffffff, emissiveMap: dt, emissiveIntensity: bright ? 0.05 : 0.3 });
      for (const s of [-1, 1]) {
        const xc = s * 5.2;
        const railY = 4.3;
        addRod(statics, brassM, 0.02, new THREE.Vector3(xc - 1.6, railY, D / 2 - 0.12), new THREE.Vector3(xc + 1.6, railY, D / 2 - 0.12));
        for (let k = 0; k < 3; k++) {
          const kk = (k + (s > 0 ? 3 : 0)) % 6;
          const x = xc + (k - 1) * 1.0;
          const sheet = uvPlane(dm, [(kk % 3) / 3, 1 - (Math.floor(kk / 3) + 1) / 2, (kk % 3 + 1) / 3, 1 - Math.floor(kk / 3) / 2], 0.8, 1.0);
          sheet.position.set(x, railY - 0.56, D / 2 - 0.16);
          sheet.rotation.y = Math.PI;
          cards.add(sheet);
          addBox(statics, ironM, 0.08, 0.05, 0.04, x, railY - 0.04, D / 2 - 0.14);
        }
      }
    }

    // ── 입구: 「발명이란」 판(왼쪽) · 조작법 판(오른쪽) · 바닥 띠 ──
    const entranceBoard = (x: number, z: number, rot: number, makeFace: () => THREE.Object3D, bw: number, legY: number): void => {
      const k = new THREE.Group();
      k.add(makeFace());
      const legs = [-bw / 2 + 0.2, bw / 2 - 0.2].map((sx) => addBox(k, ironM, 0.06, legY, 0.06, sx, legY / 2, -0.03));
      k.position.set(x, 0, z);
      k.rotation.y = rot;
      kit.root.add(k);
      for (const l of legs) statics.attach(l); // 다리는 방 붙박이와 함께 합친다
      kit.collider.addBox(x, z, bw / 2 + 0.05, 0.15, rot);
    };
    {
      const bw = 3.2;
      const bh = (bw * FRAME_H) / FRAME_W;
      entranceBoard(
        -6.9,
        13.2,
        0.72,
        () => {
          const g = new THREE.Group();
          const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), boardMat(frameTexture(bright), bright, 0.9));
          face.position.set(0, 0.75 + bh / 2, 0.03);
          face.userData.noAO = true;
          g.add(face);
          const back = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.1, bh + 0.1, 0.04), darkMetal({ color: 0x2a2620, rough: 0.35 }));
          back.position.set(0, 0.75 + bh / 2, 0);
          g.add(back);
          mergeStatic(g);
          return g;
        },
        bw,
        0.75
      );
      kit.spot({ target: [-6.9, 2.0, 13.2], from: [-4.8, H - 0.3, 11.2], intensity: 60, angle: 0.42, color: 0xfff0dc, cone: false });
    }
    entranceBoard(
      6.9,
      13.2,
      -0.72,
      () => {
        const board = panelMesh({ title: TEXT.controls.title, body: TEXT.controls.lines.join('\n'), kicker: TEXT.controls.kicker, color: INV_LOBBY_COLOR, width: 2.3, ratio: 0.82 });
        board.position.y = 1.85;
        return board;
      },
      2.3,
      0.95
    );
    {
      const pw = 7.6;
      const ph = (pw * PATH_H) / PATH_W;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), boardMat(pathTexture(bright), bright, 0.7));
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.014, 9.3);
      strip.userData.noAO = true;
      strip.renderOrder = 1;
      kit.root.add(strip);
    }

    // ── 안내 로봇 ──
    const robot = guideRobot(INV_LOBBY_COLOR, 0xfff2c8);
    this.minis.push(robot);
    robot.object.rotation.y = Math.PI * 0.9;
    kit.spot({ target: [3.4, 0.9, 12.4], from: [2.8, H - 0.4, 14.2], intensity: 70, angle: 0.22, cone: true, coneOpacity: 0.06 });
    kit.talk({ id: 'guide', title: TEXT.robot.name, pos: [3.4, 12.4], object: robot.object, collide: 0.45, reach: 2.2, experience: new GuideExperience(this, robot.object), bubbleY: 1.7 });

    // ── 조명: 띠 선반을 네 방향에서 비추는 빛 + 홀 ──
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      const from = polar(7.0, a, H - 0.25);
      const tg = polar(2.5, a, 1.6);
      kit.spot({ target: [tg.x, tg.y, tg.z], from: [from.x, from.y, from.z], intensity: bright ? 70 : 120, angle: 0.55, color: 0xfff0dc, cone: false, shadow: k < 2 });
    }
    kit.spot({ target: [0, 0.5, 9], from: [0.5, H - 0.2, 12], intensity: 160, angle: 0.8, cone: false });
    kit.spot({ target: [0, 0.5, -11], from: [0, H - 0.2, -8], intensity: 140, angle: 0.8, cone: false });

    kit.root.add(cards);
    mergeStatic(cards);
    // 아주 작은 조각만 있는 재질은 그림자를 드리우지 않는다(그림자 조명 둘마다 호출이 하나씩 더 든다 — 이 크기의 그림자는 보이지 않는다)
    {
      statics.updateMatrixWorld(true);
      const big = new Set<THREE.Material>();
      const small: THREE.Mesh[] = [];
      const s = new THREE.Vector3();
      statics.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || !m.castShadow) return;
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        const r = m.geometry.boundingSphere!.radius * Math.max(...m.getWorldScale(s).toArray());
        if (r > 0.13) big.add(m.material as THREE.Material);
        else small.push(m);
      });
      for (const m of small) if (!big.has(m.material as THREE.Material)) m.castShadow = false;
    }
    mergeStatic(statics);
    mergeKitPanels(kit.root, 'lobby:panels');
    mergeLobbyDoors(kit, room.doors, [facade]);
    this.updaters.push(ceilingHider(kit, H));
    kit.spawn(0, D / 2 - 1.6, Math.PI);
  }

  /** 바닥의 점 from → 문 앞 f 까지 지날 점들(전구 기둥을 가로지르면 둘레를 돌아서) */
  private route(from: THREE.Vector3, f: { x: number; z: number }): THREE.Vector3[] {
    const y = 0.08;
    const a = new THREE.Vector2(from.x, from.z);
    const b = new THREE.Vector2(f.x, f.z);
    const ab = b.clone().sub(a);
    const t = Math.max(0, Math.min(1, -a.dot(ab) / Math.max(1e-6, ab.lengthSq())));
    const near = a.clone().addScaledVector(ab, t).length();
    const pts = [new THREE.Vector3(from.x, y, from.z)];
    if (near < R_BLOCK + 0.5) {
      const R = R_WALK;
      const a0 = Math.atan2(from.z, from.x);
      const a1 = Math.atan2(f.z, f.x);
      let d = a1 - a0;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const n = Math.max(2, Math.ceil(Math.abs(d) / 0.3));
      for (let k = 0; k <= n; k++) {
        const aa = a0 + (d * k) / n;
        pts.push(new THREE.Vector3(R * Math.cos(aa), y, R * Math.sin(aa)));
      }
    } else {
      pts.push(new THREE.Vector3((from.x + f.x) / 2, y, (from.z + f.z) / 2));
    }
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
    // 필라멘트가 숨 쉬듯 은은하게
    const k = 1 + 0.06 * Math.sin(t * 1.3) + 0.03 * Math.sin(t * 3.7);
    if (this.filament) this.filament.emissiveIntensity = (this.kit?.bright ? 2.2 : 3.4) * k;
    if (this.glow) this.glow.material.opacity = (this.kit?.bright ? 0.35 : 0.6) * k;
    if (this.guide) {
      this.guide.dots.update(dt);
      if (t > this.guide.until) this.clearGuide();
    }
  }

  dispose(): void {
    this.clearGuide();
    this.minis = [];
    this.updaters = [];
    this.filament = null;
    this.glow = null;
    this.kit = null;
  }
}

export function createInvLobby(): Hall {
  return new InvLobby();
}
