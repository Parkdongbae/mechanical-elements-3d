# 045 마찰 홈 기어 — 이가 없는 두 바퀴. 둘레를 도는 V 능선(테)과 V 홈이 서로 끼어, 비탈면끼리 눌리는 마찰로 돌린다.
# V 홈은 쐐기처럼 작용해서, 바퀴를 같은 힘으로 눌러도 비탈면을 누르는 힘은 더 커진다(평평한 바퀴보다 잘 안 미끄러짐).
# 설계표: docs/mm507-sheets/045.md (위 작은 바퀴 = 양 끝이 능선·홈 5줄, 아래 큰 바퀴 = 능선 5줄, 지름비 0.72, 속도비 −0.723)
# 여기서는 굴림 반지름 20·28(비 0.714), 능선 간격 5 mm. 마찰로 돌리려면 두 바퀴를 눌러 붙여야 해서,
# 큰 바퀴 축을 5칸 빔(흔들 팔)에 꽂고 팔을 핀 하나로 틀에 달아, 고무줄로 팔을 당겨 큰 바퀴를 작은 바퀴 쪽으로 누른다.
# 뽑기: 축을 세워 뽑는다. 비탈면은 세운 면에서 42° 기울어(45° 안) 지지대가 필요 없다 — 그래서 V 홈의 벌어진 각을 96° 로 했다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 45
NAME = "마찰 홈 기어"

PITCH = 5.0          # 능선 간격
NR = 5               # 줄 수
W = NR * PITCH       # 폭 25
SLOPE = 0.9          # 비탈 dr/dz (세운 면에서 42°)
AMP = SLOPE * PITCH / 4      # 굴림 반지름에서 능선 끝·홈 바닥까지(깎기 전) 1.125
TIPCUT = 0.4         # 능선 끝을 깎은 높이(홈 바닥과의 틈)
RA, RB = 20.0, 28.0  # 굴림 반지름(작은 바퀴 = 구동, 큰 바퀴 = 피동)

# 받침: 7×11 틀을 긴 변이 아래로 세움. 윗변 구멍 y = 48, 왼쪽부터 1~11번(x = 0 … 80)
HA, HP = 3, 10       # 작은 바퀴 축 / 흔들 팔 받침 핀
A_XY = ((HA - 1) * STUD, 6 * STUD)
P_XY = ((HP - 1) * STUD, 6 * STUD)
ARM_B, ARM_K = 2, 4  # 흔들 팔(5칸 빔, 받침 = 1번 구멍): 큰 바퀴 축 = 3번(16 mm), 고무줄 핀 = 5번(32 mm)
ANCHOR = (8.0, 0.0)  # 고무줄을 감는 곳: 틀 아랫변 2번 구멍 옆


def r_of(z, rmid, ridge_at_ends):
    """바퀴 반지름(축 방향 z). ridge_at_ends: 양 끝(z = 0, W)이 능선 가운데인지"""
    u = (z / PITCH) % 1.0
    d = min(u, 1 - u) * PITCH if ridge_at_ends else abs(u - 0.5) * PITCH   # 가장 가까운 능선 가운데까지
    tri = SLOPE * (PITCH / 4 - d)
    return rmid + min(tri, AMP - TIPCUT)


def _outline(rmid, ends):
    zs = sorted(set([i * PITCH / 400 for i in range(NR * 400 + 1)]))
    pts = [(r_of(z, rmid, ends), z) for z in zs]
    pts = [(3.2, 0.0)] + pts + [(3.2, W)]
    return Polygon(pts).simplify(0.001)


@lru_cache(None)
def wheel(rmid, ends):
    cs = CM.cross_section(_outline(rmid, ends))
    return cs.revolve(360) - CM.prism(P.cross_hole(), -1.0, W + 1.0)


PARTS = [
    dict(file="045-groove-wheel-small.stl", label="V 홈 바퀴(작은 것, 구동 — 양 끝이 능선, 홈 5줄)", count=1,
         make=lambda: wheel(RA, True), probe=None),
    dict(file="045-ridge-wheel-big.stl", label="V 테 바퀴(큰 것, 피동 — 능선 5줄)", count=1,
         make=lambda: wheel(RB, False), probe=None),
]

