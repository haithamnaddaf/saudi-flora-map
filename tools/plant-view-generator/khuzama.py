"""Build Siwar's wild خزامى (Horwoodia dicksoniae) in flower and fruit.

The featured photograph supplies the radiating habit. Photographs 2 and 3
show the four veined petals and buds; photograph 4 shows the winged fruits.
Authoring is Z-up. Colours and relief are baked into one freely orbitable mesh.
"""
import math
import random
from pathlib import Path

import numpy as np

from meshkit import Mesh, unit


OUTPUT = Path(__file__).resolve().parents[2] / "public/plant-view/models/khuzama.glb"
UP = np.array((0., 0., 1.))
TAU = math.tau
GOLDEN_ANGLE = math.pi * (3 - math.sqrt(5))


def horizontal(angle):
    return np.array((math.cos(angle), math.sin(angle), 0.))


def axes(normal):
    ref = (0., 1., 0.) if abs(normal[2]) > .9 else UP
    right = unit(np.cross(ref, normal))
    return right, np.cross(normal, right)


def grid_faces(rows, columns):
    faces = []
    for row in range(rows - 1):
        for col in range(columns - 1):
            i = row * columns + col
            faces.append((i, i + columns, i + columns + 1, i + 1))
    return faces


def leaf(mesh, base, azimuth, length, breadth, slope, mature, rng):
    """A grey-green, lyrate lower leaf or a smaller, more upright upper one."""
    outward = horizontal(azimuth)
    side = np.cross(UP, outward)
    twist = rng.uniform(-.48, .48)
    swing = rng.uniform(-.11, .11)
    ridge = rng.uniform(.07, .14)
    tone = np.array((78., 105., 83.)) + [rng.uniform(-5, 19), rng.uniform(-4, 11), rng.uniform(-5, 12)]
    petiole = base + length * (.18 * outward + UP * .13)
    mesh.tube([base, petiole], [length * .021, length * .014], '#87987b', sides=5)
    # Successive wide lobes and narrow sinuses lead into one larger terminal lobe.
    rows = [(0., .036), (.09, .17), (.16, .50), (.20, .57), (.27, .24),
            (.35, .69), (.40, .73), (.465, .34), (.53, .87), (.58, .88),
            (.65, .52), (.72, .91), (.78, 1.), (.87, .80), (.94, .41), (1., .028)]
    cross_section = (-1., -.15, 0., .15, 1.)
    vertices, colors = [], []
    lean = rng.uniform(.11, .28)
    for t, profile in rows:
        width = profile if mature else .34 * profile + .66 * math.sin(math.pi * t) ** .76 + .018
        center = petiole + length * (t * outward + side * swing * t*t
                                    + UP * (slope * t + lean * math.sin(math.pi * t)))
        across = unit(side + UP * twist * (.22 + .78*t))
        for u in cross_section:
            irregular = 1 + .075*math.sin(18*t + (2 if u > 0 else 0))
            # The two sides of a lobe meet the stem at slightly different heights.
            taper = math.sin(math.pi*t)
            swept = .115*abs(u)*math.sin(8*math.pi*t + .4*u) * taper
            point = center + breadth*(across*u*width*irregular + outward*swept)
            point += UP*breadth*(ridge*(1 - abs(u))*width + .11*u*u*math.sin(12*t+u)*width)
            vertices.append(point)
            light = 14 * abs(u)**3 + 23 * math.exp(-(u/.058)**2) - 11*math.exp(-((abs(u)-.22)/.25)**2)
            colors.append(tone + light + 5*math.sin(t*22 + u*3) + 5*t)
    mesh.surface(vertices, grid_faces(len(rows), len(cross_section)), colors)


def capsule(mesh, base, direction, length, width, ripeness, rng):
    """Fused-looking, slightly angular, four-sepalled floral bud or calyx."""
    axis = unit(direction)
    right, across = axes(axis)
    phase = rng.uniform(0, TAU)
    vertices, colors, faces = [], [], []
    profiles = ((0., .26), (.30, .95), (.73, .92), (1., .18))
    sectors = 8
    dull = np.array((108., 103., 75.))*(1-ripeness) + np.array((88., 58., 68.))*ripeness
    for j, (h, spread) in enumerate(profiles):
        for k in range(sectors):
            a = phase + TAU*k/sectors
            relief = 1. if k % 2 else .83
            vertices.append(base + axis*length*h + width*spread*relief*(math.cos(a)*right + math.sin(a)*across))
            colors.append(dull + (15 if k%2 else -9) + h*13 + 4*math.sin(2.5*j+k))
            if j:
                i = (j-1)*sectors+k
                nxt = (j-1)*sectors + (k+1)%sectors
                faces.append((i, nxt, nxt+sectors, i+sectors))
    faces.append(tuple(range((len(profiles)-1)*sectors, len(profiles)*sectors)))
    mesh.surface(vertices, faces, colors)


