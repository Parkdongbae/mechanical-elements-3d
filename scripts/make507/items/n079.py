# 079 왕복 막대로 돌리는 래칫 — 막대 B 를 밀고 당기면, 바퀴 축에 헐겁게 낀 팔 C 두 개가 가위처럼 벌어졌다 오므라들고,
# 팔에 달린 멈춤쇠(폴)가 번갈아 바퀴 윗면의 톱니(면 톱니)를 밀어 바퀴 A 를 한 방향(위에서 보아 시계)으로 거의 쉬지 않고 돌린다.
# 설계표: docs/mm507-sheets/079.md (톱니 36, 팔 0.94 : 이음 막대 1.2, 팔 벌림 34.25° ~ 55.75°, 한 번 밀 때 2칸, 한 왕복 4칸 = 40°)
# 여기서는 7×… 대신 11×15 틀을 눕히고 축을 세웠다: 멈춤쇠가 제 무게로 톱니 위에 얹힌다(책의 판 폴 대신, 팔의 네모 구멍에서
# 위아래로 미끄러지는 「떨어지는 멈춤쇠」). 팔 56 : 이음 막대 72(11칸 빔 1~10번), 벌림 34.25° ~ 55.75° 는 책과 같다.
# 틀 자리(긴 변 구멍 x = 0 … 112, 짧은 변 구멍 y = 0 … 80): 바퀴 축 = 왼쪽 아래 모서리 (0,0). 막대 B 는 긴 변을 따라 x 방향으로
# 오가며, 출력한 안내 받침의 홈이 B 를 그 선 위에 붙잡는다(받침은 오른쪽 짧은 변 3·5번에 핀).
# 틀 구멍(holes.py, Studio 자료 39790): 11×15 틀은 네 변 홀수 번만 위아래로 뚫리고 짝수 번은 옆 구멍이라,
# 전에 쓰던 오른쪽 짧은 변 2번(옆 구멍)을 버리고 받침 핀 구멍을 3번·5번(y 16·32)으로 옮겼다(받침 팔이 한 칸 길어짐).
# 높이: 레고 틀 두께는 8(holes.THICK), 출력 부품 두께 T = 7.8. 받침 높이·홈 깊이는 그대로.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as H
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 79
NAME = "왕복 막대로 돌리는 래칫"

N = 36
PT = 360.0 / N            # 톱니 한 칸(°)
HT = 3.0                  # 톱니 높이
RIN, ROUT, RM = 39.0, 48.0, 43.5   # 톱니 고리 안·바깥, 멈춤쇠 자리
RD = 49.0                 # 원판 반지름
TD = 3.8                  # 원판 두께(톱니 바닥 4.0)
TF = 4.0
BOSS_R, BOSS_H = 7.0, 8.0
ARM, LINK = 7 * STUD, 9 * STUD     # 팔 56, 이음 막대 72
G_MIN, G_MAX = 34.25, 55.75
ARM_W = 10.0
SQ, SQ_CL, SQ_CH = 4.0, 0.2, 1.2   # 멈춤쇠 네모 대 한 변, 틈, 한 모서리 모따기(꽂는 방향을 하나로)
TIPW = SQ                 # 멈춤쇠 끝 폭(둘레 방향)
LS = 21.0                 # 멈춤쇠 끝(앞 아래) ~ 머리 아랫면
HEAD = (8.0, 8.0, 4.0)
# 높이(틀 아랫면 z = 0) — 단계 그림 좌표(틀 윗면 z 0)는 여기서 FT 를 뺀 것
FT = H.THICK              # 레고 틀 두께 8
FRAME = H.Frame("frame11x15", at=(112.0, 0.0, -FT / 2), i="+y", j="-x")   # 단계 좌표의 눕힌 11×15 틀(긴 변이 x)
Z_WHEEL = FT + 4.0        # 반 부시 위
Z_FLOOR = Z_WHEEL + TF    # 톱니 바닥 15.8
Z_ARMU = Z_WHEEL + BOSS_H  # 위 팔 아랫면 19.8
Z_ARML = Z_ARMU + T       # 아래 팔 아랫면 27.6 (위 팔 위에 겹침)
Z_BOSS_L = Z_ARMU + 0.2   # 아래 팔의 멈춤쇠 받침 아랫면
# 안내 받침
GUIDE_Y = 0.0
SLOT_W = 5.2
Z_GB0, Z_GB1, Z_SLOT = FT, Z_ARML - 0.3, FT + 2.0
GB_PINS = [(14 * STUD, 2 * STUD), (14 * STUD, 4 * STUD)]   # 오른쪽 짧은 변 3번·5번(위아래 구멍)
Z_LINK_U = Z_ARMU + T             # 위 이음 막대 아랫면(위 팔 위)
Z_LINK_L = Z_LINK_U + FT          # 아래 이음 막대 아랫면(B 축에서 위 이음 막대 위에 얹힘; 아래 팔 윗면보다 0.2 뜸)
Z_B5 = Z_LINK_L + FT              # 막대 B(5칸 빔) 아랫면


def xb_of(g):
    """팔 벌림각 g(°)일 때 B 의 x(바퀴 축에서)"""
    gr = math.radians(g)
    return ARM * math.cos(gr) + math.sqrt(LINK * LINK - (ARM * math.sin(gr)) ** 2)


def g_of(xb):
    return math.degrees(math.acos((ARM * ARM + xb * xb - LINK * LINK) / (2 * ARM * xb)))


