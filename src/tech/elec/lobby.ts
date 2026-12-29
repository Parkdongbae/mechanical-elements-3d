/// <reference types="vite/client" />
// 전기·전자 박물관 로비(docs/tech-text/elec/lobby.md, 판정 docs/tech-text/elec/_rulings.md — 특히 16·25).
// 다른 기술 박물관 로비와 같은 틀(네모 홀, 남쪽 = 입구)에 「큰 회로판」 꼴을 입혔다.
//  - 방의 주인공: **큰 회로판**(판정 16). 짙은 초록 회로판이 바닥 가운데(x −8.6~9.6, z −14~4.4)를 덮고 북쪽 벽(높이 0~6.4)으로 이어진다.
//    그 위의 구리 길(폭 0.3 m, 바닥에서 높이 차 없음 · 충돌 없음)은 한 줄로 닫힌 고리다:
//    전지 + → 스위치 → 사건 1~8(바닥, 세 줄 지그재그) → 벽 아래 줄 9~12 → 벽 가운데 줄 13~15 → 벽 맨 위 16(흰빛 발광 다이오드 전등) →
//    벽 동쪽 끝으로 내려와 바닥 동쪽 가장자리를 지나 → 전지 − → 전지 안을 지나 다시 + (끊긴 곳 없이, 한 방향으로).
//    길의 모든 마디는 x·y·z 가운데 하나만 바뀌는 곧은 토막이고, 서로 닿지 않는다(검증 훅 window.__elecCircuit 이 잰다).
//  - 빛 알갱이: 고리 위를 같은 간격으로 도는 점의 묶음(FlowDots = THREE.Points 하나, 그리기 호출 1). 수는 처음에 정해지고 바뀌지 않는다.
//    스위치(큰 손잡이)를 누르면 칼날이 들려 회로가 열리고 → 알갱이가 그 자리에 멈추고, 전등과 구리 길의 빛이 꺼진다. 다시 누르면 흐른다.
//  - 사건 16개는 부품처럼 길 위에 놓인다: 바닥은 구리 테 받침 + 소품 + 앞쪽 비스듬한 꼬리표 받침(막대 없이 한 덩어리),
//    벽은 벽에 붙은 선반 + 소품 + 선반 아래 꼬리표. 우리나라 사건(9·10·15)은 붉은 테와 「우리나라」 띠.
//  - 입구(남쪽 벽): 「전기와 전자란」 판과 조작법 판을 벽에 붙였다(방 가운데를 가리지 않게). 바닥: 큰 회로판 안내 글 · 「네 개의 관」 띠 · 안내 로봇.
//  - 문: 서쪽 벽 1관(남쪽 z 3)·2관(북쪽 z −8), 동쪽 벽 3관(북쪽)·4관(남쪽). 문마다 안쪽에 소품 받침, 바깥쪽에 요약 판, 둘을 잇는 관 색 바닥 띠 —
//    두 문을 11 m 떨어뜨려 이웃 문의 것과 섞이지 않게 했다. 열리지 않은 관은 닫힌 문 + 「준비 중」(눌러도 안내 글만).
//  - 서쪽 벽 남쪽: 「그때 → 지금」 견줌 벽 세 칸(판정 17·25 — 그림 견줌만). 동쪽 벽 남쪽: 사람과 한 일 판(12줄, 초상 없음).
//    남쪽 벽 동편: 사진 출처 판·로비 사진(사진이 있을 때 — 사진마다 칸 너비·높이 안에 들게 줄인다).
// 사진 표(src/tech/elec/photos.ts)는 다른 작업자가 만든다 — 파일이 없거나 비어 있으면 사진 자리를 건너뛰고, 파일이 생기면 저절로 읽는다(import.meta.glob).

import * as THREE from 'three';
import type { Experience, ExperienceCtx, Hall } from '../../musk/types';
import type { HallKit, Interactable } from '../../musk/kit/hallkit';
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
import { ELEC_BOARD, ELEC_HALLS, ELEC_KOREA, ELEC_LOBBY_COLOR, ELEC_STATIONS, elecHallInfo, isElecHallOpen } from './registry';
import { BOARDS, CHAIN, COMPARE, EVENTS, PEOPLE, TABS_TEXT, TEXT, type CompareCell, type ElecEvent, type MiniKey } from './lobbyData';
import * as Mi from './minis';
import { EM, Pal } from './minis';

// ───────── 사진 표(있으면) ─────────

const photoMods = import.meta.glob<Record<string, unknown>>('./photos.ts', { eager: true });
const isPhoto = (v: unknown): v is PhotoInfo => !!v && typeof v === 'object' && typeof (v as PhotoInfo).id === 'string' && typeof (v as PhotoInfo).file === 'string';
/** photos.ts 가 내보낸 사진 배열(이름과 상관없이 첫 배열). 없으면 빈 배열 */
function elecPhotos(): PhotoInfo[] {
  for (const m of Object.values(photoMods))
    for (const v of Object.values(m ?? {})) if (Array.isArray(v) && v.length && v.every(isPhoto)) return (v as PhotoInfo[]).filter((p) => licenseOk(p.license));
  return [];
}
/**
 * 연표 카드 번호 → 로비에 거는 사진 id. 사진 표는 관 전시대별이라, 카드가 말하는 바로 그 물건·장소가 찍힌 것만 고른다
 * (이극관 카드에 삼극관 사진, 탄소 필라멘트 카드에 탄탈럼 전구 사진처럼 다른 물건은 짝짓지 않는다).
 */
const CARD_PHOTO: Record<number, string> = {
  1: 'spark-static-leyden-jar-1',
  2: 'spark-volta-pile-replica',
  9: 'spark-korea-geoncheonggung-view',
  12: 'semi-transistor-replica-1',
  13: 'semi-ic-replica-ic',
  14: 'semi-led-red-led'
};
const lobbyPhotoOf = (list: PhotoInfo[], e: ElecEvent): PhotoInfo | undefined => list.find((p) => p.id === CARD_PHOTO[e.no]);

// ───────── 방 치수 ─────────
const W = 24;
const D = 28;
const H = 7.4;
/** 북쪽 벽 z */
const WALL_Z = -D / 2;
/** 문 */
const DOOR_W = 2.6;
const DOOR_H = 3.6;
/** 문 자리 z: 남쪽 문(1관·4관), 북쪽 문(2관·3관) */
const DOOR_ZS = 3.0;
const DOOR_ZN = -8.0;

// ───────── 큰 회로판 치수 ─────────
/** 회로판 가장자리(바닥 x·z, 벽 높이) */
const BX0 = -8.6;
const BX1 = 9.6;
const BZ1 = 4.4;
const BY1 = 6.4;
/** 구리 길 폭 · 바닥 높이 · 벽 앞 띄움 */
const TW = 0.3;
const TRACE_Y = 0.016;
const TRACE_WZ = WALL_Z + 0.032;
/** 빛 알갱이가 지나는 높이(바닥) · 벽 앞 거리 */
const PF = 0.07;
const PWZ = WALL_Z + 0.07;
/** 전지(가운데 z · 길이 · 반지름 · 축 높이 · 단자 다리 x) */
const BAT_Z = 3.2;
const BAT_L = 2.2;
const BAT_R = 0.42;
const BAT_Y = 0.55;
const LEAD_X = 1.35;
/** 바닥 세 줄 z · 벽 세 줄 높이 */
const ROW1 = BAT_Z;
const ROW2 = -2.0;
const ROW3 = -7.4;
const WROW1 = 1.6;
const WROW2 = 3.6;
const WROW3 = 5.5;
/** 꺾는 곳 x */
const XW = -7.6;
const XE2 = 6.0;
const XW1 = 7.8;
const XW2 = -6.2;
const XR = 9.0;
/** 스위치 x */
const SW_X = -2.6;

/** 고리(빛 알갱이 길). 처음 점 = 전지 + 다리 꼭대기, 마지막 점 = 처음 점(닫힘) */
const LOOP: THREE.Vector3[] = [
  [-LEAD_X, BAT_Y, BAT_Z],
  [-LEAD_X, PF, BAT_Z],
  [XW, PF, ROW1],
  [XW, PF, ROW2],
  [XE2, PF, ROW2],
  [XE2, PF, ROW3],
  [XW, PF, ROW3],
  [XW, PF, PWZ],
  [XW, WROW1, PWZ],
  [XW1, WROW1, PWZ],
  [XW1, WROW2, PWZ],
  [XW2, WROW2, PWZ],
  [XW2, WROW3, PWZ],
  [XR, WROW3, PWZ],
  [XR, PF, PWZ],
  [XR, PF, BAT_Z],
  [LEAD_X, PF, BAT_Z],
  [LEAD_X, BAT_Y, BAT_Z],
  [-LEAD_X, BAT_Y, BAT_Z]
].map(([x, y, z]) => new THREE.Vector3(x, y, z));

/** 사건 자리: 바닥(wall false) = 바닥 x·z, 벽(wall true) = 벽 x·높이 */
interface Slot {
  wall: boolean;
  x: number;
  /** 바닥이면 z, 벽이면 높이 */
  v: number;
}
const SLOTS: Slot[] = [
  { wall: false, x: -4.6, v: ROW1 },
  { wall: false, x: -6.5, v: ROW1 },
  { wall: false, x: -4.8, v: ROW2 },
  { wall: false, x: -0.8, v: ROW2 },
  { wall: false, x: 3.2, v: ROW2 },
  { wall: false, x: 3.2, v: ROW3 },
  { wall: false, x: -0.6, v: ROW3 },
  { wall: false, x: -4.4, v: ROW3 },
  { wall: true, x: -5.4, v: WROW1 },
  { wall: true, x: -1.8, v: WROW1 },
  { wall: true, x: 1.8, v: WROW1 },
  { wall: true, x: 5.4, v: WROW1 },
  { wall: true, x: 6.7, v: WROW2 },
  { wall: true, x: 3.6, v: WROW2 },
  { wall: true, x: -3.6, v: WROW2 },
  { wall: true, x: 0, v: WROW3 }
];
/** 사건 자리의 고리 위 점 */
const slotPoint = (s: Slot): THREE.Vector3 => (s.wall ? new THREE.Vector3(s.x, s.v, PWZ) : new THREE.Vector3(s.x, PF, s.v));

/** 바닥 받침(구리 테 판) 크기 · 소품 최대 크기 · 꼬리표 너비 */
const PAD = 1.3;
const PAD_H = 0.12;
/** 받침 위 소품 단의 높이 — 앞쪽 꼬리표(뒤 끝 0.62 m)에 납작한 소품이 가리지 않게 올린다 */
const PLINTH_H = 0.46;
const PROP_F = 1.0;
const FTAG_W = 1.5;
/** 벽 선반 너비·깊이·두께 · 벽 소품 최대 크기 · 벽 꼬리표 너비 */
const SHELF_W = 1.0;
const SHELF_D = 0.5;
const SHELF_T = 0.09;
const PROP_W = 0.85;
const WTAG_W = 1.7;
/** 꼬리표 비율(아틀라스 칸 640 × 300) */
const CELL_W = 640;
const CELL_H = 300;
const TAG_K = CELL_H / CELL_W;

