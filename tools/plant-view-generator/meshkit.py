"""Small, deterministic mesh builder for the five original botanical illustrations.

Authoring uses Z-up and display sRGB. Export uses glTF Y-up, linear vertex
colors, a single indexed mesh, and normalized signed-byte vertex normals.
"""
import json
import math
import struct
from pathlib import Path

import numpy as np


def unit(v, fallback=(0, 0, 1)):
    a = np.asarray(v, dtype=float)
    length = np.linalg.norm(a)
    return a / length if length > 1e-8 else np.asarray(fallback, dtype=float)


def rgb(value):
    if isinstance(value, str):
        value = bytes.fromhex(value.lstrip('#'))
    return tuple(int(round(min(255, max(0, x)))) for x in value[:3])


class Mesh:
    def __init__(self):
        self.positions = []
        self.colors = []
        self.triangles = []

    def surface(self, vertices, faces, color):
        vertices = list(vertices)
        offset = len(self.positions)
        self.positions.extend(tuple(v) for v in vertices)
        if isinstance(color, str) or (len(color) in (3, 4) and np.isscalar(color[0])):
            self.colors.extend([rgb(color)] * len(vertices))
        else:
            self.colors.extend(rgb(c) for c in color)
        for face in faces:
            for i in range(1, len(face) - 1):
                self.triangles.append((offset + face[0], offset + face[i], offset + face[i + 1]))

    def face(self, points, color):
        self.surface(points, [tuple(range(len(points)))], color)

    def tube(self, points, radii, color, sides=8):
        p = np.asarray(points, dtype=float)
        if len(p) < 2:
            return
        if np.isscalar(radii):
            radii = [radii] * len(p)
        vertices, faces = [], []
        old_axis = None
        angles = [2 * math.pi * j / sides for j in range(sides)]
        for i, center in enumerate(p):
            along = unit(p[min(i + 1, len(p) - 1)] - p[max(0, i - 1)])
            if old_axis is None or abs(np.dot(old_axis, along)) > .96:
                old_axis = np.eye(3)[np.argmin(np.abs(along))]
            axis = unit(old_axis - along * np.dot(along, old_axis))
            other = np.cross(along, axis)
            old_axis = axis
            for angle in angles:
                vertices.append(center + radii[i] * (math.cos(angle) * axis + math.sin(angle) * other))
        for i in range(len(p) - 1):
            for j in range(sides):
                a = i * sides + j
                b = i * sides + (j + 1) % sides
                faces.append((a, b, b + sides, a + sides))
        faces.extend([tuple(reversed(range(sides))), tuple(range((len(p) - 1) * sides, len(p) * sides))])
        self.surface(vertices, faces, color)

    def ellipsoid(self, center, scales, color, segments=10, rings=6):
        center = np.asarray(center, dtype=float)
        scales = np.asarray(scales, dtype=float)
        vertices = [center + scales * (0, 0, -1)]
        faces = []
        for r in range(1, rings):
            lat = math.pi * (r / rings - .5)
            for s in range(segments):
                lon = 2 * math.pi * s / segments
                vertices.append(center + scales * (math.cos(lat)*math.cos(lon), math.cos(lat)*math.sin(lon), math.sin(lat)))
        top = len(vertices)
        vertices.append(center + scales * (0, 0, 1))
        for j in range(segments):
            nj = (j + 1) % segments
            faces.append((0, 1 + nj, 1 + j))
            for r in range(rings - 2):
                k = 1 + r * segments
                faces.append((k+j, k+nj, k+nj+segments, k+j+segments))
            k = 1 + (rings-2)*segments
            faces.append((k+j, k+nj, top))
        self.surface(vertices, faces, color)

    def leaf(self, base, tip, width, color, bend=0.0, normal=None):
        b, e = np.asarray(base, dtype=float), np.asarray(tip, dtype=float)
        along = unit(e - b)
        up = unit(normal if normal is not None else (0, 0, 1))
        if abs(np.dot(along, up)) > .98:
            up = np.array((0, 1., 0))
        side = unit(np.cross(up, along))
        rib = unit(np.cross(along, side))
        vertices = [b]
        for t, fullness in ((.32, .83), (.65, 1)):
            mid = b + t * (e-b) + np.array((0, 0, bend * 4*t*(1-t)))
            edge = side * width * .5 * fullness
            vertices.extend((mid-edge, mid+rib*width*.11, mid+edge))
        vertices.append(e)
        self.surface(vertices, [(0,2,1),(0,3,2),(1,2,5,4),(2,3,6,5),(4,5,7),(5,6,7)], color)

    def save(self, path, title):
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        source = np.asarray(self.positions, dtype=np.float64)
        positions = np.column_stack((source[:,0], source[:,2], -source[:,1])).astype('<f4')
        ids = np.asarray(self.triangles, dtype=np.int64)
        cross = np.cross(positions[ids[:,1]]-positions[ids[:,0]], positions[ids[:,2]]-positions[ids[:,0]])
        areas = np.linalg.norm(cross, axis=1)
        keep = areas > 1e-14
        ids, cross = ids[keep], cross[keep]
        normals = np.zeros_like(positions)
        for column in range(3):
            np.add.at(normals, ids[:,column], cross)
        length = np.linalg.norm(normals, axis=1)
        normals[length < 1e-12] = (0,1,0)
        normals /= np.maximum(np.linalg.norm(normals, axis=1)[:, None], 1e-12)
        n = len(positions)
        padded_normals = np.zeros((n,4), dtype=np.int8)
        padded_normals[:,:3] = np.rint(np.clip(normals, -1, 1) * 127).astype(np.int8)
        srgb = np.asarray(self.colors, dtype=float) / 255
        colors = np.full((n,4), 255, dtype=np.uint8)
        colors[:,:3] = np.rint(255*np.where(srgb <= .04045, srgb/12.92, ((srgb+.055)/1.055)**2.4)).astype(np.uint8)
        short = n <= 65535
        indices = ids.astype('<u2' if short else '<u4')
        blob = bytearray()
        views = []
        for array, target, stride in ((positions,34962,None),(padded_normals,34962,4),(colors,34962,None),(indices,34963,None)):
            raw = array.tobytes()
            view = dict(buffer=0, byteOffset=len(blob), byteLength=len(raw), target=target)
            if stride:
                view['byteStride'] = stride
            views.append(view)
            blob.extend(raw)
            blob.extend(b'\x00' * (-len(blob) % 4))
        doc = {'asset': {'version':'2.0','generator':'Botanical illustrations for Siwar flora map pilot'},
               'extensionsUsed':['KHR_mesh_quantization'],'extensionsRequired':['KHR_mesh_quantization'],
               'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0,'name':title}],
               'meshes':[{'primitives':[{'attributes':{'POSITION':0,'NORMAL':1,'COLOR_0':2},'indices':3,'material':0}]}],
               'materials':[{'doubleSided':True,'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':.88}}],
               'buffers':[{'byteLength':len(blob)}],'bufferViews':views,
               'accessors':[{'bufferView':0,'componentType':5126,'count':n,'type':'VEC3','min':positions.min(axis=0).tolist(),'max':positions.max(axis=0).tolist()},
                            {'bufferView':1,'componentType':5120,'normalized':True,'count':n,'type':'VEC3'},
                            {'bufferView':2,'componentType':5121,'normalized':True,'count':n,'type':'VEC4'},
                            {'bufferView':3,'componentType':5123 if short else 5125,'count':int(indices.size),'type':'SCALAR'}]}
        raw = json.dumps(doc, ensure_ascii=False, separators=(',',':')).encode()
        raw += b' ' * (-len(raw) % 4)
        path.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(raw)+len(blob)) + struct.pack('<I4s',len(raw),b'JSON') + raw + struct.pack('<I4s',len(blob),b'BIN\x00') + blob)
        return path
