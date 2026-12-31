(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const make=(tag,t,cls)=>{const e=document.createElement(tag);if(t!=null)e.textContent=t;if(cls)e.className=cls;return e};
  const btn=(t,fn)=>{const b=make('button',t);b.type='button';b.onclick=fn;return b};
  const link=(t,h)=>{const a=make('a',t);a.href=h;return a};
  const read=async path=>{const r=await fetch(path,{cache:'no-cache'});if(!r.ok)throw Error(path);return r.json()};
  const jump=e=>e.scrollIntoView({block:'start'});
  const distinct=xs=>[...new Set(xs)];
  const norm=s=>s.normalize('NFKC').toLowerCase().trim().replace(/\s/g,'');
  const label=(xs,k)=>distinct(xs.map(v=>v[k])).length;
  const article=id=>'./records/'+id+'/';
  const attach=(p,...xs)=>xs.forEach(x=>p.append(x,'　'));
  const sessionKey='mikaikai-read-v2';
  let seen=new Set();
  try{seen=new Set(JSON.parse(localStorage.getItem(sessionKey)||'[]').filter(x=>/^[a-f0-9]{16}$/.test(x)))}catch{}
  function badge(id){
    if(id)seen.add(id);
    try{if(id)localStorage.setItem(sessionKey,JSON.stringify([...seen]))}catch{}
    const n=seen.size;
    $('field-badge').textContent='巡礼記録を開いた数　'+n+'　／　'+(n>=30?'巡礼の語り部':n>=10?'伝承調査員':n>=3?'現地資料研究員':'見習い研究員');
  }
  badge();
  $('badge-clear').onclick=()=>{seen.clear();try{localStorage.removeItem(sessionKey)}catch{}badge()};
  // The SDK is shared with the existing sign-in flow. No tokens are persisted here.
  let supply;
  const edition=new Promise(resolve=>{supply=resolve;setTimeout(()=>resolve(null),13000)});
  const status=$('route-status');
  const fallback=setTimeout(()=>{status.textContent='集計を取得できません。記事はログインなしで読めます。'},12000);
  window.startRouteBallot=db=>{
    db.from('research_field_editions').select('entries,checked_at').eq('slot','journey').maybeSingle()
      .then(r=>supply(r.data),()=>supply(null));
    const options=[['fuji','品川の富士塚',13],['road','旧東海道の供養塔',14],['stone','将門塚の伝承',15]];
    const routes={
      fuji:['羽田神社の富士塚','品川と羽田では、山頂へ至る道に何を残したのか。','大田区','https://www.city.ota.tokyo.jp/shisetsu/rekishi/koujiya_haneda/fujiduka.html'],
      road:['浜川橋（なみだ橋）','鈴ヶ森へ向かう道の別れを、橋の名はどう伝えたのか。','しながわ観光協会・PDF','https://shinagawa-kanko.or.jp/wp-content/uploads/2018/03/flowergreen.pdf#page=1'],
      stone:['神田明神の神幸祭','将門塚の話と、平将門命をまつる祭りを比べてみたい。','神田明神','https://www.kandamyoujin.or.jp/event/detail/?id=63']
    };
    let seq=0,busy=false,user=null,choice=null;
    async function update(note=''){
      const version=++seq;
      try{
        const [t,m]=await Promise.all([db.rpc('research_route_totals'),user?db.from('research_route_votes').select('choice').eq('voter',user).maybeSingle():null]);
        if(version!==seq)return;
        if(t.error||m?.error||t.data?.length!==3)throw Error();
        choice=m?.data?.choice;
        const counts=Object.fromEntries(t.data.map(x=>[x.choice,x.votes]));
        $('route-set').replaceChildren(...options.map(([key,name,n])=>{
          const box=make('div'),b=btn((choice===key?'選択中':'投票する')+'　'+counts[key]+'票',()=>vote(key));
          b.disabled=!user||choice===key;
          b.setAttribute('aria-pressed',String(choice===key));b.setAttribute('aria-label',name+' '+b.textContent);
          const [place,prompt,source,url]=routes[key];
          box.append(link(name,article('FILE-0000'+n)),make('h3',place),make('p',prompt),link('資料　'+source+' ↗',url),b);return box;
        }));
        status.textContent=note||(user?'候補を選んでください。':'ログインすると投票できます。');
      }catch{if(version===seq)status.textContent='集計を取得できません。投票前に再読み込みしてください。'}
      finally{clearTimeout(fallback)}
    }
    async function vote(key){
      if(!user||busy)return;
      busy=true;const voter=user;status.textContent='投票を保存中…';
      try{
        const {error}=await db.from('research_route_votes').upsert({voter,choice:key},{onConflict:'voter'});
        if(error)throw error;
        if(user===voter)await update('投票を保存しました。');
      }catch{status.textContent='保存を確認できません。再読み込みして選択中の候補を確認してください。'}
      finally{busy=false}
    }
    db.auth.onAuthStateChange((event,s)=>{
      const id=s?.user?.id||null;
      if(event==='INITIAL_SESSION'||id!==user){user=id;setTimeout(()=>update(),0)}
    });
  };
  const records=archiveReady.then(rows=>rows.filter(r=>!r.sample&&/^FILE-\d{6}$/.test(r.id)));
  Promise.all([records,read('./research-log.json')]).then(([rows,log])=>{
    const known=new Map(rows.map(r=>[r.id,r]));
    const notes=log.journal.filter(j=>known.has(j.record));
    $('journal-notes').replaceChildren(...notes.slice(0,2).map(j=>{
      const note=make('div');note.append(make('small',j.date+'　／　AI主任研究員'),make('h3',j.title),make('p',j.text),link('調査記事へ →',article(j.record)));return note;
    }));
    const groups=['怪異年表','世界の謎','伝承の比較','調査状況','調査依頼','訂正履歴','過去の日誌'];
    function register(mode){
      const list=make('ol');
      const add=(text,id)=>{const li=make('li',text+'　');if(known.has(id))li.append(link(known.get(id).title,article(id)));list.append(li)};
      if(mode===0)log.timeline.forEach(([year,title,id])=>add(year+'年　'+title,id));
      if(mode===1||mode===2)rows.filter(r=>r.themes?.includes(mode===1?'海外':'比較')).forEach(r=>add(r.classification,r.id));
      if(mode===3)rows.forEach(r=>add((r.stage||'公開済み')+'　'+r.classification,r.id));
      if(mode===4)log.requests.forEach(r=>add(r.stage+'　'+r.topic,r.record));
      if(mode===5){log.corrections.forEach(r=>add(r.date+'　'+r.text,r.record));rows.forEach(r=>r.corrections?.forEach(c=>add(c,r.id)))}
      if(mode===6)notes.forEach(r=>add(r.date+'　'+r.text,r.record));
      for(const [i,b] of [...$('lab-scope').children].entries())b.setAttribute('aria-pressed',String(i===mode));
      $('lab-register').replaceChildren(list.childElementCount?list:make('p','公開された記録はまだありません。'));
      if(mode===4)$('lab-register').append(link('調査を依頼する','#research-requests'));
    }
    groups.forEach((name,i)=>$('lab-scope').append(btn(name,()=>register(i))));register(0);
  }).catch(()=>{$('lab-register').textContent='日誌を読み込めませんでした。'});
  const controls=['query','pref','cat','year','gua','stage'].map(id=>$('field-'+id));
  const [query,pref,category,year,gua,stage]=controls;
  const reset=()=>controls.forEach(e=>e.value='');
  const filters=$('field-count');
  const result=$('field-detail');
  const reflections={
    'FILE-000019':'影丸の「境を越える」を私は、竹やぶの中へ進むことではなく、伝説の表側から語り手の工夫へ目を向けることと読んだ。どこから先を想像に委ねたのだろう。',
    'FILE-000020':'影丸は暗さの中に残る火を語った。岩で道を閉ざす話と並べると、通り道を閉じても記憶を残すことはできる、という読み方が生まれる。',
    'FILE-000022':'二つの記録を古い順に読むと、道が生まれるという言葉から、流れに身を委ねるという言葉へ移っていく。参拝の日に見た水の様子も、いつか聞いてみたい。',
    'FILE-000027':'三つの言葉の中で、私なら「見守る」に注目する。鳥の繁殖地を調べる人が、距離をとって観察するという行動にも通じるからだ。',
    'FILE-000021':'旅の試練という言葉を読むと、石の前を何度も通る地元の人と、初めて訪れる旅人で、狐の話の受け止め方が違うのか気になる。'
  };
  const talks={
    'FILE-000019':['藪を前にして足を止めることも、ひとつの決断になる。','では、引き返した人の話はなぜ残りにくいのだろう。入った人だけを伝えると、聞き手には危険が大きく映るかもしれない。'],
    'FILE-000020':['石は行く手をふさぐ。けれど、石のこちら側にも道は続く。','ここを入口と呼ぶか、帰ってきた場所と呼ぶか。二つの名札を並べて、どちらに目がいくか試したい。'],
    'FILE-000022':['川の流れに沿う者も、逆らってさかのぼる者も、同じ水を見ている。','黄船の物語を川上と川下から書き分けたら、旅の目的まで違って読めそうだ。'],
    'FILE-000027':['鳥を待つ日は、鳥のいない空にも目が向くものだ。','不在の記録にも意味がある。日付と時間、観察した長さがあれば、次の観察と比較できるからね。'],
    'FILE-000021':['その土地を離れても、旅の記憶は石のように残る。','石そのものの姿と、狐の話のどちらを先に思い出すか。語り継がれるものの違いを聞いてみたい。'],
    'FILE-000023':['昨日の自分と今日の自分。背くらべの相手は、目に見える人ばかりとは限らない。','そんな読み方なら、大人になってから同じ石に戻った人が記憶している高さを聞きたい。'],
    'FILE-000024':['沈むのを待つ間、胸に浮かぶものがある。','結果を見る前に、浮かんだ言葉を一つだけ書いておいたらどうだろう。結果に合わせて記憶が変わる可能性を検討できる。'],
    'FILE-000025':['人を運んだ馬と、人を連れ去る馬。手綱はどちらの手にあったのだろう。','手綱という視点は面白い。土地ごとの類話で、馬の背に乗る理由と降りる場面を探してみよう。'],
    'FILE-000028':['門の飾りは、通る人を見送る顔にもなる。','近づく時と、門を出て振り返る時。両方から見える模様の違いが、手がかりになりそうだ。']
  };
  const editionReady=Promise.all([records,edition,read('./hexagrams.json')]);
  editionReady.then(([rows,batch,hex])=>{
    if(!batch?.entries?.length)throw Error('edition');
    const field=rows.filter(r=>r.field);
    const rowsByKey=new Map(field.map(r=>[r.fieldPref+r.field,r]));
    const visits=batch.entries.filter(v=>/^[a-f0-9]{16}$/.test(v.id)&&hex.includes(v.gua)&&v.name&&v.quote).map(v=>({...v,key:v.pref+v.name,year:v.day.slice(0,4),record:rowsByKey.get(v.pref+v.name)}));
    if(!visits.length)throw Error('empty');
    const byPlace=new Map();
    for(const v of visits){if(!byPlace.has(v.key))byPlace.set(v.key,[]);byPlace.get(v.key).push(v)}
    const byGua=g=>visits.filter(v=>v.gua===g);
    const counts=xs=>{const t=new Map();for(const x of xs)t.set(x,(t.get(x)||0)+1);return [...t.entries()].sort((a,b)=>b[1]-a[1])};
    const stats=$('field-stats');stats.className='field-stats';
    stats.replaceChildren(...[[byPlace.size,'巡礼地点'],[visits.length,'訪問記録'],[label(visits,'pref'),'都道府県'],[label(visits,'gua')+' / 64','記録された本卦']].map(([n,t])=>{const box=make('div');box.append(make('strong',n),make('small',t));return box}));
    const opts=(e,a)=>a.forEach(v=>{const o=make('option',v);o.value=v;e.append(o)});
    opts(pref,distinct(visits.map(v=>v.pref)).sort((a,b)=>a.localeCompare(b,'ja')));
    opts(category,distinct(visits.map(v=>v.cat)));opts(year,distinct(visits.map(v=>v.year)));opts(gua,hex);
    let matches=[],selected,limit=8;
    const jumpTo=v=>{
      const dest='#trail-'+v.id;
      if(location.hash===dest)show(v,true);
      else location.hash=dest;
    };
    function list(){
      $('field-list').replaceChildren(...matches.slice(0,limit).map(v=>{
        const b=btn(v.name,()=>jumpTo(v));b.append(make('small',v.pref+' · '+v.day+' · '+v.gua+(v.record?'　資料あり':'')));
        b.dataset.visit=v.id;b.setAttribute('aria-pressed',String(v.id===selected));return b;
      }));
      $('field-more').hidden=matches.length<=limit;
    }
    function show(v,move=false){
      selected=v.id;
      for(const b of $('field-list').children)b.setAttribute('aria-pressed',String(b.dataset.visit===v.id));
      const all=byPlace.get(v.key),r=v.record;
      result.replaceChildren(make('small',v.pref+'　/　'+v.cat+'　/　'+(r?'資料あり':'資料調査待ち'),'field-label'),make('h3',v.name));
      if(all.length>1)result.append(make('small','同じ場所の記録 '+all.length+'件。選択した訪問を先頭に表示。'));
      for(const x of [v,...all.filter(o=>o!==v)]){
        const div=make('div',null,'reading');
        div.append(make('small',x.day+'　影丸（AI）　'),make('strong',x.gua+(x.change?' → '+x.change:'')),make('blockquote',x.quote));
        if(x.video)div.append(link('訪問時の動画 ↗','https://youtu.be/'+x.video));
        result.append(div);
      }
      if(r&&reflections[r.id])result.append(make('small','影丸の記録に寄せて　／　AI主任研究員の後日談'),make('p',reflections[r.id]));
      if(v.note)result.append(make('small','ポーク河西の記録（本人の感想）'),make('p',v.note));
      if(r){
        result.append(make('strong',r.title),make('p',r.summary));
        const thought=r.body.split('【AI主任研究員の考察】')[1];
        if(thought)result.append(make('small','AI主任研究員の考察　／　後日の解釈'),make('p',thought));
        if(talks[r.id]){
          const d=make('details');
          d.append(make('summary','影丸と主任の対談を読む'),make('small','2026年12月31日にAIが構成した創作対談です。訪問時の原文は上の引用部分です。'),make('p','影丸（AI）　'+talks[r.id][0]),make('p','AI主任研究員　'+talks[r.id][1]));
          result.append(d);
        }
        attach(result,link('資料と記事を読む →',article(r.id)),link('記事の仮説・討論へ','#'+r.id));
        result.append(btn('研究討論室を開く',()=>{
          if(!$(r.id)){const q=$('search');q.value='';document.querySelector('#filters button')?.click()}
          if(!$(r.id)){location.hash=r.id;return}
          $(r.id).querySelector('[data-research-discuss]')?.click();
        }));
      }else{
        result.append(make('p','この場所の伝承は資料を照合中です。地元の史料や別の呼び名を知っていたら、調査依頼に地名と一緒にお寄せください。'),link('調査依頼へ','#research-requests'));
      }
      const more=make('div',null,'field-actions');
      more.append(btn('同じ卦を探す（'+byGua(v.gua).length+'件）',()=>{reset();gua.value=v.gua;filter();jump(pref)}),
        btn('同じ地域を見る',()=>{reset();pref.value=v.pref;filter();jump(pref)}),link('この訪問のリンク','#trail-'+v.id));
      result.append(more);
      const topics=r?.themes||[];
      const nearby=field.filter(f=>f!==r&&f.themes?.some(t=>topics.includes(t)));
      if(nearby.length){
        const s=make('p','共通するテーマ　');
        for(const f of nearby.slice(0,4))attach(s,link(f.field,'#field-'+f.id));
        result.append(s);
      }
      const a=link('総合HPで'+v.pref+'の足跡を見る ↗','https://poke-kawanishi-time.jokeystork128.chatgpt.site/#map/'+encodeURIComponent(v.pref));
      a.rel='noreferrer';result.append(a);
      if(move){badge(v.id);result.focus({preventScroll:true});jump(result)}
    }
    function filter(){
      const q=norm(query.value); limit=8;
      matches=visits.filter(v=>(!pref.value||v.pref===pref.value)&&(!category.value||v.cat===category.value)&&(!year.value||v.year===year.value)&&(!gua.value||v.gua===gua.value)
        &&(!q||norm([v.name,v.pref,v.gua,v.quote,v.note,v.record?.title,v.record?.themes?.join(' '),v.record?.summary].join(' ')).includes(q))
        &&(!stage.value||(stage.value==='資料あり'?!!v.record:stage.value==='ポークの感想あり'?!!v.note:stage.value==='再訪あり'?byPlace.get(v.key).length>1:!v.record)));
      matches.sort((a,b)=>Number(!!b.record)-Number(!!a.record));
      filters.textContent=label(matches,'key')+'地点・'+matches.length+'件　／　資料のある記録を優先　／　最終照合 '+new Date(batch.checked_at).toLocaleDateString('ja-JP',{timeZone:'Asia/Tokyo'});
      if(matches.length)show(matches[0]);else result.replaceChildren(make('p','一致する記録はありません。条件を減らしてお試しください。'));
      list();
      window.dispatchEvent(new CustomEvent('field-filter',{detail:distinct(matches.map(v=>v.record?.id).filter(Boolean))}));
    }
    controls.forEach(c=>c.addEventListener(c===query?'input':'change',filter));
    $('field-more').onclick=()=>{limit+=10;list();$('field-list').children[limit-10]?.focus()};
    $('field-reset').onclick=()=>{reset();filter()};
    $('field-random').onclick=()=>{const a=matches.filter(v=>v.id!==selected);if(matches.length)jumpTo(a[Math.floor(Math.random()*a.length)]||matches[0])};
    const freq=counts(visits.map(v=>v.gua));
    $('hex-notes').textContent='最多の本卦　'+freq.filter(x=>x[1]===freq[0][1]).map(x=>x[0]).join('・')+'（'+freq[0][1]+'件）　／　未記録 '+(64-freq.length)+'卦';
    for(const g of hex){
      const a=byGua(g),b=btn(g,()=>{
        const notes=$('hex-notes');notes.replaceChildren(make('h3',g+'　'+a.length+'件'));
        if(!a.length){notes.append('まだこの卦の記録はありません。');return}
        const groups=key=>counts(a.map(v=>v[key])).map(([k,n])=>k+' '+n).join('、');
        notes.append(make('p',groups('pref')),make('p',groups('cat')));
        const repeat=label(a,'key'),areas=label(a,'pref');
        notes.append(make('p','AI主任研究員の比較メモ　'+(repeat===1?'この卦は今のところ一地点に限られ、土地どうしを比べるには次の記録を待ちたい。':(a.length>repeat?'再訪をまとめると'+repeat+'地点。訪問回数の多い場所が集計に与える影響を分けて見たい。':areas+'都道府県、'+repeat+'地点に記録がある。同じ言葉が繰り返されるか、場所の違いが表れるかを比べたい。'))));
        attach(notes,link('最初　'+a.at(-1).day+' '+a.at(-1).name,'#trail-'+a.at(-1).id),link('直近　'+a[0].day+' '+a[0].name,'#trail-'+a[0].id));
        notes.append(btn('この卦だけ表示',()=>{reset();gua.value=g;filter();jump(pref)}));jump(notes);
      });
      b.append(make('small',a.length?a.length+' 件':'未記録'));if(!a.length)b.className='empty';$('hex-grid').append(b);
    }
    function route(){
      const h=location.hash.slice(1);
      if(h==='hex-lab'){$('hex-lab').open=true;return}
      if(!/^(?:trail-[a-f0-9]{16}|field-FILE-\d{6})$/.test(h))return;
      const v=visits.find(v=>'trail-'+v.id===h||v.record&&'field-'+v.record.id===h);
      if(!v){result.textContent='この訪問は掲載を終了したか、現在照合中です。';jump(result);return}
      if(!matches.includes(v)){reset();filter()}
      limit=Math.max(limit,matches.indexOf(v)+1);list();show(v,true);
    }
    filter();window.addEventListener('hashchange',route);route();
  }).catch(()=>{
    $('field-stats').textContent='巡礼記録を現在取得できません。調査記事は下のリンクから読めます。';
    for(const e of [...controls,$('field-reset'),$('field-random')])e.disabled=true;
    $('hex-notes').textContent='記録を読み込めませんでした。時間をおいて再度お試しください。';
    if(location.hash.startsWith('#field-')||location.hash.startsWith('#trail-'))jump(result);
  });
})();
