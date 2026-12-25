(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const validId = id => /^FILE-\d+$/.test(id);
  let staticPages = new Set();
  recordPagesReady.then(ids=>{staticPages=ids;});
  const path = id => staticPages.has(id) ? './records/' + id + '/' : '#' + id;
  const make = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
  function link(label, url, cls) { const a=make('a',label,cls); a.href=url; return a; }
  const tokyo = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'});
  const todayString = tokyo.format(new Date());
  const dateEl = $('daily-mystery-date');
  dateEl.dateTime=todayString;
  dateEl.textContent=todayString.replace(/^\d{4}-(\d{2})-(\d{2})$/,(_,m,d)=>Number(m)+'月'+Number(d)+'日');
  Promise.all([archiveReady,recordPagesReady]).then(([records,pages]) => {
    staticPages=pages;
    const pool=records.filter(a=>!a.sample && validId(a.id)).sort((a,b)=>a.id.localeCompare(b.id));
    if (!pool.length) return;
    const day=Math.floor(Date.parse(todayString+'T00:00:00Z')/86400000);
    const featured=pool[((day%pool.length)+pool.length)%pool.length];
    $('daily-mystery-title').textContent=featured.title;
    $('daily-mystery-summary').textContent=featured.summary;
    $('daily-mystery-link').href=path(featured.id);
    const random=$('random-mystery'); random.disabled=pool.length<2;
    let previous=featured.id;
    random.addEventListener('click',()=> {
      const alternatives=pool.filter(a=>a.id!==featured.id && a.id!==previous);
      const choices=alternatives.length?alternatives:pool.filter(a=>a.id!==featured.id);
      const selected=choices[Math.floor(Math.random()*choices.length)];
      previous=selected.id;
      const box=$('random-mystery-result'); box.hidden=false;
      box.replaceChildren(make('strong','ランダム研究記録'),make('h3',selected.title),make('p',selected.summary),link('この謎を読む →',path(selected.id),'discovery-primary'));
    });
  });

  const form=$('guest-opinion-form'), fields=form.querySelector('fieldset'), submit=form.querySelector('button'), msg=$('guest-opinion-message');
  const options=['believe','unsure','skeptic'];
  const api='https://areetgbaaoycaanaaoxj.supabase.co/rest/v1/';
  const apiKey="sb_publishable_1fyKwqcbB0YJ-yByMRNQxw_ErcrJE6C";
  const tokenKey='mikaikai-guest-opinion-v1-token', doneKey='mikaikai-guest-opinion-v1-done';
  let token, voted=false, available=false, busy=false;
  try {
    token=localStorage.getItem(tokenKey);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token||'')) {
      token=crypto.randomUUID();
      localStorage.setItem(tokenKey,token);
      localStorage.removeItem(doneKey);
    }
    voted=localStorage.getItem(doneKey)==='1';
    available=true;
  } catch {}
  function enable() {
    fields.disabled=submit.disabled=!available||voted||busy;
    submit.textContent=voted?'投票済み':'匿名で投票';
  }
  const headers={apikey:apiKey};
  async function getTotals() {
    const r=await fetch(api+'research_guest_opinion_totals?select=choice,votes',{headers,cache:'no-store'});
    if (!r.ok) throw Error('totals');
    const rows=await r.json();
    const counts=Object.fromEntries(rows.map(row=>[row.choice,Number(row.votes)]));
    if (!options.every(k=>Number.isSafeInteger(counts[k])&&counts[k]>=0)) throw Error('format');
    const total=options.reduce((s,k)=>s+counts[k],0);
    for (const k of options) {
      const span=form.querySelector('[data-opinion-count="'+k+'"]');
      const percent=total?Math.round(100*counts[k]/total):0;
      span.textContent=counts[k]+'票'+(total?'（'+percent+'%）':'');
      span.nextElementSibling.style.setProperty('--opinion-width', percent+'%');
    }
    return total;
  }
  async function refresh(message='') {
    try {
      const total=await getTotals();
      msg.textContent=(message?message+' ':'')+'来訪者の集計：'+total+'票。'+(!available?' 投票にはブラウザの保存機能が必要です。':voted?' このブラウザでは投票済みです。':'');
    } catch { msg.textContent=(message?message+' ':'')+'集計を取得できません。時間をおいて再読み込みしてください。'; }
    enable();
  }
  enable(); refresh();
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if (busy||voted||!available) return;
    const choice=new FormData(form).get('choice');
    if(!options.includes(choice))return;
    busy=true; enable(); msg.textContent='投票を送信中…';
    let message='';
    try {
      const res=await fetch(api+'research_guest_opinion_votes',{method:'POST',headers:{...headers,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({browser_token:token,choice})});
      if(!res.ok) {
        const body=await res.json().catch(()=>({}));
        if(body.code==='23505') message='このブラウザはすでに投票しています。';
        else throw Error('vote');
      } else message='投票ありがとう！';
      voted=true;
      try { localStorage.setItem(doneKey,'1'); } catch {}
    } catch { message='投票を確認できませんでした。時間をおいて再試行してください。'; }
    finally { busy=false; enable(); await refresh(message); }
  });

  const newsList=$('mystery-news-list'), filterRoot=$('mystery-news-filters');
  const categories=['すべて','観測・科学','伝承・歴史','展示・資料','怪異・都市伝説'];
  function safeUrl(url) { try { const u=new URL(url); return u.protocol==='https:' ? u.href : null; } catch { return null; } }
  Promise.all([fetch('./mystery-news.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('news');return r.json();}),recordPagesReady]).then(([feed,pages])=>{
    staticPages=pages;
    if(!Array.isArray(feed.items))throw Error('format');
    const rows=feed.items.filter(x=>x.title&&x.summary&&x.source&&safeUrl(x.url)&&categories.includes(x.category)&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)).sort((a,b)=>b.date.localeCompare(a.date));
    $('mystery-news-updated').textContent= /^\d{4}-\d{2}-\d{2}$/.test(feed.checked_at)?'確認日 '+feed.checked_at.replace(/-/g,'/'): '';
    let filter='すべて';
    function renderNews(){
      for(const b of filterRoot.children){b.classList.toggle('active',b.textContent===filter);b.setAttribute('aria-pressed',String(b.textContent===filter));}
      const shown=rows.filter(x=>filter==='すべて'||x.category===filter).slice(0,12);
      newsList.replaceChildren();
      if(!shown.length){newsList.append(make('p','この分類で確認済みの情報はまだありません。'));return;}
      for(const entry of shown){
        const card=make('article',null,'news-card');
        card.append(make('small',entry.category+' ｜ '+(entry.date_label||entry.date)),make('h3',entry.title),make('p',entry.summary));
        const source=link('出典：'+entry.source+' ↗',safeUrl(entry.url));source.target='_blank';source.rel='noopener noreferrer';card.append(source);
        if(validId(entry.record))card.append(link('関連研究記録 →',path(entry.record)));
        newsList.append(card);
      }
    }
    for(const name of categories.filter(c=>c==='すべて'||rows.some(r=>r.category===c))){const b=make('button',name);b.type='button';b.onclick=()=>{filter=name;renderNews();};filterRoot.append(b);}
    renderNews();
  }).catch(()=>{newsList.replaceChildren(make('p','速報を読み込めませんでした。外部検索をご利用ください。'));});
})();

