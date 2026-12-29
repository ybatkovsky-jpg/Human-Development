"""Generate numbered immutable checkpoint artifacts from verified cursor pages.
Usage: python snapshot.py 004 (after all active exporter workers stop).
"""
import csv,gzip,hashlib,io,json,pathlib,subprocess,sys
import export
P=pathlib.Path('checkpoints',sys.argv[1]); P.mkdir(parents=True,exist_ok=False)
export.summary()
subprocess.run([sys.executable,'dedup_checkpoint.py'],check=True)
rows=list(csv.DictReader(open('dedup_checkpoint.csv')))
ds=json.load(open('checkpoint.json'))
for name in ['checkpoint.json','dedup_checkpoint.json','dedup_candidates.csv','overlaps.json']:
 (P/name).write_bytes(pathlib.Path(name).read_bytes())
for d in ds:
 a=[r for r in rows if r['domain']==d['domain']]
 for i in range(0,len(a),5000):
  f=io.StringIO(newline='');w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(a[i:i+5000])
  (P/f"{d['domain']}.dedup.{i//5000+1:03}.csv.gz").write_bytes(gzip.compress(f.getvalue().encode(),mtime=0))
with open(P/'PRISMA.csv','w',newline='') as f:
 w=csv.writer(f);w.writerow(['domain','reported_hitCount','retrieved_memberships','unique_in_domain','boundary_overlap_duplicates','missing_unique','cross_domain_duplicates','duplicate_same_MED_ID_removed','canonical_unique_reports','export_complete','screened','excluded','candidates','context','uncertain'])
 for d in ds:
  a=[r for r in rows if r['domain']==d['domain']];du=sum(r['decision']!='retain' for r in a)
  w.writerow([d['domain'],d['hitCount'],len(a),d['unique_in_domain'],d['boundary_overlaps'],d['missing_unique'],du-d['boundary_overlaps'],du,len(a)-du,d['complete'],0,0,0,0,0])
 w.writerow(['TOTAL',sum(d['hitCount'] for d in ds),len(rows),sum(d['unique_in_domain'] for d in ds),sum(d['boundary_overlaps'] for d in ds),sum(d['missing_unique'] for d in ds),sum(r['decision']!='retain' for r in rows)-sum(d['boundary_overlaps'] for d in ds),sum(r['decision']!='retain' for r in rows),sum(r['decision']=='retain' for r in rows),all(d['complete'] for d in ds),0,0,0,0,0])
paths=sorted(pathlib.Path('raw').rglob('*.*'))+sorted(P.iterdir())+[pathlib.Path(name) for name in ['queries.json','export.py','dedup_checkpoint.py','resume_500.py','replay.py','snapshot.py','test_reconciliation.py','README.md']]
with open(P/'SHA256SUMS.txt','w') as f:
 for p in paths:
  if p.is_file() and p.name!='SHA256SUMS.txt':f.write(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+str(p)+'\n')
print((P/'PRISMA.csv').read_text())