def flower(mesh, base, direction, radius, rng, detail=False):
    axis = unit(direction)
    right, across = axes(axis)
    tube_length = radius*rng.uniform(.43, .61)
    capsule(mesh, base, axis, tube_length, radius*.18, .91, rng)
    center = base + axis*tube_length
    phase = rng.uniform(0, TAU)
    # Palette sampled from the featured specimen's frontal blossom in photo 2.
    lilac = np.array((187., 129., 211.)) + rng.uniform(-12, 13)
    throat = np.array((89., 34., 73.))
    profile = ((0., .042), (.14, .095), (.28, .21), (.46, .35), (.66, .423),
               (.80, .407), (.91, .285), (.976, .13), (1., .027))
    if detail:
        profile = tuple(sorted((*profile, (.37,.282), (.57,.399), (.73,.427), (.855,.369), (.948,.220), (.992,.072))))
    transverse = (-1., -.87, -.73, -.59, -.52, -.42, -.30, -.19, -.08, 0., .08, .19, .30, .42,
                  .52, .59, .73, .87, 1.) if detail else (-1., -.53, -.095, 0., .095, .53, 1.)
    for petal in range(4):
        a = phase + petal*math.pi/2 + rng.uniform(-.085, .085)
        out = math.cos(a)*right + math.sin(a)*across
        side = math.cos(a)*across - math.sin(a)*right
        reach = radius*rng.uniform(.88, 1.12)
        blade_width = rng.uniform(.73, .92)
        roll, sweep = rng.uniform(-.17, .23), rng.uniform(-.10, .10)
        curl = rng.uniform(-.16, .13)
        colour = lilac + rng.uniform(-8, 8)
        vertices, colors = [], []
        for t, width in profile:
            mid = reach*(out*t + side*(sweep*t*t) + axis*(.22*math.sin(math.pi*t) + curl*t**3))
            for u in transverse:
                across_petal = width*blade_width*u*(1 + .035*math.sin(9*t+u))
                cup = width*(.21*u*u + roll*u) + .055*math.sin(3.5*math.pi*u + 1.6*t)*width
                cup += .047*math.sin(10*t + 1.7*petal)*abs(u)**4*math.sin(math.pi*t)
                vertices.append(center + mid + reach*(side*across_petal + axis*cup))
                split = .41+.17*t
                veins = (.82*math.exp(-(u/.078)**2) + .68*math.exp(-((abs(u)-split)/.085)**2)
                         + .25*math.exp(-((abs(u)-.82)/.075)**2))
                veins *= (1-math.exp(-8*t))*(1-.60*t)
                blend = min(1., max(0., (t-.09)/.44))
                light = 12*t + 7*abs(u) - 49*veins + 7*math.sin(8*u + 3*t)
                colors.append(throat*(1-blend) + colour*blend + light)
        mesh.surface(vertices, grid_faces(len(profile), len(transverse)), colors)
    # Six tiny anthers surround a projecting, sometimes visible greenish stigma.
    mesh.ellipsoid(center+axis*radius*.033, np.full(3, radius*.10), '#574032', 7, 4)
    for k in range(6):
        a = phase + TAU*k/6
        h = (.12 if k in (1,4) else .178)*radius
        lean = right*math.cos(a) + across*math.sin(a)
        tangent = right*math.sin(a) - across*math.cos(a)
        anther = center + lean*radius*(.066 + .011*math.cos(2*a)) + axis*h
        points = [center+lean*radius*.032]
        for level, width in ((-.068,.011), (.016,.030)):
            ring = anther + (axis + lean*.25)*(level*radius)
            for n in range(6):
                phi = TAU*n/6
                points.append(ring + radius*width*(tangent*math.cos(phi) + lean*math.sin(phi)*.8))
        points.append(anther + (axis + .28*lean)*radius*.063)
        faces = []
        for n in range(6):
            nxt = (n+1)%6
            faces.extend(((0,1+nxt,1+n), (1+n,1+nxt,7+nxt,7+n), (7+n,7+nxt,13)))
        mesh.surface(points, faces, ['#dcdb93']*7 + ['#dac346']*6 + ['#f2dc75'])
    mesh.ellipsoid(center + .19*radius*axis, np.full(3, radius*.038), '#a9ae5e', 7, 4)


