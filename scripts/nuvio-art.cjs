// Draws the artwork of the streaming services on the Nuvio Home page: a cover,
// an animated cover, a backdrop and a title logo each, all our own designs.
// Needs Edge or Chrome: BROWSER="C:/path/to/msedge.exe" node scripts/nuvio-art.cjs
// To add a service: add it to C and MOVE below, and to NUVIO_SERVICES in core.
// `node scripts/nuvio-art.cjs themes` draws the folders in THEMES instead, which
// are NUVIO_THEMES in core and don't move. `names` draws those in the languages of
// home-names in core.
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const { execFileSync } = require('child_process');
const { createRequire } = require('module');
const root = path.join(__dirname, '..');
const need = createRequire(path.join(root, 'packages/frontend/package.json'));
const si = need('react-icons/si'),
  R = need('react'),
  S = need('react-dom/server');
// sharp is only there as a dependency of another package.
const store = path.join(root, 'node_modules/.pnpm');
const s = require(
  path.join(
    store,
    fs.readdirSync(store).find((d) => d.startsWith('sharp@')),
    'node_modules/sharp'
  )
);
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'nuvio-art-'));
const target = path.join(root, 'packages/frontend/public/assets/nuvio') + '/';
// id: [name, from, to, text colour, icon?, icon stands alone?]
const C = {
  netflix: ['NETFLIX', '#1a0204', '#000000', '#e50914'],
  prime: ['prime video', '#0f79ff', '#02122b', '#ffffff'],
  disney: ['Disney+', '#1b2fa8', '#050720', '#ffffff'],
  hbomax: ['HBO max', '#4a1fd1', '#0b0318', '#ffffff'],
  appletv: ['Apple TV+', '#8e88a8', '#3a3550', '#ffffff', 'SiAppletv', 1],
  paramount: ['Paramount+', '#0a6cff', '#021a4d', '#ffffff', 'SiParamountplus'],
  hulu: ['hulu', '#123b34', '#050f12', '#1ce783'],
  peacock: ['peacock', '#3a3a3f', '#0b0b0d', '#ffffff'],
  shudder: ['SHUDDER', '#26455a', '#0a1218', '#e0261b'],
  crunchyroll: [
    'Crunchyroll',
    '#2b1503',
    '#000000',
    '#ff640a',
    'SiCrunchyroll',
  ],
  mgm: ['MGM+', '#4a3a12', '#0b0802', '#e9c46a'],
  discovery: ['discovery+', '#0e49c9', '#030b2b', '#ffffff'],
  viki: ['Rakuten Viki', '#08324a', '#03090f', '#1fa2ff'],
  skyshowtime: ['SkyShowtime', '#5a18c9', '#12042e', '#ffffff'],
  videoland: ['Videoland', '#ff2a5f', '#4a0318', '#ffffff'],
  npo: ['NPO', '#ff6d00', '#5a1f00', '#ffffff'],
  nlziet: ['NLZIET', '#e3195a', '#2b0413', '#ffffff'],
  viaplay: ['Viaplay', '#e2175b', '#2a0412', '#ffffff', 'SiViaplay'],
  canal: ['CANAL+', '#2a2a2d', '#000000', '#ffffff'],
  mubi: ['MUBI', '#1226c9', '#050a38', '#ffffff', 'SiMubi'],
  bbc: ['BBC iPlayer', '#ff3a8a', '#3a0420', '#ffffff'],
  itvx: ['ITVX', '#1a4a5a', '#04121a', '#deeb52', 'SiItvx', 1],
  channel4: ['Channel 4', '#0f8a5f', '#03231a', '#ffffff', 'SiChannel4'],
  now: ['NOW', '#0a7f86', '#02191b', '#ffffff'],
  rtl: ['RTL+', '#4a3bd6', '#0f0a36', '#ffffff'],
  joyn: ['Joyn', '#5a22d6', '#16063d', '#ffffff'],
  amc: ['AMC+', '#2a2d33', '#000000', '#ffffff'],
  starz: ['STARZ', '#1f3a44', '#030708', '#ffffff'],
  britbox: ['BritBox', '#0f4a8a', '#031226', '#ffffff'],
  criterion: ['Criterion Channel', '#4a4a4a', '#111111', '#ffffff'],
  tubi: ['tubi', '#7408ff', '#1c0240', '#fff200'],
  crave: ['CRAVE', '#00a5e0', '#02283a', '#ffffff'],
  stan: ['Stan.', '#0a72e8', '#021c3d', '#ffffff'],
  withlove: ['WithLove', '#c8203a', '#2c040c', '#ffffff'],
};

