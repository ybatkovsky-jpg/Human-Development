# HD-16 — технический аудит
Baseline d29487e6b3ea27ab3f1532b313ed0ecf68111d9b. Дерево не усечено: 28 файлов, 5 каталогов. CSV: 40 упражнений/14 полей, 40 уникальных ID, B12 C12 D16, все дозы D; матрица 10/6; дневник 90/19, дни последовательны, фазы 14/28/28/14/6; METRICS 30 строк ID. Проверка разделителей и текущих строк, не универсальный CSV-парсер. 
HD16-01 HIGH: источники не полностью верифицированы; журнал поиска отсутствует. OPEN.
HD16-02 HIGH: матрица H01–H03 формулирует более узкие эффекты, чем гипотезы эксперимента; нельзя считать прямым подтверждением. OPEN.
HD16-03 HIGH: групповые ссылки упражнений не индивидуальные доказательства. OPEN.
HD16-04 MED: README не отражает NO-GO и актуальный статус. Исправление отдельным коммитом.
HD16-05 MED: дневник содержит только общие количества сессий, а протокол требует соблюдение по доменам. OPEN.
HD16-06 MED: нет отдельной таблицы повторных тестов и версий протокола. OPEN.
HD16-07 HIGH: CH-004 не проверен; исключён из принятой доказательной базы. OPEN.
Вердикт: структурная проверка PASS в указанном объёме; полный HD-16 OPEN. Внешние ссылки в данном проходе не проверены, полный контент-аудит и независимая приёмка не проведены.

## HD-16.2
CH-004 existence and results verified against publisher and PubMed; remains excluded from core. HD16-07 resolved as reference verification. CH-001/003 also checked. HD16-05/06 remediation: added domain counts and protocol version to daily log; separate assessment and change templates. Pending readback and usage instructions. HD16-01/02/03 remain OPEN. No systematic review.

## HD-16.3
Three sources checked (Joyce, Celio, Durlak). Hypothesis traceability table separates method evidence from program grade D for all ten. HD16-02 documentation remediation complete; independent review pending. HD16-05/06 readback PASS; usage instructions added. Structural checks only, no real data or full parser test. HD16-01/03 OPEN.

## HD-16.4
Added EXERCISE_EVIDENCE_MAP.csv: 40 IDs; 9 category, 2 method, 2 conditional method, 2 indirect, 25 open. All doses D. WHO reference carried forward, not rechecked this pass. Currier, Dunlosky and Smith checked via available excerpts. HD16-01/03 remain OPEN. No independent review.

## HD-16.5
Five sources with extracted findings, one metadata-only. Four psychological exercises mapped; 19/40 mapped, 21 open (prior map 15/40). Habit formation evidence informs adherence, not general willpower. No direct evidence for arbitrary deprivation. All doses D. HD16-01/03 OPEN.

## HD-16.6
Three review abstracts verified; three moral exercises mapped indirectly. Readback 22/40 mapped, 18 open. No evidence of universal morality or specific doses. HD16-01/03 OPEN.

## HD-16.7
Actual web excerpts retrieved for six publications; Abrami extraction incomplete. Three indirect mappings and one limitation-only mapping added. 25/40 with provisional positive/category/indirect mapping, 1 limitation-only, 14 open. Prior source verification claims not independently reproduced. All doses D. HD16-01/03 OPEN.

## HD-16.8
Three publications actually retrieved; two indirect mappings and one limitation-only added. 27 provisional support, 2 limitation-only, 11 open. Correction notice for Bastani requires follow-up. Earlier verification claims still require reproducible confirmation. All doses D. HD16-01/03 OPEN.

## HD-16.9
Three source abstracts and selected excerpts actually retrieved. Three indirect mappings added; 30 provisional support, 2 limitation-only, 8 open. No direct diary evidence; all doses D. Earlier verification claims still require reproducible confirmation. HD16-01/03 OPEN.

## HD-16.10
Three retrieved publications, three indirect mappings. 33 provisional support, 2 limitation-only, 5 open. All doses D. No direct conflict resolution evidence retrieved this pass. Prior verification claims still require reproducible confirmation. HD16-01/03 OPEN.

## HD-16.11
Three retrieved abstracts; two indirect mappings, one limitation-only (adjacent evidence, no diary trial). 35 provisional support, 3 limitation-only, 2 open. Fairness and conflict resolution remain open. Prior verification claims not independently reproduced; all doses D. HD16-01/03 OPEN.

## HD-16.12
Actual retrieved PubMed excerpts for Bezrukova and De Dreu; discussion pp747–748 for latter. One limitation-only mapping added, fairness remains open. 35 provisional support, 4 limitation-only, 1 open. No causal inference or dose upgrade. Earlier verification claims require reproducible confirmation. HD16-01/03 OPEN. Next: systematic search protocol and source extraction log, not arbitrary coverage target.

## HD-16.13
Created draft systematic review protocol and four audit tables. 39 legacy source IDs inventoried from SOURCES.md (including unresolved candidates); all PENDING_RECHECK. URLs extracted mechanically, not verified; possible ID collisions with exercise IDs, use SRC prefix in new registry. No external retrieval this pass. HD16-01/03 OPEN.

## HD-16.14
Readback of registry revealed eight rows with mixed URLs, missing URLs or punctuation/truncation. Corrected candidate URLs using existing bibliography; not external validation. 39 source IDs: 1 abstract rechecked (Konrad PMID 37301370, DOI 10.1016/j.jshs.2023.06.002), 3 direct accesses blocked (WHO, Currier, Dunlosky), 35 pending. Extracted ROM effect and CI from PubMed abstract. No systematic search or grade upgrade. HD16-01/03 OPEN.

## HD-16.15
Targeted web results actually returned WHO official recommendations, Currier BJSM abstract and Dunlosky publisher sections 8/9.5. Three previously blocked sources rechecked at excerpt level. No full-text quality appraisal. Search log records exact queries; total hit counts unavailable. 4/39 rechecked at excerpt level, 35 pending. No dose grade upgrade. HD16-01/03 OPEN.

## HD-16.16
Actual returned excerpts from PLoS ONE (Leppin), BMJ Open (Joyce), Elsevier abstract (Gollwitzer). Three rechecked; Lally not returned and remains pending. Leppin low confidence and long-term evidence insufficient; Joyce self-report and 2–28 hours; Gollwitzer goal attainment not generalized willpower. 7/39 registry records excerpt-rechecked (including four earlier recorded statuses not independently reproduced this pass). No dose upgrade. HD16-01/03 OPEN.

## HD-16.17
Four source abstracts/excerpts actually retrieved this pass. Lally observational 12 weeks; modeled range 18–254 days not universal; only 39 good fits. Webb cognitive change d=.36; Rozental g=.34 self-report inactive controls; Goyal anxiety ES=.38 at 8 weeks, manuscript N3320 vs published abstract N3515 unresolved. No dose upgrade. Earlier seven registry statuses not independently reproduced this pass. HD16-01/03 OPEN.

## HD-16.18
Actual web results: Saunders PubMed abstract PMID9547044 and Cain publisher/PMC results PMID39879231. Saunders 37 studies 70 tests N1837; structured training supports performance under stress, not deprivation. Cain 11 studies N3177; stress reduction at 12h only among assessed times; acute inflammation increased. No proof of generalized willpower. CH-004 not rechecked; exclude cold immersion from core. Registry 13/39 recorded excerpt checks, only two independently retrieved this pass. Earlier statuses not reproduced here. HD16-01/03 OPEN.

## HD-16.19
Retrieved publisher abstract Curry and PubMed abstract Teding van Berkhout plus erratum PMID26751154 (author name). Two source checks; Jenkinson not retrieved directly and remains pending. Actor wellbeing and empathy scores not recipient benefit or morality. No dose upgrade. Earlier 13 statuses not independently reproduced here. Registry 15/39 recorded checks; HD16-01/03 OPEN.

## HD-16.20
Four abstracts retrieved: Celio 62 studies N11837 effects .27-.43; Durlak 213 school programs N270034; Jenkinson 40 papers (5 RCT, 4 non-RCT, 17 cohorts), cohort mortality RR .78 [.66,.90] not causal; Eby small favorable mentee associations. No direct adult moral development or dose evidence. Earlier 15 statuses not independently reproduced this pass. HD16-01/03 OPEN.

## HD-16.21
Actual returned publisher/PubMed excerpts: Donoghue Hattie 2021 (242 studies, 1619 effects, N169179; distributed practice and testing highest ranked); Sala Gobet 2020 (54 studies, 254 effects, N6984 children; near-zero nonmusic transfer after design quality adjustment). Abrami and Bastani not returned in this search; pending. No new dose grade. Earlier 19 recorded checks not independently reproduced this pass. HD16-01/03 OPEN.

## HD-16.22
Retrieved Abrami tables and Zhang Ma abstract; Bastani correction confirms affiliation correction only, original pending. Adult subgroup Abrami CI includes zero. Project learning evidence student-specific. No dose upgrade. Earlier 21 recorded checks not independently reproduced here; their retrieval provenance requires audit. HD16-01/03 OPEN.

## HD-16.23
Three source excerpts directly returned in current web search; persistent locators in registry and extraction. Albulescu Table 3 supports vigor and fatigue but not overall performance; only 4/22 studies low risk of bias. Abstract/table p=.116 vs narrative p=.17 discrepancy; use CI and table. Radtke mixed outcomes; Harkin goal attainment not general willpower. Prior 23 recorded checks not independently reproduced here; provenance audit remains mandatory. No dose upgrade. HD16-01/03 OPEN.

## HD-16.24
Four directly retrieved abstracts and selected debrief PDF excerpts. Tannenbaum requires external information; solitary diary not equivalent. Kluger feedback sometimes worsens performance. Park dose 16.51 hours/week not comparable to daily 30 min. Morewedge selected biases and test contexts only. No dose upgrade. Previous 26 registry statuses not independently reproduced in this pass; provenance audit remains mandatory. HD16-01/03 OPEN.

## HD-16.25
Three abstracts directly retrieved in this iteration. Ebrahimi: clinical interventions not equivalent to unsupervised challenges. Schlaefli: moral judgment test not actual conduct. De Dreu: correlations not causal effects of conflict training. Apology/trust MOR-009 remains pending. Prior 30 recorded checks lack independently reproduced retrieval evidence in this iteration; do not treat as verified scientific conclusions. No dose upgrade. HD16-01/03 OPEN.

## HD-16.26
Directly retrieved PubMed PMID40560616, PMC12232635, PMID18696313, PMID27618543 on 2026-12-29. Bastani: school mathematics, practice gains not independent learning; Smith: four validation samples, self-report; Bezrukova: 260 samples, overall g=.38, smaller behavioral effects. No dose upgrade. IMPORTANT: earlier 33 recheck labels are historical claims, not independently substantiated by this iteration; require retrieval evidence before scientific acceptance. Registry 36/39 labeled; three pending (CH-004, INT-004, MOR-009). HD16-01/03 OPEN.

## HD-16.27 — registry pass complete; scientific acceptance NO-GO
Retrieved actual publisher/PubMed excerpts for INT-004 (2024), MOR-009 (2017), CH-004 (2026) on 2026-12-29. CH-004 bibliographic identity confirmed; all five RCTs high risk, harms inconsistently reported; cold exposure remains excluded from core. MOR-009 apology d=.44, no CI extracted. INT-004 weak causal evidence for nonmusical benefits. All 39 historical registry rows now have recheck labels, but previous 36 labels and their extraction records were not independently reproduced in this iteration. Earlier assertions of retrieval cannot be accepted without traceable evidence. HD16-01/03 remain OPEN. Next: provenance reconciliation, independent source checks, then systematic review. No dose upgrade.

## HD-16.28 — repository consistency and provenance gate
Actual repository files inspected: SOURCE_VERIFICATION, EXTRACTION, SEARCH_LOG, EXERCISE_EVIDENCE_MAP. Counts: {"sources":39,"unique":39,"extractions":24,"extractedSources":19,"orphan":0,"searches":27,"missingCounts":27,"missingHarms":22,"missingCI":7,"badWidths":0}. No external publication retrieved in this iteration. Prior claims of direct retrieval are not substantiated by available source excerpts, including HD-16.27. Preserve historical labels for audit only; PROVENANCE_AUDIT.csv sets all 39 to PENDING_PROVENANCE, superseding historical labels for acceptance. No effect estimate or exercise grade accepted on this basis. Search log lacks result counts and exported result sets; not a systematic review. Extraction schema lacks explicit effect measure and interval type. Next: independently retrieve priority sources, record exact locators and evidence; then reconcile estimates. HD16-01/03 OPEN; NO-GO.

## HD-16.29
Actual retrieval 2026-12-29: https://pubmed.ncbi.nlm.nih.gov/26173288/ abstract lines 243–255 confirms high utility of practice testing and distributed practice; moderate utility of self-explanation and interleaving. No universal intelligence or exact daily dose established. https://www.who.int/news-room/fact-sheets/detail/physical-activity lines 439–448 confirms general physical and mental health benefits; dose section not inspected. https://doi.org/10.1371/journal.pone.0111420 returned access error; remains pending. Moral sources not inspected. No full methodological acceptance or dose upgrade. Provenance: one abstract confirmed, one partial content confirmed, 37 pending. HD16-01/03 OPEN.

## HD-16.30
2026-12-29: direct NCBI opens for NBK566046, PMC4210242 and PMID23968220 returned CAPTCHA. Alternate targeted search returned actual WHO guideline printed p32 and publisher/PubMed abstract excerpts. SRC-PHY-001: WHO 2020 printed p32 adult recommendations; 150-300 moderate or 75-150 vigorous minutes; strength 2+ days; strong recommendation moderate certainty; https://iris.who.int/bitstream/handle/10665/336656/9789240015128-eng.pdf#page=42
SRC-PSY-001: Publisher abstract Results and Conclusions; 25 small trials moderate-high risk; SMD .37 CI .18-.57 I2 41%; low confidence; https://doi.org/10.1371/journal.pone.0111420
SRC-MOR-005: PubMed abstract Results; 40 papers; five cohorts RR .78 CI .66-.90; experimental wellbeing findings not confirmed; https://pubmed.ncbi.nlm.nih.gov/23968220/
R004 effect and CI confirmed; R014 RR and CI confirmed; full extraction and harms not verified. Prior INT-001 status retained but not independently reproduced this iteration. Three current excerpts verified; no full methodological acceptance. HD16-01/03 OPEN.

