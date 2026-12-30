"""HD-17.17B pre-specified weighted CI method for HOLDOUT-A (frozen before any holdout labels).
Stratified proportion estimate with finite population correction and Agresti-Coull-style boundary adjustment.
Inputs: per-stratum successes k_h, sample sizes n_h, population (stratum) sizes N_h.
"""
import math

Z95 = 1.959963984540054

def stratified_proportion_ci(ks, ns, Ns, z=Z95):
    assert len(ks) == len(ns) == len(Ns)
    N = sum(Ns)
    if N <= 0: raise ValueError('population size must be positive')
    point = 0.0; var = 0.0
    for k, n, Nh in zip(ks, ns, Ns):
        if n <= 0: continue
        W = Nh / N
        ph = k / n
        point += W * ph
        # Agresti-Coull adjusted proportion for boundary robustness (pre-specified)
        n_adj = n + z * z
        p_adj = (k + z * z / 2.0) / n_adj
        fpc = max(0.0, 1.0 - n / Nh) if Nh > 0 else 0.0
        var += (W * W) * fpc * p_adj * (1.0 - p_adj) / n_adj
    se = math.sqrt(var)
    lower = max(0.0, point - z * se); upper = min(1.0, point + z * se)
    return dict(estimate=round(point, 6), se=round(se, 6), lower=round(lower, 6), upper=round(upper, 6),
                method='stratified weighted proportion; FPC (1-n_h/N_h); Agresti-Coull adjusted per-stratum variance; normal z=1.96')
