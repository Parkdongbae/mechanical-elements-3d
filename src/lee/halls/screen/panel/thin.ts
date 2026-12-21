// screen-thin 「얇아진 텔레비전」(다음 세대): 브라운관 텔레비전과 평면 텔레비전의 옆모습을 실물 크기쯤으로 나란히(형태만, 로고 없음).
// 둘 다 화면이 동쪽(+x)을 보고, 남쪽에서 옆모습을 본다. 브라운관은 반투명 껍데기 속에 전자총과 빔이 휘는 각(같은 각)을 보인다.
// 「화면 크기」 슬라이더: 브라운관은 고르게 커져(같은 각 → 관이 깊어짐), 평면 화면은 높이·너비만 커진다(두께 그대로). 숫자 없이 칸 눈금만.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { type Ctx, MID, boxPlinth, light, person, tagSheet, type TagItem } from '../common';
import { PANEL } from '../data';
import { Board, Demo, type Disp, colorBoxes, ease, focusFit, head, tail, txt, vcMat } from './util';

export const THIN_POS: [number, number] = [3.6, 1.4];
const PH = 0.2;
const TABLE_H = 0.5;
/** 브라운관 앞면 x, 평면 화면 앞면 x(물체 좌표) */
const CRT_X = -0.45;
const FLAT_X = 1.95;
const CRT_D = 0.68;
const K_MIN = 0.75;
const K_MAX = 1.5;

/** x 축으로 뻗은 네모 깔때기(앞 x0: 높이 h0·너비 w0 → 뒤 x1: h1·w1), 가운데 높이 yc */
function frustumX(x0: number, h0: number, w0: number, x1: number, h1: number, w1: number, yc: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const front = p.getX(i) > 0;
    const h = front ? h0 : h1;
    const w = front ? w0 : w1;
    p.setXYZ(i, front ? x0 : x1, yc + p.getY(i) * h, p.getZ(i) * w);
  }
  g.computeVertexNormals();
  return g.toNonIndexed();
}

function crtShell(): THREE.BufferGeometry {
  const yc = 0.36;
  const parts: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, color: number): void => {
    const c = new THREE.Color(color);
    const n = geo.attributes.position!.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (geo.attributes.uv) geo.deleteAttribute('uv');
    parts.push(geo);
  };
  add(frustumX(-0.1, 0.64, 0.84, -0.5, 0.36, 0.42, yc), 0x3a3d44);
  add(frustumX(-0.5, 0.36, 0.42, -0.6, 0.3, 0.34, yc), 0x34373d);
  const merged = colorBoxesFrom(parts);
  return merged;
}