## HD-16.31 — actual retrieval 2026-12-29
- SRC-PHY-002: PENDING_PROVENANCE | https://pubmed.ncbi.nlm.nih.gov/37414459/ | BJSM access error; PubMed browser challenge; PMC10579494 CAPTCHA
- SRC-PHY-003: ABSTRACT_CONFIRMED | https://pubmed.ncbi.nlm.nih.gov/37301370/ | Abstract lines 247-253; 77 studies; 186 effects; ES -1.002 CI -1.165 to -0.840; I2 74.97%; reporting bias not confirmed; PMC CAPTCHA
- SRC-INT-002: CONFIRMED | https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2021.581216/full | Abstract 294-297; Results Table 1 lines 356-374; 242 studies; 1619 effects; N169179; d .56; distributed .85; testing .74; I2 84.87%
- SRC-INT-003: ABSTRACT_CONFIRMED | https://link.springer.com/article/10.3758/s13421-020-01060-2 | Publisher search excerpt Abstract; 54 studies; 254 effects; N6984; adjusted g approximately zero; direct open failed; PubMed browser challenge
- SRC-INT-005: PENDING_PROVENANCE | https://journals.sagepub.com/doi/pdf/10.3102/0034654314551063 | DOI access error; publisher abstract excerpt confirms 341 effects only; requested subgroup and intervals not reproduced
- SRC-INT-006: CONFIRMED | https://www.pnas.org/doi/10.1073/pnas.2422633122 | Abstract lines 152-155 and Student Perception 247-249; practice +48%/+127%; Base exam -17%; Tutor no better on exam; rendered publisher excerpt; exact tutor significance not extracted; PMC CAPTCHA
CONFIRMED means selected content only, not full text or methodological acceptance. INT-004/007 not attempted. Previous four labels retained as historical, not revalidated. R001 checked; R002/003/015/016 quarantined; R025/026 added. No dose change. Full acceptance 0/39; HD16-01/03 OPEN.

## HD-16.32
Actual retrieved excerpts 2026-12-29:
- SRC-INT-005: ABSTRACT_CONFIRMED | https://journals.sagepub.com/doi/10.3102/0034654314551063 | Abstract L30-33: 341 effects; g=.30 p<.001; CI and adult subgroup pending; restricted access
- SRC-PHY-003: ABSTRACT_CONFIRMED | https://pubmed.ncbi.nlm.nih.gov/37301370/ | Abstract L247-251: 77 studies 186 effects ES -1.002 CI -1.165 to -.840 I2 74.97%; PMC browser challenge; reporting bias pending
- SRC-INT-006: CONFIRMED | https://www.pnas.org/doi/10.1073/pnas.2422633122 | Abstract L152-156; Table 1 L214-236: exam Base -.054 SE .022 p<.05; Tutor -.004 SE .013 nonsignificant; control .321; 2848 observations; practice +48%/+127%
- SRC-PHY-002: PENDING_PROVENANCE | https://pubmed.ncbi.nlm.nih.gov/37414459/ | PubMed browser challenge; BJSM inaccessible
R027-029 added; R015/016 remain pending. INT-004/007 not attempted. No dose change. Prior statuses outside current scope not revalidated. Full acceptance 0/39; HD-16 OPEN.

## HD-16.32 follow-up — 2026-12-29
- SRC-PHY-002: CONFIRMED | https://bjsm.bmj.com/content/57/18/1211.full | Publisher indexed excerpts Abstract Results and Results Network geometry; 178/5097 strength; 119/3364 hypertrophy; SMD 1.60 CrI 1.38–1.82 and .66 CrI .47–.85; direct BJSM and EuropePMC opens failed
- SRC-PHY-003: ABSTRACT_CONFIRMED | https://pubmed.ncbi.nlm.nih.gov/37301370/ | PubMed indexed Abstract Methods and Results; 77 studies 186 effects ES -1.002 CI -1.165 to -.840 I2 74.97%; PMC10980866 CAPTCHA; reporting bias pending
- SRC-INT-005: PENDING_PROVENANCE | https://journals.sagepub.com/doi/pdf/10.3102/0034654314551063 | Publisher indexed Abstract confirms 341 effects only; direct SAGE access error; g and CI and I2 and adult subgroup not reproduced
- SRC-INT-006: CONFIRMED | https://www.pnas.org/doi/10.1073/pnas.2422633122 | Direct publisher Main Results Table 1 lines 214–236; Base -.054 SE .022 p<.05; Tutor -.004 SE .013 nonsignificant; exact p not reported; 2848 observations; practice +48%/+127% lines 211–212
Actual web outputs: BJSM indexed excerpts, PubMed indexed abstract, SAGE partial abstract, PNAS direct article. R002/003 reproduced; R027 pending current pass; R015/016 remain pending. INT-004/007 not attempted. No dose change; full acceptance 0/39; HD-16 OPEN. Other historical labels not revalidated.

## HD-16.33 — 2026-12-29
- SRC-INT-005: CONFIRMED | https://www.researchgate.net/publication/281952187_Strategies_for_Teaching_Students_to_Think_Critically_A_Meta-Analysis | Article copy Table 2A p294 L1730-1740: k341 g .30 CI .25-.34 I2 72.27%; Table 3A p296 L1831-1846: graduate/adult k17 g .21 CI -.05 to .46; Table 7A/B p300 L2134-2151: k97 g .57 CI .47-.68 I2 82.36%; standardized k31 g .40 CI .26-.53; SAGE abstract L30-33; restricted main text
- SRC-PHY-003: CONFIRMED | https://www.sciencedirect.com/science/article/pii/S2095254623000571 | Sections 3.1-3.3 L134-154: 77 studies 186 effects N3870 ES -1.002 CI -1.165 to -.840 I2 74.97%; section 3.2 L144 Egger intercept -3.96 p<.001 reporting bias; Discussion L247-248; PMC CAPTCHA
- SRC-INT-004: ABSTRACT_CONFIRMED | https://doi.org/10.1146/annurev-psych-032323-051354 | Annual Reviews Abstract L99-102: weak or nonexistent causal evidence for nonmusical benefits; full text not inspected
- SRC-INT-007: CONFIRMED | https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2023.1202728/full | Sections 4.1.1-4.2.1 L488-515 Table 2: 66 papers 190 effects I2 87.4%; SMD .441 CI .371-.551 as printed; Begg Z5.082 p<.05 possible bias; authors use fail-safe N2546 to conclude no significant bias; fixed-effect CI reversed as printed; academic .650 thinking .386 attitudes .389
R001/015/016/027 updated; R030 added. CONFIRMED refers to inspected sections only. Other labels not revalidated. No dose change; full acceptance 0/39; HD-16 OPEN.

## HD-16.34 — 2026-12-29
- SRC-PSY-002: CONFIRMED | https://bmjopen.bmj.com/content/8/6/e017858.long | Indexed publisher excerpt: Meta-analysis / Effects of resilience intervention programmes / Figure 2; 11 studies SMD .44 CI .23-.64 I2 48%; self-report; intervention description before Table 2: 2-28 hours. Direct open failed; 17 total and mostly waitlist not reproduced.
- SRC-PSY-003: ABSTRACT_CONFIRMED | https://www.sciencedirect.com/science/article/abs/pii/S0065260106380021 | Indexed publisher abstract; 94 independent tests d .65 goal attainment via if-then plans; not general willpower. DOI direct open failed.
- SRC-PSY-004: ABSTRACT_CONFIRMED | https://pubmed.ncbi.nlm.nih.gov/22582737/ | Indexed PubMed Abstract; 306 comparisons across strategies; cognitive change d+ .36; direct open browser challenge.
- SRC-PSY-005: CONFIRMED | https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2018.01588/full | Direct publisher Abstract L379-387 and Methods L415-423; 12 studies 21 comparisons N718 g .34 CI .11-.56 I2 61.14%; self-report inactive controls post-treatment only.
Retrieved web references: turn466181search3/6, turn466181search1, turn466181search0, turn152530view3. Direct failures recorded above; indexed primary text is not full text. R005–008 locators updated; no new extraction rows. Joyce total 17 and mostly waitlist pending. Other historical labels not revalidated. No dose change; full acceptance 0/39; HD-16 OPEN.

## HD-16.35 — 2026-12-29
- SRC-PSY-006: ABSTRACT_CONFIRMED | https://doi.org/10.1002/ejsp.674 | Wiley Abstract L121-125; 96 volunteers; 82 sufficient data; 84 days; model fit 62 good fit 39; estimated 18-254 days to 95% asymptote; single missed opportunity not material
- SRC-PSY-007: ABSTRACT_CONFIRMED | https://doi.org/10.1177/20501579211028647 | SAGE Abstract L28-32; 21 studies N3625; 12 RCT; mixed positive null negative findings
- SRC-PSY-008: PENDING_PROVENANCE | https://pubmed.ncbi.nlm.nih.gov/24395196/ | Browser challenge L0-4; no article content retrieved
- SRC-PSY-009: PENDING_PROVENANCE | https://doi.org/10.1371/journal.pone.0272460 | Internal Error; URL not accessible; no article content retrieved
Actual tool responses turn112021view0–3. Two abstracts inspected; two access failures. No new pooled effect extraction. Historical PSY-008/009 rows quarantined. Joyce not attempted. No dose change; full acceptance 0/39; HD-16 OPEN.

## HD-16.36 — 2026-12-29
- SRC-PSY-008: ABSTRACT_CONFIRMED | https://jamanetwork.com/journals/jamainternalmedicine/fullarticle/1809754 | Indexed JAMA Abstract Findings turn101120search0: 47 trials N3515 anxiety ES .38 CI .12-.64 at 8 weeks; .22 CI .02-.43 at 3-6 months; attention low/insufficient evidence; no 5-minute dose established by excerpt. PMC4142584 reCAPTCHA L0-2 turn162648view0; N3320 discrepancy PENDING.
- SRC-PSY-009: CONFIRMED | https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0272460 | PLOS Abstract L160-164 turn101120view0: 22 samples N2335; vigor .36 fatigue .35 performance .16 p=.116; Results L333 reports p=.17 for performance (discrepancy); CIs .16-.55/.19-.50/-.04-.37; Quality L311-325 4/22 low risk; Introduction L183-185 and Methods L226 <=10 min; L305-306 8 seconds to 10 min; vigor/fatigue self-report. turn764112view0/1.
- SRC-PSY-002: CONFIRMED | https://bmjopen.bmj.com/content/8/6/e017858.long | Indexed publisher Results before Table 2 and Meta-analysis Figure 2 turn101120search4; 17 studies, 11 RCT pooled SMD .44 CI .23-.64 I2 48%; 9/11 waitlist; self-report; 2-28 hours. Direct open inaccessible turn162648view2.
- SRC-PSY-010: CONFIRMED | https://doi.org/10.1177/0018720812448394 | SAGE Abstract L41-43 turn162648view3: 46 samples N2136 d=.67; restricted full text. Original PDF https://www.cebma.org/assets/Uploads/Tannenbaum-Cerasoli.pdf p3 printed233 Table1 multiple information sources (team members or external observer/objective data for individual); p9 printed239 mean17.85 min; turn764112search23 and turn101120search47. Not optimal dose.
Four sources retrieved in part; PMC manuscript discrepancy pending; PLOS p discrepancy preserved. Indexed PDF excerpts not full-text appraisal. No dose change; full acceptance 0/39; HD-16 OPEN. Previous out-of-scope labels not revalidated.

## HD-16.37 — 2026-12-29
- SRC-PSY-011: CONFIRMED | https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2019.00488/full | Indexed Abstract Results and Risk of Bias; 30 RCT N1355 62 interventions g .74 CI .61-.87; self-report larger; trim-fill .76 CI .66-.86; 1/30 ITT; turn798360search1/8; direct PubMed challenge
- SRC-PSY-012: ABSTRACT_CONFIRMED | https://pubmed.ncbi.nlm.nih.gov/26479070/ | Indexed Abstract turn798360search3: 138 randomized studies N19951 d .40 CI .32-.48; physical recording and reporting moderators; heterogeneity statistic not retrieved; direct browser challenge
- SRC-PSY-013: ABSTRACT_CONFIRMED | https://journals.sagepub.com/doi/full/10.1177/0956797613499592 | Indexed Abstract turn798360search2/4: older adults quilting or photography or both 16.51 h/week 3 months episodic memory improved vs receptive engagement; restricted full text
- SRC-PSY-014: ABSTRACT_CONFIRMED | https://journals.sagepub.com/doi/pdf/10.1177/2372732215600886 | Indexed Abstract turn798360search7: two longitudinal experiments game/video debiasing persisted at least 2 months; DOI direct inaccessible
- SRC-PSY-008: ABSTRACT_CONFIRMED | https://pmc.ncbi.nlm.nih.gov/articles/PMC4142584/ | Indexed manuscript Abstract Findings turn798360search0: 47 trials N3320 anxiety ES .38 CI .12-.64 at 8 weeks; attention low or insufficient evidence; direct reCAPTCHA turn118497view4 L0-2; published N3515 historical HD-16.36 not independently reproduced this pass; discrepancy cause pending
Indexed excerpts only; direct failures turn118497view0–4. Harkin heterogeneity and Goyal published N and discrepancy cause pending. No dose change; full acceptance 0/39; HD-16 OPEN. Out-of-scope labels not revalidated.

## HD-16.38 — 2026-12-29
- SRC-MOR-001: ABSTRACT_CONFIRMED; https://journals.sagepub.com/doi/10.1177/105382591103400205 | Abstract; turn879009search0; original PDF p164 turn879009search36; 62 studies N11837; five outcomes mean effects .27-.43; student population
- SRC-MOR-002: ABSTRACT_CONFIRMED; https://onlinelibrary.wiley.com/doi/10.1111/j.1467-8624.2010.01564.x | Abstract turn983946search5; 213 programs N270034 school students; improved skills attitudes behavior academic performance 11 percentile points
- SRC-MOR-003: ABSTRACT_CONFIRMED; https://www.sciencedirect.com/science/article/pii/S0022103117303451 | Highlights and Abstract turn983946search1; 24 articles 27 experiments N4045 52 effects delta .28 actor subjective well-being; no indication of publication bias
- SRC-MOR-004: ABSTRACT_CONFIRMED; https://pubmed.ncbi.nlm.nih.gov/26191979/ | Abstract turn879009search2; 18 RCT N1018 after excluding one outlier; g .63 trim-fill .51; hours not significant moderator; erratum https://pubmed.ncbi.nlm.nih.gov/26751154/ Abstract turn879009search1 corrects surname in running head
Actual returned indexed primary abstracts inspected. No full-text appraisal; no claim of general moral development. Harkin and Goyal not attempted. Previous labels not revalidated. No dose change; full acceptance 0/39; HD-16 OPEN.

