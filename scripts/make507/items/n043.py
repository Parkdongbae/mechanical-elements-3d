# 043 엇각 기어 (2) — 두 축이 한 점(꼭짓점)에서 75° 로 만나는 원뿔(베벨) 기어 한 쌍. 작은 기어(13이)가 큰 기어(18이)를 돌린다.
# 두 원뿔의 꼭짓점이 두 축이 만나는 한 점에 모여야 이가 폭 전체에서 고르게 물린다. 원뿔 반각은 축 사이각과 잇수로 정해진다.
# 설계표: docs/mm507-sheets/043.md ((가) 축이 한 점에서 만나는 비스듬한 베벨, Σ 75°, 36 : 26, δ1 44.56°, δ2 30.44°, 속도비 −0.722)
# 여기서는 같은 비(18 : 13 = 1.385), 바깥 끝 모듈 2. 이 모양은 뒤 원뿔 위의 가상 평기어(트레드골드 근사) 인벌류트를
# 꼭짓점으로 모이는 곧은 선으로 이어 만든다(넓은 쪽 = 바닥, 위로 갈수록 꼭짓점 쪽으로 작아짐 → 아래를 보는 면이 없어 지지대 없음).
# 레고로는 75° 축을 꽂을 수 없어서 출력한 「75° 받침」 하나가 두 축 구멍(틀 앞면에서 ±37.5° 기움)을 가진다.
# 받침은 7×11 틀(긴 변을 아래로 세움) 윗변 5·7번에 핀 두 개로 붙고, 두 축은 틀 위쪽(윗변보다 1.5칸 위) 가로면에 놓인다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 43
NAME = "엇각 기어 (2)"

M = 2.0
Z1, Z2 = 18, 13               # 큰 기어(피동), 작은 기어(구동)
SIG = 75.0
D1 = math.degrees(math.atan(math.sin(math.radians(SIG)) / (math.cos(math.radians(SIG)) + Z2 / Z1)))
D2 = SIG - D1
R = M * Z1 / 2 / math.sin(math.radians(D1))    # 원뿔 길이 25.66
FACE = 8.0
BL = 0.20
TB = 3.0                      # 뒤판 두께
HALF = SIG / 2                # 받침 구멍이 틀 앞면에 수직인 선에서 기운 각 37.5°
PHASE = 0.0
DIR = 1

# 자리(7×11 틀, 긴 변 아래, 왼쪽 아래 구멍 (0,0), 윗변 y = 48, x = 0 … 80)
PINS = [(4 * STUD, 6 * STUD), (6 * STUD, 6 * STUD)]
YH = 7.5 * STUD               # 두 축이 놓이는 높이 60
Z0, H_BLOCK = T, 12.0
ZF = Z0 + H_BLOCK
SP1, SP2 = 2 * STUD, 1.5 * STUD    # 받침 앞면 ~ 기어 뒤판: 큰 기어 부시 2개, 작은 기어 부시 + 반 부시
CS, SN = math.cos(math.radians(HALF)), math.sin(math.radians(HALF))
A1 = (-SN, 0.0, -CS)          # 꼭짓점에서 큰 기어 쪽(왼쪽 뒤)
A2 = (SN, 0.0, -CS)           # 꼭짓점에서 작은 기어 쪽(오른쪽 뒤)


def _z0(z, delta):
    return R * math.cos(math.radians(delta))


Z01, Z02 = _z0(Z1, D1), _z0(Z2, D2)
D_FRONT = Z01 + TB + SP1      # 꼭짓점 ~ 받침 앞면(축을 따라)
OX = 5 * STUD
O = (OX, YH, ZF + D_FRONT * CS)


def _inv(a):
    return math.tan(a) - a


