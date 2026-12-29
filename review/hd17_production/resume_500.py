"""HD-17.2 throughput checkpoint: same frozen queries/cursors, pageSize 500.
No change to eligibility or search strings. Replay validates saved 250/500 pages.
"""
import argparse, concurrent.futures, export
p=argparse.ArgumentParser();p.add_argument('--pages-per-domain',type=int,required=True);a=p.parse_args()
assert a.pages_per_domain>=0
export.PAGE_SIZE=500
domains=[d for d in export.DOMAINS if not export.replay(d)[4]]
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:list(pool.map(lambda d:export.run(d,a.pages_per_domain),domains))
export.summary()
