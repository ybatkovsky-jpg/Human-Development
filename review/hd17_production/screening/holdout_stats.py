"""HD-17.17B.1 pre-specified weighted CI methods for HOLDOUT-A (frozen before any holdout labels).
- conditional metrics (sensitivity ADVANCE, precision EXCLUDE) are weighted ratios: stratified ratio estimator
  with Taylor linearization and FPC; zero-variance boundary case uses weighted Wilson with Kish effective n.
- ordinary stratified proportion (e.g., positive predictive values of a class) uses stratified_proportion_ci.
"""
import math

Z95 = 1.959963984540054

def _clamp(x):
    return max(0.0, min(1.0, x))

def wilson_float(k, n, z=Z95):
    """Wilson interval allowing non-integer effective counts (Kish n_eff)."""
    if n <= 0: return [None, None]
    p = k / n; d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(max(0.0, p * (1 - p) / n + z * z / (4 * n * n))) / d
    return [round(_clamp(c - h), 6), round(_clamp(c + h), 6)]

def stratified_proportion_ci(ks, ns, Ns, z=Z95):
    assert len(ks) == len(ns) == len(Ns)
    N = sum(Ns)
    if N <= 0: raise ValueError('population size must be positive')
    point = 0.0; var = 0.0
    for k, n, Nh in zip(ks, ns, Ns):
        if n <= 0: continue
        W = Nh / N; ph = k / n; point += W * ph
        n_adj = n + z * z; p_adj = (k + z * z / 2.0) / n_adj
        fpc = max(0.0, 1.0 - n / Nh) if Nh > 0 else 0.0
        var += (W * W) * fpc * p_adj * (1.0 - p_adj) / n_adj
    se = math.sqrt(var)
    return dict(estimate=round(point, 6), se=round(se, 6), lower=round(_clamp(point - z * se), 6), upper=round(_clamp(point + z * se), 6),
                method='stratified weighted proportion; FPC (1-n_h/N_h); Agresti-Coull adjusted per-stratum variance; normal z=1.96')

def stratified_ratio_ci(strata, z=Z95):
    """Pre-specified ratio CI for conditional metrics.
    strata: list of dicts {k, a, n, N} = numerator successes, denominator count (in sample), sample size n_h, population N_h.
    Estimate R = sum_h w_h k_h / sum_h w_h a_h, w_h = N_h/n_h.
    Variance via Taylor linearization of z_i = A_i(B_i - R): Var = sum_h w_h^2 (1 - n_h/N_h) n_h s_h^2 / D^2.
    Boundary case (var=0): weighted Wilson with Kish effective n = D^2 / sum_h w_h^2 a_h (non-degenerate).
    """
    D = 0.0; K = 0.0; W2A = 0.0
    for s in strata:
        n = s['n']
        if n <= 0: continue
        w = s['N'] / n
        D += w * s['a']; K += w * s['k']; W2A += w * w * s['a']
    if D <= 0:
        return dict(estimate=None, lower=None, upper=None, se=None, method='undefined: zero weighted denominator')
    R = K / D
    var = 0.0
    for s in strata:
        k, a, n, N = s['k'], s['a'], s['n'], s['N']
        if n <= 1: continue
        w = N / n
        zvalsq = k * (1 - R) ** 2 + (a - k) * R ** 2
        zbar = (k - a * R) / n
        ss = max(0.0, zvalsq - n * zbar * zbar)
        s2 = ss / (n - 1)
        var += (w * w) * max(0.0, 1 - n / N) * n * s2
    se = math.sqrt(var) / D
    if se <= 1e-12:
        # boundary / degenerate variance: weighted Wilson with Kish effective denominator n
        neff = (D * D / W2A) if W2A > 0 else 0.0
        if neff > 0:
            lo, hi = wilson_float(R * neff, neff, z)
            return dict(estimate=round(R, 6), se=0.0, lower=lo, upper=hi,
                        method='stratified weighted ratio; zero-variance boundary -> weighted Wilson with Kish effective n')
    return dict(estimate=round(R, 6), se=round(se, 6), lower=round(_clamp(R - z * se), 6), upper=round(_clamp(R + z * se), 6),
                method='stratified weighted ratio; Taylor linearization; FPC; normal z=1.96')
