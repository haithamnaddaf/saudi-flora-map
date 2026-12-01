"""Construct three original, deterministic whole-plant illustrations in Z-up space."""

import math
import random
from pathlib import Path

import numpy as np

from meshkit import Mesh, unit


OUTPUT = Path(__file__).resolve().parents[2] / 'public' / 'plant-view' / 'models'
TAU = math.tau
UP = np.array((0., 0., 1.))


def v(x, y, z):
    return np.array((x, y, z), dtype=float)


def polar(angle, length=1, height=0):
    return v(length * math.cos(angle), length * math.sin(angle), height)


def mix(a, b, t):
    return a + (b - a) * t


def shade(color, factor):
    return tuple(round(min(255, c * factor)) for c in color)


def woody_axis(m, points, radii, color, sides):
    """Smooth the axis while retaining exact junctions where daughter limbs attach."""
    path, widths = [], []
    for i in range(len(points) - 1):
        a, b = points[i:i+2]
        before = points[max(0, i-1)]
        after = points[min(len(points)-1, i+2)]
        middle = .5 * (a+b) + ((b-before) - (after-a)) / 16
        path.extend((a, middle))
        widths.extend((radii[i], (radii[i]+radii[i+1])*.5))
    m.tube(path+[points[-1]], widths+[radii[-1]], color, sides)


def limb(m, a, b, base, tip, color, rng, *, arch=0., swing=0., sides=7):
    """Trace a bent woody axis, return the points for attaching smaller branches."""
    axis = b - a
    sideways = unit(v(-axis[1], axis[0], 0), (1, 0, 0))
    kink = rng.uniform(-.42, .42) * swing
    p = mix(a, b, .36) + UP * arch * .76 + sideways * (swing + kink)
    q = mix(a, b, .72) + UP * arch + sideways * (swing * .6 - kink)
    path, radii = [a, p, q, b], [base, base * .73 + tip * .27, base * .32 + tip * .68, tip]
    if base > .022:
        woody_axis(m, path, radii, color, sides)
    else:
        m.tube(path, radii, color, sides)
    return a, p, q, b


