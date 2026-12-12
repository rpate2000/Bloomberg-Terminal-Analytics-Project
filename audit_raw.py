"""Check raw quote count, strict vintages and independent SQL/Python parity."""
import csv,gzip,json,sqlite3,sys
from pathlib import Path
from macro_tape import RELEASES,TICKS_PER_TRACK,PER_RELEASE,ASSETS
ROOT=Path(__file__).parent
def check(path):
    windows={}
    with gzip.open(path,'rt',newline='',encoding='utf-8') as fh:
        points=[]
        for row in csv.DictReader(fh):
            s=int(row['event_seconds'])
            group=row['release_id'],row['asset'],row['session']
            n,last=windows.get(group,(0,-1805))
            if s!=last+5: raise ValueError(f'Quote grid is not contiguous: {group}')
            windows[group]=(n+1,s)
            if s in [-5,300]:points.append((*group,s,float(row['quote_mid'])))
    expected=RELEASES*PER_RELEASE*len(ASSETS)
    assert len(windows)==expected and all(x==(TICKS_PER_TRACK,1800) for x in windows.values())
    p=(ROOT/'tape-data.js').read_text().strip();data=json.loads(p.removeprefix('window.TAPE_DATA=').removesuffix(';'))
    con=sqlite3.connect(':memory:')
    con.executescript("""CREATE TABLE quote(release_id text,asset text,session integer, seconds integer,mid real,PRIMARY KEY(release_id,asset,session,seconds));CREATE TABLE vintage(release_id text primary key,family text,as_of text,consensus_at text,first_print real,consensus real,revised_at text,revision real);""")
    con.executemany('insert into quote values(?,?,?,?,?)',points)
    keys=['id','family','asOf','consensusAt','first','consensus','revisedAt','revised']
    con.executemany('insert into vintage values(?,?,?,?,?,?,?,?)',([e[k] for k in keys] for e in data['events']))
    result=con.execute((ROOT/'audit.sql').read_text()).fetchall()
    assert len(result)==12
    for fam,a,n,v in result:
        stored=data['stats'][fam][a]['5']
        assert stored['n']==n and abs(stored['effect']-v)<.000051,(fam,a,v,stored)
    print(f'Independent raw SQLite parity: {len(result)} cohorts; {sum(n for n,_ in windows.values()):,} contiguous price rows')
if __name__=='__main__':check(sys.argv[1])