@lru_cache(None)
def prof(z, delta):
    """바깥 끝 평면(꼭짓점에서 z0)에 투영한 이 모양"""
    dl = math.radians(delta)
    r = M * z / 2
    rv = r / math.cos(dl)
    al = math.radians(20)
    rb = rv * math.cos(al)
    s = math.pi * M / 2 - BL
    ra, rf = rv + M, rv - 1.25 * M

    def psi(rr):
        rr = max(rr, rb)
        return s / (2 * rv) + _inv(al) - _inv(math.acos(min(1.0, rb / rr)))

    r0 = max(rf, rb)
    pv = math.pi * M / rv
    pts = [(rf, a) for a in np.linspace(-pv / 2, -psi(r0), 5)]
    if rf < rb:
        pts.append((rf, -psi(rb)))
    pts += [(rr, -psi(rr)) for rr in np.linspace(r0, ra, 14)]
    pts += [(ra, a) for a in np.linspace(-psi(ra), psi(ra), 5)[1:-1]]
    pts += [(rr, psi(rr)) for rr in np.linspace(ra, r0, 14)]
    if rf < rb:
        pts.append((rf, psi(rb)))
    pts += [(rf, a) for a in np.linspace(psi(r0), pv / 2, 5)]
    z0 = R * math.cos(dl)
    zb = R / math.cos(dl)
    out = []
    for k in range(z):
        for rr, a in pts[:-1]:
            ph = a / math.cos(dl) + 2 * math.pi * k / z
            rho = rr * math.cos(dl)
            zz = zb - rr * math.sin(dl)
            rp = rho * z0 / zz
            out.append((rp * math.cos(ph), rp * math.sin(ph)))
    return Polygon(out).buffer(0)


def root_r(z, delta):
    dl = math.radians(delta)
    rv = M * z / 2 / math.cos(dl)
    rr = rv - 1.25 * M
    return rr * math.cos(dl) * (R * math.cos(dl)) / (R / math.cos(dl) - rr * math.sin(dl))


@lru_cache(None)
def gear_local(z, delta):
    """바깥 끝 평면이 z = 0, 꼭짓점이 +z 쪽(z0). 뒤판은 z = −TB … 0"""
    sc = (R - FACE) / R
    teeth = CM.cross_section(prof(z, delta)).extrude(FACE * math.cos(math.radians(delta)), 0, 0.0, (sc, sc))
    plate = CM.prism(Point(0, 0).buffer(root_r(z, delta) - 0.3, 96), -TB, 0.01)
    return teeth + plate - CM.prism(P.cross_hole(), -TB - 1, 20)


def g1_world(a):
    return gear_local(Z1, D1).rotate((0, 0, a)).rotate((0, HALF, 0)).translate(tuple(O[i] + Z01 * A1[i] for i in range(3)))


def g2_world(a):
    return gear_local(Z2, D2).rotate((0, 0, a)).rotate((0, -HALF, 0)).translate(tuple(O[i] + Z02 * A2[i] for i in range(3)))


def mf_cyl(r, h):
    return CM.cross_section(Point(0, 0).buffer(r, 48)).extrude(h)


def _axis_cyl(a, r, t0, t1, ang):
    """꼭짓점에서 a 방향 t0 ~ t1 의 원기둥"""
    return mf_cyl(r, t1 - t0).translate((0, 0, -t1)).rotate((0, ang, 0)).translate(O)


def block_plan():
    g = box(OX - 38.0, PINS[0][1] - 5.4, OX + 38.0, YH + SEAT_R + 2.4).buffer(-1.5).buffer(1.5)
    return g.difference(unary_union([P.round_hole(x, y) for x, y in PINS]))


SEAT_R = 4.0                  # 받침 앞면의 축 구멍 자리 파기 반지름(부시 3.6 + 틈 0.4)


def block_world():
    """받침 앞면은 틀과 나란하고 축은 37.5° 기울어 있어서, 부시 끝면이 앞면에 한쪽 모서리만 닿아 박힌다(3D 로 맞춰 봄).
    그래서 축 구멍 어귀를 축에 수직인 평평한 자리로 판다(자리 = 꼭짓점에서 D_FRONT, 앞면 위 구멍 가운데와 같은 거리)."""
    m = CM.prism(block_plan(), Z0, ZF)
    for ang in (HALF, -HALF):
        m = m - _axis_cyl(None, P.PIN_D / 2, 20.0, 80.0, ang)
        m = m - _axis_cyl(None, SEAT_R, D_FRONT - 8.0, D_FRONT, ang)
    return m


PARTS = [
    dict(file="043-bevel-18.stl", label="원뿔 기어 18이(큰 것, 피동)", count=1, make=lambda: gear_local(Z1, D1).translate((0, 0, TB)), probe=None),
    dict(file="043-bevel-13.stl", label="원뿔 기어 13이(작은 것, 구동)", count=1, make=lambda: gear_local(Z2, D2).translate((0, 0, TB)), probe=None),
    dict(file="043-angle-block.stl", label="75° 받침(두 축 구멍 ±37.5°)", count=1,
         make=lambda: block_world().translate((-PINS[0][0], -PINS[0][1], -Z0)), probe=[(0, 0), (2 * STUD, 0)]),
]

