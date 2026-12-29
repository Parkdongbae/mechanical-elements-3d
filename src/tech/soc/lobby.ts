/// <reference types="vite/client" />
// 기술과 사회 박물관 로비(docs/tech-soc-inv-plan.md, docs/tech-text/soc/lobby.md, 판정 docs/tech-text/soc/_rulings.md).
// 다른 기술 박물관 로비와 같은 틀(네모 홀, 남쪽 = 입구)에 「마을과 도시가 만나는 광장」 꼴(밝은 돌바닥, 가로등, 긴 의자, 화분, 위 벽의 마을·도시 그림)을 입혔다.
//  - 북쪽 벽 전체: **맞물려 도는 톱니 연표**(판정 14·23). 톱니바퀴 스무 개(모듈 0.08 m, 이 16~26개)가 왼쪽에서 오른쪽으로 지그재그로 한 줄로 맞물려 돈다.
//    짝수 번째(1·3·5 …)는 아래 줄(축 높이 1.55 m)에 틈 0.16 m 를 두고 늘어서고, 홀수 번째는 두 이웃 사이 골짜기에 놓인다(두 원의 교점 —
//    축 사이 거리 = 두 피치원 반지름의 합). 이 모양은 인벌류트(압력각 25°, 뒤틈 6 %), 이웃한 바퀴의 처음 각도는 맞물리는 곳에서 한쪽은 이, 한쪽은 골이 마주 보게 맞췄다.
//    빠르기: 첫 바퀴 0.16 rad/s, 다음 바퀴는 이 수 비만큼(ω₂ = −ω₁·N₁/N₂). 맨 앞 바퀴의 손잡이를 돌리면 전체가 잠깐 빨라졌다 느려진다.
//    바퀴마다 가운데에 **돌지 않는 받침**(둥근 판 + 꼬리표 + 소품 선반) — 글이 뒤집히지 않는다. 다음 바퀴를 가리키는 작은 화살표도 받침에 붙어 있다.
//    도는 바퀴는 바퀴마다 한 메시(그리기 호출 20 + 손잡이 1), 나머지는 재질 묶음으로 합친다.
//  - 입구: 「기술이란」 판(기술의 뜻·특성·과학과 기술), 조작법 판, 바닥 띠 「기술과 사회」 네 칸, 안내 로봇.
//  - 문: 서쪽 벽 1관(남쪽)·2관(북쪽), 동쪽 벽 3관(북쪽)·4관(남쪽). 문마다 옆에 소품 받침과 요약 판. 열리지 않은 관은 닫힌 문 + 「준비 중」(눌러도 안내 글만).
//  - 서쪽 벽 남쪽: 「그때 → 지금」 견줌 벽 세 칸(판정 19). 동쪽 벽 남쪽: 사람과 한 일 판(초상 없음). 남쪽 벽: 사진 출처 판·로비 사진(사진이 있을 때).
// 사진 표(src/tech/soc/photos.ts)는 다른 작업자가 만든다 — 파일이 없거나 비어 있으면 사진 자리를 건너뛰고, 파일이 생기면 저절로 읽는다(import.meta.glob).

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
import { miniBulb, miniPhone, miniType } from '../inv/minis';
import { SOC_HALLS, SOC_KOREA, SOC_LOBBY_COLOR, SOC_STATIONS, socHallInfo, isSocHallOpen } from './registry';
import { BOARDS, CHAIN, COMPARE, EVENTS, PEOPLE, TABS_TEXT, TEXT, type CompareCell, type MiniKey, type SocEvent } from './lobbyData';
import * as Mi from './minis';
import { Pal } from './minis';

// ───────── 사진 표(있으면) ─────────

const photoMods = import.meta.glob<Record<string, unknown>>('./photos.ts', { eager: true });
const isPhoto = (v: unknown): v is PhotoInfo => !!v && typeof v === 'object' && typeof (v as PhotoInfo).id === 'string' && typeof (v as PhotoInfo).file === 'string';
/** photos.ts 가 내보낸 사진 배열(이름과 상관없이 첫 배열). 없으면 빈 배열 */
function socPhotos(): PhotoInfo[] {
  for (const m of Object.values(photoMods))
    for (const v of Object.values(m ?? {})) if (Array.isArray(v) && v.length && v.every(isPhoto)) return (v as PhotoInfo[]).filter((p) => licenseOk(p.license));
  return [];
}
/** 연표 카드에 짝지은 로비 사진(사진 표의 station 이 카드 번호를 가리키는 여러 꼴을 받는다: lobby-1, T-01, lobby-T-01 …) */
function lobbyPhotoOf(list: PhotoInfo[], e: SocEvent): PhotoInfo | undefined {
  const n = e.no;
  const nn = String(n).padStart(2, '0');
  const keys = new Set([`lobby-${n}`, `lobby-${nn}`, `T-${n}`, `T-${nn}`, `lobby-T-${nn}`, `lobby:T-${nn}`, `card-${n}`, `card-${nn}`, `lobby-card-${n}`, `lobby-card-${nn}`]);
  return list.find((p) => (p.station && keys.has(p.station)) || keys.has(p.id));
}

// ───────── 방 치수 ─────────
const W = 24;
const D = 28;
const H = 7.0;
/** 북쪽 벽(톱니 연표) z */
const WALL_Z = -D / 2;
/** 문 */
const DOOR_W = 2.6;
const DOOR_H = 3.6;

// ───────── 톱니 연표 치수 ─────────
/** 모듈(m) — 피치원 지름 = 모듈 × 이 수 */
const MOD = 0.08;
/** 압력각 25°, 뒤틈(이 두께에서 빼는 몫) 6 % */
const PRESS = (25 * Math.PI) / 180;
const BACKLASH = 0.06;
/** 이 수(때 순서): 짝수 번째(아래 줄)는 22~26, 홀수 번째(위 골짜기)는 16·18 */
const TEETH = [24, 16, 22, 18, 26, 16, 22, 18, 24, 16, 22, 18, 26, 16, 24, 18, 22, 16, 24, 18];
/** 아래 줄 축 높이, 아래 줄 바퀴 사이 틈 */
const Y_LOW = 1.55;
const GAP_LOW = 0.16;
/** 바퀴 두께, 벽 앞 바퀴 뒷면 z */
const GEAR_T = 0.1;
const GEAR_Z = WALL_Z + 0.2;
/** 첫 바퀴 빠르기(rad/s) */
const OMEGA = 0.16;
/** 돌지 않는 받침: 둥근 판 반지름(가장 작은 바퀴 이뿌리 0.54 m 안쪽) */
const HUB_R = 0.47;
/** 꼬리표 크기(아틀라스 칸 640 × 300) */
const TAG_W = 0.8;
/** 꼬리표 가운데(축에서 아래로) · 소품 선반 높이(축에서 위로) · 소품 최대 너비·높이 */
const TAG_DY = -0.09;
const LEDGE_DY = 0.12;
const PROP_W = 0.4;
const PROP_H = 0.27;
const TAG_H = (TAG_W * 300) / 640;
/** 받침 앞면 z(바퀴 앞면에서 띄움) */
const HUB_Z = GEAR_Z + GEAR_T + 0.03;
/** 걷는 눈높이·톱니 앞 거리(꼬리표 기울기) */
const EYE_Y = 1.6;
const EYE_D = 2.3;
/** 카드 말풍선 줄 z */
const CARD_Z = WALL_Z + 2.4;

interface GearSpec {
  n: number;
  x: number;
  y: number;
  /** 피치원 반지름 */
  r: number;
  /** 처음 각도와 첫 바퀴 각도에 대한 배(부호 = 도는 방향) */
  theta0: number;
  k: number;
}

