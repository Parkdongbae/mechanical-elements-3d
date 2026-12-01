/// <reference types="vite/client" />
// 「요즘 기계 100」 모델 레지스트리 — mm507/registry.ts 와 같은 모양(번들별 지연 로딩). 모델 파일은 dNNN.ts.
import * as THREE from 'three';
import type { ModernBuilder, ModernModel } from './types';

type ModernModule = { default: ModernBuilder };

const loaders = import.meta.glob<ModernModule>('./models/d*.ts');

/** d001.ts ↔ 1번 */
const key = (n: number): string => `./models/d${String(n).padStart(3, '0')}.ts`;

/**
 * 개발 서버 전용 시험 문: 브라우저에서 window.__mdModels = { 7: () => 가짜모델 } 로 두면 그 번호가 있는 것처럼 동작한다.
 * 저장소에 가짜 모델 파일을 두지 않고 화면 틀을 시험하기 위한 것(배포 번들에서는 쓰이지 않는다).
 */
function devOverride(n: number): ModernBuilder | null {
  if (!import.meta.env.DEV) return null;
  const o = (window as unknown as { __mdModels?: Record<number, ModernBuilder> }).__mdModels;
  return o?.[n] ?? null;
}

/** n번 모델이 존재하는가 */
export function hasModel(n: number): boolean {
  return key(n) in loaders || devOverride(n) !== null;
}

/**
 * 늘 맨 앞에 보여야 하는 화살표(depthTest 끔, renderOrder > 0)를 투명 물체와 함께 그리게 한다.
 * 불투명 물체는 반투명한 바닥 격자보다 먼저 그려져서, 격자선이 화살표 위에 줄무늬처럼 보였다.
 */
function drawArrowsLast(model: ModernModel): ModernModel {
  model.group.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.renderOrder <= 0) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m.depthTest) m.transparent = true;
    }
  });
  return model;
}

/** n번 모델을 지연 로딩해 만든다(모델 파일은 ModernBuilder 를 default export) */
export async function loadModel(n: number): Promise<ModernModel> {
  const fake = devOverride(n);
  if (fake) return fake();
  const loader = loaders[key(n)];
  if (!loader) throw new Error(`modern100: ${n}번 모델이 없습니다`);
  const mod = await loader();
  return drawArrowsLast(mod.default());
}

/** 만들어 둔 모델 번호 목록(오름차순) */
export function listModels(): number[] {
  const set = new Set<number>();
  for (const k of Object.keys(loaders)) {
    const m = /^\.\/models\/d(\d+)\.ts$/.exec(k)?.[1];
    if (m !== undefined) set.add(Number(m));
  }
  if (import.meta.env.DEV) {
    const o = (window as unknown as { __mdModels?: Record<number, ModernBuilder> }).__mdModels;
    if (o) for (const k of Object.keys(o)) set.add(Number(k));
  }
  return [...set].sort((a, b) => a - b);
}
