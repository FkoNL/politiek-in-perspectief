# Politiek in Perspectief

Een rustige, openbare Nederlandstalige site met wekelijkse politieke context.

## Lokaal bekijken

Open `index.html` in een browser, of start vanuit deze map een eenvoudige lokale webserver.

## Publiceren via GitHub Pages

1. Maak een nieuwe GitHub-repository en push deze bestanden naar de branch `main`.
2. Ga op GitHub naar **Settings → Pages** en kies bij *Build and deployment* voor **GitHub Actions**.
3. De workflow in `.github/workflows/deploy-pages.yml` publiceert iedere push naar `main`.

De openbare site bevat geen API-sleutels. De workflow heeft uitsluitend de standaardrechten die nodig zijn voor GitHub Pages.

## Automatische weekeditie

De workflow `.github/workflows/wekelijkse-concepteditie.yml` maakt en publiceert iedere maandag om **06:00 Nederlandse tijd** een nieuwe editie over de afgelopen maandag tot en met zondag. Om 06:20 volgt een reservepoging. Als de editie al bestaat, wordt de generatie overgeslagen; er worden dan geen nieuwe OpenAI-aanroepen gedaan.

De instructies staan in `prompts/weekly-edition.md`. De editie bevat een samenvatting, een navigeerbare inhoudsopgave, bronvermeldingen en per onderwerp vier onderdelen: wat er gebeurde, waarom het telt, wat volgt en wat te volgen. De streefduur is 10–15 minuten; korter mag wanneer de bronnen minder inhoud bieden. Optionele bronstartpunten per publicatiedatum staan in `research/YYYY-MM-DD.md` en worden opnieuw gecontroleerd tijdens de generatie.

Na geslaagde generatie worden de editie, het archief en de oorspronkelijke AI-illustratie op `main` opgeslagen. De workflow roept vervolgens de Pages-publicatie rechtstreeks aan voor die exacte commit. Er is geen pull request of handmatige goedkeuring meer nodig. Als de generatie mislukt, blijft de bestaande editie staan. Een nieuwe uitvoering kan een al opgeslagen editie alsnog publiceren zonder haar opnieuw te genereren.

Voeg onder **Settings → Secrets and variables → Actions** één repository secret toe:

- `OPENAI_API_KEY` — de API-sleutel van het OpenAI-platform.

De sleutel wordt alleen tijdens de generatie gebruikt en staat niet in de repository of de publieke site. Voor GitHub-publicatie wordt de tijdelijke standaardtoken van Actions gebruikt; een extra API-sleutel is niet nodig.

### Handmatig uitvoeren of herzien

Open **Actions → Maak en publiceer wekelijkse editie → Run workflow**. Laat de publicatiedatum leeg voor vandaag, of vul een datum in om een editie in te halen. De verslagperiode is altijd de laatst voltooide maandag-zondagweek.

Vink **Maak en publiceer een herziene versie van een bestaande editie** aan om een bestaande editie opnieuw te maken en direct te vervangen.

## Wekelijkse podcastaflevering

Na de maandageditie en de Pages-publicatie maakt dezelfde workflow automatisch een volledige podcastaflevering. De aflevering gebruikt de gekozen stem **Marin**, in een rustig, journalistiek Nederlands tempo zonder versnelling achteraf. Het luisterscript wordt uitsluitend opgebouwd uit de zojuist gepubliceerde editie; de MP3, het transcript en de metadata komen in een concept-pull-request te staan en zijn daar direct te downloaden.

Een al bestaande aflevering met dezelfde broneditie wordt herkend. De reservepoging om 06:20 maakt dan geen tweede script of opname. Een handmatige uitvoering staat onder **Actions → Maak podcastaflevering**; kies alleen *opnieuw maken* als een nieuwe versie echt gewenst is.

Een speler op de website, een podcastfeed en distributie naar Apple Podcasts zijn afzonderlijke vervolgstappen.