/** 바퀴 배치: 아래 줄은 한 높이에 틈을 두고, 위 줄은 두 이웃 사이 골짜기(두 원의 교점), 마지막은 위 줄 평균 높이에 */
function layoutGears(): GearSpec[] {
  const n = TEETH.length;
  const rr = (k: number): number => (MOD * TEETH[k]!) / 2;
  const tip = (k: number): number => rr(k) + MOD;
  const P: [number, number][] = new Array(n);
  P[0] = [0, Y_LOW];
  for (let i = 2; i < n; i += 2) P[i] = [P[i - 2]![0] + tip(i - 2) + tip(i) + GAP_LOW, Y_LOW];
  for (let i = 1; i < n - 1; i += 2) {
    const [x1, y1] = P[i - 1]!;
    const x2 = P[i + 1]![0];
    const d1 = rr(i - 1) + rr(i);
    const d2 = rr(i) + rr(i + 1);
    const Dx = x2 - x1;
    const a = (d1 * d1 - d2 * d2 + Dx * Dx) / (2 * Dx);
    P[i] = [x1 + a, y1 + Math.sqrt(d1 * d1 - a * a)];
  }
  if (n % 2 === 0) {
    const highs = P.filter((p, i) => i % 2 === 1 && p).map((p) => p[1]);
    const yH = highs.reduce((s, v) => s + v, 0) / highs.length;
    const d = rr(n - 2) + rr(n - 1);
    const dy = yH - Y_LOW;
    P[n - 1] = [P[n - 2]![0] + Math.sqrt(d * d - dy * dy), yH];
  }
  const span = P[n - 1]![0];
  const off = (tip(0) - tip(n - 1) - span) / 2;
  const out: GearSpec[] = [];
  for (let i = 0; i < n; i++) {
    const N = TEETH[i]!;
    const [x, y] = P[i]!;
    if (i === 0) {
      out.push({ n: N, x: x + off, y, r: rr(0), theta0: 0, k: 1 });
      continue;
    }
    const prev = out[i - 1]!;
    const alpha = Math.atan2(y - prev.y, x + off - prev.x);
    // 앞 바퀴의 맞물리는 곳(방향 alpha)의 이 자리(정수 = 이 가운데) → 이 바퀴는 반 칸 어긋나게(골이 마주 보게)
    const s1 = ((alpha - prev.theta0) * prev.n) / (Math.PI * 2);
    const theta0 = alpha + Math.PI - ((Math.PI * 2) / N) * (0.5 - s1);
    out.push({ n: N, x: x + off, y, r: rr(i), theta0, k: (-prev.k * prev.n) / N });
  }
  return out;
}
const GEARS = layoutGears();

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
  for (let k = 0; k <= 7; k++) flank.push(r0 + ((ra - r0) * k) / 7);
  const pts: THREE.Vector2[] = [];
  const P = (rho: number, a: number): THREE.Vector2 => new THREE.Vector2(rho * Math.cos(a), rho * Math.sin(a));
  for (let t = 0; t < N; t++) {
    const c = (t / N) * Math.PI * 2;
    for (const rho of flank) pts.push(P(rho, c - beta(rho)));
    const bt = beta(ra);
    pts.push(P(ra, c - bt * 0.33), P(ra, c + bt * 0.33));
    for (let k = flank.length - 1; k >= 0; k--) pts.push(P(flank[k]!, c + beta(flank[k]!)));
    // 이뿌리 원(다음 이까지)
    const a0 = c + beta(rf);
    const a1 = c + (Math.PI * 2) / N - beta(rf);
    for (let k = 1; k <= 3; k++) pts.push(P(rf, a0 + ((a1 - a0) * k) / 4));
  }
  return pts;
}
/** 바퀴 꼴(바깥선 + 축 구멍 + 무게 덜기 구멍) */
function gearGeometry(N: number, outline: THREE.Vector2[]): THREE.ExtrudeGeometry {
  const s = new THREE.Shape(outline);
  const rf = (MOD * N) / 2 - 1.25 * MOD;
  const axle = new THREE.Path();
  axle.absarc(0, 0, 0.06, 0, Math.PI * 2, true);
  s.holes.push(axle);
  const inner = HUB_R + 0.04;
  const outer = rf - 0.08;
  const hr = ((outer - inner) / 2) * 0.92;
  if (hr > 0.06) {
    const rho = (inner + outer) / 2;
    const n = N >= 24 ? 6 : 5;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const h = new THREE.Path();
      h.absarc(rho * Math.cos(a), rho * Math.sin(a), hr, 0, Math.PI * 2, true);
      s.holes.push(h);
    }
  }
  return new THREE.ExtrudeGeometry(s, { depth: GEAR_T, bevelEnabled: false, curveSegments: 14 });
}

