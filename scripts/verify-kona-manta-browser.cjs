#!/usr/bin/env node
'use strict';
// Renders the Kona manta night page at phone and desktop widths with the real API handler (live NWS surf, alerts and
// forecast grid, PacIOOS wave model) and checks the first screen, the four-night strip with a dot per site, A-B-A night
// selection, keyboard use, the API failure state and the no-JavaScript page.
// Usage: verify-kona-manta-browser.cjs [publicDir] [apiModule] [label]   (defaults: this checkout, "after")
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../public'));
const apiModule=path.resolve(process.argv[3]||path.join(__dirname,'../api/kona-manta-ray-night.js'));
const label=process.argv[4]||'after';
const out=path.resolve(__dirname,'../artifacts/kona-manta-browser',label);
const strict=label==='after';
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.jpg':'image/jpeg'};
const server=http.createServer(async(req,res)=>{
  const p=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(root,'.'+(p.endsWith('/')?p+'index.html':p));
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  const data=await fs.promises.readFile(file).catch(()=>null);
  if(!data){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(data);
});
async function callApi(url){
  const handler=require(apiModule);
  return await new Promise((resolve,reject)=>{
    const headers={};const res={statusCode:200,setHeader:(k,v)=>{headers[k.toLowerCase()]=v;},end:(b)=>resolve({status:res.statusCode,headers,body:String(b||'')})};
    Promise.resolve(handler({method:'GET',url:new URL(url).pathname+new URL(url).search,headers:{origin:'https://chrisizworski.com'},query:Object.fromEntries(new URL(url).searchParams)},res)).catch(reject);
  });
}
const failures=[];
function need(ok,what){if(!ok){failures.push(what);console.log('FAIL',what);}}
function shot(name,buf){fs.writeFileSync(path.join(out,name+'.jpg'),buf);console.log(`SHOT ${label}/${name} ${buf.toString('base64')}`);}
async function wire(page,{apiFails=false}={}){
  await page.route('https://national-outdoor-core.vercel.app/assets/**',route=>{
    const f=path.join(root,'assets',path.basename(new URL(route.request().url()).pathname));
    fs.existsSync(f)?route.fulfill({status:200,contentType:mime[path.extname(f)]||'text/plain',body:fs.readFileSync(f)}):route.fulfill({status:404,body:''});
  });
  await page.route('https://national-outdoor-core.vercel.app/api/**',async route=>{
    if(apiFails) return route.fulfill({status:502,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({ok:false,error:'Live source unavailable',detail:'test outage'})});
    const r=await callApi(route.request().url());
    route.fulfill({status:r.status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:r.body});
  });
  for(const host of ['**/pagead2.googlesyndication.com/**','**/www.googletagmanager.com/**','**/_vercel/insights/**']) await page.route(host,r=>r.fulfill({status:204,body:''}));
}
async function main(){
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const url='http://127.0.0.1:'+server.address().port+'/national-tools/kona-manta-ray-night/';
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  const report={label,devices:[]};
  const settled=()=>{const t=document.querySelector('#mnHeadline')?.textContent||'';return t&&!/Reading the surf|Updating the forecast/.test(t);};
  try{
    for(const d of [{name:'phone',width:390,height:844},{name:'desktop',width:1366,height:900}]){
      const ctx=await browser.newContext({viewport:{width:d.width,height:d.height},deviceScaleFactor:1,timezoneId:'America/New_York'});
      const page=await ctx.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await wire(page);
      await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
      await page.waitForFunction(settled,null,{timeout:60000});
      await page.waitForTimeout(800);
      shot(`${d.name}-first-screen`,await page.screenshot({type:'jpeg',quality:70}));
      shot(`${d.name}-full`,await page.screenshot({type:'jpeg',quality:55,fullPage:true}));
      const row={name:d.name,headline:await page.locator('#mnHeadline').innerText(),plain:await page.locator('#mnPlain').innerText(),eyebrow:await page.locator('#mnEyebrow').innerText()};
      if(strict){
        const days=page.locator('#mnDays button.bd-day');
        need(await days.count()===4,`${d.name}: four night buttons`);
        row.dots=await days.evaluateAll(b=>b.map(x=>[...x.querySelectorAll('.mn-dot')].map(i=>i.dataset.call)));
        need(row.dots.every(x=>x.length===2),`${d.name}: two site dots on every night ${JSON.stringify(row.dots)}`);
        need(await page.locator('#mnDays .mn-best').count()<=1,`${d.name}: at most one calmest badge`);
        need(/sunset \d{1,2}:\d{2}\s?p\.m\./i.test(row.eyebrow),`${d.name}: sunset time in the eyebrow (${row.eyebrow})`);
        need(!/calmer conditions at/.test(row.headline),`${d.name}: new night summary headline (${row.headline})`);
        need(/(Go as booked|ask your operator|Ask your operator|Expect a cancellation)/.test(row.plain),`${d.name}: next step stated (${row.plain})`);
        const pb=await page.locator('#mnPlain').boundingBox();
        need(pb&&pb.y+pb.height<=d.height,`${d.name}: the next step is on the first screen (bottom ${pb&&Math.round(pb.y+pb.height)}px)`);
        row.plainBottomPx=pb&&Math.round(pb.y+pb.height);
        need(await page.locator('#mnSites .bd-coast').count()===2,`${d.name}: two site cards`);
        need(await page.locator('#mnSites .mn-means').count()===2,`${d.name}: each card says what it means for the trip`);
        const src=await page.locator('#mnSources').innerText();row.sources=src;
        need(/NWS forecast grid/.test(src)&&!/Open-Meteo/.test(src),`${d.name}: wind and rain come from NWS`);
        need(await page.locator('.mn-sites-cmp tbody tr').count()===2,`${d.name}: site comparison table`);
        // A-B-A: third night, then back to the first.
        const third=days.nth(2),thirdLabel=(await third.innerText()).split('\n')[0].replace(/Calmest/i,'').trim();
        await third.click();
        await page.waitForFunction(()=>document.querySelectorAll('#mnDays button.bd-day')[2]?.getAttribute('aria-pressed')==='true',null,{timeout:15000});
        need((await page.locator('#mnEyebrow').innerText()).toLowerCase().startsWith(thirdLabel.toLowerCase()),`${d.name}: third night labelled (${thirdLabel})`);
        need((await page.locator('#mnHeadline').innerText()).startsWith(thirdLabel),`${d.name}: headline follows the picked night`);
        shot(`${d.name}-third-night`,await page.screenshot({type:'jpeg',quality:65}));
        const firstLabel=(await days.nth(0).innerText()).split('\n')[0].replace(/Calmest/i,'').trim();
        await page.locator('#mnDays button.bd-day').nth(0).click();
        await page.waitForFunction(()=>document.querySelector('#mnDays button.bd-day')?.getAttribute('aria-pressed')==='true',null,{timeout:15000});
        need((await page.locator('#mnHeadline').innerText()).startsWith(firstLabel),`${d.name}: back to the first night`);
        await page.locator('#mnDays button.bd-day').nth(1).focus();await page.keyboard.press('Enter');
        await page.waitForFunction(()=>document.querySelectorAll('#mnDays button.bd-day')[1]?.getAttribute('aria-pressed')==='true',null,{timeout:15000});
        await page.evaluate(()=>scrollTo(0,0));
        const scroll=await page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth}));
        need(scroll.scroll<=scroll.viewport+1,`${d.name}: no sideways page scroll ${JSON.stringify(scroll)}`);
        need(errors.length===0,`${d.name}: JavaScript errors ${errors.join('; ')}`);
      }
      report.devices.push(row);
      await ctx.close();
    }
    if(strict){
      const ctx=await browser.newContext({viewport:{width:390,height:844}});const page=await ctx.newPage();
      await wire(page,{apiFails:true});
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>/Could not load/.test(document.querySelector('#mnHeadline')?.textContent||''),null,{timeout:30000});
      need(await page.locator('#mnSites .bd-coast').count()===0,'API failure removes the site cards');
      need(/No current rating/.test(await page.locator('#mnPlain').innerText()),'API failure is stated plainly');
      shot('phone-api-down',await page.screenshot({type:'jpeg',quality:65}));
      await ctx.close();
      const nojs=await browser.newContext({viewport:{width:390,height:844},javaScriptEnabled:false});const p2=await nojs.newPage();
      await p2.route('https://national-outdoor-core.vercel.app/assets/**',route=>{const f=path.join(root,'assets',path.basename(new URL(route.request().url()).pathname));fs.existsSync(f)?route.fulfill({status:200,contentType:'text/css',body:fs.readFileSync(f)}):route.fulfill({status:404,body:''});});
      await p2.goto(url,{waitUntil:'domcontentloaded'});
      need(/Garden Eel Cove is the sheltered one/.test(await p2.content()),'no-JavaScript page keeps the site comparison');
      shot('phone-no-js',await p2.screenshot({type:'jpeg',quality:60}));
      await nojs.close();
    }
  }finally{await browser.close();server.close();}
  report.failures=failures;
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  console.log('REPORT',JSON.stringify(report));
  if(failures.length) process.exit(1);
}
main().catch(e=>{console.error(e);process.exit(1);});
