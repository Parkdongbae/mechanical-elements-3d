/// <reference types="vite/client" />
// 융합 기술 박물관 로비(docs/tech-text/fusion/lobby.md, 판정 docs/tech-text/fusion/_rulings.md 13·14·16·17).
// 다른 기술 박물관 로비와 같은 틀(네모 홀 24 × 28 m, 남쪽 = 입구)에 「꼬이는 띠」 조형을 방의 주인공으로 앉혔다(판정 13).
//  - **다섯 색 띠**(재료와 제조 · 건설 · 수송 · 정보통신 · 생명기술): 폭 0.26 m, 두께 3.5 cm 띠 다섯이 0.32 m 간격으로 한 묶음이 되어
//    서쪽 벽 남쪽(입구 옆)에서 시작해 벽 위(문 이름판 위, 띠 높이 5.6~6.9 m)를 따라 서 → 북 → 동 → 남쪽 벽으로 방을 거의 한 바퀴 돌고,
//    남쪽 벽 동편에서 벽 면 안에서 아래로 꺾여 내려와 바닥으로 접혀 들어온다. 바닥에서는 입구 동쪽으로 북쪽을 향해 가다 왼쪽으로 돌아
//    입구 바로 앞(가운데에서 남쪽 7.3 m)에서 **바닥 나선**(위에서 보아 시계 방향 한 바퀴, 반지름 7.3 → 2.9 m)을 그리며 가운데로 감겨 들어가고,
//    가운데에서 **꼬인 기둥**(1.25 바퀴, 반지름 2.9 → 0.42 m, 높이 0 → 6.6 m)으로 감아 오르며 띠끼리 1.5 번 꼬이고 간격이 좁아져
//    꼭대기의 빛 구(높이 7.0 m)에서 한 가닥으로 만난다. 조형 전체: 바닥 나선 지름 약 15 m, 꼬인 기둥 밑지름 약 7 m · 높이 7.3 m.
//  - **매듭 15**: 바닥 나선 위에서 이웃한 두 띠가 자리를 바꾸며 엇갈리는 곳(사건의 띠가 위로 넘어간다)마다 매듭돌(지름 0.84 m, 높이 0.5 m —
//    가까운 띠 색 빛 테 + 소품)과 바깥쪽 꼬리표 받침(1.3 × 0.61 m 꼬리표, 받침은 막대 없는 통 상자). 1번 매듭이 입구 바로 앞, 번호는 띠를 따라 안으로.
//  - **빛 알갱이**: 띠 위를 벽 → 바닥 → 나선 → 기둥 꼭대기로 흘러 모인다. 다섯 띠의 알갱이를 Points 하나(그리기 호출 1)로 그린다.
//  - 입구: 「융합 기술이란」 판(서쪽 앞, 비스듬히 — 좁은 화면의 눈길 밖), 조작법 판(동쪽 앞), 연표 머리 판(낮은 판), 바닥 띠 「세 관」, 안내 로봇.
//  - 문: 서쪽 벽 1관 · 북쪽 벽 2관 · 동쪽 벽 3관(서로 다른 벽 — 문마다 옆에 자기 소품 받침과 요약 판). 열리지 않은 관은 닫힌 문 + 「준비 중」.
//  - 서쪽 벽 남쪽: 견줌 벽 「따로 → 하나로」 세 칸(판정 14 — 칸마다 그때 ↔ 지금 그림이 번갈아). 북쪽 벽 서편: 다섯 색 띠 판, 동편: 문 안내 판.
//    동쪽 벽 남쪽: 「더 보기」 판(다른 박물관 — 글로만). 남쪽 벽: 사진 출처 판(사진 표가 있을 때).
// 사진 표(src/tech/fusion/photos.ts)는 다른 작업자가 만든다 — 파일이 없거나 비어 있으면 사진 자리를 건너뛰고, 파일이 생기면 저절로 읽는다(import.meta.glob).
// 그리기 호출: 띠 다섯 = 다섯 메시, 매듭돌·받침·소품은 재질 묶음(Pal) + mergeStatic, 꼬리표·닫힌 문 이름판은 그림 한 장(아틀라스).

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
import { licenseOk, type PhotoInfo } from '../shared/photo';
import { miniVelcro } from '../inv/minis';
import { miniSmartphone } from '../soc/minis';
import { FUSION_BANDS, FUSION_HALLS, FUSION_KOREA, FUSION_LOBBY_COLOR, FUSION_STATIONS, fusionHallInfo, isFusionHallOpen } from './registry';
import { BOARDS, COMPARE, EVENTS, TABS_TEXT, TEXT, bandCards, type CompareCell, type MiniKey } from './lobbyData';
import * as Mi from './minis';
import { Pal } from './minis';

// ───────── 사진 표(있으면) ─────────

const photoMods = import.meta.glob<Record<string, unknown>>('./photos.ts', { eager: true });
const isPhoto = (v: unknown): v is PhotoInfo => !!v && typeof v === 'object' && typeof (v as PhotoInfo).id === 'string' && typeof (v as PhotoInfo).file === 'string';
/** photos.ts 가 내보낸 사진 배열(이름과 상관없이 첫 배열). 없으면 빈 배열 */
function fusionPhotos(): PhotoInfo[] {
  for (const m of Object.values(photoMods))
    for (const v of Object.values(m ?? {})) if (Array.isArray(v) && v.length && v.every(isPhoto)) return (v as PhotoInfo[]).filter((p) => licenseOk(p.license));
  return [];
}

// ───────── 방 치수 ─────────
const W = 24;
const D = 28;
const H = 7.8;
const DOOR_W = 2.6;
const DOOR_H = 3.6;
/** 조형 가운데(바닥) */
const CX = 0;
const CZ = -1.8;

// ───────── 꼬이는 띠 치수 ─────────
const NB = FUSION_BANDS.length;
/** 띠 사이 간격 · 띠 폭 · 두께 */
const PITCH = 0.32;
const RIB_W = 0.26;
const RIB_T = 0.035;
/** 벽 위 묶음 가운데 높이 · 벽에서 띄운 거리 · 벽 모서리 굽이 반지름 */
const YC = 6.26;
const WALL_E = 0.07;
const RC = 0.6;
/** 벽 위 띠가 시작하는 곳(서쪽 벽, 입구 쪽 z) */
const Z_START = 10.5;
/** 남쪽 벽에서 내려오는 x(묶음 가운데) · 벽 면 안 굽이 반지름 · 바닥으로 접히는 반지름 · 바닥 띠 가운데 높이 */
const XM = 3.64;
const RB = 1.2;
const RF = 0.4;
const YF = 0.03;
/** 바닥 나선: 처음·끝 반지름(한 바퀴) */
const R0 = 7.3;
const R1 = 2.9;
/** 바닥 굽이 가운데 z(나선 시작 z = CZ + R0 = 5.5 → 굽이 가운데 = 5.5 + XM) */
const ZC = CZ + R0 + XM;
/** 꼬인 기둥: 바퀴 수 · 꼭대기 반지름 · 높이 · 꼬임 수 · 빛 구 높이 */
const TC = 1.25;
const R_TOP = 0.42;
const Y_TOP = 6.6;
const TWIST = 1.5;
const ORB_Y = 7.0;
/** 매듭: 엇갈림 길이 · 넘어가는 띠가 뜨는 높이 · 매듭돌 · 꼬리표 받침까지 거리(묶음 가운데에서 바깥으로) */
const CROSS_L = 1.5;
const LIFT = 0.11;
const KNOT_R = 0.42;
const KNOT_H = 0.5;
const STAND_D = 1.6;
const TAG_W = 1.3;
const TAG_H = (TAG_W * 300) / 640;
const STAND_H = 0.9;
const TAG_TILT = 0.42;
/** 꼬인 기둥 둘레 부딪힘 반지름 */
const COLUMN_R = 3.2;
/** 샘 간격(m) */
const STEP = 0.08;

const hallColor = (id: string | null | undefined): number => FUSION_HALLS.find((h) => h.id === id)?.color ?? FUSION_LOBBY_COLOR;
const bandIndex = (k: string): number => Math.max(0, FUSION_BANDS.findIndex((b) => b.key === k));
const bandColor = (k: string): number => FUSION_BANDS[bandIndex(k)]!.color;

/** 문 i(0~2)의 벽·자리: 1관 서쪽 벽 가운데, 2관 북쪽 벽 가운데, 3관 동쪽 벽 가운데. along = 벽을 따라가는 방향 */
function doorWall(i: number): { wall: Wall; offset: number; x: number; z: number; rotY: number; along: [number, number]; inward: [number, number] } {
  const rotY = i === 0 ? Math.PI / 2 : i === 1 ? 0 : -Math.PI / 2;
  const x = i === 0 ? -W / 2 : i === 1 ? 0 : W / 2;
  const z = i === 1 ? -D / 2 : CZ;
  return { wall: i === 0 ? 'w' : i === 1 ? 'n' : 'e', offset: i === 1 ? 0 : CZ, x, z, rotY, along: [Math.cos(rotY), -Math.sin(rotY)], inward: [Math.sin(rotY), Math.cos(rotY)] };
}

const MINI: Record<MiniKey, (c: number, P: Pal) => Mini> = {
  velcro: miniVelcro,
  lotus: Mi.miniLotus,
  vending: Mi.miniVending,
  report: Mi.miniReport,
  globe: Mi.miniGlobe,
  bag: Mi.miniBag,
  iot: Mi.miniIotTalk,
  factory: Mi.miniSmartFactory,
  goals: Mi.miniGoals,
  upcycle: Mi.miniUpcycle,
  smartphone: miniSmartphone,
  carroad: Mi.miniCarRoad,
  building: Mi.miniSmartBuilding,
  greenhouse: Mi.miniGreenhouse,
  bioprint: Mi.miniBioPrint
};
const DOOR_MINI: Record<string, (c: number, P: Pal) => Mini> = { blend: Mi.miniCardJoin, smart: Mi.miniGreenhouse, sustain: Mi.miniLoop };

// ───────── 묶음 길(벽 → 바닥 → 나선 → 기둥) ─────────

interface Sample {
  /** 묶음 가운데 */
  p: THREE.Vector3;
  /** 띠가 늘어서는 방향(차례 0 쪽) */
  o: THREE.Vector3;
  /** 간격 배 · 폭 배 */
  k: number;
  w: number;
  /** 길이(m, 처음부터) */
  s: number;
  /** 묶음 면의 바깥 방향(띠가 뜨는 쪽) */
  n: THREE.Vector3;
}

