"""Build the fruitless, clumping Opuntia in Siwar's برشومي entry.

The third reference photograph gives the branching habit. The featured and
other close-ups show the pad margins, areoles and pale spines. The branches
continue through depth to form an approximate, freely orbitable specimen.
"""

import math
import random
from pathlib import Path

import numpy as np

from meshkit import Mesh, unit


OUTPUT = Path(__file__).resolve().parents[2] / 'public' / 'plant-view' / 'models' / 'prickly-pear.glb'
TAU = math.tau
GREEN = np.array([97., 143., 80.])
OLIVE = np.array([129., 148., 85.])
CREAM = np.array([247., 239., 203.])
HONEY = np.array([193., 154., 99.])
UP = np.array([0., 0., 1.])


class Pad:
    """A fleshy, ridged cladode with broad faces and an undulating narrow rim."""

    def __init__(self, base, growth, width, yaw, age, rng):
        self.base = np.array(base, dtype=float)
        self.length = np.linalg.norm(growth)
        self.axis = unit(growth)
        side = np.array([math.cos(math.radians(yaw)), math.sin(math.radians(yaw)), 0.])
        self.side = unit(side - self.axis * np.dot(side, self.axis))
        self.normal = np.cross(self.axis, self.side)
        self.width = width
        self.thick = width * rng.uniform(.19, .32)
        self.phase = rng.uniform(0, TAU)
        self.bend = rng.uniform(-.060, .060) * self.length
        self.lean = rng.uniform(-.080, .080) * self.length
        self.age = age
        self.tone = GREEN * (1 - .68*age) + OLIVE * (.68*age)
        self.tone += rng.uniform(-10, 9) + np.array([rng.uniform(-6,5), rng.uniform(-3,4), rng.uniform(-6,5)])

    def outline(self, h):
        width = (4*h*(1-h))**.40 * (.80 + .33*h)
        return self.width * .5 * width

    def point(self, h, angle):
        full = 4*h*(1-h)
        ca, sa = math.cos(angle), math.sin(angle)
        wave = math.sin(15*h + 2.35*ca + self.phase) + .55*math.sin(28*h - 2.1*ca + self.phase)
        x = self.outline(h) * ca * (1 + .119*wave*(.65 + .35*abs(ca)))
        # Longitudinal ridges are pronounced on the older, shaded basal stems.
        ridges = math.sin(13*ca - 3*h + self.phase) + .36*math.sin(21*ca + 7*h)
        depth = self.thick*.5 * full**.43 * (1.11-.23*h)
        y = depth * math.copysign(abs(sa)**.73, sa) * (1 + (.035 + .13*self.age)*ridges + .045*math.cos(22*h + 10*ca + self.phase))
        curve = full * (.80 + .20*math.sin(3*h + self.phase))
        return (self.base + self.axis*(self.length*(h + .035*full*ca*math.sin(7*h + self.phase))) + self.side*(x+self.lean*curve)
                + self.normal*(y+self.bend*curve))

    def skin(self, h, angle):
        a = self.phase
        cross = math.cos(angle)
        streak = math.sin(13*cross - 3*h + a) + .4*math.sin(21*cross + 7*h)
        freckle = math.sin(22*h + 7*cross + a)*math.sin(34*cross - 9*h + a)
        light = (3.4 + 4.8*self.age)*streak + 7.5*freckle + 11*h - 7
        cork = self.age * max(0, .62-h) * max(0, math.sin(9*cross+9*h+a))
        return self.tone + light + cork*np.array([34., 17., -4.])

    def build(self, mesh):
        rows, sides = (12,18) if self.length < .32 else (18,24)
        vertices = [self.point(0, 0)]
        colors = [self.skin(0, 0)]
        faces = []
        for row in range(1, rows):
            h = .5 - .5*math.cos(math.pi*row/rows)
            for col in range(sides):
                angle = TAU*col/sides
                vertices.append(self.point(h, angle))
                colors.append(self.skin(h, angle))
        tip = len(vertices)
        vertices.append(self.point(1, 0))
        colors.append(self.skin(1, 0))
        for col in range(sides):
            nxt = (col+1) % sides
            faces.append((0, 1+nxt, 1+col))
            for row in range(rows-2):
                i = 1 + sides*row
                faces.append((i+col, i+nxt, i+nxt+sides, i+col+sides))
            i = 1 + sides*(rows-2)
            faces.append((i+col, i+nxt, tip))
        mesh.surface(vertices, faces, colors)

    def joint(self, height, side):
        if not side:
            return self.point(height, math.pi/2) - self.normal*self.thick*.16
        # Plant the base inside the parent's rim to give each joint continuous tissue.
        return self.point(height, 0 if side > 0 else math.pi) - side*self.side*self.width*.052


