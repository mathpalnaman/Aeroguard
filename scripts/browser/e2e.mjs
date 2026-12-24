// Drives the built app on port 3100. See CONTINUE.md for how to run it.
import { chromium } from "playwright-core"; import assert from "node:assert/strict";
const B=process.env.BASE??"http://localhost:3100",T=Date.now().toString(36);
const b=await chromium.launch({channel:"msedge"});const ok=m=>console.log("ok  ",m);
const fresh=async()=>{const c=await b.newContext({viewport:{width:360,height:740},timezoneId:"Asia/Kolkata"});const p=await c.newPage();p.on("pageerror",e=>console.log("PAGEERROR",e.message));p.on("console",m=>{if(m.type()==="error"&&!/404/.test(m.text()))console.log("CONSOLE",m.text())});return p};
const see=(p,t)=>p.getByText(t).first().waitFor({timeout:8000});
const signup=async(p,email,team,url="/signup")=>{await p.goto(B+url);if(team)await p.fill("[name=teamName]",team);await p.fill("[name=name]","Asha");await p.fill("[name=email]",email);await p.fill("[name=password]","a long password");await p.click("main button[type=submit]");await p.waitForURL("**/today*")};
const allOk=async p=>{for(const l of await p.locator('fieldset label:has-text("OK")').all())await l.click()};
const fly=async(p,min)=>{await p.goto(B+"/fly");await allOk(p);await see(p,"Ready to fly");await p.click("text=Take off");await p.waitForURL("**/fly/*-*");await p.fill("[name=minutes]",String(min));await p.fill("[name=site]","=Test field");await p.click("text=Save to the logbook");await p.waitForURL("**/today*")};

