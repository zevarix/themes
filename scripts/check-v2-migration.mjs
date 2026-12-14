// Actual v2 browser qualification, no external dependencies beyond existing Playwright.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat, realpath } from 'node:fs/promises';
import { resolve, relative, extname, sep, isAbsolute } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root=await realpath(fileURLToPath(new URL('../',import.meta.url)));
const playwright=await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href : 'playwright');
const server=createServer(async(req,res)=>{
 try {
  const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(!['/','/workbench/'].includes(path))throw Error('not a test page');
  let f=resolve(root,'.'+path);
  if((await stat(f)).isDirectory()) f=resolve(f,'index.html');
  f=await realpath(f);
  const r=relative(root,f);
  if(isAbsolute(r)||r==='..'||r.startsWith('..'+sep))throw Error('outside root');
  res.writeHead(200,{'Content-Type':({'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'})[extname(f)]??'application/octet-stream'});
  res.end(await readFile(f));
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
try{
 for(const engine of (process.env.TEST_BROWSER?[process.env.TEST_BROWSER]:['chromium','firefox','webkit'])){
  const browser=await playwright[engine].launch({headless:true});
  try{
   for(const width of [1440,390]){
    const context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true,reducedMotion:'reduce'});
    try{
     const page=await context.newPage();
     const errors=[],external=[];
     page.on('pageerror',e=>errors.push(e.message));
     await context.route('**/*',route=>{if(route.request().url().startsWith(origin+'/'))return route.continue();external.push(route.request().url());return route.abort();});
     // Old links have a valid global ID even if the old collection no longer exists.
     await page.goto(origin+'/#collection=development%2Fterminals&palette=phosphor&mode=dark');
     await page.waitForFunction(()=>document.getElementById('palette-title').textContent==='Phosphor');
     assert.equal(await page.locator('#collection-label').textContent(),'Technology / Terminals');
     assert.equal(await page.locator('#palette-count').textContent(),'128 palettes');
     assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).has('collection'),false);
     await page.getByRole('button',{name:'Browse tag green',exact:true}).click();
     await page.waitForFunction(()=>document.getElementById('palette-search').value==='tag:green');
     assert.equal(await page.locator('.tree-leaf[data-key="palette:phosphor"]').count(),1);
     assert.equal(await page.locator('.tree-leaf[data-key="palette:command-blue"]').count(),0);
     await page.locator('#palette-search').fill('tag:gaming tag:computer');
     const leaf=page.locator('.tree-leaf[data-key="palette:c64"] > .tree-row');
     await leaf.click();
     await page.waitForFunction(()=>document.getElementById('collection-label').textContent==='Technology / Computers');
     assert.equal(await page.locator('#palette-title').textContent(),'Commodore 64');
     await page.locator('#toggle-favorite').click();
     await page.reload();
     await page.waitForFunction(()=>document.getElementById('toggle-favorite').getAttribute('aria-pressed')==='true');
     const favorites=await page.evaluate(()=>JSON.parse(localStorage.getItem('zevarix-themes-favorites:v2')));
     assert.deepEqual(favorites,['palette:c64']);
     // Verify original palette identity is carried to the workbench.
     const edit=await page.locator('#edit-palette').getAttribute('href');
     assert.equal(new URL(edit).hash,'#palette=c64&mode=dark');
     const oldDraft={version:1,base:{collection:'gaming/computers',palette:'c64',source:'gaming/computers/themes.json',signature:'v1:legacy'},label:'Keep this v1 recovery data'};
     const raw=JSON.stringify(oldDraft);
     await page.evaluate(raw=>localStorage.setItem('zevarix-themes-workbench:v1',raw),raw);
     await page.goto(origin+'/workbench/#palette=c64&mode=dark');
     await page.locator('#recovery-notice').waitFor({state:'visible'});
     assert.equal(await page.evaluate(()=>localStorage.getItem('zevarix-themes-workbench:v1')),raw);
     assert.equal(await page.locator('#save-status').getAttribute('data-state'),'protected');
     const downloadPromise=page.waitForEvent('download');
     await page.locator('#download-saved').click();
     const downloaded=await downloadPromise;
     assert.equal(await readFile(await downloaded.path(),'utf8'),raw);
     assert.deepEqual(errors,[]);
     assert.deepEqual(external,[]);
     console.log('PASS',engine,width,'global IDs, legacy hash, tag search, favorites persistence, Workbench link and byte-exact v1 recovery');
    }finally{await context.close();}
   }
  }finally{await browser.close();}
 }
}finally{server.close();}
