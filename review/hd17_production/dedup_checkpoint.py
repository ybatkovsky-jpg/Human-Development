"""Nonfinal deterministic report dedup of all committed export pages.
Canonical representative first raw record in domain/page/order; collision candidates retained.
Global study IDs and screening must follow full export + manual adjudication.
"""
import csv, collections, gzip, json, pathlib, re, unicodedata, export
D=export.DOMAINS
def doi(x):return re.sub(r'^(https?://(dx\.)?doi\.org/|doi:\s*)','',x.strip().casefold())
def title(x):return re.sub(r'[^\w]+',' ',unicodedata.normalize('NFKC',x).casefold()).strip()
def save(path,rows):
 with open(path,'w',encoding='utf-8',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
memberships=set();ids={};doi_index=collections.defaultdict(set);title_index=collections.defaultdict(set);canonical={};rows=[];candidates=[]
for d in D:
 export.replay(d)
 for p in sorted(pathlib.Path('raw',d).glob('*.json.gz')):
  data=json.loads(gzip.decompress(p.read_bytes()))
  for j,r in enumerate(data['resultList']['result'],1):
   raw=f'{d}-{p.name[:6]}-{j:03}';sid=r['source']+':'+r['id'];pmid=r.get('pmid') or r['id'];normdoi=doi(r.get('doi') or '');ty=(title(r.get('title') or ''),str(r.get('pubYear') or ''))
   if sid in ids:
    rep=ids[sid];old=canonical[rep];decision='duplicate_same_MED_ID';reason='boundary_overlap; retain raw occurrence' if (d,sid) in memberships else 'cross-domain same source:id (PMID); retain domain membership'
    if (normdoi and old[0] and normdoi!=old[0]) or (ty[0] and old[1][0] and ty!=old[1]):
     candidates.append(dict(raw_id=raw,other_report=rep,reason='same MED ID metadata discrepancy; verify versions'))
   else:
    rep=raw;ids[sid]=rep;canonical[rep]=(normdoi,ty);decision='retain';reason='first occurrence of MED ID; possible collisions separately flagged'
    for other in sorted(doi_index[normdoi] if normdoi else set()):
     candidates.append(dict(raw_id=raw,other_report=other,reason='same normalized DOI, distinct MED ID; adjudicate'))
    for other in sorted(title_index[ty] if all(ty) else set()):
     candidates.append(dict(raw_id=raw,other_report=other,reason='same normalized title/year, distinct MED ID; verify authors/version'))
   if normdoi:doi_index[normdoi].add(rep)
   if all(ty):title_index[ty].add(rep)
   memberships.add((d,sid))
   rows.append(dict(raw_id=raw,domain=d,report_id=rep,source_id=sid,pmid=pmid,doi=normdoi or 'not_reported',title=r.get('title') or 'not_reported',year=r.get('pubYear') or 'not_reported',decision=decision,reason=reason))
save('dedup_checkpoint.csv',rows)
if candidates:save('dedup_candidates.csv',candidates)
else:pathlib.Path('dedup_candidates.csv').write_text('raw_id,other_report,reason\n')
out=dict(identified_retrieved=len(rows),same_MED_ID_duplicates=len(rows)-len(canonical),boundary_overlap_duplicates=len(rows)-len(memberships),cross_domain_duplicates=len(memberships)-len(canonical),unique_MED_ID_reports=len(canonical),collision_candidate_pairs=len(candidates),screened_production=0,final=False)
pathlib.Path('dedup_checkpoint.json').write_text(json.dumps(out,indent=2)+'\n');print(out)