const a=await fresh();
await a.goto(B+"/today");assert(a.url().endsWith("/login"));ok("signed-out visitor is sent to login");
// bad signup input: strip browser checks so the server answers
await a.goto(B+"/signup");await a.$eval("form",f=>f.noValidate=true);await a.fill("[name=email]","nope");await a.fill("[name=password]","short");await a.click("main button[type=submit]");
await see(a,"Write a full email");await see(a,"Use at least 10 characters.");await see(a,"Write a team name.");assert.equal(await a.inputValue("[name=email]"),"nope");ok("server rejects bad signup and keeps typed text");
await signup(a,`a${T}@example.com`,"Team A");await see(a,"Set up your logbook");ok("sign up");
const ck=(await a.context().cookies()).find(c=>c.name==="rotorlog_session");assert(ck.httpOnly&&ck.sameSite==="Lax"&&ck.secure);ok("cookie httpOnly, lax, secure");
await a.click("main a:has-text('Add a drone')");await a.fill("[name=name]","Kite");await a.click("text=Add this drone");await a.waitForURL("**/gear/*-*");const drone=a.url();ok("add drone");
await a.fill("[name=title]","Change propellers");await a.fill("[name=every]","1");await a.click("text=Save this service");await see(a,"1 h left");ok("add service rule");
await a.goto(B+"/gear/new?type=battery");await a.fill("[name=name]","K1");await a.click("text=Add this battery");await a.waitForURL("**/gear/*-*");ok("add battery");
await a.goto(B+"/fly");await a.click("text=Take off");assert(a.url().endsWith("/fly"));await a.$eval("form",f=>f.noValidate=true);await a.click("text=Take off");await see(a,"Answer every check first.").catch(()=>see(a,"Check the marked answers."));ok("no take-off without checks (browser and server)");
await fly(a,55);await see(a,"Change propellers: 5 min left");await see(a,"Due soon");ok("55 min flight -> due soon");
await fly(a,10);await see(a,"No drone can fly");await see(a,"Change propellers: 5 min overdue");ok("10 more -> grounded");
await a.goto(B+"/fly");assert(await a.locator("[name=droneId]").isDisabled());ok("grounded drone cannot be picked");
await a.locator("[name=droneId]").evaluate(e=>e.disabled=false);await a.locator("label:has([name=droneId])").click();await allOk(a);await a.click("text=Take off");await see(a,"Kite is grounded. Change propellers");ok("server blocks it when the page is tampered with");
await a.goto(drone);await a.click("text=Done today");await see(a,"1 h left");await see(a,"Serviced:");ok("service done -> ready, written in history");
await a.goto(B+"/fly");await allOk(a);await a.locator('label:has-text("Problem")').nth(4).click();await a.fill("[name=note]","Swollen");await a.click("text=Ground K1");await a.waitForURL("**/gear/*-*");await see(a,"Swollen");await see(a,"Grounded");await a.fill("[name=note]","New battery");await a.click("text=Put it back in use");await see(a,"Back in use:");ok("failed check grounds battery, fix returns it");
// bad flight
await a.goto(B+"/fly");await allOk(a);await a.click("text=Take off");await a.waitForURL("**/fly/*-*");const open=a.url();await a.$eval("main form",f=>f.noValidate=true);await a.fill("[name=minutes]","-4");await a.fill("[name=site]","x");await a.click("text=Save to the logbook");await see(a,"Write whole minutes");assert.equal(await a.inputValue("[name=minutes]"),"-4");ok("bad minutes refused, text kept");
await a.goto(B+"/logbook");await a.click("tbody a");await a.waitForURL("**/logbook/*-*");const flight=a.url();
const csv=await a.evaluate(()=>fetch("/logbook/export").then(async r=>[r.headers.get("content-disposition"),await r.text()]));assert.match(csv[0],/attachment/);assert.match(csv[1],/'=Test field,Kite,K1,Asha,10/);ok("CSV export, formula defused");
await a.goto(B+"/team");const invite=await a.inputValue("[aria-label='Invite link']");

const o=await fresh();await signup(o,`b${T}@example.com`,"Team B");
for(const u of [drone,flight,open]){const r=await o.goto(u);assert.equal(r.status(),404,u)}ok("team B gets 404 for team A's drone, flight and open flight");
await o.goto(B+"/gear/not-an-id").then(r=>assert.equal(r.status(),404));
await o.goto(B+"/gear/new?type=drone");await o.fill("[name=name]","Mine");await o.click("text=Add this drone");await o.waitForURL("**/gear/*-*");
await o.click("text=Ground Mine");const aid=drone.split("/").pop();await o.$$eval("[name=id]",(e,v)=>e.forEach(x=>x.value=v),aid);await o.fill("[name=note]","attack");await o.click("text=Ground it now");await see(o,"not in your team");await a.goto(drone);assert.equal(await a.getByText("attack").count(),0);ok("forged id in team B's form does not touch team A");

const j=await fresh();await signup(j,`c${T}@example.com`,null,new URL(invite).pathname+new URL(invite).search);await j.goto(drone);await see(j,"Kite");ok("invited pilot sees team A");
await a.goto(B+"/team");await a.click("summary:has-text('Remove Asha')");await a.click("text=Yes, remove them");await a.waitForFunction(()=>!document.body.innerText.includes("Yes, remove them")&&document.querySelectorAll("main li").length===1);await j.goto(B+"/today");assert(j.url().endsWith("/login"));ok("removed pilot is logged out");
await a.goto(B+"/team");const old=(await a.context().cookies()).find(c=>c.name==="rotorlog_session");await a.click("text=Log out");await a.waitForURL(B+"/");await a.context().addCookies([old]);await a.goto(B+"/today");assert(a.url().endsWith("/login"));ok("log out ends the session on the server too");
await a.fill("[name=email]",`a${T}@example.com`);await a.fill("[name=password]","wrong password");await a.click("text=Log in >> nth=0");await see(a,"do not match");ok("wrong password");
await a.fill("[name=password]","a long password");await a.keyboard.press("Enter");await a.waitForURL("**/today*");ok("log in");
for(let i=0;i<11;i++){await o.context().clearCookies();if(!i){await o.goto(B+"/login");await o.fill("[name=email]","victim@example.com");await o.fill("[name=password]","guess")}await o.click("main form button");await o.waitForTimeout(450)}await see(o,"Too many tries");ok("login rate limit");
// landing demo of the status + no-JS signup
const l=await fresh();await l.goto(B);for(let i=0;i<11;i++)await l.click("text=Log a 20 minute flight");await see(l,"Grounded");await l.click("text=Change the propellers");await see(l,"Ready to fly");ok("landing tag: ready -> grounded -> ready");
const n=await(await b.newContext({javaScriptEnabled:false})).newPage();await n.goto(B+"/signup");await n.fill("[name=teamName]","NoJS");await n.fill("[name=name]","N");await n.fill("[name=email]",`n${T}@example.com`);await n.fill("[name=password]","a long password");await n.click("main button[type=submit]");await n.waitForURL("**/today*");ok("sign up works without JavaScript");
await b.close();console.log("ALL OK");
