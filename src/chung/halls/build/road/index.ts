// 건설관 — 길과 터널 구역(x −34~−20): 길 단면 쌓기(크게), 걸어 들어가는 터널, 경부고속도로 큰 벽화(노선 지도는 코드로 그림),
// 실물 크기 건설 장비(롤러·덤프트럭·굴착기), 바닥 색 구획. 소양강댐 큰 벽화(북쪽 벽, 댐 구역 위)도 여기서 만든다.
import * as THREE from 'three';
import { WALL_DECOR_FRONT } from '../../../../musk/kit/room';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { TEXT } from '../data';
import { X_ROAD0, D, mural, wrapLines, light, mergeLabelPlanes, type Ctx, type Zone } from '../common';
import { buildLayers } from './layers';
import { buildTunnel } from './tunnel';
import { bigDumpTruck, bigExcavator, bigRoller } from './machines';

type LL = [number, number];

/**
 * 한반도 해안선(경도, 위도) — src/chung/koreaMap.ts 의 COAST 좌표를 옮겨 왔다(그 파일은 로비 것이라 고치지 않는다).
 * 압록강 하구에서 시계 방향. 지도에서는 위도 33~38.9 만 잘라 보인다.
 */
const COAST: LL[] = [
  [124.33, 39.98], [124.9, 40.45], [125.65, 40.84], [126.42, 41.25], [126.92, 41.78], [127.55, 41.44], [128.18, 41.41], [128.08, 41.99],
  [128.92, 42.09], [129.77, 42.52], [130.03, 42.97], [130.69, 42.29], [130.2, 42.15], [129.79, 41.78], [129.74, 41.14], [129.72, 40.85],
  [129.3, 40.7], [128.8, 40.41], [128.27, 40.08], [127.85, 39.91], [127.49, 39.67], [127.25, 39.37], [127.43, 39.18], [127.53, 39.34],
  [127.6, 39.19], [127.83, 38.97], [128.1, 38.77], [128.35, 38.53], [128.42, 38.45],
  [128.49, 38.36], [128.55, 38.27], [128.6, 38.19], [128.65, 38.1], [128.72, 38.01], [128.79, 37.93], [128.86, 37.85], [128.93, 37.77],
  [129.0, 37.7], [129.06, 37.62], [129.11, 37.54], [129.16, 37.46], [129.22, 37.38], [129.28, 37.29], [129.33, 37.2], [129.36, 37.1],
  [129.39, 37.0], [129.42, 36.9], [129.44, 36.8], [129.45, 36.7], [129.43, 36.6], [129.41, 36.5], [129.4, 36.4], [129.39, 36.3],
  [129.38, 36.2], [129.41, 36.12], [129.38, 36.07], [129.36, 36.02], [129.42, 36.0], [129.49, 36.04], [129.57, 36.08], [129.57, 36.02],
  [129.55, 35.95], [129.52, 35.87], [129.49, 35.79], [129.47, 35.71], [129.46, 35.63], [129.45, 35.56], [129.44, 35.49], [129.4, 35.47],
  [129.37, 35.51], [129.35, 35.47], [129.37, 35.41], [129.36, 35.35], [129.3, 35.29], [129.24, 35.23], [129.17, 35.16], [129.1, 35.12],
  [129.06, 35.07], [129.0, 35.06], [128.95, 35.06],
  [128.88, 35.04], [128.82, 35.05], [128.75, 35.11], [128.67, 35.09], [128.6, 35.14], [128.57, 35.2], [128.53, 35.12], [128.47, 35.06],
  [128.43, 34.99], [128.42, 34.92], [128.44, 34.84], [128.38, 34.86], [128.32, 34.92], [128.26, 34.96], [128.18, 34.93], [128.1, 35.0],
  [128.03, 34.95], [127.96, 34.99], [127.87, 35.01], [127.78, 34.97], [127.7, 34.93], [127.65, 34.86], [127.7, 34.79], [127.74, 34.71],
  [127.76, 34.63], [127.69, 34.62], [127.63, 34.68], [127.58, 34.75], [127.52, 34.83], [127.45, 34.84], [127.39, 34.79], [127.41, 34.71],
  [127.46, 34.62], [127.48, 34.53], [127.42, 34.48], [127.35, 34.51], [127.28, 34.58], [127.22, 34.65], [127.15, 34.71], [127.08, 34.68],
  [127.02, 34.61], [126.95, 34.56], [126.87, 34.52], [126.8, 34.58], [126.76, 34.5], [126.72, 34.43], [126.66, 34.37], [126.6, 34.33],
  [126.53, 34.3], [126.49, 34.37], [126.44, 34.45], [126.41, 34.53], [126.39, 34.62], [126.4, 34.7], [126.37, 34.79],
  [126.3, 34.86], [126.29, 34.95], [126.34, 35.03], [126.42, 35.08], [126.43, 35.18], [126.41, 35.28], [126.45, 35.37], [126.49, 35.45],
  [126.56, 35.52], [126.62, 35.57], [126.53, 35.59], [126.47, 35.64], [126.5, 35.71], [126.55, 35.79], [126.59, 35.88], [126.63, 35.96],
  [126.72, 36.01], [126.64, 36.05], [126.58, 36.12], [126.55, 36.2], [126.53, 36.29], [126.52, 36.38], [126.52, 36.47], [126.5, 36.56],
  [126.47, 36.65], [126.42, 36.64], [126.39, 36.57], [126.38, 36.49], [126.38, 36.41], [126.33, 36.44], [126.3, 36.51], [126.27, 36.58],
  [126.21, 36.65], [126.14, 36.73], [126.12, 36.81], [126.14, 36.89], [126.18, 36.95], [126.24, 37.0], [126.31, 36.99], [126.37, 36.9],
  [126.43, 36.93], [126.44, 37.0], [126.52, 37.03], [126.61, 36.99], [126.7, 36.96], [126.79, 36.94], [126.88, 36.93], [126.84, 37.0],
  [126.76, 37.04], [126.7, 37.1], [126.67, 37.18], [126.7, 37.26], [126.72, 37.33], [126.65, 37.38], [126.6, 37.44], [126.62, 37.52],
  [126.58, 37.6], [126.6, 37.68], [126.64, 37.75],
  [126.56, 37.81], [126.46, 37.84], [126.36, 37.83], [126.25, 37.8], [126.14, 37.78], [126.03, 37.8], [125.94, 37.8], [125.86, 37.87],
  [125.8, 37.95], [125.72, 38.03], [125.66, 37.95], [125.62, 37.86], [125.57, 37.78], [125.5, 37.72], [125.41, 37.74], [125.31, 37.79],
  [125.2, 37.84], [125.08, 37.86], [124.97, 37.92], [124.87, 37.99], [124.8, 38.06], [124.76, 38.13],
  [124.84, 38.2], [124.93, 38.28], [125.03, 38.36], [125.13, 38.44], [125.22, 38.52], [125.3, 38.6], [125.38, 38.67], [125.5, 38.71],
  [125.39, 38.76], [125.33, 38.83], [125.3, 38.92], [125.31, 39.02], [125.36, 39.12], [125.42, 39.22], [125.47, 39.32], [125.49, 39.43],
  [125.46, 39.53], [125.38, 39.6], [125.28, 39.65], [125.17, 39.68], [125.05, 39.7], [124.93, 39.71], [124.8, 39.74], [124.68, 39.77],
  [124.58, 39.82], [124.49, 39.87], [124.41, 39.92]
];
const ISLANDS: LL[][] = [
  [[126.41, 37.72], [126.47, 37.78], [126.54, 37.76], [126.55, 37.69], [126.52, 37.62], [126.45, 37.6], [126.4, 37.65]],
  [[128.5, 34.98], [128.58, 35.02], [128.66, 34.99], [128.72, 34.92], [128.73, 34.83], [128.68, 34.75], [128.6, 34.71], [128.54, 34.77], [128.51, 34.86]],
  [[127.85, 34.9], [127.95, 34.92], [128.04, 34.88], [128.06, 34.8], [128.0, 34.73], [127.92, 34.7], [127.85, 34.75], [127.83, 34.83]],
  [[126.13, 34.52], [126.22, 34.56], [126.31, 34.54], [126.35, 34.47], [126.3, 34.39], [126.2, 34.36], [126.12, 34.4], [126.1, 34.47]],
  [[126.66, 34.36], [126.74, 34.37], [126.8, 34.32], [126.76, 34.27], [126.68, 34.28]],
  [
    [126.16, 33.29], [126.19, 33.36], [126.25, 33.42], [126.32, 33.46], [126.41, 33.49], [126.52, 33.52], [126.63, 33.54], [126.73, 33.56],
    [126.83, 33.55], [126.91, 33.5], [126.95, 33.46], [126.92, 33.41], [126.86, 33.34], [126.77, 33.3], [126.67, 33.26], [126.56, 33.24],
    [126.45, 33.23], [126.35, 33.22], [126.26, 33.2], [126.2, 33.23]
  ]
];
/** 경부고속도로(서울 양재 → 수원 → 천안 → 청주 → 대전 → 옥천 → 영동 → 김천 → 구미 → 대구 → 영천 → 경주 → 언양 → 양산 → 부산) — koreaMap.ts 와 같은 좌표 */
const ROUTE: LL[] = [
  [127.04, 37.47], [127.07, 37.38], [127.08, 37.27], [127.07, 37.16], [127.1, 36.98], [127.15, 36.81], [127.27, 36.71], [127.38, 36.6],
  [127.42, 36.45], [127.45, 36.36], [127.58, 36.3], [127.76, 36.19], [127.95, 36.15], [128.12, 36.12], [128.34, 36.11], [128.42, 36.0],
  [128.53, 35.92], [128.65, 35.88], [128.8, 35.92], [128.94, 35.96], [129.07, 35.9], [129.2, 35.84], [129.17, 35.7], [129.12, 35.57],
  [129.08, 35.45], [129.04, 35.34], [129.07, 35.25]
];
/** 도시(서울·대전·대구·부산) — 노선 위의 점 */
const CITIES: { ll: LL; side: 1 | -1 }[] = [
  { ll: [127.04, 37.47], side: -1 },
  { ll: [127.42, 36.36], side: -1 },
  { ll: [128.6, 35.87], side: -1 },
  { ll: [129.07, 35.18], side: 1 }
];
/** 노선을 나눈 구간(색) 경계 — ROUTE 점 번호 */
const SEG_BREAKS = [0, 5, 9, 13, 17, 21, 26];
const SEG_COLORS = ['#f5c518', '#ff8a4a', '#6fc3ff', '#8de07a', '#e08af0', '#ffe27a'];

