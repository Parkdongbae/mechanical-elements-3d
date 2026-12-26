// 셰이더를 뒤에서 엮어 두고, 다 엮이면 done 을 부른다. 관을 이미 나갔으면 아무것도 하지 않는다.
// three.js 의 compileAsync 는 기다리는 사이에 관을 나가면 버려진 재질을 읽어 오류를 낸다
// (Cannot read properties of undefined (reading 'isReady')) — 그래서 compile 로 엮기를 시작하고, 관이 살아 있을 때만 이어서 기다린다.

import type * as THREE from 'three';
import { programsReady } from '../../musk/kit/lightLoop';

export function compileThen(
  r: THREE.WebGLRenderer,
  group: THREE.Object3D,
  camera: THREE.Camera,
  world: THREE.Scene,
  alive: () => boolean,
  done: () => void
): void {
  r.compile(group, camera, world);
  const poll = (): void => {
    if (!alive()) return;
    if (programsReady(r)) done();
    else window.setTimeout(poll, 20);
  };
  window.setTimeout(poll, 20);
}