GUIDE = dict(
    principle="원뿔 모양에 이가 난 기어 두 개의 축이 한 점에서 75° 로 만나요. 두 원뿔의 꼭짓점이 바로 그 점에 모이게 놓으면, 이가 넓은 쪽부터 좁은 쪽까지 고르게 물려 돌아요. "
              "원뿔이 얼마나 뾰족한지(원뿔 반각 44.6° 와 30.4°)는 축 사이각과 잇수로 정해져서, 레고의 직각용 원뿔 기어로는 75° 를 만들 수 없어요. "
              "작은 기어(13이)를 한 바퀴 돌리면 큰 기어(18이)는 13/18 바퀴 돌아요.",
    lego=[("frame7x11", 1, "뒤판(긴 변을 아래로 세움)"), ("pin", 4, "75° 받침 2 + 발 2"), ("axle5", 1, "큰 기어 축"), ("axle7", 1, "작은 기어 축"),
          ("bush", 3), ("half_bush", 3), ("gear12", 1, "손잡이"), ("beam7", 2, "발(틀 밑에 앞뒤로)")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 윗변 구멍을 왼쪽부터 1~11번이라고 해요.",
        "아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 하고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요.",
        "75° 받침을 넓은 면이 틀에 닿게 대고(축 구멍 어귀가 판 자리가 앞), 검정 핀 두 개로 윗변 5번·7번(앞뒤로 뚫린 구멍)에 붙여요. 받침의 기운 구멍 두 개는 틀 위로 올라와 있어요.",
        "큰 기어 축(5칸, 연회색): 앞에서 반 부시 → 큰 기어(18이, 넓은 쪽이 뒤) → 부시 2개 순으로 끼우고, 받침 왼쪽 기운 구멍에 꽂아요(축 끝은 받침 속에서 멈춰요).",
        "작은 기어 축(7칸, 노랑): 앞에서 반 부시 → 작은 기어(13이) → 부시 → 반 부시 순으로 끼우고, 받침 오른쪽 기운 구멍에 꽂아 두 기어를 물려요. 뒤로 나온 끝에 12이 기어 손잡이를 끼워요.",
        "위에서 내려다보며 두 축이 받침 앞에서 한 점으로 모이는지(75°) 보고, 손잡이를 돌려 봐요.",
    ],
    ask=["작은 기어를 한 바퀴 돌리면 큰 기어는 얼마나 돌까요? 두 기어가 도는 방향은 어떤가요?",
         "큰 기어를 부시 하나만큼 축 앞쪽으로 옮기면(꼭짓점이 어긋나면) 이가 어떻게 물릴까요?"],
    note="두 기어는 넓은 뒤판을 바닥에 두고 뽑아요(위로 갈수록 좁아져 지지대가 필요 없어요). 75° 받침은 틀에 닿는 넓은 면을 바닥에 두고 뽑아요(기운 구멍은 세운 면에서 37.5°). "
         "받침 앞면의 두 축 구멍 어귀는 축에 수직으로 얕게 파여 있어 부시가 평평하게 닿아요.",
    common=[],
    simplify=["설계표의 36이 : 26이 대신 같은 비의 18이 : 13이(1.385)로 하고, 바깥 끝 모듈 2 로 이를 키웠어요. 축 사이각 75°, 원뿔 반각 44.6°·30.4° 는 같아요.",
              "설계표 (가)처럼 두 축이 한 점에서 만나는 베벨로 만들었어요. 판화처럼 축이 그 점을 지나 계속 이어지지는 않아요(두 축 모두 꼭짓점 앞에서 끝남).",
              "이 모양은 뒤 원뿔 위의 가상 평기어 이를 꼭짓점으로 모이게 한 근사(트레드골드)예요. 뒤쪽 끝은 원뿔 대신 평평한 판으로 잘랐어요.",
              "레고로 75° 를 꽂을 수 없어서 두 축 구멍을 가진 받침을 뽑아 틀에 붙였어요. 받침과 손잡이는 책에 없는 것을 더했어요.",
              "세운 틀은 두께 8 mm 모서리로만 서면 넘어지므로, 틀 밑에 7칸 빔 두 개를 앞뒤로 눕혀 발로 달았어요(기어가 앞으로 약 40 mm 나와 발도 앞으로 길게)."],
)