const MOVE = {
  netflix: 'rays',
  prime: 'sweep',
  disney: 'stars',
  hbomax: 'focus',
  appletv: 'sweep',
  paramount: 'stars',
  hulu: 'wave',
  peacock: 'rings',
  shudder: 'flicker',
  crunchyroll: 'wave',
  mgm: 'rays',
  discovery: 'rings',
  viki: 'tilt',
  skyshowtime: 'stars',
  videoland: 'bars',
  npo: 'wave',
  nlziet: 'sweep',
  viaplay: 'focus',
  canal: 'sweep',
  mubi: 'rings',
  bbc: 'bars',
  itvx: 'tilt',
  channel4: 'tilt',
  now: 'focus',
  rtl: 'bars',
  joyn: 'wave',
  amc: 'flicker',
  starz: 'stars',
  britbox: 'sweep',
  criterion: 'focus',
  tubi: 'bars',
  crave: 'rays',
  stan: 'tilt',
  withlove: 'wave',
};
// id: [name, from, to, icon]
const THEMES = {
  popular: ['Popular now', '#b4441a', '#2a0d05', 'LuFlame'],
  new: ['Just out', '#17745f', '#03201a', 'LuCalendarPlus'],
  top: ['Highest rated', '#a67c1e', '#241903', 'LuStar'],
  action: ['Action', '#a3261c', '#240605', 'LuBomb'],
  comedy: ['Comedy', '#c08a12', '#2a1d02', 'LuLaugh'],
  drama: ['Drama', '#6b3552', '#1a0a13', 'LuDrama'],
  crime: ['Crime', '#3c4a57', '#0a0e12', 'LuFingerprint'],
  mystery: ['Mystery', '#3b3f7d', '#0c0d20', 'LuSearch'],
  scifi: ['Sci-fi', '#1c5f8a', '#041521', 'LuOrbit'],
  documentary: ['Documentary', '#4d6b2f', '#10180a', 'LuGlobe'],
  thriller: ['Thriller', '#5c3a2a', '#150c08', 'LuEye'],
  horror: ['Horror', '#5a1420', '#120307', 'LuGhost'],
  romance: ['Romance', '#a83a5c', '#260a13', 'LuHeart'],
  western: ['Western', '#a0622a', '#231306', 'LuSun'],
  family: ['Family', '#2f7f86', '#081f21', 'LuSofa'],
  animation: ['Animation', '#b3541e', '#271004', 'LuPencil'],
  kids: ['For little ones', '#2d7bb5', '#08202f', 'LuBlocks'],
  anime: ['Anime', '#a8324a', '#26090f', 'LuSwords'],
  kdrama: ['K-drama', '#33508f', '#0b1223', 'LuTv'],
  'korean-film': ['Korean film', '#276b6b', '#061a1a', 'LuClapperboard'],
  classics: ['Before 1970', '#5a5a5a', '#131313', 'LuProjector'],
  '70s': ['The 70s', '#a55a1c', '#251204', 'LuDisc3'],
  '80s': ['The 80s', '#8a2f74', '#1f0819', 'LuCassetteTape'],
  '90s': ['The 90s', '#1f6f73', '#05191a', 'LuVideotape'],
  '2000s': ['The 2000s', '#3f6296', '#0b1424', 'LuDisc'],
  pixar: ['Pixar', '#2b6cb0', '#08182a', 'LuToyBrick'],
  'disney-animation': [
    'Disney Animation',
    '#34408f',
    '#0b0e22',
    'LuWandSparkles',
  ],
  ghibli: ['Studio Ghibli', '#3f7a55', '#0b1b12', 'LuTrees'],
  dreamworks: ['DreamWorks', '#2c5c94', '#081526', 'LuFish'],
  illumination: ['Illumination', '#a98312', '#261d02', 'LuLightbulb'],
  a24: ['A24', '#3a3a3a', '#0a0a0a', 'LuAperture'],
  marvel: ['Marvel Studios', '#a01f24', '#230507', 'LuZap'],
  blumhouse: ['Blumhouse', '#4a3030', '#0f0808', 'LuDoorOpen'],
};
const letters = (t) =>
  [...t].map((ch) => `<i>${ch === ' ' ? '&nbsp;' : ch}</i>`).join('');
