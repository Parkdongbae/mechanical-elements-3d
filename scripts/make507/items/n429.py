# 429 홀리의 이중 타원 회전 기관 — 가운데 축으로 도는 길쭉한(두 끝) 기어 둘이 서로 물려 반대로 돈다.
# 맞물린 곳의 반지름이 바뀌어 한 바퀴에 빨라졌다 느려졌다를 두 번 한다(책의 증기 피스톤 둘).
# 설계표: docs/mm507-sheets/429.md (피치 곡선 r(φ) = 2ab / ((a + b) − (a − b)·cos 2φ), a : b = 0.62 : 0.46, 이 22개, 축 거리 a + b).
# 이 곡선은 초점으로 도는 타원의 각을 두 배로 늘린 꼴이라 같은 모양 둘이 축 거리 a + b 에서 정확히 굴러 맞물린다.
# 이는 곧은 랙(압력각 20°)을 피치 곡선 위로 미끄럼 없이 굴려 깎은 모양(창성) — 같은 랙으로 깎은 두 기어는 서로 맞물린다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 429
NAME = "홀리의 이중 타원 회전 기관"

DIST = 5 * STUD                  # 축 거리 40
AR, BR = 0.62, 0.46
A = DIST * AR / (AR + BR)        # 긴 반지름 22.96
B = DIST * BR / (AR + BR)        # 짧은 반지름 17.04
NZ = 22                          # 이 수(4k + 2: 긴 끝은 골, 옆은 이 → 같은 모양 둘이 맞물림)
BL = 0.12                        # 이 두께에서 뺀 틈(한쪽)
X1, X2 = -2 * STUD, 3 * STUD     # 11칸 빔 4번·9번 구멍


def r_of(phi):
    return 2 * A * B / ((A + B) - (A - B) * np.cos(2 * phi))


class Pitch:
    def __init__(self, n=6000):
        ph = np.linspace(0, 2 * math.pi, n, endpoint=False)
        r = r_of(ph)
        xy = np.c_[r * np.cos(ph), r * np.sin(ph)]
        c = np.vstack([xy, xy[:1]])
        seg = np.hypot(*np.diff(c, axis=0).T)
        self.s = np.concatenate([[0], np.cumsum(seg)])
        self.L = self.s[-1]
        self.c = c
        t = np.roll(xy, -1, 0) - np.roll(xy, 1, 0)
        ang = np.unwrap(np.arctan2(t[:, 1], t[:, 0]))
        self.tau = np.concatenate([ang, [ang[0] + 2 * math.pi]])

    def at(self, s):
        k, s0 = divmod(s, self.L)
        x = np.interp(s0, self.s, self.c[:, 0])
        y = np.interp(s0, self.s, self.c[:, 1])
        ta = np.interp(s0, self.s, self.tau) + 2 * math.pi * k
        return x, y, ta


@lru_cache(None)
def pitch():
    return Pitch()


def module():
    return pitch().L / NZ / math.pi


@lru_cache(None)
def gear_body():
    """피치 곡선을 이끝(+1 모듈)까지 부풀린 판에서, 피치 곡선 위를 구르는 랙의 이(골을 파는 칼)가 지난 자리를 깎는다"""
    pc = pitch()
    m = module()
    p = math.pi * m
    tn = math.tan(math.radians(20))
    blank = Polygon(pc.c[:-1]).buffer(m, 32)
    cuts = []
    v0, v1 = -1.25 * m, 1.3 * m
    half = lambda v: (p / 2 + 2 * BL) / 2 + v * tn  # noqa: E731  — 칼 이 반폭(칼 이 두께 = 골 폭 = p/2 + 틈)
    for s in np.arange(0, pc.L, p / 48):
        x, y, ta = pc.at(s)
        tx, ty = math.cos(ta), math.sin(ta)
        nx, ny = ty, -tx                            # 반시계 곡선의 바깥 법선
        k0 = math.floor((s - 3 * p) / p)
        for k in range(k0, k0 + 7):
            u = k * p - s
            if abs(u) > 2.6 * p:
                continue
            pts = [(u - half(v0), v0), (u + half(v0), v0), (u + half(v1), v1), (u - half(v1), v1)]
            cuts.append(Polygon([(x + tx * a + nx * b, y + ty * a + ny * b) for a, b in pts]))
    return blank.difference(unary_union(cuts)).buffer(0)


