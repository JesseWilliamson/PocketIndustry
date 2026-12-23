"""Repack the Blender train export for Web. Requires only Python 3.

Pass the source gzip JSON and the target path as two positional arguments.
Every millimetre coordinate, pigment, material and triangle index is retained.
"""
from pathlib import Path
import gzip
import json
import struct
import sys


def pack(parts):
    header = [[part['name'], len(part['v']) // 7, len(part['f'])] for part in parts]
    names = json.dumps(header, separators=(',', ':')).encode('utf-8')
    buffer = bytearray(struct.pack('<I', len(names)) + names)
    for part in parts:
        vertices = part['v']
        assert len(vertices) % 7 == 0 and len(part['f']) % 3 == 0
        # Signed deltas are transposed into byte planes for DEFLATE.
        for lane in range(8):
            values = vertices[lane::7] if lane < 7 else part['f']
            previous = 0
            width = 4 if lane < 3 or lane == 7 else 1
            plane = bytearray()
            for value in values:
                if width == 1:
                    assert 0 <= value <= 255
                    plane.append((value - previous) & 255)
                else:
                    plane.extend(struct.pack('<i', value - previous))
                previous = value
            for channel in range(width):
                buffer.extend(plane[channel::width])
    return gzip.compress(buffer, compresslevel=9, mtime=0)


if __name__ == '__main__':
    source, dest = map(Path, sys.argv[1:])
    data = pack(json.loads(gzip.decompress(source.read_bytes())))
    dest.write_bytes(data)
    print(f'{len(data):,} bytes in {dest}')
