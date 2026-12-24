// screenshots + axe + sideways-scroll check of every page
import { chromium } from "playwright-core"; import { createRequire } from "node:module"; import fs from "node:fs";
const axe=fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"),"utf8");
const B="http://localhost:3100",D=new URL("../../.shots/",import.meta.url);
fs.mkdirSync(D,{recursive:true});
const b=await chromium.launch({channel:"msedge"});
for(const w of [360,768,1440,1920]){
 const c=await b.newContext({viewport:{width:w,height:w<500?740:900},timezoneId:"Asia/Kolkata",reducedMotion:"reduce",bypassCSP:true});
 const p=await c.newPage();const errs=[];p.on("console",m=>{if(m.type()==="error")errs.push(m.text())});p.on("pageerror",e=>errs.push(String(e)));
 const snap=async(n)=>{await p.waitForTimeout(150);
  await p.screenshot({path:decodeURI(new URL(`${n}-${w}.png`,D).pathname).slice(1),fullPage:true});
  await p.evaluate(axe);const r=await p.evaluate(()=>axe.run(document,{runOnly:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa","best-practice"]}));
  for(const v of r.violations)console.log("AXE",n,w,v.id,v.nodes.map(x=>x.target+" "+(x.any[0]?.message??"")).slice(0,3));
  for(const vw of w===360?[320,360]:[768,1440,1920]){await p.setViewportSize({width:vw,height:800});const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(o>0)console.log("OVERFLOW",n,vw,o)}
  await p.setViewportSize({width:w,height:w<500?740:900});
  const small=await p.evaluate(()=>[...document.querySelectorAll("a,button,summary,input:not([type=hidden]),select")].filter(e=>{const r=e.getBoundingClientRect();return r.width&&!e.classList.contains("sr-only")&&(r.height<24)&&!e.closest("p")&&e.type!=="radio"}).map(e=>e.textContent.slice(0,30)+" "+Math.round(e.getBoundingClientRect().height)));
  if(small.length)console.log("SMALL",n,w,small.slice(0,5));
  if(errs.length)console.log("CONSOLE",n,w,errs.splice(0))};
 await p.goto(B);await snap("landing");
 for(const x of ["login","signup","nowhere"]){await p.goto(B+"/"+x);await snap(x)}
 errs.length=0;
 await p.goto(B);await p.click("text=Try it with sample data");await p.waitForURL("**/today*");await snap("today");
 for(const x of ["fly","gear","logbook","team","gear/new?type=battery"]){await p.goto(B+"/"+x);await snap(x.replace(/\W/g,"_"))}
 for(const x of ["Kestrel","Wren","Heron"]){await p.goto(B+"/gear");await p.click(`main a:has-text("${x}")`);await p.waitForURL("**/gear/*-*");await snap("gear_"+x)}
 await p.goto(B+"/logbook");await p.click("tbody a");await p.waitForURL("**/logbook/*");await snap("flight");
 await p.goto(B+"/fly");await p.locator('label:has([name=droneId])').first().click();await p.click('label:has-text("Kestrel A")');for(const l of await p.locator('fieldset label:has-text("OK")').all())await l.click();await snap("fly_ok");
 await p.locator('label:has-text("Problem")').nth(4).click();await snap("fly_bad");
 await p.locator('fieldset label:has-text("OK")').nth(4).click();await p.click("text=Take off");await p.waitForURL("**/fly/*");await snap("open");
 await p.goto(B+"/today");await snap("today_open");
 await c.close();
}
await b.close();console.log("done");
