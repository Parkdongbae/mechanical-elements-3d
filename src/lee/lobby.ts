// 이병철·이건희 박물관 로비(PRD 2절·3-0): 둥근 홀, 가운데 「실리콘 원판(웨이퍼) 꼴 무대 위 나선 연표 길」 조형물
// (길 위 미니어처 일곱: 국수 다발 → 설탕 → 옷감 → 흑백 텔레비전 → 메모리 칩 → 막대형 휴대전화 → 접히는 전화),
// 둘레 문 7개(관 주제색) + 문 옆 미니어처, 북쪽 벽 「삼성 회사 지도」, 문 사이 벽의 「두 사람이 한 말」, 안내 벽판, 출구,
// 안내 로봇, 조작법 안내판. 인물상·초상·로고 없음. 주제색: 짙은 남색 + 따뜻한 금색.
// 체험: 무대 앞 「연표 / 이병철이 한 말 / 이건희가 한 말」 세 탭 창(공용 부품 kit/timeline), 회사 지도(회사 → 관 문에 불).
//
// 벽 둘레는 36°씩 10칸: 0 = 출구(남쪽, +z), 5 = 회사 지도(북쪽), 1·2·3·4·6·7·8 = 관 문 7개, 9 = 박물관 안내 벽판.
// 그리기 호출을 줄이려고 가운데 조형물과 문 옆 미니어처는 재질 묶음(Pal)을 함께 쓰고 묶음마다 mergeStatic 한다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx, Hall, LeeHallId } from '../musk/types';
import type { HallKit } from '../musk/kit/hallkit';
import type { HallEntry } from '../musk/registry';
import type { Door, DoorSpec } from '../musk/kit/room';
import type { Mini } from '../musk/kit/minis';
import { buildTimelineUI, type MuseumQuote, type TimelineContent, type TimelineUI } from '../musk/kit/timeline';
import { QUOTE_GOLD, quoteWall, type QuoteWall } from '../musk/kit/quoteWall';
import { mergeStatic } from '../musk/kit/merge';
import { darkMetal, emissive, gloss, stainless } from '../musk/kit/mats';
import { FONT, css, panelMesh } from '../musk/kit/text';
import { FlowDots, Particles, lightCone, lightPool } from '../musk/kit/fx';
import { LAYER_NO_REFLECT } from '../musk/kit/env';
import { BRIGHT } from '../musk/kit/theme';
import { sfx } from '../musk/kit/audio';
import { buildCompanyTree, type CompanyTree } from '../chung/companyTree';
import { LEE_HALLS, LEE_LOBBY_COLOR, LEE_NAVY } from './registry';
import { COMPANY_MAP, ERA_COLOR, ERA_NAME, LOBBY_TEXT, MAP_TEXT, QUOTES, TEXT, TIMELINE, WALL_KICKER, WALL_QUOTES, type LeeQuote } from './lobbyData';
import { Pal, miniBarPhone, miniBwTv, miniCapacitor, miniCloth, miniFoldPhone, miniLngShip, miniMemChip, miniNoodles, miniSugar, miniTower } from './minis';

const R = 16;
const H = 7.5;
const EXIT_ANGLE = Math.PI / 2; // +z(남쪽) = 입구/출구
const SLOT = (Math.PI * 2) / 10;
/** 문 자리(출구에서 36°씩): 5 = 회사 지도, 9 = 안내 벽판 */
const DOOR_SLOTS = [1, 2, 3, 4, 6, 7, 8];
const MAP_ANGLE = EXIT_ANGLE + 5 * SLOT; // 북쪽
const SIGN_ANGLE = EXIT_ANGLE + 9 * SLOT;

// ── 가운데 조형물 치수 ──
const WAFER_R = 3.7;
const BASE_H = 0.12; // 웨이퍼를 받치는 낮은 받침
const WAFER_T = 0.28;
const WAFER_TOP = BASE_H + 0.004 + WAFER_T + 0.02; // 모서리 둥글기(베벨) 두께 포함
const FLAT_HALF = 0.2; // 평평한 자리(플랫) 반각
const TURNS = 1.5;
const TH0 = EXIT_ANGLE + 0.55; // 출발점: 입구에서 볼 때 앞 왼쪽
const DECK_W = 1.0;
const FASCIA = 0.26;
const COL_R = 0.2;
const COL_TOP = 4.55;

const spiralTheta = (s: number): number => TH0 - s * TURNS * Math.PI * 2;
const spiralRad = (s: number): number => 2.85 - 0.95 * s;
const spiralTop = (s: number): number => WAFER_TOP + 0.03 + 3.4 * s;
/** 나선 길 위(길 가운데 윗면) 점 */
function spiralPoint(s: number, dr = 0, dy = 0): THREE.Vector3 {
  const a = spiralTheta(s);
  const r = spiralRad(s) + dr;
  return new THREE.Vector3(Math.cos(a) * r, spiralTop(s) + dy, Math.sin(a) * r);
}

/** 나선 길 미니어처 크기 비(전화 둘은 조금 작게 — 판이 넓어 커 보인다) */
const MINI_SIZE = [1, 1, 1, 1, 1, 0.85, 0.72];
/** 나선 길 미니어처 일곱(아래 → 위)의 길 위 자리 */
const MINI_S = [0, 1, 2, 3, 4, 5, 6].map((k) => 0.07 + (k / 6) * 0.86);

const hallColor = (id: string | null | undefined): number | undefined => LEE_HALLS.find((h) => h.id === id)?.color;
const tabOf = (q: MuseumQuote): number => ((q as LeeQuote).who === 'second' ? 2 : 1);

function doorAngle(i: number): number {
  return EXIT_ANGLE + DOOR_SLOTS[i]! * SLOT;
}

/** 연표 사건 i 의 나선 길 위 자리(0~1) */
export function eventS(i: number): number {
  const ev = TIMELINE[i]!;
  if (ev.s !== undefined) return ev.s;
  return TIMELINE.length > 1 ? 0.04 + (i / (TIMELINE.length - 1)) * 0.92 : 0.5;
}

const CONTENT: TimelineContent = {
  timeline: TIMELINE,
  quotes: QUOTES,
  text: LOBBY_TEXT,
  quoteColor: (q) => hallColor(q.hall) ?? ((q as LeeQuote).who === 'second' ? ERA_COLOR.second : QUOTE_GOLD),
  quoteTab: tabOf
};

/** 벽 명언 칸 자리(앞쪽부터): 지도 양옆 바로 다음 칸 → 문 사이 → 출구 양옆 */
const QUOTE_GAP_ORDER = [3, 6, 2, 7, 1, 8, 0, 9];

