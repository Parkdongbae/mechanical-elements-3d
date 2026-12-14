// HallKit — 관의 build(kit) 가 받는 도구 상자. 방·전시대·패널·조명·문을 만들고,
// 만든 것은 모두 kit.root 아래에 두어 관을 나갈 때 한꺼번에 치운다(dispose).

import * as THREE from 'three';
import type { SceneManager } from '../../scene/SceneSetup';
import type { HallId, Station } from '../types';
import { Collider } from './collide';
import { buildRoom, type Room, type RoomSpec } from './room';
import { createStation, addPanel, addSpot, type StationHandle, type SpotOpts } from './station';
import type { PanelSpec } from './text';
import type { ReflectiveFloor } from './env';
import type { MapMark } from './ui';
import { Particles } from './fx';
import { darkMetal, emissive } from './mats';
import { mergeStatic } from './merge';
import type { SpawnView } from './player';
import { isBright } from './theme';

export interface Interactable {
  id: string;
  kind: 'station' | 'door' | 'talk';
  /** 서 있어야 할 자리(평면) */
  x: number;
  z: number;
  /** 이 거리 안이면 말풍선 */
  reach: number;
  /** 말풍선 자리(월드) */
  anchor: THREE.Vector3;
  label: string;
  action(): void;
  /** false 면 잠시 끔 */
  enabled?: boolean;
}

/** Museum 이 kit 에 주는 연결 */
export interface KitHost {
  sceneMgr: SceneManager;
  goTo(to: HallId | 'home'): void;
  openStation(h: StationHandle): void;
  /** 말 걸기 등 전시대가 아닌 체험 열기 */
  openCustom(h: StationHandle): void;
  playerPos(): { x: number; z: number };
  toast(msg: string, kind?: 'ok' | 'warn' | 'info', duration?: number): void;
  navigate(path: string): void;
}

export class HallKit {
  readonly root = new THREE.Group();
  readonly collider = new Collider();
  readonly floors: ReflectiveFloor[] = [];
  readonly interactables: Interactable[] = [];
  readonly minimapMarks: MapMark[] = [];
  readonly outlines: [number, number][][] = [];
  readonly stations: StationHandle[] = [];
  readonly rooms: Room[] = [];
  /** 그림자 드리우는 조명 남은 수 */
  shadowBudget = 3;
  /** 천장 높이(전시 조명 위치 기본값) — room 이 정한다 */
  ceiling = 6;
  spawnPoint = { x: 0, z: 0, yaw: 0 };
  /** 들어설 때 카메라(선택, 없으면 기본 뒤따르기 시점) — 문으로 들어올 때도 쓴다 */
  spawnView: SpawnView | null = null;
  private updaters: ((dt: number, t: number) => void)[] = [];
  /**
   * 밝은 전시장 모드인가(지을 때 정해진다). 관 코드는 직접 만든 벽·바닥·조명·가산 빛 장식을 이 값으로 고른다.
   * 모드를 바꾸면 Museum 이 관을 다시 지으므로 관은 「바뀔 때」를 따로 처리하지 않아도 된다.
   */
  readonly bright: boolean = isBright();

  constructor(
    readonly hallId: HallId,
    readonly name: string,
    readonly color: number,
    readonly quality: 'high' | 'low',
    private host: KitHost
  ) {
    this.root.name = `hall:${hallId}`;
  }

  get scene(): THREE.Scene {
    return this.host.sceneMgr.scene;
  }
  get camera(): THREE.PerspectiveCamera {
    return this.host.sceneMgr.camera;
  }
  get renderer(): THREE.WebGLRenderer {
    return this.host.sceneMgr.renderer;
  }

  /** 방 하나(여러 번 불러 방을 잇는다 — 이을 때는 벽 선분을 직접 고쳐야 하므로 보통 방 1개 + 칸막이 벽) */
  room(spec: RoomSpec): Room {
    const r = buildRoom(this, spec);
    this.ceiling = spec.height ?? 6;
    this.rooms.push(r);
    this.outlines.push(r.outline);
    return r;
  }

  /** 전시대 */
  station(spec: Station): StationHandle {
    const h = createStation(this, spec);
    this.stations.push(h);
    return h;
  }

  /** 벽 전시 패널 */
  panel(spec: PanelSpec & { pos: [number, number]; rotY?: number; y?: number }): THREE.Group {
    return addPanel(this, spec);
  }

  /** 전시 조명 */
  spot(o: SpotOpts): THREE.SpotLight {
    return addSpot(this, o);
  }

  /**
   * 관을 다 지은 뒤(Museum 이 build 다음에 부른다): kit.spot 이 kit.root 에 바로 단 등기구(통 + 렌즈)를
   * 통 재질 하나·렌즈 색별 재질 하나로 합쳐 그리기 호출을 줄인다. 모양·재질 값은 그대로다.
   * 관이 이미 옮기거나 합친 등기구(부모가 kit.root 가 아님)는 건드리지 않는다.
   */
  finish(): void {
    if (this.bright) this.addBrightLights();
    const list = this.root.children.filter((o) => o.userData.kitFixture !== undefined && o.children.length === 2 && o.visible);
    if (list.length < 2) return;
    const g = new THREE.Group();
    g.name = 'kit-fixtures';
    this.root.add(g);
    this.root.updateMatrixWorld(true);
    const can = darkMetal({ color: 0x15181d });
    const lens = new Map<number, THREE.Material>();
    for (const f of list) {
      const [a, b] = f.children as THREE.Mesh[];
      if (!a?.isMesh || !b?.isMesh) continue;
      const c = f.userData.kitFixture as number;
      (a.material as THREE.Material).dispose();
      (b.material as THREE.Material).dispose();
      a.material = can;
      let lm = lens.get(c);
      if (!lm) lens.set(c, (lm = emissive(c, 6)));
      b.material = lm;
      g.attach(f);
    }
    mergeStatic(g);
  }