/** 고리: 마디마다 누적 길이, 길이에 고르게 맞춘 점, 점 → 고리 위 자리 */
class Loop extends THREE.Curve<THREE.Vector3> {
  readonly cum: number[] = [0];
  readonly total: number;
  constructor(readonly pts: THREE.Vector3[]) {
    super();
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1]! + pts[i]!.distanceTo(pts[i - 1]!));
    this.total = this.cum[this.cum.length - 1]!;
  }
  override getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const s = (((t % 1) + 1) % 1) * this.total;
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i]! < s) i++;
    const a = this.pts[i - 1]!;
    const b = this.pts[i]!;
    const seg = this.cum[i]! - this.cum[i - 1]!;
    return target.copy(a).lerp(b, seg > 0 ? (s - this.cum[i - 1]!) / seg : 0);
  }
  override getPointAt(u: number, target = new THREE.Vector3()): THREE.Vector3 {
    return this.getPoint(u, target);
  }
  override getLength(): number {
    return this.total;
  }
  /** 점 p 에서 고리까지 가장 가까운 거리와 그 자리의 누적 길이 */
  locate(p: THREE.Vector3): { d: number; s: number } {
    let best = { d: Infinity, s: 0 };
    const ab = new THREE.Vector3();
    const ap = new THREE.Vector3();
    for (let i = 1; i < this.pts.length; i++) {
      const a = this.pts[i - 1]!;
      ab.subVectors(this.pts[i]!, a);
      const L2 = ab.lengthSq();
      const k = L2 > 0 ? THREE.MathUtils.clamp(ap.subVectors(p, a).dot(ab) / L2, 0, 1) : 0;
      const q = a.clone().addScaledVector(ab, k);
      const d = q.distanceTo(p);
      if (d < best.d) best = { d, s: this.cum[i - 1]! + k * Math.sqrt(L2) };
    }
    return best;
  }
}
const CIRCUIT = new Loop(LOOP);

const hallColor = (id: string | null | undefined): number => ELEC_HALLS.find((h) => h.id === id)?.color ?? ELEC_LOBBY_COLOR;
const eventColor = (e: ElecEvent): number => (e.korea ? ELEC_KOREA : hallColor(e.hall));

/** 문 i(0~3)의 벽·자리: 1관 서쪽 벽 남쪽, 2관 서쪽 벽 북쪽, 3관 동쪽 벽 북쪽, 4관 동쪽 벽 남쪽 */
function doorWall(i: number): { wall: Wall; offset: number; x: number; z: number; rotY: number; inward: [number, number] } {
  const west = i < 2;
  const rotY = west ? Math.PI / 2 : -Math.PI / 2;
  const z = i === 0 || i === 3 ? DOOR_ZS : DOOR_ZN;
  return { wall: west ? 'w' : 'e', offset: z, x: west ? -W / 2 : W / 2, z, rotY, inward: [Math.sin(rotY), Math.cos(rotY)] };
}

const MINI: Record<Exclude<MiniKey, 'lamp'>, (c: number, P: Pal) => Mini> = {
  leyden: Mi.miniLeyden,
  volta: Mi.miniVolta,
  compass: Mi.miniCompass,
  zigzag: Mi.miniZigzag,
  coils: Mi.miniCoils,
  carbonBulb: Mi.miniCarbonBulb,
  dynamo: Mi.miniDynamo,
  transformer: Mi.miniTransformer,
  palaceLamp: Mi.miniPalaceLamp,
  tram: Mi.miniTram,
  tube: Mi.miniTube,
  transistor: Mi.miniTransistor,
  chip: Mi.miniChip,
  redLed: Mi.miniRedLed,
  assembly: Mi.miniAssembly
};
const DOOR_MINI: Record<string, (c: number, P: Pal) => Mini> = { spark: Mi.miniCrank, semi: Mi.miniTube, parts: Mi.miniResistor, bench: Mi.miniBreadboard };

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
/** 머리글 강조색(밝은 화면은 짙은 구리, 어두운 화면은 밝은 구리) */
const accent = (bright: boolean): string => (bright ? '#8a4512' : '#f2a868');

