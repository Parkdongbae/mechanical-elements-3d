# 132 프레스의 비스듬한 막대 — 도는 원판과 돌지 않는 누름판 사이에 양 끝이 공인 막대 두 개가 비스듬히 서 있다.
# 도는 원판을 돌리면 막대가 곧게 서면서 두 판 사이가 벌어져 누름판을 민다(곧게 설수록 같은 지레 움직임에 조금만 가서 힘이 세다).
# 설계표: docs/mm507-sheets/132.md (H = √(L² − (2·rb·sin(φ/2))²), 비틀림 φ 110° ↔ 30°, 막대 기울기 43° ↔ 12°)
# 여기서는 위아래를 뒤집었다: 7×11 틀을 눕히고, 도는 원판(+ 지레)을 아래에, 누름판을 위에 둔다. 누름판 무게가 막대를 늘 눌러
# 공이 소켓(오목한 컵)에서 빠지지 않는다(책의 누름판 대신 이 무게가 되돌리는 힘). 누름판은 세운 9칸 축 두 개를 따라 위아래로만 간다.
# 틀 자리: 긴 변 구멍 x = 0 … 80 (1~11번). 도는 원판 축 = 5번 (32, 0), 안내 축 = 1번 (0, 0)·9번 (64, 0).
# 틀 구멍(holes.py, Studio 자료 39794): 7×11 틀은 네 변 홀수 번만 위아래로 뚫려 있고 짝수 번은 옆 구멍이다.
# 전에는 6번·2번·10번(옆 구멍)에 세로 축을 꽂았으므로 세 축을 함께 한 칸(8 mm) 왼쪽으로 옮겼다(서로 사이는 그대로라 출력 부품 모양도 그대로).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as HOL
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 132
NAME = "프레스의 비스듬한 막대"

RBC = 2 * STUD            # 소켓이 놓인 원 반지름 16
L = 38.4                  # 공 가운데 사이(설계표 0.72/0.3 × 16)
PHI_REST, PHI_PRESS = 110.0, 30.0
BR, CUP_CL = 5.0, 0.25    # 공 반지름, 컵 틈
CUP_R = BR + CUP_CL
C_PRINT = 2.5             # 뽑는 자세에서 공 가운데 높이(공 아래를 2.5 에서 잘라 바닥에 붙임)
NECK_W, BAR_W, BAR_H = 4.0, 6.0, 2 * C_PRINT   # 목 폭, 막대 폭, 막대 높이(뽑는 자세)
NECK_L = 9.0              # 공 가운데 ~ 굵은 몸통 시작
AX = (4 * STUD, 0.0)      # 도는 원판 축(틀 좌표) = 긴 변 5번
GUIDES = [(0.0, 0.0), (8 * STUD, 0.0)]   # 안내 축 = 긴 변 1번·9번
# 눕힌 7×11 틀(긴 변이 x, 짧은 변이 y, 앞 긴 변 = 아랫변 y 0). 이 파일은 틀 밑면 z 0, 윗면 T(7.8) — 레고 틀 8 mm 는 −0.2 ~ 7.8 로 본다.
FRAME = HOL.Frame("frame7x11", at=(0.0, 0.0, T - HOL.THICK / 2), i="+y", j="+x")
HEAD_R = 24.0
ARM_R = 6 * STUD          # 지레 끝 구멍(48)
HB = 4.0                  # 반 부시 두께
Z_HEAD0 = T + HB          # 반 부시 위
Z_HEAD1 = Z_HEAD0 + T     # 도는 원판 윗면 = 아래 소켓 가운데 높이
A_PLATEN = (35.0, 215.0)  # 누름판 소켓 방위(돌지 않음)


def H_of(phi):
    c = 2 * RBC * math.sin(math.radians(phi) / 2)
    return math.sqrt(L * L - c * c)


def tilt_of(phi):
    return math.degrees(math.asin(2 * RBC * math.sin(math.radians(phi) / 2) / L))


def psi_of(phi):
    """지레(도는 원판) 각: 비틀림 70° 일 때 지레가 틀 안쪽(+y)을 향함"""
    return phi - 70.0