  /**
   * 밝은 전시장 바탕빛: 하늘·바닥 반구광 + 그림자 없는 위쪽 채움 빛 두 개(관 전체에 한 번).
   * kit.root 아래라 바깥 장면 체험(x.isolate)이 방을 숨기면 함께 꺼진다.
   */
  private addBrightLights(): void {
    // 전시 조명·문 조명은 어두운 방 기준 세기라 밝은 방에서는 하얗게 타 보인다 → 줄인다
    this.root.traverse((o) => {
      const l = o as THREE.Light;
      if ((l as THREE.SpotLight).isSpotLight) l.intensity *= 0.5;
      else if ((l as THREE.PointLight).isPointLight) l.intensity *= 0.6;
    });
    const g = new THREE.Group();
    g.name = 'kit-bright-lights';
    g.add(new THREE.HemisphereLight(0xffffff, 0xb9b3aa, 2.1));
    const key = new THREE.DirectionalLight(0xfff6ea, 1.1);
    key.position.set(6, 14, 8);
    g.add(key, key.target);
    const fill = new THREE.DirectionalLight(0xe8f0ff, 0.55);
    fill.position.set(-8, 10, -6);
    g.add(fill, fill.target);
    this.root.add(g);
  }

  /** 칸막이 벽(충돌 + 미니 지도 선). 보이는 벽은 따로 만든다 */
  wall(ax: number, az: number, bx: number, bz: number): void {
    this.collider.addSegment(ax, az, bx, bz, true);
    this.outlines.push([
      [ax, az],
      [bx, bz]
    ]);
  }

  /** 플레이어가 들어올 때 서는 자리(평면)와 바라보는 방향(rad, 0 = +z 를 봄) */
  spawn(x: number, z: number, yaw: number, view?: SpawnView): void {
    this.spawnPoint = { x, z, yaw };
    this.spawnView = view ?? null;
  }

  addInteractable(i: Interactable): Interactable {
    this.interactables.push(i);
    return i;
  }

  /** 매 프레임 할 일(문 여닫기 같은 키트 내부용 — 관은 Hall.update 를 쓰면 된다) */
  onUpdate(fn: (dt: number, t: number) => void): void {
    this.updaters.push(fn);
  }

  runUpdaters(dt: number, t: number): void {
    for (const f of this.updaters) f(dt, t);
  }

  playerPos(): { x: number; z: number } {
    return this.host.playerPos();
  }

  /** 다른 관('lobby'·관 id) 또는 홈('home')으로 */
  goTo(to: HallId | 'home'): void {
    this.host.goTo(to);
  }

  openStation(h: StationHandle): void {
    this.host.openStation(h);
  }

  /** 전시대 id 로 체험 열기(관 코드에서 단추 등으로) */
  open(id: string): void {
    const h = this.stations.find((s) => s.spec.id === id);
    if (h) this.host.openStation(h);
  }

  /** 집계에 안 들어가는 체험(안내 로봇 말 걸기 등) — 받침 없이 상호작용만 */
  talk(spec: Station & { label?: string }): StationHandle {
    const [x, z] = spec.pos;
    spec.extra = true;
    this.root.add(spec.object);
    spec.object.position.x += x;
    spec.object.position.z += z;
    spec.object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(spec.object);
    const anchor = new THREE.Vector3(x, spec.bubbleY ?? box.max.y + 0.35, z);
    const h: StationHandle = { spec, group: spec.object as THREE.Group, top: 0, anchor, seen: true };
    if ((spec.collide ?? 0.45) > 0) this.collider.addCircle(x, z, spec.collide ?? 0.45);
    this.addInteractable({ id: `talk:${spec.id}`, kind: 'talk', x, z, reach: spec.reach ?? 2.2, anchor, label: spec.label ?? '말 걸기', action: () => this.host.openCustom(h) });
    this.minimapMarks.push({ x, z, color: 0xffffff, kind: 'talk' });
    return h;
  }

  toast(msg: string, kind?: 'ok' | 'warn' | 'info', duration?: number): void {
    this.host.toast(msg, kind, duration);
  }

  navigate(path: string): void {
    this.host.navigate(path);
  }

  /** 관이 만든 모든 것 치우기(Museum 이 부른다) */
  dispose(): void {
    this.root.removeFromParent();
    for (const f of this.floors) f.dispose();
    const seenTex = new Set<THREE.Texture>();
    const dropTex = (v: unknown): void => {
      if (v instanceof THREE.Texture && !v.userData.keep && !seenTex.has(v)) {
        seenTex.add(v);
        v.dispose();
      }
    };
    const dropMat = (m: THREE.Material): void => {
      for (const v of Object.values(m)) dropTex(v);
      const u = (m as THREE.ShaderMaterial).uniforms;
      if (u) for (const k of Object.keys(u)) dropTex(u[k]?.value);
      m.dispose();
    };
    this.root.traverse((o) => {
      if (o instanceof Particles) o.dispose();
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = (o as THREE.Mesh).material;
      if (mat) (Array.isArray(mat) ? mat : [mat]).forEach(dropMat);
      const l = o as THREE.SpotLight;
      if (l.isLight && l.shadow?.map) l.shadow.dispose();
    });
    this.updaters = [];
  }
}