/** 묶음 길을 STEP 간격으로 샘한다. spiral = 바닥 나선이 차지하는 길이 구간 */
function buildBundle(): { list: Sample[]; spiral: [number, number] } {
  const list: Sample[] = [];
  const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const UP = V(0, 1, 0);
  const seg = (len: number, f: (u: number) => [THREE.Vector3, THREE.Vector3, number?, number?]): void => {
    const n = Math.max(2, Math.ceil(len / STEP));
    for (let i = list.length ? 1 : 0; i <= n; i++) {
      const [p, o, k, w] = f(i / n);
      list.push({ p, o: o.clone().normalize(), k: k ?? 1, w: w ?? 1, s: 0, n: V(0, 1, 0) });
    }
  };
  const line = (a: THREE.Vector3, b: THREE.Vector3, o: THREE.Vector3): void => seg(a.distanceTo(b), (u) => [a.clone().lerp(b, u), o]);
  const xw = -W / 2 + WALL_E;
  const xe = W / 2 - WALL_E;
  const zn = -D / 2 + WALL_E;
  const zs = D / 2 - WALL_E;
  const arcLen = (R: number): number => (R * Math.PI) / 2;
  // 서쪽 벽(북쪽으로) → 북서 모서리
  line(V(xw, YC, Z_START), V(xw, YC, zn + RC), UP);
  seg(arcLen(RC), (u) => {
    const f = (u * Math.PI) / 2;
    return [V(xw + RC - RC * Math.cos(f), YC, zn + RC - RC * Math.sin(f)), UP];
  });
  // 북쪽 벽(동쪽으로) → 북동 모서리
  line(V(xw + RC, YC, zn), V(xe - RC, YC, zn), UP);
  seg(arcLen(RC), (u) => {
    const f = (u * Math.PI) / 2;
    return [V(xe - RC + RC * Math.sin(f), YC, zn + RC - RC * Math.cos(f)), UP];
  });
  // 동쪽 벽(남쪽으로) → 남동 모서리
  line(V(xe, YC, zn + RC), V(xe, YC, zs - RC), UP);
  seg(arcLen(RC), (u) => {
    const f = (u * Math.PI) / 2;
    return [V(xe - RC + RC * Math.cos(f), YC, zs - RC + RC * Math.sin(f)), UP];
  });
  // 남쪽 벽(서쪽으로) → 벽 면 안에서 아래로 굽이
  const xa = XM + RB;
  line(V(xe - RC, YC, zs), V(xa, YC, zs), UP);
  seg(arcLen(RB), (u) => {
    const f = (u * Math.PI) / 2;
    const d = V(-Math.sin(f), Math.cos(f), 0);
    return [V(xa, YC - RB, zs).addScaledVector(d, RB), d];
  });
  // 곧게 내려와 바닥으로 접힘
  line(V(XM, YC - RB, zs), V(XM, YF + RF, zs), V(-1, 0, 0));
  seg(arcLen(RF), (u) => {
    const f = (u * Math.PI) / 2;
    return [V(XM, YF + RF - RF * Math.sin(f), zs - RF + RF * Math.cos(f)), V(-1, 0, 0)];
  });
  // 바닥: 북쪽으로 → 왼쪽(서쪽)으로 굽이
  line(V(XM, YF, zs - RF), V(XM, YF, ZC), V(-1, 0, 0));
  seg(arcLen(XM), (u) => {
    const f = (u * Math.PI) / 2;
    const r = V(Math.cos(f), 0, -Math.sin(f));
    return [V(0, YF, ZC).addScaledVector(r, XM), r.clone().negate()];
  });
  const sp0 = list.length - 1;
  // 바닥 나선(한 바퀴, 위에서 보아 시계 방향)
  seg(2 * Math.PI * ((R0 + R1) / 2) + 1, (t) => {
    const th = -2 * Math.PI * t;
    const r = R0 - (R0 - R1) * t;
    const rad = V(Math.sin(th), 0, Math.cos(th));
    return [V(CX, YF, CZ).addScaledVector(rad, r), rad];
  });
  const sp1 = list.length - 1;
  // 꼬인 기둥(감아 오르며 띠끼리 꼬이고, 간격과 폭이 줄어든다)
  seg(18, (u) => {
    const th = -2 * Math.PI * (1 + TC * u);
    const r = R_TOP + (R1 - R_TOP) * Math.pow(1 - u, 1.3);
    const y = YF + (Y_TOP - YF) * (3 * u * u - 2 * u * u * u);
    const rad = V(Math.sin(th), 0, Math.cos(th));
    const psi = 2 * Math.PI * TWIST * u;
    const o = rad.clone().multiplyScalar(Math.cos(psi)).addScaledVector(UP, Math.sin(psi));
    return [V(CX, y, CZ).addScaledVector(rad, r), o, 1 - 0.9 * u, 1 - 0.7 * u];
  });
  // 꼭대기 빛 구로
  {
    const a = list[list.length - 1]!;
    const b = V(CX, ORB_Y, CZ);
    const p0 = a.p.clone();
    const o0 = a.o.clone();
    seg(p0.distanceTo(b), (u) => [p0.clone().lerp(b, u), o0, 0.1 * (1 - u) + 0.02, 0.3 - 0.1 * u]);
  }
  // 길이 · 면의 바깥 방향
  let s = 0;
  for (let i = 0; i < list.length; i++) {
    if (i) s += list[i]!.p.distanceTo(list[i - 1]!.p);
    const a = list[Math.max(0, i - 1)]!.p;
    const b = list[Math.min(list.length - 1, i + 1)]!.p;
    const t = b.clone().sub(a).normalize();
    const smp = list[i]!;
    smp.s = s;
    const n = t.clone().cross(smp.o);
    if (n.lengthSq() > 1e-8) smp.n.copy(n.normalize());
    else if (i) smp.n.copy(list[i - 1]!.n);
  }
  return { list, spiral: [list[sp0]!.s, list[sp1]!.s] };
}

/** 매듭 15: 길이 자리 · 넘어가는 띠(사건의 띠)와 짝 띠 · 엇갈리기 전 자리 */
interface Knot {
  s: number;
  band: number;
  partner: number;
  from: number;
  to: number;
}

/** 자리 차례(0 = 바깥/위) → 가운데에서 떨어진 칸 수 */
const slotOff = (slot: number): number => 2 - slot;
const smooth = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** 매듭 자리와 엇갈림(이웃한 두 띠가 자리를 바꾼다 — 사건의 띠는 가운데 쪽으로, 가운데 띠는 번갈아) */
function planKnots(spiral: [number, number]): Knot[] {
  const [a, b] = spiral;
  const s0 = a + 1.7;
  const s1 = b - 1.6;
  const slots = FUSION_BANDS.map((_, j) => j);
  const out: Knot[] = [];
  EVENTS.forEach((e, k) => {
    const band = bandIndex(e.band);
    const from = slots[band]!;
    const dir = from < 2 ? 1 : from > 2 ? -1 : k % 2 ? 1 : -1;
    const to = from + dir;
    const partner = slots.indexOf(to);
    slots[band] = to;
    slots[partner] = from;
    out.push({ s: s0 + ((s1 - s0) * k) / (EVENTS.length - 1), band, partner, from, to });
  });
  return out;
}

/** 띠 j 의 길이 s 에서의 자리(칸 수)와 뜬 높이 */
function laneAt(j: number, s: number, knots: Knot[]): { off: number; lift: number } {
  let slot = j;
  for (const k of knots) {
    const u = (s - (k.s - CROSS_L / 2)) / CROSS_L;
    const mine = k.band === j ? [k.from, k.to] : k.partner === j ? [k.to, k.from] : null;
    if (!mine) continue;
    if (u >= 1) {
      slot = mine[1]!;
      continue;
    }
    if (u <= 0) break;
    const off = slotOff(mine[0]!) + (slotOff(mine[1]!) - slotOff(mine[0]!)) * smooth(u);
    return { off, lift: k.band === j ? LIFT * Math.min(1, Math.sin(Math.PI * u) * 1.6) : 0 };
  }
  return { off: slotOff(slot), lift: 0 };
}

/** 묶음 샘에서 띠 하나의 가운데 점들(+ 폭 방향 · 폭) */
function ribbonPath(j: number, list: Sample[], knots: Knot[]): { c: THREE.Vector3[]; o: THREE.Vector3[]; w: number[] } {
  const c: THREE.Vector3[] = [];
  const o: THREE.Vector3[] = [];
  const w: number[] = [];
  for (const smp of list) {
    const l = laneAt(j, smp.s, knots);
    c.push(smp.p.clone().addScaledVector(smp.o, l.off * PITCH * smp.k).addScaledVector(smp.n, l.lift));
    o.push(smp.o);
    w.push(RIB_W * smp.w);
  }
  return { c, o, w };
}