def palm():
    m, rng = Mesh(), random.Random(2361)
    height = 3.86
    trunk_palette = [(126, 103, 77), (144, 121, 88), (118, 99, 79), (150, 129, 98)]
    leaves = [(88, 121, 94), (99, 131, 105), (109, 138, 109), (81, 114, 88),
              (112, 140, 106), (103, 129, 94), (87, 117, 94)]
    def center(z):
        t = z / height
        return v(.13 * math.sin(2.6 * t) - .075 * t, .14 * t**1.3, z)

    def radius(z):
        t = z / height
        return .186 + .068 * math.exp(-11 * t) + .032 * t**3 + .012 * math.sin(9 * t)

    # Leaf-base scars spiral around the stem as old fronds drop away.
    stem_n = 14
    stem = [center(z) for z in np.linspace(0, height, stem_n)]
    m.tube(stem, [radius(p[2]) for p in stem], trunk_palette[0], 17)
    for row in range(28):
        z = .105 + row * .135
        for k in range(9):
            phi = TAU * (k / 9 + row * .057) + rng.uniform(-.035, .035)
            t = z / height
            out, side = polar(phi), polar(phi + math.pi / 2)
            c = center(z) + radius(z) * out
            width = (.073 + .014 * t) * rng.uniform(.89, 1.09)
            rim = .018 + .033 * t**2
            points = [c - UP * .055, c - side * width + UP * .022,
                      c + out * rim + UP * .046, c + side * width + UP * .018,
                      c + UP * (.069 + .022 * t)]
            col = rng.choice(trunk_palette)
            m.surface(points, [(0, 2, 1), (0, 3, 2), (1, 2, 4), (2, 3, 4)],
                      [shade(col, .82), col, shade(col, 1.12), col, shade(col, 1.04)])

    # Fronds form an outer drooping skirt and progressively more upright inner whorls.
    tiers = [(8, 2.42, .48, -.48), (10, 2.27, .79, .1),
             (8, 1.97, .96, .83), (4, 1.48, .7, 1.5)]
    for tier, (count, extension, arch, end_height) in enumerate(tiers):
        for i in range(count):
            phi = TAU * i / count + tier * 2.395 + rng.uniform(-.1, .1)
            reach = extension * rng.uniform(.87, 1.1)
            rise = arch * rng.uniform(.87, 1.14)
            end = end_height + rng.uniform(-.14, .14)
            sweep = rng.uniform(-.25, .25)
            z0 = height - .15 + tier * .092 + rng.uniform(-.04, .04)
            stem_center = center(z0)
            def rachis(t):
                a = phi + sweep * t**1.45
                return stem_center + polar(a, .10 + reach*t, end*t + rise*math.sin(math.pi*t))
            points = [rachis(t) for t in np.linspace(0, 1, 10)]
            shaft = (155, 142, 90) if tier < 2 else (141, 151, 92)
            m.tube(points, [(.036 * (1 - t)**.84 + .004) for t in np.linspace(0, 1, 10)], shaft, 5)
            col = leaves[(tier + i + rng.randrange(3)) % len(leaves)]
            pairs = 19 if tier < 3 else 16
            for j in range(pairs):
                for sign in (-1, 1):
                    t = .105 + .87 * (j + .18 * sign + rng.uniform(-.13, .13)) / pairs
                    angle = phi + sweep * t
                    fwd, side = polar(angle), polar(angle + math.pi / 2)
                    axis = unit(rachis(min(1, t+.015)) - rachis(max(0, t-.015)))
                    size = (.31 + .24 * math.sin(math.pi*t)) * (1 - .79 * t**2)
                    size *= (1 - .08*tier) * rng.uniform(.91, 1.07)
                    origin = rachis(t) + side * (.011 * sign)
                    tip = origin + (side * sign * .88 + axis * (.45 + .26 * t)
                                    + UP * (.16 + .09 * tier - .24 * t)) * size
                    normal = unit(UP + side * (.21 * sign) - fwd * .1)
                    width = (.056 - .025 * t) * (1 - .05 * tier)
                    m.leaf(origin, tip, width, col if j % 4 else shade(col, 1.065),
                           bend=.052 * (1-t) - .011, normal=normal)

    # Separate date strands hang from compact bunches below the crown.
    for b, phi in enumerate((.13, 2.36, 4.65)):
        branch_start = center(height - .18) + polar(phi, .13)
        stalk = branch_start + polar(phi, rng.uniform(.4, .56), .08)
        knot = stalk + polar(phi + .12, .16, -.1)
        m.tube([branch_start, stalk, knot], [.045, .035, .027], (177, 126, 61), 6)
        for strand in range(8):
            a = phi + TAU * strand / 8 + rng.uniform(-.19, .19)
            spread = rng.uniform(.108, .195)
            shoulder = knot + polar(a, spread, -.11)
            bottom = shoulder + polar(a, .045, -rng.uniform(.26, .47))
            m.tube([knot, shoulder, bottom], [.013, .009, .003], (158, 115, 52), 4)
            for j in range(5):
                t = .06 + .19 * j + rng.uniform(-.025, .025)
                offset = a + .9 * (-1 if j % 2 else 1)
                fruit = mix(shoulder, bottom, t) + polar(offset, .026, -.022)
                colors = [(202, 136, 56), (216, 154, 61), (192, 116, 49), (224, 161, 73)]
                if b == 1:
                    colors = [(168, 93, 51), (185, 110, 48), (202, 125, 49)]
                m.ellipsoid(fruit, (.032, .031, .052), rng.choice(colors), 7, 4)
    return m


def acacia_cushion(m, c, rx, ry, h, angle, rng, tint):
    """A fine, scalloped spray of foliage, with a lighter upper surface."""
    n = 12
    e, s = polar(angle), polar(angle + math.pi/2)
    angles = [(TAU*i/n + rng.uniform(-.12, .12)) for i in range(n)]
    profile = [rng.uniform(.78, 1.16) for _ in range(n)]
    vertices, colors, faces = [c-UP*h*.72], [shade(tint, .72)], []
    for radius, z, light in ((.76, -.44, .85), (1, -.02, .98), (.7, .53, 1.055)):
        for j, theta in enumerate(angles):
            r = radius * profile[j] * rng.uniform(.93, 1.07)
            vertices.append(c + e * (rx*r*math.cos(theta)) + s * (ry*r*math.sin(theta))
                            + UP*h*(z+rng.uniform(-.28, .28)))
            colors.append(shade(tint, light*rng.uniform(.95, 1.06)))
    vertices.append(c + UP*h*.77 + e*rx*.08)
    colors.append(shade(tint, 1.07))
    for j in range(n):
        k = (j+1) % n
        faces.append((0, 1+k, 1+j))
        for r in range(2):
            lo = 1 + r*n
            faces.append((lo+j, lo+k, lo+k+n, lo+j+n))
        faces.append((1+2*n+j, 1+2*n+k, len(vertices)-1))
    # Small paired pinnae project through the edge of each dense foliage spray.
    # These break its silhouette and let light through the outermost leaves.
    for j in range(0, n, 3):
        theta = angles[j]
        direction = e*math.cos(theta)+s*math.sin(theta)
        pd = e*-math.sin(theta)+s*math.cos(theta)
        base = vertices[1+n+j]
        extension = direction*rng.uniform(.075,.145) + UP*rng.uniform(-.045,.022)
        slender = pd * rng.uniform(.014,.022)
        offset = len(vertices)
        vertices.extend([base, base+.45*extension, base+.83*extension,
                         base+.92*extension+slender, base+.55*extension+slender,
                         base+.84*extension-slender, base+.49*extension-slender,
                         base+1.16*extension])
        faces.extend(tuple(offset+k for k in f) for f in ((0,1,4),(1,2,3),(1,6,0),
                                                         (2,5,1),(2,7,3),(2,5,7)))
        colors.extend([shade(tint,rng.uniform(.92,1.1)) for _ in range(8)])
    m.surface(vertices, faces, colors)