GUIDE = dict(
    principle="두 바퀴에는 이가 없어요. 큰 바퀴 둘레의 V 테(능선) 다섯 줄이 작은 바퀴의 V 홈 다섯 줄에 끼고, 고무줄이 큰 바퀴를 작은 바퀴 쪽으로 눌러요. "
              "V 홈은 쐐기처럼 작용해서 같은 힘으로 눌러도 비탈면끼리 더 세게 눌려, 평평한 바퀴보다 덜 미끄러지고 조용히 돌아요. "
              "빠르기 비는 이 수가 아니라 굴러가는 반지름의 비(20 : 28)로 정해져요.",
    lego=[("frame7x11", 1, "받침(긴 변을 아래로 세움)"), ("beam5", 1, "흔들 팔"), ("pin_free", 1, "팔 받침"), ("pin", 1, "고무줄 걸이"),
          ("axle8", 1, "작은 바퀴 축"), ("axle7", 1, "큰 바퀴 축"), ("bush", 4), ("gear12", 1, "손잡이"), ("band_red", 1, "누르는 고무줄")],
    steps=[
        f"7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 윗변 구멍을 왼쪽부터 1~11번이라고 해요.",
        f"5칸 빔(자홍, 흔들 팔)의 1번 구멍과 틀 윗변 {HP}번 구멍을 마찰 없는 핀(연회색)으로 이어요(팔이 틀 앞에서 흔들려요). 팔의 5번 구멍에는 검정 핀을 뒤로 나오게 꽂아요.",
        f"8칸 축(검정)을 뒤에서 부시 → 틀 윗변 {HA}번 → 부시 → 작은 바퀴(V 홈) 순으로 꽂아요.",
        "7칸 축(노랑)을 뒤에서 부시 → 팔의 3번 구멍 → 큰 바퀴(V 테) → 부시 순으로 꽂고, 팔을 내려 큰 바퀴의 테가 작은 바퀴 홈에 끼게 해요.",
        "빨강 고무줄을 팔 5번의 핀(뒤쪽)에 걸고 틀 아랫변 2번 구멍 옆을 감아 당겨요. 작은 바퀴 축 앞 끝에 12이 기어 손잡이를 끼우고 돌려 봐요.",
    ],
    ask=["작은 바퀴를 한 바퀴 돌리면 큰 바퀴는 얼마나 돌까요? 이가 없는데 무엇이 빠르기 비를 정할까요?",
         "고무줄을 빼면 어떻게 될까요? 큰 바퀴를 손가락으로 붙잡고 돌려 보며, 언제 미끄러지는지 견주어 봐요."],
    note="두 바퀴 모두 축을 세워(바닥이 한쪽 끝면) 뽑아요. V 비탈면이 세운 면에서 42° 기울어 지지대가 필요 없어요. 비탈면이 매끈할수록 잘 구르니 0.2 mm 층으로 뽑아요.",
    common=[],
    simplify=["책 그림처럼 위아래가 아니라 옆으로 놓고, 큰 바퀴를 흔들 팔과 고무줄로 눌러 붙였어요. 책에는 누르는 장치가 없지만 마찰로 돌리려면 꼭 눌러야 해요.",
              "V 홈의 벌어진 각을 96° 로 했어요(책 그림은 더 뾰족해요). 더 뾰족하면 쐐기 힘은 커지지만, 비탈면이 너무 누워 지지대 없이 뽑을 수 없어요.",
              f"굴림 반지름은 20·28(비 0.714, 설계표 0.723), 능선 간격 {PITCH:.0f} mm, 다섯 줄은 설계표와 같아요.",
              "비탈면은 반지름이 조금씩 다른 곳끼리 닿아서, 굴림 반지름에서 벗어난 곳은 조금 미끄러지며 돌아요(실제 마찰 홈 기어도 같아요)."],
)


# ── 계산 ─────────────────────────────────────────────
@lru_cache(None)
def profile_table(n=4001):
    zs = np.linspace(0.0, W, n)
    ra = np.array([r_of(z, RA, True) for z in zs])
    rb = np.array([r_of(z, RB, False) for z in zs])
    return zs, ra, rb


def press_state():
    """큰 바퀴를 작은 바퀴 쪽으로 눌렀을 때: 중심 거리, 닿는 곳, 박힘 깊이"""
    zs, ra, rb = profile_table()
    s = ra + rb
    c = s.max()
    touch = zs[s > c - 0.005]
    tip_gap = (RA - AMP) - (c - (RB + AMP - TIPCUT))     # 큰 바퀴 능선 끝 ~ 작은 바퀴 홈 바닥(<0 이면 틈)
    return c, touch, tip_gap


