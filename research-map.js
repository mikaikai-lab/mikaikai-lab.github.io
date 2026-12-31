(() => {
  'use strict';

  const canvas = document.getElementById('field-map-canvas');
  const list = document.getElementById('field-map-places');
  const status = document.getElementById('field-map-status');

  function link(label, url) {
    const anchor = document.createElement('a');
    anchor.textContent = label;
    anchor.href = url;
    return anchor;
  }

  function photoFigure(photo) {
    const figure = document.createElement('figure');
    figure.className = 'field-map-photo';
    const image = document.createElement('img');
    image.src = photo.src;
    image.alt = photo.alt;
    image.loading = 'lazy';
    image.decoding = 'async';

    const credit = document.createElement('figcaption');
    credit.append(
      '現地写真 ',
      link(photo.credit, photo.source),
      '（' + photo.year + '年） ',
      link(photo.license, photo.licenseUrl),
    );
    figure.append(image, credit);
    return figure;
  }

  function recordLink(record, label) {
    if(record.short||record.waiting)return link(label,record.waiting?'#'+record.id:'#field-'+record.id);
    const anchor = link(label, '#' + record.id);
    anchor.addEventListener('click', event => {
      if (location.hash === anchor.hash && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        revealResearchArticle();
      }
    });
    return anchor;
  }

  function placeCard(record) {
    const place = record.location;
    const card = document.createElement('li');
    card.className = 'field-map-place';
    const info = document.createElement('div');
    const area = document.createElement('small');
    area.textContent = place.area+(record.review?' ・ 調査メモ':'')+(!pin(record)?' ・ ピン未確定':'');
    const title = document.createElement('h3');
    title.append(recordLink(record, place.name));
    const summary = document.createElement('p');
    summary.textContent = record.short?record.title:record.summary;
    info.append(area, title, summary);
    if(record.picture)card.append(window.journeyPicture(record.picture),info);
    else if(place.photo) card.append(photoFigure(place.photo),info);
    else {card.classList.add('plain-place');card.append(el('b',record.waiting?'…':record.short?'旅'+Number(record.id.slice(5)):record.id.slice(-2)),info)}
    if(record.field&&!record.short&&!record.waiting&&record.url)info.append(link('影丸の記録','#field-'+record.id),'　');
    if(record.url)info.append(out('地図・写真 ↗',record.url),'　');
    if(pin(record)&&L){const b=el('button','ピンを見る');b.type='button';b.onclick=()=>focusMap(record);info.append(b)}
    if(record.point){const p=el('small','位置資料　');p.append(out(record.point.via,record.point.source));info.append(p)}
    if(record.km!=null){const d=el('small','約'+record.km.toFixed(1)+' km　');d.className='km';info.prepend(d)}
    return card;
  }

  function placePopup(record) {
    const place = record.location;
    const panel = document.createElement('div');
    panel.className = 'field-map-popup';
    const title = document.createElement('h3');
    title.textContent = place.name;
    const summary = document.createElement('p');
    summary.textContent = record.short?record.title:record.summary;

    const coordinates = new URLSearchParams({ api: '1', query: place.lat + ',' + place.lon });
    const links = document.createElement('div');
    links.className = 'field-map-popup-links';
    links.append(
      recordLink(record, '研究記録を読む'),
      out('Google マップで見る',record.url||'https://www.google.com/maps/search/?' + coordinates),
    );
    panel.append(title);
    if(record.picture)panel.append(window.journeyPicture(record.picture));
    else if(place.photo) panel.append(photoFigure(place.photo));
    if(record.field&&!record.short&&record.url)links.append(link('影丸の記録','#field-'+record.id));
    panel.append(summary,links);
    return panel;
  }

  function out(t,url){const a=link(t,url);a.target='_blank';a.rel='noopener noreferrer';return a}
  const pin=r=>Number.isFinite(r.location.lat)&&Number.isFinite(r.location.lon);
  const el=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
  const $=id=>document.getElementById(id);
  const feedback=$('map-feedback');
  const L=window.L;
  let map,markers,allowed=null,filter='all',near=null,request=0,records=[];
  function distance([a,b],p){
    const rad=Math.PI/180;
    const h=Math.sin((p.lat-a)*rad/2)**2+Math.cos(a*rad)*Math.cos(p.lat*rad)*Math.sin((p.lon-b)*rad/2)**2;
    return 12742*Math.asin(Math.min(1,Math.sqrt(h)));
  }
  let current=[],directory=[],base=[],focused=null;
  function focusMap(r){
    if(!map||!pin(r))return;
    canvas.scrollIntoView({block:'center'});
    map.setView([r.location.lat,r.location.lon],16,{animate:false});
    L.popup({maxWidth:270,maxHeight:255}).setLatLng([r.location.lat,r.location.lon]).setContent(placePopup(r)).openOn(map);
  }
  function draw(){
    markers.clearLayers();
    // Merge neighbouring points at the current zoom and keep shared precincts selectable.
    const groups=[];
    for(const r of current){
      const pos=[r.location.lat,r.location.lon],pt=map.latLngToLayerPoint(pos);
      let g=groups.find(t=>t.pt.distanceTo(pt)<38);
      if(!g){g={pt,pos,items:[]};groups.push(g)}
      g.items.push(r);
    }
    for(const {pos,items} of groups){
      const count=items.length,r=items[0],title=count===1?r.location.name:count+'件の記録';
      const icon=L.divIcon({className:'field-map-pin '+(count>1?'cluster':r.field?'journey':'standard')+(count===1&&(r.picture||r.location.photo)?' with-photo':''),html:'<span aria-hidden="true">'+(count>1?count:r.field?'旅':'研')+'</span>',iconSize:[30,30],iconAnchor:[15,15],popupAnchor:[0,-13]});
      const m=L.marker(pos,{icon,title}).addTo(markers);
      m.getElement()?.setAttribute('aria-label',title);
      if(count===1)m.bindPopup(()=>placePopup(r),{maxWidth:270,maxHeight:250});
      else if(map.getZoom()<18&&items.some(x=>x.location.lat!==pos[0]||x.location.lon!==pos[1])){
        m.on('click',()=>map.fitBounds(items.map(x=>[x.location.lat,x.location.lon]),{padding:[30,30],maxZoom:18}));
      }else m.bindPopup(()=>{
        const box=el('div','この周辺の記録');box.className='field-map-popup';
        for(const row of items){const p=el('p','');p.append(recordLink(row,row.field||row.location.name));box.append(p)}
        return box;
      },{maxWidth:270,maxHeight:220});
    }
  }
  function render(){
    const fresh=new Map(directory.map(x=>[x.key,x]));
    records=base.map(x=>({...x,url:fresh.get(x.key)?.url}));
    for(const v of directory)if(v.id.startsWith('trail-'))records.push({...v,waiting:true,field:v.name,location:{name:v.name,area:v.pref},summary:'資料調査待ち'});
    const rows=records.filter(r=>{
      const image=r.picture||r.location.photo;
      if(filter==='tokyo')return image&&/^(東京都|品川区|千代田区)/.test(r.location.area);
      if(filter==='other')return !r.field;
      if(filter==='region')return allowedIds.includes(r.id);
      if(filter==='photos')return image;
      if(filter==='visit')return allowed?.includes(r.key);
      if(filter==='focus')return r.id===focused;
      return true;
    }).map(r=>({...r,km:near&&pin(r)?distance(near,r.location):null}));
    if(near)rows.sort((a,b)=>(a.km??Infinity)-(b.km??Infinity));
    current=rows.filter(pin);
    list.replaceChildren(...rows.map(placeCard));list.scrollTop=0;
    feedback.textContent=(filter==='visit'?'巡礼録と連動　':'')+rows.length+'件中 '+current.length+'件に位置情報あり ・ 写真 '+rows.filter(r=>r.picture||r.location.photo).length+'件'+(near?'　直線距離順（位置未確定は末尾）':'');
    for(const [id,key] of [['all','all'],['tokyo','tokyo'],['photos','photos'],['other','other'],['pilgrim','visit']])$('map-'+id).setAttribute('aria-pressed',String(filter===key));
    if(!L){status.textContent='背景地図を取得できません。地点一覧から記事を開けます。';return}
    if(!map){
      canvas.hidden=false;status.hidden=true;
      map=L.map(canvas,{scrollWheelZoom:false,minZoom:4,maxZoom:18,attributionControl:false});
      L.control.attribution({prefix:false}).addTo(map);
      const layer=L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png',{attribution:'<a href="https://maps.gsi.go.jp/development/ichiran.html">地理院タイル（国土地理院）</a>'});
      layer.on('load',()=>{status.hidden=!!canvas.querySelector('.leaflet-tile-loaded');status.textContent='地図を取得できない場合は地点一覧をご利用ください。'});
      layer.addTo(map);markers=L.layerGroup().addTo(map);map.on('zoomend',draw);
    }
    map.closePopup();
    const points=current.map(r=>[r.location.lat,r.location.lon]);
    if(points.length)map.fitBounds(points,{padding:[25,25],maxZoom:15,animate:false});
    else map.setView([36,138],5,{animate:false});
    draw();
  }
  window.addEventListener('field-places',e=>{directory=e.detail;if(base.length)render()});
  window.addEventListener('field-focus',e=>{focused=e.detail;filter='focus';render()});
  $('field-on-map').onclick=()=>{if(allowed){filter='visit';render()}};
  $('map-photos').onclick=()=>{filter='photos';render()};
  $('map-pilgrim').disabled=true;
  window.addEventListener('field-filter',e=>{allowed=e.detail;$('map-pilgrim').disabled=false;if(filter==='visit')render()});
  let allowedIds=[];
  window.addEventListener('town-map',e=>{allowedIds=e.detail;filter='region';render()});
  $('map-other').onclick=()=>{filter='other';render()};
  $('map-all').onclick=()=>{filter='all';render()};
  $('map-tokyo').onclick=()=>{filter='tokyo';render()};
  $('map-pilgrim').onclick=()=>{filter='visit';render()};
  $('map-near').onclick=()=>{
    const cur=++request;
    const fail=()=>{if(cur===request)feedback.textContent='現在地を取得できません。地域からも探せます。'};
    if(!navigator.geolocation)return fail();
    feedback.textContent='位置情報の許可を確認中…';
    navigator.geolocation.getCurrentPosition(p=>{if(cur!==request)return;near=[p.coords.latitude,p.coords.longitude];render()},fail,{enableHighAccuracy:false,timeout:8000});
  };
  $('map-clear').onclick=()=>{request++;near=null;render()};
  window.addEventListener('pagehide',()=>{request++;near=null;list.querySelectorAll('.km').forEach(e=>e.remove())});
  function makeGallery(files){
    const host=$('field-gallery'),grid=$('gallery-grid'),region=$('gallery-pref'),count=$('gallery-count');
    const works=files.filter(r=>r.picture||r.location.photo);
    const area=r=>r.fieldPref||(/^(千代田区|品川区)/.test(r.location.area)?'東京都':r.location.area);
    const read=r=>r.field?'#field-'+r.id:'#'+r.id;
    const places=[...new Set(works.map(area))].sort((a,b)=>a.localeCompare(b,'ja'));
    for(const t of places){const o=el('option',t);o.value=t;region.append(o)}
    let items=works,cursor=0;
    const viewer=$('photo-view');
    function enlarge(index){
      if(!items.length)return;
      cursor=(index+items.length)%items.length;
      const row=items[cursor],image=window.journeyPicture(row.picture||row.location.photo);
      image.querySelector('img').loading='eager';
      $('photo-name').textContent=(cursor+1)+' / '+items.length+'　'+(row.field||row.location.name);
      $('photo-focus').replaceChildren(image);
      $('photo-read').href=read(row);
      if(!viewer.open)viewer.showModal();
    }
    $('photo-prev').onclick=()=>enlarge(cursor-1);
    $('photo-next').onclick=()=>enlarge(cursor+1);
    $('photo-dismiss').onclick=$('photo-read').onclick=()=>viewer.close();
    viewer.addEventListener('keydown',e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();enlarge(cursor+(e.key==='ArrowLeft'?-1:1))}
    });
    window.addEventListener('hashchange',()=>{if(viewer.open)viewer.close()});
    function showImages(){
      items=works.filter(r=>!region.value||region.value===area(r));
      count.textContent=items.length+'枚';
      if(!host.open)return;
      grid.replaceChildren(...items.map((r,index)=>{
        const photo=r.picture||r.location.photo;
        const fig=window.journeyPicture(photo),a=fig.querySelector('a');
        a.href=read(r);a.target='_self';a.className='photo-target';
        a.append(el('strong',r.field||r.location.name),el('small',area(r)+'　／　'+r.title));
        const img=fig.querySelector('img');
        img.onerror=()=>{img.hidden=true;img.after(el('small','画像を読み込めません。提供者名から原典へ。'))};
        if(typeof viewer.showModal==='function'){
          const btn=el('button','拡大');btn.type='button';btn.className='photo-enlarge';
          btn.setAttribute('aria-label',photo.alt+'を拡大');btn.onclick=()=>enlarge(index);
          fig.append(btn);
        }
        return fig;
      }));
    }
    $('gallery-random').onclick=()=>{if(items.length)location.hash=read(items[Math.floor(Math.random()*items.length)])};
    region.addEventListener('change',showImages);
    host.addEventListener('toggle',showImages);
    function openGallery(){if(location.hash==='#field-gallery'){host.open=true;host.scrollIntoView({block:'start'})}}
    count.textContent=works.length+'枚';
    window.addEventListener('hashchange',openGallery);openGallery();
  }
  window.fieldBook.then(({rows,notes,photos})=>{
    const files=rows.filter(r=>r.location&&pin(r)).map(r=>({...r,key:r.fieldPref+r.field,picture:photos[r.id]}));
    base=[...files,...notes.filter(n=>!files.some(x=>x.key===n.fieldPref+n.field)).map(n=>({...n,key:n.fieldPref+n.field,short:true,picture:photos[n.id],location:{...n.point,name:n.field,area:n.fieldPref+(n.point&&n.point.area!=='周辺'?' ・ '+n.point.area:'')}}))];
    render();makeGallery(base);
  }).catch(()=>{status.hidden=false;status.textContent='地図を読み込めませんでした。巡礼録からも地図を開けます。'});
})();
