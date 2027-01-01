#!/usr/bin/env bash
# Vercel "Ignored Build Step" (vercel.json 의 ignoreCommand 가 실행한다).
#   exit 0 = 빌드 건너뜀,  exit 1(또는 그 밖의 오류) = 빌드 진행
# 1) main 이 아닌 브랜치는 빌드하지 않는다(미리보기 배포가 대기열을 막지 않게).
# 2) main 이라도 앱과 무관한 파일(문서, 활동지, 작업 설정)만 바뀌었으면 건너뛴다.
#    비교 기준은 마지막으로 배포된 커밋(VERCEL_GIT_PREVIOUS_SHA), 없으면 바로 앞 커밋.
#    비교에 실패하면(기준 커밋을 못 찾는 경우 등) 안전하게 빌드한다.
if [ "$VERCEL_GIT_COMMIT_REF" != "main" ]; then
  echo "skip: branch '$VERCEL_GIT_COMMIT_REF' is not main"; exit 0
fi
BASE="${VERCEL_GIT_PREVIOUS_SHA:-HEAD^}"
git diff --quiet "$BASE" HEAD -- . \
  ':(exclude)docs' ':(exclude)*.md' ':(exclude)활동지' \
  ':(exclude).github' ':(exclude).claude' ':(exclude)mcp' ':(exclude)opencode.json'
rc=$?
if [ $rc -eq 0 ]; then echo "skip: only docs/non-app files changed since $BASE"; exit 0; fi
echo "build: app files changed since $BASE (or comparison failed, rc=$rc)"; exit 1
