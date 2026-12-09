# 042 엇각 기어 (1) — 비스듬한 이(30°) 기어가, 축을 30° 돌려 놓은 곧은 이 기어를 돌린다. 두 축은 평행하지도 만나지도 않고 엇갈린다.
# 비스듬한 이의 기운 각만큼 축을 돌리면, 맞닿는 곳에서 두 기어의 이 방향이 같아져서 서로 물린다.
# 설계표: docs/mm507-sheets/042.md (A = 헬릭스각 30° 18이, B = 곧은 이 20이, 이에 수직인 모듈 같음, 축 사이각 30°, 속도비 −0.9)
# 여기서는 이에 수직인 모듈 2, 14이 : 16이(0.875). 레고로는 30° 축을 꽂을 수 없어서, 출력한 「엇각 받침」 한 개가
# 곧은 구멍(A 축)과 30° 기운 구멍(B 축)을 함께 가지고, 핀 두 개로 붙는다(A 축은 받침 가운데 구멍).
# 받침은 틀 쪽 면을 바닥에 두고 뽑는다: 곧은 구멍·핀 구멍은 세로, B 구멍은 세운 면에서 30° 만 기울어 지지대가 필요 없다.
#
# 틀 구멍(holes.py, Studio 자료 39794): 세운 7×11 틀에서 앞뒤로 뚫린 구멍은 네 변의 홀수 번뿐이고 짝수 번은 옆 구멍이다.
#   받침 핀 두 개는 A 축 양옆 한 칸(짝수 번)이라 틀에 바로 꽂을 수 없다. 그래서 틀 윗변 앞에 7칸 빔을 덧대(윗변 1번·7번에 핀)
#   받침 핀은 빔 4번·6번, A 축은 윗변 5번 + 빔 5번에 꽂는다. 받침·기어는 빔 두께(8 mm)만큼 앞으로 나왔을 뿐 모양·움직임은 같다.
#   세운 틀이 넘어지지 않게 아랫변 2번·6번 옆 구멍(위아래로 뚫림)에 핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕혀 발로 단다.
# 좌표(계산·그림): x 오른쪽, y 위, z 앞(틀 뒷면 z 0). 단계 그림·구멍 검사는 틀 좌표(x 오른쪽, y 뒤, z 위)로 바꿔 쓴다: (x, −z, y).
#   층(z): 틀 [0, 8] → 덧댄 빔 [8, 16] → 받침 [16, 28] → 부시 → 기어
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 42
NAME = "엇각 기어 (1)"

MN = 2.0
ZA, ZB = 14, 16
BETA = 30.0                         # A 헬릭스각 = 축 사이각
MT = MN / math.cos(math.radians(BETA))
RA, RB = MT * ZA / 2, MN * ZB / 2   # 16.17, 16
C = RA + RB                         # 32.17
ALPHA_T = math.degrees(math.atan(math.tan(math.radians(20)) / math.cos(math.radians(BETA))))
WA, WB = 10.0, 8.0
BL = 0.15
HAND = 1                            # 계산으로 찾은 맞는 조합(아래 check 의 「다른 조합」 참고)
TILT = 1                            # B 축 = y 둘레로 +30° (앞으로 갈수록 +x 쪽)
DIR = 1                             # ψ = −DIR·(ZA/ZB)·θ + 위상
PHASE = 0.0