/** 점이 다각형 안에 있나(짝홀 규칙) */
function inPoly(p: THREE.Vector2, poly: THREE.Vector2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

const hallColor = (id: string | null | undefined): number => SOC_HALLS.find((h) => h.id === id)?.color ?? SOC_LOBBY_COLOR;

/** 문 i(0~3)의 벽·자리: 1관 서쪽 벽 남쪽, 2관 서쪽 벽 북쪽, 3관 동쪽 벽 북쪽, 4관 동쪽 벽 남쪽 */
function doorWall(i: number): { wall: Wall; offset: number; x: number; z: number; rotY: number; inward: [number, number] } {
  const west = i < 2;
  const rotY = west ? Math.PI / 2 : -Math.PI / 2;
  const z = i === 0 || i === 3 ? 2.5 : -5.5;
  return { wall: west ? 'w' : 'e', offset: z, x: west ? -W / 2 : W / 2, z, rotY, inward: [Math.sin(rotY), Math.cos(rotY)] };
}

const MINI: Record<MiniKey, (c: number, P: Pal) => Mini> = {
  stone: Mi.miniStoneTool,
  farm: Mi.miniFarm,
  pot: Mi.miniPot,
  type: miniType,
  press: Mi.miniPress,
  steam: Mi.miniSteamEngine,
  loco: Mi.miniLoco,
  phone: miniPhone,
  bulb: miniBulb,
  lamp: Mi.miniLamp,
  rail: Mi.miniRail,
  assembly: Mi.miniAssembly,
  eniac: Mi.miniEniac,
  link: Mi.miniLink,
  highway: Mi.miniHighway,
  vial: Mi.miniVial,
  koreanet: Mi.miniKoreaNet,
  web: Mi.miniWeb,
  smartphone: Mi.miniSmartphone,
  baduk: Mi.miniBaduk
};
const DOOR_MINI: Record<string, (c: number, P: Pal) => Mini> = { meaning: Mi.miniScope, change: Mi.miniSteamEngine, standard: Mi.miniBolt, solve: Mi.miniPaperBridge };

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
/** 머리글 강조색(밝은 화면은 짙은 황토, 어두운 화면은 황동빛) */
const accent = (bright: boolean): string => (bright ? '#7a4a0c' : '#f0bf6a');

/** 판 그림을 비추는 재질(밝은 전시장도 글이 옅어지지 않게 조금 스스로 빛남) */
function boardMat(t: THREE.Texture, bright: boolean, k = 1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: (bright ? 0.1 : 0.75) * k, roughness: 0.65 });
}
/** 판 테두리(종이 바탕 + 황동빛 테) */
function boardFrame(g: CanvasRenderingContext2D, w: number, h: number, bright: boolean): void {
  g.fillStyle = bright ? '#fbf8f1' : '#17150f';
  roundRect(g, 0, 0, w, h, 30);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = hex(SOC_LOBBY_COLOR);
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

// ───────── 아틀라스(꼬리표 20 + 닫힌 문 이름판 4) ─────────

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
  const ink = bright ? '#15120c' : '#faf5ea';
  const paper = bright ? '#fdfaf2' : '#1d1b17';
  const cell = (k: number): [number, number] => [(k % ATLAS_COLS) * CELL_W, Math.floor(k / ATLAS_COLS) * CELL_H];
  g.textBaseline = 'top';
  EVENTS.forEach((e, k) => {
    const [x, y] = cell(k);
    const col = e.korea ? SOC_KOREA : hallColor(e.hall);
    g.fillStyle = paper;
    roundRect(g, x + 6, y + 6, CELL_W - 12, CELL_H - 12, 26);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = hex(col);
    roundRect(g, x + 9, y + 9, CELL_W - 18, CELL_H - 18, 23);
    g.stroke();
    // 머리 띠: 번호 동그라미 + 연도(흰 글)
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
    // 머리 띠 오른쪽: 다음 톱니 쪽 화살표(아래 줄 → 오른쪽 위, 위 줄 → 오른쪽 아래)
    let right = x + CELL_W - 26;
    const nx = GEARS[k + 1];
    const gs = GEARS[k]!;
    if (nx) {
      const dir = Math.atan2(nx.y - gs.y, nx.x - gs.x);
      g.save();
      g.translate(right - 26, y + 57);
      g.rotate(-dir);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(24, 0);
      g.lineTo(-14, -22);
      g.lineTo(-5, 0);
      g.lineTo(-14, 22);
      g.closePath();
      g.fill();
      g.restore();
      right -= 64;
    }
    if (e.korea) {
      g.font = `900 30px ${FONT}`;
      const tw = g.measureText(TABS_TEXT.koreaTag).width + 30;
      g.fillStyle = '#ffffff';
      roundRect(g, right - tw, y + 33, tw, 48, 24);
      g.fill();
      g.fillStyle = hex(SOC_KOREA);
      g.fillText(TABS_TEXT.koreaTag, right - tw + 15, y + 42);
      right -= tw + 12;
    }
    const ys = fitFont(g, e.year, 900, 54, right - (x + 116), 28);
    g.fillStyle = '#ffffff';
    g.fillText(e.year, x + 116, y + 30 + (54 - ys) / 2);
    // 이름(두 줄까지)
    g.fillStyle = ink;
    let s = 62;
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
  // 닫힌 문 이름판(어두운 판 + 흰 글)
  SOC_HALLS.forEach((h, i) => {
    const [x, y] = cell(EVENTS.length + i);
    g.fillStyle = '#1e1b18';
    roundRect(g, x + 4, y + 4, CELL_W - 8, CELL_H - 8, 20);
    g.fill();
    g.fillStyle = hex(h.color);
    g.fillRect(x + 4, y + CELL_H - 26, CELL_W - 8, 10);
    g.textAlign = 'center';
    g.font = `800 40px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(`${i + 1}관`, x + CELL_W / 2, y + 22);
    const s = fitFont(g, h.short, 900, 88, CELL_W - 60, 44);
    g.fillText(h.short, x + CELL_W / 2, y + 78 + (88 - s) / 2);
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

// ───────── 판 그림: 입구 판·연표 머리 띠·바닥 띠·견줌 벽·사람 판·위 벽 그림 ─────────

/** 「기술이란」 판 1600 × 1130 */
const FRAME_W = 1600;
const FRAME_H = 1130;
function frameTexture(bright: boolean): THREE.CanvasTexture {
  const F = TEXT.frame;
  const [c, g] = canvas(FRAME_W, FRAME_H);
  const ink = bright ? '#15120c' : '#f8f4ea';
  const sub = bright ? '#2c2820' : '#e8dfcc';
  boardFrame(g, FRAME_W, FRAME_H, bright);
  g.textBaseline = 'top';
  g.font = `800 32px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(F.kicker, 70, 50);
  g.font = `900 80px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.title, 70, 92);
  g.font = `700 39px ${FONT}`;
  let y = 204;
  for (const line of F.lines) y = para(g, line, 70, y, FRAME_W - 140, 53) + 14;
  // 기술의 특성(다섯 칸)
  y += 6;
  g.font = `900 46px ${FONT}`;
  g.fillText(F.traitsTitle, 70, y);
  const tw = g.measureText(F.traitsTitle).width;
  g.font = `700 32px ${FONT}`;
  g.fillStyle = sub;
  g.fillText(F.traits, 70 + tw + 30, y + 10);
  y += 68;
  const n = F.traitWords.length;
  const cg = 16;
  const cw = (FRAME_W - 140 - cg * (n - 1)) / n;
  F.traitWords.forEach((w, k) => {
    const x = 70 + k * (cw + cg);
    g.fillStyle = hex(SOC_LOBBY_COLOR);
    roundRect(g, x, y, cw, 88, 18);
    g.fill();
    g.textAlign = 'center';
    fitFont(g, w, 900, 40, cw - 16, 24);
    g.fillStyle = '#2a1a04';
    g.fillText(w, x + cw / 2, y + 24);
    g.textAlign = 'left';
  });
  y += 126;
  // 과학과 기술(두 칸)
  g.font = `900 46px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.pairTitle, 70, y);
  const pw = g.measureText(F.pairTitle).width;
  g.font = `700 32px ${FONT}`;
  g.fillStyle = sub;
  g.fillText(F.pairNote, 70 + pw + 30, y + 10);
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
    g.strokeStyle = i ? hex(0x2a8a76) : hex(0x4a6fcc);
    roundRect(g, x, y, kw, kh, 22);
    g.stroke();
    g.font = `900 52px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(p.name, x + 28, y + 20);
    g.font = `800 38px ${FONT}`;
    g.fillStyle = sub;
    g.fillText(p.what, x + 28, y + 90);
  });
  y += kh + 40;
  g.font = `700 38px ${FONT}`;
  g.fillStyle = ink;
  para(g, F.halls, 70, y, FRAME_W - 140, 50, 2);
  return tex(c);
}

/** 연표 머리 띠(북쪽 벽, 톱니 위) 3200 × 420 */
const HEAD_W = 3200;
const HEAD_H = 420;
function headTexture(bright: boolean): THREE.CanvasTexture {
  const T = TEXT.timeline;
  const [c, g] = canvas(HEAD_W, HEAD_H);
  const ink = bright ? '#15120c' : '#ffffff';
  boardFrame(g, HEAD_W, HEAD_H, bright);
  g.textBaseline = 'top';
  // 왼쪽: 머리 + 제목
  g.font = `800 38px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(`연표 · ${EVENTS.length}가지 사건`, 80, 48);
  g.font = `900 112px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(T.wall, 80, 98);
  const tw = g.measureText(T.wall).width;
  // 가운데: 다짐 글(큰 글) + 읽는 법
  const x0 = 80 + tw + 90;
  g.fillStyle = hex(SOC_LOBBY_COLOR);
  g.fillRect(x0 - 46, 60, 10, 300);
  g.font = `900 62px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(T.motto, x0, 56);
  g.font = `700 36px ${FONT}`;
  g.fillStyle = bright ? '#2c2820' : '#ece4d2';
  let y = para(g, T.sub, x0, 150, HEAD_W - x0 - 560, 48, 2);
  g.font = `700 31px ${FONT}`;
  para(g, T.note, x0, y + 10, HEAD_W - x0 - 560, 42, 2);
  // 오른쪽: 보기(우리나라 · 이어지는 관 색)
  const lx = HEAD_W - 500;
  const item = (yy: number, color: number, label: string): void => {
    g.fillStyle = hex(color);
    roundRect(g, lx, yy, 64, 44, 12);
    g.fill();
    g.font = `800 34px ${FONT}`;
    g.fillStyle = ink;
    fitFont(g, label, 800, 34, 380, 22);
    g.fillText(label, lx + 84, yy + 4);
  };
  item(70, SOC_KOREA, T.legendKorea);
  item(150, hallColor('change'), `→ ${SOC_HALLS.find((h) => h.id === 'change')?.name ?? ''}`);
  item(230, hallColor('meaning'), `→ ${SOC_HALLS.find((h) => h.id === 'meaning')?.name ?? ''}`);
  return tex(c);
}

/** 바닥 띠 「기술과 사회」 3000 × 440 */
const PATH_W = 3000;
const PATH_H = 440;
function pathTexture(bright: boolean): THREE.CanvasTexture {
  const P = TEXT.path;
  const [c, g] = canvas(PATH_W, PATH_H);
  g.fillStyle = bright ? 'rgba(253,250,242,0.96)' : 'rgba(24,22,18,0.94)';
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
    g.fillStyle = bright ? '#15120c' : '#ffffff';
    fitFont(g, cl.name, 900, 44, cw - 130, 28);
    g.fillText(cl.name, x + 110, y + 34);
    g.font = `700 31px ${FONT}`;
    g.fillStyle = bright ? '#2c2820' : '#ece4d2';
    para(g, cl.line, x + 30, y + 116, cw - 60, 41, 3);
    g.font = `800 30px ${FONT}`;
    g.fillStyle = bright ? new THREE.Color(col).multiplyScalar(0.7).getStyle() : hex(col);
    g.fillText(`→ ${SOC_HALLS.find((h) => h.id === cl.hall)?.name ?? ''}`, x + 30, y + 248);
    if (k < n - 1) {
      const ax = x + cw + gap / 2;
      g.fillStyle = bright ? '#15120c' : '#ffffff';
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

/** 그때 → 지금 벽(2700 × 1150): 세 칸, 칸마다 그때·지금 막대 */
const CMP_W = 2700;
const CMP_H = 1150;
function compareTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(CMP_W, CMP_H);
  const ink = bright ? '#15120c' : '#f8f4ea';
  boardFrame(g, CMP_W, CMP_H, bright);
  g.textBaseline = 'top';
  g.fillStyle = hex(SOC_LOBBY_COLOR);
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
      g.font = `900 38px ${FONT}`;
      g.fillStyle = accent(bright);
      g.fillText(label, x + 30, yy);
      yy += 50;
      g.font = `700 38px ${FONT}`;
      g.fillStyle = ink;
      yy = para(g, text, x + 30, yy, cw - 60, 50, 4) + 18;
    };
    say('그때', cell.then);
    say('지금', cell.now);
    // 막대 둘(그때 · 지금, 칸 안의 값에 비례)
    const max = Math.max(cell.bars[0], cell.bars[1]);
    const bw = cw - 60 - 120;
    const by = Math.max(yy + 14, CMP_H - 46 - 24 - (cell.foot ? 150 : 40) - 150);
    const bar = (k: number, label: string, v: number, txt?: string): void => {
      const y2 = by + k * 76;
      g.font = `900 34px ${FONT}`;
      g.fillStyle = ink;
      g.fillText(label, x + 30, y2 + 10);
      const len = (bw * v) / max;
      g.fillStyle = k ? hex(hc) : bright ? '#b9ad98' : '#6d6555';
      roundRect(g, x + 120, y2, len, 54, 12);
      g.fill();
      if (txt) {
        g.font = `900 34px ${FONT}`;
        g.fillStyle = len > 260 ? '#ffffff' : ink;
        g.textAlign = len > 260 ? 'right' : 'left';
        g.fillText(txt, len > 260 ? x + 120 + len - 18 : x + 120 + len + 14, y2 + 12);
        g.textAlign = 'left';
      }
    };
    bar(0, '그때', cell.bars[0], cell.thenLabel);
    bar(1, '지금', cell.bars[1], cell.nowLabel);
    if (cell.foot) {
      g.font = `800 31px ${FONT}`;
      const footLines = wrapText(g, cell.foot, cw - 80).slice(0, 3);
      const footH = footLines.length * 40 + 24;
      const fy = CMP_H - 46 - 18 - footH;
      g.fillStyle = bright ? 'rgba(122,74,12,0.12)' : 'rgba(240,191,106,0.14)';
      roundRect(g, x + 20, fy, cw - 40, footH, 16);
      g.fill();
      g.fillStyle = accent(bright);
      footLines.forEach((l, j) => g.fillText(l, x + 36, fy + 12 + j * 40));
    }
  });
  return tex(c);
}

/** 사람 판(2400 × 1560): 머리 + 「이어서 만든 기술들」 + 세 줄 칸(이름·때·한 일) — 초상 없음 */
const PPL_W = 2400;
const PPL_H = 1560;
function peopleTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(PPL_W, PPL_H);
  const ink = bright ? '#15120c' : '#f8f4ea';
  boardFrame(g, PPL_W, PPL_H, bright);
  g.textBaseline = 'top';
  g.font = `800 32px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(BOARDS.people.kicker, 60, 42);
  g.font = `900 66px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(BOARDS.people.title, 60, 82);
  g.fillStyle = bright ? 'rgba(122,74,12,0.1)' : 'rgba(240,191,106,0.12)';
  roundRect(g, 60, 172, PPL_W - 120, 140, 20);
  g.fill();
  g.font = `900 36px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(CHAIN.title, 90, 188);
  g.font = `700 29px ${FONT}`;
  para(g, CHAIN.text, 90, 238, PPL_W - 180, 38, 2);
  const cols = 3;
  const rows = Math.ceil(PEOPLE.length / cols);
  const colW = (PPL_W - 120 - 40 * (cols - 1)) / cols;
  PEOPLE.forEach((v, i) => {
    const col = Math.floor(i / rows);
    const row = i % rows;
    const x = 60 + col * (colW + 40);
    const y = 346 + row * 196;
    g.fillStyle = hex(hallColor(v.hall));
    g.fillRect(x, y + 6, 8, 160);
    fitFont(g, v.name, 900, 38, colW - 250, 24);
    g.fillStyle = ink;
    g.fillText(v.name, x + 24, y);
    g.font = `800 29px ${FONT}`;
    g.fillStyle = accent(bright);
    g.textAlign = 'right';
    g.fillText(v.year, x + colW, y + 6);
    g.textAlign = 'left';
    g.font = `700 31px ${FONT}`;
    g.fillStyle = ink;
    const lines = wrapText(g, v.did, colW - 30);
    lines.slice(0, 3).forEach((l, k) => g.fillText(k === 2 && lines.length > 3 ? `${l.slice(0, -1)}…` : l, x + 24, y + 52 + k * 40));
  });
  return tex(c);
}

/** 위 벽 그림(마을 → 도시, 4096 × 320): 왼쪽 반 = 기와·초가 지붕 마을과 나무, 오른쪽 반 = 높은 건물과 창 — 글자·사람 없음 */
function muralTexture(bright: boolean): THREE.CanvasTexture {
  const MW = 4096;
  const MH = 320;
  const [c, g] = canvas(MW, MH);
  const sky = g.createLinearGradient(0, 0, 0, MH);
  sky.addColorStop(0, bright ? '#cfe3ee' : '#1c2433');
  sky.addColorStop(1, bright ? '#f4ead8' : '#2a2a30');
  g.fillStyle = sky;
  g.fillRect(0, 0, MW, MH);
  // 먼 산(왼쪽) → 먼 건물 줄(오른쪽)
  g.fillStyle = bright ? '#b7c7b4' : '#2c3530';
  g.beginPath();
  g.moveTo(0, MH);
  for (let x = 0; x <= MW / 2 + 200; x += 40) g.lineTo(x, 150 + 40 * Math.sin(x / 260) + 20 * Math.sin(x / 90));
  g.lineTo(MW / 2 + 200, MH);
  g.fill();
  let seed = 7;
  const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = bright ? '#a9b4c2' : '#2b3140';
  for (let x = MW / 2 - 100; x < MW; x += 60 + rnd() * 50) g.fillRect(x, 90 + rnd() * 80, 50 + rnd() * 40, MH);
  // 마을: 지붕 집과 나무
  const wall = bright ? '#efe3cc' : '#5a5246';
  const roofT = bright ? '#a88a4c' : '#6e5a35';
  const roofK = bright ? '#4d5560' : '#30353d';
  for (let x = 40; x < MW / 2 - 60; x += 150 + rnd() * 70) {
    const w = 90 + rnd() * 40;
    const h = 50 + rnd() * 20;
    const base = MH - 30 - rnd() * 20;
    g.fillStyle = wall;
    g.fillRect(x, base - h, w, h);
    g.fillStyle = bright ? '#6b4a2c' : '#2e241a';
    g.fillRect(x + w * 0.4, base - h * 0.6, w * 0.2, h * 0.6);
    const kiwa = rnd() > 0.5;
    g.fillStyle = kiwa ? roofK : roofT;
    g.beginPath();
    if (kiwa) {
      g.moveTo(x - 18, base - h);
      g.quadraticCurveTo(x + w / 2, base - h - 30, x + w + 18, base - h);
      g.lineTo(x + w + 4, base - h - 38);
      g.quadraticCurveTo(x + w / 2, base - h - 52, x - 4, base - h - 38);
    } else {
      g.moveTo(x - 12, base - h + 4);
      g.quadraticCurveTo(x + w / 2, base - h - 64, x + w + 12, base - h + 4);
    }
    g.closePath();
    g.fill();
    // 나무
    const tx = x + w + 30 + rnd() * 20;
    g.fillStyle = bright ? '#7a5a3a' : '#3a2c1e';
    g.fillRect(tx - 4, base - 60, 8, 60);
    g.fillStyle = bright ? '#6f9a5a' : '#2f4a30';
    g.beginPath();
    g.arc(tx, base - 74, 30 + rnd() * 10, 0, Math.PI * 2);
    g.fill();
  }
  // 도시: 높은 건물과 창
  for (let x = MW / 2 + 40; x < MW - 40; x += 120 + rnd() * 60) {
    const w = 80 + rnd() * 60;
    const h = 140 + rnd() * 140;
    g.fillStyle = bright ? '#8f9aa8' : '#353c4a';
    g.fillRect(x, MH - h, w, h);
    g.fillStyle = bright ? '#dfe8f2' : '#f3d28a';
    for (let yy = MH - h + 14; yy < MH - 20; yy += 26)
      for (let xx = x + 10; xx < x + w - 14; xx += 22) if (rnd() > (bright ? 0.15 : 0.45)) g.fillRect(xx, yy, 10, 14);
  }
  // 아래 땅 띠
  g.fillStyle = bright ? '#c9bea9' : '#22201c';
  g.fillRect(0, MH - 24, MW, 24);
  return tex(c);
}

/** 바닥 가운데 큰 톱니 무늬(그림 한 장, 글자 없음) */
function floorGearTexture(bright: boolean): THREE.CanvasTexture {
  const S = 1024;
  const [c, g] = canvas(S, S);
  g.clearRect(0, 0, S, S);
  const line = bright ? 'rgba(120,88,40,0.55)' : 'rgba(240,191,106,0.45)';
  const fill = bright ? 'rgba(201,138,60,0.12)' : 'rgba(201,138,60,0.12)';
  const gearPath = (cx: number, cy: number, R: number, n: number): void => {
    g.beginPath();
    for (let k = 0; k <= n * 4; k++) {
      const a = (k / (n * 4)) * Math.PI * 2;
      const rr = k % 4 === 1 || k % 4 === 2 ? R : R * 0.86;
      if (k === 0) g.moveTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a));
      else g.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a));
    }
    g.closePath();
  };
  gearPath(S / 2, S / 2, S * 0.46, 28);
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = 10;
  g.strokeStyle = line;
  g.stroke();
  g.beginPath();
  g.arc(S / 2, S / 2, S * 0.3, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(S / 2, S / 2, S * 0.08, 0, Math.PI * 2);
  g.stroke();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(S / 2 + Math.cos(a) * S * 0.08, S / 2 + Math.sin(a) * S * 0.08);
    g.lineTo(S / 2 + Math.cos(a) * S * 0.3, S / 2 + Math.sin(a) * S * 0.3);
    g.stroke();
  }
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
    private lobby: SocLobby,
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
        halls: SOC_HALLS.map((h) => ({ id: h.id, name: h.name, short: h.short, color: h.color })),
        stationName: stationName,
        text: TABS_TEXT,
        color: SOC_LOBBY_COLOR
      },
      {
        tab: (t) => this.setTab(t),
        event: (i) => this.select(i),
        inventor: (i) => this.lightHall(PEOPLE[i]?.hall ?? null, true)
      }
    );
    // 고른 톱니: 둘레 빛 고리 + 받침 위 빛
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.022, 8, 72), emissive(0xffffff, 4));
    ring.name = 'ring';
    this.marker.add(ring);
    this.halo = glowSprite(0xffc46a, 0.9, 0.7);
    this.marker.add(this.halo);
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
      // 사람 판(동쪽 벽)에서 열었으면 그 판을 본다
      this.x?.focus({ pos: [W / 2 - (narrow ? 8.5 : 6.8), 2.6, PPL_Z], target: [W / 2, 2.5, PPL_Z] }, dur);
      return;
    }
    this.x?.focus({ pos: [0, narrow ? 3.4 : 3.0, narrow ? WALL_Z + 17 : WALL_Z + 13], target: [0, 2.3, WALL_Z] }, dur);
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
    const gs = GEARS[i]!;
    const narrow = x.layer.clientWidth < 760;
    const back = narrow ? 3.9 : 2.7;
    x.focus({ pos: [gs.x + 0.15, Math.max(1.5, gs.y * 0.55 + 0.75), HUB_Z + back], target: [gs.x, gs.y + 0.02, GEAR_Z] }, first ? 1.1 : 0.8);
    const ring = this.marker.getObjectByName('ring') as THREE.Mesh | undefined;
    if (ring) {
      ring.position.set(gs.x, gs.y, GEAR_Z + GEAR_T + 0.02);
      ring.scale.setScalar(gs.r + MOD + 0.07);
      (ring.material as THREE.MeshStandardMaterial).emissive.set(EVENTS[i]!.korea ? SOC_KOREA : hallColor(EVENTS[i]!.hall));
    }
    this.halo?.position.set(gs.x, gs.y + 0.3, HUB_Z + 0.12);
    this.lightHall(EVENTS[i]!.hall, false, new THREE.Vector3(gs.x, 0.08, CARD_Z));
  }

  /** 관 문까지 빛 점 길(from 이 없으면 연표 가운데 앞). look: 카메라를 그 문 쪽으로 */
  private lightHall(id: string | null, look: boolean, from?: THREE.Vector3): void {
    this.clearPath();
    const f = id ? this.lobby.fronts.get(id) : undefined;
    const x = this.x;
    if (!f || !x) return;
    const start = from ?? new THREE.Vector3(0, 0.08, CARD_Z + 1.5);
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
  for (const list of Object.values(SOC_STATIONS)) {
    const s = list.find((x) => x.id === id);
    if (s) return s.title;
  }
  const m = /(\d+)$/.exec(id);
  const e = m ? EVENTS.find((x) => x.no === Number(m[1])) : undefined;
  return e && /^(lobby|T|card)/.test(id) ? `로비 연표 ${e.no} · ${e.tag}` : id;
}

// ───────── 체험: 견줌 벽 ─────────

class CompareExperience implements Experience {
  enter(x: ExperienceCtx): void {
    x.panel.title(COMPARE.title, TEXT.museum);
    x.panel.text(COMPARE.head);
    // 쉬움(숫자 보기) / 보통(어림해 보기)
    const mode = document.createElement('div');
    mode.className = 'tm-filter';
    const list = document.createElement('ol');
    list.className = 'tt-cmp';
    const hint = document.createElement('p');
    hint.className = 'mk-exp-small';
    hint.textContent = COMPARE.guessHint;
    const setMode = (guess: boolean): void => {
      mode.querySelectorAll('button').forEach((b, k) => b.classList.toggle('is-on', (k === 1) === guess));
      list.querySelectorAll<HTMLElement>('.tt-cmp-bar em').forEach((e) => (e.style.visibility = guess ? 'hidden' : 'visible'));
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
      const max = Math.max(c.bars[0], c.bars[1]);
      ([0, 1] as const).forEach((k) => {
        const row = document.createElement('div');
        row.className = 'tt-cmp-bar';
        const lab = document.createElement('span');
        lab.textContent = k ? '지금' : '그때';
        const i = document.createElement('i');
        i.style.setProperty('--k', `${Math.round((c.bars[k] / max) * 100)}%`);
        i.style.background = k ? css(hallColor(c.hall)) : '#b9ad98';
        const v = document.createElement('em');
        v.textContent = (k ? c.nowLabel : c.thenLabel) ?? '';
        row.append(lab, i, v);
        li.appendChild(row);
      });
      const st = SOC_STATIONS[c.hall].find((s) => s.id === c.station)?.title;
      const hp = document.createElement('p');
      const hs = document.createElement('strong');
      hs.textContent = `${TABS_TEXT.hallLabel}: `;
      hp.append(hs, `${SOC_HALLS.find((q) => q.id === c.hall)?.name ?? ''}${st ? ` · ${st}` : ''}`);
      li.appendChild(hp);
      if (c.foot) li.appendChild(noteEl(c.foot));
      list.appendChild(li);
    }
    x.panel.body.append(mode, hint, list);
    setMode(false);
    x.panel.text(COMPARE.side, 'mk-exp-small');
    const narrow = x.layer.clientWidth < 760;
    x.focus({ pos: [-W / 2 + (narrow ? 8.5 : 6.8), narrow ? 2.6 : 2.6, CMP_Z], target: [-W / 2, 2.5, CMP_Z] }, 1.0);
    x.setOrbitLimits(3, 12);
  }
  update(): void {}
  exit(): void {}
}

// ───────── 체험: 안내 로봇 ─────────

class GuideExperience implements Experience {
  constructor(
    private lobby: SocLobby,
    private robot: THREE.Object3D
  ) {}
  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.robot.name, TEXT.museum);
    x.panel.text([TEXT.robot.hello, TEXT.robot.timeline, TEXT.robot.compare, TEXT.robot.doors]);
    x.panel.text([TEXT.doors.first, TEXT.robot.pick], 'mk-exp-small');
    const list = document.createElement('div');
    list.className = 'mk-exp-halls';
    SOC_HALLS.forEach((h, i) => {
      const open = isSocHallOpen(h.id);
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
const CMP_Z = 9.4;
const PPL_Z = 9.4;

// ───────── 로비 ─────────

export class SocLobby implements Hall {
  readonly id = 'lobby' as const;
  readonly name = TEXT.name;
  readonly color = SOC_LOBBY_COLOR;
  doors: Door[] = [];
  /** 관 id → 문 앞(열린 문·닫힌 문 모두)과 방 안쪽 방향 */
  readonly fronts = new Map<string, { x: number; z: number; ix: number; iz: number }>();
  /** 사진 표(있으면) */
  readonly photos: PhotoInfo[] = socPhotos();
  private minis: Mini[] = [];
  private kit: HallKit | null = null;
  private guide: { dots: FlowDots; until: number } | null = null;
  private updaters: ((dt: number, t: number) => void)[] = [];
  private pending: number | null = null;
  /** 도는 바퀴(축 자리 그룹) · 바퀴 바깥선(맞물림 검사) · 첫 바퀴 누적 각도 · 손잡이를 돌린 때 */
  private pivots: THREE.Group[] = [];
  private outlines: THREE.Vector2[][] = [];
  private phi = 0;
  private crankAt = -99;
  private t = 0;

  /** 톱니 말풍선이 고른 카드(탭 창이 열릴 때 한 번 읽는다) */
  takePending(): number | null {
    const p = this.pending;
    this.pending = null;
    return p;
  }

  /** 바퀴 i 의 지금 각도 */
  private angle(i: number): number {
    const g = GEARS[i]!;
    return g.theta0 + g.k * this.phi;
  }

  /** 맞물림 검사(검증 스크립트가 개발 서버에서 window.__socGears() 로 부른다): 이웃마다 축 거리 오차·이 위상 오차·파고든 점 수, 이웃 아닌 바퀴의 가장 좁은 틈 */
  gearReport(): { phi: number; pairs: { i: number; distErr: number; phaseErr: number; inside: number }[]; minGap: number } {
    const pairs: { i: number; distErr: number; phaseErr: number; inside: number }[] = [];
    for (let i = 0; i + 1 < GEARS.length; i++) {
      const a = GEARS[i]!;
      const b = GEARS[i + 1]!;
      const ta = this.angle(i);
      const tb = this.angle(i + 1);
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const alpha = Math.atan2(b.y - a.y, b.x - a.x);
      const s = ((alpha - ta) * a.n) / (Math.PI * 2) + ((alpha + Math.PI - tb) * b.n) / (Math.PI * 2) - 0.5;
      const phaseErr = Math.abs(s - Math.round(s));
      // a 의 바깥선 점이 b 바깥선 안에 들어가나 / b 의 점이 a 안에 들어가나
      let inside = 0;
      const test = (from: GearSpec, tf: number, ol: THREE.Vector2[], to: GearSpec, tt: number, poly: THREE.Vector2[]): void => {
        const cf = Math.cos(tf);
        const sf = Math.sin(tf);
        const ct = Math.cos(-tt);
        const st = Math.sin(-tt);
        for (const p of ol) {
          const wx = from.x + p.x * cf - p.y * sf - to.x;
          const wy = from.y + p.x * sf + p.y * cf - to.y;
          if (wx * wx + wy * wy > (to.r + MOD + 0.01) ** 2) continue;
          if (inPoly(new THREE.Vector2(wx * ct - wy * st, wx * st + wy * ct), poly)) inside++;
        }
      };
      test(a, ta, this.outlines[i]!, b, tb, this.outlines[i + 1]!);
      test(b, tb, this.outlines[i + 1]!, a, ta, this.outlines[i]!);
      pairs.push({ i: i + 1, distErr: Math.abs(dist - a.r - b.r), phaseErr, inside });
    }
    let minGap = 99;
    for (let i = 0; i < GEARS.length; i++)
      for (let j = i + 2; j < GEARS.length; j++) {
        const a = GEARS[i]!;
        const b = GEARS[j]!;
        minGap = Math.min(minGap, Math.hypot(b.x - a.x, b.y - a.y) - a.r - b.r - 2 * MOD);
      }
    return { phi: this.phi, pairs, minGap };
  }

  build(kit: HallKit): void {
    this.kit = kit;
    const bright = kit.bright;
    const doors: DoorSpec[] = [];
    SOC_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      if (isSocHallOpen(h.id)) doors.push({ to: h.id, label: h.short, kicker: `${i + 1}관`, color: h.color, wall: dw.wall, offset: dw.offset, width: DOOR_W, height: DOOR_H });
    });
    doors.push({ to: 'home', label: TEXT.exitLabel, kicker: TEXT.exitKicker, color: 0xf0dcb8, wall: 's', offset: 0, width: 2.4, height: 3.4, verb: TEXT.exitVerb });
    const room = kit.room({
      shape: 'rect',
      width: W,
      depth: D,
      height: H,
      color: SOC_LOBBY_COLOR,
      color2: 0xf4ece2,
      floorColor: 0x3a3631,
      wallColor: 0x2c2925,
      brightFloor: 0xdcd5c8,
      brightWall: 0xf2ece2,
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
    const woodM = P.get('lWood', () => new THREE.MeshStandardMaterial({ color: bright ? 0xb98a56 : 0x8a623c, roughness: 0.6 }));
    const darkWoodM = P.get('iDarkWood', () => new THREE.MeshStandardMaterial({ color: 0x6b4526, roughness: 0.6 }));
    const brassM = P.get('iBrass', () => new THREE.MeshStandardMaterial({ color: 0xc9a04a, roughness: 0.32, metalness: 0.85 }));
    const ironM = P.get('lIron', () => darkMetal({ color: 0x2b2a28, rough: 0.4 }));
    const stoneM = P.get('lStone', () => new THREE.MeshStandardMaterial({ color: bright ? 0xcfc6b6 : 0x6a645a, roughness: 0.85 }));
    const plateM = P.get('lPlate', () => new THREE.MeshStandardMaterial({ color: bright ? 0xf1eadb : 0x2c2924, roughness: 0.55 }));
    const backM = P.get('tagBack', () => darkMetal({ color: 0x2a241d, rough: 0.35 }));
    const leafM = P.get('lLeaf', () => new THREE.MeshStandardMaterial({ color: bright ? 0x6f9a52 : 0x3d5c34, roughness: 0.8, flatShading: true }));
    const lampGlowM = P.get('lLampGlow', () => new THREE.MeshStandardMaterial({ color: 0xfff1cf, emissive: 0xffd590, emissiveIntensity: bright ? 1.2 : 2.6, roughness: 0.3 }));
    const addBox = (g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, shadow = true): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = shadow;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const addRod = (g: THREE.Object3D, mat: THREE.Material, r: number, a: THREE.Vector3, b: THREE.Vector3, seg = 8): void => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), seg), mat);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      m.castShadow = true;
      g.add(m);
    };

    // ── 광장 벽: 돌 징두리(바닥 ~ 0.9 m)와 위 돌림띠 — 출구 자리와 문 자리는 비운다 ──
    {
      const wh = 0.9;
      const t = 0.05;
      const seg = (x0: number, z0: number, x1: number, z1: number): void => {
        const len = Math.hypot(x1 - x0, z1 - z0);
        if (len < 0.05) return;
        const rot = Math.atan2(-(z1 - z0), x1 - x0);
        const g = new THREE.Group();
        addBox(g, stoneM, len, wh, t, 0, wh / 2, 0, false);
        addBox(g, darkWoodM, len, 0.06, t + 0.03, 0, wh + 0.03, 0, false);
        g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
        g.rotation.y = rot;
        statics.add(g);
      };
      const e = 0.03;
      const half = DOOR_W / 2 + 0.3;
      // 서쪽·동쪽 벽: 문 둘(z = 2.5, -5.5) 자리를 비움
      for (const x of [-W / 2 + e, W / 2 - e]) {
        seg(x, -D / 2, x, -5.5 - half);
        seg(x, -5.5 + half, x, 2.5 - half);
        seg(x, 2.5 + half, x, D / 2);
      }
      seg(-W / 2, D / 2 - e, -1.5, D / 2 - e);
      seg(1.5, D / 2 - e, W / 2, D / 2 - e);
    }

    // ── 위 벽 그림: 마을(서쪽·남쪽 서편) → 도시(동쪽·남쪽 동편) ──
    {
      const mm = new THREE.MeshStandardMaterial({ map: muralTexture(bright), roughness: 0.9, emissive: 0xffffff, emissiveIntensity: bright ? 0.05 : 0.25 });
      mm.emissiveMap = mm.map;
      const mh = 1.5;
      const my = 5.6;
      const west = uvPlane(mm, [0, 0, 0.5, 1], D - 0.4, mh);
      west.position.set(-W / 2 + 0.04, my, 0);
      west.rotation.y = Math.PI / 2;
      cards.add(west);
      const east = uvPlane(mm, [0.5, 0, 1, 1], D - 0.4, mh);
      east.position.set(W / 2 - 0.04, my, 0);
      east.rotation.y = -Math.PI / 2;
      cards.add(east);
      // 남쪽(안에서 보면 오른쪽 = 서쪽이 마을)
      const south = uvPlane(mm, [0.62, 0, 0.12, 1], W - 0.4, mh);
      south.position.set(0, my, D / 2 - 0.04);
      south.rotation.y = Math.PI;
      cards.add(south);
    }

    // ── 북쪽 벽: 톱니 연표 ──
    {
      const left = Math.min(...GEARS.map((g) => g.x - g.r - MOD)) - 0.35;
      const right = Math.max(...GEARS.map((g) => g.x + g.r + MOD)) + 0.35;
      const top = Math.max(...GEARS.map((g) => g.y + g.r + MOD)) + 0.3;
      // 뒤판(짙은 쇠판) + 황동 테
      const bw = right - left;
      const bcx = (left + right) / 2;
      const back = addBox(statics, P.get('lGearBack', () => darkMetal({ color: bright ? 0x3b3a38 : 0x24231f, rough: 0.55 })), bw, top - 0.3, 0.06, bcx, (top + 0.3) / 2, WALL_Z + 0.05, false);
      back.receiveShadow = true;
      for (const [w, h, x, y] of [
        [bw + 0.1, 0.06, bcx, top],
        [0.06, top - 0.3, left, (top + 0.3) / 2],
        [0.06, top - 0.3, right, (top + 0.3) / 2]
      ] as const)
        addBox(statics, brassM, w, h, 0.09, x, y, WALL_Z + 0.08, false);
      // 아래 돌 받침대(기계 바닥)
      addBox(statics, stoneM, bw + 0.3, 0.36, 0.9, bcx, 0.18, WALL_Z + 0.45);
      addBox(statics, darkWoodM, bw + 0.34, 0.05, 0.94, bcx, 0.385, WALL_Z + 0.45);
      kit.collider.addBox(bcx, WALL_Z + 0.55, bw / 2 + 0.2, 0.6, 0);

      // 바퀴(도는 것) · 받침(돌지 않는 것)
      const gearMats = [
        P.get('gBrass', () => new THREE.MeshStandardMaterial({ color: 0xc9a04a, roughness: 0.34, metalness: 0.8 })),
        P.get('gBronze', () => new THREE.MeshStandardMaterial({ color: 0x9a7448, roughness: 0.4, metalness: 0.75 }))
      ];
      const ringMats = new Map<number, THREE.Material>();
      const ringMat = (c: number): THREE.Material => {
        let m = ringMats.get(c);
        if (!m) ringMats.set(c, (m = P.get(`gRing${c}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, emissive: c, emissiveIntensity: bright ? 0.25 : 0.7 }))));
        return m;
      };
      GEARS.forEach((gs, i) => {
        const e = EVENTS[i]!;
        const ol = gearOutline(gs.n);
        this.outlines.push(ol);
        const pivot = new THREE.Group();
        pivot.position.set(gs.x, gs.y, GEAR_Z);
        const gm = new THREE.Mesh(gearGeometry(gs.n, ol), gearMats[i % 2]!);
        gm.castShadow = true;
        gm.receiveShadow = true;
        pivot.add(gm);
        pivot.rotation.z = gs.theta0;
        kit.root.add(pivot);
        this.pivots.push(pivot);
        // 축(벽 → 받침)
        const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, HUB_Z - WALL_Z - 0.08, 14), ironM);
        axle.rotation.x = Math.PI / 2;
        axle.position.set(gs.x, gs.y, (WALL_Z + 0.08 + HUB_Z) / 2);
        statics.add(axle);
        // 돌지 않는 둥근 판 + 테(우리나라 = 붉은 테)
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(HUB_R, HUB_R, 0.03, 40), plateM);
        disc.rotation.x = Math.PI / 2;
        disc.position.set(gs.x, gs.y, HUB_Z - 0.015);
        statics.add(disc);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(HUB_R, 0.018, 8, 48), ringMat(e.korea ? SOC_KOREA : hallColor(e.hall)));
        rim.position.set(gs.x, gs.y, HUB_Z);
        statics.add(rim);
        // 꼬리표(위 줄은 걷는 눈을 보도록 아래로 기울임)
        const tilt = Math.max(0, Math.atan2(gs.y + TAG_DY - EYE_Y, EYE_D));
        const holder = new THREE.Group();
        holder.position.set(gs.x, gs.y + TAG_DY, HUB_Z + 0.032 + Math.sin(tilt) * TAG_H * 0.5);
        holder.rotation.x = tilt;
        const tag = uvPlane(atlas.mat, atlas.uv(i), TAG_W, TAG_H);
        tag.position.z = 0.012;
        holder.add(tag);
        cards.add(holder);
        const tb = new THREE.Group();
        tb.position.copy(holder.position);
        tb.rotation.copy(holder.rotation);
        addBox(tb, backM, TAG_W + 0.03, TAG_H + 0.03, 0.016, 0, 0, 0, false);
        statics.add(tb);
        // 소품 선반 + 소품(앞 = +z)
        const ledgeY = gs.y + LEDGE_DY;
        addBox(statics, darkWoodM, 0.44, 0.022, 0.2, gs.x, ledgeY, HUB_Z + 0.1, false);
        const m = MINI[e.mini](hallColor(e.hall), P);
        m.object.rotation.y = -Math.PI / 2 + 0.42;
        m.object.updateMatrixWorld(true);
        const bx = new THREE.Box3().setFromObject(m.object);
        const span = Math.max(bx.max.x - bx.min.x, (bx.max.z - bx.min.z) * 1.6);
        const hgt = bx.max.y - bx.min.y;
        m.object.scale.multiplyScalar(Math.min(PROP_W / span, PROP_H / hgt));
        m.object.updateMatrixWorld(true);
        bx.setFromObject(m.object);
        // 뒷면을 둥근 판 앞에 붙인다(도는 바퀴 쪽으로 파고들지 않게)
        m.object.position.set(gs.x - (bx.max.x + bx.min.x) / 2, ledgeY + 0.011 - bx.min.y + 0.002, HUB_Z + 0.006 - bx.min.z);
        statics.add(m.object);
        this.minis.push(m);
        // 말풍선(바퀴 앞 바닥)
        kit.addInteractable({
          id: `card:${e.no}`,
          kind: 'station',
          x: gs.x + (i === 0 ? 0.25 : 0),
          z: CARD_Z,
          reach: 0.8,
          anchor: new THREE.Vector3(gs.x, gs.y + 0.62, HUB_Z + 0.2),
          label: `연표 ${e.no} · ${e.year}`,
          action: () => {
            this.pending = i;
            kit.open('timeline');
          }
        });
      });
      // 첫 바퀴 손잡이(바퀴와 함께 돈다): 바퀴 면에서 튀어나온 핀 + 붉은 손잡이
      {
        const g0 = GEARS[0]!;
        const a = Math.PI / 6;
        const rr = g0.r - 0.24;
        const pin = new THREE.CylinderGeometry(0.022, 0.022, 0.2, 12);
        pin.rotateX(Math.PI / 2);
        pin.translate(rr * Math.cos(a), rr * Math.sin(a), GEAR_T + 0.1);
        const grip = new THREE.CylinderGeometry(0.045, 0.05, 0.16, 16);
        grip.rotateX(Math.PI / 2);
        grip.translate(rr * Math.cos(a), rr * Math.sin(a), GEAR_T + 0.26);
        const knob = new THREE.Mesh(mergeGeos([pin, grip]), new THREE.MeshStandardMaterial({ color: 0xc8463a, roughness: 0.45, emissive: 0xc8463a, emissiveIntensity: bright ? 0.1 : 0.35 }));
        knob.castShadow = true;
        this.pivots[0]!.add(knob);
        kit.addInteractable({
          id: 'crank',
          kind: 'station',
          x: g0.x - 0.6,
          z: WALL_Z + 1.55,
          reach: 0.75,
          anchor: new THREE.Vector3(g0.x - 0.3, g0.y + 0.9, HUB_Z + 0.3),
          label: TEXT.timeline.crankVerb,
          action: () => {
            sfx('whoosh', 0.6);
            this.crankAt = this.t;
            kit.toast(TEXT.timeline.crankToast, 'info', 3200);
          }
        });
      }
      // 연표 머리 띠(톱니 위)
      const hw = 15;
      const hh = (hw * HEAD_H) / HEAD_W;
      const head = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(hw, hh), boardMat(headTexture(bright), bright, 0.9));
      face.position.set(0, top + 0.25 + hh / 2, WALL_Z + 0.1 - (WALL_Z + 3.6));
      face.userData.noAO = true;
      head.add(face);
      const fb = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.1, hh + 0.1, 0.04), backM);
      fb.position.set(0, face.position.y, face.position.z - 0.025);
      head.add(fb);
      kit.station({ id: 'timeline', title: TEXT.timeline.title, pos: [0, WALL_Z + 3.6], object: head, pedestal: 'none', size: 1, collide: 0, reach: 1.6, bubbleY: 2.1, spot: false, verb: TEXT.timeline.verb, experience: new TabsExperience(this, 0) });
      // 「여기부터」 바닥 화살표(첫 바퀴 앞)
      const g0 = GEARS[0]!;
      const arrowFloor = new THREE.MeshBasicMaterial({ color: SOC_LOBBY_COLOR, transparent: true, opacity: bright ? 0.85 : 0.7, depthWrite: false });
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
      arrow.position.set(g0.x + 0.2, 0.014, CARD_Z + 1.2);
      arrow.renderOrder = 1;
      kit.root.add(arrow);
      const lab = textPlane(TEXT.timeline.start, 0.24, { size: 64, weight: 900, color: bright ? '#5a3a00' : '#ffd98a', pad: 6 });
      lab.rotation.x = -Math.PI / 2;
      lab.position.set(g0.x + 0.2, 0.016, CARD_Z + 2.05);
      kit.root.add(lab);
      // 톱니 비추는 빛
      for (const x of [-8.5, -3, 3, 8.5]) kit.spot({ target: [x, 2.1, WALL_Z + 0.3], from: [x, H - 0.25, WALL_Z + 5.0], intensity: bright ? 70 : 120, angle: 0.62, color: 0xfff0dc, cone: false, shadow: x === -3 || x === 3 });
      kit.spot({ target: [0, top + 0.9, WALL_Z + 0.2], from: [0, H - 0.2, WALL_Z + 6], intensity: 60, angle: 0.5, color: 0xfff0dc, cone: false });
    }

    // ── 문: 열린 관은 kit 문, 닫힌 관은 닫힌 문 + 「준비 중」 ──
    const facade = new THREE.Group();
    const leafDoorM = new THREE.MeshStandardMaterial({ color: bright ? 0x9a7a58 : 0x5e4630, roughness: 0.55 });
    const pedM = bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, roughness: 0.5 }) : darkMetal({ color: 0x221d18, rough: 0.3 });
    SOC_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      const open = isSocHallOpen(h.id);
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
        const plate = uvPlane(atlas.mat, atlas.uv(EVENTS.length + i), 2.0, (2.0 * CELL_H) / CELL_W);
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
      // 문 옆 받침 + 소품: 같은 벽의 다른 문 쪽(안쪽)에 받침, 바깥쪽에 요약 판 — 문마다 자기 것이 한데 모이게
      const inner = dw.z > 0 ? -1 : 1;
      const px = dw.x + ix * 1.25;
      const pz = dw.z + inner * 2.35;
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
      // 문 옆 요약 판(문의 다른 쪽 벽)
      const info = socHallInfo(h.id);
      kit.panel({
        title: h.name,
        kicker: open ? `${i + 1}관 · ${TEXT.doors.stationsLabel(info.stations)}` : `${i + 1}관 · ${TEXT.soonTag} · ${TEXT.doors.stationsLabel(info.stations)}`,
        body: [h.blurb, `${TEXT.doors.whatLabel}: ${info.what}`, `${TEXT.doors.starLabel}: ${info.star}`].join('\n'),
        color: h.color,
        width: 2.2,
        ratio: 0.9,
        pos: [dw.x + ix * 0.06, dw.z - inner * 2.6],
        rotY: dw.rotY,
        y: 1.95
      });
      kit.spot({ target: [dw.x + ix * 0.3, 2.2, dw.z + iz * 0.3], from: [dw.x + ix * 3.2, H - 0.3, dw.z + iz * 3.2], intensity: 60, angle: 0.6, color: 0xfff0dc, cone: false });
    });
    mergeStatic(facade);
    kit.root.add(facade);

    // ── 서쪽 벽 남쪽: 그때 → 지금 ──
    {
      const cw = 6.0;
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
      const iw = 6.0;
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
      kit.station({ id: 'people', title: BOARDS.people.title, pos: [sx, PPL_Z], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 2.8, bubbleY: 1.7, spot: false, verb: BOARDS.people.verb, experience: new TabsExperience(this, 1) });
      for (const dz of [-2, 2]) kit.spot({ target: [W / 2 - 0.2, 2.5, PPL_Z + dz], from: [W / 2 - 4.0, H - 0.2, PPL_Z + dz], intensity: 50, angle: 0.5, color: 0xfff0dc, cone: false });
    }

    // ── 남쪽 벽: 사진 출처 판(서쪽) · 로비 사진(동쪽) — 사진이 있을 때 ──
    if (this.photos.length) {
      const px = -7.6;
      const lp = EVENTS.map((e) => ({ e, p: lobbyPhotoOf(this.photos, e) })).filter((x): x is { e: SocEvent; p: PhotoInfo } => !!x.p);
      const ph = new THREE.Group();
      const board = panelMesh({
        title: BOARDS.photos.title,
        kicker: BOARDS.photos.kicker,
        body: [BOARDS.photos.body, BOARDS.photoCount(this.photos.length, lp.length)].join('\n'),
        color: SOC_LOBBY_COLOR,
        width: 3.4,
        ratio: 0.62
      });
      board.position.set(0, 2.6, D / 2 - 0.06 - (D / 2 - 2.6));
      board.rotation.y = Math.PI;
      ph.add(board);
      kit.station({ id: 'photos', title: BOARDS.photos.title, pos: [px, D / 2 - 2.6], object: ph, pedestal: 'none', size: 0.8, collide: 0, reach: 2.4, bubbleY: 1.6, spot: false, verb: BOARDS.photos.verb, experience: new TabsExperience(this, 2) });
      kit.spot({ target: [px, 2.6, D / 2 - 0.2], from: [px, H - 0.2, D / 2 - 3.6], intensity: 45, angle: 0.5, color: 0xfff0dc, cone: false });
      const perRow = lp.length <= 6 ? Math.max(1, lp.length) : Math.min(6, Math.ceil(lp.length / 2));
      const oneRow = lp.length <= 6;
      lp.forEach(({ e, p }, k) => {
        const row = Math.floor(k / perRow);
        if (row > 1) return;
        const col = k % perRow;
        const pw = oneRow ? 1.4 : 1.0;
        const fr = photoFrame('soc', p, { width: pw, bright, frameColor: 0x7a5a3a });
        if (!fr) return;
        // 남쪽 벽을 보면 동쪽(+x)이 왼쪽 — 왼쪽에서 오른쪽으로 카드 번호가 늘게 놓는다
        const x = 2.4 + (perRow - col - 0.5) * (8.6 / perRow);
        const y = oneRow ? 2.35 : row ? 1.7 : 3.05;
        fr.position.set(x, y, D / 2 - 0.08);
        fr.rotation.y = Math.PI;
        kit.root.add(fr);
        const phh = (pw * (p.h ?? 3)) / (p.w ?? 4);
        const tag = textPlane(BOARDS.photoTag(e.no, e.tag), 0.1, { size: 44, weight: 800, color: bright ? '#2a1d04' : '#ffe9a8', pad: 6 });
        tag.position.set(x, y + phh / 2 + 0.11, D / 2 - 0.07);
        tag.rotation.y = Math.PI;
        const tw = (tag.geometry as THREE.PlaneGeometry).parameters.width;
        if (tw > pw + 0.3) tag.scale.setScalar((pw + 0.3) / tw);
        kit.root.add(tag);
      });
    }

    // ── 광장: 가로등 넷 · 긴 의자 넷 · 돌 화분 넷 · 바닥 톱니 무늬 ──
    {
      const lamp = (x: number, z: number): void => {
        addBox(statics, ironM, 0.36, 0.12, 0.36, x, 0.06, z);
        addRod(statics, ironM, 0.05, new THREE.Vector3(x, 0.1, z), new THREE.Vector3(x, 3.6, z), 12);
        addRod(statics, ironM, 0.03, new THREE.Vector3(x, 3.55, z), new THREE.Vector3(x, 3.8, z), 8);
        const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.42, 6, 1), P.get('lLampGlass', () => new THREE.MeshStandardMaterial({ color: 0xfff6e0, roughness: 0.2, transparent: true, opacity: 0.45, emissive: 0xffd590, emissiveIntensity: bright ? 0.4 : 1.0 })));
        cage.position.set(x, 4.02, z);
        statics.add(cage);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), lampGlowM);
        bulb.position.set(x, 4.0, z);
        statics.add(bulb);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.18, 6), ironM);
        cap.position.set(x, 4.32, z);
        statics.add(cap);
        kit.collider.addCircle(x, z, 0.25);
        const gl = glowSprite(0xffd590, 1.1, bright ? 0.25 : 0.55);
        gl.position.set(x, 4.02, z);
        kit.root.add(gl);
        const pool = lightPool(2.2, 0xffd590, bright ? 0.12 : 0.28);
        pool.position.set(x, 0.012, z);
        facade.add(pool);
      };
      for (const [x, z] of [
        [-7.6, -7.2],
        [7.6, -7.2],
        [-7.6, 4.4],
        [7.6, 4.4]
      ] as const)
        lamp(x, z);
      const lightA = new THREE.PointLight(0xffd590, bright ? 6 : 14, 9, 1.6);
      lightA.position.set(-7.6, 3.9, 4.4);
      kit.root.add(lightA);
      const lightB = new THREE.PointLight(0xffd590, bright ? 6 : 14, 9, 1.6);
      lightB.position.set(7.6, 3.9, 4.4);
      kit.root.add(lightB);
      // 긴 의자(나무 널 셋 + 쇠 다리 + 등받이), rot = 앉은 사람이 보는 쪽
      const bench = (x: number, z: number, rot: number): void => {
        const g = new THREE.Group();
        const L = 2.0;
        for (let k = 0; k < 3; k++) addBox(g, woodM, L, 0.04, 0.12, 0, 0.45, -0.14 + k * 0.14);
        for (let k = 0; k < 2; k++) addBox(g, woodM, L, 0.1, 0.035, 0, 0.62 + k * 0.16, -0.26);
        for (const sx of [-L / 2 + 0.18, L / 2 - 0.18]) {
          addBox(g, ironM, 0.05, 0.43, 0.42, sx, 0.215, 0);
          addBox(g, ironM, 0.05, 0.5, 0.05, sx, 0.68, -0.27);
        }
        g.position.set(x, 0, z);
        g.rotation.y = rot;
        statics.add(g);
        kit.collider.addBox(x, z, L / 2, 0.3, rot);
      };
      bench(-4.6, -6.6, 0);
      bench(4.6, -6.6, 0);
      bench(-6.2, 1.4, -Math.PI / 2);
      bench(6.2, 1.4, Math.PI / 2);
      // 돌 화분(둥근 돌 통 + 덤불)
      const planter = (x: number, z: number): void => {
        const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.48, 0.55, 24), stoneM);
        tub.position.set(x, 0.275, z);
        tub.castShadow = tub.receiveShadow = true;
        statics.add(tub);
        for (const [dx, dy, dz, r] of [
          [0, 0.75, 0, 0.42],
          [0.25, 0.68, 0.12, 0.3],
          [-0.22, 0.66, -0.14, 0.3]
        ] as const) {
          const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafM);
          b.position.set(x + dx, dy, z + dz);
          b.castShadow = true;
          statics.add(b);
        }
        kit.collider.addCircle(x, z, 0.6);
      };
      planter(-9.6, -9.8);
      planter(9.6, -9.8);
      planter(-9.8, 12.2);
      planter(9.8, 12.2);
      // 바닥 톱니 무늬(가운데)
      const fm = new THREE.MeshBasicMaterial({ map: floorGearTexture(bright), transparent: true, depthWrite: false });
      const fg = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), fm);
      fg.rotation.x = -Math.PI / 2;
      fg.position.set(0, 0.011, -2.2);
      fg.renderOrder = 1;
      fg.userData.noAO = true;
      kit.root.add(fg);
    }

    // ── 입구: 「기술이란」 판(왼쪽) · 조작법 판(오른쪽) · 바닥 띠 ──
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
      const bw = 3.2;
      const bh = (bw * FRAME_H) / FRAME_W;
      entranceBoard(
        -4.4,
        7.2,
        0.85,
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
      kit.spot({ target: [-4.4, 2.0, 7.2], from: [-2.2, H - 0.3, 8.8], intensity: 60, angle: 0.42, color: 0xfff0dc, cone: false });
    }
    entranceBoard(
      4.4,
      7.2,
      -0.85,
      () => {
        const board = panelMesh({ title: TEXT.controls.title, body: TEXT.controls.lines.join('\n'), kicker: TEXT.controls.kicker, color: SOC_LOBBY_COLOR, width: 2.3, ratio: 0.82 });
        board.position.y = 1.85;
        return board;
      },
      2.3,
      0.95
    );
    {
      const pw = 9.0;
      const ph = (pw * PATH_H) / PATH_W;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), boardMat(pathTexture(bright), bright, 0.7));
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.014, 6.6);
      strip.userData.noAO = true;
      strip.renderOrder = 1;
      kit.root.add(strip);
    }

    // ── 안내 로봇 ──
    const robot = guideRobot(SOC_LOBBY_COLOR, 0xfff2c8);
    this.minis.push(robot);
    robot.object.rotation.y = Math.PI * 0.9;
    kit.spot({ target: [1.9, 0.9, 8.4], from: [1.5, H - 0.4, 10.0], intensity: 70, angle: 0.22, cone: true, coneOpacity: 0.06 });
    kit.talk({ id: 'guide', title: TEXT.robot.name, pos: [1.9, 8.4], object: robot.object, collide: 0.45, reach: 2.2, experience: new GuideExperience(this, robot.object), bubbleY: 1.7 });

    // ── 조명: 광장 ──
    kit.spot({ target: [0, 0.5, 6], from: [0.5, H - 0.2, 9], intensity: 150, angle: 0.8, cone: false });
    kit.spot({ target: [0, 0.5, -3], from: [0, H - 0.2, 0], intensity: 130, angle: 0.85, cone: false });

    kit.root.add(cards);
    mergeStatic(cards);
    mergeStatic(statics);
    mergeKitPanels(kit.root, 'lobby:panels');
    mergeLobbyDoors(kit, room.doors, [facade]);
    this.updaters.push(ceilingHider(kit, H));
    kit.spawn(0, D / 2 - 1.6, Math.PI);
    if (import.meta.env.DEV) (window as unknown as { __socGears?: () => unknown }).__socGears = () => this.gearReport();
  }

  /** 바닥의 점 from → 문 앞 f 까지 지날 점들(톱니 받침대 앞을 지나 꺾어서) */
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
    // 톱니: 첫 바퀴 빠르기 × (손잡이를 돌리면 잠깐 6 배까지 → 천천히 돌아옴), 나머지는 이 수 비대로
    const since = t - this.crankAt;
    const boost = since >= 0 && since < 12 ? 5 * Math.min(1, since / 0.35) * Math.exp(-since / 1.8) : 0;
    this.phi += Math.min(dt, 0.1) * OMEGA * (1 + boost);
    for (let i = 0; i < this.pivots.length; i++) this.pivots[i]!.rotation.z = this.angle(i);
    if (this.guide) {
      this.guide.dots.update(dt);
      if (t > this.guide.until) this.clearGuide();
    }
  }

  dispose(): void {
    this.clearGuide();
    this.minis = [];
    this.updaters = [];
    this.pivots = [];
    this.outlines = [];
    this.kit = null;
    if (import.meta.env.DEV) delete (window as unknown as { __socGears?: () => unknown }).__socGears;
  }
}

/** 같은 속성(위치·법선·uv)을 가진 지오메트리 몇 개를 한 지오메트리로(손잡이) */
function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  let base = 0;
  for (const g of list) {
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = g.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    const ix = g.index;
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base);
    else for (let i = 0; i < p.count; i++) idx.push(i + base);
    base += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}

export function createSocLobby(): Hall {
  return new SocLobby();
}
