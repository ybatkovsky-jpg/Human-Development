# HD-17.17C — prediction commitment (withheld payload)

Date (UTC): 2026-12-30T04:24:15.606Z. Lev, technical. Status: **PREDICTIONS PRODUCED LOCALLY AND COMMITTED BY SHA256; PAYLOAD WITHHELD PENDING COMPLETE BLINDED DECISIONS.**

## Purpose

To prevent post-label adaptation of the frozen classifier's HOLDOUT predictions, the 900 predictions were generated now, before all 900 VERA decisions exist, and committed only by cryptographic hashes. The payload (classifier input, predictions, run-meta, builder) remains in Lev's private storage outside the public repository until all 900 VERA decisions are fixed and published. Blinding of VERA is therefore preserved.

## Frozen pipeline

- Classifier v0.3.1 code SHA256: `7e59b9970219580565c5328e0a17f4de9a50bca9720a2d91e358a564d41386a2`
- Rules v0.3.0 SHA256: `797b4d9cd1a2449c116c432119c28f0115e3b0b2756f474cd88df892185164d6`
- dedup_checkpoint.csv SHA256: `a4f97c979f2fe7083f5b69655b5ed39880a67eed17e30462905b3d5d05602a9e`
- Seed/sample_id: `BLD-0001`…`BLD-0900` (blind_id as sample_id)
- No VERA decision/checkpoint file is read by the prediction pipeline. No rule, threshold, dictionary or classifier parameter changed.
- Input construction mirrors calibration_sample.csv: raw title/abstract and pubType from the report's first raw record; domain = first-membership domain; raw pubType was empty for all 900 (as in calibration).

## Commitment hashes (SHA256)

| Payload | SHA256 |
|---|---|
| classifier input | `f4401273582156d84b5185b6fbac7bdd3354248745112bd17203308bf25a1e1b` |
| predictions CSV | `0d7e0c81c5fbc64d3a1f790a11f21f0d035e231d5aca0fadb2ddf708928c7ea7` |
| predictions run-meta | `e5dcb3562f1bd39904844af6146192e470669ee1f2210ab3e752544d21031839` |
| input build meta | `1cfcd25b5c290fcb81167930793c00c3851e7e319b8b4ecd9d4b331d4ac910d8` |
| input builder script | `a4cc4af4d29ee1027d68cca147db752212fedefcd79b01614e8f8f81f4911b80` |
| repeat predictions CSV | `6762f3a99e504d2abc5ee6a894d9d9791af6da3b1c73e7ca083ce6c575966a2b` |
| repeat run-meta | `288502788dca641b7fdcb753e5d742cf8b4e071310cddd0e8a9e8f1ceeaab4b8` |
| **substantive decision hash** | `2d76387d5b9bc63eeececd9e9842815f488a80c15c20e0b3b5933a9c00989679` |

The prediction CSV bytes differ between the two runs only in timing fields; the substantive `decision_sha256` was identical across both runs. No count/distribution of predicted classes is published here, to avoid biasing the ongoing blinded assessment.

## Validation before commitment

- Input rows 900; prediction rows 900; unique sample IDs 900; no missing/extra.
- Format errors 0; evidence/relevance span errors 0; `excluded_from_dataset=true` count 0.
- Inputs unchanged during the classifier run (run-meta before == after).
- Independent repeat run: same substantive decision hash.
- Stripped raw title == stripped blinded title for 900/900; stripped raw abstract == blinded abstract for 900/900.

## Reveal rule

After VERA publishes all 900 blinded decisions and they are technically audited, Lev publishes the withheld payload in the repository, verifies the SHA256 table above, then — and only then — evaluates against the frozen classifier using the pre-specified weighted methods and thresholds. Until that point, no predictions are sent to VERA or published, and blinding is not lifted.

VERA accepted commitment `b3fb1e1` on 2026-12-30 as the claimed fixation of predictions; actual revealed-payload hash verification remains scheduled for after all 900 decisions are fixed.

## Planned reveal layout and verifier

When all 900 decisions are fixed, copy the withheld files into `review/hd17_production/screening/holdout_eval/payload/` using this mapping, then run `python -X utf8 review/hd17_production/screening/holdout_commitment_verify.py`:

| Commitment key | Path under `holdout_eval/` |
|---|---|
| input | `payload/HOLDOUT_classifier_input_v0_3_1.csv` |
| input_meta | `payload/input_build_meta.json` |
| builder | `payload/build_holdout_input.py` |
| predictions | `payload/v0_3_1/predictions_v0_3_1.csv` |
| run_meta | `payload/v0_3_1/predictions_v0_3_1_run_meta.json` |
| predictions_repeat | `payload/v0_3_1_repeat/predictions_v0_3_1.csv` |
| run_meta_repeat | `payload/v0_3_1_repeat/predictions_v0_3_1_run_meta.json` |

The verifier checks all 7 file SHA256 values, both run-meta substantive hashes, input-hash before/after equality, and presence of the frozen input/rules/dedup hashes. It has been tested locally against the withheld payload (7/7 match) with a synthetic tamper test; no payload has been copied into the public repository.

Reveal rehearsal (2026-12-30): the actual withheld payload files were copied into a disposable Git repository with the repository `.gitattributes`, committed under `core.autocrlf=true`, and cloned to another path. All 7 committed blob SHA256 values matched this commitment, and `holdout_commitment_verify.py` on the clone returned `ok: true, matched: 7, expected: 7, errors: []`. The rehearsal directories were removed; the public repository still contains no payload files.

HD-16 OPEN; scientific acceptance 0/39; doses D; mass classification and auto-exclusion remain HOLD.