def acacia_spray(m, start, angle, rng):
    along, side = polar(angle), polar(angle+math.pi/2)
    length = rng.uniform(.18, .28)
    finish = start + along*length + UP*rng.uniform(-.025, .05)
    m.tube([start, finish], [.004, .0013], (113, 131, 81), 3)
    for j in range(4):
        t = .15 + j*.20
        for sign in (-1, 1):
            a = mix(start, finish, t)
            b = a + (side*sign*.95 + along*.5) * ((1.1-.50*t)*length*.55) + UP*.015
            leaf_axis = b-a
            vside = unit(v(-leaf_axis[1], leaf_axis[0], 0))
            for k in range(4):
                point = a + leaf_axis*(.10+k*.22)
                for edge in (-1, 1):
                    tip = point+(vside*edge + unit(leaf_axis)*.55)*.030
                    middle = mix(point, tip, .49)
                    width = unit(leaf_axis)*.006
                    m.face([point, middle-width, tip, middle+width], (124, 148, 88))


def acacia():
    m, rng = Mesh(), random.Random(817)
    bark = [(99, 89, 76), (113, 101, 82), (128, 111, 87), (122, 112, 93)]
    leaves = [(94, 130, 75), (108, 141, 78), (119, 145, 77), (106, 136, 73),
              (127, 149, 84), (97, 131, 84), (119, 143, 80)]
    trunk = [v(0, 0, 0),v(-.025,.035,.31),v(.04,.045,.77),v(.13,.02,1.12),v(.105,-.04,1.50),v(.22,-.08,1.76)]
    widths = [.225,.187,.151,.142,.12,.085]
    woody_axis(m,trunk,widths,bark[0],11)
    for k in range(8):
        for j in (0,1,2):
            angle = .36 + k*TAU/8 + .07*j
            a,b = trunk[j:j+2]
            low = mix(a,b,.1) + polar(angle,widths[j]*.992)
            mid = mix(a,b,.43) + polar(angle+.039,(widths[j]*.57+widths[j+1]*.43)*.997)
            high = mix(a,b,.85) + polar(angle-.015,(widths[j]*.15+widths[j+1]*.85)*.998)
            m.tube([low,mid,high],[.002,.006,.002],(84,77,67),4)
    for i in range(5):
        angle = TAU * i / 5 + rng.uniform(-.35, .35)
        m.tube([polar(angle,.34,.012),polar(angle,.19,.055),polar(angle,.1,.24)],
               [.014,.052,.065], bark[0], 7)

    terminals = []
    # Primary limbs fan from different levels of the trunk into a broad, broken table.
    scaffolds = [(.14,1.80,2.60,2),(1.04,1.48,2.82,3),(2.09,1.84,2.66,2),
                 (2.93,1.65,2.93,3),(3.83,1.53,2.71,4),(4.74,1.71,2.88,4),
                 (5.62,1.34,2.91,5),(.73,.52,3.10,4),(3.86,.58,3.14,5)]
    for index, (angle, reach, height, start_index) in enumerate(scaffolds):
        k = -1 if index % 2 else 1
        start = trunk[start_index]
        tip = polar(angle, reach, height)
        side = polar(angle + math.pi/2)
        p = mix(start,tip,.33) - UP*.24 + side*(.19*k)
        q = mix(start,tip,.72) + UP*.03 + side*(.07*k)
        caliber = .112 if index < 7 else .074
        woody_axis(m,[start,p,q,tip],[caliber,caliber*.82,caliber*.50,.027],rng.choice(bark[:2]),9)
        for j, (attach, offset) in enumerate(((p,-.46),(q,.66),(q,-.70),(tip,.25))):
            target_a = angle + offset + rng.uniform(-.15,.15)
            r = (.75 if j == 0 else .63) + rng.uniform(-.13,.22)
            goal = attach + polar(target_a,r)
            r_end = math.hypot(goal[0],goal[1])
            goal[2] = 3.22 - .063*r_end*r_end + rng.uniform(-.10,.15)
            sec = limb(m, attach,goal,.051 if j==0 else .034,.012,rng.choice(bark[1:]),rng,
                       swing=rng.uniform(-.15,.15),arch=-.09,sides=6)
            for branch in range(3):
                a = sec[2] if branch != 1 else sec[3]
                heading = target_a + (branch-1)*1.18 + rng.uniform(-.32,.32)
                b = a + polar(heading,rng.uniform(.28,.55),rng.uniform(.10,.25))
                limb(m,a,b,.015,.0045,bark[3],rng,arch=-.05,swing=.045*k,sides=5)
                terminals.append((b,heading))

    for i, (b, angle) in enumerate(terminals):
        tint = rng.choice(leaves)
        for j in range(3):
            heading = angle + (j-1)*1.57 + rng.uniform(-.52,.52)
            r = rng.uniform(.09,.25)
            offset = polar(heading,r,rng.uniform(-.055,.1))
            acacia_cushion(m,b+offset,rng.uniform(.235,.425),rng.uniform(.19,.32),
                           rng.uniform(.105,.165),heading,rng,tint)
        if i % 3 == 0:
            acacia_spray(m,b+polar(angle,.34,-.008),angle+rng.uniform(-.45,.45),rng)
        if i % 9 == 0:
            # The tightly coiled pods hang close to the fine, outer twigs.
            for j in range(2):
                origin = b + polar(angle+.6*j,.08+.11*j,-.06)
                e,s = polar(angle), polar(angle+math.pi/2)
                coil = [origin]
                coils = rng.uniform(1.38,2.05)
                for f in np.linspace(0,1,15):
                    t = TAU*coils*f
                    coil.append(origin + e*(.038*math.sin(t)) + s*(.031*math.cos(t))
                                - UP*(.052+.125*f))
                m.tube(coil,[.002]+[.010]*14+[.006],(165, 146, 95),4)
    return m