def arm_geometry(c):
    """흔들 팔의 자리: 큰 바퀴 중심 B 는 A 에서 c, 팔 받침 P 에서 16"""
    ax, ay = A_XY
    px, py = P_XY
    L = ARM_B * STUD
    dx, dy = px - ax, py - ay
    d = math.hypot(dx, dy)
    a = (c * c - L * L + d * d) / (2 * d)
    h = math.sqrt(max(0.0, c * c - a * a))
    mx, my = ax + a * dx / d, ay + a * dy / d
    bx, by = mx + h * dy / d, my - h * dx / d          # 아래쪽 해
    kx, ky = px + (bx - px) * ARM_K / ARM_B, py + (by - py) * ARM_K / ARM_B
    return (bx, by), (kx, ky)


def check():
    c, touch, tip_gap = press_state()
    zs, ra, rb = profile_table()
    # 닿는 곳: 이어진 토막마다 가운데의 비탈(능선 끝·홈 바닥이 아닌 비탈면에서만 닿는지)
    runs, cur = [], [touch[0]]
    dz = zs[1] - zs[0]
    for z in touch[1:]:
        if z - cur[-1] > 1.5 * dz:
            runs.append(cur)
            cur = [z]
        else:
            cur.append(z)
    runs.append(cur)
    slopes = []
    for rr in runs:
        zm, h = (rr[0] + rr[-1]) / 2, 1e-3
        slopes.append(abs(r_of(zm + h, RA, True) - r_of(zm - h, RA, True)) / (2 * h))
    on_flank = min(slopes) > 0.9 * SLOPE
    run_w = sum(rr[-1] - rr[0] for rr in runs) / len(runs)
    band_r = [r_of(z, RA, True) for z in touch]
    depth = (RA + AMP - TIPCUT) + (RB + AMP - TIPCUT) - c
    half = math.degrees(math.atan(1 / SLOPE))          # V 의 반각(축에 수직인 면에서)
    wedge = 1 / math.sin(math.radians(half))
    ratio = -RA / RB
    spin = (max(band_r) - min(band_r)) / 2
    (bx, by), (kx, ky) = arm_geometry(c)
    px, py = P_XY
    ax, ay = A_XY
    # 고무줄이 팔에 주는 돌림(받침 둘레, 시계가 −) → 큰 바퀴가 A 쪽으로 가는 쪽인지
    fx, fy = ANCHOR[0] - kx, ANCHOR[1] - ky
    fl = math.hypot(fx, fy)
    tq = ((kx - px) * fy - (ky - py) * fx) / fl
    ux, uy = (ax - bx) / c, (ay - by) / c                # B → A
    tq_need = (bx - px) * uy - (by - py) * ux             # B 를 A 쪽으로 미는 힘이 주는 돌림의 부호
    d_line = abs((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / c   # 받침 P ~ 두 중심을 잇는 선
    gain = abs(tq) / d_line
    band_len = 2 * fl + 22.0
    wall_a = (RA - AMP) - math.hypot(P.AX_LEN / 2, P.AX_W / 2)
    bottom = by - (RB + AMP - TIPCUT)
    overhang = math.degrees(math.atan(SLOPE))
    return [
        ("눌렀을 때 두 중심 사이 = 굴림 반지름 합", abs(c - (RA + RB)) < 0.02, f"{c:.3f} mm (20 + 28)"),
        ("V 테가 홈에 박히는 깊이 / 능선 끝 ~ 홈 바닥 틈", depth > 1.0 and tip_gap < -0.2, f"{depth:.2f} mm / {-tip_gap:.2f} mm"),
        ("닿는 곳은 비탈면뿐(능선 끝·홈 바닥은 안 닿음)", on_flank, f"닿는 띠 {len(runs)}줄(능선 {NR}개 × 양쪽 비탈), 줄마다 축 방향 {run_w:.2f} mm, 비탈 기울기 {min(slopes):.2f}"),
        ("쐐기: 누르는 힘 1 일 때 비탈면을 누르는 힘", wedge > 1.2, f"{wedge:.2f} 배 (V 벌어진 각 {2 * half:.0f}°, 평평한 바퀴는 1 배)"),
        ("빠르기 비(굴림 반지름 비)", abs(ratio + 0.714) < 0.01, f"{ratio:.3f} (반대 방향), 닿는 띠 반지름 {min(band_r):.2f}~{max(band_r):.2f} → 띠 끝은 ±{spin / RA * 100:.1f}% 미끄러짐"),
        ("흔들 팔: 큰 바퀴 자리(팔 3번 구멍)", by - (RB + AMP) > -3.6 + 0.5, f"중심 ({bx:.1f}, {by:.1f}), 바퀴 아래 끝 y {bottom:.1f} (탁자 −3.6)"),
        ("고무줄이 큰 바퀴를 작은 바퀴 쪽으로 누름", tq * tq_need > 0, f"팔 받침 둘레 돌림 팔 길이 {abs(tq):.1f} mm, 누르는 힘 = 고무줄 힘 × {gain:.2f}"),
        ("고무줄 늘어남(빨강 Ø24, 둘레 75)", 1.2 < band_len / 75 < 2.2, f"감은 길이 약 {band_len:.0f} mm → {band_len / 75:.2f} 배"),
        ("지지대 없이 뽑힘: 비탈면 기운 각(45° 안)", overhang < 45, f"{overhang:.1f}°"),
        ("살 두께: 작은 바퀴 홈 바닥 ~ 십자 구멍", wall_a >= 2.0, f"{wall_a:.1f} mm"),
    ]


# ── 그림 ─────────────────────────────────────────────
def sec_poly(rmid, ends, flip=False):
    """축을 지나는 면으로 자른 바퀴 한쪽(가로 = z, 세로 = 반지름)"""
    zs = np.linspace(0, W, 801)
    pts = [(z, r_of(z, rmid, ends)) for z in zs]
    base = 3.0
    poly = Polygon([(0, base)] + pts + [(W, base)])
    return poly


def draw():
    out = []
    c, touch, tip_gap = press_state()
    f = Fig(860, 600)
    f.text(20, 32, f"045 마찰 홈 기어 — 작은 바퀴(V 홈)·큰 바퀴(V 테) 1개씩 뽑기(폭 {W:.0f}, 능선 간격 {PITCH:.0f})", "h", "start", px=True)
    # 축을 지나는 단면: 위 = 작은 바퀴(아래쪽 반), 아래 = 큰 바퀴(위쪽 반) — 맞닿은 모습
    f.at(70, 330, 6.0)
    small = Polygon([(z, RB + (c - RB) - r) for z, r in [(z, r_of(z, RA, True)) for z in np.linspace(0, W, 801)]] + [(W, RB + 8), (0, RB + 8)])
    big = Polygon([(z, r_of(z, RB, False)) for z in np.linspace(0, W, 801)] + [(W, RB - 6), (0, RB - 6)])
    f.printed(mv(small, 0, -RB), 1.0)
    f.printed(mv(big, 0, -RB), 1.0, "hp2")
    f.text(W / 2, 9.5, "작은 바퀴(구동): 양 끝이 능선, 홈 5줄", "s")
    f.text(W / 2, -8.5, "큰 바퀴(피동): V 테(능선) 5줄", "s")
    f.dimension(0, -10.8, W, -10.8, f"폭 {W:.0f}", (0, 14))
    z1 = PITCH * 1.5
    f.label(z1 + 0.6, r_of(z1 + 0.6, RB, False) - RB, W + 6, 3, "비탈면끼리 눌려 닿음", "start", cls="s")
    f.label(z1, r_of(z1, RB, False) - RB, W + 6, -3, f"능선 끝 ~ 홈 바닥 틈 {-tip_gap:.1f}", "start", cls="s")
    f.text(W / 2, -16, "축을 지나는 면으로 자른 맞닿은 곳(확대)", "t")
    # 앞모습
    f.at(560, 210, 2.6)
    f.printed(Point(0, 0).buffer(RA + AMP - TIPCUT, 128).difference(P.cross_hole()))
    f.path(Point(0, 0).buffer(RA - AMP, 128), "none", LC_STROKE, 0.8, dash="3 2")
    cross_mark(f, 0, 0)
    f.text(RA + 8, 0, f"작은 바퀴 Ø{2 * (RA + AMP - TIPCUT):.1f}", "s", "start")
    f.printed(mv(Point(0, 0).buffer(RB + AMP - TIPCUT, 128).difference(P.cross_hole()), 0, -c), 1.0, "hp2")
    f.path(mv(Point(0, 0).buffer(RB - AMP, 128), 0, -c), "none", LC_STROKE, 0.8, dash="3 2")
    cross_mark(f, 0, -c)
    f.text(RB + 8, -c - 6, f"큰 바퀴 Ø{2 * (RB + AMP - TIPCUT):.1f}", "s", "start")
    f.text(RB + 8, -c, "점선: 홈 바닥", "s", "start")
    notes(f, 500, [
        f"굴림 반지름 20·28, 능선 높이 {2 * AMP - TIPCUT:.2f}(끝을 {TIPCUT} 깎아 홈 바닥과 틈), 비탈 기울기 {SLOPE}(V 벌어진 각 {2 * math.degrees(math.atan(1 / SLOPE)):.0f}°).",
        "뽑기: 축을 세워서. 비탈면은 세운 면에서 42° 기울어 지지대가 필요 없어요.",
        "두 바퀴는 같은 폭이에요. 축 위에서 조금 미끄러지면 V 홈이 저절로 마주 맞춰져요.",
    ])
    out.append(f.save("045-parts.svg", "045 마찰 홈 기어 부품 그림"))

    (bx, by), (kx, ky) = arm_geometry(c)
    ax, ay = A_XY
    px, py = P_XY
    f = Fig(860, 800)
    f.text(20, 32, f"045 조립 — 작은 바퀴 = 틀 윗변 {HA}번, 큰 바퀴 = 흔들 팔(5칸 빔) 3번, 팔 받침 = 윗변 {HP}번", "h", "start", px=True)
    f.at(150, 330, 3.0)
    fr, bot, left, right, top = frame(11, 7, 0, 0)
    f.lego(fr, "frame7x11", 0.45, 0.9, dash="4 2")
    ang = math.degrees(math.atan2(by - py, bx - px))
    arm, apts = beam(5, px, py, ang)
    f.lego(arm, "beam5", 0.85, 1.0)
    f.path(LineString([(kx, ky), (ANCHOR[0] + 3, ANCHOR[1] + 3.6), (ANCHOR[0] - 3, ANCHOR[1] - 3.6)]).buffer(0.5), "#b91c1c", "#7f1d1d", 0.6)
    f.pin(kx, ky)
    f.pin(px, py, "pin_free")
    f.printed(Point(ax, ay).buffer(RA + AMP - TIPCUT, 96), 0.85)
    f.printed(Point(bx, by).buffer(RB + AMP - TIPCUT, 96), 0.75, "hp2")
    f.path(Point(ax, ay).buffer(RA - AMP, 96), "none", LC_STROKE, 0.7, dash="3 2")
    f.path(Point(bx, by).buffer(RB - AMP, 96), "none", LC_STROKE, 0.7, dash="3 2")
    f.axle(ax, ay, 10, key="axle8")
    f.axle(bx, by, -14, key="axle7")
    hole_numbers(f, top, dy=5.6)
    f.arc_arrow(ax, ay, RA + 5, 140, 200)
    f.arc_arrow(bx, by, RB + 5, 20, -30)
    f.label(ax, ay, 4, 86, f"작은 바퀴: 윗변 {HA}번", "middle")
    f.label(px, py, 92, 80, f"팔 받침 핀: 윗변 {HP}번", "middle")
    f.label(bx, by, 112, 20, "큰 바퀴: 팔 3번 구멍", "start")
    f.label(kx, ky, 64, -14, "팔 5번 핀(뒤쪽)에 고무줄", "start")
    f.label(ANCHOR[0], ANCHOR[1], -6, -14, "틀 아랫변에 감음", "middle")
    y = notes(f, 440, [
        f"1) 틀을 긴 변이 아래로 세워요.  2) 5칸 빔 1번 ↔ 윗변 {HP}번을 마찰 없는 핀(연회색)으로. 빔 5번에 검정 핀을 뒤로 나오게.",
        f"3) 윗변 {HA}번: 8칸 축(뒤 부시 → 틀 → 부시 → 작은 바퀴 → 12이 기어 손잡이).",
        "4) 팔 3번: 7칸 축(뒤 부시 → 팔 → 큰 바퀴 → 부시). 큰 바퀴 테를 작은 바퀴 홈에 끼워요.",
        "5) 빨강 고무줄: 팔 5번 핀 뒤쪽 → 틀 아랫변(2번 구멍 옆)을 감아요. 고무줄이 팔을 당겨 큰 바퀴를 눌러요.",
        "손잡이를 반시계로 돌리면 큰 바퀴는 시계로 0.71배 빠르기로 돌아요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "작은 바퀴(V 홈)", "1개", Point(0, 0).buffer(RA)), ("print", "큰 바퀴(V 테)", "1개", Point(0, 0).buffer(RB))])
    out.append(f.save("045-assembly.svg", "045 마찰 홈 기어 조립 그림"))
    return out


LC_STROKE = "#7c2d12"
