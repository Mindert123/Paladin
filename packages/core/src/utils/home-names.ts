/** What the home screen can be in, by the code TMDB has for it. */
export const HOME_LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'nl', label: 'Nederlands' },
  { value: 'de', label: 'Deutsch' },
  { value: 'fr', label: 'Français' },
  { value: 'es-ES', label: 'Español (España)' },
  { value: 'es-MX', label: 'Español (Latinoamérica)' },
  { value: 'it', label: 'Italiano' },
  { value: 'pt-BR', label: 'Português (Brasil)' },
  { value: 'pt-PT', label: 'Português (Portugal)' },
  { value: 'pl', label: 'Polski' },
  { value: 'sv', label: 'Svenska' },
  { value: 'da', label: 'Dansk' },
  { value: 'no', label: 'Norsk' },
];

/** The countries with a row of their own. */
// prettier-ignore
export const HOME_COUNTRIES = [
  'AU', 'BE', 'BR', 'CN', 'DE', 'DK', 'ES', 'FI', 'FR', 'GB', 'HK', 'IE', 'IN', 'IT', 'JP', 'KR', 'MX', 'NL', 'NO',
  'PL', 'SE', 'TR',
];
export const countryName = (code: string, language = 'en') =>
  new Intl.DisplayNames([language], { type: 'region' }).of(code) ?? code;
const countries = new Map(
  HOME_COUNTRIES.map((code) => [countryName(code), code])
);

/** The languages there are names in, in the order of the translations below. */
export const HOME_NAME_LANGUAGES = [
  'nl',
  'de',
  'fr',
  'es',
  'it',
  'pt',
  'pl',
  'sv',
  'da',
  'no',
];

/**
 * The names Paladin gives to what is on a home screen. One that is the same
 * everywhere is left out. `{}` is another name, `{y}` a decade as short as it
 * is said and `{year}` the whole year.
 */
