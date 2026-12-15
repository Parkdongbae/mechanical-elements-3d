// 제철관 「쇳물에서 자동차 문짝까지」 구역(x 6~22, 「지금」). 방 벽·바닥은 주인이 만든다.
// ① 큰 모형: 사람 키와 견줄 크기의 열간 압연 라인 한 토막(가열로 문 → 물 뿌리기 → 스탠드 넷 → 물로 식히기 → 코일러).
//    달궈진 판이 흐르며 식어 가는 색, 판 위 표시선이 스탠드를 지날수록 벌어진다(얇아지면 길어짐). — line.ts
// ② 받침 위 네 단계 모형(제선 → 제강 → 연속 주조 → 압연 → 코일 → 문짝) — overview.ts
// ③ 전시대 steel-slab-journey ★: 전용 장면 체험(어두운 공장) — play.ts
// ④ 동쪽 벽 패널: 「얇아지면 길어져요」(부피 보존) 도해

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Zone } from '../zone';
import { FONT, css, textPlane } from '../../../../musk/kit/text';
import { darkMetal, emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { FlowDots, Particles, glowSprite } from '../../../../musk/kit/fx';
import { BRIGHT } from '../../../../musk/kit/theme';
import { MILL_TEXT } from './data';
import { MillLine, lineMats, STRIP_W, type LineSpec } from './line';
import { Strip } from './hot';
import { buildOverview } from './overview';
import { canvasTex, leaders, person, tagSheet, type TagItem } from './common';
import { MillPlay } from './play';

export type { Zone };

const T = MILL_TEXT;
/** 라인 가운데 z */
const LINE_Z = -7.0;
/** 네 단계 받침 */
const OV = { x0: 8.2, x1: 19.9, z: -1.25, hd: 0.8, h: 0.8 };
const ST_POS: [number, number] = [14.0, 1.9];

const ROOM_SPEC: LineSpec = {
  P: 1.5,
  stands: [10.85, 12.45, 14.05, 15.65],
  gaps: [0.14, 0.09, 0.06, 0.04],
  h0: 0.22,
  furnace: { x0: 6.6, x1: 9.0 },
  descaler: 9.55,
  cooling: { x0: 16.7, x1: 18.9 },
  coiler: { x: 20.4, y: 1.0 }
};
/** 슬래브 빠르기(m/s, 모형) */
const V0 = 0.28;

/** 방 안 판: 정해진 간격에서 흐르는 모습(정상 상태) */
class RoomStrip {
  readonly strip = new Strip(190);
  readonly mesh: THREE.Mesh;
  private xs: number[] = [];
  private hs: number[] = [];
  private ks: number[] = [];
  private ms: number[] = [];
  private coilR = 0.5;
  private shrink = 0;
  constructor(private line: MillLine) {
    this.mesh = new THREE.Mesh(this.strip.geo, line.M.hot);
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    const sp = line.spec;
    // 단면 자리: 가열로 안 → 핀치 롤. 스탠드 물림 구간(롤 앞 0.14 m)에서 두께가 줄어든다
    const xs: number[] = [];
    for (let x = sp.furnace.x1 - 0.95; x < line.pinchX; x += 0.08) xs.push(x);
    for (const s of sp.stands) xs.push(s - 0.14, s - 0.07, s);
    xs.sort((a, b) => a - b);
    const h = (x: number): number => {
      let hh = sp.h0;
      sp.stands.forEach((s, i) => {
        const prev = i ? line.gaps[i - 1]! : sp.h0;
        const g = line.gaps[i]!;
        if (x >= s) hh = g;
        else if (x > s - 0.14) hh = prev + (g - prev) * ((x - (s - 0.14)) / 0.14);
      });
      return hh;
    };
    const temp = (x: number): number => {
      if (x < sp.furnace.x1) return 0.9;
      let k = 0.86 - 0.01 * (x - sp.furnace.x1);
      if (x > sp.descaler) k -= 0.04;
      for (const s of sp.stands) if (x > s) k -= 0.04;
      const { x0, x1 } = sp.cooling;
      if (x > x0) k -= Math.min(1, (x - x0) / (x1 - x0)) * (k - 0.34);
      return k;
    };
    let m = 0;
    let px = xs[0]!;
    for (const x of xs) {
      const hh = h(x);
      m += (hh / sp.h0) * (x - px);
      px = x;
      this.xs.push(x);
      this.hs.push(hh);
      this.ks.push(temp(x));
      this.ms.push(m);
    }
  }
  update(dt: number, t: number): void {
    const sp = this.line.spec;
    const P = sp.P;
    const s = this.strip;
    const hEnd = this.line.gaps[this.line.gaps.length - 1]!;
    // 코일 키우기(감긴 길이만큼 넓이가 는다): r² = r0² + h·L/π
    const vEnd = (V0 * sp.h0) / hEnd;
    if (this.shrink > 0) {
      this.shrink = Math.max(0, this.shrink - dt);
      this.coilR = 0.42 + (this.coilR - 0.42) * (this.shrink / 0.6);
      if (this.shrink === 0) this.coilR = 0.42;
    } else {
      this.coilR = Math.sqrt(this.coilR * this.coilR + (hEnd * vEnd * dt) / Math.PI);
      if (this.coilR > 0.8) this.shrink = 0.6;
    }
    this.line.setCoil(this.coilR, 0.3);
    s.begin();
    const n = this.xs.length;
    for (let i = 0; i < n; i++) s.push(this.xs[i]!, P, this.hs[i]!, STRIP_W, this.ks[i]!, this.ms[i]!);
    // 핀치 롤 → 코일 꼭대기(부드러운 곡선)
    const a = new THREE.Vector2(this.line.pinchX, P);
    const b = new THREE.Vector2(sp.coiler.x, sp.coiler.y + this.coilR + hEnd / 2);
    let m = this.ms[n - 1]!;
    let prev = new THREE.Vector2(this.xs[n - 1]!, P);
    const k0 = this.ks[n - 1]!;
    for (let j = 1; j <= 10; j++) {
      const u = j / 10;
      // 양 끝이 수평인 3차 곡선
      const x = a.x + (b.x - a.x) * u;
      const y = a.y + (b.y - a.y) * (3 * u * u - 2 * u * u * u);
      const dy = (b.y - a.y) * (6 * u - 6 * u * u);
      const dx = b.x - a.x;
      const l = Math.hypot(dx, dy);
      const p = new THREE.Vector2(x, y);
      m += (hEnd / sp.h0) * p.distanceTo(prev);
      prev = p;
      s.push(x, y, hEnd, STRIP_W, k0 - 0.04 * u, m, 0, dx / l, dy / l);
    }
    s.end();
    this.line.M.hot.userData.uniforms.uShift.value = V0 * t;
  }
}

/** 체험 전시대 위 조작대(비스듬한 판 + 네 단계 그림) */
function consoleObject(color: number): THREE.Group {
  const g = new THREE.Group();
  const dm = darkMetal({ color: 0x23272e });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.44, 0.52), dm);
  body.position.y = 0.22;
  g.add(body);
  const top = new THREE.Group();
  top.position.set(0, 0.49, 0);
  top.rotation.x = -0.55;
  g.add(top);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.05, 0.66), dm);
  top.add(slab);
  const tex = canvasTex(640, 410, (x) => {
    x.fillStyle = '#0e0b09';
    x.fillRect(0, 0, 640, 410);
    x.strokeStyle = css(color);
    x.lineWidth = 6;
    x.strokeRect(8, 8, 624, 394);
    x.fillStyle = '#fff3e6';
    x.font = `900 40px ${FONT}`;
    x.textAlign = 'center';
    x.textBaseline = 'top';
    x.fillText(T.station.sign, 320, 28);
    // 네 단계 칸: 쇳물 색이 식어 간다
    const cols = ['#fff0b0', '#ffc04a', '#ff8a2a', '#c8401a'];
    T.play.stepNames.forEach((n, i) => {
      const cx = 84 + i * 157;
      x.fillStyle = cols[i]!;
      x.beginPath();
      x.arc(cx, 190, 50, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#1a0d05';
      x.font = `900 44px ${FONT}`;
      x.textBaseline = 'middle';
      x.fillText(String(i + 1), cx, 192);
      x.fillStyle = '#fff3e6';
      x.font = `800 27px ${FONT}`;
      x.textBaseline = 'top';
      x.fillText(n, cx, 256);
      if (i < 3) {
        x.fillStyle = '#9a8f86';
        x.beginPath();
        x.moveTo(cx + 60, 180);
        x.lineTo(cx + 78, 190);
        x.lineTo(cx + 60, 200);
        x.fill();
      }
    });
    x.fillStyle = '#c9b9a8';
    x.font = `700 26px ${FONT}`;
    x.textBaseline = 'top';
    x.fillText(T.station.verb, 320, 330);
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.615), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.4 }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.027;
  top.add(face);
  mergeStatic(g);
  return g;
}

