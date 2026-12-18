'use strict';
const data=window.TAPE_DATA,$=id=>document.getElementById(id);
const st={family:'Inflation',asset:'yield2y',horizon:5,event:'MR-009'},signed=(v,p=2)=>(v<0?'−':v>0?'+':'')+Math.abs(v).toFixed(p);
const element=(tag,txt)=>{const el=document.createElement(tag);if(txt!==undefined)el.textContent=txt;return el};
const median=list=>(list[1]+list[2])/2;
const mean=list=>list.reduce((a,b)=>a+b,0)/list.length;
const dateFmt=stamp=>stamp.replace('T',' ').replace('+00:00',' UTC');
function options(id,rows,active,handler){
  const el=$(id);for(const [a,b] of rows){const o=element('option',b);o.value=a;o.selected=String(active)===String(a);el.append(o)}
  el.addEventListener('change',()=>{handler(el.value);render()});
}
function getEvents(){return data.events.filter(e=>st.family==='All'||e.family===st.family)}
function rowHeader(title,value,timestamp,tag){
  const l=element('li'),small=element('span',tag);small.className='mark';
  l.append(element('span',title),element('strong',value.toFixed(3)),element('span',dateFmt(timestamp)),small);return l;
}
function feed(ev,events){
  $('feed-note').textContent=events.length+' releases · first-print surprise';
  if($('event-list').childElementCount!==events.length||$('event-list').firstChild?.dataset.event!==events[0].id){
    const els=events.map(e=>{
      const b=element('button');b.type='button';b.dataset.event=e.id;b.setAttribute('aria-label',e.id+' '+e.family+' '+e.asOf.slice(0,10));b.append(element('strong',e.id),element('span',signed(e.first-e.consensus,2)),element('small',e.asOf.slice(0,10)+' · '+e.family));
      b.addEventListener('click',()=>{st.event=e.id;render()});return b
    });
    $('event-list').replaceChildren(...els);
  }
  for(const el of $('event-list').children)el.setAttribute('aria-pressed',String(el.dataset.event===ev.id));
}
let view='Line', cursor=60, timer=null;
const minute=i=>i===30?'T':'T'+signed(i-30,0);
function tone(n){return n<0?'down':n>0?'up':''}
function metric(id,v){$(id).className=tone(v);$(id).textContent=signed(v)+' bp'}
function summary(ev,moves,difference,group){
  metric('move',moves[0]);metric('avg',mean(moves.slice(1)));metric('diff',difference);metric('group',group[st.horizon].effect);
  $('instrument').textContent=data.assets[st.asset].label;
  $('contrast').firstChild.className=tone(difference);
  $('contrast').lastChild.textContent='At +'+st.horizon+' min, '+ev.id+' moved '+signed(moves[0])+' bp versus '+signed(mean(moves.slice(1)))+' bp across four quiet windows. The first print was '+signed(ev.first-ev.consensus,3)+' units from consensus.';
  $('cross').replaceChildren(...Object.entries(data.assets).map(([key,a])=>{
    const v=ev.assets[key].event[30+st.horizon],b=element('button'),n=element('b',signed(v)+' bp');
    n.className=tone(v);b.append(element('span',a.label),n);b.setAttribute('aria-pressed',key===st.asset);
    b.onclick=()=>{$('asset').value=key;$('asset').dispatchEvent(new Event('change'));$('asset').focus({preventScroll:true})};return b
  }));
}
function chart(ev){
  const c=$('chart'), series=ev.assets[st.asset], bars=window.BARS[ev.id][st.asset];
  const pnl=view==='P&L', candles=view==='Candles', rate=Number($('side').value)*Number($('risk').value);
  const path=series.event.map(v=>pnl?v*rate:v), values=pnl?path:candles?bars.flat().concat(path):path.concat(series.controls.flat());
  const w=Math.max(230,c.clientWidth),h=w<500?276:310,left=pnl?67:44,right=w-16,bottom=h-32;
  const low=Math.min(0,...values), high=Math.max(0,...values),span=high-low||1;
  const x=i=>left+i*(right-left)/60,y=v=>bottom-10-(v-low)*(bottom-47)/span;
  const fmt=n=>pnl?(n<0?'−':n>0?'+':'')+'$'+Math.abs(n).toFixed(2):signed(n)+' bp';
  const gold='#fcd535',green='#36dfad',red='#ff7486',muted='#a6b1c3';
  let svg='<svg role="img" aria-label="'+(pnl?'Hypothetical profit and loss':view+' movement in basis points')+'" viewBox="0 0 '+w+' '+h+'">';
  function line(a,b,d,e,color,dash=''){svg+='<line x1="'+a+'" y1="'+b+'" x2="'+d+'" y2="'+e+'" stroke="'+color+'" stroke-dasharray="'+dash+'"/>'}
  function label(a,b,s,anchor='middle',color=muted){svg+='<text x="'+a+'" y="'+b+'" text-anchor="'+anchor+'" fill="'+color+'">'+s+'</text>'}
  for(let j=0;j<=4;j++){
    const n=low+span*j/4;line(left,y(n),right,y(n),'#303946');label(left-6,y(n)+4,n.toFixed(pnl?0:2),'end')
  }
  for(let i=0;i<=60;i+=w<490?15:10){
    line(x(i),24,x(i),bottom,i===30?gold:'#29313d',i===30?'4 4':'');label(x(i),h-11,minute(i))
  }
  label(x(30),15,'Release','middle',gold);
  const mark=30+st.horizon;
  line(x(mark),22,x(mark),bottom,'#c1cddb','2 4');
  line(left,y(0),right,y(0),'#6b7585','3 4');
  const points=list=>list.slice(0,cursor+1).map((v,i)=>x(i)+','+y(v));
  if(view==='Line'){
    const control=j=>points(series.controls.map(v=>v[j]));
    svg+='<polygon fill="#709de3" opacity=".19" points="'+control(0).concat(control(2).reverse()).join(' ')+'"/><polyline fill="none" stroke="#96bffc" stroke-dasharray="4 4" points="'+control(1).join(' ')+'"/>'
  }
  if(candles){
    const width=(right-left)/60*.7;
    bars.slice(0,cursor).forEach(([o,hi,lo,cl],j)=>{
      const col=cl>=o?green:red,px=x(j+1);
      line(px,y(hi),px,y(lo),col);
      svg+='<rect x="'+(px-width/2)+'" y="'+Math.min(y(o),y(cl))+'" width="'+width+'" height="'+Math.max(1,Math.abs(y(o)-y(cl)))+'" fill="'+col+'"/>'
    })
  }else{
    svg+='<polyline points="'+points(path).join(' ')+'" fill="none" stroke="'+(pnl?'#66e0ce':gold)+'" stroke-linejoin="round" stroke-width="2.2"/>'
  }
  svg+='<g id="probe"><line y1="22" y2="'+bottom+'" stroke="#cfdae9" opacity=".55"/><circle r="4" fill="'+gold+'" stroke="#101215" stroke-width="1.5"/></g></svg>';
  c.innerHTML=svg;
  function probe(i){
    const g=$('probe');g.setAttribute('transform','translate('+x(i)+' 0)');g.lastChild.setAttribute('cy',y(path[i]));
    $('legend').textContent=(i===30?'Release':minute(i)+' min')+'   '+(candles&&i?bars[i-1].map((v,j)=>'OHLC'[j]+' '+signed(v)).join('  '):fmt(path[i]))+(view==='Line'?'   ·   Control median '+fmt(series.controls[i][1]):'')
  }
  probe(cursor);
  c.onpointermove=e=>probe(Math.min(cursor,Math.max(0,Math.round((e.clientX-c.getBoundingClientRect().left-left)*60/(right-left)))));
  c.onpointerleave=()=>probe(cursor);
  $('clock').textContent=cursor===30?'T':minute(cursor)+'m';$('seek').value=cursor;$('seek').setAttribute('aria-valuetext',minute(cursor)+' minutes');
  $('detail').textContent=(pnl?'Hypothetical USD P&L from T−5s. Signed move × USD per bp, before costs. Long gains as the selected measure rises.':candles?'1 min OHLC in bp from 12 five-second quotes per bar. Green closes at or above open.':'Gold shows the release. Blue shading spans four control paths. Dashes show their median.')+' Dotted marker at +'+st.horizon+' min.';
}
function redraw(){chart(data.events.find(e=>e.id===st.event))}
function stop(){clearInterval(timer);timer=null;$('play').textContent=cursor===60?'Replay':'Play'}
function play(){
  if(cursor===60)cursor=0;
  $('play').textContent='Pause';redraw();
  timer=setInterval(()=>{cursor++;redraw();if(cursor===60)stop()},Number($('speed').value))
}
$('play').onclick=()=>timer?stop():play();
$('seek').oninput=()=>{cursor=Number($('seek').value);stop();redraw()};
$('speed').onchange=()=>{if(timer){stop();play()}};
$('risk').onchange=$('side').onchange=redraw;
for(const b of $('modes').children)b.onclick=()=>{view=b.dataset.view;render()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
function render(){
  stop();
  $('position').hidden=view!=='P&L';
  for(const b of $('modes').children)b.setAttribute('aria-pressed',b.dataset.view===view);
  const events=getEvents();
  const ev=events.find(e=>e.id===st.event)||events[0]; st.event=ev.id;
  const asset=data.assets[st.asset], a=ev.assets[st.asset], horizon=data.horizons.indexOf(st.horizon), moves=a.moves[horizon];
  $('chart-caption').textContent=ev.id+' · '+ev.family+' · '+dateFmt(ev.asOf)+' · '+asset.label+' ('+asset.units+'). Baseline is the last pre-release quote at −5s.';
  const difference=moves[0]-mean(moves.slice(1));
  const val=element('strong',signed(difference)+' '+asset.units), lab=element('span','release change '+signed(moves[0])+' minus mean placebo '+signed(mean(moves.slice(1)))+' · unaligned, this event');
  $('contrast').replaceChildren(val,lab);
  $('vintages').replaceChildren(rowHeader('Prior consensus',ev.consensus,ev.consensusAt,'KNOWN BEFORE T'), rowHeader('First print',ev.first,ev.asOf,'USED AT T · SURPRISE '+signed(ev.first-ev.consensus,3)),rowHeader('Later revision',ev.revised,ev.revisedAt,'EXCLUDED FROM ANALYSIS'));
  const group=data.stats[st.family][st.asset];$('study-intro').textContent='The mean release-minus-placebo move, aligned to the direction of the first-print surprise, for '+group[st.horizon].n+' releases. Units: '+asset.units+'.';
  const table=element('table'),head=element('thead'),hr=element('tr'),body=element('tbody');for(const k of ['Horizon','Net move','95% band','p-value']){const h=element('th',k);h.scope='col';hr.append(h)}head.append(hr);
  for(const h of data.horizons){
    const d=group[h],r=element('tr');if(h===st.horizon)r.className='active';const title=element('th','+'+h+' min');title.scope='row';r.append(title);
    for(const s of [signed(d.effect),signed(d.lo)+' to '+signed(d.hi),d.p.toFixed(3)])r.append(element('td',s));body.append(r)
  }
  table.append(head,body);$('inference').replaceChildren(table);summary(ev,moves,difference,group);feed(ev,events);
  const feedBox=$('event-list'),active=feedBox.querySelector('[aria-pressed=true]');
  if(innerWidth<=760)feedBox.scrollLeft=active.offsetLeft-feedBox.offsetLeft;
  else if(active.offsetTop-feedBox.offsetTop<feedBox.scrollTop || active.offsetTop-feedBox.offsetTop+active.offsetHeight>feedBox.scrollTop+feedBox.clientHeight)
    feedBox.scrollTop=active.offsetTop-feedBox.offsetTop;
  chart(ev);
}
$('tick-count').textContent=new Intl.NumberFormat('en-US').format(data.tickRows);
options('family',Object.keys(data.stats).map(x=>[x,x==='All'?'All releases':x]),st.family,v=>{st.family=v;st.event=''});
options('asset',Object.entries(data.assets).map(([k,v])=>[k,v.label]),st.asset,v=>{st.asset=v});
options('window',data.horizons.map(h=>[h,'+'+h+' minutes']),st.horizon,v=>{st.horizon=Number(v)});
$('export').addEventListener('click',()=>{
  const ev=getEvents().find(e=>e.id===st.event);const a=ev.assets[st.asset];
  const lines=['release_id,asset,event_relative_minute,release_move,placebo_min,placebo_median,placebo_max,baseline_seconds,unit'];
  a.event.forEach((v,i)=>{lines.push([ev.id,st.asset,i-30,v,...a.controls[i],-5,data.assets[st.asset].units].join(','))});
  const href=URL.createObjectURL(new Blob([lines.join('\n')+'\n'],{type:'text/csv'})), anchor=element('a');
  anchor.href=href;anchor.download=ev.id+'-'+st.asset+'-window.csv';anchor.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
});
if('ResizeObserver' in window)new ResizeObserver(()=>{const e=getEvents().find(x=>x.id===st.event);if(e)chart(e)}).observe($('chart'));
render();
