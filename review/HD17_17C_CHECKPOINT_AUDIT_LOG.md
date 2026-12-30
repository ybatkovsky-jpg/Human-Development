# HD-17.17C — checkpoint decision audit ledger

Last audit (UTC): 2026-12-30T11:32:47.546333+00:00  
HEAD commit: `1b2d236d35a607f895d4c04948b762b39481456b`  
Status: **PASS**  
Cumulative: **135/900**; include 75 / uncertain 42 / exclude 18.

| checkpoint file | rows | decisions (inc/unc/exc) | canonical Git-blob SHA256 | commit |
|---|---:|---|---|---|
| HOLDOUT_blind_decisions_checkpoint_001.csv | 60 | 35/16/9 | `f3218041369276db44e3ccf8af3e9bfa27b275ee6ead69810f2d0bfa5d706f94` | `14183888c9aa155a54b2f056d144d397e3ab8d92` |
| HOLDOUT_blind_decisions_checkpoint_002.csv | 60 | 32/20/8 | `da0699bec3e1206ff000a59a69515f1c3969defe30796360edd2e96c9b1dcf54` | `11da01608c925a7dc45c408c941221e886912abe` |
| HOLDOUT_blind_decisions_checkpoint_003.csv | 5 | 3/2/0 | `9fbba551239429068896c08043eba327dab55ca20e4cfb5082d2f259563464a9` | `45013daf0d8f4c850c264fb34339aa92bc6618b8` |
| HOLDOUT_blind_decisions_checkpoint_004.csv | 5 | 2/2/1 | `d20981f077d9129ac2c79cb088c1ca70bc59f5c462f1328916ba40cadd2ffbda` | `965c8bd65e9cd7b67d17d3eefe335886bca2e3aa` |
| HOLDOUT_blind_decisions_checkpoint_005.csv | 5 | 3/2/0 | `552763efcbf2f51ad44cebf1860dfd246ea03e6ecffc1e04d9b4c9539f8ff84c` | `1b2d236d35a607f895d4c04948b762b39481456b` |

All listed checkpoints were audited for unique sequential IDs (contiguous prefix BLD-0001..BLD-0135), decision/code taxonomy and consistency, evidence spans against the blinded form, and populated required fields.

This is a technical audit, not scientific acceptance. Blinding remains ACTIVE; classifier predictions and the blind key are not read. Final evaluation is blocked until all 900 decisions are present. HD-16 OPEN; scientific acceptance 0/39; doses D.