XB_MIN, XB_MAX = xb_of(G_MAX), xb_of(G_MIN)
SLOT_X0 = XB_MIN - SLOT_W / 2          # B 축이 왼쪽 끝에 닿는 자리 = 팔이 가장 벌어짐
SLOT_X1 = XB_MAX + 2 * STUD + SLOT_W / 2   # 둘째 축(B + 16)이 오른쪽 끝에 닿는 자리 = 가장 오므림


# ═════════════ 톱니 ═════════════
def tooth_h(c):
    """시계 방향 각 c(°)에서 톱니 높이(바닥에서): 한 칸 안에서 시계 방향으로 갈수록 낮아지고, 칸 끝에서 곧게 솟음"""
    return HT * (1.0 - (c / PT) % 1.0)


def _ring(phis, r_in, r_out, ztop, zbot):
    n = len(phis)
    V = []
    for i, ph in enumerate(phis):
        c, s = math.cos(math.radians(ph)), math.sin(math.radians(ph))
        V += [(r_in * c, r_in * s, ztop[i]), (r_out * c, r_out * s, ztop[i]), (r_in * c, r_in * s, zbot), (r_out * c, r_out * s, zbot)]
    F = []
    for i in range(n):
        j = (i + 1) % n
        ti, to, bi, bo = 4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3
        tj, toj, bj, boj = 4 * j, 4 * j + 1, 4 * j + 2, 4 * j + 3
        F += [(ti, to, toj), (ti, toj, tj)]            # 윗면
        F += [(bi, boj, bo), (bi, bj, boj)]            # 아랫면
        F += [(to, bo, boj), (to, boj, toj)]           # 바깥 벽
        F += [(ti, tj, bj), (ti, bj, bi)]              # 안쪽 벽
    return mf.Manifold(mf.Mesh(vert_properties=np.asarray(V, np.float32), tri_verts=np.asarray(F, np.uint32)))


@lru_cache(None)
def wheel():
    """바퀴 A(바닥 z = 0, 윗면 톱니). 시계 방향 각 c = −수학 각"""
    eps = 0.02
    phis, zt = [], []
    for k in range(N):
        for c in (k * PT, k * PT + PT - eps):       # 곧은 면 위(높음) → 시계 방향으로 낮아져 다음 곧은 면 바로 앞(바닥)
            phis.append(-c)
            zt.append(TF + tooth_h(c))
    order = np.argsort(phis)
    phis = [phis[i] for i in order]
    zt = [zt[i] for i in order]
    ring = _ring(phis, RIN, ROUT, zt, 2.0)
    disc = CM.prism(Point(0, 0).buffer(RD, 180), 0, TD)
    boss = CM.prism(Point(0, 0).buffer(BOSS_R, 64), 0, BOSS_H)
    holes = unary_union([P.cross_hole()] + [Point(24 * math.cos(math.radians(30 + 60 * k)), 24 * math.sin(math.radians(30 + 60 * k))).buffer(7.0, 48)
                                             for k in range(6)] + [P.round_hole(RIN - 6.0, 0, 3.0)])
    return disc + ring + boss - CM.prism(holes, -1, BOSS_H + 1)


# ═════════════ 팔 · 멈춤쇠 · 안내 받침 ═════════════
def _sq_hole(cl):
    """멈춤쇠 네모 구멍(팔 좌표: x 반지름 방향, y 반시계 둘레 방향). 모따기 모서리 = 바깥·시계 쪽(+x, −y)"""
    h = SQ / 2 + cl
    ch = SQ_CH - cl * 0.4
    return Polygon([(RM - h, -h), (RM + h - ch, -h), (RM + h, -h + ch), (RM + h, h), (RM - h, h)])


@lru_cache(None)
def arm_plan():
    g = unary_union([LineString([(0, 0), (ARM, 0)]).buffer(ARM_W / 2, 48), Point(0, 0).buffer(BOSS_R, 64), Point(ARM, 0).buffer(5.6, 48)])
    return g.difference(unary_union([P.round_hole(0, 0), P.round_hole(ARM, 0), _sq_hole(SQ_CL)]))


def _boss_plan():
    return Point(RM, 0).buffer(6.0, 48).difference(_sq_hole(SQ_CL))


@lru_cache(None)
def arm_upper():
    return CM.prism(arm_plan(), 0, T)


@lru_cache(None)
def arm_lower_use():
    """아래 팔(쓰는 자세: 팔 판 z 0~7.8, 멈춤쇠 받침이 아래로 Z_ARML − Z_BOSS_L 만큼)"""
    d = Z_ARML - Z_BOSS_L
    return CM.prism(arm_plan(), 0, T) + CM.prism(_boss_plan(), -d, 0.01)


def dropper_plan():
    """멈춤쇠 대(둘레 u = 시계 방향, 반지름 v). 모따기 = (+u, +v) 모서리"""
    h, ch = SQ / 2, SQ_CH
    return Polygon([(-h, -h), (h, -h), (h, h - ch), (h - ch, h), (-h, h)])


@lru_cache(None)
def dropper_use():
    """쓰는 자세(끝 앞 아래 = z 0, 위로 머리). 끝 아랫면은 톱니 비탈과 같은 기울기(뒤로 갈수록 높음)"""
    pmm = 2 * math.pi * RM / N
    slope = HT / pmm
    shank = CM.prism(dropper_plan(), 0, LS)
    head = CM.prism(box(-HEAD[0] / 2, -HEAD[1] / 2, HEAD[0] / 2, HEAD[1] / 2), LS, LS + HEAD[2])
    m = shank + head
    # 끝 비탈: 앞(u = +2) 아래가 z 0, 뒤(u = −2)로 갈수록 높아지게 깎는다(옆에서 본 삼각형을 v 방향으로 밀어 뺌)
    tri = Polygon([(SQ / 2 + 0.01, -0.01), (-SQ / 2 - 0.5, -0.01), (-SQ / 2 - 0.5, slope * (SQ + 0.5))])
    cut = CM.cross_section(tri).extrude(SQ + 2).translate((0, 0, -SQ / 2 - 1))
    cut = cut.rotate((90, 0, 0))                  # (u, z, v) → (u, −v, z)?  → u·높이 평면을 세움
    return m - cut