def barb(mesh, start, direction, length, radius, color):
    """An ivory taper, generated as a three-sided solid for edge-on visibility."""
    axis = unit(direction)
    side = unit(np.cross(axis, UP), (1,0,0))
    across = np.cross(axis, side)
    vertices = [start + radius*(math.cos(TAU*j/3)*side + math.sin(TAU*j/3)*across) for j in range(3)]
    mesh.surface(vertices + [start + axis*length], [(0,1,3),(1,2,3),(2,0,3)],
                 [color*.85, color*.96, color*.90, np.minimum(251.,color*1.10)])


def areole(mesh, pad, h, angle, rng, edge=False):
    center = pad.point(h, angle)
    around = pad.point(h, angle+.008) - pad.point(h, angle-.008)
    along = unit(pad.point(h+.002, angle) - pad.point(h-.002, angle))
    normal = unit(np.cross(around, along))
    across = unit(np.cross(along, normal))
    radius = min(.0050+.0053*pad.length, pad.width*.038)*rng.uniform(.82,1.24) * (1.20 if edge else 1)
    # Flesh beneath the cushion meets the textured face; its hairy centre sits proud.
    center = center + radius*.68*normal
    colors, vertices = [], []
    warm = rng.uniform(-.07,.31) + .28*pad.age
    tuft = (1-warm)*CREAM + warm*HONEY
    count = 5
    start = rng.uniform(0, TAU)
    for k in range(count):
        t = start + TAU*k/count
        vertices.append(center + radius*rng.uniform(.83,1.09)*(math.cos(t)*across + 1.12*math.sin(t)*along))
        colors.append(tuft*(.84+.13*rng.random()))
    top = center + normal*radius*1.12 + along*radius*.17
    vertices.append(top)
    colors.append(np.minimum(250.,tuft*1.07))
    mesh.surface(vertices, [(k,(k+1)%count,count) for k in range(count)], colors)
    # Pale glochids cluster around the rims; only some areoles grow long spines.
    hairs = rng.choice((1,1,2,3)) if edge else int(rng.random()<.24)
    for _ in range(hairs):
        direction = normal*.55 + along*rng.uniform(-.9,1.15) + across*rng.uniform(-.9,.9)
        barb(mesh, top, direction, radius*rng.uniform(1.45,2.9), radius*.17, tuft)
    if rng.random() < (.72 if edge else .48):
        long = rng.uniform(.039,.092)*pad.length
        direction = normal*rng.uniform(.28,.77) + along*rng.uniform(-.95,.30) + across*rng.uniform(-1,1)
        barb(mesh, top, direction, long, radius*.22, CREAM)
        if edge and rng.random()<.23:
            barb(mesh, top, normal - along*.8 + across*.65, long*.67, radius*.14, CREAM)


def add_areoles(mesh, pad, rng):
    # Staggered diagonal rows across each broad face. The rows stop inside the separate rim ranks.
    rows = max(5, round(pad.length*10.5))
    for face in (-1,1):
        for row in range(rows):
            h = .09 + .77*(row+.5)/rows
            step = pad.length/rows * .93
            half = pad.outline(h)
            divisions = math.ceil(half/step)
            for col in range(-divisions,divisions+1):
                offset = (col + (row%2)*.5 + rng.uniform(-.12,.12)) * step
                if abs(offset) > half*.83 or rng.random() < .09:
                    continue
                height = h + rng.uniform(-.17,.17)/rows
                angle = face*math.acos(np.clip(offset/pad.outline(height),-.91,.91))
                areole(mesh, pad, height, angle, rng)
    for edge_angle in (0, math.pi):
        for k in range(rows+5):
            h = .11 + .80*(k+rng.uniform(.24,.76))/(rows+5)
            areole(mesh, pad, h, edge_angle+rng.uniform(-.27,.27), rng, edge=True)
    # New areoles group tightly around the rounded, knobbly growing tips.
    for k in range(9):
        areole(mesh, pad, rng.uniform(.947,.996), TAU*(k + rng.uniform(-.26,.26))/9, rng, edge=True)