def mangrove_leaf(m, a, b, width, col, roll):
    # Opposite, elliptical, leathery blades; a paler lower face is visible during orbit.
    axis = unit(b-a)
    side = unit(v(-axis[1],axis[0],0), (1,0,0))
    top = unit(np.cross(axis,side))
    side = side*math.cos(roll) + top*math.sin(roll)
    top = unit(np.cross(axis,side))
    p, q = mix(a,b,.32), mix(a,b,.68)
    p += UP*.013
    q += UP*.009
    l1,r1 = p+side*width*.45, p-side*width*.45
    l2,r2 = q+side*width*.50, q-side*width*.50
    points=[a,l1,p+top*width*.10,r1,l2,q+top*width*.12,r2,b]
    faces=[(0,2,1),(0,3,2),(1,2,5,4),(2,3,6,5),(4,5,7),(5,6,7)]
    m.surface(points,faces,[col,shade(col,.96),shade(col,1.10),col,shade(col,.96),shade(col,1.08),col,col])
    # Closed across the margin. A small separation avoids coincident top and bottom faces.
    m0 = (a+b)*.50 - top*width*.025
    underside = tuple(round(.42*x+.58*y) for x,y in zip(col,(167,176,147)))
    points = [a,r1,r2,b,l2,l1,m0]
    faces = [(i,6,(i+1)%6) for i in range(6)]
    m.surface(points,faces,underside)


