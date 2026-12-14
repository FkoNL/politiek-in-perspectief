import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { regionIds, getRegion, escapeHtml as esc } from './regions.mjs';
import { siteHeader, footer } from './region-layout.mjs';

const nlId = 'nederland-europa';
const ids = [nlId, ...regionIds];
const title = id => id === nlId ? 'Nederland & Europa' : getRegion(id).title;
const editionPath = id => 'katernen/' + id + '/index.html';
const archivePath = id => id === nlId ? 'archief.html' : 'katernen/' + id + '/archief.html';

// Use published, escaped HTML rather than generating news a second time.
export function extractSummary(html) {
  const brief = html.match(/<section\b[^>]*\bid="samenvatting"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  const summary = brief?.match(/<div class="brief-copy">([\s\S]*?)<\/div>/)?.[1]?.trim();
  if (!summary) return null;
  const hero = html.match(/<section class="hero[^"]*">([\s\S]*?)<\/section>/)?.[1];
  const publication = hero?.match(/<p class="eyebrow">([^<]+)<\/p>/)?.[1]?.split(' · ').at(-1);
  const period = hero?.match(/<p class="edition-meta">Terugblik op ([^<]+?)(?: · [^<]+)?<\/p>/)?.[1];
  if (!publication || !period) throw new Error('Verslagperiode of publicatiedatum ontbreekt bij een gepubliceerde samenvatting.');
  // Generated summaries contain escaped text, paragraphs and sanitized HTTPS citations only.
  const remaining = summary.replace(/<\/?p>/g,'').replace(/<a href="https:\/\/[^"<>\s]+" rel="noopener noreferrer">/g,'').replace(/<\/a>/g,'');
  if (/[<>]/.test(remaining)) throw new Error('Onverwachte HTML in de samenvatting.');
  // Keep the original text and source references; give original paragraph breaks visual meaning.
  const copy = summary.replace(/\n[ \t]*\n/g,'</p><p>');
  return {publication, period, copy};
}

export async function writeNlCurrent(root = process.cwd()) {
  const directory = path.join(root,'edities');
  const latest = (await readdir(directory)).filter(f=>/^\d{4}-\d{2}-\d{2}\.html$/.test(f)).sort().at(-1);
  if (!latest) throw new Error('Geen gedateerde Nederlandse weekeditie gevonden.');
  const original = await readFile(path.join(directory,latest),'utf8');
  const current = original
    .replace(/(href|src)="\.\.\//g,'$1="../../')
    .replace(/<header class="site-header[^"]*">[\s\S]*?<\/header>/,siteHeader({id:nlId,prefix:'../../'}))
    .replace('<section class="hero">','<section class="hero compact-hero">')
    .replace('WEEKBLAD ·','NEDERLAND &amp; EUROPA ·');
  if(!extractSummary(current)) throw new Error('De nieuwste Nederlandse editie heeft geen samenvatting.');
  const target = path.join(root,editionPath(nlId));
  await mkdir(path.dirname(target),{recursive:true});
  await writeFile(target,current);
  return current;
}

export function renderHomepage(editions) {
  const cards = ids.map(id=>{
    const item = editions[id];
    const heading = id===nlId?'samenvatting':id;
    const body = item
      ? '<div class="portal-copy">'+item.copy+'</div>'
      : '<p class="portal-empty">De eerste editie volgt.</p>';
    const meta = item
      ? '<p class="portal-date">Gepubliceerd '+item.publication.toLocaleLowerCase('nl-NL')+'</p><p class="portal-period">Terugblik op '+item.period+'</p>'
      : '';
    return '<article class="portal-card '+id+'" id="'+heading+'" aria-labelledby="'+heading+'-title"><div class="portal-card-header"><h2 id="'+heading+'-title"><a href="'+editionPath(id)+'">'+esc(title(id))+'</a></h2>'+meta+'</div>'+body+'<div class="portal-card-links"><a class="portal-read" href="'+editionPath(id)+'">'+(item?'Lees de volledige editie':'Naar het katern')+' <span aria-hidden="true">→</span></a><a class="portal-archive" href="'+archivePath(id)+'">Archief</a></div></article>';
  }).join('');
  return '<!doctype html>\n<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="De nieuwste politieke weekoverzichten uit Nederland, Europa, Azië, de Verenigde Staten, Zuid-Amerika en Afrika."><title>Politiek in Perspectief — De wereld, in het juiste perspectief</title><link rel="stylesheet" href="assets/styles.css"></head><body><a class="skip-link" href="#inhoud">Direct naar de inhoud</a>'+siteHeader({id:'home'})+'<main id="inhoud"><section class="portal-hero"><div class="shell"><h1>De wereld, in het juiste perspectief.</h1><p class="intro">De belangrijkste politieke ontwikkelingen, per regio. Wat is besloten, wat ligt nog open en waarom doet het ertoe?</p></div></section><section class="shell portal-editions" aria-labelledby="edities-heading"><h2 id="edities-heading" class="portal-section-title">De nieuwste samenvattingen</h2><div class="portal-grid">'+cards+'</div></section><section class="about shell portal-about" id="over"><div><p class="eyebrow">OVER DIT PROJECT</p><h2>Minder haast. Meer begrip.</h2></div><div class="about-copy"><p>Politiek in Perspectief is een onafhankelijke, toegankelijke leesgids voor wie de politiek in Nederland en de wereld wil volgen zonder meegetrokken te worden in de waan van de dag.</p><p>We scheiden feiten, duiding en open vragen. Zo blijft er ruimte om zelf een oordeel te vormen.</p></div></section></main>'+footer()+'</body></html>\n';
}

export async function buildHomepage(root = process.cwd()) {
  const editions = {};
  editions[nlId] = extractSummary(await writeNlCurrent(root));
  for (const id of regionIds) {
    // The regional index is already the newest published edition, including after an older backfill.
    const html = await readFile(path.join(root,editionPath(id)),'utf8');
    editions[id] = extractSummary(html);
    if (!editions[id] && !html.includes('De eerste editie volgt.')) throw new Error('Samenvatting ontbreekt voor '+id);
  }
  await writeFile(path.join(root,'index.html'),renderHomepage(editions));
  return editions;
}

if(process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const editions = await buildHomepage();
  console.log('Voorpagina gebouwd: '+ids.map(id=>title(id)+': '+(editions[id]?.period || 'nog geen editie')).join(' | '));
}
