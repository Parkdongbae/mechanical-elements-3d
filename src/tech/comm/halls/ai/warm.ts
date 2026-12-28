// 전시대 미리 엮기 — 시험 자국·답 이름표처럼 체험을 시작해야 보이는 물체의 그림 프로그램과 그림을 관에 들어선 직후에 올려 둔다(처음 누를 때 화면이 멈추지 않게).
// 이 관은 전용 장면(isolate)을 쓰지 않고 방 안에서 체험하므로 조명은 방의 것 그대로 둔다(체험 중에는 걷는 사람의 등 대신 ai:ghostLamp 가 켜져 점 조명 수가 같다).
// 체험이 이미 열렸거나 관을 나갔으면(alive 가 거짓) 그만둔다.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { compileThen } from '../../../shared/compileThen';

/** 부르는 때: 관이 그려지기 시작한 뒤(update 의 세 번째 장면). groups = 전시대 묶음(방의 바로 아래 자식) */
export function warmStations(kit: HallKit, groups: readonly THREE.Object3D[], alive: () => boolean): void {
  const r = kit.renderer;
  const root = kit.root;
  const world = kit.scene;
  // 전시대만 담은 묶음. 부모를 바꾸지 않고 자식 목록만 빌린다(좌표·차례가 그대로 남는다)
  const only = new THREE.Group();
  only.children = [...groups];
  const all = root.children;
  try {
    root.children = all.filter((o) => !groups.includes(o)); // compile 이 묶음과 장면의 조명을 따로 세므로 두 번 세지 않게
    only.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m?.map) r.initTexture(m.map);
    });
    compileThen(r, only, kit.camera, world, alive, () => draw(kit, groups));
  } finally {
    root.children = all;
  }
}

/** 후처리와 같은 꼴의 작은 그림판에 전시대만 한 번 그려 꼭짓점과 그림까지 올린다. 보임·층·잘라 내기는 곧바로 되돌린다 */
function draw(kit: HallKit, groups: readonly THREE.Object3D[]): void {
  const r = kit.renderer;
  const undo: (() => void)[] = [];
  for (const o of kit.root.children) {
    if (groups.includes(o) || (o as THREE.Light).isLight) continue;
    // 조명을 품은 것은 숨기지 않는다(조명 수가 달라지면 다른 그림 프로그램이 된다)
    let lit = false;
    o.traverse((q) => (lit ||= !!(q as THREE.Light).isLight));
    if (lit) continue;
    const v = o.visible;
    undo.push(() => (o.visible = v));
    o.visible = false;
  }
  for (const g of groups)
    g.traverse((o) => {
      const { visible, frustumCulled } = o;
      const mask = o.layers.mask;
      undo.push(() => {
        o.visible = visible;
        o.frustumCulled = frustumCulled;
        o.layers.mask = mask;
      });
      o.visible = true;
      o.frustumCulled = false;
      o.layers.mask = 1;
    });
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const prev = r.getRenderTarget();
  const auto = r.shadowMap.autoUpdate;
  try {
    r.shadowMap.autoUpdate = false; // 잠깐 켠 물체가 그림자 지도에 찍히지 않게
    r.setRenderTarget(rt);
    const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 60);
    cam.position.set(0, 4, 0);
    cam.updateMatrixWorld();
    r.render(kit.scene, cam);
  } catch (e) {
    console.warn('[ai] warm', e);
  } finally {
    r.setRenderTarget(prev);
    r.shadowMap.autoUpdate = auto;
    rt.dispose();
    for (const f of undo.reverse()) f();
  }
}
