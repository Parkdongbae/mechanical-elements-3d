// 새 배포 뒤 열려 있던 낡은 탭: 낡은 index 의 동적 import 가 이미 지워진 청크 이름(해시)을 가리켜 404 가 난다.
// 그때 「새 버전이 있어요」 알림 뒤 같은 주소로 한 번만 다시 불러온다(sessionStorage 로 무한 반복 막기).

const KEY = 'stale-chunk-reload-at';
/** 이 시간 안에 또 실패하면 다시 불러오지 않는다(새로 받은 index 로도 실패 = 진짜 오류) */
const GUARD_MS = 60_000;

export const STALE_MSG = '새 버전이 있어요. 다시 불러올게요.';

/** 동적 import(청크 받기) 실패 오류인가 */
export function isChunkLoadError(err: unknown): boolean {
  const m = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|ChunkLoadError/i.test(m);
}

/**
 * 한 번만 다시 불러오기. 다시 불러오기를 시작했으면 true(호출한 쪽은 실패 알림을 띄우지 않는다),
 * 방금 이미 다시 불러왔는데 또 실패했으면 false.
 */
export function reloadForNewVersion(toast?: (msg: string) => void): boolean {
  if (pending) return true;
  let last = 0;
  try {
    last = Number(sessionStorage.getItem(KEY) ?? 0) || 0;
  } catch {
    void 0;
  }
  if (Date.now() - last < GUARD_MS) return false;
  try {
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // 저장이 막힌 브라우저에서는 되풀이를 막을 수 없으니 다시 불러오지 않는다
    return false;
  }
  pending = true;
  toast?.(STALE_MSG);
  window.setTimeout(() => location.reload(), 1200);
  return true;
}

let pending = false;
