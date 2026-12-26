#!/usr/bin/env bash
# 커밋 상태 빌드 확인: bash scripts/tech-build-check.sh <커밋> <로그 폴더>
# tsc 와 vite build 를 동시에 돌린다. 둘 다 0 이어야 통과(끝 코드 0).
# public/mm507(2.6GB)은 빌드가 dist 로 그대로 베끼기만 하므로, main 과 갈라진 뒤 바뀐 것이 없으면 베끼지 않는다.
set -u
COMMIT=$(git rev-parse --verify "${1:?커밋을 적어 주세요}^{commit}") || exit 2
LOG=${2:?로그 폴더를 적어 주세요}
REPO=/c/_tech_museum
BUILD=/c/_tech_build
cd "$REPO" || exit 2
[ -d "$LOG" ] || { echo "로그 폴더가 없음: $LOG"; exit 2; }
[ -e "$BUILD" ] && { echo "$BUILD 가 이미 있음 — 다른 빌드가 도는지 먼저 확인"; exit 2; }

SKIP=()
if git diff --quiet "origin/main...$COMMIT" -- public/mm507; then
  SKIP=(':(exclude)public/mm507')
  echo "public/mm507: 바뀐 것 없음, 베끼지 않음"
else
  echo "public/mm507: 바뀐 것 있음, 모두 베낌"
fi

START=$(date +%s)
el() { echo "$(( $(date +%s) - START ))s"; }
git worktree add -q --no-checkout --detach "$BUILD" "$COMMIT" || exit 2
git -C "$BUILD" checkout -q "$COMMIT" -- . "${SKIP[@]}" || { echo "꺼내기 실패"; exit 2; }
cmd //c "mklink /J C:\\_tech_build\\node_modules E:\\mechanical-elements-3d-main\\node_modules" >/dev/null || { echo "node_modules 잇기 실패"; exit 2; }
echo "꺼내기 $(el)"

cd "$BUILD" || exit 2
# 앞 검사의 기록(파일 내용의 해시)을 이어 써서 바뀐 파일과 그 영향만 다시 셈한다. 기록이 없으면 전부 셈한다. 배포 때는 전체 tsc 가 다시 돈다.
npx tsc --noEmit --incremental --tsBuildInfoFile "$LOG/tech-build.tsbuildinfo" > "$LOG/tsc.log" 2>&1 & T=$!
npx vite build > "$LOG/vite.log" 2>&1 & V=$!
wait $T; TS=$?; echo "tsc exit $TS ($(el))"; tail -5 "$LOG/tsc.log"
wait $V; VS=$?; echo "vite exit $VS ($(el))"; tail -2 "$LOG/vite.log"

# 이어 둔 node_modules 를 먼저 끊고, 끊긴 것을 본 뒤에만 임시 worktree 를 지운다.
cd "$REPO" || exit 2
cmd //c "rmdir C:\\_tech_build\\node_modules"
if [ -e "$BUILD/node_modules" ]; then
  echo "node_modules 연결이 남아 있어 $BUILD 를 지우지 않음"
else
  git worktree remove --force "$BUILD"
fi
echo "끝 $(el)"
[ $TS -eq 0 ] && [ $VS -eq 0 ]
