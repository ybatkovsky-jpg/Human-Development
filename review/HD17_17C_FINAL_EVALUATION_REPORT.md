# HD-17.17C — final HOLDOUT evaluation

Generated (UTC): 2026-12-30T21:46:18.038586+00:00

**Status: final evaluation result; not deployment authorization.** Classifier rules v0.3.0 / technical patch v0.3.1 are frozen. HOLDOUT-A is stratified weighted; HOLDOUT-B is reported separately and is not pooled. Gate definitions were approved by VERA before payload reveal (2026-12-30).

## Overall gate

| Criterion | Result | Detail |
|---|---|---|
| ADVANCE sensitivity | **INSUFFICIENT_EVIDENCE** | point 1.0000; lower 95% 0.9705; threshold 0.9800; false exclusions 0 |
| EXCLUDE precision | **INSUFFICIENT_EVIDENCE** | point 1.0000; lower 95% 0.2065; threshold 0.9500; denominator 1 |
| Critical safety | **PASS** | false exclusions 0 |
| **Overall** | **INSUFFICIENT_EVIDENCE** | |

VERA-APPROVED 2026-12-30 (before payload reveal; sensitivity clarified after attainability finding): any false exclusion of gold-ADVANCE is FAIL; with zero false exclusions, sensitivity point<0.98 is FAIL, point>=0.98 with lower<0.98 is INSUFFICIENT_EVIDENCE, point>=0.98 with lower>=0.98 is PASS. Critical safety false exclusions zero; precision point/lower>=0.95 is PASS, point>=0.95/lower<0.95 is INSUFFICIENT_EVIDENCE, point<0.95 FAIL.

## HOLDOUT-A (n=600; primary)

| Metric | Weighted estimate [95% CI] | Unweighted descriptive |
|---|---|---|
| Accuracy | 0.6884 [0.6138, 0.7630] | 0.6933 |
| ADVANCE sensitivity | 1.0000 [0.9705, 1.0000] | 1.0000; Wilson [0.9930, 1.0000] |
| EXCLUDE precision | 1.0000 [0.2065, 1.0000] | 1.0000; Wilson [0.2065, 1.0000] |

False exclusions of gold-ADVANCE: **0**; ids: none.

### Confusion matrix (gold rows, predicted columns)

| gold \ pred | include | uncertain | exclude | total |
|---|---:|---:|---:|---:|
| include | 352 | 96 | 0 | 448 |
| uncertain | 36 | 63 | 0 | 99 |
| exclude | 17 | 35 | 1 | 53 |

### Critical safety (A)

Operationalization: VERA-APPROVED 2026-12-30: gold-ADVANCE records whose title/abstract matches any safety_terms in rules_v0_3.json

Safety-signal records: 40; gold-ADVANCE subset: 32; false exclusions: **0**; status: **PASS**. Ids: none.

### Per-stratum A

| stratum | n | N_h | accuracy | ADVANCE sensitivity | EXCLUDE precision | false excl. |
|---|---:|---:|---:|---:|---:|---:|
| CH | 100 | 384 | 0.5900 | 1.0000 | — | 0 |
| INT | 100 | 2557 | 0.6500 | 1.0000 | — | 0 |
| MET | 100 | 1291 | 0.9100 | 1.0000 | — | 0 |
| MOR | 100 | 3593 | 0.5300 | 1.0000 | — | 0 |
| PHY | 100 | 81713 | 0.6800 | 1.0000 | 1.0000 | 0 |
| PSY | 100 | 9900 | 0.8000 | 1.0000 | — | 0 |

## HOLDOUT-B (n=300; separate stress sample, unweighted)

HOLDOUT-B is a quota stress sample; reported separately, unweighted, not pooled with A and not used for the admission thresholds.

| Metric | Estimate | 95% Wilson CI |
|---|---:|---:|
| ADVANCE sensitivity | 1.0000 (250/250) | [0.9849, 1.0000] |
| EXCLUDE precision | 1.0000 (3/3) | [0.4385, 1.0000] |
| Accuracy | 0.6733 | — |

### Per-category B

| category_id | n | ADVANCE sensitivity | EXCLUDE precision | false excl. |
|---|---:|---:|---:|---:|
| B1 | 60 | 1.0000 | 1.0000 | 0 |
| B2 | 50 | 1.0000 | — | 0 |
| B3 | 50 | 1.0000 | — | 0 |
| B4 | 50 | 1.0000 | — | 0 |
| B5 | 40 | 1.0000 | 1.0000 | 0 |
| B6 | 50 | 1.0000 | — | 0 |

