import { readFile, writeFile, mkdir, readdir, access } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { getRegion, publicationDate } from './regions.mjs';
import { renderRegion, renderRegionArchive } from './region-layout.mjs';

function schema(region) {
  const string = {type:'string'};
  return {type:'object',additionalProperties:false,required:['summary','stories','outlook'],properties:{
    summary:string,
    stories:{type:'array',minItems:1,maxItems:8,items:{type:'object',additionalProperties:false,
      required:['section','kicker','headline','body','why','next','watch','sources'],properties:{
        section:{type:'string',enum:region.sections},kicker:string,headline:string,body:string,why:string,next:string,watch:string,
        sources:{type:'array',minItems:1,maxItems:5,items:{type:'object',additionalProperties:false,required:['title','url'],properties:{title:string,url:string}}}
      }}},
    outlook:{type:'array',minItems:1,maxItems:5,items:string}
  }};
}
const nonempty = x => typeof x==='string' && x.trim().length>0;
export function validateEdition(edition, region) {
  if(!edition || !nonempty(edition.summary) || !Array.isArray(edition.stories) || edition.stories.length<1 || edition.stories.length>8 || !Array.isArray(edition.outlook) || edition.outlook.length<1 || edition.outlook.length>5 || !edition.outlook.every(nonempty)) throw new Error('Onvolledige editie. Niets gepubliceerd.');
  for(const s of edition.stories) {
    if(!region.sections.includes(s.section) || !['kicker','headline','body','why','next','watch'].every(k=>nonempty(s[k])) || !Array.isArray(s.sources) || s.sources.length<1 || s.sources.length>5) throw new Error('Onvolledig bericht. Niets gepubliceerd.');
    for(const source of s.sources) {
      let url;
      try { url=new URL(source.url); } catch { throw new Error('Ongeldige bronlink. Niets gepubliceerd.'); }
      if(url.protocol!=='https:' || url.username || url.password || !nonempty(source.title)) throw new Error('Ongeldige bron. Niets gepubliceerd.');
    }
  }
  return edition;
}
async function exists(file) {
  try {await access(file);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}
}
const archiveEntry = id => {
  const date=new Date(id+'T00:00:00Z');date.setUTCDate(date.getUTCDate()+1);
  const period=publicationDate(date.toISOString().slice(0,10));
  if(period.id!==id) throw new Error('Ongeldige editie-ID: '+id);
  return {id,range:period.range};
};
export async function generateRegional({id, date, regenerate=false, root=process.cwd(), apiKey=process.env.OPENAI_API_KEY, fetchImpl=fetch}) {
  const r=getRegion(id),period=publicationDate(date),dir=path.join(root,'katernen',id),editions=path.join(dir,'edities');
  const file=path.join(editions,period.id+'.html');
  if(await exists(file) && !regenerate) {console.log(id+' '+period.id+' bestaat al; geen API-aanroep.');return {id:period.id,generated:false};}
  if(!apiKey)throw new Error('OPENAI_API_KEY ontbreekt.');
  const promptDir=path.join(root,'prompts','regions');
  const prompt=((await readFile(path.join(promptDir,'common.md'),'utf8'))+'\n\n'+await readFile(path.join(promptDir,r.prompt),'utf8'))
    .replaceAll('{{region}}',r.title).replaceAll('{{publication_date}}',period.formatted).replaceAll('{{period}}',period.range);
  const response=await fetchImpl('https://api.openai.com/v1/responses',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+apiKey},body:JSON.stringify({
    model:'gpt-6.1-sol',reasoning:{effort:'medium'},tools:[{type:'web_search',search_context_size:'high'}],tool_choice:'required',include:['web_search_call.action.sources'],
    text:{format:{type:'json_schema',name:'regional_edition',strict:true,schema:schema(r)}},input:prompt
  })});
  if(!response.ok)throw new Error('OpenAI API-fout: '+response.status+' '+await response.text());
  const result=await response.json();
  if(result.status && result.status!=='completed')throw new Error('OpenAI-uitvoer niet voltooid: '+result.status);
  const output=(result.output??[]).flatMap(i=>i.content??[]).filter(c=>c.type==='output_text').map(c=>c.text).join('').trim();
  let edition;
  try {edition=JSON.parse(output);}catch{throw new Error('Geen geldig JSON. Niets gepubliceerd.');}
  validateEdition(edition,r);
  await mkdir(editions,{recursive:true});
  const files=(await readdir(editions)).filter(f=>/^\d{4}-\d{2}-\d{2}\.html$/.test(f)).map(f=>f.slice(0,-5));
  const all=[...new Set([...files,period.id])].sort().reverse();
  // Render all files before writing, so invalid content cannot partially replace a published edition.
  const dated=renderRegion({id,edition,period,dated:true});
  const latest=all[0]===period.id?renderRegion({id,edition,period}):null;
  const archive=renderRegionArchive(id,all.map(archiveEntry));
  await writeFile(file,dated);
  if(latest)await writeFile(path.join(dir,'index.html'),latest);
  await writeFile(path.join(dir,'archief.html'),archive);
  console.log(id+' '+period.id+' aangemaakt.');
  return {id:period.id,generated:true};
}
if(process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  await generateRegional({id:process.env.REGION,date:process.env.EDITION_DATE||undefined,regenerate:process.env.REGENERATE==='true'});
}
