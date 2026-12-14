import assert from 'node:assert/strict';
// Optional browser regression check, using an existing Playwright installation.
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
const { chromium, webkit, firefox } = await import(process.env.PLAYWRIGHT_MODULE
  ? pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href : 'playwright');
import { mkdir, readFile, mkdtemp } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.env.EXPERIMENT_EVIDENCE || await mkdtemp(join(tmpdir(), 'themes-experiment-check-'));
await mkdir(out,{recursive:true});
const url=pathToFileURL(root+'/index.html').href;
const start=new URLSearchParams({collection:'gaming/consoles/nintendo',palette:'nessy',mode:'light',view:'contrast'});
const nes='palette:gaming/consoles/nintendo:nessy';
const swatch=(page,id,token)=>page.locator(id).evaluate((el,t)=>getComputedStyle(el).getPropertyValue('--'+t).trim(),token);
const pairState=page=>page.evaluate(()=>[document.getElementById('comparison-a-select').value,document.getElementById('comparison-b-select').value,document.getElementById('comparison-a-sample').dataset.theme,document.getElementById('comparison-b-sample').dataset.theme]);
for(const [name,engine] of Object.entries({chromium,webkit,firefox})){
 const browser=await engine.launch({headless:true});
 try{
  for(const width of [1440,390]){
   const context=await browser.newContext({viewport:{width,height:1000},acceptDownloads:true,reducedMotion:'reduce'});
   await context.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('Test clipboard fallback')}}}));
   try{
    const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url+'#'+start);
    await page.waitForFunction(()=>document.querySelectorAll('#combination-rows tr').length===20);
    await page.locator('#tab-compare').click();
    await page.locator('#comparison-a-select').selectOption('palette:nature/landscapes:sonoran-dusk');
    const pinned=await pairState(page);
    await page.locator('#tab-contrast').click();
    await page.locator('#combination-search').fill('pop-1 #fff');
    const row=page.locator('#combination-rows tr').first();
    const chosen=await row.evaluate(el=>[el.dataset.foreground,el.dataset.background]);
    await row.getByRole('button',{name:/^Experiment with /}).click();
    assert.equal(await page.locator('#experiment-source-fg').inputValue(),chosen[0]);
    assert.equal(await page.locator('#experiment-source-bg').inputValue(),chosen[1]);
    assert.equal(await page.locator('#experiment-override-list > div').count(),0,'choosing a pair is not applying it');
    // Explicit primary-action example: original white text + signature red.
    await page.locator('#experiment-source-fg').selectOption('on-ink');
    await page.locator('#experiment-source-bg').selectOption('pop-1');
    await page.locator('#experiment-role-preset').selectOption('primary');
    assert.equal(await page.locator('#experiment-pair-ratio').textContent(),'4.80:1');
    const originalInk=await swatch(page,'#experiment-original-sample','ink');
    await page.locator('#experiment-apply').click();
    assert.equal(await page.locator('#experiment-override-list > div').count(),1);
    assert.equal(await swatch(page,'#experiment-edited-sample','ink'),'#e60012');
    assert.equal(await swatch(page,'#experiment-original-sample','ink'),originalInk);
    assert.equal(await swatch(page,'html','ink'),originalInk);
    assert.match(await page.locator('#experiment-impact-summary').textContent(),/35 of 630 token pairs affected/);
    assert.equal(await page.locator('#experiment-check-rows tr').count(),10);
    assert.equal(await page.locator('#experiment-check-rows tr').filter({hasText:'Primary button'}).locator('td').nth(2).textContent(),'4.80:1');
    const gains=await page.locator('[data-threshold="4.5"]').textContent();
    assert.match(gains,/\d+ gained · \d+ lost/);
    await page.locator('#experiment-title').scrollIntoViewIfNeeded();
    await page.screenshot({path:out+'/'+name+'-'+width+'-editor.png'});
    await page.locator('#experiment-jump-preview').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'experiment-preview-title');
    await page.screenshot({path:out+'/'+name+'-'+width+'-specimens.png'});
    await page.locator('[data-experiment-preview=original]').click();
    assert.equal(await page.locator('#experiment-edited-panel').isVisible(),false);
    await page.locator('[data-experiment-preview=experiment]').click();
    assert.equal(await page.locator('#experiment-original-panel').isVisible(),false);
    await page.locator('[data-experiment-preview=both]').click();
    // Second edit from effective source, atomic pair, undo and restore.
    await page.locator('[data-experiment-source=experiment]').click();
    await page.locator('#experiment-source-fg').selectOption('ink');
    await page.locator('#experiment-source-bg').selectOption('on-ink');
    await page.locator('#experiment-apply').click();
    assert.equal(await swatch(page,'#experiment-edited-sample','ink'),'#fff');
    assert.equal(await swatch(page,'#experiment-edited-sample','on-ink'),'#e60012');
    await page.locator('#experiment-undo').click();
    assert.equal(await swatch(page,'#experiment-edited-sample','ink'),'#e60012');
    assert.equal(await swatch(page,'#experiment-edited-sample','on-ink'),'#fff');
    await page.locator('#experiment-target-fg').selectOption('ink');
    assert.equal(await page.locator('#experiment-apply').isDisabled(),true);
    await page.locator('#experiment-target-fg').selectOption('');
    assert.equal(await page.locator('#experiment-apply').isDisabled(),false);
    assert.ok(await page.locator('#experiment-target-bg option[value=red]').count()===0);
    await page.locator('#experiment-explore-impact').click();
    assert.equal(await page.locator('#combination-change').inputValue(),'affected');
    assert.equal(await page.locator('#combination-standard').inputValue(),'all');
    assert.match(await page.locator('#combination-context').textContent(),/Experiment$/);
    assert.match(await page.locator('#combination-status').textContent(),/^35 of 630/);
    await page.locator('#combination-change').selectOption('lost');
    const lost=await page.locator('#combination-rows tr').count();
    assert.ok(lost>0);
    assert.ok(await page.locator('#combination-rows tr').evaluateAll(rows=>rows.every(r=>r.textContent.includes('AA lost'))));
    const csvPromise=page.waitForEvent('download');
    await page.locator('#combination-export').click();
    const csv=await csvPromise;
    assert.match(csv.suggestedFilename(),/-experiment-contrast\.csv$/);
    const csvPath=out+'/'+name+'-'+width+'-lost.csv';await csv.saveAs(csvPath);
    assert.match(await readFile(csvPath,'utf8'),/"original_contrast_ratio","aa_change"/);
    // Copies literal colors in experiment, original variables otherwise.
    await page.locator('#combination-rows tr').first().getByRole('button',{name:/^Copy CSS/}).click();
    assert.match(await page.locator('#copy-fallback').inputValue(),/Temporary experiment/);
    await page.keyboard.press('Escape');
    await page.locator('[data-contrast-variant=original]').click();
    assert.equal(await page.locator('#combination-change-field').isVisible(),false);
    assert.equal(await page.locator('#combination-count-aa').textContent(),'188');
    await page.locator('#tab-compare').click();assert.deepEqual(await pairState(page),pinned);
    assert.equal(await swatch(page,'#comparison-b-sample','ink'),'#f0f0ec');
    await page.locator('#tab-experiment').click();
    if(width<950)await page.locator('#open-navigator').click();
    await page.locator('.sidebar-bottom [data-mode=dark]').click();
    if(width<950)await page.locator('#close-navigator').click();
    assert.equal(await page.locator('#experiment-override-list > div').count(),0);
    await page.locator('#experiment-apply').click();
    assert.equal(await swatch(page,'#experiment-edited-sample','ink'),'#e60012');
    await page.locator('#experiment-title').scrollIntoViewIfNeeded();
    await page.screenshot({path:out+'/'+name+'-'+width+'-dark-editor.png'});
    if(width<950)await page.locator('#open-navigator').click();
    await page.locator('.sidebar-bottom [data-mode=light]').click();
    if(width<950)await page.locator('#close-navigator').click();
    assert.equal(await swatch(page,'#experiment-edited-sample','ink'),'#e60012');
    // Reset one scope and undo without touching dark.
    await page.locator('#experiment-reset').click();
    assert.equal(await page.locator('#experiment-override-list > div').count(),0);
    await page.locator('#experiment-undo').click();
    assert.equal(await page.locator('#experiment-override-list > div').count(),1);
    // A different palette starts without NES overrides. Return to NES via
    // the navigator; the original pinned pair and temporary scope are intact.
    if(width<950)await page.locator('#open-navigator').click();
    await page.locator('.tree-leaf[data-key="palette:gaming/consoles/nintendo:snessy"] > .tree-row').click();
    assert.equal(await page.locator('#experiment-override-list > div').count(),0);
    if(width<950)await page.locator('#open-navigator').click();
    await page.locator('.tree-leaf[data-key="'+nes+'"] > .tree-row').click();
    assert.equal(await swatch(page,'#experiment-edited-sample','ink'),'#e60012');
    // Ordinary JSON exports remain canonical while an experiment is active.
    await page.locator('#export-menu summary').click();
    const jsonPromise=page.waitForEvent('download');
    await page.locator('[data-export=json]').click();
    const jsonDownload=await jsonPromise;
    const jsonPath=out+'/'+name+'-'+width+'-original-palette.json';
    await jsonDownload.saveAs(jsonPath);
    const exported=JSON.parse(await readFile(jsonPath,'utf8'));
    assert.equal(exported.coloration.light.ink,originalInk);
    assert.equal(exported.coloration.dark.ink,'#f0f0ec');
    assert.equal(Object.hasOwn(exported,'overrides'),false);
    // Share snapshot never contains experiment override state.
    await page.locator('#export-menu summary').click();
    const downloadPromise=page.waitForEvent('download');
    await page.locator('[data-export=html]').click();
    const snap=await downloadPromise;const snapPath=out+'/'+name+'-'+width+'-snapshot.html';await snap.saveAs(snapPath);
    const snapshot=await context.newPage();await snapshot.goto(pathToFileURL(snapPath).href);
    await snapshot.waitForFunction(()=>document.getElementById('experiment-context').textContent.includes('NES'));
    assert.equal(await snapshot.locator('#experiment-override-list > div').count(),0);
    assert.equal(await swatch(snapshot,'#experiment-edited-sample','ink'),originalInk);
    const saved=JSON.parse(await snapshot.locator('html').getAttribute('data-preview-preset'));
    assert.equal(Object.hasOwn(saved,'overrides'),false);
    await snapshot.close();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.reload();await page.waitForFunction(()=>document.getElementById('experiment-context').textContent.includes('NES'));
    assert.equal(await page.locator('#experiment-override-list > div').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS '+name+' '+width+'px: row handoff, literal red primary action, atomic two-role edits, undo/reset, locked roles, independent modes, original/experiment/side-by-side, all-pair losses, labeled CSV/CSS, A/B isolation, original-only snapshot, reload and layout.');
   }finally{await context.close()}
  }
 }finally{await browser.close()}
}

console.log('Experiment evidence: '+out);
