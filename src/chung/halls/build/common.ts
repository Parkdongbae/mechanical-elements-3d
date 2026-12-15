// 건설관 주인 구역 공통 도우미: 구역 꼴, 재질 모으기, 받침(정적 묶음), 조명, 이름표, 화살표 묶음, 조작 칸 토글.
// 움직이지 않는 것은 c.statics 에 넣고 build 끝에 한 번 합친다(mergeStatic) — 그리기 호출을 아끼려고.
// (조선관 ship/common.ts 와 같은 방식. 키트로 올리면 좋을 것: Palette·받침·화살표 묶음)

import * as THREE from 'three';
import type { HallKit } from '../../../musk/kit/hallkit';
import type { ExpPanel } from '../../../musk/kit/ui';
import { darkMetal, emissive } from '../../../musk/kit/mats';
import { FONT, css, roundRect } from '../../../musk/kit/text';
import { BRIGHT } from '../../../musk/kit/theme';

export const BUILD_COLOR = 0xf5c518;
export const GRAY = 0xa9aeb4;

/** 방 치수와 구역 경계 */
export const W = 68;
export const D = 32;
export const H = 9;
export const X_ROAD0 = -34;
export const X_JUBAIL0 = -6;
export const X_TANKER0 = 8;
/** 「그때」와 「지금」 경계(x) */
export const NOW_X = 22;

export interface Zone {
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

/** 같은 이름 재질을 하나로(합치기용) */
export class Palette {
  private map = new Map<string, THREE.Material>();
  get<T extends THREE.Material>(name: string, make: () => T): T {
    let m = this.map.get(name);
    if (!m) {
      m = make();
      m.name = name;
      this.map.set(name, m);
    }
    return m as T;
  }
}

export interface Ctx {
  kit: HallKit;
  P: Palette;
  statics: THREE.Group;
  bright: boolean;
  M: ReturnType<typeof shared>;
}

function shared(P: Palette, bright: boolean) {
  return {
    plinth: P.get('bd:plinth', () => (bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, metalness: 0.05, roughness: 0.45 }) : darkMetal({ color: 0x1d2128, rough: 0.3 }))),
    plinthTop: P.get('bd:plinthTop', () =>
      bright ? new THREE.MeshPhysicalMaterial({ color: BRIGHT.plinthTop, metalness: 0.05, roughness: 0.3, clearcoat: 0.6 }) : new THREE.MeshPhysicalMaterial({ color: 0x0e1116, metalness: 0.4, roughness: 0.14, clearcoat: 1 })
    ),
    glow: P.get('bd:glow', () => emissive(BUILD_COLOR, bright ? 2.2 : 3.5)),
    glowCool: P.get('bd:glowCool', () => emissive(0x6fc3ff, bright ? 2.2 : 3.5)),
    frame: P.get('bd:frame', () => darkMetal({ color: 0x3a4049, rough: 0.35 })),
    can: P.get('bd:can', () => darkMetal({ color: 0x15181d })),
    lensWarm: P.get('bd:lensWarm', () => emissive(0xffc27a, 6)),
    lensCool: P.get('bd:lensCool', () => emissive(0xdcefff, 6))
  };
}

export function makeCtx(kit: HallKit): Ctx {
  const P = new Palette();
  const statics = new THREE.Group();
  statics.name = 'build:statics';
  kit.root.add(statics);
  return { kit, P, statics, bright: kit.bright, M: shared(P, kit.bright) };
}

/** 둥근 받침(정적 묶음). 윗면 높이 h. 충돌은 따로 등록 */
export function roundPlinth(c: Ctx, x: number, z: number, r: number, h: number, collide = true, cool = false): void {
  const e = Math.min(0.06, h * 0.2);
  const prof = [
    [0, 0],
    [r - 0.06, 0],
    [r - 0.06, 0.08],
    [r, 0.1],
    [r, h - e],
    [r - e, h],
    [0, h]
  ].map(([a, b]) => new THREE.Vector2(a!, b!));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), c.M.plinth);
  body.position.set(x, 0, z);
  body.receiveShadow = true;
  const top = new THREE.Mesh(new THREE.CircleGeometry(r - e - 0.01, 48), c.M.plinthTop);
  top.rotation.x = -Math.PI / 2;
  top.position.set(x, h + 0.003, z);
  top.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.06, 0.016, 6, 64), cool ? c.M.glowCool : c.M.glow);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 0.05, z);
  c.statics.add(body, top, ring);
  if (collide) c.kit.collider.addCircle(x, z, r + 0.12);
}