@lru_cache(None)
def guide_plan():
    g = unary_union([box(SLOT_X0 - 5.0, -6.0, SLOT_X1 + 5.0, 6.0)] + [Point(*p).buffer(5.2, 48) for p in GB_PINS] +
                    [box(GB_PINS[0][0] - 5.2, 0, GB_PINS[0][0] + 5.2, GB_PINS[1][1])])
    return g.difference(unary_union([P.round_hole(*p) for p in GB_PINS]))


def slot_plan():
    return unary_union([box(SLOT_X0 + SLOT_W / 2, -SLOT_W / 2, SLOT_X1 - SLOT_W / 2, SLOT_W / 2),
                        Point(SLOT_X0 + SLOT_W / 2, 0).buffer(SLOT_W / 2, 32), Point(SLOT_X1 - SLOT_W / 2, 0).buffer(SLOT_W / 2, 32)])


@lru_cache(None)
def guide_use():
    return CM.prism(guide_plan(), Z_GB0, Z_GB1) - CM.prism(slot_plan(), Z_SLOT, Z_GB1 + 1)


PARTS = [
    dict(file="079-wheel.stl", label="면 톱니 바퀴 A(윗면 톱니 36)", count=1, make=wheel, probe=None),
    dict(file="079-arm-upper.stl", label="위 팔 C", count=1, make=arm_upper, probe=[(0, 0), (ARM, 0), (RM, 0)]),
    dict(file="079-arm-lower.stl", label="아래 팔 C(멈춤쇠 받침이 아래로)", count=1,
         make=lambda: arm_lower_use().rotate((180, 0, 0)).translate((0, 0, T)), probe=[(0, 0), (ARM, 0), (RM, 0)]),
    dict(file="079-pawl.stl", label="떨어지는 멈춤쇠 — 2개 뽑기", count=2,
         make=lambda: dropper_use().rotate((180, 0, 0)).translate((0, 0, LS + HEAD[2])), probe=[]),
    dict(file="079-guide.stl", label="막대 B 안내 받침(긴 홈)", count=1,
         make=lambda: guide_use().translate((-GB_PINS[0][0], -GB_PINS[0][1], -Z_GB0)), probe=[(0, 0), (0, 2 * STUD)]),
]

GUIDE = dict(
    principle="막대 B 를 밀면 이음 막대가 두 팔을 오므리고, 당기면 벌려요. 위 팔은 밀 때, 아래 팔은 당길 때 시계 방향으로 돌아요. "
              "팔에 달린 멈춤쇠는 제 무게로 바퀴 윗면 톱니에 얹혀 있다가, 시계 방향으로 갈 때는 톱니의 곧은 면에 걸려 바퀴를 밀고, "
              "반대로 갈 때는 비탈을 타고 올라가 딸깍 떨어져 넘어가요. 두 멈춤쇠가 번갈아 밀어서 막대를 밀어도 당겨도 바퀴는 한 방향으로만 돌아요.",
    lego=[("frame11x15", 1, "받침(눕힘)"), ("axle5", 1, "바퀴 축"), ("half_bush", 2), ("pin_free", 2, "팔 끝"),
          ("beam11", 2, "이음 막대"), ("axle6", 2, "B 축과 막대 축"), ("beam5", 1, "막대 B(손잡이)"), ("pin", 2, "안내 받침")],
    steps=[
        "11×15 틀(하늘색)을 눕혀 놓아요. 긴 변 구멍을 왼쪽부터 1~15번, 오른쪽 짧은 변 구멍을 앞에서부터 1~11번이라고 해요. 홀수 번만 위아래로 뚫려 있어요.",
        "안내 받침을 오른쪽 짧은 변 3·5번에 아래에서 검정 핀 2개로 붙여요. 받침의 긴 홈이 긴 변을 따라 놓여요.",
        "5칸 축(연회색)을 긴 변 1번(모서리)에 위에서 꽂고 반 부시 → 바퀴(톱니가 위) → 위 팔 → 아래 팔(받침이 아래) → 반 부시 순으로 끼워요. 두 팔은 축에서 헛돌아요.",
        "11칸 빔(자홍) 두 개의 1번 구멍을 위 팔·아래 팔 끝에 회색 핀으로 달아요(위 팔은 빔이 팔 위에, 아래 팔도 빔이 팔 위에). 두 빔의 10번 구멍을 겹치고 "
        "6칸 축(빨강)을 꿰어 안내 홈에 세워요. 5칸 빔(자홍)의 1번 구멍을 이 축에, 3번 구멍을 홈에 세운 둘째 6칸 축에 끼워요.",
        "멈춤쇠 두 개를 팔의 네모 구멍에 위에서 떨어뜨려 넣어요(모따기 모서리가 맞아야 들어가요 — 곧은 앞면이 시계 쪽). 5칸 빔을 밀고 당겨 봐요.",
    ],
    ask=["막대를 한 번 밀 때 바퀴는 톱니 몇 칸 돌까요? 한 번 밀고 당기면요? 바퀴가 한 바퀴 돌려면 몇 번 오가야 할까요?",
         "멈춤쇠 하나를 빼면 바퀴는 어떻게 돌까요? 둘 다 빼면요?"],
    note="바퀴는 톱니가 위로 오게, 팔은 넓은 면을 바닥에(아래 팔은 받침이 위로 오게 뒤집어), 멈춤쇠는 머리를 바닥에 세워서, 안내 받침은 바닥면을 아래로 뽑아요. 모두 지지대가 필요 없어요.",
    common=[],
    simplify=["책은 바퀴를 세워 두고 판 모양 폴이 앞뒤로 까딱이지만, 레고 틀을 눕혀 축을 세우고 멈춤쇠가 팔의 네모 구멍에서 위아래로 미끄러지며 제 무게로 톱니에 얹히게 했어요. "
              "곧은 면을 밀고 비탈은 타고 넘는 멈춤쇠의 구실은 같아요.",
              "팔 56 mm : 이음 막대 72 mm(11칸 빔 1~10번)로 비를 책(0.94 : 1.2)에 가깝게 맞췄고, 팔 벌림 34.25° ~ 55.75° 는 책과 같게 홈 끝이 막아 줘요.",
              "책에 없는 막대 안내 받침(긴 홈)을 더했어요. B 축과 둘째 축이 홈에 서 있어 막대가 곧게만 오가요."],
)


