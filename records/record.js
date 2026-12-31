(()=>{const root=document.documentElement, theme=document.getElementById('page-theme');function show(){theme.textContent=root.dataset.theme==='light'?'ダーク表示':'ライト表示'}show();theme.onclick=()=>{root.dataset.theme=root.dataset.theme==='light'?'dark':'light';try{localStorage.setItem('mikaikai-theme',root.dataset.theme)}catch{}show()};const share=document.getElementById('share-page');if(!share)return;const url=document.querySelector('link[rel=canonical]').href;share.onclick=async()=>{const state=document.getElementById('share-status'),field=document.getElementById('share-url');try{if(navigator.share){await navigator.share({title:document.title,url});state.textContent='';return}}catch(e){if(e.name==='AbortError')return}try{await navigator.clipboard.writeText(url);state.textContent='コピーしました。'}catch{field.hidden=false;field.value=url;field.focus();field.select();state.textContent='URLを選択しました。コピーしてください。'}}})();

(() => {
  const id=location.pathname.match(/\/records\/(FILE-\d{6})\//)?.[1];
  const share=document.querySelector('article .share');
  if(!id||!share)return;
  const box=document.createElement('p');
  for(const [label,hash] of [['研究員手帳に記す','my-lab'],['相関図で見る','relations']]){
    const link=document.createElement('a');link.textContent=label+' →';
    link.href='../../?paper='+id+'#'+hash;box.append(link,'　');
  }
  share.before(box);
  try {
    const key='ml3-trail';
    if(localStorage.getItem('ml3-log')==='yes'){
      const a=JSON.parse(localStorage.getItem(key)||'[]');
      localStorage.setItem(key,JSON.stringify([id,...a.filter(x=>x!==id)].slice(0,80)));
    }
  }catch{}
})();