const keys = Object.keys(C);
const logo = (k, col) => {
  const [name, , , c, icon, alone] = C[k];
  const size =
    name.length > 14
      ? 64
      : name.length > (icon ? 7 : 9)
        ? icon
          ? 72
          : 84
        : 108;
  const mark = icon
    ? `<b>${S.renderToStaticMarkup(R.createElement(si[icon], { size: alone ? 230 : 96, color: col || c }))}</b>`
    : '';
  return `<div class="l" style="color:${col || c};font-size:${size}px">${mark}${alone ? '' : `<span>${letters(name)}</span>`}</div>`;
};
const css = `body{margin:0}.l{position:relative;display:flex;align-items:center;gap:24px;font-family:"Segoe UI Variable Display","Segoe UI",sans-serif;font-weight:800;letter-spacing:-.025em;white-space:nowrap;line-height:1}.l b{display:flex}i{font-style:normal;display:inline-block}`;
fs.writeFileSync(
  out + '/anim.html',
  `<!doctype html><meta charset=utf-8><style>${css}body{width:3840px;display:grid;grid-template-columns:repeat(6,640px)}.c{position:relative;width:640px;height:360px;display:flex;align-items:center;justify-content:center;overflow:hidden;perspective:900px}.fx{position:absolute;inset:0}.fx u{position:absolute}</style>
${keys.map((k) => `<div class="c" data-m="${MOVE[k]}" data-a="${C[k][3] === '#ffffff' ? C[k][1] : C[k][3]}" style="background:radial-gradient(120% 130% at 50% 0%,${C[k][1]},${C[k][2]} 78%)"><div class="fx"></div>${logo(k)}</div>`).join('')}
<script>
const p=+new URLSearchParams(location.search).get('p'),PI=Math.PI,e=Math.sin(PI*p),e2=e*e,sm=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const rnd=n=>{const x=Math.sin(n*127.1)*43758.5453;return x-Math.floor(x)};
const M={
 rays(c,l,f,a){f.innerHTML='<u style="left:-180px;top:-320px;width:1000px;height:1000px;opacity:'+e2*.6+';background:repeating-conic-gradient(from '+p*60+'deg,'+a+' 0 7deg,transparent 12deg 25deg,'+a+' 30deg);-webkit-mask:radial-gradient(closest-side,transparent 18%,#000 48%,transparent)"></u>';l.style.transform='scale('+(1+.13*e2)+')';l.style.filter='drop-shadow(0 0 '+24*e2+'px '+a+')'},
 sweep(c,l,f,a){const x=-35+170*sm(p);f.innerHTML='<u style="inset:0;background:linear-gradient(105deg,transparent '+(x-28)+'%,rgb(255 255 255/.38) '+x+'%,transparent '+(x+10)+'%)"></u>';l.style.transform='translateX('+Math.sin(2*PI*p)*-10+'px)'},
 stars(c,l,f,a){let h='';for(let i=0;i<46;i++){const z=rnd(i+3),y=((rnd(i)+p*(z>.5?2:1))%1),s=2+z*6;h+='<u style="left:'+rnd(i+50)*640+'px;top:'+(370-y*380)+'px;width:'+s+'px;height:'+s+'px;border-radius:50%;background:#fff;box-shadow:0 0 '+s*2+'px #fff;opacity:'+Math.min(1,e*1.6)*(1-y*.6)+'"></u>'}f.innerHTML=h;l.style.transform='translateY('+-10*e2+'px) scale('+(1+.06*e2)+')'},
 focus(c,l,f,a){const q=p<.35?sm(p/.35):1-sm((p-.35)/.5);l.style.filter='blur('+q*9+'px)';l.style.transform='scale('+(1+q*.35)+')';l.style.opacity=1-q*.55;f.innerHTML='<u style="inset:0;background:radial-gradient(circle,rgb(255 255 255/'+(.5*Math.max(0,Math.sin(PI*Math.min(1,Math.max(0,(p-.5)/.45)))))+'),transparent 60%)"></u>'},
 wave(c,l,f,a){const n=l.querySelectorAll('i,b');n.forEach((x,i)=>{const q=Math.max(0,Math.min(1,(p-.05-i/n.length*.45)/.4));x.style.transform='translateY('+-46*Math.sin(PI*q)+'px) rotate('+-8*Math.sin(2*PI*q)+'deg)'});f.innerHTML='<u style="inset:0;background:radial-gradient(60% 90% at '+(p*140-20)+'% 100%,'+a+',transparent);opacity:'+e*.7+'"></u>'},
 rings(c,l,f,a){let h='';for(let i=0;i<4;i++){const q=(p*1.5-i*.16);if(q>0&&q<1){const d=80+q*820;h+='<u style="left:'+(320-d/2)+'px;top:'+(180-d/2)+'px;width:'+d+'px;height:'+d+'px;box-sizing:border-box;border-radius:50%;border:'+(16*(1-q)+2)+'px solid #fff;opacity:'+(1-q)*.45+'"></u>'}}f.innerHTML=h;l.style.transform='scale('+(1-.1*Math.sin(2*PI*p)*(1-p))+')'},
 flicker(c,l,f,a){const i=Math.round(p*30),on=p>.08&&p<.75,o=on&&rnd(i+11)<.42?.18:1;l.style.opacity=o;if(on){const d=(rnd(i+5)-.5)*16;l.style.transform='translateX('+d+'px)';l.style.textShadow=d*1.2+'px 0 #0ff8,'+-d*1.2+'px 0 #f008'}f.innerHTML='<u style="inset:0;background:radial-gradient(circle,'+a+',transparent 62%);opacity:'+(on?(1-o)*.2+e*.4:0)+'"></u>'},
 tilt(c,l,f,a){l.style.transform='rotateY('+Math.sin(2*PI*p)*52+'deg) scale('+(1+.1*e2)+')';l.style.filter='drop-shadow('+-Math.sin(2*PI*p)*26+'px 12px 10px #0009)';f.innerHTML='<u style="inset:0;background:radial-gradient(70% 90% at '+(50+Math.sin(2*PI*p)*45)+'% 50%,rgb(255 255 255/.35),transparent);opacity:'+e+'"></u>'},
 bars(c,l,f,a){let h='';for(let i=0;i<16;i++){const v=(.35+.65*Math.abs(Math.sin(2*PI*p*(1+i%3)+i*1.7)))*e;h+='<u style="left:'+i*40+'px;bottom:0;width:32px;height:'+v*150+'px;background:linear-gradient(#fff7,#fff1);border-radius:6px 6px 0 0"></u>'}f.innerHTML=h;l.style.transform='translateY('+-18*e2+'px)'}};
document.querySelectorAll('.c').forEach(c=>M[c.dataset.m](c,c.querySelector('.l'),c.querySelector('.fx'),c.dataset.a));
</script>`
);
fs.writeFileSync(
  out + '/logos.html',
  `<!doctype html><meta charset=utf-8><style>${css}body{width:3840px;display:grid;grid-template-columns:repeat(6,640px)}.c{width:640px;height:360px;display:flex;align-items:center;justify-content:center}</style>${keys.map((k) => `<div class="c">${logo(k, '#fff')}</div>`).join('')}`
);