# ═════════════ 계산 ═════════════
def _z_seat(s):
    """멈춤쇠 앞 모서리가 바퀴 기준 시계 각 s+w/2 에 있을 때 앞 아래 모서리 높이(톱니 바닥에서)"""
    w = math.degrees(TIPW / RM)
    sf = s + w / 2
    best = -9.0
    for sp in np.linspace(s - w / 2, sf - 1e-6, 41):
        best = max(best, tooth_h(sp) - (HT / PT) * (sf - sp))
    return best


@lru_cache(None)
def simulate(cycles=3, n=720):
    """B 를 사인으로 오가게(왼쪽 끝 = 팔이 가장 벌어짐에서 시작). 바퀴 시계 각 W, 멈춤쇠 높이, 미는 쪽"""
    w = math.degrees(TIPW / RM)
    W = 3.7                                  # 처음 바퀴 자리(아무 값이나 — 한 주기 뒤 같은 모양이 됨)
    log = []
    prev = None
    for i in range(cycles * n + 1):
        th = 2 * math.pi * i / n
        xb = (XB_MIN + XB_MAX) / 2 - (XB_MAX - XB_MIN) / 2 * math.cos(th)
        g = g_of(xb)
        cs = {"U": -g, "L": g}                # 멈춤쇠 시계 각(세상)
        push = None
        if prev is not None:
            for k in ("U", "L"):
                s0, s1 = prev[k] - W, cs[k] - W
                if s1 > s0 and _z_seat(s0) < HT * 0.5:
                    f0 = s0 + w / 2
                    nxt = (math.floor(f0 / PT - 1e-6) + 1) * PT     # 앞 모서리 앞의 곧은 면
                    if s1 + w / 2 > nxt:
                        W = cs[k] + w / 2 - nxt
                        push = k
        zs = {k: _z_seat(cs[k] - W) for k in ("U", "L")}
        log.append((th, xb, g, W, push, zs["U"], zs["L"]))
        prev = cs
    return tuple(log)


def backlash(entry):
    """그 자리에서 바퀴를 거꾸로(반시계) 돌려 앉아 있는 멈춤쇠의 곧은 면에 닿기까지의 각"""
    th, xb, g, W, push, zu, zl = entry
    w = math.degrees(TIPW / RM)
    out = 9e9
    for c, z in ((-g, zu), (g, zl)):
        if z < HT * 0.5:
            f0 = c - W + w / 2
            nxt = (math.floor(f0 / PT - 1e-6) + 1) * PT
            out = min(out, nxt - f0)
    return out


def _arm_pose(g, sign):
    return rot(arm_plan(), sign * g)


def _link_poly(g, sign):
    e = (ARM * math.cos(math.radians(g)), sign * ARM * math.sin(math.radians(g)))
    xb = xb_of(g)
    d = np.array([xb - e[0], -e[1]]) / LINK
    end2 = (xb + d[0] * STUD, d[1] * STUD)
    return LineString([e, end2]).buffer(3.6, 32)


