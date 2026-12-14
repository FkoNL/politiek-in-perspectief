export const regions = Object.freeze({
  'azie-india': {
    title: 'Azië & India', day: 'woensdag', accent: 'azie-india',
    description: 'India, China, Japan en andere Aziatische landen. Bestuur, economie en internationale verhoudingen.',
    intro: 'De belangrijkste politieke ontwikkelingen in India, Oost- en Zuidoost-Azië. Wat er verandert, wie het raakt en wat nog openligt.',
    sections: ['India', 'Oost-Azië', 'Zuidoost-Azië', 'Overig Azië & regionale samenwerking'],
    prompt: 'asia-india.md'
  },
  'verenigde-staten': {
    title: 'Verenigde Staten', day: 'dinsdag', accent: 'verenigde-staten',
    description: 'Washington, de deelstaten en de Amerikaanse rol in de wereld.',
    intro: 'Een rustig overzicht van de Amerikaanse politiek, met oog voor het Congres, de regering, rechtspraak en de deelstaten.',
    sections: ['Federale politiek', 'Deelstaten & samenleving', 'Buitenlands beleid'],
    prompt: 'united-states.md'
  },
  'zuid-amerika': {
    title: 'Zuid-Amerika', day: 'donderdag', accent: 'zuid-amerika',
    description: 'Politieke ontwikkelingen, democratie, economie en regionale samenwerking.',
    intro: 'De politieke week in Zuid-Amerika, vanuit de landen zelf. Van bestuur en economie tot de rechtsstaat en regionale samenwerking.',
    sections: ['Landen & bestuur', 'Economie & samenleving', 'Regionale samenwerking'],
    prompt: 'south-america.md'
  },
  'afrika': {
    title: 'Afrika', day: 'vrijdag', accent: 'afrika',
    description: 'Politiek, democratie, economie en regionale samenwerking op het Afrikaanse continent.',
    intro: 'De politieke week in Afrika, vanuit de landen zelf. Van bestuur en maatschappelijke ontwikkelingen tot economie en regionale samenwerking.',
    sections: ['Noord-Afrika', 'West-Afrika', 'Centraal-Afrika', 'Oost-Afrika', 'Zuidelijk Afrika', 'Continentale & regionale samenwerking'],
    prompt: 'africa.md'
  }
});
export const regionIds = Object.keys(regions);
export function getRegion(id) {
  if (!Object.hasOwn(regions, id)) throw new Error('Onbekend katern: ' + id);
  return regions[id];
}
export function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'})[c]);
}
export function regionSlug(value) {
  return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
}
export function publicationDate(value = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Amsterdam'}).format(new Date())) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Gebruik YYYY-MM-DD voor de publicatiedatum.');
  const today = new Date(value + 'T00:00:00Z');
  if (Number.isNaN(today.getTime()) || today.toISOString().slice(0,10) !== value) throw new Error('Ongeldige publicatiedatum.');
  const end = new Date(today);
  end.setUTCDate(end.getUTCDate() - (end.getUTCDay()+6)%7 - 1);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate()-6);
  const format = d => new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(d);
  return {date:value, formatted:format(today), id:end.toISOString().slice(0,10), range:format(start)+'–'+format(end)};
}

