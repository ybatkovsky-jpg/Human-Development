"""HD-17.3: resumable cursor export; adjacent-page overlaps are raw memberships."""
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
def inspect(d,n,cursor,seen,first,o,visited,page_size):
 assert o['request']['queryString']==QUERIES[d],'query mismatch'
 rs=o['resultList']['result'];count=o['hitCount'];nxt=o.get('nextCursorMark')
 assert first is None or count==first,'hitCount drift; stop and reconcile'
 keys=[(r['source'],r['id']) for r in rs]
 assert all(k[0]=='MED' and k[1] for k in keys),'unexpected source/ID'
 assert len(keys)==len(set(keys)),'within-page repeats; stop and reconcile'
 assert len(rs)<=page_size,'page size mismatch'
 overlaps=[]
 for pos,key in enumerate(keys,1):
  if key in seen:
   prev,prevpos=seen[key]
   assert prev==n-1,'non-adjacent repeat; stop and reconcile'
   overlaps.append(dict(domain=d,page=n,cursor=cursor,record_id=':'.join(key),position=pos,previous_page=prev,previous_position=prevpos,decision='boundary_overlap'))
 unique=len(seen)+len(keys)-len(overlaps)
 assert unique<=count,'unique count exceeds hitCount; stop and reconcile'
 if not rs: terminal='empty_page'
 elif not nxt: terminal='no_next_cursor'
 elif nxt==cursor or nxt in visited: terminal='cursor_cycle'
 else: terminal=None
 complete=terminal in ('empty_page','no_next_cursor') and unique==count
 state='COMPLETE' if complete else ('RECONCILIATION_REQUIRED' if terminal else 'PARTIAL')
 return keys,overlaps,unique,count,nxt,terminal,state
def replay_state(d):
 p=ROOT/'raw'/d; logs=sorted(p.glob('*.meta.json'))
 cursor='*';seen={};first=None;finished=False;raw=0;overlaps=[];visited=set();state='PARTIAL';terminal=None
 for i,mp in enumerate(logs,1):
  m=json.loads(mp.read_text());assert m['page']==i and m['cursor']==cursor and state=='PARTIAL'
  gz=(p/m['file']).read_bytes();b=gzip.decompress(gz)
  assert digest(b)==m['raw_sha256'] and digest(gz)==m['gzip_sha256']
  o=json.loads(b);assert len(o['resultList']['result'])==m['returned'] and o['hitCount']==m['hitCount']
  page_size=int(urllib.parse.parse_qs(urllib.parse.urlsplit(m['url']).query)['pageSize'][0])
  keys,ov,unique,count,nxt,terminal,state=inspect(d,i,cursor,seen,first,o,visited,page_size)
  assert nxt==m['next_cursor'];raw+=len(keys)
  if m.get('reconciliation_version')==1:
   assert m['overlaps']==ov and m['raw_cumulative']==raw and m['unique_cumulative']==unique
   assert m['boundary_overlap_cumulative']==raw-unique and m['terminal_reason']==terminal and m['status']==state
   assert m['complete']==(state=='COMPLETE')
  else:
   assert not ov and m['cumulative']==unique
   if m['complete']:
    assert unique==count
    state='COMPLETE';terminal='legacy_count_reached'
   else:assert state=='PARTIAL'
  assert m['cumulative']==unique
  overlaps.extend(ov);visited.add(cursor)
  seen.update({key:(i,pos) for pos,key in enumerate(keys,1)})
  first=count;cursor=nxt
 assert {p.name for p in (ROOT/'raw'/d).glob('*.json.gz')}=={json.loads(m.read_text())['file'] for m in logs},'orphan raw page; reconcile before resuming'
 return dict(pages=len(logs),cursor=cursor,seen=seen,hitCount=first,raw=raw,overlaps=overlaps,visited=visited,status=state,terminal=terminal)
def replay(d):
 s=replay_state(d)
 return s['pages'],s['cursor'],set(s['seen']),s['hitCount'],s['status']=='COMPLETE'
def run(d,limit):
 s=replay_state(d);n=s['pages'];cursor=s['cursor'];seen=s['seen'];first=s['hitCount'];raw=s['raw'];visited=s['visited'];state=s['status'];pages=0
 while state=='PARTIAL' and (limit==0 or pages<limit):
  url=BASE+'?'+urllib.parse.urlencode(dict(query=QUERIES[d],format='json',resultType='core',pageSize=PAGE_SIZE,cursorMark=cursor))
  attempts=[]
  for retry in range(3):
   ts=datetime.datetime.now(datetime.timezone.utc).isoformat()
   try:
    with urllib.request.urlopen(url,timeout=90) as r:b=r.read();status=r.status
    o=json.loads(b)
    keys,ov,unique,count,nxt,terminal,state=inspect(d,n+1,cursor,seen,first,o,visited,PAGE_SIZE)
    attempts.append(dict(timestamp_utc=ts,status=status))
    break
   except Exception as e:
    attempts.append(dict(timestamp_utc=ts,error=repr(e)))
    time.sleep(2**retry)
  else:
   atomic(ROOT/'raw'/d/'failure.json',jsonbytes(dict(domain=d,page=n+1,cursor=cursor,url=url,attempts=attempts)))
   return
  n+=1;pages+=1;raw+=len(keys);first=count;visited.add(cursor)
  seen.update({key:(n,pos) for pos,key in enumerate(keys,1)})
  filename=f'{n:06}.json.gz';gz=gzip.compress(b,mtime=0)
  meta=dict(domain=d,page=n,cursor=cursor,next_cursor=nxt,complete=state=='COMPLETE',url=url,query=QUERIES[d],attempts=attempts,hitCount=count,returned=len(keys),cumulative=unique,file=filename,raw_sha256=digest(b),gzip_sha256=digest(gz),reconciliation_version=1,raw_cumulative=raw,unique_cumulative=unique,boundary_overlap_cumulative=raw-unique,overlaps=ov,terminal_reason=terminal,status=state)
  atomic(ROOT/'raw'/d/filename,gz);atomic(ROOT/'raw'/d/f'{n:06}.meta.json',jsonbytes(meta))
  cursor=nxt
  print(d,n,raw,unique,count,state,flush=True)
def summary():
 results=[];overlaps=[]
 for d in DOMAINS:
  s=replay_state(d);u=len(s['seen']);h=s['hitCount'];overlaps.extend(s['overlaps'])
  results.append(dict(domain=d,pages=s['pages'],retrieved=u,hitCount=h,complete=s['status']=='COMPLETE',next_cursor=s['cursor'],raw_memberships=s['raw'],unique_in_domain=u,boundary_overlaps=s['raw']-u,missing_unique=None if h is None else h-u,status=s['status'],terminal_reason=s['terminal']))
 atomic(ROOT/'checkpoint.json',jsonbytes(results));atomic(ROOT/'overlaps.json',jsonbytes(overlaps));print(json.dumps(results,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--pages-per-domain',type=int,required=True);p.add_argument('--workers',type=int,default=3);p.add_argument('--page-size',type=int,default=250);p.add_argument('--domain',choices=DOMAINS);a=p.parse_args()
 assert a.pages_per_domain>=0 and 1<=a.workers<=3 and 1<=a.page_size<=1000
 PAGE_SIZE=a.page_size
 with concurrent.futures.ThreadPoolExecutor(max_workers=a.workers) as pool:list(pool.map(lambda d:run(d,a.pages_per_domain),[a.domain] if a.domain else DOMAINS))
 summary()