def check():
    log = simulate()
    n = 720
    last = log[-n - 1:]
    W0, W1 = last[0][3], last[-1][3]
    half = n // 2
    adv_push = last[half][3] - last[0][3]        # 왼쪽 끝 → 오른쪽 끝(민다)
    adv_pull = last[-1][3] - last[half][3]       # 오른쪽 끝 → 왼쪽 끝(당긴다)
    moving = [e for e in last if e[4]]
    frac = len(moving) / len(last)
    pushers = {e[4] for e in last if e[4]}
    clicks = 0
    for (a, b) in zip(last[:-1], last[1:]):
        for idx in (5, 6):
            if b[idx] < a[idx] - HT * 0.5:
                clicks += 1
    bl = max(backlash(e) for e in last)
    none_seated = sum(1 for e in last if e[5] >= HT * 0.5 and e[6] >= HT * 0.5)
    back = min(b[3] - a[3] for a, b in zip(last[:-1], last[1:]))
    lift = max(max(e[5], e[6]) for e in last)
    # 2D 겹침(층마다): 위 팔 층 = 위 팔 + 아래 팔 받침 + 안내 받침, 이음 막대 U 층 = 아래 팔 + 이음 막대 U
    gaps1, gaps2, gaps3 = [], [], []
    for g in np.linspace(G_MIN, G_MAX, 9):
        au = _arm_pose(g, 1)
        al = _arm_pose(g, -1)
        boss_l = rot(_boss_plan(), -g)
        lu, ll = _link_poly(g, 1), _link_poly(g, -1)
        gaps1.append(min(au.distance(boss_l), au.distance(guide_plan())))
        gaps2.append(min(al.distance(lu), lu.distance(rot(Polygon(_sq_hole(0.0).exterior), g).buffer(0.0))))
        head_l = rot(box(RM - HEAD[0] / 2, -HEAD[1] / 2, RM + HEAD[0] / 2, HEAD[1] / 2), -g)
        gaps3.append(ll.distance(head_l))
    g1, g2, g3 = min(gaps1), min(gaps2), min(gaps3)
    head_gap = (Z_FLOOR + LS) - (Z_ARML + T)
    wall_arm = min_wall(arm_plan())
    wall_gb = min_wall(guide_plan().difference(slot_plan()))
    pmm = 2 * math.pi * RM / N
    slope = math.degrees(math.atan(HT / pmm))
    wall_sq = (ARM_W - SQ - 2 * SQ_CL) / 2
    bad_ov, worst_ov, nov = overlaps()
    st = static_solids(0)
    pv = max(SO.overlap(dict(st)["위 멈춤쇠"], dict(st)["위 팔"])[0], SO.overlap(dict(st)["아래 멈춤쇠"], dict(st)["아래 팔"])[0])
    return [
        holes_row(),
        ("레고·출력 부품끼리 겹치지 않음(네 자세)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.2f} mm³(틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("멈춤쇠 대 ↔ 팔 네모 구멍", pv < 0.5, f"겹친 부피 {pv:.2f} mm³(틈 {SQ_CL})"),
        ("한 번 밀 때 / 당길 때 바퀴가 도는 각(셋째 왕복)", abs(adv_push - 2 * PT) < 0.05 and abs(adv_pull - 2 * PT) < 0.05,
         f"{adv_push:.2f}° / {adv_pull:.2f}° = 톱니 {adv_push / PT:.1f}칸 + {adv_pull / PT:.1f}칸, 한 왕복 {W1 - W0:.1f}° (설계표 40°)"),
        ("밀 때는 위 팔, 당길 때는 아래 팔의 멈춤쇠가 밂", pushers == {"U", "L"}, f"미는 쪽: {', '.join(sorted(pushers))}, 바퀴가 도는 시간 {frac * 100:.0f}%(나머지는 바꿔 무는 헛걸음)"),
        ("바퀴가 거꾸로 돌지 않음(한 방향)", back >= -1e-9, f"가장 작은 변화 {back:+.3f}°"),
        ("되돌아갈 때 쉬는 멈춤쇠는 비탈을 타고 넘어감(딸깍)", clicks == 2 * int((G_MAX - G_MIN + 2 * PT) // PT),
         f"쉬는 쪽은 바퀴와 거꾸로 가서 한 번에 {G_MAX - G_MIN + 2 * PT:.1f}°(톱니 {(G_MAX - G_MIN + 2 * PT) / PT:.2f}칸)를 거슬러 넘어요 — 한 왕복에 딸깍 {clicks}번, "
         f"멈춤쇠가 올라가는 높이 {lift:.2f} mm(톱니 {HT})"),
        ("멈춤쇠 구실: 늘 하나 이상 톱니에 앉아 바퀴가 거꾸로 못 감", none_seated == 0 and bl < PT / 2,
         f"둘 다 들린 때 {none_seated}번, 거꾸로 돌 수 있는 각 최대 {bl:.2f}°(헛걸음 때)"),
        ("막대 B 행정(홈 끝이 팔 벌림 34.25°·55.75° 에서 막음)", XB_MAX - XB_MIN > 20, f"B 가 바퀴 축에서 {XB_MIN:.1f} ~ {XB_MAX:.1f} mm, 행정 {XB_MAX - XB_MIN:.1f} mm"),
        ("겹침(층마다 평면): 위 팔 ~ 아래 팔 받침·안내 받침", g1 >= 0.8, f"{g1:.1f} mm"),
        ("겹침: 아래 팔 ~ 위 이음 막대, 위 이음 막대 ~ 위 멈춤쇠 대", g2 >= 0.5, f"{g2:.1f} mm"),
        ("겹침: 아래 이음 막대 ~ 아래 멈춤쇠 머리", g3 >= 0.5, f"{g3:.1f} mm"),
        ("멈춤쇠 머리가 팔 윗면에 앉지 않음(톱니 바닥에 닿을 때)", head_gap >= 0.5, f"아래 팔 윗면 위 {head_gap:.1f} mm, 위 팔은 그보다 7.8 mm 더 떠요"),
        ("살 두께: 팔(구멍 사이·네모 구멍 둘레) / 안내 받침", min(wall_arm, wall_gb, wall_sq) >= 2.0, f"{wall_arm:.2f}·{wall_sq:.2f} / {wall_gb:.2f} mm"),
        ("지지대 없이 뽑힘: 톱니 비탈 / 멈춤쇠 끝 비탈(머리를 바닥에)", slope < 45, f"{slope:.1f}° (곧은 면은 세운 벽)"),
    ]


# ═════════════ 조립 자리의 입체(단계 그림·겹침 검사) — 단계 좌표: 틀 윗면 z 0(이 파일 높이 − FT) ═════════════
def _rz(m, deg):
    return m.rotate((0, 0, deg))


def dn(m):
    return m.translate((0, 0, -FT))


def pose(k=0):
    """그림·검사 자세: 셋째 왕복의 k 번째(0 = 막대를 당긴 끝). (팔 벌림 g, 바퀴 시계 각 W, 위·아래 멈춤쇠 끝 높이)"""
    e = simulate()[-721 + k]
    return e[2], e[3], max(e[5], 0.0), max(e[6], 0.0)


def wheel_at(W):
    return dn(_rz(wheel(), -W).translate((0, 0, Z_WHEEL)))


def arm_upper_at(g):
    return dn(_rz(arm_upper(), g).translate((0, 0, Z_ARMU)))


def arm_lower_at(g):
    return dn(_rz(arm_lower_use(), -g).translate((0, 0, Z_ARML)))


def pawl_at(a, zs):
    """팔 각 a(수학 각)의 네모 구멍에 선 멈춤쇠, 끝이 톱니 바닥 위 zs. 제 좌표 (u 시계 둘레, v 반지름, z) → (t, r, z)"""
    c, sn = math.cos(math.radians(a)), math.sin(math.radians(a))
    R = [[sn, c, 0], [-c, sn, 0], [0, 0, 1]]
    return dn(dropper_use().transform(CM.mat(R, (RM * c, RM * sn, Z_FLOOR + zs))))


def guide_at():
    return dn(guide_use())


def arm_end(g, sign):
    return (ARM * math.cos(math.radians(g)), sign * ARM * math.sin(math.radians(g)))


def inserts():
    return [("바퀴 축(5칸 축)", ("아랫변", 1), "z"), ("안내 받침 핀 앞", ("오른변", 3), "z"), ("안내 받침 핀 뒤", ("오른변", 5), "z")]


def holes_row():
    return FRAME.check_row(inserts())


def _link_solid(g, sign, z0):
    """11칸 빔(이음 막대): 1번 구멍 = 팔 끝, 10번 = B 축 — 판으로 어림(구멍 뚫음)"""
    e = np.array(arm_end(g, sign))
    b = np.array((xb_of(g), 0.0))
    d = (b - e) / LINK
    a0, a1 = e, e + d * 10 * STUD
    m = SO.cylinder((*a0, z0), (*a0, z0 + FT), 3.6)
    th = math.degrees(math.atan2(d[1], d[0]))
    m = m + SO.box((0, -3.6, z0), (10 * STUD, 3.6, z0 + FT)).rotate((0, 0, th)).translate((*a0, 0)) + SO.cylinder((*a1, z0), (*a1, z0 + FT), 3.6)
    for k in range(11):
        q = e + d * STUD * k
        m = m - SO.cylinder((*q, z0 - 1), (*q, z0 + FT + 1), 2.45, 24)
    return m


def static_solids(k=0):
    g, W, zu, zl = pose(k)
    xb = xb_of(g)
    zf = -FT
    out = [("틀", SO.frame(FRAME)), ("안내 받침", guide_at()),
           ("바퀴 축", SO.axle((0, 0, -FT), (0, 0, 5 * STUD - FT))),
           ("반 부시 아래", SO.tube((0, 0, 0), (0, 0, 4), 3.6)), ("반 부시 위", SO.tube((0, 0, Z_ARML + T - FT), (0, 0, Z_ARML + T + 4 - FT), 3.6)),
           ("바퀴", wheel_at(W)), ("위 팔", arm_upper_at(g)), ("아래 팔", arm_lower_at(g)),
           ("위 멈춤쇠", pawl_at(g, zu)), ("아래 멈춤쇠", pawl_at(-g, zl)),
           ("위 이음 막대", _link_solid(g, 1, Z_LINK_U + zf)), ("아래 이음 막대", _link_solid(g, -1, Z_LINK_L + zf)),
           ("B 축", SO.axle((xb, 0, Z_SLOT + zf), (xb, 0, Z_SLOT + zf + 6 * STUD))),
           ("둘째 축", SO.axle((xb + 2 * STUD, 0, Z_SLOT + zf), (xb + 2 * STUD, 0, Z_SLOT + zf + 6 * STUD))),
           ("5칸 빔", SO.box((xb - 3.6, -3.6, Z_B5 + zf), (xb + 4 * STUD + 3.6, 3.6, Z_B5 + FT + zf))
            - SO.cylinder((xb, 0, -50), (xb, 0, 100), 2.45, 24) - SO.cylinder((xb + 2 * STUD, 0, -50), (xb + 2 * STUD, 0, 100), 2.45, 24))]
    for sg, nm in ((1, "위"), (-1, "아래")):
        x, y = arm_end(g, sg)
        z0 = (Z_ARMU if sg > 0 else Z_ARML) + zf
        out.append((f"{nm} 팔 끝 핀", SO.axle((x, y, z0), (x, y, z0 + 2 * T))))
    for x, y in GB_PINS:
        out.append((f"받침 핀 y{y:.0f}", SO.axle((x, y, -FT), (x, y, FT))))
    return out


ALLOWED = {("바퀴 축", "바퀴"), ("위 멈춤쇠", "바퀴"), ("아래 멈춤쇠", "바퀴"), ("위 멈춤쇠", "위 팔"), ("아래 멈춤쇠", "아래 팔")}
# 바퀴 축 ↔ 바퀴: 십자 구멍(원기둥 어림 축과 겹쳐 보임). 멈춤쇠 ↔ 바퀴: 톱니 위에 얹힘(따로 시늉으로 검사).
# 멈춤쇠 ↔ 팔: 네모 대가 네모 구멍(틈 0.2)을 지남 — 모따기 모서리 근처가 어림으로 닿아 보일 수 있어 따로 뺌(아래 두 줄에서 부피로 확인).


def overlaps(ks=(0, 180, 360, 540)):
    bad, worst, n = [], 0.0, 0
    for k in ks:
        st = static_solids(k)
        for i in range(len(st)):
            for j in range(i + 1, len(st)):
                a, ma = st[i]
                b, mb = st[j]
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v, hit = SO.overlap(ma, mb)
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b}(자세 {k}) {v:.1f}")
    return bad, worst, n


# ═════════════ 그림 ═════════════
def _plan_scene(f, g, W, title, show_tags=False):
    fr, bot, left, right, top = frame(15, 11, 0, 0)
    f.lego(fr.intersection(box(-4, -4, 120, 44)), "frame11x15", 0.5, 0.9, dash="4 2")
    f.printed(guide_plan().difference(slot_plan()), 0.7, "hp2")
    wplan = Point(0, 0).buffer(RD, 128).difference(Point(0, 0).buffer(RIN, 128))
    f.printed(wplan, 0.55)
    for k in range(N):
        a = -(k * PT + W)
        f.line(RIN * math.cos(math.radians(a)), RIN * math.sin(math.radians(a)), ROUT * math.cos(math.radians(a)), ROUT * math.sin(math.radians(a)), "lead")
    am = -W
    f.path(Point((RIN - 6) * math.cos(math.radians(am)), (RIN - 6) * math.sin(math.radians(am))).buffer(1.6, 16), C["red"], C["red"], 0.5)
    f.printed(_arm_pose(g, 1), 0.95)
    f.printed(_arm_pose(g, -1), 0.95, "hp2")
    for sg in (1, -1):
        f.lego(_link_poly(g, sg), "beam11", 0.85)
    xb = xb_of(g)
    f.lego(LineString([(xb, 0), (xb + 4 * STUD, 0)]).buffer(3.6, 32), "beam5", 0.9)
    for sg in (1, -1):
        e = (ARM * math.cos(math.radians(g)), sg * ARM * math.sin(math.radians(g)))
        f.pin(*e, "pin_free")
        c = (RM * math.cos(math.radians(g)), sg * RM * math.sin(math.radians(g)))
        f.printed(rot(box(RM - HEAD[0] / 2, -HEAD[1] / 2, RM + HEAD[0] / 2, HEAD[1] / 2), sg * g), 1.0, "hp", 1.4)
    f.axle(0, 0, 0, key="axle5")
    f.axle(xb, 0, 0, key="axle6")
    f.axle(xb + 2 * STUD, 0, 0, key="axle6")
    for p in GB_PINS:
        f.pin(*p)
    f.arc_arrow(0, 0, RD + 5, 70, 20)
    if show_tags:
        hole_numbers(f, bot, dy=-7.0, every=14)
        hole_numbers(f, right[:6], dx=6.5, dy=-1.5)
    X, _ = f.xy(50, 0)
    f.text(X, f.oy + 58 * f.s, title, "s", px=True)


def draw():
    out = []
    f = Fig(920, 620)
    f.text(20, 32, "079 왕복 막대로 돌리는 래칫 — 출력 5종 6개(바퀴, 위·아래 팔, 멈춤쇠 2, 안내 받침)", "h", "start", px=True)
    f.at(150, 230, 2.4)
    wp = Point(0, 0).buffer(RD, 128).difference(unary_union([P.cross_hole()] + [Point(24 * math.cos(math.radians(30 + 60 * k)), 24 * math.sin(math.radians(30 + 60 * k))).buffer(7.0, 48) for k in range(6)]))
    f.printed(wp)
    for k in range(N):
        a = -k * PT
        f.line(RIN * math.cos(math.radians(a)), RIN * math.sin(math.radians(a)), ROUT * math.cos(math.radians(a)), ROUT * math.sin(math.radians(a)), "lead")
    f.path(Point(0, 0).buffer(RIN, 128), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.label(ROUT * 0.7, ROUT * 0.72, 40, 58, "윗면 톱니 36(선 = 곧은 면)", "start", cls="s")
    f.text(0, -RD - 10, f"바퀴 A(위에서) 지름 {2 * RD:.0f}", "t")
    # 톱니 펼친 옆모습 + 멈춤쇠
    f.at(330, 380, 5.0)
    pmm = 2 * math.pi * RM / N
    xs = []
    for k in range(4):
        xs += [(k * pmm, HT), ((k + 1) * pmm - 0.01, 0.0)]
    prof = Polygon([(0, -TF)] + [(0, 0)] + xs + [(4 * pmm, HT), (4 * pmm, -TF)])
    f.printed(prof.buffer(0))
    sl = HT / pmm
    tip = Polygon([(2 * pmm - SQ, sl * SQ), (2 * pmm, 0), (2 * pmm, 14), (2 * pmm - SQ, 14)])
    f.printed(tip, 1.0, "hp2")
    f.line(2 * pmm - SQ - 6, 9, 2 * pmm - SQ - 1, 9, "arr", False, True)
    f.text(2 * pmm - SQ / 2, 16, "멈춤쇠 끝", "s")
    f.text(pmm * 2, -TF - 5, "톱니를 펼친 옆모습: 시계 방향(오른쪽)으로 갈 때 곧은 면을 밀고, 반대로는 비탈을 타고 넘어요", "s")
    f.dimension(3 * pmm, HT + 3, 4 * pmm, HT + 3, f"한 칸 {pmm:.1f}", (0, -6))
    # 팔 둘
    f.at(520, 120, 3.0)
    f.printed(arm_plan())
    f.text(ARM / 2, -12, "위 팔 C", "s")
    f.at(520, 205, 3.0)
    f.printed(arm_plan().union(_boss_plan()), 1.0, "hp2")
    f.path(Point(RM, 0).buffer(6.0, 48), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.text(ARM / 2, -12, "아래 팔 C(멈춤쇠 받침 7.6 mm 가 아래로)", "s")
    f.label(RM + 1.0, -1.0, RM - 8, -24, "네모 구멍(한 모서리 모따기)", "middle", cls="s")
    # 멈춤쇠
    f.at(790, 380, 4.0)
    side = Polygon([(-SQ / 2, sl * SQ), (SQ / 2, 0), (SQ / 2, LS), (HEAD[0] / 2, LS), (HEAD[0] / 2, LS + HEAD[2]), (-HEAD[0] / 2, LS + HEAD[2]), (-HEAD[0] / 2, LS), (-SQ / 2, LS)])
    f.printed(side)
    f.dimension(-HEAD[0] / 2 - 3, 0, -HEAD[0] / 2 - 3, LS, f"{LS:.0f}", (-14, 4))
    f.label(SQ / 2, 1.0, 7, -6, "곧은 앞면(시계 쪽)", "start", cls="s")
    f.text(0, LS + HEAD[2] + 6, "멈춤쇠(옆) — 2개", "s")
    # 안내 받침
    f.at(560, 520, 2.6)
    gp = mv(guide_plan(), -SLOT_X0, 0)
    f.printed(gp.difference(mv(slot_plan(), -SLOT_X0, 0)), 1.0, "hp2")
    for p in GB_PINS:
        round_mark(f, p[0] - SLOT_X0, p[1])
    f.text((SLOT_X1 - SLOT_X0) / 2, -12, f"안내 받침(위에서): 홈 길이 {SLOT_X1 - SLOT_X0:.1f}, 폭 {SLOT_W}", "s")
    notes(f, 470, [
        f"톱니 높이 {HT}, 고리 반지름 {RIN:.0f}~{ROUT:.0f}, 멈춤쇠 자리 {RM}. 팔 끝 구멍 {ARM:.0f}(7칸).",
        "멈춤쇠 대는 4 mm 네모(한 모서리 모따기)라 곧은 앞면이 시계 쪽을 볼 때만 팔 구멍에 들어가요.",
        "안내 받침의 홈 두 끝이 막대 B 가 갈 수 있는 끝을 정해요(팔 벌림 34.25°·55.75°).",
    ], x=20)
    out.append(f.save("079-parts.svg", "079 왕복 막대로 돌리는 래칫 부품 그림"))

    log = simulate()
    last = log[-721:]
    f = Fig(900, 1000)
    f.text(20, 32, "079 조립 — 11×15 틀(눕힘) 왼쪽 아래 모서리 = 바퀴 축, 오른쪽 짧은 변 3·5번 = 안내 받침", "h", "start", px=True)
    e0 = last[0]
    e1 = last[360]
    f.at(170, 250, 2.6)
    _plan_scene(f, e0[2], e0[3], f"막대를 당긴 끝: 팔 {e0[2]:.1f}° 벌어짐", show_tags=True)
    f.at(170, 600, 2.6)
    _plan_scene(f, e1[2], e1[3], f"막대를 민 끝: 팔 {e1[2]:.1f}° — 위 팔이 바퀴를 톱니 2칸(20°) 밀었어요")
    f.line(xb_of(G_MAX) + 34, 16, xb_of(G_MIN) + 34, 16, "arr", False, True)
    f.text(xb_of(G_MIN) + 40, 14, "밀기", "s", "start")
    f.at(170, 250, 2.6)
    f.label(RM * math.cos(math.radians(G_MAX)), RM * math.sin(math.radians(G_MAX)), 40, 60, "멈춤쇠(위 팔)", "start", cls="s")
    f.label(xb_of(G_MAX) + 4 * STUD, 0, xb_of(G_MAX) + 4 * STUD + 12, 30, "막대 B(5칸 빔)", "start", cls="s")
    y = notes(f, 790, [
        "쌓는 차례(아래부터): 틀 → 반 부시 → 바퀴(톱니 위) → 위 팔 → 아래 팔 → 반 부시. 이음 막대는 위 팔 위·아래 팔 위에 회색 핀으로.",
        "B 축(6칸)은 두 이음 막대의 10번 구멍과 막대 B 의 1번 구멍을 꿰어 홈 바닥에 서요. 막대 B 의 3번 구멍에도 6칸 축을 꽂아 홈에 세워요.",
        "막대를 밀면 위 팔, 당기면 아래 팔의 멈춤쇠가 밀어요 — 바퀴는 어느 쪽에서나 시계 방향으로 2칸씩, 한 왕복에 4칸(40°).",
    ])
    f.table(20, y + 8, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "바퀴 A", "1개", wp), ("print", "위 팔", "1개", arm_plan()), ("print", "아래 팔", "1개", arm_plan().union(_boss_plan())),
             ("print", "멈춤쇠", "2개", box(0, 0, 8, 8)), ("print", "안내 받침", "1개", guide_plan())])
    out.append(f.save("079-assembly.svg", "079 왕복 막대로 돌리는 래칫 조립 그림"))
    return out


import lego_colors as LC  # noqa: E402