# 자리: 7×11 틀을 짧은 변이 아래로 세움. 왼쪽 아래 구멍 (0,0), 윗변 y = 80(구멍 x = 0 … 48, 1~7번)
HA = 5
PA = ((HA - 1) * STUD, 10 * STUD)
PB = (PA[0], PA[1] - C)
PINS = [(PA[0] - STUD, PA[1]), (PA[0] + STUD, PA[1])]     # 받침 핀 = 덧댄 빔 4번·6번
H_BLOCK = 12.0
FT = H.THICK                        # 레고 틀·빔 두께 8
Z_FR = (0.0, FT)                    # 틀
Z_BM = (FT, 2 * FT)                 # 윗변 앞에 덧댄 7칸 빔
BEAM_PINS = [(0.0, PA[1]), (6 * STUD, PA[1])]             # 빔 ↔ 틀: 윗변 1번·7번
Z0 = Z_BM[1]                        # 받침 뒷면 = 빔 앞면
ZF = Z0 + H_BLOCK                   # 받침 앞면 28
ZC = ZF + (WB / 2 + 1.5 * STUD) * math.cos(math.radians(BETA))   # 기어 가운데 높이(B 축을 따라 받침 앞면 ~ B 뒷면 12 = 부시 + 반 부시)
UB = (math.sin(math.radians(TILT * BETA)), 0.0, math.cos(math.radians(BETA)))
BUSH_R = 3.6
# 축 위 차례(계산 좌표 z, B 축은 B 축을 따라 잰 거리 t — t 0 = 곧은 이 기어 가운데)
A_AX = (-FT, -FT + 8 * STUD)                        # 8칸 축: 뒤 부시 → 틀 → 빔 → 받침 → 부시 → 14이 → 12이 기어
A_BUSH = [(-FT, 0.0), (ZF, ZF + FT)]
G12_Z = (ZC + WA / 2, ZC + WA / 2 + T)              # 12이 기어 손잡이
T_BACK, T_FRONT = (Z0 - ZC) / UB[2], (ZF - ZC) / UB[2]   # B 축이 받침 뒷면·앞면을 지나는 t
DIG = BUSH_R * math.tan(math.radians(BETA))         # 기운 축의 부시 끝 테가 받침 면에 박히지 않게 축 방향으로 띄우는 거리
B_BUSH = [(T_BACK - DIG - FT, T_BACK - DIG), (T_FRONT + DIG, T_FRONT + DIG + FT)]
B_AX = (B_BUSH[0][0], B_BUSH[0][0] + 6 * STUD)      # 6칸 축: 뒤 부시 → 받침 기운 구멍 → 부시 → 16이
FOOT_X = (STUD, 5 * STUD)                           # 발 핀: 아랫변 2번·6번(위아래로 뚫린 옆 구멍)
FOOT_Z = (FT / 2 - 2 * STUD, FT / 2 + 4 * STUD)     # 발 7칸 빔 끝 구멍 z(틀 가운데 면 핀이 뒤에서 셋째 구멍, 앞으로 길게)
FOOT_Y = -FT / 2 - FT / 2                           # 발 빔 가운데 높이 −8 (틀 아랫면 −4, 책상 −12)
DESK = FOOT_Y - FT / 2


@lru_cache(None)
def prof_a():
    return CM.involute_gear(ZA, MT, alpha=ALPHA_T, s=math.pi * MT / 2 - BL / math.cos(math.radians(BETA)), ra=RA + MN, rf=RA - 1.25 * MN, n_flank=14)


@lru_cache(None)
def prof_b():
    return CM.involute_gear(ZB, MN, s=math.pi * MN / 2 - BL, n_flank=14)


TW_A = HAND * math.degrees(WA * math.tan(math.radians(BETA)) / RA)


@lru_cache(None)
def body_a():
    """가운데(z = 0)가 기어 폭 가운데. 비스듬한 이"""
    return CM.cross_section(prof_a()).extrude(WA, 30, TW_A).translate((0, 0, -WA / 2)).rotate((0, 0, -TW_A / 2))


@lru_cache(None)
def body_b():
    return CM.cross_section(prof_b()).extrude(WB).translate((0, 0, -WB / 2))


def a_world(th):
    return body_a().rotate((0, 0, th)).translate((PA[0], PA[1], ZC))


def b_world(ps, body=None):
    return (body or body_b()).rotate((0, 0, ps)).rotate((0, TILT * BETA, 0)).translate((PB[0], PB[1], ZC))


# 엇각 받침(세상 자리). 바닥(틀 쪽) z = Z0
@lru_cache(None)
def block_plan():
    top = box(PINS[0][0] - 6.0, PA[1] - 6.0, PINS[1][0] + 6.0, PA[1] + 5.2)
    t_back = (Z0 - ZC) / UB[2]
    xb = PB[0] + t_back * UB[0]                       # B 구멍이 뒷면에서 나오는 x
    low = box(min(xb, PB[0]) - 6.5, PB[1] - 7.0, max(xb, PB[0] + 0) + 6.5, PB[1] + 7.0)
    g = unary_union([top, low]).convex_hull.buffer(-1.0).buffer(1.0)
    return g.difference(unary_union([P.round_hole(*PA)] + [P.round_hole(x, y) for x, y in PINS]))