def gear_plan():
    return gear_body().difference(P.cross_hole())


PARTS = [
    dict(file="429-oval-gear.stl", label="길쭉한(두 끝) 기어", count=2, make=lambda: CM.layers([(gear_plan(), 0, T)]), probe=None),
]


# ── 움직임 ─────────────────────────────────────────────
@lru_cache(None)
def motion(n=3600):
    """왼쪽 기어 각 θ1(반시계, 0 = 긴 끝이 오른쪽 기어를 봄) → 오른쪽 기어 각 θ2(시계로 돎).
    맞닿는 점: 왼쪽 로컬 각 −θ1(반지름 r1), 오른쪽 로컬 각 180° − θ2. 굴림: dθ2 = −r1 / (축 거리 − r1)·dθ1"""
    th1 = np.linspace(0, 2 * math.pi, n + 1)
    r1 = r_of(-th1)
    w = -r1 / (DIST - r1)
    th2 = np.concatenate([[0.0], np.cumsum((w[1:] + w[:-1]) / 2 * np.diff(th1))]) + math.pi / 2
    return th1, th2, w


def place(g, x, ang):
    return mv(rot(g, math.degrees(ang), 0, 0), x, 0)


GUIDE = dict(
    principle="두 기어는 긴 끝이 둘인 길쭉한 모양이고 가운데 축으로 돌아요. 한쪽을 고르게 돌리면 맞물린 곳이 긴 끝일 때는 상대를 빨리, 짧은 옆일 때는 "
              "천천히 돌려요. 그래서 다른 쪽 기어는 한 바퀴에 빨라졌다 느려졌다를 두 번 해요. 책에서는 두 기어 사이로 들어온 증기가 긴 끝을 밀어 둘을 반대로 돌려요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam11", 1, "가로 빔"), ("pin", 2), ("axle4", 2), ("bush", 3), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세우고, 11칸 빔(자홍)을 가로로 대어 빔 1번·11번 구멍을 틀 왼변·오른변 가운데(4번) 구멍에 핀(검정)으로 달아요. 빔 구멍은 왼쪽부터 1~11번이에요.",
        "4칸 축(검정) 두 개를 뒤에서 부시 → 빔 4번 구멍, 부시 → 빔 9번 구멍으로 꽂아요. 두 축 사이는 40 mm(5칸)예요.",
        "4번 축에 길쭉한 기어를 긴 끝이 오른쪽을 보게 끼우고, 9번 축에 다른 기어를 긴 끝이 위를 보게 끼워 왼쪽 기어의 긴 끝(골)이 오른쪽 기어의 옆(이)에 물리게 해요.",
        "9번 축 앞에 부시, 4번 축 앞에 12이 기어(검정) 손잡이를 끼워요.",
        "손잡이를 고르게 돌리며 오른쪽 기어가 빨라지고 느려지는 때를 봐요.",
    ],
    ask=["오른쪽 기어가 가장 빠를 때, 왼쪽 기어의 긴 끝은 어디를 보고 있나요?",
         "왼쪽을 한 바퀴 돌리는 동안 오른쪽은 몇 번 빨라지나요? 그래도 한 바퀴 다 돌고 나면 둘이 돈 바퀴 수가 같은 까닭은?"],
    note="같은 기어 두 개를 넓은 면을 바닥에 두고 지지대 없이 뽑아요. 이 모듈이 1.8 mm 쯤이라 0.2 mm 층이면 충분해요.",
    common=[],
    simplify=["책은 증기 기관이라 두 피스톤(기어)이 몸통 속에서 증기에 밀려 돌아요. 여기서는 증기·몸통·패킹 없이 서로 물린 두 기어의 움직임만 보여요(손잡이로 돌림).",
              f"책 설계의 비(긴 반지름 : 짧은 반지름 = 0.62 : 0.46)와 이 수 22개는 그대로 두고, 축 거리를 레고 구멍 5칸(40 mm)에 맞췄어요(긴 반지름 {A:.2f}, 짧은 반지름 {B:.2f}).",
              "판화의 긴 끝 각(약 62°)은 이런 모양의 기어에서는 나올 수 없어 설계표처럼 두 긴 끝이 나란한 자세를 기준으로 했어요.",
              "손잡이(12이 기어)와 받침(틀·빔)은 책에 없는 것을 더했어요."],
)


