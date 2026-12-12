'use strict';
const data=window.TAPE_DATA,$=id=>document.getElementById(id);
const st={family:'Inflation',asset:'yield2y',horizon:5,event:''},signed=(v,p=2)=>(v<0?'−':v>0?'+':'')+Math.abs(v).toFixed(p);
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
  $('feed-note').textContent=events.length+' windows · ordered by publication time';
  if($('event-list').childElementCount!==events.length||$('event-list').firstChild?.dataset.event!==events[0].id){
    const els=events.map(e=>{
      const b=element('button');b.type='button';b.dataset.event=e.id;b.setAttribute('aria-label',e.id+' '+e.family+' '+e.asOf.slice(0,10));b.append(element('strong',e.id),element('span',signed(e.first-e.consensus,2)),element('small',e.asOf.slice(0,10)+' · '+e.family));
      b.addEventListener('click',()=>{st.event=e.id;render()});return b
    });
    $('event-list').replaceChildren(...els);
  }
  for(const el of $('event-list').children)el.setAttribute('aria-pressed',String(el.dataset.event===ev.id));
}
function chart(ev){
  const c=$('chart'),a=ev.assets[st.asset],w=Math.max(268,Math.round(c.clientWidth||700)),h=w<450?260:347,m={l:42,r:17,t:31,b:34};
  const b=h-m.b,d=w-m.r;
  const vals=a.event.concat(a.controls.flat()),ymin=Math.min(-.25,...vals),ymax=Math.max(.25,...vals),pad=(ymax-ymin)*.13;
  const ty=v=>b-(b-m.t)*(v-ymin+pad)/(ymax-ymin+2*pad),tx=t=>m.l+(d-m.l)*(t+30)/60;
  const sv=(name,attrs,desc)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attrs||{}))e.setAttribute(k,v);if(desc)e.textContent=desc;return e};
  const svg=sv('svg',{viewBox:'0 0 '+w+' '+h,width:'100%',role:'img','aria-label':'Event path and placebo range, '+data.assets[st.asset].label+' around '+ev.id});
  svg.append(sv('title',{},'Release path and four matched placebo windows'));
  const left=m.l, right=d;
  for(let i=0;i<5;i++){
    const val=ymin-pad+(ymax-ymin+2*pad)*i/4,y=ty(val);
    svg.append(sv('path',{d:'M '+left+' '+y+' H '+right,stroke:'#dac9c2'}),sv('text',{x:left-6,y:y+4,'text-anchor':'end',fill:'#4c5372','font-size':11},val.toFixed(1)));
  }
  const xaxis=w<450?[-30,0,30]:[-30,-15,0,15,30];
  for(const i of xaxis)svg.append(sv('text',{x:tx(i),y:b+22,'text-anchor':'middle',fill:'#4c5372','font-size':11},(i>0?'+':'')+i+'m'));
  const poly=points=>points.map(([i,v])=>tx(i)+','+ty(v)).join(' ');
  svg.append(sv('polygon',{points:poly(a.controls.map((v,i)=>[i-30,v[2]]).concat(a.controls.map((v,i)=>[i-30,v[0]]).reverse())),fill:'#fed6b8','fill-opacity':.76}));
  const horizon=tx(st.horizon);
  svg.append(sv('path',{d:'M '+tx(0)+' '+m.t+' V '+b,stroke:'#17265c','stroke-width':1.15,'stroke-dasharray':'3 3'}),sv('path',{d:'M '+horizon+' '+m.t+' V '+b,stroke:'#1742dc','stroke-width':1,'stroke-dasharray':'4 5'}));
  svg.append(sv('text',{x:tx(0)-6,y:19,'text-anchor':'end',fill:'#17265c','font-size':11},'RELEASE'),sv('text',{x:horizon+6,y:19,fill:'#1742dc','font-size':11},'+'+st.horizon+'m'));
  svg.append(sv('polyline',{points:poly(a.controls.map((v,i)=>[i-30,v[1]])),fill:'none',stroke:'#4c5372','stroke-width':1.4,'stroke-dasharray':'5 4'}),sv('polyline',{points:poly(a.event.map((v,i)=>[i-30,v])),fill:'none',stroke:'#1742dc','stroke-width':2.8,'stroke-linejoin':'round'}));
  svg.append(sv('circle',{cx:horizon,cy:ty(a.event[30+st.horizon]),fill:'#1742dc',r:4.4,stroke:'#fff9f2','stroke-width':1.45}));
  $('chart').replaceChildren(svg);
}
function render(){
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
  table.append(head,body);$('inference').replaceChildren(table);feed(ev,events);chart(ev);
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
