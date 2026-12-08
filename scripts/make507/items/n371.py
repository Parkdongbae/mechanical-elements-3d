# 371 양면 톱니 맹글 바퀴 — 큰 바퀴의 두 테 사이에 반지름 방향 살(막대)이 한 줄로 서 있어 앞면에서도 뒷면에서도 물 수 있다(양면 이).
# 피니언(축이 바퀴 반지름 방향)은 한 방향으로만 돈다. 앞면 살을 물면 바퀴가 한쪽으로, 살 줄이 끊긴 틈에서 끝 살을 돌아
# 뒷면으로 넘어가 물면 반대로 돈다(번갈아 도는 원운동).
# 설계표: docs/mm507-sheets/371.md (끝 살을 피니언 이골에 낀 채 반 바퀴 돎: z_p = rp·cos φ, 바퀴는 같은 쪽으로 조금 더 갔다 되돌아옴)
# 피니언 = 출력 12이 기어(모듈 2). 살의 단면은 반지름마다(바퀴 쪽 빠르기 = 반지름 × 각속도) 피니언을 굴려 깎아 낸 모양(창성, 앞·뒤 양쪽).
# 피니언 축은 받침 토막의 세로로 긴 홈(바퀴 축 방향) 속에서만 앞뒤로 움직이고, 홈의 두 끝이 피니언을 살에 붙여 둔다.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 371
NAME = "양면 톱니 맹글 바퀴"

M, ZP = 2.0, 12
RP = ZP * M / 2                   # 12
RA = RP + M                       # 14
RF = RP - 1.25 * M                # 9.5
PW = 6.0                          # 피니언 폭(반지름 방향) — 좁을수록 살이 굵어짐
NPOS = 56                         # 살 자리 수(한 바퀴)
RM = NPOS * M / 2                 # 살 줄 가운데 반지름: 살 간격(호) = π·M 이 되게 → 48
DA = 2 * math.pi / NPOS           # 살 사이 각
NGAP = 6                          # 틈(살 빠진 칸): 끝 살 사이가 NGAP 칸
NST = NPOS - NGAP + 1             # 살 수 43
CLR = 0.25
HZ = RP - RF - CLR                # 살·테 반두께(z) 2.25
R_IN = (RM - PW / 2 - 0.6 - 3.5, RM - PW / 2 - 0.6)     # 안쪽 테
R_OUT = (RM + PW / 2 + 0.6, RM + PW / 2 + 0.6 + 4.0)    # 바깥 테
R_HUB = 8.0
T_HUB = T
SPOKE_W = 6.0
CURVED = True                     # 판화처럼 휜 바퀴살
NSL = 9                           # 살 단면을 구하는 반지름 수
TH_C = math.radians(15.0)         # 이골이 아래(살 쪽)를 보는 피니언 각
CAP_EXT = 1.0                     # 바깥 테를 끝 살에서 틈 쪽으로 더 늘인 길이

# 받침: 15칸 빔을 세로로, 아래부터 1~15번. 바퀴 축 = HW 번, 받침 토막 = HB·HB+1 번(바퀴 중심 아래)
HW, HB = 15, 4
ZW = RA + RP + 1.0                # 바퀴 가운데 면(빔 앞면에서) 27
SLOT_W = 5.6
GB_W = 14.0                       # 받침 토막 폭(x)
GB_Y = ((HB - HW) * STUD - 6.0, (HB + 1 - HW) * STUD + 6.0)   # 받침 토막 y 범위(바퀴 중심 기준)
GB_Z = ZW + RP + SLOT_W / 2 + 3.0  # 받침 토막 앞면(빔 앞면에서)


def slices():
    return list(np.linspace(R_IN[1], R_OUT[0], NSL))


@lru_cache(None)
def _pin(buf=0.0):
    g = CM.involute_gear(ZP, M)
    return g.buffer(buf, 16) if buf else g


def pinion_plan():
    return _pin().difference(P.cross_hole())


def pin_tz(u, zc, th, buf=0.0):
    """(t, z) 평면(반지름 r 에서 자른 면)의 피니언: 중심 (u, zc), 각 th(라디안)"""
    return mv(rot(_pin(buf), math.degrees(th), 0, 0), u, zc)


