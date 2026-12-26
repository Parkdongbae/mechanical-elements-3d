#!/usr/bin/env bash
# 커밋 상태 빌드 확인: bash scripts/tech-build-check.sh <커밋> <로그 폴더>
# tsc 와 vite build 를 동시에 돌린다. 둘 다 0 이어야 통과(끝 코드 0).
#
# 임시 worktree(C:\_tech_build)는 지우지 않고 이어 쓴다 — 다음에는 바뀐 파일만 꺼낸다.
#  · 검사 전에 폴더가 커밋과 똑같은지 대조하고, 다르거나 모르는 파일이 있으면 멈춘다.
#  · 이 폴더에는 node_modules 연결(junction)이 있다. 지울 때는 먼저 cmd //c "rmdir C:\\_tech_build\\node_modules" 로
#    연결을 끊고 나서 git worktree remove --force 를 한다(끊지 않고 지우면 E: 의 node_modules 가 지워질 수 있다).
# public/mm507(2.6GB)은 빌드가 dist 로 그대로 베끼기만 하므로, main 과 갈라진 뒤 바뀐 것이 없으면 꺼내지 않는다.
set -u
COMMIT=$(git rev-parse --verify "${1:?커밋을 적어 주세요}^{commit}") || exit 2
LOG=${2:?로그 폴더를 적어 주세요}
REPO=/c/_tech_museum
BUILD=/c/_tech_build
LOCK=$LOG/tech-build.lock
cd "$REPO" || exit 2
[ -d "$LOG" ] || { echo "로그 폴더가 없음: $LOG"; exit 2; }
mkdir "$LOCK" 2>/dev/null || { echo "다른 빌드 확인이 도는 중($LOCK) — 끊긴 것이면 이 빈 폴더를 rmdir"; exit 2; }
trap 'rmdir "$LOCK"' EXIT

START=$(date +%s)
el() { echo "$(( $(date +%s) - START ))s"; }

if git diff --quiet "origin/main...$COMMIT" -- public/mm507; then
  SPEC=(. ':(exclude)public/mm507')
  echo "public/mm507: 바뀐 것 없음, 꺼내지 않음"
else
  SPEC=(.)
  echo "public/mm507: 바뀐 것 있음, 모두 꺼냄"
fi

[ -e "$BUILD/.git" ] || git worktree add -q --no-checkout --detach "$BUILD" "$COMMIT" || exit 2
git -C "$BUILD" checkout -q --detach "$COMMIT" 2>/dev/null || git -C "$BUILD" reset -q "$COMMIT" || { echo "커밋 맞추기 실패"; exit 2; }
git -C "$BUILD" checkout -q "$COMMIT" -- "${SPEC[@]}" || { echo "꺼내기 실패"; exit 2; }
[ -e "$BUILD/node_modules" ] || cmd //c "mklink /J C:\\_tech_build\\node_modules E:\\mechanical-elements-3d-main\\node_modules" >/dev/null || { echo "node_modules 잇기 실패"; exit 2; }

# 커밋과 똑같은가: 다른 내용도, 커밋에 없는 파일도 없어야 한다(dist·node_modules 만 예외)
[ "$(git -C "$BUILD" rev-parse HEAD)" = "$COMMIT" ] || { echo "HEAD 가 커밋과 다름"; exit 2; }
git -C "$BUILD" diff --quiet "$COMMIT" -- "${SPEC[@]}" || { echo "폴더 내용이 커밋과 다름"; exit 2; }
EXTRA=$(git -C "$BUILD" status --porcelain --ignored | grep -E '^(\?\?|!!)' | grep -vE '^!! (dist/|node_modules/?)$')
[ -z "$EXTRA" ] || { echo "커밋에 없는 파일이 있음:"; echo "$EXTRA" | head; exit 2; }
echo "꺼내기와 대조 $(el)"

cd "$BUILD" || exit 2
# 앞 검사의 기록(파일 내용의 해시)을 이어 써서 바뀐 파일과 그 영향만 다시 셈한다. 기록이 없으면 전부 셈한다. 배포 때는 전체 tsc 가 다시 돈다.
( npx tsc --noEmit --incremental --tsBuildInfoFile "$LOG/tech-build.tsbuildinfo" > "$LOG/tsc.log" 2>&1; S=$?; echo "tsc exit $S ($(el))"; exit $S ) & T=$!
( npx vite build > "$LOG/vite.log" 2>&1; S=$?; echo "vite exit $S ($(el))"; exit $S ) & V=$!
wait $T; TS=$?
wait $V; VS=$?
[ $TS -eq 0 ] || head -20 "$LOG/tsc.log"
tail -2 "$LOG/vite.log"
echo "끝 $(el)"
[ $TS -eq 0 ] && [ $VS -eq 0 ]