def fruit(mesh, base, azimuth, radius, maturity, rng):
    """Ridged, papery disc and a thick central seed, observed in photo 4."""
    facing = horizontal(azimuth)
    right = unit(np.cross(UP, facing) + UP*rng.uniform(-.34, .34))
    up = unit(UP + facing*rng.uniform(.08, .62))
    normal = unit(np.cross(right, up))
    right = unit(np.cross(up, normal))
    center = base - up*radius*.72
    sectors = 24
    phase = rng.uniform(0, TAU)
    sage = np.array((136., 145., 100.)) + maturity*np.array((46., 32., 40.))
    kernel = np.array((122., 138., 65.)) + maturity*np.array((45., 20., 24.))
    vertices, colors, faces = [], [], []
    # Build two surfaces around the thicker central seed and connect their rims.
    for face, sign in enumerate((1, -1)):
        offset = len(vertices)
        vertices.append(center + normal*sign*.23*radius)
        colors.append(kernel + 4)
        for row, r in enumerate((.23, .42, .48, .57, .91, 1.)):
            for k in range(sectors):
                a = TAU*k/sectors
                notch = .17*max(0, math.sin(a))**30 + .065*max(0, -math.sin(a))**28
                outline = (1 - notch) * (1 + .044*math.sin(3*a+phase) + .031*math.sin(7*a-phase))
                dx, dy = r*math.cos(a)*outline, r*math.sin(a)*outline
                fold = .09*dx*dy + .11*abs(dx)**2 + .038*r*math.cos(k*math.pi)
                thickness = np.interp(r, (0., .42, .53, 1.), (.24, .15, .030, .018))
                vertices.append(center + radius*(right*dx + up*dy*.93 + normal*(fold + sign*thickness)))
                color = kernel if row < 2 else (kernel+sage)*.5 if row == 2 else sage
                colors.append(color + (15 if k%2 else -11)*r + (10 if row==5 else 0))
                j = offset+1 + row*sectors+k
                nxt = offset+1 + row*sectors+(k+1)%sectors
                ring_face = (offset, j, nxt) if row==0 else (j-sectors, j, nxt, nxt-sectors)
                faces.append(ring_face if face==0 else tuple(reversed(ring_face)))
        if face == 0:
            front_rim = len(vertices)-sectors
        else:
            back_rim = len(vertices)-sectors
            for k in range(sectors):
                n = (k+1)%sectors
                faces.append((front_rim+k, back_rim+k, back_rim+n, front_rim+n))
    mesh.surface(vertices, faces, colors)


def raceme(mesh, start, direction, size, phase, blossoms, rng, front_flower=False):
    axis = unit(direction)
    right, across = axes(axis)
    length = size*rng.uniform(.099,.151)
    tip = start + axis*length
    mesh.tube([start, start + axis*length*.52, tip], [.0065*size,.0052*size,.0022*size],
              '#938775', sides=6)
    for k in range(blossoms):
        a = phase + GOLDEN_ANGLE*k + rng.uniform(-.22,.22)
        radial = math.cos(a)*right + math.sin(a)*across
        h = (k+.50)/(blossoms+2)
        at = start + axis*length*h
        target = unit(radial*.82 + axis*rng.uniform(.18,.88) + UP*.30)
        detail = front_flower and k==0
        if detail:
            target = unit((-.12, -.92, .39))
            radial = unit(target - axis*np.dot(target,axis))
        pedicel = (.023 + .018*(1-h))*size
        base = at + (radial*(1.27 if detail else .76)+axis*.26)*pedicel
        mesh.tube([at, base], [.0029*size,.0021*size], '#98927a', sides=5)
        radius = .048*size*(1.24 if detail else rng.uniform(.80,1.18))
        flower(mesh, base, target, radius, rng, detail)
    # Unopened dark-tipped buds occupy the apex above and between open flowers.
    for k in range(9):
        a = phase + GOLDEN_ANGLE*(blossoms+k)
        radial = math.cos(a)*right + math.sin(a)*across
        h = .50 + .49*k/9
        at = start + axis*length*h
        extent = (1.20-.65*k/9)*size
        base = at + radial*.011*extent
        mesh.tube([at, base], .0017*size, '#93856e', sides=4)
        capsule(mesh, base, axis + radial*rng.uniform(.59,1.68), .033*extent, .009*extent,
                rng.uniform(.31,.95), rng)


