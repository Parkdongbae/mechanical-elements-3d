/// <reference types="vite/client" />
// 기계·로봇 박물관 로비(docs/tech-text/robot/lobby.md, 판정 docs/tech-text/robot/_rulings.md 14·15·20~26).
// 다른 기술 박물관 로비와 같은 틀(네모 홀, 남쪽 = 입구)에 「공장 바닥」 꼴(쇠빛 바닥, 노란 걷는 선)을 입혔다.
//  - 가운데: **가리키는 로봇 팔**(판정 14). 둥근 받침(돌지 않음) 위에 허리(받침 회전) · 어깨 · 팔꿈치 · 손목 · 손끝 도구.
//    마디 길이: 어깨 높이 2.3 m(허리 축에서 앞으로 0.35 m), 윗팔 2.6 m, 아랫팔 2.4 m, 손목~손끝 0.75 m.
//    팔은 마디마다 한 메시(정점 색으로 칠한 조각을 한 지오메트리로 합침 — 재질 하나를 함께 쓴다). 관절마다 따로 돈다.
//  - 둘레: **둥근 선반**(안 반지름 4.3 m, 바깥 5.7 m, 윗면 0.85 m). 사건 20개가 때 순서로 놓인다 — 남쪽 입구 왼쪽 1번에서 서쪽 → 북쪽 → 동쪽(18° 간격).
//    선반 바깥 면에 비스듬한 꼬리표(1.3 m), 윗면 안쪽(반지름 4.75 m)에 높고 낮은 받침을 번갈아 두고 소품을 올린다.
//    선반 바깥 가장자리(반지름 5.3 m)에 낮은 유리 울타리 — 팔은 이 울타리 안에서만 움직인다(손끝은 반지름 약 4.8 m 까지 — 손목을 들었을 때).
//  - 카드를 고르면 팔이 차례로 움직인다: 손목이 들림 → 허리(받침)가 돎 → 어깨·팔꿈치가 펴지거나 접혀 높이와 거리를 맞춤 → 손목이 끝을 향함.
//    끝에서 소품 위까지 빛줄기, 소품 둘레에 빛 고리. 아무것도 안 고르면 팔이 천천히 한 바퀴 훑는다.
//  - 입구: 「기계와 로봇이란」 판(남서쪽 모서리 쪽), 조작법 판(남동쪽), 바닥 띠 「기계에서 로봇까지」, 로봇 팔 안내 판(선반 남쪽 앞, 낮은 판 — 연표 창을 여는 곳), 안내 로봇.
//  - 문: 서쪽 벽 1관(남쪽)·2관(북쪽), 동쪽 벽 3관(북쪽)·4관(남쪽). 문마다 바깥쪽(같은 벽의 다른 문에서 먼 쪽)에 소품 받침과 요약 판, 바닥에 그 관 색 띠 — 문마다 제 것이 한데 모이게.
//  - 서쪽 벽 남쪽: 「그때 → 지금」 견줌 벽 세 칸(판정 15·22). 동쪽 벽 남쪽: 사람과 한 일 판(12줄, 초상 없음). 북쪽 벽: 연표 머리 띠(높이) + 「더 보기」 판(본편 라우트).
// 사진 표(src/tech/robot/photos.ts)는 다른 작업자가 만든다 — 파일이 없거나 비어 있으면 사진 자리를 건너뛰고, 파일이 생기면 저절로 읽는다(import.meta.glob).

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
import { note3d } from '../shared/note';
import { licenseOk, photoFrame, type PhotoInfo } from '../shared/photo';
import { ROBOT_HALLS, ROBOT_KOREA, ROBOT_LOBBY_COLOR, ROBOT_STATIONS, robotHallInfo, isRobotHallOpen } from './registry';
import { BOARDS, CHAIN, COMPARE, EVENTS, MORE, PEOPLE, ROLE_COLORS, TABS_TEXT, TEXT, type CompareCell, type MiniKey, type RobotEvent } from './lobbyData';
import * as Mi from './minis';
import { Pal } from './minis';

// ───────── 사진 표(있으면) ─────────

const photoMods = import.meta.glob<Record<string, unknown>>('./photos.ts', { eager: true });
const isPhoto = (v: unknown): v is PhotoInfo => !!v && typeof v === 'object' && typeof (v as PhotoInfo).id === 'string' && typeof (v as PhotoInfo).file === 'string';
/** photos.ts 가 내보낸 사진 배열(이름과 상관없이 첫 배열). 없으면 빈 배열 */
function robotPhotos(): PhotoInfo[] {
  for (const m of Object.values(photoMods))
    for (const v of Object.values(m ?? {})) if (Array.isArray(v) && v.length && v.every(isPhoto)) return (v as PhotoInfo[]).filter((p) => licenseOk(p.license));
  return [];
}
/** 연표 카드에 짝지은 로비 사진(사진 표의 station 이 카드 번호를 가리키는 여러 꼴을 받는다: lobby-1, T-01, lobby-T-01 …) */
function lobbyPhotoOf(list: PhotoInfo[], e: RobotEvent): PhotoInfo | undefined {
  const n = e.no;
  const nn = String(n).padStart(2, '0');
  const keys = new Set([`lobby-${n}`, `lobby-${nn}`, `T-${n}`, `T-${nn}`, `lobby-T-${nn}`, `lobby:T-${nn}`, `card-${n}`, `card-${nn}`, `lobby-card-${n}`, `lobby-card-${nn}`]);
  return list.find((p) => (p.station && keys.has(p.station)) || keys.has(p.id));
}

// ───────── 방 치수 ─────────
const W = 28;
const D = 32;
const H = 7.5;
const WALL_N = -D / 2;
/** 문 */
const DOOR_W = 2.6;
const DOOR_H = 3.6;
/** 문 자리(z): 북쪽 문 · 남쪽 문 */
const DOOR_ZN = -9.5;
const DOOR_ZS = 1.5;

// ───────── 로봇 팔·선반 치수 ─────────
/** 팔 가운데(허리 축) */
const CX = 0;
const CZ = -3.5;
/** 받침 윗면(허리 돌림판 아래) */
const TURRET_Y = 1.3;
/** 어깨 축: 높이, 허리 축에서 앞으로 */
const SH_Y = 2.3;
const SH_D = 0.35;
/** 윗팔 · 아랫팔 · 손목~손끝 */
const L1 = 2.6;
const L2 = 2.4;
const L3 = 0.75;
/** 손끝에서 겨누는 점(소품 위)까지 띄우는 거리 */
const AIM_GAP = 0.45;
/** 선반: 안·바깥 반지름, 윗면 높이 */
const SH_IN = 4.3;
const SH_OUT = 5.7;
const SH_TOP = 0.85;
/** 유리 울타리 반지름 · 높이(선반 윗면 위) */
const FENCE_R = 5.3;
const FENCE_H = 0.45;
/** 소품 받침 반지름, 낮은·높은 받침 높이(선반 윗면 위) */
const PROP_R = 4.75;
const RISER = [0.1, 0.45];
/** 소품 최대 너비·높이 */
const PROP_W = 0.56;
const PROP_H = 0.4;
/** 꼬리표(바깥 면) */
const TAG_W = 1.3;
const TAG_TILT = 0.42;
/** 선반 바깥 걷는 곳의 말풍선 반지름 */
const CARD_R = 6.5;

/** 사건 i 의 방위(rad): 0 = 남쪽(+z), 줄어드는 쪽 = 서쪽 → 북쪽 → 동쪽 */
const slotAngle = (i: number): number => -((9 + 18 * i) * Math.PI) / 180;
const dirOf = (a: number): [number, number] => [Math.sin(a), Math.cos(a)];
/** 사건 i 의 소품 받침 윗면 높이 */
const riserTop = (i: number): number => SH_TOP + RISER[i % 2]!;

interface Pose {
  /** 허리(받침 회전, rad — 0 이면 팔이 +z 로 뻗음) */
  yaw: number;
  /** 어깨: 윗팔의 올림 각(수평에서) */
  q1: number;
  /** 팔꿈치: 윗팔에 대한 아랫팔 각(아래로 접으면 −) */
  q2: number;
  /** 손목: 아랫팔에 대한 손끝 도구 각 */
  q3: number;
}

/** 평면 역계산(팔의 세로 평면): 겨누는 점(허리 축에서 거리 rho, 높이 y)을 손끝 도구가 방향 phi(수평에서)로 가리키게 — 팔꿈치는 위로 */
function solveArm(rho: number, y: number, phi: number): { q1: number; q2: number; q3: number; ok: boolean } {
  const tx = rho - AIM_GAP * Math.cos(phi);
  const ty = y - AIM_GAP * Math.sin(phi);
  const wx = tx - L3 * Math.cos(phi) - SH_D;
  const wy = ty - L3 * Math.sin(phi) - SH_Y;
  const d2 = wx * wx + wy * wy;
  let c = (d2 - L1 * L1 - L2 * L2) / (2 * L1 * L2);
  const ok = c >= -1 && c <= 1;
  c = Math.max(-1, Math.min(1, c));
  const q2 = -Math.acos(c);
  const q1 = Math.atan2(wy, wx) - Math.atan2(L2 * Math.sin(q2), L1 + L2 * Math.cos(q2));
  return { q1, q2, q3: phi - q1 - q2, ok };
}
/** 사건 i 를 가리키는 자세(허리는 방위 그대로 — 감기 전) */
function poseFor(i: number): Pose {
  const phi = i % 2 ? -0.78 : -0.98;
  const s = solveArm(PROP_R, riserTop(i) + 0.28, phi);
  return { yaw: slotAngle(i), q1: s.q1, q2: s.q2, q3: s.q3 };
}
/** 훑기 자세(선반 가운데 높이) */
function idlePose(yaw: number): Pose {
  const s = solveArm(PROP_R, SH_TOP + 0.55, -0.9);
  return { yaw, q1: s.q1, q2: s.q2, q3: s.q3 };
}
/** 팔의 각 점(세로 평면 → 방 좌표) */
function armPoints(p: Pose): { shoulder: THREE.Vector3; elbow: THREE.Vector3; wrist: THREE.Vector3; tip: THREE.Vector3; dir: THREE.Vector3 } {
  const [sx, sz] = dirOf(p.yaw);
  const at = (r: number, y: number): THREE.Vector3 => new THREE.Vector3(CX + sx * r, y, CZ + sz * r);
  const a1 = p.q1;
  const a2 = p.q1 + p.q2;
  const a3 = a2 + p.q3;
  const er = SH_D + L1 * Math.cos(a1);
  const ey = SH_Y + L1 * Math.sin(a1);
  const wr = er + L2 * Math.cos(a2);
  const wy = ey + L2 * Math.sin(a2);
  const tr = wr + L3 * Math.cos(a3);
  const ty = wy + L3 * Math.sin(a3);
  return { shoulder: at(SH_D, SH_Y), elbow: at(er, ey), wrist: at(wr, wy), tip: at(tr, ty), dir: new THREE.Vector3(sx * Math.cos(a3), Math.sin(a3), sz * Math.cos(a3)) };
}

