// 그리기 호출을 아끼는 전시 조명·받침: 등기구와 받침을 한 묶음으로 만들어 재질별로 합친다
// (키트의 kit.spot·기본 받침과 모양은 같고, 여러 개를 그려도 그리기 호출이 몇 번뿐이다).

import * as THREE from 'three';
import type { HallKit } from '../../kit/hallkit';
import type { SpotOpts } from '../../kit/station';
import { darkMetal, emissive } from '../../kit/mats';
import { lightCone } from '../../kit/fx';
import { LAYER_NO_REFLECT } from '../../kit/env';
import { mergeStatic } from '../../kit/merge';
import { BRIGHT } from '../../kit/theme';

// 관 전체 공용 묶음: sharedBegin ~ sharedEnd 사이에 만든 등기구·받침은 구역이 달라도 한 묶음(재질별 한 번)으로 그린다
interface Shared {
  kit: HallKit;
  fx: THREE.Group;
  canM: THREE.Material;
  lensM: THREE.Material;
  peds: PedSet;
}
let shared: Shared | null = null;

export function sharedBegin(kit: HallKit): void {
  const fx = new THREE.Group();
  fx.name = 'tesla-spot-fixtures';
  shared = { kit, fx, canM: darkMetal({ color: 0x15181d }), lensM: emissive(0xfff1de, 6), peds: makePedSet(kit) };
}

export function sharedEnd(): void {
  if (!shared) return;
  const s = shared;
  shared = null;
  s.kit.root.add(s.fx);
  mergeStatic(s.fx);
  s.peds.finish();
}

export function spotsMerged(kit: HallKit, list: SpotOpts[]): THREE.SpotLight[] {
  const sh = shared && shared.kit === kit ? shared : null;
  const fx = sh ? sh.fx : new THREE.Group();
  if (!sh) fx.name = 'tesla-spot-fixtures';
  const canM = sh ? sh.canM : darkMetal({ color: 0x15181d });
  const lensM = sh ? sh.lensM : emissive(0xfff1de, 6);
  const out: THREE.SpotLight[] = [];
  for (const o of list) {
    const [tx, ty, tz] = o.target;
    const [fxp, fyp, fzp] = o.from ?? [tx, 5.2, tz];
    const color = o.color ?? 0xfff1de;
    const angle = o.angle ?? 0.32;
    const s = new THREE.SpotLight(color, o.intensity ?? 120, 0, angle, 0.55, 2);
    s.position.set(fxp, fyp, fzp);
    s.target.position.set(tx, ty, tz);
    if (o.shadow && kit.quality === 'high' && kit.shadowBudget > 0) {
      kit.shadowBudget--;
      s.castShadow = true;
      s.shadow.mapSize.set(1024, 1024);
      s.shadow.bias = -0.0004;
      s.shadow.normalBias = 0.03;
      s.shadow.camera.near = 0.5;
      s.shadow.camera.far = 20;
    }
    kit.root.add(s, s.target);
    out.push(s);
    const fix = new THREE.Group();
    fix.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.26, 16), canM));
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), lensM);
    lens.rotation.x = Math.PI / 2;
    lens.position.y = -0.131;
    fix.add(lens);
    fix.position.set(fxp, fyp + 0.1, fzp);
    fix.lookAt(tx, ty, tz);
    fix.rotateX(-Math.PI / 2);
    fx.add(fix);
    // 빛 원뿔(가산)은 밝은 전시장에서 뿌연 막처럼 보여 뺀다
    if (o.cone && !kit.bright) {
      const d = new THREE.Vector3(tx - fxp, ty - fyp, tz - fzp);
      const len = d.length();
      const cone = lightCone(len, Math.tan(angle) * len * 0.92, color, o.coneOpacity ?? 0.1, 0.1);
      cone.position.set(fxp, fyp, fzp);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize());
      cone.layers.set(LAYER_NO_REFLECT);
      // 더하기 섞기라 앞뒤 순서가 상관없다 — 양면을 한 번에 그린다(반투명 양면은 기본이 두 번)
      (cone.material as THREE.Material).forceSinglePass = true;
      kit.root.add(cone);
    }
  }
  if (!sh) {
    kit.root.add(fx);
    mergeStatic(fx);
  }
  return out;
}

