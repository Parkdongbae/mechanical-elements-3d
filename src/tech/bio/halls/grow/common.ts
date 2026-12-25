// 기르고 발효하는 관 공통 도우미 — 구역 a·b·c·d 와 ★ pea 가 함께 쓴다.
// 본보기 관(src/tech/energy/halls/renew/common.ts)의 것을 옮겨 쓴다 — 같은 이름의 도우미는 같은 일을 한다.
//
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — 관을 다 지은 뒤 index.ts 에서 한 번에 합친다(mergeStatic + collapseStatics).
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 내 묶음)에 따로 붙인다.
//
// 들어 있는 것:
//   색: GROW_COLOR·GROW_2, 구역색 A~D_COLOR, MICROBE(쓸모 있는 미생물)·OTHER(다른 미생물)·POLLEN(꽃가루)·HEAT(열)·WATER(물)
//   재질 M: 받침·빛 띠·돌·쇠·구리·놋쇠·나무·벽돌·흙·풀·벽·지붕·물·유리·종이·줄·꼭짓점 색(vc)·미생물·꽃가루·열·성공 초록
//   지을 때: addStatic·roundPlinth·boxPlinth·plinthFor·light(전시 조명)·tag·tagSheet·TagBag(이름표 모으기)·canvasTex·Board(다시 그리는 그림판)·rod·placeRod·disposeTree·
//           photoStand(전시대 사진을 작은 액자로 세움)·ibeamGeo(I자 보 단면을 민 꼴)
//   화살표: Arrow3(3D 화살표 하나 — set(from, to)로 다시 놓음)·arrow2d(그림판 위 화살표)
//   전시대: Exp(조작 칸 짓기)·infoInto(여섯 물음·함께 알아 둘 것·사진·더 보기)·photosInto
//   체험 창: ensureCss·el·btn·resultLine·levelRow(쉬움/보통)·pickOn(화면 눌러 맞히기)·fitView/focusFit(좁은 화면 카메라 맞춤)·slotView·holdLamp
//   계산: smooth·clamp01·lerp·ease·rng
// 창 꾸밈 클래스는 「gw-」 로 시작한다(다른 관의 「ar-」「cr-」 와 겹치지 않게). 전역 .mk-btn.is-on 대신 .mk-btn.gw-on.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { darkMetal, emissive } from '../../../../musk/kit/mats';
import { lightCone } from '../../../../musk/kit/fx';
import { LAYER_NO_REFLECT } from '../../../../musk/kit/env';
import { BRIGHT } from '../../../../musk/kit/theme';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { sfx } from '../../../../musk/kit/audio';
import { sixCard } from '../../../shared/sixCard';
import { photoFigure, photoFrame, photosFor } from '../../../shared/photo';
import { BIO_PHOTOS } from '../../photos';
import { ROOM_W, ROOM_D, type Slot } from './zone';
import { UI, PHOTO_SKIP, type StationText } from './data';

/** 이 관에 거는 사진(제목에 값 표 채택 줄에 없는 때가 든 것은 뺀다 — data.ts 의 PHOTO_SKIP) */
const PHOTOS = BIO_PHOTOS.filter((p) => !PHOTO_SKIP.includes(p.id));

/** 관 주제색: 곡식 금빛 + 옅은 볏짚빛(registry 의 grow 색과 같다) */
export const GROW_COLOR = 0xc08a2e;
export const GROW_2 = 0xf6ead2;
/** 구역 색: A 옹기 주황 → B 완두 초록 → C 꽃 분홍 → D 물 청록 */
export const A_COLOR = 0xd08a34;
export const B_COLOR = 0x67a84c;
export const C_COLOR = 0xc4608a;
export const D_COLOR = 0x2f9aa8;
/** 색 약속: 쓸모 있는 미생물 연노랑 · 다른 미생물 회보라 · 꽃가루 노랑 · 열 붉은 주황 · 물 파랑 */
export const MICROBE = 0xf4d35e;
export const OTHER = 0x8a7a9c;
export const POLLEN = 0xffc629;
export const HEAT = 0xe8502c;
export const WATER = 0x4aa0d8;
/** 「잘 맞아요」 초록 */
export const OK_GREEN = 0x3fbf6a;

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
  /** 움직이지 않는 메시를 넣는 묶음(주인이 build 끝에 합친다) */
  statics: THREE.Group;
  bright: boolean;
  M: ReturnType<typeof shared>;
}

const std = (color: number | THREE.Color, metalness: number, roughness: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, metalness, roughness });