# ── 살 단면(반지름 r 에서 자른 면, 살 가운데가 t=0) ─────────────────
def run_pose(r, a, front=True):
    """달릴 때: 피니언이 살 가운데에서 a(라디안)만큼 더 돈 자세 → (u, z, th). 앞면이면 살이 +t 쪽으로 간다"""
    k = r / RM
    if front:
        return -k * RP * a, RP, TH_C + a
    return k * RP * a, -RP, -TH_C + math.pi + a


@lru_cache(None)
def run_sweep(r):
    out = []
    for a in np.linspace(-1.6, 1.6, 161):
        for fr in (True, False):
            u, z, th = run_pose(r, a, fr)
            out.append(pin_tz(u, z, th, CLR))
    return unary_union(out)


def trans_pose(r, ph, end=1):
    """끝 살 E1(end=1) 둘레로 넘어갈 때(φ 0→π): 끝 살에 대한 피니언 중심과 각. 바퀴는 δ = rp·sin φ / RM 만큼 더 갔다 옴"""
    k = r / RM
    u, z = -RP * math.sin(ph) * k, RP * math.cos(ph)
    th = TH_C + ph
    if end == 2:
        u, z, th = -u, -z, th + math.pi
    return u, z, th


@lru_cache(None)
def trans_sweep(r, end=1):
    return unary_union([pin_tz(*trans_pose(r, ph, end), buf=CLR) for ph in np.linspace(0, math.pi, 121)])


@lru_cache(None)
def stave_sec(r, end=0):
    """반지름 r 에서 살 단면. end=1·2 는 끝 살(넘어갈 때 피니언도 피해 깎음)"""
    p = r * DA
    g = box(-p / 2, -HZ, p / 2, HZ).difference(run_sweep(r))
    if end:
        g = g.difference(trans_sweep(r, end))
    g = polys(g)
    return max(g, key=lambda q: q.area) if g else Polygon()


def stave_angles():
    """살 i 의 바퀴 각(라디안). 살 0 = 끝 살 E1(6시 = −90°에서 시작), 살 NST−1 = E2. 앞면을 물 때 바퀴가 반시계(살이 +t)"""
    a0 = -math.pi / 2
    return [a0 + DA * i for i in range(NST)]


def _place(sec, r0, r1, a):
    """(t, z) 단면을 반지름 r0~r1 로 밀어 각 a 자리에 놓는다(바퀴 좌표, 가운데 면 z=0)"""
    cs = CM.cross_section(sec)
    m = cs.extrude(r1 - r0).translate((0, 0, r0))
    c, s = math.cos(a), math.sin(a)
    return m.transform(CM.mat([[-s, 0, c], [c, 0, s], [0, 1, 0]]))


@lru_cache(None)
def stave_solid(end=0):
    """살 하나(각 0 자리)"""
    rs = slices()
    parts_ = []
    for j in range(len(rs) - 1):
        sec = stave_sec(rs[j], end).intersection(stave_sec(rs[j + 1], end))
        sec = max(polys(sec), key=lambda q: q.area)
        r0 = rs[j] - (0.6 if j == 0 else 0.05)
        r1 = rs[j + 1] + (0.6 if j == len(rs) - 2 else 0.05)
        parts_.append(_place(sec, r0, r1, 0.0))
    out = parts_[0]
    for q in parts_[1:]:
        out = out + q
    return out


def rim_plan():
    """바퀴살·허브·테(평면, z 는 ±HZ). 바깥 테는 틈에서 끊김"""
    sa = stave_angles()
    inner = Point(0, 0).buffer(R_IN[1], 256).difference(Point(0, 0).buffer(R_IN[0], 256))
    e1, e2 = sa[0], sa[-1]
    cap = CAP_EXT / R_OUT[1]
    a_from, a_to = e1 - cap, e2 + cap          # 살이 있는 쪽: e1 에서 반시계로 e2 까지
    if a_to < a_from:
        a_to += 2 * math.pi
    ang = np.linspace(a_from, a_to, 600)
    outer = Polygon([(R_OUT[1] * math.cos(t), R_OUT[1] * math.sin(t)) for t in ang] +
                    [(R_OUT[0] * math.cos(t), R_OUT[0] * math.sin(t)) for t in ang[::-1]])
    spokes = []
    for k in range(4):
        b = math.pi / 4 + k * math.pi / 2
        pts = []
        for rr in np.linspace(R_HUB - 2.5, R_IN[0] + 1.5, 24):
            bb = b + (math.radians(20) * math.sin(math.pi * (rr - R_HUB + 2) / (R_IN[0] + 3.5 - R_HUB)) if CURVED else 0.0)
            pts.append((rr * math.cos(bb), rr * math.sin(bb)))
        spokes.append(LineString(pts).buffer(SPOKE_W / 2, 16))
    return unary_union([inner, outer] + spokes).difference(Point(0, 0).buffer(R_HUB - 1.5, 96))


