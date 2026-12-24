// ★ 패킷 길 찾기 전용 장면: 어두운 방 바닥 위에 빛나는 그물(가 · 라우터 1~5 · 나, 빛줄기 길 아홉), 길마다 혼잡 막대,
// 보내는 쪽 보관함, 받는 쪽 도착 칸, 시간 표시판. 장면은 방과 떨어진 곳(ORIGIN)에 지어 두고 체험 때만 isolate 로 보인다.
// 움직임(조각이 길을 따라 미끄러짐, 번개, 말풍선)은 tween 으로 — exit 때 cancel() 로 모두 멈춘다.

import * as THREE from 'three';
import type { Ctx } from '../common';
import { canvasTex, tagSheet, rod, NET_COLOR, PACKET, PHOSPHOR, BAD_COLOR, CREAM, GRID_COLOR } from '../common';
import { TEXT } from '../data';
import { LINKS, linkOf, type NodeId } from './sim';
import { emissive } from '../../../../../musk/kit/mats';
import { FONT, css, roundRect, textSprite } from '../../../../../musk/kit/text';

const Q = TEXT.quest;

/** 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 120);

/** 노드 자리(장면 좌표 x, z) */
export const NODE_POS: Record<NodeId, [number, number]> = {
  S: [-3.5, 0],
  R1: [-1.8, -1.35],
  R2: [-1.8, 1.35],
  R3: [0.3, -1.35],
  R4: [0.6, 1.35],
  R5: [2.1, -1.1],
  D: [3.5, 0.2]
};
const NODE_Y = 0.32;
const LINK_Y = 0.12;

export function nodeName(n: NodeId): string {
  if (n === 'S') return Q.nodes.src;
  if (n === 'D') return Q.nodes.dst;
  return Q.nodes.router(Number(n.slice(1)));
}

interface Tween {
  t: number;
  dur: number;
  f: (k: number) => void;
  done: () => void;
}

interface LinkView {
  id: string;
  tube: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  pick: THREE.Mesh;
  bar: THREE.Mesh;
  barMat: THREE.MeshBasicMaterial;
  mid: THREE.Vector3;
}

export class QuestScene {
  readonly group = new THREE.Group();
  readonly links = new Map<string, LinkView>();
  readonly pickables: THREE.Object3D[] = [];
  private tweens: Tween[] = [];
  private pieces = new Map<string, THREE.Group>();
  private pieceTex: THREE.CanvasTexture[] = [];
  private clockBoard: { tex: THREE.CanvasTexture; g: CanvasRenderingContext2D };
  private warn: THREE.Sprite;
  private bolt: THREE.Mesh;
  private boltMat: THREE.MeshBasicMaterial;
  private bubble: THREE.Sprite;
  private storeSlots: THREE.Mesh[] = [];
  private storeMat: THREE.MeshStandardMaterial;
  private blinkLink: string | null = null;
  private blinkT = 0;
  private reserved: string[] | null = null;
  private stream: THREE.Mesh[] = [];
  private streamOn = false;
  private streamStopAt = -1;
  private streamT = 0;