/** 콘크리트 결(옅은 얼룩·작은 구멍) 텍스처 — 콘크리트 재질 공용 */
export function grainTex(base: [number, number, number], seed: number, pores = true): THREE.CanvasTexture {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
    g.fillRect(0, 0, 256, 256);
    const r = rng(seed);
    for (let i = 0; i < 700; i++) {
      const v = (r() - 0.5) * 22;
      g.fillStyle = `rgba(${Math.round(base[0] + v)},${Math.round(base[1] + v)},${Math.round(base[2] + v)},0.45)`;
      g.fillRect(r() * 256, r() * 256, 1 + r() * 5, 1 + r() * 5);
    }
    if (pores) {
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(40,40,40,${0.18 + r() * 0.2})`;
        g.beginPath();
        g.arc(r() * 256, r() * 256, 0.6 + r() * 1.4, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** 어두운 모드에서만 색을 낮춘다(어두운 모드는 화면을 밝게 올려 그려서 밝은 콘크리트가 하얗게 날아간다) */
export function dimIf(hex: number, bright: boolean, k = 0.62): THREE.Color {
  const col = new THREE.Color(hex);
  return bright ? col : col.multiplyScalar(k);
}

function shared(P: Palette, bright: boolean) {
  return {
    plinth: P.get('gw:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x1d2024, rough: 0.4 }))),
    plinthTop: P.get('gw:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x121417, 0.3, 0.3))),
    glow: P.get('gw:glow', () => emissive(GROW_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('gw:glowA', () => emissive(A_COLOR, bright ? 2.0 : 3.2)),
    glowB: P.get('gw:glowB', () => emissive(B_COLOR, bright ? 2.0 : 3.2)),
    glowC: P.get('gw:glowC', () => emissive(C_COLOR, bright ? 2.0 : 3.2)),
    glowD: P.get('gw:glowD', () => emissive(D_COLOR, bright ? 2.0 : 3.2)),
    frame: P.get('gw:frame', () => darkMetal({ color: 0x2a2d31, rough: 0.45 })),
    can: P.get('gw:can', () => darkMetal({ color: 0x141618 })),
    lens: P.get('gw:lens', () => emissive(0xfff1dc, 6)),
    lamp: P.get('gw:lamp', () => emissive(0xffe2b0, bright ? 2.6 : 4.2)),
    /** 돌(받침·맷돌) */
    stone: P.get('gw:stone', () => new THREE.MeshStandardMaterial({ color: dimIf(0xc4bfb4, bright), map: grainTex([200, 196, 186], 3), roughness: 0.9 })),
    stoneDark: P.get('gw:stoneDark', () => new THREE.MeshStandardMaterial({ color: dimIf(0x8f8b84, bright), map: grainTex([160, 156, 148], 5), roughness: 0.92 })),
    /** 쇠(기둥·보·기계) */
    steel: P.get('gw:steel', () => std(dimIf(0x9aa0a6, bright, 0.8), 0.6, 0.42)),
    steelDark: P.get('gw:steelDark', () => std(dimIf(0x4a5057, bright), 0.6, 0.45)),
    iron: P.get('gw:iron', () => std(bright ? 0x3b4046 : 0x1d2124, 0.5, 0.55)),
    copper: P.get('gw:copper', () => std(0xc8763a, 0.7, 0.35)),
    brass: P.get('gw:brass', () => std(0xc9a24a, 0.7, 0.35)),
    wood: P.get('gw:wood', () => std(dimIf(0xa8743f, bright, 0.8), 0.0, 0.66)),
    woodDark: P.get('gw:woodDark', () => std(0x6a4526, 0.0, 0.62)),
    brick: P.get('gw:brick', () => std(dimIf(0xa8563a, bright), 0.0, 0.85)),
    soil: P.get('gw:soil', () => std(bright ? 0x8a6a48 : 0x5e4630, 0.0, 0.95)),
    coal: P.get('gw:coal', () => (bright ? std(0x1c1d20, 0.1, 0.55) : Object.assign(std(0x060607, 0, 1), { envMapIntensity: 0.3 }))),
    grass: P.get('gw:grass', () => std(dimIf(0x7fa85a, bright, 0.6), 0, 0.9)),
    wall: P.get('gw:plaster', () => std(dimIf(0xeadfca, bright, 0.65), 0, 0.85)),
    roof: P.get('gw:roof', () => std(dimIf(0x5a6470, bright, 0.8), 0, 0.7)),
    water: P.get('gw:water', () => new THREE.MeshStandardMaterial({ color: bright ? 0x4aa0d8 : 0x1f5f92, metalness: 0.1, roughness: bright ? 0.15 : 0.4, transparent: true, opacity: 0.78 })),
    glass: P.get('gw:glass', () => new THREE.MeshStandardMaterial({ color: dimIf(0xcfe2ea, bright, 0.3), metalness: 0.1, roughness: 0.08, transparent: true, opacity: bright ? 0.28 : 0.16, depthWrite: false })),
    paper: P.get('gw:paper', () => std(0xe9dcc0, 0.0, 0.85)),
    rope: P.get('gw:rope', () => std(0x4a3a2a, 0.0, 0.8)),
    /** 식물·씨앗·그릇처럼 색이 여럿인 덩어리(꼭짓점 색 — kit 의 paintG 로 칠해 한 번에 그린다) */
    vc: P.get('gw:vc', () => new THREE.MeshStandardMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(bright ? 1 : 0.34), vertexColors: true, roughness: 0.75, side: THREE.DoubleSide })),
    /** 위와 같되 반들거린다(옹기·씨앗·유리병 속 물) */
    vcGloss: P.get('gw:vcGloss', () => new THREE.MeshStandardMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(bright ? 1 : 0.34), vertexColors: true, roughness: 0.32 })),
    /** 되풀이 물체(InstancedMesh)에 색을 하나씩 줄 때 */
    inst: P.get('gw:inst', () => new THREE.MeshStandardMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(bright ? 1 : 0.34), roughness: 0.55 })),
    /** 빛나는 점(밝은/어두운 모드 모두 색이 읽힌다) */
    microbe: P.get('gw:microbe', () => glowStd(MICROBE, bright)),
    pollen: P.get('gw:pollen', () => glowStd(POLLEN, bright)),
    heat: P.get('gw:heat', () => glowStd(HEAT, bright)),
    okGreen: P.get('gw:ok', () => glowStd(OK_GREEN, bright))
  };
}

const glowStd = (color: number, bright: boolean): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: bright ? 0.5 : 1.0, roughness: 0.5 });

/** 구역마다 자기 정적 묶음을 갖도록 name 을 다르게 준다(예: 'gw:b'). 재질 모음 P 를 함께 쓰면 끝에 한 묶음으로 합칠 수 있다 */
export function makeCtx(kit: HallKit, name = 'gw:statics', P = new Palette()): Ctx {
  const statics = new THREE.Group();
  statics.name = name;
  kit.root.add(statics);
  return { kit, P, statics, bright: kit.bright, M: shared(P, kit.bright) };
}

/** 메시 하나를 정적 묶음에 */
export function addStatic(c: Ctx, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  c.statics.add(m);
  return m;
}

/** 둥근 받침(정적 묶음). 윗면 높이 h */
export function roundPlinth(c: Ctx, x: number, z: number, r: number, h: number, collide = true, glow?: THREE.Material): void {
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
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), c.M.plinth);
  body.position.set(x, 0, z);
  body.receiveShadow = true;
  const top = new THREE.Mesh(new THREE.CircleGeometry(r - e - 0.01, 40), c.M.plinthTop);
  top.rotation.x = -Math.PI / 2;
  top.position.set(x, h + 0.003, z);
  top.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.06, 0.016, 6, 56), glow ?? c.M.glow);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 0.05, z);
  c.statics.add(body, top, ring);
  if (collide) c.kit.collider.addCircle(x, z, r + 0.12);
}

/** 네모 받침(정적 묶음). 가운데 [x,z], 반 너비 hw·반 깊이 hd, 윗면 높이 h. 둘레 아래에 구역색 빛 띠. yaw 로 돌릴 수 있다(0 또는 π 면 그대로) */
export function boxPlinth(c: Ctx, x: number, z: number, hw: number, hd: number, h: number, collide = true, glow?: THREE.Material): void {
  const body = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, h - 0.1, hd * 2), c.M.plinth);
  body.position.set(x, 0.08 + (h - 0.1) / 2, z);
  body.receiveShadow = true;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 - 0.1, 0.08, hd * 2 - 0.1), c.M.frame);
  foot.position.set(x, 0.04, z);
  const top = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.02, 0.03, hd * 2 + 0.02), c.M.plinthTop);
  top.position.set(x, h - 0.015, z);
  top.receiveShadow = true;
  if (h > 0.11) c.statics.add(body);
  c.statics.add(foot, top);
  for (const [w, d, ox, oz] of [
    [hw * 2 - 0.1, 0.02, 0, hd - 0.05],
    [hw * 2 - 0.1, 0.02, 0, -hd + 0.05],
    [0.02, hd * 2 - 0.1, hw - 0.05, 0],
    [0.02, hd * 2 - 0.1, -hw + 0.05, 0]
  ] as const) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), glow ?? c.M.glow);
    s.position.set(x + ox, 0.07, z + oz);
    c.statics.add(s);
  }
  if (collide) c.kit.collider.addBox(x, z, hw + 0.1, hd + 0.1);
}

/** 자리(slot) 꼴대로 받침을 짓고 윗면 높이를 돌려준다(껍데기 전시대·작업자 공용). wall 은 받침 없이 0. 전시대 윗면 y 는 이 값을 쓴다 */
export function plinthFor(c: Ctx, s: Slot, glow?: THREE.Material): number {
  const r = Math.min(s.r, 2.2);
  if (s.plinth === 'round') {
    const h = 0.75;
    roundPlinth(c, s.pos[0], s.pos[1], Math.min(1.1, r * 0.6), h, true, glow);
    return h;
  }
  if (s.plinth === 'box') {
    const h = 0.8;
    boxPlinth(c, s.pos[0], s.pos[1], Math.min(1.3, r * 0.62), Math.min(0.8, r * 0.4), h, true, glow);
    return h;
  }
  return 0;
}

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다). 그림자 조명은 주인만 쓴다 */
export function light(
  c: Ctx,
  from: [number, number, number],
  to: [number, number, number],
  o: { color?: number; intensity?: number; angle?: number; cone?: number; shadow?: boolean } = {}
): THREE.SpotLight {
  const color = o.color ?? 0xf4f1ea;
  const angle = o.angle ?? 0.3;
  // 어두운 모드는 화면 밝기를 올려 그리므로 같은 세기면 밝은 콘크리트가 하얗게 날아간다 — 어두운 모드에서는 빛을 줄인다
  const s = new THREE.SpotLight(color, (o.intensity ?? 160) * (c.kit.bright ? 2.2 : 1.25), 0, angle, 0.5, 2);
  s.position.set(...from);
  s.target.position.set(...to);
  if (o.shadow && c.kit.quality === 'high' && c.kit.shadowBudget > 0) {
    c.kit.shadowBudget--;
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.bias = -0.0004;
    s.shadow.normalBias = 0.03;
    s.shadow.camera.near = 1;
    s.shadow.camera.far = 26;
  }
  c.kit.root.add(s, s.target);
  const fix = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.26, 12), c.M.can);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), c.M.lens);
  lens.rotation.x = Math.PI / 2;
  lens.position.y = -0.131;
  fix.add(can, lens);
  fix.position.set(from[0], from[1] + 0.1, from[2]);
  fix.lookAt(...to);
  fix.rotateX(-Math.PI / 2);
  c.statics.add(fix);
  if (o.cone && !c.kit.bright) {
    const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const len = d.length();
    const cone = lightCone(len, Math.tan(angle) * len * 0.9, color, o.cone, 0.1);
    cone.position.set(...from);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize());
    cone.layers.set(LAYER_NO_REFLECT);
    c.kit.root.add(cone);
  }
  return s;
}

export function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 값 v 를 목표 to 로 부드럽게(속도 k) */
export const ease = (v: number, to: number, dt: number, k = 4): number => v + (to - v) * (1 - Math.exp(-k * dt));

/** 결정적 난수(같은 모양이 매번 나오게) */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ───────── 글자 이름표 ─────────

type TagItem = { text: string; pos: [number, number, number]; yaw?: number; pitch?: number; color?: number };

/** 여러 이름표를 한 텍스처 아틀라스로(그리기 호출 1). items 의 pos 는 group 좌표, 판은 +z 를 본다(yaw 로 돌림). 한 면만 그린다(뒤에서 글자가 뒤집혀 보이지 않게) */
export function tagSheet(items: TagItem[], h: number): THREE.Mesh {
  const px = 56;
  const rowH = px + 30;
  const cv = document.createElement('canvas');
  const g0 = cv.getContext('2d')!;
  g0.font = `800 ${px}px ${FONT}`;
  const W = 2048;
  const widths = items.map((it) => Math.min(W, Math.ceil(g0.measureText(it.text).width) + 48));
  const place: { x: number; y: number; w: number }[] = [];
  let x = 0;
  let y = 0;
  for (const w of widths) {
    if (x + w > W) {
      x = 0;
      y += rowH + 4;
    }
    place.push({ x, y, w });
    x += w + 4;
  }
  const Hc = 1 << Math.ceil(Math.log2(y + rowH + 4));
  cv.width = W;
  cv.height = Hc;
  const g = cv.getContext('2d')!;
  items.forEach((it, i) => {
    const p = place[i]!;
    g.fillStyle = 'rgba(20,22,25,0.9)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? GROW_COLOR);
    g.fillRect(p.x, p.y + 10, 7, rowH - 20);
    g.font = `800 ${px}px ${FONT}`;
    g.fillStyle = '#f3f5f7';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(it.text, p.x + 24, p.y + rowH / 2 + 2);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const geos: THREE.BufferGeometry[] = [];
  const hh = h * (rowH / px);
  items.forEach((it, i) => {
    const p = place[i]!;
    const ww = (hh * p.w) / rowH;
    const geo = new THREE.PlaneGeometry(ww, hh);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (p.x + uv.getX(k) * p.w) / W, 1 - (p.y + (1 - uv.getY(k)) * rowH) / Hc);
    if (it.pitch) geo.rotateX(-it.pitch);
    if (it.yaw) geo.rotateY(it.yaw);
    geo.translate(...it.pos);
    geos.push(geo);
  });
  const merged = mergeIndexed(geos);
  const m = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.FrontSide, toneMapped: false }));
  m.renderOrder = 3;
  return m;
}

/** 이름표 한 줄 */
export function tag(text: string, h: number, color = GROW_COLOR): THREE.Mesh {
  return tagSheet([{ text, pos: [0, 0, 0], color }], h);
}

/** 이름표 모으기: 정적 이름표는 구역마다 add 로 모았다가 flush 로 한 판(그리기 호출 1)으로 */
export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number) {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; pitch?: number; color?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name = 'gw:tags'): THREE.Mesh | null {
    if (!this.items.length) return null;
    const m = tagSheet(this.items, this.h);
    m.name = name;
    parent.add(m);
    this.items = [];
    return m;
  }
}

function mergeIndexed(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let n = 0;
  let ni = 0;
  for (const g of list) {
    n += g.attributes.position!.count;
    ni += g.index!.count;
  }
  const pos = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const nor = new Float32Array(n * 3);
  const idx = new Uint32Array(ni);
  let o = 0;
  let oi = 0;
  for (const g of list) {
    const cnt = g.attributes.position!.count;
    pos.set(g.attributes.position!.array as Float32Array, o * 3);
    uv.set(g.attributes.uv!.array as Float32Array, o * 2);
    nor.set(g.attributes.normal!.array as Float32Array, o * 3);
    const gi = g.index!.array;
    for (let k = 0; k < gi.length; k++) idx[oi + k] = gi[k]! + o;
    o += cnt;
    oi += gi.length;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/** 캔버스 텍스처 하나 만들기 */
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d')!;
  draw(g);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 그림판(캔버스로 그리고 다시 그릴 수 있는 판). 앞면 +z, 가운데가 원점. 조명을 받지 않는 재질이라 밝은/어두운 모드 모두 그린 색 그대로 읽힌다 */
export class Board {
  readonly mesh: THREE.Mesh;
  readonly g: CanvasRenderingContext2D;
  readonly tex: THREE.CanvasTexture;
  constructor(
    readonly pw: number,
    readonly ph: number,
    w: number,
    h: number,
    private draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
    glow = 0.85
  ) {
    const cv = document.createElement('canvas');
    cv.width = pw;
    cv.height = ph;
    this.g = cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, color: new THREE.Color(1, 1, 1).multiplyScalar(Math.min(1, 0.15 + glow)), toneMapped: false }));
    this.redraw();
  }
  redraw(): void {
    this.g.clearRect(0, 0, this.pw, this.ph);
    this.draw(this.g, this.pw, this.ph);
    this.tex.needsUpdate = true;
  }
  setDraw(f: (g: CanvasRenderingContext2D, w: number, h: number) => void): void {
    this.draw = f;
    this.redraw();
  }
}

/** 두 점을 잇는 둥근 막대 메시 */
export function rod(a: [number, number, number], b: [number, number, number], r: number, mat: THREE.Material, seg = 8): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  return m;
}

/** 막대 메시를 두 점 사이로 다시 놓기(원래 길이 len0) */
export function placeRod(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, len0 = 1): void {
  const d = b.clone().sub(a);
  const len = d.length();
  m.position.copy(a).add(b).multiplyScalar(0.5);
  if (len > 1e-6) m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.scale.set(1, len / len0, 1);
}

/** I자 보 한 토막: 높이 h, 날개 폭 b, 길이 len(x 방향), 날개 두께 tf, 몸통 두께 tw. 가운데가 원점 */
export function ibeamGeo(len: number, h: number, b: number, tf = h * 0.12, tw = h * 0.08): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  const hb = b / 2;
  const hh = h / 2;
  const hw = tw / 2;
  sh.moveTo(-hb, -hh);
  sh.lineTo(hb, -hh);
  sh.lineTo(hb, -hh + tf);
  sh.lineTo(hw, -hh + tf);
  sh.lineTo(hw, hh - tf);
  sh.lineTo(hb, hh - tf);
  sh.lineTo(hb, hh);
  sh.lineTo(-hb, hh);
  sh.lineTo(-hb, hh - tf);
  sh.lineTo(-hw, hh - tf);
  sh.lineTo(-hw, -hh + tf);
  sh.lineTo(-hb, -hh + tf);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false });
  geo.translate(0, 0, -len / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/** 버리기(체험 중 따로 만든 것) */
export function disposeTree(o: THREE.Object3D): void {
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.geometry && m.geometry !== SHAFT && m.geometry !== HEAD) m.geometry.dispose();
  });
  o.removeFromParent();
}

// ───────── 에너지 화살표 ─────────

const UP = new THREE.Vector3(0, 1, 0);
const SHAFT = new THREE.CylinderGeometry(1, 1, 1, 10);
const HEAD = new THREE.ConeGeometry(1, 1, 14);

/**
 * 3D 화살표 하나(몸통 + 머리, 머리가 to 쪽). 같은 몸통·머리 꼴을 함께 써서 만들기 가볍다. set 으로 다시 놓고, visible 로 숨긴다.
 *   const a = new Arrow3(c.M.move, 0.02); group.add(a.group); a.set(from, to);
 */
export class Arrow3 {
  readonly group = new THREE.Group();
  private shaft: THREE.Mesh;
  private head: THREE.Mesh;
  constructor(mat: THREE.Material, private r = 0.02) {
    this.shaft = new THREE.Mesh(SHAFT, mat);
    this.head = new THREE.Mesh(HEAD, mat);
    this.group.add(this.shaft, this.head);
  }
  set(from: THREE.Vector3, to: THREE.Vector3, r = this.r): this {
    const d = to.clone().sub(from);
    const len = d.length();
    if (len < 1e-5) {
      this.group.visible = false;
      return this;
    }
    d.divideScalar(len);
    const headL = Math.min(r * 4.2, len * 0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d);
    this.shaft.position.copy(from).addScaledVector(d, (len - headL) / 2);
    this.shaft.quaternion.copy(q);
    this.shaft.scale.set(r, Math.max(1e-4, len - headL), r);
    this.head.position.copy(from).addScaledVector(d, len - headL / 2);
    this.head.quaternion.copy(q);
    this.head.scale.set(r * 2.6, headL, r * 2.6);
    return this;
  }
  setMat(mat: THREE.Material): void {
    this.shaft.material = mat;
    this.head.material = mat;
  }
  get visible(): boolean {
    return this.group.visible;
  }
  set visible(v: boolean) {
    this.group.visible = v;
  }
}

/** 그림판 위 화살표 하나(머리가 (x1,y1)) */
export function arrow2d(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, w = 8, head = 22): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1 - Math.cos(a) * head * 0.8, y1 - Math.sin(a) * head * 0.8);
  g.stroke();
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - Math.cos(a - 0.45) * head, y1 - Math.sin(a - 0.45) * head);
  g.lineTo(x1 - Math.cos(a + 0.45) * head, y1 - Math.sin(a + 0.45) * head);
  g.closePath();
  g.fill();
}

// ───────── 체험 카메라 ─────────

type View = { pos: [number, number, number]; target: [number, number, number] };

/** 체험 카메라 맞춤: 좁은(세로) 화면에서는 전시물이 잘리지 않게 더 멀리 두고, 방 밖(벽 뒤)으로 나가면 같은 거리를 지키며 위로 올린다 */
export function fitView(v: View): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.7 : 1.3;
  const [tx, ty, tz] = v.target;
  let px = tx + (v.pos[0] - tx) * k;
  let py = ty + (v.pos[1] - ty) * k;
  let pz = tz + (v.pos[2] - tz) * k;
  const D = Math.hypot(px - tx, py - ty, pz - tz);
  const zMax = ROOM_D / 2 - 0.8;
  const xMax = ROOM_W / 2 - 0.8;
  if (Math.abs(pz) > zMax || Math.abs(px) > xMax) {
    pz = Math.max(-zMax, Math.min(zMax, pz));
    px = Math.max(-xMax, Math.min(xMax, px));
    const horiz = Math.hypot(px - tx, pz - tz);
    const up = Math.sqrt(Math.max(0.25, D * D - horiz * horiz));
    py = ty + Math.max(py - ty, Math.min(up, horiz * Math.tan((42 * Math.PI) / 180)));
    py = Math.min(py, 5.6);
  }
  return { pos: [px, py, pz], target: v.target };
}

export function focusFit(x: { focus(view: View, dur?: number): void }, v: View, dur?: number): void {
  x.focus(fitView(v), dur);
}

/** 전시물 앞(통로 쪽)에서 내려다보는 시점: slot 의 yaw 쪽으로 dist 만큼, 높이 h */
export function slotView(s: Slot, top: number, dist = 2.6, h = 1.5): View {
  const [x, z] = s.pos;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  return { pos: [x + fx * dist, top + h, z + fz * dist], target: [x, top + 0.35, z] };
}

// ───────── 체험 창 도우미(DOM) ─────────

export const SL_CSS = `
.gw-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.gw-row .mk-btn{flex:1 1 auto;margin:0}
.gw-host{display:flex;flex-direction:column;gap:9px}
.gw-host>*{margin-top:0;margin-bottom:0}
.gw-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.gw-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.gw-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.gw-res.info{display:block;background:rgba(125,136,148,.16);border:1px solid rgba(160,172,186,.6)}
.gw-sec{margin:8px 0 4px;font-size:13px;font-weight:900;opacity:.85}
.gw-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(242,194,48,.14);border:1px solid rgba(242,194,48,.5)}
.gw-tip:empty{display:none}
.gw-pick{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.gw-pick button,.gw-why button,.gw-grid button{border-radius:9px;border:1px solid rgba(140,150,162,.65);background:rgba(125,136,148,.12);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:6px 7px;line-height:1.3}
.gw-pick button{flex:1 1 30%;min-height:38px}
.gw-pick button.sel,.gw-grid button.sel{background:rgba(242,194,48,.32);border-color:#f2c230}
.gw-pick button.done,.gw-grid button.done{opacity:.5;border-color:rgba(110,210,140,.75);cursor:default}
.gw-pick button.bad,.gw-grid button.bad,.gw-why button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3);box-shadow:0 0 0 2px rgba(255,106,80,.5)}
.gw-pick button.good,.gw-grid button.good,.gw-why button.good{border-color:rgba(110,210,140,.85);background:rgba(60,160,90,.28)}
.gw-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;margin:4px 0}
.gw-grid button{min-height:38px;font-size:12.5px}
.gw-why{display:flex;flex-direction:column;gap:5px;margin:6px 0}
.gw-why button{text-align:left;min-height:36px}
.gw-why p{margin:0;font-size:13px;font-weight:800}
.gw-blink{animation:gwBlink 1s ease-in-out infinite}
@keyframes gwBlink{0%,100%{box-shadow:0 0 0 0 rgba(242,194,48,0)}50%{box-shadow:0 0 0 4px rgba(242,194,48,.85)}}
.mk-btn.gw-on{background:#2f7a3b;color:#fff;border-color:transparent}
.gw-state{margin:4px 0;font-size:13.5px;font-weight:800;line-height:1.45;opacity:.9}
.gw-bar{position:relative;height:20px;border-radius:9px;background:rgba(128,128,128,.22);margin:4px 0;overflow:hidden}
.gw-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:9px;transition:width .35s}
.gw-bar b{position:absolute;left:8px;top:0;font-size:12px;line-height:20px;font-weight:900;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.45)}
.gw-count{margin:4px 0;font-weight:900;font-size:14px}
@media (max-width:760px){.gw-grid button{min-height:34px;font-size:11.5px;padding:4px}.gw-pick button{font-size:12px;min-height:34px}}
`;

let cssOn = false;
export function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.biogrow = '1';
  s.textContent = SL_CSS;
  document.head.appendChild(s);
  cssOn = true;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

/** 단추 하나(data-k 를 달아 검증 스크립트가 누른다) */
export function btn(text: string, k: string, onClick: () => void, cls = 'mk-btn'): HTMLButtonElement {
  const b = el('button', cls, text);
  b.type = 'button';
  b.dataset.k = k;
  b.addEventListener('click', onClick);
  return b;
}

/** 결과 줄(ok 성공 · bad 실패 까닭 · info 안내) */
export function resultLine(parent: HTMLElement): { el: HTMLElement; set(kind: 'ok' | 'bad' | 'info' | '', text: string): void; kind(): string } {
  const d = el('div', 'gw-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  return {
    el: d,
    set(kind, text): void {
      if (k === kind && d.textContent === text) return;
      k = kind;
      d.className = `gw-res ${kind}`;
      d.textContent = text;
      if (kind === 'ok') sfx('ok');
      else if (kind === 'bad') sfx('wrong');
      // 결과 글이 창 아래에 가려 있으면 보이는 데까지만 굴린다
      if (kind && text) requestAnimationFrame(() => d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    },
    kind: () => k
  };
}

/** 쉬움/보통 고르기(ExpPanel.choices) + 설명 한 줄 */
export function levelRow(p: ExpPanel, easyText: string, normalText: string, onPick: (easy: boolean) => void): void {
  const help = el('p', 'mk-exp-note', easyText);
  p.choices(UI.levels, (i) => {
    help.textContent = i === 0 ? easyText : normalText;
    onPick(i === 0);
  });
  p.body.appendChild(help);
}

/** 사진 액자 위 제목 묶음 — index.ts 가 끝에 한 번 flush 한다(그리기 호출 1) */
export const PHOTO_TAGS = new TagBag(0.036);

/** 창 안 사진 칸(사진 표에 이 전시대 사진이 있을 때만 — 없으면 아무것도 넣지 않는다) */
export function photosInto(parent: HTMLElement, stationId: string): void {
  for (const p of photosFor(PHOTOS,stationId)) {
    const f = photoFigure('bio',p, p.title);
    if (f) parent.appendChild(f);
  }
}

/**
 * 전시대 곁에 사진 액자 하나 세우기(사진 표에 그 전시대 사진이 있을 때만). 액자 앞면이 통로를 보게 slot.yaw 로 돌리고,
 * 받침 윗면 높이 top 위에 쇠 다리 둘로 세운다. lx = 전시물 가운데에서 옆으로(+ 는 보는 사람의 오른쪽), lz = 앞뒤(+ 는 통로 쪽).
 * 그리기 호출 약 4. 사진이 없으면 아무것도 하지 않고 null.
 */
export function photoStand(c: Ctx, s: Slot, top: number, o: { lx?: number; lz?: number; y?: number; width?: number; index?: number } = {}): THREE.Group | null {
  const p = photosFor(PHOTOS,s.id)[o.index ?? 0];
  const fr = photoFrame('bio',p, { width: o.width ?? 0.62, bright: c.bright, frameColor: 0xb0743e });
  if (!fr) return null;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const lx = o.lx ?? 0;
  const lz = o.lz ?? -0.4;
  const y = top + (o.y ?? 0.75);
  fr.position.set(s.pos[0] + lx * fz + lz * fx, y, s.pos[1] - lx * fx + lz * fz);
  fr.rotation.y = s.yaw;
  c.kit.root.add(fr);
  // 사진 제목(액자 위) — 작은 이름표 묶음에 모은다
  if (p?.w && p.h) {
    const ht = (o.width ?? 0.62) / (p.w / p.h) / 2 + 0.085;
    PHOTO_TAGS.add(p.title, [s.pos[0] + lx * fz + lz * fx, y + ht + (o.width ?? 0.62) * 0.045, s.pos[1] - lx * fx + lz * fz], { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
  }
  // 테와 바탕은 정적 묶음으로 옮겨 함께 합친다(액자마다 그리기 호출 둘을 아낀다). 비율을 이미 아는 사진만
  if (p?.w && p.h) {
    fr.updateMatrixWorld(true);
    const [frame, back] = fr.children as THREE.Mesh[];
    const mats: [THREE.Mesh | undefined, string][] = [[frame, 'gw:photoFrame'], [back, 'gw:photoBack']];
    for (const [m, key] of mats) {
      if (!m) continue;
      const own = m.material as THREE.Material;
      const shared = c.P.get(key, () => own.clone());
      own.dispose();
      m.material = shared;
      m.removeFromParent();
      m.matrixWorld.decompose(m.position, m.quaternion, m.scale);
      c.statics.add(m);
    }
  }
  // 액자 뒤 쇠 다리 둘(정적 묶음)
  const legW = (o.width ?? 0.62) * 0.36;
  const legH = y - top + 0.04;
  for (const sx of [-legW, legW]) {
    const bx = lx + sx;
    const bz = lz - 0.032;
    addStatic(c, new THREE.CylinderGeometry(0.011, 0.011, legH, 8), c.M.steelDark, s.pos[0] + bx * fz + bz * fx, top + legH / 2, s.pos[1] - bx * fx + bz * fz);
  }
  return fr;
}

/**
 * 체험 중 화면을 눌러 물체 맞히기: 캔버스 클릭(끌기 아님) → 광선 → targets 중 맞은 것.
 * 돌려준 함수를 부르면 듣기를 멈춘다(exit 에서).
 */
export function pickOn(c: Ctx, targets: THREE.Object3D[], onHit: (hit: THREE.Intersection) => void): () => void {
  const elc = c.kit.renderer.domElement;
  const ray = new THREE.Raycaster();
  let down: [number, number] | null = null;
  const pd = (e: PointerEvent): void => {
    down = [e.clientX, e.clientY];
  };
  const pu = (e: PointerEvent): void => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    down = null;
    const r = elc.getBoundingClientRect();
    const v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v, c.kit.camera);
    const hit = ray.intersectObjects(targets, true)[0];
    if (hit) onHit(hit);
  };
  elc.addEventListener('pointerdown', pd);
  elc.addEventListener('pointerup', pu);
  return () => {
    elc.removeEventListener('pointerdown', pd);
    elc.removeEventListener('pointerup', pu);
  };
}

// ───────── 전시대 ─────────

/** 전시대 하나를 지은 결과(구역 index 가 모아 update·dispose 를 부른다) */
export interface Part {
  update?(dt: number, t: number): void;
  dispose?(): void;
}

/** 전시대 짓는 함수의 꼴(README 「구역 껍데기 약속」): slot 자리·반지름 안에 짓고, slot.id 로 전시대 하나만 단다 */
export type StationBuilder = (c: Ctx, slot: Slot, tags: TagBag) => Part;

/** 구역의 Part 들을 하나의 Zone 으로 묶는다 */
export function zoneOf(parts: Part[], stations: number): { stations: number; update(dt: number, t: number): void; dispose(): void } {
  return {
    stations,
    update(dt, t) {
      for (const p of parts) p.update?.(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
    }
  };
}

export interface ExpSpec {
  title: string;
  line: string;
  /** 설명 문단(조작 칸 아래) */
  desc: string[];
  /** 꼬리 글(작은 글씨) */
  note?: string;
  view: View;
  /** 조작 칸 짓기(설명 글 위에 온다) */
  build(x: ExperienceCtx, p: ExpPanel): void;
  update?(dt: number, t: number): void;
  /** 설명 글 아래에 더 붙일 것(여섯 물음 카드·사진 칸 등) */
  after?(x: ExperienceCtx, p: ExpPanel): void;
  /** 바꾼 것을 모두 되돌린다 */
  exit?(): void;
  orbit?: [number, number];
}

/**
 * 대신 켜 두는 빈 점 조명 — 체험에 들어가면 키트가 걷는 사람(손전등 점 조명 하나를 단다)을 숨긴다. 그러면 장면의 점 조명 수가 바뀌어
 * 모든 재질의 셰이더를 처음부터 다시 엮느라 첫 체험을 열 때 화면이 몇 초 멈췄다. 사람을 숨기는 동안 세기 0 인 점 조명을 대신 켜서 수를 그대로 둔다.
 * (아치와 돔의 관과 같은 처리 — 전용 장면 체험도 들어갈 때 켜고 나올 때 끈다)
 */
const ghostLamps = new WeakMap<THREE.Object3D, THREE.PointLight>();
export function holdLamp(root: THREE.Object3D, on: boolean): void {
  let l = ghostLamps.get(root);
  if (!l) {
    l = new THREE.PointLight(0xffffff, 0, 5, 2);
    l.name = 'gw:ghostLamp';
    l.position.set(0, -50, 0);
    l.visible = false;
    root.add(l);
    ghostLamps.set(root, l);
  }
  l.visible = on;
}

/** 조작 칸을 짓는 체험(제목 → build → 설명 → after → 꼬리 글, 카메라 맞춤) */
export class Exp implements Experience {
  private on = false;
  private root: THREE.Object3D | null = null;
  constructor(private s: ExpSpec) {}
  enter(x: ExperienceCtx): void {
    ensureCss();
    this.on = true;
    this.root = x.kit.root;
    holdLamp(this.root, true);
    x.panel.title(this.s.title, this.s.line);
    this.s.build(x, x.panel);
    if (this.s.desc.length) x.panel.text(this.s.desc);
    this.s.after?.(x, x.panel);
    if (this.s.note) x.panel.text(this.s.note, 'mk-exp-note');
    focusFit(x, this.s.view);
    if (this.s.orbit) x.setOrbitLimits(this.s.orbit[0], this.s.orbit[1]);
  }
  update(dt: number, t: number): void {
    if (this.on) this.s.update?.(dt, t);
  }
  exit(): void {
    if (!this.on) return;
    this.on = false;
    if (this.root) holdLamp(this.root, false);
    this.s.exit?.();
  }
  isOpen(): boolean {
    return this.on;
  }
}

/** 여섯 물음 카드·함께 알아 둘 것·더 보기·사진 칸을 창에 붙인다(전시대 공통 글 STATIONS 에서) */
export function infoInto(p: ExpPanel, t: StationText, color: number): void {
  if (t.six) sixCard(p.body, t.six, { mode: 'tabs', color });
  if (t.also) {
    const a = el('p', 'tm-six-also');
    a.append(el('b', '', '함께 알아 둘 것'), el('span', '', t.also));
    p.body.appendChild(a);
  }
  photosInto(p.body, t.id);
  if (t.more) p.text(t.more, 'mk-exp-note');
}

export const ZONE_GLOW: Record<Slot['zone'], 'glowA' | 'glowB' | 'glowC' | 'glowD'> = { A: 'glowA', B: 'glowB', C: 'glowC', D: 'glowD' };
export const ZONE_COLOR: Record<Slot['zone'], number> = { A: A_COLOR, B: B_COLOR, C: C_COLOR, D: D_COLOR };
