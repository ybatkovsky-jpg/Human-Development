"""Resumable Europe PMC production export. Run from this directory.
No filtering beyond frozen queries, no screening. Default pageSize=250.
Pass explicit --pages-per-domain N to bound a checkpoint, or 0 to exhaust.
"""
import argparse, concurrent.futures, datetime, gzip, hashlib, json, pathlib, time, urllib.parse, urllib.request, os
ROOT=pathlib.Path('.')
DOMAINS=['PHY','INT','PSY','MOR','CH','MET']
QUERIES=json.loads((ROOT/'queries.json').read_text())
PAGE_SIZE=250
BASE='https://www.ebi.ac.uk/europepmc/webservices/rest/search'
def digest(b):return hashlib.sha256(b).hexdigest()
def atomic(p,b):
 p.parent.mkdir(parents=True,exist_ok=True)
 tmp=p.with_suffix(p.suffix+'.tmp'); tmp.write_bytes(b);os.replace(tmp,p)
def jsonbytes(obj):return (json.dumps(obj,ensure_ascii=False,indent=2)+'\n').encode()
def replay(d):
 p=ROOT/'raw'/d; logs=sorted(p.glob('*.meta.json'))
 cursor='*';seen=set();start_count=None;finished=False
 for i,mp in enumerate(logs,1):
  m=json.loads(mp.read_text());assert m['page']==i and m['cursor']==cursor and not finished
  b=gzip.decompress((p/m['file']).read_bytes());assert digest(b)==m['raw_sha256']
  assert digest((p/m['file']).read_bytes())==m['gzip_sha256']
  o=json.loads(b);assert o['request']['queryString']==QUERIES[d]
  rs=o['resultList']['result'];assert len(rs)==m['returned'] and o['hitCount']==m['hitCount']
  if start_count is None:start_count=o['hitCount']
  assert start_count==o['hitCount']
  for r in rs:
   assert r['source']=='MED'; key=(r['source'],r['id']);assert key not in seen;seen.add(key)
  cursor=m['next_cursor'];finished=m['complete']
  if finished:assert len(seen)==start_count
 return len(logs),cursor,seen,start_count,finished
def run(d,limit):
 n,cursor,seen,first,done=replay(d);pages=0
 while not done and (limit==0 or pages<limit):
  url=BASE+'?'+urllib.parse.urlencode(dict(query=QUERIES[d],format='json',resultType='core',pageSize=PAGE_SIZE,cursorMark=cursor))
  attempts=[]
  for retry in range(3):
   ts=datetime.datetime.now(datetime.timezone.utc).isoformat()
   try:
    with urllib.request.urlopen(url,timeout=90) as r:b=r.read();status=r.status
    o=json.loads(b);assert o['request']['queryString']==QUERIES[d]
    rs=o['resultList']['result'];count=o['hitCount'];nxt=o.get('nextCursorMark')
    keys=[(r['source'],r['id']) for r in rs]
    assert all(k[0]=='MED' for k in keys)
    assert len(keys)==len(set(keys)) and not seen.intersection(keys),'duplicate ID within query; stop'
    assert first is None or count==first,'hitCount drift; stop and reconcile'
    assert len(rs)<=PAGE_SIZE and len(seen)+len(rs)<=count
    done=len(seen)+len(rs)==count
    if not done:assert rs and nxt and nxt!=cursor,'premature cursor termination'
    attempts.append(dict(timestamp_utc=ts,status=status))
    break
   except Exception as e:
    attempts.append(dict(timestamp_utc=ts,error=str(e)))
    time.sleep(2**retry)
  else:
   atomic(ROOT/'raw'/d/'failure.json',jsonbytes(dict(domain=d,page=n+1,cursor=cursor,url=url,attempts=attempts)))
   return
  n+=1;pages+=1;seen.update(keys);first=count
  filename=f'{n:06}.json.gz'; gz=gzip.compress(b,mtime=0)
  meta=dict(domain=d,page=n,cursor=cursor,next_cursor=nxt,complete=done,url=url,query=QUERIES[d],attempts=attempts,hitCount=count,returned=len(rs),cumulative=len(seen),file=filename,raw_sha256=digest(b),gzip_sha256=digest(gz))
  atomic(ROOT/'raw'/d/filename,gz);atomic(ROOT/'raw'/d/f'{n:06}.meta.json',jsonbytes(meta))
  cursor=nxt
  print(d,n,len(seen),count,done,flush=True)
def summary():
 results=[]
 for d in DOMAINS:
  n,c,s,h,done=replay(d);results.append(dict(domain=d,pages=n,retrieved=len(s),hitCount=h,complete=done,next_cursor=c))
 atomic(ROOT/'checkpoint.json',jsonbytes(results));print(json.dumps(results,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--pages-per-domain',type=int,required=True);p.add_argument('--workers',type=int,default=3);a=p.parse_args()
 assert a.pages_per_domain>=0 and 1<=a.workers<=3
 with concurrent.futures.ThreadPoolExecutor(max_workers=a.workers) as pool:list(pool.map(lambda d:run(d,a.pages_per_domain),DOMAINS))
 summary()