  constructor(c: Ctx) {
    const g = this.group;
    g.name = 'net:quest';
    g.position.copy(ORIGIN);
    g.visible = false;
    // 어두운 방: 바닥(옅은 격자) + 둘레 벽
    const floorTex = canvasTex(1024, 768, (x) => {
      x.fillStyle = '#050a07';
      x.fillRect(0, 0, 1024, 768);
      x.strokeStyle = 'rgba(93,255,154,0.08)';
      x.lineWidth = 2;
      for (let i = 0; i <= 1024; i += 48) {
        x.beginPath();
        x.moveTo(i, 0);
        x.lineTo(i, 768);
        x.stroke();
      }
      for (let j = 0; j <= 768; j += 48) {
        x.beginPath();
        x.moveTo(0, j);
        x.lineTo(1024, j);
        x.stroke();
      }
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 9), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.4, metalness: 0.3 }));
    floor.rotation.x = -Math.PI / 2;
    g.add(floor);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x08100b, roughness: 0.9 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), wallMat);
    back.position.set(0, 2, -4.5);
    g.add(back);
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), wallMat);
      w.rotation.y = (-s * Math.PI) / 2;
      w.position.set(s * 6, 2, 0);
      g.add(w);
    }
    // 빛
    g.add(new THREE.HemisphereLight(0xdaf5e6, 0x0a120d, c.bright ? 1.1 : 0.7));
    const key = new THREE.DirectionalLight(0xffffff, c.bright ? 1.2 : 0.8);
    key.position.set(-2, 6, 4);
    g.add(key, key.target);

    // 길(빛줄기) — 길마다 재질 하나(색이 따로 바뀐다)
    for (const l of LINKS) {
      const a = NODE_POS[l.a];
      const b = NODE_POS[l.b];
      const mat = new THREE.MeshStandardMaterial({ color: 0x103a24, emissive: GRID_COLOR, emissiveIntensity: 1.4, roughness: 0.3 });
      const tube = rod([a[0], LINK_Y, a[1]], [b[0], LINK_Y, b[1]], 0.035, mat, 10);
      g.add(tube);
      const pick = rod([a[0], LINK_Y, a[1]], [b[0], LINK_Y, b[1]], 0.22, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), 6);
      pick.userData.link = l.id;
      g.add(pick);
      this.pickables.push(pick);
      const mid = new THREE.Vector3((a[0] + b[0]) / 2, LINK_Y, (a[1] + b[1]) / 2);
      // 혼잡 막대: 길 가운데 위에 짧은 판(바탕 + 채움)
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.1), new THREE.MeshBasicMaterial({ color: 0x1a2a20 }));
      base.position.set(mid.x, 0.34, mid.z);
      g.add(base);
      const barMat = new THREE.MeshBasicMaterial({ color: 0x5dff9a });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.08), barMat);
      bar.position.set(mid.x, 0.345, mid.z);
      bar.scale.x = 0.001;
      g.add(bar);
      this.links.set(l.id, { id: l.id, tube, mat, pick, bar, barMat, mid });
    }

    // 노드: 가·나 = 컴퓨터(캐비닛 + 초록 화면), 라우터 = 둥근 받침 + 빛 테
    const cab = c.M.cabinet;
    const routerMat = c.M.steel;
    const ring = emissive(NET_COLOR, 2.4);
    for (const id of ['S', 'R1', 'R2', 'R3', 'R4', 'R5', 'D'] as NodeId[]) {
      const [x, z] = NODE_POS[id];
      if (id === 'S' || id === 'D') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.5), cab);
        body.position.set(x, 0.28, z);
        const scr = new THREE.Mesh(
          new THREE.PlaneGeometry(0.44, 0.3),
          new THREE.MeshStandardMaterial({
            map: canvasTex(256, 176, (gg) => {
              gg.fillStyle = '#04110a';
              gg.fillRect(0, 0, 256, 176);
              gg.fillStyle = css(PHOSPHOR);
              gg.font = `900 120px ${FONT}`;
              gg.textAlign = 'center';
              gg.textBaseline = 'middle';
              gg.fillText(nodeName(id), 128, 96);
            }),
            emissive: 0xffffff,
            emissiveIntensity: 0.9
          })
        );
        (scr.material as THREE.MeshStandardMaterial).emissiveMap = (scr.material as THREE.MeshStandardMaterial).map;
        scr.position.set(x, 0.34, z + 0.252);
        g.add(body, scr);
      } else {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.26, 24), routerMat);
        base.position.set(x, 0.13, z);
        const top = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 32), ring);
        top.rotation.x = Math.PI / 2;
        top.position.set(x, 0.27, z);
        g.add(base, top);
      }
    }
    // 보관함(가 옆) — 조각 복사본 자리 12칸
    this.storeMat = new THREE.MeshStandardMaterial({ color: 0x3a2a14, emissive: PACKET, emissiveIntensity: 0.25, roughness: 0.5 });
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.5), c.M.steel);
    shelf.position.set(-3.6, 0.04, 1.7);
    g.add(shelf);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.12), this.storeMat);
      m.position.set(-4.1 + (i % 6) * 0.2, 0.1, 1.58 + Math.floor(i / 6) * 0.22);
      m.visible = false;
      g.add(m);
      this.storeSlots.push(m);
    }
    // 도착 칸(나 옆) 받침
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 0.5), c.M.steel);
    tray.position.set(3.5, 0.04, 1.75);
    g.add(tray);
    // 시간 표시판(뒤)
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 160;
    const cg = cv.getContext('2d')!;
    const ctex = new THREE.CanvasTexture(cv);
    ctex.colorSpace = THREE.SRGBColorSpace;
    this.clockBoard = { tex: ctex, g: cg };
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshStandardMaterial({ map: ctex, emissive: 0xffffff, emissiveMap: ctex, emissiveIntensity: 0.9 }));
    board.position.set(0, 1.25, -2.6);
    g.add(board);
    this.setClock(0);

    // 이름표
    const items = (['S', 'R1', 'R2', 'R3', 'R4', 'R5', 'D'] as NodeId[]).map((id) => {
      const [x, z] = NODE_POS[id];
      return { text: id === 'S' ? Q.tags.src : id === 'D' ? Q.tags.dst : nodeName(id), pos: [x, id === 'S' || id === 'D' ? 0.78 : 0.56, z] as [number, number, number], color: NET_COLOR };
    });
    items.push({ text: Q.tags.store, pos: [-3.6, 0.5, 1.3], color: PACKET });
    items.push({ text: Q.tags.tray, pos: [3.5, 0.5, 1.3], color: PACKET });
    items.push({ text: Q.tags.clock, pos: [0, 1.62, -2.6], color: NET_COLOR });
    const tags = tagSheet(items, 0.1);
    g.add(tags);

    // 곧 끊길 길 표시(번개 그림) · 번개 · 말풍선
    const boltTex = canvasTex(128, 128, (x) => {
      x.fillStyle = '#ffd23a';
      x.beginPath();
      x.moveTo(74, 6);
      x.lineTo(30, 70);
      x.lineTo(60, 70);
      x.lineTo(46, 122);
      x.lineTo(98, 50);
      x.lineTo(66, 50);
      x.closePath();
      x.fill();
      x.strokeStyle = '#3a2a00';
      x.lineWidth = 4;
      x.stroke();
    });
    this.warn = new THREE.Sprite(new THREE.SpriteMaterial({ map: boltTex, depthWrite: false, transparent: true }));
    this.warn.scale.set(0.42, 0.42, 1);
    this.warn.visible = false;
    g.add(this.warn);
    this.boltMat = new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0 });
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) pts.push(new THREE.Vector3((i % 2 ? 0.12 : -0.12) * (i ? 1 : 0), 2.6 - i * 0.42, 0));
    this.bolt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 24, 0.03, 5), this.boltMat);
    this.bolt.visible = false;
    g.add(this.bolt);
    this.bubble = textSprite(Q.missing(2), 0.2, { size: 44, weight: 800, color: '#1a120c', bg: 'rgba(255,240,200,0.96)', pad: 16, radius: 18 });
    this.bubble.visible = false;
    g.add(this.bubble);
  }

  // ───────── 움직임 ─────────

  tween(dur: number, f: (k: number) => void): Promise<void> {
    return new Promise((done) => this.tweens.push({ t: 0, dur: Math.max(0.001, dur), f, done }));
  }
  wait(s: number): Promise<void> {
    return this.tween(s, () => {});
  }
  /** 움직임을 모두 끝낸다(남은 약속은 바로 풀린다) */
  cancel(): void {
    const list = this.tweens;
    this.tweens = [];
    for (const tw of list) tw.done();
  }

  update(dt: number): void {
    const list = this.tweens.slice();
    for (const tw of list) {
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      tw.f(k);
      if (k >= 1) {
        this.tweens.splice(this.tweens.indexOf(tw), 1);
        tw.done();
      }
    }
    this.blinkT += dt;
    for (const v of this.links.values()) {
      if (v.id === this.blinkLink) v.mat.emissiveIntensity = 1.6 + 1.6 * (0.5 + 0.5 * Math.sin(this.blinkT * 8));
    }
    if (this.warn.visible) this.warn.position.y = 0.6 + 0.05 * Math.sin(this.blinkT * 5);
    if (this.streamOn) this.updateStream(dt);
  }

  // ───────── 길 색 ─────────

  /** 길 모양: normal | broken | dim | reserved */
  paintLink(id: string, kind: 'normal' | 'broken' | 'dim' | 'reserved' | 'choice'): void {
    const v = this.links.get(id)!;
    const col = kind === 'broken' ? BAD_COLOR : kind === 'dim' ? 0x2a4434 : kind === 'reserved' ? 0x47c7ff : kind === 'choice' ? 0xbaffd4 : GRID_COLOR;
    v.mat.emissive.setHex(col);
    v.mat.emissiveIntensity = kind === 'broken' ? 0.7 : kind === 'dim' ? 0.4 : kind === 'choice' ? 2.6 : 1.4;
  }
  resetLinks(broken: string | null): void {
    for (const l of LINKS) this.paintLink(l.id, l.id === broken ? 'broken' : 'normal');
    this.blinkLink = null;
  }
  setBlink(id: string | null): void {
    this.blinkLink = id;
  }
  /** 혼잡 막대(0~2) */
  setLoad(id: string, load: number): void {
    const v = this.links.get(id)!;
    v.bar.scale.x = Math.max(0.001, load / 2);
    v.bar.position.x = v.mid.x - 0.22 * (1 - load / 2);
    v.barMat.color.setHex(load >= 2 ? 0xe0574a : load >= 1 ? 0xffc04a : 0x5dff9a);
  }
  showWarn(id: string | null): void {
    if (!id) {
      this.warn.visible = false;
      return;
    }
    const v = this.links.get(id)!;
    this.warn.position.set(v.mid.x, 0.6, v.mid.z);
    this.warn.visible = true;
  }
  async strike(id: string): Promise<void> {
    const v = this.links.get(id)!;
    this.bolt.position.set(v.mid.x, 0, v.mid.z);
    this.bolt.visible = true;
    await this.tween(0.6, (k) => {
      this.boltMat.opacity = k < 0.5 ? 1 : 2 - 2 * k;
      v.mat.emissiveIntensity = k < 0.5 ? 4 * (1 - k) : 0.7;
    });
    this.bolt.visible = false;
    this.paintLink(id, 'broken');
    this.showWarn(null);
  }

  setClock(t: number, label?: string): void {
    const g = this.clockBoard.g;
    g.clearRect(0, 0, 512, 160);
    g.fillStyle = '#04110a';
    roundRect(g, 0, 0, 512, 160, 20);
    g.fill();
    g.strokeStyle = css(NET_COLOR);
    g.lineWidth = 6;
    roundRect(g, 4, 4, 504, 152, 16);
    g.stroke();
    g.fillStyle = css(PHOSPHOR);
    g.font = `800 34px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(Q.clock, 28, 52);
    g.font = `900 72px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(Q.clockUnit(t), 484, 96);
    if (label) {
      g.font = `700 26px ${FONT}`;
      g.textAlign = 'left';
      g.fillStyle = css(CREAM);
      g.fillText(label, 28, 126, 300);
    }
    this.clockBoard.tex.needsUpdate = true;
  }

  // ───────── 조각 ─────────

  private makePieceTex(num: number | null, text: string): THREE.CanvasTexture {
    const t = canvasTex(256, 128, (x) => {
      x.fillStyle = '#ffb347';
      roundRect(x, 0, 0, 256, 128, 18);
      x.fill();
      x.fillStyle = '#6a3a0c';
      roundRect(x, 0, 0, 92, 128, 18);
      x.fill();
      x.fillStyle = '#fff3dc';
      x.font = `900 58px ${FONT}`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(num === null ? '?' : String(num), 46, 66);
      x.fillStyle = '#2a1606';
      x.font = `900 50px ${FONT}`;
      x.fillText(text, 174, 66, 156);
    });
    this.pieceTex.push(t);
    return t;
  }

  /** 조각 메시(key 로 기억). 머리표(짙은 칸: 번호) + 글 칸 */
  piece(key: string, num: number | null, text: string): THREE.Group {
    let p = this.pieces.get(key);
    if (p) this.removePiece(key);
    p = new THREE.Group();
    const tex = this.makePieceTex(num, text);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.25), new THREE.MeshStandardMaterial({ color: 0x5a3008, emissive: PACKET, emissiveIntensity: 0.6, roughness: 0.4 }));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, transparent: true }));
    face.rotation.x = -Math.PI / 2;
    face.position.y = 0.032;
    p.add(box, face);
    this.group.add(p);
    this.pieces.set(key, p);
    return p;
  }
  getPiece(key: string): THREE.Group | undefined {
    return this.pieces.get(key);
  }
  removePiece(key: string): void {
    const p = this.pieces.get(key);
    if (!p) return;
    p.removeFromParent();
    p.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) (m.material as THREE.Material).dispose();
    });
    this.pieces.delete(key);
  }
  clearPieces(): void {
    for (const k of [...this.pieces.keys()]) this.removePiece(k);
    for (const t of this.pieceTex) t.dispose();
    this.pieceTex = [];
  }
  placeAtNode(p: THREE.Object3D, n: NodeId, lift = 0): void {
    const [x, z] = NODE_POS[n];
    p.position.set(x, NODE_Y + 0.35 + lift, z);
  }
  /** 길 위로 미끄러지기 */
  async slide(p: THREE.Object3D, linkId: string, from: NodeId, dur: number): Promise<void> {
    const l = linkOf(linkId);
    const to = l.a === from ? l.b : l.a;
    const a = NODE_POS[from];
    const b = NODE_POS[to];
    await this.tween(dur, (k) => {
      const e = k * k * (3 - 2 * k);
      p.position.set(a[0] + (b[0] - a[0]) * e, 0.3 + Math.sin(e * Math.PI) * 0.12, a[1] + (b[1] - a[1]) * e);
    });
  }
  /** 길 가운데까지 가다가 사라지기(끊긴 길) */
  async vanish(p: THREE.Object3D, linkId: string, from: NodeId): Promise<void> {
    const l = linkOf(linkId);
    const to = l.a === from ? l.b : l.a;
    const a = NODE_POS[from];
    const b = NODE_POS[to];
    p.position.set((a[0] + b[0]) / 2, 0.3, (a[1] + b[1]) / 2);
    const mats: THREE.Material[] = [];
    p.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) {
        m.transparent = true;
        mats.push(m);
      }
    });
    await this.tween(0.9, (k) => {
      for (const m of mats) m.opacity = 1 - k;
      p.position.y = 0.3 + k * 0.3;
    });
    p.visible = false;
  }
  /** 길 입구에서 튕겨 나오기(조각이 너무 큼 · 주소 틀림) */
  async bounce(p: THREE.Object3D): Promise<void> {
    const x0 = p.position.x;
    await this.tween(0.5, (k) => {
      p.position.x = x0 + Math.sin(k * Math.PI) * 0.35;
      p.position.y = NODE_Y + 0.35 + Math.sin(k * Math.PI) * 0.2;
    });
  }
  /** 도착 칸에 i 번째로 놓기 */
  toTray(p: THREE.Object3D, i: number): void {
    // 세 개씩 두 줄(앞뒤로 조각 깊이보다 넓게) — 여섯 개를 넘으면 그 위에 한 층 더 쌓는다
    const r = Math.floor(i / 3);
    p.position.set(2.95 + (i % 3) * 0.55, 0.12 + Math.floor(r / 2) * 0.08, 1.62 + (r % 2) * 0.27);
  }
  /** 보관함 복사본 수 */
  setStore(n: number, highlight = -1): void {
    this.storeSlots.forEach((m, i) => {
      m.visible = i < n;
    });
    this.storeMat.emissiveIntensity = highlight >= 0 ? 1.4 : 0.25;
  }

  /** 말풍선(나 → 가) */
  async message(num: number): Promise<void> {
    const old = this.bubble;
    this.bubble = textSprite(Q.missing(num), 0.2, { size: 44, weight: 800, color: '#1a120c', bg: 'rgba(255,240,200,0.96)', pad: 16, radius: 18 });
    this.group.add(this.bubble);
    old.removeFromParent();
    (old.material as THREE.SpriteMaterial).map?.dispose();
    old.material.dispose();
    const a = NODE_POS.D;
    const b = NODE_POS.S;
    this.bubble.visible = true;
    await this.tween(1.6, (k) => {
      this.bubble.position.set(a[0] + (b[0] - a[0]) * k, 1.1 + Math.sin(k * Math.PI) * 0.5, a[1] + (b[1] - a[1]) * k);
    });
    this.bubble.visible = false;
  }

  // ───────── 견줌: 전화처럼 길 하나를 통째로 ─────────

  /** path: 길 id 순서(가 → 나). 그 길만 파랗게 잡고 나머지는 흐리게, 글자 흐름을 보낸다 */
  startStream(path: string[]): void {
    this.stopStream();
    this.reserved = path;
    for (const l of LINKS) this.paintLink(l.id, path.includes(l.id) ? 'reserved' : 'dim');
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.1), new THREE.MeshBasicMaterial({ color: 0x9fe6ff }));
      m.visible = false;
      this.group.add(m);
      this.stream.push(m);
    }
    this.streamOn = true;
    this.streamStopAt = -1;
    this.streamT = 0;
  }
  /** 흐름 길의 한 곳(길 index)이 끊김 — 그 뒤로는 아무것도 못 감 */
  cutStream(i: number): void {
    this.streamStopAt = i;
  }
  stopStream(): void {
    this.streamOn = false;
    this.reserved = null;
    for (const m of this.stream) {
      m.removeFromParent();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.stream = [];
  }
  private updateStream(dt: number): void {
    const path = this.reserved;
    if (!path) return;
    if (this.streamStopAt < 0) this.streamT += dt;
    // 길 따라 점들의 자리(0 ~ path.length)
    const pts: [number, number][] = [];
    let at: NodeId = 'S';
    pts.push(NODE_POS.S);
    for (const id of path) {
      const l = linkOf(id);
      at = l.a === at ? l.b : l.a;
      pts.push(NODE_POS[at]);
    }
    const n = this.stream.length;
    this.stream.forEach((m, i) => {
      const u = (this.streamT * 0.8 + (i / n) * path.length) % path.length;
      if (this.streamStopAt >= 0 && u >= this.streamStopAt) {
        m.visible = false;
        return;
      }
      const k = Math.floor(u);
      const f = u - k;
      const a = pts[k]!;
      const b = pts[Math.min(k + 1, pts.length - 1)]!;
      m.visible = true;
      m.position.set(a[0] + (b[0] - a[0]) * f, 0.22, a[1] + (b[1] - a[1]) * f);
    });
  }

  dispose(): void {
    this.cancel();
    this.clearPieces();
    this.stopStream();
  }
}
