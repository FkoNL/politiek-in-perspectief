import { regions, regionIds, getRegion, escapeHtml as esc, regionSlug } from './regions.mjs';
import { renderStory } from './render-story.mjs';

// Web-search output can include Markdown citations despite the JSON prompt.
// Escape all content first, then render only HTTPS citations as safe links.
function renderInlineCitations(value) {
  return esc(value).replace(/\[([^\]\r\n<>]+)\]\((https:\/\/[^\s<>)]+)\)/g,
    (_, title, url) => '<a href="'+url+'" rel="noopener noreferrer">'+title+'</a>');
}

const rootLink = (id, prefix) => id === 'home' ? prefix+'index.html' : prefix+'katernen/'+id+'/index.html';
const archiveLink = (id, prefix) => ['home','nederland-europa'].includes(id) ? prefix+'archief.html' : prefix+'katernen/'+id+'/archief.html';
const allIds = ['nederland-europa', ...regionIds];
const name = id => id === 'home' ? 'Voorpagina' : id === 'nederland-europa' ? 'Nederland & Europa' : getRegion(id).title;

export function siteHeader({id='nederland-europa', prefix='', archive=false}={}) {
  return '<header class="site-header regional-header"><div class="shell header-inner"><a class="wordmark" href="'+prefix+'index.html">Politiek <span>in Perspectief</span></a><nav class="masthead-nav" aria-label="Algemeen"><a '+(archive?'aria-current="page" ':'')+'href="'+archiveLink(id,prefix)+'">Archief</a><a href="'+prefix+'index.html#over">Over</a></nav></div><div class="region-bar"><nav class="shell region-nav" aria-label="Katernen">'+['home',...allIds].map(x=>'<a '+(x===id?'aria-current="page" ':'')+'href="'+rootLink(x,prefix)+'">'+esc(name(x))+'</a>').join('')+'</nav></div></header>';
}
export function archiveTabs(id='nederland-europa',prefix='') {
  return '<nav class="archive-tabs" aria-label="Kies katern">'+allIds.map(x=>'<a '+(x===id?'aria-current="page" ':'')+'href="'+archiveLink(x,prefix)+'">'+esc(name(x))+'</a>').join('')+'</nav>';
}
export function internationalCards(prefix='') {
  return '<section class="world shell" aria-labelledby="world-heading"><div class="world-heading"><h2 id="world-heading">Ook in perspectief</h2><p>Vier internationale katernen, één rustige blik op de wereld.</p></div><div class="world-grid">'+regionIds.map(id=>{const r=regions[id];return '<article class="world-card '+id+'"><div class="card-accent"></div><h3>'+esc(r.title)+'</h3><p>'+esc(r.description)+'</p><a class="region-link" href="'+rootLink(id,prefix)+'">Naar het katern <span aria-hidden="true">→</span></a></article>'}).join('')+'</div></section>';
}
export function decorateNlEdition(html,{home=false,prefix=''}={}) {
  html = html.replace(/<header class="site-header">[\s\S]*?<\/header>/,siteHeader({prefix}));
  if(home) {
    html=html.replace('<section class="hero">','<section class="hero compact-hero">').replace('WEEKBLAD ·','NEDERLAND &amp; EUROPA ·');
    html=html.replace('</section>', '</section>'+internationalCards(prefix));
  }
  return html;
}
export function decorateNlArchive(html) {
  return html.replace(/<header class="site-header">[\s\S]*?<\/header>/,siteHeader({archive:true}))
    .replace('<section class="archive-list"',archiveTabs()+'<section class="archive-list"');
}
export const footer=()=>'<footer class="site-footer"><div class="shell footer-inner"><p>Politiek in Perspectief</p><nav aria-label="Luisteren en volgen"><a href="https://podcasts.apple.com/nl/podcast/politiek-in-perspectief/id6827139253">Apple Podcasts</a> · <a href="https://www.instagram.com/politiekinperspectief/">Instagram</a></nav><p>Deze site is met AI gegenereerd op basis van menselijke instructies.</p></div></footer>';
function doc({title,description,prefix,id,archive=false,content}) {
  return '<!doctype html>\n<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="'+esc(description)+'"><title>'+esc(title)+' — Politiek in Perspectief</title><link rel="stylesheet" href="'+prefix+'assets/styles.css"></head><body><a class="skip-link" href="#inhoud">Direct naar de inhoud</a>'+siteHeader({id,prefix,archive})+'<main id="inhoud">'+content+'</main>'+footer()+'</body></html>\n';
}
export function renderRegion({id,edition=null,period=null,dated=false}) {
  const r=getRegion(id), prefix=dated?'../../../':'../../';
  const text=edition?[edition.summary,...edition.stories.flatMap(s=>[s.headline,s.body,s.why,s.next,s.watch]),...edition.outlook].join(' '):'';
  const minutes=edition?Math.max(1,Math.ceil(text.trim().split(/\s+/).length/200)):0;
  const meta=edition?'Terugblik op '+esc(period.range)+' · '+minutes+' minuten leestijd':'Nieuwe edities verschijnen op '+r.day+'.';
  const hero='<section class="hero compact-hero region-hero '+id+'"><div class="shell hero-inner"><p class="eyebrow">WEEKBLAD · '+esc(r.title.toUpperCase())+(edition?' · '+esc(period.formatted.toUpperCase()):'')+'</p><p class="edition-meta">'+meta+'</p><h1>'+esc(r.title)+', in perspectief.</h1><p class="intro">'+esc(r.intro)+'</p>'+(edition?'<a class="button" href="#samenvatting">Lees het overzicht</a>':'')+'<a class="secondary" href="'+archiveLink(id,prefix)+'">Archief van dit katern →</a></div></section>';
  if(!edition)return doc({title:r.title,description:r.intro,prefix,id,content:hero+'<section class="shell region-empty"><h2>De eerste editie volgt.</h2><p>Dit katern verschijnt wekelijks. Zodra de eerste editie klaar is, lees je die hier.</p></section>'});
  const groups=r.sections.map(section=>[section,edition.stories.filter(s=>s.section===section)]).filter(([,stories])=>stories.length);
  const storyId=(section,i)=>regionSlug(section)+'-'+(i+1);
  const navigation='<nav class="edition-nav shell" aria-label="Onderwerpen in deze editie"><p>Onderwerpen in deze editie</p>'+groups.map(([s])=>'<a href="#'+regionSlug(s)+'">'+esc(s)+'</a>').join('')+'<a href="#vooruitblik">Vooruitblik</a></nav>';
  const contents='<details class="edition-contents shell"><summary>Alle onderwerpen in deze editie</summary><ol>'+groups.flatMap(([s,stories])=>stories.map((story,i)=>'<li><a href="#'+storyId(s,i)+'">'+esc(story.headline)+'</a></li>')).join('')+'</ol></details>';
  const stories=groups.map(([s,items])=>'<section class="news-section" id="'+regionSlug(s)+'"><div class="section-inner"><p class="eyebrow">'+esc(s)+'</p><h2>'+esc(s)+'</h2>'+items.map((story,i)=>renderStory(story,i).replace(/<article class="news-item" id="[^"]+"/,'<article class="news-item" id="'+storyId(s,i)+'"')).join('\n')+'</div></section>').join('\n');
  const sources=new Map(edition.stories.flatMap(s=>s.sources).map(s=>[s.url,s.title]));
  const sourceHtml='<details class="sources shell"><summary>Bronnen bij deze editie</summary><ul>'+[...sources].map(([url,title])=>'<li><a href="'+esc(url)+'" rel="noopener noreferrer">'+esc(title)+'</a></li>').join('')+'</ul></details>';
  const content=hero+'<section class="brief shell" id="samenvatting"><div class="brief-label"><p class="eyebrow">IN ÉÉN MINUUT</p><h2>De samenvatting</h2></div><div class="brief-copy"><p>'+renderInlineCitations(edition.summary)+'</p></div></section>'+navigation+contents+stories+'<section class="outlook shell" id="vooruitblik"><p class="eyebrow">VOORUITBLIK</p><h2>Waar we op letten</h2><ol>'+edition.outlook.map(x=>'<li>'+renderInlineCitations(x)+'</li>').join('')+'</ol></section>'+sourceHtml;
  return doc({title:r.title+' · '+period.range,description:r.intro,prefix,id,content});
}
export function renderRegionArchive(id,entries=[]) {
  const r=getRegion(id),prefix='../../';
  const items=entries.length?entries.map(e=>'<article class="archive-item"><div><p class="eyebrow">'+esc(e.range)+'</p><h2>'+esc(r.title)+', in perspectief</h2><p>Een wekelijkse editie met politieke context, open vragen en bronnen.</p></div><a class="text-link" href="edities/'+esc(e.id)+'.html">Lees editie <span aria-hidden="true">→</span></a></article>').join(''):'<article class="empty-archive"><h2>De eerste editie volgt.</h2><p>Nieuwe weekedities verschijnen hier zodra het katern van start gaat.</p></article>';
  return doc({title:'Archief · '+r.title,description:'Het archief van '+r.title+'.',prefix,id,archive:true,content:'<div class="shell archive"><div class="archive-intro"><p class="eyebrow">ALLE EDITIES</p><h1>Archief</h1><p class="intro">Een groeiende verzameling van rustige, wekelijkse politieke context.</p></div>'+archiveTabs(id,prefix)+'<section class="archive-list" aria-label="Edities">'+items+'</section><p class="archive-note">Nieuwe edities verschijnen op '+r.day+'.</p></div>'});
}