def block_world():
    m = CM.prism(block_plan(), Z0, ZF)
    L = 80.0                        # 받침 뒷면까지 다 뚫리게(60 이면 뒷면 한쪽이 1 mm 남았음)
    cyl = mf_cyl(P.PIN_D / 2, L).translate((0, 0, -L / 2)).rotate((0, TILT * BETA, 0)).translate((PB[0], PB[1], ZC))
    return m - cyl


def mf_cyl(r, h):
    return CM.cross_section(Point(0, 0).buffer(r, 48)).extrude(h)


PARTS = [
    dict(file="042-helical-14.stl", label="비스듬한 이 기어 14이(30°, 구동)", count=1,
         make=lambda: (body_a() - CM.prism(P.cross_hole(), -WA, WA)).translate((0, 0, WA / 2)), probe=None),
    dict(file="042-spur-16.stl", label="곧은 이 기어 16이(피동)", count=1,
         make=lambda: (body_b() - CM.prism(P.cross_hole(), -WB, WB)).translate((0, 0, WB / 2)), probe=None),
    dict(file="042-skew-block.stl", label="엇각 받침(곧은 구멍 + 30° 기운 구멍)", count=1,
         make=lambda: block_world().translate((-PA[0], -PA[1], -Z0)), probe=[(0, 0), (-STUD, 0), (STUD, 0)]),
]

GUIDE = dict(
    principle="위 기어는 이가 30° 비스듬하고, 아래 기어는 이가 곧아요. 아래 기어의 축을 30° 돌려 놓으면 맞닿는 곳에서 두 기어의 이 방향이 같아져서 서로 물려요. "
              "그래서 평행하지도 만나지도 않는(엇갈린) 두 축 사이에 회전을 전할 수 있어요. 이가 점으로 닿고 이를 따라 미끄러지며 물려서, 큰 힘보다는 가벼운 힘을 전할 때 써요. "
              "빠르기 비는 지름이 아니라 잇수의 비(14 : 16)로 정해져요.",
    lego=[("frame7x11", 1, "뒤판(짧은 변을 아래로 세움)"), ("beam7", 3, "윗변 앞 덧댐 1 · 발 2"), ("pin", 6, "발 2 · 덧댄 빔 2 · 엇각 받침 2"),
          ("axle8", 1, "비스듬한 이 기어 축"), ("axle6", 1, "곧은 이 기어 축"), ("bush", 4), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이에요. 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고, "
        "7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요(앞쪽으로 더 길게).",
        "윗변 1번·7번(앞뒤로 뚫린 구멍)에 핀을 꽂고, 7칸 빔(하늘색)을 틀 윗변 앞에 대어 끼워요. 빔 구멍도 왼쪽부터 1~7번이에요. 빔 4번·6번에 핀을 꽂아 앞으로 반 나오게 해요.",
        f"엇각 받침을 넓은 면이 빔에 닿게 대고 두 핀에 끼워요(받침의 가운데 구멍이 빔 {HA}번과 겹쳐요).",
        f"8칸 축(검정)을 뒤에서 부시 → 윗변 {HA}번 → 빔 {HA}번 → 받침 가운데 구멍 → 부시 → 비스듬한 이 기어(14이) → 12이 기어(손잡이) 순으로 꽂아요.",
        "6칸 축(빨강)을 뒤에서 부시 → 받침의 기운 구멍 → 부시 → 곧은 이 기어(16이) 순으로 꿰어요. 곧은 이 기어를 살살 돌려 위 기어에 물려요.",
        "손잡이를 돌리며, 위에서 내려다보아 두 축이 몇 도로 엇갈려 있는지 봐요.",
    ],
    ask=["두 기어의 지름은 거의 같은데, 위 기어를 한 바퀴 돌리면 아래 기어는 몇 바퀴 돌까요? 무엇이 빠르기를 정할까요?",
         "아래 기어 축을 30° 가 아니라 평행하게 놓으면 왜 물리지 않을까요? 위 기어 이의 방향과 견주어 봐요."],
    note="기어 두 개는 눕혀서 뽑아요(비스듬한 이 옆면은 세운 면에서 28°쯤). 엇각 받침은 빔에 닿는 넓은 면을 바닥에 두고 뽑아요(기운 구멍은 세운 면에서 30°). 모두 지지대가 필요 없어요.",
    common=[],
    simplify=["설계표의 18이 : 20이 대신 14이 : 16이(빠르기 비 0.875, 설계표 0.9)로 하고 이에 수직인 모듈을 2 로 키웠어요. 헬릭스각·축 사이각 30° 는 같아요.",
              "레고에는 30° 로 축을 꽂는 부품이 없어서, 두 축 구멍을 함께 가진 받침 하나를 뽑아 붙였어요. 책에는 받침이 그려져 있지 않아요.",
              "받침 핀 자리(A 축 양옆 한 칸)는 틀의 옆 구멍이라, 틀 윗변 앞에 7칸 빔을 덧대 그 빔에 받침을 붙였어요. 틀이 서 있게 7칸 빔 두 개로 발을 달았어요.",
              "손잡이(12이 기어)는 책에 없는 것을 더했어요."],
)


