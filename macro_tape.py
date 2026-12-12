"""Reproducible point-in-time synthetic release/tick study; stdlib Python 3.10+."""
import argparse,csv,datetime as dt,gzip,json,math,random,statistics
from pathlib import Path
SEED=20261213
PER_RELEASE=5
RELEASES=96
TICKS_PER_TRACK=721 # 5 seconds from -30m to +30m, inclusive
ASSETS={
    "yield2y":{"label":"Two-year yield","units":"bp","mid":370,"sigma":.055,"beta":(2.8,-.1,1.7,1.5)},
    "dollar":{"label":"Dollar index","units":"bp return","mid":100,"sigma":.075,"beta":(2.1,.25,1.1,-.9)},
    "equity":{"label":"Equity index","units":"bp return","mid":4050,"sigma":.11,"beta":(-2.4,.85,.45,-1.35)}
}
FAMILIES=("Inflation","Output","Labor","Policy")
HORIZONS=(2,5,15,30)
def round4(x): return round(x,4)
def allocation(rng,i):
    family=i%4
    reference=dt.date(2018,1,1)+dt.timedelta(weeks=4*i)
    release=dt.datetime.combine(reference,dt.time(13,30),dt.timezone.utc)
    baseline=((-1)**i*i%10)/10
    shock=rng.gauss(0,.92)
    first=round4(baseline+shock)
    revised=round4(first+rng.gauss(.12,.64))
    tracks=[release]+[release+dt.timedelta(days=-d) for d in (3,5,8,12)]
    return {"id":f"MR-{i+1:03}","family":FAMILIES[family],"familyIndex":family,"asOf":release.isoformat(timespec='minutes'),
        "consensusAt":(release-dt.timedelta(hours=1)).isoformat(timespec='minutes'),"consensus":baseline,
        "first":first,"revisedAt":(release+dt.timedelta(days=18)).isoformat(timespec='minutes'),"revised":revised,
        "sessions":[t.isoformat(timespec='minutes') for t in tracks]}
def visible_surprise(ev,known_at):
    if known_at<ev['asOf']:return None
    return ev['first']-ev['consensus']
def tick_path(rng,ev,a,placebo):
    """Return change relative to a session-local starting midpoint, in asset units."""
    factor=.68+rng.random()*.65
    opening=rng.gauss(0,1.5)
    drift=rng.gauss(0,.0024)
    directed=0 if placebo else visible_surprise(ev,ev['asOf'])*a['beta'][ev['familyIndex']]
    event_noise=0 if placebo else rng.gauss(0,.58)
    walk=opening
    out=[]
    for k in range(-360,361):
        walk+=rng.gauss(drift,a['sigma']*factor)
        speed=(1-math.exp(-k/26)) if k>=0 else 0
        fade=(1-.21*min(1,max(0,k-95)/240))
        y=walk+(directed+event_noise)*speed*fade
        out.append(y)
    return out
def deltas(v,key):
    base=v[359] # last completed pre-release quote (T-5s); never at/after timestamp
    return [move(v[360+h*12],base,key) for h in HORIZONS]
def move(current,base,key):
    return (current-base) if key=="yield2y" else (current-base)/(1+base/10000)
def estimate(pairs,rng,resamples=1200):
    x=[pair[0] for pair in pairs]; n=len(x); obs=statistics.mean(x)
    boot=[]
    for _ in range(resamples):
        boot.append(sum(x[rng.randrange(n)] for _ in range(n))/n)
    # Exchange labels within each matched quintet: one of five sessions as pseudo-release.
    sims=[]
    for _ in range(resamples):
        sim=0.0
        for _,pool in pairs:
            idx=rng.randrange(5)
            sim+=1.25*pool[idx]-.25*sum(pool)
        sims.append(sim/n)
    boot.sort(); p=(1+sum(abs(t)>=abs(obs) for t in sims))/(resamples+1)
    return {"effect":round4(obs),"lo":round4(boot[int(.025*resamples)]),"hi":round4(boot[min(resamples-1,int(.975*resamples))]),
            "p":round4(p),"n":n}
def run(raw=None):
    seed=random.Random(SEED); events=[]; groups={}; rows=0
    if raw:
        fh=gzip.open(raw,'wt',newline='',encoding='utf-8')
        writer=csv.writer(fh); writer.writerow(['release_id','asset','session','session_start_utc','event_seconds','quote_mid'])
    for i in range(RELEASES):
        ev=allocation(seed,i); ev['assets']={}
        sign=1 if visible_surprise(ev,ev['asOf'])>=0 else -1
        for key,a in ASSETS.items():
            sample=[]; d=[]
            for q in range(PER_RELEASE):
                v=tick_path(seed,ev,a,q)
                rows+=len(v)
                if raw:
                    for k,t in enumerate(v):
                        mid=(a['mid']+t) if key=='yield2y' else a['mid']*(1+t/10000)
                        writer.writerow([ev['id'],key,q,ev['sessions'][q],(k-360)*5,f'{mid:.9f}'])
                d.append(deltas(v,key))
                base=v[359]
                sample.append([round4(move(v[k],base,key)) for k in range(0,721,12)])
            ev['assets'][key]={"event":sample[0],"controls":[[round4(min(x)),round4(statistics.median(x)),round4(max(x))] for x in zip(*sample[1:])],
                "moves":[[round4(row[j]) for row in d] for j in range(len(HORIZONS))]}
            for j,h in enumerate(HORIZONS):
                pool=[z[j]*sign for z in d]
                effect=pool[0]-statistics.mean(pool[1:])
                for family in ('All',ev['family']):
                    groups.setdefault((family,key,h),[]).append((effect,pool))
        ev.pop('familyIndex');events.append(ev)
    if raw:fh.close()
    stats={}
    for (fam,a,h),pairs in sorted(groups.items()):
        stats.setdefault(fam,{}).setdefault(a,{})[str(h)]=estimate(pairs,seed)
    return {"schema":1,"seed":SEED,"tickRows":rows,"assets":{k:{n:v[n] for n in ('label','units')} for k,v in ASSETS.items()},
            "horizons":HORIZONS,"releaseCount":len(events),"controlCount":4,"events":events,"stats":stats}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--data',type=Path,default=Path('tape-data.js'));p.add_argument('--raw',type=Path)
    a=p.parse_args();result=run(a.raw);a.data.write_text('window.TAPE_DATA='+json.dumps(result,separators=(',',':'))+';\n',encoding='utf-8')
    print(json.dumps({"ticks":result['tickRows'],"inflation_two_year":result['stats']['Inflation']['yield2y']['5']},indent=2))