const hallColor = (id: string | null | undefined): number => ROBOT_HALLS.find((h) => h.id === id)?.color ?? ROBOT_LOBBY_COLOR;
const eventColor = (e: RobotEvent): number => (e.korea ? ROBOT_KOREA : hallColor(e.hall));

/** 문 i(0~3)의 벽·자리: 1관 서쪽 벽 남쪽, 2관 서쪽 벽 북쪽, 3관 동쪽 벽 북쪽, 4관 동쪽 벽 남쪽. outer = 같은 벽 다른 문에서 먼 쪽(z 부호) */
function doorWall(i: number): { wall: Wall; offset: number; x: number; z: number; rotY: number; inward: [number, number]; outer: number } {
  const west = i < 2;
  const rotY = west ? Math.PI / 2 : -Math.PI / 2;
  const south = i === 0 || i === 3;
  const z = south ? DOOR_ZS : DOOR_ZN;
  return { wall: west ? 'w' : 'e', offset: z, x: west ? -W / 2 : W / 2, z, rotY, inward: [Math.sin(rotY), Math.cos(rotY)], outer: south ? 1 : -1 };
}

const MINI: Record<MiniKey, (c: number, P: Pal) => Mini> = {
  lever: Mi.miniLever,
  antikythera: Mi.miniAntikythera,
  sawmill: Mi.miniSawmill,
  jazari: Mi.miniJazari,
  jagyeong: Mi.miniJagyeong,
  spring: Mi.miniSpring,
  writer: Mi.miniWriter,
  governor: Mi.miniGovernorEvent,
  bearing: Mi.miniBearing,
  loom: Mi.miniLoom,
  motor: Mi.miniMotor,
  wobble: Mi.miniWobble,
  chain: Mi.miniChain,
  stage: Mi.miniStage,
  agv: Mi.miniAgv,
  arm: Mi.miniArm,
  weld: Mi.miniWeld,
  rover: Mi.miniRover,
  biped: Mi.miniBiped,
  valve: Mi.miniValve
};
const DOOR_MINI: Record<string, (c: number, P: Pal) => Mini> = { elem: Mi.miniGearPair, auto: Mi.miniCamDoll, ctrl: Mi.miniGovernor, bot: Mi.miniArmDoor };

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
const accent = (bright: boolean): string => (bright ? '#8a3f06' : '#ffb867');

/** 판 그림을 비추는 재질(밝은 전시장도 글이 옅어지지 않게 조금 스스로 빛남) */
function boardMat(t: THREE.Texture, bright: boolean, k = 1): THREE.MeshStandardMaterial {
  // 밝은 화면: 흰 종이가 하얗게 타면 검은 글 획이 가늘어 보인다 → 바탕색을 낮춘다
  return new THREE.MeshStandardMaterial({ map: t, color: bright ? 0xc6c6c6 : 0xffffff, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: (bright ? 0.1 : 0.75) * k, roughness: 0.65 });
}
/** 판 테두리(종이 바탕 + 주황 테) */
function boardFrame(g: CanvasRenderingContext2D, w: number, h: number, bright: boolean): void {
  g.fillStyle = bright ? '#fbf9f5' : '#16171a';
  roundRect(g, 0, 0, w, h, 30);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = hex(ROBOT_LOBBY_COLOR);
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
const TAG_H = (TAG_W * CELL_H) / CELL_W;

interface Atlas {
  mat: THREE.MeshStandardMaterial;
  uv(k: number): [number, number, number, number];
}

function buildAtlas(bright: boolean): Atlas {
  const AW = CELL_W * ATLAS_COLS;
  const AH = CELL_H * ATLAS_ROWS;
  const [c, g] = canvas(AW, AH);
  const ink = bright ? '#121316' : '#f6f4ef';
  const paper = bright ? '#fdfbf7' : '#1c1d21';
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
    // 머리 띠: 번호 동그라미 + 연도(흰 글)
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
    g.font = `900 46px ${FONT}`;
    g.fillText(String(e.no), x + 66, y + 35);
    g.textAlign = 'left';
    let right = x + CELL_W - 26;
    if (e.korea) {
      g.font = `900 32px ${FONT}`;
      const tw = g.measureText(TABS_TEXT.koreaTag).width + 30;
      g.fillStyle = '#ffffff';
      roundRect(g, right - tw, y + 34, tw, 50, 25);
      g.fill();
      g.fillStyle = hex(ROBOT_KOREA);
      g.fillText(TABS_TEXT.koreaTag, right - tw + 15, y + 43);
      right -= tw + 12;
    }
    const ys = fitFont(g, e.year, 900, 56, right - (x + 120), 28);
    g.fillStyle = '#ffffff';
    g.fillText(e.year, x + 120, y + 30 + (56 - ys) / 2);
    // 이름(두 줄까지) + 소품 꼬리표
    const foot = e.propNote ? 40 : 0;
    g.fillStyle = ink;
    let s = 66;
    let lines: string[] = [];
    for (; s >= 40; s -= 2) {
      g.font = `900 ${s}px ${FONT}`;
      lines = wrapText(g, e.tag, CELL_W - 70);
      if (lines.length <= 2 && lines.every((l) => g.measureText(l).width <= CELL_W - 70)) break;
    }
    const lh = s * 1.16;
    const top = y + 116 + (CELL_H - 116 - 16 - foot - lines.length * lh) / 2;
    g.textAlign = 'center';
    lines.slice(0, 2).forEach((l, j) => g.fillText(l, x + CELL_W / 2, top + j * lh));
    if (e.propNote) {
      fitFont(g, e.propNote, 800, 30, CELL_W - 80, 20);
      g.fillStyle = accent(bright);
      g.fillText(e.propNote, x + CELL_W / 2, y + CELL_H - 58);
    }
    g.textAlign = 'left';
  });
  // 닫힌 문 이름판(어두운 판 + 흰 글)
  ROBOT_HALLS.forEach((h, i) => {
    const [x, y] = cell(EVENTS.length + i);
    g.fillStyle = '#1b1c1f';
    roundRect(g, x + 4, y + 4, CELL_W - 8, CELL_H - 8, 20);
    g.fill();
    g.fillStyle = hex(h.color);
    g.fillRect(x + 4, y + CELL_H - 26, CELL_W - 8, 10);
    g.textAlign = 'center';
    g.font = `800 40px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(`${i + 1}관`, x + CELL_W / 2, y + 22);
    const s = fitFont(g, h.short, 900, 84, CELL_W - 60, 40);
    g.fillText(h.short, x + CELL_W / 2, y + 78 + (84 - s) / 2);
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

/** 「기계와 로봇이란」 판 1600 × 1200 */
const FRAME_W = 1600;
const FRAME_H = 1200;
function frameTexture(bright: boolean): THREE.CanvasTexture {
  const F = TEXT.frame;
  const [c, g] = canvas(FRAME_W, FRAME_H);
  const ink = bright ? '#121316' : '#f6f4ef';
  const sub = bright ? '#2a2c31' : '#e2e0da';
  boardFrame(g, FRAME_W, FRAME_H, bright);
  g.textBaseline = 'top';
  g.font = `800 34px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(F.kicker, 70, 50);
  g.font = `900 86px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.title, 70, 94);
  g.font = `700 40px ${FONT}`;
  let y = 212;
  for (const line of F.lines) y = para(g, line, 70, y, FRAME_W - 140, 54) + 16;
  // 차례 세 칸(센서 → 제어 장치 → 구동 장치)
  g.font = `900 46px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(F.flowTitle, 70, y + 4);
  y += 70;
  const n = F.flow.length;
  const gap = 70;
  const cw = (FRAME_W - 140 - gap * (n - 1)) / n;
  F.flow.forEach((f, k) => {
    const x = 70 + k * (cw + gap);
    g.fillStyle = hex(ROBOT_LOBBY_COLOR);
    roundRect(g, x, y, cw, 110, 20);
    g.fill();
    g.textAlign = 'center';
    g.fillStyle = '#2a1404';
    fitFont(g, f.name, 900, 48, cw - 20, 28);
    g.fillText(f.name, x + cw / 2, y + 12);
    g.font = `800 34px ${FONT}`;
    g.fillText(f.what, x + cw / 2, y + 66);
    g.textAlign = 'left';
    if (k < n - 1) {
      const ax = x + cw + gap / 2;
      g.fillStyle = ink;
      g.beginPath();
      g.moveTo(ax + 22, y + 55);
      g.lineTo(ax - 14, y + 30);
      g.lineTo(ax - 14, y + 80);
      g.closePath();
      g.fill();
    }
  });
  y += 146;
  // 보조 글 둘
  const kw = (FRAME_W - 140 - 30) / 2;
  F.notes.forEach((nt, i) => {
    const x = 70 + i * (kw + 30);
    g.fillStyle = bright ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
    roundRect(g, x, y, kw, 222, 22);
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = hex(i ? hallColor('elem') : hallColor('bot'));
    roundRect(g, x, y, kw, 222, 22);
    g.stroke();
    g.fillStyle = ink;
    fitFont(g, nt.title, 900, 42, kw - 56, 26);
    g.fillText(nt.title, x + 28, y + 20);
    g.font = `700 33px ${FONT}`;
    g.fillStyle = sub;
    para(g, nt.text, x + 28, y + 80, kw - 56, 42, 3);
  });
  y += 250;
  g.font = `700 38px ${FONT}`;
  g.fillStyle = ink;
  para(g, F.halls, 70, y, FRAME_W - 140, 50, 2);
  return tex(c);
}

/** 연표 머리 띠(북쪽 벽 높이) 3200 × 560 */
const HEAD_W = 3200;
const HEAD_H = 560;
function headTexture(bright: boolean): THREE.CanvasTexture {
  const T = TEXT.timeline;
  const [c, g] = canvas(HEAD_W, HEAD_H);
  const ink = bright ? '#121316' : '#ffffff';
  boardFrame(g, HEAD_W, HEAD_H, bright);
  g.textBaseline = 'top';
  g.font = `800 44px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(`연표 · ${EVENTS.length}가지 사건`, 90, 60);
  g.font = `900 140px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(T.wall, 90, 120);
  const tw = g.measureText(T.wall).width;
  const x0 = 90 + tw + 100;
  g.fillStyle = hex(ROBOT_LOBBY_COLOR);
  g.fillRect(x0 - 50, 70, 12, 410);
  g.font = `900 70px ${FONT}`;
  g.fillStyle = ink;
  fitFont(g, T.motto, 900, 70, HEAD_W - x0 - 640, 44);
  g.fillText(T.motto, x0, 66);
  g.font = `700 44px ${FONT}`;
  g.fillStyle = bright ? '#2a2c31' : '#e8e6e0';
  const y = para(g, T.sub, x0, 176, HEAD_W - x0 - 640, 58, 3);
  g.font = `700 38px ${FONT}`;
  para(g, T.note, x0, y + 12, HEAD_W - x0 - 640, 50, 2);
  // 오른쪽: 보기(우리나라 · 관 색)
  const lx = HEAD_W - 580;
  const item = (yy: number, color: number, label: string): void => {
    g.fillStyle = hex(color);
    roundRect(g, lx, yy, 70, 48, 12);
    g.fill();
    g.fillStyle = ink;
    fitFont(g, label, 800, 38, 440, 22);
    g.fillText(label, lx + 92, yy + 4);
  };
  item(64, ROBOT_KOREA, T.legendKorea);
  ROBOT_HALLS.forEach((h, k) => item(150 + k * 86, h.color, h.name));
  return tex(c);
}

/** 바닥 띠 「기계에서 로봇까지」 3000 × 460 */
const PATH_W = 3000;
const PATH_H = 460;
function pathTexture(bright: boolean): THREE.CanvasTexture {
  const P = TEXT.path;
  const [c, g] = canvas(PATH_W, PATH_H);
  g.fillStyle = bright ? 'rgba(253,251,247,0.96)' : 'rgba(22,23,26,0.94)';
  roundRect(g, 0, 0, PATH_W, PATH_H, 40);
  g.fill();
  g.textBaseline = 'top';
  g.font = `900 50px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(P.title, 60, 28);
  const n = P.cells.length;
  const gap = 80;
  const cw = (PATH_W - 120 - gap * (n - 1)) / n;
  P.cells.forEach((cl, k) => {
    const x = 60 + k * (cw + gap);
    const y = 106;
    const col = hallColor(cl.hall);
    g.fillStyle = bright ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.06)';
    roundRect(g, x, y, cw, 320, 26);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = hex(col);
    roundRect(g, x, y, cw, 320, 26);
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
    g.fillStyle = bright ? '#121316' : '#ffffff';
    fitFont(g, cl.name, 900, 44, cw - 130, 26);
    g.fillText(cl.name, x + 110, y + 34);
    g.font = `700 33px ${FONT}`;
    g.fillStyle = bright ? '#2a2c31' : '#e8e6e0';
    para(g, cl.line, x + 30, y + 116, cw - 60, 43, 3);
    g.fillStyle = bright ? new THREE.Color(col).multiplyScalar(0.7).getStyle() : hex(col);
    fitFont(g, `→ ${ROBOT_HALLS.find((h) => h.id === cl.hall)?.name ?? ''}`, 800, 31, cw - 60, 20);
    g.fillText(`→ ${ROBOT_HALLS.find((h) => h.id === cl.hall)?.name ?? ''}`, x + 30, y + 266);
    if (k < n - 1) {
      const ax = x + cw + gap / 2;
      g.fillStyle = bright ? '#121316' : '#ffffff';
      g.beginPath();
      g.moveTo(ax + 24, y + 160);
      g.lineTo(ax - 16, y + 134);
      g.lineTo(ax - 16, y + 186);
      g.closePath();
      g.fill();
    }
  });
  return tex(c);
}

/** 그때 → 지금 벽(2700 × 1250): 세 칸, 칸마다 그때·지금 글과 같은 구실의 짝 셋(같은 색) */
const CMP_W = 2700;
const CMP_H = 1350;
function compareTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(CMP_W, CMP_H);
  const ink = bright ? '#121316' : '#f6f4ef';
  boardFrame(g, CMP_W, CMP_H, bright);
  g.textBaseline = 'top';
  g.fillStyle = hex(ROBOT_LOBBY_COLOR);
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
    g.font = `900 44px ${FONT}`;
    g.fillStyle = ink;
    let yy = top + 26;
    for (const l of wrapText(g, `${i + 1}  ${cell.title}`, cw - 56).slice(0, 2)) {
      g.fillText(l, x + 30, yy);
      yy += 54;
    }
    yy = Math.max(yy + 8, top + 140);
    const say = (label: string, text: string): void => {
      g.font = `900 40px ${FONT}`;
      g.fillStyle = accent(bright);
      g.fillText(label, x + 30, yy);
      yy += 50;
      g.font = `700 42px ${FONT}`;
      g.fillStyle = ink;
      yy = para(g, text, x + 30, yy, cw - 60, 52, 3) + 12;
    };
    say('그때', cell.then);
    say('지금', cell.now);
    // 짝 셋: [그때 칸] ── 구실 ── [지금 칸] (같은 색)
    const rowH = 148;
    const by = CMP_H - 46 - 24 - rowH * cell.roles.length;
    const chipW = (cw - 60 - 60) / 2;
    cell.roles.forEach((r, k) => {
      const y2 = by + k * rowH;
      const col = hex(ROLE_COLORS[k % ROLE_COLORS.length]!);
      g.font = `800 34px ${FONT}`;
      g.fillStyle = `#${new THREE.Color(ROLE_COLORS[k % ROLE_COLORS.length]!).multiplyScalar(bright ? 0.6 : 1).getHexString()}`;
      g.fillText(r.role, x + 30, y2);
      for (const [j, txt] of [r.then, r.now].entries()) {
        const cx = x + 30 + j * (chipW + 60);
        g.fillStyle = col;
        roundRect(g, cx, y2 + 42, chipW, 96, 14);
        g.fill();
        // 짧은 말은 한 줄, 긴 말은 두 줄(글씨가 작아지지 않게)
        g.fillStyle = '#ffffff';
        g.font = `800 36px ${FONT}`;
        const lines = wrapText(g, txt, chipW - 20).slice(0, 2);
        lines.forEach((l, q) => g.fillText(l, cx + 12, y2 + 42 + (96 - lines.length * 42) / 2 + 2 + q * 42));
      }
      g.fillStyle = col;
      g.fillRect(x + 30 + chipW + 8, y2 + 87, 44, 6);
    });
  });
  return tex(c);
}

