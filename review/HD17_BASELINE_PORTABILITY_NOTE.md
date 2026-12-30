# HD-17 baseline path-portability note (local test, 2026-12-30)

Status: technical note; **no frozen baseline file changed**. This does not affect the final HOLDOUT evaluation, which uses explicit SHA256 commitments and does not rely on absolute run-meta paths.

## Local test

In a clean detached Git worktree of `main` (path different from the original checkout), I ran the frozen classifier and evaluator:

- `classifier_v0_3_1.py` on the checked-out `calibration_sample.csv`/`dedup_checkpoint.csv`/`rules_v0_3.json`: exit 0; n=180; **decision_sha256 `900f88d330285120505aebe1c7fad34936acc72da3dee3ab1f9c9160f1c49259`** (identical to the frozen baseline).
- `evaluate_v0_3_1.py`: exit 0; accuracy 0.6944; n=180; format errors 0; duplicates 0; missing 0; auto-excluded 0; ADVANCE sensitivity 1.0; false exclusions 0; reason-code/design consistency unchanged (0.5444 / 0.4111 / 0.4833). All input hash **values** in the worktree equal the recorded values: calibration_sample `51cfab…`, dedup `a4f97…`, rules `797b4d…`.
- The evaluator reported **`canonical_unchanged=false`** solely because `predictions_v0_3_1_run_meta.json` stores the original absolute Windows paths as keys (`D:\CLAUDE\...`), while the worktree evaluator builds its key set from the current worktree path. Inside the run-meta, `input_sha256_before == input_sha256_after` is true, and all three hash values match.

## Interpretation

This is a path-key mismatch in the internal calibration evaluator, not a content change or a classification change. The original checkout gives `canonical_unchanged=true`; a different checkout path gives false even with byte-identical inputs and identical decision hash.

The final HOLDOUT evaluation is unaffected:
- `holdout_commitment_verify.py` checks the withheld payload against the published SHA256 table and run-meta values without comparing absolute path keys;
- `holdout_eval.py` validates input/decision/prediction integrity and the approved gate directly, without using the calibration run-meta path keys.

## Suggested handling

Do not silently edit the frozen baseline artifacts or regenerate `metrics_v0_3_1.json` merely to change this flag. Record the limitation; if a technical baseline patch is desired, it should compare relative/basename-resolved input keys under Vera/owner-approved versioning and be documented without changing the classifier rules or the frozen decision hash. The clean-worktree baseline decision and metric reproduction is recorded in this note and in STATE/HD16_AUDIT.

No holdout labels, predictions, rules, thresholds, sample memberships or frozen artifacts were changed for this test. Blinding remains ACTIVE.