# ═════════════ 모양 ═════════════
def _cup_holes(angles):
    return [Point(AX[0] + RBC * math.cos(math.radians(a)), AX[1] + RBC * math.sin(math.radians(a))).buffer(CUP_R, 64) for a in angles]


@lru_cache(None)
def head_plan():
    """도는 원판 + 지레(틀 좌표, 지레가 +y 일 때). 컵 자리는 따로(위로 열린 반구)"""
    disc = Point(*AX).buffer(HEAD_R, 128)
    arm = LineString([AX, (AX[0], AX[1] + ARM_R)]).buffer(5.6, 48)
    return unary_union([disc, arm]).difference(unary_union([P.cross_hole(*AX), P.round_hole(AX[0], AX[1] + ARM_R)]))


def head_cup_angles(phi=70.0):
    """도는 원판 위 소켓 방위(지레가 +y 일 때 = 비틀림 70°)"""
    return tuple(a + 70.0 for a in A_PLATEN)


@lru_cache(None)
def platen_plan():
    disc = Point(*AX).buffer(HEAD_R, 128)
    bar = LineString(GUIDES).buffer(6.0, 48)
    holes = [P.round_hole(*g) for g in GUIDES]
    return unary_union([disc, bar]).difference(unary_union(holes))


def _sphere(c, r):
    return mf.Manifold.sphere(r, 64).translate(c)


def _cups(angles, z, up):
    """반구 컵(가운데가 판의 면 z). up = True 면 위로 열림"""
    out = None
    for a in angles:
        c = (AX[0] + RBC * math.cos(math.radians(a)), AX[1] + RBC * math.sin(math.radians(a)), z)
        s = _sphere(c, CUP_R)
        out = s if out is None else out + s
    return out


@lru_cache(None)
def head_local():
    """도는 원판(틀 좌표, 바닥 z = 0, 지레 +y)"""
    return CM.prism(head_plan(), 0, T) - _cups(head_cup_angles(), T, True)


@lru_cache(None)
def platen_local():
    """누름판(뽑는 자세: 컵이 위, 바닥 z = 0)"""
    return CM.prism(platen_plan(), 0, T) - _cups(tuple(-a for a in A_PLATEN), T, True)   # 뒤집어 쓰면 방위가 A_PLATEN


@lru_cache(None)
def bar_print():
    """막대(뽑는 자세): 공 가운데 (0,0,2.5)·(L,0,2.5), 바닥 z = 0 에서 공·목·몸통이 모두 납작"""
    flat = mf.Manifold.cube((L + 2 * BR + 2, 20, BR + C_PRINT + 1)).translate((-BR - 1, -10, 0))
    balls = (_sphere((0, 0, C_PRINT), BR) + _sphere((L, 0, C_PRINT), BR)) ^ flat
    neck = mf.Manifold.cube((L, NECK_W, BAR_H)).translate((0, -NECK_W / 2, 0))
    body = mf.Manifold.cube((L - 2 * NECK_L, BAR_W, BAR_H)).translate((NECK_L, -BAR_W / 2, 0))
    return balls + neck + body


def _frame_from_x(d):
    """x 축을 d 로 돌리는 3×3(열이 새 축)"""
    d = np.asarray(d, float) / np.linalg.norm(d)
    up = np.array([0.0, 0.0, 1.0]) if abs(d[2]) < 0.95 else np.array([1.0, 0.0, 0.0])
    yv = np.cross(up, d)
    yv /= np.linalg.norm(yv)
    zv = np.cross(d, yv)
    return np.stack([d, yv, zv], axis=1)


def bar_world(p0, p1):
    R = _frame_from_x(np.asarray(p1) - np.asarray(p0))
    m = bar_print().translate((0, 0, -C_PRINT))
    return m.transform(CM.mat(R.tolist(), tuple(p0)))