function colorBoxesFrom(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // 같은 속성(position·normal·color)만 있는 조각을 합친다
  let n = 0;
  for (const p of parts) n += p.attributes.position!.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    const k = p.attributes.position!.count;
    pos.set(p.attributes.position!.array as Float32Array, o * 3);
    nor.set(p.attributes.normal!.array as Float32Array, o * 3);
    col.set(p.attributes.color!.array as Float32Array, o * 3);
    o += k;
    p.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function scaleTex(w: number, h: number): Board {
  // 뒤판: 같은 간격 칸 눈금(숫자 없음)
  const T = PANEL.thin;
  return new Board(1600, Math.round((1600 * h) / w), w, h, (g, W, H) => {
    g.fillStyle = '#121a24';
    g.fillRect(0, 0, W, H);
    const step = W / 32;
    for (let i = 0; i <= 32; i++) {
      g.strokeStyle = i % 4 === 0 ? 'rgba(150,190,230,0.45)' : 'rgba(150,190,230,0.16)';
      g.lineWidth = i % 4 === 0 ? 3 : 1.5;
      g.beginPath();
      g.moveTo(i * step, 70);
      g.lineTo(i * step, H);
      g.stroke();
    }
    for (let y = H; y > 70; y -= step) {
      g.strokeStyle = 'rgba(150,190,230,0.12)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    g.fillStyle = '#4f7dff';
    g.fillRect(0, 0, W, 10);
    txt(g, T.boardTitle, 30, 56, 38, '#ffffff', 'left', 900);
    txt(g, T.boardNote, W - 30, 56, 30, '#9fb8d6', 'right', 700);
  });
}

export function buildThin(c: Ctx): Disp {
  const T = PANEL.thin;
  const [OX, OZ] = THIN_POS;
  boxPlinth(c, OX, OZ, 2.75, 1.25, PH);
  light(c, [OX - 0.4, 6.0, OZ + 3.6], [OX, 1.0, OZ], { color: MID, intensity: 190, angle: 0.55, lens: 'mid' });

  const g = new THREE.Group();
  g.name = 'screen-thin';

  // 탁자 둘(정적)
  const wood = c.M.wood;
  const tables: [number, number][] = [
    [CRT_X - 0.55, 1.3],
    [FLAT_X - 0.3, 1.0]
  ];
  for (const [cx, len] of tables) {
    const top = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 1.0), wood);
    top.position.set(OX + cx, PH + TABLE_H - 0.025, OZ);
    c.statics.add(top);
    for (const dx of [-len / 2 + 0.06, len / 2 - 0.06]) {
      for (const dz of [-0.44, 0.44]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, TABLE_H - 0.05, 0.05), c.M.woodDark);
        leg.position.set(OX + cx + dx, PH + (TABLE_H - 0.05) / 2, OZ + dz);
        c.statics.add(leg);
      }
    }
  }
  // 사람(크기 비교)
  const man = person(c.M.mannequin, 1.7);
  man.position.set(OX - 2.35, PH, OZ + 0.35);
  c.statics.add(man);
  // 뒤판 칸 눈금
  const board = scaleTex(5.3, 1.9);
  board.mesh.position.set(OX, PH + 0.95 + 0.05, OZ - 1.18);
  c.statics.add(board.mesh);

  // 브라운관(고르게 커진다) — 원점 = 앞면 아래 가운데
  const crt = new THREE.Group();
  crt.position.set(CRT_X, PH + TABLE_H, 0);
  g.add(crt);
  const shellMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  const shell = new THREE.Mesh(crtShell(), shellMat);
  shell.renderOrder = 2;
  crt.add(shell);
  const solid = new THREE.Mesh(
    colorBoxes([
      { s: [0.1, 0.7, 0.9], p: [-0.052, 0.36, 0], color: 0x2b2e34 },
      { s: [0.015, 0.56, 0.74], p: [0.006, 0.37, 0], color: 0x10161c },
      { s: [0.06, 0.03, 0.5], p: [-0.3, 0.015, 0], color: 0x1d2025 },
      { s: [0.05, 0.11, 0.05], cyl: true, p: [-0.63, 0.36, 0], rz: Math.PI / 2, color: 0xb07a3a },
      { s: [0.1, 0.05, 0.1], cyl: true, p: [-0.555, 0.36, 0], rz: Math.PI / 2, color: 0x6a4a2a },
      { s: [0.02, 0.02, 0.02], p: [-0.68, 0.36, 0], color: 0x2b2e34 }
    ]),
    vcMat(0.45, 0.2)
  );
  crt.add(solid);
  // 빔이 휘는 각(위·가운데·아래) — 같은 각이라 화면이 크면 관이 깊다
  const fan = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-0.57, 0.36, 0.0),
    new THREE.Vector3(-0.005, 0.64, 0.0),
    new THREE.Vector3(-0.57, 0.36, 0.0),
    new THREE.Vector3(-0.005, 0.36, 0.0),
    new THREE.Vector3(-0.57, 0.36, 0.0),
    new THREE.Vector3(-0.005, 0.08, 0.0)
  ]);
  const fanLines = new THREE.LineSegments(fan, new THREE.LineBasicMaterial({ color: c.bright ? 0xd06a00 : 0xffb347, toneMapped: false }));
  crt.add(fanLines);

  // 평면 화면(높이·너비만 커진다)
  const flat = new THREE.Group();
  flat.position.set(FLAT_X, PH + TABLE_H, 0);
  g.add(flat);
  const flatBody = new THREE.Mesh(
    colorBoxes([
      { s: [0.045, 0.6, 1.02], p: [-0.025, 0.44, 0], color: 0x24272d },
      { s: [0.006, 0.56, 0.98], p: [0.0, 0.44, 0], color: 0x0c1117 },
      { s: [0.04, 0.16, 0.08], p: [-0.05, 0.08, 0], color: 0x3a3e45 },
      { s: [0.3, 0.02, 0.42], p: [-0.06, 0.01, 0], color: 0x3a3e45 }
    ]),
    vcMat(0.4, 0.3)
  );
  flat.add(flatBody);

  // 깊이 막대(받침 앞쪽 바닥) — 숫자 없이 길이만
  const barMat = new THREE.MeshBasicMaterial({ color: c.bright ? 0xc06a10 : 0xffb347, toneMapped: false });
  const crtBar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.1), barMat);
  const flatBar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.1), new THREE.MeshBasicMaterial({ color: 0x4f9dff, toneMapped: false }));
  g.add(crtBar, flatBar);

  const items: TagItem[] = [
    { text: T.tagCrt, pos: [CRT_X - 0.4, PH + TABLE_H + 1.25, 0.2] },
    { text: T.tagFlat, pos: [FLAT_X - 0.1, PH + TABLE_H + 1.25, 0.2] },
    { text: T.tagDepthCrt, pos: [CRT_X - 0.4, PH + 0.1, 1.2], pitch: 0.9, color: 0xffb347 },
    { text: T.tagDepthFlat, pos: [FLAT_X - 0.1, PH + 0.1, 1.2], pitch: 0.9, color: 0x4f9dff },
    { text: T.tagGun, pos: [CRT_X - 0.95, PH + TABLE_H + 0.38, 0.62], color: 0xffb347 },
    { text: T.tagLife, pos: [0.2, PH + 2.42, -1.1], color: 0x8a9aa0 },
    { text: T.tagPerson, pos: [-2.35, PH + 1.92, 0.35], color: 0x8a9aa0 }
  ];
  g.add(tagSheet(items, 0.12));

  const S = { size: 0.33, k: K_MIN + 0.33 * (K_MAX - K_MIN) };
  const apply = (): void => {
    const k = S.k;
    crt.scale.setScalar(k);
    flat.scale.set(1, k, k);
    const d = CRT_D * k;
    crtBar.scale.set(d, 1, 1);
    crtBar.position.set(CRT_X - d / 2, PH + 0.016, 1.05);
    flatBar.scale.set(0.05, 1, 1);
    flatBar.position.set(FLAT_X - 0.025, PH + 0.016, 1.05);
  };
  apply();

  const exp = new ThinExp(S);
  return {
    object: g,
    experience: exp,
    update(dt) {
      exp.tick(dt);
      const to = K_MIN + S.size * (K_MAX - K_MIN);
      if (Math.abs(S.k - to) > 1e-4) {
        S.k = ease(S.k, to, dt, 6);
        apply();
      }
    },
    dispose() {
      board.tex.dispose();
    }
  };
}