@lru_cache(None)
def wheel_solid():
    """바퀴(뽑는 자세: 뒷면이 z=0)"""
    m = CM.prism(rim_plan(), -HZ, HZ)
    m = m + CM.prism(Point(0, 0).buffer(R_HUB, 96).difference(P.cross_hole()), -HZ, -HZ + T_HUB)
    s0, s1, s2 = stave_solid(0), stave_solid(1), stave_solid(2)
    for i, a in enumerate(stave_angles()):
        st = s1 if i == 0 else (s2 if i == NST - 1 else s0)
        c, s = math.cos(a), math.sin(a)
        m = m + st.transform(CM.mat([[c, -s, 0], [s, c, 0], [0, 0, 1]]))
    return m.translate((0, 0, HZ))


# ── 받침 토막(바퀴 아래, 피니언 축이 지나는 앞뒤 홈) ─────────────
def guide_solid():
    """뽑는 자세: 뒷면(빔에 닿는 면)이 바닥. 핀 구멍은 세로, 피니언 축 홈은 옆으로 뚫림(위쪽 45° 지붕)"""
    blk = mf.Manifold.cube((GB_W, GB_Y[1] - GB_Y[0], GB_Z)).translate((-GB_W / 2, GB_Y[0], 0))
    holes = None
    for y in ((HB - HW) * STUD, (HB + 1 - HW) * STUD):
        h = mf.Manifold.cylinder(11.0, P.PIN_D / 2, P.PIN_D / 2, 48).translate((0, y, -1))
        holes = h if holes is None else holes + h
    # 홈: x 너비 SLOT_W, z 범위 ZW−RP−s/2 ~ ZW+RP+s/2, y 로 뚫림. 단면(x, z)에 위쪽 지붕 45°
    z0, z1 = ZW - RP - SLOT_W / 2, ZW + RP + SLOT_W / 2
    sec = Polygon([(-SLOT_W / 2, z0), (SLOT_W / 2, z0), (SLOT_W / 2, z1 - SLOT_W / 2), (0, z1), (-SLOT_W / 2, z1 - SLOT_W / 2)])
    slot = CM.cross_section(sec).extrude(GB_Y[1] - GB_Y[0] + 2)
    slot = slot.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, 1, 0]], (0, GB_Y[0] - 1, 0)))
    return blk - holes - slot


def guide_top():
    """위에서 본 받침 토막(x, z) — 그림용"""
    z0, z1 = ZW - RP - SLOT_W / 2, ZW + RP + SLOT_W / 2
    return box(-GB_W / 2, 0, GB_W / 2, GB_Z).difference(LineString([(0, z0 + SLOT_W / 2), (0, z1 - SLOT_W / 2)]).buffer(SLOT_W / 2, 24))


PARTS = [
    dict(file="371-double-face-stave-wheel.stl", label="양면 살 맹글 바퀴", count=1, make=wheel_solid, probe=None),
    dict(file="371-pinion-m2.stl", label="피니언(12이, 모듈 2)", count=1, make=lambda: CM.layers([(pinion_plan(), 0, PW)]), probe=None),
    dict(file="371-pinion-guide.stl", label="피니언 축 받침 토막(앞뒤 홈)", count=1, make=guide_solid, probe=[]),
]


# ── 움직임(한 주기) ─────────────────────────────────────
TURN_RUN = (NST - 1) * math.pi * M / RP     # 한쪽으로 달리는 동안 피니언 각(라디안) = 살 칸 수 × π/6
PERIOD = 2 * TURN_RUN + 2 * math.pi