def pose(phi):
    """비틀림 phi 일 때 (도는 원판, 누름판, 막대 둘, 소켓 점들)"""
    ps = psi_of(phi)
    head = head_local().translate((-AX[0], -AX[1], 0)).rotate((0, 0, ps)).translate((AX[0], AX[1], Z_HEAD0))
    zp = Z_HEAD1 + H_of(phi)
    plat = platen_local().translate((-AX[0], -AX[1], 0)).rotate((180, 0, 0)).translate((AX[0], AX[1], zp + T))   # 뒤집음: 컵이 아래, 아랫면 z = zp
    pts = []
    bars = []
    for a in A_PLATEN:
        ah = a + phi
        p0 = (AX[0] + RBC * math.cos(math.radians(ah)), AX[1] + RBC * math.sin(math.radians(ah)), Z_HEAD1)
        p1 = (AX[0] + RBC * math.cos(math.radians(a)), AX[1] + RBC * math.sin(math.radians(a)), zp)
        pts.append((p0, p1))
        bars.append(bar_world(p0, p1))
    return head, plat, bars, pts


PARTS = [
    dict(file="132-head.stl", label="도는 원판 + 지레(위로 열린 컵 2개)", count=1,
         make=lambda: head_local().translate((-AX[0], -AX[1], 0)), probe=[(0, ARM_R)]),
    dict(file="132-platen.stl", label="누름판(컵 2개, 안내 구멍 2개)", count=1,
         make=lambda: platen_local().translate((-AX[0], -AX[1], 0)), probe=[(-4 * STUD, 0), (4 * STUD, 0)]),
    dict(file="132-ball-bar.stl", label="양 끝 공 막대 — 2개 뽑기", count=2,
         make=lambda: bar_print().translate((BR, 0, 0)), probe=[]),
]

GUIDE = dict(
    principle="두 판 사이에 양 끝이 공인 막대 두 개가 비스듬히 서 있어요. 아래 원판을 지레로 돌리면 막대가 점점 곧게 서요. "
              "막대 길이는 그대로라 곧게 설수록 두 판 사이가 벌어져 누름판이 밀려 올라가요. 곧게 설수록 지레를 많이 움직여도 조금만 올라가서 힘이 세져요(책의 프레스는 이 힘으로 누름판을 눌러요).",
    lego=[("frame7x11", 1, "받침(눕힘)"), ("axle3", 1, "도는 원판 축"), ("axle9", 2, "안내 축"), ("half_bush", 1), ("bush", 2), ("pin", 1, "지레 손잡이")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 앞으로 오게 눕혀 놓고, 앞 긴 변 구멍을 왼쪽부터 1~11번이라고 해요. 홀수 번은 위아래로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요.",
        "3칸 축(노랑)을 5번 구멍(위아래로 뚫린 구멍)에 위에서 꽂고 반 부시(노랑) → 도는 원판(지레가 틀 안쪽) 순으로 끼워요. 축 아래 끝이 틀 아랫면과 같아요.",
        "9칸 축(연회색) 두 개를 1번·9번 구멍(위아래로 뚫린 구멍)에 세우고 틀 위에 부시(연회색)를 하나씩 끼워 받쳐요.",
        "막대 두 개의 공을 도는 원판의 컵에 얹고, 누름판의 안내 구멍을 두 9칸 축에 꿰어 내려 누름판 컵에 위 공이 들어가게 얹어요.",
        "지레 끝 구멍에 검정 핀을 꽂아 손잡이로 쓰고, 지레를 좌우로 돌리며 누름판이 오르내리는 것을 봐요.",
    ],
    ask=["지레를 같은 각만큼 돌릴 때, 막대가 비스듬할 때와 거의 곧을 때 중 언제 누름판이 더 많이 움직일까요? 어느 때 힘이 더 셀까요?",
         "막대가 완전히 곧게 선 뒤에도 지레를 같은 쪽으로 더 돌리면 누름판은 어떻게 될까요?"],
    note="도는 원판과 누름판은 컵이 위로 오게 눕혀 뽑아요(누름판은 뒤집어 끼워요). 막대는 납작한 면을 바닥에 눕혀 뽑아요 — 공 아래쪽을 잘라 바닥에 붙였어요. 모두 지지대가 필요 없어요.",
    common=[],
    simplify=["책과 위아래를 뒤집었어요: 도는 원판이 아래, 누름판이 위. 누름판 무게가 막대를 늘 눌러 공이 컵에서 빠지지 않고, 지레를 되돌리면 누름판이 제 무게로 내려와요.",
              "책의 문틀 대신 눕힌 7×11 틀과 세운 9칸 축 두 개가 받침과 누름판 안내가 돼요. 지레는 도는 원판과 한 몸으로 뽑았어요.",
              "공 끝은 뽑기 쉽게 아래쪽을 조금 잘라 납작하게 했어요. 막대는 늘 막대 방향으로만 눌려서 잘린 쪽은 컵에 닿지 않아요."],
)


