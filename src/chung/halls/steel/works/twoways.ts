// 제철관 — 「두 길을 견주어 보기」: 비스듬한 큰 안내 탁자(5 m). 왼쪽 고로 길(철광석 + 코크스 → 고로 → 쇳물),
// 오른쪽 전기로 길(고철 → 전기로 → 쇳물), 아래에 원료·에너지·하는 일·탄소가스 비교. 원료 카드를 고르면 그 원료가 가는 길에 불이 켜진다.
// 근거: docs/chung-text/steel.md steel-two-ways(숫자 없음, 원리만 — 값 id 없음).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots } from '../../../../musk/kit/fx';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { sfx } from '../../../../musk/kit/audio';
import { type Ctx, focusFit, canvasTex, light, rng, STEEL_COLOR2 } from '../common';
import { TEXT } from '../data';
import type { Part } from './index';

const TX = -5.6;
const TZ = -1.9;
const TW = 5.2;
const TH = 1.45;
const TOP_Y = 0.98;
const TILT = 0.2;
const PW = 2048;
const PH = Math.round((PW * TH) / TW);

/** 캔버스(px) → 월드(탁자 윗면). 탁자 윗면은 앞(+z)이 낮게 기울어 있다 */
function toWorld(px: number, py: number): THREE.Vector3 {
  const u = (px / PW - 0.5) * TW; // x
  const v = (0.5 - py / PH) * TH; // 윗면 위쪽(뒤) = +
  const y = TOP_Y + v * Math.sin(TILT) + 0.03;
  const z = TZ - v * Math.cos(TILT);
  return new THREE.Vector3(TX + u, y, z);
}

function rock(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string, edge: string, seed: number): void {
  const R = rng(seed);
  g.fillStyle = fill;
  g.strokeStyle = edge;
  g.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const a = R() * 6.28;
    const d = R() * r * 0.8;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d * 0.6;
    const rr = r * (0.38 + R() * 0.3);
    g.beginPath();
    for (let k = 0; k < 7; k++) {
      const aa = (k / 7) * 6.28;
      const q = rr * (0.7 + R() * 0.4);
      g.lineTo(x + Math.cos(aa) * q, y + Math.sin(aa) * q * 0.8);
    }
    g.closePath();
    g.fill();
    g.stroke();
  }
}