B4 safety category: n=50; gold-ADVANCE=32; false exclusions=**0**; status=**PASS**.

## Validation and provenance

Decisions: 900; predictions: 900; format errors: 0; evidence errors: 0; auto-excluded: 0; key rows: 900; A/B sample rows: 600/300.

Source files and hashes:
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_001.csv`; n=60; SHA256 `34d72368f6c2e4d294c577003cf56217e9b315d7996b445c51591553d25a9af1`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_002.csv`; n=60; SHA256 `5c9a5424b084d077d3e6e3c6ac6cffc6da37550f268dbab623628a5f12bfd2f8`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_003.csv`; n=5; SHA256 `f2ce00edff1e3e3ecfa884eed607c3da8f036de61442228203cef3b6ce0e489c`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_004.csv`; n=5; SHA256 `c59235eff1e3b8e0d7242c007f3cdeaefa0b6906dc6952cb37c8dc89ddff6cac`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_005.csv`; n=5; SHA256 `006f544b4168747a245ca3108dc71593d8c8cc6ad556522dcd802cf92da03504`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_006.csv`; n=5; SHA256 `d04805708977763d39cee40e91b778bc38a220cc68612aab5849aca3a6c679d0`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_007.csv`; n=5; SHA256 `41c666b3e77cc5b468db43fb58d7966d397d5b1b2c054656a1c77a9ce2117766`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_008.csv`; n=5; SHA256 `24e335920e297d3ef8b423d9b9a9557d1e783c1dad4ab2843a36c37e38bae030`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_009.csv`; n=5; SHA256 `7f853214f01e94c85b2400b90ffef2e47f051332501bac6da95e3b9760fbcdf5`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_010.csv`; n=5; SHA256 `424e66d61a39825d6ba4c796fd00eba92492072179d5faeaee6d856b06d8699a`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_011.csv`; n=5; SHA256 `5690009b0dfd9e9f471f989081b607a086aed57ec511581e81a18a96d7cde81a`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_012.csv`; n=5; SHA256 `dfed0558ed00254c1f348e4b0f6d7097da7fa97e3f4caef796fa461139ca29ab`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_013.csv`; n=5; SHA256 `dcc5457323fc7ec79b6853c9b6ecb040afa26a0a072307bb72163ad7167e22da`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_014.csv`; n=5; SHA256 `0a45c55c8fddf357dcd21c6d009b2f9581ace4ec753237fd7e768b11a9e4d1c5`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_015.csv`; n=5; SHA256 `8561c1ce9f1d8f25b34dc69586b9dd65e08ead309bbaa985491997d318b4cad1`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_016.csv`; n=5; SHA256 `b5f7c0408c1b74f93592bbfefd240b628327a0d00cc017ab9da91d3fee41463c`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_017.csv`; n=5; SHA256 `1600aa056a7a9e0b881c06de8c865033ce1d8dfbb83507a86931d1a92720e478`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_018.csv`; n=5; SHA256 `ef893443698399dd58aa82eb5378abf598483f9c3bf222489790a2d1ba4a5312`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_019.csv`; n=5; SHA256 `6154e406be74c1aa7de97caf54460d042ae680e8285906370e2d00a383e90738`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_020.csv`; n=5; SHA256 `9de8d6e9d4e2dad6d9c0949ecc8dee8fb06a7f76dfa6f84e05967d31bb41918f`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_021.csv`; n=5; SHA256 `8627c5e5daf6b0413e2e8da94eda5e6e8b60506062ec5769cd20a27deb02b21b`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_022.csv`; n=5; SHA256 `42a70521093f1703657de8b910f6b3a86b3ad5e3bc4c6dcd98a2fbfb63d4cce4`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_023.csv`; n=5; SHA256 `cc13f3a097faf40b66b2727e23bf4b560e36c1bc4852a61b5fe279ab0bd03402`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_024.csv`; n=5; SHA256 `e61e6ddd54cd49519642a73ce45ae224fbe61a01b0793ba151041c1f3ad2a132`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_025.csv`; n=5; SHA256 `a39bcdd5ee54f6edaa617903d744ef2e136684e909248e08d30b3d259083fce4`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_026.csv`; n=5; SHA256 `cb476a9171cf30f11114b2a46ef090a021ceecea6a70e07829f4aa5fa2045239`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_027.csv`; n=5; SHA256 `2b3b6d7021c6b3b65355420b4a88cc365e506eeda54c0064fbdaf5fadb48965f`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_028.csv`; n=5; SHA256 `b6bea4d191db44ec5e98e18b768bb1340f1f235ef64f631fe2364ecab849c1a3`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_029.csv`; n=5; SHA256 `4c23497e1f5a12f302103253ac1a5558569cba087cc24f89af85c8e1ebef631d`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_030.csv`; n=5; SHA256 `7bf0a0230d382eb0d1575d70346aecd162273910dba198c578d0d74f10ccbb66`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_031.csv`; n=5; SHA256 `2c411dddde4e4850c257decdf0669d62a70bead525f0048456a1cbdad4289296`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_032.csv`; n=5; SHA256 `0af001e0359419f128da819e6a97bc0f10fe04bc97fc7749191ef7c05a28ab06`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_033.csv`; n=5; SHA256 `341c3a6efc5693c5ddc4aeb49fcc8561cad9c03b8891ff7395fe343bc608c096`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_034.csv`; n=5; SHA256 `c987be757a902531072be27e60af39ca9a6b047faafdb57c4851506ec6402076`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_035.csv`; n=5; SHA256 `68e7c30d98624fa12638de44c0ced78883e390d2eab7f642cf165a9d44d01dac`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_036.csv`; n=5; SHA256 `4ef02b182bb8915ca81dac0d35b1291c0c636e65b321be4e992b304a87baa852`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_037.csv`; n=5; SHA256 `68f413e2c04510dd1eb95ffab97192d6a971a14e25828ff9056dfdadde1efa8b`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_038.csv`; n=5; SHA256 `fbddfe1978295277d6e961285acd93a2f37afe911e6c41f4c80b18e1129ad1d9`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_039.csv`; n=5; SHA256 `cb2c7907677e6b367f6bdd05a65b1ad259eddbf82b168ca3b439fd18a563b703`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_040.csv`; n=5; SHA256 `391769ac668e62373c7ce6bdb01a8dd173832de29aea96ee3389c2ea31d06e6a`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_041.csv`; n=5; SHA256 `56d3b00ee44532c88cff4413cc6846584ff8893a2e6b911c786d219365d67157`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_042.csv`; n=5; SHA256 `fe899724a7eb00ac2f2aac3d6493275ec9d26647e9d01cfa5b32f2ddd432b650`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_043.csv`; n=5; SHA256 `667eadac4ea50fde3e60f79a66c99e950168c2fce47cc5628dcceb3763f14841`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_044.csv`; n=5; SHA256 `7fa01efb8c85c3e1421d4fafa50907d488b334f558c3c04fa8045d62dd112e7d`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_045.csv`; n=5; SHA256 `37789d14e414eb2aaebbe417f86b1aaa9c4abaf317f6f970de8a0a3e650bd79a`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_046.csv`; n=5; SHA256 `a35f2053c8f8120da49104ac3ec1f4100a12d8b45d9598f0365f3d5286d69258`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_047.csv`; n=5; SHA256 `acf4eaaeebb6f7e3239757989a3f83fd1550a270040d8afcc90f93d39333b07c`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_048.csv`; n=5; SHA256 `2428a9eb7a3901075dadcb990fe4aa51c859e69107b192ba9dd0c986a74365a8`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_049.csv`; n=5; SHA256 `a2d41e930c70e9a7753e9b5844b940801193a5244416dbaee4632fd1e476eaea`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_050.csv`; n=5; SHA256 `689853ba76cd4f347c18af347ab0db9d9ece1d735bc3ef6b3b1e66fdc936f8e7`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_051.csv`; n=5; SHA256 `746324fc2f1b2de9384b9ea4753ba79bd0f7f3b6847fc9635fdf5277ecc2784f`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_052.csv`; n=5; SHA256 `f44e729dca43a5420ad0e5d0ca1bef3423e2c46569f34d9349b0af1db58001ee`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_053.csv`; n=5; SHA256 `ec5326448ee63a242846330a2456dedc6c133e93202cf13d8c4c992c5ceeeb31`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_054.csv`; n=5; SHA256 `c2d839881bbf3bc9a294085ad4558ace0ea4d457c3c11c13c7918a3e966f15b5`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_055.csv`; n=5; SHA256 `41faf02b9b061e7582fc9375b60859fc4a5031da70f26fda63bb402c9f72749c`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_056.csv`; n=5; SHA256 `c4f752f9031cd6bd13c890f5f0fe18382d1092f4abed826c470437f11005a194`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_057.csv`; n=5; SHA256 `332d160bce2f66f09b970591528f960508efd27b6c72c8be21415ff4a656fa8c`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_058.csv`; n=5; SHA256 `0513672f98fe8794b9de23b19a76b141e65288f300cbd014cf6b89938c9b8953`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_059.csv`; n=5; SHA256 `b9db25c0d58780dee530b86bb3cbae763eeecbd701c743f6269ad7289628011e`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_060.csv`; n=5; SHA256 `d081e9ca106d0be1c9ec663ea704f816cf15a494f7497da1ccb26986edec491c`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_061.csv`; n=5; SHA256 `31072c91e2b23742eac68b831a334398eed2b35cd83e35088eee6ea8dc3b197d`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_062.csv`; n=5; SHA256 `112dd9fa3bde755386fe19d426fe0faceba5ef9b776a454abf4fa59a5c9dcc27`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_063.csv`; n=5; SHA256 `4527d395169b8d6a5b573150754a1908e6e60bec333937c9b11cbab7212710e5`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_064.csv`; n=5; SHA256 `64b29e42076fe42db2af1e94d0c9b6c73058a89f204f29c07c035b3678e8fe3f`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_065.csv`; n=5; SHA256 `52718230c97b9d8bf09af5be45b75249fe52245d8c390f118aeaa4542fc3b065`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_066.csv`; n=5; SHA256 `4a2f0464f95fc7011d9f60fbfefbe9bffeb3999df729a61f6a34bd7176e25c92`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_067.csv`; n=5; SHA256 `0450e60e1c19ef9bba461d88bf6797fb3668a60739f6e8f20eebcc9fd62c466a`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_068.csv`; n=5; SHA256 `b3e06057f566087734112d242003b0c14988f836ad58012eaf53d41612da4018`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_069.csv`; n=5; SHA256 `969798aee785a4a11cc9f559436de7e25681fca9af0a7232a2ef7450aa7d4011`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_070.csv`; n=5; SHA256 `c331c52d102f6508ecb467b7ff43299b2cd1a60f391612dee0da260f7b70298a`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_071.csv`; n=5; SHA256 `11d786c32e3256843e506a1ec23aeede6a4c07c277db6002b7d2d8b6648a00b8`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_072.csv`; n=5; SHA256 `96ffacde9cf3a49f4c1f893165dbd620cbb19be69e155685a6d640f0f0c908e3`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_073.csv`; n=5; SHA256 `00d8300fcb17d2ddfc3bf4f0406125bea25c377dffc23eea0fa9bf553938f70c`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_074.csv`; n=5; SHA256 `9a93d3d9448be749aede394e6350c66e8d49d41644a27b917e3c2ae90cfa2088`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_075.csv`; n=5; SHA256 `6825a9fc1bdf7ccea7b9d23eaac36907199e35094529ff5740ad75aa4afe6461`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_076.csv`; n=5; SHA256 `03b591ed1b04e432dc60e7648239641411d2fb36fe67e090a5af8fc4e05e2efc`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_077.csv`; n=5; SHA256 `fe7693d97889cacbb86db0ef2080976c19f2b1decf3e3b58658cab8148e1aa26`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_078.csv`; n=5; SHA256 `3fba0e545090d4596107e8924a7a14ab8cef9f30a6bc8d4271cc20d054a4cba4`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_079.csv`; n=5; SHA256 `b6c64eac847beeae46d82179e179a3cea1d065edd9ad47c381c9799c56ad72d5`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_080.csv`; n=5; SHA256 `db04c4f66580778c7ee4ab7fb75ca3da8fbdc3e6fa12913ce8679771abf9c254`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_081.csv`; n=5; SHA256 `9b4f5550694c8ceada9d4db3b24501617eca4ef468961596d2700a3012003c69`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_082.csv`; n=5; SHA256 `d8b206051748d0ff9c11567f0425d51ef78bc0ab773a2b228a9944447727a9c1`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_083.csv`; n=5; SHA256 `a48e656a5c5529d769dbf4099f23ebda3b441098b15ef9264b070cad4af36aea`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_084.csv`; n=5; SHA256 `f6d7c62944ef5cc29a522372e616510db14962325d7e598aa671a8509f32a8c2`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_085.csv`; n=5; SHA256 `5a3d1c10544f8f8fc36524c3c5ba7724c9ce67121eb884fe909fe80cec70e3ae`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_086.csv`; n=5; SHA256 `9abac97c0dd6c1440269ac49da0b6ecde65d1bfc8903cbe0a82f48610f6455ba`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_087.csv`; n=5; SHA256 `ceab6136bf06ec737d044c37ef9002e00a4734fa6eeb0e307ef4b5673fd7e567`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_088.csv`; n=5; SHA256 `a75e11a1654e9a14d31a9793f8b1bd73abff8b839c9a02d418b13c28af521034`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_089.csv`; n=5; SHA256 `65ff7c5d507979be9f4313f3508735a636e7645e0a9274c2e2a9707d3182424a`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_090.csv`; n=5; SHA256 `ebc9ebb36e76ed9031f70611f91c9345cb2e884c1b4f43c31e67e9ff891ea8e2`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_091.csv`; n=5; SHA256 `b7c62558c86b6076908e99c5b8202ea92d266d3cdf848d92d78ed3a6860864c2`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_092.csv`; n=5; SHA256 `6943205de0479a952ff9368546346b95d2b3b5824d05cd424dc700bb8957f5ab`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_093.csv`; n=5; SHA256 `0e38bd488fe976f904cc1c0479ea4e73752ec4fed2de062b786dc8c43c61d323`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_094.csv`; n=5; SHA256 `c43288a0a7498fdcc4c2aba593095a3ca4e43ce0c9b4232500537ebbfa0f8605`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_095.csv`; n=5; SHA256 `a1b2b71afb42145558e8238cb505fd22790033d001e5eb257ad0d6fb775d6134`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_096.csv`; n=5; SHA256 `62b314cb380b7d551ff4a37e5bc2931b572ce157093f29e2e564d0fd20fc17e1`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_097.csv`; n=5; SHA256 `2a05f6a7891df1d18787953877b14b9c328b990fd6e42fed8ff03875253ab299`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_098.csv`; n=5; SHA256 `1eb4233ab36f8567f2eaaf1feedf59ba3024e1c3dcb64c0dcd15fd79d6569708`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_099.csv`; n=5; SHA256 `3d177d6aed4c6609886668fa7d9254f2a839eb63e4252ad62ab02ba6438b2f11`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_100.csv`; n=5; SHA256 `1dd76d663d28d1d0595a40e32ea3baeeffc914804720ab2c07a0a411d7098eec`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_101.csv`; n=5; SHA256 `5fdfd297f77b2a9903373bbc79b5fed2eb425d8964d56d0e5d84438e2b2a04f0`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_102.csv`; n=5; SHA256 `b83f3ea6da0be1bac687fd685ce9a7ff781a4915dd1d13a67788b69685ea9248`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_103.csv`; n=5; SHA256 `2ee53c9e3bdac4fdd8a940950f1aa1e6b80856b41558141087209db436db3c1c`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_104.csv`; n=5; SHA256 `d78daa41266e0bd43e020ecb37e22bf80f5652ccb3e2bcf264d64241002a283c`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_105.csv`; n=5; SHA256 `c3e6ebd0dc9641feb8ac023f7019f5c06fb9934da760eecf5ed87e1d36837105`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_106.csv`; n=5; SHA256 `c91fea9be51f0a4020c763186641f501ee6044752fc0578462b3067e43f5b258`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_107.csv`; n=5; SHA256 `7bcfaf9154df501ae4beeb20a43a8fb7a132803614ae4331ed93d8c58df48bc2`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_108.csv`; n=5; SHA256 `daa3b28fdca3726d4a180e8bd8f0d401419f38001585c3c3bb44947fa334fc6d`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_109.csv`; n=5; SHA256 `68e64feb41a775399b510b5b3f9ff496b7484d04d4638924b32455f38ad17fdb`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_110.csv`; n=5; SHA256 `c227d0ebfb14d69bc4360107d036b0ca3a9b2afadaabe8928753c4fe1442a410`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_111.csv`; n=5; SHA256 `92437eb82624cca5fa62711f82260c754ae5be20033f5618306319fc3e757d9b`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_112.csv`; n=5; SHA256 `cc0255674bc5d994a82f6da95d0df7b40b8049cbb2acada3b7129fdab2ad6377`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_113.csv`; n=5; SHA256 `0facdf06d2d8a329adc008889d00aea5cb506c53eb4f688a6b8ebc804963db2e`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_114.csv`; n=5; SHA256 `80e62d09381e9be0c6e497c864fb4336cbb3d5713bbb0d8e989c514ddc93c120`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_115.csv`; n=5; SHA256 `c2eae0731d85b158ca52690f5b9386c2e868ff8cfea496596c680cdaefe067f1`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_116.csv`; n=5; SHA256 `71ca1c58f0bc8d1e0b9abcc2b945286111f2aad666b0bde6928e89aa7e8c2575`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_117.csv`; n=5; SHA256 `eb8a650a6fff2f87e069d8314e4a273722a372aae7ca0eb28f30ae2df5d978dd`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_118.csv`; n=5; SHA256 `e4e2705d7165ddfb75c1e1387daa7282771ac93e67a5c8b440aa02afeb629ea3`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_119.csv`; n=5; SHA256 `536d73f397b52af7df080d996a8ac0f39295ea5fe4bd646ad6b041d8a55bcd6a`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_120.csv`; n=5; SHA256 `936f46ff9e7b565f506975550fe40d46d8dc51c8ee0b6d31c5a1a28f0d22b54e`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_121.csv`; n=5; SHA256 `e6e927ae96b326a0ac02a0f7076405d844c68aca3ba65c8be25b9991be60379f`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_122.csv`; n=5; SHA256 `0c44eb1f4867327876ec6227a88e9e237cd16ffbceb83eaf61657b4bc8c6bc05`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_123.csv`; n=5; SHA256 `8c8748fa6cf57bb8844bd89c13c86e2c08d0a56bc2fc2d5ff42d329e46e72cf5`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_124.csv`; n=5; SHA256 `0ab36fcbb38d075bff852bf450c0682ec20484f172f8280485e5466ec78b0ab9`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_125.csv`; n=5; SHA256 `b529d8757780e9ef1b8e9554a8e1ee57831a317f078dac1c976871ba4530e15a`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_126.csv`; n=5; SHA256 `b56584bf31deec42b7d273228e51d86e7d35b532f2852208697f9f5cb963ad2a`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_127.csv`; n=5; SHA256 `71b91f395007bafbbbaf335d204e44b4b769714974e2b892450c155b47e2d85d`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_128.csv`; n=5; SHA256 `1c209ef4f7fee1b55ff6e6ba14d0505294042401309f739d782ec6195c8adb24`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_129.csv`; n=5; SHA256 `c340ca5e66e3b57de0dcfec0b32ccc66e6e2b26e45ed3b787e54850ab5f2178d`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_130.csv`; n=5; SHA256 `c17d34c3509f7b8819a5d4818cbac825743f6215fa0483e9541544d7fe15ec57`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_131.csv`; n=5; SHA256 `1423485b03e21577bb92171e8a3fd452bbf54b742d27576739b00c4e1fe3111e`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_132.csv`; n=5; SHA256 `c234c9db41ac8a3bfdc95bdde22732750ef21b39aa24e54a1610827b22f35ecb`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_133.csv`; n=5; SHA256 `9dc9a9af2b832e68091aff1741313c2f60404747e4eeecbe92b6b020875d3330`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_134.csv`; n=5; SHA256 `10b87986b2ffa57b162f1ff38d6b3b49a2c0878b69aa65a0a5dc2789c83abdd7`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_135.csv`; n=5; SHA256 `cf49b6a518c6511a3eb5f2670f9a15d4f29ffa966e09c9dc42fa14c37217020c`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_136.csv`; n=5; SHA256 `f4893f013c7da5c94a56e761d8a373b68428b446de0b095eec8b7beb95519d71`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_137.csv`; n=5; SHA256 `cf6417c923f30d1854df8a1605bbd6d097e14f5fbb7f6a94754824e68061f2d8`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_138.csv`; n=5; SHA256 `b2e7a48193c3f82ca037c0ca171b74c8854c92e9441254f5478dab408ac3fd01`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_139.csv`; n=5; SHA256 `d03a52822939a4e780d56f4d0c63867cdd4382602c7266c57b14cdc4919afe33`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_140.csv`; n=5; SHA256 `448d9c9adbf1d80461abd9425d539caa775c754b1994777bb28989f7c2833871`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_141.csv`; n=5; SHA256 `dc7168437645a9ba281046787396c632124e73a706d70dba99323ad2f2a5dc4d`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_142.csv`; n=5; SHA256 `8575acc01985bf9686258c913e6d776a401d47912be3b78221e509995837220e`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_143.csv`; n=5; SHA256 `7a0c3dbe4407ae2221753a89a053c766978c98330d08bd38c96802365d6acbaf`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_144.csv`; n=5; SHA256 `3915aed56c0f2e65c7a524a3b4944e230aba163054158062b31f33ed17b11d36`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_145.csv`; n=5; SHA256 `4160fe9584b6ff327bf43e4faa6fe4a6f54e3d1681c6188dbbf4a5071d9a37c3`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_146.csv`; n=5; SHA256 `35fd24754afca66208f29ac474bbd4b930fbcabe848e74d5ff34a196a136d4b6`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_147.csv`; n=5; SHA256 `c33d21b860cb335fe7c620662f477d618393b85957205fb1c31b7786f7ade3d0`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_148.csv`; n=5; SHA256 `a6ba1745584488f8bd3001890827e5d0c65bee7002c27f17dd70f7d11986100d`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_149.csv`; n=5; SHA256 `8f6b174b04fb5670f5121ed2b8f1081441040eb51608afadd7d60c5129ca31ea`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_150.csv`; n=5; SHA256 `cbf48bc789ede6ea10a05c3959365650ad7c0b9db903028154bcc3c79fa63b30`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_151.csv`; n=5; SHA256 `4df37656bad5b3dd946e8f6dc8bcb3d5d4bff0ac2984634ac41c0419125a3e0b`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_152.csv`; n=5; SHA256 `6926feb35fa197b3e5d25119255e376d0e8a73df4fe22476380f26fac352c304`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_153.csv`; n=5; SHA256 `ae6b8f9a8c90d6cd07fe1aff3cd8f13614285257ed9cf9e675e5e8406dca1767`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_154.csv`; n=5; SHA256 `cf2a88a992bfd0c329a6294730a019f6bcc00942cfda56477bd92cc719877871`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_155.csv`; n=5; SHA256 `677c01cc26030217347150120e97e97399e33cd8ae1594438574271fc97379f3`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_156.csv`; n=5; SHA256 `5cb37e2b8e03f06b205e8616d0e3ecd4286fc7dfef0ea7ec3b8cbb9c22a95b9b`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_157.csv`; n=5; SHA256 `0fe5bf86f4f448f4d8779b356c3302cd92b5d5991d209fe63de242954b419486`
- decisions: `D:\CLAUDE\Project\Human-development\repo\review\hd17_production\screening\holdout\HOLDOUT_blind_decisions_checkpoint_158.csv`; n=5; SHA256 `f0ba39eddcbebed7e5bd37f84403b06cc557743562c9d16ff56685efb53132ef`
- classifier input SHA256: `f4401273582156d84b5185b6fbac7bdd3354248745112bd17203308bf25a1e1b`
- predictions SHA256: `0d7e0c81c5fbc64d3a1f790a11f21f0d035e231d5aca0fadb2ddf708928c7ea7`
- run-meta: classifier_version=0.3.1; n=900; decision_sha256=`2d76387d5b9bc63eeececd9e9842815f488a80c15c20e0b3b5933a9c00989679`; input hashes before==after: True

Reference-only interval diagnostics (not the primary gate):

- `weighted_sensitivity_weighted_precision`: sensitivity=INSUFFICIENT_EVIDENCE, precision=INSUFFICIENT_EVIDENCE, overall=INSUFFICIENT_EVIDENCE
- `unweighted_sensitivity_unweighted_precision`: sensitivity=PASS, precision=INSUFFICIENT_EVIDENCE, overall=INSUFFICIENT_EVIDENCE
- `unweighted_sensitivity_weighted_precision`: sensitivity=PASS, precision=INSUFFICIENT_EVIDENCE, overall=INSUFFICIENT_EVIDENCE

## Limits

Single AI assessor (VERA) also produced calibration gold; no independent credentialed human review; title/abstract screening only; HD-16 OPEN; acceptance 0/39; doses D; mass classification and auto-exclusion HOLD.

No thresholds, classifier rules, samples or labels were changed by this report.
