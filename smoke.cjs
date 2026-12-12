'use strict';
const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),fs=require('node:fs/promises'),assert=require('node:assert/strict');
(async()=>{let b=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
try {for(let width of [320,390,768,1440]){
 const p=await b.newPage({viewport:{width,height:850},acceptDownloads:true});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(pathToFileURL(path.join(__dirname,'index.html')).href);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
 assert.equal(await p.getByRole('heading',{name:'Macro release tape.'}).count(),1);
 assert.match(await p.locator('#inference tbody tr.active').innerText(),/\+1\.83/);
 assert.match(await p.locator('#vintages').innerText(),/EXCLUDED FROM ANALYSIS/);
 await p.getByLabel('Release family').selectOption('Output');
 await p.getByRole('button',{name:/MR-006/}).press('Enter');
 await p.getByLabel('Instrument').selectOption('dollar');
 await p.getByLabel('Horizon').selectOption('15');
 assert.match(await p.locator('#chart-caption').innerText(),/MR-006.*Dollar index/);
 assert.match(await p.locator('#inference tbody tr.active').innerText(),/\+15 min/);
 let [d]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:/CSV evidence/}).click()]);
 assert.equal(d.suggestedFilename(),'MR-006-dollar-window.csv');
 const csv=await fs.readFile(await d.path(),'utf-8');assert.equal(csv.trim().split('\n').length,62);
 assert.deepEqual(errs,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
 await p.close();console.log(width,'layout, filters, vintage, CSV OK');
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)})
