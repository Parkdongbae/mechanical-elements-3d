# 507 출력만으로 만들기 — 번호 파일이 함께 쓰는 셈 한 벌. 번호 파일에서: import checks as X
# 끼임은 checks_pinch, 응력은 checks_fe, 손 힘·잠김은 checks_force 에 있고 모두 여기서 X.이름 으로 부른다. 이 파일에는 입체로 재는 셈, 꼬치 뽑힘, 보임, 일꾼, 검사 글이 있다.
# 쓰는 법은 이 묶음의 CHECKS-GUIDE(설계 프롬프트에 붙는 글). 길이 mm, 힘 N, 응력 MPa, 각 도. 입체는 manifold, 앞이 +z.
# 이 파일들은 값을 내고 판정할 뿐 규칙의 한도를 바꾸지 않는다. 한도를 인자로 바꾸면 검사 글에 그 값이 그대로 나온다.
import io
import itertools
import math
import os
import pickle
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import manifold3d as mf
import numpy as np
import shapely
import shapely.affinity
from shapely.geometry import MultiPoint
from shapely.geometry.polygon import orient

import core as K
from checks_fe import *  # noqa: F401,F403
from checks_fe import HOLD, KT_HOLE, LIM_P, LIM_SK, LIM_X, SKIN, SOFT, WALL, beta_post, drilled, hole_stress, plane_fe, plate_bend, post_fe, post_ratio, post_stress, shell, shell_cut, shoulder_kt, skewer, slab, tube, wmod, zmod_axis, zmod_worst  # noqa: F401
from checks_force import HAND_LIM, LOCK_NEED, MUS, Contacts, Journal, first_lock, hand_row, jams, lock_row, lp_min, nnls, pushes, turn_lock, turn_need  # noqa: F401
from checks_pinch import PINCH_LIM, Path, Pinch, follow  # noqa: F401

PEG_LIM = 15.0 / 1.1                                  # 받침 꼬치 하나가 뽑히는 힘의 한도 13.6 N
FING_D, FING_L, FING_NEED = 16.0, 15.0, 13.2          # 손잡이를 쥔 손가락의 지름과 길이, 다른 것과 떨어져야 할 거리
TOL_V = 0.01                                          # 겹침으로 보지 않는 부피 mm3
BUILD_LIM = 480.0                                     # 빌드 시간(CPU 합의 반) 초
DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]      # 26방향


# ═════════════════ 검사 줄 ═════════════════
class Rows:
    """검사 줄 모음. rows.add(이름, 맞나, 글): 「-」 를 「빼기 」로 바꾸고, 쓰면 안 되는 기호가 있으면 멈춤"""
    BAD = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")

    def __init__(self):
        self.rows = []

    def add(self, name, ok, text):
        name, text = name.replace("-", "빼기 "), text.replace("-", "빼기 ")
        q = [s for s in self.BAD if s in name + text]
        if q:
            raise ValueError(f"검사 글에 기호 {q}: {name}")
        self.rows.append(K.row(name, bool(ok), text))

    def stress(self, table, name="부러지지 않음", note=""):
        """table [(이름, 응력, 한계)] 또는 [(이름, plane_fe·post_fe 의 결과)]: 하나라도 넘거나 유한 요소 값이 안 멈추면 틀림"""
        ok, out = True, []
        for t in table:
            if isinstance(t[1], dict):
                ok &= t[1]["ok"]
                out.append(f"{t[0]} {t[1]['text']}(한계 {t[1]['lim']:.1f})")
            else:
                ok &= bool(t[1] <= t[2])
                out.append(f"{t[0]} {t[1]:.2f}(한계 {t[2]:.1f})")
        self.add(f"{name}(한 손 {HOLD:g} 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", ok, (note + ". " if note else "") + "벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(out))

    def pinch(self, r, name="손가락 끼임"):
        """Pinch.merge 의 결과"""
        self.add(f"{name}(공통 셈, 점마다): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래", r["ok"], r["text"])

    def pegs(self, pull, n):
        """anchor_pull 의 결과. n: 꼬치 수"""
        self.add(f"받침 꼬치 {n}개가 안 뽑힘: 하나에 {PEG_LIM:.1f} 뉴턴 아래(한 손 {HOLD:g} 뉴턴, 비스듬한 쪽까지 26방향)", max(pull.values()) <= PEG_LIM, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in pull.items()))

    def build(self, cpu):
        """run_jobs 가 잰 일꾼 CPU 시간과 지금 이 파이썬의 CPU 시간. check() 의 맨 끝에 부를 것"""
        t = (cpu + time.process_time()) / 2
        self.add(f"빌드 시간 {BUILD_LIM:g}초 아래(일꾼들의 CPU 시간 합을 둘로 나눔)", t <= BUILD_LIM, f"{t:.0f}초(일꾼 {cpu:.0f}초, 묶는 파이썬 {time.process_time():.0f}초의 반. 그림을 그리는 시간은 뺌)")