interface PedSet {
  add(kind: 'round' | 'square', x: number, z: number, size: number, h: number): void;
  finish(): void;
}

/** 받침 여러 개를 한 묶음으로(둥근: 반지름 size, 네모: 반 너비 size). 놓은 뒤 finish() 로 합친다(공용 묶음 중이면 sharedEnd 가 합친다) */
export function pedestalSet(kit: HallKit): PedSet {
  if (shared && shared.kit === kit) return { add: shared.peds.add, finish: () => undefined };
  return makePedSet(kit);
}

function makePedSet(kit: HallKit): PedSet {
  const g = new THREE.Group();
  g.name = 'tesla-pedestals';
  // 밝은 전시장: 키트 받침과 같은 흰 받침
  const bodyM = kit.bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, metalness: 0.05, roughness: 0.45 }) : darkMetal({ color: 0x1d2128, rough: 0.28 });
  const topM = kit.bright
    ? new THREE.MeshPhysicalMaterial({ color: BRIGHT.plinthTop, metalness: 0.05, roughness: 0.3, clearcoat: 0.6 })
    : new THREE.MeshPhysicalMaterial({ color: 0x0e1116, metalness: 0.4, roughness: 0.12, clearcoat: 1 });
  const glowM = emissive(kit.color, kit.bright ? 2.2 : 4);
  return {
    add(kind, x, z, size, h): void {
      const p = new THREE.Group();
      p.position.set(x, 0, z);
      if (kind === 'round') {
        const e = Math.min(0.06, h * 0.2);
        const prof = [
          [0, 0],
          [size - 0.06, 0],
          [size - 0.06, 0.08],
          [size, 0.1],
          [size, h - e],
          [size - e * 0.3, h - e * 0.3],
          [size - e, h],
          [0, h]
        ].map(([a, b]) => new THREE.Vector2(a!, b!));
        p.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 64), bodyM));
        const top = new THREE.Mesh(new THREE.CircleGeometry(size - e - 0.01, 64), topM);
        top.rotation.x = -Math.PI / 2;
        top.position.y = h + 0.002;
        p.add(top);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(size - 0.06, 0.016, 6, 72), glowM);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.05;
        p.add(ring);
        kit.collider.addCircle(x, z, size + 0.12);
      } else {
        const body = new THREE.Mesh(new THREE.BoxGeometry(size * 2, h - 0.08, size * 2), bodyM);
        body.position.y = 0.08 + (h - 0.08) / 2;
        p.add(body);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(size * 2 - 0.1, 0.08, size * 2 - 0.1), bodyM);
        foot.position.y = 0.04;
        p.add(foot);
        for (const [w, d, ex, ez] of [
          [size * 2 - 0.1, 0.02, 0, size - 0.05],
          [size * 2 - 0.1, 0.02, 0, -size + 0.05],
          [0.02, size * 2 - 0.1, size - 0.05, 0],
          [0.02, size * 2 - 0.1, -size + 0.05, 0]
        ] as const) {
          const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), glowM);
          s.position.set(ex, 0.07, ez);
          p.add(s);
        }
        const top = new THREE.Mesh(new THREE.PlaneGeometry(size * 2 - 0.02, size * 2 - 0.02), topM);
        top.rotation.x = -Math.PI / 2;
        top.position.y = h + 0.002;
        p.add(top);
        kit.collider.addBox(x, z, size + 0.08, size + 0.08);
      }
      g.add(p);
    },
    finish(): void {
      kit.root.add(g);
      mergeStatic(g);
    }
  };
}