function drawTable(g: CanvasRenderingContext2D): void {
  const T = TEXT.two;
  g.fillStyle = '#0f141b';
  g.fillRect(0, 0, PW, PH);
  g.strokeStyle = '#ff7a3c';
  g.lineWidth = 8;
  g.strokeRect(6, 6, PW - 12, PH - 12);
  const lane = (x0: number, title: string, sub: string, col: string): void => {
    g.fillStyle = col + '22';
    roundRect(g, x0, 28, 960, 300, 24);
    g.fill();
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = col;
    g.font = `900 62px ${FONT}`;
    g.fillText(title, x0 + 30, 96);
    g.fillStyle = '#c9d3e2';
    g.font = `600 34px ${FONT}`;
    g.fillText(sub, x0 + 32, 142);
  };
  const L = T.table;
  lane(44, L.bf, L.bfSub, '#ff8a4a');
  lane(1044, L.eaf, L.eafSub, '#6fb4ff');
  // 아이콘 줄(왼쪽 고로 길)
  rock(g, 150, 250, 70, '#8a4a34', '#3a1c12', 3);
  g.fillStyle = '#e8d8cc';
  g.font = `800 34px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(L.ore, 150, 322);
  rock(g, 330, 250, 66, '#2a2a2e', '#000', 8);
  g.fillText(L.coke, 330, 322);
  // 고로 아이콘
  const bf = (cx: number, cy: number): void => {
    g.fillStyle = '#c3c9d1';
    g.strokeStyle = '#3a4048';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(cx - 34, cy + 66);
    g.lineTo(cx - 34, cy + 8);
    g.lineTo(cx - 58, cy - 20);
    g.lineTo(cx - 28, cy - 66);
    g.lineTo(cx + 28, cy - 66);
    g.lineTo(cx + 58, cy - 20);
    g.lineTo(cx + 34, cy + 8);
    g.lineTo(cx + 34, cy + 66);
    g.closePath();
    g.fill();
    g.stroke();
    const gr = g.createLinearGradient(0, cy - 40, 0, cy + 66);
    gr.addColorStop(0, '#6a2a1c');
    gr.addColorStop(1, '#ffb347');
    g.fillStyle = gr;
    g.fillRect(cx - 26, cy - 40, 52, 104);
  };
  bf(620, 238);
  g.fillStyle = '#e8d8cc';
  g.fillText(L.bf, 620, 322);
  // 쇳물(국자)
  const ladle = (cx: number, cy: number): void => {
    g.fillStyle = '#e0b020';
    g.beginPath();
    g.moveTo(cx - 44, cy - 28);
    g.lineTo(cx + 44, cy - 28);
    g.lineTo(cx + 32, cy + 38);
    g.lineTo(cx - 32, cy + 38);
    g.closePath();
    g.fill();
    g.fillStyle = '#ff7a1a';
    g.fillRect(cx - 40, cy - 28, 80, 12);
  };
  ladle(860, 262);
  g.fillStyle = '#e8d8cc';
  g.fillText(L.iron, 860, 322);
  // 화살표(고로 길)
  const arrow = (x0: number, x1: number, y: number, col: string): void => {
    g.strokeStyle = col;
    g.fillStyle = col;
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(x1 - 14, y);
    g.stroke();
    g.beginPath();
    g.moveTo(x1, y);
    g.lineTo(x1 - 22, y - 14);
    g.lineTo(x1 - 22, y + 14);
    g.closePath();
    g.fill();
  };
  arrow(210, 550, 190, '#ff8a4a');
  arrow(390, 550, 250, '#ff8a4a');
  arrow(690, 790, 250, '#ff8a4a');
  // 전기로 길
  rock(g, 1150, 250, 72, '#7c8590', '#2a2f36', 21);
  g.fillStyle = '#e8d8cc';
  g.fillText(L.scrap, 1150, 322);
  const eaf = (cx: number, cy: number): void => {
    g.fillStyle = '#c3c9d1';
    g.strokeStyle = '#3a4048';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(cx - 70, cy - 10);
    g.lineTo(cx + 70, cy - 10);
    g.lineTo(cx + 44, cy + 56);
    g.lineTo(cx - 44, cy + 56);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#ff9a40';
    g.fillRect(cx - 52, cy + 16, 104, 30);
    g.fillStyle = '#16181c';
    for (const dx of [-34, 0, 34]) g.fillRect(cx + dx - 7, cy - 78, 14, 78);
    g.strokeStyle = '#bfe0ff';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx - 8, cy + 8);
    g.lineTo(cx + 6, cy + 14);
    g.stroke();
  };
  eaf(1480, 240);
  g.fillStyle = '#e8d8cc';
  g.fillText(L.eaf, 1480, 322);
  ladle(1860, 262);
  g.fillStyle = '#e8d8cc';
  g.fillText(L.iron, 1860, 322);
  arrow(1240, 1380, 250, '#6fb4ff');
  arrow(1580, 1790, 250, '#6fb4ff');
  // 비교 표
  const rows = T.cmpRows;
  const y0 = 372;
  const rh = 84;
  g.textAlign = 'left';
  rows.forEach((r, i) => {
    const y = y0 + i * rh;
    g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
    g.fillRect(44, y, PW - 88, rh - 6);
    g.fillStyle = '#ffd9a0';
    g.font = `800 38px ${FONT}`;
    g.textBaseline = 'middle';
    g.fillText(r[0]!, 70, y + rh / 2 - 2);
    g.fillStyle = '#ffffff';
    g.font = `600 36px ${FONT}`;
    g.fillText(r[1]!, 300, y + rh / 2 - 2);
    g.fillText(r[2]!, 1100, y + rh / 2 - 2);
  });
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(PW / 2 - 2, 40, 4, PH - 80);
}

export function buildTwoWays(c: Ctx): Part {
  const kit = c.kit;
  const T = TEXT.two;
  const M = c.M;
  const S = c.statics;
  // 다리와 탁자
  for (const dx of [-2.3, -0.8, 0.8, 2.3]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, TOP_Y - 0.1, 0.12), M.steelDark);
    leg.position.set(TX + dx, (TOP_Y - 0.1) / 2, TZ);
    S.add(leg);
  }
  const frame = new THREE.Mesh(new THREE.BoxGeometry(TW + 0.2, 0.14, 0.14), M.steelDark);
  frame.position.set(TX, 0.4, TZ);
  S.add(frame);
  const tex = canvasTex(PW, PH, drawTable);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: c.bright ? 0.55 : 0.8, roughness: 0.4 }));
  top.rotation.x = -Math.PI / 2 + TILT;
  top.position.set(TX, TOP_Y + 0.02, TZ);
  kit.root.add(top);
  // 테두리 상자
  const rim = new THREE.Mesh(new THREE.BoxGeometry(TW + 0.14, 0.08, TH + 0.14), M.steelDark);
  rim.rotation.x = TILT;
  rim.position.set(TX, TOP_Y - 0.03, TZ);
  S.add(rim);
  kit.collider.addBox(TX, TZ, TW / 2 + 0.1, TH / 2 + 0.1);

  // 흐름 점: 길마다 따로(원료 카드를 고르면 그 길이 밝아진다)
  const paths: { pts: [number, number][]; color: number; dots: FlowDots }[] = [];
  const mk = (pts: [number, number][], color: number): void => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => toWorld(x, y)), false, 'catmullrom', 0.01);
    const dots = new FlowDots(curve, { count: 14, color, size: 0.055, speed: 0.18, opacity: 0.35 });
    kit.root.add(dots);
    paths.push({ pts, color, dots });
  };
  mk(
    [
      [210, 190],
      [550, 190],
      [690, 240],
      [790, 250]
    ],
    0xff8a4a
  ); // 철광석 길(고로를 지나 쇳물로)
  mk(
    [
      [390, 250],
      [550, 250],
      [640, 250]
    ],
    0xff8a4a
  ); // 코크스 길
  mk(
    [
      [1240, 250],
      [1380, 250],
      [1580, 250],
      [1790, 250]
    ],
    0x6fb4ff
  ); // 고철 길(전기로를 지나 쇳물로)
  // 길 강조 빛판(탁자 위, 투명): 선택한 길에만 켜진다
  const hl = new THREE.Mesh(new THREE.PlaneGeometry(TW * 0.47, TH * 0.27), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  hl.rotation.x = -Math.PI / 2 + TILT;
  hl.renderOrder = 2;
  kit.root.add(hl);

  let sel = -1;
  const place = (i: number): void => {
    // 고로 길(0,1)은 왼쪽 칸, 고철(2)은 오른쪽 칸
    const lx = i === 2 ? TX + TW * 0.25 : TX - TW * 0.25;
    const p = toWorld(i === 2 ? 1520 : 520, 190);
    hl.position.set(lx, p.y + 0.012, p.z);
    (hl.material as THREE.MeshBasicMaterial).color.setHex(i === 2 ? 0x6fb4ff : 0xff8a4a);
  };

  const api = {
    select(i: number): void {
      sel = i;
      if (i >= 0) place(i);
    },
    sel: () => sel
  };

  const lectern = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.95, 0.26), M.plinth);
  post.position.y = 0.475;
  const lt = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.46), M.plinthTop);
  lt.position.set(0, 1.0, 0.02);
  lt.rotation.x = -0.35;
  lectern.add(post, lt);
  // 조종대는 탁자 앞 가운데(동쪽 끝에 두면 전기로 조종대와 말 거는 범위가 겹쳤다)
  const LX = TX;
  const LZ = TZ + 1.35;
  lectern.position.set(LX, 0, LZ);
  S.add(lectern);
  kit.collider.addCircle(LX, LZ, 0.4);

  kit.station({
    id: T.id,
    title: T.title,
    pos: [LX, LZ],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 3.4,
    bubbleY: 1.8,
    verb: T.verb,
    desc: T.desc,
    experience: new TwoWaysExperience(api),
    // 카메라는 탁자와 남쪽 「강판 세기」 시험대 사이에 둔다(더 물러나면 시험대 틀·이름표 속으로 들어간다)
    view: { pos: [TX + 0.3, 3.7, TZ + 4.3], target: [TX, 0.9, TZ - 0.2] }
  });
  light(c, [TX - 1, 8.5, TZ + 3.4], [TX, 1, TZ], { intensity: 240, angle: 0.5, lens: 'warm', color: 0xfff0dc });
  void STEEL_COLOR2;

  let phase = 0;
  return {
    stations: 1,
    update(dt: number): void {
      phase += dt;
      for (let i = 0; i < paths.length; i++) {
        const p = paths[i]!;
        const on = sel < 0 ? 0.28 : sel === i ? 1 : 0.06;
        ((p.dots as THREE.Points).material as THREE.ShaderMaterial).uniforms.uOpacity!.value = on;
        p.dots.update(dt);
      }
      const h = hl.material as THREE.MeshBasicMaterial;
      h.opacity = sel < 0 ? 0 : 0.26 + 0.12 * Math.sin(phase * 3);
    }
  };
}

class TwoWaysExperience implements Experience {
  private card: { set(big: string, title: string, note?: string): void } | null = null;
  constructor(private api: { select(i: number): void }) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.two;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.card = x.panel.card();
    this.card.set('?', T.one, '');
    x.panel.choices(
      T.cards,
      (i) => {
        this.api.select(i);
        const r = T.results[i]!;
        this.card?.set(r.big, r.t, r.n);
        sfx('blip');
      },
      -1
    );
    x.panel.text([T.know], 'mk-exp-note');
    // 폰 세로: 같은 선을 따라 뒤로 물러나면 앞 전시(같은 두께·같은 힘)가 비교판을 가린다 → 덜 물러나고 더 위에서 내려다본다
    if (window.innerWidth / Math.max(1, window.innerHeight) < 0.7) x.focus({ pos: [TX, 7.2, TZ + 4.4], target: [TX, 0.9, TZ - 0.4] }, 1.0);
    else focusFit(x, { pos: [TX + 0.3, 3.7, TZ + 4.3], target: [TX, 0.9, TZ - 0.2] }, 1.0);
    x.setOrbitLimits(2.5, 14);
  }
  update(): void {}
  exit(): void {
    this.api.select(-1);
  }
}