# ── 계산 ─────────────────────────────────────────────
def _ov(th, ps):
    return (a_world(th) ^ b_world(ps)).volume()


def _push(th, ps, sgn, step=0.5, lim=12.0):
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
def simulate(span=2 * 360.0 / ZA, step=1.0):
    sgn = -DIR
    ps = PHASE - sgn * 1.0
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
        lo, hi = 0.0, 6.0
        for _ in range(12):
            m = (lo + hi) / 2
            if _ov(th, ps + s * m) > 1e-4:
                hi = m
            else:
                lo = m
        res.append(lo)
    return sum(res)


def wrong_combo():
    """B 를 반대로 돌려 놓거나(−30°) A 이를 반대로 비스듬하게 하면: 어느 위상에서도 겹침"""
    out = []
    a_wrong = CM.cross_section(prof_a()).extrude(WA, 30, -TW_A).translate((0, 0, -WA / 2)).rotate((0, 0, TW_A / 2))
    for kind in ("tilt", "hand"):
        best = 9e9
        for c in np.arange(0, 360.0 / ZB, 1.0):
            m = 0.0
            for th in (0.0, 7.0, 13.0):
                ps = -DIR * ZA / ZB * th + c
                if kind == "tilt":
                    b = body_b().rotate((0, 0, ps)).rotate((0, -TILT * BETA, 0)).translate((PB[0], PB[1], ZC))
                    m = max(m, (a_world(th) ^ b).volume())
                else:
                    a = a_wrong.rotate((0, 0, th)).translate((PA[0], PA[1], ZC))
                    m = max(m, (a ^ b_world(ps)).volume())
            best = min(best, m)
        out.append(best)
    return out


def axle_world(p, u, t0, t1):
    L = t1 - t0
    m = mf_cyl(2.4, L).translate((0, 0, t0))
    ang = math.degrees(math.atan2(u[0], u[2]))
    return m.rotate((0, ang, 0)).translate(p)