/**
 * 벽 명언 칸의 우리말 본문을 낱말(띄어쓰기) 단위로 미리 줄을 나눈다(정주영 로비와 같은 까닭 — 키트 칸 글자 크기 58 px·너비 768 px).
 */
function wallQuoteLines(): MuseumQuote[] {
  const g = document.createElement('canvas').getContext('2d');
  if (!g) return QUOTES;
  g.font = `900 58px ${FONT}`;
  const maxW = (1024 - 196 - 60) * 0.95;
  return QUOTES.map((q) => {
    const lines: string[] = [];
    let line = '';
    for (const w of q.ko.split(/\s+/)) {
      const test = line ? `${line} ${w}` : w;
      if (line && g.measureText(test).width > maxW) {
        lines.push(line);
        line = w;
      } else line = test;
    }
    if (line) lines.push(line);
    return { ...q, ko: lines.join('\n'), context: (q as LeeQuote).wallNote };
  });
}

// ───────── 웨이퍼 무대 ─────────

/** 웨이퍼 윗면 그림: 무지갯빛 실리콘 + 칩(다이) 격자, 가장자리의 덜 찬 칩, 둘레 가장자리 띠. 캔버스 위 = 무대 북쪽 */
function waferTexture(): THREE.CanvasTexture {
  const S = 2048;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const k = S / (2 * WAFER_R); // px / m
  const C = S / 2;
  // 바탕(무지갯빛 — 원뿔 그라디언트)
  const cg = g.createConicGradient(0.6, C, C);
  const cols = ['#8d9ac4', '#b7a8de', '#9fd6d2', '#d8c89a', '#a9b6e0', '#c2a6d8', '#8fcfc8', '#8d9ac4'];
  cols.forEach((cl, i) => cg.addColorStop(i / (cols.length - 1), cl));
  g.fillStyle = cg;
  g.fillRect(0, 0, S, S);
  const rg = g.createRadialGradient(C, C, 0, C, C, C);
  rg.addColorStop(0, 'rgba(255,255,255,0.18)');
  rg.addColorStop(0.7, 'rgba(255,255,255,0)');
  rg.addColorStop(1, 'rgba(40,50,80,0.25)');
  g.fillStyle = rg;
  g.fillRect(0, 0, S, S);
  // 칩 격자: 칩 0.42 × 0.32 m, 자르는 길(스크라이브 선) 0.035 m. 가장자리 0.12 m 는 비운다
  const dw = 0.42;
  const dh = 0.32;
  const gap = 0.035;
  const edge = 0.12;
  const flatY = -WAFER_R * Math.cos(FLAT_HALF); // 무대 좌표(아래 = 남쪽 = 플랫 쪽)
  const inside = (x: number, y: number, m: number): boolean => Math.hypot(x, y) <= WAFER_R - m && y >= flatY + m;
  const nx = Math.ceil(WAFER_R / (dw + gap)) + 1;
  const ny = Math.ceil(WAFER_R / (dh + gap)) + 1;
  g.save();
  g.beginPath();
  g.arc(C, C, (WAFER_R - 0.02) * k, 0, Math.PI * 2);
  g.clip();
  for (let i = -nx; i <= nx; i++)
    for (let j = -ny; j <= ny; j++) {
      const x0 = i * (dw + gap) - dw / 2;
      const y0 = j * (dh + gap) - dh / 2;
      const corners: [number, number][] = [
        [x0, y0],
        [x0 + dw, y0],
        [x0, y0 + dh],
        [x0 + dw, y0 + dh]
      ];
      const full = corners.every(([x, y]) => inside(x, y, edge));
      const any = corners.some(([x, y]) => inside(x, y, 0.02));
      if (!any) continue;
      const px = C + x0 * k;
      const py = C - (y0 + dh) * k;
      const w = dw * k;
      const h = dh * k;
      if (!full) {
        // 가장자리의 덜 찬 칩(쓸 수 없는 칩) — 흐리게
        g.fillStyle = 'rgba(60,70,100,0.22)';
        g.fillRect(px, py, w, h);
        continue;
      }
      const v = rnd2(i, j);
      g.fillStyle = `rgba(${22 + v * 20},${30 + v * 18},${70 + v * 30},0.72)`;
      g.fillRect(px, py, w, h);
      // 칩 안: 셀 묶음 네 칸 + 가운데 회로 띠 + 가장자리 패드
      g.fillStyle = 'rgba(190,210,255,0.28)';
      const bw = (w - 18) / 2;
      const bh = (h - 22) / 2;
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) g.fillRect(px + 6 + a * (bw + 6), py + 6 + b * (bh + 10), bw, bh);
      g.fillStyle = 'rgba(240,210,130,0.5)';
      g.fillRect(px + 6, py + h / 2 - 2, w - 12, 4);
    }
  g.restore();
  // 가장자리 띠(칩이 없는 거울 면)와 플랫 자리
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(C, C, (WAFER_R - edge * 0.5) * k, 0, Math.PI * 2);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  // ExtrudeGeometry 뚜껑 uv = 모양 좌표(m) → 0~1
  t.repeat.set(1 / (2 * WAFER_R), 1 / (2 * WAFER_R));
  t.offset.set(0.5, 0.5);
  return t;
}