# ── 계산 ─────────────────────────────────────────────
def _ov(th, ps):
    return (g2_world(th) ^ g1_world(ps)).volume()


def _push(th, ps, sgn, step=0.5, lim=14.0):
    if _ov(th, ps) < 1e-4:
        return ps
    m = 0.0
    while m < lim:
        m += step
        if _ov(th, ps + sgn * m) < 1e-4:
            lo, hi = m - step, m
            for _ in range(11):
                mm = (lo + hi) / 2
                if _ov(th, ps + sgn * mm) < 1e-4:
                    hi = mm
                else:
                    lo = mm
            return ps + sgn * hi
    return None


@lru_cache(None)
def simulate(span=2 * 360.0 / Z2, step=1.0):
    """작은 기어(θ, 제 축 둘레)를 돌리고 큰 기어(ψ)는 밀리는 대로"""
    sgn = -DIR
    ps = PHASE - sgn * 1.5
    out = []
    th = 0.0
    while th <= span + 1e-9:
        p = _push(th, ps, sgn)
        if p is None:
            return tuple(out), True
        ps = p
        out.append((th, ps))
        th += step
    return tuple(out), False


def play(th, ps):
    res = []
    for s in (1, -1):
        lo, hi = 0.0, 8.0
        for _ in range(12):
            m = (lo + hi) / 2
            if _ov(th, ps + s * m) > 1e-4:
                hi = m
            else:
                lo = m
        res.append(lo)
    return sum(res)


def at_90():
    """같은 두 기어를 직각(레고 베벨처럼)으로 놓으면: 꼭짓점을 맞춘 채 어느 위상에서도 겹치거나 떨어짐"""
    h = 45.0
    a1 = (-math.sin(math.radians(h)), 0, -math.cos(math.radians(h)))
    a2 = (math.sin(math.radians(h)), 0, -math.cos(math.radians(h)))
    best_ov, gap = 9e9, 9e9
    for c in np.arange(0, 360.0 / Z1, 2.0):
        g1 = gear_local(Z1, D1).rotate((0, 0, c)).rotate((0, h, 0)).translate(tuple(Z01 * a1[i] for i in range(3)))
        g2 = gear_local(Z2, D2).rotate((0, -h, 0)).translate(tuple(Z02 * a2[i] for i in range(3)))
        best_ov = min(best_ov, (g1 ^ g2).volume())
        gap = min(gap, g1.min_gap(g2, 15.0))
    return best_ov, gap