def check():
    log, jam = simulate()
    k = len(log) // 3
    ratio = (log[-1][1] - log[k][1]) / (log[-1][0] - log[k][0])
    dev = [abs((ps - log[k][1]) + DIR * ZA / ZB * (th - log[k][0])) for th, ps in log[k:]]
    plays = [play(th, ps) for th, ps in log[k::8]]
    wr = wrong_combo()
    ang = math.degrees(math.acos(UB[2]))
    th, ps = log[k]
    blk = block_world()
    g_ab = blk.min_gap(a_world(th), 5.0)
    g_bb = blk.min_gap(b_world(ps), 5.0)
    ax_a = axle_world((PA[0], PA[1], 0.0), (0, 0, 1), A_AX[0], A_AX[1])
    ax_b = axle_world((PB[0], PB[1], ZC), UB, B_AX[0], B_AX[1])
    g1 = ax_a.min_gap(b_world(ps), 5.0)
    g2 = ax_b.min_gap(a_world(th), 5.0)
    tail_x = PB[0] + B_BUSH[0][0] * UB[0] - BUSH_R
    tail_gap = tail_x - 4.0
    bad_ov, worst, nov = overlaps()
    margin, com = standing()
    a_end = G12_Z[1] <= A_AX[1] and A_BUSH[0][0] >= A_AX[0]
    b_end = B_AX[1] >= WB / 2 and B_BUSH[1][1] <= -WB / 2
    bb = math.degrees(math.atan(math.tan(math.radians(BETA)) * math.cos(math.radians(ALPHA_T))))
    wall = min_wall(block_plan())
    gs = lambda g: "5 이상" if g >= 4.99 else f"{g:.2f}"   # noqa: E731
    return [
        FRAME.check_row(inserts()),     # 앞뒤로 꽂는 핀·축은 앞뒤로 뚫린 구멍에만, 발 핀은 위아래로 뚫린 옆 구멍에(holes.py)
        ("틀·빔·핀·축·부시·받침·기어끼리 겹치지 않음", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("서 있음: 무게 중심이 두 발 빔 안", margin > 5.0, f"무게 중심 (x {com[0]:.1f}, 앞뒤 {com[1]:.1f}) ~ 발 넓이 가장자리 {margin:.1f} mm"),
        ("8칸 축: 뒤 부시 → 틀 → 빔 → 받침 → 부시 → 14이 → 12이 기어", a_end,
         f"축 z {A_AX[0]:.0f}~{A_AX[1]:.0f}, 12이 기어 앞면 {G12_Z[1]:.1f}"),
        ("6칸 축: 뒤 부시 → 받침 기운 구멍 → 부시 → 16이(부시 끝 테가 받침 면에 안 박힘)", b_end,
         f"축 t {B_AX[0]:.1f}~{B_AX[1]:.1f}, 앞 부시 끝 {B_BUSH[1][1]:.1f} < 16이 뒷면 {-WB / 2:.0f}, 부시를 {DIG:.1f} 띄움"),
        ("돌리는 내내 겹침 없이 밀려 돎(3D 부피로)", not jam, "걸림 없음" if not jam else "걸림"),
        ("빠르기 비 = 잇수 비 14/16 = 0.875(지름 비는 1.01)", abs(abs(ratio) - ZA / ZB) < 0.01, f"{ratio:+.4f}, 피치 지름 {2 * RA:.1f} : {2 * RB:.1f}"),
        ("고르게 돎(잇수 비 법칙에서 벗어남)", max(dev) < 0.8, f"최대 {max(dev):.2f}°"),
        ("틈(위 기어를 붙잡고 아래 기어를 흔들어 노는 각)", 0.3 < min(plays) and max(plays) < 5.0, f"{min(plays):.2f}~{max(plays):.2f}°"),
        ("두 축 사이각 = 위 기어 이의 기운 각", abs(ang - BETA) < 1e-6, f"{ang:.1f}° = 헬릭스각 {BETA:.0f}°, 축 사이(공통 수직선) {C:.2f} mm"),
        ("다른 조합(축을 반대로 30°, 이를 반대로 기울임)은 물리지 않음", min(wr) > 5.0, f"어느 위상에서도 겹침 {wr[0]:.0f} / {wr[1]:.0f} mm³ 이상"),
        ("받침 ~ 위 기어 / 아래 기어", g_ab >= 0.8 and g_bb >= 0.8, f"{gs(g_ab)} / {gs(g_bb)} mm"),
        ("위 축 ~ 아래 기어 / 아래 축 ~ 위 기어", g1 >= 0.8 and g2 >= 0.8, f"{gs(g1)} / {gs(g2)} mm"),
        ("아래 축 뒤 끝(부시)이 틀 왼변 안쪽에 안 닿음", tail_gap >= 0.5, f"{tail_gap:.1f} mm"),
        ("지지대 없이 뽑힘: 비스듬한 이 옆면 / 받침의 기운 구멍", bb < 45 and BETA < 45, f"{bb:.1f}° / {BETA:.0f}°"),
        ("살 두께: 받침(구멍 사이·가장자리)", wall >= 2.0, f"{wall:.2f} mm"),
    ]


# ═════════════ 틀 좌표(단계 그림·구멍 검사·겹침 검사): x 오른쪽, y 뒤, z 위 ═════════════
TO_W = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]           # 계산 좌표 (x, y 위, z 앞) → 틀 좌표 (x, −z, y)
FRAME = H.Frame("frame7x11", at=(0.0, -FT / 2, 0.0), i="+x", j="+z")   # 세운 7×11 틀(틀 y −8~0, 구멍 축 y)


def W(p):
    return (float(p[0]), -float(p[2]), float(p[1]))


def to_w(m):
    return m.transform(CM.mat(TO_W))


def b_pt(t):
    """B 축 위 t 자리(계산 좌표)"""
    return (PB[0] + t * UB[0], PB[1], ZC + t * UB[2])