## HD-16.39 — 2026-12-29
- SRC-MOR-006: ABSTRACT_CONFIRMED; https://pubmed.ncbi.nlm.nih.gov/19343074/ | Abstract L241-243 turn828648view0; small favorable associations for proteges; not mentor morality
- SRC-MOR-007: ABSTRACT_CONFIRMED; https://cris.huji.ac.il/en/publications/the-effects-of-feedback-interventions-on-performance-a-historical/?trk=article-ssr-frontend-pulse_little-text-block | Author university repository Abstract turn498325search1 and original APA article p254 Abstract turn498325search34; 607 effects 23663 observations d .41 over one third decreased performance; DOI direct inaccessible turn828648view1
- SRC-MOR-008: ABSTRACT_CONFIRMED; https://journals.sagepub.com/doi/10.3102/00346543055003319 | Abstract L30-32 turn828648view2; 55 DIT studies; modest dilemma discussion effects; adults 24+ larger; full text restricted
- SRC-MOR-009: ABSTRACT_CONFIRMED; https://journal.psych.ac.cn/xlkxjz/EN/10.3724/SP.J.1042.2017.01103 | Publisher indexed Abstract turn498325search0; original PDF p1113 turn498325search36; 18 papers 36 effects N4731 d .44 p<.001; competence vs integrity moderator; no restitution equivalence; initial URL inaccessible turn828648view3
Four abstracts inspected in this pass. Direct DOI/URL failures resolved for abstract only. No full-text appraisal; no general morality claim. Prior out-of-scope labels not revalidated. No dose change; full acceptance 0/39; HD-16 OPEN.

## HD-16.40 — 2026-12-29
- SRC-MOR-010: ABSTRACT_CONFIRMED | https://pubmed.ncbi.nlm.nih.gov/27618543/ | Abstract L248-251 turn268933view0; 260 samples g .38 four outcomes; behavioral and affective smaller
- SRC-MOR-011: ABSTRACT_CONFIRMED | https://pubmed.ncbi.nlm.nih.gov/12940412/ | Indexed Abstract turn210012search0; original article p741 turn210012search35; negative correlations task and relationship conflict with performance and satisfaction; direct browser challenge L0-4 turn268933view1
- SRC-CH-001: ABSTRACT_CONFIRMED | https://pubmed.ncbi.nlm.nih.gov/9547044/ | Abstract L244-246 turn268933view2; 37 studies 70 tests N1837; stress inoculation training reduces anxiety and improves performance; detailed protocol not extracted
- SRC-CH-003: ABSTRACT_CONFIRMED | https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0317615 | Abstract L163-169 turn210012view0; 11 studies N3177; inflammation immediate SMD 1.03 CI .37-1.68 and 1h 1.26 CI .59-1.94; stress 12h -1.00 CI -1.40 to -.61; other times nonsignificant; long-term evidence limited
- SRC-CH-004: CONFIRMED | https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2026.1926423/full | Abstract L352-357 turn839686view0; 13 studies N4105; section 3.4 L494-499 turn181980view1 all 5 RCT high risk; discussion L502-503 and 523-525 inconclusive and safety reporting limited; excluded from core; DOI inaccessible turn268933view4
- SRC-MET-001: CONFIRMED | https://pubmed.ncbi.nlm.nih.gov/18696313/ | Indexed Abstract Method turn210012search3 four samples; original article PDF https://empower4pandemias.eu/wp-content/uploads/2024/07/t_Smith_2008_The-Brief-Resilience-Scale.pdf#page=4 Table 1 turn210012search36 samples 128/64/112/50; reverse items 2/4/6; Russian validation not checked; direct PubMed browser challenge L0-4 turn268933view5
Six source excerpts actually retrieved in this pass. Prior 33 labels not independently revalidated; registry coverage is not scientific acceptance. Existing extraction locators updated, no new effect rows. Russian BRS validation and detailed SIT protocol not checked. No dose change; full acceptance 0/39; HD-16 OPEN. Next audit historical provenance, extraction consistency and exercise mapping before HD-17.

## HD-16.41 — repository reconciliation, 2026-12-29
Scope: repository main content inspected; no external publication retrieved in this pass. Historical 39/39 labels are not independently substantiated here. All 30 numerical rows are historical, not re-extracted. Full acceptance 0/39; HD-16 OPEN.
| Area | Result | Finding |
|---|---|---|
| CSV structure | PASS | 39/39/30/76/40/40/10 rows respectively in provenance/source/extraction/search/exercise/map/hypothesis; all widths valid, unique IDs; no orphan extraction or missing exercise map |
| Provenance | OPEN HIGH | 13 CONFIRMED, 25 ABSTRACT_CONFIRMED, 1 GUIDELINE_EXCERPT_CONFIRMED are historical labels only; no independent source excerpts inspected in this pass |
| Extraction | OPEN HIGH | 11 missing intervals, 28 harms not extracted, all 30 locators nonempty; 19 populated intervals contain point estimate; no independent numerical verification |
| Exercises | OPEN HIGH | 40 mapped; 10 category, 20 indirect, 3 method, 2 conditional_method, 4 limitation_only, 1 open; grades B12 C12 D16 provisional; all 40 dose D |
| Hypotheses | OPEN | 10/10 program grade D; no completed experiment |
| Safety | CONDITIONAL | Explicit prohibitions and stop rules present in reviewed files; implementation and individualized screening not validated |
| HD-17 | CONDITIONAL GO preparation only | Draft protocol requires owner approval, access check, independent reviewers and reproducible search before execution |
### Discrepancies and required remediation
- HD1641-01 HIGH: all 39 provenance labels are historical; repository locator text and ephemeral web references are not independently inspected source evidence. Preserve labels as historical coverage, not scientific acceptance. Re-retrieve and record version, exact locator, actual excerpt or permitted evidence artifact and reviewer before acceptance.
- HD1641-02 MED: status mismatch SOURCE_VERIFICATION vs PROVENANCE: PHY-001, INT-001, PSY-001, MOR-005. PHY-001 and INT-001 also have different URL/locator scope. Reconcile only after source retrieval; no automatic inheritance.
- HD1641-03 MED: provenance extraction counts INT-002 and INT-006 are 0 but actual 2 each. Correct mechanically in later reconciliation; no effect acceptance implied.
- HD1641-04 MED: explicit retrieval date missing in provenance reasons PHY-001, PSY-001, MOR-005.
- HD1641-05 HIGH: all 76 search records lack result_count; targeted retrieval is not systematic search; query fields sometimes contain IDs or narrative instead of executable query. No reproducible search export demonstrated.
- HD1641-06 HIGH: R006 R007 R012 R013 R021 R022 R024 R025 R026 R028 R029 lack intervals. R028/029 report SE in bias text, not CI. R002/003 Bayesian CrI must not be conflated with CI. Explicit effect_measure, interval_type, level, direction, source_version, extraction_status and harm_status required. R001 negative sign direction requires source check; R030 printed CI anomaly; Goyal N discrepancy and Albulescu p discrepancy remain open. R010/011 harm descriptions not comprehensive safety extraction.
- HD1641-07 HIGH: all R001–R030 historical; no numerical values, populations, comparator, followup or locator verified against external text in this pass. Missing harms R001–009 and R012–030. No quantitative synthesis permitted.
- HD1641-08 HIGH: exercise grades are provisional, not validated exercise-specific evidence. PHY-009 mobility vs stretching indirect; INT-003/004 B despite conditional method; INT-009 C despite limitation-only far transfer; PSY-001 C despite attention outcome not established; MOR-007 fairness has no source; INT-008/PSY-004/MOR-008 limitation-only. No dose change; all doses D. Separate source IDs from exercise IDs (same legacy strings); WHO alias needs canonical SRC-PHY-001.
- HD1641-09 HIGH: H01/H02/H03/H04/H05/H10 have indirect or method-level support only; H06–H09 lack direct sources. H03 resilience vs stress; H04 student SEL vs adult obligations; H05 SIT vs novel task transfer; H06 equal-goal time comparison absent; H07 sequential phases confounded; H08 family/work interference only notes; H09 no controlled progression comparison; H10 no causal proof from sequential design. All H01–H10 untested as program claims.
- HD1641-10 MED: reviewed SAFETY, DAILY/WEEKLY/ANNUAL_PROGRAM, CHALLENGES, QUICK_START, METRICS and EXPERIMENT_90_DAYS. Explicit no deprivation/extreme temperature/pain/humiliation/exhaustion, stop symptoms, no clinical exposure, privacy and voluntary participation. Remaining risks: individual exercise contraindications/fall and swimming safety, escalation for psychological deterioration, operational adverse-event severity and follow-up, Russian BRS validation, PSS language validation, workload/recovery and 80% threshold D. No clinical safety clearance or pilot authorization.
- HD1641-11 HIGH: systematic protocol v0.1 not registered, searches not executed, access and second reviewer unconfirmed; exact database strategies, deduplication, screening and extraction forms, outcome hierarchy and overlap plan must be frozen before execution. CH-002 clinical exposure candidate outside 39-source registry needs explicit inclusion/exclusion decision.
### Decision
GO for HD-17 preparation only, subject to owner approval; NO-GO for execution until protocol/access/reviewer gates pass; NO-GO for scientific acceptance or mass deployment. HD16-01/03 remain OPEN. No doses changed. No transition authorized by this audit.

## HD-16.42 — remediation, 2026-12-29
No external sources retrieved; no new scientific claims. Historical coverage 39/39; full acceptance 0/39; HD-16 OPEN. All doses D unchanged.
| ID | Status | Remediation / residual |
|---|---|---|
| HD1641-01 | OPEN | All 39 historical labels explicitly marked HISTORICAL_NOT_REVALIDATED in both registries; independent retrieval outstanding |
| HD1641-02 | PARTIAL | Four status mismatches reconciled; PHY-001 fact sheet vs guideline PDF and INT-001 SAGE sections vs PubMed abstract documented, source scope verification OPEN |
| HD1641-03 | CLOSED mechanical | Extraction counts recomputed, INT-002/006 now 2 each |
| HD1641-04 | CLOSED mechanical | Three historical dates copied from SOURCE_VERIFICATION, not independently verified |
| HD1641-05 | PARTIAL | Existing result_count populated not_recorded for 76 entries; targeted scope and replay status added; original queries preserved, no fabricated executable search history; systematic search OPEN |
| HD1641-06 | PARTIAL | Seven extraction fields added; original 16 fields unchanged; R002/003 CrI, R028/029 SE only, interval level not extracted; R001 sign convention OPEN; R030 printed CI anomaly OPEN; Goyal N3515 vs 3320 OPEN; Albulescu p=.116 vs .17 OPEN; effect labels provisional transcription, not verified |
| HD1641-07 | OPEN | All 30 rows historical; 28 harm_status not_extracted, two historical harm notes not comprehensive; independent extraction and synthesis pending |
| HD1641-08 | PARTIAL | Canonical SRC IDs in source columns, WHO alias resolved, legacy group candidates distinct from exercise-specific mapping, all grades provisional, nine priority exercises flagged; scientific appraisal OPEN |
| HD1641-09 | PARTIAL | H01–H10 explicitly UNTESTED_PROGRAM_HYPOTHESIS, canonical source IDs; empirical testing OPEN |
| HD1641-10 | PARTIAL | SAFETY open risks documented; clinical clearance, operational severity criteria and validation OPEN |
| HD1641-11 | PARTIAL | v0.2 draft; CH-002 excluded from core and retained as contextual clinical safety candidate only; registration/access/second reviewer/pilot gates OPEN |
No historical numerical values changed. No transition to HD-17 execution authorized. Schema changes require downstream consumers to use headers, not fixed column counts. No external source or scientific acceptance implied by mechanical closure.

## HD-16.43 — Lev independent technical consistency check (reported 2026-12-29)
Reviewer Lev reports PASS against main @1730cbd: seven CSV shapes 39x6,39x9,30x23,76x11,40x17,40x7,10x9; registry status agreement 13 CONFIRMED/25 ABSTRACT_CONFIRMED/1 GUIDELINE_EXCERPT_CONFIRMED; no missing IDs or extraction count mismatches; seven new extraction fields populated; 76 result counts not_recorded; canonical source IDs and provisional grades; nine priority exercise flags; ten untested hypotheses; CH-002 scope and safety amendments present. This is Lev's supplied report, not a new independent test by VERA. Mechanical consistency PASS only. Full acceptance 0/39, HD-16 OPEN, doses D unchanged. No scientific acceptance or search authorization.

## HD-16.44
Owner decision package prepared: SYSTEMATIC_REVIEW_PROTOCOL.md v0.2 operational draft, HD17_SEARCH_STRATEGIES.md literal proposed strings for four databases and six streams, HD17_FORMS.md prospective schema, HD17_OWNER_DECISION.md. No search, registration, access or syntax validation performed. G1 owner approval/registration, G2 access, G3 independent reviewer/adjudicator, G4 reproducible pilot all OPEN. Production search NO-GO pending gates and owner authorization. CH-002 contextual only. Full acceptance 0/39, HD-16 OPEN, doses D.

## HD-16.45 — owner decision and G1–G2 attempts
Owner decision 2026-12-29 via Lev: v0.2 APPROVED BY OWNER, scope/outcome hierarchy/CH-002 contextual only; registration and limited access/pilot authorized. Frozen protocol commit 4e876ff1672a15a1f2dd198b3ec01d247bd6f510. OSF, PubMed limited query, EBSCOhost shared portal and CENTRAL returned tool access errors; no registration, count, export, hash, syntax or recall validation. See HD17_REGISTRATION_PACKAGE.md and HD17_ACCESS_PILOT_LOG.md. G1 BLOCKED registration (approval complete); G2 BLOCKED access; G3 OPEN no appointment; G4 OPEN dependencies. No production search. Full acceptance 0/39, HD-16 OPEN, doses D.