def shoot(mesh, base, reach, height, angle, phase, flowers, pods, rng, small=False, front_flower=False):
    outward = horizontal(angle)
    sideways = np.cross(UP, outward)
    curve = rng.uniform(-.20, .19)*reach
    def position(t):
        deviation = curve*math.sin(t*math.pi) + .03*reach*math.sin(t*math.pi*3+phase)*math.sin(t*math.pi)
        return (base + outward*reach*(.67*t + .33*math.sin(t*math.pi*.5))
                + sideways*deviation + UP*height*(.30*t + .70*t**1.48))

    stations = np.linspace(0., 1., 11)
    stem_radius = .0067 if small else .0107
    stem_color = rng.choice(('#8c907b', '#98977f', '#8c8874', '#898f7e'))
    mesh.tube([position(t) for t in stations], [stem_radius*(1-.58*t) for t in stations], stem_color, sides=8)
    count = 4 if small else rng.randrange(5, 8)
    for i in range(count):
        t = .07 + (.74 if small else .71)*(i/count) + rng.uniform(-.024,.025)
        size = (1-.57*t)*rng.uniform(.17,.26)*(.74 if small else 1.)
        azimuth = angle + phase + GOLDEN_ANGLE*i
        leaf(mesh, position(t), azimuth, size, size*rng.uniform(.18,.27), rng.uniform(.12,.94), t < .47, rng)
    # A mature lateral shoot bears the cupped discs; younger ones retain a few
    # short empty pedicels under the active flower cluster.
    for i in range(pods or 3):
        t = .50 + .47*(i+.20)/(pods or 3)
        a = phase + angle + GOLDEN_ANGLE*i
        at = position(t)
        direction = horizontal(a)
        pedicel = (.032 if pods else .021)*(1.2-.4*t)
        end = at + pedicel*direction - UP*pedicel*rng.uniform(-.20,.55)
        mesh.tube([at, (at+end)*.5 + UP*.005, end], [.0039,.0029,.0017], '#918976', sides=5)
        if pods:
            radius = (.053 - .027*i/max(1,pods-1))*rng.uniform(.87,1.11)
            fruit(mesh, end, a+.72, radius, .79-.50*i/max(1,pods-1), rng)
    direction = unit(position(1.) - position(.92))
    size = (.81 if small else 1.) * rng.uniform(.93,1.13)
    raceme(mesh, position(1.), direction, size, phase, flowers, rng, front_flower)
    return position


def build():
    rng = random.Random(56954)
    mesh = Mesh()
    base = np.array((0., 0., .015))
    # These low, spreading stems and the uneven erect shoots follow photo 1.
    # Azimuth and depth keep the flowering tops distinct as the plant turns.
    stems = [
        (110, .31, .88, 4, 1), (43, .56, .67, 4, 2), (-8, .54, .40, 3, 0),
        (-39, .62, .17, 3, 6), (-90, .50, .22, 4, 0), (-140, .59, .30, 3, 0),
        (178, .43, .52, 4, 1), (143, .47, .38, 3, 0), (232, .22, .68, 5, 0),
    ]
    for i, (azimuth, reach, height, count, pods) in enumerate(stems):
        a = math.radians(azimuth)
        path = shoot(mesh, base + horizontal(a)*rng.uniform(.009,.028), reach, height, a,
                     rng.uniform(0,TAU), count, pods, rng, front_flower=(i==8))
        if i in (0, 2, 5):
            # Flower-bearing laterals originate in an axil on the parent stem.
            shoot(mesh, path(.28), reach*.55, height*.52, a + (-.64 if i==2 else .72),
                  rng.uniform(0, TAU), 3, 0, rng, small=True)
    return mesh


if __name__ == '__main__':
    build().save(OUTPUT, 'خزامى · Horwoodia dicksoniae')