/** 네모 받침(정적 묶음). 가운데 [x,z], 반 너비 hw·반 깊이 hd, 윗면 높이 h */
export function boxPlinth(c: Ctx, x: number, z: number, hw: number, hd: number, h: number, collide = true, cool = false): void {
  // 몸통 윗면(h - 0.1 + 0.08 = h - 0.02)은 윗판(h - 0.03 ~ h) 속에 묻힌다 — 같은 높이 면이 겹치지 않게. 윗판 윗면 = h
  const body = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, h - 0.1, hd * 2), c.M.plinth);
  body.position.set(x, 0.08 + (h - 0.1) / 2, z);
  body.receiveShadow = true;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 - 0.1, 0.08, hd * 2 - 0.1), c.M.frame);
  foot.position.set(x, 0.04, z);
  const top = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.02, 0.03, hd * 2 + 0.02), c.M.plinthTop);
  top.position.set(x, h - 0.015, z);
  top.receiveShadow = true;
  c.statics.add(body, foot, top);
  const glow = cool ? c.M.glowCool : c.M.glow;
  for (const [w, d, ox, oz] of [
    [hw * 2 - 0.1, 0.02, 0, hd - 0.05],
    [hw * 2 - 0.1, 0.02, 0, -hd + 0.05],
    [0.02, hd * 2 - 0.1, hw - 0.05, 0],
    [0.02, hd * 2 - 0.1, -hw + 0.05, 0]
  ] as const) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), glow);
    s.position.set(x + ox, 0.07, z + oz);
    c.statics.add(s);
  }
  if (collide) c.kit.collider.addBox(x, z, hw + 0.1, hd + 0.1);
}

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다). 그림자 없음 — 그림자 조명은 다른 구역 몫 */
export function light(c: Ctx, from: [number, number, number], to: [number, number, number], o: { color?: number; intensity?: number; angle?: number; lens?: 'warm' | 'cool' } = {}): THREE.SpotLight {
  const color = o.color ?? (o.lens === 'cool' ? 0xe8f2ff : 0xffe9cc);
  const s = new THREE.SpotLight(color, (o.intensity ?? 160) * 2.2, 0, o.angle ?? 0.3, 0.5, 2);
  s.position.set(...from);
  s.target.position.set(...to);
  c.kit.root.add(s, s.target);
  const fix = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.26, 12), c.M.can);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), o.lens === 'cool' ? c.M.lensCool : c.M.lensWarm);
  lens.rotation.x = Math.PI / 2;
  lens.position.y = -0.131;
  fix.add(can, lens);
  fix.position.set(from[0], from[1] + 0.1, from[2]);
  fix.lookAt(...to);
  fix.rotateX(-Math.PI / 2);
  c.statics.add(fix);
  return s;
}

/**
 * 큰 벽화(벽에 붙인 넓은 그림판). 캔버스에 직접 그린다(키트 패널은 1024 px 이라 큰 판에서 흐려진다).
 * pos 는 판 가운데(벽 앞 WALL_DECOR_FRONT 자리), 앞면 +z(rotY 로 돌림). 어두운 모드에서도 읽히게 색 지도를 발광으로도 쓴다.
 */
export function mural(c: Ctx, o: { w: number; h: number; pos: [number, number]; y: number; rotY: number; px?: number; draw: (g: CanvasRenderingContext2D, W: number, H: number) => void }): THREE.Group {
  const W = o.px ?? 2048;
  const H = Math.round((W * o.h) / o.w);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  g.textBaseline = 'alphabetic';
  o.draw(g, W, H);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const grp = new THREE.Group();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: c.bright ? 0.55 : 0.85, roughness: 0.4 }));
  face.position.z = 0.03;
  grp.add(face);
  grp.position.set(o.pos[0], o.y, o.pos[1]);
  grp.rotation.y = o.rotY;
  c.kit.root.add(grp);
  // 뒤판은 정적 묶음에 넣어 다른 틀과 함께 한 번에 그린다
  const back = new THREE.Mesh(new THREE.BoxGeometry(o.w + 0.1, o.h + 0.1, 0.04), c.M.frame);
  back.position.copy(grp.position);
  back.rotation.y = o.rotY;
  c.statics.add(back);
  return grp;
}

