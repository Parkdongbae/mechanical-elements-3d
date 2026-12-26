// 전용 장면(isolate) 미리 짓기 — 기술이란 관(★ 가려내기)과 기술과 사회의 관(★ 사슬 선반)이 함께 쓴다.
// 처음 들어갈 때 그 장면의 그림 프로그램을 엮고 그림을 올리느라 화면이 1초 가까이 멈추던 것을, 관에 들어선 직후에 나눠서 해 둔다.
// 들어가면 x.isolate 가 방(과 방의 조명)을 모두 숨기므로 그때와 같은 조명·보임 상태를 한순간 만들어 엮고 곧바로 되돌린다(화면에는 보이지 않는다).
// 그리기는 후처리용 그림판에 하므로 같은 꼴의 작은 그림판을 물려 둔다. 엮기가 끝나면 그 그림판에 한 번 그려 꼭짓점까지 올려 둔다.
// 체험이 이미 열렸거나 관을 나갔으면(alive 가 거짓) 그만둔다.

import * as THREE from 'three';
import type { HallKit } from '../../../musk/kit/hallkit';
import { compileThen } from '../../shared/compileThen';

export interface WarmView {
  pos: [number, number, number];
  target: [number, number, number];
}

/** 부르는 때: 관이 그려지기 시작한 뒤(구역 update 의 세 번째 장면쯤). view 는 장면이 다 보이는 자리(바깥 좌표) */
export function warmIsolated(kit: HallKit, group: THREE.Group, view: WarmView, alive: () => boolean): void {
  if (location.search.includes('nowarm')) return; // 견주어 재기용
  const r = kit.renderer;
  const root = kit.root;
  const world = kit.scene;
  const staged = (f: () => void): void => {
    const saved: [THREE.Object3D, boolean][] = [];
    const put = (o: THREE.Object3D, v: boolean): void => {
      saved.push([o, o.visible]);
      o.visible = v;
    };
    // 관의 lampKeeper 가 체험 중에 켜 두는 빈 점 조명도 함께(점 조명 수가 다르면 그림 프로그램이 달라져 미리 지은 것이 소용없다)
    const ghost = (o: THREE.Object3D): boolean => o.name.endsWith(':ghostLamp');
    for (const o of root.children) put(o, o === group || ghost(o));
    // 걷는 사람이 든 보조 조명(체험 중에는 숨는다)
    world.traverse((o) => {
      if ((o as THREE.PointLight).isPointLight && o.visible && !ghost(o) && !inside(o, group)) put(o, false);
    });
    // 단계에 따라 숨는 부품도 함께
    group.traverse((o) => put(o, true));
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const prev = r.getRenderTarget();
    try {
      r.setRenderTarget(rt);
      f();
    } catch (e) {
      console.warn('[soc] warm', e);
    } finally {
      r.setRenderTarget(prev);
      rt.dispose();
      for (const [o, v] of saved.reverse()) o.visible = v;
    }
  };
  const draw = (): void => {
    if (!alive()) return;
    staged(() => {
      const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 60);
      cam.layers.mask = kit.camera.layers.mask;
      cam.position.set(...view.pos);
      cam.lookAt(...view.target);
      cam.updateMatrixWorld();
      r.render(world, cam);
    });
  };
  staged(() => {
    root.remove(group); // compile 이 장면과 묶음의 조명을 따로 세므로 두 번 세지 않게
    try {
      group.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m?.map) r.initTexture(m.map);
      });
      compileThen(r, group, kit.camera, world, alive, draw);
    } finally {
      root.add(group);
    }
  });
}

function inside(o: THREE.Object3D, g: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === g) return true;
  return false;
}