function rnd2(i: number, j: number): number {
  const s = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** 웨이퍼 윤곽(한쪽에 평평한 자리). 모양 y− = 무대 남쪽(+z) */
function waferShape(r: number): THREE.Shape {
  const s = new THREE.Shape();
  const a0 = -Math.PI / 2 + FLAT_HALF;
  const a1 = -Math.PI / 2 - FLAT_HALF + Math.PI * 2;
  s.absarc(0, 0, r, a0, a1, false);
  s.closePath();
  return s;
}

// ───────── 나선 길 ─────────

/** 나선 길을 따라 s 를 길이 비례 u(0~1)로 바꾸는 표 */
function arcTable(n: number): { u: number[]; total: number } {
  const u = [0];
  let total = 0;
  let prev = spiralPoint(0);
  for (let i = 1; i <= n; i++) {
    const p = spiralPoint(i / n);
    total += p.distanceTo(prev);
    u.push(total);
    prev = p;
  }
  return { u: u.map((x) => x / total), total };
}

/**
 * 나선을 따라가는 띠 면 하나. edge(s, t) = 그 s 에서 띠 가로 t(0~1) 자리의 [반지름 더하기, 높이]. uv = (길이 u, t)
 */
function sweepStrip(n: number, m: number, edge: (s: number, t: number) => [number, number], uTab: number[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const a = spiralTheta(s);
    for (let j = 0; j <= m; j++) {
      const t = j / m;
      const [dr, y] = edge(s, t);
      const r = spiralRad(s) + dr;
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      uv.push(uTab[i]!, t);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = i * (m + 1) + j;
      const b = a + m + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** 길 바깥 띠(남색 바탕 + 금빛 줄 + 미니어처 이름표). 가로는 길 길이에 맞춰 글자가 눌리지 않게 줄여 그린다 */
function fasciaTexture(total: number, uOf: (s: number) => number): THREE.CanvasTexture {
  const Wc = 8192;
  const Hc = 128;
  const c = document.createElement('canvas');
  c.width = Wc;
  c.height = Hc;
  const g = c.getContext('2d')!;
  const lg = g.createLinearGradient(0, 0, Wc, 0);
  lg.addColorStop(0, '#1a2244');
  lg.addColorStop(1, '#132a46');
  g.fillStyle = lg;
  g.fillRect(0, 0, Wc, Hc);
  // 위 금빛 줄(시간이 흐를수록 따뜻한 금색 → 차가운 은빛)
  const line = g.createLinearGradient(0, 0, Wc, 0);
  line.addColorStop(0, '#e0b25a');
  line.addColorStop(0.55, '#d9c48c');
  line.addColorStop(1, '#cfe6ff');
  g.fillStyle = line;
  g.fillRect(0, 6, Wc, 7);
  g.fillRect(0, Hc - 10, Wc, 3);
  // 1 m 마다 작은 눈금
  const pxPerM = Wc / total;
  for (let x = 0; x < Wc; x += pxPerM) g.fillRect(x, 13, 2, 10);
  // 글자 가로 비율: 세로 1 px = FASCIA/Hc m, 가로 1 px = total/Wc m
  const sx = (FASCIA / Hc) / (total / Wc);
  TEXT.wafer.minis.forEach((name, k) => {
    const cx = uOf(MINI_S[k]!) * Wc;
    g.save();
    g.translate(cx, Hc * 0.56);
    g.scale(sx, 1);
    g.font = `800 58px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#f3ead6';
    g.fillText(name, 0, 4);
    g.restore();
    g.fillStyle = '#e0b25a';
    g.beginPath();
    g.ellipse(cx, 10, 10 * sx, 10, 0, 0, Math.PI * 2);
    g.fill();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 길 윗면(짙은 남색 + 양 끝 가는 금빛 줄 + 1 m 마다 작은 금빛 점 — 시간이 흐르는 길) */
function deckTexture(total: number): THREE.CanvasTexture {
  const Wc = 4096;
  const Hc = 64;
  const c = document.createElement('canvas');
  c.width = Wc;
  c.height = Hc;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1b2547';
  g.fillRect(0, 0, Wc, Hc);
  g.fillStyle = 'rgba(224,178,90,0.85)';
  g.fillRect(0, 2, Wc, 2);
  g.fillRect(0, Hc - 4, Wc, 2);
  g.fillStyle = 'rgba(224,178,90,0.22)';
  g.fillRect(0, Hc / 2 - 1, Wc, 2);
  const pxPerM = Wc / total;
  g.fillStyle = 'rgba(240,205,130,0.9)';
  for (let x = pxPerM / 2; x < Wc; x += pxPerM) {
    g.beginPath();
    g.ellipse(x, Hc / 2, 3, 5, 0, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

interface Sculpture {
  object: THREE.Group;
  tick(t: number): void;
}

/** 가운데 조형물: 받침 + 웨이퍼 무대 + 가운데 기둥 + 나선 길(윗면·바깥 띠·밑면) + 팔 + 미니어처 일곱 */
function buildSculpture(bright: boolean): Sculpture {
  const g = new THREE.Group();
  const P = new Pal();
  // 받침(웨이퍼보다 조금 큰 낮은 원판) + 금빛 테
  const baseM = bright ? new THREE.MeshStandardMaterial({ color: 0x2a3350, metalness: 0.6, roughness: 0.35 }) : darkMetal({ color: 0x141a2c, rough: 0.3 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(WAFER_R + 0.28, WAFER_R + 0.34, BASE_H, 96), baseM);
  base.position.y = BASE_H / 2;
  base.receiveShadow = true;
  g.add(base);
  const rimM = emissive(LEE_LOBBY_COLOR, bright ? 1.4 : 3);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(WAFER_R + 0.29, 0.016, 8, 160), rimM);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = BASE_H;
  g.add(rim);
  // 웨이퍼(위 = 칩 격자 그림, 옆 = 실리콘 회색)
  const wafer = new THREE.ExtrudeGeometry(waferShape(WAFER_R - 0.02), { depth: WAFER_T, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 4, curveSegments: 160 });
  wafer.rotateX(-Math.PI / 2);
  wafer.translate(0, BASE_H + 0.004 + 0.02, 0);
  const topM = new THREE.MeshPhysicalMaterial({ map: waferTexture(), metalness: bright ? 0.35 : 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06, iridescence: 0.45, iridescenceIOR: 1.6 });
  const sideM = new THREE.MeshPhysicalMaterial({ color: 0x8e96a6, metalness: 0.9, roughness: 0.2, clearcoat: 1 });
  const waferMesh = new THREE.Mesh(wafer, [topM, sideM]);
  waferMesh.receiveShadow = true;
  g.add(waferMesh);
  // 가운데 기둥 + 꼭대기 금빛 관
  const steel = stainless({ color: 0xc9ced6, rough: 0.22 });
  // 기둥 밑면은 금빛 발(높이 0.08) 속에 묻는다(발 밑면과 같은 평면에 겹치지 않게)
  const colBot = WAFER_TOP + 0.04;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(COL_R, COL_R * 1.15, COL_TOP - colBot, 48), steel);
  col.position.y = (COL_TOP + colBot) / 2;
  col.castShadow = true;
  g.add(col);
  const goldM = new THREE.MeshStandardMaterial({ color: 0xd4a64e, metalness: 1, roughness: 0.25 });
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(COL_R * 1.5, COL_R * 1.05, 0.14, 48), goldM);
  crown.position.y = COL_TOP + 0.07;
  g.add(crown);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(COL_R * 1.7, COL_R * 1.9, 0.08, 48), goldM);
  foot.position.y = WAFER_TOP + 0.04;
  g.add(foot);

  // 나선 길
  const N = 260;
  const tab = arcTable(N);
  const uOf = (s: number): number => {
    const f = s * N;
    const i = Math.min(N - 1, Math.floor(f));
    return tab.u[i]! + (tab.u[i + 1]! - tab.u[i]!) * (f - i);
  };
  const hw = DECK_W / 2;
  const deckBot = (s: number): number => Math.max(WAFER_TOP + 0.004, spiralTop(s) - 0.06);
  const fasBot = (s: number): number => Math.max(WAFER_TOP + 0.004, spiralTop(s) - FASCIA);
  const deckM = new THREE.MeshStandardMaterial({ map: deckTexture(tab.total), roughness: 0.3, metalness: 0.4 });
  const fasTex = fasciaTexture(tab.total, uOf);
  const fasM = new THREE.MeshStandardMaterial({ map: fasTex, emissive: 0xffffff, emissiveMap: fasTex, emissiveIntensity: bright ? 0.25 : 0.6, roughness: 0.4, metalness: 0.2 });
  const underM = bright ? new THREE.MeshStandardMaterial({ color: 0x25304f, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }) : darkMetal({ color: 0x141a2c, rough: 0.35 });
  underM.side = THREE.DoubleSide;
  const top = new THREE.Mesh(
    sweepStrip(N, 2, (s, t) => [hw - t * DECK_W, spiralTop(s)], tab.u),
    deckM
  );
  top.receiveShadow = true;
  g.add(top);
  // 바깥 띠(바깥 반지름에서 아래로 FASCIA) — uv t: 0 = 아래, 1 = 위
  g.add(new THREE.Mesh(sweepStrip(N, 1, (s, t) => [hw, fasBot(s) + t * (spiralTop(s) - fasBot(s))], tab.u), fasM));
  // 밑면·안쪽 모서리·띠 안쪽
  g.add(new THREE.Mesh(sweepStrip(N, 1, (s, t) => [-hw + t * (DECK_W - 0.03), deckBot(s)], tab.u), underM));
  g.add(new THREE.Mesh(sweepStrip(N, 1, (s, t) => [-hw, deckBot(s) + t * (spiralTop(s) - deckBot(s))], tab.u), underM));
  g.add(new THREE.Mesh(sweepStrip(N, 1, (s, t) => [hw - 0.03, fasBot(s) + t * (deckBot(s) - fasBot(s))], tab.u), underM));
  g.add(new THREE.Mesh(sweepStrip(N, 1, (s, t) => [hw - 0.03 + t * 0.03, fasBot(s)], tab.u), underM));
  // 길 바깥 윗모서리 금빛 줄(빛남)
  const edgePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 120; i++) edgePts.push(spiralPoint(i / 120, hw - 0.012, 0.012));
  const edge = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edgePts), 400, 0.014, 6, false), emissive(LEE_LOBBY_COLOR, bright ? 1.2 : 3));
  g.add(edge);
  // 기둥에서 길 안쪽 모서리로 뻗은 팔(길을 받친다)
  for (let s = 0.1; s <= 1.001; s += 1 / 16) {
    const a = spiralTheta(s);
    const r0 = COL_R * 0.9;
    const r1 = spiralRad(s) - hw + 0.02;
    const y = deckBot(s) - 0.04;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(r1 - r0, 0.07, 0.06), steel);
    arm.position.set(Math.cos(a) * ((r0 + r1) / 2), y, Math.sin(a) * ((r0 + r1) / 2));
    arm.rotation.y = -a;
    arm.castShadow = true;
    g.add(arm);
  }
  // 꼭대기 끝 막음판(길 끝 단면)
  {
    const s = 1;
    const a = spiralTheta(s);
    const cap = new THREE.Mesh(new THREE.PlaneGeometry(DECK_W, spiralTop(s) - fasBot(s)), underM);
    const p = spiralPoint(s, 0, -(spiralTop(s) - fasBot(s)) / 2);
    cap.position.copy(p);
    cap.rotation.y = -a;
    g.add(cap);
  }

  // 미니어처 일곱: 길 위 작은 받침(길 기울기를 덮도록 조금 묻는다) 위에, 앞(+x)이 길 바깥쪽을 보게
  const makers: ((c: number, P: Pal) => Mini)[] = [miniNoodles, miniSugar, miniCloth, miniBwTv, miniMemChip, miniBarPhone, miniFoldPhone];
  const plinthM = bright ? new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.45 }) : new THREE.MeshStandardMaterial({ color: 0x1e2744, metalness: 0.5, roughness: 0.35 });
  const ringM = goldM;
  makers.forEach((mk, k) => {
    const s = MINI_S[k]!;
    const a = spiralTheta(s);
    const p = spiralPoint(s);
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.12, 40), plinthM);
    pl.position.set(p.x, p.y + 0.01, p.z);
    pl.castShadow = pl.receiveShadow = true;
    g.add(pl);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.445, 0.009, 6, 48), ringM);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(p.x, p.y + 0.07, p.z);
    g.add(ring);
    const m = mk(LEE_LOBBY_COLOR, P);
    const box = new THREE.Box3().setFromObject(m.object);
    const span = Math.max(box.max.x - box.min.x, box.max.z - box.min.z, (box.max.y - box.min.y) * 0.8);
    m.object.scale.multiplyScalar((0.84 * MINI_SIZE[k]!) / span);
    m.object.position.set(p.x, p.y + 0.07, p.z);
    // 앞(+x)이 바깥(반지름 방향)에서 조금 길 진행 쪽으로
    m.object.rotation.y = -a + 0.35;
    g.add(m.object);
  });
  mergeStatic(g, [waferMesh]);
  return {
    object: g,
    tick(t) {
      rimM.emissiveIntensity = (bright ? 1.4 : 3) * (0.9 + Math.sin(t * 0.9) * 0.1);
    }
  };
}

/** 바퀴로 굴러다니는 작은 안내 로봇(둥근 머리 화면, 금빛 띠 — 특정 제품 모양 아님) */
function guideRobot(): Mini {
  const g = new THREE.Group();
  const sway = new THREE.Group();
  g.add(sway);
  const white = gloss(0xf3f1ec, 0.25);
  const gold = gloss(LEE_LOBBY_COLOR, 0.3);
  const dark = darkMetal({ color: 0x1b2238 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.16, 40), dark);
  base.position.y = 0.11;
  g.add(base);
  const bumper = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.025, 8, 48), darkMetal({ color: 0x0f1220, rough: 0.8 }));
  bumper.rotation.x = Math.PI / 2;
  bumper.position.y = 0.07;
  g.add(bumper);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 0.6, 40), white);
  body.position.y = 0.49;
  body.castShadow = true;
  sway.add(body);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.222, 0.06, 40), gold);
  stripe.position.y = 0.4;
  sway.add(stripe);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.02), emissive(LEE_LOBBY_COLOR, 3));
  chest.position.set(0, 0.6, 0.19);
  chest.rotation.x = -0.12;
  sway.add(chest);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 20), dark);
  neck.position.y = 0.83;
  sway.add(neck);
  const head = new THREE.Group();
  head.position.y = 1.0;
  sway.add(head);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.17, 36, 24), white);
  shell.scale.set(1.15, 0.9, 1);
  head.add(shell);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.172, 36, 20, Math.PI * 0.2, Math.PI * 0.6, Math.PI * 0.28, Math.PI * 0.44), new THREE.MeshPhysicalMaterial({ color: 0x070a14, metalness: 0.5, roughness: 0.06, clearcoat: 1 }));
  face.scale.copy(shell.scale);
  head.add(face);
  const eyes: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.02, 4, 10), emissive(0xffd48a, 5));
    e.position.set(sx * 0.06, 0.01, 0.16);
    e.rotation.z = Math.PI / 2;
    head.add(e);
    eyes.push(e);
  }
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.2, 6, 12), white);
    arm.position.set(sx * 0.24, 0.55, 0.02);
    arm.rotation.z = sx * 0.18;
    sway.add(arm);
  }
  const pool = lightPool(0.65, LEE_LOBBY_COLOR, 0.45);
  g.add(pool);
  return {
    object: g,
    tick(t) {
      sway.rotation.z = Math.sin(t * 1.1) * 0.025;
      head.rotation.y = Math.sin(t * 0.6) * 0.25;
      const blink = t % 3.8 < 0.12 ? 0.2 : 1;
      for (const e of eyes) e.scale.x = blink;
    }
  };
}

// ───────── 체험: 연표 살펴보기(세 탭) ─────────

class TimelineExperience implements Experience {
  private group = new THREE.Group();
  private beam: THREE.Mesh | null = null;
  private marker = new THREE.Group();
  private path: FlowDots | null = null;
  private x: ExperienceCtx | null = null;
  private idx = 0;
  /** 말 탭마다 마지막으로 본 말 */
  private qByTab: Record<number, number> = {};
  private qi = 0;
  private tab = 0;
  private ui: TimelineUI | null = null;
  private doorPulse: THREE.Mesh | null = null;

  constructor(private lobby: LeeLobby) {
    for (const t of [1, 2]) {
      const first = QUOTES.findIndex((q) => tabOf(q) === t);
      if (first >= 0) this.qByTab[t] = first;
    }
  }

  private group_(t: number): number[] {
    return QUOTES.map((_, k) => k).filter((k) => tabOf(QUOTES[k]!) === t);
  }

  private step(d: number): void {
    const list = this.group_(tabOf(QUOTES[this.qi]!));
    if (!list.length) return;
    const at = Math.max(0, list.indexOf(this.qi));
    this.selectQuote(list[(at + d + list.length) % list.length]!);
  }

  enter(x: ExperienceCtx): void {
    this.x = x;
    x.panel.el.classList.add('mk-tl-exp');
    x.panel.title(TEXT.timelineTitle, TEXT.museum);
    this.ui = buildTimelineUI(x.panel.body, CONTENT, {
      tab: (t) => this.setTab(t),
      year: (v) => this.select(v),
      prev: () => this.select(Math.max(0, this.idx - 1)),
      next: () => this.select(Math.min(TIMELINE.length - 1, this.idx + 1)),
      toQuote: (q) => {
        this.setTab(tabOf(QUOTES[q]!), false, q);
      },
      qprev: () => this.step(-1),
      qnext: () => this.step(1),
      qpick: (q) => this.selectQuote(q),
      toEvent: (i) => {
        this.setTab(0);
        this.select(i);
      }
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 8, 40), emissive(0xffffff, 5));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    this.marker.add(ring);
    this.beam = lightCone(2.6, 0.34, 0xffffff, 0.5, 0.34);
    this.beam.rotation.x = Math.PI;
    this.beam.position.y = 0.02;
    this.marker.add(this.beam);
    this.group.add(this.marker);
    x.kit.root.add(this.group);
    x.setOrbitLimits(4, 16);
    this.select(this.idx, true);
    this.paintQuote();
    if (this.tab >= 1) this.setTab(this.tab, true);
    else this.ui.showTab(0);
  }

  private setTab(t: number, first = false, q?: number): void {
    if (!this.ui) return;
    if (t === this.tab && !first && q === undefined) return;
    const changed = t !== this.tab;
    this.tab = t;
    this.ui.showTab(t);
    if (changed) sfx('blip', 0.5);
    this.marker.visible = t === 0;
    if (t === 0) this.select(this.idx, false, true);
    else this.selectQuote(q ?? this.qByTab[t] ?? this.qi, first, true);
  }

  private paintQuote(): void {
    const q = this.qi;
    const onWall = this.lobby.quoteWall?.slots.some((s) => s.quote === q) ?? false;
    this.ui?.setQuote(q, onWall);
  }

  private selectQuote(q: number, first = false, force = false): void {
    const x = this.x;
    if (!x || !this.ui) return;
    if (q !== this.qi) sfx('blip', 0.7);
    else if (!force) return;
    this.qi = q;
    this.qByTab[tabOf(QUOTES[q]!)] = q;
    this.paintQuote();
    const slot = this.lobby.quoteWall?.slots.find((s) => s.quote === q);
    if (slot) {
      const a = slot.angle;
      const rx = -Math.sin(a);
      const rz = Math.cos(a);
      const narrow = x.layer.clientWidth < 760;
      const k = narrow ? 0 : 0.9;
      const back = narrow ? 8.4 : 9.2;
      const tx = Math.cos(a) * slot.r + rx * k;
      const tz = Math.sin(a) * slot.r + rz * k;
      x.focus({ pos: [Math.cos(a) * back + rx * k, slot.y - (narrow ? 1.6 : 0.75), Math.sin(a) * back + rz * k], target: [tx, slot.y - (narrow ? 0.9 : 0), tz] }, first ? 1.1 : 0.9);
    } else {
      x.focus({ pos: [0, 6.4, 11.5], target: [0, 1.6, 0] }, first ? 1.1 : 0.9);
    }
  }

  private select(i: number, first = false, force = false): void {
    const x = this.x;
    if (!x) return;
    if (i === this.idx && !first && !force) return;
    const s = eventS(i);
    const p = spiralPoint(s);
    const ta = spiralTheta(s);
    const ca = ta + 0.42;
    const narrow = x.layer.clientWidth < 760;
    const back = narrow ? 11 : 9.6;
    x.focus({ pos: [Math.cos(ca) * back, p.y + 2.2, Math.sin(ca) * back], target: [p.x * 0.7, p.y + 0.2, p.z * 0.7] }, first ? 1.1 : 0.8);
    if (i !== this.idx) sfx('blip', 0.7);
    this.idx = i;
    const ev = TIMELINE[i]!;
    const hall = LEE_HALLS.find((h) => h.id === ev.hall);
    const era = ERA_NAME[ev.era];
    this.ui?.setEvent(i, `${era} · ${hall ? TEXT.timelineGo(hall.name) : TEXT.timelineNoHall}`, hall?.color ?? ERA_COLOR[ev.era]);
    this.marker.position.set(p.x, p.y + 0.075, p.z);
    const c = hall?.color ?? ERA_COLOR[ev.era];
    ((this.marker.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).emissive.set(c);
    ((this.beam!.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color).set(c);
    this.clearPath();
    const door = hall ? (this.lobby.doors.find((d) => d.spec.to === hall.id) ?? null) : null;
    if (door) {
      const a = spiralTheta(s);
      const r = this.lobby.lightDoor(this.group, door, new THREE.Vector3(Math.cos(a) * (WAFER_R + 0.6), 0.06, Math.sin(a) * (WAFER_R + 0.6)), c);
      this.path = r.path;
      this.doorPulse = r.pulse;
    }
  }

  private clearPath(): void {
    if (this.path) {
      this.group.remove(this.path);
      this.path.geometry.dispose();
      (this.path.material as THREE.Material).dispose();
      this.path = null;
    }
    if (this.doorPulse) {
      this.doorPulse.removeFromParent();
      this.doorPulse.geometry.dispose();
      (this.doorPulse.material as THREE.Material).dispose();
      this.doorPulse = null;
    }
  }

  update(dt: number, t: number): void {
    this.path?.update(dt);
    this.marker.rotation.y = t;
    if (this.doorPulse) (this.doorPulse.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.4 * Math.sin(t * 5);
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

// ───────── 체험: 삼성 회사 지도 ─────────

class MapExperience implements Experience {
  private group = new THREE.Group();
  private paths: FlowDots[] = [];
  private pulses: THREE.Mesh[] = [];
  private x: ExperienceCtx | null = null;

  constructor(private lobby: LeeLobby) {}

  enter(x: ExperienceCtx): void {
    this.x = x;
    x.kit.root.add(this.group);
    x.panel.title(MAP_TEXT.expTitle, TEXT.museum);
    x.panel.text(MAP_TEXT.expIntro);
    const go = document.createElement('p');
    go.className = 'mk-tl-go';
    const list = document.createElement('div');
    list.className = 'mk-exp-halls mk-tree-list';
    for (const gr of COMPANY_MAP.groups) {
      const head = document.createElement('p');
      head.className = 'mk-tree-group';
      head.style.setProperty('--mk-hc', css(gr.color));
      head.textContent = gr.group;
      list.appendChild(head);
      for (const c of gr.companies) {
        const cHalls = (c.halls ?? (c.hall ? [c.hall] : [])).map((id) => LEE_HALLS.find((h) => h.id === id)).filter((h): h is HallEntry => !!h);
        const hall = cHalls[0];
        const b = document.createElement('button');
        b.type = 'button';
        b.style.setProperty('--mk-hc', css(hall?.color ?? gr.color));
        b.innerHTML = '<strong></strong><small></small>';
        b.querySelector('strong')!.textContent = c.name;
        b.querySelector('small')!.textContent = [c.detail ?? c.year, cHalls.map((h) => h.name).join('·')].filter(Boolean).join(' · ');
        b.addEventListener('click', () => {
          sfx('blip', 0.7);
          list.querySelectorAll('button').forEach((o) => o.classList.toggle('is-on', o === b));
          go.textContent = cHalls.length > 1 ? MAP_TEXT.expGoMany(cHalls.map((h) => h.name)) : hall ? MAP_TEXT.expGo(hall.name) : MAP_TEXT.expNoHall;
          this.light(cHalls);
        });
        list.appendChild(b);
      }
    }
    x.panel.body.appendChild(list);
    x.panel.body.appendChild(go);
    this.view();
    x.setOrbitLimits(3, 12);
  }

  private view(): void {
    const x = this.x;
    const t = this.lobby.map;
    if (!x || !t) return;
    const a = t.angle;
    const narrow = x.layer.clientWidth < 760;
    const back = narrow ? 4.2 : 6.8;
    x.focus({ pos: [Math.cos(a) * back, t.y - (narrow ? 0.9 : 0.4), Math.sin(a) * back], target: [Math.cos(a) * t.r, t.y - (narrow ? 0.6 : 0.1), Math.sin(a) * t.r] }, 1.0);
  }

  /** 회사가 다루는 관이 여럿이면 문마다 길을 비춘다 */
  private light(halls: HallEntry[]): void {
    this.clear();
    const t = this.lobby.map;
    if (!halls.length || !t) return;
    const from = new THREE.Vector3(Math.cos(t.angle) * (t.r - 1.2), 0.06, Math.sin(t.angle) * (t.r - 1.2));
    for (const hall of halls) {
      const door = this.lobby.doors.find((d) => d.spec.to === hall.id);
      if (!door) continue;
      const r = this.lobby.lightDoor(this.group, door, from, hall.color);
      this.paths.push(r.path);
      this.pulses.push(r.pulse);
    }
  }

  private clear(): void {
    for (const p of this.paths) {
      p.removeFromParent();
      p.geometry.dispose();
      (p.material as THREE.Material).dispose();
    }
    this.paths = [];
    for (const p of this.pulses) {
      p.removeFromParent();
      p.geometry.dispose();
      (p.material as THREE.Material).dispose();
    }
    this.pulses = [];
  }

  update(dt: number, t: number): void {
    for (const p of this.paths) p.update(dt);
    for (const p of this.pulses) (p.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.4 * Math.sin(t * 5);
  }

  exit(): void {
    this.clear();
    this.group.removeFromParent();
    this.group = new THREE.Group();
    this.x = null;
  }
}

// ───────── 체험: 안내 로봇(말 걸기) ─────────

class GuideExperience implements Experience {
  constructor(
    private lobby: LeeLobby,
    private robot: THREE.Object3D
  ) {}
  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.robotName, TEXT.museum);
    x.panel.text(TEXT.robotHello);
    const list = document.createElement('div');
    list.className = 'mk-exp-halls';
    for (const h of LEE_HALLS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.setProperty('--mk-hc', css(h.color));
      b.innerHTML = `<strong></strong><small></small>`;
      b.querySelector('strong')!.textContent = h.name;
      b.querySelector('small')!.textContent = h.blurb;
      b.addEventListener('click', () => {
        this.lobby.guideTo(h.id);
        x.kit.toast(TEXT.robotGuide(h.name), 'info', 3200);
        x.close();
      });
      list.appendChild(b);
    }
    x.panel.body.appendChild(list);
    x.panel.text(TEXT.robotTips, 'mk-exp-small');
    x.panel.text(TEXT.robotControls, 'mk-exp-small');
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

/** 문 옆 미니어처(같은 재질 묶음으로 한꺼번에 합친다) */
const DOOR_MINI: Record<LeeHallId, (c: number, P: Pal) => Mini> = {
  life: miniNoodles,
  chip: miniMemChip,
  phone: miniBarPhone,
  screen: miniBwTv,
  parts: miniCapacitor,
  build: miniTower,
  ship: miniLngShip
};

export class LeeLobby implements Hall {
  readonly id = 'lobby' as const;
  readonly name = TEXT.name;
  readonly color = LEE_LOBBY_COLOR;
  doors: Door[] = [];
  quoteWall: QuoteWall | null = null;
  map: CompanyTree | null = null;
  private minis: Mini[] = [];
  private sculpture: Sculpture | null = null;
  private kit: HallKit | null = null;
  private dust: Particles | null = null;
  private halo: THREE.Mesh | null = null;
  private guide: { dots: FlowDots; until: number } | null = null;
  private t = 0;

  build(kit: HallKit): void {
    this.kit = kit;
    const doors: DoorSpec[] = LEE_HALLS.map((h, i) => ({ to: h.id, label: h.short, kicker: `${i + 1}관`, color: h.color, angle: doorAngle(i), width: 2.6, height: 3.8 }));
    doors.push({ to: 'home', label: TEXT.exitLabel, kicker: TEXT.exitKicker, color: 0xe8dcc8, angle: EXIT_ANGLE, width: 2.4, height: 3.4, verb: '홈으로 나가기' });
    const room = kit.room({ shape: 'round', radius: R, height: H, color: LEE_LOBBY_COLOR, color2: 0x9fb4e8, dome: 5.5, pillarEvery: 3.6, doors, reflect: 0.55, tile: 1.6 });
    this.doors = room.doors;
    kit.shadowBudget = 2;

    // ── 가운데: 웨이퍼 무대 + 나선 연표 길 ──
    const sc = buildSculpture(kit.bright);
    this.sculpture = sc;
    kit.station({
      id: 'timeline',
      title: TEXT.timelineTitle,
      pos: [0, 0],
      object: sc.object,
      pedestal: 'none',
      size: WAFER_R,
      collide: WAFER_R + 0.45,
      reach: WAFER_R + 2.4,
      bubbleY: 2.2,
      spot: false,
      verb: TEXT.wafer.verb,
      experience: new TimelineExperience(this)
    });
    // 조형물 위 매단 빛 고리
    const haloY = H + 0.9;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.05, 10, 128), emissive(LEE_LOBBY_COLOR, kit.bright ? 1.6 : 3.4));
    halo.rotation.x = Math.PI / 2;
    halo.position.y = haloY;
    kit.root.add(halo);
    this.halo = halo;
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.11, 10, 128), kit.bright ? new THREE.MeshStandardMaterial({ color: 0x2a3350, metalness: 0.7, roughness: 0.35 }) : darkMetal({ color: 0x141a2c }));
    halo2.rotation.x = Math.PI / 2;
    halo2.position.y = haloY + 0.1;
    const wires = new THREE.Group();
    wires.add(halo2);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.3;
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, H + 5.5 - haloY - 0.4, 6), halo2.material as THREE.Material);
      wire.position.set(Math.cos(a) * 3.0, (haloY + H + 5.5) / 2 - 0.1, Math.sin(a) * 3.0);
      wires.add(wire);
    }
    mergeStatic(wires);
    kit.root.add(wires);
    if (!kit.bright) {
      const cone = lightCone(haloY - WAFER_TOP, 3.4, 0xffe2b0, 0.05, 2.95);
      cone.position.y = haloY - 0.05;
      cone.layers.set(LAYER_NO_REFLECT);
      kit.root.add(cone);
    }
    kit.spot({ target: [0, 1.6, 0], from: [4, H + 2.5, 5.5], intensity: 320, angle: 0.5, shadow: true, cone: false });
    kit.spot({ target: [0, 2.2, 0], from: [-5.5, H + 2, -3.5], intensity: 160, angle: 0.48, color: 0xdfe8ff, cone: false });

    // ── 문 옆 미니어처(한 묶음으로 합침) ──
    const dm = new THREE.Group();
    const P = new Pal();
    const pedM = kit.bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, roughness: 0.5 }) : darkMetal({ color: 0x161c2e, rough: 0.25 });
    LEE_HALLS.forEach((h, i) => {
      const a = doorAngle(i) - 0.2;
      const rr = R - 1.25;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      const ped = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.85, 48), pedM);
      base.position.y = 0.425;
      base.castShadow = base.receiveShadow = true;
      ped.add(base);
      const glowM = emissive(h.color, 4);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.012, 6, 64), glowM);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.845;
      ped.add(rim);
      const foot = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.012, 6, 64), glowM);
      foot.rotation.x = Math.PI / 2;
      foot.position.y = 0.04;
      ped.add(foot);
      const m = DOOR_MINI[h.id as LeeHallId](h.color, P);
      const box = new THREE.Box3().setFromObject(m.object);
      const span = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
      m.object.scale.multiplyScalar(Math.min(1.25, 1.05 / span));
      m.object.position.y = 0.85;
      m.object.rotation.y = -a + Math.PI / 2 + 0.6;
      ped.add(m.object);
      ped.position.set(x, 0, z);
      dm.add(ped);
      this.minis.push(m);
      kit.collider.addCircle(x, z, 0.72);
      const pool = lightPool(1.3, h.color, 0.35);
      pool.position.set(x, 0.013, z);
      kit.root.add(pool);
      if (kit.quality === 'high') kit.spot({ target: [x, 1.2, z], from: [x * 0.86, H - 0.2, z * 0.86], color: 0xfff4e6, intensity: 55, angle: 0.24, cone: true, coneOpacity: 0.07 });
    });
    mergeStatic(dm);
    kit.root.add(dm);

    // ── 북쪽 벽: 삼성 회사 지도 ──
    const map = buildCompanyTree({ R, angle: MAP_ANGLE, width: 7.4, y: 3.05, halls: LEE_HALLS, lobbyColor: LEE_LOBBY_COLOR, bright: kit.bright, data: COMPANY_MAP });
    this.map = map;
    const mz = Math.sin(MAP_ANGLE) * (R - 3.6);
    const mx = Math.cos(MAP_ANGLE) * (R - 3.6);
    const mapHolder = new THREE.Group();
    mapHolder.add(map.object);
    map.object.position.x -= mx;
    map.object.position.z -= mz;
    kit.station({
      id: 'map',
      title: COMPANY_MAP.title,
      pos: [mx, mz],
      object: mapHolder,
      pedestal: 'none',
      size: 0.8,
      collide: 0,
      reach: 2.6,
      bubbleY: 1.9,
      spot: false,
      verb: MAP_TEXT.verb,
      experience: new MapExperience(this)
    });
    for (const dx of [-2.6, 0, 2.6]) {
      const a = MAP_ANGLE + dx / (R - 0.5);
      const fx = Math.cos(a) * (R - 0.6);
      const fz = Math.sin(a) * (R - 0.6);
      kit.spot({ target: [fx, map.y, fz], from: [Math.cos(a) * (R - 4.5), H - 0.2, Math.sin(a) * (R - 4.5)], intensity: 45, angle: 0.42, color: 0xfff1dc, cone: false });
    }

    // ── 문 사이 벽: 두 사람이 한 말(지도 양옆 칸과 안내 벽판 양옆은 비운다) ──
    const gaps = QUOTE_GAP_ORDER.map((k) => EXIT_ANGLE + (k + 0.5) * SLOT).filter((a) => {
      const d = Math.abs(Math.atan2(Math.sin(a - MAP_ANGLE), Math.cos(a - MAP_ANGLE)));
      return d > SLOT * 0.6;
    });
    const wallQuotes = wallQuoteLines();
    this.quoteWall = quoteWall(gaps, WALL_QUOTES, R - 0.2, kit.bright, wallQuotes, LOBBY_TEXT, CONTENT.quoteColor, (q) => WALL_KICKER[(q as LeeQuote).who]);
    kit.root.add(this.quoteWall.object);

    // ── 9번 칸 벽: 박물관 안내 벽판 ──
    {
      const board = panelMesh({ title: TEXT.sign.title, body: TEXT.sign.body, kicker: TEXT.sign.kicker, color: LEE_LOBBY_COLOR, width: 3.0, ratio: 0.6 });
      const a = SIGN_ANGLE;
      board.position.set(Math.cos(a) * (R - 0.22), 2.6, Math.sin(a) * (R - 0.22));
      board.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
      kit.root.add(board);
      kit.spot({ target: [Math.cos(a) * (R - 0.3), 2.6, Math.sin(a) * (R - 0.3)], from: [Math.cos(a) * (R - 4), H - 0.3, Math.sin(a) * (R - 4)], intensity: 40, angle: 0.4, color: 0xfff1dc, cone: false });
    }

    // ── 입구 조작법 안내판 ──
    {
      const k = new THREE.Group();
      const board = panelMesh({ title: TEXT.controls.title, body: TEXT.controls.body, kicker: TEXT.controls.kicker, color: LEE_LOBBY_COLOR, width: 2.0, ratio: 0.66 });
      board.position.y = 1.55;
      k.add(board);
      const legM = darkMetal();
      for (const sx of [-0.75, 0.75]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), legM);
        leg.position.set(sx, 0.45, -0.03);
        k.add(leg);
      }
      const x = -6.4;
      const z = R - 6.2;
      const rot = 0.95;
      k.position.set(x, 0, z);
      k.rotation.y = rot;
      kit.root.add(k);
      kit.collider.addBox(x, z, 1.05, 0.15, rot);
    }

    // ── 안내 로봇 ──
    const robot = guideRobot();
    this.minis.push(robot);
    robot.object.rotation.y = Math.PI * 0.85;
    kit.spot({ target: [3.6, 0.9, R - 5.6], from: [2.6, H - 0.4, R - 3.6], intensity: 70, angle: 0.22, cone: true, coneOpacity: 0.06 });
    kit.talk({ id: 'guide', title: TEXT.robotName, pos: [3.6, R - 5.6], object: robot.object, collide: 0.45, reach: 2.4, experience: new GuideExperience(this, robot.object), bubbleY: 1.7 });

    // ── 떠다니는 빛 먼지(어두운 전시장만) ──
    this.dust = new Particles({ count: 120, kind: 'glow', color: 0xffe2b0, life: [6, 11], size: [0.05, 0.03], rate: 14, velocity: [0, 0.1, 0], spread: 0.08, gravity: 0, drag: 0.05, radius: 11, opacity: 0.7 });
    this.dust.position.set(0, 1.5, 0);
    kit.root.add(this.dust);
    this.dust.burst(90, 0.3);
    this.dust.visible = !kit.bright;

    kit.spawn(0, R - 4.3, Math.PI);
  }

  /** from(바닥) → 문 앞까지 빛 점 길 + 문 앞 빛 웅덩이. 만든 것은 group 아래에 */
  lightDoor(group: THREE.Group, door: Door, from: THREE.Vector3, color: number): { path: FlowDots; pulse: THREE.Mesh } {
    const f = door.front;
    const to = new THREE.Vector3(f.x, 0.06, f.z);
    const mid = from.clone().add(to).multiplyScalar(0.5);
    const out = mid.clone().setY(0);
    if (out.lengthSq() < 0.01) out.set(-(to.z - from.z), 0, to.x - from.x);
    out.normalize().multiplyScalar(Math.max(mid.length(), WAFER_R + 1.6));
    out.y = 0.06;
    const path = new FlowDots(new THREE.CatmullRomCurve3([from, out, to]), { count: 46, color, size: 0.16, speed: 3 });
    group.add(path);
    const pulse = lightPool(2.2, color, 0.9);
    pulse.position.set(f.x, 0.02, f.z);
    group.add(pulse);
    return { path, pulse };
  }

  /** 안내 로봇: 플레이어 → 관 문까지 빛 점 길(14초) */
  guideTo(id: string): void {
    const kit = this.kit;
    const door = this.doors.find((d) => d.spec.to === id);
    if (!kit || !door) return;
    this.clearGuide();
    const p = kit.playerPos();
    const from = new THREE.Vector3(p.x, 0.08, p.z);
    const to = new THREE.Vector3(door.front.x, 0.08, door.front.z);
    const pts = [from];
    const mid = from.clone().add(to).multiplyScalar(0.5);
    if (mid.length() < WAFER_R + 1.2) {
      const side = mid.lengthSq() < 0.01 ? new THREE.Vector3(-(to.z - from.z), 0, to.x - from.x).normalize() : mid.clone().normalize();
      pts.push(side.multiplyScalar(WAFER_R + 1.8).setY(0.08));
    }
    pts.push(to);
    const hall = LEE_HALLS.find((h) => h.id === id);
    const dots = new FlowDots(new THREE.CatmullRomCurve3(pts), { count: 70, color: hall?.color ?? 0xffffff, size: 0.2, speed: 3.2 });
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
    this.sculpture?.tick(t);
    this.dust?.update(dt);
    if (this.halo) (this.halo.material as THREE.MeshStandardMaterial).emissiveIntensity = (this.kit?.bright ? 1.6 : 3.4) * (0.9 + Math.sin(t * 0.8) * 0.1);
    if (this.guide) {
      this.guide.dots.update(dt);
      if (t > this.guide.until) this.clearGuide();
    }
  }

  dispose(): void {
    this.clearGuide();
    this.minis = [];
    this.quoteWall = null;
    this.map = null;
    this.sculpture = null;
    this.halo = null;
    this.kit = null;
  }
}

export function createLeeLobby(): Hall {
  return new LeeLobby();
}

/** 다른 파일에서 쓸 수 있게(촬영·검증) */
export { LEE_NAVY };
