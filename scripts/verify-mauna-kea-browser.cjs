#!/usr/bin/env node
'use strict';
// Renders the Mauna Kea Tonight page at phone and desktop widths with the real API handler (live MKWC road
// and forecast; NOAA GFS from the file the Hawaii GFS profile workflow builds) and checks the first screen,
// the seven-evening strip, A-B-A evening selection, keyboard use, the API failure state and the no-JavaScript page.
// Usage: verify-mauna-kea-browser.cjs [publicDir] [apiModule] [label]   (defaults: this checkout, "after")
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../public'));
const apiModule=path.resolve(process.argv[3]||path.join(__dirname,'../api/mauna-kea.js'));
const label=process.argv[4]||'after';
const out=path.resolve(__dirname,'../artifacts/mauna-kea-browser',label);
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
  const url='http://127.0.0.1:'+server.address().port+'/national-tools/mauna-kea-tonight/';
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  const report={label,devices:[]};
  const settled=()=>!/Checking the summit/.test(document.querySelector('#mkStatus')?.textContent||'');
  try{
    for(const d of [{name:'phone',width:390,height:844},{name:'desktop',width:1366,height:900}]){
      const ctx=await browser.newContext({viewport:{width:d.width,height:d.height},deviceScaleFactor:1,timezoneId:'America/New_York'});
      const page=await ctx.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await wire(page);
      await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
      await page.waitForFunction(settled,null,{timeout:45000});
      await page.waitForTimeout(800);
      shot(`${d.name}-first-screen`,await page.screenshot({type:'jpeg',quality:70}));
      shot(`${d.name}-full`,await page.screenshot({type:'jpeg',quality:55,fullPage:true}));
      const row={name:d.name,status:await page.locator('#mkStatus').innerText(),plain:await page.locator('#mkPlain').innerText()};
      if(strict){
        const days=page.locator('#mkWeek button.mk-day');
        need(await days.count()===7,`${d.name}: seven evening buttons`);
        row.weekHead=await page.locator('#mkWeekHead').innerText();
        need(/this week/i.test(row.weekHead),`${d.name}: week summary line (${row.weekHead})`);
        row.days=await days.evaluateAll(b=>b.map(x=>x.dataset.state));
        const facts=await page.locator('#mkFacts').innerText();row.facts=facts;
        need(/Stars at the Visitor Station/i.test(facts)&&/9 p\.m\./.test(facts),`${d.name}: stars window to 9 p.m. shown`);
        need(/summit closes/i.test(facts),`${d.name}: summit closing time shown`);
        need(/Moon before 9 p\.m\./i.test(facts),`${d.name}: moon judged for the visitor hours`);
        const box=await page.locator('#mkPlan').boundingBox();
        need(box&&box.y+box.height<=d.height,`${d.name}: the plan line is on the first screen (bottom ${box&&Math.round(box.y+box.height)}px)`);
        if(d.width>720){const wb=await page.locator('#mkWeek').boundingBox();need(wb&&wb.y+wb.height<=d.height,`${d.name}: week strip on the first screen (bottom ${wb&&Math.round(wb.y+wb.height)}px)`);row.weekBottomPx=wb&&Math.round(wb.y+wb.height);}
        need(/^(Go|Partly|No-go|Check|No call)/.test((await days.nth(0).innerText()).split('\n')[1]||''),`${d.name}: day tile shows a call`);
        // A-B-A: third evening, then back to tonight.
        const third=days.nth(2),thirdDate=await third.getAttribute('data-date');
        await third.click();
        await page.waitForFunction(dt=>document.querySelector(`#mkWeek button[data-date="${dt}"]`)?.getAttribute('aria-pressed')==='true'&&!/Checking the summit/.test(document.querySelector('#mkStatus').textContent),thirdDate,{timeout:30000});
        need((await page.evaluate(()=>location.hash)).includes(thirdDate),`${d.name}: chosen evening kept in the address`);
        need(/^Planned/i.test(await page.locator('#mkEyebrow').innerText()),`${d.name}: planned evening labelled`);
        shot(`${d.name}-third-evening`,await page.screenshot({type:'jpeg',quality:65}));
        await page.locator('#mkWeek button.mk-day').nth(0).click();
        await page.waitForFunction(()=>document.querySelector('#mkWeek button.mk-day')?.getAttribute('aria-pressed')==='true'&&!/Checking the summit/.test(document.querySelector('#mkStatus').textContent),null,{timeout:30000});
        need(!(await page.evaluate(()=>location.hash)).includes('date='),`${d.name}: back to tonight`);
        need(/^Tonight/i.test(await page.locator('#mkEyebrow').innerText()),`${d.name}: tonight labelled`);
        // Keyboard: focus the second evening and press Enter.
        await page.locator('#mkWeek button.mk-day').nth(1).focus();await page.keyboard.press('Enter');
        await page.waitForFunction(()=>document.querySelectorAll('#mkWeek button.mk-day')[1]?.getAttribute('aria-pressed')==='true',null,{timeout:30000});
        const bars=await page.locator('#mkNights .mk-night').count();
        need(bars===14,`${d.name}: fourteen moon bars (${bars})`);
        need(/9 p\.m\./.test(await page.locator('#mkNightsNote').innerText()),`${d.name}: moon note names the 9 p.m. close`);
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
      await page.waitForFunction(()=>/Could not load/.test(document.querySelector('#mkStatus')?.textContent||''),null,{timeout:30000});
      need(await page.locator('#mkWeekWrap').isHidden(),'API failure hides the week strip');
      need(/No current rating/.test(await page.locator('#mkPlain').innerText()),'API failure is stated plainly');
      shot('phone-api-down',await page.screenshot({type:'jpeg',quality:65}));
      await ctx.close();
      const nojs=await browser.newContext({viewport:{width:390,height:844},javaScriptEnabled:false});const p2=await nojs.newPage();
      await p2.route('https://national-outdoor-core.vercel.app/assets/**',route=>{const f=path.join(root,'assets',path.basename(new URL(route.request().url()).pathname));fs.existsSync(f)?route.fulfill({status:200,contentType:'text/css',body:fs.readFileSync(f)}):route.fulfill({status:404,body:''});});
      await p2.goto(url,{waitUntil:'domcontentloaded'});
      need(/open 9 a\.m\. to 9 p\.m\. every day/.test(await p2.content()),'no-JavaScript page keeps the Visitor Station hours');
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
