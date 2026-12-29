import json, pathlib, urllib.request, urllib.parse, datetime, hashlib, concurrent.futures, time
Q=json.loads(pathlib.Path("queries.json").read_text())
raw=pathlib.Path("raw");raw.mkdir(exist_ok=True)
def run(d):
 url="https://www.ebi.ac.uk/europepmc/webservices/rest/search?"+urllib.parse.urlencode(dict(query=Q[d],format="json",resultType="core",pageSize=15))
 attempts=[]
 for i in range(3):
  ts=datetime.datetime.now(datetime.timezone.utc).isoformat()
  try:
   with urllib.request.urlopen(url,timeout=45) as r: b=r.read(); status=r.status
   obj=json.loads(b); assert obj["request"]["queryString"]==Q[d]
   assert len(obj["resultList"]["result"])<=15
   (raw/(d+".json")).write_bytes(b)
   attempts.append(dict(timestamp_utc=ts,status=status))
   return dict(domain=d,url=url,query=Q[d],attempts=attempts,hitCount=obj["hitCount"],returned=len(obj["resultList"]["result"]),sha256=hashlib.sha256(b).hexdigest(),path="raw/"+d+".json")
  except Exception as e:
   attempts.append(dict(timestamp_utc=ts,error=str(e)));time.sleep(2)
 return dict(domain=d,url=url,query=Q[d],attempts=attempts,status="FAILED")
if __name__=="__main__":
 with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool: log=list(pool.map(run,["PHY","INT","PSY","MOR","CH","MET"]))
 pathlib.Path("requests.json").write_text(json.dumps(log,indent=2,ensure_ascii=False)+"\n")
 print([(x["domain"],x.get("hitCount"),x.get("returned"),x.get("attempts")) for x in log])