/** 패널 도해: 두께 × 길이 = 늘 같아요 */
function drawVolume(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  const P = T.panel;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  const rows: { th: number; len: number; v: number; k: number }[] = [
    { th: 200, len: 4, v: 1, k: 0.95 },
    { th: 100, len: 8, v: 2, k: 0.8 },
    { th: 50, len: 16, v: 4, k: 0.62 }
  ];
  const rowH = (h - 70) / 3;
  const pxPerM = (w - 260) / 16;
  const pxPerMm = 0.32;
  const hotCss = ['#fff0b0', '#ffb347', '#ff7a2a'];
  rows.forEach((r, i) => {
    const cy = y + 8 + rowH * i + rowH / 2;
    const x0 = x + 120;
    const bw = r.len * pxPerM;
    const bh = Math.max(6, r.th * pxPerMm);
    // 롤 한 쌍(앞 줄과 사이)
    if (i > 0) {
      g.fillStyle = '#8f9aa6';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.arc(x0 - 46, cy + s * (bh / 2 + 18), 18, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#c9d3e2';
      g.font = `700 18px ${FONT}`;
      g.textBaseline = 'middle';
      g.fillText(P.rolls, x0 - 100, cy);
    }
    // 판
    const grd = g.createLinearGradient(x0, 0, x0 + bw, 0);
    grd.addColorStop(0, hotCss[i]!);
    grd.addColorStop(1, hotCss[Math.min(2, i + 1)]!);
    g.fillStyle = grd;
    g.fillRect(x0, cy - bh / 2, bw, bh);
    // 같은 넓이 표시: 칸 나눔(1 m 마다 4개씩 → 넓이 같음)
    g.strokeStyle = 'rgba(40,20,10,0.55)';
    g.lineWidth = 2;
    for (let k = 1; k < 4; k++) {
      const xx = x0 + (bw * k) / 4;
      g.beginPath();
      g.moveTo(xx, cy - bh / 2);
      g.lineTo(xx, cy + bh / 2);
      g.stroke();
    }
    // 글
    g.fillStyle = '#ffffff';
    g.font = `800 24px ${FONT}`;
    g.textBaseline = 'bottom';
    g.fillText(`${P.thick} ${r.th} mm × ${P.len} ${r.len} m`, x0, cy - bh / 2 - 6);
    // 빠르기 화살표(길이 ∝ 빠르기)
    const ax = x0 + bw + 18;
    const al = 22 * r.v;
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(ax, cy);
    g.lineTo(ax + al, cy);
    g.stroke();
    g.beginPath();
    g.moveTo(ax + al + 12, cy);
    g.lineTo(ax + al - 2, cy - 9);
    g.lineTo(ax + al - 2, cy + 9);
    g.fill();
    g.font = `800 20px ${FONT}`;
    g.textBaseline = 'top';
    g.fillText(`${P.speed} ×${r.v}`, ax, cy + 10);
  });
  g.fillStyle = color;
  g.font = `900 30px ${FONT}`;
  g.textBaseline = 'bottom';
  g.textAlign = 'center';
  g.fillText(P.same, x + w / 2, y + h - 22);
  g.fillStyle = '#9fb0c6';
  g.font = `600 17px ${FONT}`;
  g.textAlign = 'right';
  g.fillText(P.unit, x + w, y + h);
}

/** 바닥 흐름 화살표 + 글 */
function floorArrow(bright: boolean): THREE.Mesh {
  const tex = canvasTex(1024, 128, (g) => {
    g.clearRect(0, 0, 1024, 128);
    const col = bright ? 'rgba(200,80,20,0.85)' : 'rgba(255,150,60,0.9)';
    g.fillStyle = col;
    for (let i = 0; i < 6; i++) {
      const x = 420 + i * 100;
      g.beginPath();
      g.moveTo(x, 34);
      g.lineTo(x + 44, 64);
      g.lineTo(x, 94);
      g.lineTo(x + 18, 94);
      g.lineTo(x + 62, 64);
      g.lineTo(x + 18, 34);
      g.closePath();
      g.fill();
    }
    g.font = `900 52px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(T.room.flow, 30, 66);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 0.8), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  m.userData.noReflect = true;
  return m;
}

export function buildMill(kit: HallKit): Zone {
  const color = kit.color;
  const bright = kit.bright;
  const zone = new THREE.Group();
  zone.name = 'mill-zone';
  kit.root.add(zone);
  const statics = new THREE.Group();
  statics.name = 'mill-statics';
  zone.add(statics);

  // ── ① 큰 압연 라인 ──
  const M = lineMats(bright);
  const line = new MillLine(ROOM_SPEC, M);
  line.group.position.z = LINE_Z;
  zone.add(line.group);
  mergeStatic(line.statics);
  const rs = new RoomStrip(line);
  line.group.add(rs.mesh);
  const speedAt = (x: number): number => (V0 * ROOM_SPEC.h0) / line.thicknessAt(x + 0.01);
  // 안전 난간(라인 남쪽) + 라인 충돌
  const yel = M.yellow;
  for (let x = 6.4; x <= 21.9; x += 1.55) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.1, 0.07), yel);
    p.position.set(x, 0.55, -4.15);
    statics.add(p);
  }
  for (const y of [0.55, 1.08]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.05, 0.05), yel);
    r.position.set(14.15, y, -4.15);
    statics.add(r);
  }
  kit.collider.addBox(14.1, -9.05, 7.9, 4.95);
  kit.outlines.push([
    [6.2, -4.1],
    [22, -4.1]
  ]);
  // 사람 인형(크기 비교) — 난간 안쪽 작업 통로
  const man = person(new THREE.MeshStandardMaterial({ color: 0x3d6fa8, roughness: 0.7 }));
  man.position.set(13.25, 0, -4.75);
  statics.add(man);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), yel);
  helmet.position.set(13.25, 1.64, -4.75);
  statics.add(helmet);

  // 이름표: 라인 부분 + 스탠드 + 부품(1번 스탠드)
  const P = ROOM_SPEC.P;
  const zT = LINE_Z + 1.75;
  const tags: TagItem[] = [
    { text: T.room.furnace, sub: T.room.furnaceNote, pos: [7.8, 4.1, LINE_Z + 2.35] },
    { text: T.room.descale, sub: T.room.descaleNote, pos: [9.55, 2.95, zT + 0.4] },
    { text: T.room.cooling, pos: [17.8, 3.05, zT] },
    { text: T.room.coiler, sub: T.room.coilerNote, pos: [20.4, 2.75, zT + 0.2] }
  ];
  ROOM_SPEC.stands.forEach((x, i) => {
    tags.push({ text: T.room.stand(i + 1), sub: T.room.speed(((ROOM_SPEC.h0 / ROOM_SPEC.gaps[i]!) as number).toFixed(1)), pos: [x, 4.75, LINE_Z + 0.4] });
  });
  const s1 = ROOM_SPEC.stands[0]!;
  const partTags: [string, [number, number, number], THREE.Vector3][] = [
    [T.room.parts.housing, [s1 - 1.25, 3.55, zT], new THREE.Vector3(s1 - 0.6, 3.0, LINE_Z + 1.2)],
    [T.room.parts.screw, [s1 - 1.2, 4.05, zT + 0.15], new THREE.Vector3(s1, 3.55, LINE_Z + 1.06)],
    [T.room.parts.backup, [s1 - 1.35, 2.55, zT + 0.2], new THREE.Vector3(s1 - 0.3, P + 0.82, LINE_Z + 0.75)],
    [T.room.parts.work, [s1 - 1.3, 1.95, zT + 0.3], new THREE.Vector3(s1 - 0.18, P + 0.2, LINE_Z + 0.75)],
    [T.room.parts.spindle, [s1 + 0.75, 2.2, LINE_Z - 2.0], new THREE.Vector3(s1, P + 0.15, LINE_Z - 2.1)]
  ];
  const leaderPairs: [THREE.Vector3, THREE.Vector3][] = [];
  for (const [text, pos, at] of partTags) {
    tags.push({ text, pos, color: 0x9fb0c6 });
    leaderPairs.push([new THREE.Vector3(pos[0] + 0.35, pos[1] - 0.12, pos[2]), at]);
  }
  zone.add(tagSheet(tags, 0.2, color));
  zone.add(leaders(leaderPairs, bright ? 0x2a3442 : 0xffffff, 0.8));

  // 바닥 흐름 화살표 + 「단순하게 나타낸 모형」 판
  const arrow = floorArrow(bright);
  arrow.position.set(14.2, 0.014, -3.55);
  zone.add(arrow);
  const signBg = 'rgba(14,12,10,0.92)';
  const title = textPlane(T.room.title, 0.24, { color: '#ffffff', bg: signBg, weight: 900, size: 64 });
  title.position.set(20.9, 1.42, -4.1);
  zone.add(title);
  const simple = textPlane(T.room.simple, 0.13, { color: '#e6d6c6', bg: signBg, weight: 700, size: 48 });
  simple.position.set(20.9, 1.2, -4.1);
  zone.add(simple);

  // 빛: 가열로 입구·스탠드 둘레 주황 빛 + 위 조명
  const mouthLight = new THREE.PointLight(0xff8a3a, bright ? 5 : 9, 7, 1.6);
  mouthLight.position.set(ROOM_SPEC.furnace.x1 + 0.7, P + 0.5, LINE_Z + 1.0);
  zone.add(mouthLight);
  const standLight = new THREE.PointLight(0xff7a2a, bright ? 3 : 6, 6, 1.6);
  standLight.position.set(13.2, P + 0.35, LINE_Z + 1.3);
  zone.add(standLight);
  const mouthGlow = glowSprite(0xff9a4a, 2.2, bright ? 0.35 : 0.6);
  mouthGlow.position.set(ROOM_SPEC.furnace.x1 + 0.05, P, LINE_Z);
  zone.add(mouthGlow);
  kit.spot({ target: [13.5, 2.0, LINE_Z], from: [13.0, kit.ceiling - 0.3, LINE_Z + 5.5], angle: 0.75, intensity: 2600, shadow: true, cone: false });
  kit.spot({ target: [18.8, 1.4, LINE_Z], from: [19.5, kit.ceiling - 0.3, LINE_Z + 4.5], angle: 0.5, intensity: 1300, shadow: false, cone: false });
  kit.spot({ target: [8.0, 2.0, LINE_Z], from: [9.0, kit.ceiling - 0.3, LINE_Z + 4.5], angle: 0.5, intensity: 1100, shadow: false, cone: false });

  // 효과: 물 뿌리기 물보라, 식히는 김, 가열로 불티
  const spray: Particles[] = [];
  for (const dir of [-1, 1]) {
    const p = new Particles({ kind: 'smoke', count: 110, rate: 70, life: [0.3, 0.8], size: [0.08, 0.5], velocity: [0, dir * -2.2, 0], spread: 0.9, gravity: -2, drag: 1.5, radius: 0.55, opacity: bright ? 0.5 : 0.42, color: 0xeaf4ff });
    p.position.set(ROOM_SPEC.descaler, P + dir * 0.35, 0);
    line.group.add(p);
    spray.push(p);
  }
  const steam = new Particles({ kind: 'smoke', count: 140, rate: 34, life: [1.6, 3.2], size: [0.3, 1.6], velocity: [0, 0.75, 0], spread: 0.25, gravity: 0.2, drag: 0.5, radius: 1.0, opacity: bright ? 0.32 : 0.28, color: bright ? 0xdde3ea : 0xd9e2ea });
  steam.position.set((ROOM_SPEC.cooling.x0 + ROOM_SPEC.cooling.x1) / 2, P + 0.2, 0);
  line.group.add(steam);
  const sparks = new Particles({ kind: 'glow', count: 60, rate: 14, life: [0.4, 1.0], size: [0.06, 0.01], velocity: [1.2, 0.9, 0], spread: 0.6, gravity: -4, drag: 0.4, radius: 0.35, opacity: 1, color: 0xffb347 });
  sparks.position.set(ROOM_SPEC.furnace.x1 + 0.1, P + 0.1, 0);
  line.group.add(sparks);

  // ── ② 네 단계 모형(받침) ──
  const plinthM = bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, metalness: 0.05, roughness: 0.45 }) : darkMetal({ color: 0x1d2024, rough: 0.3 });
  const plinthTopM = bright ? new THREE.MeshPhysicalMaterial({ color: BRIGHT.plinthTop, metalness: 0.05, roughness: 0.3, clearcoat: 0.6 }) : new THREE.MeshPhysicalMaterial({ color: 0x0f1013, metalness: 0.4, roughness: 0.16, clearcoat: 1 });
  const ow = OV.x1 - OV.x0;
  const ocx = (OV.x0 + OV.x1) / 2;
  const body = new THREE.Mesh(new THREE.BoxGeometry(ow, OV.h - 0.1, OV.hd * 2), plinthM);
  body.position.set(ocx, 0.08 + (OV.h - 0.1) / 2, OV.z);
  body.receiveShadow = true;
  const top = new THREE.Mesh(new THREE.BoxGeometry(ow + 0.02, 0.03, OV.hd * 2 + 0.02), plinthTopM);
  top.position.set(ocx, OV.h - 0.015, OV.z);
  top.receiveShadow = true;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(ow - 0.1, 0.08, OV.hd * 2 - 0.1), M.dark);
  foot.position.set(ocx, 0.04, OV.z);
  const ring = new THREE.Mesh(new THREE.BoxGeometry(ow - 0.1, 0.02, 0.02), emissive(color, bright ? 2 : 3.2));
  ring.position.set(ocx, 0.07, OV.z + OV.hd - 0.05);
  statics.add(body, top, foot, ring);
  kit.collider.addBox(ocx, OV.z, ow / 2 + 0.1, OV.hd + 0.1);
  const ov = buildOverview(bright);
  ov.group.position.set(0, OV.h, OV.z);
  statics.add(ov.group);
  // 단계 이름표: 받침 앞면(모형 바로 아래), 제목·안내는 그 아래 줄
  const fz = OV.z + OV.hd + 0.014;
  const ovTags: TagItem[] = [
    { text: T.overview.steps[0]!, pos: [ov.anchors.bf.x, 0.6, fz] },
    { text: T.overview.steps[1]!, pos: [ov.anchors.bof.x, 0.6, fz] },
    { text: T.overview.steps[2]!, pos: [ov.anchors.cast.x, 0.6, fz] },
    { text: T.overview.steps[3]!, pos: [ov.anchors.roll.x, 0.6, fz] },
    { text: T.overview.coil, pos: [ov.anchors.coil.x, 0.6, fz] },
    { text: T.overview.door, sub: T.overview.press, pos: [ov.anchors.door.x + 0.05, 0.56, fz] }
  ];
  zone.add(tagSheet(ovTags, 0.12, color));
  const ovTitle = textPlane(T.overview.title, 0.13, { color: '#ffffff', bg: signBg, weight: 900, size: 56 });
  ovTitle.position.set(ocx - 2.4, 0.3, fz);
  zone.add(ovTitle);
  const ovNote = textPlane(`${T.overview.note} · ${T.room.simple}`, 0.085, { color: '#e6d6c6', bg: signBg, weight: 700, size: 44 });
  ovNote.position.set(ocx + 2.6, 0.3, fz);
  zone.add(ovNote);
  const flow = new FlowDots(new THREE.LineCurve3(ov.flow[0]!.clone().add(new THREE.Vector3(0, OV.h, OV.z)), ov.flow[1]!.clone().add(new THREE.Vector3(0, OV.h, OV.z))), {
    count: 46,
    color: 0xff8a2a,
    size: 0.07,
    speed: 0.9
  });
  zone.add(flow);
  kit.spot({ target: [ocx, 1.3, OV.z], from: [ocx, kit.ceiling - 0.3, OV.z + 4.0], angle: 0.62, intensity: 1500, shadow: false, cone: false });

  // ── ③ 체험 전시대 ──
  const play = new MillPlay(kit);
  const h = kit.station({
    id: 'steel-slab-journey',
    title: T.station.title,
    pos: ST_POS,
    object: consoleObject(color),
    pedestal: 'square',
    size: 0.62,
    spot: false,
    verb: T.station.verb,
    desc: T.station.desc,
    experience: play
  });
  kit.spot({ target: [ST_POS[0], h.top + 0.4, ST_POS[1]], from: [ST_POS[0] + 0.8, kit.ceiling - 0.3, ST_POS[1] + 1.6], angle: 0.2, intensity: 900, shadow: false });

  // ── ④ 동쪽 벽 패널: 얇아지면 길어져요 ──
  kit.panel({
    title: T.panel.title,
    kicker: T.panel.kicker,
    body: T.panel.body,
    color,
    pos: [22 - 0.07, 4.6],
    rotY: -Math.PI / 2,
    y: 2.35,
    width: 3.8,
    ratio: 0.86,
    drawAt: 'bottom',
    draw: (g, x, y, w, hh) => drawVolume(g, x, y, w, hh, css(0xffa24a))
  });

  mergeStatic(statics, [ov.group]);
  mergeStatic(ov.group, [ov.hot]);

  return {
    stations: 1,
    update(dt: number, t: number) {
      if (!zone.visible) return;
      rs.update(dt, t);
      line.spin(dt, speedAt);
      for (const p of spray) p.update(dt);
      steam.update(dt);
      sparks.update(dt);
      flow.update(dt);
      mouthLight.intensity = (bright ? 5 : 9) * (0.9 + 0.1 * Math.sin(t * 13) * Math.sin(t * 7.3));
    },
    dispose() {
      play.dispose();
    }
  };
}
