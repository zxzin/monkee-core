const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch();
 try{
 const p=await b.newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',req=>{if(!req.url().startsWith('file:'))errors.push('external request')});
 await p.goto(pathToFileURL(process.cwd()+'/example.html').href);
 const actor=p.locator('monkee-character');
 assert.equal(await actor.getAttribute('state'),'idle');
 await p.click('button');await p.waitForTimeout(1060);
 assert.equal(await actor.getAttribute('state'),'success');
 assert.ok(await p.locator('[slot=tail]').isVisible());
 const distance=await actor.evaluate(a=>{
   const q=a.shadowRoot.querySelector('[data-tail]'),p=q.getPointAtLength(q.getTotalLength()).matrixTransform(q.getScreenCTM());
   const r=a.querySelector('[slot=tail]').getBoundingClientRect();return Math.hypot(p.x-r.x-r.width/2,p.y-r.y-r.height/2);
 });
 assert.ok(distance<.1);await p.click('button');
 assert.equal(await actor.getAttribute('state'),'idle');assert.deepEqual(errors,[]);
 console.log('Minimal HTML passed', {distance});
 } finally{await b.close()}
})()
