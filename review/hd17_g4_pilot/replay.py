import csv,json,pathlib,hashlib,unicodedata,re,collections
P=pathlib.Path('.')
domains=['PHY','INT','PSY','MOR','CH','MET']
queries=json.loads((P/'queries.json').read_text())
requests={r['domain']:r for r in json.loads((P/'requests.json').read_text())}
rows=[]; dedup=[]; seen={}; title_groups={}; members={}
def normtitle(s):return re.sub(r'[^\w]+',' ',unicodedata.normalize('NFKC',s).casefold()).strip()
def normdoi(s):return re.sub(r'^(https?://(dx\.)?doi\.org/|doi:\s*)','',s.strip().casefold())
def save(path,items):
 with open(path,'w',encoding='utf-8',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(items[0]));w.writeheader();w.writerows(items)
for d in domains:
 b=(P/'raw'/f'{d}.json').read_bytes();obj=json.loads(b);req=requests[d]
 assert hashlib.sha256(b).hexdigest()==req['sha256']
 assert obj['request']['queryString']==queries[d]==req['query']
 assert obj['hitCount']==req['hitCount']
 assert len(obj['resultList']['result'])==req['returned']==15
 for i,r in enumerate(obj['resultList']['result'],1):
  rid=f'{d}-{i:03}'
  doi=normdoi(r.get('doi',''));pmid=str(r.get('pmid','')).strip()
  ty=(normtitle(r.get('title','')),str(r.get('pubYear','')))
  keys=[(k,v) for k,v in [('doi',doi),('pmid',pmid),('source_id',r['source']+':'+r['id'])] if v]
  matches={seen[k] for k in keys if k in seen};titlematch=title_groups.get(ty)
  # This saved sample contains no matches; fail closed if replay finds candidate needing human adjudication.
  assert not matches and not titlematch,(rid,matches,titlematch)
  assert r['source']=='MED'
  for k in keys:seen[k]=rid
  title_groups[ty]=rid
  rows.append(dict(raw_id=rid,domain=d,report_id=rid,pmid=pmid or 'not_reported',pmcid=r.get('pmcid','not_reported'),doi=doi or 'not_reported',title=r.get('title','not_reported'),abstract=r.get('abstractText','not_reported'),authors=r.get('authorString','not_reported'),journal=r.get('journalInfo',{}).get('journal',{}).get('title','not_reported'),year=r.get('pubYear','not_reported'),language=r.get('language','not_reported'),publication_type='; '.join(r.get('pubTypeList',{}).get('pubType',[])) or 'not_reported',source=r['source']))
  dedup.append(dict(raw_id=rid,report_id=rid,domain=d,decision='retain_unique',duplicate_of='not_applicable',reason='No matching normalized DOI, PMID, source ID or title-year key in preceding sample records',study_id='not_assigned_pending_full_text',reviewer='VERA_AI',date='2026-12-29'))
save('records.csv',rows);save('dedup.csv',dedup)
judgments={}
for l in (P/'judgments.tsv').read_text().splitlines():
 rid,dec,code,why=l.split('\t');assert rid not in judgments;judgments[rid]=(dec,code,why)
assert set(judgments)=={r['raw_id'] for r in rows}
confirmations={r['report_id']:r for r in csv.DictReader(open('owner_confirmation.csv',newline=''))}
assert not confirmations or set(confirmations)==set(judgments)
screen=[]
for r in rows:
 rid=r['raw_id'];dec,code,why=judgments[rid]
 screen.append(dict(report_id=rid,domain=r['domain'],stage='title_abstract',assessor='VERA_AI',decision={'I':'include','U':'uncertain','E':'exclude'}[dec],reason_code=code,notes=why,evidence_locator=f"raw/{r['domain']}.json resultList.result[{int(rid[-3:])-1}] title/abstractText (PMID {r['pmid']})",date='2026-12-29',owner_status='pending',owner_decision='not_recorded',owner_reason='not_recorded',owner_date='not_recorded'))
for r in screen:
 c=confirmations.get(r['report_id'])
 if c:
  assert c['owner_decision']==r['decision']
  r.update(owner_status='confirmed',owner_decision=c['owner_decision'],owner_reason=c['owner_reason'],owner_date=c['owner_date'])
save('screen.csv',screen)
flow=[]
for d in domains+['TOTAL']:
 subset=[r for r in screen if d=='TOTAL' or r['domain']==d];c=collections.Counter(r['decision'] for r in subset)
 context=sum(r['reason_code']=='contextual_only' for r in subset)
 n=len(subset);assert n==sum(c.values())
 flow.append(dict(domain=d,identified_sample=n,duplicates_removed=0,unique_screened=n,provisional_excluded=c['exclude'],candidate_advance=c['include']-context,contextual_advance=context,uncertain_advance=c['uncertain'],total_advance=c['include']+c['uncertain'],full_text_assessed=0,final_included=0,owner_confirmed=sum(r['owner_status']=='confirmed' for r in subset)))
save('flow.csv',flow)
print(*flow,sep='\n');print('missing metadata', {k:sum(r[k]=='not_reported' for r in rows) for k in ['pmid','pmcid','doi','title','abstract','authors','journal','year','language','publication_type']})