// prettier-ignore
const NAMES: Record<string, string> = {
  // Rows
  'Popular': 'Populair|Beliebt|Populaires|Populares|Popolari|Populares|Popularne|Populärt|Populært|Populært',
  'New': 'Nieuw|Neu|Nouveautés|Novedades|Novità|Novidades|Nowości|Nytt|Nyt|Nytt',
  'Highly rated': 'Hoog gewaardeerd|Top bewertet|Très bien notés|Muy bien valoradas|Molto apprezzati|Bem avaliados|Wysoko oceniane|Höga betyg|Højt vurderet|Høyt vurdert',
  'Top 10 today': 'Top 10 van vandaag|Top 10 heute|Top 10 du jour|Top 10 de hoy|Top 10 di oggi|Top 10 de hoje|Top 10 na dziś|Topp 10 i dag|Top 10 i dag|Topp 10 i dag',
  'Top 10 on {}': 'Top 10 op {}|Top 10 auf {}|Top 10 sur {}|Top 10 en {}|Top 10 su {}|Top 10: {}|Top 10 na {}|Topp 10 på {}|Top 10 på {}|Topp 10 på {}',
  'Popular on {}': 'Populair op {}|Beliebt auf {}|Populaires sur {}|Popular en {}|Popolari su {}|Em alta: {}|Popularne na {}|Populärt på {}|Populært på {}|Populært på {}',
  'For kids on Netflix': 'Voor kinderen op Netflix|Für Kinder auf Netflix|Pour les enfants sur Netflix|Para niños en Netflix|Per bambini su Netflix|Netflix para crianças|Dla dzieci na Netflix|För barn på Netflix|For børn på Netflix|For barn på Netflix',
  'Favourites from the {year}s': 'Favorieten uit de jaren {y}|Lieblingsfilme der {year}er|Les favoris des années {y}|Favoritas de los años {y}|I preferiti degli anni {y}|Favoritos dos anos {y}|Ulubione z lat {y}.|Favoriter från {year}-talet|Favoritter fra {year}’erne|Favoritter fra {year}-tallet',
  'Trending anime': 'Anime in opkomst|Anime im Trend|Anime en vogue|Anime en tendencia|Anime di tendenza|Animes em alta|Anime na czasie|Anime på uppgång|Anime på vej frem|Anime på vei opp',
  'Anime of this season': 'Anime van dit seizoen|Anime dieser Saison|Anime de la saison|Anime de la temporada|Anime della stagione|Animes da temporada|Anime tego sezonu|Säsongens anime|Sæsonens anime|Sesongens anime',
  'Most watched anime': 'Meest bekeken anime|Meistgesehene Anime|Anime les plus vus|Anime más vistos|Anime più visti|Animes mais vistos|Najczęściej oglądane anime|Mest sedda anime|Mest sete anime|Mest sette anime',
  'Highest rated anime': 'Best beoordeelde anime|Bestbewertete Anime|Anime les mieux notés|Anime mejor valorados|Anime più votati|Animes mais bem avaliados|Najwyżej oceniane anime|Högst betygsatta anime|Bedst bedømte anime|Best vurderte anime',
  'Anime airing now': 'Anime met nieuwe afleveringen|Aktuell laufende Anime|Anime en cours de diffusion|Anime en emisión|Anime in onda ora|Animes em exibição|Aktualnie emitowane anime|Anime som sänds nu|Anime der sendes nu|Anime som sendes nå',
  'Anime films': 'Animefilms|Anime-Filme|Films anime|Películas de anime|Film anime|Filmes de anime|Filmy anime|Animefilmer|Animefilm|Animefilmer',

  // Genres
  'Action': 'Actie|Action|Action|Acción|Azione|Ação|Akcja|Action|Action|Action',
  'Adventure': 'Avontuur|Abenteuer|Aventure|Aventura|Avventura|Aventura|Przygoda|Äventyr|Eventyr|Eventyr',
  'Comedy': 'Komedie|Komödie|Comédie|Comedia|Commedia|Comédia|Komedia|Komedi|Komedie|Komedie',
  'Drama': 'Drama|Drama|Drame|Drama|Dramma|Drama|Dramat|Drama|Drama|Drama',
  'Crime': 'Misdaad|Krimi|Policier|Crimen|Crime|Crime|Kryminał|Kriminal|Krimi|Krim',
  'Thriller': 'Thriller|Thriller|Thriller|Suspense|Thriller|Suspense|Thriller|Thriller|Thriller|Thriller',
  'Sci-fi': 'Sciencefiction|Science-Fiction|Science-fiction|Ciencia ficción|Fantascienza|Ficção científica|Science fiction|Science fiction|Science fiction|Science fiction',
  'Fantasy': 'Fantasy|Fantasy|Fantastique|Fantasía|Fantasy|Fantasia|Fantasy|Fantasy|Fantasy|Fantasy',
  'Mystery': 'Mysterie|Mystery|Mystère|Misterio|Mistero|Mistério|Tajemnica|Mysterium|Mysterium|Mysterium',
  'Horror': 'Horror|Horror|Horreur|Terror|Horror|Terror|Horror|Skräck|Gyser|Skrekk',
  'Romance': 'Romantiek|Romantik|Romance|Romance|Romantico|Romance|Romans|Romantik|Romantik|Romantikk',
  'Family': 'Familie|Familie|Famille|Familia|Famiglia|Família|Familijne|Familj|Familie|Familie',
  'Animation': 'Animatie|Animation|Animation|Animación|Animazione|Animação|Animacja|Animerat|Animation|Animasjon',
  'War': 'Oorlog|Krieg|Guerre|Guerra|Guerra|Guerra|Wojna|Krig|Krig|Krig',
  'Documentary': 'Documentaires|Dokus|Documentaires|Documentales|Documentari|Documentários|Dokumenty|Dokumentärer|Dokumentarer|Dokumentarer',

  // Themes
  'Christmas': 'Kerst|Weihnachten|Noël|Navidad|Natale|Natal|Święta|Jul|Jul|Jul',
  'New for Christmas': 'Nieuw voor Kerst|Neu zu Weihnachten|Nouveautés de Noël|Novedades de Navidad|Novità di Natale|Novidades de Natal|Nowości na Święta|Nytt till jul|Nyt til jul|Nytt til jul',
  'Christmas with the kids': 'Kerst met de kinderen|Weihnachten mit Kindern|Noël en famille|Navidad en familia|Natale in famiglia|Natal em família|Święta z dziećmi|Jul med barnen|Jul med børnene|Jul med barna',
  'Halloween with the kids': 'Halloween met de kinderen|Halloween mit Kindern|Halloween en famille|Halloween en familia|Halloween in famiglia|Halloween em família|Halloween z dziećmi|Halloween med barnen|Halloween med børnene|Halloween med barna',
  'Rom-coms': 'Romantische komedies|Romantische Komödien|Comédies romantiques|Comedias románticas|Commedie romantiche|Comédias românticas|Komedie romantyczne|Romantiska komedier|Romantiske komedier|Romantiske komedier',
  'Feel-good': 'Feelgood|Zum Wohlfühlen|Pour se sentir bien|Para sentirse bien|Per stare bene|Para se sentir bem|Na poprawę humoru|Feelgood|Feelgood|Feelgood',
  'Oscar winners': 'Oscarwinnaars|Oscar-Gewinner|Oscars du meilleur film|Ganadoras del Óscar|Premi Oscar|Vencedores do Oscar|Zdobywcy Oscara|Oscarsvinnare|Oscarvindere|Oscar-vinnere',
  'Superheroes': 'Superhelden|Superhelden|Super-héros|Superhéroes|Supereroi|Super-heróis|Superbohaterowie|Superhjältar|Superhelte|Superhelter',
  'Heists': 'Grote kraken|Große Coups|Braquages|Atracos|Grandi colpi|Grandes assaltos|Wielkie skoki|Stora stötar|Store kup|Store kupp',
  'Time travel': 'Tijdreizen|Zeitreisen|Voyages dans le temps|Viajes en el tiempo|Viaggi nel tempo|Viagens no tempo|Podróże w czasie|Tidsresor|Tidsrejser|Tidsreiser',
  'Space': 'Ruimte|Weltraum|Espace|Espacio|Spazio|Espaço|Kosmos|Rymden|Rummet|Verdensrommet',
  'Zombies': 'Zombies|Zombies|Zombies|Zombis|Zombie|Zombies|Zombie|Zombier|Zombier|Zombier',
  'Vampires': 'Vampiers|Vampire|Vampires|Vampiros|Vampiri|Vampiros|Wampiry|Vampyrer|Vampyrer|Vampyrer',
  'Spies': 'Spionnen|Spione|Espions|Espías|Spie|Espiões|Szpiedzy|Spioner|Spioner|Spioner',
  'True stories': 'Waargebeurd|Wahre Geschichten|Histoires vraies|Historias reales|Storie vere|Histórias reais|Prawdziwe historie|Sanna historier|Sande historier|Sanne historier',
  'Plot twists': 'Onverwachte wendingen|Überraschende Wendungen|Retournements de situation|Giros inesperados|Colpi di scena|Reviravoltas|Zwroty akcji|Oväntade vändningar|Overraskende drejninger|Uventede vendinger',
  'Disasters': 'Rampen|Katastrophen|Catastrophes|Catástrofes|Catastrofi|Catástrofes|Katastrofy|Katastrofer|Katastrofer|Katastrofer',
  'Monsters': 'Monsters|Monster|Monstres|Monstruos|Mostri|Monstros|Potwory|Monster|Monstre|Monstre',
  'Sports': 'Sport|Sport|Sport|Deportes|Sport|Esporte|Sport|Sport|Sport|Sport',
  'Musicals': 'Musicals|Musicals|Comédies musicales|Musicales|Musical|Musicais|Musicale|Musikaler|Musicals|Musikaler',
  'Martial arts': 'Vechtsport|Kampfkunst|Arts martiaux|Artes marciales|Arti marziali|Artes marciais|Sztuki walki|Kampsport|Kampsport|Kampsport',
  'Survival': 'Overleven|Überleben|Survie|Supervivencia|Sopravvivenza|Sobrevivência|Przetrwanie|Överlevnad|Overlevelse|Overlevelse',
  'Dystopia': 'Dystopie|Dystopie|Dystopie|Distopía|Distopia|Distopia|Dystopia|Dystopi|Dystopi|Dystopi',
  'High school': 'Middelbare school|Highschool|Lycée|Instituto|Liceo|Ensino médio|Szkoła średnia|High school|High school|High school',
  'Courtroom': 'Rechtszaken|Im Gerichtssaal|Procès|Juicios|In tribunale|No tribunal|Na sali sądowej|I rättssalen|I retssalen|I rettssalen',
  'Whodunits': 'Wie heeft het gedaan?|Wer war’s?|Qui est le coupable ?|¿Quién fue?|Chi è stato?|Quem foi?|Kto zabił?|Vem gjorde det?|Hvem gjorde det?|Hvem gjorde det?',
  'Gangsters': 'Gangsters|Gangster|Gangsters|Gánsteres|Gangster|Gângsteres|Gangsterzy|Gangstrar|Gangstere|Gangstere',
  'Middle-earth': 'Midden-aarde|Mittelerde|Terre du Milieu|Tierra Media|Terra di Mezzo|Terra Média|Śródziemie|Midgård|Midgård|Midgard',
  'Disney classics': 'Disneyklassiekers|Disney-Klassiker|Classiques Disney|Clásicos de Disney|Classici Disney|Clássicos da Disney|Klasyka Disneya|Disneyklassiker|Disneyklassikere|Disney-klassikere',
  'Dutch': 'Nederlands|Niederländisch|Néerlandais|De los Países Bajos|Olandesi|Holandeses|Holenderskie|Nederländskt|Hollandsk|Nederlandsk',
  'Sitcoms': 'Sitcoms|Sitcoms|Sitcoms|Comedias de situación|Sitcom|Sitcoms|Sitcomy|Sitcoms|Sitcoms|Sitcoms',
  'Miniseries': 'Miniseries|Miniserien|Mini-séries|Miniseries|Miniserie|Minisséries|Miniseriale|Miniserier|Miniserier|Miniserier',
  'British crime': 'Britse misdaad|Britische Krimis|Policiers britanniques|Crimen británico|Crime britannici|Crime britânico|Brytyjskie kryminały|Brittiska deckare|Britisk krimi|Britisk krim',
  'Nordic crime': 'Scandinavische misdaad|Skandinavische Krimis|Policiers nordiques|Crimen nórdico|Crime nordici|Crime nórdico|Skandynawskie kryminały|Nordiska deckare|Nordisk krimi|Nordisk krim',

  // Collections
  'What are you in the mood for?': 'Waar heb je zin in?|Worauf hast du Lust?|Envie de quoi ?|¿Qué te apetece?|Di cosa hai voglia?|Está com vontade de quê?|Na co masz ochotę?|Vad är du sugen på?|Hvad har du lyst til?|Hva har du lyst på?',
  'Genres': 'Genres|Genres|Genres|Géneros|Generi|Gêneros|Gatunki|Genrer|Genrer|Sjangre',
  'By genre': 'Per genre|Nach Genre|Par genre|Por género|Per genere|Por gênero|Według gatunku|Efter genre|Efter genre|Etter sjanger',
  'By decade': 'Per decennium|Nach Jahrzehnt|Par décennie|Por década|Per decennio|Por década|Według dekady|Efter årtionde|Efter årti|Etter tiår',
  'Studios': 'Studio’s|Studios|Studios|Estudios|Studi|Estúdios|Studia|Studior|Studier|Studioer',
  'Pick a mood': 'Kies een sfeer|Wähle eine Stimmung|Choisissez une ambiance|Elige un ambiente|Scegli un’atmosfera|Escolha um clima|Wybierz nastrój|Välj en stämning|Vælg en stemning|Velg en stemning',
  'Always good': 'Altijd goed|Immer gut|Valeurs sûres|Siempre aciertan|Vai sul sicuro|Sempre bons|Zawsze dobre|Alltid bra|Altid godt|Alltid bra',
  'From Japan and Korea': 'Uit Japan en Korea|Aus Japan und Korea|Du Japon et de Corée|De Japón y Corea|Da Giappone e Corea|Do Japão e da Coreia|Z Japonii i Korei|Från Japan och Korea|Fra Japan og Korea|Fra Japan og Korea',
  'For the kids': 'Voor de kinderen|Für die Kinder|Pour les enfants|Para los niños|Per i bambini|Para as crianças|Dla dzieci|För barnen|Til børnene|For barna',
  'Cartoon studios': 'Tekenfilmstudio’s|Trickfilmstudios|Studios d’animation|Estudios de animación|Studi di animazione|Estúdios de animação|Studia animacji|Animationsstudior|Tegnefilmstudier|Tegnefilmstudioer',
  'The best per genre': 'Het beste per genre|Das Beste je Genre|Le meilleur de chaque genre|Lo mejor de cada género|Il meglio di ogni genere|O melhor de cada gênero|Najlepsze z każdego gatunku|Det bästa per genre|Det bedste per genre|Det beste per sjanger',

  // Folders
  'Popular now': 'Nu populair|Gerade beliebt|Populaires en ce moment|Popular ahora|Popolari ora|Populares agora|Popularne teraz|Populärt nu|Populært nu|Populært nå',
  'Just out': 'Net uit|Neu erschienen|Vient de sortir|Recién estrenado|Appena usciti|Acabou de sair|Właśnie wyszły|Nyss ute|Lige udkommet|Nylig ute',
  'Highest rated': 'Best beoordeeld|Bestbewertet|Les mieux notés|Lo mejor valorado|I più votati|Mais bem avaliados|Najwyżej oceniane|Högst betyg|Bedst bedømt|Best vurdert',
  'For little ones': 'Voor de kleintjes|Für die Kleinen|Pour les petits|Para los pequeños|Per i più piccoli|Para os pequenos|Dla najmłodszych|För de små|For de små|For de små',
  'Korean film': 'Koreaanse films|Koreanische Filme|Films coréens|Cine coreano|Film coreani|Cinema coreano|Kino koreańskie|Koreansk film|Koreansk film|Koreansk film',
  'Before 1970': 'Vóór 1970|Vor 1970|Avant 1970|Antes de 1970|Prima del 1970|Antes de 1970|Przed 1970|Före 1970|Før 1970|Før 1970',
  'The {y}s': 'De jaren {y}|Die {y}er|Les années {y}|Los años {y}|Gli anni {y}|Os anos {y}|Lata {y}.|{y}-talet|{y}’erne|{y}-tallet',

  // What the rows in a folder are about, besides the genres
  'animated': 'Animatie|Animation|Animation|Animación|Animazione|Animação|Animacja|Animerat|Animation|Animasjon',
  'kids': 'Kinderen|Kinder|Enfants|Infantil|Bambini|Infantil|Dla dzieci|Barn|Børn|Barn',
  'Korean': 'Koreaans|Koreanisch|Corée|Corea|Corea|Coreia|Korea|Korea|Korea|Korea',
  'classic': 'Klassiekers|Klassiker|Classiques|Clásicos|Classici|Clássicos|Klasyka|Klassiker|Klassikere|Klassikere',
  '{y}s': 'Jaren {y}|{y}er|Années {y}|Años {y}|Anni {y}|Anos {y}|Lata {y}.|{y}-talet|{y}’erne|{y}-tallet',

  // Rows in a folder
  'Popular movies': 'Populaire films|Beliebte Filme|Films populaires|Películas populares|Film popolari|Filmes populares|Popularne filmy|Populära filmer|Populære film|Populære filmer',
  'Popular series': 'Populaire series|Beliebte Serien|Séries populaires|Series populares|Serie popolari|Séries populares|Popularne seriale|Populära serier|Populære serier|Populære serier',
  'New movies': 'Nieuwe films|Neue Filme|Nouveaux films|Películas nuevas|Nuovi film|Filmes novos|Nowe filmy|Nya filmer|Nye film|Nye filmer',
  'New series': 'Nieuwe series|Neue Serien|Nouvelles séries|Series nuevas|Nuove serie|Séries novas|Nowe seriale|Nya serier|Nye serier|Nye serier',
  'Top rated movies': 'Best beoordeelde films|Bestbewertete Filme|Films les mieux notés|Películas mejor valoradas|Film più votati|Filmes mais bem avaliados|Najwyżej oceniane filmy|Högst betygsatta filmer|Bedst bedømte film|Best vurderte filmer',
  'Top rated series': 'Best beoordeelde series|Bestbewertete Serien|Séries les mieux notées|Series mejor valoradas|Serie più votate|Séries mais bem avaliadas|Najwyżej oceniane seriale|Högst betygsatta serier|Bedst bedømte serier|Best vurderte serier',
  'Family movies': 'Familiefilms|Familienfilme|Films pour la famille|Películas familiares|Film per famiglie|Filmes para a família|Filmy familijne|Familjefilmer|Familiefilm|Familiefilmer',
  'Kids series': 'Kinderseries|Kinderserien|Séries pour enfants|Series infantiles|Serie per bambini|Séries infantis|Seriale dla dzieci|Barnserier|Børneserier|Barneserier',
  'Originals': 'Eigen series|Eigenproduktionen|Séries originales|Series originales|Serie originali|Séries originais|Seriale oryginalne|Egna serier|Egne serier|Egne serier',
};

