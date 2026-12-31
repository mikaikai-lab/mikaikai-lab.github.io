// Offline, no network. Input = complete, screened source rows on stdin, never commit it.
// Source filters for withdrawal/hold and revision are applied before projecting the fields.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const hex=JSON.parse(readFileSync(new URL('../hexagrams.json',import.meta.url)));
const data=JSON.parse(readFileSync(0,'utf8'));
const dayLimit=Date.now()-7*86400000;
const clean=s=>s.normalize('NFKC').replace(/[\s・]/g,'').replace(/嶋/g,'島');
const risky=/[<>@]|https?:|[0-9]{5,}|自宅|最寄り|通学|学校|職場|住所|連絡先|部屋番号|電話|病院|個人宅|非公開|掲載不可|立入禁止/iu;
// Only pre-reviewed lines in public impressions. Edits withdraw the line automatically.
const reviewed=new Set([
  "00183eebfb8bd423e2eb664d0c2fb38c0b1388ec6711979fa91048fb40d0861f",
  "0bfa90a24574fea545b1143c7c6ec297c78b494e9d7e8103a0fd7502ba517d2b",
  "9b5c57e5e0df5cad6771e00f7751cb91d93460fc8fd735451f7ac1c49037ebeb",
  "eaa98b3f3a7fb1d156f8e41873dcf0b669d413e314d066e1bc69a32e996c8750",
  "dbe6bc46552415c3a6b994de3d73b2577d694a360ebd980ffdf58cbb8cfe1a74"
]);
const out=new Map();
const prefs='北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split(' ');
function category(s){
 if(/神社|大社|神宮|天満宮|天社|稲荷|神明|東照宮|拝殿|鳥居|奥宮|諏訪|社$/.test(s))return '神社';
 if(/寺|院|地蔵|観音|堂|御廟|塔|霊場|菩薩/.test(s))return '寺院・石仏';
 if(/自然|洞窟|海岸|淵|島$|水場|峠|灯台|公園|岩$|山$|石$/.test(s))return '自然';
 if(/古墳|記念|碑|史跡|墓|城$|橋$|塚$|藪知らず|黄泉|像/.test(s))return '史跡・伝承';
 if(/弁天|財天|水神|神$|権現|大明神|祠|弁財|境内|稲荷|唐門|賽の河原|合格の鐘/.test(s))return '信仰・境内';
}
for(const r of data){
 const {施設名:name,地域:pref,公開用感想:body}=r;
 if(!name||name.length>48||!prefs.includes(pref)||!/^影丸(?:[（(]AI[）)])?$/.test(r.占者)||!body||r.料理||r.mode||r.hidden)continue;
 if(/カフェ|川千家|飲食|食堂|レストラン|駐車場|クルーズ|ラーメン|うなぎ|鰻料理|老舗|旅館|ホテル|居酒屋|商店|食事処|踏切|漁港/.test(name+r.分類+body))continue;
 const cat=category(name)||category(r.分類||'');
 if(!cat)continue;
 const blocks=body.replace(/\r/g,'').split(/(?:^|\n)\s*🪷?\uFE0F?\s*梅花\s*心易記録/u).slice(1);
 for(const block of blocks){
  const lines=block.split('\n').map(x=>x.trim());
  const val=re=>lines.find(x=>re.test(x))?.replace(re,'').trim()||'';
  if(!/^影丸(?:[（(]AI[）)])?$/.test(val(/^(?:📜️?)?\s*占者[：:]/u)))continue;
  const place=val(/^(?:📍️?)?\s*(?:参拝地|訪問地|参拝先)[：:]/u);
  const key=s=>clean(s).split('(')[0];
  if(!key(name)||!key(place)||!(clean(name).includes(key(place))||clean(place).includes(key(name))))continue;
  if(prefs.some(p=>p!==pref&&place.includes(p)))continue;
  const d=val(/^(?:🗓️?)?\s*(?:日付|参拝日|訪問日)[：:]/u).normalize('NFKC').match(/^(\d{4})[年/-](\d{1,2})[月/-](\d{1,2})日?$/);
  if(!d)continue;
  const day=[d[1],d[2].padStart(2,'0'),d[3].padStart(2,'0')].join('-');
  if(!Number.isFinite(Date.parse(day))||Date.parse(day)>dayLimit||new Date(day).toISOString().slice(0,10)!==day)continue;
  const gua=val(/^(?:🌌️?)?\s*(?:卦|本卦|得卦|卦名)[：:]/u).normalize('NFKC').split(/[\s(]/)[0].replace('剝','剥').replace('雷地予','雷地豫');
  if(!hex.includes(gua))continue;
  const label=/^(?:📖️?)?\s*(?:言葉|当時の言葉|影丸の言葉)[：:]/u;
  let j=lines.findIndex(l=>label.test(l));
  if(j<0)continue;
  let quote=lines[j++].replace(label,'').trim();
  while(lines[j]&&!/^(?:🎥|📍|🪷|🌌|📜|🗓|📖|👣|[─━—-]{3,}|記録映像|追記)/u.test(lines[j]))quote+='\n'+lines[j++];
  if(!quote||quote.length>150||risky.test(name+quote)||quote.split('\n').length>4)continue;
  if(blocks.length===1&&((r.本卦&&r.本卦!==gua)||(r.当時の言葉&&!quote.startsWith(r.当時の言葉.trim()))))continue;
  const id=createHash('sha256').update([pref,name,day].join('|')).digest('hex').slice(0,16);
  const v={id,name,pref,cat,day,gua,quote};
  // Public venue IDs only. Do not export review links, profile data or raw URLs.
  const key19=r.場所ID;
  if(typeof key19==='string'&&(/^cid:[1-9]\d{0,19}$/.test(key19)&&BigInt(key19.slice(4))<=18446744073709551615n||/^ChI[\w-]{14,120}$/.test(key19)))v.mapKey=key19;
  if(blocks.length===1&&hex.includes(r.之卦))v.change=r.之卦;
  const video=r.動画URL?.match(/^https:\/\/(?:youtu\.be\/|(?:www\.)?youtube\.com\/(?:watch\?v=|shorts\/|live\/))([\w-]{11})(?:[?&].*)?$/);
  const line=lines.slice(j).find(t=>t&&!risky.test(t)&&reviewed.has(createHash('sha256').update([pref,name,day,t].join('|')).digest('hex')));
  if(line)v.note=line;
  if(video){
    v.video=video[1];
    const u=new URL(r.動画URL),t=u.searchParams.get('t')||u.searchParams.get('start')||'';
    const m=t.match(/^(?:(\d+)h)?(?:(\d+)m)?(\d+)s?$/);
    if(m){const s=3600*Number(m[1]||0)+60*Number(m[2]||0)+Number(m[3]);if(s>0&&s<=86400)v.second=s}
  }
  if(out.has(id)&&JSON.stringify(out.get(id))!==JSON.stringify(v))throw Error('conflicting visit');
  out.set(id,v);
 }
}
console.log(JSON.stringify([...out.values()].sort((a,b)=>b.day.localeCompare(a.day)||a.id.localeCompare(b.id))));
