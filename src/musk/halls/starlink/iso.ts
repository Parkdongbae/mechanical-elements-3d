// 전용 장면(isolate) 들어가고 나올 때 장면 설정을 저장·복원하는 도우미.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../types';
import type { HallKit } from '../../kit/hallkit';

export class IsoScene {
  private saved: { fog: THREE.Fog | THREE.FogExp2 | null; floors: number[]; far: number } | null = null;

  /** world 를 전용 장면으로 띄운다(isolate 가 기억한 보임 상태가 「숨김」이 되도록 먼저 숨긴다) */
  enter(x: ExperienceCtx, world: THREE.Object3D, far = 400): void {
    const kit = x.kit;
    world.visible = false;
    x.isolate(world);
    world.visible = true;
    this.saved = { fog: kit.scene.fog, floors: kit.floors.map((f) => f.strength), far: kit.camera.far };
    kit.scene.fog = null;
    for (const f of kit.floors) f.strength = 0;
    kit.camera.far = far;
    kit.camera.updateProjectionMatrix();
  }

  exit(kit: HallKit): void {
    const s = this.saved;
    if (!s) return;
    kit.scene.fog = s.fog;
    kit.floors.forEach((f, i) => (f.strength = s.floors[i] ?? f.strength));
    kit.camera.far = s.far;
    kit.camera.updateProjectionMatrix();
    this.saved = null;
  }
}