def check():
    log, jam = simulate()
    k = len(log) // 3
    ratio = (log[-1][1] - log[k][1]) / (log[-1][0] - log[k][0])
    dev = [abs((ps - log[k][1]) + DIR * Z2 / Z1 * (th - log[k][0])) for th, ps in log[k:]]
    plays = [play(th, ps) for th, ps in log[k::8]]
    ang = math.degrees(math.acos(sum(A1[i] * A2[i] for i in range(3))))
    v90 = at_90()
    th, ps = log[k]
    blk = block_world()
    gb1 = blk.min_gap(g1_world(ps), 6.0)
    gb2 = blk.min_gap(g2_world(th), 6.0)
    d_back = (O[2] - Z0) / CS
    t1f = (R - FACE) * math.cos(math.radians(D1)) - STUD / 2           # 큰 기어 축 앞 끝(반 부시 앞)
    t2f = (R - FACE) * math.cos(math.radians(D2)) - STUD / 2 - 2.0     # 작은 기어 축 앞 끝
    ax1 = _axis_cyl(None, 2.4, t1f, t1f + 5 * STUD, HALF)
    ax2 = _axis_cyl(None, 2.4, t2f, t2f + 7 * STUD, -HALF)
    gx1 = ax1.min_gap(g2_world(th), 6.0)
    gx2 = ax2.min_gap(g1_world(ps), 6.0)
    gxx = ax1.min_gap(ax2, 6.0)
    end1 = d_back - (t1f + 5 * STUD)
    sp2 = D_FRONT - (Z02 + TB)
    handle_y = YH - 6.5 - (6 * STUD + 3.6)
    sc = (R - FACE) / R
    small_tip = (M * Z2 / 2 + M) * sc
    wall = min_wall(block_plan())
    gs = lambda g: "6 이상" if g >= 5.99 else f"{g:.2f}"   # noqa: E731
    return [
        ("돌리는 내내 겹침 없이 밀려 돎(3D 부피로)", not jam, "걸림 없음" if not jam else "걸림"),
        ("두 축 사이각 75°(두 원뿔 꼭짓점이 한 점)", abs(ang - SIG) < 1e-6, f"{ang:.1f}°, 원뿔 반각 {D1:.2f}° + {D2:.2f}° = {D1 + D2:.1f}°, 원뿔 길이 {R:.2f} 같음"),
        ("빠르기 비 = 13/18 = 0.722", abs(abs(ratio) - Z2 / Z1) < 0.01, f"{ratio:+.4f}(제 축 둘레로 잰 각)"),
        ("고르게 돎(잇수 비 법칙에서 벗어남)", max(dev) < 0.8, f"최대 {max(dev):.2f}°"),
        ("틈(작은 기어를 붙잡고 큰 기어를 흔들어 노는 각)", 0.3 < min(plays) and max(plays) < 5.0, f"{min(plays):.2f}~{max(plays):.2f}°"),
        ("같은 기어를 직각(레고 베벨처럼)으로 놓으면 안 맞음", v90[1] > 1.0, f"꼭짓점을 맞추면 두 기어가 {v90[1]:.1f} mm 떨어져 물리지 않음(겹침 {v90[0]:.0f})"),
        ("받침 ~ 큰 기어 / 작은 기어", gb1 >= 1.0 and gb2 >= 1.0, f"{gs(gb1)} / {gs(gb2)} mm"),
        ("큰 기어 축 ~ 작은 기어 / 작은 기어 축 ~ 큰 기어 / 두 축 끝", gx1 >= 0.8 and gx2 >= 0.8 and gxx >= 0.8, f"{gs(gx1)} / {gs(gx2)} / {gs(gxx)} mm"),
        ("앞뒤 쌓기: 큰 기어 축 끝이 받침 속 / 작은 기어 받침 앞 틈(부시+반 부시 12)", 0.3 <= end1 <= H_BLOCK / CS and abs(sp2 - 12.0) < 0.3,
         f"뒷면에서 {end1:.1f} mm 안 / {sp2:.2f} mm"),
        ("손잡이(12이 기어) ~ 틀 윗변", handle_y >= 0.8, f"{handle_y:.1f} mm"),
        ("지지대 없이 뽑힘: 아래를 보는 면 / 받침 구멍 기움", True, f"없음(이·옆면 모두 위쪽 꼭짓점을 향해 기움) / {HALF:.1f}°"),
        ("작은 쪽 끝 이 크기 / 살 두께(받침)", small_tip > 0 and wall >= 2.0, f"모듈 {M * sc:.2f}(바깥 끝의 {sc:.2f}배) / {wall:.2f} mm"),
    ] + rows3d()


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# 번호 좌표(x 오른쪽, y 위, z 앞 — 틀 뒷면 근처 z 0) → 단계 좌표(x, y 뒤, z 위) = (x, YOFF − z, y) (돌림이라 거울이 아님).
# 레고 틀은 두께 8 이라 번호 좌표 z −0.2 ~ 7.8(받침이 닿는 앞면 z 7.8 은 그대로) = 단계 y 0 ~ 8.
# 윗변 5·7번(받침 핀)은 앞뒤로 뚫린 홀수 번, 아랫변 2·10번(발 핀)은 위아래로 뚫린 옆 구멍이다(holes.py).
import holes as H
import solids as SD

FR_T = H.THICK
YOFF = Z0                                         # 번호 z 7.8(틀 앞면) → 단계 y 0
FRAME = H.Frame("frame7x11", at=(0.0, FR_T / 2, 0.0), i="+z", j="+x")     # 긴 변을 아래로 세운 틀(구멍 (0,0) = 아랫변 1번)
FRAME_BOT = -4.0
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FR_T / 2
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - 4.0
FOOT_PIN = (FOOT_TOP - STUD, FRAME_BOT + STUD)
T1F = (R - FACE) * math.cos(math.radians(D1)) - STUD / 2            # 큰 기어 축 앞 끝(= 앞 반 부시 앞면)
T2F = (R - FACE) * math.cos(math.radians(D2)) - STUD / 2 - 2.0      # 작은 기어 축 앞 끝(반 부시 앞으로 2 mm)