/** Languages that keep the capital of a word in the middle of a name. */
const CAPITALS = ['de'];

/** How a name is put together, and what its parts are called above. */
const PATTERNS: [
  RegExp,
  (...parts: string[]) => [name: string, of?: string],
][] = [
  [/^Highly rated (.+)$/, (genre) => ['Highly rated', genre]],
  [/^New ((?!.* (movies|series)$).+)$/, (genre) => ['New', genre]],
  [
    /^(Popular|New|Latest|Top rated) (.+) (movies|series)$/,
    (sort, word, type) => [`${sort === 'Latest' ? 'New' : sort} ${type}`, word],
  ],
  [/^(.+) Christmas movies$/, (service) => ['Christmas', service]],
  [/^(.+) family movies$/, (service) => ['Family movies', service]],
  [/^(.+) kids series$/, (service) => ['Kids series', service]],
  [/^(.+) originals$/, (service) => ['Originals', service]],
  [/^(.+) (movies|series)$/, (service, type) => [`Popular ${type}`, service]],
];

const byName = new Map(
  Object.entries(NAMES).map(([name, all]) => [
    name.toLowerCase(),
    all.split('|'),
  ])
);

/** A name of Paladin's own in a language. One it doesn't know stays as it is. */
export function homeName(english: string, language = 'en'): string {
  const base = language.slice(0, 2);
  const at = HOME_NAME_LANGUAGES.indexOf(base);
  if (at < 0) return english;
  const known = (name: string) => byName.get(name.toLowerCase())?.[at];

  const whole = known(english);
  if (whole) return whole;
  const country = countries.get(english);
  if (country) return countryName(country, base);

  const decade = /^(.*?)(\d{2,4})s$/.exec(english);
  if (decade) {
    const [, before, years] = decade;
    const year = Number(years);
    const text =
      known(`${before}{year}s`) ?? known(`${before}{y}s`) ?? undefined;
    if (text)
      return text
        .replace('{year}', years)
        .replace('{y}', year > 1900 && year < 2000 ? years.slice(2) : years);
  }

  const on = /^(Popular|Top 10) on (.+)$/.exec(english);
  if (on) return known(`${on[1]} on {}`)!.replace('{}', on[2]);

  for (const [pattern, parts] of PATTERNS) {
    const match = pattern.exec(english);
    if (!match) continue;
    const [name, of] = parts(...match.slice(1));
    const start = known(name);
    if (!start || !of) continue;
    const word = homeName(of, language);
    const shown =
      word === of || CAPITALS.includes(base)
        ? word
        : word.charAt(0).toLowerCase() + word.slice(1);
    return `${start}${base === 'fr' ? ' : ' : ': '}${shown}`;
  }
  return english;
}
