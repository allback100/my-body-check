// 3×3 합성곱(채널이 안쪽, 둘레에 1칸 여백). 출력 8개씩, 점 4개를 한꺼번에 계산한다
// @ts-ignore
@inline function ma(a: v128, b: v128, c: v128): v128 { if (ASC_FEATURE_RELAXED_SIMD) return f32x4.relaxed_madd(a, b, c); return f32x4.add(f32x4.mul(a, b), c); }
// @ts-ignore
@inline function act(v: v128, s: v128): v128 { return v128.bitselect(v, f32x4.mul(v, s), f32x4.gt(v, f32x4.splat(0))); }
export function conv(inp: usize, out: usize, w: usize, bias: usize, slope: usize, W: i32, H: i32, ci: i32, co: i32): void {
  const si: usize = <usize>ci << 2, so: usize = <usize>co << 2, ri: usize = <usize>(W + 2) * si, ro: usize = <usize>(W + 2) * so, n: usize = si * 3;
  for (let y = 0; y < H; y++) {
    for (let b = 0; b < co; b += 8) {
      const wb: usize = w + <usize>b * <usize>(9 * ci) * 4, bb: usize = bias + (<usize>b << 2), sl: usize = slope + (<usize>b << 2), o0: usize = out + <usize>(y + 1) * ro + (<usize>b << 2);
      const b0 = v128.load(bb), b1 = v128.load(bb, 16);
      for (let x = 0; x < W; x += 4) {
        const X: usize = <usize>(x + 4 > W ? W - 4 : x);
        let a0 = b0, a1 = b1, c0 = b0, c1 = b1, d0 = b0, d1 = b1, e0 = b0, e1 = b1, q: usize = wb;
        for (let r = 0; r < 3; r++) {
          let p0: usize = inp + <usize>(y + r) * ri + X * si, p1: usize = p0 + si, p2: usize = p1 + si, p3: usize = p2 + si; const end: usize = p0 + n;
          while (p0 < end) {
            const w0 = v128.load(q), w1 = v128.load(q, 16);
            let s = v128.load32_splat(p0); a0 = ma(s, w0, a0); a1 = ma(s, w1, a1);
            s = v128.load32_splat(p1); c0 = ma(s, w0, c0); c1 = ma(s, w1, c1);
            s = v128.load32_splat(p2); d0 = ma(s, w0, d0); d1 = ma(s, w1, d1);
            s = v128.load32_splat(p3); e0 = ma(s, w0, e0); e1 = ma(s, w1, e1);
            q += 32; p0 += 4; p1 += 4; p2 += 4; p3 += 4;
          }
        }
        if (slope) { const s0 = v128.load(sl), s1 = v128.load(sl, 16); a0 = act(a0, s0); a1 = act(a1, s1); c0 = act(c0, s0); c1 = act(c1, s1); d0 = act(d0, s0); d1 = act(d1, s1); e0 = act(e0, s0); e1 = act(e1, s1); }
        let o: usize = o0 + (X + 1) * so; v128.store(o, a0); v128.store(o, a1, 16); o += so; v128.store(o, c0); v128.store(o, c1, 16); o += so; v128.store(o, d0); v128.store(o, d1, 16); o += so; v128.store(o, e0); v128.store(o, e1, 16);
      }
    }
  }
}
