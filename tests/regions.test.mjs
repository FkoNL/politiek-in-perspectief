import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, mkdtemp, cp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { regionIds, getRegion, publicationDate } from '../scripts/regions.mjs';
import { renderRegion, renderRegionArchive, decorateNlEdition, decorateNlArchive } from '../scripts/region-layout.mjs';
import { generateRegional } from '../scripts/generate-regional-edition.mjs';

const period=publicationDate('2026-12-16');
const fixture=id=>({summary:'Testsamenvatting',stories:getRegion(id).sections.slice(0,2).map((section,i)=>({section,kicker:'Thema',headline:'Testbericht '+i,body:'Feiten <test>',why:'Betekenis',next:'Vervolg',watch:'Onzekerheid',sources:[{title:'Testbron',url:'https://example.org/artikel'}]})),outlook:['Testvooruitblik']});
const mock=id=>async(_url,request)=>{
 const payload=JSON.parse(request.body);
 assert.equal(payload.tool_choice,'required');
 assert.deepEqual(payload.text.format.schema.properties.stories.items.properties.section.enum,getRegion(id).sections);
 return {ok:true,json:async()=>({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(fixture(id))}]}]})};
};

test('Alle weekdagen gebruiken de laatst voltooide maandag-zondagweek',()=>{
 for(const d of ['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18','2026-12-20'])assert.equal(publicationDate(d).id,'2026-12-13');
 assert.equal(publicationDate('2026-12-21').id,'2026-12-20');
 assert.equal(publicationDate('2026-12-28').id,'2026-12-27');
 assert.equal(publicationDate('2027-01-04').id,'2027-01-03');
 assert.throws(()=>publicationDate('2026-02-30'));
 assert.throws(()=>getRegion('__proto__'));
});
test('Layout en archieven hebben geldige regionale relatieve links en unieke onderwerpankers',()=>{
 for(const id of regionIds){
   const home=renderRegion({id}),dated=renderRegion({id,period,edition:fixture(id),dated:true}),archive=renderRegionArchive(id,[{id:period.id,range:period.range}]);
   assert.match(home,/De eerste editie volgt/);
   assert.match(home,/Nieuwe edities verschijnen op maandag/);
   assert.match(archive,/Nieuwe edities verschijnen op maandag/);
   assert.match(dated,/href="\.\.\/\.\.\/\.\.\/assets\/styles.css"/);
   assert.match(dated,/Feiten &lt;test&gt;/);
   assert.match(archive,/href="edities\/2026-12-13.html"/);
   const ids=[...dated.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
   for(const m of dated.matchAll(/href="#([^"]+)"/g))assert(ids.includes(m[1]),m[1]);
 }
});
test('Nederlandse homepage en archief behouden inhoud en voegen regionale links toe',()=>{
 const input='<header class="site-header"><nav>Origineel</nav></header><main><section class="hero">WEEKBLAD · DATUM</section><section id="nederland">Oorspronkelijk artikel</section></main>';
 const home=decorateNlEdition(input,{home:true});assert.match(home,/Oorspronkelijk artikel/);assert.match(home,/Ook in perspectief/);
 const historic=decorateNlEdition(input,{prefix:'../'});assert.match(historic,/\.\.\/katernen\/azie-india\/index.html/);assert.doesNotMatch(historic,/Ook in perspectief/);
 const archive=decorateNlArchive('<header class="site-header"></header><section class="archive-list">Oud archief</section>');
 assert.match(archive,/Oud archief/);assert.match(archive,/katernen\/zuid-amerika\/archief.html/);assert.match(archive,/katernen\/afrika\/archief.html/);assert.match(home,/katernen\/afrika\/index.html/);for(const id of regionIds)assert.equal(getRegion(id).day,'maandag');
});
test('Generatie schrijft alleen regionale bestanden; herhaling bespaart API; achteraf inhalen vervangt nieuwste editie niet',async t=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'pip-region-'));t.after(()=>rm(root,{recursive:true,force:true}));
 await mkdir(path.join(root,'prompts'),{recursive:true});await cp('prompts/regions',path.join(root,'prompts/regions'),{recursive:true});
 await writeFile(path.join(root,'index.html'),'Nederland');await writeFile(path.join(root,'archief.html'),'NL archief');
 for(const id of regionIds){
   await generateRegional({id,date:'2026-12-16',root,apiKey:'test',fetchImpl:mock(id)});
   const dir=path.join(root,'katernen',id);
   const first=await readFile(path.join(dir,'index.html'),'utf8');
   assert.match(first,/Testbericht/);assert.match(await readFile(path.join(dir,'edities','2026-12-13.html'),'utf8'),/Testbericht/);
   const skip=await generateRegional({id,date:'2026-12-17',root,fetchImpl:()=>{throw Error('API aangeroepen');}});assert.equal(skip.generated,false);
   await generateRegional({id,date:'2026-12-09',root,apiKey:'test',fetchImpl:mock(id)});
   assert.equal(await readFile(path.join(dir,'index.html'),'utf8'),first);
   const archive=await readFile(path.join(dir,'archief.html'),'utf8');assert.match(archive,/2026-12-06.html/);assert.match(archive,/2026-12-13.html/);
 }
 assert.equal(await readFile(path.join(root,'index.html'),'utf8'),'Nederland');
 assert.equal(await readFile(path.join(root,'archief.html'),'utf8'),'NL archief');
 const invalid=async()=>({ok:true,json:async()=>({status:'completed',output:[{content:[{type:'output_text',text:'{}'}]}]})});
 await assert.rejects(generateRegional({id:'azie-india',date:'2026-12-16',regenerate:true,root,apiKey:'test',fetchImpl:invalid}));
 assert.match(await readFile(path.join(root,'katernen','azie-india','index.html'),'utf8'),/Testbericht/);
});

test('Markdown-bronverwijzingen in samenvatting en vooruitblik worden veilige links',()=>{
  const edition=fixture('azie-india');
  edition.summary='Samenvatting ([bron](https://example.org/?a=1&b=2))';
  edition.outlook=['Volg dit [bron](https://example.org/agenda)'];
  const html=renderRegion({id:'azie-india',edition,period});
  assert.match(html,/href="https:\/\/example\.org\/\?a=1&amp;b=2"/);
  assert.match(html,/href="https:\/\/example\.org\/agenda"/);
  assert.doesNotMatch(html,/\[bron\]\(/);
});