@lru_cache(None)
def pose():
    """그림·겹침 검사 자세(물린 채 돌린 한 자리)"""
    log, _ = simulate()
    return log[len(log) // 3]


def gear_a_at(th=None):
    th = pose()[0] if th is None else th
    return to_w((body_a() - CM.prism(P.cross_hole(), -WA, WA)).rotate((0, 0, th)).translate((PA[0], PA[1], ZC)))


def gear_b_at(ps=None):
    ps = pose()[1] if ps is None else ps
    return to_w(b_world(ps, body_b() - CM.prism(P.cross_hole(), -WB, WB)))


def block_at():
    return to_w(block_world())


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향) — 틀 좌표"""
    return [("덧댄 빔 핀 1번", ("윗변", 1), "y"), ("덧댄 빔 핀 7번", ("윗변", 7), "y"), ("A 축(8칸)", ("윗변", HA), "y"),
            ("발 핀 왼쪽", ("아랫변", 2), "z"), ("발 핀 오른쪽", ("아랫변", 6), "z")]


def _wb(lo, hi):
    a, b = np.array(W(lo)), np.array(W(hi))
    return S.box(np.minimum(a, b), np.maximum(a, b))


def _wc(p0, p1, r=2.4):
    return S.cylinder(W(p0), W(p1), r)


def _wt(p0, p1, ro, ri=2.45):
    return S.tube(W(p0), W(p1), ro, ri)


def _beam_x(n, x0, y, z0):
    """x 방향 빔(구멍 축 z): 왼쪽 끝 구멍 (x0, y), z0~z0+8"""
    m = _wb((x0 - 3.6, y - 3.6, z0), (x0 + (n - 1) * STUD + 3.6, y + 3.6, z0 + FT))
    for k in range(n):
        m = m - _wc((x0 + k * STUD, y, z0 - 1), (x0 + k * STUD, y, z0 + FT + 1), 2.45)
    return m


def _foot(x):
    m = _wb((x - 3.6, DESK, FOOT_Z[0] - 3.6), (x + 3.6, DESK + FT, FOOT_Z[1] + 3.6))
    for k in range(7):
        z = FOOT_Z[0] + k * STUD
        m = m - _wc((x, DESK - 1, z), (x, DESK + FT + 1, z), 2.45)
    return m


@lru_cache(None)
def solids():
    """[(이름, 틀 좌표 입체)] — 그림 자세 하나"""
    th, ps = pose()
    out = [("틀", S.frame(FRAME)), ("덧댄 7칸 빔", _beam_x(7, 0.0, PA[1], Z_BM[0]))]
    out += [(f"덧댄 빔 핀 x{x:.0f}", _wc((x, y, Z_BM[0] - T), (x, y, Z_BM[0] + T))) for x, y in BEAM_PINS]
    out += [(f"받침 핀 x{x:.0f}", _wc((x, y, Z0 - T), (x, y, Z0 + T))) for x, y in PINS]
    out += [(f"발 핀 x{x:.0f}", _wc((x, -FT / 2 - T, FT / 2), (x, -FT / 2 + T, FT / 2))) for x in FOOT_X]
    out += [(f"발 7칸 빔 x{x:.0f}", _foot(x)) for x in FOOT_X]
    out += [("A 축", _wc((PA[0], PA[1], A_AX[0]), (PA[0], PA[1], A_AX[1])))]
    out += [(f"A 부시 z{a:.0f}", _wt((PA[0], PA[1], a), (PA[0], PA[1], b), BUSH_R)) for a, b in A_BUSH]
    out += [("12이 기어", _wt((PA[0], PA[1], G12_Z[0]), (PA[0], PA[1], G12_Z[1]), 7.0))]
    out += [("B 축", _wc(b_pt(B_AX[0]), b_pt(B_AX[1])))]
    out += [(f"B 부시 t{a:.0f}", _wt(b_pt(a), b_pt(b), BUSH_R)) for a, b in B_BUSH]
    out += [("엇각 받침", block_at()), ("비스듬한 이 14이", gear_a_at(th)), ("곧은 이 16이", gear_b_at(ps))]
    return out


ALLOWED = {("A 축", "비스듬한 이 14이"), ("A 축", "12이 기어"), ("B 축", "곧은 이 16이")}   # 십자 구멍(축 어림 원기둥이 구멍 모서리에 걸림)


def overlaps():
    sol = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v, hit = S.overlap(ma, mb)
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f} mm³")
    return bad, worst, n


def standing():
    """무게 중심(모든 입체 부피를 같은 밀도로)이 두 발 빔이 책상에 닿는 넓이 안에 있는지 — (여유 mm, 무게 중심 x·y)"""
    import trimesh
    tot, acc = 0.0, np.zeros(3)
    for _, m in solids():
        mm = m.to_mesh()
        t = trimesh.Trimesh(np.asarray(mm.vert_properties)[:, :3], np.asarray(mm.tri_verts), process=False)
        v = abs(t.volume)
        tot += v
        acc += v * np.asarray(t.center_mass)
    c = acc / tot
    feet = unary_union([box(x - 3.6, -(FOOT_Z[1] + 3.6), x + 3.6, -(FOOT_Z[0] - 3.6)) for x in FOOT_X]).convex_hull
    p = Point(c[0], c[1])
    margin = feet.exterior.distance(p) * (1 if feet.contains(p) else -1)
    return margin, c


# ── 그림 ─────────────────────────────────────────────
LC_STROKE = "#7c2d12"


def proj_front(m):
    return man_project(m)


def proj_top(m):
    """위에서 내려다본 모습: 좌표 (x, z)"""
    g = man_project(m.rotate((-90, 0, 0)))
    return g


def draw():
    out = []
    log, _ = simulate()
    th, ps = log[len(log) // 2]
    f = Fig(860, 560)
    f.text(20, 32, "042 엇각 기어 (1) — 비스듬한 이 14이, 곧은 이 16이, 엇각 받침 1개씩 뽑기", "h", "start", px=True)
    f.at(130, 190, 3.2)
    f.printed(prof_a().difference(P.cross_hole()))
    cross_mark(f, 0, 0)
    f.text(0, -RA - MN - 8, f"비스듬한 이 14이(30°), 폭 {WA:.0f}", "s")
    f.at(330, 190, 3.2)
    f.printed(prof_b().difference(P.cross_hole()), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.text(0, -RB - MN - 8, f"곧은 이 16이, 폭 {WB:.0f}", "s")
    # 받침: 앞모습 + 옆 단면
    f.at(560, 250, 2.6)
    f.printed(mv(block_plan(), -PA[0], -PA[1]))
    for x, y in [PA] + PINS:
        round_mark(f, x - PA[0], y - PA[1])
    f.label(0, 0, 26, 14, f"곧은 구멍(위 기어 축, 빔 {HA}번)", "start", cls="s")
    f.label(PINS[1][0] - PA[0], 0, 26, 4, f"핀 구멍(빔 {HA - 1}·{HA + 1}번)", "start", cls="s")
    sec = man_slice(block_world().rotate((90, 0, 0)), PB[1])
    sec = unary_union([Polygon([(x - PA[0], -y) for x, y in p.exterior.coords]) for p in polys(sec)])
    f.at(700, 330, 2.6)
    f.printed(mv(sec, 0, -Z0 - H_BLOCK / 2), 1.0, "hp2")
    f.text(-6, -18, "B 구멍 높이에서 자른 면(30° 기움, 아래 = 틀 쪽 = 뽑을 때 바닥)", "s")
    notes(f, 470, [
        f"비스듬한 이: 이에 수직인 모듈 {MN:.0f}(단면 {MT:.2f}), 피치 반지름 {RA:.2f}. 곧은 이: 모듈 {MN:.0f}, 피치 반지름 {RB:.0f}. 축 사이 {C:.2f} mm.",
        f"받침 두께 {H_BLOCK:.0f}: 곧은 구멍·핀 구멍은 세로, B 구멍은 30° 기움. 빔 쪽 넓은 면을 바닥에 두고 뽑아요.",
    ])
    out.append(f.save("042-parts.svg", "042 엇각 기어 (1) 부품 그림"))

    f = Fig(860, 820)
    f.text(20, 32, f"042 조립 — 7×11 틀(짧은 변을 아래로) 윗변 앞에 7칸 빔, 위 기어 = 빔 {HA}번, 엇각 받침 = 빔 {HA - 1}·{HA + 1}번", "h", "start", px=True)
    # 앞모습
    f.at(230, 400, 3.0)
    fr, bot, left, right, top = frame(7, 11, 0, 0)
    f.lego(fr, "frame7x11", 0.4, 0.9, dash="4 2")
    for x in FOOT_X:
        f.lego(box(x - 3.6, DESK, x + 3.6, DESK + FT), "beam7", 0.5, 0.9, dash="4 2")
    bm, bpts = beam(7, 0, PA[1])
    f.lego(bm, "beam7", 0.6, 0.9)
    for x, y in BEAM_PINS:
        f.pin(x, y)
    f.printed(block_plan(), 0.55, "hp2")
    f.printed(proj_front(b_world(ps)), 0.95, "hp2")
    f.printed(proj_front(a_world(th)), 0.95)
    f.axle(*PA, th, key="axle8")
    for x, y in PINS:
        f.pin(x, y)
    hole_numbers(f, top, dy=5.6)
    f.arc_arrow(*PA, RA + 5, 150, 200)
    f.label(*PA, -40, 98, f"위 기어: 윗변 {HA}번 + 빔 {HA}번", "middle")
    f.label(PB[0] + 4, PB[1] - 6, 70, 22, "아래 기어: 받침의 기운 구멍", "start")
    f.label(PINS[0][0] - 4, PINS[0][1] - 12, -34, 52, "엇각 받침", "middle")
    f.label(4, DESK + 4, -26, -22, "발: 7칸 빔(아랫변 2·6번)", "middle")
    f.text(24, -22, "앞에서 본 모습", "t")
    # 위에서 본 모습(아래가 뒤)
    f.at(600, 470, 3.0)
    for x in FOOT_X:
        f.lego(box(x - 3.6, FOOT_Z[0] - 3.6, x + 3.6, FOOT_Z[1] + 3.6), "beam7", 0.35, 0.8, dash="4 2")
    f.lego(box(-3.6, Z_FR[0], 51.6, Z_FR[1]), "frame7x11", 0.6, 0.9)
    f.lego(box(-3.6, Z_BM[0], 51.6, Z_BM[1]), "beam7", 0.7, 0.9)
    f.printed(proj_top(block_world()), 0.5, "hp2")
    f.printed(proj_top(b_world(ps)), 0.9, "hp2")
    f.printed(proj_top(a_world(th)), 0.75)
    for p0, u, t0, n, key in ((PA + (0.0,), (0, 0, 1), A_AX[0], 8, "axle8"), (PB + (ZC,), UB, B_AX[0], 6, "axle6")):
        x0, z0 = p0[0] + u[0] * t0, p0[2] + u[2] * t0
        x1, z1 = p0[0] + u[0] * (t0 + n * STUD), p0[2] + u[2] * (t0 + n * STUD)
        f.path(LineString([(x0, z0), (x1, z1)]).buffer(2.4, cap_style=2), LC_COLORS(key)[0], LC_COLORS(key)[1], 0.8)
    f.line(PA[0], ZC, PA[0], ZC + 30, "lead")
    f.line(PB[0], ZC, PB[0] + 30 * UB[0] / UB[2], ZC + 30, "lead")
    f.text(PA[0] + 6, ZC + 32, "30°", "t", "start")
    f.text(24, -20, "위에서 본 모습(아래가 틀, 위가 앞, 점선 = 발)", "t")
    y = notes(f, 600, [
        "1) 틀을 짧은 변이 아래로 세우고 아랫변 2·6번에 핀을 아래로 꽂아 7칸 빔 둘을 발로.  2) 윗변 1·7번 핀으로 7칸 빔을 틀 윗변 앞에.",
        f"3) 빔 {HA - 1}·{HA + 1}번에 핀을 꽂고 엇각 받침을 끼워요.  4) 8칸 축: 뒤 부시 → 윗변 {HA}번 → 빔 → 받침 → 부시 → 14이 → 12이 기어 손잡이.",
        "5) 6칸 축: 뒤 부시 → 받침의 기운 구멍 → 부시 → 16이(곧은 이). 위에서 보면 두 축이 30° 엇갈려요.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "비스듬한 이 14이", "1개", prof_a()), ("print", "곧은 이 16이", "1개", prof_b()), ("print", "엇각 받침", "1개", block_plan())])
    out.append(f.save("042-assembly.svg", "042 엇각 기어 (1) 조립 그림"))
    return out


def LC_COLORS(key):
    import lego_colors as LC
    return LC.color_of(key)
