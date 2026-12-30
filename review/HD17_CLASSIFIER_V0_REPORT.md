# HD-17.16A — rule-based screening classifier v0: report (2026-12-30, Lev)

Internal calibration on the 180-record calibration set (gold v2). No gold labels/notes are used as classifier inputs. Mass classification/auto-exclusion remain HOLD. Not independent validation.

## Inputs / artifacts
- review/hd17_production/screening/calibration_sample.csv (180)
- review/hd17_production/screening/calibration_gold_v2.csv (VERA decisions unchanged; taxonomy v2 corrected per HD-17.16 review)
- rules_v0.json version 0.1.0; classifier_v0.py; evaluate_v0.py

## Decision policy v0 (conservative)
- determinate design (report-level) and domain relevance terms from rules_v0.json;
- EXCLUDE only on explicit nonhuman population evidence (nonhuman terms present, no human terms);
- protocol / corrigendum / narrative review / unclear design -> UNCERTAIN;
- eligible design (SR/MA, RCT, NRCT, observational, validation) AND >=1 domain relevance hit -> INCLUDE; else UNCERTAIN;
- no automatic exclusion, canonical dataset not modified, classifier never uses gold or notes.

## Confusion matrix (gold \u2193 / predicted \u2192)
| gold \ pred | include | uncertain | exclude |
|---|---:|---:|---:|
| include | 106 | 11 | 0 |
| uncertain | 24 | 19 | 0 |
| exclude | 13 | 5 | 2 |

Accuracy: 0.7056

## One-vs-rest metrics
| class | support | precision | recall (sensitivity) | specificity | F1 | recall 95% CI |
|---|---:|---:|---:|---:|---:|---|
| include | 117 | 0.7413 | 0.906 | 0.4127 | 0.8154 | [0.8395, 0.9467] |
| uncertain | 43 | 0.5429 | 0.4419 | 0.8832 | 0.4872 | [0.3043, 0.5889] |
| exclude | 20 | 1.0 | 0.1 | 1.0 | 0.1818 | [0.0279, 0.301] |

## ADVANCE analysis (include + uncertain = advance)
- gold ADVANCE: 160; predicted ADVANCE: 178; intersection: 160
- ADVANCE sensitivity: 1.0 (95% CI [0.9766, 1.0])
- False exclusion of gold ADVANCE: 0

## Per-domain
| domain | n | accuracy | ADVANCE sensitivity | false exclusions ADVANCE |
|---|---:|---:|---:|---:|
| CH | 30 | 0.7333 | 1.0 | 0 |
| INT | 30 | 0.6333 | 1.0 | 0 |
| MET | 30 | 0.8 | 1.0 | 0 |
| MOR | 30 | 0.5333 | 1.0 | 0 |
| PHY | 30 | 0.7333 | 1.0 | 0 |
| PSY | 30 | 0.8 | 1.0 | 0 |

## Consistency
- reason_code track consistent with predicted decision: 1.0
- predicted code exact agreement with gold v2 code: 0.5667; raw-code agreement: 0.0
- design exact agreement with gold design_v2: 0.3611

## Timing
- total 807.75 ms for 180 records; mean 4.4875 ms/record; max 21.5056 ms.

## Acceptance checks (HD-17.16A)
- processed 180/180; duplicates 0; missing 0; format valid; auto-excluded 0; canonical unchanged.
- reproducibility: decision_sha256 aabbedb182670343f5c70ef85cbd04a3821e5883eb93271453fb755bf838ba7c — two consecutive runs produced the same hash (PASS) (see run meta; re-run and compare).

## Errors / interpretation
- 53 of 180 disagree with the gold decision. Full list: classifier_v0/errors_v0.csv.
- Gold EXCLUDE cases where the baseline still returns include/uncertain are mostly off-topic clinical/topical reports whose domain keyword appears only as a side term: the conservative policy does not auto-exclude them (acceptable for v0; not a validated exclusion rule).
- Gold UNCERTAIN cases that receive include are protocols/reviews/qualitative or unclear designs that the baseline design detector does not recognize as ineligible; this shows the need for the next iteration (design detection, contextual relevance).
- Gold UNCERTAIN protocols are partly caught (present in procedure as protocol -> uncertain).

## Limitations
- Internal calibration only (180 records used to design rules); no independent/holdout validation; do not generalize accuracy to 99,701.
- MED-only Europe PMC records; title/abstract available text only; no full-text.
- Single AI assessor decisions are provisional; owner confirmation pending.
- v0 is a conservative baseline for later comparison with LLM-based screening; not a final screening.

## Reproduction
```
cd review/hd17_production/screening
python classifier_v0.py   # writes classifier_v0/predictions_v0.csv + run meta
python evaluate_v0.py     # writes confusion_matrix_v0.csv, metrics_v0.json, errors_v0.csv, report
python - <<... or rerun classifier twice and compare decision_sha256 ...
```