# ── 그림 ─────────────────────────────────────────────
def _scene(f, i, title):
    th1, th2, w = motion()
    fr, bot, left, right, top = frame(11, 7, -40 - X1, -24)
    f.lego(fr, "frame7x11", 0.3, 0.9, dash="4 2")
    g, pts = beam(11, -40 - X1, 0)
    f.lego(g, "beam11", 0.45, 0.9, dash="4 2")
    f.printed(place(gear_plan(), 0, th1[i]), 0.95)
    f.printed(place(gear_plan(), DIST, th2[i]), 0.95, "hp2")
    f.axle(0, 0, math.degrees(th1[i]), key="axle4")
    f.axle(DIST, 0, math.degrees(th2[i]), key="axle4")
    for x, a, deg in ((0, th1[i], 1), (DIST, th2[i], 1)):
        f.line(x, 0, x + (A - 4) * math.cos(a), (A - 4) * math.sin(a), "arr", m1=True)
    f.arc_arrow(0, 0, 9, 200, 280)
    f.arc_arrow(DIST, 0, 9, 340, 260)
    hole_numbers(f, pts, dy=-28.5)
    Xp, _ = f.xy(DIST / 2, 0)
    f.text(Xp, f.oy + f.s * 38, title, "t", px=True)
    f.text(Xp, f.oy + f.s * 38 + 18, f"오른쪽 빠르기 = 왼쪽의 {abs(w[i]):.2f}배", "s", px=True)