/** 띠 메시(납작한 네모 단면 관 — 윗면·아랫면·두 옆면) */
function ribbonGeometry(c: THREE.Vector3[], od: THREE.Vector3[], wd: number[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const n = c.length;
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const Wv = new THREE.Vector3();
  const frames: { N: THREE.Vector3; W: THREE.Vector3 }[] = [];
  for (let i = 0; i < n; i++) {
    T.copy(c[Math.min(n - 1, i + 1)]!).sub(c[Math.max(0, i - 1)]!).normalize();
    N.copy(T).cross(od[i]!);
    if (N.lengthSq() < 1e-8) N.copy(frames[i - 1]?.N ?? new THREE.Vector3(0, 1, 0));
    N.normalize();
    Wv.copy(N).cross(T).normalize();
    frames.push({ N: N.clone(), W: Wv.clone() });
  }
  const ht = RIB_T / 2;
  // 면 넷: [가장자리 a 의 (W 배, N 배), 가장자리 b, 면 법선(W 배, N 배)]
  const faces: [[number, number], [number, number], [number, number]][] = [
    [[-1, 1], [1, 1], [0, 1]],
    [[1, -1], [-1, -1], [0, -1]],
    [[1, 1], [1, -1], [1, 0]],
    [[-1, -1], [-1, 1], [-1, 0]]
  ];
  for (const [ea, eb, fn] of faces) {
    const base = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const f = frames[i]!;
      const hw = wd[i]! / 2;
      for (const e of [ea, eb]) {
        const p = c[i]!.clone().addScaledVector(f.W, e[0] * hw).addScaledVector(f.N, e[1] * ht);
        pos.push(p.x, p.y, p.z);
        const q = f.W.clone().multiplyScalar(fn[0]).addScaledVector(f.N, fn[1]);
        nor.push(q.x, q.y, q.z);
      }
    }
    // 감는 차례: 첫 삼각형의 법선이 면 법선과 같은 쪽이 되게
    const A = new THREE.Vector3().fromArray(pos, (base + 0) * 3);
    const B = new THREE.Vector3().fromArray(pos, (base + 1) * 3);
    const A2 = new THREE.Vector3().fromArray(pos, (base + 2) * 3);
    const fN = new THREE.Vector3().fromArray(nor, base * 3);
    const flip = B.clone().sub(A).cross(A2.clone().sub(A)).dot(fN) < 0;
    for (let i = 0; i + 1 < n; i++) {
      const a = base + i * 2;
      const b = a + 1;
      const a2 = a + 2;
      const b2 = a + 3;
      if (flip) idx.push(a, a2, b, b, a2, b2);
      else idx.push(a, b, a2, b, b2, a2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** 점들을 같은 간격(step)으로 다시 샘한다(빛 알갱이 자리 찾기용) */
function resample(pts: THREE.Vector3[], step: number): Float32Array {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + pts[i]!.distanceTo(pts[i - 1]!));
  const L = cum[cum.length - 1]!;
  const m = Math.max(2, Math.ceil(L / step) + 1);
  const out = new Float32Array(m * 3);
  let k = 0;
  for (let q = 0; q < m; q++) {
    const s = (L * q) / (m - 1);
    while (k + 1 < cum.length - 1 && cum[k + 1]! < s) k++;
    const a = pts[k]!;
    const b = pts[Math.min(pts.length - 1, k + 1)]!;
    const span = cum[k + 1]! - cum[k]!;
    const u = span > 1e-9 ? (s - cum[k]!) / span : 0;
    out[q * 3] = a.x + (b.x - a.x) * u;
    out[q * 3 + 1] = a.y + (b.y - a.y) * u;
    out[q * 3 + 2] = a.z + (b.z - a.z) * u;
  }
  return out;
}

// ───────── 그림 도우미 ─────────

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
/** 머리글 강조색(밝은 화면은 짙은 올리브, 어두운 화면은 밝은 풀빛) */
const accent = (bright: boolean): string => (bright ? '#4a6414' : '#c6e27a');
const darker = (c: number, k: number): string => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;

/** 판 그림을 비추는 재질(밝은 전시장도 글이 옅어지지 않게 조금 스스로 빛남) */
function boardMat(t: THREE.Texture, bright: boolean, k = 1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: (bright ? 0.1 : 0.75) * k, roughness: 0.65 });
}
/** 판 테두리(종이 바탕 + 올리브 테) */
function boardFrame(g: CanvasRenderingContext2D, w: number, h: number, bright: boolean): void {
  g.fillStyle = bright ? '#fbfbf4' : '#141712';
  roundRect(g, 0, 0, w, h, 30);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = hex(FUSION_LOBBY_COLOR);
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

// ───────── 아틀라스(꼬리표 15 + 닫힌 문 이름판 3) ─────────

const CELL_W = 640;
const CELL_H = 300;
const ATLAS_COLS = 6;
const ATLAS_ROWS = 3;

interface Atlas {
  mat: THREE.MeshStandardMaterial;
  uv(k: number): [number, number, number, number];
}

function buildAtlas(bright: boolean): Atlas {
  const AW = CELL_W * ATLAS_COLS;
  const AH = CELL_H * ATLAS_ROWS;
  const [c, g] = canvas(AW, AH);
  const ink = bright ? '#12140e' : '#f6f8ee';
  const paper = bright ? '#fcfdf6' : '#1a1d17';
  const cell = (k: number): [number, number] => [(k % ATLAS_COLS) * CELL_W, Math.floor(k / ATLAS_COLS) * CELL_H];
  g.textBaseline = 'top';
  EVENTS.forEach((e, k) => {
    const [x, y] = cell(k);
    const col = bandColor(e.band);
    g.fillStyle = paper;
    roundRect(g, x + 6, y + 6, CELL_W - 12, CELL_H - 12, 26);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = hex(col);
    roundRect(g, x + 9, y + 9, CELL_W - 18, CELL_H - 18, 23);
    g.stroke();
    // 머리 띠(가까운 띠 색): 번호 동그라미 + 때(흰 글)
    const band = darker(col, bright ? 0.78 : 0.68);
    g.fillStyle = band;
    roundRect(g, x + 9, y + 9, CELL_W - 18, 96, 23);
    g.fill();
    g.fillRect(x + 9, y + 64, CELL_W - 18, 41);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(x + 64, y + 57, 36, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = band;
    g.textAlign = 'center';
    g.font = `900 42px ${FONT}`;
    g.fillText(String(e.no), x + 64, y + 35);
    g.textAlign = 'left';
    let right = x + CELL_W - 26;
    if (e.korea) {
      g.font = `900 30px ${FONT}`;
      const tw = g.measureText(TABS_TEXT.koreaTag).width + 30;
      g.fillStyle = '#ffffff';
      roundRect(g, right - tw, y + 33, tw, 48, 24);
      g.fill();
      g.fillStyle = hex(FUSION_KOREA);
      g.fillText(TABS_TEXT.koreaTag, right - tw + 15, y + 42);
      right -= tw + 12;
    }
    const ys = fitFont(g, e.year, 900, 54, right - (x + 116), 28);
    g.fillStyle = '#ffffff';
    g.fillText(e.year, x + 116, y + 30 + (54 - ys) / 2);
    // 이름(두 줄까지)
    g.fillStyle = ink;
    let s = 60;
    let lines: string[] = [];
    for (; s >= 38; s -= 2) {
      g.font = `900 ${s}px ${FONT}`;
      lines = wrapText(g, e.tag, CELL_W - 70);
      if (lines.length <= 2 && lines.every((l) => g.measureText(l).width <= CELL_W - 70)) break;
    }
    const lh = s * 1.16;
    const top = y + 112 + (CELL_H - 112 - 60 - lines.length * lh) / 2;
    g.textAlign = 'center';
    lines.slice(0, 2).forEach((l, j) => g.fillText(l, x + CELL_W / 2, top + j * lh));
    // 아래: 가까운 띠 · 이어지는 관
    g.font = `800 30px ${FONT}`;
    g.fillStyle = bright ? darker(col, 0.42) : hex(col);
    const foot = `${TEXT.timeline.bandLabel} ${FUSION_BANDS[bandIndex(e.band)]!.name} · → ${FUSION_HALLS.find((h) => h.id === e.hall)?.short ?? ''}`;
    fitFont(g, foot, 900, 34, CELL_W - 44, 20);
    g.fillText(foot, x + CELL_W / 2, y + CELL_H - 54);
    g.textAlign = 'left';
  });
  // 닫힌 문 이름판(어두운 판 + 흰 글)
  FUSION_HALLS.forEach((h, i) => {
    const [x, y] = cell(EVENTS.length + i);
    g.fillStyle = '#1b1e18';
    roundRect(g, x + 4, y + 4, CELL_W - 8, CELL_H - 8, 20);
    g.fill();
    g.fillStyle = hex(h.color);
    g.fillRect(x + 4, y + CELL_H - 26, CELL_W - 8, 10);
    g.textAlign = 'center';
    g.font = `800 40px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(`${i + 1}관`, x + CELL_W / 2, y + 22);
    const s = fitFont(g, h.short, 900, 80, CELL_W - 50, 36);
    g.fillText(h.short, x + CELL_W / 2, y + 80 + (80 - s) / 2);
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

// ───────── 판 그림 ─────────

/** 「융합 기술이란」 판 1600 × 1040 */
const FRAME_W = 1600;
const FRAME_H = 1040;
function frameTexture(bright: boolean): THREE.CanvasTexture {
  const F = TEXT.frame;
  const [c, g] = canvas(FRAME_W, FRAME_H);
  const ink = bright ? '#12140e' : '#f6f8ee';
  const sub = bright ? '#2b3022' : '#e2e8d2';
  boardFrame(g, FRAME_W, FRAME_H, bright);
  g.textBaseline = 'top';
  g.font = `800 34px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(F.kicker, 70, 52);
  g.font = `900 86px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.title, 70, 96);
  g.font = `800 45px ${FONT}`;
  let y = 210;
  for (const line of F.lines) y = para(g, line, 70, y, FRAME_W - 140, 60) + 14;
  // 합치기와 붙이기(두 그림: 붙이기 = 두 칸 나란히, 합치기 = 겹쳐 새 칸)
  y += 4;
  g.fillStyle = bright ? 'rgba(74,100,20,0.09)' : 'rgba(198,226,122,0.1)';
  roundRect(g, 60, y, FRAME_W - 120, 260, 22);
  g.fill();
  g.font = `900 46px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.joinTitle, 96, y + 26);
  g.font = `800 41px ${FONT}`;
  g.fillStyle = sub;
  para(g, F.join, 96, y + 88, 960, 53, 3);
  // 그림: 두 색 동그라미가 겹쳐 가운데가 밝은 칸
  const cx = FRAME_W - 330;
  const cy = y + 130;
  g.globalAlpha = 0.85;
  g.fillStyle = hex(FUSION_BANDS[2]!.color);
  g.beginPath();
  g.arc(cx - 60, cy, 92, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = hex(FUSION_BANDS[0]!.color);
  g.beginPath();
  g.arc(cx + 60, cy, 92, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
  g.save();
  g.beginPath();
  g.arc(cx - 60, cy, 92, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(cx + 60, cy, 92, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.fillStyle = hex(FUSION_LOBBY_COLOR);
  g.font = `900 40px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('+', cx, cy - 22);
  g.textAlign = 'left';
  y += 284;
  g.font = `800 42px ${FONT}`;
  g.fillStyle = ink;
  para(g, F.halls, 70, y, FRAME_W - 140, 50, 2);
  return tex(c);
}

/** 연표 머리 판(입구 앞 낮은 판) 2400 × 1000 */
const HEAD_W = 2400;
const HEAD_H = 1000;
function headTexture(bright: boolean): THREE.CanvasTexture {
  const T = TEXT.timeline;
  const [c, g] = canvas(HEAD_W, HEAD_H);
  const ink = bright ? '#12140e' : '#ffffff';
  boardFrame(g, HEAD_W, HEAD_H, bright);
  g.textBaseline = 'top';
  g.font = `800 42px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(`연표 · 매듭 ${EVENTS.length}개`, 80, 56);
  g.font = `900 130px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(T.wall, 80, 110);
  g.font = `900 60px ${FONT}`;
  para(g, T.motto, 80, 270, HEAD_W - 160, 74, 2);
  g.font = `800 54px ${FONT}`;
  g.fillStyle = bright ? '#2b3022' : '#e8eedc';
  let y = para(g, T.sub, 80, 366, HEAD_W - 160, 68, 2) + 12;
  g.font = `800 46px ${FONT}`;
  y = para(g, T.note, 80, y, HEAD_W - 160, 60, 4) + 22;
  // 다섯 띠 색 보기
  const n = FUSION_BANDS.length;
  const gap = 24;
  const cw = (HEAD_W - 160 - gap * (n - 1)) / n;
  FUSION_BANDS.forEach((b, k) => {
    const x = 80 + k * (cw + gap);
    g.fillStyle = darker(b.color, 0.72);
    roundRect(g, x, y, cw, 110, 20);
    g.fill();
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    fitFont(g, b.name, 900, 58, cw - 30, 26);
    g.fillText(b.name, x + cw / 2, y + 26);
    g.textAlign = 'left';
  });
  return tex(c);
}

/** 바닥 띠 「세 관」 2400 × 620 */
const PATH_W = 2400;
const PATH_H = 620;
function pathTexture(bright: boolean): THREE.CanvasTexture {
  const P = TEXT.path;
  const [c, g] = canvas(PATH_W, PATH_H);
  g.fillStyle = bright ? '#fcfdf6' : '#141712';
  g.fillRect(0, 0, PATH_W, PATH_H);
  g.textBaseline = 'top';
  g.font = `900 50px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(P.title, 50, 26);
  const n = P.cells.length;
  const gap = 60;
  const cw = (PATH_W - 100 - gap * (n - 1)) / n;
  P.cells.forEach((cl, k) => {
    const x = 50 + k * (cw + gap);
    const y = 100;
    const col = hallColor(cl.hall);
    g.fillStyle = bright ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.06)';
    roundRect(g, x, y, cw, 490, 26);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = hex(col);
    roundRect(g, x, y, cw, 490, 26);
    g.stroke();
    g.fillStyle = hex(col);
    g.beginPath();
    g.arc(x + 58, y + 60, 38, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.font = `900 46px ${FONT}`;
    g.fillText(String(k + 1), x + 58, y + 36);
    g.textAlign = 'left';
    g.fillStyle = bright ? '#12140e' : '#ffffff';
    fitFont(g, cl.name, 900, 50, cw - 130, 30);
    g.fillText(cl.name, x + 112, y + 34);
    g.font = `800 46px ${FONT}`;
    g.fillStyle = bright ? '#2b3022' : '#e2e8d2';
    para(g, cl.line, x + 30, y + 122, cw - 60, 58, 5);
    g.fillStyle = bright ? darker(col, 0.5) : hex(col);
    fitFont(g, `→ ${FUSION_HALLS.find((h) => h.id === cl.hall)?.name ?? ''}`, 900, 42, cw - 60, 22);
    g.fillText(`→ ${FUSION_HALLS.find((h) => h.id === cl.hall)?.name ?? ''}`, x + 30, y + 424);
  });
  return tex(c);
}

/** 다섯 색 띠 판(북쪽 벽 서편) 2000 × 1300 */
const BANDS_W = 2000;
const BANDS_H = 1300;
function bandsTexture(bright: boolean): THREE.CanvasTexture {
  const B = TEXT.bands;
  const [c, g] = canvas(BANDS_W, BANDS_H);
  const ink = bright ? '#12140e' : '#f6f8ee';
  boardFrame(g, BANDS_W, BANDS_H, bright);
  g.textBaseline = 'top';
  g.font = `800 36px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(B.kicker, 70, 50);
  g.font = `900 76px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(B.title, 70, 96);
  g.font = `800 45px ${FONT}`;
  let y = para(g, B.body, 70, 200, BANDS_W - 140, 58, 3) + 16;
  FUSION_BANDS.forEach((b) => {
    const evs = EVENTS.filter((e) => e.band === b.key);
    g.fillStyle = darker(b.color, 0.72);
    roundRect(g, 70, y, 360, 142, 22);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `900 50px ${FONT}`;
    g.textAlign = 'center';
    fitFont(g, b.name, 900, 50, 330, 28);
    g.fillText(b.name, 250, y + 45);
    g.textAlign = 'left';
    g.font = `900 44px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(B.count(evs.length), 460, y);
    g.font = `800 38px ${FONT}`;
    g.fillStyle = bright ? '#2b3022' : '#e2e8d2';
    const line = evs.map((e) => `${e.no}번 ${e.tag}`).join(' · ');
    para(g, line, 460, y + 54, BANDS_W - 510, 46, 2);
    y += 164;
  });
  g.font = `800 40px ${FONT}`;
  g.fillStyle = accent(bright);
  para(g, B.flow, 70, y + 6, BANDS_W - 140, 48, 2);
  return tex(c);
}

/** 더 보기 판(동쪽 벽 남쪽) 2000 × 1200 — 다른 박물관은 글로만 */
const MORE_W = 2000;
const MORE_H = 1200;
function moreTexture(bright: boolean): THREE.CanvasTexture {
  const M = TEXT.more;
  const [c, g] = canvas(MORE_W, MORE_H);
  const ink = bright ? '#12140e' : '#f6f8ee';
  boardFrame(g, MORE_W, MORE_H, bright);
  g.textBaseline = 'top';
  g.font = `800 36px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(M.kicker, 70, 50);
  g.font = `900 76px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(M.title, 70, 96);
  let y = 226;
  for (const l of M.lines) {
    const [a, b] = l.split(' → ');
    g.fillStyle = hex(FUSION_LOBBY_COLOR);
    g.fillRect(70, y + 2, 12, 58);
    g.font = `900 58px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(a ?? l, 104, y);
    const aw = g.measureText(a ?? l).width;
    g.fillStyle = bright ? '#2b3022' : '#e2e8d2';
    fitFont(g, `→ ${b ?? ''}`, 800, 52, MORE_W - 104 - aw - 100, 26);
    g.fillText(`→ ${b ?? ''}`, 104 + aw + 30, y + 4);
    y += 128;
  }
  return tex(c);
}

/** 견줌 벽 머리 2700 × 300 */
function compareHeadTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(2700, 300);
  boardFrame(g, 2700, 300, bright);
  g.textBaseline = 'top';
  g.fillStyle = hex(FUSION_LOBBY_COLOR);
  g.fillRect(70, 62, 14, 84);
  g.font = `900 84px ${FONT}`;
  g.fillStyle = bright ? '#12140e' : '#f6f8ee';
  g.fillText(COMPARE.title, 104, 58);
  fitFont(g, COMPARE.head, 800, 58, 2500, 26);
  g.fillText(COMPARE.head, 104, 180);
  return tex(c);
}

/** 견줌 칸 그림(그때 / 지금) — 칸 그림 1000 × 1160 */
const CC_W = 1000;
const CC_H = 1160;
function drawPic(g: CanvasRenderingContext2D, pic: CompareCell['pic'], now: boolean, x: number, y: number, w: number, h: number, bright: boolean, col: number): void {
  const line = bright ? '#2b3022' : '#e8eedc';
  const fillA = bright ? '#e9eedc' : '#2a3024';
  g.lineWidth = 8;
  g.strokeStyle = line;
  g.fillStyle = fillA;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const icon = (k: number, ix: number, iy: number, s: number): void => {
    // 여섯 기능 그림(전화 · 사진기 · 음악 · 길 찾기 · 놀이 · 컴퓨터) — 글자 없는 단순한 꼴
    g.save();
    g.translate(ix, iy);
    g.lineWidth = Math.max(3, s * 0.07);
    g.strokeStyle = line;
    g.fillStyle = hex(FUSION_BANDS[k % NB]!.color);
    g.beginPath();
    if (k === 0) {
      g.moveTo(-s * 0.35, -s * 0.3);
      g.quadraticCurveTo(-s * 0.45, s * 0.35, s * 0.35, s * 0.35);
      g.lineTo(s * 0.35, s * 0.12);
      g.lineTo(s * 0.1, s * 0.1);
      g.lineTo(-s * 0.1, -s * 0.1);
      g.lineTo(-s * 0.12, -s * 0.35);
      g.closePath();
      g.fill();
    } else if (k === 1) {
      roundRect(g, -s * 0.42, -s * 0.25, s * 0.84, s * 0.56, s * 0.08);
      g.fill();
      g.beginPath();
      g.fillStyle = '#ffffff';
      g.arc(0, s * 0.03, s * 0.17, 0, Math.PI * 2);
      g.fill();
    } else if (k === 2) {
      g.arc(-s * 0.15, s * 0.25, s * 0.13, 0, Math.PI * 2);
      g.fill();
      g.fillRect(-s * 0.06, -s * 0.35, s * 0.07, s * 0.6);
      g.fillRect(-s * 0.06, -s * 0.35, s * 0.3, s * 0.1);
    } else if (k === 3) {
      g.arc(0, -s * 0.1, s * 0.25, Math.PI, 0);
      g.lineTo(0, s * 0.4);
      g.closePath();
      g.fill();
      g.beginPath();
      g.fillStyle = '#ffffff';
      g.arc(0, -s * 0.1, s * 0.09, 0, Math.PI * 2);
      g.fill();
    } else if (k === 4) {
      roundRect(g, -s * 0.45, -s * 0.2, s * 0.9, s * 0.42, s * 0.2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.fillRect(-s * 0.3, -s * 0.03, s * 0.18, s * 0.06);
      g.fillRect(-s * 0.24, -s * 0.1, s * 0.06, s * 0.2);
      g.beginPath();
      g.arc(s * 0.22, 0, s * 0.06, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillRect(-s * 0.4, -s * 0.35, s * 0.8, s * 0.5);
      g.fillStyle = line;
      g.fillRect(-s * 0.08, s * 0.15, s * 0.16, s * 0.12);
      g.fillRect(-s * 0.25, s * 0.27, s * 0.5, s * 0.06);
    }
    g.restore();
  };
  if (pic === 'phone') {
    if (!now) {
      for (let k = 0; k < 6; k++) {
        const ix = x + w * (0.2 + 0.3 * (k % 3));
        const iy = y + h * (0.3 + 0.42 * Math.floor(k / 3));
        g.fillStyle = fillA;
        roundRect(g, ix - 110, iy - 110, 220, 220, 26);
        g.fill();
        g.lineWidth = 5;
        g.strokeStyle = line;
        g.stroke();
        icon(k, ix, iy, 160);
      }
    } else {
      const pw = w * 0.42;
      const ph = h * 0.92;
      g.fillStyle = bright ? '#22262b' : '#0d0f12';
      roundRect(g, cx - pw / 2, cy - ph / 2, pw, ph, 40);
      g.fill();
      g.fillStyle = bright ? '#d8e8f2' : '#24384a';
      roundRect(g, cx - pw / 2 + 22, cy - ph / 2 + 50, pw - 44, ph - 110, 18);
      g.fill();
      for (let k = 0; k < 6; k++) {
        const ix = cx - pw * 0.2 + (k % 2) * pw * 0.4;
        const iy = cy - ph * 0.3 + Math.floor(k / 2) * ph * 0.27;
        icon(k, ix, iy, pw * 0.3);
      }
    }
  } else if (pic === 'farm') {
    // 온실(둥근 지붕) + 작물 줄
    const gx = x + w * 0.08;
    const gw = w * 0.84;
    const gy = y + h * 0.88;
    g.fillStyle = bright ? 'rgba(160,200,220,0.25)' : 'rgba(120,170,200,0.18)';
    g.beginPath();
    g.moveTo(gx, gy);
    g.lineTo(gx, gy - h * 0.38);
    g.quadraticCurveTo(gx + gw / 2, gy - h * 0.82, gx + gw, gy - h * 0.38);
    g.lineTo(gx + gw, gy);
    g.closePath();
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = line;
    g.stroke();
    for (let k = 0; k < 6; k++) {
      const px = gx + gw * (0.12 + 0.152 * k);
      g.strokeStyle = '#4f9a46';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(px, gy);
      g.lineTo(px, gy - 90);
      g.stroke();
      g.fillStyle = '#4f9a46';
      g.beginPath();
      g.ellipse(px - 18, gy - 70, 22, 11, -0.5, 0, Math.PI * 2);
      g.ellipse(px + 18, gy - 50, 22, 11, 0.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#d4553c';
      g.beginPath();
      g.arc(px, gy - 96, 12, 0, Math.PI * 2);
      g.fill();
    }
    if (!now) {
      // 둘러보는 사람(얼굴 없는 그림 표시) + 손에 든 온도계
      const mx = gx + gw * 0.5;
      const my = gy - 120;
      g.fillStyle = line;
      g.beginPath();
      g.arc(mx, my - 150, 34, 0, Math.PI * 2);
      g.fill();
      roundRect(g, mx - 40, my - 110, 80, 130, 30);
      g.fill();
      g.fillRect(mx - 34, my + 10, 24, 100);
      g.fillRect(mx + 10, my + 10, 24, 100);
      g.lineWidth = 16;
      g.strokeStyle = line;
      g.beginPath();
      g.moveTo(mx + 36, my - 90);
      g.lineTo(mx + 96, my - 50);
      g.stroke();
      g.fillStyle = '#d4553c';
      roundRect(g, mx + 92, my - 120, 18, 90, 9);
      g.fill();
    } else {
      // 센서 점 + 신호 고리 + 조절 장치
      const sx = [0.2, 0.5, 0.8];
      for (const k of sx) {
        const px = gx + gw * k;
        const py = gy - h * 0.42;
        g.fillStyle = '#3fe0a8';
        g.beginPath();
        g.arc(px, py, 18, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#3fa0e0';
        g.lineWidth = 5;
        for (const r of [34, 52]) {
          g.beginPath();
          g.arc(px, py, r, -Math.PI * 0.8, -Math.PI * 0.2);
          g.stroke();
        }
      }
      g.fillStyle = hex(col);
      roundRect(g, gx + gw * 0.38, gy - h * 0.3, gw * 0.24, 90, 14);
      g.fill();
      g.fillStyle = '#ffffff';
      g.font = `900 40px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('℃', gx + gw * 0.5, gy - h * 0.3 + 45);
      g.textAlign = 'left';
      g.textBaseline = 'top';
    }
  } else {
    const words = ['쓰기', '다시 쓰기', '고쳐 쓰기', '재활용'];
    if (!now) {
      // 한쪽으로만: 물건 → 쓰기 → 버리기
      const yy = cy;
      g.lineWidth = 12;
      g.strokeStyle = line;
      g.beginPath();
      g.moveTo(x + w * 0.1, yy);
      g.lineTo(x + w * 0.82, yy);
      g.stroke();
      g.fillStyle = line;
      g.beginPath();
      g.moveTo(x + w * 0.9, yy);
      g.lineTo(x + w * 0.8, yy - 40);
      g.lineTo(x + w * 0.8, yy + 40);
      g.closePath();
      g.fill();
      g.fillStyle = hex(FUSION_BANDS[0]!.color);
      roundRect(g, x + w * 0.06, yy - 160, 160, 110, 18);
      g.fill();
      g.fillStyle = bright ? '#8a8f86' : '#5a6056';
      roundRect(g, x + w * 0.7, yy + 50, 150, 170, 18);
      g.fill();
      g.font = `900 44px ${FONT}`;
      g.fillStyle = line;
      g.textAlign = 'center';
      g.fillText(words[0]!, x + w * 0.45, yy - 90);
      g.fillText('버리기', x + w * 0.775, yy + 240);
      g.textAlign = 'left';
    } else {
      const R = Math.min(w, h) * 0.32;
      g.lineWidth = 14;
      for (let k = 0; k < 4; k++) {
        const a0 = -Math.PI / 2 + (k * Math.PI) / 2 + 0.22;
        const a1 = a0 + Math.PI / 2 - 0.44;
        g.strokeStyle = hex(FUSION_BANDS[(k + 1) % NB]!.color);
        g.beginPath();
        g.arc(cx, cy, R, a0, a1);
        g.stroke();
        const hx = cx + R * Math.cos(a1);
        const hy = cy + R * Math.sin(a1);
        const ta = a1 + Math.PI / 2;
        g.fillStyle = g.strokeStyle;
        g.beginPath();
        g.moveTo(hx + 36 * Math.cos(ta), hy + 36 * Math.sin(ta));
        g.lineTo(hx + 26 * Math.cos(a1), hy + 26 * Math.sin(a1));
        g.lineTo(hx - 26 * Math.cos(a1), hy - 26 * Math.sin(a1));
        g.closePath();
        g.fill();
        const la = -Math.PI / 2 + (k * Math.PI) / 2;
        g.font = `900 40px ${FONT}`;
        g.fillStyle = line;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        // 위·아래 낱말은 고리 위아래에, 좌우 낱말은 고리 바깥 옆에(화살과 겹치지 않게)
        g.fillText(words[k]!, k % 2 ? cx + (R + 118) * Math.cos(la) : cx, k % 2 ? cy : cy + (R + 50) * Math.sin(la));
        g.textAlign = 'left';
        g.textBaseline = 'top';
      }
    }
  }
}

function compareCellTexture(cell: CompareCell, i: number, now: boolean, bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(CC_W, CC_H);
  const ink = bright ? '#12140e' : '#f6f8ee';
  const col = hallColor(cell.hall);
  boardFrame(g, CC_W, CC_H, bright);
  g.textBaseline = 'top';
  // 머리: 번호 · 그때 이름 → 지금 이름(지금 쪽을 진하게)
  g.fillStyle = hex(col);
  g.beginPath();
  g.arc(84, 92, 40, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  g.font = `900 48px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(String(i + 1), 84, 66);
  g.textAlign = 'left';
  g.font = `900 42px ${FONT}`;
  g.fillStyle = now ? (bright ? '#7a7f74' : '#8a9080') : ink;
  fitFont(g, cell.thenName, 900, 50, CC_W - 190, 26);
  g.fillText(cell.thenName, 150, 50);
  g.font = `900 42px ${FONT}`;
  g.fillStyle = now ? ink : bright ? '#7a7f74' : '#8a9080';
  fitFont(g, `→ ${cell.nowName}`, 900, 50, CC_W - 190, 26);
  g.fillText(`→ ${cell.nowName}`, 150, 110);
  // 그때 / 지금 꼬리
  const label = now ? COMPARE.nowLabel : COMPARE.thenLabel;
  g.fillStyle = now ? hex(col) : bright ? '#9aa08f' : '#5d6356';
  roundRect(g, 60, 178, 170, 66, 33);
  g.fill();
  g.fillStyle = '#ffffff';
  g.font = `900 40px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(label, 145, 190);
  g.textAlign = 'left';
  // 그림
  g.fillStyle = bright ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.04)';
  roundRect(g, 50, 264, CC_W - 100, 560, 24);
  g.fill();
  drawPic(g, cell.pic, now, 60, 274, CC_W - 120, 540, bright, col);
  // 글
  g.font = `800 48px ${FONT}`;
  g.fillStyle = ink;
  let y = para(g, now ? cell.now : cell.then, 60, 842, CC_W - 120, 60, 4);
  if (cell.foot && !now) {
    g.fillStyle = accent(bright);
    fitFont(g, cell.foot, 800, 38, CC_W - 120, 24);
    g.fillText(cell.foot, 60, y + 6);
  }
  y = CC_H - 74;
  g.fillStyle = bright ? darker(col, 0.5) : hex(col);
  fitFont(g, `${TABS_TEXT.hallLabel} → ${FUSION_HALLS.find((h) => h.id === cell.hall)?.name ?? ''}`, 900, 40, CC_W - 120, 22);
  g.fillText(`${TABS_TEXT.hallLabel} → ${FUSION_HALLS.find((h) => h.id === cell.hall)?.name ?? ''}`, 60, y);
  return tex(c);
}

/** 바닥 가운데 둥근 무늬(조형 밑 — 다섯 색 테, 글자 없음) */
function floorRingTexture(bright: boolean): THREE.CanvasTexture {
  const S = 1024;
  const [c, g] = canvas(S, S);
  g.clearRect(0, 0, S, S);
  const grad = g.createRadialGradient(S / 2, S / 2, S * 0.05, S / 2, S / 2, S * 0.5);
  grad.addColorStop(0, bright ? 'rgba(111,143,50,0.22)' : 'rgba(160,210,90,0.28)');
  grad.addColorStop(1, 'rgba(111,143,50,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  FUSION_BANDS.forEach((b, k) => {
    g.strokeStyle = hex(b.color);
    g.globalAlpha = bright ? 0.5 : 0.6;
    g.lineWidth = 9;
    g.beginPath();
    g.arc(S / 2, S / 2, S * (0.18 + k * 0.05), 0, Math.PI * 2);
    g.stroke();
  });
  g.globalAlpha = 1;
  return tex(c);
}

/** 빛 알갱이 그림(가운데가 밝은 둥근 점) */
function dotTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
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
    private lobby: FusionLobby,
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
        inventors: bandCards(FUSION_BANDS),
        photos: this.lobby.photos,
        halls: FUSION_HALLS.map((h) => ({ id: h.id, name: h.name, short: h.short, color: h.color })),
        stationName: stationName,
        text: TABS_TEXT,
        color: FUSION_LOBBY_COLOR
      },
      {
        tab: (t) => this.setTab(t),
        event: (i) => this.select(i),
        inventor: (i) => this.showBand(i)
      }
    );
    // 둘째 탭(다섯 색 띠): 카드 색 = 띠 색, 관 거르기 줄·빈 관 이름은 숨김
    const panes = x.panel.body.querySelectorAll<HTMLElement>('.tm-pane');
    const bp = panes[1];
    if (bp) {
      const f = bp.querySelector<HTMLElement>('.tm-filter');
      if (f) f.style.display = 'none';
      bp.querySelectorAll<HTMLElement>('.tm-inv-card').forEach((c, k) => c.style.setProperty('--tm-hc', css(FUSION_BANDS[k]?.color ?? FUSION_LOBBY_COLOR)));
      bp.querySelectorAll<HTMLElement>('.tm-inv-hall').forEach((e) => (e.style.display = 'none'));
    }
    // 고른 매듭: 매듭돌 위 빛 고리 + 빛
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 8, 64), emissive(0xffffff, 4));
    ring.name = 'ring';
    ring.rotation.x = Math.PI / 2;
    this.marker.add(ring);
    this.halo = glowSprite(0xfff0b0, 1.0, 0.7);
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
      // 다섯 색 띠 판(북쪽 벽 서편)에서 열었으면 그 판과 벽 위 띠를 본다
      this.x?.focus({ pos: [BANDS_X, 3.2, -D / 2 + (narrow ? 9.0 : 7.0)], target: [BANDS_X, 3.4, -D / 2] }, dur);
      return;
    }
    this.x?.focus({ pos: [0, narrow ? 7.2 : 6.2, narrow ? 13.3 : 12.6], target: [CX, 2.4, CZ] }, dur);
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

  /** 띠 카드: 그 띠의 첫 매듭을 비추고 조형 전체를 본다 */
  private showBand(i: number): void {
    const b = FUSION_BANDS[i];
    if (!b) return;
    sfx('blip', 0.5);
    const first = EVENTS.findIndex((e) => e.band === b.key);
    this.marker.visible = first >= 0;
    if (first >= 0) this.placeMarker(first);
    this.overview(0.9);
  }

  private placeMarker(i: number): void {
    const k = this.lobby.knots[i];
    if (!k) return;
    const ring = this.marker.getObjectByName('ring') as THREE.Mesh | undefined;
    if (ring) {
      ring.position.set(k.pos.x, KNOT_H + 0.06, k.pos.z);
      ring.scale.setScalar(KNOT_R + 0.16);
      (ring.material as THREE.MeshStandardMaterial).emissive.set(bandColor(EVENTS[i]!.band));
    }
    this.halo?.position.set(k.pos.x, KNOT_H + 0.75, k.pos.z);
  }

  private select(i: number, first = false, force = false): void {
    const x = this.x;
    if (!x || !this.ui) return;
    if (i === this.idx && !first && !force) return;
    if (i !== this.idx) sfx('blip', 0.7);
    this.idx = i;
    this.ui.setEvent(i);
    // 카드 머리에 「가까운 띠」 칩
    const head = x.panel.body.querySelector<HTMLElement>('.tm-ev header');
    if (head) {
      let chip = head.querySelector<HTMLElement>('.ful-band');
      if (!chip) {
        chip = document.createElement('span');
        chip.className = 'ful-band';
        chip.style.cssText = 'display:inline-block;margin-left:.5em;padding:.1em .6em;border-radius:1em;color:#fff;font-weight:800;font-size:.85em;white-space:nowrap';
        head.appendChild(chip);
      }
      const e = EVENTS[i]!;
      chip.textContent = `${TEXT.timeline.bandLabel}: ${FUSION_BANDS[bandIndex(e.band)]!.name}`;
      chip.style.background = darker(bandColor(e.band), 0.85);
    }
    const k = this.lobby.knots[i]!;
    const narrow = x.layer.clientWidth < 760;
    const back = narrow ? 4.6 : 3.5;
    const sp = k.stand;
    x.focus({ pos: [sp.x + k.out.x * back, 2.15, sp.z + k.out.z * back], target: [(k.pos.x + sp.x) / 2, 0.85, (k.pos.z + sp.z) / 2] }, first ? 1.1 : 0.8);
    this.marker.visible = true;
    this.placeMarker(i);
    this.lightHall(EVENTS[i]!.hall, false, new THREE.Vector3(sp.x + k.out.x * 1.3, 0.08, sp.z + k.out.z * 1.3));
  }

  /** 관 문까지 빛 점 길(from 이 없으면 조형 앞). look: 카메라를 그 문 쪽으로 */
  private lightHall(id: string | null, look: boolean, from?: THREE.Vector3): void {
    this.clearPath();
    const f = id ? this.lobby.fronts.get(id) : undefined;
    const x = this.x;
    if (!f || !x) return;
    const start = from ?? new THREE.Vector3(0, 0.08, 8);
    const r = this.lobby.lightDoor(this.group, f, start, hallColor(id));
    this.path = r.path;
    this.pulse = r.pulse;
    if (look) {
      const narrow = x.layer.clientWidth < 760;
      const kk = narrow ? 7.5 : 6.2;
      x.focus({ pos: [f.x + f.ix * kk, 3.0, f.z + f.iz * kk + 0.01], target: [f.x - f.ix * 1.4, 1.8, f.z - f.iz * 1.4] }, 0.9);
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
  for (const list of Object.values(FUSION_STATIONS)) {
    const s = list.find((x) => x.id === id);
    if (s) return s.title;
  }
  const m = /(\d+)$/.exec(id);
  const e = m ? EVENTS.find((x) => x.no === Number(m[1])) : undefined;
  return e && /^(lobby|F|T|card)/.test(id) ? `로비 연표 ${e.no} · ${e.tag}` : id;
}

// ───────── 체험: 견줌 벽 ─────────

class CompareExperience implements Experience {
  constructor(private lobby: FusionLobby) {}
  enter(x: ExperienceCtx): void {
    this.lobby.compareAuto = false;
    x.panel.title(COMPARE.title, TEXT.museum);
    x.panel.text(COMPARE.head);
    const list = document.createElement('ol');
    list.className = 'tt-cmp';
    COMPARE.cells.forEach((c, i) => {
      const li = document.createElement('li');
      const b = document.createElement('b');
      b.textContent = `${c.thenName} → ${c.nowName}`;
      li.appendChild(b);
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
      const row = document.createElement('div');
      row.className = 'tm-filter';
      row.style.cssText = 'display:flex;gap:.4em;margin:.3em 0';
      const btns: HTMLButtonElement[] = [];
      const mark = (on: number): void =>
        btns.forEach((o, q) => {
          o.setAttribute('aria-pressed', String(q === on));
          o.style.background = q === on ? 'rgba(140,180,60,.45)' : 'transparent';
        });
      [COMPARE.showThen, COMPARE.showNow].forEach((label, k) => {
        const bt = document.createElement('button');
        bt.type = 'button';
        bt.textContent = label;
        bt.style.cssText = 'padding:.35em .8em;border-radius:1em;border:1px solid rgba(190,220,120,.6);color:inherit;font-weight:700;cursor:pointer';
        bt.addEventListener('click', () => {
          sfx('blip', 0.5);
          this.lobby.setCompare(i, k === 1);
          mark(k);
        });
        btns.push(bt);
        row.appendChild(bt);
      });
      mark(this.lobby.compareNow[i] ? 1 : 0);
      li.appendChild(row);
      const st = FUSION_STATIONS[c.hall].find((s) => s.id === c.station)?.title;
      const hp = document.createElement('p');
      const hs = document.createElement('strong');
      hs.textContent = `${TABS_TEXT.hallLabel}: `;
      hp.append(hs, `${FUSION_HALLS.find((q) => q.id === c.hall)?.name ?? ''}${st ? ` · ${st}` : ''}`);
      li.appendChild(hp);
      const go = document.createElement('button');
      go.type = 'button';
      go.className = 'tm-arrow-go';
      go.textContent = COMPARE.goHall;
      go.style.cssText = 'margin:.3em 0 .2em;padding:.45em .9em;border-radius:.6em;border:0;font-weight:800;color:#fff;cursor:pointer';
      go.style.background = css(hallColor(c.hall));
      go.addEventListener('click', () => {
        const h = FUSION_HALLS.find((q) => q.id === c.hall);
        this.lobby.guideTo(c.hall);
        x.kit.toast(isFusionHallOpen(c.hall) ? TEXT.robot.guide(h?.name ?? '') : TEXT.robot.guideSoon(h?.name ?? ''), 'info', 3200);
        x.close();
      });
      li.appendChild(go);
      if (c.foot) li.appendChild(noteEl(c.foot));
      list.appendChild(li);
    });
    x.panel.body.appendChild(list);
    x.panel.text(COMPARE.side, 'mk-exp-small');
    const narrow = x.layer.clientWidth < 760;
    x.focus({ pos: [-W / 2 + (narrow ? 9.0 : 7.0), 2.6, CMP_Z], target: [-W / 2, 2.5, CMP_Z] }, 1.0);
    x.setOrbitLimits(3, 12);
  }
  update(): void {}
  exit(): void {
    this.lobby.compareAuto = true;
  }
}

// ───────── 체험: 안내 로봇 ─────────

class GuideExperience implements Experience {
  constructor(
    private lobby: FusionLobby,
    private robot: THREE.Object3D
  ) {}
  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.robot.name, TEXT.museum);
    x.panel.text([TEXT.robot.hello, TEXT.robot.timeline, TEXT.robot.compare, TEXT.robot.doors]);
    x.panel.text([TEXT.doors.first, TEXT.robot.pick], 'mk-exp-small');
    const list = document.createElement('div');
    list.className = 'mk-exp-halls';
    FUSION_HALLS.forEach((h, i) => {
      const open = isFusionHallOpen(h.id);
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
    x.panel.text(TEXT.more.lines.map((l) => `${TEXT.more.kicker}: ${l}`), 'mk-exp-small');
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

/** 견줌 벽 가운데 z(서쪽 벽) · 더 보기 판 z(동쪽 벽) · 다섯 색 띠 판·문 안내 판 x(북쪽 벽) */
const CMP_Z = 8.0;
const MORE_Z = 8.0;
const BANDS_X = -7.6;
const DOORS_X = 7.6;

// ───────── 로비 ─────────

export class FusionLobby implements Hall {
  readonly id = 'lobby' as const;
  readonly name = TEXT.name;
  readonly color = FUSION_LOBBY_COLOR;
  doors: Door[] = [];
  /** 관 id → 문 앞(열린 문·닫힌 문 모두)과 방 안쪽 방향 */
  readonly fronts = new Map<string, { x: number; z: number; ix: number; iz: number }>();
  /** 사진 표(있으면) */
  readonly photos: PhotoInfo[] = fusionPhotos();
  /** 매듭 자리(매듭돌 가운데 · 꼬리표 받침 · 바깥 방향) — 카드 차례 */
  readonly knots: { pos: THREE.Vector3; stand: THREE.Vector3; out: THREE.Vector3 }[] = [];
  /** 견줌 칸이 지금 그림을 보이나 · 저절로 번갈아 바꾸나 */
  readonly compareNow: boolean[] = COMPARE.cells.map(() => true);
  compareAuto = true;
  private compareMats: { mat: THREE.MeshStandardMaterial; then: THREE.Texture; now: THREE.Texture }[] = [];
  private compareAt = 0;
  private minis: Mini[] = [];
  private kit: HallKit | null = null;
  private guide: { dots: FlowDots; until: number } | null = null;
  private updaters: ((dt: number, t: number) => void)[] = [];
  private pending: number | null = null;
  /** 빛 알갱이: 띠마다 같은 간격 점 줄 · 알갱이(띠 번호, 처음 자리 0~1) */
  private flowPts: Float32Array[] = [];
  private flowParts: { band: number; off: number; speed: number }[] = [];
  private flow: THREE.Points | null = null;
  private orb: THREE.Mesh | null = null;
  private orbGlow: THREE.Sprite | null = null;
  private t = 0;

  /** 매듭 꼬리표가 고른 카드(탭 창이 열릴 때 한 번 읽는다) */
  takePending(): number | null {
    const p = this.pending;
    this.pending = null;
    return p;
  }

  /** 견줌 칸 i 를 지금 그림(now) / 그때 그림으로 */
  setCompare(i: number, now: boolean): void {
    const m = this.compareMats[i];
    if (!m) return;
    this.compareNow[i] = now;
    m.mat.map = now ? m.now : m.then;
    m.mat.emissiveMap = m.mat.map;
    m.mat.needsUpdate = true;
  }

  /** 검증 훅(개발 서버에서만 window.__fusionBand()): 매듭 자리 · 띠 길이 · 빛 알갱이 수 */
  report(): { knots: number; particles: number; ribbonLen: number[]; knotXZ: [number, number][] } {
    return {
      knots: this.knots.length,
      particles: this.flowParts.length,
      ribbonLen: this.flowPts.map((a) => +((a.length / 3 - 1) * FLOW_STEP).toFixed(1)),
      knotXZ: this.knots.map((k) => [+k.pos.x.toFixed(2), +k.pos.z.toFixed(2)])
    };
  }

  build(kit: HallKit): void {
    this.kit = kit;
    const bright = kit.bright;
    const doors: DoorSpec[] = [];
    FUSION_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      if (isFusionHallOpen(h.id)) doors.push({ to: h.id, label: h.short, kicker: `${i + 1}관`, color: h.color, wall: dw.wall, offset: dw.offset, width: DOOR_W, height: DOOR_H });
    });
    doors.push({ to: 'home', label: TEXT.exitLabel, kicker: TEXT.exitKicker, color: 0xe3ecc8, wall: 's', offset: 0, width: 2.4, height: 3.4, verb: TEXT.exitVerb });
    const room = kit.room({
      shape: 'rect',
      width: W,
      depth: D,
      height: H,
      color: FUSION_LOBBY_COLOR,
      color2: 0xeef3e0,
      floorColor: 0x2e322b,
      wallColor: 0x262a24,
      brightFloor: 0xdfe2d6,
      brightWall: 0xf1f3ea,
      doors,
      reflect: 0.2,
      tile: 1.0,
      pillarEvery: 0
    });
    this.doors = room.doors;
    for (const d of room.doors) if (d.spec.to !== 'home') this.fronts.set(d.spec.to, { x: d.front.x, z: d.front.z, ix: Math.sin(d.front.yaw), iz: Math.cos(d.front.yaw) });
    kit.shadowBudget = 2;
    // 밝은 전시장은 방 자체가 밝아, 비추는 빛을 줄여야 띠 색과 판 글이 바래지 않는다
    const spot = (o: Parameters<HallKit['spot']>[0]): void => {
      kit.spot({ ...o, intensity: (o.intensity ?? 60) * (bright ? 0.3 : 1) });
    };

    const atlas = buildAtlas(bright);
    const P = new Pal();
    const statics = new THREE.Group();
    kit.root.add(statics);
    const cards = new THREE.Group();
    const darkWoodM = P.get('iDarkWood', () => new THREE.MeshStandardMaterial({ color: 0x6b4526, roughness: 0.6 }));
    const stoneM = P.get('fStone', () => new THREE.MeshStandardMaterial({ color: bright ? 0xd2d6c6 : 0x5e6456, roughness: 0.85 }));
    const knotM = P.get('fKnot', () => new THREE.MeshStandardMaterial({ color: bright ? 0xeef0e6 : 0x2c3029, roughness: 0.45, metalness: 0.1 }));
    const standM = P.get('fStand', () => new THREE.MeshStandardMaterial({ color: bright ? 0x8f9a7a : 0x3a4134, roughness: 0.55 }));
    const backM = P.get('tagBack', () => darkMetal({ color: 0x23261f, rough: 0.35 }));
    const leafM = P.get('lLeaf', () => new THREE.MeshStandardMaterial({ color: bright ? 0x6f9a52 : 0x3d5c34, roughness: 0.8, flatShading: true }));
    const addBox = (g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, shadow = true): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = shadow;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const glowMats = new Map<number, THREE.Material>();
    const glowMat = (c: number, k = 1): THREE.Material => {
      const key = c * 10 + Math.round(k * 3);
      let m = glowMats.get(key);
      if (!m) glowMats.set(key, (m = P.get(`fGlow${key}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, emissive: c, emissiveIntensity: (bright ? 0.35 : 1.1) * k }))));
      return m;
    };

    // ── 꼬이는 띠 ──
    const bundle = buildBundle();
    const knots = planKnots(bundle.spiral);
    const ribbons = new THREE.Group();
    FUSION_BANDS.forEach((b, j) => {
      const rp = ribbonPath(j, bundle.list, knots);
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(b.color).multiplyScalar(bright ? 0.72 : 1), roughness: 0.5, metalness: 0.05, emissive: b.color, emissiveIntensity: bright ? 0.1 : 0.5 });
      const m = new THREE.Mesh(ribbonGeometry(rp.c, rp.o, rp.w), mat);
      m.receiveShadow = true;
      m.castShadow = false;
      m.userData.noAO = true;
      ribbons.add(m);
      // 빛 알갱이 길: 띠 윗면 바로 위
      const top = rp.c.map((p, i) => {
        const n = bundle.list[i]!.n;
        return p.clone().addScaledVector(n, RIB_T / 2 + 0.03);
      });
      this.flowPts.push(resample(top, FLOW_STEP));
    });
    kit.root.add(ribbons);
    // 벽 위 띠가 시작하는 샘(서쪽 벽): 둥근 판 + 올리브 빛 테
    {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 40), knotM);
      disc.position.set(-W / 2 + 0.03, YC, Z_START + 0.55);
      disc.rotation.y = Math.PI / 2;
      statics.add(disc);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.03, 8, 56), glowMat(FUSION_LOBBY_COLOR, 2));
      rim.position.copy(disc.position);
      rim.position.x += 0.01;
      rim.rotation.y = Math.PI / 2;
      statics.add(rim);
    }
    // 매듭 15: 매듭돌(엇갈리는 곳) + 소품 + 바깥쪽 꼬리표 받침
    const sAt = (s: number): Sample => {
      let lo = 0;
      let hi = bundle.list.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (bundle.list[mid]!.s < s) lo = mid;
        else hi = mid;
      }
      return bundle.list[hi]!;
    };
    knots.forEach((k, i) => {
      const e = EVENTS[i]!;
      const smp = sAt(k.s);
      const out = new THREE.Vector3(smp.o.x, 0, smp.o.z).normalize();
      const mid = (slotOff(k.from) + slotOff(k.to)) / 2;
      const pos = smp.p.clone().addScaledVector(smp.o, mid * PITCH);
      pos.y = 0;
      const stand = smp.p.clone().addScaledVector(out, STAND_D);
      stand.y = 0;
      this.knots.push({ pos, stand, out });
      const col = bandColor(e.band);
      // 매듭돌
      const kn = new THREE.Mesh(new THREE.CylinderGeometry(KNOT_R, KNOT_R + 0.04, KNOT_H, 36), knotM);
      kn.position.set(pos.x, KNOT_H / 2, pos.z);
      kn.castShadow = kn.receiveShadow = true;
      statics.add(kn);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(KNOT_R + 0.01, 0.028, 8, 48), glowMat(col, 2.2));
      rim.rotation.x = Math.PI / 2;
      rim.position.set(pos.x, KNOT_H, pos.z);
      statics.add(rim);
      const band2 = new THREE.Mesh(new THREE.CylinderGeometry(KNOT_R + 0.045, KNOT_R + 0.045, 0.07, 36, 1, true), glowMat(col, 1.2));
      band2.position.set(pos.x, KNOT_H * 0.55, pos.z);
      statics.add(band2);
      kit.collider.addCircle(pos.x, pos.z, KNOT_R + 0.08);
      // 소품(앞 = 바깥)
      const m = MINI[e.mini](col, P);
      m.object.rotation.y = Math.atan2(-out.z, out.x) + 0.4;
      m.object.updateMatrixWorld(true);
      const bx = new THREE.Box3().setFromObject(m.object);
      const span = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z);
      const hgt = bx.max.y - bx.min.y;
      m.object.scale.multiplyScalar(Math.min(0.66 / span, 0.5 / hgt));
      m.object.updateMatrixWorld(true);
      bx.setFromObject(m.object);
      m.object.position.set(pos.x - (bx.max.x + bx.min.x) / 2, KNOT_H + 0.002 - bx.min.y, pos.z - (bx.max.z + bx.min.z) / 2);
      statics.add(m.object);
      this.minis.push(m);
      // 꼬리표 받침(통 상자 + 기운 꼬리표 — 막대 없음)
      const yaw = Math.atan2(out.x, out.z);
      const sg = new THREE.Group();
      sg.position.copy(stand);
      sg.rotation.y = yaw;
      addBox(sg, standM, TAG_W + 0.06, STAND_H, 0.32, 0, STAND_H / 2, 0);
      addBox(sg, glowMat(col, 1.4), TAG_W + 0.07, 0.04, 0.33, 0, STAND_H - 0.02, 0, false);
      const tb = new THREE.Group();
      tb.position.set(0, STAND_H + (Math.cos(TAG_TILT) * TAG_H) / 2 - 0.02, -0.02);
      tb.rotation.x = -TAG_TILT;
      addBox(tb, backM, TAG_W + 0.05, TAG_H + 0.05, 0.03, 0, 0, -0.016, false);
      sg.add(tb);
      statics.add(sg);
      const tag = uvPlane(atlas.mat, atlas.uv(i), TAG_W, TAG_H);
      tag.position.set(0, 0, 0.002);
      const th = new THREE.Group();
      th.position.copy(tb.position);
      th.rotation.copy(tb.rotation);
      th.add(tag);
      // 뒷면에도 같은 꼬리표(입구에서 보면 건너편 받침은 뒷면이 보인다)
      const rear = uvPlane(atlas.mat, atlas.uv(i), TAG_W, TAG_H);
      rear.rotation.y = Math.PI;
      rear.position.set(0, 0, -0.034);
      th.add(rear);
      const tw = new THREE.Group();
      tw.position.copy(stand);
      tw.rotation.y = yaw;
      tw.add(th);
      cards.add(tw);
      kit.collider.addBox(stand.x, stand.z, TAG_W / 2 + 0.06, 0.2, yaw);
      // 말풍선(받침 앞)
      kit.addInteractable({
        id: `card:${e.no}`,
        kind: 'station',
        x: stand.x + out.x * 1.0,
        z: stand.z + out.z * 1.0,
        reach: 0.95,
        anchor: new THREE.Vector3(stand.x, STAND_H + TAG_H + 0.35, stand.z),
        label: `연표 ${e.no} · ${e.year}`,
        action: () => {
          this.pending = i;
          kit.open('timeline');
        }
      });
    });
    // 「여기부터」(1번 매듭 앞 바닥)
    {
      const k0 = this.knots[0]!;
      const lab = textPlane(TEXT.timeline.start, 0.3, { size: 64, weight: 900, color: bright ? '#3a5208' : '#d8f08a', pad: 6 });
      lab.rotation.x = -Math.PI / 2;
      lab.rotation.z = Math.atan2(k0.out.x, k0.out.z);
      lab.position.set(k0.stand.x + k0.out.x * 0.75, 0.016, k0.stand.z + k0.out.z * 0.75);
      kit.root.add(lab);
    }
    // 가운데 기둥 · 꼭대기 빛 구 · 바닥 둥근 무늬
    {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, ORB_Y, 16), knotM);
      mast.position.set(CX, ORB_Y / 2, CZ);
      mast.castShadow = true;
      statics.add(mast);
      addBox(statics, stoneM, 0.7, 0.06, 0.7, CX, 0.03, CZ);
      const orbM = new THREE.MeshStandardMaterial({ color: 0xfffbe8, emissive: 0xfff0c0, emissiveIntensity: bright ? 1.4 : 3.0, roughness: 0.25 });
      this.orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 28, 20), orbM);
      this.orb.position.set(CX, ORB_Y, CZ);
      kit.root.add(this.orb);
      this.orbGlow = glowSprite(0xfff2c0, 2.4, bright ? 0.45 : 0.8);
      this.orbGlow.position.copy(this.orb.position);
      kit.root.add(this.orbGlow);
      const pl = new THREE.PointLight(0xfff0c8, bright ? 8 : 22, 12, 1.6);
      pl.position.set(CX, ORB_Y - 0.4, CZ);
      kit.root.add(pl);
      const fm = new THREE.MeshBasicMaterial({ map: floorRingTexture(bright), transparent: true, depthWrite: false });
      const fg = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), fm);
      fg.rotation.x = -Math.PI / 2;
      fg.position.set(CX, 0.008, CZ);
      fg.renderOrder = 1;
      fg.userData.noAO = true;
      kit.root.add(fg);
      kit.collider.addCircle(CX, CZ, COLUMN_R);
    }
    // 빛 알갱이(Points 하나)
    {
      const per = this.flowPts.map((a) => Math.round(((a.length / 3) * FLOW_STEP) / 1.15));
      let seed = 11;
      const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
      FUSION_BANDS.forEach((_, j) => {
        for (let q = 0; q < per[j]!; q++) this.flowParts.push({ band: j, off: (q + rnd() * 0.6) / per[j]!, speed: 1.5 + rnd() * 0.5 });
      });
      const n = this.flowParts.length;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const colA = new Float32Array(n * 3);
      this.flowParts.forEach((p, q) => {
        const c = new THREE.Color(FUSION_BANDS[p.band]!.color).lerp(new THREE.Color(0xffffff), bright ? 0.92 : 0.45);
        colA[q * 3] = c.r;
        colA[q * 3 + 1] = c.g;
        colA[q * 3 + 2] = c.b;
      });
      geo.setAttribute('color', new THREE.BufferAttribute(colA, 3));
      const mat = new THREE.PointsMaterial({
        size: bright ? 0.15 : 0.17,
        map: dotTexture(),
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        sizeAttenuation: true,
        blending: bright ? THREE.NormalBlending : THREE.AdditiveBlending
      });
      this.flow = new THREE.Points(geo, mat);
      this.flow.frustumCulled = false;
      this.flow.renderOrder = 4;
      kit.root.add(this.flow);
      this.stepFlow(0);
    }
    // 조형 비추는 빛
    for (const [x, z] of [
      [-6, 6],
      [6, 6],
      [-6, -8],
      [6, -8]
    ] as const)
      spot({ target: [CX, 2.6, CZ], from: [x, H - 0.25, z], intensity: bright ? 70 : 120, angle: 0.55, color: 0xf6ffe8, cone: false, shadow: z > 0 });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      spot({ target: [CX + Math.sin(a) * 5.2, 0.6, CZ + Math.cos(a) * 5.2], from: [CX + Math.sin(a) * 6.2, H - 0.2, CZ + Math.cos(a) * 6.2], intensity: 42, angle: 0.6, color: 0xfff6e4, cone: false });
    }

    // ── 연표 머리 판(입구 앞 서편, 낮은 판 — 조형을 가리지 않게) ──
    {
      const hw = 3.0;
      const hh = (hw * HEAD_H) / HEAD_W;
      const head = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(hw, hh), boardMat(headTexture(bright), bright, 0.9));
      face.position.set(0, 0.5 + hh / 2, 0.03);
      face.userData.noAO = true;
      head.add(face);
      const fb = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.1, hh + 0.1, 0.05), backM);
      fb.position.set(0, face.position.y, 0);
      head.add(fb);
      addBox(head, standM, hw * 0.8, 0.5, 0.2, 0, 0.25, -0.05);
      const hx = -5.1;
      const hz = 8.4;
      const rot = 0.5;
      const holder = new THREE.Group();
      head.rotation.y = rot;
      holder.add(head);
      kit.station({ id: 'timeline', title: TEXT.timeline.title, pos: [hx, hz], object: holder, pedestal: 'none', size: 1, collide: 0, reach: 2.0, bubbleY: 2.2, spot: false, verb: TEXT.timeline.verb, experience: new TabsExperience(this, 0) });
      kit.collider.addBox(hx, hz, hw / 2 + 0.05, 0.2, rot);
      spot({ target: [hx, 1.2, hz], from: [hx + 1.0, H - 0.3, hz + 3.0], intensity: 55, angle: 0.45, color: 0xfff6e4, cone: false });
    }

    // ── 문: 열린 관은 kit 문, 닫힌 관은 닫힌 문 + 「준비 중」 ──
    const facade = new THREE.Group();
    const leafDoorM = new THREE.MeshStandardMaterial({ color: bright ? 0x8f9a7a : 0x4a5240, roughness: 0.55 });
    const brassM = P.get('iBrass', () => new THREE.MeshStandardMaterial({ color: 0xc9a04a, roughness: 0.32, metalness: 0.85 }));
    const pedM = bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, roughness: 0.5 }) : darkMetal({ color: 0x1d2119, rough: 0.3 });
    FUSION_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      const open = isFusionHallOpen(h.id);
      const [ix, iz] = dw.inward;
      const [ax, az] = dw.along;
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
        plate.position.set(0, DOOR_H + fw + 0.52, dep - 0.02);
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
      // 문 한쪽에 소품 받침, 다른 쪽에 요약 판(문마다 다른 벽이라 다른 문 것과 섞이지 않는다)
      const px = dw.x + ix * 1.25 - ax * 2.55;
      const pz = dw.z + iz * 1.25 - az * 2.55;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 0.85, 40), pedM);
      ped.position.set(px, 0.425, pz);
      ped.castShadow = ped.receiveShadow = true;
      statics.add(ped);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.012, 6, 56), emissive(h.color, bright ? 2.5 : 4));
      rim.rotation.x = Math.PI / 2;
      rim.position.set(px, 0.85, pz);
      facade.add(rim);
      const mm = (DOOR_MINI[h.id] ?? Mi.miniCardJoin)(h.color, P);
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
      const info = fusionHallInfo(h.id);
      kit.panel({
        title: h.name,
        kicker: open ? `${i + 1}관 · ${TEXT.doors.stationsLabel(info.stations)}` : `${i + 1}관 · ${TEXT.soonTag} · ${TEXT.doors.stationsLabel(info.stations)}`,
        body: [h.blurb, `${TEXT.doors.whatLabel}: ${info.what}`, `${TEXT.doors.starLabel}: ${info.star}`].join('\n'),
        color: h.color,
        width: 2.7,
        ratio: 0.64,
        pos: [dw.x + ix * 0.06 + ax * 3.05, dw.z + iz * 0.06 + az * 3.05],
        rotY: dw.rotY,
        y: 1.95
      });
      spot({ target: [dw.x + ix * 0.3, 2.2, dw.z + iz * 0.3], from: [dw.x + ix * 3.2, H - 0.3, dw.z + iz * 3.2], intensity: 60, angle: 0.6, color: 0xfff6e4, cone: false });
    });
    mergeStatic(facade);
    kit.root.add(facade);

    // ── 서쪽 벽 남쪽: 견줌 벽 「따로 → 하나로」 ──
    {
      const wall = new THREE.Group();
      const ww = 6.8;
      const headH = (ww * 300) / 2700;
      const cellW = 2.14;
      const cellH = (cellW * CC_H) / CC_W;
      const head = new THREE.Mesh(new THREE.PlaneGeometry(ww, headH), boardMat(compareHeadTexture(bright), bright, 0.8));
      head.position.set(0, cellH / 2 + 0.08 + headH / 2, 0.035);
      head.userData.noAO = true;
      wall.add(head);
      COMPARE.cells.forEach((c, i) => {
        const then = compareCellTexture(c, i, false, bright);
        const now = compareCellTexture(c, i, true, bright);
        const mat = boardMat(now, bright, 0.8);
        this.compareMats.push({ mat, then, now });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(cellW, cellH), mat);
        m.position.set((i - 1) * (cellW + 0.19), 0, 0.035);
        m.userData.noAO = true;
        wall.add(m);
      });
      const back = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.14, cellH + headH + 0.26, 0.05), backM);
      back.position.set(0, headH / 2 + 0.04, 0);
      wall.add(back);
      const sx = -W / 2 + 2.8;
      wall.position.set(-W / 2 + 0.06 - sx, 2.05, 0);
      wall.rotation.y = Math.PI / 2;
      const holder = new THREE.Group();
      holder.add(wall);
      kit.station({ id: 'compare', title: COMPARE.title, pos: [sx, CMP_Z], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 2.8, bubbleY: 1.7, spot: false, verb: COMPARE.verb, experience: new CompareExperience(this) });
      for (const dz of [-2.4, 0, 2.4]) spot({ target: [-W / 2 + 0.2, 2.2, CMP_Z + dz], from: [-W / 2 + 4.0, H - 0.2, CMP_Z + dz], intensity: 40, angle: 0.5, color: 0xfff6e4, cone: false });
    }

    // ── 북쪽 벽: 다섯 색 띠 판(서편) · 문 안내 판(동편) ──
    {
      const bw = 5.0;
      const bh = (bw * BANDS_H) / BANDS_W;
      const board = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), boardMat(bandsTexture(bright), bright, 0.8));
      face.position.z = 0.035;
      face.userData.noAO = true;
      board.add(face);
      board.add(new THREE.Mesh(new THREE.BoxGeometry(bw + 0.1, bh + 0.1, 0.05), backM));
      const sz = -D / 2 + 2.6;
      board.position.set(0, 2.45, -D / 2 + 0.06 - sz);
      const holder = new THREE.Group();
      holder.add(board);
      kit.station({ id: 'bands', title: TEXT.bands.title, pos: [BANDS_X, sz], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 2.6, bubbleY: 1.7, spot: false, verb: TEXT.bands.verb, experience: new TabsExperience(this, 1) });
      spot({ target: [BANDS_X, 2.4, -D / 2 + 0.2], from: [BANDS_X, H - 0.2, -D / 2 + 4.0], intensity: 55, angle: 0.5, color: 0xfff6e4, cone: false });
      kit.panel({ title: TEXT.doors.title, kicker: TEXT.doors.kicker, body: [TEXT.doors.first, TEXT.doors.soon].join('\n'), color: FUSION_LOBBY_COLOR, width: 3.4, ratio: 0.62, pos: [DOORS_X, -D / 2 + 0.06], rotY: 0, y: 2.4 });
      spot({ target: [DOORS_X, 2.4, -D / 2 + 0.2], from: [DOORS_X, H - 0.2, -D / 2 + 4.0], intensity: 45, angle: 0.5, color: 0xfff6e4, cone: false });
    }

    // ── 동쪽 벽 남쪽: 더 보기 판(글로만) ──
    {
      const mw = 5.4;
      const mh = (mw * MORE_H) / MORE_W;
      const g = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), boardMat(moreTexture(bright), bright, 0.8));
      face.position.z = 0.035;
      face.userData.noAO = true;
      g.add(face);
      g.add(new THREE.Mesh(new THREE.BoxGeometry(mw + 0.1, mh + 0.1, 0.05), backM));
      g.position.set(W / 2 - 0.06, 2.4, MORE_Z);
      g.rotation.y = -Math.PI / 2;
      cards.add(g);
      spot({ target: [W / 2 - 0.2, 2.4, MORE_Z], from: [W / 2 - 4.0, H - 0.2, MORE_Z], intensity: 50, angle: 0.5, color: 0xfff6e4, cone: false });
    }

    // ── 남쪽 벽 서편: 사진 출처 판(사진이 있을 때) ──
    if (this.photos.length) {
      const px = -7.6;
      const ph = new THREE.Group();
      const board = panelMesh({ title: BOARDS.photos.title, kicker: BOARDS.photos.kicker, body: [BOARDS.photos.body, BOARDS.photoCount(this.photos.length)].join('\n'), color: FUSION_LOBBY_COLOR, width: 3.4, ratio: 0.62 });
      board.position.set(0, 2.6, D / 2 - 0.06 - (D / 2 - 2.6));
      board.rotation.y = Math.PI;
      ph.add(board);
      kit.station({ id: 'photos', title: BOARDS.photos.title, pos: [px, D / 2 - 2.6], object: ph, pedestal: 'none', size: 0.8, collide: 0, reach: 2.4, bubbleY: 1.6, spot: false, verb: BOARDS.photos.verb, experience: new TabsExperience(this, 2) });
      spot({ target: [px, 2.6, D / 2 - 0.2], from: [px, H - 0.2, D / 2 - 3.6], intensity: 45, angle: 0.5, color: 0xfff6e4, cone: false });
    }

    // ── 입구: 「융합 기술이란」 판(서쪽 앞) · 조작법 판(동쪽 앞) · 바닥 띠 「세 관」 ──
    const entranceBoard = (x: number, z: number, rot: number, makeFace: () => THREE.Object3D, bw: number, legY: number): void => {
      const k = new THREE.Group();
      k.add(makeFace());
      addBox(k, standM, bw * 0.9, legY, 0.08, 0, legY / 2, -0.03);
      k.position.set(x, 0, z);
      k.rotation.y = rot;
      kit.root.add(k);
      kit.collider.addBox(x, z, bw / 2 + 0.05, 0.15, rot);
    };
    {
      const bw = 3.1;
      const bh = (bw * FRAME_H) / FRAME_W;
      const fx = -8.3;
      const fz = 11.0;
      entranceBoard(
        fx,
        fz,
        0.95,
        () => {
          const g = new THREE.Group();
          const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), boardMat(frameTexture(bright), bright, 0.9));
          face.position.set(0, 0.7 + bh / 2, 0.03);
          face.userData.noAO = true;
          g.add(face);
          const back = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.1, bh + 0.1, 0.04), darkMetal({ color: 0x23261f, rough: 0.35 }));
          back.position.set(0, 0.7 + bh / 2, 0);
          g.add(back);
          mergeStatic(g);
          return g;
        },
        bw,
        0.7
      );
      spot({ target: [fx, 1.8, fz], from: [fx + 2.0, H - 0.3, fz + 1.6], intensity: 60, angle: 0.42, color: 0xfff6e4, cone: false });
    }
    entranceBoard(
      7.6,
      10.6,
      -0.95,
      () => {
        const board = panelMesh({ title: TEXT.controls.title, body: TEXT.controls.lines.join('\n'), kicker: TEXT.controls.kicker, color: FUSION_LOBBY_COLOR, width: 2.4, ratio: 0.82 });
        board.position.y = 1.9;
        return board;
      },
      2.4,
      0.9
    );
    {
      const pw = 4.6;
      const ph = (pw * PATH_H) / PATH_W;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), boardMat(pathTexture(bright), bright, 0.7));
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.014, 10.0);
      strip.userData.noAO = true;
      strip.renderOrder = 1;
      kit.root.add(strip);
    }
    // 입구 둘레 화분 넷
    {
      const planter = (x: number, z: number): void => {
        const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.42, 0.55, 24), stoneM);
        tub.position.set(x, 0.275, z);
        tub.castShadow = tub.receiveShadow = true;
        statics.add(tub);
        for (const [dx, dy, dz, r] of [
          [0, 0.75, 0, 0.4],
          [0.24, 0.68, 0.12, 0.28],
          [-0.2, 0.66, -0.14, 0.28]
        ] as const) {
          const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafM);
          b.position.set(x + dx, dy, z + dz);
          b.castShadow = true;
          statics.add(b);
        }
        kit.collider.addCircle(x, z, 0.55);
      };
      planter(-10.6, 12.6);
      planter(10.6, 12.6);
      planter(-10.6, -12.6);
      planter(10.6, -12.6);
    }

    // ── 안내 로봇 ──
    const robot = guideRobot(FUSION_LOBBY_COLOR, 0xeaffc8);
    this.minis.push(robot);
    const RX = 5.8;
    const RZ = 7.0;
    robot.object.rotation.y = Math.PI * 1.15;
    spot({ target: [RX, 0.9, RZ], from: [RX - 0.4, H - 0.4, RZ + 1.6], intensity: 70, angle: 0.22, cone: true, coneOpacity: 0.06 });
    kit.talk({ id: 'guide', title: TEXT.robot.name, pos: [RX, RZ], object: robot.object, collide: 0.45, reach: 2.2, experience: new GuideExperience(this, robot.object), bubbleY: 1.7 });

    // ── 조명: 입구 ──
    spot({ target: [0, 0.5, 10], from: [0.5, H - 0.2, 12.5], intensity: 140, angle: 0.8, cone: false });

    kit.root.add(cards);
    mergeStatic(cards);
    mergeStatic(statics);
    mergeKitPanels(kit.root, 'lobby:panels');
    mergeLobbyDoors(kit, room.doors, [facade]);
    this.updaters.push(ceilingHider(kit, H));
    kit.spawn(0, D / 2 - 1.6, Math.PI);
    if (import.meta.env.DEV) (window as unknown as { __fusionBand?: () => unknown }).__fusionBand = () => this.report();
  }

  /** 빛 알갱이 자리(dt 초만큼 흘려서) */
  private stepFlow(dt: number): void {
    const f = this.flow;
    if (!f) return;
    const pos = f.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let q = 0; q < this.flowParts.length; q++) {
      const p = this.flowParts[q]!;
      const pts = this.flowPts[p.band]!;
      const m = pts.length / 3;
      const L = (m - 1) * FLOW_STEP;
      p.off = (p.off + (dt * p.speed) / L) % 1;
      const fi = p.off * (m - 1);
      const i0 = Math.floor(fi);
      const i1 = Math.min(m - 1, i0 + 1);
      const u = fi - i0;
      arr[q * 3] = pts[i0 * 3]! + (pts[i1 * 3]! - pts[i0 * 3]!) * u;
      arr[q * 3 + 1] = pts[i0 * 3 + 1]! + (pts[i1 * 3 + 1]! - pts[i0 * 3 + 1]!) * u;
      arr[q * 3 + 2] = pts[i0 * 3 + 2]! + (pts[i1 * 3 + 2]! - pts[i0 * 3 + 2]!) * u;
    }
    pos.needsUpdate = true;
  }

  /** 바닥의 점 from → 문 앞 f 까지 지날 점들(가운데 조형을 둘러서) */
  private route(from: THREE.Vector3, f: { x: number; z: number }): THREE.Vector3[] {
    const y = 0.08;
    const R = 9.0;
    const pts = [new THREE.Vector3(from.x, y, from.z)];
    const a0 = Math.atan2(from.x - CX, from.z - CZ);
    const a1 = Math.atan2(f.x - CX, f.z - CZ);
    let da = a1 - a0;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    const n = Math.max(1, Math.ceil(Math.abs(da) / 0.5));
    const r0 = Math.max(R, Math.hypot(from.x - CX, from.z - CZ) * 0.85);
    for (let k = 1; k < n; k++) {
      const a = a0 + (da * k) / n;
      pts.push(new THREE.Vector3(CX + Math.sin(a) * Math.min(r0, 9.6), y, Math.min(12.5, CZ + Math.cos(a) * Math.min(r0, 9.6))));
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
    this.stepFlow(Math.min(dt, 0.1));
    if (this.orb) this.orb.scale.setScalar(1 + 0.06 * Math.sin(t * 2.2));
    if (this.orbGlow) this.orbGlow.material.opacity = (this.kit?.bright ? 0.4 : 0.7) + 0.15 * Math.sin(t * 2.2);
    // 견줌 칸: 6 초마다 그때 ↔ 지금(칸마다 2 초씩 어긋나게)
    if (this.compareAuto) {
      this.compareAt += dt;
      COMPARE.cells.forEach((_, i) => {
        const now = Math.floor((this.compareAt + i * 2) / 6) % 2 === 0;
        if (now !== this.compareNow[i]) this.setCompare(i, now);
      });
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
    this.flowParts = [];
    this.flowPts = [];
    this.flow = null;
    this.orb = null;
    this.orbGlow = null;
    for (const m of this.compareMats) {
      m.then.dispose();
      m.now.dispose();
    }
    this.compareMats = [];
    this.kit = null;
    if (import.meta.env.DEV) delete (window as unknown as { __fusionBand?: () => unknown }).__fusionBand;
  }
}

/** 빛 알갱이 길 점 간격(m) */
const FLOW_STEP = 0.2;

export function createFusionLobby(): Hall {
  return new FusionLobby();
}