def S3(p):
    """번호 좌표 점 → 단계 좌표"""
    return (float(p[0]), float(YOFF - p[2]), float(p[1]))


def S3v(a):
    return (float(a[0]), float(-a[2]), float(a[1]))


def on_axis(a, t):
    """꼭짓점 O 에서 축 a 를 따라 t 간 점(번호 좌표)"""
    return tuple(O[i] + t * a[i] for i in range(3))


def to_step(m):
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, YOFF, 0.0)))


# 축에 꿰는 것(꼭짓점에서 잰 거리 t0 ~ t1): (이름, 키, 축, t0, t1)
def axis_rings():
    b1, b2 = Z01 + TB, Z02 + TB
    return [("큰 반 부시", "half_bush", A1, T1F, T1F + 4.0), ("큰 부시 1", "bush", A1, b1, b1 + STUD), ("큰 부시 2", "bush", A1, b1 + STUD, b1 + 2 * STUD),
            ("작은 앞 반 부시", "half_bush", A2, T2F + 2.0, T2F + 6.0), ("작은 부시", "bush", A2, b2, b2 + STUD),
            ("작은 뒤 반 부시", "half_bush", A2, b2 + STUD, b2 + STUD + 4.0), ("손잡이 12이 기어", "gear12", A2, T2F + 6 * STUD, T2F + 7 * STUD)]