def state(sig):
    """피니언 각 sig(라디안, 0 = E1 에 앞면으로 막 닿음) → (바퀴 각 ψ, 피니언 중심 z, 단계)"""
    s = sig % PERIOD
    if s < math.pi:                                  # E1 둘레로 앞 → 뒤
        return RP * math.sin(s) / RM, RP * math.cos(s), "넘어감(앞→뒤)"
    s -= math.pi
    if s < TURN_RUN:                                 # 뒷면: 바퀴 시계(살이 −t)
        return -s * RP / RM, -RP, "뒷면 물림"
    s -= TURN_RUN
    psi_e2 = -TURN_RUN * RP / RM
    if s < math.pi:                                  # E2 둘레로 뒤 → 앞
        return psi_e2 - RP * math.sin(s) / RM, -RP * math.cos(s), "넘어감(뒤→앞)"
    s -= math.pi
    return psi_e2 + s * RP / RM, RP, "앞면 물림"


GUIDE = dict(
    principle="피니언은 한 방향으로만 돌아요. 바퀴의 살은 두 테 사이에 떠 있어서 앞에서도 뒤에서도 물 수 있어요. 피니언이 앞면 살을 물면 바퀴가 한쪽으로 돌다가, "
              "살 줄이 끊긴 틈에 오면 끝 살을 이골에 낀 채 그 둘레를 반 바퀴 돌아 뒷면으로 넘어가요. 그러면 바퀴가 반대로 돌아요. "
              "피니언 축은 받침 토막의 앞뒤 홈 속에서만 움직이고, 홈의 두 끝이 피니언을 살에 붙여 둬요.",
    lego=[("beam15", 1, "세로 받침"), ("axle7", 2, "바퀴 축 1 · 피니언 축 1"), ("bush", 5), ("pin", 2), ("gear20", 1, "손잡이")],
    steps=[
        f"15칸 빔(검정)을 세로로 세워요. 아래부터 1~15번 구멍이에요. {HW}번 구멍이 바퀴 축, {HB}번·{HB + 1}번 구멍이 받침 토막 자리예요.",
        f"받침 토막의 뒷면(핀 구멍 둘) 을 빔 {HB}번·{HB + 1}번 구멍 앞에 대고 핀(검정) 두 개로 달아요. 앞뒤로 긴 홈이 위아래로 뚫려 있어야 해요.",
        f"7칸 축(노랑)을 뒤에서 부시 → 빔 {HW}번 구멍 → 부시 3개 → 바퀴(허브가 앞) → 부시 순으로 꽂아요. 바퀴 가운데 면이 빔에서 {ZW:.0f} mm 앞에 와요.",
        "다른 7칸 축을 위에서 피니언 → 부시 → 받침 토막의 홈 순으로 꽂고, 토막 아래에 20이 기어 손잡이를 끼워요. 피니언을 바퀴 6시 자리 살에 앞쪽에서 물려요.",
        "손잡이를 한 방향으로 돌려요. 피니언이 틈에 오면 끝 살을 돌아 뒤로 넘어가고 바퀴가 거꾸로 도는 것을 봐요.",
    ],
    ask=["피니언이 끝 살을 돌아 넘어가는 동안 바퀴는 어떻게 움직이나요? 피니언 축은 홈의 어디에서 어디로 가나요?",
         "살이 바퀴 한 면에만 붙어 있으면(뒤가 막혀 있으면) 이 장치가 될까요? 왜 살이 두 테 사이에 떠 있어야 할까요?"],
    note="바퀴는 뒷면을 바닥에 두고 눕혀 뽑아요(살·테·바퀴살이 모두 바닥에 닿고 허브만 위로 서요). 피니언도 눕혀서. "
         "받침 토막은 빔에 닿는 면을 바닥에 두고 세워 뽑아요(옆으로 뚫린 홈의 위쪽은 45° 지붕이라 지지대가 필요 없어요).",
    common=[],
    simplify=[f"판화의 살 약 60개 대신, 피니언(모듈 2)에 맞춰 {NPOS}칸 가운데 {NST}개를 두고 {NGAP}칸을 틈으로 비웠어요. 피니언 폭은 {PW:.0f} mm 로 좁혀 살을 굵게 했어요.",
              "판화에 없는 피니언 축 받침을 더했어요: 받침 토막의 앞뒤로 긴 홈이 축을 바퀴 축 방향으로만 움직이게 하고, 홈 두 끝이 피니언을 살에 붙여 둬요(설계표의 미끄럼 받이·되돌림 용수철·안내 깃 몫).",
              "살은 반지름 방향이라 바깥으로 갈수록 간격이 넓어져요. 그래서 살의 단면을 반지름마다 따로 깎아(바깥일수록 굵음) 피니언 폭 전체가 맞물리게 했어요.",
              "판화에서는 피니언이 9시에 있지만, 받침을 달기 쉽게 6시(바퀴 바로 아래)에 두었어요. 책에 없는 손잡이(20이 기어)를 피니언 축 아래끝에 달았어요."],
)


