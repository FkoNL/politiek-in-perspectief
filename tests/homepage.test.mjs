import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readFile, writeFile, rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {regionIds, publicationDate, getRegion} from '../scripts/regions.mjs';
import {renderRegion} from '../scripts/region-layout.mjs';
import {extractSummary, buildHomepage} from '../scripts/build-homepage.mjs';

const sample=(date, summary)=>'<section class="hero"><p class="eyebrow">WEEKBLAD · '+date+'</p><p class="edition-meta">Terugblik op verslagweek '+date+' · 12 minuten leestijd</p></section><section class="brief shell" id="samenvatting"><div class="brief-copy"><p>'+summary+'</p></div></section>';
test('Samenvatting behoudt tekst en veilige bronlinks; geen andere artikelen',()=>{
  const raw='Eerste alinea.\n\nTweede alinea met <a href="https://example.org/bron" rel="noopener noreferrer">bron</a>.';
  const item=extractSummary(sample('14 DECEMBER 2026',raw)+'<article>Niet op de voorpagina.</article>');
  assert.equal(item.publication,'14 DECEMBER 2026');
  assert.equal(item.period,'verslagweek 14 DECEMBER 2026');
  assert.equal(item.copy,'<p>Eerste alinea.</p><p>Tweede alinea met <a href="https://example.org/bron" rel="noopener noreferrer">bron</a>.</p>');
  assert.equal(extractSummary('<p>De eerste editie volgt.</p>'),null);
  assert.throws(()=>extractSummary(sample('14 DECEMBER 2026','<script>onveilig</script>')));
});
test('Deployment bouwt alle vijf katernen onafhankelijk van publicatiedatum; NL neemt de nieuwste editie en bronbestand blijft onveranderd',async t=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'pip-home-'));t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(path.join(root,'edities'));
  const nl='<header class="site-header">oud</header><link rel="stylesheet" href="../assets/styles.css">'+sample('21 DECEMBER 2026','Nieuwste Nederlandse tekst.')+'<img src="../assets/edities/2026-12-20.webp">';
  await writeFile(path.join(root,'edities/2026-12-20.html'),nl);
  await writeFile(path.join(root,'edities/2026-12-13.html'),sample('14 DECEMBER 2026','Oudere Nederlandse tekst.'));
  for(const id of regionIds){
    const dir=path.join(root,'katernen',id);await mkdir(dir,{recursive:true});
    await writeFile(path.join(dir,'index.html'),renderRegion({id,edition:id==='afrika'?null:{summary:'Samenvatting '+id,stories:[{section:getRegion(id).sections[0],headline:'Test',kicker:'Test',body:'Volledig artikel',why:'',next:'',watch:'',sources:[]}],outlook:[]},period:publicationDate('2026-12-18')}));
  }
  const items=await buildHomepage(root);
  assert.equal(items.afrika,null);
  const html=await readFile(path.join(root,'index.html'),'utf8');
  assert.match(html,/Nieuwste Nederlandse tekst/);assert.doesNotMatch(html,/Oudere Nederlandse tekst|Volledig artikel/);
  assert.match(html,/21 december 2026/);assert.match(html,/18 december 2026/);assert.match(html,/De eerste editie volgt/);
  for(const id of ['nederland-europa',...regionIds])assert(html.includes('href="katernen/'+id+'/index.html"'));
  assert.equal(await readFile(path.join(root,'edities/2026-12-20.html'),'utf8'),nl);
  const current=await readFile(path.join(root,'katernen/nederland-europa/index.html'),'utf8');
  assert.match(current,/href="\.\.\/\.\.\/assets\/styles.css"/);assert.match(current,/src="\.\.\/\.\.\/assets\/edities\/2026-12-20.webp"/);
  assert.match(current,/href="\.\.\/\.\.\/index.html"/);
});