def mangrove():
    m, rng = Mesh(), random.Random(22945)
    gray = [(130,125,105), (140,133,112), (120,119,102), (148,137,113)]
    green = [(74,113,74),(83,121,79),(97,129,81),(88,124,83),(106,136,88),
             (83,117,76),(102,134,86),(81,117,84)]
    base = [v(0,0,0),v(.01,-.03,.27),v(-.065,.0,.57),v(-.16,.065,.89),v(-.13,.03,1.19)]
    woody_axis(m,base,[.16,.141,.122,.103,.069],gray[0],11)

    # The respiratory roots stand separately around the base, projecting from below ground.
    for j in range(83):
        angle = rng.uniform(0,TAU)
        extent = (.14+.86 * rng.random()**.64) * (1.32+.22*math.sin(3*angle+.3))
        a = polar(angle,extent)
        a[0] *= 1.13
        b = a + polar(angle+.85,rng.uniform(.0,.024),.0)
        height = rng.uniform(.085,.245) * (1.16-.21*extent/1.6)
        width = rng.uniform(.013,.025)
        m.tube([a,b+UP*(.33*height),b+UP*(.86*height),b+UP*height],
               [width,width*.85,width*.55,width*.18],rng.choice(gray),5)

    def shoot(a, heading, length, lift):
        end = a + polar(heading,length,lift)
        mid = mix(a,end,.54) + polar(heading+1.25,.04,.025)
        m.tube([a,mid,end],[.012,.007,.0026],(133,143,105),4)
        pairs = rng.choice((3,4,4,5))
        for j in range(pairs):
            t = .14 + j*.77/(pairs-1)
            pivot = mix(a,mid,t/.54) if t<.54 else mix(mid,end,(t-.54)/.46)
            pairangle = heading + (1.11 if j%2==0 else .59) + rng.uniform(-.26,.26)
            for sign in (-1,1):
                az = pairangle if sign>0 else pairangle+math.pi
                # Each opposite pair rotates about the shoot. The blades tip toward the light.
                extension = rng.uniform(.145,.24) * (1.08-.22*t)
                step = polar(az,extension,rng.uniform(-.066,.092)) + polar(heading,extension*.25,.01)
                leafbase = pivot + step*.037
                mangrove_leaf(m,leafbase,pivot+step,rng.uniform(.070,.105)*(1-.1*t),
                              rng.choice(green),rng.uniform(-.58,.58))

    frameworks = [(.23,.87,1.42,1),(1.24,.82,1.66,2),(2.07,.87,1.49,2),
                  (3.13,.87,1.5,2),(4.14,.88,1.58,3),(5.25,1.0,1.38,1),
                  (2.25,.40,1.9,3),(.03,.33,1.98,4)]
    for i,(angle,r,height,idx) in enumerate(frameworks):
        a,b=base[idx],polar(angle,r,height)
        path=limb(m,a,b,.071 if idx<3 else .06,.026,gray[i%4],rng,arch=-.13,
                  swing=rng.uniform(-.17,.17),sides=8)
        for j in range(3):
            az = angle + (j-1)*.95 + rng.uniform(-.24,.24)
            begin = path[2] if j!=1 else path[3]
            end = begin + polar(az,rng.uniform(.32,.62),rng.uniform(.23,.47))
            branch=limb(m,begin,end,.029,.012,rng.choice(gray),rng,
                        arch=-.07,swing=rng.uniform(-.08,.08),sides=6)
            for k in range(3):
                tip_az = az + (k-1)*1.08 + rng.uniform(-.23,.23)
                begin = branch[2] if k!=1 else branch[3]
                d = math.hypot(begin[0],begin[1])
                aim = max(.02,.30 - .16*d) + rng.uniform(-.12,.15)
                tip=begin+polar(tip_az,rng.uniform(.18,.35),aim)
                twig=limb(m,begin,tip,.012,.005,(143,144,115),rng,arch=.025,swing=.027,sides=5)
                for s in range(2):
                    shoot(twig[2+s],tip_az + (-.78 if s==0 else .63) + rng.uniform(-.5,.5),
                          rng.uniform(.20,.35),rng.uniform(.08,.26))
                if (i+j+k)%2==0:
                    shoot(twig[1],tip_az+rng.choice((-1.65,1.65)),rng.uniform(.19,.31),rng.uniform(.12,.28))
    return m


if __name__ == '__main__':
    for name, title, build in [('palm','Phoenix dactylifera',palm),
                               ('acacia','Vachellia tortilis',acacia),
                               ('mangrove','Avicennia marina',mangrove)]:
        mesh=build()
        path=mesh.save(OUTPUT / (name+'.glb'),title)
        dimensions=np.ptp(mesh.positions,axis=0)
        print(f'{name}: {len(mesh.positions):,} vertices, {len(mesh.triangles):,} triangles, '
              f'{path.stat().st_size:,} bytes, author-space extents {dimensions.round(2)}')
