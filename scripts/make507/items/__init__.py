# 507 직접 만들기 — 번호별 파일(items/nNNN.py)을 저절로 찾아 읽는다. 규칙은 items/README.md.
import importlib
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PARENT = os.path.dirname(HERE)
if PARENT not in sys.path:
    sys.path.insert(0, PARENT)

NEED = ("NO", "NAME", "PARTS", "draw", "check")


def numbers():
    """items 폴더에 있는 번호들(작은 것부터)"""
    out = []
    for fn in os.listdir(HERE):
        m = re.fullmatch(r"n(\d{3})\.py", fn)
        if m:
            out.append(int(m.group(1)))
    return sorted(out)


def load(no):
    mod = importlib.import_module(f"items.n{int(no):03d}")
    miss = [k for k in NEED if not hasattr(mod, k)]
    if miss:
        raise SystemExit(f"items/n{int(no):03d}.py 에 빠진 것: {', '.join(miss)} (items/README.md 참고)")
    if int(mod.NO) != int(no):
        raise SystemExit(f"items/n{int(no):03d}.py 의 NO 가 {mod.NO} 로 파일 이름과 다르다")
    return mod


def load_all(only=None):
    nos = numbers() if not only else [int(x) for x in only]
    return [load(n) for n in nos]