def draw():
    out = []
    m = module()
    f = Fig(820, 480)
    f.text(20, 32, "429 길쭉한(두 끝) 기어 — 같은 것 2개 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(250, 230, 5.0)
    f.printed(gear_plan())
    cross_mark(f, 0, 0)
    f.polyline([tuple(q) for q in pitch().c], C["red"], 0.8, dash="3 3")
    f.dimension(-A, -B - 6, A, -B - 6, f"피치 곡선 긴 지름 {2 * A:.1f}", (0, 15))
    f.dimension(A + 5, -B, A + 5, B, f"짧은 지름 {2 * B:.1f}", (40, 4))
    f.label(A + 0.5, 0, 34, 26, "긴 끝 = 이 골", "start")
    f.label(0, B + 0.6, 12, 30, "옆 = 이", "start")
    notes(f, 400, [
        f"이 {NZ}개, 모듈 {m:.2f}(피치 곡선 둘레 {pitch().L:.1f} = {NZ} × π × 모듈). 빨간 점선 = 피치 곡선 r = 2ab / ((a + b) − (a − b)·cos 2φ).",
        f"같은 모양 둘이 축 거리 {DIST:.0f} mm(= 긴 반지름 + 짧은 반지름)에서 굴러 맞물려요. 이는 곧은 랙을 피치 곡선 위로 굴려 깎은 모양이에요.",
        "십자 구멍 = 가운데(긴 지름과 짧은 지름이 만나는 곳). 뽑기: 눕혀서, 지지대 없음.",
    ])
    out.append(f.save("429-parts.svg", "429 홀리의 이중 타원 회전 기관 부품 그림"))

    th1, th2, w = motion()
    f = Fig(860, 640)
    f.text(20, 32, "429 조립 — 앞에서 본 모습(뒤판·빔은 흐리게). 화살표 = 긴 끝 방향", "h", "start", px=True)
    i_fast = int(np.argmax(np.abs(w[:900])))
    i_slow = int(np.argmin(np.abs(w[:900])))
    f.at(120, 220, 3.3)
    _scene(f, i_fast, "왼쪽 긴 끝이 맞물림: 오른쪽 빠름")
    f.at(540, 220, 3.3)
    _scene(f, i_slow, "왼쪽 옆이 맞물림: 오른쪽 느림")
    y = notes(f, 390, [
        "층(뒤 → 앞): 7×11 뒤판 → 11칸 가로 빔(1번·11번을 뒤판 왼변·오른변에 핀) → 두 기어(4번·9번 구멍) → 앞 부시·12이 기어 손잡이.",
        f"왼쪽을 고르게 돌리면 오른쪽은 반대로 돌며 빠르기가 왼쪽의 {abs(w).min():.2f}배 ~ {abs(w).max():.2f}배 사이를 한 바퀴에 두 번 오가요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "길쭉한 기어", "2개", gear_plan())])
    out.append(f.save("429-assembly.svg", "429 홀리의 이중 타원 회전 기관 조립 그림"))
    return out


def check():
    g = gear_body()
    th1, th2, w = motion()
    # 굴림이 맞는지: 맞닿는 점의 오른쪽 반지름 = 축 거리 − 왼쪽 반지름
    r2 = r_of(math.pi - th2)
    roll_err = float(np.max(np.abs(r2 - (DIST - r_of(-th1)))))
    close = th2[-1] - th2[0]
    ov, dmin, dmax = 0.0, 9e9, 0.0
    for i in range(0, 1800, 3):
        a = place(g, 0, th1[i] + 0.0)
        b = place(g, DIST, th2[i])
        ov = max(ov, a.intersection(b).area)
        d = a.distance(b)
        dmin, dmax = min(dmin, d), max(dmax, d)
    # 헐거움: 오른쪽 기어를 제자리에서 돌려 본 폭(도)
    loose = []
    for i in range(0, 1800, 150):
        a = place(g, 0, th1[i])
        free = [d for d in np.arange(-3, 3.001, 0.1) if place(g, DIST, th2[i] + math.radians(d)).intersection(a).area <= 1e-6]
        loose.append(max(free) - min(free) if free else -1)
    teeth = len(polys(g.difference(Polygon(pitch().c[:-1]).buffer(0.3))))
    m = module()
    tip = min(g.difference(Polygon(pitch().c[:-1]).buffer(0.75 * m)).geoms, key=lambda q: q.area).area if teeth else 0
    aw = np.abs(w[:-1])
    peaks = int(np.sum((aw >= np.roll(aw, 1)) & (aw > np.roll(aw, -1))))
    w_hole = g.buffer(0).exterior.distance(P.cross_hole().exterior)
    return [
        ("두 기어가 정확히 굴러 맞물림(맞닿는 점 반지름 합 = 축 거리)", roll_err < 0.02, f"어긋남 최대 {roll_err:.4f} mm (축 거리 {DIST:.0f})"),
        ("왼쪽 한 바퀴 → 오른쪽 반대로 한 바퀴", abs(abs(close) - 2 * math.pi) < 1e-3, f"오른쪽 {math.degrees(close):.2f}°"),
        ("반 바퀴(두 끝이 같아 나머지 반도 같음, 600 자세) 겹침 없음", ov < 1e-4, f"겹친 넓이 최대 {ov:.5f} mm²"),
        ("가장 가까운 거리(물림 틈)", 0.03 <= dmin and dmax <= 0.6, f"{dmin:.3f}~{dmax:.3f} mm"),
        ("늘 물려 있음(헐거움)", min(loose) >= 0 and max(loose) < 5, f"오른쪽 기어 헐거움 {min(loose):.1f}~{max(loose):.1f}°"),
        ("빠르기 비 바뀜(가장 느림 ~ 가장 빠름)", abs(abs(w).min() - B / A) < 0.01 and abs(abs(w).max() - A / B) < 0.01,
         f"{abs(w).min():.3f} ~ {abs(w).max():.3f} 배(= 짧은 / 긴 반지름 {B / A:.3f} ~ {A / B:.3f}), 한 바퀴에 빨라짐 {peaks}번"),
        ("이 수 / 이끝이 남음", teeth == NZ and tip > 0.3, f"{teeth}개, 가장 작은 이끝 조각 {tip:.2f} mm²"),
        ("살 두께: 십자 구멍 둘레", w_hole >= 2.0, f"{w_hole:.2f} mm (모듈 {m:.2f})"),
    ]