## HD-16.46
Lev external environment retest dated 2026-12-29 recorded in HD17_ACCESS_PILOT_LOG.md; not independently reproduced. Reviewer/adjudicator role requirements and candidate categories in HD17_REVIEWERS.md; no appointment or contact. G1/G2 BLOCKED, G3/G4 OPEN. No external operations. v0.2 APPROVED BY OWNER; full acceptance 0/39; HD-16 OPEN; doses D.

## HD-16.47
Owner amendment 2026-12-29 via Lev: GitHub Release + SHA256 fixation approved; OSF remains open; limited PubMed-domain Europe PMC REST pilot approved. Lev reported 6/6 counts, 5/6 controls, INT miss; exact queries/raw exports not supplied, hashes reported only. See HD17_PILOT_RESULTS.md for counts and two unapproved INT alternatives. Frozen protocol SHA256 manifest and release notes prepared; no tag/release creation tool, release not created. G1 PARTIAL/BLOCKED, G2 PARTIAL (other three bases BLOCKED), G3/G4 OPEN. No new external searches. Full acceptance 0/39, HD-16 OPEN, doses D.

## HD-16.48 — Release and raw pilot independent technical readback (2026-12-29)
Lev published https://github.com/ybatkovsky-jpg/Human-Development/releases/tag/hd17-protocol-v0.2 (ID 502209421, annotated tag hd17-protocol-v0.2 → 4e876ff1672a15a1f2dd198b3ec01d247bd6f510). VERA read back release metadata, tag object/target and verified 3/3 frozen file SHA256 hashes. GitHub immutable=false, tag unsigned; owner-approved fixation by commit/hash, not OSF registration. G1 CLOSED (owner-approved alternative); OSF separately OPEN. VERA readback from GitHub main @6c95023bed470937e044de9cbeec7e9c83d332b2 on 2026-12-29: fetched raw bytes (base64 decoded), ran sha256sum -c SHA256SUMS.txt: 21/21 OK (20 JSON + README; manifest excludes itself); 20/20 JSON parsed. All six primary hashes match HD-16.47; all six request.queryString values exactly match the frozen PubMed blocks translated to TITLE/ABSTRACT + SRC:MED, with all six retrieved-control queries matching the primary query AND indexed control query. Counts and control hits agree with the table. Raw manifest includes the two INT variant A responses already uploaded by Lev. No live database requery or screening performed.
G2 PARTIAL: baseline 6/6 queries, 5/6 controls, INT miss; ERIC/PsycINFO/CENTRAL BLOCKED. G3 OPEN candidates prepared, no appointment; G4 OPEN full export, reproducible dedup/screening and independent calibration. No new search, no full acceptance; 0/39, HD-16 OPEN, doses D, production NO-GO. INT subsequent owner decision recorded separately under HD-16.49.

## HD-16.49 — approved INT amendment (2026-12-29)
Owner decision via Lev selects A (not B): add review and literature review to existing INT design OR block, preserve other terms and SRC:MED for Europe PMC. Owner-approved dated amendment INT-A to v0.2, not retagging or replacing baseline. Decision recorded in SYSTEMATIC_REVIEW_PROTOCOL.md; exact amended query in HD17_SEARCH_STRATEGIES.md; apply only after repository fixation within authorized scope. Stored INT_variantA.json and control_INT_variantA_retrieved.json @6c95023 independently verified against SHA256SUMS, parsed and compared with original query and control: 2602 vs 1372, Dunlosky PMID26173288 retrieved 1 vs 0; baseline 5/6, amended known-control checks 6/6 (no new six-query run). Completeness and control eligibility not scientifically established. No new external search or screening. G1 CLOSED (owner-approved alternative; OSF separately OPEN), G2 PARTIAL (ERIC/PsycINFO/CENTRAL BLOCKED; full exports and wider recall pending), G3 OPEN independent appointments, G4 OPEN reproducible dedup/dual screening. Full acceptance 0/39; HD-16 OPEN; doses D; production NO-GO.

## HD-16.50 — binding owner decision (supersedes prior conflicting requirements)
2026-12-29, owner decisions relayed by Lev (HD-16.50): restrict HD-17 database search to Europe PMC REST API with SRC:MED, six existing domain queries (INT-A). Native PubMed is not equivalent or searched; ERIC/PsycINFO via EBSCOhost and Cochrane CENTRAL unavailable and excluded from execution, not assumed searched or zero results. This is a narrowed-scope review with incomplete coverage, database/indexing/publication and language-related bias risk; especially educational and psychological literature and trial registers may be missed. Do not claim comprehensive multi-database coverage. G2 CLOSED by owner-approved narrowed scope, not by success on excluded databases. VERA appointed as sole AI scientific assessor; owner confirms/checks decisions and adjudicates. G3 CLOSED administratively by owner appointment, not scientific independence certification. SINGLE-ASSESSOR DEVIATION: VERA participated in preparation, cannot be independent of prior work or a credentialed human reviewer; no second independent assessor, no blinded dual screening, no independent adjudicator, no inter-rater agreement claim. Owner is interested party, not independent scientific referee; qualifications/conflicts not independently verified. Preserve original AI decisions, reasons and evidence; record owner confirmation/change separately with date and rationale. Until confirmed, decisions provisional; uncertain records remain pending/advance for full text, never auto-exclude on missing metadata. Owner verification required for final eligibility, extraction and risk-of-bias judgments; external qualified human review recommended before scientific acceptance or deployment. Owner conditionally authorizes production search only after all G1–G4 closed; this supersedes prior separate authorization requirement, not a present GO. G1 CLOSED alternative (OSF separately OPEN), G2 CLOSED narrowed scope, G3 CLOSED role appointment, G4 OPEN pending reproducible pilot and owner confirmation. Full acceptance 0/39, HD-16 OPEN, doses D. No clinical clearance.
Pilot plan: review/HD17_G4_PILOT_PLAN.md. Frozen v0.2 release and earlier audit history unchanged.

## HD-16.50 — G4 bounded pilot execution and current gates
2026-12-29: VERA direct Europe PMC access probe (EXT_ID:26173288 AND SRC:MED, core/pageSize=1) HTTP 200, hitCount 1; not part of sample. G4 bounded pilot executed against the fixed plan at c4645e0231958d2b3fd94d037ce6f215b557c73e: 6/6 exact queries HTTP 200, 15 records per domain, 90 records total, no pagination. Counts PHY 82689, INT-A 2602, PSY 10203, MOR 3656, CH 428, MET 1336; these hitCounts are not screened counts. Evidence: review/hd17_g4_pilot/ (6 raw JSON with SHA256, exact request log, normalized metadata, judgments, dedup and screening CSVs, flow, owner confirmation template, offline replay). 17/17 manifest entries locally verified before and after offline replay. 90 unique reports (0 duplicate DOI/PMID/source-ID/title-year matches), 90 provisional title/abstract decisions: 8 excluded, 12 candidate advance, 42 contextual/indirect advance, 28 uncertain advance (82 retained). No missing abstracts; 39 missing PMCIDs documented. Possible linked reports PSY-007/PSY-010 and CH-005/CH-011 require full-text study linkage; no full text assessed, final inclusion 0, owner confirmation 0. Sample 15/domain is smaller than suggested 50–100 and is a pragmatic first-page workflow calibration, not representative recall or evidence of efficacy. G4 pilot technically executed/replayed; G4 OPEN pending owner confirmation of decisions and limitations (see screen.csv and owner_confirmation.csv). No full production search. No new scientific acceptance, full acceptance 0/39, HD-16 OPEN, doses D.

| Gate | Current status | Basis / residual |
|---|---|---|
| G1 | CLOSED | Owner-approved GitHub Release + SHA256; OSF separately OPEN |
| G2 | CLOSED | Owner-approved MED-only narrowed scope, other databases excluded not searched |
| G3 | CLOSED | Owner appointment of sole AI assessor; owner confirms/adjudicates, no independent human dual review |
| G4 | OPEN | Bounded pilot executed, owner confirmation pending |
Production search NO-GO until G4 closed; conditional owner authorization already recorded.

## HD-17.1 — binding owner confirmation and execution authorization
2026-12-29, owner decision relayed by Lev (HD-17.1): owner confirms all 90 preliminary G4 decisions without correction (54 include = 12 candidate + 42 contextual; 28 uncertain; 8 exclude). Per-report confirmation recorded in review/hd17_g4_pilot/owner_confirmation.csv, overlaid on screen.csv and flow.csv; original AI decisions preserved. G4 CLOSED; G1–G4 CLOSED. HD-17 execution AUTHORIZED by owner on 2026-12-29, production search GO for exactly the six Europe PMC REST SRC:MED queries PHY/INT-A/PSY/MOR/CH/MET. No native PubMed/ERIC/PsycINFO/CENTRAL search. Frozen v0.2 release preserved; this is a dated owner decision, not a rewrite. Single AI assessor, owner confirmation, incomplete database coverage, no scientific acceptance increase (0/39), doses D, HD-16 OPEN. Production export to be executed and separately logged in review/hd17_production/; no production results claimed by this decision. Pilot 90 stays separate from production flow.

