#!/usr/bin/env node
'use strict';
// Renders the Haleakalā sunrise page at phone and desktop widths with the real API handler (live NWS, LCO,
// NPS; GFS from the file the Hawaii GFS profile workflow builds) and checks the first screen, the seven-
// morning strip, A-B-A morning selection, keyboard use, the API failure state and the no-JavaScript page.
// Usage: verify-haleakala-browser.cjs [publicDir] [apiModule] [label]   (defaults: this checkout, "after")
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../public'));
const apiModule=path.resolve(process.argv[3]||path.join(__dirname,'../api/breakout-live.js'));
const label=process.argv[4]||'after';
const out=path.resolve(__dirname,'../artifacts/haleakala-browser',label);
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
  const url='http://127.0.0.1:'+server.address().port+'/national-tools/haleakala-sunrise/';
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  const report={label,devices:[]};
  try{
    for(const d of [{name:'phone',width:390,height:844},{name:'desktop',width:1366,height:900}]){
      const ctx=await browser.newContext({viewport:{width:d.width,height:d.height},deviceScaleFactor:1,timezoneId:'America/New_York'});
      const page=await ctx.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await wire(page);
      await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
      await page.waitForFunction(()=>!/Checking evidence/.test(document.querySelector('#liveStatus')?.textContent||''),null,{timeout:45000});
      await page.waitForTimeout(800);
      shot(`${d.name}-first-screen`,await page.screenshot({type:'jpeg',quality:70}));
      shot(`${d.name}-full`,await page.screenshot({type:'jpeg',quality:55,fullPage:true}));
      const row={name:d.name,status:await page.locator('#liveStatus').innerText()};
      if(strict){
        const days=page.locator('#hs-week button.day');
        need(await days.count()===7,`${d.name}: seven morning buttons`);
        const temp=await page.locator('#haleTemperature').innerText();
        row.temperature=temp;row.feels=await page.locator('#haleFeelsLike').innerText();row.wind=await page.locator('#haleWind').innerText();row.sunrise=await page.locator('#haleSunriseTime').innerText();
        need(/°F|Not forecast yet/.test(temp),`${d.name}: temperature filled (${temp})`);
        need(/\d/.test(row.sunrise),`${d.name}: sunrise time filled`);
        const box=await page.locator('#hs-summit').boundingBox();
        need(box&&box.y+box.height<=d.height,`${d.name}: summit weather fits on the first screen (bottom ${box&&Math.round(box.y+box.height)}px)`);
        row.summitBottomPx=box&&Math.round(box.y+box.height);
        row.leans=await days.evaluateAll(b=>b.map(x=>x.dataset.lean));
        // A-B-A: third morning, then back to the first.
        const third=days.nth(2),thirdDate=await third.getAttribute('data-date');
        await third.click();
        await page.waitForFunction(dt=>document.querySelector(`#hs-week button[data-date="${dt}"]`)?.getAttribute('aria-pressed')==='true'&&!/Checking/.test(document.querySelector('#liveStatus').textContent),thirdDate,{timeout:30000});
        need((await page.evaluate(()=>location.hash)).includes(thirdDate),`${d.name}: chosen morning kept in the address`);
        need(/sunrise on/i.test(await page.locator('#liveEyebrow').innerText()),`${d.name}: planned morning labelled`);
        shot(`${d.name}-third-morning`,await page.screenshot({type:'jpeg',quality:65}));
        await days.nth(0).click();
        await page.waitForFunction(()=>document.querySelector('#hs-week button.day')?.getAttribute('aria-pressed')==='true'&&!/Checking/.test(document.querySelector('#liveStatus').textContent),null,{timeout:30000});
        need(!(await page.evaluate(()=>location.hash)).includes('date='),`${d.name}: back to the next sunrise`);
        // Keyboard: focus the second morning and press Enter.
        await days.nth(1).focus();await page.keyboard.press('Enter');
        await page.waitForFunction(()=>document.querySelectorAll('#hs-week button.day')[1]?.getAttribute('aria-pressed')==='true',null,{timeout:30000});
        const fig=d.width>720?'.hero-fig img':'.plan-b-fig img';
        await page.locator(fig).scrollIntoViewIfNeeded();
        await page.waitForFunction(sel=>{const i=document.querySelector(sel);return i&&i.complete&&i.naturalWidth>0;},fig,{timeout:15000}).catch(()=>{});
        need(await page.evaluate(sel=>document.querySelector(sel)?.naturalWidth>0,fig),`${d.name}: summit photo loads`);
        need(/National Park Service photo, public domain/.test(await page.locator(fig.replace(' img',' figcaption')).innerText()),`${d.name}: photo credit shown`);
        need(await page.locator('#hs-share').isVisible(),`${d.name}: share button shown`);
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
      await page.waitForFunction(()=>/UNCERTAIN/.test(document.querySelector('#liveStatus')?.textContent||''),null,{timeout:20000});
      need(/unavailable/i.test(await page.locator('#livePlain').innerText()),'API failure is stated plainly');
      need(await page.locator('#hs-week button.day').count()===7,'API failure still shows the seven dates');
      shot('phone-api-down',await page.screenshot({type:'jpeg',quality:65}));
      await ctx.close();
      const nojs=await browser.newContext({viewport:{width:390,height:844},javaScriptEnabled:false});const p2=await nojs.newPage();
      await p2.route('https://national-outdoor-core.vercel.app/assets/**',route=>{const f=path.join(root,'assets',path.basename(new URL(route.request().url()).pathname));fs.existsSync(f)?route.fulfill({status:200,contentType:'text/css',body:fs.readFileSync(f)}):route.fulfill({status:404,body:''});});
      await p2.goto(url,{waitUntil:'domcontentloaded'});
      need(/one sunrise reservation per 3-day period/.test(await p2.content()),'no-JavaScript page keeps the reservation rules');
      need(!(await p2.locator('#liveStatus').isVisible()),'no-JavaScript page hides the loading call');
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