/** 판 그림을 비추는 재질. 밝은 전시장에서는 조명이 겹쳐 검은 글까지 하얗게 뜨므로 조명을 받지 않는 재질로, 어두운 전시장에서는 스스로 빛나게 */
function boardMat(t: THREE.Texture, bright: boolean, k = 1): THREE.Material {
  if (bright) return new THREE.MeshBasicMaterial({ map: t, color: 0xf2f2f2 });
  return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.75 * k, roughness: 0.65 });
}
/** 판 테두리(종이 바탕 + 구리빛 테) */
function boardFrame(g: CanvasRenderingContext2D, w: number, h: number, bright: boolean): void {
  g.fillStyle = bright ? '#fbf8f1' : '#141a17';
  roundRect(g, 0, 0, w, h, 30);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = hex(ELEC_LOBBY_COLOR);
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

// ───────── 아틀라스(꼬리표 16 + 닫힌 문 이름판 4) ─────────

const ATLAS_COLS = 6;
const ATLAS_ROWS = 4;

interface Atlas {
  mat: THREE.Material;
  uv(k: number): [number, number, number, number];
}

function buildAtlas(bright: boolean): Atlas {
  const AW = CELL_W * ATLAS_COLS;
  const AH = CELL_H * ATLAS_ROWS;
  const [c, g] = canvas(AW, AH);
  const ink = bright ? '#10140f' : '#f6f8f2';
  const paper = bright ? '#fbfcf7' : '#18201b';
  const cell = (k: number): [number, number] => [(k % ATLAS_COLS) * CELL_W, Math.floor(k / ATLAS_COLS) * CELL_H];
  g.textBaseline = 'top';
  EVENTS.forEach((e, k) => {
    const [x, y] = cell(k);
    const col = eventColor(e);
    g.fillStyle = paper;
    roundRect(g, x + 6, y + 6, CELL_W - 12, CELL_H - 12, 26);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = hex(col);
    roundRect(g, x + 9, y + 9, CELL_W - 18, CELL_H - 18, 23);
    g.stroke();
    const band = new THREE.Color(col).multiplyScalar(bright ? 0.78 : 0.7);
    g.fillStyle = `#${band.getHexString()}`;
    roundRect(g, x + 9, y + 9, CELL_W - 18, 100, 23);
    g.fill();
    g.fillRect(x + 9, y + 64, CELL_W - 18, 45);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(x + 66, y + 59, 38, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#10140f';
    g.textAlign = 'center';
    g.font = `900 48px ${FONT}`;
    g.fillText(String(e.no), x + 66, y + 36);
    g.textAlign = 'left';
    let right = x + CELL_W - 26;
    if (e.korea) {
      g.font = `900 32px ${FONT}`;
      const tw = g.measureText(TABS_TEXT.koreaTag).width + 30;
      g.fillStyle = '#ffffff';
      roundRect(g, right - tw, y + 34, tw, 50, 25);
      g.fill();
      g.fillStyle = '#8e1f14';
      g.fillText(TABS_TEXT.koreaTag, right - tw + 15, y + 43);
      right -= tw + 12;
    }
    const ys = fitFont(g, e.year, 900, 58, right - (x + 120), 30);
    g.fillStyle = '#ffffff';
    g.fillText(e.year, x + 120, y + 30 + (58 - ys) / 2);
    g.fillStyle = ink;
    let s = 66;
    let lines: string[] = [];
    for (; s >= 40; s -= 2) {
      g.font = `900 ${s}px ${FONT}`;
      lines = wrapText(g, e.tag, CELL_W - 60);
      if (lines.length <= 2 && lines.every((l) => g.measureText(l).width <= CELL_W - 60)) break;
    }
    const lh = s * 1.16;
    const top = y + 116 + (CELL_H - 116 - 16 - lines.length * lh) / 2;
    g.textAlign = 'center';
    lines.slice(0, 2).forEach((l, j) => g.fillText(l, x + CELL_W / 2, top + j * lh));
    g.textAlign = 'left';
  });
  ELEC_HALLS.forEach((h, i) => {
    const [x, y] = cell(EVENTS.length + i);
    g.fillStyle = '#17201b';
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
  const t = tex(c);
  const mat = boardMat(t, bright, 0.5);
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

/** 회로판 바탕(바닥 또는 벽): 짙은 초록 · 옅은 격자 · 흰 테두리 선 · 모서리 구멍 · 부품 자리 흰 선 · 흐르는 쪽 화살표. 글자 없음 */
function boardTexture(bright: boolean, wall: boolean): THREE.CanvasTexture {
  const bw = BX1 - BX0;
  const bh = wall ? BY1 : BZ1 - WALL_Z;
  const PX = 110;
  const [c, g] = canvas(Math.round(bw * PX), Math.round(bh * PX));
  const base = new THREE.Color(ELEC_BOARD);
  if (bright) base.lerp(new THREE.Color(0x4f9a6e), 0.45);
  g.fillStyle = `#${base.getHexString()}`;
  g.fillRect(0, 0, c.width, c.height);
  const px = (x: number): number => (x - BX0) * PX;
  const py = (v: number): number => (wall ? (BY1 - v) * PX : (v - WALL_Z) * PX);
  g.strokeStyle = bright ? 'rgba(255,255,255,0.12)' : 'rgba(160,230,190,0.07)';
  g.lineWidth = 2;
  for (let x = Math.ceil(BX0); x <= BX1; x += 1) {
    g.beginPath();
    g.moveTo(px(x), 0);
    g.lineTo(px(x), c.height);
    g.stroke();
  }
  for (let v = 0; v <= bh; v += 1) {
    g.beginPath();
    g.moveTo(0, v * PX);
    g.lineTo(c.width, v * PX);
    g.stroke();
  }
  const silk = bright ? 'rgba(255,255,255,0.85)' : 'rgba(235,245,238,0.6)';
  g.strokeStyle = silk;
  g.lineWidth = 6;
  g.strokeRect(0.25 * PX, 0.25 * PX, c.width - 0.5 * PX, c.height - 0.5 * PX);
  for (const [cx, cy] of [
    [0.6, 0.6],
    [bw - 0.6, 0.6],
    [0.6, bh - 0.6],
    [bw - 0.6, bh - 0.6]
  ] as const) {
    g.fillStyle = bright ? '#d9e4dc' : '#0b0f0d';
    g.beginPath();
    g.arc(cx * PX, cy * PX, 0.16 * PX, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = hex(ELEC_LOBBY_COLOR);
    g.stroke();
  }
  g.strokeStyle = silk;
  g.lineWidth = 5;
  SLOTS.forEach((s) => {
    if (s.wall !== wall) return;
    if (wall) {
      const th = WTAG_W * TAG_K;
      // 위 줄의 선 아래 끝(v − 1.12)과 아래 줄의 선 위 끝(v + 0.85)이 겹치지 않는다
      g.strokeRect(px(s.x - WTAG_W / 2 - 0.1), py(s.v + 0.85), (WTAG_W + 0.2) * PX, (0.85 + 0.2 + th + 0.12) * PX);
    } else g.strokeRect(px(s.x - PAD / 2 - 0.12), py(s.v - PAD / 2 - 0.12), (PAD + 0.24) * PX, (PAD + 0.24 + 0.75) * PX);
  });
  // 흐르는 쪽 화살표(구리 길 옆, 2 m 마다)
  g.fillStyle = silk;
  for (let i = 1; i < LOOP.length; i++) {
    const a = LOOP[i - 1]!;
    const b = LOOP[i]!;
    const onWall = Math.abs(a.z - PWZ) < 1e-6 && Math.abs(b.z - PWZ) < 1e-6 && (a.y > PF + 1e-6 || b.y > PF + 1e-6);
    const onFloor = Math.abs(a.y - PF) < 1e-6 && Math.abs(b.y - PF) < 1e-6;
    if ((wall && !onWall) || (!wall && !onFloor)) continue;
    const ax = px(a.x);
    const ay = wall ? py(a.y) : py(a.z);
    const bx = px(b.x);
    const by = wall ? py(b.y) : py(b.z);
    const len = Math.hypot(bx - ax, by - ay);
    const dir = Math.atan2(by - ay, bx - ax);
    for (let d = 1.2 * PX; d < len - 0.8 * PX; d += 2.0 * PX) {
      const cx = ax + ((bx - ax) * d) / len;
      const cy = ay + ((by - ay) * d) / len;
      // 부품 자리(받침·꼬리표)에 걸리는 화살표는 그리지 않는다
      if (SLOTS.some((s) => s.wall === wall && Math.abs(cx - px(s.x)) < 1.2 * PX && Math.abs(cy - py(s.v)) < 0.6 * PX)) continue;
      const ox = -Math.sin(dir) * 0.36 * PX;
      const oy = Math.cos(dir) * 0.36 * PX;
      g.save();
      g.translate(cx + ox, cy + oy);
      g.rotate(dir);
      g.beginPath();
      g.moveTo(0.16 * PX, 0);
      g.lineTo(-0.1 * PX, -0.11 * PX);
      g.lineTo(-0.04 * PX, 0);
      g.lineTo(-0.1 * PX, 0.11 * PX);
      g.closePath();
      g.fill();
      g.restore();
    }
  }
  return tex(c);
}

/** 「전기와 전자란」 판 2000 × 1400 */
const FRAME_W = 2000;
const FRAME_H = 1400;
function frameTexture(bright: boolean): THREE.CanvasTexture {
  const F = TEXT.frame;
  const [c, g] = canvas(FRAME_W, FRAME_H);
  const ink = bright ? '#10140f' : '#f6f8f2';
  const sub = bright ? '#26302a' : '#dfe8e2';
  boardFrame(g, FRAME_W, FRAME_H, bright);
  g.textBaseline = 'top';
  g.font = `800 36px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(F.kicker, 80, 56);
  g.font = `900 96px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.title, 80, 102);
  g.font = `700 50px ${FONT}`;
  let y = 232;
  for (const line of F.lines) y = para(g, line, 80, y, FRAME_W - 160, 66) + 14;
  y += 8;
  const gap = 34;
  const kw = (FRAME_W - 160 - gap * 2) / 3;
  const kh = 320;
  const boxAt = (k: number, title: string, color: number): number => {
    const x = 80 + k * (kw + gap);
    g.fillStyle = bright ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
    roundRect(g, x, y, kw, kh, 22);
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = hex(color);
    roundRect(g, x, y, kw, kh, 22);
    g.stroke();
    g.font = `900 50px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(title, x + 30, y + 26);
    return x;
  };
  F.dc.forEach((d, k) => {
    const x = boxAt(k, d.name, k ? 0x2a8fa8 : 0xd88a2a);
    g.font = `700 40px ${FONT}`;
    g.fillStyle = sub;
    para(g, d.what, x + 30, y + 104, kw - 60, 54, 4);
  });
  {
    const x = boxAt(2, F.safetyTitle, ELEC_KOREA);
    g.font = `700 40px ${FONT}`;
    g.fillStyle = sub;
    para(g, F.safety, x + 30, y + 104, kw - 60, 54, 4);
  }
  y += kh + 40;
  g.font = `800 42px ${FONT}`;
  g.fillStyle = ink;
  para(g, F.halls, 80, y, FRAME_W - 160, 56, 2);
  return tex(c);
}

/** 바닥 안내 글 「큰 회로판」 2400 × 760 */
const GUIDE_W = 2400;
const GUIDE_H = 760;
function guideTexture(bright: boolean): THREE.CanvasTexture {
  const B = TEXT.board;
  const [c, g] = canvas(GUIDE_W, GUIDE_H);
  g.fillStyle = bright ? 'rgba(251,252,247,0.96)' : 'rgba(18,24,20,0.94)';
  roundRect(g, 0, 0, GUIDE_W, GUIDE_H, 40);
  g.fill();
  g.lineWidth = 10;
  g.strokeStyle = hex(ELEC_LOBBY_COLOR);
  roundRect(g, 6, 6, GUIDE_W - 12, GUIDE_H - 12, 36);
  g.stroke();
  g.textBaseline = 'top';
  g.font = `900 70px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(B.title, 70, 50);
  g.font = `700 44px ${FONT}`;
  g.fillStyle = bright ? '#10140f' : '#f6f8f2';
  let y = 160;
  for (const l of B.lines) y = para(g, l, 70, y, GUIDE_W - 140, 58, 3) + 14;
  return tex(c);
}

/** 바닥 띠 「네 개의 관」 3000 × 440 */
const PATH_W = 3000;
const PATH_H = 440;
function pathTexture(bright: boolean): THREE.CanvasTexture {
  const P = TEXT.path;
  const [c, g] = canvas(PATH_W, PATH_H);
  g.fillStyle = bright ? 'rgba(251,252,247,0.96)' : 'rgba(18,24,20,0.94)';
  roundRect(g, 0, 0, PATH_W, PATH_H, 40);
  g.fill();
  g.textBaseline = 'top';
  g.font = `900 46px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(P.title, 60, 30);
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
    g.fillStyle = bright ? '#10140f' : '#ffffff';
    fitFont(g, cl.name, 900, 44, cw - 130, 28);
    g.fillText(cl.name, x + 110, y + 34);
    g.font = `700 32px ${FONT}`;
    g.fillStyle = bright ? '#26302a' : '#dfe8e2';
    para(g, cl.line, x + 30, y + 116, cw - 60, 42, 3);
    g.font = `800 30px ${FONT}`;
    g.fillStyle = bright ? new THREE.Color(col).multiplyScalar(0.7).getStyle() : hex(col);
    g.fillText(`→ ${ELEC_HALLS.find((h) => h.id === cl.hall)?.name ?? ''}`, x + 30, y + 248);
    if (k < n - 1) {
      const ax = x + cw + gap / 2;
      g.fillStyle = bright ? '#10140f' : '#ffffff';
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

/** 벽 위 머리판 「전기가 걸어온 길」 2300 × 500 */
const HEAD_W = 2300;
const HEAD_H = 500;
function headTexture(bright: boolean): THREE.CanvasTexture {
  const T = TEXT.timeline;
  const [c, g] = canvas(HEAD_W, HEAD_H);
  boardFrame(g, HEAD_W, HEAD_H, bright);
  g.textBaseline = 'top';
  g.font = `800 40px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(`큰 회로판 연표 · 사건 ${EVENTS.length}가지`, 70, 44);
  g.font = `900 120px ${FONT}`;
  g.fillStyle = bright ? '#10140f' : '#ffffff';
  g.fillText(T.wall, 70, 98);
  g.font = `700 58px ${FONT}`;
  g.fillStyle = bright ? '#26302a' : '#dfe8e2';
  para(g, T.sub, 70, 256, HEAD_W - 140, 74, 3);
  return tex(c);
}
/** 벽 위 보기판(우리나라 · 관 색 · 빛 알갱이) 2200 × 500 */
const LEG_W = 2200;
function legendTexture(bright: boolean): THREE.CanvasTexture {
  const T = TEXT.timeline;
  const [c, g] = canvas(LEG_W, HEAD_H);
  boardFrame(g, LEG_W, HEAD_H, bright);
  g.textBaseline = 'top';
  const ink = bright ? '#10140f' : '#ffffff';
  const item = (yy: number, color: number, label: string, dot = false): void => {
    g.fillStyle = hex(color);
    if (dot) {
      g.beginPath();
      g.arc(105, yy + 30, 26, 0, Math.PI * 2);
      g.fill();
    } else {
      roundRect(g, 70, yy + 4, 70, 52, 14);
      g.fill();
    }
    fitFont(g, label, 800, 66, LEG_W - 240, 28);
    g.fillStyle = ink;
    g.fillText(label, 170, yy - 4);
  };
  item(52, ELEC_KOREA, T.legendKorea);
  item(152, hallColor('spark'), `→ ${ELEC_HALLS.find((h) => h.id === 'spark')?.name ?? ''} (1~10)`);
  item(252, hallColor('semi'), `→ ${ELEC_HALLS.find((h) => h.id === 'semi')?.name ?? ''} (11~16)`);
  item(352, 0xffc23a, T.legendDots, true);
  return tex(c);
}

// ── 견줌 그림(벽 그림과 창 그림이 같은 함수를 쓴다) ──

/** 그때(now=false) / 지금(now=true) 그림 한 장을 (x, y, w, h) 안에 그린다. 글자 없음(건전지의 +·− 기호만) */
function drawPicture(g: CanvasRenderingContext2D, kind: CompareCell['draw'], now: boolean, x: number, y: number, w: number, h: number, bright: boolean): void {
  const cx = x + w / 2;
  g.save();
  g.lineWidth = Math.max(3, w * 0.012);
  g.strokeStyle = bright ? '#2a2a2a' : '#e8e8e8';
  if (kind === 'battery') {
    if (!now) {
      const bw = w * 0.36;
      const top = y + h * 0.12;
      const bot = y + h * 0.86;
      g.fillStyle = '#6b4526';
      g.fillRect(cx - bw * 0.75, bot, bw * 1.5, h * 0.06);
      g.fillRect(cx - bw * 0.65, top - h * 0.05, bw * 1.3, h * 0.04);
      const n = 15;
      const hh = (bot - top) / n;
      const cols = ['#9aa3ab', '#d8c7a0', '#c87533'];
      for (let k = 0; k < n; k++) {
        g.fillStyle = cols[k % 3]!;
        g.fillRect(cx - bw / 2, bot - (k + 1) * hh + 1, bw, hh - 2);
      }
      g.strokeStyle = 'rgba(160,200,215,0.9)';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(cx + s * bw * 0.62, top - h * 0.01);
        g.lineTo(cx + s * bw * 0.62, bot);
        g.stroke();
      }
    } else {
      const bw = w * 0.62;
      const bh = h * 0.3;
      const by = y + h * 0.36;
      g.fillStyle = '#2a4f8a';
      roundRect(g, cx - bw / 2, by, bw * 0.7, bh, bh * 0.2);
      g.fill();
      g.fillStyle = '#c87533';
      roundRect(g, cx - bw / 2 + bw * 0.66, by, bw * 0.34, bh, bh * 0.2);
      g.fill();
      g.fillStyle = '#bfc5cc';
      g.fillRect(cx + bw / 2 - 2, by + bh * 0.32, bw * 0.06, bh * 0.36);
      g.fillStyle = '#ffffff';
      g.font = `900 ${Math.round(bh * 0.55)}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('+', cx + bw / 2 - bw * 0.12, by + bh / 2);
      g.fillText('−', cx - bw / 2 + bw * 0.1, by + bh / 2);
    }
  } else if (kind === 'lamp') {
    const r = Math.min(w, h) * 0.3;
    if (!now) {
      const cy = y + h * 0.42;
      g.fillStyle = bright ? 'rgba(170,205,225,0.5)' : 'rgba(200,225,240,0.2)';
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#c9a04a';
      g.fillRect(cx - r * 0.35, cy + r * 0.9, r * 0.7, r * 0.55);
      g.strokeStyle = '#7a4a22';
      g.beginPath();
      g.moveTo(cx - r * 0.25, cy + r * 0.85);
      g.lineTo(cx - r * 0.3, cy - r * 0.2);
      g.quadraticCurveTo(cx, cy - r * 0.9, cx + r * 0.3, cy - r * 0.2);
      g.lineTo(cx + r * 0.25, cy + r * 0.85);
      g.stroke();
    } else {
      const cy = y + h * 0.4;
      g.fillStyle = bright ? 'rgba(255,200,110,0.3)' : 'rgba(255,230,160,0.22)';
      g.beginPath();
      g.arc(cx, cy - r * 0.2, r * 1.25, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fffbea';
      g.beginPath();
      g.arc(cx, cy, r, Math.PI * 0.95, Math.PI * 2.05);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#bfc5cc';
      for (let k = -3; k <= 3; k++) g.fillRect(cx + k * r * 0.16 - r * 0.05, cy + r * 0.05, r * 0.1, r * 0.55);
      g.fillStyle = '#c9a04a';
      g.fillRect(cx - r * 0.35, cy + r * 0.62, r * 0.7, r * 0.5);
    }
  } else {
    if (!now) {
      const tw = w * 0.32;
      const top = y + h * 0.08;
      const bot = y + h * 0.78;
      g.fillStyle = bright ? 'rgba(170,205,225,0.5)' : 'rgba(200,225,240,0.2)';
      roundRect(g, cx - tw / 2, top, tw, bot - top, tw * 0.45);
      g.fill();
      g.stroke();
      g.fillStyle = '#6a6e74';
      g.fillRect(cx - tw * 0.28, top + (bot - top) * 0.25, tw * 0.56, (bot - top) * 0.5);
      g.fillStyle = '#1d1d20';
      g.fillRect(cx - tw * 0.55, bot - 4, tw * 1.1, h * 0.1);
      g.strokeStyle = '#9aa3ab';
      for (const s of [-0.3, -0.1, 0.1, 0.3]) {
        g.beginPath();
        g.moveTo(cx + s * tw, bot + h * 0.09);
        g.lineTo(cx + s * tw, bot + h * 0.17);
        g.stroke();
      }
    } else {
      const cw = w * 0.42;
      const ch = h * 0.5;
      const cy = y + h * 0.22;
      g.fillStyle = '#9aa3ab';
      for (let k = 0; k < 7; k++) {
        const yy = cy + ch * 0.08 + (k * (ch * 0.84)) / 6.5;
        g.fillRect(cx - cw / 2 - w * 0.06, yy, w * 0.06, ch * 0.06);
        g.fillRect(cx + cw / 2, yy, w * 0.06, ch * 0.06);
      }
      g.fillStyle = '#1d1d20';
      roundRect(g, cx - cw / 2, cy, cw, ch, 8);
      g.fill();
      g.fillStyle = '#3a3d42';
      g.beginPath();
      g.arc(cx, cy, cw * 0.1, 0, Math.PI);
      g.fill();
    }
  }
  g.restore();
}

/** 그때 → 지금 벽(2700 × 1400): 세 칸, 칸마다 그때·지금 그림과 글 */
const CMP_W = 2700;
const CMP_H = 1400;
function compareTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(CMP_W, CMP_H);
  const ink = bright ? '#10140f' : '#f6f8f2';
  boardFrame(g, CMP_W, CMP_H, bright);
  g.textBaseline = 'top';
  g.fillStyle = hex(ELEC_LOBBY_COLOR);
  g.fillRect(70, 58, 14, 84);
  g.font = `900 80px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(COMPARE.title, 104, 56);
  fitFont(g, COMPARE.head, 700, 48, CMP_W - 200, 26);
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
    g.font = `900 46px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(`${i + 1}  ${cell.title}`, x + 30, top + 26);
    const py = top + 100;
    const ph = 300;
    const pw = (cw - 60 - 70) / 2;
    g.fillStyle = bright ? '#f1ede2' : '#202824';
    roundRect(g, x + 30, py, pw, ph, 18);
    g.fill();
    roundRect(g, x + 30 + pw + 70, py, pw, ph, 18);
    g.fill();
    drawPicture(g, cell.draw, false, x + 30, py + 10, pw, ph - 20, bright);
    drawPicture(g, cell.draw, true, x + 30 + pw + 70, py + 10, pw, ph - 20, bright);
    g.fillStyle = hex(hc);
    const ax = x + 30 + pw + 35;
    g.beginPath();
    g.moveTo(ax + 24, py + ph / 2);
    g.lineTo(ax - 16, py + ph / 2 - 26);
    g.lineTo(ax - 16, py + ph / 2 + 26);
    g.closePath();
    g.fill();
    g.font = `800 32px ${FONT}`;
    g.fillStyle = accent(bright);
    g.textAlign = 'center';
    g.fillText(cell.thenName, x + 30 + pw / 2, py + ph + 12);
    g.fillText(cell.nowName, x + 30 + pw * 1.5 + 70, py + ph + 12);
    g.textAlign = 'left';
    let yy = py + ph + 72;
    const say = (label: string, text: string): void => {
      g.font = `900 46px ${FONT}`;
      g.fillStyle = accent(bright);
      g.fillText(label, x + 30, yy);
      yy += 58;
      g.font = `700 45px ${FONT}`;
      g.fillStyle = ink;
      yy = para(g, text, x + 30, yy, cw - 60, 57, 4) + 14;
    };
    say('그때', cell.then);
    say('지금', cell.now);
    if (cell.foot) {
      g.font = `800 31px ${FONT}`;
      const footLines = wrapText(g, cell.foot, cw - 80).slice(0, 2);
      const footH = footLines.length * 40 + 24;
      const fy = CMP_H - 46 - 18 - footH;
      g.fillStyle = bright ? 'rgba(138,69,18,0.12)' : 'rgba(242,168,104,0.14)';
      roundRect(g, x + 20, fy, cw - 40, footH, 16);
      g.fill();
      g.fillStyle = accent(bright);
      footLines.forEach((l, j) => g.fillText(l, x + 36, fy + 12 + j * 40));
    }
  });
  return tex(c);
}

/** 사람 판(2400 × 1500): 머리 + 「이어서 고쳐 온 발명」 + 두 줄 칸(이름·때·한 일) — 초상 없음 */
const PPL_W = 2400;
const PPL_H = 1500;
function peopleTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(PPL_W, PPL_H);
  const ink = bright ? '#10140f' : '#f6f8f2';
  boardFrame(g, PPL_W, PPL_H, bright);
  g.textBaseline = 'top';
  g.font = `800 34px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(BOARDS.people.kicker, 60, 42);
  g.font = `900 70px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(BOARDS.people.title, 60, 84);
  g.fillStyle = bright ? 'rgba(138,69,18,0.1)' : 'rgba(242,168,104,0.12)';
  roundRect(g, 60, 178, PPL_W - 120, 130, 20);
  g.fill();
  g.font = `900 38px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(CHAIN.title, 90, 194);
  g.font = `700 32px ${FONT}`;
  para(g, CHAIN.text, 90, 246, PPL_W - 180, 40, 1);
  const cols = 2;
  const rows = Math.ceil(PEOPLE.length / cols);
  const colW = (PPL_W - 120 - 60 * (cols - 1)) / cols;
  const rowH = (PPL_H - 350 - 40) / rows;
  PEOPLE.forEach((v, i) => {
    const col = Math.floor(i / rows);
    const row = i % rows;
    const x = 60 + col * (colW + 60);
    const y = 346 + row * rowH;
    g.fillStyle = hex(hallColor(v.hall));
    g.fillRect(x, y + 6, 10, rowH - 34);
    g.font = `800 32px ${FONT}`;
    g.fillStyle = accent(bright);
    g.textAlign = 'right';
    g.fillText(v.year, x + colW, y + 6);
    const yw = g.measureText(v.year).width;
    g.textAlign = 'left';
    fitFont(g, v.name, 900, 48, colW - yw - 60, 26);
    g.fillStyle = ink;
    g.fillText(v.name, x + 28, y);
    g.font = `700 41px ${FONT}`;
    const lines = wrapText(g, v.did, colW - 40);
    lines.slice(0, 2).forEach((l, k) => g.fillText(k === 1 && lines.length > 2 ? `${l.slice(0, -1)}…` : l, x + 28, y + 60 + k * 50));
  });
  return tex(c);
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
    private lobby: ElecLobby,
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
        halls: ELEC_HALLS.map((h) => ({ id: h.id, name: h.name, short: h.short, color: h.color })),
        stationName: stationName,
        text: TABS_TEXT,
        color: ELEC_LOBBY_COLOR
      },
      {
        tab: (t) => this.setTab(t),
        event: (i) => this.select(i),
        inventor: (i) => this.lightHall(PEOPLE[i]?.hall ?? null, true)
      }
    );
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 8, 72), emissive(0xffffff, 4));
    ring.name = 'ring';
    this.marker.add(ring);
    this.halo = glowSprite(0xffd27a, 1.0, 0.7);
    this.marker.add(this.halo);
    this.group.add(this.marker);
    x.kit.root.add(this.group);
    x.setOrbitLimits(1.4, 18);
    this.ui.showTab(this.tab);
    this.marker.visible = this.tab === 0;
    if (this.tab === 0) this.select(this.idx, true);
    else this.overview(1.0);
  }

  private overview(dur: number): void {
    this.clearPath();
    const narrow = (this.x?.layer.clientWidth ?? 1000) < 760;
    if (this.startTab === 1 && this.tab === 1) {
      this.x?.focus({ pos: [W / 2 - (narrow ? 8.5 : 6.8), 2.6, PPL_Z], target: [W / 2, 2.5, PPL_Z] }, dur);
      return;
    }
    if (this.startTab === 2 && this.tab === 2) {
      this.x?.focus({ pos: [6.5, 2.6, D / 2 - (narrow ? 8.5 : 6.8)], target: [6.5, 2.5, D / 2] }, dur);
      return;
    }
    this.x?.focus({ pos: [0.5, narrow ? 9.5 : 7.5, narrow ? 12 : 9.5], target: [0.5, 1.2, -6] }, dur);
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
    const s = SLOTS[i]!;
    const narrow = x.layer.clientWidth < 760;
    const ring = this.marker.getObjectByName('ring') as THREE.Mesh | undefined;
    const last = i === EVENTS.length - 1;
    if (s.wall) {
      const back = (narrow ? 4.6 : 3.4) + (last ? 1.2 : 0);
      x.focus({ pos: [s.x + 0.1, Math.max(1.6, s.v - 0.1), WALL_Z + back], target: [s.x, s.v + 0.05, WALL_Z] }, first ? 1.1 : 0.8);
      if (ring) {
        ring.rotation.set(0, 0, 0);
        ring.position.set(s.x, s.v - 0.05, WALL_Z + 0.1);
        ring.scale.setScalar(last ? 1.12 : 1.0);
      }
      this.halo?.position.set(s.x, s.v + 0.6, WALL_Z + 0.5);
    } else {
      const back = narrow ? 4.4 : 3.3;
      x.focus({ pos: [s.x + 0.2, narrow ? 3.4 : 2.7, s.v + back], target: [s.x, 0.7, s.v + 0.2] }, first ? 1.1 : 0.8);
      if (ring) {
        ring.rotation.set(-Math.PI / 2, 0, 0);
        ring.position.set(s.x, 0.05, s.v + 0.28);
        ring.scale.setScalar(1.25);
      }
      this.halo?.position.set(s.x, 1.7, s.v);
    }
    if (ring) (ring.material as THREE.MeshStandardMaterial).emissive.set(eventColor(EVENTS[i]!));
    const from = s.wall ? new THREE.Vector3(s.x, 0.08, WALL_Z + 2.0) : new THREE.Vector3(s.x, 0.08, s.v + 1.9);
    this.lightHall(EVENTS[i]!.hall, false, from);
  }

  /** 관 문까지 빛 점 길(from 이 없으면 회로판 앞). look: 카메라를 그 문 쪽으로 */
  private lightHall(id: string | null, look: boolean, from?: THREE.Vector3): void {
    this.clearPath();
    const f = id ? this.lobby.fronts.get(id) : undefined;
    const x = this.x;
    if (!f || !x) return;
    const start = from ?? new THREE.Vector3(0, 0.08, 6.6);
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
  for (const list of Object.values(ELEC_STATIONS)) {
    const s = list.find((x) => x.id === id);
    if (s) return s.title;
  }
  const m = /(\d+)$/.exec(id);
  const e = m ? EVENTS.find((x) => x.no === Number(m[1])) : undefined;
  return e && /^(lobby|C|T|card)/.test(id) ? `로비 연표 ${e.no} · ${e.tag}` : id;
}

// ───────── 체험: 견줌 벽(그림 둘을 나란히, 손잡이로 겹쳐 보기) ─────────

class CompareExperience implements Experience {
  enter(x: ExperienceCtx): void {
    x.panel.title(COMPARE.title, TEXT.museum);
    x.panel.text(COMPARE.head);
    const bright = x.kit.bright;
    const list = document.createElement('ol');
    list.className = 'tt-cmp';
    const mk = (c: CompareCell, now: boolean): HTMLCanvasElement => {
      const cv = document.createElement('canvas');
      cv.width = 320;
      cv.height = 240;
      cv.style.cssText = `width:100%;height:auto;border-radius:10px;display:block;background:${bright ? '#f1ede2' : '#202824'}`;
      drawPicture(cv.getContext('2d')!, c.draw, now, 10, 10, 300, 220, bright);
      return cv;
    };
    for (const c of COMPARE.cells as CompareCell[]) {
      const li = document.createElement('li');
      const b = document.createElement('b');
      b.textContent = c.title;
      li.appendChild(b);
      const pics = document.createElement('div');
      pics.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0 4px;min-width:0';
      pics.append(mk(c, false), mk(c, true));
      const names = document.createElement('div');
      names.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:center;font-weight:800;min-width:0';
      const n1 = document.createElement('span');
      n1.textContent = `그때 · ${c.thenName}`;
      const n2 = document.createElement('span');
      n2.textContent = `지금 · ${c.nowName}`;
      names.append(n1, n2);
      // 겹쳐 보기: 손잡이를 밀수록 지금 그림이 그때 그림 위로 짙어진다
      const over = document.createElement('div');
      over.style.cssText = 'position:relative;margin:8px auto 0;width:min(240px,100%)';
      const top = mk(c, true);
      top.style.position = 'absolute';
      top.style.left = '0';
      top.style.top = '0';
      top.style.opacity = '0.5';
      over.append(mk(c, false), top);
      const range = document.createElement('input');
      range.type = 'range';
      range.min = '0';
      range.max = '100';
      range.value = '50';
      range.setAttribute('aria-label', COMPARE.slider);
      range.style.cssText = 'width:min(240px,100%);display:block;margin:6px auto 0;box-sizing:border-box';
      range.addEventListener('input', () => (top.style.opacity = String(Number(range.value) / 100)));
      li.append(pics, names, over, range);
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
      const st = ELEC_STATIONS[c.hall].find((s) => s.id === c.station)?.title;
      const hp = document.createElement('p');
      const hs = document.createElement('strong');
      hs.textContent = `${TABS_TEXT.hallLabel}: `;
      hp.append(hs, `${ELEC_HALLS.find((q) => q.id === c.hall)?.name ?? ''}${st ? ` · ${st}` : ''}`);
      li.appendChild(hp);
      if (c.foot) li.appendChild(noteEl(c.foot));
      list.appendChild(li);
    }
    x.panel.body.append(list);
    x.panel.text(COMPARE.side, 'mk-exp-small');
    const narrow = x.layer.clientWidth < 760;
    x.focus({ pos: [-W / 2 + (narrow ? 8.5 : 6.8), 2.6, CMP_Z], target: [-W / 2, 2.5, CMP_Z] }, 1.0);
    x.setOrbitLimits(3, 12);
  }
  update(): void {}
  exit(): void {}
}

// ───────── 체험: 안내 로봇 ─────────

class GuideExperience implements Experience {
  constructor(
    private lobby: ElecLobby,
    private robot: THREE.Object3D
  ) {}
  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.robot.name, TEXT.museum);
    x.panel.text([TEXT.robot.hello, TEXT.robot.timeline, TEXT.robot.compare, TEXT.robot.doors]);
    x.panel.text([TEXT.doors.first, TEXT.robot.pick], 'mk-exp-small');
    const list = document.createElement('div');
    list.className = 'mk-exp-halls';
    ELEC_HALLS.forEach((h, i) => {
      const open = isElecHallOpen(h.id);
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
const CMP_Z = 10.2;
const PPL_Z = 10.2;

// ───────── 로비 ─────────

export class ElecLobby implements Hall {
  readonly id = 'lobby' as const;
  readonly name = TEXT.name;
  readonly color = ELEC_LOBBY_COLOR;
  doors: Door[] = [];
  /** 관 id → 문 앞(열린 문·닫힌 문 모두)과 방 안쪽 방향 */
  readonly fronts = new Map<string, { x: number; z: number; ix: number; iz: number }>();
  /** 사진 표(있으면) */
  readonly photos: PhotoInfo[] = elecPhotos();
  private minis: Mini[] = [];
  private kit: HallKit | null = null;
  private guide: { dots: FlowDots; until: number } | null = null;
  private updaters: ((dt: number, t: number) => void)[] = [];
  private pending: number | null = null;
  private t = 0;
  /** 회로: 빛 알갱이 · 스위치가 닫혔나 · 칼날(도는 묶음) · 지금 각도 · 전등 빛(0~1) */
  private dots: FlowDots | null = null;
  private closed = true;
  private blade: THREE.Group | null = null;
  private bladeA = 0;
  private glow = 1;
  private lampMat: THREE.MeshStandardMaterial | null = null;
  private lampSprite: THREE.Sprite | null = null;
  private lampLight: THREE.PointLight | null = null;
  private traceMat: THREE.MeshStandardMaterial | null = null;
  private bright = false;

  /** 부품 말풍선이 고른 카드(탭 창이 열릴 때 한 번 읽는다) */
  takePending(): number | null {
    const p = this.pending;
    this.pending = null;
    return p;
  }

  /** 스위치를 누른다(열림 ↔ 닫힘) */
  toggleSwitch(): void {
    this.closed = !this.closed;
    sfx(this.closed ? 'blip' : 'whoosh', 0.6);
    this.kit?.toast(this.closed ? TEXT.sw.on : TEXT.sw.off, 'info', 3200);
  }

  /** 회로 검사(검증 스크립트가 개발 서버에서 window.__elecCircuit() 로 부른다) */
  circuitReport(): {
    closedLoop: number;
    length: number;
    segments: number;
    axisAligned: boolean;
    touches: number;
    events: { no: number; s: number; d: number }[];
    ordered: boolean;
    switchS: number;
    switchD: number;
    dots: number;
    dotsOff: number;
    phase: number[];
    running: boolean;
    lamp: number;
  } {
    const P = CIRCUIT.pts;
    const closedLoop = P[0]!.distanceTo(P[P.length - 1]!);
    let axisAligned = true;
    for (let i = 1; i < P.length; i++) {
      const d = P[i]!.clone().sub(P[i - 1]!);
      if ([d.x, d.y, d.z].filter((v) => Math.abs(v) > 1e-9).length !== 1) axisAligned = false;
    }
    // 이웃하지 않는 마디끼리 5 cm 안으로 다가가는 곳(표본 점 10 cm 간격)
    const samples: { p: THREE.Vector3; seg: number }[] = [];
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1]!;
      const b = P[i]!;
      const n = Math.max(1, Math.ceil(a.distanceTo(b) / 0.1));
      for (let k = 0; k <= n; k++) samples.push({ p: a.clone().lerp(b, k / n), seg: i - 1 });
    }
    const nSeg = P.length - 1;
    let touches = 0;
    for (let i = 0; i < samples.length; i++)
      for (let j = i + 1; j < samples.length; j++) {
        const si = samples[i]!.seg;
        const sj = samples[j]!.seg;
        const gap = Math.min(Math.abs(si - sj), nSeg - Math.abs(si - sj));
        if (gap <= 1) continue;
        if (samples[i]!.p.distanceTo(samples[j]!.p) < 0.05) touches++;
      }
    const events = SLOTS.map((s, k) => {
      const r = CIRCUIT.locate(slotPoint(s));
      return { no: EVENTS[k]!.no, s: +r.s.toFixed(3), d: r.d };
    });
    const sw = CIRCUIT.locate(new THREE.Vector3(SW_X, PF, BAT_Z));
    const ordered = events.every((e, k) => (k === 0 ? e.s > sw.s : e.s > events[k - 1]!.s));
    let dotsOff = 0;
    const pos = this.dots?.geometry.attributes.position as THREE.BufferAttribute | undefined;
    const tmp = new THREE.Vector3();
    const phase: number[] = [];
    if (pos)
      for (let i = 0; i < pos.count; i++) {
        tmp.fromBufferAttribute(pos, i);
        const r = CIRCUIT.locate(tmp);
        dotsOff = Math.max(dotsOff, r.d);
        if (i < 3) phase.push(+r.s.toFixed(4));
      }
    return { closedLoop, length: CIRCUIT.total, segments: nSeg, axisAligned, touches, events, ordered, switchS: sw.s, switchD: sw.d, dots: pos?.count ?? 0, dotsOff, phase, running: this.closed, lamp: this.glow };
  }

  build(kit: HallKit): void {
    this.kit = kit;
    const bright = kit.bright;
    this.bright = bright;
    const doors: DoorSpec[] = [];
    ELEC_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      if (isElecHallOpen(h.id)) doors.push({ to: h.id, label: h.short, kicker: `${i + 1}관`, color: h.color, wall: dw.wall, offset: dw.offset, width: DOOR_W, height: DOOR_H });
    });
    doors.push({ to: 'home', label: TEXT.exitLabel, kicker: TEXT.exitKicker, color: 0xe0ecf4, wall: 's', offset: 0, width: 2.4, height: 3.4, verb: TEXT.exitVerb });
    const room = kit.room({
      shape: 'rect',
      width: W,
      depth: D,
      height: H,
      color: ELEC_LOBBY_COLOR,
      color2: 0xeef4ef,
      floorColor: 0x2c302e,
      wallColor: 0x232826,
      brightFloor: 0xd9ddd8,
      brightWall: 0xeef1ec,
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
    const darkWoodM = P.get('iDarkWood', () => new THREE.MeshStandardMaterial({ color: 0x6b4526, roughness: 0.6 }));
    const brassM = P.get('iBrass', () => new THREE.MeshStandardMaterial({ color: 0xc9a04a, roughness: 0.32, metalness: 0.85 }));
    const stoneM = P.get('lStone', () => new THREE.MeshStandardMaterial({ color: bright ? 0xcdd2cc : 0x5e6461, roughness: 0.85 }));
    const backM = P.get('tagBack', () => darkMetal({ color: 0x1e2522, rough: 0.35 }));
    // 전지 다리·스위치 구리(어두운 화면에서 밤색으로 가라앉지 않게 조금 덜 반사하고 살짝 빛난다)
    const copperM = P.get('eCopperBig', () => new THREE.MeshStandardMaterial({ color: 0xd9853f, roughness: 0.4, metalness: 0.45, emissive: 0xc86a28, emissiveIntensity: bright ? 0.05 : 0.22 }));
    const padM = P.get('ePad', () => new THREE.MeshStandardMaterial({ color: bright ? 0x2d6a48 : 0x1a3b2a, roughness: 0.55 }));
    const padRimM = P.get('ePadRim', () => new THREE.MeshStandardMaterial({ color: 0xd4a04a, roughness: 0.3, metalness: 0.85, emissive: 0x3a2008, emissiveIntensity: 0.3 }));
    const addBox = (g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, shadow = true): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = shadow;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };

    // ── 벽 아래 띠(징두리, 0 ~ 0.6 m)와 돌림띠 — 출구·문 자리·회로판 벽은 비운다 ──
    {
      const wh = 0.6;
      const t = 0.05;
      const seg = (x0: number, z0: number, x1: number, z1: number): void => {
        const len = Math.hypot(x1 - x0, z1 - z0);
        if (len < 0.05) return;
        const rot = Math.atan2(-(z1 - z0), x1 - x0);
        const g = new THREE.Group();
        addBox(g, stoneM, len, wh, t, 0, wh / 2, 0, false);
        addBox(g, darkWoodM, len, 0.05, t + 0.03, 0, wh + 0.025, 0, false);
        g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
        g.rotation.y = rot;
        statics.add(g);
      };
      const e = 0.03;
      const half = DOOR_W / 2 + 0.3;
      for (const x of [-W / 2 + e, W / 2 - e]) {
        seg(x, -D / 2, x, DOOR_ZN - half);
        seg(x, DOOR_ZN + half, x, DOOR_ZS - half);
        seg(x, DOOR_ZS + half, x, D / 2);
      }
      seg(-W / 2, D / 2 - e, -1.5, D / 2 - e);
      seg(1.5, D / 2 - e, W / 2, D / 2 - e);
      seg(-W / 2, -D / 2 + e, BX0 - 0.1, -D / 2 + e);
      seg(BX1 + 0.1, -D / 2 + e, W / 2, -D / 2 + e);
    }

    // ── 큰 회로판: 바닥 판 · 벽 판 · 구리 길 · 전지 · 스위치 · 받침과 선반 · 소품 · 꼬리표 ──
    {
      const floorBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(BX1 - BX0, BZ1 - WALL_Z),
        new THREE.MeshStandardMaterial({ map: boardTexture(bright, false), roughness: 0.5, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
      );
      floorBoard.rotation.x = -Math.PI / 2;
      floorBoard.position.set((BX0 + BX1) / 2, 0.008, (WALL_Z + BZ1) / 2);
      floorBoard.receiveShadow = true;
      floorBoard.userData.noAO = true;
      kit.root.add(floorBoard);
      const wallBoard = new THREE.Mesh(new THREE.PlaneGeometry(BX1 - BX0, BY1), new THREE.MeshStandardMaterial({ map: boardTexture(bright, true), roughness: 0.5, metalness: 0.05 }));
      wallBoard.position.set((BX0 + BX1) / 2, BY1 / 2, WALL_Z + 0.02);
      wallBoard.receiveShadow = true;
      wallBoard.userData.noAO = true;
      kit.root.add(wallBoard);
      // 회로판 가장자리 구리 테(바닥은 납작한 띠, 벽은 얇은 테)
      const edgeM = P.get('eEdge', () => new THREE.MeshStandardMaterial({ color: 0xc87533, roughness: 0.35, metalness: 0.8 }));
      const fEdge = (x0: number, z0: number, x1: number, z1: number): void => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(x1 - x0) + 0.12, Math.abs(z1 - z0) + 0.12), edgeM);
        m.rotation.x = -Math.PI / 2;
        m.position.set((x0 + x1) / 2, 0.006, (z0 + z1) / 2);
        statics.add(m);
      };
      fEdge(BX0, BZ1, BX1, BZ1);
      fEdge(BX0, WALL_Z, BX0, BZ1);
      fEdge(BX1, WALL_Z, BX1, BZ1);
      for (const [w, h, x, y] of [
        [BX1 - BX0 + 0.12, 0.06, (BX0 + BX1) / 2, BY1],
        [0.06, BY1, BX0, BY1 / 2],
        [0.06, BY1, BX1, BY1 / 2]
      ] as const)
        addBox(statics, edgeM, w, h, 0.04, x, y, WALL_Z + 0.03, false);

      // 구리 길(전지 안을 지나는 마디는 빼고) — 길 재질 하나(켜짐/꺼짐에 따라 빛 세기만 바꾼다)
      // 회로판(높이 8 mm)과 길(16 mm)은 멀리서 비스듬히 보면 깊이 값이 같아져 길이 묻힌다 → 길을 회로판보다 앞으로 더 당긴다
      this.traceMat = new THREE.MeshStandardMaterial({ color: 0xd88a3c, roughness: 0.35, metalness: 0.5, emissive: 0xff9a3c, emissiveIntensity: bright ? 0.12 : 0.35, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 });
      const traces = new THREE.Group();
      const viaM = P.get('eVia', () => new THREE.MeshStandardMaterial({ color: 0xe0b060, roughness: 0.4, metalness: 0.4, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -60 }));
      for (let i = 1; i < LOOP.length; i++) {
        const a = LOOP[i - 1]!;
        const b = LOOP[i]!;
        if (Math.abs(a.y - BAT_Y) < 1e-6 && Math.abs(b.y - BAT_Y) < 1e-6) continue;
        const floor = Math.abs(a.y - PF) < 1e-6 && Math.abs(b.y - PF) < 1e-6;
        const lead = !floor && Math.abs(a.z - BAT_Z) < 1e-6 && Math.abs(b.z - BAT_Z) < 1e-6;
        if (lead) {
          // 전지 단자 다리(구리 막대: 길 → 단자)
          const sx = Math.sign(a.x);
          addBox(statics, copperM, 0.12, BAT_Y + 0.05, 0.2, a.x, (BAT_Y + 0.05) / 2, BAT_Z);
          addBox(statics, copperM, LEAD_X - BAT_L / 2 + 0.06, 0.1, 0.18, (sx * (LEAD_X + BAT_L / 2)) / 2, BAT_Y, BAT_Z);
          continue;
        }
        if (floor) {
          const len = a.distanceTo(b) + TW;
          const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(b.x - a.x) > 1e-6 ? len : TW, Math.abs(b.z - a.z) > 1e-6 ? len : TW), this.traceMat);
          m.rotation.x = -Math.PI / 2;
          m.position.set((a.x + b.x) / 2, TRACE_Y, (a.z + b.z) / 2);
          m.receiveShadow = true;
          traces.add(m);
        } else {
          // 벽(바닥 토막 끝이 벽에 닿고, 벽 토막이 y = 0 에서 시작한다)
          const vertical = Math.abs(b.y - a.y) > 1e-6;
          const y0 = Math.max(0, Math.min(a.y, b.y) - TW / 2);
          const y1 = Math.max(a.y, b.y) + TW / 2;
          const m = new THREE.Mesh(new THREE.PlaneGeometry(vertical ? TW : Math.abs(b.x - a.x) + TW, vertical ? y1 - y0 : TW), this.traceMat);
          m.position.set((a.x + b.x) / 2, vertical ? (y0 + y1) / 2 : a.y, TRACE_WZ);
          traces.add(m);
        }
      }
      // 꺾이는 곳의 둥근 구리 점(비아)
      for (const p of LOOP) {
        if (Math.abs(p.y - BAT_Y) < 1e-6) continue;
        const v = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), viaM);
        if (Math.abs(p.y - PF) < 1e-6 && Math.abs(p.z - PWZ) > 1e-6) {
          v.rotation.x = -Math.PI / 2;
          v.position.set(p.x, TRACE_Y + 0.002, p.z);
        } else v.position.set(p.x, Math.max(0.22, p.y), TRACE_WZ + 0.004);
        traces.add(v);
      }
      mergeStatic(traces);
      kit.root.add(traces);

      // 빛 알갱이: 고리 위 같은 간격, 점 하나의 묶음(1 그리기 호출)
      const count = Math.round(CIRCUIT.total / 0.42);
      this.dots = new FlowDots(CIRCUIT, { count, color: bright ? 0xffb21c : 0xffd25a, size: bright ? 0.2 : 0.24, speed: 1.6 });
      kit.root.add(this.dots);

      // 전지(가로로 누운 큰 원통: 서쪽 = +, 동쪽 = −) + 받침 둘
      {
        const g = new THREE.Group();
        const bodyM = P.get('eBatBody', () => new THREE.MeshStandardMaterial({ color: 0x24477a, roughness: 0.4, metalness: 0.2 }));
        const capM = P.get('eBatCap', () => new THREE.MeshStandardMaterial({ color: 0xc87533, roughness: 0.35, metalness: 0.6 }));
        const body = new THREE.Mesh(new THREE.CylinderGeometry(BAT_R, BAT_R, BAT_L * 0.66, 40), bodyM);
        body.rotation.z = Math.PI / 2;
        body.position.set(BAT_L * 0.17, BAT_Y, BAT_Z);
        g.add(body);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(BAT_R, BAT_R, BAT_L * 0.34, 40), capM);
        cap.rotation.z = Math.PI / 2;
        cap.position.set(-BAT_L * 0.33, BAT_Y, BAT_Z);
        g.add(cap);
        for (const sx of [-1, 1]) {
          const end = new THREE.Mesh(new THREE.CylinderGeometry(BAT_R * 0.96, BAT_R * 0.96, 0.04, 40), EM.steel(P));
          end.rotation.z = Math.PI / 2;
          end.position.set((sx * BAT_L) / 2, BAT_Y, BAT_Z);
          g.add(end);
        }
        const nub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 24), EM.steel(P));
        nub.rotation.z = Math.PI / 2;
        nub.position.set(-BAT_L / 2 - 0.05, BAT_Y, BAT_Z);
        g.add(nub);
        for (const x of [-0.6, 0.6]) addBox(g, darkWoodM, 0.3, 0.2, 0.7, x, 0.1, BAT_Z);
        g.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
        });
        statics.add(g);
        kit.collider.addBox(0, BAT_Z, LEAD_X + 0.12, BAT_R + 0.12, 0);
        const lab = textPlane(TEXT.timeline.battery, 0.32, { size: 96, weight: 900, color: '#ffffff', pad: 8 });
        lab.position.set(0.25, BAT_Y + 0.04, BAT_Z + BAT_R + 0.012);
        cards.add(lab);
        const sub = textPlane(TEXT.timeline.batterySub, 0.22, { size: 72, weight: 900, color: '#ffffff', pad: 6 });
        sub.rotation.x = -Math.PI / 2;
        sub.position.set(0, 0.02, BAT_Z + BAT_R + 0.3);
        cards.add(sub);
        for (const [s, sx] of [
          ['+', -1],
          ['−', 1]
        ] as const) {
          const t = textPlane(s, 0.3, { size: 120, weight: 900, color: '#ffffff', pad: 6 });
          t.position.set(sx * (BAT_L / 2 - 0.22), BAT_Y + 0.04, BAT_Z + BAT_R + 0.014);
          cards.add(t);
        }
      }

      // 스위치(칼날 스위치 — 큰 붉은 손잡이): 받침 · 집게(서쪽) · 경첩(동쪽) · 도는 칼날
      {
        const base = new THREE.Group();
        addBox(base, EM.slate(P), 1.5, 0.1, 0.6, 0, 0.05, 0);
        for (const sx of [-0.62, 0.62]) {
          for (const sz of [-0.07, 0.07]) addBox(base, copperM, 0.1, 0.26, 0.03, sx, 0.23, sz);
          addBox(base, copperM, 0.16, 0.04, 0.24, sx, 0.12, 0);
        }
        base.position.set(SW_X, 0, BAT_Z);
        statics.add(base);
        const blade = new THREE.Group();
        const bl = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.04, 0.1), copperM);
        bl.position.set(-0.63, 0, 0);
        bl.castShadow = true;
        blade.add(bl);
        const gripM = P.get('eGrip', () => new THREE.MeshStandardMaterial({ color: 0xc8463a, roughness: 0.45, emissive: 0xc8463a, emissiveIntensity: bright ? 0.1 : 0.3 }));
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.42, 20), gripM);
        grip.position.set(-1.2, 0.22, 0);
        grip.castShadow = true;
        blade.add(grip);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), gripM);
        knob.position.set(-1.2, 0.46, 0);
        knob.castShadow = true;
        blade.add(knob);
        blade.position.set(SW_X + 0.62, 0.3, BAT_Z);
        kit.root.add(blade);
        this.blade = blade;
        kit.collider.addBox(SW_X, BAT_Z, 0.8, 0.34, 0);
        const lab = textPlane(TEXT.sw.label, 0.24, { size: 80, weight: 900, color: '#ffffff', pad: 6 });
        lab.rotation.x = -Math.PI / 2;
        lab.position.set(SW_X, 0.02, BAT_Z + 0.6);
        cards.add(lab);
        const sw: Interactable = {
          id: 'switch',
          kind: 'station',
          x: SW_X,
          z: BAT_Z + 1.5,
          reach: 0.8,
          anchor: new THREE.Vector3(SW_X - 0.4, 1.1, BAT_Z),
          label: TEXT.sw.verb,
          action: () => this.toggleSwitch()
        };
        kit.addInteractable(sw);
      }

      // 사건 16개
      const wedge = (() => {
        // 꼬리표 받침(앞이 낮고 뒤가 높은 한 덩어리, 앞 = +z): 옆모습 (z, y)
        const s = new THREE.Shape();
        s.moveTo(0, 0);
        s.lineTo(0.55, 0);
        s.lineTo(0.55, 0.2);
        s.lineTo(0, 0.62);
        s.closePath();
        const geo = new THREE.ExtrudeGeometry(s, { depth: FTAG_W + 0.06, bevelEnabled: false });
        geo.translate(0, 0, -(FTAG_W + 0.06) / 2);
        geo.rotateY(-Math.PI / 2);
        return geo;
      })();
      const slope = Math.atan2(0.62 - 0.2, 0.55);
      EVENTS.forEach((e, i) => {
        const s = SLOTS[i]!;
        const col = eventColor(e);
        const rimM = P.get(`eRim${col}`, () => new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, emissive: col, emissiveIntensity: bright ? 0.25 : 0.6 }));
        const open = (): void => {
          this.pending = i;
          kit.open('timeline');
        };
        if (e.mini === 'lamp') {
          this.buildLamp(kit, P, statics, cards, atlas, i, s, rimM, padM, backM, open);
          return;
        }
        const m = MINI[e.mini](hallColor(e.hall), P);
        m.object.rotation.y = -Math.PI / 2 + 0.35;
        m.object.updateMatrixWorld(true);
        const bx = new THREE.Box3().setFromObject(m.object);
        const span = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z);
        const hgt = bx.max.y - bx.min.y;
        if (!s.wall) {
          // 바닥: 받침(초록 판 + 구리 테) · 소품 · 앞쪽 꼬리표 받침
          addBox(statics, padM, PAD, PAD_H, PAD, s.x, PAD_H / 2, s.v);
          addBox(statics, backM, 1.0, PLINTH_H, 1.0, s.x, PAD_H + PLINTH_H / 2, s.v - 0.08);
          addBox(statics, rimM, 1.04, 0.03, 1.04, s.x, PAD_H + PLINTH_H - 0.035, s.v - 0.08, false);
          for (const [w, d, dx, dz] of [
            [PAD + 0.04, 0.05, 0, PAD / 2],
            [PAD + 0.04, 0.05, 0, -PAD / 2],
            [0.05, PAD, PAD / 2, 0],
            [0.05, PAD, -PAD / 2, 0]
          ] as const)
            addBox(statics, padRimM, w, PAD_H + 0.02, d, s.x + dx, (PAD_H + 0.02) / 2, s.v + dz, false);
          m.object.scale.multiplyScalar(Math.min(PROP_F / span, PROP_F / hgt));
          m.object.updateMatrixWorld(true);
          bx.setFromObject(m.object);
          m.object.position.set(s.x - (bx.max.x + bx.min.x) / 2, PAD_H + PLINTH_H - bx.min.y + 0.002, s.v - (bx.max.z + bx.min.z) / 2 - 0.08);
          statics.add(m.object);
          const wm = new THREE.Mesh(wedge, backM);
          wm.position.set(s.x, 0, s.v + PAD / 2 + 0.04);
          wm.castShadow = true;
          wm.receiveShadow = true;
          statics.add(wm);
          addBox(statics, rimM, FTAG_W + 0.08, 0.04, 0.06, s.x, 0.02, s.v + PAD / 2 + 0.6, false);
          const tag = uvPlane(atlas.mat, atlas.uv(i), FTAG_W, FTAG_W * TAG_K);
          tag.rotation.x = -(Math.PI / 2 - slope);
          const nrm = new THREE.Vector3(0, Math.cos(slope), Math.sin(slope));
          tag.position.set(s.x, 0.41, s.v + PAD / 2 + 0.04 + 0.275).addScaledVector(nrm, 0.006);
          cards.add(tag);
          kit.collider.addBox(s.x, s.v + 0.25, Math.max(PAD, FTAG_W + 0.06) / 2 + 0.05, PAD / 2 + 0.38, 0);
          kit.addInteractable({ id: `card:${e.no}`, kind: 'station', x: s.x, z: s.v + 1.9, reach: 0.8, anchor: new THREE.Vector3(s.x, 1.8, s.v), label: `연표 ${e.no} · ${e.year}`, action: open });
        } else {
          // 벽: 선반(초록 판 + 구리 앞테) · 소품 · 선반 아래 꼬리표(벽에 붙임)
          const sy = s.v;
          addBox(statics, padM, SHELF_W, SHELF_T, SHELF_D, s.x, sy - SHELF_T / 2 + 0.02, WALL_Z + SHELF_D / 2 + 0.03);
          addBox(statics, padRimM, SHELF_W + 0.04, SHELF_T + 0.02, 0.04, s.x, sy - SHELF_T / 2 + 0.02, WALL_Z + SHELF_D + 0.03, false);
          m.object.scale.multiplyScalar(Math.min(PROP_W / span, PROP_W / hgt));
          m.object.updateMatrixWorld(true);
          bx.setFromObject(m.object);
          m.object.position.set(s.x - (bx.max.x + bx.min.x) / 2, sy + 0.02 - bx.min.y + 0.002, WALL_Z + 0.06 + SHELF_D / 2 - (bx.max.z + bx.min.z) / 2);
          statics.add(m.object);
          const th = WTAG_W * TAG_K;
          const ty = sy - 0.2 - th / 2;
          addBox(statics, backM, WTAG_W + 0.06, th + 0.06, 0.03, s.x, ty, WALL_Z + 0.045, false);
          addBox(statics, rimM, WTAG_W + 0.06, 0.035, 0.035, s.x, ty - th / 2 - 0.05, WALL_Z + 0.05, false);
          const tag = uvPlane(atlas.mat, atlas.uv(i), WTAG_W, th);
          tag.position.set(s.x, ty, WALL_Z + 0.064);
          cards.add(tag);
          kit.addInteractable({ id: `card:${e.no}`, kind: 'station', x: s.x, z: sy < 2 ? WALL_Z + 1.6 : WALL_Z + 2.8, reach: 0.75, anchor: new THREE.Vector3(s.x, sy + 0.95, WALL_Z + 0.4), label: `연표 ${e.no} · ${e.year}`, action: open });
        }
        this.minis.push(m);
      });
      // 벽 선반 앞을 걷다가 부딪히지 않게(아래 줄 선반 깊이만큼)
      kit.collider.addBox((BX0 + BX1) / 2, WALL_Z + 0.35, (BX1 - BX0) / 2, 0.35, 0);

      // 벽 위 머리판 · 보기판(맨 위 줄 위, 전등 양옆)
      {
        const hw = 4.6;
        const hh = (hw * HEAD_H) / HEAD_W;
        const head = new THREE.Mesh(new THREE.PlaneGeometry(hw, hh), boardMat(headTexture(bright), bright, 0.9));
        head.position.set(-3.55, WROW3 + 0.32 + hh / 2, WALL_Z + 0.06);
        head.userData.noAO = true;
        cards.add(head);
        addBox(statics, backM, hw + 0.08, hh + 0.08, 0.03, head.position.x, head.position.y, WALL_Z + 0.04, false);
        const lw = 4.4;
        const lh = (lw * HEAD_H) / LEG_W;
        const leg = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), boardMat(legendTexture(bright), bright, 0.9));
        leg.position.set(3.75, WROW3 + 0.32 + lh / 2, WALL_Z + 0.06);
        leg.userData.noAO = true;
        cards.add(leg);
        addBox(statics, backM, lw + 0.08, lh + 0.08, 0.03, leg.position.x, leg.position.y, WALL_Z + 0.04, false);
      }

      // 바닥 안내 글(전지 앞) = 연표 전시대(세 탭 창)
      {
        const gw = 4.6;
        const gh = (gw * GUIDE_H) / GUIDE_W;
        const plate = new THREE.Group();
        const face = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), boardMat(guideTexture(bright), bright, 0.7));
        face.rotation.x = -Math.PI / 2;
        face.position.set(0, 0.018, 0);
        face.renderOrder = 1;
        face.userData.noAO = true;
        plate.add(face);
        kit.station({ id: 'timeline', title: TEXT.timeline.title, pos: [0, 5.75], object: plate, pedestal: 'none', size: 1, collide: 0, reach: 1.4, bubbleY: 1.3, spot: false, verb: TEXT.timeline.verb, experience: new TabsExperience(this, 0) });
      }

      // 회로판을 비추는 빛(등갓 없이 천장에서)
      for (const [x, z] of [
        [-5, 1.5],
        [2, 1.5],
        [-4, -4],
        [3, -4]
      ] as const)
        kit.spot({ target: [x, 0, z], from: [x, H - 0.2, z + 2.5], intensity: bright ? 60 : 110, angle: 0.75, color: 0xfff2e0, cone: false, shadow: x === -4 && z === -4 });
      for (const x of [-5.5, 0, 5.5]) kit.spot({ target: [x, 3.0, WALL_Z + 0.2], from: [x, H - 0.25, WALL_Z + 5.5], intensity: bright ? 70 : 120, angle: 0.6, color: 0xfff2e0, cone: false, shadow: x === 0 });
    }

    // ── 문: 열린 관은 kit 문, 닫힌 관은 닫힌 문 + 「준비 중」 ──
    const facade = new THREE.Group();
    const leafDoorM = new THREE.MeshStandardMaterial({ color: bright ? 0x7d8a84 : 0x3e4844, roughness: 0.55 });
    const pedM = bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, roughness: 0.5 }) : darkMetal({ color: 0x1b201e, rough: 0.3 });
    ELEC_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      const open = isElecHallOpen(h.id);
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
            const pnl = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W / 2 - 0.3, 1.2, 0.012), backM);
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
        const plate = uvPlane(atlas.mat, atlas.uv(EVENTS.length + i), 2.0, 2.0 * TAG_K);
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
      // 문 옆: 안쪽(다른 문 쪽)에 소품 받침, 바깥쪽(방 끝 쪽)에 요약 판, 둘을 잇는 관 색 바닥 띠 — 두 문 사이가 11 m 라 섞이지 않는다
      const inner = dw.z > -2.5 ? -1 : 1;
      const px = dw.x + ix * 1.25;
      const pz = dw.z + inner * 2.0;
      const pnz = dw.z - inner * 2.9;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 0.85, 40), pedM);
      ped.position.set(px, 0.425, pz);
      ped.castShadow = ped.receiveShadow = true;
      statics.add(ped);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.012, 6, 56), emissive(h.color, bright ? 2.5 : 4));
      rim.rotation.x = Math.PI / 2;
      rim.position.set(px, 0.85, pz);
      facade.add(rim);
      const mm = (DOOR_MINI[h.id] ?? Mi.miniTube)(h.color, P);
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
      {
        const bandM = new THREE.MeshBasicMaterial({ color: h.color, transparent: true, opacity: bright ? 0.55 : 0.4, depthWrite: false });
        const band = new THREE.Mesh(new THREE.PlaneGeometry(0.22, Math.abs(pnz - pz) + 1.0), bandM);
        band.rotation.x = -Math.PI / 2;
        band.position.set(dw.x + ix * 0.55, 0.012, (pz + pnz) / 2);
        band.renderOrder = 1;
        facade.add(band);
      }
      const info = elecHallInfo(h.id);
      kit.panel({
        title: h.name,
        kicker: open ? `${i + 1}관 · ${TEXT.doors.stationsLabel(info.stations)}` : `${i + 1}관 · ${TEXT.soonTag} · ${TEXT.doors.stationsLabel(info.stations)}`,
        body: [h.blurb, `${TEXT.doors.whatLabel}: ${info.what}`, `${TEXT.doors.starLabel}: ${info.star}`].join('\n'),
        color: h.color,
        width: 2.45,
        ratio: 0.72,
        pos: [dw.x + ix * 0.06, pnz],
        rotY: dw.rotY,
        y: 1.95
      });
      kit.spot({ target: [dw.x + ix * 0.3, 2.2, dw.z + iz * 0.3], from: [dw.x + ix * 3.2, H - 0.3, dw.z + iz * 3.2], intensity: 60, angle: 0.6, color: 0xfff0dc, cone: false });
    });
    mergeStatic(facade);
    kit.root.add(facade);

    // ── 서쪽 벽 남쪽: 그때 → 지금 ──
    {
      const cw = 5.6;
      const chh = (cw * CMP_H) / CMP_W;
      const wall = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(cw, chh), boardMat(compareTexture(bright), bright, 0.8));
      face.position.set(0, 0, 0.035);
      face.userData.noAO = true;
      wall.add(face);
      wall.add(new THREE.Mesh(new THREE.BoxGeometry(cw + 0.12, chh + 0.12, 0.05), backM));
      const sx = -W / 2 + 2.6;
      wall.position.set(-W / 2 + 0.06 - sx, 2.45, 0);
      wall.rotation.y = Math.PI / 2;
      const holder = new THREE.Group();
      holder.add(wall);
      kit.station({ id: 'compare', title: COMPARE.title, pos: [sx, CMP_Z], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 2.8, bubbleY: 1.7, spot: false, verb: COMPARE.verb, experience: new CompareExperience() });
      for (const dz of [-2, 2]) kit.spot({ target: [-W / 2 + 0.2, 2.5, CMP_Z + dz], from: [-W / 2 + 4.0, H - 0.2, CMP_Z + dz], intensity: 50, angle: 0.5, color: 0xfff0dc, cone: false });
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
      board.position.set(W / 2 - 0.06 - sx, 2.4, 0);
      board.rotation.y = -Math.PI / 2;
      const holder = new THREE.Group();
      holder.add(board);
      kit.station({ id: 'people', title: BOARDS.people.title, pos: [sx, PPL_Z], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 2.8, bubbleY: 1.7, spot: false, verb: BOARDS.people.verb, experience: new TabsExperience(this, 1) });
      for (const dz of [-2, 2]) kit.spot({ target: [W / 2 - 0.2, 2.5, PPL_Z + dz], from: [W / 2 - 4.0, H - 0.2, PPL_Z + dz], intensity: 50, angle: 0.5, color: 0xfff0dc, cone: false });
    }

    // ── 남쪽 벽(입구): 「전기와 전자란」 판 · 조작법 판(서편) · 사진 출처 판과 로비 사진(동편, 사진이 있을 때) ──
    {
      const fw = 5.0;
      const fh = (fw * FRAME_H) / FRAME_W;
      const fx = -6.7;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), boardMat(frameTexture(bright), bright, 0.9));
      face.position.set(fx, 2.55, D / 2 - 0.07);
      face.rotation.y = Math.PI;
      face.userData.noAO = true;
      cards.add(face);
      addBox(statics, backM, fw + 0.1, fh + 0.1, 0.04, fx, 2.55, D / 2 - 0.04, false);
      kit.spot({ target: [fx, 2.5, D / 2 - 0.2], from: [fx, H - 0.2, D / 2 - 4.2], intensity: 70, angle: 0.55, color: 0xfff0dc, cone: false });
      kit.panel({ title: TEXT.controls.title, body: TEXT.controls.lines.join('\n'), kicker: TEXT.controls.kicker, color: ELEC_LOBBY_COLOR, width: 2.3, ratio: 0.95, pos: [-2.92, D / 2 - 0.06], rotY: Math.PI, y: 2.2 });
    }
    if (this.photos.length) {
      const px = 3.3;
      const lp = EVENTS.map((e) => ({ e, p: lobbyPhotoOf(this.photos, e) })).filter((x): x is { e: ElecEvent; p: PhotoInfo } => !!x.p);
      const ph = new THREE.Group();
      const board = panelMesh({
        title: BOARDS.photos.title,
        kicker: BOARDS.photos.kicker,
        body: [BOARDS.photos.body, BOARDS.photoCount(this.photos.length, lp.length)].join('\n'),
        color: ELEC_LOBBY_COLOR,
        width: 2.6,
        ratio: 0.75
      });
      board.position.set(0, 2.4, D / 2 - 0.06 - (D / 2 - 2.6));
      board.rotation.y = Math.PI;
      ph.add(board);
      kit.station({ id: 'photos', title: BOARDS.photos.title, pos: [px, D / 2 - 2.6], object: ph, pedestal: 'none', size: 0.8, collide: 0, reach: 2.4, bubbleY: 1.6, spot: false, verb: BOARDS.photos.verb, experience: new TabsExperience(this, 2) });
      kit.spot({ target: [px, 2.4, D / 2 - 0.2], from: [px, H - 0.2, D / 2 - 3.6], intensity: 45, angle: 0.5, color: 0xfff0dc, cone: false });
      // 로비 사진: x 5.2~11.4 에 두 줄까지. 칸마다 너비와 높이 안에 들게(세로로 긴 사진은 높이로 줄인다)
      const x0 = 5.2;
      const x1 = 11.4;
      const rows = lp.length > 5 ? 2 : 1;
      const perRow = Math.max(1, Math.ceil(lp.length / rows));
      const cellW = (x1 - x0) / perRow;
      const rowH = rows === 2 ? 1.45 : 2.0;
      lp.forEach(({ e, p }, k) => {
        const row = Math.floor(k / perRow);
        if (row > 1) return;
        const col = k % perRow;
        const aspect = p.w && p.h ? p.w / p.h : 4 / 3;
        const pw = Math.min(Math.min(1.5, cellW - 0.25), (rowH - 0.42) * aspect);
        const fr = photoFrame('elec', p, { width: pw, bright, frameColor: 0xb06a32 });
        if (!fr) return;
        // 남쪽 벽을 보면 동쪽(+x)이 왼쪽 — 왼쪽에서 오른쪽으로 카드 번호가 늘게 놓는다
        const x = x1 - (col + 0.5) * cellW;
        const y = rows === 2 ? (row ? 1.55 : 3.0) : 2.4;
        fr.position.set(x, y, D / 2 - 0.08);
        fr.rotation.y = Math.PI;
        kit.root.add(fr);
        const tag = textPlane(BOARDS.photoTag(e.no, e.tag), 0.1, { size: 44, weight: 800, color: bright ? '#2a1d04' : '#ffe9c8', pad: 6 });
        tag.position.set(x, y + pw / aspect / 2 + 0.11, D / 2 - 0.07);
        tag.rotation.y = Math.PI;
        const tw = (tag.geometry as THREE.PlaneGeometry).parameters.width;
        if (tw > cellW - 0.1) tag.scale.setScalar((cellW - 0.1) / tw);
        kit.root.add(tag);
      });
    }

    // ── 바닥 띠 「네 개의 관」 ──
    {
      const pw = 8.4;
      const ph = (pw * PATH_H) / PATH_W;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), boardMat(pathTexture(bright), bright, 0.7));
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.014, 8.0);
      strip.userData.noAO = true;
      strip.renderOrder = 1;
      kit.root.add(strip);
    }

    // ── 안내 로봇 ──
    const robot = guideRobot(ELEC_LOBBY_COLOR, 0xfff2c8);
    this.minis.push(robot);
    robot.object.rotation.y = Math.PI * 0.9;
    kit.spot({ target: [3.6, 0.9, 10.0], from: [3.2, H - 0.4, 11.6], intensity: 70, angle: 0.22, cone: true, coneOpacity: 0.06 });
    kit.talk({ id: 'guide', title: TEXT.robot.name, pos: [3.6, 10.0], object: robot.object, collide: 0.45, reach: 2.2, experience: new GuideExperience(this, robot.object), bubbleY: 1.7 });

    // ── 조명: 입구 ──
    kit.spot({ target: [0, 0.5, 8], from: [0.5, H - 0.2, 11], intensity: 140, angle: 0.8, cone: false });

    kit.root.add(cards);
    mergeStatic(cards);
    mergeStatic(statics);
    mergeKitPanels(kit.root, 'lobby:panels');
    mergeLobbyDoors(kit, room.doors, [facade]);
    this.updaters.push(ceilingHider(kit, H));
    kit.spawn(0, D / 2 - 1.6, Math.PI);
    if (import.meta.env.DEV) {
      const w = window as unknown as { __elecCircuit?: () => unknown; __elecSwitch?: () => void };
      w.__elecCircuit = () => this.circuitReport();
      w.__elecSwitch = () => this.toggleSwitch();
    }
  }

  /** 마지막 전등(16): 벽 맨 위 줄 가운데. 덮개 재질 · 빛 무리 · 점광원은 스위치에 따라 켜고 끈다 */
  private buildLamp(kit: HallKit, P: Pal, statics: THREE.Group, cards: THREE.Group, atlas: Atlas, i: number, s: Slot, rimM: THREE.Material, padM: THREE.Material, backM: THREE.Material, open: () => void): void {
    const bright = this.bright;
    const e = EVENTS[i]!;
    this.lampMat = new THREE.MeshStandardMaterial({ color: 0xfffdf4, roughness: 0.25, emissive: 0xfff6e0, emissiveIntensity: bright ? 1.4 : 2.6 });
    const g = Mi.ledLamp(P, this.lampMat);
    g.scale.setScalar(1.15);
    g.position.set(s.x, s.v + 0.02, WALL_Z + 0.4);
    statics.add(g);
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.1, SHELF_T, 0.72), padM);
    shelf.position.set(s.x, s.v - SHELF_T / 2 + 0.02, WALL_Z + 0.39);
    statics.add(shelf);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(1.14, SHELF_T + 0.02, 0.04), rimM);
    rim.position.set(s.x, s.v - SHELF_T / 2 + 0.02, WALL_Z + 0.76);
    statics.add(rim);
    this.lampSprite = glowSprite(0xfff3d6, 3.4, bright ? 0.55 : 0.85);
    this.lampSprite.position.set(s.x, s.v + 0.95, WALL_Z + 0.7);
    kit.root.add(this.lampSprite);
    this.lampLight = new THREE.PointLight(0xfff3dc, bright ? 18 : 40, 14, 1.6);
    this.lampLight.position.set(s.x, s.v + 0.9, WALL_Z + 1.3);
    kit.root.add(this.lampLight);
    const th = WTAG_W * TAG_K;
    const ty = s.v - 0.2 - th / 2;
    const back = new THREE.Mesh(new THREE.BoxGeometry(WTAG_W + 0.06, th + 0.06, 0.03), backM);
    back.position.set(s.x, ty, WALL_Z + 0.045);
    statics.add(back);
    const tag = uvPlane(atlas.mat, atlas.uv(i), WTAG_W, th);
    tag.position.set(s.x, ty, WALL_Z + 0.064);
    cards.add(tag);
    const lab = textPlane(TEXT.timeline.lamp, 0.24, { size: 72, weight: 900, color: '#ffffff', pad: 6 });
    lab.position.set(s.x, ty - th / 2 - 0.3, WALL_Z + 0.06);
    cards.add(lab);
    kit.addInteractable({ id: `card:${e.no}`, kind: 'station', x: s.x, z: WALL_Z + 2.8, reach: 0.75, anchor: new THREE.Vector3(s.x, s.v - 0.6, WALL_Z + 0.5), label: `연표 ${e.no} · ${e.year}`, action: open });
  }

  /** 바닥의 점 from → 문 앞 f 까지 지날 점들 */
  private route(from: THREE.Vector3, f: { x: number; z: number }): THREE.Vector3[] {
    const y = 0.08;
    return [new THREE.Vector3(from.x, y, from.z), new THREE.Vector3((from.x + f.x) / 2, y, (from.z + f.z) / 2 + 0.6), new THREE.Vector3(f.x, y, f.z)];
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
    const d = Math.min(dt, 0.1);
    // 빛 알갱이: 회로가 닫혀 있을 때만 움직인다(열리면 그 자리에 멈춤 — 수는 그대로)
    if (this.closed) this.dots?.update(d);
    // 칼날: 닫힘 0, 열림 −1.1 rad(손잡이가 위로)
    const want = this.closed ? 0 : -1.1;
    this.bladeA += (want - this.bladeA) * Math.min(1, d * 8);
    if (this.blade) this.blade.rotation.z = this.bladeA;
    // 전등·구리 길 빛
    const goal = this.closed ? 1 : 0;
    this.glow += (goal - this.glow) * Math.min(1, d * 6);
    if (Math.abs(this.glow - goal) < 1e-3) this.glow = goal;
    const k = this.glow;
    if (this.lampMat) this.lampMat.emissiveIntensity = (this.bright ? 1.4 : 2.6) * k + 0.03;
    if (this.lampSprite) this.lampSprite.material.opacity = (this.bright ? 0.55 : 0.85) * k * (0.92 + 0.08 * Math.sin(t * 2.2));
    if (this.lampLight) this.lampLight.intensity = (this.bright ? 18 : 40) * k;
    if (this.traceMat) this.traceMat.emissiveIntensity = (this.bright ? 0.12 : 0.35) * (0.25 + 0.75 * k);
    if (this.guide) {
      this.guide.dots.update(dt);
      if (t > this.guide.until) this.clearGuide();
    }
  }

  dispose(): void {
    this.clearGuide();
    this.minis = [];
    this.updaters = [];
    this.dots = null;
    this.blade = null;
    this.lampMat = null;
    this.lampSprite = null;
    this.lampLight = null;
    this.traceMat = null;
    this.kit = null;
    if (import.meta.env.DEV) {
      const w = window as unknown as { __elecCircuit?: () => unknown; __elecSwitch?: () => void };
      delete w.__elecCircuit;
      delete w.__elecSwitch;
    }
  }
}

export function createElecLobby(): Hall {
  return new ElecLobby();
}