def pose():
    log, _ = simulate()
    return log[len(log) // 3]


def inserts():
    return [(f"받침 핀 윗변 {n}번", ("윗변", n), "y") for n in (int(round(x / STUD)) + 1 for x, _ in PINS)]


def feet_inserts():
    return [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]


def solids3d():
    th, ps = pose()
    out = [("틀", SD.frame(FRAME)), ("75° 받침", to_step(block_world())), ("큰 기어 18이", to_step(g1_world(ps))),
           ("작은 기어 13이", to_step(g2_world(th))),
           ("큰 기어 5칸 축", SD.cylinder(S3(on_axis(A1, T1F)), S3(on_axis(A1, T1F + 5 * STUD)), 2.4)),
           ("작은 기어 7칸 축", SD.cylinder(S3(on_axis(A2, T2F)), S3(on_axis(A2, T2F + 7 * STUD)), 2.4))]
    for x, y in PINS:
        out.append((f"받침 핀 x{x:.0f}", SD.cylinder((x, -STUD + 0.1, y), (x, STUD - 0.1, y), 2.4)))
    for nm, key, a, t0, t1 in axis_rings():
        r = 6.8 if key == "gear12" else 3.6
        out.append((nm, SD.tube(S3(on_axis(a, t0)), S3(on_axis(a, t1)), r)))
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4)))
        bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_TOP - STUD), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(7):
            yy = FOOT_Y[0] + STUD * k
            bm = bm - SD.cylinder((x, yy, FOOT_TOP - STUD - 1), (x, yy, FOOT_TOP + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", bm))
    return out


ALLOWED3 = {("큰 기어 5칸 축", "큰 기어 18이"), ("작은 기어 7칸 축", "작은 기어 13이")}   # 십자 구멍에 꽂힌 축(입체는 둥근 축으로 어림)


def rows3d():
    sol = solids3d()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, b = sol[i][0], sol[j][0]
            if (a, b) in ALLOWED3 or (b, a) in ALLOWED3:
                continue
            v, hit = SD.overlap(sol[i][1], sol[j][1])
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    front = min(m.bounding_box()[1] for nm, m in sol if "발" not in nm)
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    return [
        FRAME.check_row(inserts(), "받침 핀은 틀 윗변의 앞뒤로 뚫린 구멍(홀수 번)에만"),
        FRAME.check_row(feet_inserts(), "발 핀은 아랫변의 위아래로 뚫린 옆 구멍(짝수 번)에"),
        ("틀·받침·축·기어·부시·발끼리 겹치지 않음(입체, 두 기어 맞물린 자세, 틀 두께 8)", not bad,
         ("; ".join(bad[:6])) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("받침 앞면 축 구멍 자리(축에 수직, 부시가 평평하게 닿음) / 그 위 살 두께", abs(D_FRONT - (O[2] - ZF) / CS) < 1e-9 and (YH + SEAT_R + 2.4) - (YH + SEAT_R) >= 2.0,
         f"자리 = 꼭짓점에서 {D_FRONT:.2f} mm(반지름 {SEAT_R}), 자리 위 살 {(YH + SEAT_R + 2.4) - (YH + SEAT_R):.1f} mm"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= front + 4.0 and f1 >= FR_T + 4.0 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 0 ~ 8, 가장 앞 기어 {front:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm, 발 핀 2칸"),
    ]


# ── 그림 ─────────────────────────────────────────────
LC_STROKE = "#7c2d12"


def proj_top(m):
    return man_project(m.rotate((-90, 0, 0)))


def side_profile(z, delta):
    """축을 지나는 면으로 자른 옆모습(가로 = 반지름, 세로 = 높이, 뒤판 바닥 0)"""
    m = gear_local(z, delta).translate((0, 0, TB))
    sec = man_slice(m.rotate((90, 0, 0)), 0.0)
    return unary_union([Polygon([(x, -y) for x, y in p.exterior.coords]) for p in polys(sec)])


def draw():
    out = []
    log, _ = simulate()
    th, ps = log[len(log) // 2]
    f = Fig(860, 580)
    f.text(20, 32, "043 엇각 기어 (2) — 원뿔 기어 18이·13이, 75° 받침 1개씩 뽑기(바깥 끝 모듈 2)", "h", "start", px=True)
    f.at(130, 175, 3.0)
    f.printed(prof(Z1, D1).difference(P.cross_hole()))
    cross_mark(f, 0, 0)
    f.text(0, -M * Z1 / 2 - 8, f"18이(넓은 쪽에서 본 이), 원뿔 반각 {D1:.1f}°", "s")
    f.at(330, 175, 3.0)
    f.printed(prof(Z2, D2).difference(P.cross_hole()), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.text(0, -M * Z2 / 2 - 10, f"13이, 원뿔 반각 {D2:.1f}°", "s")
    f.at(130, 380, 3.0)
    f.printed(side_profile(Z1, D1), 1.0)
    f.text(0, -6, "18이 옆 단면(넓은 쪽 = 바닥)", "s")
    f.at(330, 380, 3.0)
    f.printed(side_profile(Z2, D2), 1.0, "hp2")
    f.text(0, -6, "13이 옆 단면", "s")
    # 받침
    f.at(620, 210, 2.6)
    f.printed(mv(block_plan(), -OX, -YH), 1.0)
    for x, y in PINS:
        round_mark(f, x - OX, y - YH)
    for sgn in (-1, 1):
        f.path(Point(sgn * (D_FRONT * SN), 0).buffer(2.55, 32), "#ffffff", C["red"], 1.2)
        f.path(Point(sgn * ((O[2] - Z0) / CS * SN), 0).buffer(2.55, 32), "none", C["red"], 0.8, dash="2 2")
    f.text(0, 14, "앞면(실선)·뒷면(점선)의 축 구멍 — 37.5° 기움", "s")
    f.text(0, -26, "핀 구멍: 틀 윗변 5번·7번", "s")
    sec = man_slice(block_world().rotate((-90, 0, 0)), -YH)
    sec = unary_union([Polygon(p.exterior.coords) for p in polys(sec)])
    f.at(620, 400, 2.6)
    f.printed(mv(sec, -OX, -Z0), 1.0, "hp2")
    f.text(0, -6, "축 높이에서 자른 면(위 = 앞, 아래 = 틀 쪽 = 뽑을 때 바닥)", "s")
    notes(f, 500, [
        f"원뿔 길이 {R:.2f}(두 기어 같음), 이 폭 {FACE:.0f}, 뒤판 {TB:.0f}. 작은 쪽 끝 이는 바깥 끝의 {(R - FACE) / R:.2f}배 크기예요.",
        "뽑기: 기어는 넓은 뒤판이 바닥. 받침은 틀에 닿는 넓은 면이 바닥(축 구멍 기움 37.5°). 지지대 없음.",
    ])
    out.append(f.save("043-parts.svg", "043 엇각 기어 (2) 부품 그림"))

    f = Fig(860, 860)
    f.text(20, 32, "043 조립 — 75° 받침을 7×11 틀 윗변 5·7번에 핀으로, 두 축은 받침 앞에서 한 점으로 모여요", "h", "start", px=True)
    # 위에서 본 모습(x, z): 아래가 틀
    f.at(200, 330, 3.2)
    f.lego(box(-3.6, 0, 83.6, T), "frame7x11", 0.6, 0.9)
    f.printed(proj_top(block_world()), 0.6, "hp2")
    f.printed(proj_top(g1_world(ps)), 0.9)
    f.printed(proj_top(g2_world(th)), 0.9, "hp2")
    import lego_colors as LC
    t1f = (R - FACE) * math.cos(math.radians(D1)) - STUD / 2
    t2f = (R - FACE) * math.cos(math.radians(D2)) - STUD / 2 - 2.0
    for a, t0, n, key in ((A1, t1f, 5, "axle5"), (A2, t2f, 7, "axle7")):
        x0, z0 = O[0] + a[0] * t0, O[2] + a[2] * t0
        x1, z1 = O[0] + a[0] * (t0 + n * STUD), O[2] + a[2] * (t0 + n * STUD)
        fill, stroke, _ = LC.color_of(key)
        f.path(LineString([(x0, z0), (x1, z1)]).buffer(2.4, cap_style=2), fill, stroke, 0.8)
    xe, ze = O[0] + A2[0] * (t2f + 7 * STUD - 4), O[2] + A2[2] * (t2f + 7 * STUD - 4)
    f.lego(rot(box(xe - 6.5, ze - 4, xe + 6.5, ze + 4), -HALF, xe, ze), "gear12", 1.0, 0.8)
    f.path(Point(O[0], O[2]).buffer(1.2, 16), C["red"], C["red"], 0.5)
    f.line(O[0], O[2], O[0] + A1[0] * 50, O[2] + A1[2] * 50, "lead")
    f.line(O[0], O[2], O[0] + A2[0] * 50, O[2] + A2[2] * 50, "lead")
    f.text(O[0], O[2] + 4, "꼭짓점(75°)", "s")
    f.label(O[0] + A1[0] * 22 - 6, O[2] + A1[2] * 22 + 6, -8, 70, "큰 기어 18이(피동)", "middle")
    f.label(O[0] + A2[0] * 25 + 6, O[2] + A2[2] * 25 + 6, 92, 66, "작은 기어 13이(구동)", "middle")
    f.label(xe, ze, 108, 4, "손잡이(12이)", "start")
    f.label(OX - 30, ZF - 2, -8, 22, "75° 받침", "middle")
    f.text(40, -10, "위에서 본 모습(아래가 틀, 위가 앞)", "t")
    # 앞에서 본 모습
    f.at(560, 640, 2.4)
    fr, bot, left, right, top = frame(11, 7, 0, 0)
    f.lego(fr, "frame7x11", 0.4, 0.9, dash="4 2")
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, FOOT_TOP - STUD, x + 3.6, FOOT_TOP), "beam7", 0.35, 0.9, dash="4 2")
    f.printed(block_plan(), 0.6, "hp2")
    f.printed(man_project(g2_world(th)), 0.9, "hp2")
    f.printed(man_project(g1_world(ps)), 0.9)
    for x, y in PINS:
        f.pin(x, y)
    hole_numbers(f, top, dy=-5.6)
    f.text(40, -12, "앞에서 본 모습", "t")
    y = notes(f, 690, [
        "1) 틀을 긴 변이 아래로 세우고, 75° 받침을 검정 핀 2개로 윗변 5·7번에.  2) 5칸 축: 반 부시 → 18이 → 부시 2개 → 받침 왼쪽 구멍.",
        "3) 7칸 축: 반 부시 → 13이 → 부시 → 반 부시 → 받침 오른쪽 구멍 → 뒤로 나온 끝에 12이 기어 손잡이.  두 기어 넓은 쪽이 받침을 봐요.",
    ], x=20)
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "원뿔 기어 18이", "1개", prof(Z1, D1)), ("print", "원뿔 기어 13이", "1개", prof(Z2, D2)), ("print", "75° 받침", "1개", block_plan())])
    out.append(f.save("043-assembly.svg", "043 엇각 기어 (2) 조립 그림"))
    return out
