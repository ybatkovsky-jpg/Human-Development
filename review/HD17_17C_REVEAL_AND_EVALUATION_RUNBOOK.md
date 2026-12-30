# HD-17.17C — reveal and final evaluation runbook

Status: prepared before payload reveal. Do not execute steps 2–6 until VERA has published **all 900** blinded decisions and the complete decision set passes the technical audit. Until then the prediction payload stays outside the public repository and blinding remains ACTIVE.

## 0. Preconditions

- VERA's 900 decisions are complete, unique `BLD-0001`..`BLD-0900`, and have been checked for code taxonomy, decision/code consistency, evidence spans and required fields.
- No prediction payload or prediction-derived statistic has been sent to VERA.
- Classifier rules v0.3.0 / technical patch v0.3.1 and all frozen thresholds remain unchanged.

## 1. Assemble and audit decisions

Decision checkpoints may be passed as multiple `--decisions` inputs; identical duplicate rows are allowed, conflicting duplicates block evaluation. Final decisions must be exactly 900 unique IDs. The evaluator repeats the decision audit before scoring.

## 2. Reveal the predicted payload

Copy the withheld files from Lev's private custody into:

```
review/hd17_production/screening/holdout_eval/payload/
  HOLDOUT_classifier_input_v0_3_1.csv
  input_build_meta.json
  build_holdout_input.py
  v0_3_1/predictions_v0_3_1.csv
  v0_3_1/predictions_v0_3_1_run_meta.json
  v0_3_1_repeat/predictions_v0_3_1.csv
  v0_3_1_repeat/predictions_v0_3_1_run_meta.json
```

Do **not** regenerate predictions at reveal time; use the exact committed-before-reveal files. The reveal-time verifier checks all 7 file SHA256 values, both run-meta substantive hashes, input hashes before/after, and presence of the frozen input/rules/dedup hashes.

The root `.gitattributes` already marks `holdout_eval/payload/**`, the final result JSON and the final report `-text`, so copying these exact files into Git will not normalize CRLF to LF and will not break the commitment hashes.

From `review/hd17_production/screening/`:

```text
python -X utf8 holdout_commitment_verify.py
```

Expected: `ok: true`, `matched: 7`, `expected: 7`, `errors: []`.

## 3. Run the final evaluation

From `review/hd17_production/screening/` (internal defaults resolve relative to the script):

```text
python -X utf8 holdout_eval.py ^
  --input holdout_eval/payload/HOLDOUT_classifier_input_v0_3_1.csv ^
  --predictions holdout_eval/payload/v0_3_1/predictions_v0_3_1.csv ^
  --run-meta holdout_eval/payload/v0_3_1/predictions_v0_3_1_run_meta.json ^
  --decisions holdout/HOLDOUT_blind_decisions_checkpoint_001.csv holdout/HOLDOUT_blind_decisions_checkpoint_002.csv ... ^
  --out holdout_eval/EVALUATION_RESULTS.json
```

Use the complete final decisions file, or all checkpoints; never omit a checkpoint. The evaluator must report 900 decisions, 900 predictions, zero format/evidence errors, zero auto-excluded, key rows 900, A/B rows 600/300; otherwise it exits without a result.

The primary gate uses the approved weight/design-aware definitions. `gate_alternatives` is descriptive only and cannot select an easier interpretation after labels.

## 4. Render the final report

```text
python -X utf8 holdout_report.py ^
  --result holdout_eval/EVALUATION_RESULTS.json ^
  --out ../../HD17_17C_FINAL_EVALUATION_REPORT.md
```

## 5. Record and commit

Commit the revealed payload, `EVALUATION_RESULTS.json`, the final report, and updated STATE/HD16_AUDIT in one commit. State the gate verdicts exactly as produced. No lowering or reinterpretation of thresholds after labels.

## 6. If the verdict is insufficient or negative

- `INSUFFICIENT_EVIDENCE` is not PASS; do not lower thresholds or pool B with A.
- If the classifier is error-free but the approved design is underpowered, any further independent sample and its allocation require separate approval; the existing HOLDOUT is not enlarged or reused.
- `FAIL` is recorded as a result, not repaired by post-hoc rule changes. Mass classification 99,701 and automatic exclusion remain HOLD; HD-16 OPEN; scientific acceptance 0/39; doses D.