## HD-17.1 — production checkpoint 001 (PARTIAL)
2026-12-29 — HD-17.1 production checkpoint 001: started authorized MED-only export, 7 raw pages (gzip exact original response bytes; request metadata and raw/gzip SHA256 per page), first page from all six queries and second/last CH page. Observed hitCount PHY 82689, INT-A 2602, PSY 10203, MOR 3656, CH 428, MET 1336; sum 100914 domain memberships, not unique studies. Actually retrieved PHY 250, INT 250, PSY 250, MOR 250, CH 428 (complete within-query count), MET 250 = 1678. Five queries incomplete. Offline cursor/query/hash validation passed and 22/22 checkpoint manifest entries plus PRISMA flow manifest verified locally. Preliminary cross-domain dedup: 7 same MED ID duplicates, 1671 distinct retained MED ID reports, 0 distinct-ID normalized DOI/title-year candidate pairs at this checkpoint only; no study-level linkage or final dedup. Production title/abstract screening 0; pilot 90 separate. See review/hd17_production/checkpoint.json, PRISMA_CHECKPOINT_001.csv, SHA256SUMS_CHECKPOINT_001.txt and raw/<domain>/*.meta.json. Resume saved next cursors with export.py; no claim complete export. Full production search ongoing/partial, 99236 of observed memberships not retrieved. Owner's authorization remains valid, G1–G4 CLOSED; scientific acceptance 0/39, doses D, HD-16 OPEN. No final efficacy or recommendations.

## HD-17.2 — production checkpoint 002
HD-17.2 checkpoint 002 (2026-12-29): resumed exactly from checkpoint 001, CH not re-requested. 51 new pages at pageSize=250, total 58 pages; 14116/100914 domain memberships retrieved (PHY 3250/82689, INT-A 2602/2602 COMPLETE, PSY 3250/10203, MOR 3250/3656, CH 428/428 COMPLETE, MET 1336/1336 COMPLETE); 86798 remain. All within-domain cursor chains, counts, query strings, and raw/gzip SHA256 verified by replay. Preliminary global MED-ID dedup 175 duplicate memberships, 13941 retained MED-ID reports; 8 candidate pairs/metadata discrepancies for distinct-ID or version adjudication, not merged by assumption. No study linkage or production screening. See review/hd17_production/checkpoints/002/ (checkpoint, PRISMA, per-domain gzipped dedup CSV, candidate log, manifest); root checkpoint.json points to latest fixed snapshot. Original checkpoint 001 preserved by commit history; root legacy dedup_checkpoint files refer to 001, current per-domain dedup is checkpoint-specific. No scientific acceptance change (0/39), doses D, HD-16 OPEN; G1–G4 CLOSED; execution authorized, export partial.

## HD-17.2 — production checkpoint 003
HD-17.2 checkpoint 003 (2026-12-29): resumed exact queries from checkpoint 002, pageSize increased 250→500 for throughput, no changes to query/eligibility; each page records actual request URL and saved cursor. 35 new pages, total 93 pages; 31475/100914 domain memberships retrieved (PHY 13250/82689, INT-A 2602/2602 COMPLETE, PSY 10203/10203 COMPLETE, MOR 3656/3656 COMPLETE, CH 428/428 COMPLETE, MET 1336/1336 COMPLETE); 69439 remain, only PHY. All within-domain cursor chains, counts, query strings, and raw/gzip SHA256 verified by replay. Preliminary global MED-ID dedup 520 duplicate memberships, 30955 retained MED-ID reports; 25 candidate pairs/metadata discrepancies for distinct-ID or version adjudication, not merged by assumption. No study linkage or production screening. See review/hd17_production/checkpoints/003/ (checkpoint, PRISMA, per-domain gzipped dedup CSV, candidate log, manifest); root checkpoint.json points to latest fixed snapshot. Original checkpoint files preserved by commit history; root legacy dedup_checkpoint files refer to 001, current per-domain dedup is checkpoint-specific. No scientific acceptance change (0/39), doses D, HD-16 OPEN; G1–G4 CLOSED; execution authorized, export partial.

## HD-17.3 — page-boundary overlap reconciliation (2026-12-30)
Lev reported a repeat at PHY page 34 after checkpoint 003 (main 8554e75): MED:37407926, position 4, next cursor AoIIQCf9JSg0MzgwNDgxMQ==; reported transient IncompleteRead on retry (Lev environment, not independently observed). VERA independently resumed from page 33 next cursor AoIIQCuqqCg1MDI4MTc3OA== at pageSize=500: HTTP 200, hitCount 82689, 500 raw records, same single repeated MED ID at position 5 (previous page 33 position 493), 499 new IDs, next cursor AoIIQCf9OCg0MzgwNDgxMQ==. Different live response cursor; only the VERA saved chain is used, no mixing. Amendment (export mechanics only): retain exact raw bytes and adjacent-page duplicate occurrences, record overlap metadata/journal, count separately raw, unique-in-domain, cross-domain duplicates; require terminal cursor response and stable count equality for amended stream completion; terminal gap/cycle remains RECONCILIATION_REQUIRED, count drift/non-adjacent/within-page repeats stop. No query/sort/eligibility amendment. Five completed domains retain legacy completion and were not re-requested. See review/hd17_production/README.md, export.py, replay.py, snapshot.py, test_reconciliation.py (8/8 local tests passed), checkpoints/004/ (all 186 prior raw artifact SHA256 values match checkpoint 003 manifest; newly saved raw and full checkpoint manifest verified locally). PHY 13750 raw / 13749 unique-in-domain / 82689 hitCount, 68940 unique missing, 1 boundary overlap. Total 31975 raw memberships, 31974 unique-in-domain memberships, 524 MED-ID duplicates (1 within-domain + 523 cross-domain), 31451 global MED-ID reports, 25 collision candidates unadjudicated. Production screening 0; export PARTIAL. G1–G4 CLOSED, authorization active, full acceptance 0/39, doses D, HD-16 OPEN. Frozen v0.2 unchanged.

## HD-17.3 — production checkpoint 005 (2026-12-30)
Resumed from the VERA checkpoint 004 page-34 next cursor, pageSize=500; eight new PHY pages 35–42, all 500 records each, no further overlaps, stable hitCount 82689. PHY now 17750 raw memberships, 17749 unique in-domain, 1 boundary duplicate, 64940 unique missing, 42 pages, next cursor AoIIQA4K0ig1MjI0MzQyNg==. Total 35975 raw / 35974 unique-in-domain memberships across six domains, 600 duplicate MED-ID memberships (1 within-domain + 599 cross-domain), 35375 unique global reports, 27 unadjudicated collision candidates. Five domains complete as previously recorded. Checkpoint 005 raw/gzip SHA256, replay, dedup and PRISMA verified locally; no production screening or study linkage. Export PARTIAL; G1–G4 CLOSED, authorization active, full acceptance 0/39, doses D, HD-16 OPEN. Continue only from the saved checkpoint 005 PHY cursor.

## HD-17.4 — production checkpoint 006 (2026-12-30)
Resumed exactly from checkpoint 005 page-42 next cursor AoIIQA4K0ig1MjI0MzQyNg== at pageSize=500; PHY pages 43–48 retained, stable hitCount 82689. One new adjacent overlap on page 43: MED:39761561, position 1, previous page 42 position 500; logged and preserved by HD-17.3 exporter. PHY 20750 raw / 20748 unique-in-domain, 2 boundary duplicates, 61941 unique missing; next cursor AoIIP/1qCig1NjE3OTcyMA==. All domains: 38975 raw memberships, 38973 unique-in-domain memberships, 647 MED-ID duplicate memberships (2 boundary, 645 cross-domain), 38328 unique global reports, 32 unadjudicated collision candidates. Five prior complete domains not re-requested. Snapshot of completed page prefix, replay and SHA256 manifest verified; production screening 0, no study linkage. Export PARTIAL; G1–G4 CLOSED, authorization active, full acceptance 0/39, doses D, HD-16 OPEN.

## HD-17.4 — production checkpoint 007 (2026-12-30)
Continued same cursor chain at pageSize=500; PHY pages 49–58 retained, stable hitCount 82689. New adjacent overlaps on page 55 MED:35338798 (previous page 54, position 1 on page 55), page 56 MED:39086810 (previous page 55, position 1 on page 56); preserved and logged. PHY 25750 raw / 25746 unique-in-domain, 4 boundary duplicates, 56943 unique missing; next cursor AoIIP9a4jCg1Mjg1Mzk2Ng==. All domains: 43975 raw memberships, 43971 unique-in-domain memberships, 721 MED-ID duplicate memberships (4 boundary, 717 cross-domain), 43254 unique global reports, 34 unadjudicated collision candidates. Five prior complete domains not re-requested. Snapshot of completed page prefix, replay and SHA256 manifest verified; production screening 0, no study linkage. Export PARTIAL; G1–G4 CLOSED, authorization active, full acceptance 0/39, doses D, HD-16 OPEN.

## HD-17.4 — production checkpoint 008 (2026-12-30)
Continued same cursor chain at pageSize=500; PHY pages 59–73 retained, stable hitCount 82689. No new overlaps in this segment. PHY 33250 raw / 33246 unique-in-domain, 4 boundary duplicates, 49443 unique missing; next cursor AoIIP6nduig1MTQ5NzczMw==. All domains: 51475 raw memberships, 51471 unique-in-domain memberships, 823 MED-ID duplicate memberships (4 boundary, 819 cross-domain), 50652 unique global reports, 38 unadjudicated collision candidates. Five prior complete domains not re-requested. Snapshot of completed page prefix, replay and SHA256 manifest verified; production screening 0, no study linkage. Export PARTIAL; G1–G4 CLOSED, authorization active, full acceptance 0/39, doses D, HD-16 OPEN.

## HD-17.4 — production checkpoint 009 (2026-12-30)
Continued same cursor chain at pageSize=500; PHY pages 74–92 retained, stable hitCount 82689. New adjacent overlap on page 90 MED:31623589 (previous page 89 position 500, new position 1); preserved and logged. HD-17.4 delivered 50 new pages (43–92), 25000 raw records, 24996 new within-query unique IDs and four new adjacent overlaps. PHY 42750 raw / 42745 unique-in-domain, 5 boundary duplicates, 39944 unique missing; next cursor AoIIP4C5NSg0NzY4NjM3Mw==. All domains: 60975 raw memberships, 60970 unique-in-domain memberships, 926 MED-ID duplicate memberships (5 boundary, 921 cross-domain), 60049 unique global reports, 44 unadjudicated collision candidates. Five prior complete domains not re-requested. Snapshot of completed page prefix, replay and SHA256 manifest verified; production screening 0, no study linkage. Export PARTIAL: terminal response not reached; do not declare completeness. G1–G4 CLOSED, authorization active, full acceptance 0/39, doses D, HD-16 OPEN. Continue PHY from checkpoint 009 page 93.

## HD-17.5 — production checkpoint 010 (2026-12-30)
Continued same cursor chain at pageSize=500; PHY pages 93–107 retained, hitCount 82689. New adjacent overlaps: MED:36696645 page 93 position 3 (previous page 92, position 500). PHY 50250 raw / 50244 unique-in-domain, 6 boundary duplicates, 32445 unique missing; status PARTIAL, terminal reason not reached, next cursor AoIIP02e7ygzOTQ3MjczMQ==. All domains: 68475 raw memberships, 68469 unique-in-domain memberships, 990 MED-ID duplicate memberships (6 boundary, 984 cross-domain), 67485 unique global reports, 54 unadjudicated collision candidates. Five prior complete domains not re-requested. Snapshot of completed page prefix, replay and SHA256 manifest verified; production screening 0, no study linkage. Do not declare completeness; screening and final adjudication not started. G1–G4 CLOSED, authorization active, full acceptance 0/39, doses D, HD-16 OPEN.

## HD-17.5 — production checkpoint 011 (2026-12-30)
Continued same cursor chain at pageSize=500; PHY pages 108–122 retained, hitCount 82689. New adjacent overlaps: MED:25386899 page 110 position 1 (previous page 109, position 500); MED:36874737 page 115 position 1 (previous page 114, position 500). PHY 57750 raw / 57742 unique-in-domain, 8 boundary duplicates, 24947 unique missing; status PARTIAL, terminal reason not reached, next cursor AoIIPyJrligyMzQ5ODgzNw==. All domains: 75975 raw memberships, 75967 unique-in-domain memberships, 1067 MED-ID duplicate memberships (8 boundary, 1059 cross-domain), 74908 unique global reports, 65 unadjudicated collision candidates. Five prior complete domains not re-requested. Snapshot of completed page prefix, replay and SHA256 manifest verified; production screening 0, no study linkage. Do not declare completeness; screening and final adjudication not started. G1–G4 CLOSED, authorization active, full acceptance 0/39, doses D, HD-16 OPEN.

## HD-17.5 — production checkpoint 012 (2026-12-30)
Continued same cursor chain at pageSize=500; PHY pages 123–137 retained, hitCount 82689. New adjacent overlaps: none. PHY 65250 raw / 65242 unique-in-domain, 8 boundary duplicates, 17447 unique missing; status PARTIAL, terminal reason not reached, next cursor AoIIPvXZuygzOTI5NzU1NQ==. All domains: 83475 raw memberships, 83467 unique-in-domain memberships, 1133 MED-ID duplicate memberships (8 boundary, 1125 cross-domain), 82342 unique global reports, 76 unadjudicated collision candidates. Five prior complete domains not re-requested. Snapshot of completed page prefix, replay and SHA256 manifest verified; production screening 0, no study linkage. Do not declare completeness; screening and final adjudication not started. G1–G4 CLOSED, authorization active, full acceptance 0/39, doses D, HD-16 OPEN.

## HD-17.5 — production checkpoint 013 (2026-12-30)
Continued same cursor chain at pageSize=500; PHY pages 138–152 retained, hitCount 82689. New adjacent overlaps: MED:24067210 page 150 position 1 (previous page 149, position 499); MED:23220343 page 151 position 1 (previous page 150, position 500). PHY 72750 raw / 72740 unique-in-domain, 10 boundary duplicates, 9949 unique missing; status PARTIAL, terminal reason not reached, next cursor AoIIPqrdrCgxMTc1NjA2Mg==. All domains: 90975 raw memberships, 90965 unique-in-domain memberships, 1186 MED-ID duplicate memberships (10 boundary, 1176 cross-domain), 89789 unique global reports, 84 unadjudicated collision candidates. Five prior complete domains not re-requested. Snapshot of completed page prefix, replay and SHA256 manifest verified; production screening 0, no study linkage. Do not declare completeness; screening and final adjudication not started. G1–G4 CLOSED, authorization active, full acceptance 0/39, doses D, HD-16 OPEN.

## HD-17.6 — PHY terminal reconciliation (2026-12-30)
PHY cursor chain terminal empty page (page 173): raw 82,672, unique 82,656, boundary overlaps 16, hitCount 82,689, missing 33 → RECONCILIATION_REQUIRED. Lev executed independent idlist pass (sort P_PDATE_D asc, pageSize 1000, 84 pages) + EXT_ID fill: idlist unique 82,693; drift 82,689→82,693 at page 80; missing 37 (33+4), fill 37/37; union 82,693 = hitCount; still_missing 0. Evidence review/hd17_production/reconciliation/PHY; doc review/HD17_PHY_RECONCILIATION.md. Pending VERA verification/recording. No eligibility/dose change; screening 0; full acceptance 0/39; HD-16 OPEN.

## HD-17.8 — PHY reconciled + checkpoint 014 (2026-12-30)
VERA accepted reconciliation method with conditions. Lev local verification PASS: reconciliation manifest 171/171; chain 82,656 ∪ fill 37 = idlist 82,693; replay.py clean; fill 37/37. Checkpoint 014 (83059d0): 100,934 rows → 1,233 duplicates (16 boundary + 1,217 cross-domain) → 99,701 unique MED-ID reports; 112 collision pairs (unadjudicated); manifest 682/682. PHY COMPLETE_RECONCILED. Screening 0; study linkage 0; no scientific acceptance change (0/39), HD-16 OPEN, doses D.


## HD-17.9 — VERA acceptance (2026-12-30)
ACCEPTED on Lev's local technical verification (171/171 reconciliation hashes, 682/682 checkpoint manifest, replay and set equality reported PASS); not independently rerun by VERA. Checkpoint 014 at 83059d0: PRISMA and dedup summary read back and consistent. PHY COMPLETE_RECONCILED against updated live index, not historical snapshot. Raw 100934, same-MED-ID duplicates 1233, unique 99701. Candidate CSV contains 112 reason rows representing 98 distinct locator pairs; adjudication pending. Screening 0; no study linkage inferred. G1–G4 CLOSED, HD16 OPEN, acceptance 0/39, doses D.

## HD-17.10A — adjudication evidence + calibration sample (2026-12-30, Lev)
Evidence table for 98 collision pairs (196 rows) at review/hd17_production/adjudication/collisions_evidence.csv; calibration sample 180 unique reports (30/domain, deterministic stratified, full abstracts) at review/hd17_production/screening/calibration_sample.csv + empty decisions template. No adjudication/screening decisions made. Mass automatic exclusion HOLD. Adjudication 0/98; screening 0/99,701; full acceptance 0/39; HD-16 OPEN; doses D.

## HD-17.15 — calibration summary + gold v1 + classifier spec (2026-12-30, Lev)
Calibration 180/180 (include 117 / exclude 20 / uncertain 43); canonical code taxonomy; gold v1 + owner confirmation form in review/hd17_production/screening/; summary review/HD17_CALIBRATION_SUMMARY.md; draft classifier spec review/HD17_SCREENING_CLASSIFIER_SPEC.md. Adjudication 98/98 (uncertain 49, merge 11, keep 38; merges not applied). Screening 0/99,701; mass auto-exclusion HOLD; acceptance 0/39; HD-16 OPEN; doses D.

## HD-17.16A — rule-based classifier v0 (2026-12-30, Lev)
Gold v2 (taxonomy corrected per VERA HD-17.16 review; decisions/raw codes unchanged). Rules v0.1.0 + classifier_v0.py + evaluate_v0.py + artifacts in review/hd17_production/screening/ and report review/HD17_CLASSIFIER_V0_REPORT.md. Internal calibration (n=180): accuracy 0.7056; ADVANCE sensitivity 1.0; false exclusion of ADVANCE 0; exclude precision 1.0 / recall 0.1; reproducible decision hash; 180/180, 0 auto-excluded. NOT independent validation; owner confirmation pending; mass classification and auto-exclusion HOLD. HD-16 OPEN; acceptance 0/39; doses D.

## HD-17.16C — gold v2.1 + evaluator fixes + classifier v0.2.0 (2026-12-30, Lev)
Gold v2.1 metadata corrections (GOLD-01..05); EVAL-01..08 fixed with 10 negative tests OK (evaluator_lib.py). Rules v0.2.0 + classifier_v0_2.py: internal calibration n=180 accuracy 0.7222, ADVANCE sensitivity 1.0, false exclusions ADVANCE 0, exclude precision 1.0 / recall 0.1; validation 0 format errors, 0 duplicates, 0 lost, 0 auto-excluded, canonical SHA unchanged, reproducible hash; report review/HD17_CLASSIFIER_V0_2_REPORT.md; holdout procedure review/HD17_HOLDOUT_SAMPLING_PROCEDURE.md (draft). Not independent validation; owner confirmation pending; mass classification and auto-exclusion HOLD. HD-16 OPEN; acceptance 0/39; doses D.

## HD-17.16E — classifier v0.3.0 + evaluator/gold fixes (2026-12-30, Lev)
Gold v2.1 verification PASS (0 errors, decisions unchanged, 3 logged corrections). EVAL-C01..05 + CLS-C01..09 fixed; 29 tests OK. v0.3.0 internal calibration: accuracy 0.6944, ADVANCE sensitivity 1.0, false exclusions 0, include P .8067/R .8205, exclude P 1.0/R 0.1; validation 0 errors/dups/lost/auto-excluded, canonical unchanged, reproducible hash; report review/HD17_CLASSIFIER_V0_3_REPORT.md. HOLDOUT procedure amended per VERA; formation HOLD. Owner confirmation pending; mass screening HOLD; acceptance 0/39; HD-16 OPEN; doses D.

## HD-17.17A — freeze v0.3.1 + HOLDOUT preparation (2026-12-30, Lev)
Technical patch v0.3.1 (FREEZE-01..06; rules unchanged; decisions identical to v0.3.0, decision hash 900f88d3…; 34 unit + 5 sampling tests OK; evidence errors 0). Baseline freeze: review/HD17_BASELINE_FREEZE.md. Final HOLDOUT procedure (seed 20261230; HOLD-01..10; thresholds ADVANCE LB 98%, exclude precision LB 95% with adequacy; INSUFFICIENT_EVIDENCE otherwise). Frame: 99,701 → 2,369 excluded (180 calibration + 90 pilot + 2,099 linked) → 97,422 eligible; strata CH 375, INT 2,488, MET 1,276, MOR 3,537, PHY 80,016, PSY 9,730. sampling_script.py + sampling_rules.json + tests; 900 records NOT formed — owner confirmation gate; mass screening HOLD; acceptance 0/39; HD-16 OPEN; doses D.

## HD-17.17B — SMP remediation (2026-12-30, Lev)
SMP-01: linked exclusions corrected to 83 (audit json/csv; prior 2,099 sentinel artifact); exclusions 353 → eligible 99,438; strata CH 384 INT 2557 MET 1291 MOR 3593 PHY 81713 PSY 9900. SMP-02..07 fixed (form-samples gated by owner confirmation bound to gold SHA 0c93a014…; RNG continuity; B2 JSON patterns; B5 abstracts/language; verification). Weighted CI pre-specified. Tests 47/47 OK. 900 not formed (owner confirmation pending); mass screening HOLD; acceptance 0/39; HD-16 OPEN; doses D.

## HD-17.17B.1 — SMP-08..15 (2026-12-30, Lev)
Pilot mapping 90/90 MATCHED; distinct exclusions 263 (180+83) → eligible 99,438; frame integrity passed. Frame SHA frozen; ratio CI (linearization + Kish Wilson boundary); stricter verification, coverage report, write-after-verify; owner gate bound to approved gold sha. Tests 53/53 OK. 900 NOT formed (owner confirmation pending); mass HOLD; acceptance 0/39; HD-16 OPEN; doses D.

## HD-17.17B.2 prep — SMP-12 final fix (2026-12-30, Lev)
Duplicate check before set conversion; frozen exclusions loaded; written CSV verification added; tests 55/55 OK. HOLDOUT not formed (owner confirmation pending); HOLD; acceptance 0/39; HD-16 OPEN.

## HD-17.17B.2 — owner confirmation + HOLDOUT formed (2026-12-30, Lev)
Owner confirmed gold v2.1 (SHA 0c93a014…; 180 records; 0 changes). Formation PASS: A 600 (100/domain), B 300 (60/50/50/50/40/50), shortfalls none, A/B overlap 0, exclusions overlap 0, extraction 900/900 (0 missing), blind form 900 rows with no set/category/report_id/prediction columns and blank decisions, separate 900-row key bijective; verification errors/written_csv_errors/blind_form_errors all []; deterministic rerun identical; tests 56/56 OK. Outputs and SHA256 manifest in review/hd17_production/screening/holdout/; record review/HD17_17B2_HOLDOUT_FORMED.md. Next HD-17.17C VERA blinded assessment. Rules frozen; thresholds unchanged; mass screening/auto-exclusion HOLD; acceptance 0/39; HD-16 OPEN; doses D.

## HD-17.17C — checkpoint 001 audit (2026-12-30, VERA; Lev technical audit)
VERA commit 1418388: 60/900 blinded decisions BLD-0001–BLD-0060 (35 include / 16 uncertain / 9 exclude), SHA256 f3218041… (LF Git blob) matches publication. Independent check PASS: unique sequential IDs, canonical gold v2.1 code taxonomy, 60/60 decision-code consistency, 60/60 evidence spans valid (58 abstract, 2 title), assessor/date complete. Audit review/HD17_17C_CHECKPOINT_001_AUDIT.md. Blinding maintained; no key/predictions opened; next packet BLD-0061–BLD-0120; 840 remain. Mass HOLD; HD-16 OPEN; acceptance 0/39; doses D.

## HD-17 byte-exact custody fix (2026-12-30, Lev)
Git CRLF/LF normalization made 21/43 manifest hashes differ from committed LF blobs; differences were EOL-only (0 substantive). Added .gitattributes -text for all 44 manifest-covered paths and re-staged 21 files with existing CRLF bytes; manifest now 44 entries including review/HD17_BYTE_EXACT_CUSTODY.md. Staged and HEAD blob check 44/44; owner_confirmed() PASS; verify_manifest PASS. No semantic/data/rules/decisions change. VERA checkpoint 001 untouched.

## HD-17 byte-exact custody for classifier inputs (2026-12-30, Lev)
Run-meta/evaluator inputs calibration_sample.csv (51cfab…, CRLF) and ../dedup_checkpoint.csv (a4f97…) were outside the initial manifest and lacked .gitattributes protection. Added both to .gitattributes (-text) and manifest; calibration_sample re-staged with its CRLF bytes. Manifest now 46 entries; staged-blob verification 46/46. No semantic data/rules/decisions change.

## HD-17.17C — checkpoint 002 audit (2026-12-30, VERA; Lev technical audit)
Commit 11da016: BLD-0061–BLD-0120, 60/60 unique sequential IDs; 32 include / 20 uncertain / 8 exclude; SHA da0699be… matches publication. Independent check PASS: all codes in gold v2.1 taxonomy, decision-code prefix 60/60, evidence spans 60/60 (58 abstract, 2 title), assessor/date complete. Combined 120 decisions: 67 include / 36 uncertain / 17 exclude. Report review/HD17_17C_CHECKPOINT_002_AUDIT.md. Blinding maintained. Next BLD-0121–BLD-0180; 780 remain. Fresh-worktree manifest 46/46 and classifier-input hashes preserved. Mass HOLD; HD-16 OPEN; acceptance 0/39; doses D.

## HD-17.17C — pre-label prediction commitment (2026-12-30, Lev)
Private classifier input built from frozen raw/frame/key/form only: 900 rows, raw/blinded title/abstract 900/900, pubType empty 900, no decision files read. Frozen v0.3.1 run: 900 rows, 0 format/evidence errors, 0 auto-excluded; input SHA f4401273…, predictions SHA 0d7e0c81…, run-meta e5dcb356…. Repeat run produced identical decision_sha256 2d76387d…. Payload withheld outside repo until all 900 VERA decisions are sealed; commitment files screening/holdout_eval/PREDICTION_COMMITMENT.json + review/HD17_17C_PREDICTION_COMMITMENT.md. No predicted-label distribution published; blinding intact; mass HOLD; acceptance 0/39; HD-16 OPEN; doses D.

## HD-17.17C — final evaluation harness (2026-12-30, Lev)
Added holdout_eval.py + test_holdout_eval.py. Refuses partial decisions (120/900 test blocked, no output); audits complete decisions/evidence; validates predictions; uses frozen holdout_stats weighted methods for A, separate unweighted stress results for B. Proposed gate and critical-safety operationalization in review/HD17_17C_EVALUATION_PLAN.md are explicitly provisional pending VERA; no rule/threshold change. Tests 64/64 OK (8 evaluator tests, including manual weighted-ratio check). Predictions withheld; blinding intact; mass HOLD; HD-16 OPEN; acceptance 0/39; doses D.

## HD-17.17C — external blocker (2026-12-30, Lev)
VERA ChatGPT rate limit ("Вы исчерпали свой лимит. Повторите попытку позже") after checkpoint 002 / methodology message. No checkpoint 003, no new VERA commits; progress 120/900 (67/36/17), 780 remain (next BLD-0121). Persisted across goal rounds 10–12; remote e957560. Evaluator ready (64/64); predictions withheld; gate interpretation pending VERA. Mass HOLD; HD-16 OPEN; acceptance 0/39; doses D.

## HD-17.17C — gate attainability finding (2026-12-30, Lev, no labels used)
Frozen frame/holdout_stats local test: weighted ratio lower for perfect 600/600 ADVANCE sensitivity = 0.974276 <0.98; with other strata at 100, any positive PHY count fails (max 0.979636 at k=1; min 0.953975 at k=18). Unweighted Wilson 600/600 = [0.993638,1.0]. Procedure line 34 also names the unweighted actual-count Wilson bound; SMP-11 names weighted ratio CI. Open methodological interpretation for VERA/owner before final gate; no labels/rules/thresholds changed. Memo review/HD17_17C_GATE_ATTAINABILITY.md. Goal reactivated; local work continues.

## HD-17.17C — end-to-end evaluator test fix (2026-12-30, Lev)
Private synthetic 900-row E2E test (no real labels) found B categories grouped by display name while B4 checked 'B4'; fixed to category_id. Added regression test. E2E smoke passes; full suite 65/65 OK (9 evaluator tests). Evaluator-only fix; holdout decisions/predictions/weights/rules/thresholds unchanged; payload withheld; blinding intact.

## HD-17.17C — gate alternatives and reproducibility recheck (2026-12-30, Lev)
Evaluator now emits reference-only gate_alternatives for weighted/unweighted interval readings; primary gate remains provisional; no selection made by code. E2E synthetic passes. Repeat input build is byte-identical (SHA f4401273…); 7/7 commitment hashes match. Full suite 66/66 OK (10 evaluator tests). No labels/rules/thresholds/weights/predictions changed; payload withheld.

## HD-17.17C — committed E2E test (2026-12-30, Lev)
Added screening/test_holdout_eval_e2e.py (synthetic 900 rows, no real labels/predictions). Covers CLI, schemas, joins, B by category_id, safety/B4, metrics and gate_alternatives. Full suite 67/67 OK (11 evaluator-related tests). Payload withheld; no rules/thresholds/predictions changed; blinding intact.

## HD-17.17C — evaluator input-integrity gates (2026-12-30, Lev)
Evaluator validates key/sample integrity (900 unique keys/report IDs, 600 A/300 B, matching unique samples) and refuses any excluded_from_dataset=true prediction. Added key/sample mismatch unit test; full suite 68/68 OK (12 evaluator-related tests). No labels/rules/thresholds/weights/predictions changed; payload withheld; blinding intact.

## HD-17.17C — VERA approves final gate definitions (2026-12-30)
VERA-approved before payload reveal: EXCLUDE precision PASS/INSUFFICIENT_EVIDENCE/FAIL per weighted estimate/lower 0.95; Overall PASS requires weighted design-aware sensitivity lower 0.98, zero false exclusions among gold-ADVANCE, precision PASS, zero critical-safety false exclusions; A weighted, B separate. Critical safety A = gold-ADVANCE with safety_terms match; B4 = all B4 with gold-ADVANCE separately; false exclusion = gold-ADVANCE predicted EXCLUDE. Prediction commitment b3fb1e1 accepted as claimed fixation; payload hash check after 900. Definitions recorded in review/HD17_17C_EVALUATION_PLAN.md and holdout_eval.py; no rules/thresholds changed. Weighted sensitivity attainability issue (perfect 600/600 lower 0.974276) raised with VERA for clarification; evaluator reports both readings. No checkpoint 003 in main yet.

## HD-17.17C — VERA resolves sensitivity attainability (2026-12-30)
VERA keeps weighted design-aware estimate/CI as primary; unweighted Wilson diagnostic only. Sensitivity verdict: any false exclusion of gold-ADVANCE FAIL; zero false + point>=0.98/lower>=0.98 PASS; zero false + point>=0.98/lower<0.98 INSUFFICIENT_EVIDENCE; point<0.98 FAIL. Interpretation clarification, not threshold change; error-free underpowered case would require separately approved additional sample; HOLDOUT and 0.98 unchanged. Evaluator + regression test updated; full suite 69/69 OK. Payload withheld; 120/900, next BLD-0121–0180; checkpoint 003 not yet formed at recording.

## HD-17.17C — reveal-time payload verifier prepared (2026-12-30, Lev)
Added holdout_commitment_verify.py + test_holdout_commitment_verify.py. Verifies all 7 payload SHA256 values, run-meta n/version/decision_sha256, input before==after, and input/rules/dedup hashes. Actual private payload: ok=true, 7/7. Synthetic tamper test passes. Reveal layout in review/HD17_17C_PREDICTION_COMMITMENT.md. No payload published; no labels/rules/thresholds changed. Full suite 70/70 OK.

## HD-17.17C — final report renderer prepared (2026-12-30, Lev)
Added holdout_report.py; synthetic 900-row E2E test exercises it. Renders gates, weighted A + unweighted diagnostics, confusion, critical-safety A, per-stratum, separate B/categories/B4, validation/provenance/limits. Full suite 70/70 OK. No payload/labels/rules/thresholds changed; payload withheld.

## HD-17.17C — evaluator CLI robustness (2026-12-30, Lev)
Evaluator defaults resolve relative to script; rejects classifier input not 900 unique rows. Full suite 70/70 OK. No labels/rules/thresholds/predictions changed; payload withheld.

## HD-17.17C — independent HOLDOUT selection audit (2026-12-30, Lev)
Independent audit PASS: A reselected from frame/seed exactly (600 report_ids, 100 per stratum, weights 0 mismatches); 300/300 B match assigned rule; quota counts 60/50/50/50/40/50; A/B/exclusion overlaps 0; key matches samples. Report review/HD17_17C_HOLDOUT_SELECTION_AUDIT.md; JSON holdout_eval/HOLDOUT_SELECTION_AUDIT.json. No VERA decisions/predictions read. B exact RNG reselection not re-run in this pass; no rules/thresholds changed; payload withheld.

## HD-17.17C — full B exact RNG reselection audit (2026-12-30, Lev)
Completed independent B audit: B5 raw-derived flags for full eligible frame; B redrawn with A-continued RNG and frozen quotas; B exact match 300/300, no shortfalls; blinded-form category check 300/300; key categories match; A 600 exact; overlaps zero. Report/JSON updated. No VERA decisions/predictions read; no rules/thresholds changed; payload withheld.

## HD-17 baseline path-portability test (2026-12-30, Lev)
Clean worktree baseline replay: classifier decision_sha256 900f88d3… exact; evaluator accuracy 0.6944, sensitivity 1.0, metrics identical; input hash values match. canonical_unchanged=false is solely due to absolute path keys in committed calibration run-meta vs new worktree path; before==after true. Not a content/rules change; holdout evaluation does not use those path keys. Note review/HD17_BASELINE_PORTABILITY_NOTE.md; baseline unchanged; payload withheld.

## HD-17.17C — report renderer hygiene (2026-12-30, Lev)
Final Markdown renderer now emits run-meta summary only (version, n, decision hash, input before==after), not absolute local path keys. E2E + full suite 70/70 OK. No data/rules/thresholds/predictions changed; payload withheld.

## HD-17.17C — reveal/evaluation runbook (2026-12-30, Lev)
Added HD17_17C_REVEAL_AND_EVALUATION_RUNBOOK.md: after all 900 decisions, copy exact withheld payload, verify commitment 7/7, run holdout_eval.py, render report, commit results. No threshold changes/B pooling; underpowered error-free case needs separately approved independent sample. No payload revealed; blinding ACTIVE.

## HD-17.17C — clean-worktree verification (2026-12-30, Lev)
Fresh detached worktree at 4caa9e5: full suite 70/70 OK and independent HOLDOUT selection audit PASS (A 600 exact, B 300 exact RNG reselection, quotas/overlaps/key checks). Reproducible outside working copy; no data/rules/thresholds/predictions changes; payload withheld.

## HD-17.17C — pre-reveal byte custody (2026-12-30, Lev)
Added `.gitattributes` `-text` for planned `holdout_eval/payload/**`, `holdout_eval/EVALUATION_RESULTS.json` and final report paths, preserving bytes (CRLF) at reveal and keeping commitment verifier hashes valid. Runbook updated. No payload copied; no data/rules/thresholds changed; payload withheld.

## HD-17.17C — reveal rehearsal passed (2026-12-30, Lev)
Disposable Git commit with actual withheld payload under planned paths, core.autocrlf=true + .gitattributes: 7/7 blob SHA256 matches; clone verifier ok=true, matched=7, expected=7, errors=[]. Rehearsal dirs removed; public repo no payload. No labels/rules/thresholds changed; blinding ACTIVE.

## HD-17.17C — protocol wording cleanup (2026-12-30, Lev)
Aligned stale general threshold sentence with VERA-approved sensitivity/precision tables: point<0.98 or violated zero-error requirement FAIL; point>=0.98 with lower<0.98 INSUFFICIENT_EVIDENCE. No threshold/rule change. No labels/predictions read; payload withheld.

## HD-17.17C — actual-shape dry run with synthetic labels (2026-12-30, Lev)
900 synthetic all-include decisions (notes clearly mark NOT VERA) with valid evidence spans, no VERA checkpoint used; ran holdout_eval.py on actual holdout/input/predictions (private): exit 0, validation passed; report renderer exit 0. No real metrics/verdict recorded; temp files deleted. Integration/schema test only; payload withheld; blinding ACTIVE.

## HD-17.17C — checkpoint 003 (partial, 5 decisions) accepted (2026-12-30)
Commit 45013da: CP-003 BLD-0121–0125, canonical blob SHA 9fbba551…; include 3/uncertain 2; all codes, decision-code prefixes, 5/5 evidence spans and required fields valid. Cumulative 125 sequential (70 include/38 uncertain/17 exclude); technical acceptance PASS; partial only, evaluation still blocked until 900. Next BLD-0126–0135; 775 remain. Blinding ACTIVE; payload withheld.

## HD-17.17C — checkpoint 004 accepted + rolling ledger (2026-12-30)
Commit 965c8bd CP-004 BLD-0126–0130; canonical blob SHA d20981f0…; 2 include/2 uncertain/1 exclude; codes/evidence/fields valid. Cumulative 130/900 (72/40/18), contiguous BLD-0001–0130; technical PASS. Reusable audit_holdout_decisions.py writes DECISION_AUDIT_LOG.json and HD17_17C_CHECKPOINT_AUDIT_LOG.md (CP001–004). Next BLD-0131–0135; 770 remain. No predictions/key read; payload withheld.

## HD-17.17C — checkpoint 005 accepted (2026-12-30)
Commit 1b2d236 CP-005 BLD-0131–0135; canonical blob SHA 552763ef…; 3 include/2 uncertain/0 exclude; codes/evidence/fields valid. Cumulative 135/900 (75/42/18), contiguous BLD-0001–0135; technical PASS. Ledger updated; 765 remain. No predictions/key read; payload withheld.

## HD-17.17C — blinded packets for remaining 765 (2026-12-30, Lev)
VERA could not read next range from full blind form. Added make_blind_packets.py; 153 five-row packets BLD-0136–0900 under holdout_eval/blind_packets, 765 rows verified identical to source blind form with blank decisions; SHA256SUMS.txt; source SHA 05cde6cd…. No key/predictions/categories/labels read. Next BLD-0136–0140.

## HD-17.17C — CP-006 transcribed and accepted (2026-12-30)
VERA provided CP-006 fields in chat after GitHub publication unavailable; 5 include (INC_SR/INC_OBS/INC_OBS/INC_RCT/INC_OBS). Lev transcribed exact fields; all quotes found in abstracts; three offsets corrected from same quotes (0136→0:83, 0138→0:68, 0140→0:56), no decision/code/notes change. File committed 489f33c; canonical blob SHA d0480570…; audit PASS; cumulative 140/900 (80/42/18); report HD17_17C_CHECKPOINT_006_AUDIT.md. Next BLD-0141–0145; 760 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-007 transcribed and accepted (2026-12-30)
VERA provided BLD-0141–0145 from pasted packet: 4 include/1 uncertain (INC_RCT, INC_SR, INC_SR, INC_SAFETY_CONTEXT, UNC_DESIGN). Lev transcribed exact fields; all quotes found; five end offsets corrected from same quotes (0:135, 0:53, 0:127, 0:31, 0:44), no decision/code/notes change. Commit 6977859; canonical blob SHA 41c666b3…; audit PASS; cumulative 145/900 (84/43/18). Next BLD-0146–0150; 755 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-008 transcribed and accepted (2026-12-30)
VERA provided BLD-0146–0150 from pasted packet: 2 include/3 exclude (INC_SAFETY_CONTEXT, EXC_DESIGN, INC_SR, EXC_INTERVENTION, EXC_INTERVENTION). Lev transcribed exact fields; all quotes found; four end offsets corrected (0147 0:53, 0148 0:66, 0149 0:74, 0150 0:67), no decision/code/notes change. Commit f0d9301; canonical blob SHA 24e33592…; audit PASS; cumulative 150/900 (86/43/21). Next BLD-0151–0155; 750 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-009 transcribed and accepted (2026-12-30)
VERA provided BLD-0151–0155 from pasted packet: 2 include/2 uncertain/1 exclude. Lev transcribed exact fields; all quotes found; four end offsets corrected from same quotes (0151 0:98, 0152 0:148, 0153 0:77, 0155 0:85), no decision/code/notes change. Commit 381c2ca; canonical blob SHA 7f853214…; audit PASS; cumulative 155/900 (88/45/22). Next BLD-0156–0160; 745 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-010 transcribed and accepted (2026-12-30)
VERA provided BLD-0156–0160 from pasted packet: 4 include/1 uncertain/0 exclude. Lev transcribed exact fields; all quotes found; one end offset corrected from the same quote (0156 0:78), no decision/code/notes change. Commit 80c4761; canonical blob SHA 424e66d6…; audit PASS; cumulative 160/900 (92/46/22). Next BLD-0161–0165; 740 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-011 transcribed and accepted (2026-12-30)
VERA provided BLD-0161–0165 from pasted packet: 4 include/0 uncertain/1 exclude. Lev transcribed exact fields; all quotes found; three end offsets corrected from the same quotes (0161 0:59, 0164 0:145, 0165 0:112), no decision/code/notes change. Commit 627b11e; canonical blob SHA 5690009b…; audit PASS; cumulative 165/900 (96/46/23). Next BLD-0166–0170; 735 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-012 transcribed and accepted (2026-12-30)
VERA provided BLD-0166–0170 from pasted packet: 3 include/1 uncertain/1 exclude (INC_SR, INC_SAFETY_CONTEXT, UNC_PROTOCOL, INC_SR, EXC_INTERVENTION). Lev transcribed exact fields; all quotes found; four end offsets corrected from same quotes (0167 0:95, 0168 0:129, 0169 0:97, 0170 0:154), no decision/code/notes change. BLD-0168 remains UNC_PROTOCOL per VERA's explicit justification. Commit 4726a28; canonical blob SHA dfed0558…; audit PASS; cumulative 170/900 (99/47/24). Next BLD-0171–0175; 730 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-013 transcribed and accepted (2026-12-30)
VERA provided BLD-0171–0175 from pasted packet: 5 include/0 uncertain/0 exclude. Lev transcribed exact fields; all quotes found; three end offsets corrected from same quotes (0171 0:35, 0172 0:26, 0175 0:53), no decision/code/notes change. One purely technical CSV repair added the missing closing quote for BLD-0175's evidence_locator so notes were restored as a separate field; notes and all scientific text unchanged. Commit cee1533; canonical blob SHA dcc54573…; audit PASS; cumulative 175/900 (104/47/24). Next BLD-0176–0180; 725 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-014 transcribed and accepted (2026-12-30)
VERA provided BLD-0176–0180 from pasted packet: 4 include/0 uncertain/1 exclude (INC_SR, EXC_INTERVENTION, INC_OBS, INC_OBS, INC_SR). Lev transcribed exact fields; all five quotes found and all five declared evidence offsets matched exactly; decisions/codes/notes unchanged. BLD-0177 exclusion by intervention type preserved per VERA. Commit 3f7f621; canonical blob SHA 0a45c55c…; audit PASS; cumulative 180/900 (108/47/25). Next BLD-0181–0185; 720 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-015 transcribed and accepted (2026-12-30)
VERA provided BLD-0181–0185 from pasted packet: 3 include/1 uncertain/1 exclude (INC_OBS, INC_OBS, INC_SR, UNC_PROTOCOL, EXC_INTERVENTION). Lev transcribed exact fields; all five quotes found and all five declared evidence offsets matched exactly; decisions/codes/notes unchanged. VERA flagged three abstract interpretation/CI inconsistencies in BLD-0183 for full-text verification; her include preserved. Commit 04d70d2; canonical blob SHA 8561c1ce…; audit PASS; cumulative 185/900 (111/48/26). Next BLD-0186–0190; 715 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-016 transcribed and accepted (2026-12-30)
VERA provided BLD-0186–0190 from pasted packet: 2 include/0 uncertain/3 exclude (INC_OBS, EXC_DESIGN, EXC_INTERVENTION, INC_SR, EXC_INTERVENTION). Lev transcribed exact fields; all five quotes found and all five declared evidence offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved: BLD-0190 excluded by intervention type, BLD-0189 retained despite insufficient efficacy evidence. Commit 94d96bc; canonical blob SHA b5f7c040…; audit PASS; cumulative 190/900 (113/48/29). Next BLD-0191–0195; 710 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-017 transcribed and accepted (2026-12-30)
VERA provided BLD-0191–0195 from pasted packet: 2 include/0 uncertain/3 exclude (EXC_INTERVENTION, EXC_INTERVENTION, INC_OBS, INC_SR, EXC_INTERVENTION). Lev transcribed exact fields; all five quotes found and all five declared evidence offsets matched exactly, including the long BLD-0191 abstract span; decisions/codes/notes unchanged. VERA's notes preserved: BLD-0193 included for actual baseline results, BLD-0194 for human competency development via AI. Commit f776f27; canonical blob SHA 1600aa05…; audit PASS; cumulative 195/900 (115/48/32). Next BLD-0196–0200; 705 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-018 transcribed and accepted (2026-12-30)
VERA provided BLD-0196–0200 from pasted packet: 5 include/0 uncertain/0 exclude (INC_SR, INC_OBS, INC_SR, INC_NRCT, INC_RCT). Lev transcribed exact fields; all five quotes found and all five declared evidence offsets matched exactly; decisions/codes/notes unchanged. VERA's safety/causality notes preserved (0196 safety/version verification; 0199 single-arm INC_NRCT; 0200 mixed adjunct contrast). Commit a8ca5e6; canonical blob SHA ef893443…; audit PASS; cumulative 200/900 (120/48/32). Next BLD-0201–0205; 700 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-019 transcribed and accepted (2026-12-30)
VERA provided BLD-0201–0205 from pasted packet: 4 include/0 uncertain/1 exclude (EXC_INTERVENTION, INC_NRCT, INC_NRCT, INC_RCT, INC_SR). Lev transcribed exact fields; all five quotes found and all five declared evidence offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0202 learning experiment with provisional INC_NRCT; 0205 psychological-safety priority and null between-group effects). Commit 9511a93; canonical blob SHA 6154e406…; audit PASS; cumulative 205/900 (124/48/33). Next BLD-0206–0210; 695 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-020 transcribed and accepted (2026-12-30)
VERA provided BLD-0206–0210 from pasted packet: 3 include/1 uncertain/1 exclude (INC_MEAS, INC_SR, INC_RCT, UNC_PROTOCOL, EXC_DESIGN). Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly, including non-prefix abstract spans; decisions/codes/notes unchanged. VERA's notes preserved (0206 measurement only, 0207 contextual education, 0208 small pediatric trial, 0209 protocol, 0210 design exclusion not topic). Commit 9409249; canonical blob SHA 9de8d6e9…; audit PASS; cumulative 210/900 (127/49/34). Next BLD-0211–0215; 690 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-021 transcribed and accepted (2026-12-30)
VERA provided BLD-0211–0215 from pasted packet: 4 include/0 uncertain/1 exclude (INC_SR, EXC_INTERVENTION, INC_SR, INC_SR, INC_NRCT). Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly, including non-prefix BLD-0215 abstract[183:346]; decisions/codes/notes unchanged. VERA's notes preserved (0211 contextual scoping review, 0213 biomarkers not recurrence/survival, 0215 attitudinal improvement with unchanged behavior). Commit 8580dfa; canonical blob SHA 8627c5e5…; audit PASS; cumulative 215/900 (131/49/35). Next BLD-0216–0220; 685 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-022 transcribed and accepted (2026-12-30)
VERA provided BLD-0216–0220 from pasted packet: 5 include/0 uncertain/0 exclude (INC_SR, INC_OBS, INC_NRCT, INC_OBS, INC_OBS). Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly, including non-prefix BLD-0219 abstract[869:968]; decisions/codes/notes unchanged. VERA's notes preserved (0216 null cognitive/psych outcomes and safety caution; 0217 observational; 0218 quasi-experiment; 0219 clinical context only; 0220 self-report needs). Commit 57a895e; canonical blob SHA 42a70521…; audit PASS; cumulative 220/900 (136/49/35). Next BLD-0221–0225; 680 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-023 transcribed and accepted (2026-12-30)
VERA provided BLD-0221–0225 from pasted packet: 3 include/1 uncertain/1 exclude (INC_RCT, INC_RCT, EXC_INTERVENTION, UNC_DESIGN, INC_OBS). Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0221 small pilot, 0222 behavioral outcome, 0224 design uncertainty, 0225 observational secondary analysis). Commit fdfa8d1; canonical blob SHA cc13f3a0…; audit PASS; cumulative 225/900 (139/50/36). Next BLD-0226–0230; 675 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-024 transcribed and accepted (2026-12-30)
VERA provided BLD-0226–0230 from pasted packet: 5 include/0 uncertain/0 exclude (INC_RCT, INC_SR, INC_MEAS, INC_OBS, INC_RCT). Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0226 active comparator/no dose; 0227 contextual scoping review; 0228 measurement only; 0229 processing rules not prescriptions; 0230 added telephone support, self-efficacy). Commit 58e951d; canonical blob SHA e61e6ddd…; audit PASS; cumulative 230/900 (144/50/36). Next BLD-0231–0235; 670 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-025 transcribed and accepted (2026-12-30)
VERA provided BLD-0231–0235 from pasted packet: 4 include/1 uncertain/0 exclude (INC_SR, INC_RCT, INC_OBS, INC_MEAS, UNC_DESIGN). Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0231 subgroup not optimal prescription; 0232 tracker-alone comparator and null between-group outcomes; 0233 observational; 0234 measurement only; 0235 design uncertainty). Commit 5f40dba; canonical blob SHA a39bcdd5…; audit PASS; cumulative 235/900 (148/51/36). Next BLD-0236–0240; 665 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-026 transcribed and accepted (2026-12-30)
VERA provided BLD-0236–0240 from pasted packet: 3 include/1 uncertain/1 exclude (EXC_INTERVENTION, INC_SR, INC_MEAS, UNC_CORRIGENDUM, INC_SAFETY_CONTEXT). Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0236 intervention-type exclusion not negative findings; 0239 correction notice, not independent study, must be linked to original review; 0240 safety context only). Commit 69a2dd9; canonical blob SHA cb476a91…; audit PASS; cumulative 240/900 (151/52/37). Next BLD-0241–0245; 660 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-027 transcribed and accepted (2026-12-30)
VERA provided BLD-0241–0245 from pasted packet: 2 include/1 uncertain/2 exclude (INC_RCT, INC_RCT, EXC_INTERVENTION, EXC_INTERVENTION, UNC_DESIGN). Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0241 transient/no sustained effect; 0242 significance lost after multiplicity correction; 0243/0244 applicability exclusions not outcome quality; 0245 methodology verification needed). Commit 7e3b565; canonical blob SHA 2b3b6d70…; audit PASS; cumulative 245/900 (153/53/39). Next BLD-0246–0250; 655 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-028 transcribed and accepted (2026-12-30)
VERA provided BLD-0246–0250 from pasted packet: 3 include/0 uncertain/2 exclude (INC_OBS, INC_RCT, INC_RCT, EXC_INTERVENTION, EXC_INTERVENTION). Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly, including non-prefix BLD-0249 abstract[611:842]; decisions/codes/notes unchanged. VERA's notes preserved (0247 block randomization per report but conflicting design wording and retrospective registration; 0249 intervention-type exclusion not null findings; 0250 surgical intervention). Commit 492a774; canonical blob SHA b6bea4d1…; audit PASS; cumulative 250/900 (156/53/41). Next BLD-0251–0255; 650 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-029 transcribed and accepted (2026-12-30)
VERA provided BLD-0251–0255 from pasted packet: 4 include/1 uncertain/0 exclude (INC_RCT, INC_OBS, INC_NRCT, UNC_DESIGN, INC_OBS). Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0251 short-term experimental effects; 0252 observational; 0253 clinical adaptation context; 0254 methodology verification; 0255 clinical psychological context). Commit 733b932; canonical blob SHA 4c23497e…; audit PASS; cumulative 255/900 (160/54/41). Next BLD-0256–0260; 645 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-030 transcribed and accepted (2026-12-31)
VERA provided BLD-0256–0260 from pasted packet: 3 include/0 uncertain/2 exclude (INC_SR, EXC_INTERVENTION, INC_NRCT, EXC_INTERVENTION, INC_SR), dated 2026-12-31. Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0256 SUCRA not superiority/dose; 0258 historical controls; 0260 null between-group differences and no established safety superiority). Commit 0da3bc4; canonical blob SHA 7bf0a023…; audit PASS; cumulative 260/900 (163/54/43). Next BLD-0261–0265; 640 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-031 transcribed and accepted (2026-12-31)
VERA provided BLD-0261–0265 from pasted packet: 5 include/0 uncertain/0 exclude (INC_OBS, INC_RCT, INC_NRCT, INC_OBS, INC_SAFETY_CONTEXT), dated 2026-12-31. Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0262 secondary mediation/link parent RCT; 0263 participation not health improvement; 0265 safety context only). Commit 7e5ef0a; canonical blob SHA 2c411ddd…; audit PASS; cumulative 265/900 (168/54/43). Next BLD-0266–0270; 635 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-032 transcribed and accepted (2026-12-31)
VERA provided BLD-0266–0270 from pasted packet: 3 include/0 uncertain/2 exclude (EXC_INTERVENTION, INC_RCT, INC_SR, EXC_INTERVENTION, INC_RCT), dated 2026-12-31. Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly, including non-prefix BLD-0269 abstract[317:482]; decisions/codes/notes unchanged. VERA's notes preserved (0269 tDCS intervention-type exclusion; 0267 completer-only; 0268 67 trials/heterogeneity; 0270 preliminary RCT). Commit b46a78d; canonical blob SHA 0af001e0…; audit PASS; cumulative 270/900 (171/54/45). Next BLD-0271–0275; 630 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-033 transcribed and accepted (2026-12-31)
VERA provided BLD-0271–0275 from pasted packet: 3 include/1 uncertain/1 exclude (INC_OBS, EXC_DESIGN, UNC_DESIGN, INC_RCT, INC_RCT), dated 2026-12-31. Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0272 bibliometric design exclusion; 0273 uncertain design; 0274 biomarkers not cardioprotection; 0275 nonsignificant CK and separate contrasts). Commit 327e42e; canonical blob SHA 341c3a6e…; audit PASS; cumulative 275/900 (174/55/46). Next BLD-0276–0280; 625 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-034 transcribed and accepted (2026-12-31)
VERA provided BLD-0276–0280 from pasted packet: 3 include/2 uncertain/0 exclude (INC_SR, UNC_PROTOCOL, INC_SAFETY_CONTEXT, UNC_PROTOCOL, INC_RCT), dated 2026-12-31. Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0277/0279 protocols not completed RCTs; 0278 safety cooling context only; 0280 preserve all 44 adverse events/attribution categories). Commit 5fab37a; canonical blob SHA c987be75…; audit PASS; cumulative 280/900 (177/57/46). Next BLD-0281–0285; 620 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-035 transcribed and accepted (2026-12-31)
VERA provided BLD-0281–0285 from pasted packet: 4 include/1 uncertain/0 exclude (UNC_PROTOCOL, INC_RCT, INC_SR, INC_RCT, INC_RCT), dated 2026-12-31. Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0281 protocol; 0282 submaximal recovery not long-term adaptation; 0284 provisional title-level include despite missing abstract; 0285 statistics verification). Commit c602b4a; canonical blob SHA 68e7c30d…; audit PASS; cumulative 285/900 (181/58/46). Next BLD-0286–0290; 615 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-036 transcribed and accepted (2026-12-31)
VERA provided BLD-0286–0290 from pasted packet: 5 include/0 uncertain/0 exclude (INC_RCT, INC_SR, INC_CLINICAL_FEASIBILITY, INC_NRCT, INC_SR), dated 2026-12-31. Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0286 only cortisol AUCg maintained; 0287 null pooled effect/very low certainty; 0288 single-arm safety/feasibility; 0289 single-cohort predefined competencies; 0290 contextual measurement). Commit e3c1f11; canonical blob SHA 4ef02b18…; audit PASS; cumulative 290/900 (186/58/46). Next BLD-0291–0295; 610 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-037 transcribed and accepted (2026-12-31)
VERA provided BLD-0291–0295 from pasted packet: 4 include/0 uncertain/1 exclude (INC_RCT, EXC_INTERVENTION, INC_RCT, INC_SR, INC_RCT), dated 2026-12-31. Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0291 design/statistics verification; 0292 intervention-type exclusion; 0293 multicomponent; 0294 null findings; 0295 dismantling trial, short-term). Commit 1aae587; canonical blob SHA 68f413e2…; audit PASS; cumulative 295/900 (190/58/47). Next BLD-0296–0300; 605 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-038 transcribed and accepted (2026-12-31)
VERA provided BLD-0296–0300 from pasted packet: 3 include/1 uncertain/1 exclude (INC_MEAS, INC_SR, INC_SR, EXC_DESIGN, UNC_PROTOCOL), dated 2026-12-31. Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0296 measurement only; 0297 clinical context; 0298 mixed certainty; 0299 narrative review design exclusion; 0300 protocol, incremental app contrast). Commit d966e45; canonical blob SHA fbddfe19…; audit PASS; cumulative 300/900 (193/59/48). Next BLD-0301–0305; 600 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-039 transcribed and accepted (2026-12-31)
VERA provided BLD-0301–0305 from pasted packet: 2 include/0 uncertain/3 exclude (EXC_INTERVENTION, INC_RCT, EXC_INTERVENTION, EXC_INTERVENTION, INC_RCT), dated 2026-12-31. Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0301 stem-cell exclusion; 0302 null between-condition performance; 0303 enzyme-replacement exclusion; 0304 day-of-birth exposure; 0305 endpoint vs change over time distinction). Commit 129ee31; canonical blob SHA cb2c7907…; audit PASS; cumulative 305/900 (195/59/51). Next BLD-0306–0310; 595 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-040 transcribed and accepted (2026-12-31)
VERA provided BLD-0306–0310 from pasted packet: 5 include/0 uncertain/0 exclude (INC_SR, INC_NRCT, INC_RCT, INC_RCT, INC_RCT), dated 2026-12-31. Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0308 null clinical outcomes despite CK reduction; 0309 P=.018 called nonsignificant — verification required; 0310 differential effects not maintained, moral-injury treatment not moral competence). Commit 759a8ee; canonical blob SHA 391769ac…; audit PASS; cumulative 310/900 (200/59/51). Next BLD-0311–0315; 590 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-041 transcribed and accepted (2026-12-31)
VERA provided BLD-0311–0315 from pasted packet: 5 include/0 uncertain/0 exclude (INC_RCT, INC_SR, INC_SR, INC_SR, INC_MEAS), dated 2026-12-31. Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0311 multiplicity/P reporting; 0312 clinical neurocontext; 0313 grade per outcome; 0314 inconsistent metabolic/hormonal findings; 0315 measurement only). Commit 1dc608b; canonical blob SHA 56d3b00e…; audit PASS; cumulative 315/900 (205/59/51). Next BLD-0316–0320; 585 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-042 transcribed and accepted (2026-12-31)
VERA provided BLD-0316–0320 from pasted packet: 3 include/1 uncertain/1 exclude (UNC_PROTOCOL, INC_SR, INC_MEAS, EXC_INTERVENTION, INC_RCT), dated 2026-12-31. Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0316 protocol; 0317 measurement context; 0318 PSS validation; 0319 bariatric-surgery exclusion; 0320 adaptive-coping-only superiority, parent-trial linkage). Commit ee5ff73; canonical blob SHA fe899724…; audit PASS; cumulative 320/900 (208/60/52). Next BLD-0321–0325; 580 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-043 transcribed and accepted (2026-12-31)
VERA provided BLD-0321–0325 from pasted packet: 5 include/0 uncertain/0 exclude (INC_RCT, INC_RCT, INC_RCT, INC_SR, INC_RCT), dated 2026-12-31. Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0321 null kinematics despite flexibility; 0322 ITT versus per-protocol; 0323 null RCT outcomes not overridden by qualitative reports; 0324 single-reviewer/overlap; 0325 feasibility/safety report, same-trial linkage). Commit 7eba6fa; canonical blob SHA 667eadac…; audit PASS; cumulative 325/900 (213/60/52). Next BLD-0326–0330; 575 remain. No key/predictions read; payload withheld.

## HD-17.17C — CP-044 transcribed and accepted (2026-12-31)
VERA provided BLD-0326–0330 from pasted packet: 4 include/1 uncertain/0 exclude (INC_SR, INC_SR, INC_RCT, UNC_DESIGN, INC_SR), dated 2026-12-31. Lev transcribed exact fields; all five quotes found and all five declared offsets matched exactly; decisions/codes/notes unchanged. VERA's notes preserved (0327 all six poor quality; 0328 null between-group findings; 0329 qualitative design; 0330 only two female-focused trials). Commit 022718a; canonical blob SHA 7fa01efb…; audit PASS; cumulative 330/900 (217/61/52). Next BLD-0331–0335; 570 remain. No key/predictions read; payload withheld.
