// 그래픽 품질 설정(자동·낮음·높음)을 3D 장면에 적용한다. 3D 샘플과 뷰어 iframe 이 함께 쓴다.
// 값은 2D 게임의 설정 창(public/game507/js/settings.js)이 localStorage 'g507.settings' 에 저장한다.
import * as THREE from 'three';
import type { SceneManager } from '../scene/SceneSetup';
import { guessQuality } from '../state/settings';

type Choice = 'auto' | 'low' | 'high';

function read(): Choice {
  const live = (window as unknown as { G507?: { settings?: { get(): { quality: Choice } } } }).G507?.settings;
  if (live) return live.get().quality;
  try {
    const q = (JSON.parse(localStorage.getItem('g507.settings') ?? '{}') as { quality?: unknown } | null)?.quality;
    return q === 'low' || q === 'high' ? q : 'auto';
  } catch {
    return 'auto';
  }
}

/** 지금 설정을 적용하고, 바뀔 때마다(같은 화면 또는 iframe 바깥에서) 다시 적용한다. 반환값: 그만두기 */
export function bindQuality(mgr: SceneManager): () => void {
  const lamps: THREE.DirectionalLight[] = [];
  mgr.scene.traverse((o) => { if (o instanceof THREE.DirectionalLight && o.castShadow) lamps.push(o); });
  let now: Choice = 'auto'; // 장면은 '자동'의 시작값으로 만들어져 있다

  const apply = (): void => {
    const want = read();
    if (want === now) return;
    now = want;
    mgr.adaptive = want === 'auto'; // 직접 고른 값은 느려져도 바꾸지 않는다
    const level = want === 'auto' ? guessQuality() : want;
    for (const l of lamps) l.castShadow = want !== 'low';
    mgr.setQuality(level);
    if (want === 'auto' && level === 'low') { // 자동의 낮은 단계는 장면을 처음 만들 때와 같은 해상도를 쓴다
      mgr.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      window.dispatchEvent(new Event('resize'));
    }
  };
  const onStorage = (e: StorageEvent): void => { if (e.key === 'g507.settings' || e.key === null) apply(); };
  apply();
  window.addEventListener('g507-settings', apply);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener('g507-settings', apply);
    window.removeEventListener('storage', onStorage);
  };
}