def build():
    mesh = Mesh()
    rng = random.Random(952107)

    def segment(base, growth, width, yaw, age):
        pad = Pad(base, growth, width, yaw, age, rng)
        pad.build(mesh)
        add_areoles(mesh,pad,rng)
        return pad

    def limb(parent, height, side, growth, width, yaw, age=.25):
        return segment(parent.joint(height,side), growth, width, yaw, age)

    # Six connected basal shoots form the tight crown shown in the full-specimen photograph.
    west = segment((-.06,-.025,.012), (-.25,-.12,.46), .27, -16, .87)
    west_back = segment((-.035,.035,.015), (-.20,.30,.57), .31, 41, .96)
    heart = segment((.012,-.025,.003), (.05,-.19,.54), .30, 12, .86)
    east = segment((.04,0,.011), (.26,.045,.56), .28, -34, .91)
    rear = segment((.02,.04,.010), (.105,.27,.53), .34, 65, .88)
    near = segment((.015,-.06,.007), (.19,-.31,.35), .21, -54, .70)

    left_low = limb(west,.84,-1,(-.27,-.055,.36),.28,26,.59)
    left = limb(west,.94,1,(-.20,-.055,.59),.32,-22,.35)
    left_high = limb(west_back,.92,-1,(-.11,-.005,.61),.31,18,.42)
    center_back = limb(west_back,.89,1,(.085,.11,.60),.26,62,.50)
    hero = limb(heart,.94,1,(-.075,-.007,.67),.385,-13,.31)
    left_front = limb(heart,.71,-1,(-.28,-.18,.42),.205,-34,.43)
    right = limb(east,.90,1,(.245,-.135,.46),.30,8,.43)
    right_high = limb(east,.91,-1,(.10,.12,.67),.29,-36,.34)
    deep = limb(rear,.95,1,(.09,.22,.62),.31,-32,.43)
    back_left = limb(rear,.70,-1,(-.21,.23,.45),.21,81,.50)
    near_stem = limb(near,.94,-1,(.06,-.12,.49),.23,35,.35)
    low_right = limb(near,.78,1,(.27,-.08,.31),.23,-5,.56)

    # Terminal pads vary from narrow lobes to one broad, nearly upright blade.
    limb(left_low,.90,-1,(-.10,.02,.36),.18,9)
    limb(left,.93,1,(-.12,.08,.255),.19,41,.19)
    limb(left_high,.92,-1,(-.045,-.05,.42),.185,-9,.22)
    limb(left_high,.66,1,(.12,-.05,.29),.11,51,.21)
    limb(center_back,.91,-1,(.045,.04,.245),.16,49,.14)
    limb(hero,.81,-1,(-.13,-.025,.245),.13,30,.09)
    limb(hero,.70,1,(.095,-.01,.17),.105,-30,.11)
    limb(left_front,.82,-1,(-.16,-.035,.23),.14,22,.15)
    limb(right,.89,1,(.065,-.01,.34),.20,-11,.21)
    limb(right_high,.93,1,(.035,-.035,.46),.20,26,.21)
    limb(deep,.89,-1,(-.10,.04,.39),.20,64,.27)
    limb(back_left,.90,1,(-.04,.13,.34),.17,3)
    limb(near_stem,.79,-1,(-.075,-.05,.255),.13,-25,.14)
    limb(low_right,.90,1,(.088,-.055,.23),.16,40,.20)
    # Crowded axillary shoots interrupt the silhouettes of the larger pads.
    limb(left_low,.76,1,(.075,-.015,.275),.135,-15,.18)
    limb(left_front,.94,1,(.08,.025,.23),.123,52,.12)
    limb(near_stem,.94,1,(-.008,-.01,.245),.11,9,.09)
    limb(right,.74,-1,(-.115,-.05,.23),.142,44,.16)
    limb(center_back,.70,-1,(-.125,-.04,.19),.115,-24,.22)
    limb(back_left,.67,-1,(-.125,-.03,.22),.13,-30,.20)
    return mesh


if __name__ == '__main__':
    build().save(OUTPUT, 'برشومي · Opuntia ficus-indica')