# ── 그림 ─────────────────────────────────────────────
@lru_cache(None)
def stave_foot(end=0):
    """위(앞)에서 본 살 하나(각 0)의 그림자"""
    rs = slices()
    pts_l, pts_r = [], []
    for r in rs:
        b = stave_sec(r, end).bounds
        pts_l.append((r, b[0]))
        pts_r.append((r, b[2]))
    g = Polygon(pts_l + pts_r[::-1])
    return g


def wheel_front():
    g = [rim_plan(), Point(0, 0).buffer(R_HUB, 96).difference(P.cross_hole())]
    for i, a in enumerate(stave_angles()):
        st = stave_foot(1 if i == 0 else (2 if i == NST - 1 else 0))
        g.append(rot(Polygon([(x * math.cos(0) - y * 0, y) for x, y in st.exterior.coords]), math.degrees(a), 0, 0))
    return unary_union(g)


def draw():
    out = []
    f = Fig(860, 620)
    f.text(20, 32, f"{NO} {NAME} — 바퀴 · 피니언 · 받침 토막, 1개씩 뽑기", "h", "start", px=True)
    sc = 165 / R_OUT[1]
    f.at(240, 70 + sc * R_OUT[1], sc)
    f.printed(wheel_front())
    cross_mark(f, 0, 0)
    e1 = stave_angles()[0]
    e2 = stave_angles()[-1]
    f.label(RM * math.cos(e1), RM * math.sin(e1), 18, -R_OUT[1] - 4, "끝 살 E1", "start")
    f.label(RM * math.cos(e2), RM * math.sin(e2), -R_OUT[1] + 2, -R_OUT[1] + 2, "끝 살 E2", "end")
    mid = (e1 + e2 + 2 * math.pi) / 2
    f.text(RM * math.cos(mid) * 0.66, RM * math.sin(mid) * 0.66, f"틈({NGAP}칸)", "s")
    a = stave_angles()[NST // 2]
    f.label(RM * math.cos(a), RM * math.sin(a), 30, R_OUT[1] + 2, f"살 {NST}개(두 테 사이에 떠 있음)", "start")
    f.dimension(-R_OUT[1], -R_OUT[1] - 6, R_OUT[1], -R_OUT[1] - 6, f"지름 {2 * R_OUT[1]:.0f}", (0, 15))
    # 살 단면(반지름 RM) + 피니언 앞·뒤
    f.at(660, 200, 4.2)
    f.text(0, RA + RP + 5, f"반지름 {RM:.0f} 에서 자른 단면", "t")
    for i in range(-3, 4):
        f.printed(mv(stave_sec(RM), i * RM * DA, 0), 1.0)
    f.path(pin_tz(*run_pose(RM, 0.0, True)), "none", C["red"], 1.0)
    f.path(pin_tz(*run_pose(RM, 0.0, False)), "none", C["red"], 1.0, dash="3 2")
    f.text(16, RP, "앞면 물림", "s", "start")
    f.text(16, -RP, "뒷면 물림", "s", "start")
    f.line(-28, -HZ - 1, -28, HZ + 1, "dim", True, True)
    f.text(-29, 0, f"{2 * HZ:.1f}", "s", "end")
    f.at(660, 470, 4.0)
    f.printed(pinion_plan())
    cross_mark(f, 0, 0)
    f.text(0, -RA - 5, f"피니언 12이(모듈 2, 폭 {PW:.0f})", "t")
    f.at(760, 470, 2.0)
    f.printed(guide_top())
    f.text(0, -6, "받침 토막(위에서)", "s")
    notes(f, 70 + sc * (2 * R_OUT[1] + 6) + 36, [
        f"바퀴: 살 가운데 반지름 {RM:.0f}, 살 간격 {RM * DA:.2f} mm(= π × 모듈 2), 테·살 두께 {2 * HZ:.1f} mm. 바깥 테는 틈에서 끊겨요(피니언 축이 지나감).",
        f"피니언이 한쪽으로 달리는 동안 바퀴는 {math.degrees((NST - 1) * DA):.0f}° 돌고, 넘어갈 때 {math.degrees(math.asin(RP / RM)):.1f}° 더 갔다 와요.",
        f"받침 토막 홈: 피니언 축이 앞뒤로 {2 * RP:.0f} mm 움직여요. 홈 두 끝 = 앞면 물림·뒷면 물림 자리.",
    ], x=20)
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    # 조립: 앞모습 + 옆모습
    f = Fig(860, 820)
    f.text(20, 32, f"{NO} 조립 — 앞모습(왼쪽)과 오른쪽에서 본 옆모습(오른쪽)", "h", "start", px=True)
    sc = 2.4
    oy = 80 + sc * (R_OUT[1] + 8)
    f.at(230, oy, sc)
    g, pts = beam(15, 0, (1 - HW) * STUD, 90)
    f.lego(g, "beam15", 0.5, 0.9, dash="4 2")
    hole_numbers(f, pts, dx=-7, dy=-1.2, every=5)
    psi, zp, _ = state(2 * math.pi + TURN_RUN + math.pi + TURN_RUN * 0.3)
    f.printed(rot(wheel_front(), math.degrees(psi)), 0.9)
    f.axle(0, 0, 0, key="axle7")
    py0 = -RM - PW / 2
    f.printed(box(-RA, py0, RA, py0 + PW), 1.0, "hp2")
    f.lego(box(-2.4, GB_Y[1], 2.4, py0), "axle7", 1.0, 0.8)
    f.printed(box(-GB_W / 2, GB_Y[0], GB_W / 2, GB_Y[1]), 0.95, "hp2")
    f.lego(box(-10.5, GB_Y[0] - 9.0, 10.5, GB_Y[0] - 1.0), "gear20", 1.0, 0.8)
    f.pin(0, (HB - HW) * STUD)
    f.pin(0, (HB + 1 - HW) * STUD)
    f.arc_arrow(0, 0, R_OUT[1] + 5, 60, 110)
    f.text(0, R_OUT[1] + 12, "앞면을 물 때: 바퀴 반시계", "t")
    f.label(RA, py0 + PW / 2, 40, -R_OUT[1] + 6, "피니언(6시, 축은 아래로)", "start")
    f.label(GB_W / 2, (GB_Y[0] + GB_Y[1]) / 2, 30, GB_Y[0] + 4, f"받침 토막: 빔 {HB}번·{HB + 1}번에 핀", "start")
    f.label(10.5, GB_Y[0] - 5, 30, GB_Y[0] - 12, "20이 기어 손잡이", "start")
    # 옆모습: 가로 = z(왼쪽이 빔), 세로 = y
    f.at(560, oy, sc)
    f.lego(box(-T, (1 - HW) * STUD - 3.6, 0, (15 - HW) * STUD + 3.6), "beam15", 0.6, 0.9)
    f.lego(box(-2.4, -2.4, ZW + HZ + T + 8, 2.4), "axle7", 1.0, 0.8)
    for k in range(3):
        f.lego(box(0.3 + 8 * k, -3.7, 7.7 + 8 * k, 3.7), "bush", 1.0, 0.7)
    f.printed(box(ZW - HZ, -R_OUT[1], ZW + HZ, R_OUT[1]), 0.9)
    f.printed(box(ZW - HZ, -R_HUB, ZW - HZ + T_HUB, R_HUB), 1.0)
    for zz, dash in ((RP, None), (-RP, "3 2")):
        f.path(box(ZW + zz - RA, py0, ZW + zz + RA, py0 + PW), "none" if dash else LC.PRINT_FILL, LC.PRINT_STROKE, 1.1, 1.0, dash)
    f.lego(box(ZW + RP - 2.4, GB_Y[0] - 9, ZW + RP + 2.4, py0), "axle7", 1.0, 0.8)
    f.printed(box(0, GB_Y[0], GB_Z, GB_Y[1]).difference(box(ZW - RP - SLOT_W / 2, GB_Y[0] - 1, ZW + RP + SLOT_W / 2, GB_Y[1] + 1)), 0.95, "hp2")
    f.path(box(ZW - RP - SLOT_W / 2, GB_Y[0], ZW + RP + SLOT_W / 2, GB_Y[1]), "none", C["dim"], 0.8, dash="2 2")
    f.line(ZW - RP, py0 - 4, ZW + RP, py0 - 4, "arr", True, True)
    f.text(ZW + RP + 16, py0 - 3, f"피니언 앞뒤 {2 * RP:.0f} mm", "s", "start")
    f.text(ZW, R_OUT[1] + 6, "바퀴(옆)", "s")
    f.text(-T / 2, (15 - HW) * STUD + 10, "빔", "s")
    y = notes(f, oy + sc * ((HW - 1) * STUD + 6) + 16, [
        f"층(뒤 → 앞): 15칸 빔 → 부시 3개 → 바퀴(가운데 면이 빔 앞 {ZW:.0f} mm) → 부시. 받침 토막은 빔 {HB}번·{HB + 1}번 앞, 피니언은 바퀴 6시.",
        "피니언 축은 위에서 피니언 → 부시 → 받침 토막 홈 → 손잡이. 부시가 토막 윗면에 얹혀 피니언 높이를 정해요.",
        "옆모습의 실선 피니언 = 앞면 물림, 점선 = 뒷면 물림. 끝 살에서 이 둘 사이를 반 바퀴 돌며 넘어가요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "양면 살 바퀴", "1개", wheel_front()), ("print", "피니언(모듈 2)", "1개", pinion_plan()), ("print", "받침 토막", "1개", guide_top())])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ── 검사 ─────────────────────────────────────────────
def check():
    rs = slices()
    face = [r for r in rs if RM - PW / 2 - 0.01 <= r <= RM + PW / 2 + 0.01] + [RM - PW / 2, RM + PW / 2]
    # 1) 달릴 때: 살 줄(7개) ↔ 피니언 겹침, 각 반지름 단면
    ov_run, g_run = 0.0, 9e9
    for r in face:
        row = unary_union([mv(stave_sec(r), i * r * DA, 0) for i in range(-4, 5)])
        for a in np.linspace(-0.26, 0.26, 41):        # 살 한 칸(π/6) 안에서
            for fr in (True, False):
                u, z, th = run_pose(r, a, fr)
                pg = pin_tz(u, z, th)
                ov_run = max(ov_run, pg.intersection(row).area)
                g_run = min(g_run, pg.distance(row))
    # 2) 넘어갈 때: 끝 살 + 이웃 살 + 맞은편 끝 살 ↔ 피니언
    ov_tr, g_tr, far = 0.0, 9e9, 9e9
    for r in face:
        p = r * DA
        nb = unary_union([stave_sec(r, 1)] + [mv(stave_sec(r), i * p, 0) for i in range(1, 4)])
        e2 = mv(stave_sec(r, 2), -NGAP * p, 0)
        for ph in np.linspace(0, math.pi, 91):
            pg = pin_tz(*trans_pose(r, ph, 1))
            ov_tr = max(ov_tr, pg.intersection(nb).area)
            g_tr = min(g_tr, pg.distance(nb))
            far = min(far, pg.distance(e2))
    # 3) 헐거움(바퀴를 붙잡고 피니언을 돌려 봄, 반지름 RM)
    row = unary_union([mv(stave_sec(RM), i * RM * DA, 0) for i in range(-4, 5)])
    loose = []
    for a in np.linspace(-0.26, 0.26, 9):
        u, z, th = run_pose(RM, a, True)
        free = [d for d in np.arange(-12, 12.01, 0.25) if pin_tz(u, z, th + math.radians(d)).intersection(row).area <= 1e-6]
        loose.append(max(free) - min(free) if free else -1)
    # 4) 축 ↔ 바깥 테 끝(넘어갈 때, 바깥 테 단면)
    ax_gap = 9e9
    for r in (R_OUT[0], R_OUT[1]):
        rim = box(-CAP_EXT * r / R_OUT[1], -HZ, 40, HZ)          # E1 에서 살 쪽(+t)으로 테가 있음
        for ph in np.linspace(0, math.pi, 91):
            u, z, _ = trans_pose(r, ph, 1)
            ax_gap = min(ax_gap, Point(u, z).buffer(2.56, 32).distance(rim))
    # 5) 움직임: 바퀴는 번갈아, 피니언은 한 방향
    sig = np.linspace(0, PERIOD, 2001)
    ps = [state(s)[0] for s in sig]
    run_f = (state(PERIOD - 0.5)[0] - state(PERIOD - 1.0)[0])
    run_b = (state(math.pi + 1.0)[0] - state(math.pi + 0.5)[0])
    swing = math.degrees(max(ps) - min(ps))
    over = math.degrees(math.asin(RP / RM))
    thin = min(stave_sec(r).buffer(-0.7).area > 0 for r in rs)
    w_st = min(stave_sec(r).intersection(LineString([(-20, 0), (20, 0)])).length for r in rs)
    w_end = min(stave_sec(r, 1).intersection(LineString([(-20, 0), (20, 0)])).length for r in rs)
    pin_back = ZW - RP - RA
    return [
        ("달릴 때(앞·뒤, 피니언 폭 전체 단면) 피니언 ↔ 살 겹침 없음", ov_run < 1e-4, f"겹친 넓이 최대 {ov_run:.5f} mm², 가장 가까운 거리 {g_run:.2f} mm"),
        ("넘어갈 때 끝 살 둘레를 돌아도 겹침 없음", ov_tr < 1e-4, f"겹친 넓이 최대 {ov_tr:.5f} mm², 끝 살·이웃 살까지 {g_tr:.2f} mm, 맞은편 끝 살까지 {far:.1f} mm"),
        ("늘 물려 있음(피니언 헐거움)", min(loose) >= 0 and max(loose) < 12, f"{min(loose):.1f}~{max(loose):.1f}°"),
        ("바퀴는 번갈아 돎, 피니언은 한 방향", run_f * run_b < 0, f"앞면 물림 바퀴 {('반시계' if run_f > 0 else '시계')}, 뒷면 물림 {('반시계' if run_b > 0 else '시계')}"),
        ("바퀴 왕복 각 / 넘어갈 때 더 가는 각", abs(swing - (math.degrees((NST - 1) * DA) + 2 * over)) < 0.5,
         f"{swing:.1f}° (= 살 {NST - 1}칸 {math.degrees((NST - 1) * DA):.0f}° + 2 × {over:.1f}°), 한 주기 피니언 {PERIOD / (2 * math.pi):.1f} 바퀴"),
        ("피니언 축 ↔ 바깥 테 끝(넘어갈 때)", ax_gap >= 0.5, f"{ax_gap:.2f} mm"),
        ("살 굵기(가운데 면에서)", w_st >= 1.8 and w_end >= 1.6 and thin, f"보통 살 {w_st:.2f} mm 이상, 끝 살 {w_end:.2f} mm 이상(반지름 {rs[0]:.0f}~{rs[-1]:.0f})"),
        ("피니언 뒤쪽 끝 ↔ 빔 앞면 / 받침 토막 홈 끝 = 물림 자리", pin_back >= 0.5, f"{pin_back:.1f} mm / 홈 z {ZW - RP:.0f}~{ZW + RP:.0f} (바퀴 가운데 면 {ZW:.0f} ± {RP:.0f})"),
        ("살 자리 수·틈", NST + NGAP - 1 == NPOS, f"{NPOS}칸 가운데 살 {NST}개, 틈 {NGAP}칸({math.degrees(NGAP * DA):.0f}°)"),
    ]