const N = 36,
  W = 3840,
  H = 2160;
const shot = (url, file, ...flags) =>
  execFileSync(
    process.env.BROWSER,
    [
      '--headless',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--user-data-dir=${out}/profile`,
      `--window-size=${W},${H}`,
      ...flags,
      `--screenshot=${out}/${file}`,
      url,
    ],
    { stdio: 'ignore' }
  );
const page = require('url').pathToFileURL(out).href;
const hero = (c, file) =>
  s(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><defs><radialGradient id="g" cx=".68" cy="-.05" r=".85"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset=".55" stop-color="${c}" stop-opacity=".16"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><rect width="1280" height="720" fill="#0b0c0f"/><rect width="1280" height="720" fill="url(#g)"/></svg>`
    )
  )
    .webp({ quality: 92, smartSubsample: true })
    .toFile(file);

/** Two pages with a tile for every theme: the covers, and only the names. */
function shotThemes(ids, called = (name) => name) {
  const lu = need('react-icons/lu');
  const html = (bare) =>
    `<!doctype html><meta charset=utf-8><style>body{margin:0;width:3840px;display:grid;grid-template-columns:repeat(6,640px)}.c{position:relative;width:640px;height:360px;overflow:hidden;color:#fff}svg{position:absolute;right:-46px;top:-34px;opacity:.2}span{position:absolute;left:40px;bottom:34px;white-space:nowrap;font:700 62px/1 "Segoe UI Variable Display","Segoe UI",sans-serif;letter-spacing:-.025em}</style>${ids
      .map((id) => {
        const [english, from, to, icon] = THEMES[id];
        const name = called(english);
        const size = Math.min(
          bare ? 150 : 62,
          (bare ? 1000 : 1060) / name.length
        );
        return `<div class="c"${bare ? '' : ` style="background:linear-gradient(150deg,${from},${to} 92%)"`}>${bare ? '' : S.renderToStaticMarkup(R.createElement(lu[icon], { size: 360, strokeWidth: 1.25 }))}<span style="font-size:${size}px">${name}</span></div>`;
      })
      .join('')}`;
  for (const bare of [true, false]) {
    fs.writeFileSync(`${out}/${bare}.html`, html(bare));
    shot(
      `${page}/${bare}.html`,
      `${bare}.png`,
      '--default-background-color=00000000'
    );
  }
}
const cell = (file, i) => s(`${out}/${file}`).extract(at(i));
const drawName = async (i, file) =>
  s(await cell('true.png', i).png().toBuffer())
    .trim()
    .png({ compressionLevel: 9, palette: true })
    .toFile(file);

