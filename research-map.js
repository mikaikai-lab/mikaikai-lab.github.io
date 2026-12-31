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
    area.textContent = place.area;
    const title = document.createElement('h3');
    title.append(recordLink(record, place.name));
    const summary = document.createElement('p');
    summary.textContent = record.summary;
    info.append(area, title, summary);
    if(place.photo) card.append(photoFigure(place.photo),info);
    else {card.classList.add('plain-place');card.append(el('b',record.id.slice(-2)),info)}
    if(record.field) info.append(link("影丸の記録", "#field-"+record.id));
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
    summary.textContent = record.summary;

    const coordinates = new URLSearchParams({ api: '1', query: place.lat + ',' + place.lon });
    const links = document.createElement('div');
    links.className = 'field-map-popup-links';
    links.append(
      recordLink(record, '研究記録を読む'),
      link('Google マップで見る', 'https://www.google.com/maps/search/?' + coordinates),
    );
    panel.append(title);
    if(place.photo) panel.append(photoFigure(place.photo));
    if(record.field)links.append(link('影丸の記録','#field-'+record.id));
    panel.append(summary,links);
    return panel;
  }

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
  function render(){
    const rows=records.filter(r=>filter==='tokyo'?r.location.photo:filter==='visit'?allowed?.includes(r.id):true)
      .map(r=>({...r,km:near?distance(near,r.location):null}));
    if(near)rows.sort((a,b)=>a.km-b.km);
    list.replaceChildren(...rows.map(placeCard));list.scrollTop=0;
    feedback.textContent=(filter==='visit'?'巡礼録の絞り込みに一致する記事　':'')+rows.length+'地点'+(near?'　現在地からの直線距離順':'')+(filter==='visit'?'。座標を確認した記事に限ります。':'');
    for(const [id,key] of [['all','all'],['tokyo','tokyo'],['pilgrim','visit']])$('map-'+id).setAttribute('aria-pressed',String(filter===key));
    if(!L){status.textContent='背景地図を取得できません。地点一覧から記事を開けます。';return}
    if(!map){
      canvas.hidden=false;status.hidden=true;
      map=L.map(canvas,{scrollWheelZoom:false,minZoom:4,maxZoom:18,attributionControl:false});
      L.control.attribution({prefix:false}).addTo(map);
      const layer=L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png',{attribution:'<a href="https://maps.gsi.go.jp/development/ichiran.html">地理院タイル（国土地理院）</a>'});
      layer.on('load',()=>{status.hidden=!!canvas.querySelector('.leaflet-tile-loaded');status.textContent='地図を取得できない場合は地点一覧をご利用ください。'});
      layer.addTo(map);markers=L.layerGroup().addTo(map);
    }
    markers.clearLayers();
    const points=rows.map(r=>[r.location.lat,r.location.lon]);
    if(points.length)map.fitBounds(points,{padding:[25,25],maxZoom:15});
    rows.forEach((r,i)=>{
      const icon=L.divIcon({className:'field-map-pin',html:'<span aria-hidden="true">'+Number(r.id.slice(5))+'</span>',iconSize:[30,30],iconAnchor:[15,15],popupAnchor:[0,-13]});
      const m=L.marker(points[i],{icon,title:r.location.name}).addTo(markers);
      m.getElement()?.setAttribute('aria-label',r.location.name);
      m.bindPopup(()=>placePopup(r),{maxWidth:270});
    });
  }
  $('map-pilgrim').disabled=true;
  window.addEventListener('field-filter',e=>{allowed=e.detail;$('map-pilgrim').disabled=false;if(filter==='visit')render()});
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
  archiveReady.then(data=>{records=data.filter(r=>r.location&&Number.isFinite(r.location.lat)&&Number.isFinite(r.location.lon));render()});
})();