# ═════════════════ 일꾼 ═════════════════
def run_jobs(file, jobs, groups=()):
    """번호 파일 file 을 python file --job "[식, ...]" 으로 다시 불러 오래 걸리는 셈을 나눠 맡김. jobs: 식(글)들, groups: 한 파이썬이 이어서 할 묶음(같은 입체를 쓰는 셈).
    한 번에 MM507_JOBS(기본 2)개씩. 돌려줌 ({식: 값}, 일꾼 CPU 시간 합 초). 번호 파일의 맨 끝에는 if __name__ == "__main__": X.job_main(globals())"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    todo = [(j,) for j in jobs if not any(j in g for g in groups)] + [tuple(g) for g in groups]

    def one(g):
        q = subprocess.run([sys.executable, os.path.abspath(file), "--job", f"[{', '.join(g)}]"], stdout=subprocess.PIPE, env=env)
        if q.returncode:
            raise RuntimeError(f"나눠 맡긴 셈이 멈춤: {g}")
        return pickle.loads(q.stdout)
    with ThreadPoolExecutor(int(os.environ.get("MM507_JOBS", "2"))) as ex:
        got = list(ex.map(one, todo))
    return {j: v for g, (vals, _) in zip(todo, got) for j, v in zip(g, vals)}, sum(t for _, t in got)


def job_main(space):
    """번호 파일의 맨 끝에서: 일꾼으로 불렸으면 맡은 식을 셈해 (값들, CPU 초)를 내보냄. 셈하다 찍는 글은 오류 창으로 보냄"""
    if sys.argv[1:2] == ["--job"]:
        out, sys.stdout = sys.stdout.buffer, sys.stderr
        vals = eval(sys.argv[2], space)
        out.write(pickle.dumps((vals, time.process_time())))
        out.flush()


def pinch_jobs(name, of):
    """끼임을 of 몫으로 나눈 식들. name: 번호 파일 안의 Pinch 를 돌려주는 식(예 "nip()")"""
    return [f"{name}.run({i}, {of})" for i in range(of)]


# ═════════════════ 받침 꼬치 뽑힘 ═════════════════
def anchor_pull(foot, pegs, points, more=None, force=HOLD, z0=0.0):
    """한 손 force 가 26방향으로 걸릴 때 꼬치 하나가 받는 가장 큰 뽑는 힘 N {이름: 값}. 발의 볼록 껍질 모서리마다 그 모서리를 디디고 젖혀지는 것으로 봄(꼬치의 몫은 모서리에서 떨어진 거리에 비례).
    foot: 뒤판에 닿는 발의 평면 윤곽(도형이나 점들), pegs [(x, y)], points {이름: [(x, y, z), ...]}, z0: 뒤판 앞면의 z. more {이름: [[(자리, 힘), ...], ...]}: 함께 걸리는 힘들"""
    if not hasattr(foot, "convex_hull"):
        foot = MultiPoint(foot)
    hull = shapely.get_coordinates(orient(foot.convex_hull.simplify(0.3)).exterior)[:-1]
    pegs, nx = np.array(pegs, float), np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    base = np.concatenate([hull, np.full((len(hull), 1), z0)], 1)

    def one(fs):
        M = sum((np.cross(np.array([p], float) - base, np.array(d, float))[:, :2] * e).sum(1) for p, d in fs)
        return max(float((np.maximum(M, 0.0) * share).max()), max(sum(d[2] for _, d in fs), 0.0) / len(pegs))
    out = {nm: max(one([(p, force * np.array(d))]) for p in ps for d in DIRS) for nm, ps in points.items()}
    out.update({nm: max(one(fs) for fs in q) for nm, q in (more or {}).items()})
    return out


# ═════════════════ 입체로 재는 것 ═════════════════
def bb_hit(a, b, gap=0.0):
    """겉 상자끼리 gap 안에 드는가"""
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] - gap <= q[i + 3] and q[i] - gap <= p[i + 3] for i in range(3))


def hit(a, b):
    """겹친 부피 mm3"""
    return float((a ^ b).volume()) if bb_hit(a, b) else 0.0


def gap_of(a, b, far=6.0):
    """두 입체의 가장 가까운 거리(far 보다 멀면 far)"""
    return float(a.min_gap(b, far)) if bb_hit(a, b, far) else far


def overlap(statics, movers, poses, skip=()):
    """모든 자세에서 모든 쌍의 겹침: (최대 부피, 어느 짝, 자세 수). statics {이름: 입체}, movers(자세) → {이름: 입체}, skip: 안 보는 짝 [{가, 나}](까닭을 검사 글에)"""
    worst, who, no = 0.0, "", [frozenset(s) for s in skip]
    for x, y in itertools.combinations(statics, 2):
        v = 0.0 if frozenset((x, y)) in no else hit(statics[x], statics[y])
        if v > worst:
            worst, who = v, f"{x}~{y}"
    for s in poses:
        m = movers(s)
        for x, y in [*itertools.product(m, statics), *itertools.combinations(m, 2)]:
            v = 0.0 if frozenset((x, y)) in no else hit(m[x], statics[y] if y in statics else m[y])
            if v > worst:
                worst, who = v, f"{x}~{y}(자세 {s})"
    return worst, who, len(poses)


def tilt_solid(m, th, az, c):
    """입체를 점 c 를 가운데로 az 쪽으로 th 도 기울임"""
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


def tilt_gap(m, c, own, others, dz=(0.0,), top=6.0, far=6.0):
    """부품 m 을 제 받침 own [입체] 에 닿을 때까지 여덟 쪽으로 기울이고(앞뒤 놀음 dz 마다) 다른 것 others {이름: 입체} 까지의 틈: (가장 작은 틈, 이름, 가장 크게 기운 각). c: 기우는 가운데.
    dz 에는 앞뒤 놀음의 양 끝을 넣을 것"""
    best, big = (far, ""), 0.0
    for z, az in itertools.product(dz, range(0, 360, 45)):
        w = lambda t: tilt_solid(m, t, az, c).translate((0.0, 0.0, z))         # noqa: E731,B023
        if sum(hit(w(0.0), o) for o in own) > 0.02:
            raise ValueError(f"기울이기 전부터 겹침(앞뒤 놀음 {z:g})")
        lo, hi = 0.0, top
        for _ in range(10):
            t = (lo + hi) / 2
            lo, hi = (t, hi) if sum(hit(w(t), o) for o in own) < 0.02 else (lo, t)
        big, q = max(big, lo), w(lo)
        for nm, o in others.items():
            g = gap_of(q, o, best[0] if best[0] > 0 else 0.01)
            if g < best[0]:
                best = (g, nm)
    return best[0], best[1], big


def side_gap(pairs, e=0.3):
    """스쳐 지나가는 짝의 옆 틈: 윤곽이 저마다 둘레로 e 통통할 때 (가장 작은 틈, 이름). pairs {이름: [(윤곽, 윤곽), ...]}(자세마다 놓인 윤곽). 0 보다 커야 함"""
    return min((min(a.distance(b) for a, b in q) - 2 * e, nm) for nm, q in pairs.items())


def first_stop(m, others, d=(0.0, 0.0, 1.0), top=4.0):
    """빠짐 막힘: d 쪽으로 0.05 mm 씩 옮겨 처음 닿는 거리와, 거기서 0.4 mm 더 갔을 때 겹친 부피(0 보다 크면 막힘). 닿지 않으면 (top, 0)"""
    mv = lambda t: m.translate(tuple(t * x for x in d))                       # noqa: E731
    for t in np.arange(0.0, top, 0.05):
        if sum(hit(mv(t), o) for o in others) > 1e-3:
            return float(t), sum(hit(mv(t + 0.4), o) for o in others)
    return top, 0.0


def cyl(r, z0, z1, x=0.0, y=0.0, n=32):
    """세운 원기둥(둘레를 밖에서 감싸는 n 모)"""
    return K.prism(shapely.Point(x, y).buffer(r / math.cos(math.pi / n), n // 4), z0, z1)


def finger_gap(knob, r, top, others, far=40.0):
    """손잡이를 쥔 손가락(지름 16, 앞 끝에서 15 mm)과 다른 것의 가장 가까운 거리: (거리, 이름). knob (x, y): 손잡이 가운데, r: 손잡이 반지름, top: 앞 끝의 z, others {이름: 입체}(제 손잡이는 빼고. 자세마다 부를 것). 13.2 이상이어야 함"""
    best = (far, "")
    for a in range(0, 360, 30):
        f = cyl(FING_D / 2, top - FING_L, top, knob[0] + (r + FING_D / 2) * math.cos(math.radians(a)), knob[1] + (r + FING_D / 2) * math.sin(math.radians(a)))
        for nm, o in others.items():
            g = gap_of(f, o, best[0]) if best[0] > 0 else 0.0
            if g < best[0]:
                best = (g, nm)
    return best


def _ball(r):
    return mf.Manifold.sphere(r, 32)


def no_finger(solids, shift=(0.0, 0.0)):
    """Pinch 의 confirm 에 넣을 확인: 규칙으로 뺀 자리마다 실제 입체에 그 지름의 손가락(끝이 둥근 막대, 살이 눌리는 0.3 mm 는 봐줌)을 앞쪽 반구의 33방향, 깊이 셋으로 넣어 보아 한 번이라도 들어가면 거짓.
    solids(길 이름, t, e) → 그 자세의 입체들(뒤판까지 모두). shift: 끼임 셈의 원점이 입체 좌표에서 있는 자리"""
    ways = [(0.0, 0.0, 1.0)] + [(math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)) for a in np.radians((20, 45, 65, 85)) for b in np.radians(range(0, 360, 45))]

    def far(q):
        r, m = q["d"] / 2 - 0.3, solids(q["path"], q["tin"], q["e"])
        for deep in (1.0, r, 2 * r):
            c = np.array([q["center"][0] + shift[0], q["center"][1] + shift[1], q["tip"] - deep + r])
            if any(hit(_ball(r).translate(tuple(c)), o) >= 0.5 for o in m):      # 손가락 끝부터 막히면 어느 쪽으로 넣어도 막힘
                continue
            for u in ways:
                f = mf.Manifold.batch_hull([_ball(r).translate(tuple(c)), _ball(r).translate(tuple(c + 60.0 * np.array(u)))])
                if sum(hit(f, o) for o in m) < 0.5:
                    return False
        return True
    return far


def slide_in(m, others, d, length, step=1.0):
    """조립: d 쪽 length mm 앞에서 제자리로 밀어 넣는 동안 겹친 부피의 최대"""
    return max(max([hit(m.translate(tuple(float(t) * x for x in d)), o) for o in others] or [0.0]) for t in np.arange(0.0, length + 0.01, step))


def assembly(cur, todo):
    """조립 순서대로 끼울 때의 겹침 [(이름, 최대 부피)]. cur: 처음부터 있는 입체들, todo [(이름, 입체, 방향, 거리)] 또는 [(이름, 입체, 방향, 거리, 다음 방향, 거리)](옆에서 밀 것을 앞에서 가져올 때)"""
    cur, out = list(cur), []
    for nm, m, d, L, *more in todo:
        v = slide_in(m, cur, d, L)
        if more:
            v = max(v, slide_in(m.translate(tuple(L * x for x in d)), cur, *more))
        out.append((nm, v))
        cur.append(m)
    return out


# ═════════════════ 뽑기 ═════════════════
def neck(g, top=6.0):
    """평면 모양에서 가장 얇은 살(목까지): 그 두께로 깎았다 불리면 없어지는 데가 생기는 가장 작은 두께 mm. 뾰족한 끝의 0.3 mm2 안쪽은 안 봄"""
    lost = lambda t: g.difference(g.buffer(-t / 2).buffer(t / 2 + 0.02)).area > 0.3 + 0.12 * t * t * _corners(g)      # noqa: E731
    lo, hi = 0.0, top
    if not lost(hi):
        return top
    for _ in range(9):
        t = (lo + hi) / 2
        lo, hi = (lo, t) if lost(t) else (t, hi)
    return hi


def _corners(g):
    n = 0
    for r in [r for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" for r in (p.exterior, *p.interiors)]:
        c = shapely.get_coordinates(r)[:-1]
        t = np.roll(c, -1, 0) - c
        a = np.arctan2(t[:, 1], t[:, 0])
        n += int((np.abs((a - np.roll(a, 1) + math.pi) % (2 * math.pi) - math.pi) > 0.5).sum())
    return n


def walls(m, step=0.5):
    """뽑는 자세의 입체를 step mm 높이마다 잘라 (구멍과 구멍·바깥 사이의 가장 얇은 살, 목까지 본 가장 얇은 살과 그 높이). 첫째가 2.0 이상이어야 하고, 둘째가 2 보다 작으면 그 자리를 눈으로 볼 것"""
    b, w, nk, z = m.bounding_box(), 99.0, (99.0, 0.0), 0.25
    while z < b[5] - b[2]:
        s = K.D.man_slice(m, b[2] + z)
        if not s.is_empty:
            w = min(w, K.min_wall(s) or 99.0)
            if round(z / step) % 4 == 0:
                nk = min(nk, (neck(s), round(z, 2)))
        z += step
    return w, nk


def overhang(m):
    """45도 넘게 뜬 면의 넓이 mm2(출력판에 닿는 면은 빼고). 1 보다 작아야 함"""
    t = K.to_mesh(m)
    z0 = float(m.bounding_box()[2])
    return float(t.area_faces[(t.face_normals[:, 2] < -0.72) & (t.triangles_center[:, 2] > z0 + 0.05)].sum())


def watertight(m):
    """STL 로 내보냈다 읽어도 물샐틈없는가"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def print_rows(rows, parts):
    """번호 파일의 PARTS 로 살 두께와 출력 검사 두 줄을 넣음"""
    W, ok, msg = {}, True, []
    for p in parts:
        m, nm = p["make"](), p["label"].split("(")[0]
        W[nm] = walls(m)
        b, oh, wt = m.bounding_box(), overhang(m), watertight(m)
        ok &= wt and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msg.append(f"{nm} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    rows.add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(w for w, _ in W.values()) >= K.MIN_WALL, ", ".join(f"{k} " + ("구멍 없음" if w > 90 else f"{w:.2f}") + (f"(목 {n:.1f}, 높이 {z:g})" if n < 2.0 else "") for k, (w, (n, z)) in W.items()))
    rows.add("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msg))


# ═════════════════ 톱니와 띠 ═════════════════
def gear_play(a, b, ca, cb, ratio, pitch, phase=0.0, n=24, e=0.0):
    """맞물린 두 톱니의 헐거운 각: a 를 ca 에서 t 도, b 를 cb 에서 phase + ratio t + u 도 돌려 놓고 안 겹치는 u 의 폭을 이 하나(pitch = 360 / a 의 이 수, 도)를 n 으로 나눠 잼.
    e: 두 윤곽이 둘레로 통통한 양(축 사이가 달라질 때는 cb 를 옮겨 부를 것). 돌려줌 (폭의 최소, 최대) 도. 최소가 0 이면 끼어서 안 돌고, 최대가 b 의 이 하나(|ratio| pitch)에 이르면 이가 넘어감"""
    pb, out = abs(ratio) * pitch, []
    a, b = (g.buffer(e) if e else g for g in (a, b))
    mv = lambda g, t, c: shapely.affinity.translate(shapely.affinity.rotate(g, t, origin=(0, 0)), *c)      # noqa: E731
    for t in np.arange(n) * pitch / n:
        A = mv(a, t, ca)
        shapely.prepare(A)
        bad = lambda u: A.intersects(mv(b, phase + ratio * t + u, cb))         # noqa: E731,B023
        u0 = next((u for u in sorted(np.arange(-50, 51) * pb / 100, key=abs) if not bad(u)), None)
        if u0 is None:
            return 0.0, 0.0
        side = []
        for s in (1, -1):
            ok, step = u0, pb / 100
            while abs(ok - u0) < pb and not bad(ok + s * step):
                ok += s * step
            on = ok + s * step
            for _ in range(12):
                m = (ok + on) / 2
                ok, on = (ok, m) if bad(m) else (m, on)
            side.append(abs(ok - u0))
        out.append(min(sum(side), pb))
    return min(out), max(out)


def belt_grip(T, wrap, mu):
    """띠나 줄이 미끄러지기 전까지 두 가닥의 당김 차 N. T: 가만히 있을 때 한 가닥의 당김 N, wrap: 더 적게 감긴 바퀴에 감긴 각(도), mu: 마찰. 돌리는 데 드는 당김 차(돌림힘 / 바퀴 반지름)의 1.5배 이상이어야 함(마찰 0.2 부터 0.77 까지)"""
    return 2 * T * math.tanh(mu * math.radians(wrap) / 2)


# ═════════════════ 요점 보임 ═════════════════
def model_eye(pos, target, center, scale):
    """원본 모델에서 처음 보는 눈 자리(src/mm507/models/mNNN.ts 의 view.pos)를 이 번호의 자리로. target: view.target 이나 요점의 모델 자리, center: 그 점의 이 번호 자리(mm), scale: 모델 1 단위가 몇 mm"""
    return tuple(np.asarray(center, float) + scale * (np.asarray(pos, float) - np.asarray(target, float)))


def visible(P, solids, eye):
    """점마다 눈에서 곧게 그은 줄이 입체에 안 막히는가(세모마다 셈. 점은 제 겉면에서 0.05 mm 띄워 줄 것)"""
    tri = np.concatenate([(lambda q: np.asarray(q.vert_properties, float)[:, :3][np.asarray(q.tri_verts)])(m.to_mesh()) for m in solids])
    o, out, P = np.array(eye, float), [], np.asarray(P, float)
    z = P.mean(0) - o
    z = z / np.linalg.norm(z)
    x = np.cross(z, (0.3, 0.9, 0.1))
    x = x / np.linalg.norm(x)
    flat = lambda v: (v @ np.stack([x, np.cross(z, x)], 1)) / np.maximum(v @ z, 1e-9)[..., None]      # noqa: E731  눈에서 본 그림판 위의 자리
    t0 = flat(tri - o)
    side, lo, hi, F = ((tri - o) @ z).min(1) <= 1e-6, t0.min(1) - 1e-6, t0.max(1) + 1e-6, flat(P - o)
    for k, (p, f) in enumerate(zip(P, F)):
        if k % 16 == 0:
            g = np.nonzero(side | ((lo <= F[k:k + 16].max(0)) & (F[k:k + 16].min(0) <= hi)).all(1))[0]
        w = tri[g[side[g] | ((lo[g] <= f) & (f <= hi[g])).all(1)]]
        a, e1, e2, d = w[:, 0], w[:, 1] - w[:, 0], w[:, 2] - w[:, 0], p - o
        h = np.cross(d, e2)
        det = (e1 * h).sum(1)
        ok = np.abs(det) > 1e-12
        inv = np.where(ok, 1.0 / np.where(ok, det, 1.0), 0.0)
        s = o - a
        u, q = (s * h).sum(1) * inv, np.cross(s, e1)
        v, t = q @ d * inv, (e2 * q).sum(1) * inv
        out.append(not bool((ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 1e-6) & (t < 1 - 0.04 / np.linalg.norm(d))).any()))
    return np.array(out)


def seen(items, solids, poses, eye):
    """요점이 원본 눈 자리에서 보이는 몫: {이름: (한 바퀴 평균, 가장 가려질 때)}. items {이름: 자세 → 점들}, solids(자세) → 입체들(뒤판·바닥판은 빼도 됨), poses: 한 바퀴를 고르게 나눈 자세. 평균이 0.5 이상이어야 함"""
    got = {nm: [] for nm in items}
    for s in poses:
        m = solids(s)
        for nm, f in items.items():
            P = f(s)
            if len(P):
                got[nm].append(float(visible(P, m, eye).mean()))
    if any(not v for v in got.values()):
        raise ValueError("볼 점이 하나도 없는 요점이 있음")
    return {nm: (float(np.mean(v)), min(v)) for nm, v in got.items()}


def seen_row(rows, got):
    """seen 의 결과를 검사 줄로(평균으로 판정, 가장 가려질 때도 함께 적음)"""
    rows.add("요점이 보임: 원본 모델을 처음 볼 때의 눈 자리에서 저마다 한 바퀴 평균 50퍼센트 이상", min(a for a, _ in got.values()) >= 0.5, ", ".join(f"{k} 평균 {100 * a:.0f}(가장 가려질 때 {100 * b:.0f})퍼센트" for k, (a, b) in got.items()))