async function themes() {
  const ids = Object.keys(THEMES);
  shotThemes(ids);
  for (const [i, id] of ids.entries()) {
    await cell('false.png', i)
      .removeAlpha()
      .png({ compressionLevel: 9 })
      .toFile(`${target}${id}.png`);
    await drawName(i, `${target}${id}-logo.png`);
    await hero(THEMES[id][1], `${target}${id}-hero.webp`);
  }
  fs.rmSync(out, { recursive: true, force: true });
  console.log(`Drew ${ids.length} themes`);
}

/** The themes in every other language. Studios have the same name everywhere. */
async function names() {
  const { HOME_NAME_LANGUAGES, homeName } =
    await import('../packages/core/src/utils/home-names.ts');
  const ids = Object.keys(THEMES);
  const named = ids.slice(0, ids.indexOf('pixar'));
  for (const language of HOME_NAME_LANGUAGES) {
    shotThemes(named, (name) => homeName(name, language));
    for (const [i, id] of named.entries()) {
      await cell('false.png', i)
        .removeAlpha()
        .webp({ quality: 88, smartSubsample: true })
        .toFile(`${target}${id}.${language}.webp`);
      await drawName(i, `${target}${id}-logo.${language}.png`);
    }
  }
  fs.rmSync(out, { recursive: true, force: true });
  console.log(`Drew ${named.length} themes in other languages`);
}

const at = (i) => ({
  left: (i % 6) * 640,
  top: Math.floor(i / 6) * 360,
  width: 640,
  height: 360,
});
async function services() {
  shot(
    `${page}/logos.html`,
    'logos.png',
    '--default-background-color=00000000'
  );
  for (let f = 0; f < N; f++) shot(`${page}/anim.html?p=${f / N}`, `f${f}.png`);
  const tiles = keys.map(() => []);
  for (let f = 0; f < N; f++) {
    const raw = await s(`${out}/f${f}.png`).removeAlpha().raw().toBuffer();
    for (const i of keys.keys()) {
      const cell = s(raw, {
        raw: { width: W, height: H, channels: 3 },
      }).extract(at(i));
      if (!f)
        await cell
          .clone()
          .png({ compressionLevel: 9 })
          .toFile(`${target}${keys[i]}.png`);
      tiles[i].push(await cell.resize(400).png().toBuffer());
    }
  }
  const logos = await s(`${out}/logos.png`).ensureAlpha().raw().toBuffer();
  for (const [i, k] of keys.entries()) {
    const c = C[k][3] === '#ffffff' ? C[k][1] : C[k][3];
    await s(tiles[i], { join: { animated: true } })
      .gif({
        loop: 0,
        delay: Array(N).fill(70),
        colours: 64,
        dither: 0.2,
        interFrameMaxError: 4,
        interPaletteMaxError: 3,
        effort: 9,
      })
      .toFile(`${target}${k}.gif`);
    const cut = await s(logos, { raw: { width: W, height: H, channels: 4 } })
      .extract(at(i))
      .png()
      .toBuffer();
    await s(cut)
      .trim()
      .png({ compressionLevel: 9, palette: true })
      .toFile(`${target}${k}-logo.png`);
    await hero(c, `${target}${k}-hero.webp`);
  }
  fs.rmSync(out, { recursive: true, force: true });
  console.log(`Drew ${keys.length} services`);
}

(({ themes, names })[process.argv[2]] ?? services)();