## Podcastfeed en Apple Podcasts

De openbare feed staat op `https://politiekinperspectief.nl/podcast.xml`. Elke gepubliceerde aflevering wordt daarin met een vaste MP3-link, speelduur en cover opgenomen. Voeg deze URL eenmalig toe in Apple Podcasts Connect om de show bij Apple Podcasts in te dienen. Apple kan daarbij om een publieke contact-e-mail voor de podcast vragen; die wordt niet in deze repository opgeslagen.


## Internationale katernen
De hoofdeditie Nederland & Europa behoudt de bestaande maandagworkflow, podcast en Instagram. De vier internationale katernen worden alleen op de website gepubliceerd:

- Verenigde Staten (`katernen/verenigde-staten/`)
- Azië & India (`katernen/azie-india/`)
- Zuid-Amerika (`katernen/zuid-amerika/`)
- Afrika (`katernen/afrika/`)

Alle vier verschijnen op maandag, net als Nederland & Europa.

De gezamenlijke regionale workflow start op maandag rond 01:15 Nederlandse tijd met twee UTC-crons voor zomer- en wintertijd; GitHub Actions kan vertraagd starten. De vier katernen worden achter elkaar gegenereerd en de site daarna eenmaal gepubliceerd. De afzonderlijke workflows zijn alleen voor handmatige runs of bestaande hersteltriggers. Een bestaande editie wordt vóór een nieuwe API-aanroep herkend. Alle katernen behandelen dezelfde laatst voltooide maandag-zondagweek. Elke regio heeft een eigen index, archief en gedateerde editie. Achteraf inhalen wijzigt de nieuwste editie niet wanneer er al een recentere editie is.

De gezamenlijke redactionele uitgangspunten en de afzonderlijke regioprompts staan in `prompts/regions/`. De generator gebruikt de bestaande OpenAI-sleutel, verplicht webonderzoek en hergebruikt de artikelvormgeving. De nieuwe katernen starten zonder eigen illustratie of podcast/Instagram-publicatie.

Voor een handmatige run selecteer je het gewenste katern onder Actions en kies je Run workflow op main. Een lege datum betekent vandaag in Europe/Amsterdam; een bestaande editie wordt alleen opnieuw gegenereerd als je de herzieningsoptie selecteert. Tests zonder API-aanroepen: `node --test tests/regions.test.mjs`.

### Alle regionale katernen wekelijks publiceren of inhalen
De workflow **Maak en publiceer alle regionale katernen** draait automatisch op maandag en is ook handmatig te starten voor een bepaalde verslagweek. Bestaande edities worden niet opnieuw gemaakt. Deze workflow publiceert de complete site eenmaal nadat de generatiejobs zijn afgerond; de afzonderlijke regionale workflows blijven beschikbaar voor handmatige runs.



### Voorpagina: alle vijf actuele samenvattingen

De voorpagina is een overzicht van de volledig gepubliceerde samenvattingen, met de eigen publicatiedatum en verslagperiode per katern. Nederland & Europa loopt onder `katernen/nederland-europa/index.html`; het bestaande Nederlandse archief blijft onder `archief.html`, inclusief alle oorspronkelijke gedateerde edities in `edities/`. De internationale indexen en archieven behouden hun bestaande adressen.

Bij iedere Pages-deployment draait `node scripts/build-homepage.mjs`. Het script gebruikt de bestaande HTML (geen OpenAI-aanroep), kiest de nieuwste gedateerde Nederlandse editie, en neemt de actuele regionale indexen over. Zo wordt de voorpagina ververst ook bij afzonderlijke of vertraagde publicaties. De in Git opgeslagen voorpagina is een momentopname; de live voorpagina wordt altijd tijdens de deployment opgebouwd. De podcast en Instagram blijven op de bestaande Nederlandse gedateerde editie gebaseerd. Lokaal opnieuw opbouwen: `node scripts/build-homepage.mjs`.