class ThinExp implements Experience {
  private slider: { set(v: number): void } | null = null;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private demo = new Demo();
  private last = -1;
  constructor(private S: { size: number; k: number }) {}

  private setSize(v: number): void {
    this.S.size = v;
    this.slider?.set(Math.round(v * 100));
    this.show();
  }
  private show(): void {
    const T = PANEL.thin;
    const i = this.S.size < 0.34 ? 0 : this.S.size < 0.67 ? 1 : 2;
    if (i === this.last) return;
    this.last = i;
    const cd = T.cards[i]!;
    this.card?.set(cd[0], cd[1], cd[2]);
  }

  enter(x: ExperienceCtx): void {
    const T = PANEL.thin;
    head(x, T, 0);
    this.slider = x.panel.slider({
      label: T.size,
      min: 0,
      max: 100,
      value: Math.round(this.S.size * 100),
      ends: T.sizeEnds,
      format: () => '',
      onInput: (v) => {
        this.demo.stop();
        this.S.size = v / 100;
        this.show();
      }
    });
    this.card = x.panel.card();
    this.last = -1;
    this.show();
    x.panel.button(
      PANEL.common.demo,
      () => {
        sfx('blip', 0.4);
        this.demo.start([
          [0, () => this.setSize(0)],
          [1.4, () => this.setSize(0.5)],
          [2.8, () => this.setSize(1)],
          [5.2, () => this.setSize(0.33)]
        ]);
      },
      true
    );
    tail(x, T);
    const [OX, OZ] = THIN_POS;
    focusFit(x, { pos: [OX + 0.2, 2.2, OZ + 5.6], target: [OX, 1.0, OZ] }, 1.1);
    x.setOrbitLimits(2.5, 9);
  }
  tick(dt: number): void {
    this.demo.update(dt);
  }
  update(): void {}
  exit(): void {
    this.demo.stop();
    this.S.size = 0.33;
    this.slider = null;
    this.card = null;
  }
}
