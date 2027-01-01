(function () {
  'use strict';
  const library = globalThis.WordLists;
  const {lists, loaded, saved, locate, get} = library;
  const $ = id=>document.getElementById(id);
  const input = $('query'), answer = $('answer'), verdict = $('verdict'), more = $('more');
  const dialog = $('dialog'), body = $('dialog-body'), hint = $('hint');
  const prompt = hint.textContent;
  const storageKey = 'word-checker.list';
  let list = lists.CSW24, recent = [], checked = '', run = 0, shell = !!globalThis.EMBEDDED;
  let data, notesRequest, sheet, hadFailure = false;
  try { list = lists[localStorage.getItem(storageKey)] || list; }
  catch { /* The app also works without preferences. */ }
  if (!Object.values(lists).includes(list)) list = lists.CSW24;

  const number = value=>value.toLocaleString('en-US');
  function el(tag, text, cls) {
    const item = document.createElement(tag);
    if (cls) item.className = cls;
    if (text) item.textContent = text;
    return item;
  }
  function icon(id) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    const use = document.createElementNS(svg.namespaceURI,'use');
    svg.setAttribute('aria-hidden','true');
    use.setAttribute('href','#i-' + id);
    svg.append(use);
    return svg;
  }
  function button(label, action, cls='secondary') {
    const b = el('button',label,cls);
    b.type = 'button';
    b.addEventListener('click',action);
    return b;
  }
  function paragraph(parent, ...parts) {
    const p = el('p');
    p.append(...parts);
    parent.append(p);
    return p;
  }
  function link(label,url) {
    const a = el('a',label);
    a.href = url;
    a.target = '_blank';
    a.rel = 'noreferrer noopener';
    return a;
  }
  function links(parent, items) {
    const group = el('div','','links');
    for (const [text,url] of items) {
      const a = link(text,url);
      a.append(icon('link'));
      group.append(a);
    }
    parent.append(group);
  }
  function disclosure(title, symbol, draw) {
    const d = el('details');
    const summary = el('summary');
    summary.append(icon(symbol), title, icon('down'));
    const content = el('div','','detail');
    d.append(summary,content);
    d.addEventListener('toggle',()=>{
      if (!d.open || d.dataset.rendered) return;
      d.dataset.rendered = 'true';
      draw(content);
    });
    more.append(d);
  }
  function notes() {
    if (!notesRequest) notesRequest = library.readNotes().then(value=>data=value).catch(()=>{
      notesRequest = null;
      return null;
    });
    return notesRequest;
  }
  function syncStatus() {
    const status = $('status');
    let label, glyph='save', cls='';
    if (hadFailure && !loaded.has(list.id)) {
      label = 'List unavailable · Retry';
      glyph = 'info'; cls = 'failed';
    } else if (!loaded.has(list.id)) {
      label = 'Preparing ' + list.id + '…';
    } else if (saved.has(list.id) && shell) {
      label = 'Ready offline';
      glyph = 'ready'; cls = 'ready';
    } else {
      label = 'List ready';
      glyph = 'check';
    }
    status.className = 'subtle ' + cls;
    status.replaceChildren(icon(glyph),el('span',label));
  }
  function drawRecent() {
    const words = loaded.get(list.id);
    $('recent').hidden = !recent.length || !words;
    $('chips').replaceChildren();
    if (!words) return;
    for (const word of recent) {
      const valid = !!locate(words,word);
      const chip = button('',()=>{
        input.value = word;
        check();
      },'chip ' + (valid ? 'valid' : 'invalid'));
      const dot = el('span','','dot');
      dot.append(icon(valid ? 'check' : 'close'));
      chip.append(dot,word);
      chip.setAttribute('aria-label',word + (valid?' valid':' not valid') + ' in ' + list.id + ', check again');
      $('chips').append(chip);
    }
  }
  async function prepare() {
    const current = list;
    $('list-name').textContent = list.label;
    $('list-code').textContent = list.id;
    $('pick').setAttribute('aria-label','Change word list. ' + list.label + ', ' + list.id);
    hadFailure = false;
    syncStatus();
    drawRecent();
    try {
      await get(current);
      if (current === list) drawRecent();
    } catch {
      if (current === list) hadFailure = true;
    }
    syncStatus();
  }

  function setHint(problem='') {
    hint.hidden = false;
    hint.textContent = problem || prompt;
    hint.classList.toggle('problem',!!problem);
    if (problem) input.setAttribute('aria-invalid','true');
    else input.removeAttribute('aria-invalid');
  }
  function fit() {
    // A long word stays visible in the verdict even with very large system text.
    input.style.fontSize = '';
    const length = input.value.trim().length;
    if (length > 5 && input.clientWidth > 0) {
      const max = parseFloat(getComputedStyle(input).fontSize);
      input.style.fontSize = Math.max(16,Math.min(max,input.clientWidth / (length * .81))) + 'px';
    }
  }
  function edit() {
    run++;
    checked = '';
    $('clear').hidden = !input.value;
    answer.hidden = true;
    verdict.replaceChildren();
    more.replaceChildren();
    setHint();
    fit();
  }
  function clear() {
    input.value = '';
    edit();
    input.focus();
  }
  function change(id) {
    if (list.id === id) { if (dialog.open) dialog.close(); return; }
    list = lists[id];
    try { localStorage.setItem(storageKey,id); } catch {}
    if (dialog.open) dialog.close();
    const again = !!checked;
    edit();
    prepare();
    if (again) check();
  }

  function reason(word, current, line, info) {
    if (current.id === 'CSW24' && info) {
      if (line && info.returns.includes(word)) return ' was reinstated in Collins 2024 after its removal in 2021.';
      if (line && info.added[word]) {
        const older = info.changes && library.history(loaded.get('CSW24'),word,info.changes)[0][1];
        return older
          ? ' is back in Collins 2024. It also appeared in the old SOWPODS list.'
          : ' was added to Collins in the 2024 edition.';
      }
      if (!line && info.deleted.includes(word)) return ' was removed from Collins in the 2024 edition.';
      if (!line && info.deleted21[word]) return ' left the Collins list in 2021 and is still absent in 2024.';
    }
    if (current.id === 'NWL2023' && info) {
      if (line && info.nwlRestored.includes(line)) return ' was reinstated in the NASPA 2023 list.';
      if (line && info.nwlAdded.includes(line)) return ' was added to the NASPA 2023 list.';
      if (!line && info.nwlRemoved[word]) return ' was removed from the NASPA 2023 list.';
      if (!line && info.nwlOld.includes(word)) return ' left the NASPA list in 2020 and is still absent in 2023.';
    }
    return (line ? ' is listed in ' : ' isn’t listed in ') + current.title + '.';
  }
  function renderVerdict(word, current, line) {
    verdict.className = line ? 'valid' : 'invalid';
    const heading = el('h2');
    heading.append(icon(line ? 'check' : 'close'),line ? 'Valid' : 'Not valid');
    const p = el('p');
    p.append(el('strong',word),reason(word,current,line,data));
    verdict.replaceChildren(heading,p);
    if (line && library.blanksFor(word).length > 2) {
      paragraph(verdict,'It would need three blanks. A standard English set has only two.').className='tile-note';
    }
  }
  async function check() {
    const token = ++run;
    const current = list;
    const {word,problem} = library.clean(input.value);
    checked = '';
    more.replaceChildren();
    answer.hidden = true;
    if (problem) {
      setHint(problem);
      input.focus();
      return;
    }
    input.value = word;
    input.blur();
    checked = word;
    $('clear').hidden = false;
    fit();
    hint.hidden = true;
    input.removeAttribute('aria-invalid');
    answer.hidden = false;
    verdict.className = '';
    verdict.textContent = 'Checking ' + current.id + '…';
    let words;
    try { words = await get(current); }
    catch {
      if (token !== run) return;
      hadFailure = true;
      syncStatus();
      verdict.className = 'unknown';
      verdict.replaceChildren(el('h2','Couldn’t check this word'));
      paragraph(verdict,'The complete ' + current.id + ' list is unavailable. Connect to the internet and try again.');
      verdict.append(button('Try again',check));
      if (current.id === 'CSW24') paragraph(verdict,link('Open the Collins checker','https://scrabble.collinsdictionary.com/check/'));
      return;
    }
    if (token !== run) return;
    syncStatus();
    const line = locate(words,word);
    renderVerdict(word,current,line);
    if (line) disclosure(current.id==='NSWL2023' ? 'Meaning (unfiltered)' : 'Meaning','book',host=>meaning(host,word));
    disclosure('Why this result?','note',host=>evidence(host,word,current,line));
    disclosure('Compare lists','copy',host=>compare(host,word,current));
    recent = [word,...recent.filter(w=>w!==word)].slice(0,6);
    drawRecent();
    if (!data) notes().then(info=>{
      if (info && run === token && reason(word,current,line,info) !== reason(word,current,line,null)) {
        renderVerdict(word,current,line);
      }
    });
    // A tapped recent word can be well below the fold, especially after a comparison.
    if ($('pick').getBoundingClientRect().top < 0) $('pick').scrollIntoView({block:'start'});
  }

  function earlierLists(host,word,info) {
    if (!info.changes) return;
    const rows = library.history(loaded.get('CSW24'),word,info.changes);
    const names = {NOR:'SOWPODS · Norvig',C12:'Collins 2012',C15:'Collins 2015',
      C19:'Collins 2019',C21:'Collins 2021',C24:'Collins 2024'};
    const panel = el('details','','history');
    const title = el('summary');
    title.append('Earlier word lists',icon('down'));
    panel.append(title);
    paragraph(panel,'The same spelling in six full lists. Each link opens the file used for that check.').className='fine';
    const table = el('table');
    table.setAttribute('aria-label',word + ' in international lists');
    for (const [id,line] of rows) {
      const tr = el('tr'), th = el('th');
      th.scope = 'row';
      th.append(link(names[id],info.urls[id]));
      tr.append(th,el('td',line ? 'Line ' + number(line) : 'Absent'));
      table.append(tr);
    }
    panel.append(table);
    paragraph(panel,'“SOWPODS” has been used for several lists. This copy matches the ',link('April 2007 revision',info.urls.B19commit),'.').className='fine';
    if (word==='PHOCOMELIES') {
      paragraph(panel,'A ',link('June 2007 revision',info.urls.B16commit),' dropped this spelling. The 2012 file includes it again.').className='fine';
    } else if (word==='JAMBO' || word==='JAMBOS') {
      paragraph(panel,'The ',link('2007 archive · lines 12,120 and 28,839',info.urls.D07),' lists JAMBO as a noun with the plural JAMBOS. The ',link('2021 archive · line 124,754',info.urls.D21),' treats JAMBO as a greeting. Only JAMBO appears in Collins 2024.').className='fine';
    } else if (/^(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY|JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|NOVEMBER|DECEMBER)$/.test(word)) {
      paragraph(panel,'One ',link('edited copy for a different game',info.urls.S57commit),' added calendar names. That edit has no effect on Collins.').className='fine';
    }
    host.append(panel);
  }
  async function evidence(host,word,current,line) {
    const info = data || await notes();
    const items = [];
    const tag = current.id;
    const raw = tag === 'WOW24' && info ? info.urls.WOW : current.urls[0];
    paragraph(host,line
      ? 'The exact spelling is on line ' + number(line) + ' of ' + current.title + '.'
      : 'No exact match among the ' + number(current.count) + ' entries in ' + current.title + '. Each spelling and inflection needs its own entry.');
    items.push([line ? 'List · line ' + number(line) : 'Complete list',raw],
               [tag === 'CSW24' ? 'Collins edition' : 'List authority',current.authority]);
    const blanks = line && library.blanksFor(word);
    if (blanks?.length) {
      const letter = blanks[0];
      if (blanks.every(ch=>ch === letter)) {
        const needed = [...word].filter(ch=>ch === letter).length;
        const available = needed - blanks.length;
        const advice = blanks.length > 2 ? 'Even with both blanks, you’re one ' + letter + ' short.'
          : blanks.length === 2 ? 'Use both blanks for ' + letter + '.' : 'Use one blank for ' + letter + '.';
        paragraph(host,word + ' needs ' + needed + ' ' + letter + ' tiles. A standard English set has ' +
          available + '. ' + advice);
      } else {
        paragraph(host,'With a standard English set, use one blank for ' + blanks[0] +
          ' and the other for ' + blanks[1] + '.');
      }
      items.push(['Hasbro tile counts · p. 2',library.tileSource]);
    }
    if (info) {
      const urls = info.urls;
      const pdf = (key, page)=>urls[key] + '#page=' + page;
      if (tag === 'CSW24') {
        if (info.returns.includes(word) || info.deleted.includes(word)) {
          paragraph(host,info.deleted.includes(word)
            ? 'WESPA lists this spelling among the six removals under its policy on derogatory usage.'
            : 'WESPA reversed the earlier decision after reviewing how the word is used.');
          items.push(['WESPA decision · p. 30',pdf('KIT',30)]);
        } else if (info.deleted21[word]) {
          items.push(['Collins 2019 · line ' + number(info.deleted21[word]),urls.C19],['2021 list',urls.C21]);
        }
        if (info.added[word]) {
          const page = info.added[word];
          items.push(['New words · p. ' + page,pdf('NEW',page)]);
          if (info.changes && !info.returns.includes(word)) {
            const history = library.history(loaded.get('CSW24'),word,info.changes);
            const oldLine = history[0][1];
            if (oldLine && history.slice(1,-1).every(([,line])=>!line)) {
              paragraph(host,'The 2024 supplement counts this as an addition since 2021. The spelling also appears in the Norvig SOWPODS file, then drops out of the 2012, 2015, 2019 and 2021 lists.');
              items.push(['SOWPODS · line ' + number(oldLine),urls.NOR]);
            }
          }
        }
        if (info.pos[word]) {
          paragraph(host,'The spelling was already accepted. The 2024 update added another grammatical use.');
          items.push(['WESPA · p. ' + info.pos[word],pdf('KIT',info.pos[word])]);
        }
        if (line && word.length <= 4) {
          const ranges = info.short[word.length][word[0]];
          const page = ranges.filter(([first])=>first<=word).pop()[1];
          items.push(['NZ short words · p. ' + page,pdf('NZS',page)]);
        }
        items.push(['Collins word checker',urls.CHECK]);
        links(host,items);
        host.append(el('p','For the same list on the Collins website, turn off its “Family friendly” filter.','fine'));
        earlierLists(host,word,info);
        return;
      }
      if (tag === 'NWL2023') {
        if (!line && info.nwlRemoved[word]) paragraph(host,info.nwlRemoved[word]);
        if (info.nwlRestored.includes(line) || info.nwlOld.includes(word)) items.push(['2020 report',pdf('R20',4)]);
        items.push(['2023 report',urls.R23]);
      }
    }
    if (tag === 'NSWL2023') {
      paragraph(host,'NASPA’s school list leaves out 854 entries from its full North American list.');
      if (!line) {
        const comparison = paragraph(host,'Checking the full NASPA list…');
        try {
          const full = lists.NWL2023;
          const otherLine = locate(await get(full),word);
          if (otherLine) {
            comparison.replaceChildren('The full list allows ',el('strong',word),'. It is one of the 854 omissions.');
            items.push(['NWL2023 · line ' + number(otherLine),full.urls[0]]);
          } else {
            comparison.textContent='This word is also absent from the full list.';
            items.push(['Full NASPA list',full.urls[0]]);
          }
        } catch {
          comparison.textContent='The full NASPA list is unavailable for comparison.';
        }
      }
    }
    links(host,items);
  }
  function wtLinks(article) {
    const title = encodeURIComponent(article.replaceAll(' ','_'));
    return [
      ['Wiktionary · ' + article, 'https://en.wiktionary.org/wiki/' + title + '#English'],
      ['Contributors', 'https://en.wiktionary.org/w/index.php?title=' + title + '&action=history']
    ];
  }
  function credit(host,record,info) {
    const items = [], urls = info.urls;
    const ids = new Set([record[2],record[6]].filter(Boolean).join('|').split('|'));
    let wiki = false, wordnet = false;
    const labels = {KIT:'WESPA', NEW:'New words', IR2:'Irish Scrabble', HAS:'Hasbro', R23:'NASPA report', FLY:'Merriam-Webster', BEE:'Merriam-Webster',
      SKBR:'Merriam-Webster · skunkbrush', SKSH:'Merriam-Webster · Rhus trilobata',
      DIRT:'Merriam-Webster', NEO:'Merriam-Webster', MASC:'Collins', FALCON:'Collins', BUB:'Wiktionary', PIRO:'Wiktionary'};
    for (const ref of ids) {
      if (ref.startsWith('WT:')) {
        const article = ref.match(/^WT:(.+?):\d+:/)?.[1];
        if (article) items.push(...wtLinks(article));
        wiki = true;
      } else if (ref.startsWith('WN:')) {
        items.push(['WordNet 3.1 · ' + ref.slice(3).replace(':',' ') + ' (download)',urls.WN]);
        items.push(['WordNet licence',urls.WNLIC]);
        wordnet = true;
      } else {
        const [code,n] = ref.split(':');
        if (code === 'BUB' || code === 'PIRO') {
          items.push(...wtLinks(code === 'BUB' ? 'bubba' : 'piroshok'));
          wiki = true;
          continue;
        }
        if (!urls[code]) continue;
        const pdf = ['KIT','NEW','IR2','HAS'].includes(code);
        const source = labels[code] || (n ? info.titles[code].split(' • ').pop() + ' archive' : info.titles[code].split(' • ')[0]);
        const title = source + (n ? (pdf ? ' · p. ' : ' · line ') + number(Number(n)) : '');
        items.push([title,urls[code] + (pdf && n ? '#page=' + n : '')]);
      }
    }
    if (wiki || !wordnet) items.push(['CC BY-SA 4.0',urls.CC]);
    if (wordnet) host.append(el('p','Includes material from WordNet 3.1 © 2011 Princeton University.','fine'));
    links(host,items.filter(([text,url],i,a)=>a.findIndex(v=>v[0]===text && v[1]===url)===i));
  }
  function noGloss(host,word,failed) {
    host.replaceChildren();
    paragraph(host,failed ? 'The glossary is unavailable. Your word check is complete.' : 'This spelling has no short definition here yet.');
    if (failed) host.append(button('Try again',()=>meaning(host,word)));
    const [label,href] = wtLinks(word.toLowerCase())[0];
    links(host,[[label,href]]);
  }
  async function meaning(host,word) {
    host.replaceChildren(el('p','Looking up the meaning…','fine'));
    const info = data || await notes();
    if (!info) return noGloss(host,word,true);
    if (!info.quick[word] && !loaded.has('glossary')) {
      host.replaceChildren(el('p','Opening the glossary (' + (info.glossary.bytes/1e6).toFixed(1) + ' MB)…','fine'));
    }
    let record;
    try { record = await library.sense(word,info); }
    catch { return noGloss(host,word,true); }
    if (!record) return noGloss(host,word,false);
    host.replaceChildren();
    for (const reading of [record,...(info.extra?.[word] || [])]) {
      const [pos,gloss,,tags,head,kind] = reading;
      const section = el('div','','reading');
      host.append(section);
      paragraph(section,[pos,tags].filter(Boolean).join(' · ')).className = 'grammar';
      if (head && kind) {
        const cap = kind[0].toUpperCase() + kind.slice(1);
        paragraph(section,cap + (kind==='agent noun' ? ' from ' : ' of '),el('strong',head),'.');
      }
      paragraph(section,gloss).className = 'gloss';
      credit(section,reading,info);
    }
  }
  async function compare(host,word,current) {
    const rows = Object.values(lists).map(item=>{
      const row = button('',()=>row.dataset.retry ? update({item,row,mark}) : change(item.id),'compare');
      row.disabled = true;
      row.setAttribute('aria-pressed',String(item === current));
      const name = el('span',item.label);
      name.append(el('small',item.id + (item===current?' · selected':'')));
      const mark = el('span','Checking…','mark');
      row.append(name,mark);
      host.append(row);
      return {item,mark,row};
    });
    async function update({item,mark,row}) {
      row.disabled = true;
      mark.textContent = 'Checking…';
      try {
        const valid = !!locate(await get(item),word);
        delete row.dataset.retry;
        mark.className = 'mark ' + (valid?'valid':'invalid');
        mark.replaceChildren(icon(valid?'check':'close'),valid?'Valid':'Not valid');
        row.disabled = item === current;
      } catch {
        row.dataset.retry = 'true';
        row.disabled = false;
        mark.textContent = 'Retry';
      }
    }
    paragraph(host,'Tap a list here to switch and check this word again.').className='fine';
    await Promise.all(rows.map(update));
  }

  function show(title,key) {
    sheet = key;
    $('dialog-title').textContent = title;
    body.replaceChildren();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    $('close').focus({preventScroll:true});
  }
  function setupInstall() {
    if (globalThis.EMBEDDED) return;
    const trigger = $('install');
    const standalone = matchMedia('(display-mode: standalone), (display-mode: minimal-ui), (display-mode: fullscreen)');
    const apple = /iPhone|iPod|iPad/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const android = /Android/.test(navigator.userAgent);
    const mobile = apple || android || navigator.userAgentData?.mobile === true;
    const publicURL = 'https://drmaciver.github.io/word-checker/';
    const here = new URL('./',location.href).href;
    const local = ['localhost','127.0.0.1'].includes(location.hostname);
    const shareURL = local ? publicURL : here;
    let installEvent, installed = false;
    const strong = text=>el('strong',text);
    function update() {
      trigger.hidden = installed || standalone.matches || navigator.standalone === true;
      if (sheet !== 'install' || !dialog.open) return;
      if (trigger.hidden) { dialog.close(); return; }
      const native = $('native-install');
      if (native) native.hidden = !installEvent;
    }
    function instructions(parent,title,open,steps) {
      const panel = el('details');
      const summary = el('summary',title);
      summary.append(icon('down'));
      panel.open = open;
      const ol = el('ol');
      for (const parts of steps) {
        const row = el('li');
        const content = el('div');
        content.append(...parts);
        row.append(content);
        ol.append(row);
      }
      panel.append(summary,ol);
      parent.append(panel);
    }
    function copyButton(parent) {
      const message = el('span','Copy link');
      message.setAttribute('aria-live','polite');
      const copy = button('',async()=>{
        try {
          await navigator.clipboard.writeText(shareURL);
          message.textContent = 'Link copied';
          copy.replaceChildren(icon('check'),message);
        } catch {
          // The clipboard may be unavailable in an in-app browser.
          copy.hidden = true;
          paragraph(parent,'Press and hold or select the link to copy it.').className = 'fine';
          paragraph(parent,shareURL).className = 'link-text';
        }
      },'secondary copy-link');
      copy.append(icon('copy'),message);
      parent.append(copy);
    }
    function guide() {
      show('Install Word Check','install');
      const scan = !mobile && shareURL === publicURL;
      const banner = el('div','',scan ? 'setup qr' : 'setup');
      const pic = el('img');
      pic.src = scan ? './assets/phone.png' : './assets/apple-touch-icon.png';
      pic.width = pic.height = scan ? 164 : 56;
      pic.alt = scan ? 'QR code for ' + shareURL : '';
      const desc = el('div');
      desc.append(strong(scan ? 'Open on your phone' : 'Word Check'),
        el('span',scan ? 'Scan with your phone’s camera, then tap Install on the site.' : 'One tap from your home screen.'));
      if (scan) copyButton(desc);
      banner.append(pic,desc);
      body.append(banner);
      const native = button(mobile ? 'Install on this device' : 'Install on this computer',installNow,'primary native-install');
      native.id = 'native-install';
      native.prepend(icon('save'));
      body.append(native);
      const steps = el('div','','install-steps');
      const appleGuide = ()=>instructions(steps,'iPhone or iPad',apple,[
        ['Open this page in ',strong('Safari'),'. Tap ',icon('share'),' ',strong('Share'),'. If it’s hidden, tap ',strong('•••'),' first.'],
        ['Scroll down and tap ',icon('plus'),' ',strong('Add to Home Screen'),'.',
          el('small','If it’s missing, scroll to Edit Actions and add it there.')],
        ['If you see ',strong('Open as Web App'),', switch it on. Tap ',strong('Add'),'.']
      ]);
      const androidGuide = ()=>instructions(steps,'Android',android || (mobile && !apple),[
        ['Open this page in ',strong('Chrome'),'. Tap the ',icon('dots'),' ',strong('More'),' menu.'],
        ['Tap ',strong('Add to Home screen'),' or ',strong('Install app'),'.'],
        ['Choose ',strong('Install'),' if asked, then confirm. If you only see ',strong('Create shortcut'),', use that for a home-screen link.']
      ]);
      if (android) { androidGuide(); appleGuide(); }
      else { appleGuide(); androidGuide(); }
      body.append(steps);
      if (!scan) copyButton(body);
      paragraph(body,'For offline play, open Word Check from its new icon while connected. Tap the download status below the checker to save all four lists and meanings.').className = 'fine';
      update();
    }
    async function installNow() {
      // The browser only allows one use of each event, inside a user gesture.
      const request = installEvent;
      if (!request) { guide(); return; }
      installEvent = null;
      update();
      try {
        const choice = await request.prompt();
        const result = choice || await request.userChoice;
        if (result?.outcome === 'accepted' && sheet === 'install') dialog.close();
      } catch {
        if (!installed && !dialog.open) guide();
      }
    }
    window.addEventListener('beforeinstallprompt',event=>{
      if (typeof event.prompt !== 'function') return;
      event.preventDefault();
      installEvent = event;
      update();
    });
    window.addEventListener('appinstalled',()=>{
      installed = true;
      installEvent = null;
      update();
    });
    standalone.addEventListener?.('change',update);
    window.addEventListener('pageshow',update);
    trigger.addEventListener('click',()=>{
      if (mobile && installEvent) installNow();
      else guide();
    });
    update();
  }
  function choices() {
    show('Choose a word list','choose');
    paragraph(body,'Agree on one list for the game. Changing it will recheck the word on screen.');
    for (const item of Object.values(lists)) {
      const b = button('',()=>change(item.id),'choice');
      b.setAttribute('aria-pressed',String(item === list));
      const desc = el('span','','description');
      desc.append(el('strong',item.label),el('small',item.note),el('small',item.id + ' · ' + number(item.count) + ' words'));
      b.append(desc);
      if (item === list) b.append(icon('check'));
      body.append(b);
    }
    paragraph(body,'The full lists can contain adult language. School English limits the word list. Definitions come from a separate glossary and are shown only on request.').className='fine';
  }
  function about() {
    show('About Word Check','about');
    paragraph(body,'Enter one word exactly as it appears on the board. Tap Check or press Enter. Tap the word again to replace it, or use × to clear it.');
    body.append(el('h3','Which list should we use?'));
    paragraph(body,'For a family game with international English words, start with Collins. For US and Canadian play, you might prefer NASPA or its school list. Pick the list together before the first turn.');
    body.append(button('Choose a word list',choices));
    body.append(el('h3','What makes a word valid?'));
    paragraph(body,'The spelling must appear in the chosen edition. Every plural, past tense and variant needs an entry. A name may also have an ordinary word sense. Validity here concerns the spelling alone.');
    paragraph(body,'Full lists include some adult words. Meanings are optional and come from separate, unfiltered sources.');
    body.append(el('h3','Privacy and offline play'));
    paragraph(body,globalThis.EMBEDDED
      ? 'All checking happens on this device with the included lists. Recent checks disappear when you close the page.'
      : 'Checking happens on this device. The browser downloads whole lists from GitHub or jsDelivr and the glossary from this site. Typed words stay in this tab. Opening an external dictionary link can send that word to its website.');
    paragraph(body,'Only the list preference and downloaded resources are saved. Recent checks disappear on reload.');
    body.append(button('Offline options',offline),button('Sources and credits',sources));
    paragraph(body,'An independent reference for home games. Scrabble is a trademark of its respective owners. This site has no affiliation with the publishers or associations.').className='fine';
  }
  async function sources() {
    show('Sources and credits','sources');
    paragraph(body,'Each result cites an exact line in a dated list or a search of the complete list. We check the file size, checksum, entry count and alphabetical order on your device.');
    const info = data || await notes();
    if (sheet !== 'sources') return;
    if (!info) {
      for (const item of Object.values(lists)) paragraph(body,link(item.title,item.authority));
      return;
    }
    const urls = info.urls;
    body.append(el('h3','International English'));
    paragraph(body,link('Collins 2024',urls.BOOK),' succeeded older SOWPODS files. The ',link('WESPA update',urls.KIT + '#page=30'),' explains six removals and two reinstatements. Its ',link('supplement',urls.NEW),' lists the 1,814 new spellings and both returns.');
    paragraph(body,'For a second opinion, turn off “Family friendly” in the ',link('Collins checker',urls.CHECK),'.');
    body.append(el('h3','North American English'));
    paragraph(body,link('NASPA 2023',urls.NAS23),' and the ',link('school edition',urls.SCH),' have different membership. See the ',link('NASPA change report',urls.R23),'. ',link('WGPO',urls.WGO),' publishes ',link('its own complete list',urls.WOW),'.');
    body.append(el('h3','How we checked the data'));
    paragraph(body,'These ',link('archived transcriptions','https://github.com/kamilmielnik/scrabble-dictionaries/tree/' + library.revision + '/english'),' match the 2–15 letter entries in the corresponding Woogles word graphs for ',link('Collins',urls.G24),', ',link('NASPA',urls.GN23),' and ',link('NASPA School',urls.GNS),'. WOW24 matches WGPO’s file line by line after case conversion.');
    paragraph(body,'We compared 93 SOWPODS snapshots and subsets. The 86 full files contain five different word sets. For the ',link('Norvig copy',urls.NOR),' and later editions, open “Earlier word lists” under “Why this result?” in International English.');
    paragraph(body,link('SOWPODS comparison and sources','https://github.com/DRMacIver/word-checker/blob/main/research/README.md'),'. Older files never override the selected edition.');
    body.append(el('h3','Meanings'));
    paragraph(body,'Meanings are brief study notes. Some selections and links to base words are automatic and can be wrong. The list alone decides playability.');
    paragraph(body,'Definitions are selected, shortened or adapted from ',link('English Wiktionary contributors',urls.WLIC),' via ',link('Kaikki',urls.KAI),' and ',link('Wiktextract',urls.WXT),', or written using the references shown with each meaning. Wiktionary text, adaptations and original definitions are available under ',link('CC BY-SA 4.0',urls.CC),'.');
    paragraph(body,'Some entries use adapted glosses from WordNet 3.1 © 2011 Princeton University. ',link('WordNet licence',globalThis.EMBEDDED ? urls.WNLIC : './assets/WordNet-3.1.txt'),'. Other word lists and publications retain their own rights.');
    paragraph(body,'The site uses ',link('DM Sans',globalThis.EMBEDDED ? 'https://fonts.google.com/specimen/DM+Sans' : './assets/OFL-dm-sans.txt'),' and ',link('Fraunces',globalThis.EMBEDDED ? 'https://fonts.google.com/specimen/Fraunces' : './assets/OFL-fraunces.txt'),' under the SIL Open Font License. ',link('View source on GitHub','https://github.com/DRMacIver/word-checker'),'.').className='fine';
  }
  async function confirmShell() {
    if (globalThis.EMBEDDED || !('serviceWorker' in navigator)) return;
    try {
      const worker = (await navigator.serviceWorker.getRegistration('./'))?.active;
      if (!worker) return;
      shell = await new Promise(resolve=>{
        const {port1,port2} = new MessageChannel();
        const timer = setTimeout(()=>{port1.close(); resolve(false);},5000);
        port1.onmessage = e=>{ clearTimeout(timer); port1.close(); resolve(e.data === true); };
        worker.postMessage('check-shell',[port2]);
      });
    } catch { shell = false; }
    syncStatus();
  }
  async function offline() {
    show('Offline play','offline');
    if (globalThis.EMBEDDED) {
      paragraph(body,'All four word lists and the glossary are included in this file. You can check words and read definitions without a connection. Links to outside sources need internet access.');
      return;
    }
    paragraph(body,'The first visit needs internet access. Once you see “Ready offline”, you can reopen this page in this browser and check words using the saved list. Clearing site data or running low on space can remove saved files.');
    const status = el('div','','progress');
    status.setAttribute('aria-live','polite');
    function paint() {
      const summary = [];
      for (const current of Object.values(lists)) if (saved.has(current.id)) summary.push(current.id);
      if (saved.has('notes')) summary.push(saved.has('glossary') ? 'full glossary' : 'short words and notes');
      status.textContent = summary.length ? 'Saved on this device · ' + summary.join(', ') : 'No verified lists saved in this browser yet.';
      if (!shell) status.append(el('p','Offline setup has not finished. Check that your browser permits site storage.','fine'));
    }
    status.textContent = 'Checking saved files…';
    body.append(status);
    const save = button('Save all lists and meanings',async()=>{
      save.disabled = true;
      save.textContent = 'Saving…';
      try {
        const info = data || await notes();
        if (!info) throw new Error('Missing notes');
        await Promise.all([library.saveAll(info),confirmShell()]);
        if (!shell || !Object.values(lists).every(item=>saved.has(item.id)) || !saved.has('notes') || !saved.has('glossary')) throw new Error('Storage unavailable');
        save.textContent = 'All downloads saved';
      } catch {
        save.textContent = 'Some files unavailable · Retry';
        save.disabled = false;
      }
      paint();
      syncStatus();
    });
    save.disabled = true;
    body.append(save);
    paragraph(body,'About 21 MB in total. You can also add this page to your home screen from the browser menu. Open it once from that icon while connected.').className='fine';
    try {
      await Promise.all([library.inspectSaved(data || await notes()),confirmShell()]);
      paint();
    } catch {
      status.textContent = 'This browser isn’t allowing offline storage. You can still check words while connected.';
    }
    syncStatus();
    save.disabled = false;
  }
  setupInstall();
  $('lookup').addEventListener('submit',e=>{ e.preventDefault(); check(); });
  input.addEventListener('input',edit);
  let selectOnClick = false;
  input.addEventListener('pointerdown',()=>{selectOnClick = !!checked && document.activeElement !== input;});
  input.addEventListener('focus',()=>{ if (checked) input.select(); });
  input.addEventListener('click',()=>{
    if (selectOnClick && checked) input.select();
    selectOnClick = false;
  });
  input.addEventListener('keydown',e=>{
    if (e.key === 'Escape') { e.preventDefault(); clear(); }
  });
  $('clear').addEventListener('click',clear);
  $('pick').addEventListener('click',choices);
  $('about').addEventListener('click',about);
  $('sources').addEventListener('click',sources);
  $('forget').addEventListener('click',()=>{ recent=[]; drawRecent(); });
  $('status').addEventListener('click',()=>{
    if (!hadFailure || loaded.has(list.id)) return offline();
    prepare();
    if (checked) check();
  });
  $('close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{sheet='';});
  dialog.addEventListener('click',e=>{
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  document.addEventListener('keydown',e=>{
    if (dialog.open || e.target===input || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    if (e.key === '/' || /^[a-zA-Z]$/.test(e.key)) {
      e.preventDefault();
      input.focus();
      if (e.key !== '/') {
        if (checked) input.value='';
        input.value += e.key;
        edit();
      }
    }
  });
  window.addEventListener('resize',fit);
  window.addEventListener('online',()=>{
    if (hadFailure) {
      prepare();
      if (checked) check();
    }
    if (!data) notes();
  });
  if (!globalThis.EMBEDDED && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
      .then(()=>navigator.serviceWorker.ready)
      .then(confirmShell).catch(()=>{});
  }
  prepare();
  notes();
  if (matchMedia('(pointer:fine) and (min-width:700px)').matches) input.focus({preventScroll:true});
})();