function drawExpressway(g: CanvasRenderingContext2D, W: number, H: number): void {
  const E = TEXT.expressway;
  // 바탕
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#121823');
  bg.addColorStop(1, '#0a0e15');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#f5c518aa';
  g.lineWidth = 6;
  roundRect(g, 6, 6, W - 12, H - 12, 30);
  g.stroke();
  // ── 지도(왼쪽) ──
  const mx = 40;
  const my = 40;
  const mw = W * 0.46;
  const mh = H - 80;
  const lat0 = 36.0;
  const kx = Math.cos((lat0 * Math.PI) / 180);
  const LON0 = 124.7;
  const LON1 = 130.0;
  const LAT0 = 33.0;
  const LAT1 = 38.75;
  const s = Math.min(mw / ((LON1 - LON0) * kx), mh / (LAT1 - LAT0));
  const ox = mx + (mw - (LON1 - LON0) * kx * s) / 2;
  const oy = my + (mh - (LAT1 - LAT0) * s) / 2;
  const P = ([lon, lat]: LL): [number, number] => [ox + (lon - LON0) * kx * s, oy + (LAT1 - lat) * s];
  g.save();
  g.beginPath();
  roundRect(g, mx, my, mw, mh, 22);
  g.clip();
  const sea = g.createLinearGradient(0, my, 0, my + mh);
  sea.addColorStop(0, '#163452');
  sea.addColorStop(1, '#0e2440');
  g.fillStyle = sea;
  g.fillRect(mx, my, mw, mh);
  // 위선·경선(1도마다)
  g.strokeStyle = 'rgba(160,190,220,0.12)';
  g.lineWidth = 2;
  for (let lon = 125; lon <= 130; lon++) {
    const [a] = P([lon, LAT0]);
    g.beginPath();
    g.moveTo(a, my);
    g.lineTo(a, my + mh);
    g.stroke();
  }
  for (let lat = 33; lat <= 38; lat++) {
    const [, b] = P([LON0, lat]);
    g.beginPath();
    g.moveTo(mx, b);
    g.lineTo(mx + mw, b);
    g.stroke();
  }
  const land = (pts: LL[]): void => {
    g.beginPath();
    pts.forEach((p, i) => {
      const [a, b] = P(p);
      if (i) g.lineTo(a, b);
      else g.moveTo(a, b);
    });
    g.closePath();
    g.fillStyle = '#d9d2c2';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#f4efe4';
    g.lineJoin = 'round';
    g.stroke();
  };
  land(COAST);
  ISLANDS.forEach(land);
  // 노선(구간마다 색) — 밑줄(어두운 테) 먼저
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = '#1b2230';
  g.lineWidth = 26;
  g.beginPath();
  ROUTE.forEach((p, i) => {
    const [a, b] = P(p);
    if (i) g.lineTo(a, b);
    else g.moveTo(a, b);
  });
  g.stroke();
  for (let k = 0; k < SEG_BREAKS.length - 1; k++) {
    g.strokeStyle = SEG_COLORS[k % SEG_COLORS.length]!;
    g.lineWidth = 16;
    g.beginPath();
    for (let i = SEG_BREAKS[k]!; i <= SEG_BREAKS[k + 1]!; i++) {
      const [a, b] = P(ROUTE[i]!);
      if (i === SEG_BREAKS[k]) g.moveTo(a, b);
      else g.lineTo(a, b);
    }
    g.stroke();
  }
  // 도시
  g.font = `800 50px ${FONT}`;
  g.textBaseline = 'middle';
  CITIES.forEach((c, i) => {
    const [a, b] = P(c.ll);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(a, b, 15, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = '#10141c';
    g.stroke();
    const label = E.cities[i]!;
    g.textAlign = c.side > 0 ? 'left' : 'right';
    const tx = a + c.side * 30;
    const tw = g.measureText(label).width;
    g.fillStyle = 'rgba(10,14,20,0.78)';
    roundRect(g, c.side > 0 ? tx - 12 : tx - tw - 12, b - 34, tw + 24, 68, 14);
    g.fill();
    g.fillStyle = '#ffffff';
    g.fillText(label, tx, b + 2);
  });
  g.restore();
  g.font = `600 34px ${FONT}`;
  g.fillStyle = '#c9d3e2';
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillText(E.mapNote, mx + 22, my + mh - 24);
  // ── 글(오른쪽) ──
  const tx = mx + mw + 70;
  const tw = W - tx - 60;
  let y = 104;
  g.fillStyle = '#f5c518';
  g.fillRect(tx - 30, 60, 12, 140);
  g.font = `700 48px ${FONT}`;
  g.fillText(E.kicker, tx, y);
  y += 104;
  g.font = `900 96px ${FONT}`;
  g.fillStyle = '#ffffff';
  for (const l of wrapLines(g, E.title, tw)) {
    g.fillText(l, tx, y);
    y += 104;
  }
  g.font = `500 42px ${FONT}`;
  g.fillStyle = '#c9d3e2';
  for (const l of wrapLines(g, E.body, tw)) {
    g.fillText(l, tx, y);
    y += 58;
  }
  // 숫자 세 칸
  y += 24;
  const stats: [string, string][] = [[E.km, E.statCaps[0]!], [E.period, E.statCaps[1]!], [E.cost, E.statCaps[2]!]];
  const bw = (tw - 40) / 3;
  stats.forEach(([big, cap], i) => {
    const bx = tx + i * (bw + 20);
    g.fillStyle = 'rgba(245,197,24,0.12)';
    roundRect(g, bx, y, bw, 196, 20);
    g.fill();
    g.strokeStyle = 'rgba(245,197,24,0.6)';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#f5c518';
    let fs = 64;
    g.font = `900 ${fs}px ${FONT}`;
    while (g.measureText(big).width > bw - 28 && fs > 30) g.font = `900 ${(fs -= 2)}px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(big, bx + bw / 2, y + 96);
    g.fillStyle = '#e6ebf2';
    g.font = `600 30px ${FONT}`;
    const lines = wrapLines(g, cap, bw - 30);
    lines.forEach((l, k) => g.fillText(l, bx + bw / 2, y + 146 + k * 36));
  });
  g.textAlign = 'left';
  y += 256;
  // 구간 나누기 설명(색 띠)
  g.font = `700 42px ${FONT}`;
  g.fillStyle = '#ffffff';
  g.fillText(E.legend, tx, y);
  y += 40;
  const segW = tw / SEG_COLORS.length;
  SEG_COLORS.forEach((col, i) => {
    g.fillStyle = col;
    roundRect(g, tx + i * segW + 4, y, segW - 8, 26, 10);
    g.fill();
  });
  y += 72;
  g.font = `500 36px ${FONT}`;
  g.fillStyle = '#c9d3e2';
  for (const l of wrapLines(g, E.note, tw)) {
    g.fillText(l, tx, y);
    y += 50;
  }
  g.font = `500 30px ${FONT}`;
  g.fillStyle = '#93a0b4';
  for (const l of wrapLines(g, E.segNote, tw)) {
    g.fillText(l, tx, y);
    y += 42;
  }
}

/** 소양강댐 큰 벽화: 사력댐 단면(암석 · 필터층 · 심벽, 저수지 물, 심벽 앞에서 멈추는 스민 물) + 값 */
function drawSoyang(g: CanvasRenderingContext2D, W: number, H: number): void {
  const S = TEXT.soyang;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#121a26');
  bg.addColorStop(1, '#0a0f17');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#6fc3ffaa';
  g.lineWidth = 6;
  roundRect(g, 6, 6, W - 12, H - 12, 30);
  g.stroke();
  // 제목
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.fillStyle = '#6fc3ff';
  g.fillRect(48, 52, 12, 130);
  g.font = `700 46px ${FONT}`;
  g.fillText(S.kicker, 84, 96);
  g.font = `900 92px ${FONT}`;
  g.fillStyle = '#ffffff';
  g.fillText(S.title, 84, 190);
  g.font = `500 40px ${FONT}`;
  g.fillStyle = '#c9d3e2';
  let y = 252;
  for (const l of wrapLines(g, S.body, W * 0.5)) {
    g.fillText(l, 84, y);
    y += 56;
  }
  // 값 네 칸(오른쪽 위)
  const bx0 = W * 0.58;
  const bw = (W - bx0 - 60 - 30) / 2;
  S.stats.forEach(([big, cap], i) => {
    const bx = bx0 + (i % 2) * (bw + 30);
    const by = 56 + Math.floor(i / 2) * 150;
    g.fillStyle = 'rgba(111,195,255,0.12)';
    roundRect(g, bx, by, bw, 130, 18);
    g.fill();
    g.fillStyle = '#6fc3ff';
    let fs = 60;
    g.font = `900 ${fs}px ${FONT}`;
    while (g.measureText(big).width > bw - 46 && fs > 30) g.font = `900 ${(fs -= 2)}px ${FONT}`;
    g.fillText(big, bx + 26, by + 74);
    g.fillStyle = '#e6ebf2';
    g.font = `600 32px ${FONT}`;
    g.fillText(cap, bx + 26, by + 114);
  });
  // ── 단면 ──
  const baseY = H - 120;
  const topY = Math.max(y + 60, 420);
  const cx = W * 0.53;
  const hw = W * 0.33;
  const hh = baseY - topY;
  const poly = (pts: [number, number][], col: string): void => {
    g.beginPath();
    pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
    g.closePath();
    g.fillStyle = col;
    g.fill();
  };
  // 땅(바닥 띠)
  g.fillStyle = '#3b3328';
  g.fillRect(40, baseY, W - 80, 60);
  // 저수지 물(왼쪽, 위쪽 비탈에 닿는다)
  const wl = topY + hh * 0.12;
  const xu = (yy: number): number => cx - hw + ((hw - 0.05 * hw) * (baseY - yy)) / hh;
  poly([[60, wl], [xu(wl), wl], [cx - hw, baseY], [60, baseY]], 'rgba(47,143,255,0.55)');
  g.strokeStyle = '#7ad6ff';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(60, wl);
  g.lineTo(xu(wl), wl);
  g.stroke();
  // 암석(바깥) · 필터층 · 심벽
  const top = 0.05 * hw;
  poly([[cx - hw, baseY], [cx + hw, baseY], [cx + top, topY], [cx - top, topY]], '#8a8272');
  poly([[cx - 0.3 * hw, baseY], [cx + 0.3 * hw, baseY], [cx + 0.05 * hw, topY], [cx - 0.05 * hw, topY]], '#d8bd86');
  poly([[cx - 0.15 * hw, baseY], [cx + 0.15 * hw, baseY], [cx + 0.025 * hw, topY], [cx - 0.025 * hw, topY]], '#5d4129');
  // 암석 결(돌 무늬 점)
  let seed = 3;
  const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 520; i++) {
    const u = rnd();
    const v = rnd();
    const yy = topY + v * hh;
    const half = top + (hw - top) * v;
    const xx = cx + (u * 2 - 1) * half;
    if (Math.abs(xx - cx) < 0.3 * hw * (0.2 + 0.8 * v) + 6) continue;
    g.fillStyle = rnd() < 0.5 ? 'rgba(60,55,45,0.55)' : 'rgba(190,182,165,0.5)';
    g.beginPath();
    g.ellipse(xx, yy, 6 + rnd() * 10, 4 + rnd() * 6, rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }
  // 스민 물(점선): 저수지 쪽 비탈 → 필터층 → 심벽 앞에서 멈춤
  g.setLineDash([16, 14]);
  g.strokeStyle = '#7ad6ff';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(xu(wl) + 8, wl + 14);
  g.quadraticCurveTo(cx - 0.4 * hw, baseY - hh * 0.35, cx - 0.12 * hw, baseY - hh * 0.22);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#7ad6ff';
  g.beginPath();
  g.arc(cx - 0.12 * hw, baseY - hh * 0.22, 10, 0, Math.PI * 2);
  g.fill();
  // 이름표
  const label = (t: string, x: number, yy: number, col = '#ffffff', align: CanvasTextAlign = 'center'): void => {
    g.font = `800 44px ${FONT}`;
    const w = g.measureText(t).width;
    g.fillStyle = 'rgba(10,14,20,0.8)';
    const x0 = align === 'center' ? x - w / 2 : align === 'left' ? x : x - w;
    roundRect(g, x0 - 16, yy - 38, w + 32, 60, 14);
    g.fill();
    g.fillStyle = col;
    g.textAlign = align;
    g.fillText(t, x, yy + 6);
    g.textAlign = 'left';
  };
  label(S.layers[2]!, cx + 0.62 * hw, baseY - hh * 0.25);
  g.strokeStyle = '#ffe9b8';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(cx + 0.3 * hw - 14, topY + hh * 0.25 - 4);
  g.lineTo(cx + 0.1 * hw, topY + hh * 0.36);
  g.stroke();
  label(S.layers[1]!, cx + 0.3 * hw, topY + hh * 0.25, '#ffe9b8', 'left');
  label(S.layers[0]!, cx + 0.06 * hw, topY - 40, '#ffd6a8', 'left');
  label(S.water, 180, wl + 90, '#bfe6ff');
  g.font = `600 34px ${FONT}`;
  g.fillStyle = '#7ad6ff';
  g.fillText(S.seep, cx - 0.98 * hw, baseY + 46);
  // 높이 표시
  g.strokeStyle = '#ffffff';
  g.lineWidth = 3;
  const hx = cx + hw + 40;
  g.beginPath();
  g.moveTo(hx, topY);
  g.lineTo(hx, baseY);
  g.moveTo(hx - 14, topY);
  g.lineTo(hx + 14, topY);
  g.moveTo(hx - 14, baseY);
  g.lineTo(hx + 14, baseY);
  g.stroke();
  g.font = `900 46px ${FONT}`;
  g.fillStyle = '#ffffff';
  g.fillText(S.height, hx + 22, (topY + baseY) / 2 + 16);
  g.font = `500 28px ${FONT}`;
  g.fillStyle = '#93a0b4';
  g.textAlign = 'right';
  g.fillText(S.note, W - 50, H - 26);
  g.textAlign = 'left';
}

/** 바닥 색 구획(길 구역·장비 길·댐 구역)과 바닥 글자. 한 장의 캔버스 판(그리기 1번) */
function floorZones(c: Ctx): void {
  const x0 = X_ROAD0 + 0.2;
  const x1 = -6.2;
  const z0 = -D / 2 + 0.2;
  const z1 = D / 2 - 0.2;
  const PX = 40; // 1 m = 40 px
  const cw = Math.round((x1 - x0) * PX);
  const ch = Math.round((z1 - z0) * PX);
  const cv = document.createElement('canvas');
  cv.width = cw;
  cv.height = ch;
  const g = cv.getContext('2d')!;
  const X = (x: number): number => (x - x0) * PX;
  const Z = (z: number): number => (z - z0) * PX;
  const bright = c.bright;
  // 길 구역: 따뜻한 흙빛
  g.fillStyle = bright ? 'rgba(196,160,110,0.22)' : 'rgba(150,110,60,0.18)';
  g.fillRect(X(x0), 0, X(-20.4) - X(x0), ch);
  // 댐 구역: 물빛
  g.fillStyle = bright ? 'rgba(110,170,220,0.2)' : 'rgba(60,130,200,0.16)';
  g.fillRect(X(-18.2), 0, X(x1) - X(-18.2), ch);
  // 장비가 선 길(아스팔트 띠 + 노란 가장자리 + 흰 점선)
  const ax0 = X(-21.9);
  const ax1 = X(-18.5);
  g.fillStyle = bright ? 'rgba(52,55,61,0.82)' : 'rgba(40,42,48,0.9)';
  g.fillRect(ax0, Z(-3.4), ax1 - ax0, Z(15.2) - Z(-3.4));
  g.fillStyle = '#f2c230';
  g.fillRect(ax0 + 6, Z(-3.4), 7, Z(15.2) - Z(-3.4));
  g.fillRect(ax1 - 13, Z(-3.4), 7, Z(15.2) - Z(-3.4));
  g.fillStyle = '#e8e8e0';
  for (let z = -3; z < 15; z += 1.6) g.fillRect((ax0 + ax1) / 2 - 4, Z(z), 8, 0.8 * PX);
  // 바닥 글자(구역 이름) — 남쪽에서 북쪽을 보며 읽히게(캔버스 위 = 북쪽)
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${1.1 * PX}px ${FONT}`;
  g.fillStyle = bright ? 'rgba(90,64,30,0.75)' : 'rgba(255,214,150,0.6)';
  g.fillText(TEXT.zones.road, X(-27), Z(14.6));
  g.fillStyle = bright ? 'rgba(30,80,130,0.75)' : 'rgba(150,210,255,0.6)';
  g.fillText(TEXT.zones.dam, X(-12.6), Z(10.2));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set((x0 + x1) / 2, 0.012, (z0 + z1) / 2);
  m.renderOrder = 1;
  c.kit.root.add(m);
}

/** 실물 크기 장비 세 대 + 작은 이름판 */
function machines(c: Ctx): void {
  const roller = bigRoller();
  roller.position.set(-20.2, 0, 1.4);
  roller.rotation.y = Math.PI / 2; // 앞(+x) → 북쪽(−z)
  const truck = bigDumpTruck();
  truck.position.set(-20.2, 0, 9.4);
  truck.rotation.y = Math.PI / 2;
  const exc = bigExcavator();
  exc.position.set(-16.8, 0, -12.6);
  exc.rotation.y = Math.PI; // 앞 → 서쪽(산 쪽)
  c.kit.root.add(roller, truck, exc);
  c.kit.collider.addBox(-20.2, 1.4, 1.05, 2.45);
  c.kit.collider.addBox(-20.2, 9.4, 1.3, 3.95);
  c.kit.collider.addBox(-16.85, -12.6, 2.35, 1.45);
  // 장비 조명(어두운 전시장에서 장비가 어둠에 묻히지 않게)
  light(c, [-17.4, 8.4, 9.4], [-20.2, 1.6, 9.0], { angle: 0.42, intensity: 200 });
  light(c, [-17.4, 8.4, 1.6], [-20.2, 1.4, 1.4], { angle: 0.36, intensity: 170 });
  light(c, [-13.6, 8.4, -9.6], [-17.4, 2.4, -12.4], { angle: 0.45, intensity: 200 });
  // 이름판(바닥에 세운 낮은 안내판) — 장비 옆 통로 쪽을 본다
  const M = TEXT.machines;
  const sign = (text: string, x: number, z: number, rotY: number): void => {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 180;
    const g = cv.getContext('2d')!;
    g.fillStyle = 'rgba(12,16,24,0.94)';
    roundRect(g, 0, 0, 1024, 180, 26);
    g.fill();
    g.fillStyle = '#f5c518';
    g.fillRect(0, 24, 14, 132);
    g.font = `800 64px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.textBaseline = 'middle';
    g.fillText(text, 44, 70);
    g.font = `500 34px ${FONT}`;
    g.fillStyle = '#c9d3e2';
    g.fillText(M.note, 44, 140);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.28), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    p.position.set(x, 1.05, z);
    p.rotation.set(-0.35, rotY, 0, 'YXZ');
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 8), c.M.frame);
    post.position.set(x, 0.5, z);
    c.statics.add(post);
    c.kit.root.add(p);
    signs.push(p);
  };
  const signs: THREE.Mesh[] = [];
  sign(M.roller, -18.0, 3.2, Math.PI / 2);
  sign(M.truck, -18.0, 12.4, Math.PI / 2);
  sign(M.excavator, -13.9, -12.6, Math.PI / 2);
  mergeLabelPlanes(c.kit.root, signs);
}

export function buildRoad(c: Ctx): Zone {
  const layers = buildLayers(c, [-27.4, 9.6]);
  const tunnel = buildTunnel(c, [-27, -7.2]);
  const zs: Zone[] = [layers, tunnel];
  floorZones(c);
  machines(c);
  // 서쪽 벽: 경부고속도로 큰 벽화(폭 10 m)
  const wx = X_ROAD0 + WALL_DECOR_FRONT + 0.035;
  mural(c, { w: 10.4, h: 5.8, pos: [wx, 0.6], y: 4.1, rotY: Math.PI / 2, px: 2048, draw: drawExpressway });
  // 북쪽 벽: 소양강댐 큰 벽화(댐 구역 위)
  mural(c, { w: 7.6, h: 4.3, pos: [-10.6, -D / 2 + WALL_DECOR_FRONT + 0.035], y: 3.6, rotY: 0, px: 2048, draw: drawSoyang });
  return {
    stations: zs.reduce((n, z) => n + z.stations, 0),
    update(dt, t) {
      for (const z of zs) z.update(dt, t);
    },
    dispose() {
      for (const z of zs) z.dispose();
    }
  };
}
