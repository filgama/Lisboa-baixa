"""Malha de longe: junta a cada peça de um .bin uma segunda lista de triângulos, mais curta, sobre os mesmos vértices.
Uso: python longe.py <conjunto>.bin"""
import ctypes, json, struct, sys
import numpy as np
import meshoptimizer as mo
from meshoptimizer import simplifier

# o pacote não declara os tipos desta função e os inteiros chegam truncados
_c = simplifier.lib.meshopt_simplifyWithAttributes
_z, _f, _u = ctypes.c_size_t, ctypes.POINTER(ctypes.c_float), ctypes.POINTER(ctypes.c_uint)
_c.argtypes = [_u, _u, _z, _f, _z, _z, _f, _z, _f, _z, ctypes.POINTER(ctypes.c_ubyte), _z, ctypes.c_float, ctypes.c_uint, _f]
_c.restype = _z


def longe(path, parte=.2, minimo=120):
    b = open(path, 'rb').read()
    n = struct.unpack('<I', b[:4])[0]
    head, blob = json.loads(b[4:4 + n]), bytearray(b[4 + n:])
    for h in head['parts']:
        if 'far' in h or h['i'] // 3 < minimo * 2:
            continue
        ler = lambda k, t, w: np.frombuffer(bytes(blob), t, h['n'] * w, h[k]).reshape(-1, w)
        V = np.ascontiguousarray((ler('pos', '<u2', 4)[:, :3] / 65535 * h['s'] + h['lo']).astype('f4'))
        A = np.ascontiguousarray(np.c_[ler('nor', 'i1', 4)[:, :3] / 127, ler('uv', '<u2', 2) / 65535 * h['us'] + h['ul']].astype('f4'))
        F = np.frombuffer(bytes(blob), '<u4' if h['wide'] else '<u2', h['i'], h['idx']).astype('u4')
        alvo, out = max(minimo, int(h['i'] // 3 * parte)) * 3, np.zeros_like(F)
        # as costuras do atlas seguram a redução: solta-se a tolerância até chegar ao orçamento
        for erro in (.02, .05, .1, .2):
            k = mo.simplify_with_attributes(out, F, V, A, np.array([.3] * 3 + [2, 2], 'f4'), target_index_count=alvo, target_error=erro, options=mo.SIMPLIFY_PRUNE)
            if k <= alvo * 1.4:
                break
        if k > h['i'] * .7:
            continue
        while len(blob) % 4:
            blob.append(0)
        h['far'], h['fi'] = len(blob), int(k)
        blob.extend(out[:k].astype('<u4' if h['wide'] else '<u2').tobytes())
        print(f"  {h['name']:18s} {h['i'] // 3} -> {k // 3}")
    j = json.dumps(head, separators=(',', ':')).encode()
    j += b' ' * (-(len(j) + 4) % 4)
    open(path, 'wb').write(struct.pack('<I', len(j)) + j + bytes(blob))


if __name__ == '__main__':
    longe(sys.argv[1])