/** 사람 판(2400 × 1500): 머리 + 「이어서, 함께 만들었어요」 + 두 줄 칸(이름·때·한 일) — 초상 없음 */
const PPL_W = 2400;
const PPL_H = 1500;
function peopleTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(PPL_W, PPL_H);
  const ink = bright ? '#121316' : '#f6f4ef';
  boardFrame(g, PPL_W, PPL_H, bright);
  g.textBaseline = 'top';
  g.font = `800 34px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(BOARDS.people.kicker, 60, 42);
  g.font = `900 70px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(BOARDS.people.title, 60, 84);
  g.fillStyle = bright ? 'rgba(138,63,6,0.1)' : 'rgba(255,184,103,0.12)';
  roundRect(g, 60, 178, PPL_W - 120, 140, 20);
  g.fill();
  g.font = `900 38px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(CHAIN.title, 90, 192);
  g.font = `700 31px ${FONT}`;
  para(g, CHAIN.text, 90, 244, PPL_W - 180, 40, 2);
  const cols = 2;
  const rows = Math.ceil(PEOPLE.length / cols);
  const colW = (PPL_W - 120 - 60 * (cols - 1)) / cols;
  PEOPLE.forEach((v, i) => {
    const col = Math.floor(i / rows);
    const row = i % rows;
    const x = 60 + col * (colW + 60);
    const y = 356 + row * 186;
    g.fillStyle = hex(hallColor(v.hall));
    g.fillRect(x, y + 6, 10, 150);
    fitFont(g, v.name, 900, 44, colW - 320, 26);
    g.fillStyle = ink;
    g.fillText(v.name, x + 28, y);
    g.font = `800 34px ${FONT}`;
    g.fillStyle = accent(bright);
    g.textAlign = 'right';
    g.fillText(v.year, x + colW, y + 6);
    g.textAlign = 'left';
    g.font = `700 36px ${FONT}`;
    g.fillStyle = ink;
    para(g, v.did, x + 28, y + 60, colW - 40, 46, 2);
  });
  return tex(c);
}

/** 더 보기 판(2000 × 1100): 본편 라우트 여덟 곳 */
const MORE_W = 2000;
const MORE_H = 1100;
function moreTexture(bright: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(MORE_W, MORE_H);
  const ink = bright ? '#121316' : '#f6f4ef';
  boardFrame(g, MORE_W, MORE_H, bright);
  g.textBaseline = 'top';
  g.font = `800 34px ${FONT}`;
  g.fillStyle = accent(bright);
  g.fillText(MORE.kicker, 60, 44);
  g.font = `900 72px ${FONT}`;
  g.fillStyle = ink;
  g.fillText(MORE.title, 60, 86);
  g.font = `700 31px ${FONT}`;
  g.fillStyle = bright ? '#2a2c31' : '#e8e6e0';
  para(g, MORE.head, 60, 182, MORE_W - 120, 40, 2);
  const cols = 2;
  const rows = Math.ceil(MORE.links.length / cols);
  const colW = (MORE_W - 120 - 50) / cols;
  MORE.links.forEach((l, i) => {
    const col = Math.floor(i / rows);
    const row = i % rows;
    const x = 60 + col * (colW + 50);
    const y = 290 + row * 196;
    g.fillStyle = bright ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
    roundRect(g, x, y, colW, 172, 18);
    g.fill();
    g.fillStyle = hex(hallColor(l.hall));
    g.fillRect(x, y + 18, 10, 136);
    g.fillStyle = ink;
    fitFont(g, l.name, 900, 40, colW - 60, 24);
    g.fillText(l.name, x + 30, y + 22);
    g.font = `700 31px ${FONT}`;
    g.fillStyle = bright ? '#2a2c31' : '#e8e6e0';
    para(g, l.what, x + 30, y + 80, colW - 60, 40, 2);
  });
  return tex(c);
}

// ───────── 로봇 팔 꼴: 마디마다 한 메시(정점 색) ─────────

interface Part {
  geo: THREE.BufferGeometry;
  color: number;
}
/** 조각들(위치를 이미 옮긴 지오메트리 + 색)을 정점 색 한 지오메트리로 */
function colorMerge(parts: Part[]): THREE.BufferGeometry {
  const list = parts.map(({ geo, color }) => {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g = g.attributes.normal ? g : (g.computeVertexNormals(), g);
    const col = new THREE.Color(color);
    const n = g.attributes.position!.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) arr.set([col.r, col.g, col.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  });
  const out = mergeGeometries(list, false)!;
  list.forEach((g) => g.dispose());
  return out;
}
const tr = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry => {
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z);
  return g;
};
/** x 축 원기둥(관절 축) */
const cylXg = (r: number, len: number, x: number, y: number, z: number, seg = 28): THREE.BufferGeometry => tr(new THREE.CylinderGeometry(r, r, len, seg), x, y, z, 0, 0, Math.PI / 2);
/** z 축(마디 길이 방향) 상자 */
const boxZ = (w: number, h: number, len: number, x: number, y: number, z: number): THREE.BufferGeometry => tr(new THREE.BoxGeometry(w, h, len), x, y, z);

/** 팔 색 */
const ARM = 0xe0702a;
const ARM_D = 0x34373d;
const ARM_S = 0xb9bfc7;
const ARM_Y = 0xf2c230;

function turretGeo(): THREE.BufferGeometry {
  return colorMerge([
    // 돌림판(받침 위) + 허리 통
    { geo: tr(new THREE.CylinderGeometry(0.72, 0.72, 0.12, 48), 0, 0.06, 0), color: ARM_D },
    { geo: tr(new THREE.CylinderGeometry(0.6, 0.66, 0.55, 40), 0, 0.395, 0), color: ARM },
    // 어깨 집(옆판 둘 — 윗팔 통은 이 사이, x = −0.28 둘레)
    { geo: boxZ(0.08, 0.78, 0.7, -0.58, SH_Y - TURRET_Y - 0.12, SH_D - 0.05), color: ARM },
    { geo: boxZ(0.08, 0.78, 0.7, 0.02, SH_Y - TURRET_Y - 0.12, SH_D - 0.05), color: ARM },
    // 어깨 모터(뒤쪽 짙은 통) — 끝면은 옆판 밖으로 나오게
    { geo: cylXg(0.2, 0.34, 0.25, SH_Y - TURRET_Y, SH_D - 0.05), color: ARM_D },
    // 축(옆판 양쪽 밖으로 6 cm 씩 — 끝면이 판 면과 겹치지 않음)
    { geo: cylXg(0.11, 0.96, -0.24, SH_Y - TURRET_Y, SH_D), color: ARM_S },
    // 뒤 균형추
    { geo: boxZ(0.44, 0.34, 0.36, -0.28, SH_Y - TURRET_Y - 0.25, -0.42), color: ARM_D },
    // 노란 띠(허리 통 아래)
    { geo: tr(new THREE.CylinderGeometry(0.665, 0.665, 0.05, 40), 0, 0.15, 0), color: ARM_Y }
  ]);
}
function upperGeo(): THREE.BufferGeometry {
  return colorMerge([
    { geo: cylXg(0.34, 0.44, -0.28, 0, 0), color: ARM_D },
    { geo: boxZ(0.34, 0.44, L1 - 0.5, -0.28, 0, L1 / 2), color: ARM },
    { geo: boxZ(0.36, 0.06, L1 - 0.8, -0.28, 0.25, L1 / 2), color: ARM_Y },
    { geo: cylXg(0.27, 0.36, -0.28, 0, L1), color: ARM_D },
    { geo: cylXg(0.08, 0.72, -0.2, 0, L1), color: ARM_S }
  ]);
}
function foreGeo(): THREE.BufferGeometry {
  return colorMerge([
    { geo: cylXg(0.24, 0.16, 0, 0, 0), color: ARM },
    { geo: boxZ(0.22, 0.3, L2 - 0.45, 0, 0, L2 / 2 - 0.05), color: ARM },
    { geo: tr(new THREE.CylinderGeometry(0.1, 0.11, 0.36, 24), 0, 0.2, 0.3, Math.PI / 2, 0, 0), color: ARM_D },
    // 손목 갈래(판 둘)
    { geo: boxZ(0.06, 0.28, 0.4, -0.13, 0, L2 - 0.08), color: ARM },
    { geo: boxZ(0.06, 0.28, 0.4, 0.13, 0, L2 - 0.08), color: ARM }
  ]);
}
function wristGeo(): THREE.BufferGeometry {
  return colorMerge([
    { geo: cylXg(0.12, 0.2, 0, 0, 0), color: ARM_D },
    { geo: cylXg(0.05, 0.4, 0, 0, 0), color: ARM_S },
    { geo: tr(new THREE.CylinderGeometry(0.1, 0.11, 0.18, 24), 0, 0, 0.16, Math.PI / 2, 0, 0), color: ARM_S },
    { geo: tr(new THREE.CylinderGeometry(0.06, 0.08, 0.36, 20), 0, 0, 0.43, Math.PI / 2, 0, 0), color: ARM },
    { geo: tr(new THREE.ConeGeometry(0.06, 0.14, 20), 0, 0, L3 - 0.07, Math.PI / 2, 0, 0), color: ARM_D }
  ]);
}

// ───────── 체험: 세 탭 창(연표 고르면 팔이 가리킴) ─────────

class TabsExperience implements Experience {
  private group = new THREE.Group();
  private path: FlowDots | null = null;
  private pulse: THREE.Mesh | null = null;
  private x: ExperienceCtx | null = null;
  private ui: LobbyTabsUI | null = null;
  private idx = 0;
  private tab: number;

  constructor(
    private lobby: RobotLobby,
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
        halls: ROBOT_HALLS.map((h) => ({ id: h.id, name: h.name, short: h.short, color: h.color })),
        stationName: stationName,
        text: TABS_TEXT,
        color: ROBOT_LOBBY_COLOR
      },
      {
        tab: (t) => this.setTab(t),
        event: (i) => this.select(i),
        inventor: (i) => this.lightHall(PEOPLE[i]?.hall ?? null, true)
      }
    );
    x.panel.text(TEXT.timeline.pointing, 'mk-exp-small');
    x.kit.root.add(this.group);
    x.setOrbitLimits(2, 18);
    this.ui.showTab(this.tab);
    if (this.tab === 0) this.select(this.idx, true);
    else this.overview(1.0);
  }

  private overview(dur: number): void {
    this.clearPath();
    const narrow = (this.x?.layer.clientWidth ?? 1000) < 760;
    if (this.startTab === 1 && this.tab === 1) {
      this.x?.focus({ pos: [W / 2 - (narrow ? 9.5 : 7.4), 3.1, PPL_Z], target: [W / 2, 3.05, PPL_Z] }, dur);
      return;
    }
    this.x?.focus({ pos: [0, narrow ? 6.6 : 6.2, CZ + (narrow ? 17 : 14)], target: [CX, 2.0, CZ] }, dur);
  }

  private setTab(t: number): void {
    if (!this.ui || t === this.tab) return;
    this.tab = t;
    sfx('blip', 0.5);
    this.ui.showTab(t);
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
    this.lobby.point(i);
    // 사건 자리와 팔이 함께 보이게: 그 방위에서 35° 비켜 선반 바깥에서 본다
    const narrow = x.layer.clientWidth < 760;
    const a = slotAngle(i);
    const ca = a + 0.62;
    const r = narrow ? 11.5 : 10.2;
    const px = Math.max(-W / 2 + 1.2, Math.min(W / 2 - 1.2, CX + Math.sin(ca) * r));
    const pz = Math.max(WALL_N + 1.2, Math.min(D / 2 - 1.2, CZ + Math.cos(ca) * r));
    const [tx, tz] = dirOf(a);
    x.focus({ pos: [px, narrow ? 4.6 : 3.9, pz], target: [CX + tx * 3.0, 1.75, CZ + tz * 3.0] }, first ? 1.1 : 0.9);
    const [ox, oz] = dirOf(a);
    this.lightHall(EVENTS[i]!.hall, false, new THREE.Vector3(CX + ox * CARD_R, 0.08, CZ + oz * CARD_R));
  }

  /** 관 문까지 빛 점 길(from 이 없으면 로봇 팔 안내 판 앞). look: 카메라를 그 문 쪽으로 */
  private lightHall(id: string | null, look: boolean, from?: THREE.Vector3): void {
    this.clearPath();
    const f = id ? this.lobby.fronts.get(id) : undefined;
    const x = this.x;
    if (!f || !x) return;
    const start = from ?? new THREE.Vector3(0, 0.08, PLAQUE_Z + 1.2);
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
    if (this.pulse) (this.pulse.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.4 * Math.sin(t * 5);
  }

  exit(): void {
    this.clearPath();
    this.lobby.releaseSoon();
    this.group.removeFromParent();
    this.group = new THREE.Group();
    this.ui = null;
    this.x = null;
  }
}

/** 사진 출처 표의 「어느 전시대」: 관 전시대 이름 또는 로비 연표 카드 */
function stationName(id: string): string {
  for (const list of Object.values(ROBOT_STATIONS)) {
    const s = list.find((x) => x.id === id);
    if (s) return s.title;
  }
  const m = /(\d+)$/.exec(id);
  const e = m ? EVENTS.find((x) => x.no === Number(m[1])) : undefined;
  return e && /^(lobby|T|card)/.test(id) ? `로비 연표 ${e.no} · ${e.tag}` : id;
}

// ───────── 체험: 견줌 벽(같은 구실 잇기) ─────────

class CompareExperience implements Experience {
  enter(x: ExperienceCtx): void {
    x.panel.title(COMPARE.title, TEXT.museum);
    x.panel.text(COMPARE.head);
    const mode = document.createElement('div');
    mode.className = 'tm-filter';
    const list = document.createElement('ol');
    list.className = 'tt-cmp';
    const hint = document.createElement('p');
    hint.className = 'mk-exp-small';
    hint.textContent = COMPARE.guessHint;
    let guess = false;
    const render = (): void => {
      list.innerHTML = '';
      hint.hidden = !guess;
      mode.querySelectorAll('button').forEach((b, k) => b.classList.toggle('is-on', (k === 1) === guess));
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
        // 짝 판: 왼쪽 그때, 오른쪽 지금
        const grid = document.createElement('div');
        grid.className = 'rb-pairs';
        grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:8px 0';
        const order = guess ? [2, 0, 1] : [0, 1, 2];
        const done = new Set<number>();
        let pick: number | null = null;
        const chip = (txt: string, role: number, side: 0 | 1, label: string): HTMLButtonElement => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.dataset.role = String(role);
          btn.dataset.side = String(side);
          btn.style.cssText = 'min-width:0;padding:7px 8px;border-radius:10px;border:2px solid transparent;font:inherit;font-size:0.9em;text-align:left;white-space:normal;overflow-wrap:anywhere;cursor:pointer';
          const paint = (on: boolean, sel = false): void => {
            const col = css(ROLE_COLORS[role]!);
            btn.style.background = on ? col : 'rgba(127,127,127,0.18)';
            btn.style.color = on ? '#fff' : 'inherit';
            btn.style.borderColor = sel ? col : 'transparent';
          };
          btn.innerHTML = '<small style="display:block;opacity:.85;font-size:.8em"></small><span></span>';
          btn.querySelector('small')!.textContent = guess && !done.has(role) ? (side ? '지금' : '그때') : label;
          btn.querySelector('span')!.textContent = txt;
          paint(!guess);
          if (guess)
            btn.addEventListener('click', () => {
              if (done.has(role)) return;
              if (side === 0) {
                pick = role;
                grid.querySelectorAll<HTMLButtonElement>('button[data-side="0"]').forEach((o) => {
                  const r = Number(o.dataset.role);
                  if (!done.has(r)) o.style.borderColor = r === role ? css(ROLE_COLORS[r]!) : 'transparent';
                });
                sfx('blip', 0.4);
                return;
              }
              if (pick === null) return;
              if (pick === role) {
                done.add(role);
                grid.querySelectorAll<HTMLButtonElement>(`button[data-role="${role}"]`).forEach((o) => {
                  o.style.background = css(ROLE_COLORS[role]!);
                  o.style.color = '#fff';
                  o.style.borderColor = 'transparent';
                  o.querySelector('small')!.textContent = c.roles[role]!.role;
                });
                x.kit.toast(done.size === c.roles.length ? COMPARE.done : COMPARE.right, 'ok', 2200);
                sfx('blip', 0.7);
              } else x.kit.toast(COMPARE.wrong, 'info', 2200);
              pick = null;
            });
          return btn;
        };
        for (let k = 0; k < c.roles.length; k++) {
          const r = c.roles[k]!;
          const o = order[k]!;
          grid.append(chip(r.then, k, 0, r.role), chip(c.roles[o]!.now, o, 1, c.roles[o]!.role));
        }
        li.appendChild(grid);
        const st = ROBOT_STATIONS[c.hall].find((s) => s.id === c.station)?.title;
        const hp = document.createElement('p');
        const hs = document.createElement('strong');
        hs.textContent = `${TABS_TEXT.hallLabel}: `;
        hp.append(hs, `${ROBOT_HALLS.find((q) => q.id === c.hall)?.name ?? ''}${st ? ` · ${st}` : ''}`);
        li.appendChild(hp);
        list.appendChild(li);
      }
    };
    [COMPARE.easy, COMPARE.guess].forEach((label, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', () => {
        sfx('blip', 0.5);
        guess = k === 1;
        render();
      });
      mode.appendChild(b);
    });
    x.panel.body.append(mode, hint, list);
    render();
    x.panel.text(COMPARE.side, 'mk-exp-small');
    const narrow = x.layer.clientWidth < 760;
    x.focus({ pos: [-W / 2 + (narrow ? 9.5 : 7.4), 2.9, CMP_Z], target: [-W / 2, 2.85, CMP_Z] }, 1.0);
    x.setOrbitLimits(3, 12);
  }
  update(): void {}
  exit(): void {}
}

// ───────── 체험: 더 보기(본편 라우트) ─────────

class MoreExperience implements Experience {
  enter(x: ExperienceCtx): void {
    x.panel.title(MORE.title, TEXT.museum);
    x.panel.text(MORE.head);
    const list = document.createElement('div');
    list.className = 'mk-exp-halls rb-more';
    for (const l of MORE.links) {
      const a = document.createElement('button');
      a.type = 'button';
      a.dataset.route = l.route;
      a.style.setProperty('--mk-hc', css(hallColor(l.hall)));
      a.innerHTML = `<strong></strong><small></small>`;
      a.querySelector('strong')!.textContent = l.name;
      a.querySelector('small')!.textContent = `${l.what} · ${ROBOT_HALLS.find((h) => h.id === l.hall)?.short ?? ''}`;
      a.addEventListener('click', () => {
        sfx('blip', 0.6);
        location.hash = l.route;
      });
      list.appendChild(a);
    }
    x.panel.body.appendChild(list);
    const narrow = x.layer.clientWidth < 760;
    x.focus({ pos: [MORE_X, 2.3, WALL_N + (narrow ? 8.6 : 6.6)], target: [MORE_X, 2.3, WALL_N] }, 1.0);
    x.setOrbitLimits(3, 12);
  }
  update(): void {}
  exit(): void {}
}

// ───────── 체험: 안내 로봇 ─────────

class GuideExperience implements Experience {
  constructor(
    private lobby: RobotLobby,
    private robot: THREE.Object3D
  ) {}
  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.robot.name, TEXT.museum);
    x.panel.text([TEXT.robot.hello, TEXT.robot.timeline, TEXT.robot.compare, TEXT.robot.doors]);
    x.panel.text([TEXT.doors.first, TEXT.robot.pick], 'mk-exp-small');
    const list = document.createElement('div');
    list.className = 'mk-exp-halls';
    ROBOT_HALLS.forEach((h, i) => {
      const open = isRobotHallOpen(h.id);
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

/** 견줌 벽 가운데 z(서쪽 벽) · 사람 판 가운데 z(동쪽 벽) · 더 보기 판 x(북쪽 벽) · 로봇 팔 안내 판 z */
const CMP_Z = 11.1;
const PPL_Z = 11.1;
const MORE_X = 0;
const PLAQUE_Z = CZ + SH_OUT + 2.7;

// ───────── 팔 움직임(차례: 손목 들기 → 허리 → 어깨·팔꿈치 → 손목) ─────────

type Joint = 'yaw' | 'q1' | 'q2' | 'q3';
interface Stage {
  joints: Joint[];
  dur: number;
}

// ───────── 로비 ─────────

export class RobotLobby implements Hall {
  readonly id = 'lobby' as const;
  readonly name = TEXT.name;
  readonly color = ROBOT_LOBBY_COLOR;
  doors: Door[] = [];
  /** 관 id → 문 앞(열린 문·닫힌 문 모두)과 방 안쪽 방향 */
  readonly fronts = new Map<string, { x: number; z: number; ix: number; iz: number }>();
  /** 사진 표(있으면) */
  readonly photos: PhotoInfo[] = robotPhotos();
  private minis: Mini[] = [];
  private kit: HallKit | null = null;
  private guide: { dots: FlowDots; until: number } | null = null;
  private updaters: ((dt: number, t: number) => void)[] = [];
  private pending: number | null = null;
  private t = 0;
  // 팔
  private yawG = new THREE.Group();
  private shG = new THREE.Group();
  private elG = new THREE.Group();
  private wrG = new THREE.Group();
  private tipGlow: THREE.Sprite | null = null;
  private beam: THREE.Mesh | null = null;
  private halo: THREE.Mesh | null = null;
  private pose: Pose = idlePose(0);
  private from: Pose = idlePose(0);
  private goal: Pose = idlePose(0);
  private stages: Stage[] = [];
  private stageAt = 0;
  private target: number | null = null;
  private idle = true;
  private releaseAt = -1;
  /** 검증용: 움직인 기록(때·자세) — 마지막 선택부터 */
  private log: { t: number; stage: number; pose: Pose }[] = [];
  /** 검증용: 지금까지 팔 점(팔꿈치·손목·손끝)이 간 가장 먼 반지름 */
  private maxR = 0;

  /** 선반 말풍선이 고른 카드(탭 창이 열릴 때 한 번 읽는다) */
  takePending(): number | null {
    const p = this.pending;
    this.pending = null;
    return p;
  }

  /** 사건 i 를 가리키게 한다(차례대로 움직인다) */
  point(i: number): void {
    this.releaseAt = -1;
    if (this.target === i && !this.idle) return;
    this.target = i;
    this.idle = false;
    const g = poseFor(i);
    const cur = this.pose;
    g.yaw = cur.yaw + Math.atan2(Math.sin(g.yaw - cur.yaw), Math.cos(g.yaw - cur.yaw));
    this.startMove(g);
  }

  /** 창을 닫은 뒤 잠시 있다가 훑기로 돌아간다 */
  releaseSoon(): void {
    this.releaseAt = this.t + 14;
  }

  private startMove(g: Pose): void {
    const cur = this.pose;
    this.from = { ...cur };
    this.goal = g;
    const dy = Math.abs(g.yaw - cur.yaw);
    const dse = Math.max(Math.abs(g.q1 - cur.q1), Math.abs(g.q2 - cur.q2));
    this.stages = [
      { joints: ['q3'], dur: 0.45 },
      { joints: ['yaw'], dur: Math.max(0.5, dy / 1.0) },
      { joints: ['q1', 'q2'], dur: Math.max(0.55, dse / 0.7) },
      { joints: ['q3'], dur: 0.55 }
    ];
    // 첫 단계: 손목을 들어 끝을 위로(돌 때 끝이 선반 쪽으로 내려가지 않게)
    this.liftQ3 = cur.q3 + 0.5;
    this.stageAt = this.t;
    this.log = [{ t: this.t, stage: 0, pose: { ...cur } }];
  }
  private liftQ3 = 0;

  private goIdle(): void {
    this.target = null;
    this.idle = true;
    const g = idlePose(this.pose.yaw);
    this.startMove(g);
  }

  /** 팔 자세를 그룹에 넣는다 */
  private applyPose(p: Pose): void {
    this.yawG.rotation.y = p.yaw;
    this.shG.rotation.x = -p.q1;
    this.elG.rotation.x = -p.q2;
    this.wrG.rotation.x = -p.q3;
    const a = armPoints(p);
    for (const v of [a.elbow, a.wrist, a.tip]) this.maxR = Math.max(this.maxR, Math.hypot(v.x - CX, v.z - CZ));
  }

  private stepArm(dt: number): void {
    const st = this.stages;
    if (st.length) {
      let k = 0;
      let t0 = this.stageAt;
      while (k < st.length && this.t >= t0 + st[k]!.dur) {
        t0 += st[k]!.dur;
        k++;
      }
      const p: Pose = { ...this.from };
      // 끝난 단계는 목표값, 진행 중 단계는 보간(첫 단계의 손목은 들기 값)
      const setJ = (j: Joint, stageNo: number, s: number): void => {
        const from = stageNo === 3 ? this.liftQ3 : this.from[j];
        const to = stageNo === 0 ? this.liftQ3 : this.goal[j];
        p[j] = from + (to - from) * s;
      };
      for (let n = 0; n < st.length; n++) {
        const s = n < k ? 1 : n === k ? Math.min(1, (this.t - t0) / st[n]!.dur) : 0;
        const e = s * s * (3 - 2 * s);
        for (const j of st[n]!.joints) if (n <= k) setJ(j, n, e);
      }
      // 아직 시작하지 않은 단계의 관절은 직전 값 유지(손목은 들기 값)
      if (k >= 1 && k < 3) p.q3 = this.liftQ3;
      this.pose = p;
      if (this.log.length < 400) this.log.push({ t: this.t, stage: Math.min(k, st.length), pose: { ...p } });
      if (k >= st.length) {
        this.stages = [];
        this.pose = { ...this.goal };
      }
    } else if (this.idle) {
      // 훑기: 허리만 천천히 돈다
      this.pose = { ...this.pose, yaw: this.pose.yaw - dt * 0.14 };
    }
    this.applyPose(this.pose);
    // 빛줄기·빛 고리: 가리키기가 끝났을 때만
    const settled = !this.stages.length && !this.idle && this.target !== null;
    if (this.beam && this.halo) {
      this.beam.visible = settled;
      this.halo.visible = settled;
      if (settled) {
        const i = this.target!;
        const a = armPoints(this.pose);
        const aim = this.aimPoint(i);
        const len = a.tip.distanceTo(aim);
        this.beam.position.copy(a.tip).add(aim).multiplyScalar(0.5);
        this.beam.scale.set(1, len, 1);
        this.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aim.clone().sub(a.tip).normalize());
        this.halo.position.set(aim.x, riserTop(i) + 0.012, aim.z);
        (this.halo.material as THREE.MeshBasicMaterial).color.set(eventColor(EVENTS[i]!));
        (this.beam.material as THREE.MeshBasicMaterial).color.set(eventColor(EVENTS[i]!));
      }
    }
    if (this.tipGlow) {
      const a = armPoints(this.pose);
      this.tipGlow.position.copy(a.tip);
      this.tipGlow.material.opacity = settled ? 0.85 + 0.15 * Math.sin(this.t * 5) : 0.45;
    }
  }

  /** 사건 i 의 겨누는 점(소품 위) */
  private aimPoint(i: number): THREE.Vector3 {
    const [sx, sz] = dirOf(slotAngle(i));
    return new THREE.Vector3(CX + sx * PROP_R, riserTop(i) + 0.28, CZ + sz * PROP_R);
  }

  /** 검증 훅(window.__robotArm — 개발 서버에서만): 지금 자세, 손끝, 고른 사건의 겨누는 점과 어긋남, 움직임 기록 */
  armReport(): unknown {
    const a = armPoints(this.pose);
    // 그룹에서 직접 잰 손끝(보이는 팔이 계산과 같은지)
    this.wrG.updateWorldMatrix(true, false);
    const seenTip = new THREE.Vector3(0, 0, L3).applyMatrix4(this.wrG.matrixWorld);
    const seenDir = new THREE.Vector3(0, 0, 1).transformDirection(this.wrG.matrixWorld);
    const i = this.target;
    let aimErr: number | null = null;
    let along: number | null = null;
    let nearest: number | null = null;
    if (i !== null) {
      const aim = this.aimPoint(i);
      const v = aim.clone().sub(seenTip);
      along = v.dot(seenDir);
      aimErr = v.clone().sub(seenDir.clone().multiplyScalar(along)).length();
    }
    // 손끝 빛줄기가 닿는 곳에서 가장 가까운 사건
    {
      const hit = seenTip.clone().add(seenDir.clone().multiplyScalar(AIM_GAP));
      let best = 1e9;
      EVENTS.forEach((_, k) => {
        const d = this.aimPoint(k).distanceTo(hit);
        if (d < best) {
          best = d;
          nearest = k;
        }
      });
    }
    return {
      target: i,
      idle: this.idle,
      settled: !this.stages.length,
      pose: this.pose,
      tip: a.tip.toArray(),
      seenTip: seenTip.toArray(),
      tipDiff: seenTip.distanceTo(a.tip),
      aimErr,
      along,
      nearest,
      maxR: this.maxR,
      fenceR: FENCE_R,
      reach: { L1, L2, L3, shoulderY: SH_Y, shoulderD: SH_D, maxHoriz: SH_D + L1 + L2 + L3 },
      log: this.log.map((l) => [+l.t.toFixed(3), l.stage, +l.pose.yaw.toFixed(4), +l.pose.q1.toFixed(4), +l.pose.q2.toFixed(4), +l.pose.q3.toFixed(4)])
    };
  }

  build(kit: HallKit): void {
    this.kit = kit;
    const bright = kit.bright;
    const doors: DoorSpec[] = [];
    ROBOT_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      if (isRobotHallOpen(h.id)) doors.push({ to: h.id, label: h.short, kicker: `${i + 1}관`, color: h.color, wall: dw.wall, offset: dw.offset, width: DOOR_W, height: DOOR_H });
    });
    doors.push({ to: 'home', label: TEXT.exitLabel, kicker: TEXT.exitKicker, color: 0xf0dcb8, wall: 's', offset: 0, width: 2.4, height: 3.4, verb: TEXT.exitVerb });
    const room = kit.room({
      shape: 'rect',
      width: W,
      depth: D,
      height: H,
      color: ROBOT_LOBBY_COLOR,
      color2: 0xeef0f2,
      floorColor: 0x34373b,
      wallColor: 0x2a2c30,
      brightFloor: 0xd9dbdd,
      brightWall: 0xeef0f1,
      doors,
      reflect: 0.25,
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
    const brassM = P.get('iBrass', () => new THREE.MeshStandardMaterial({ color: 0xc9a04a, roughness: 0.32, metalness: 0.85 }));
    const ironM = P.get('sIron', () => new THREE.MeshStandardMaterial({ color: 0x3a3b3e, roughness: 0.45, metalness: 0.6 }));
    const steelM = P.get('lSteelPlate', () => new THREE.MeshStandardMaterial({ color: bright ? 0xc4c8cd : 0x5d6168, roughness: 0.42, metalness: 0.55 }));
    const darkM = P.get('rDark', () => new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.5, metalness: 0.3 }));
    const topM = P.get('lCounterTop', () => new THREE.MeshStandardMaterial({ color: bright ? 0x8a8f96 : 0x3d4046, roughness: 0.35, metalness: 0.4 }));
    const backM = P.get('tagBack', () => darkMetal({ color: 0x24262a, rough: 0.35 }));
    const yellowM = P.get('lYellowLine', () => new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.6, emissive: 0xf2c230, emissiveIntensity: bright ? 0.05 : 0.25 }));
    const addBox = (g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, shadow = true): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = shadow;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };

    // ── 벽 아래 쇠 징두리(바닥 ~ 0.8 m) — 출구 자리와 문 자리는 비운다 ──
    {
      const wh = 0.8;
      const t = 0.05;
      const seg = (x0: number, z0: number, x1: number, z1: number): void => {
        const len = Math.hypot(x1 - x0, z1 - z0);
        if (len < 0.05) return;
        const rot = Math.atan2(-(z1 - z0), x1 - x0);
        const g = new THREE.Group();
        addBox(g, steelM, len, wh, t, 0, wh / 2, 0, false);
        addBox(g, yellowM, len, 0.06, t + 0.03, 0, wh + 0.03, 0, false);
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
      seg(-W / 2, -D / 2 + e, W / 2, -D / 2 + e);
    }

    // ── 가운데: 받침(돌지 않음) + 로봇 팔(마디마다 한 메시) ──
    {
      // 둥근 받침 단(바닥) + 기둥 + 위 테
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 0.3, 56), darkM);
      plinth.position.set(CX, 0.15, CZ);
      plinth.receiveShadow = true;
      statics.add(plinth);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.75, TURRET_Y - 0.3, 48), steelM);
      col.position.set(CX, 0.3 + (TURRET_Y - 0.3) / 2, CZ);
      col.castShadow = col.receiveShadow = true;
      statics.add(col);
      // 위 테는 돌림판보다 3 cm 아래에서 끝난다(면 겹침 없음)
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.08, 48), ironM);
      cap.position.set(CX, TURRET_Y - 0.07, CZ);
      statics.add(cap);
      // 바닥의 노란 띠(받침 둘레)
      const band = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.62, 64), yellowM);
      band.rotation.x = -Math.PI / 2;
      band.position.set(CX, 0.012, CZ);
      statics.add(band);

      const armM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.25 });
      const mk = (geo: THREE.BufferGeometry): THREE.Mesh => {
        const m = new THREE.Mesh(geo, armM);
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData.noAO = true;
        return m;
      };
      this.yawG.position.set(CX, TURRET_Y, CZ);
      this.yawG.add(mk(turretGeo()));
      this.shG.position.set(0, SH_Y - TURRET_Y, SH_D);
      this.yawG.add(this.shG);
      this.shG.add(mk(upperGeo()));
      this.elG.position.set(0, 0, L1);
      this.shG.add(this.elG);
      this.elG.add(mk(foreGeo()));
      this.wrG.position.set(0, 0, L2);
      this.elG.add(this.wrG);
      this.wrG.add(mk(wristGeo()));
      kit.root.add(this.yawG);
      // 손끝 빛 · 빛줄기 · 빛 고리
      this.tipGlow = glowSprite(0xffd38a, 0.55, 0.6);
      kit.root.add(this.tipGlow);
      this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }));
      this.beam.visible = false;
      kit.root.add(this.beam);
      this.halo = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.4, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
      this.halo.rotation.x = -Math.PI / 2;
      this.halo.visible = false;
      kit.root.add(this.halo);
      this.pose = idlePose(slotAngle(0));
      this.applyPose(this.pose);
      this.maxR = 0;
      kit.collider.addCircle(CX, CZ, SH_OUT + 0.15);
    }

    // ── 둥근 선반 · 유리 울타리 · 소품 받침 · 꼬리표 · 소품 ──
    {
      const prof = (rin: number, rout: number, y0: number, y1: number): THREE.Vector2[] => [new THREE.Vector2(rin, y0), new THREE.Vector2(rout, y0), new THREE.Vector2(rout, y1), new THREE.Vector2(rin, y1), new THREE.Vector2(rin, y0)];
      const body = new THREE.Mesh(new THREE.LatheGeometry(prof(SH_IN, SH_OUT, 0, SH_TOP - 0.04), 96), steelM);
      body.position.set(CX, 0, CZ);
      body.receiveShadow = true;
      statics.add(body);
      const top = new THREE.Mesh(new THREE.LatheGeometry(prof(SH_IN - 0.03, SH_OUT + 0.03, SH_TOP - 0.04, SH_TOP), 96), topM);
      top.position.set(CX, 0, CZ);
      top.receiveShadow = true;
      statics.add(top);
      // 발치 노란 띠(선반 아래)
      const kick = new THREE.Mesh(new THREE.LatheGeometry(prof(SH_OUT + 0.005, SH_OUT + 0.02, 0, 0.12), 96), yellowM);
      kick.position.set(CX, 0, CZ);
      statics.add(kick);
      // 유리 울타리(낮은 둥근 유리 + 위 놋쇠 띠) — 팔이 도는 자리를 둘러싼다
      const glassM = new THREE.MeshStandardMaterial({ color: 0xdfeef6, roughness: 0.05, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide });
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(FENCE_R, FENCE_R, FENCE_H, 96, 1, true), glassM);
      glass.position.set(CX, SH_TOP + FENCE_H / 2, CZ);
      glass.renderOrder = 2;
      kit.root.add(glass);
      const rail = new THREE.Mesh(new THREE.TorusGeometry(FENCE_R, 0.025, 8, 128), brassM);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(CX, SH_TOP + FENCE_H, CZ);
      statics.add(rail);
      // 바닥 노란 걷는 선(선반 바깥 0.6 m)
      const walk = new THREE.Mesh(new THREE.RingGeometry(SH_OUT + 0.6, SH_OUT + 0.7, 128), yellowM);
      walk.rotation.x = -Math.PI / 2;
      walk.position.set(CX, 0.012, CZ);
      statics.add(walk);

      EVENTS.forEach((e, i) => {
        const a = slotAngle(i);
        const [sx, sz] = dirOf(a);
        // 소품 받침(낮은·높은 번갈아)
        const rh = RISER[i % 2]!;
        const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, rh, 28), darkM);
        riser.position.set(CX + sx * PROP_R, SH_TOP + rh / 2, CZ + sz * PROP_R);
        riser.castShadow = riser.receiveShadow = true;
        statics.add(riser);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.012, 6, 36), P.get(`rRim${eventColor(e)}`, () => new THREE.MeshStandardMaterial({ color: eventColor(e), roughness: 0.45, emissive: eventColor(e), emissiveIntensity: bright ? 0.3 : 0.9 })));
        rim.rotation.x = Math.PI / 2;
        rim.position.set(riser.position.x, SH_TOP + rh + 0.006, riser.position.z);
        statics.add(rim);
        // 소품(앞 = 바깥)
        const m = MINI[e.mini](hallColor(e.hall), P);
        m.object.rotation.y = a - Math.PI / 2;
        m.object.updateMatrixWorld(true);
        const bx = new THREE.Box3().setFromObject(m.object);
        const span = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z);
        const hgt = bx.max.y - bx.min.y;
        m.object.scale.multiplyScalar(Math.min(PROP_W / span, PROP_H / hgt));
        m.object.updateMatrixWorld(true);
        bx.setFromObject(m.object);
        m.object.position.set(riser.position.x - (bx.max.x + bx.min.x) / 2, SH_TOP + rh + 0.012 - bx.min.y, riser.position.z - (bx.max.z + bx.min.z) / 2);
        statics.add(m.object);
        this.minis.push(m);
        // 꼬리표(선반 바깥 면, 뒤로 기울여 걷는 눈을 봄)
        const holder = new THREE.Group();
        const tr0 = SH_OUT + 0.02 + Math.sin(TAG_TILT) * TAG_H * 0.5;
        holder.position.set(CX + sx * tr0, SH_TOP - 0.06 - Math.cos(TAG_TILT) * TAG_H * 0.5, CZ + sz * tr0);
        holder.rotation.set(-TAG_TILT, a, 0, 'YXZ');
        const tag = uvPlane(atlas.mat, atlas.uv(i), TAG_W, TAG_H);
        tag.position.z = 0.012;
        holder.add(tag);
        cards.add(holder);
        const tb = new THREE.Group();
        tb.position.copy(holder.position);
        tb.rotation.copy(holder.rotation);
        addBox(tb, backM, TAG_W + 0.04, TAG_H + 0.04, 0.016, 0, 0, 0, false);
        statics.add(tb);
        // 말풍선(선반 바깥 바닥)
        kit.addInteractable({
          id: `card:${e.no}`,
          kind: 'station',
          x: CX + sx * CARD_R,
          z: CZ + sz * CARD_R,
          reach: 0.85,
          anchor: new THREE.Vector3(CX + sx * (SH_OUT - 0.2), SH_TOP + 0.75, CZ + sz * (SH_OUT - 0.2)),
          label: TEXT.timeline.cardVerb(e.no),
          action: () => {
            this.pending = i;
            kit.open('timeline');
          }
        });
      });
      // 선반 비추는 빛(여섯 방향 + 팔 위 둘) — 등갓 없이 빛만
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.3;
        const [sx, sz] = dirOf(a);
        kit.spot({ target: [CX + sx * 5.2, 0.9, CZ + sz * 5.2], from: [CX + sx * 8.5, H - 0.2, CZ + sz * 8.5], intensity: bright ? 55 : 95, angle: 0.55, color: 0xfff2e0, cone: false, shadow: k === 1 });
      }
      kit.spot({ target: [CX, 2.4, CZ], from: [CX + 2.5, H - 0.15, CZ + 6], intensity: bright ? 110 : 170, angle: 0.55, color: 0xfff6ea, cone: false, shadow: true });
      kit.spot({ target: [CX, 3.2, CZ], from: [CX - 3, H - 0.15, CZ - 6], intensity: bright ? 70 : 110, angle: 0.55, color: 0xe6efff, cone: false });
    }

    // ── 로봇 팔 안내 판(선반 남쪽 앞, 낮게 기울인 판) — 연표 창을 여는 곳 ──
    {
      const g = new THREE.Group();
      const board = panelMesh({ title: TEXT.arm.title, kicker: TEXT.arm.kicker, body: TEXT.arm.body, color: ROBOT_LOBBY_COLOR, width: 2.4, ratio: 0.7 });
      // 거의 눕힌 낮은 판(윗변 0.7 m) — 입구에서 보아도 뒤의 꼬리표 1·20번과 팔을 가리지 않는다
      board.rotation.x = -1.2;
      board.position.set(0, 0.42, 0);
      g.add(board);
      for (const s of [-1, 1]) addBox(g, ironM, 0.06, 0.4, 0.06, s * 1.0, 0.2, -0.12);
      const nt = note3d('simple', bright, 0.1);
      nt.rotation.x = -1.2;
      nt.position.set(0, 0.05, 0.94);
      g.add(nt);
      kit.station({ id: 'timeline', title: TEXT.timeline.title, pos: [0, PLAQUE_Z], object: g, pedestal: 'none', size: 1, collide: 1.2, reach: 2.0, bubbleY: 1.8, spot: false, verb: TEXT.timeline.verb, experience: new TabsExperience(this, 0) });
    }

    // ── 북쪽 벽: 연표 머리 띠(높이) · 더 보기 판 ──
    {
      const hw = 13;
      const hh = (hw * HEAD_H) / HEAD_W;
      const head = new THREE.Mesh(new THREE.PlaneGeometry(hw, hh), boardMat(headTexture(bright), bright, 0.9));
      head.position.set(0, 4.25 + hh / 2, WALL_N + 0.08);
      head.userData.noAO = true;
      cards.add(head);
      addBox(statics, backM, hw + 0.12, hh + 0.12, 0.04, 0, head.position.y, WALL_N + 0.05, false);
      kit.spot({ target: [0, head.position.y, WALL_N + 0.2], from: [0, H - 0.2, WALL_N + 6], intensity: 70, angle: 0.55, color: 0xfff0dc, cone: false });
      // 더 보기 판
      const mw = 6.0;
      const mh = (mw * MORE_H) / MORE_W;
      const more = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), boardMat(moreTexture(bright), bright, 0.85));
      face.position.set(0, 2.52, WALL_N + 0.09 - (WALL_N + 2.4));
      face.userData.noAO = true;
      more.add(face);
      const fb = new THREE.Mesh(new THREE.BoxGeometry(mw + 0.1, mh + 0.1, 0.04), backM);
      fb.position.set(0, 2.52, face.position.z - 0.025);
      more.add(fb);
      kit.station({ id: 'more', title: MORE.title, pos: [MORE_X, WALL_N + 2.4], object: more, pedestal: 'none', size: 0.8, collide: 0, reach: 2.4, bubbleY: 1.5, spot: false, verb: MORE.verb, experience: new MoreExperience() });
      kit.spot({ target: [MORE_X, 2.2, WALL_N + 0.2], from: [MORE_X, H - 0.2, WALL_N + 4.5], intensity: 50, angle: 0.5, color: 0xfff0dc, cone: false });
    }

    // ── 문: 열린 관은 kit 문, 닫힌 관은 닫힌 문 + 「준비 중」. 문마다 바깥쪽에 소품 받침·요약 판·바닥 색 띠 ──
    const facade = new THREE.Group();
    const leafDoorM = new THREE.MeshStandardMaterial({ color: bright ? 0x8d949c : 0x4a4f56, roughness: 0.45, metalness: 0.4 });
    const pedM = bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, roughness: 0.5 }) : darkMetal({ color: 0x1f2125, rough: 0.3 });
    ROBOT_HALLS.forEach((h, i) => {
      const dw = doorWall(i);
      const open = isRobotHallOpen(h.id);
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
        mk(fw, DOOR_H + fw, -DOOR_W / 2 - fw / 2, (DOOR_H + fw) / 2, steelM);
        mk(fw, DOOR_H + fw, DOOR_W / 2 + fw / 2, (DOOR_H + fw) / 2, steelM);
        mk(DOOR_W + fw * 2, fw, 0, DOOR_H + fw / 2, steelM);
        for (const sx of [-1, 1]) {
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W / 2 - 0.004, DOOR_H, 0.08), leafDoorM);
          leaf.position.set((sx * DOOR_W) / 4, DOOR_H / 2, 0.06);
          g.add(leaf);
          for (const dy of [0.9, 2.6]) {
            const pnl = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W / 2 - 0.3, 1.2, 0.012), darkM);
            pnl.position.set((sx * DOOR_W) / 4, dy, 0.105);
            g.add(pnl);
          }
        }
        const bar = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.1, 0.09, 0.06), yellowM);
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
      // 바깥쪽(같은 벽 다른 문에서 먼 쪽): 문 가까이 소품 받침, 그 너머 요약 판, 바닥에 관 색 띠
      const o = dw.outer;
      const px = dw.x + ix * 1.35;
      const pz = dw.z + o * 2.05;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.8, 40), pedM);
      ped.position.set(px, 0.4, pz);
      ped.castShadow = ped.receiveShadow = true;
      statics.add(ped);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.012, 6, 56), emissive(h.color, bright ? 2.5 : 4));
      rim.rotation.x = Math.PI / 2;
      rim.position.set(px, 0.8, pz);
      facade.add(rim);
      const mm = (DOOR_MINI[h.id] ?? Mi.miniGearPair)(h.color, P);
      mm.object.rotation.y = dw.rotY - Math.PI / 2;
      mm.object.updateMatrixWorld(true);
      const bx = new THREE.Box3().setFromObject(mm.object);
      const span = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z, (bx.max.y - bx.min.y) * 0.75);
      mm.object.scale.multiplyScalar(0.9 / span);
      mm.object.updateMatrixWorld(true);
      bx.setFromObject(mm.object);
      mm.object.position.set(px - (bx.max.x + bx.min.x) / 2, 0.8 - bx.min.y + 0.002, pz - (bx.max.z + bx.min.z) / 2);
      // 움직이는 조각은 따로, 나머지는 재질별로 합친다(그리기 호출 줄이기)
      const moving = (mm as Mi.MovingMini).moving ?? [];
      mergeStatic(mm.object, moving);
      for (const mv of moving) mergeStatic(mv);
      kit.root.add(mm.object);
      this.minis.push(mm);
      kit.collider.addCircle(px, pz, 0.62);
      // 바닥 색 띠(문 앞 ~ 요약 판 앞)
      const stripM = P.get(`rStrip${h.color}`, () => new THREE.MeshBasicMaterial({ color: h.color, transparent: true, opacity: bright ? 0.6 : 0.35, depthWrite: false }));
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 5.6), stripM);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(dw.x + ix * 0.9, 0.011, dw.z + o * 2.2);
      strip.renderOrder = 1;
      facade.add(strip);
      // 요약 판(벽, 받침 너머)
      const info = robotHallInfo(h.id);
      kit.panel({
        title: `${i + 1}관 · ${h.name}`,
        kicker: open ? TEXT.doors.stationsLabel(info.stations) : `${TEXT.soonTag} · ${TEXT.doors.stationsLabel(info.stations)}`,
        body: [h.blurb, `${TEXT.doors.whatLabel}: ${info.what}`, `${TEXT.doors.starLabel}: ${info.star}`].join('\n'),
        color: h.color,
        width: 2.6,
        ratio: 0.64,
        pos: [dw.x + ix * 0.06, dw.z + o * 3.95],
        rotY: dw.rotY,
        y: 2.0
      });
      kit.spot({ target: [dw.x + ix * 0.3, 2.0, dw.z + o * 2.0], from: [dw.x + ix * 3.6, H - 0.3, dw.z + o * 2.0], intensity: 60, angle: 0.62, color: 0xfff0dc, cone: false });
    });
    mergeStatic(facade);
    kit.root.add(facade);

    // ── 서쪽 벽 남쪽: 그때 → 지금 ──
    {
      const cw = 7.6;
      const chh = (cw * CMP_H) / CMP_W;
      const wall = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(cw, chh), boardMat(compareTexture(bright), bright, 0.8));
      face.position.set(0, 0, 0.035);
      face.userData.noAO = true;
      wall.add(face);
      wall.add(new THREE.Mesh(new THREE.BoxGeometry(cw + 0.12, chh + 0.12, 0.05), backM));
      const sx = -W / 2 + 2.6;
      wall.position.set(-W / 2 + 0.06 - sx, 2.85, 0);
      wall.rotation.y = Math.PI / 2;
      const holder = new THREE.Group();
      holder.add(wall);
      kit.station({ id: 'compare', title: COMPARE.title, pos: [sx, CMP_Z], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 2.8, bubbleY: 1.7, spot: false, verb: COMPARE.verb, experience: new CompareExperience() });
      for (const dz of [-2, 2]) kit.spot({ target: [-W / 2 + 0.2, 2.5, CMP_Z + dz], from: [-W / 2 + 4.0, H - 0.2, CMP_Z + dz], intensity: 50, angle: 0.5, color: 0xfff0dc, cone: false });
    }

    // ── 동쪽 벽 남쪽: 사람과 한 일 ──
    {
      const iw = 7.0;
      const ih = (iw * PPL_H) / PPL_W;
      const board = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(iw, ih), boardMat(peopleTexture(bright), bright, 0.8));
      face.position.z = 0.035;
      face.userData.noAO = true;
      board.add(face);
      board.add(new THREE.Mesh(new THREE.BoxGeometry(iw + 0.1, ih + 0.1, 0.05), backM));
      const sx = W / 2 - 2.6;
      board.position.set(W / 2 - 0.06 - sx, 3.1, 0);
      board.rotation.y = -Math.PI / 2;
      const holder = new THREE.Group();
      holder.add(board);
      kit.station({ id: 'people', title: BOARDS.people.title, pos: [sx, PPL_Z], object: holder, pedestal: 'none', size: 0.8, collide: 0, reach: 2.8, bubbleY: 1.7, spot: false, verb: BOARDS.people.verb, experience: new TabsExperience(this, 1) });
      for (const dz of [-2, 2]) kit.spot({ target: [W / 2 - 0.2, 2.5, PPL_Z + dz], from: [W / 2 - 4.0, H - 0.2, PPL_Z + dz], intensity: 50, angle: 0.5, color: 0xfff0dc, cone: false });
    }

    // ── 남쪽 벽: 사진 출처 판(서쪽) · 로비 사진(동쪽) — 사진이 있을 때 ──
    if (this.photos.length) {
      const px = -7.6;
      const lp = EVENTS.map((e) => ({ e, p: lobbyPhotoOf(this.photos, e) })).filter((x): x is { e: RobotEvent; p: PhotoInfo } => !!x.p);
      const ph = new THREE.Group();
      const board = panelMesh({
        title: BOARDS.photos.title,
        kicker: BOARDS.photos.kicker,
        body: [BOARDS.photos.body, BOARDS.photoCount(this.photos.length, lp.length)].join('\n'),
        color: ROBOT_LOBBY_COLOR,
        width: 3.4,
        ratio: 0.62
      });
      board.position.set(0, 2.6, D / 2 - 0.06 - (D / 2 - 2.6));
      board.rotation.y = Math.PI;
      ph.add(board);
      kit.station({ id: 'photos', title: BOARDS.photos.title, pos: [px, D / 2 - 2.6], object: ph, pedestal: 'none', size: 0.8, collide: 0, reach: 2.4, bubbleY: 1.6, spot: false, verb: BOARDS.photos.verb, experience: new TabsExperience(this, 2) });
      const perRow = lp.length <= 6 ? Math.max(1, lp.length) : Math.min(6, Math.ceil(lp.length / 2));
      const oneRow = lp.length <= 6;
      lp.forEach(({ e, p }, k) => {
        const row = Math.floor(k / perRow);
        if (row > 1) return;
        const col = k % perRow;
        const pw = oneRow ? 1.4 : 1.0;
        const fr = photoFrame('robot', p, { width: pw, bright, frameColor: 0x4a4f56 });
        if (!fr) return;
        const x = 2.4 + (perRow - col - 0.5) * (8.6 / perRow);
        const y = oneRow ? 2.35 : row ? 1.7 : 3.05;
        fr.position.set(x, y, D / 2 - 0.08);
        fr.rotation.y = Math.PI;
        kit.root.add(fr);
        const phh = (pw * (p.h ?? 3)) / (p.w ?? 4);
        const tag = textPlane(BOARDS.photoTag(e.no, e.tag), 0.1, { size: 44, weight: 800, color: bright ? '#2a1d04' : '#ffe9a8', pad: 6 });
        tag.position.set(x, y + phh / 2 + 0.11, D / 2 - 0.07);
        tag.rotation.y = Math.PI;
        kit.root.add(tag);
      });
    }

    // ── 입구: 「기계와 로봇이란」 판(남서쪽) · 조작법 판(남동쪽) · 바닥 띠 ──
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
      const bw = 3.0;
      const bh = (bw * FRAME_H) / FRAME_W;
      entranceBoard(
        // 입구 바로 옆(남쪽 구석) — 좁은 화면에서 서쪽·동쪽 벽 판을 볼 때 앞을 가리지 않는 자리
        -5.0,
        13.4,
        1.1,
        () => {
          const g = new THREE.Group();
          const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), boardMat(frameTexture(bright), bright, 0.9));
          face.position.set(0, 0.6 + bh / 2, 0.03);
          face.userData.noAO = true;
          g.add(face);
          const back = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.1, bh + 0.1, 0.04), steelM);
          back.position.set(0, 0.6 + bh / 2, 0);
          g.add(back);
          mergeStatic(g);
          return g;
        },
        bw,
        0.6
      );
      kit.spot({ target: [-5.0, 1.8, 13.4], from: [-2.2, H - 0.3, 14.4], intensity: 60, angle: 0.42, color: 0xfff0dc, cone: false });
    }
    entranceBoard(
      5.0,
      13.4,
      -1.1,
      () => {
        const board = panelMesh({ title: TEXT.controls.title, body: TEXT.controls.lines.join('\n'), kicker: TEXT.controls.kicker, color: ROBOT_LOBBY_COLOR, width: 2.3, ratio: 0.82 });
        board.position.y = 1.75;
        // 뒤에서 보아도 까만 판이 아니게 쇠빛 뒤판을 댄다
        addBox(board, steelM, 2.4, 2.3 * 0.82 + 0.1, 0.02, 0, 0, -0.032, false);
        return board;
      },
      2.3,
      0.85
    );
    {
      const pw = 9.0;
      const ph = (pw * PATH_H) / PATH_W;
      // 바닥은 천장 빛을 곧바로 받아 글이 옅어진다 → 빛을 받지 않는 재질(둥근 모서리는 비침)
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: pathTexture(bright), color: bright ? 0xdedede : 0xffffff, transparent: true, depthWrite: false }));
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.014, 7.4);
      strip.userData.noAO = true;
      strip.renderOrder = 1;
      kit.root.add(strip);
    }

    // ── 안내 로봇 ──
    const robot = guideRobot(ROBOT_LOBBY_COLOR, 0xfff2c8);
    this.minis.push(robot);
    robot.object.rotation.y = Math.PI * 0.9;
    kit.spot({ target: [2.6, 0.9, 10.4], from: [2.2, H - 0.4, 12.0], intensity: 70, angle: 0.22, cone: true, coneOpacity: 0.06 });
    kit.talk({ id: 'guide', title: TEXT.robot.name, pos: [2.6, 10.4], object: robot.object, collide: 0.45, reach: 2.2, experience: new GuideExperience(this, robot.object), bubbleY: 1.7 });

    // ── 조명: 입구 ──
    kit.spot({ target: [0, 0.5, 9], from: [0.5, H - 0.2, 12], intensity: bright ? 45 : 110, angle: 0.8, cone: false });

    kit.root.add(cards);
    mergeStatic(cards);
    mergeStatic(statics);
    mergeKitPanels(kit.root, 'lobby:panels');
    mergeLobbyDoors(kit, room.doors, [facade]);
    // 천장 위 시점에서 등갓을 숨긴다 — kit 이 등기구를 합치는 일(finish)이 build 뒤라, 첫 걸음에 목록을 만든다
    let hider: ((dt: number, t: number) => void) | null = null;
    this.updaters.push((dt, t) => (hider ??= ceilingHider(kit, H))(dt, t));
    kit.spawn(0, D / 2 - 1.6, Math.PI);
    if (import.meta.env.DEV) {
      const w = window as unknown as { __robotArm?: () => unknown; __robotPoint?: (i: number) => void };
      w.__robotArm = () => this.armReport();
      w.__robotPoint = (i: number) => this.point(i);
    }
  }

  /** 바닥의 점 from → 문 앞 f 까지 지날 점들(가운데 선반을 남쪽으로 돌아서) */
  private route(from: THREE.Vector3, f: { x: number; z: number }): THREE.Vector3[] {
    const y = 0.08;
    const pts = [new THREE.Vector3(from.x, y, from.z)];
    const sx = Math.sign(f.x) || 1;
    const lane = 8.6 * sx;
    const blocked = (z: number): boolean => z > CZ - SH_OUT - 1 && z < CZ + SH_OUT + 1;
    if (Math.sign(from.x) !== sx && Math.abs(from.x) < 9 && blocked(from.z)) {
      // 선반을 남쪽으로 돌아간다
      const zs = CZ + SH_OUT + 1.6;
      pts.push(new THREE.Vector3(from.x, y, zs), new THREE.Vector3(lane, y, zs));
    } else pts.push(new THREE.Vector3(Math.abs(from.x) > Math.abs(lane) ? from.x : lane, y, from.z));
    pts.push(new THREE.Vector3(lane, y, f.z));
    pts.push(new THREE.Vector3(f.x, y, f.z));
    return pts;
  }

  /** from(바닥) → 문 앞까지 빛 점 길 + 문 앞 빛 웅덩이. 만든 것은 group 아래에 */
  lightDoor(group: THREE.Group, f: { x: number; z: number }, from: THREE.Vector3, color: number): { path: FlowDots; pulse: THREE.Mesh } {
    const path = new FlowDots(new THREE.CatmullRomCurve3(this.route(from, f), false, 'centripetal'), { count: 70, color, size: 0.16, speed: 3 });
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
    if (this.releaseAt > 0 && t > this.releaseAt) {
      this.releaseAt = -1;
      this.goIdle();
    }
    this.stepArm(Math.min(dt, 0.1));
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
    this.yawG = new THREE.Group();
    this.shG = new THREE.Group();
    this.elG = new THREE.Group();
    this.wrG = new THREE.Group();
    this.tipGlow = null;
    this.beam = null;
    this.halo = null;
    this.stages = [];
    this.target = null;
    this.idle = true;
    if (import.meta.env.DEV) {
      const w = window as unknown as { __robotArm?: () => unknown; __robotPoint?: (i: number) => void };
      delete w.__robotArm;
      delete w.__robotPoint;
    }
  }
}

export function createRobotLobby(): Hall {
  return new RobotLobby();
}