# ═════════════ 계산 ═════════════
def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향) — 눕힌 틀이라 세로 = z"""
    return [("도는 원판 축(3칸)", ("아랫변", 5), "z"), ("안내 축(9칸) 1번", ("아랫변", 1), "z"), ("안내 축(9칸) 9번", ("아랫변", 9), "z")]


def lever_end(phi):
    """지레 끝 구멍(틀 좌표 x, y)"""
    a = math.radians(90.0 + psi_of(phi))
    return (AX[0] + ARM_R * math.cos(a), AX[1] + ARM_R * math.sin(a))


def _zc(xy, z0, z1, r, r_in=0.0):
    return SO.tube((*xy, z0), (*xy, z1), r, r_in) if r_in else SO.cylinder((*xy, z0), (*xy, z1), r)


@lru_cache(None)
def solids(phi):
    head, plat, bars, _ = pose(phi)
    out = [("틀", SO.frame(FRAME)), ("도는 원판 축", _zc(AX, 0.0, 3 * STUD, 2.4)), ("반 부시", _zc(AX, T, Z_HEAD0, 3.0, 2.45))]
    for k, g in enumerate(GUIDES):
        out += [(f"안내 축 {k + 1}", _zc(g, 0.0, 9 * STUD, 2.4)), (f"안내 축 부시 {k + 1}", _zc(g, T, T + STUD, 3.6, 2.45))]
    le = lever_end(phi)
    out += [("손잡이 핀", _zc(le, Z_HEAD1 - STUD, Z_HEAD1 + STUD, 2.4))]
    out += [("도는 원판", head), ("누름판", plat)] + [(f"공 막대 {k + 1}", b) for k, b in enumerate(bars)]
    return out


ALLOWED = {("도는 원판 축", "도는 원판"), ("손잡이 핀", "도는 원판")}   # 축이 제 십자 구멍에, 핀이 지레 끝 구멍에


def overlaps():
    bad, worst, n = [], 0.0, 0
    for phi in (PHI_REST, PHI_PRESS):
        sol = solids(phi)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                (a, ma), (b, mb) = sol[i], sol[j]
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v, hit = SO.overlap(ma, mb)
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{phi:.0f}° {a}↔{b} {v:.2f}")
    return bad, worst, n


def neck_tilt_max():
    """목(폭 4 × 높이 5)의 가장 바깥 모서리가 컵 테에 닿기 전까지 막대가 기울 수 있는 각"""
    hd = math.hypot(NECK_W / 2, BAR_H / 2)
    return 90.0 - math.degrees(math.asin(hd / CUP_R))


def check():
    H0, H1 = H_of(PHI_REST), H_of(PHI_PRESS)
    t0, t1 = tilt_of(PHI_REST), tilt_of(PHI_PRESS)
    tmax = neck_tilt_max()
    bad_ov, worst_ov, nov = overlaps()
    lens, ovs, gaps, gbb, gax = [], [], [], [], []
    axle = CM.prism(Point(*AX).buffer(2.4, 32), 0.0, 3 * STUD)
    guides = [CM.prism(Point(*g).buffer(2.4, 32), 0.0, 9 * STUD) for g in GUIDES]
    for phi in np.linspace(PHI_PRESS, PHI_REST, 5):
        head, plat, bars, pts = pose(phi)
        for p0, p1 in pts:
            lens.append(math.dist(p0, p1))
        for b in bars:
            ovs.append(max((b ^ head).volume(), (b ^ plat).volume()))
            gaps.append(min(b.min_gap(head, 3.0), b.min_gap(plat, 3.0)))
            gax.append(min([b.min_gap(axle, 6.0)] + [b.min_gap(g, 6.0) for g in guides]))
        gbb.append(bars[0].min_gap(bars[1], 10.0))
    lerr = max(abs(x - L) for x in lens)
    gain0 = ARM_R * H0 / (RBC ** 2 * math.sin(math.radians(PHI_REST)))
    gain1 = ARM_R * H1 / (RBC ** 2 * math.sin(math.radians(PHI_PRESS)))
    # 지레가 ±40° 돌 때 안내 축과의 거리
    arm_gap = min(LineString([AX, (AX[0] + ARM_R * math.cos(math.radians(90 + d)), ARM_R * math.sin(math.radians(90 + d)))]).distance(Point(*g))
                  for d in (psi_of(PHI_REST), psi_of(PHI_PRESS)) for g in GUIDES) - 5.6 - 2.4
    head_g = min(Point(*AX).buffer(HEAD_R).distance(Point(*g)) for g in GUIDES) - 2.4
    w_head = min_wall(head_plan().difference(unary_union(_cup_holes(head_cup_angles()))))
    w_plat = min_wall(platen_plan().difference(unary_union(_cup_holes(tuple(-a for a in A_PLATEN)))))
    floor = T - CUP_R
    neck_ok = NECK_W / 2 < BR and BAR_H / 2 < BR
    gs = lambda g: "3 이상" if g >= 2.99 else f"{g:.2f}"   # noqa: E731
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(쉬는 자세·다 돌린 자세)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³(틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("막대 길이가 늘 같음(두 판의 운동이 서로 맞음)", lerr < 1e-9, f"오차 {lerr:.1e} mm (공 가운데 사이 {L})"),
        ("비틀림 110° → 30° 에서 두 판 사이 H / 누름판이 올라가는 거리", abs((H1 - H0) - 9.44) < 0.05,
         f"{H0:.2f} → {H1:.2f} mm, 행정 {H1 - H0:.2f} mm (설계표 0.177/0.3 × 16 = {0.1769 / 0.3 * RBC:.2f})"),
        ("막대 기울기 / 공이 컵 안에서 기울 수 있는 한계(목이 컵 테에 닿을 때)", t0 < tmax - 5, f"{t0:.1f}° → {t1:.1f}° / {tmax:.1f}° (여유 {tmax - t0:.1f}°)"),
        ("공이 빠지지 않는 조건: 막대는 늘 눌림(누름판 무게) + 미는 방향이 컵 반구 안(기울기 < 90°)", t0 < 90 and neck_ok,
         f"미는 방향 기울기 최대 {t0:.1f}° — 반구 컵이 받아 냄. 공 지름 {2 * BR:.0f}, 컵 지름 {2 * CUP_R:.1f}"),
        ("힘 배율(지레 끝 48 mm 이동 ÷ 누름판 이동)", gain1 > gain0, f"쉬는 자세 {gain0:.1f}배 → 다 돌렸을 때 {gain1:.1f}배"),
        ("막대 ~ 판(공 ~ 컵 포함) 겹침 없음(비틀림 30~110° 5 자세)", max(ovs) < 1e-3, f"겹친 부피 최대 {max(ovs):.4f} mm³, 가장 가까운 거리 {min(gaps):.2f} mm"),
        ("막대 ~ 막대 / 막대 ~ 가운데 축·안내 축", min(gbb) >= 1.0 and min(gax) >= 1.0, f"{gs(min(gbb))} / {gs(min(gax))} mm"),
        ("지레(±40°) ~ 안내 축 / 도는 원판 ~ 안내 축", arm_gap >= 1.0 and head_g >= 1.0, f"{arm_gap:.1f} / {head_g:.1f} mm"),
        ("살 두께: 컵 바닥 / 도는 원판 구멍·컵 사이 / 누름판", min(floor, w_head, w_plat) >= 2.0, f"{floor:.2f} / {w_head:.2f} / {w_plat:.2f} mm"),
        ("누름판 맨 위(다 올라감) < 안내 축 끝(9칸 72)", Z_HEAD1 + H1 + T < 9 * STUD - 2, f"{Z_HEAD1 + H1 + T:.1f} mm"),
        ("지지대 없이 뽑힘: 공 아래를 잘라 바닥에 붙임(남은 구면 기울기)", C_PRINT <= BR * math.sqrt(0.5), f"공 가운데 높이 {C_PRINT} ≤ {BR * math.sqrt(0.5):.2f} → 위도 −{math.degrees(math.asin(C_PRINT / BR)):.0f}° 까지만 남김"),
    ]


# ═════════════ 그림 ═════════════
def proj_side(m):
    """앞에서 본 모습(x, 높이)"""
    return man_project(m.rotate((-90, 0, 0)))


def _side_scene(f, phi, title):
    head, plat, bars, _ = pose(phi)
    f.lego(box(-3.6, 0, 83.6, T), "frame7x11", 0.85)
    for g in GUIDES:
        f.lego(box(g[0] - 2.4, 0, g[0] + 2.4, 9 * STUD), "axle9", 0.9, 0.8)
        f.lego(box(g[0] - 3.6, T, g[0] + 3.6, 2 * T), "bush", 0.9, 0.8)
    f.lego(box(AX[0] - 2.4, 0, AX[0] + 2.4, 3 * STUD), "axle3", 0.9, 0.8)
    f.lego(box(AX[0] - 3.0, T, AX[0] + 3.0, Z_HEAD0), "half_bush", 0.9, 0.8)
    f.printed(proj_side(head), 0.95)
    for b in bars:
        f.printed(proj_side(b), 0.95, "hp2")
    f.printed(proj_side(plat), 0.9)
    zp = Z_HEAD1 + H_of(phi)
    f.dimension(AX[0] + HEAD_R + 6, Z_HEAD1, AX[0] + HEAD_R + 6, zp, f"{H_of(phi):.1f}", (22, 4))
    X, _ = f.xy(AX[0], 0)
    f.text(X, f.oy + 30, title, "s", px=True)


def _top_scene(f, phi):
    fr, bot, left, right, top = frame(11, 7, 0, 0)
    f.lego(mv(rot(fr, 0), 0, 0).intersection(box(-4, -4, 84, 30)), "frame7x11", 0.6, 0.9, dash="4 2")
    head, plat, bars, _ = pose(phi)
    f.printed(man_project(head), 0.9)
    for b in bars:
        f.printed(man_project(b), 0.95, "hp2")
    f.path(man_project(plat), "none", LC.PRINT_STROKE, 1.2, dash="5 3")
    for g in GUIDES:
        f.axle(*g, 0, key="axle9")
    f.axle(*AX, psi_of(phi), key="axle3")
    hole_numbers(f, bot, dy=-6.5)


import lego_colors as LC  # noqa: E402


def draw():
    out = []
    f = Fig(880, 560)
    f.text(20, 32, "132 프레스의 비스듬한 막대 — 도는 원판 + 지레 1개, 누름판 1개, 공 막대 2개", "h", "start", px=True)
    f.at(150, 300, 2.9)
    hp = head_plan().difference(unary_union(_cup_holes(head_cup_angles())))
    f.printed(mv(head_plan(), -AX[0], -AX[1]))
    for c in _cup_holes(head_cup_angles()):
        f.path(mv(c, -AX[0], -AX[1]), "#fde7d1", LC.PRINT_STROKE, 1.0)
    cross_mark(f, 0, 0)
    f.label(RBC * math.cos(math.radians(head_cup_angles()[0])), RBC * math.sin(math.radians(head_cup_angles()[0])), 26, 40, "반구 컵(공이 들어감)", "start", cls="s")
    f.label(0, ARM_R, 10, ARM_R + 6, "지레 끝 핀 구멍(48)", "start", cls="s")
    f.text(0, -HEAD_R - 10, "도는 원판 + 지레(위에서)", "t")
    f.at(430, 300, 2.9)
    f.printed(mv(platen_plan(), -AX[0], -AX[1]), 1.0, "hp2")
    for c in _cup_holes(tuple(-a for a in A_PLATEN)):
        f.path(mv(c, -AX[0], -AX[1]), "#fde7d1", LC.PRINT_STROKE, 1.0)
    f.label(GUIDES[1][0] - AX[0], 0, 34, 22, "안내 구멍(9칸 축이 지나감)", "middle", cls="s")
    f.text(0, -HEAD_R - 10, "누름판(컵이 위로 오게 뽑고 뒤집어 씀)", "t")
    f.at(650, 330, 4.2)
    bp = man_project(bar_print().rotate((90, 0, 0)))
    f.printed(mv(affinity.scale(bp, 1, -1, origin=(0, 0)), 0, 0))
    f.printed(mv(man_project(bar_print()), 0, 24), 1.0, "hp2")
    f.dimension(0, -9, L, -9, f"공 가운데 사이 {L}", (0, 15))
    f.text(L / 2, 38, "공 막대(위: 위에서, 아래: 옆에서) — 2개", "t")
    f.label(0, C_PRINT - 4.8, -6, -18, "공 아래를 잘라 바닥에 붙임", "middle", cls="s")
    notes(f, 470, [
        f"소켓 원 반지름 {RBC:.0f}, 공 지름 {2 * BR:.0f}(컵 지름 {2 * CUP_R:.1f}, 깊이 = 반구). 막대 목 4 × 5, 몸통 6 × 5.",
        "도는 원판의 지레는 원판과 한 몸이에요. 지레 끝 구멍에 핀을 꽂아 손잡이로 써요.",
    ])
    out.append(f.save("132-parts.svg", "132 프레스의 비스듬한 막대 부품 그림"))

    f = Fig(900, 900)
    f.text(20, 32, "132 조립 — 7×11 틀(눕힘) 긴 변 5번 = 도는 원판, 1·9번 = 안내 축. 지레를 돌리면 누름판이 올라가요", "h", "start", px=True)
    f.at(40, 330, 3.3)
    _side_scene(f, PHI_REST, f"쉬는 자세: 비틀림 {PHI_REST:.0f}°, 막대 {tilt_of(PHI_REST):.0f}° 기움")
    f.at(470, 330, 3.3)
    _side_scene(f, PHI_PRESS, f"다 돌림: 비틀림 {PHI_PRESS:.0f}°, 막대 {tilt_of(PHI_PRESS):.0f}° — 누름판 {H_of(PHI_PRESS) - H_of(PHI_REST):.1f} mm 올라감")
    f.at(70, 560, 3.0)
    _top_scene(f, PHI_REST)
    f.text(f.xy(AX[0], 0)[0], 560 + 100, "위에서(쉬는 자세): 지레가 왼쪽", "s", px=True)
    f.at(480, 560, 3.0)
    _top_scene(f, PHI_PRESS)
    f.text(f.xy(AX[0], 0)[0], 560 + 100, "위에서(다 돌림): 지레를 80° 돌림", "s", px=True)
    f.arc_arrow(AX[0], AX[1], ARM_R - 4, 90 + psi_of(PHI_REST), 90 + psi_of(PHI_PRESS))
    y = notes(f, 700, [
        "1) 7×11 틀을 눕혀요.  2) 5번에 3칸 축 → 반 부시 → 도는 원판(지레가 틀 안쪽).  3) 1·9번에 9칸 축을 세우고 틀 위에 부시.",
        "4) 공 막대 두 개를 도는 원판 컵에 얹고, 누름판을 컵이 아래로 오게 뒤집어 두 안내 축에 꿰어 내려 위 공에 얹어요.",
        "5) 지레 끝에 핀(손잡이). 지레를 돌리면 막대가 곧게 서며 누름판이 올라가요. 누름판에 지우개 같은 것을 얹어 들어 올려 봐요.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "도는 원판 + 지레", "1개", head_plan()), ("print", "누름판", "1개", platen_plan()),
             ("print", "공 막대", "2개", man_project(bar_print()))])
    out.append(f.save("132-assembly.svg", "132 프레스의 비스듬한 막대 조립 그림"))
    return out