/** 글을 너비에 맞춰 줄로 나눈다(한글은 글자 단위로도 끊는다) */
export function wrapLines(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const t = line ? `${line} ${word}` : word;
    if (g.measureText(t).width <= maxW) line = t;
    else {
      if (line) out.push(line);
      line = word;
    }
  }
  if (line) out.push(line);
  return out;
}

/**
 * 같은 부모 아래의 글자 판(textPlane: 캔버스 그림 한 장을 입힌 PlaneGeometry + MeshBasicMaterial) 여러 장을
 * 한 장의 아틀라스 텍스처·한 메시로 합친다(그리기 호출 N → 1). 판의 위치·회전·크기는 그대로 둔다.
 */
export function mergeLabelPlanes(parent: THREE.Object3D, list: THREE.Mesh[]): THREE.Mesh | null {
  const items = list.filter((m) => m.parent === parent && (m.material as THREE.MeshBasicMaterial).map?.image instanceof HTMLCanvasElement && (m.geometry as THREE.PlaneGeometry).type === 'PlaneGeometry');
  if (items.length < 2) return null;
  const imgs = items.map((m) => (m.material as THREE.MeshBasicMaterial).map!.image as HTMLCanvasElement);
  const W = Math.min(2048, Math.max(...imgs.map((i) => i.width)));
  const scaleK = imgs.map((i) => Math.min(1, W / i.width));
  const H = imgs.reduce((a, i, k) => a + Math.ceil(i.height * scaleK[k]!) + 2, 0);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let y = 0;
  const v3 = new THREE.Vector3();
  items.forEach((m, k) => {
    const im = imgs[k]!;
    const w = Math.round(im.width * scaleK[k]!);
    const h = Math.ceil(im.height * scaleK[k]!);
    g.drawImage(im, 0, y, w, h);
    const u1 = w / W;
    const v0 = 1 - (y + h) / H;
    const v1 = 1 - y / H;
    y += h + 2;
    const pg = m.geometry as THREE.PlaneGeometry;
    const pw = pg.parameters.width / 2;
    const ph = pg.parameters.height / 2;
    m.updateMatrix();
    const base = pos.length / 3;
    for (const [px, py, uu, vv] of [[-pw, -ph, 0, v0], [pw, -ph, u1, v0], [pw, ph, u1, v1], [-pw, ph, 0, v1]] as const) {
      v3.set(px, py, 0).applyMatrix4(m.matrix);
      pos.push(v3.x, v3.y, v3.z);
      uv.push(uu, vv);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m0 = items[0]!.material as THREE.MeshBasicMaterial;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: m0.side, toneMapped: m0.toneMapped });
  const out = new THREE.Mesh(geo, mat);
  out.renderOrder = items[0]!.renderOrder;
  out.userData.noAO = true;
  for (const m of items) {
    m.removeFromParent();
    m.geometry.dispose();
    (m.material as THREE.MeshBasicMaterial).map?.dispose();
    (m.material as THREE.Material).dispose();
  }
  parent.add(out);
  return out;
}

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export function smooth(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** 작은 이름표(어두운 바탕 판 + 글자) — 두 모드에서 모두 읽힌다. 앞면 +z, 판 가운데가 원점. h: 글자 높이(m) */
export function tag(text: string, h: number, color = BUILD_COLOR): THREE.Mesh {
  const px = 64;
  const cv = document.createElement('canvas');
  const g0 = cv.getContext('2d')!;
  g0.font = `800 ${px}px ${FONT}`;
  const tw = Math.ceil(g0.measureText(text).width);
  cv.width = tw + 56;
  cv.height = px + 36;
  const g = cv.getContext('2d')!;
  g.fillStyle = 'rgba(10,14,20,0.9)';
  roundRect(g, 0, 0, cv.width, cv.height, 18);
  g.fill();
  g.fillStyle = css(color);
  g.fillRect(0, 10, 8, cv.height - 20);
  g.font = `800 ${px}px ${FONT}`;
  g.fillStyle = '#ffffff';
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText(text, 30, cv.height / 2 + 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const hh = h * (cv.height / px);
  const m = new THREE.Mesh(new THREE.PlaneGeometry((hh * cv.width) / cv.height, hh), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.renderOrder = 3;
  return m;
}

/** 점 무늬 텍스처(돌·흙·콘크리트 겉면). 반복해 쓴다 */
export function speckle(base: string, dark: string, light: string, o: { n?: number; size?: number; blob?: [number, number]; rep?: [number, number] } = {}): THREE.CanvasTexture {
  const S = o.size ?? 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  const [r0, r1] = o.blob ?? [1, 5];
  let seed = 7;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < (o.n ?? 900); i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = r0 + rnd() * (r1 - r0);
    g.fillStyle = rnd() < 0.5 ? dark : light;
    g.globalAlpha = 0.25 + rnd() * 0.5;
    g.beginPath();
    g.ellipse(x, y, r, r * (0.6 + rnd() * 0.5), rnd() * 3, 0, Math.PI * 2);
    g.fill();
    // 이음이 보이지 않게 가장자리 되감기
    for (const [dx, dy] of [[S, 0], [-S, 0], [0, S], [0, -S]] as const) {
      if (x + dx > -r && x + dx < S + r && y + dy > -r && y + dy < S + r) {
        g.beginPath();
        g.ellipse(x + dx, y + dy, r, r * 0.8, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (o.rep) t.repeat.set(o.rep[0], o.rep[1]);
  return t;
}

/**
 * 화살표 묶음(속이 찬 막대 + 머리). 두 InstancedMesh(2번 그리기)로 여러 화살표를 한꺼번에.
 * set(i, 시작점, 방향(단위), 길이, 색, 굵기) — 길이가 아주 짧으면 숨긴다.
 */
export class ArrowSet extends THREE.Group {
  private shaft: THREE.InstancedMesh;
  private head: THREE.InstancedMesh;
  private tmpQ = new THREE.Quaternion();
  private tmpM = new THREE.Matrix4();
  private yAxis = new THREE.Vector3(0, 1, 0);
  private col = new THREE.Color();
  constructor(readonly n: number) {
    super();
    const shaftGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
    shaftGeo.translate(0, 0.5, 0);
    const headGeo = new THREE.ConeGeometry(1, 1, 10);
    headGeo.translate(0, 0.5, 0);
    const mat = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.shaft = new THREE.InstancedMesh(shaftGeo, mat(), n);
    this.head = new THREE.InstancedMesh(headGeo, mat(), n);
    for (const m of [this.shaft, this.head]) {
      m.frustumCulled = false;
      m.renderOrder = 4;
      this.add(m);
    }
    for (let i = 0; i < n; i++) this.hide(i);
    this.shaft.setColorAt(0, this.col.set(0xffffff));
    this.head.setColorAt(0, this.col.set(0xffffff));
  }
  hide(i: number): void {
    this.tmpM.makeScale(0, 0, 0);
    this.shaft.setMatrixAt(i, this.tmpM);
    this.head.setMatrixAt(i, this.tmpM);
    this.shaft.instanceMatrix.needsUpdate = true;
    this.head.instanceMatrix.needsUpdate = true;
  }
  set(i: number, from: THREE.Vector3, dir: THREE.Vector3, len: number, color: number, thick = 0.012): void {
    if (len < 0.03) {
      this.hide(i);
      return;
    }
    this.tmpQ.setFromUnitVectors(this.yAxis, dir);
    const headLen = Math.min(len * 0.45, thick * 5);
    const shaftLen = Math.max(0.001, len - headLen);
    this.tmpM.compose(from, this.tmpQ, new THREE.Vector3(thick, shaftLen, thick));
    this.shaft.setMatrixAt(i, this.tmpM);
    const hp = from.clone().addScaledVector(dir, shaftLen);
    this.tmpM.compose(hp, this.tmpQ, new THREE.Vector3(thick * 2.6, headLen, thick * 2.6));
    this.head.setMatrixAt(i, this.tmpM);
    this.col.set(color);
    this.shaft.setColorAt(i, this.col);
    this.head.setColorAt(i, this.col);
    this.shaft.instanceMatrix.needsUpdate = true;
    this.head.instanceMatrix.needsUpdate = true;
    if (this.shaft.instanceColor) this.shaft.instanceColor.needsUpdate = true;
    if (this.head.instanceColor) this.head.instanceColor.needsUpdate = true;
  }
}

/** 조작 칸 토글 단추 묶음(여러 개를 따로 켜고 끈다). 글은 labels(data.ts) */
export function toggleRow(panel: ExpPanel, labels: string[], onToggle: (i: number, on: boolean) => void, hints: string[] = []): { el: HTMLElement; set(i: number, on: boolean): void } {
  const d = document.createElement('div');
  d.className = 'mk-exp-seg';
  d.style.flexWrap = 'wrap';
  d.innerHTML = labels.map((_l, i) => `<button type="button" data-i="${i}" title="${hints[i] ?? ''}"></button>`).join('');
  const btns = [...d.querySelectorAll<HTMLButtonElement>('button')];
  btns.forEach((b, i) => {
    b.textContent = labels[i]!;
    b.addEventListener('click', () => {
      const on = !b.classList.contains('is-on');
      b.classList.toggle('is-on', on);
      onToggle(i, on);
    });
  });
  panel.body.appendChild(d);
  return { el: d, set: (i, on) => btns[i]?.classList.toggle('is-on', on) };
}

/** 작은 사람 모양(키 1.66 m 기준 비교용 아님 — 모형 위 점검원). 단순 캡슐 + 안전모. 원점 = 발 아래 */
export function worker(scale: number, shirt = 0xf08a1c): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2 * scale, 0.7 * scale, 3, 8), new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.7 }));
  body.position.y = 0.55 * scale;
  const hat = new THREE.Mesh(new THREE.SphereGeometry(0.2 * scale, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffd23a, roughness: 0.5 }));
  hat.position.y = 1.13 * scale;
  g.add(body, hat);
  return g;
}

/**
 * 이름표 여러 개를 한 텍스처 아틀라스에 모아 한 메시로(그리기 1번). 판은 +z 를 본다.
 * items 의 pos 는 판 가운데(부모 좌표), h 는 글자 줄 높이(m).
 */
export function labelSheet(items: { text: string; pos: [number, number, number]; color?: number }[], h: number): THREE.Mesh {
  const px = 52;
  const rowH = px + 28;
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = `800 ${px}px ${FONT}`;
  const widths = items.map((it) => Math.ceil(probe.measureText(it.text).width) + 56);
  const W = Math.min(2048, Math.max(...widths));
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = rowH * items.length;
  const g = cv.getContext('2d')!;
  g.textBaseline = 'middle';
  g.font = `800 ${px}px ${FONT}`;
  items.forEach((it, i) => {
    const y = i * rowH;
    g.fillStyle = 'rgba(10,14,20,0.9)';
    roundRect(g, 0, y + 2, widths[i]!, rowH - 4, 16);
    g.fill();
    g.fillStyle = css(it.color ?? BUILD_COLOR);
    g.fillRect(0, y + 12, 7, rowH - 24);
    g.fillStyle = '#ffffff';
    g.fillText(it.text, 28, y + rowH / 2 + 2);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  items.forEach((it, i) => {
    const hh = h;
    const ww = (hh * widths[i]!) / rowH;
    const [cx, cy, cz] = it.pos;
    const k = pos.length / 3;
    pos.push(cx - ww / 2, cy - hh / 2, cz, cx + ww / 2, cy - hh / 2, cz, cx + ww / 2, cy + hh / 2, cz, cx - ww / 2, cy + hh / 2, cz);
    const u1 = widths[i]! / W;
    const v0 = 1 - (i + 1) / items.length;
    const v1 = 1 - i / items.length;
    uv.push(0, v0, u1, v0, u1, v1, 0, v1);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.renderOrder = 3;
  return m;
}
