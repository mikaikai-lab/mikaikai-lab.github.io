(() => {
'use strict';
const $=id=>document.getElementById(id), desk=$('desk'), lab=$('lab3');
if(!desk)return;
const E=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x};
function box(cls,...xs){const b=E('div',null,cls);b.append(...xs);return b}
const row=(...xs)=>box('v3row',...xs),grid=(...xs)=>box('v3grid',...xs);
const p=t=>E('p',t),h=t=>E('h3',t),dim=t=>E('p',t,'dim'),over=t=>E('div',t,'over');
function a(t,url){const v=E('a',t);v.href=url;if(/^https:/.test(url))v.rel='noreferrer noopener';return v}
const b=(t,fn)=>{const v=E('button',t);v.type='button';v.onclick=fn;return v};
const fold=(t,...xs)=>{const e=E('details');e.append(E('summary',t),...xs);return e};
const label=(t,x)=>{const l=E('label',t);l.append(x);return l};
function select(items,init=''){const s=E('select');items.forEach(x=>{let [id,title]=Array.isArray(x)?x:[x,x];s.add(new Option(title,id))});if(init!=='')s.value=init;return s}
const input=(ph,type='search')=>{const el=E('input');el.type=type;el.placeholder=ph;return el};
const uniq=x=>Array.from(new Set(x)),home='https://poke-kawanishi-time.jokeystork128.chatgpt.site/';
const onDay=n=>new Date(n*86400000).toISOString().slice(0,10);
const dayNo=()=>Math.floor((Date.now()+32400000)/86400000);
const jst=()=>onDay(dayNo());
const file=n=>'FILE-'+String(n).padStart(6,'0');
const roomIds=['tonight','relations','my-town','kagemaru','life','radio','stories','my-lab'];
const pref='北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split(' ');
const topics='心霊 奇夢 予知 正夢 UFO 偶然 不思議な音 都市伝説 家族の昔話 写真 直感'.split(' ');
const all=[['','すべて']];
const read=r=>r.id.startsWith('NOTE')?'#field-'+r.id:'./records/'+r.id+'/';
const trail=v=>a(v.day+'　'+v.name+'　'+v.gua,'#trail-'+v.id);
const photo=r=>photos[r.id]||r.location?.photo;
const pick=(xs,k=dayNo())=>xs.length?xs[k%xs.length]:null;
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/\s/g,'');
const get=(key,f)=>{try{return JSON.parse(localStorage.getItem('ml3-'+key)??'null')??f}catch{return f}};
function put(key,v){try{localStorage.setItem('ml3-'+key,JSON.stringify(v));return true}catch{return false}}
function logging(){try{return localStorage.getItem('ml3-log')==='yes'}catch{return false}}
function seen(id){if(logging()&&lookup.has(id))put('trail',[id,...get('trail',[]).filter(k=>k!==id)].slice(0,80))}
const count=(xs,fn)=>{const m=new Map();xs.forEach(x=>{const k=fn(x);m.set(k,(m.get(k)||0)+1)});return [...m].sort((a,b)=>b[1]-a[1])};
let rows=[],notes=[],photos={},visits=[],hex=[],papers=[],lookup=new Map(),seedLines=()=>[],db,uid,stats,user,version=0,ready=false,stopSound=()=>{},extra={},room='',journeyReady=false;
let paperId=new URLSearchParams(location.search).get('paper'),channel,focus,activeRegion='',activeGua='';
const go=id=>{if(location.hash==='#'+id)render(id,true);else location.hash=id};
const choose=r=>{paperId=r.id;go('my-lab')};
async function rpc(op,p={}){
 if(!db)throw Error();
 const {data,error}=await db.rpc('research_v3',{op,p});
 if(error)throw error;
 return data;
}
async function connect(v){
 const owner=uid;
 // Only switch after installation, moderation, migration of prior submissions and policy checks.
 const dedicatedStorage=false;
 const result=dedicatedStorage?await Promise.allSettled([rpc('report'),owner?rpc('mine'):null]):await Promise.allSettled([community(owner),owner?(async()=>{
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('mikaikai-card-'+owner));
  return {number:Array.from(new Uint8Array(bytes).slice(0,5),n=>n.toString(16).padStart(2,'0')).join(''),published:0}
 })():null]);
 if(v!==version)return;
 stats=result[0].value;user=result[1].value;if(user&&stats?.community)user.votes=stats.participated||0;
 if(room==='tonight')render(room);
 else if(['stories','my-lab'].includes(room)&&!desk.querySelector('textarea:focus')&&!desk.querySelector('[data-dirty]'))render(room);
}
const cluster=[
 ['霊的存在','気配|幽霊|心霊|金縛り|魂|霊神|お化け',[1,20,3],'気配を感じた瞬間と、誰かだと判断した瞬間に間はあった？',[6,1,10]],
 ['妖怪','狐|妖怪|龍|蛇|天狗|鬼|河童|変化|化け',[4,21,25],'土地が変わっても語り継がれるのは姿と役割のどちら？',[3,0,2]],
 ['呪術','まじない|呪|祈|守り|結界|雨乞|縁結|厄',[2,28,24],'願いの前後で変わったのは、周囲の出来事か行動の選び方か。',[5,1,11]],
 ['未確認生物','未確認生物|怪獣|謎の生物|UMA|人魚|白蛇|河童',[25,4,17],'伝説の生き物を追うとき、足跡と名前のどちらが先に残る？',[1,8,4]],
 ['宇宙','UFO|宇宙|星|空の光|火球|天文|未確認飛行|夜空',[7,18,17],'同じ光を別の場所から見た記録はある？',[3,7,5]],
 ['人間','直感|体験|第六感|心理|意識|偶然|恐怖|怖|音',[6,5,3],'当たった回数を覚えているなら、外れた回数も記録できる？',[10,9,2]],
 ['死後','死後|黄泉|供養|地蔵|閻魔|墓|冥界|葬',[20,14,5],'別れの物語で引き返せる場所はどこまでだろう。',[0,7,8]],
 ['時間','時間|並行|未来|過去|再訪|時刻|予知|正夢|時計',[24,27,26],'一度目と二度目で変わったのは風景か、見た人の記憶か。',[10,4,11]],
 ['生命','老い|不老|命|生命|生物|動物|昆虫|鳥|菌|微生物',[8,9,27],'体の一部が入れ替わっても、同じ自分と呼べるのはなぜ？',[5,6,3]],
 ['AI','AI|人工知能|機械|知能|コピー|ロボット',[5,6,10],'同じ記憶を持つ二つの知性は、別々の体験をした後も同じ人？',[5,10,8]],
 ['夢','夢|眠|寝|正夢|予知|無意識',[10,1,6],'目覚めた直後のメモと翌日の説明を比べると何が増えた？',[0,5,7]],
 ['古代文明','古代|遺跡|古墳|縄文|建物|古代文明|発掘|神話|古事記',[29,20,28],'残された痕跡と、後の人が補った形はどこで分かれる？',[7,2,6]]
];
const concepts=['予知夢','第六感','集合的無意識','時間の概念','並行世界'];
const branch=[10,5,5,7,7];
const textOf=r=>[r.title,r.summary,r.field,r.fieldPref,r.point?.area,r.location?.area,...(r.themes||[])].join(' ');
const matches=(r,i)=>cluster[i][2].includes(Number(r.id.split('-')[1]))&&r.id.startsWith('FILE')||new RegExp(cluster[i][1],'i').test(textOf(r));
function rankTopics(t){return cluster.map((x,i)=>[i,(t.match(new RegExp(x[1],'gi'))||[]).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).map(x=>x[0])}
const byNum=n=>lookup.get(file(n));
const fieldList=()=>papers.filter(r=>r.field);
const listOf=rs=>box('vlist',...rs.map(r=>a((r.review?'調査メモ　':'')+r.title+(r.field?'　／ '+r.field:''),read(r))));
function copy(text,title){
 const out=E('textarea');out.readOnly=true;out.value=text;out.hidden=true;
 const msg=E('small');msg.role='status';
 return row(b(title,async()=>{try{await navigator.clipboard.writeText(text);msg.textContent='コピーしました'}catch{out.hidden=false;out.select();msg.textContent='選択した文章をコピーしてください'}}),msg,out);
}
// Additional exchanges are composed from editorial prompts. No visit quotation is altered.
const closing={"NOTE-001":["灯りの列の最後に、振り返る人を描きたい。","背中の先には商店街が見えるはずだ。二つの景色が一枚になるね。"],
"NOTE-002":["祠が消えたら、名前のほうが道しるべになるのか。","「跡」を消さずに地図を重ねれば、今ここにあるものまで見えてくる。"],
"NOTE-003":["収穫の前なら、たった一粒をどう数える？","一食の端にも、来年の田にもなる。どの季節に聞くかで答えが変わるね。"],
"NOTE-004":["あの丘の向こうも、誰かにとっては北野なのか。","方角から来た名か、迎えた先の名か。まず近所の古い呼び方を聞いてみたい。"],
"NOTE-005":["山の人が思う海は、どんな色だろう。","この社を勧請した人が分かれば、海へ通じた道を一本描けるかもしれない。"],
"NOTE-006":["貸したお椀が一つ足りなかったら、話の結末は変わるね。","椀貸しの別の話と比べよう。ここの地蔵に重ねるのは、そのあとだ。"],
"NOTE-007":["二つの名を呼ぶとき、息継ぎはどこでする？","祭礼のお知らせに残る表記も集めたい。地元の人が呼ぶ順番まで知りたいな。"],
"NOTE-008":["閻魔さまに旅の荷物を見せるなら何を出す？","道中記かな。休み場でどんな心配をしていたかが一番よく分かるから。"],
"NOTE-009":["見えない日の富士にも、同じ方角を向くのかな。","晴れた日の絵図と、曇った日の旅日記を一組にしたくなるね。"],
"NOTE-010":["山王様の「様」までが、地名のように聞こえる。","親しみのある呼び名ほど公文書から漏れそうだ。商店街の古い案内にも当たりたい。"],
"NOTE-011":["同じ境内にいたら、始まりも同じと思ってしまいそう。","稲荷の方に限った棟札や案内を探そう。日枝神社の由緒だけでは決められない。"],
"NOTE-012":["塔の名を隠して、刻まれた姿だけ見たら？","庚申と帝釈天のどちらを先に思うか。文字と像を分けて読もう。"],
"NOTE-013":["願いを言った日と、道場が開いた日。どちらが誕生日かな。","弟子の時間を抜かすと、願いが建物になるまでの物語が抜け落ちるね。"],
"NOTE-014":["水が運ぶものの中に、森の名もあったのだろうか。","河口の形を時代順に並べよう。地形が動いて名だけ残った可能性も考えられる。"],
"NOTE-015":["馬の名を忘れても毛色を伝えられるのが面白い。","絵を見ないで毛色を説明し合ったら、何頭の違う馬が生まれるだろう。"],
"NOTE-016":["鯉を数える人と水を汲む人、最初の語り手はどっちかな。","お礼をした人物と、後から鯉を見た人を区別して読み返したい。"],
"NOTE-017":["お酉さんの日だけを地図にしたいな。","市が立つ場所も調べたい。同じ呼び方の社を混ぜないようにしよう。"],
"NOTE-018":["寺を移すとき、道順も一緒に持っていける？","昔の参詣者の出発点を残して、二つの道のりを比べてみよう。"],
"NOTE-019":["古い神の名を、誰が最後まで呼び続けたのかな。","改称を記した資料と、祭日の案内の日付が手掛かりになりそうだ。"],
"NOTE-020":["一寸法師なら、この路地も大通りだ。","その目の高さで想像したら、店先の仕掛けの主役が入れ替わりそう。"],
"NOTE-021":["列車が通り過ぎる間だけ、祈りもひと息つくのかな。","高架ができる前の一枚が欲しい。同じ場所がどれほど静かだったか考えたい。"],
"NOTE-022":["拍手の消えた舞台から、天河へ行く道を想像した。","芸の上達を願った時と、礼を言いに来た時。それぞれの記録を探したい。"],
"NOTE-023":["名前だけ頼りに旅をしたら、もう一方に着いたかもしれない。","古い行政区と近くの川を手掛かりに、候補を二列で残しておこう。"],
"NOTE-024":["三文字の一致は、どこまで頼れるだろう。","安養山と西福寺の組に、もう一つ独立した目印が欲しい。"],
"NOTE-025":["「御堂」とだけ書いて通じた相手がいたのだろうね。","書き手と読み手が共有した範囲を、前後の地名から絞ってみよう。"],
"NOTE-026":["歌を覚えた人には、別の場所が誕生の地かも。","歌が作られた地点と、後に石を建てた地点をそれぞれ確かめたい。"],
"NOTE-027":["奈良から届く春を、ここではいつ迎えたのかな。","祭りの日付に土地の季節が映っているか、二つの暦を並べたい。"],
"NOTE-028":["浜に打ち上がった日の潮は記されていないの？","日付が伝わらないからこそ、袖ヶ浦という場所の名の重さが分かるね。"],
"NOTE-029":["分けたあと、元の光は少し暗くなるのだろうか。","そのたとえを当時の人も使ったか、まずこの土地の勧請の記録を探そう。"],
"NOTE-030":["景観を描く人の筆が、小さな社で止まったのがいい。","道や建物だけの図と比べたら、その人が何を目印にしたか見えるかもしれない。"],
"NOTE-031":["鐘が鳴りやんだところまでを、町の輪郭にしてみたい。","季節や風で伸び縮みする町か。聴いた人の位置が鍵だね。"],
"NOTE-032":["お寺の最初の一行を神社で読むのは不思議だ。","語る側で始まり方が違うかもしれない。寺側の縁起とも照合しよう。"],
"NOTE-033":["姿より先に読経が届いたのか。","来福寺の伝承ではね。訪問先にも同じ由来があるかは改めて調べたい。"],
"NOTE-034":["像の顔よりも、作った人の手が気になる。","署名と制作年を確かめよう。同じ人物の別の像かもしれないから。"],
"NOTE-035":["名が石を呼んだのか、石が名を残したのか。","碑文谷の表記を古い順に拾えば、片方の説が苦しくなるかもしれない。"],
"NOTE-036":["二十七の額を台所に並べたら、ずいぶん長い献立になる。","時代ごとに火の扱いが変わっても残った願いを一つ探してみよう。"],
"NOTE-037":["五本目の道から来る人には、地蔵はどんな顔を見せる？","正面がどの道を向くか、古い写真でも見比べたい。"],
"NOTE-038":["橋の上で耳を澄ませたくなるね。","昔の川幅を地図から紙に写して、今の道幅と比べてみよう。"],
"NOTE-039":["二つの堂で、手を合わせる前に気づける違いはある？","屋根の印象だけで決めず、本尊と堂名が並ぶ境内図を探そう。"],
"NOTE-040":["落ちた屋根も、今は塔の一部として見えている。","元の高さを想像すると、地蔵の顔に差す光まで変わって見えるね。"],
"NOTE-041":["白菊がいちばんよく見えるのは、日が沈んだ直後かな。","夕景のどの色を言葉に残したか、昔の描写をいくつか並べたいな。"],
"NOTE-042":["西から入る私と、古い名で訪ねる人はどこで会う？","参道の向きと名前が変わった時期を分けて追うと交点が見つかりそうだ。"],
"NOTE-043":["地図の字が大きいほど、神様も大きく見えるね。","縮尺で文字は変わる。地図の凡例と、現地の社名の両方が要るね。"],
"NOTE-044":["鎮魂と禊で、川の音まで違って聞こえそうだ。","両方の名があると、同じ場所にたどり着く道も二つに増えるね。"],
"NOTE-045":["一本の木に道を尋ねることになったね。","樹種と古い所在地が分かれば、神社の名の揺れを補えるかもしれない。"],
"NOTE-046":["空から来る象なら、最初に見えたのは影かな。","その場面をどう描くかでも、法話を聞いた人の想像が分かれそうだ。"],
"NOTE-047":["四秒を声に出して数えると、暗い時間が長く感じる。","最初の一度を見逃した人でも、次の二度で合図だと分かるね。"],
"NOTE-048":["風がやんだ時間も、ここには残しておきたい。","静かな時にも手向けた人がいる。記録には、見物する側の距離も残そう。"],
"NOTE-049":["伝説そのものにも生まれた年があるのか。","少なくとも村が説の登場を説明する年はある。物語の舞台の年代とは分けておこう。"],
"NOTE-050":["蛙に見える角度を先に教わったら、もう蛙しか見えないよ。","名前を伏せた写真でも同じ輪郭を指すか。場所の確認ができたら試したいね。"],
"NOTE-051":["杉の間を抜けた先まで数える人は、何本と答えるかな。","二本が特に選ばれた理由を考えるには、背後の植生も手掛かりになりそうだ。"],
"NOTE-052":["湖から海へ。波の大きさが変わっても祈りは届く？","船に乗った人が伝えた名と、迎えた土地の呼び名を比べてみたい。"],
"NOTE-053":["一周して帰ると、出発した時とは違う場所に思える。","順路図を一枚だけ裏返してみよう。先頭で出会う町が変わるね。"],
"NOTE-054":["掌に載った一枚には、池の冷たさも移るだろうか。","御福銭が手渡されるまでの手順も、行事の記録から読み取れるね。"],
"NOTE-055":["大鳥居の影に昔の名が隠れているようだ。","鳥居の建立年より前の道案内で、目的地がどう書かれたか気になる。"],
"NOTE-056":["二文字を読めても、誰を呼べばいいかは分からない。","前後に刻まれた名と年月までそろって、初めて候補を比べられる。"],
"NOTE-057":["まっすぐな谷を見ていると、誰かが定規を当てた気がする。","地形図の線と、歩く人が感じる曲がり方を重ねたら面白そうだ。"],
"NOTE-058":["堀の間に立つことを想像すると、内と外が一つずつ増える。","二つの堀が同時に使われたのかも、図の年代から確かめたい。"],
"NOTE-059":["八日目には、誰も続きを聞かなかったのかな。","七日七晩で終わる別の話を探そう。長さを語る型が見つかるかもしれない。"],
"NOTE-060":["海の神への二度目の挨拶で、何を報告しよう。","最初に願ったことを忘れていないか。再訪の記録から探してみよう。"],
"NOTE-061":["空を見上げたまま、地名を探してしまいそう。","星の名を冠した社は一つと限らない。旧村名を一緒に探そう。"],
"NOTE-062":["白蛇が消えたところで、話は松の木に引き継がれるね。","木の名で検索した時と、蛇の名で探した時の資料の違いも見たい。"],
"NOTE-063":["僧が迎えた熊野は、どんな道を通ったのかな。","人の足取りと信仰の広がりを、別々の線で描いてみたい。"],
"NOTE-064":["橋が新しくなるたび、祠からの眺めも変わっただろうね。","橋のたもとという言葉は動かなくても、指す地点は動きうるんだ。"],
"NOTE-065":["衣川から鞍馬まで、魂の道に峠はあるのかな。","物語の中で省かれた距離に、語り手の思い入れが見えそうだ。"],
"NOTE-066":["今も瞑想が続くなら、参道を歩く私たちは一瞬の客だね。","二キロほどの道をゆっくり歩く時間と、信仰の時間。二つの時計があるね。"],
"NOTE-067":["龗の一字を、雨音を聞きながら覚えたい。","字を見せずに読みを聞き取ってから、古い表記を開いてみよう。"],
"NOTE-068":["城の絵から建物を消したら、神々の道が見えるかな。","移された先の社の記録から逆向きにたどる方法がありそうだ。"],
"NOTE-069":["最初の石と最後の石で、仕えた主が違うのかもしれない。","築城と改修を分けよう。どこを完成とするかで人数も変わりそうだね。"],
"NOTE-070":["雨を送るときにも、ありがとうと言うのかな。","雨乞いと雨を止める祈りで、同じ言葉が出てくるか調べたい。"],
"NOTE-071":["面の裏の暗がりからは、神前がどう見えるだろう。","表の表情に加えて、裏に残る銘や修理記録も探す価値があるね。"],
"NOTE-072":["白い龍を思った人は、先に白山を知っていたのかな。","色が一致するだけで結ばず、両方の名を記した最初の資料を探そう。"],
"NOTE-073":["物語を川下から読んだら、姫はどこへ向かう人になる？","上流と下流で、姫を送り出す場面と迎える場面が違うかもしれない。"],
"NOTE-074":["橋を渡ったら、朱色は緑の中でいっそう濃くなるね。","森の側から橋を描いた一枚も欲しい。境を意識する方向が逆になる。"],
"NOTE-075":["平たい文字を追っていたら、今度は見上げる番になった。","碑に記された言葉と柱の立つ位置を、一枚の見取り図に収めたい。"],
"NOTE-076":["海を守る神様の足元に、火の記憶があるのか。","まず岩の成り立ちの解説と社の鎮座地が、同じ場所を指すか確かめよう。"],
"NOTE-077":["波が石の角を丸めるたび、旅の地図は薄くなるかな。","むしろ丸さが移動の手掛かりかもしれない。産地の標本写真と見比べよう。"],
"NOTE-078":["同じ形に戻すことと、新しく造ることの境はどこだろう。","屋根の下に再利用された部材があるか、修理の記録で確かめたい。"],
"NOTE-079":["本物の船が出る朝、もう一隻は神様の前で待つのか。","三十二隻の模型の中で、実船の写真が残るものを一組見つけたいな。"],
"NOTE-080":["小さな巡礼の終点から、次の巡礼が始まるね。","同じ札所でも、どの巡礼の番号を見ているか確認した方がよさそうだ。"],
"NOTE-081":["陸続きになっても、島の名前で呼び続けたくなる。","古い海岸線を確認しよう。訪問記録の島がどこか、そこから絞れるかもしれない。"],
"NOTE-082":["石の上の図は、巻いて仕舞えない曼荼羅だね。","比較用の掛け軸と石碑の配置を混同しないよう、二枚の図を描きたい。"],
"NOTE-083":["釣れた日のことなら、祠の名も忘れないかもしれない。","釣り場の通称と正式な社名が一致するか、海辺の案内も探そう。"],
"NOTE-084":["七夕の翌朝、島を見つけた人は最初に誰を呼んだだろう。","物語を紅龍から浜の人に語り直すと、登場しなかった暮らしが見えてくる。"],
"NOTE-085":["頂上に立つ人も、こちらを向いているとしたら？","拝む側と山頂側の見通しが同じか、標高の断面で確かめられそうだ。"],
"NOTE-086":["もし建物が透けたら、岩と目が合うかな。","正面からの軸を図面で延ばしてみよう。拝殿の向きも資料になるね。"],
"NOTE-087":["遠野の話を山から始めると、里はどんなふうに見える？","里の方から山を見上げる別の話も探したい。主役が変わるかもしれない。"],
"NOTE-088":["「遊賞」と彫った人たちは、旅の何を見てほしかったのだろう。","本人の旅の目的と、後の人が記念した風景を分けて読んでみよう。"],
"NOTE-089":["一つ目の鳥居から見えなかった山の部分はどこだろう。","三枚の写真で山の稜線を重ねれば、歩いた分の変化が見えるね。"],
"NOTE-090":["手を合わせる場所が変わっても、建物に昔の身振りが残る気がする。","どの部分を寺の名残と呼べるのか、建築の解説から一つずつ拾おう。"],
"NOTE-091":["古地図の文字の向きにも、山への道が隠れているのかな。","文字の中心を山頂と決めず、周りの道や沢を目印にしよう。"],
"NOTE-092":["主役でない日の社を三百六十四枚、並べてみたくなる。","いつから祭りの準備が始まるのか。特別な一日は前後にも広がっているはずだ。"],
"NOTE-093":["湖を見下ろす高さで、河原という言葉が気になった。","同じ呼び名の場所を区別するため、まず湖の名前を確かめたい。"],
"NOTE-094":["山麓で言いかけた願いが、山頂でやっと言葉になることもある。","二つの宮の順序が決まっているのか、昔の参拝案内を調べよう。"],
"NOTE-095":["一本ずつ名前があったら、千という数はずいぶん賑やかだ。","奉納年を十年ごとに分けてみたい。列の中に時間の濃淡が出そうだね。"],
"NOTE-096":["地図を折ったら、神明宮のところで隠れてしまいそう。","小さな記号こそ凡例が必要だ。図の年代と現地の掲示を照合しよう。"],
"NOTE-097":["木の一場面で、ずっと立ち止まってしまう人がいそうだ。","彫刻師が替わる境目と、物語の場面が変わる境目を比べたい。"],
"NOTE-098":["道に迷った人に五智如来の姿をどう説明する？","地図の記号だけで到着できるか。古い道案内の言葉を一つ添えたいね。"],
"NOTE-099":["鳥居で一度、門でもう一度。挨拶は二回いるのかな。","二つが同時に建ったかどうかで、入口の意味も変わりそうだ。"],
"NOTE-100":["青竜と声をかけたら、場所を指したことになるのかな。","社号の欄と祭神の欄、両方がそろった資料で確かめよう。"],
"NOTE-101":["山を呼ぶつもりで、社の名を口にしているのかもしれない。","男体山の呼び名も古いものから集めて、二つの名を重ねてみよう。"],
"NOTE-102":["最初の社殿に会えるのは、今の建物のどこだろう。","創建の場所と、現在いちばん古い建物を別々に探すことから始めたい。"],
"NOTE-103":["「宝塔」とだけ旅の手帳にあったら、何を頼りに戻る？","前後の札所と境内図から候補を減らして、刻まれた文字で照合するよ。"],
"NOTE-104":["三つの字姿を、目を閉じて聞いたらどうだろう。","音が近くても時代で読み方は変わる。表記の横に資料の年代を書きたい。"],
"NOTE-105":["かもす、と口にすると、古い建物が少し近づくね。","読み方を知った後なら、耳で伝わった呼び名からも探せそうだ。"],
"NOTE-106":["空まで届かせるなら、最初の一歩は地下かな。","高さの伝承と地面に残った痕跡。両方に同じ縮尺の物差しを当てたい。"],
"NOTE-107":["須佐大宮と呼ぶ声は、いつまで聞こえたのかな。","改称後の手紙や道案内にも古い名前が残るかもしれないね。"],
"NOTE-108":["島から見た夕日と岸から見た夕日。どちらを覚えているだろう。","同じ日の絵を二つ並べて、日の沈む位置に何が重なるか見たい。"],
"NOTE-109":["玉を磨いた手が湯に触れた瞬間を思ったよ。","その二つを同じ時代の風景に置けるのか、遺物の年代を先に確かめよう。"],
"NOTE-110":["黄泉への道を探して、暮らしの跡に出会うのか。","暮らしの層と埋葬の層を分けて読めば、洞窟の役割が一つに決まらずにすむ。"],
"NOTE-111":["光の写る瞬間に、針も動いたのかな。","別々の観察を一つの現象にしないようにしよう。同時の記録があるかが最初の問いだ。"],
"NOTE-112":["背中を見た人と頭を見た人、どちらが亀と名付けたのかな。","同じ輪郭がいつの写真までたどれるか、場所の確認と一緒に進めたい。"],
"NOTE-113":["猪の背から見たら、神様のどんなところが見えるだろう。","脇役に目を移すと、別の土地の摩利支天とも比べたくなるね。"],
"NOTE-114":["小さな池の中で、いちばん大きく残った琵琶湖の面影は何だろう。","岸の形、島への道、祈りの相手。どれを重ねたのか、一つずつ見ていこう。"],
"NOTE-115":["忘れないと誓う人の、その後の時間もここにあるね。","空襲の年と塔が建てられた年のあいだには六十年ある。二つの日付を並べて残したい。"],
"FILE-000019":["藪の前で物語を聞いた人は、帰って誰に話すかな。","次に通る誰かに、近づかない選択も一緒に伝えられるといいね。"],
"FILE-000020":["岩の前で交わした言葉は、どちら側に届いたのだろう。","別れる場面を両側から読み直すと、どちらにとっての境界だったかが揺らぐね。"],
"FILE-000021":["狐がいなくなっても、石を見に来る人はいる。","石の変化を記した日付と、物語に加わった言葉の順序を追いたい。"],
"FILE-000022":["山の船には、いつ水が満ちるのだろう。","川を上ってきたという話を、今度は山から下へ読んでみよう。"],
"FILE-000023":["背比べをしなくなった大人にも、この石はものさしになるかな。","石より小さかった頃の自分を思い出すなら、時間を測ったと言えるかもしれない。"],
"FILE-000024":["池に映った自分は、待ちくたびれていないかな。","時計を見ないで感じた長さも、測った時間と並べて残すと面白い。"],
"FILE-000025":["街道の馬と水辺の馬が出会うとしたら、どんなところだろう。","橋のたもとかな。似た景色があるだけで同じ伝承とは決められないけれど。"],
"FILE-000027":["三度目に聞き取れた鳥の声を、一度目の自分に聞かせたい。","何度も訪れた人にしか書けない、気づくのが遅れたものの記録だね。"],
"FILE-000028":["門の内側から見送る人にも、同じしるしが見えるかな。","彫刻がどちらを向いているか。比較する前に見取り図に矢印を描き足そう。"]};
const prompts=[
 [/石|岩|柱|塔|碑/,'指で文字をなぞれなくなっても、石は同じ話をするのかな。','文字の写しと、遠くから見た輪郭を別々の人に渡したい。思い描く主人公は違うかもしれない。','削れた一画にも、そこを過ぎた季節を見てしまう。','そこから年月までは読めないけれど、古い拓本となら比べられるね。'],
 [/水|潮|川|池|海|浜|橋|雨|船|滝|湖|島/,'水際に引いた線は、明日になれば違うところにあるね。','昔の絵図で、水の名と道の位置を先に追ってみよう。今の地図からでは見落としそうだ。','地図の余白に音を書き込んだら、流れも戻るかな。','音まで想像したところに印を付けておこう。記録にある描写と聞き比べられる。'],
 [/名|文字|呼|由来|二字|読む|住所/,'字を見ずに耳で聞いたら、同じ場所を思い浮かべるかな。','古い呼び名の初出を探そう。字が変わっても読みが残ることがある。','先に名を呼んだのは、土地の人か、旅の人か。','地元の案内と旅人の記録を並べたい。呼び方の差が手掛かりになるね。'],
 [/道|路|門|鳥居|境|参道|峠|登|山/,'帰り道から見たら、入口だったものはどう見える？','道順を逆にして、どこで景色が切り替わるか、図に丸を付けたい。','足を止めた場所が、私にとっての門かもしれない。','そこで何が見え、何が隠れたか。古い写真と同じ向きで比べよう。'],
 [/蛇|龍|鯉|犬|猪|馬|鳥|狐|蛙|亀|象/,'姿を見た人と、名前だけ聞いた人では、何色を思い描くかな。','文字の記録と描かれた姿を別々に集めたい。後から足された特徴がありそうだ。','細部が変わっても残る物語の芯は、どこにある？','その生き物が現れる直前と、去った後を比べてみたい。'],
 [/祈|祭|願|神|堂|寺|仏|祠/,'願ったことより、帰るときに交わした言葉が残ることもあるね。','由緒と、訪れた人の旅日記では、書き手が残したいものが違うからね。','同じ日に同じ景色を見ても、二人分の話になる。','年中行事の記録と、何もない日の記録。両方を探す意味がありそうだ。'],
 [/./,'語り手が最後まで言わなかったことも気になる。','別の時代に書かれた紹介をもう一つ探して、共通するところに線を引こう。','線を引けなかったところは消してしまうの？','そこにこそ日付を添えて残したい。新しい資料が見つかった日に読み返せる。']
];
function lines(r){
 const raw=seedLines(r)||[];
 if(raw.length>=10)return raw;
 const [,x,y,z,w]=prompts.find(([re])=>re.test(r.title));
 const pair=r.review?['「'+r.field+'」という記録だけで、この話と結べるのかな。','今は候補に留めよう。'+r.fieldPref+'の地名と、資料が指す場所の両方を確かめたい。']:['「'+r.title+'」。この題を伏せたまま、君なら何から調べる？',r.source?'まず「'+r.source+'」で、誰がどんな場面を書き留めたかを見よう。':'本文の出典を開いて、今も確かめられる手掛かりと語り継がれた部分を分けよう。'];
 if(closing[r.id]&&[4,6].includes(raw.length)){
  const context=r.review?pair:[x,y];
  const last=closing[r.id];
  return raw.length===6?[...raw,...context,...last]:[...raw,...context,...(r.review?[x,y]:[z,w]),...last];
 }
 return [...raw,...pair,x,y,z,w,'一つだけ持ち帰るなら、どんな問い？',r.question||r.thought||r.title,'次は同じテーマの別の土地へ行こう。','似た点と、似ていなかった点を一つずつ手帳に残そう。'].slice(0,10);
}
function talkBox(v){return box('vlist',...v.map((t,i)=>box('pair3',E('strong',i%2?'AI主任研究員':'影丸（AI）'),t)))}
function tools(host,r){
 const pt=r.point||r.location;
 const more=fieldList().filter(x=>x.id!==r.id&&x.fieldPref===r.fieldPref);
 function km(x){const q=x.point||x.location;return q&&pt?Math.hypot(111*(pt.lat-q.lat),111*Math.cos(pt.lat*Math.PI/180)*(pt.lon-q.lon)):Infinity}
 const near=more.sort((x,y)=>km(x)-km(y)).slice(0,3);
 const t=box('night-tools',b('ラジオで聴く',()=>{channel=r.id;go('radio')}),b('手帳に記す',()=>choose(r)));
 if(near.length)t.append(fold('同じ地域の謎',...near.map(x=>pWith(a(x.title+(km(x)<Infinity?'　約'+km(x).toFixed(1)+' km':''),read(x))))));
 host.append(t);
}
function pWith(...xs){const el=p();el.append(...xs);return el}
const lens=['伝承を手掛かりに','反証を探す','別の見方を探る'];
const weekNames=['夢と記憶','水辺の伝承','星と光'];
function votes(period,kind){return [0,1,2].map(i=>stats?.totals.find(x=>x.period===period&&x.kind===kind&&x.choice===i)?.n||0)}
function leader(counts){const m=Math.max(...counts);return m>0&&counts.filter(x=>x===m).length===1?counts.indexOf(m):-1}
function poll(kind,opts){
 const period=kind==='day'?stats.today:stats.monday;
 const data=votes(period,kind),my=stats.totals.find(x=>x.kind===kind&&x.period===period&&x.mine)?.choice;
 const info=dim(uid?(stats.community?'調査依頼に公開コメントとして送信。承認済みの最新の一票だけ集計します。':'一人一票。期間内は変更できます。'):'ログインすると投票できます。');
 const buttons=row(...opts.map((t,i)=>{
  const el=b(t+'　'+data[i]+'票',async()=>{
   if(stats.community&&!confirm('「'+ballotText(kind,i)+'」を調査依頼へ送信しますか？ 承認後、ニックネームと投票内容が公開されます。'))return;
   for(const button of buttons.children)button.disabled=true;
   if(stats.community){
    try{await votePublic(kind,i,period);info.textContent='投票は承認待ちです。承認後、送信した日付で集計されます。'}
    catch{info.textContent='送信を確認できません。手帳の履歴とログイン状態をご確認ください。'}return
   }
   try{await rpc('vote',{period,kind,choice:i});await connect(++version)}
   catch{info.textContent='投票を確認できません。日付や接続を確認し、再読み込みしてください。'}
  });
  el.disabled=!uid||my===i;el.setAttribute('aria-pressed',String(my===i));return el
 }));
 return box('box3',over((kind==='day'?'明日の対談を選ぶ　':'来週のテーマを選ぶ　')+period+'〜 JST'),buttons,info,...(uid?[]:[a('研究員登録・ログイン','#join')]));
}
const monthly=(date)=>date?.slice(0,7)===jst().slice(0,7);
function night(){
 const yesterday=onDay(dayNo()-1),prev=votes(yesterday,'day'),i=leader(prev);
 const weekStart=dayNo()-(dayNo()+3)%7,w=leader(votes(onDay(weekStart-7),'week')),wi=w<0?Math.floor(weekStart/7)%3:w;
 const subject=weekNames[wi],seed=pick([[10,6,1,5],[24,22,20,25],[7,18,17,26]][wi].map(byNum).filter(Boolean))||rows[0];
 const focusSet=fieldList().filter(r=>!r.review&&/池|川|海|雨|橋|水|湖|浦|島/.test(textOf(r))=== (wi===1));
 const r=pick(focusSet)||pick(fieldList());if(!r||!seed){desk.append(p('資料を読み込めません。'));return}
 const q=seed.question||seed.title;
 const first=box('card3 lead3',over(jst()+'　／　今夜の調査指令'),h(seed.title),p(q),
  row(a('研究記録を読む →',read(seed)),b('手帳に記す',()=>choose(seed))),
  dim((w<0?'編集部の週間テーマ':'先週の投票で決定')+'　'+subject),
  E('strong','フィールドノート　'+r.fieldPref),pWith(a(r.title,read(r))),p(r.summary));
 const v=visits.find(x=>x.record?.id===r.id);
 if(v)first.append(a('影丸の原文を読む','#trail-'+v.id));
 const back=pick(notes.filter(n=>n.review));
 if(back)first.append(fold('次の配信で話すなら',p('資料を照合中の一題。「'+back.title+'」の場所を絞り込むには、どんな古い地名が役立つだろう？'),a('調査メモ',read(back)),dim('調査候補です。訪問や配信の予告ではありません。公開範囲と開放時間を守り、私有地への立ち入りは避けてください。'),copy('【未解界研究所】'+q+'\nhttps://mikaikai-lab.github.io/records/'+seed.id+'/','X用の下書きをコピー')));
 const pic=pick(papers.filter(photo));const second=box('card3',over('本日の一枚　／　資料写真'));
 if(pic&&window.journeyPicture){second.append(window.journeyPicture(photo(pic)),a(pic.title,read(pic)))}
 if(hex.length)second.append(p('影丸の一日一卦　'+pick(hex)),dim('日付順にめぐる創作の問い。訪問時の占いとは別です。'),p(pick(reflections)),a('影丸の研究室へ →','#kagemaru'));
 desk.append(grid(first,second));
 const m=box('card3',over('二人の視点　／　AI創作対談'),h(r.title));
 const order=i<0?dayNo()%3:i;
 const contrasts=[
 ['この話の中で、語り手がどうしても残したかったものは何だろう。','場所や人の名だけを隠して読み返そう。それでも伝わる教訓があれば、似た話を探す鍵になる。'],
 ['記憶があとから景色を塗り替えた可能性は？','よく似た昔の写真で、話に必要な目印が当時もあったか調べてみよう。'],
 ['訪れた日の気持ちが物語を選んだ、とも読めるね。','同じ場所で異なる感想が残った例を比べよう。土地と読み手、両方に問いを置ける。']
 ];
 m.append(dim(stats?('前日 '+prev.join('・')+' 票（伝承・反証・別解）　'+(i<0?'最多を決めず日替わりで選択':'採用　'+lens[i])):'投票の集計は未取得。日替わりの対談です。'),talkBox([...lines(r),...contrasts[order]]),b('この対談を聴く',()=>{channel=r.id;extra={id:r.id,opening:contrasts[order]};go('radio')}));
 const n=box('card3',over('AI主任研究員　／　今日の読み比べ'),h('三つの仮説'),...contrasts.map((x,k)=>fold(lens[k],p(x[0]),p(x[1]))),pWith(a('科学・資料の解説を読む',read(seed)),'　',a('主任に質問する','#research-guide')));
 if(stats)n.append(poll('day',lens),poll('week',weekNames));
 else n.append(dim('日替わり投票の接続を確認できません。現地調査の投票もご利用ください。'),a('現地調査の投票へ','#route-ballot'));
 desk.append(box('box3',grid(m,n)));
 const report=box('box3',over('月報　／　'+jst().slice(0,7)+'　日本時間'),p('新着記事 '+rows.filter(x=>monthly(x.published)).length+' 件　公開対象の訪問 '+visits.filter(x=>monthly(x.day)).length+' 件'+(stats?'　日別投票 '+stats.monthVotes+' 票　掲載体験談 '+stats.monthStories+' 件':'')),row(a('未解界速報','#mystery-news'),a('研究日誌・訂正履歴','#lab-journal'),a('総合HPの研究ノート ↗',home+'#lab')));
 if(stats)report.append(fold('今週の議論が多い記事',dim('月曜からの公開済みの親コメント数。AIの投稿は除外。'),...stats.popular.map(x=>lookup.has(x.id)?pWith(a(lookup.get(x.id).title,read(lookup.get(x.id))),'　'+x.n+'件'):'').concat(stats.popular.length?[]:[p('まだ集計対象がありません。')])));
 desk.append(report);
}
function graph(){
 const term=input('例　正夢、古墳、直感'),panel=box('card3'),info=box('card3'),list=box('box3');
 const options=select(cluster.map(([t],i)=>[i,t]));

 const selected=lookup.get(paperId);
 let center=focus??(selected?cluster.findIndex((_,i)=>matches(selected,i)):10);
 if(!Number.isInteger(center)||!cluster[center])center=10;
 const names=row(),text=p();
 function paint(){
  const [name,rx,nums,question,next]=cluster[center];options.value=center;
  const like=papers.filter(x=>matches(x,center));
  const needle=norm(term.value),hits=needle?papers.filter(x=>norm(textOf(x)+' '+(x.body||'')+' '+(x.thought||'')).includes(needle)):like;
  const svgTag=t=>document.createElementNS('http://www.w3.org/2000/svg',t);
  const svg=svgTag('svg');svg.setAttribute('viewBox','0 0 326 192');svg.setAttribute('class','graph');svg.setAttribute('aria-label',name+'に関連する三つの分野');
  const xy=[[163,96],[163,22],[64,166],[262,166]];
  for(const [x,y] of xy.slice(1)){const l=svgTag('line');Object.entries({x1:163,y1:96,x2:x,y2:y}).forEach(([k,v])=>l.setAttribute(k,v));svg.append(l)}
  ;[center,...next].forEach((idx,i)=>{
   const g=svgTag(i?'a':'g'),rect=svgTag('rect'),label=svgTag('text');
   if(i){g.setAttribute('href','#relations');g.onclick=e=>{e.preventDefault();center=idx;focus=idx;term.value='';paint()}}else g.setAttribute('class','origin');
   g.setAttribute('transform','translate('+xy[i].join(' ')+')');
   Object.entries({x:-58,y:-17,width:116,height:34,rx:17}).forEach(([k,v])=>rect.setAttribute(k,v));
   label.setAttribute('text-anchor','middle');label.setAttribute('y','5');label.textContent=cluster[idx][0];g.append(rect,label);svg.append(g)
  });
  panel.replaceChildren(over('未解界相関図　／　12分野'),svg,dim('周囲の言葉を押して展開。線は編集上の関連を示し、因果関係は示しません。'));
  info.replaceChildren(over('この分野の問い'),h(name),p(question),p('関連する読み物'),listOf(nums.map(byNum).filter(Boolean)),a('この問いを主任に聞く','#research-guide'));
  info.lastChild.onclick=()=>{$('research-guide-question').value=question};
  list.replaceChildren(h((needle?'全分野で検索':name+'に関連')+'　'+hits.length+'件'),hits.length?listOf(hits):a('見つからないテーマを調査依頼へ','#research-requests'));
 }
 concepts.forEach((c,i)=>{if(i)names.append('→');names.append(b(c,()=>{center=branch[i];focus=center;term.value='';text.textContent=['夢と現実の一致を、いつ書き留めた？','当たったと判断した手掛かりは何？','離れた土地で似た物語が生まれるのはなぜ？','同じ出来事を違う順に覚えることはある？','別の選択をした自分を想像すると、今の記憶は変わる？'][i];paint()}))});
 options.onchange=()=>{center=Number(options.value);focus=center;term.value='';paint()};term.oninput=paint;
 desk.append(row(label('分野',options),label('研究記事・巡礼を横断検索',term)),grid(panel,info),names,text,list);paint();
}
const reflections=['昨日までと違うものを、一つだけ探してみよう。','結論を急がず、まだ名のない感覚をひとつ残そう。','戻った道に、行きには見えなかったものがある。','誰かの話を聞く前に、自分の見た色を覚えておこう。','待っている間にも、問いの形は変わっていく。','偶然に名を与える前に、前後の日も見てみよう。','変わらないものがあるから、変化に気付ける。'];
function mapItems(ids){window.dispatchEvent(new CustomEvent('town-map',{detail:ids}));location.hash='field-map'}
function town(){
 const search=input('区市町村・場所・伝承で検索'),area=select([...all,...pref],activeRegion);
 const type=select(['巡礼と調査記事','写真あり','巡礼記録外','資料照合中','再訪あり','怪異体験談']);
 const board=box('box3'),idx=papers.filter(r=>r.field||r.location||r.themes?.includes('青森県'));
 const regionOf=r=>r.fieldPref||pref.find(k=>textOf(r).includes(k))||(/千代田区|品川区/.test(r.location?.area)?'東京都':'');
 const again=new Set(count(visits,x=>x.record?.id).filter(x=>x[1]>1).map(x=>x[0]));
 const suggestions=row(),output=box('vlist');
 function show(){
  const q=norm(search.value);activeRegion=area.value;
  const rs=idx.filter(r=>(!area.value||area.value===regionOf(r))&&(!q||norm(textOf(r)+(r.thought||'')).includes(q))&&[true,!!photo(r),!r.field,r.review,again.has(r.id),false][type.selectedIndex]);
  const mapped=rs.filter(x=>x.location||x.point);
  suggestions.replaceChildren();
  if(type.selectedIndex===5){search.disabled=true;board.replaceChildren(over('承認済みの体験談　／　都道府県単位'),output);storyList(output,'public',pref.indexOf(activeRegion)+1);return}
  search.disabled=false;if(mapped.length)suggestions.append(b('地図で絞り込む',()=>mapItems(rs.map(r=>r.id))));
  suggestions.append(a('総合HPの足あと ↗',home+'#map'+(activeRegion?'/'+encodeURIComponent(activeRegion):'')));
  const candidate=pick(rs.filter(x=>!x.review));
  board.replaceChildren(h((activeRegion||'全国')+'　'+rs.length+'件'),dim('位置確認済み '+mapped.length+' 件　写真 '+rs.filter(photo).length+' 件。巡礼記録外には訪問未確認の調査記事を含みます。'),suggestions);
  if(candidate)board.append(pWith(over('外配信の話題候補'),a(candidate.title,read(candidate)),p(candidate.thought||candidate.question||candidate.summary)));
  if(rs.length)board.append(listOf(rs));else board.append(p('一致する公開資料はありません。資料のある地域から順に追加します。'),a('この地域の話を寄せる','#stories'));
 }
 desk.append(h('あなたの街の未解界'),row(label('都道府県',area),label('キーワード',search),label('表示',type)),board);
 area.onchange=type.onchange=show;search.oninput=show;show();
}
function byPlace(xs){return uniq(xs.map(v=>v.key)).length}
function kage(){
 const gua=select([...all,...hex],activeGua),kind=select([...all,...uniq(visits.map(x=>x.cat)),'海辺（語句抽出）']),year=select([...all,...uniq(visits.map(x=>x.year)).sort().reverse()]),re=select(['全訪問','再訪のある地点','一地点一件（直近）']);
 const tiles=box('tiles japan3'),panel=box('card3'),dist=box('tiles'),top=box('box3');
 // Approximate regional positions for a count cartogram, never coordinates.
 const layout=[
 [10,1],[10,2],[10,3],[10,4],[9,3],[9,4],[10,5],
 [10,6],[9,6],[8,6],[8,7],[10,7],[9,7],[9,8],
 [8,5],[7,5],[6,5],[6,6],[8,8],[7,6],[7,7],[8,9],[7,8],
 [6,9],[6,7],[5,7],[5,8],[4,7],[6,8],[5,9],
 [3,6],[2,6],[3,7],[2,7],[1,7],
 [4,9],[4,8],[3,8],[3,9],
 [2,8],[1,8],[1,9],[2,10],[2,9],[2,11],[1,11],[1,12]];
 const repeats=new Set(count(visits,x=>x.key).filter(t=>t[1]>1).map(t=>t[0]));
 function show(){
  activeGua=gua.value;
  const group=visits.filter(v=>(!year.value||v.year===year.value)&&(!kind.value||kind.value===v.cat||kind.value.includes('海辺')&&/海辺|浜|海岸|海上|漁港|海の|岬|波打ち際/.test(v.name+' '+v.record?.summary))&&(re.selectedIndex!==1||repeats.has(v.key)));
  const base=re.selectedIndex===2?[...new Map([...group].sort((x,y)=>x.day.localeCompare(y.day)).map(x=>[x.key,x])).values()]:group;
  const rs=base.filter(v=>!activeGua||v.gua===activeGua);
  const current=rs.filter(v=>!activeRegion||v.pref===activeRegion);
  top.replaceChildren(h(byPlace(rs)+'地点 ・ '+rs.length+'件 ・ '+uniq(rs.map(x=>x.pref)).length+' / 47 都道府県'),dim('本卦の全国分布図　／　地域の位置を模式化。金線は5件以上。記録のない地域は未訪問と断定しません。'));
  tiles.replaceChildren(...pref.map((f,j)=>{
   const n=rs.filter(x=>x.pref===f).length;const el=b(f+' '+n,()=>{activeRegion=activeRegion===f?'':f;show()});el.setAttribute('style','grid-column:'+layout[j][0]+';grid-row:'+layout[j][1]);el.dataset.density=n>=5?2:n?1:0;el.setAttribute('aria-pressed',String(f===activeRegion));return el
  }));
  const slice=base.filter(x=>!activeRegion||x.pref===activeRegion);
  dist.replaceChildren(...hex.map(g=>{const n=slice.filter(x=>x.gua===g).length;const el=b(g+' '+n,()=>{gua.value=activeGua===g?'':g;show()});el.setAttribute('aria-pressed',String(g===activeGua));el.dataset.density=n>=5?2:n?1:0;return el}));
  const years=count(current,x=>x.year),freq=count(current,x=>x.gua);
  panel.replaceChildren(over('影丸（AI）の独立研究室'),h((activeRegion||'全国')+'　'+(activeGua||'全卦')+'　'+current.length+'件'),p('未記録の卦　'+(64-uniq(slice.map(x=>x.gua)).length)+'種（地域と分類の条件内）'));
  if(!current.length){panel.append(dim('この条件の記録はありません。'),b('条件を解除',()=>{activeRegion=gua.value=kind.value=year.value='';re.selectedIndex=0;show()}));return}
  const first=pick(current);
  panel.append(dim('分類別　'+count(current,x=>x.cat).map(x=>x.join(' ')).join(' ・ ')),dim('年別　'+years.map(x=>x.join(' ')).join(' ・ ')),p('よく現れた卦　'+freq.slice(0,4).map(x=>x.join(' ')).join(' ・ ')),over('影丸の原文　／　'+first.gua),E('blockquote',first.quote),trail(first),over('影丸の読み直し　／　AI創作'),p(pick(reflections,hex.indexOf(first.gua)+dayNo())),over('AI主任研究員の比較'),p((byPlace(current)<current.length?'同じ地点での再訪が含まれます。「一地点一件」でも比べてみましょう。':'この条件では各地点が一度ずつです。')+' 訪ねた土地や季節に偏りがあり、卦の出やすさや運勢は推定できません。'),row(b('地点を地図で開く',()=>mapItems(current.map(v=>v.record?.id||'trail-'+v.id))),b('年表で比べる',()=>go('life')),b('全国に戻す',()=>{activeRegion='';show()})),fold('該当する訪問を読む',box('vlist',...current.map(trail))));
 }
 desk.append(h('影丸六十四卦全国分布図'),dim('公開された梅花心易の記録を集計。海辺は場所名と記事中の語句を使った参考分類です。'),row(label('本卦',gua),label('分類',kind),label('訪問年',year),label('再訪',re)),top,tiles,box('box3',grid(box('',over('卦を選ぶ　／　もう一度押すと解除'),dist),panel)));
 gua.onchange=kind.onchange=year.onchange=re.onchange=show;show();
}
function life(){
 const ys=select([...all,...uniq(visits.map(v=>v.year)).sort()]),area=select([...all,...pref],activeRegion),opt=select(['全記録','再訪を比較','本人の感想','写真のある場所','動画あり']);
 const g=select([...all,...hex],activeGua),out=box('box3');
 function paint(){
  const rs=visits.filter(x=>(!ys.value||x.year===ys.value)&&(!area.value||x.pref===area.value)&&(!g.value||g.value===x.gua)).sort((x,y)=>x.day.localeCompare(y.day));
  const prev=x=>visits.filter(z=>z.key===x.key&&z.day<x.day).sort((x,y)=>y.day.localeCompare(x.day))[0];
  const set=rs.filter(v=>[true,prev(v),v.note,v.record&&photo(v.record),v.video][opt.selectedIndex]);
  out.replaceChildren(h(set.length+'件の足あと'),dim('古い順。日付は訪問記録によります。写真は資料写真を含みます。'));
  for(const yr of uniq(set.map(v=>v.year))){
   const subset=set.filter(v=>v.year===yr);
   const els=subset.map(v=>{
    const card=box('pair3',trail(v),dim(v.pref+'　'+v.cat),p(v.quote));
    const before=prev(v);if(before)card.append(over('前回 '+before.gua+' → 今回 '+v.gua),trail(before),p(before.quote));
    if(v.note)card.append(dim('ポーク本人の感想'),p(v.note));
    if(v.record)card.append(a(photo(v.record)?'写真・記事へ':'資料を読む',read(v.record)));
    if(/^[\w-]{11}$/.test(v.video||''))card.append(a('　動画で見る ↗','https://youtu.be/'+v.video+(v.second?'?t='+v.second:'')));
    return card;
   });
   const f=fold(yr+'年　'+byPlace(subset)+'地点 ・ '+subset.length+'記録',box('vlist',...els));f.open=yr===set[0].year;out.append(f)
  }
  if(!set.length)out.append(p('該当する公開記録はありません。'));
 }
 desk.append(h('ポークの人生と易の年表'),dim('影丸の易を残した公開対象の旅だけを、季節を追って読み返す。'),row(label('年',ys),label('地域',area),label('本卦',g),label('記録',opt)),out,a('総合HPの巡礼録 ↗',home+'#journey'));
 ys.onchange=area.onchange=g.onchange=opt.onchange=paint;paint()
}
function radio(){
 const files=fieldList(),choice=select(files.map(r=>[r.id,r.title]),channel||pick(files)?.id),script=box('box3'),state=p(),rate=select([['0.85','ゆっくり'],['1','標準'],['1.2','速く']],'1');
 if(!files.length){desk.append(p('対談を準備できません。'));return}
 const voice=window.speechSynthesis,voices=()=>voice?.getVoices()?.filter(x=>x.localService&&/^ja\b/i.test(x.lang))||[];
 const now=box('broadcast'),controls=row();let turn=0,seq=0,play=false,paused=false,dialog=[];
 const stop=()=>{seq++;if(play)voice?.cancel();play=paused=false;state.textContent='停止中'};
 function load(){stop();turn=0;const r=lookup.get(choice.value)||files[0];channel=r.id;dialog=[...lines(r),...(extra.id===r.id?extra.opening:[])];script.replaceChildren(a('記事へ　'+r.title,read(r)),talkBox(dialog));track()}
 function track(){now.replaceChildren(over((turn+1)+' / '+dialog.length+'　'+(turn%2?'AI主任研究員':'影丸（AI）')),p(dialog[turn]))}
 function say(){
  const available=voices();
  if(!available.length||!window.SpeechSynthesisUtterance){state.textContent='端末の日本語音声を利用できません。下の台本で読めます。';return}
  stop();play=true;const token=++seq;
  const line=new SpeechSynthesisUtterance(dialog[turn]);line.lang='ja-JP';line.rate=Number(rate.value);line.voice=available[turn%2]||available[0];line.pitch=turn%2?1.07:.87;
  line.onend=()=>{if(seq!==token)return;if(turn+1===dialog.length){stop();state.textContent='放送終了';turn=0;return}turn++;track();say()};
  line.onerror=()=>{if(seq===token){stop();state.textContent='再生できません。端末の日本語音声をご確認ください。'}};
  state.textContent='再生中 ・ 端末の日本語音声 '+available.length+' 種類';track();voice.speak(line);
 }
 stopSound=stop;choice.onchange=load;
 controls.append(b('再生',say),b('一時停止 / 再開',()=>{if(!play)return;paused=!paused;if(paused)voice.pause();else voice.resume();state.textContent=paused?'一時停止中':'再生中'}),b('次の発言',()=>{const live=play;stop();turn=(turn+1)%dialog.length;track();if(live)say()}),b('停止',()=>{stop();turn=0;track()}),b('次の放送',()=>{choice.selectedIndex=(choice.selectedIndex+1)%files.length;load()}));
 desk.append(h('未解界ラジオ'),dim('影丸とAI主任の創作対談を端末内の音声で再生。音声が一種類の端末では高さを変えます。'),row(label('番組',choice),label('速さ',rate)),now,controls,state,script);load();
}
const approvalTag='【体験談】';
async function storyList(out,op='public',region=0,offset=0){
 const mark=String(Math.random());out.dataset.load=mark;out.replaceChildren(dim('照合しています…'));
 try{
  let rows3;
  if(stats&&!stats.community)rows3=await rpc(op,{...(region?{region}:{}),offset});
  else if(db&&op==='public'){
   const q=await db.from('research_comments').select('article_id,body').eq('article_id',file(16)).eq('status','published').like('body',approvalTag+'%').order('created_at',{ascending:false}).limit(100);
   if(q.error)throw q.error;
   rows3=q.data.map(x=>{const [header,...rest]=x.body.split('\n');const [t,r]=header.slice(approvalTag.length).split('／');return {body:rest.join('\n'),topic:topics.indexOf(t),region:pref.indexOf(r)+1,legacy:true}}).filter(x=>!region||x.region===region)
  }else throw Error();
  if(out.dataset.load!==mark)return;
  out.replaceChildren();
  if(!rows3.length)out.append(dim('該当する体験談はありません。'));
  for(const item of rows3){
   const card=box('card3',over((topics[item.topic]||'体験談')+'　'+(pref[item.region-1]||'地域非公開')),p(item.body));
   const msg=dim(''),actions=row();
   function action(title,key){
    const el=b(title,async()=>{
     if(['withdraw','published','hidden'].includes(key)&&!confirm(title+'を実行しますか？'))return;
     el.disabled=true;
     try{await rpc(key,{id:item.id});if(key==='flag')msg.textContent='管理者の確認を依頼しました。';else storyList(out,op,region,offset)}
     catch{msg.textContent='変更を確認できません。再読み込みしてください。';el.disabled=false}
    });actions.append(el)
   }
   if(item.photo){
    const show=b('添付写真を表示',async()=>{try{const data=await rpc('image',{id:item.id});if(!data||!data.startsWith('/9j/'))throw Error();const pic=E('img');pic.alt='投稿者の写真';pic.src='data:image/jpeg;base64,'+data;show.replaceWith(pic)}catch{msg.textContent='画像を開けませんでした。'}});actions.append(show)
   }
   if(op==='queue'){card.append(dim('通報 '+item.flags+' 件。画像・本文・個人情報・権利を確認して判断してください。'));action('確認して公開','published');action('非表示','hidden')}
   else if(op==='personal'){card.append(dim(({pending:'承認待ち',published:'掲載中',hidden:'非表示'})[item.state]));action('自分の投稿を取り下げる','withdraw')}
   else if(item.legacy)actions.append(a('討論室で確認・通報','#research-requests'));
   else if(uid)action('通報','flag');
   const k=rankTopics(item.body)[0];
   if(k!=null)card.append(fold('関連する問い',p(cluster[k][3]),listOf(cluster[k][2].map(byNum).filter(Boolean))));
   card.append(actions,msg);out.append(card)
  }
  if(stats&&offset)out.append(b('前の20件',()=>storyList(out,op,region,offset-20)));
  if(stats&&!stats.community&&rows3.length===20)out.append(b('次の20件',()=>storyList(out,op,region,offset+20)));
 }catch{if(out.dataset.load===mark)out.replaceChildren(dim('掲載状況を取得できませんでした。'),a('調査依頼・討論へ','#research-requests'))}
}
async function jpeg(f){
 if(!f)return '';
 if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>5000000)throw Error();
 const src=await createImageBitmap(f);
 try{
  if(src.width*src.height>24000000)throw Error();
  for(const limit of [640,480,320,220]){
   const c=E('canvas'),scale=Math.min(1,limit/Math.max(src.width,src.height));
   c.width=Math.max(1,Math.round(src.width*scale));c.height=Math.max(1,Math.round(src.height*scale));
   c.getContext('2d').drawImage(src,0,0,c.width,c.height);
   const data=c.toDataURL('image/jpeg',.71).split(',')[1];if(data.length<=68000)return data
  }
 }finally{src.close()}
 throw Error()
}
function stories(){
 const topic=select(topics),area=select(['地域非公開',...pref]),body=E('textarea'),check=input('','checkbox'),image=input('','file'),report=box('box3'),notice=dim(''),pub=box('vlist');
 const dedicated=!!stats&&!stats.community&&!!user;
 body.maxLength=1200;body.placeholder='見たこと、聞いたこと、その時に考えたことを分けて記す。20〜1200文字';
 image.accept='image/jpeg,image/png,image/webp';
 const intro=box('card3',over('研究員からの体験談　／　未検証'),h('あなたが出会った、説明できないこと'),dim('氏名、詳細な場所、第三者の情報や告発、危険な場所への誘導は書かないでください。送信後は管理者が確認します。'),row(label('種類',topic),label('地域',area)),label('記録',body));
 const preview=box(''),analyze=()=>{
  const text=body.value.trim();
  const related=rankTopics(text+' '+topic.value);const k=related[0]??5;
  report.replaceChildren(over('主任の整理メモ　／　端末内の語句照合'),dim('入力内容は送信ボタンを押すまでサイトに送りません。現象の真偽は判定しません。'),p(cluster[k][3]),p('別の見方　'+cluster[cluster[k][4][0]][3]),listOf(cluster[k][2].map(byNum).filter(Boolean)));
 };
 intro.oninput=()=>{body.dataset.dirty='1'};intro.append(b('送る前に関連資料と問いを探す',analyze),report);
 image.onchange=async()=>{preview.replaceChildren();try{const data=await jpeg(image.files[0]);if(!data)return;const i=E('img');i.alt='送信前の写真';i.src='data:image/jpeg;base64,'+data;preview.append(i)}catch{image.value='';preview.append('写真を処理できません。5MB以下のJPEG・PNG・WebPをご利用ください。')}};
 if(dedicated)intro.append(dim('ご本人撮影の公開可能な写真のみ。位置情報を除いて縮小します。人の顔・住所・車のナンバーが写るものは送らないでください。'),label('写真は任意（5MBまで）',image),preview);
 else intro.append(fold('写真を手元で見ながら記録する',dim('端末内で縮小して比較します。写真は送信も保存もされません。光源の方向・撮影状況・別の写真との違いを本文に。'),label('手元で見る写真（5MBまで）',image),preview));
 const send=b('管理者へ提出',async()=>{
  const msg=body.value.trim(),raw=msg.normalize('NFKC');
  if(!check.checked||msg.length<20||/(https?:|www\.|@|\d{5}|\d+丁目|\d{2,4}[-‐ー ]\d{2,4}[-‐ー ]\d{3,4}|番地|殺して|侵入|晒し)/i.test(raw)){notice.textContent='20字以上の本文と同意を確認し、連絡先・住所・URL・危険な内容を除いてください。';return}
  send.disabled=true;
  try{
   if(dedicated)await rpc('submit',{topic:topic.selectedIndex,region:area.selectedIndex,body:msg,image:await jpeg(image.files[0]),consent:'yes'});
   else{
    const res=await db.from('research_comments').insert({article_id:file(16),author_id:uid,parent_id:null,body:approvalTag+topic.value+'／'+area.value+'\n'+msg,ai_requested:false});
    if(res.error)throw res.error
   }
   notice.textContent='審査に送りました。承認されるまで一般公開されません。';body.value=image.value='';check.checked=false;preview.replaceChildren();report.replaceChildren()
  }catch{notice.textContent='送信を確認できません。プロフィール、文字数、投稿上限、送信履歴を確認してください。';send.disabled=false}
 });
 const consent=label('',check);consent.append(dedicated?'18歳以上です。承認後の本文・地域・添付写真の公開に同意します。':'18歳以上です。承認後、調査依頼欄にニックネーム付きで、体験談欄に本文と地域が掲載されることに同意します。');
 if(uid){intro.append(dim(dedicated?'1日1件。承認後は投稿者名を掲載しません。':'現在は既存の調査依頼で受け付けます。写真の送信は休止中です。'),consent,send,notice)}
 else intro.append(a('提出には研究員登録・ログインが必要です','#join'));
 const right=box('card3',h('公開された体験談'),dim('投稿者の体験に基づく記録です。事実確認を終えた記事とは区別しています。'),pub,a('総合HPの非公開受付へ ↗',home+'#story'));
 if(dedicated)right.append(b('自分の提出状況',()=>storyList(pub,'personal')),b('公開分へ戻る',()=>storyList(pub)));
 if(user?.moderator)right.prepend(b('承認待ち・通報の確認',()=>storyList(pub,'queue')));
 desk.append(grid(intro,right));storyList(pub);
}
const levels=['見習い研究員','一般研究員','調査研究員','上級研究員','特別研究員','専門研究員','首席研究員','未解界探究者','未解界賢者','名誉研究員'];
const thresholds=[0,2,5,9,14,20,28,38,50,65];
const secrets=[
 [1,'封筒の裏の問い','同じ夢を二度見たと言う人に、二度目にだけ無かった物を聞いてみる。夢の筋より先に、物の位置を思い出せるだろうか。',10],
 [2,'記録係の消しゴム','夜の道で一つだけ灯りを消す想像をしてみる。消した場所と、怖いと思う場所が一致しなかったら、何を目印に歩いていたのだろう。',3],
 [4,'閉じた門の内側','門番は十年、誰も通らなかったと記した。隣の帳面には十年、誰も戻らなかったとある。二人は門の同じ側にいたのだろうか。',19],
 [6,'影丸の余白','池の水面に映った月を数える。一つの月が千の波に割れる。記録が千あっても、もとは一人の語り部かもしれない。',24],
 [8,'移動する標本','石が昨日とは違う場所にある。石の下に置いたはずの番号札も動いた。動かなかったものを探したとき、私はようやく観測を始めた。',26],
 [10,'主任の最終報告','研究員が去った夜、机に「未解決」とだけ残された。翌朝、別の筆跡で一行。「どの問いが？」。そこで新しい研究所が始まった。',29]
];
async function notebook(){
 const owner=uid,book=box('ticket'),shelf=box('box3'),actions=box('box3');
 const ids=()=>get('trail',[]).filter(x=>lookup.has(x));
 const fav=get('stars',[]).filter(x=>lookup.has(x)),notes3=get('memo',{}),current=select(papers.map(r=>[r.id,r.title]),lookup.has(paperId)?paperId:papers[0]?.id);
 const text=E('textarea'),hint=dim(''),star=b('',toggle),url=box(''),saved=box('box3');
 const history=input('','checkbox');history.checked=logging();
 const consent=label('',history);consent.append('この端末に閲覧履歴を残す（直近80件）');
 const privateInfo=dim('お気に入り・手帳・閲覧履歴はこのブラウザだけに保存します。共用端末では他の利用者にも見えます。個人情報は書かないでください。');
 let comments=[],loaded=!uid;
 function paint(){
  const items=Object.entries(notes3).filter(([k,val])=>lookup.has(k)&&typeof val==='string'&&val.trim().length>=20);
  const approved=comments.filter(x=>x.status==='published');
  const score=Math.min(10,ids().length)+Math.min(5,fav.length)+Math.min(30,items.length*2)+Math.min(15,uniq(approved.map(x=>x.article_id)).length*3)+Math.min(6,user?.votes||0)+Math.min(20,(user?.published||0)*5);
  const level=thresholds.filter(n=>score>=n).length,bar=E('progress');bar.max=thresholds[level]||65;bar.value=score;bar.setAttribute('aria-label','研究の進み具合');
  const id=user?.number?.toUpperCase()||'';
  book.replaceChildren(over('MIKAIKAI　／　'+(uid?'研究員証':'体験用手帳')),h('Lv.'+level+'　'+levels[level-1]),dim(id?'研究員番号　MK-'+id:uid?'ログイン中':'端末内の進捗'),bar,p('研究点 '+score+(level<10?' ・ 次まで '+(thresholds[level]-score):' ・ 最高位')),dim('読了記録 '+ids().length+'　保存 '+fav.length+'　考察 '+items.length+'　公開コメント '+(loaded?approved.length:'未取得')),fold('昇級条件と実績',dim('読んだ資料は最大10点、お気に入りは5点、20字以上の考察は1資料2点で最大30点。公開されたコメントは記事ごとに3点、最大15点。集計期間内の承認済み投票も最大6点。称号は遊びのための目安です。'),...levels.map((x,i)=>p((i<level?'✓ ':'○ ')+x+'　'+thresholds[i]+'点'))),copy('未解界研究所　Lv.'+level+' '+levels[level-1]+'　https://mikaikai-lab.github.io/#my-lab','称号だけコピーして共有'),a('総合HPへ ↗',home+'#lab'));
  shelf.replaceChildren(h('機密資料室'),dim('昇級で開く創作短編。実在の機密資料や証言ではありません。'),...secrets.map(([n,t,s,u])=>n<=level?fold(t,p(s),a('着想になった資料',read(byNum(u)||rows[0]))):dim('未開封　Lv.'+n+'で開く')));
  saved.replaceChildren(fold('お気に入り　'+fav.length,listOf(fav.map(x=>lookup.get(x)))),fold('手帳の記録',...Object.entries(notes3).filter(([k])=>lookup.has(k)).map(([k,val])=>box('pair3',b(lookup.get(k).title,()=>{current.value=k;load()}),p(val)))),fold('閲覧履歴',listOf(ids().map(x=>lookup.get(x)))));
 }
 function load(){
  const r=lookup.get(current.value);if(!r)return;paperId=r.id;url.replaceChildren(a('この資料を読む →',read(r)));star.textContent=fav.includes(r.id)?'★ お気に入りから外す':'☆ お気に入りに追加';text.value=notes3[r.id]||'';hint.textContent='';
 }
 function toggle(){const k=current.value;if(fav.includes(k))fav.splice(fav.indexOf(k),1);else fav.unshift(k);star.textContent=fav.includes(k)?'★ お気に入りから外す':'☆ お気に入りに追加';hint.textContent=put('stars',fav)?'更新しました':'端末に保存できません';paint()}
 current.onchange=load;text.maxLength=1600;text.placeholder='観察した事実 ／ 自分の仮説 ／ 次に確かめたいこと';text.oninput=()=>{text.dataset.dirty='1'};
 history.onchange=()=>{try{localStorage.setItem('ml3-log',history.checked?'yes':'no');if(history.checked)seen(current.value);paint()}catch{history.checked=false;hint.textContent='端末保存が許可されていません。'}};
 const save=b('メモを保存',()=>{if(text.value.trim())notes3[current.value]=text.value.trim();else delete notes3[current.value];hint.textContent=put('memo',notes3)?'手帳を更新しました。':'保存できませんでした。';paint()});
 const clear=b('閲覧履歴を消す',()=>{put('trail',[]);paint()});
 const backup=b('端末の手帳を控える',()=>{const u=URL.createObjectURL(new Blob([JSON.stringify({stars:fav,notes:notes3},null,2)],{type:'application/json'}));const l=a('',u);l.download='mikaikai-notes.json';l.click();setTimeout(()=>URL.revokeObjectURL(u),1000)});
 const erase=b('端末の手帳を初期化',()=>{if(!confirm('この端末のメモ、お気に入り、閲覧履歴を消去しますか？'))return;try{for(const k of ['memo','stars','trail','log'])localStorage.removeItem('ml3-'+k);render('my-lab')}catch{hint.textContent='消去できませんでした。'}});
 desk.append(grid(box('',book,shelf),box('card3',h('研究員手帳'),privateInfo,label('資料を選ぶ',current),url,row(star),label('自分のメモ',text),row(save,backup),hint,consent,row(clear,erase),saved,actions)));
 load();paint();
 if(!owner){actions.append(a('研究員登録・ログイン','#join'));return}
 const res=await db.from('research_comments').select('article_id,body,status,created_at').eq('author_id',owner).in('status',['published','pending']).order('created_at',{ascending:false}).limit(100);
 if(owner!==uid||!actions.isConnected)return;
 if(res.error){actions.append(dim('コメント履歴を取得できませんでした。'));return}
 comments=res.data;loaded=true;paint();
 actions.append(fold('自分のコメント・返信　直近100件',...comments.map(x=>box('pair3',a(x.status==='published'?'公開済み':'承認待ち',x.article_id===file(16)?'#research-requests':'#'+x.article_id),p(x.body)))));
}
// Approved community ballots use the same review queue as research requests.
// No implicit submission. A vote is a public comment, clearly labelled before sending.
const ballotTag='【研究投票】';
const ballotText=(k,i)=>ballotTag+(k==='week'?'週／'+weekNames[i]:'日／'+lens[i]);
function publicResults(comments,member){
 const d=dayNo(),week=d-(d+3)%7,month=jst().slice(0,7),seen=new Set(),totals=[],popular=[];
 let monthVotes=0,monthStories=0,participated=0;
 for(const x of comments){
  const posted=Math.floor((Date.parse(x.created_at)+32400000)/86400000);
  if(!Number.isFinite(posted)||posted>d||x.is_ai||x.status!=='published')continue;
  if(x.article_id!==file(16)){
   if(posted>=week){let hit=popular.find(y=>y.id===x.article_id);if(!hit)popular.push(hit={id:x.article_id,n:0});hit.n++}
   continue
  }
  if(x.body.startsWith(approvalTag)&&onDay(posted).startsWith(month))monthStories++;
  if(!x.body.startsWith(ballotTag))continue;
  const kind=x.body.startsWith(ballotTag+'週')?'week':'day',choice=[0,1,2].find(i=>ballotText(kind,i)===x.body);
  const period=onDay(kind==='week'?posted-(posted+3)%7:posted),key=[period,kind,x.author_id].join('/');
  if(choice==null||seen.has(key))continue;
  seen.add(key);if(kind==='day'&&period.startsWith(month))monthVotes++;
  let row=totals.find(y=>y.period===period&&y.kind===kind&&y.choice===choice);
  if(!row)totals.push(row={period,kind,choice,n:0,mine:false});
  row.n++;if(member&&x.author_id===member){row.mine=true;participated++}
 }
 return {community:true,today:onDay(d),monday:onDay(week),totals,monthVotes,monthStories,participated,popular:popular.sort((x,y)=>y.n-x.n).slice(0,5)}
}
async function community(member){
 const since=Math.min(dayNo()-14,Math.floor(Date.parse(jst().slice(0,7)+'-01')/86400000));
 let xs=[];
 for(let i=0;i<10;i++){
  const res=await db.from('research_comments').select('article_id,body,created_at,status,is_ai,author_id').eq('status','published').eq('is_ai',false).is('parent_id',null).gte('created_at',onDay(since)+'T00:00:00+09:00').order('created_at',{ascending:false}).order('id').range(i*250,i*250+249);
  if(res.error)throw res.error;
  xs.push(...res.data);
  if(res.data.length<250)return publicResults(xs,member)
 }
 throw Error('volume')
}
async function votePublic(kind,choice,period){
 const now=dayNo(),today=kind==='week'?onDay(now-(now+3)%7):onDay(now);
 if(period!==today||!uid)throw Error('period');
 const res=await db.from('research_comments').insert({article_id:file(16),author_id:uid,parent_id:null,body:ballotText(kind,choice),ai_requested:false});
 if(res.error)throw res.error
}
function route(move=false){
 const hash=location.hash.slice(1);
 if(lookup.has(hash))seen(hash);
 if(hash.startsWith('field-'))seen(hash.slice(6));
 if(hash.startsWith('trail-'))seen(visits.find(v=>'trail-'+v.id===hash)?.record?.id);
 if(roomIds.includes(hash)||hash==='lab3')render(hash==='lab3'?'tonight':hash,move);
 else if(!room)render('tonight');else if(room==='radio')stopSound();
}
function render(name,move=false){
 if(!ready||!roomIds.includes(name))return;
 stopSound();stopSound=()=>{};room=name;
 for(const id of roomIds){if(id===room)$(id).setAttribute('aria-current','page');else $(id).removeAttribute('aria-current')}
 desk.replaceChildren();
 try{
  if(!papers.length)throw Error('資料未取得');
  if(['life','kagemaru'].includes(name)&&!visits.length)desk.append(dim(journeyReady?'訪問記録を取得できませんでした。少し後に再度お試しください。':'公開対象の訪問記録を照合中…'),a('巡礼資料へ','#pilgrimage'));
  else ({tonight:night,relations:graph,'my-town':town,kagemaru:kage,life,radio,stories,'my-lab':notebook})[name]();
 }catch(err){desk.replaceChildren(p('この研究室を開けませんでした。記事一覧からも調査できます。'),a('研究記事へ','./records/'));console.warn('Lab 3',err)}
 if(move)lab.scrollIntoView({block:'start'})
}
window.nightLab={
 auth(client,member){const different=uid!==member;db=client;uid=member;const v=++version;
  if(different){stats=user=undefined;if(room==='my-lab'||room==='stories'||room==='tonight')render(room)}
  setTimeout(()=>connect(v),0)
 },
 books(pr,original){
  seedLines=original;
  pr.then(s=>{({rows,notes,photos}=s);papers=[...rows,...notes];lookup=new Map(papers.map(r=>[r.id,r]));ready=true;route(roomIds.includes(location.hash.slice(1)));});
  setTimeout(()=>{if(!journeyReady){journeyReady=true;if(['life','kagemaru'].includes(room))render(room)}},15000)
 },
 journey(v,g){visits=v;hex=g;journeyReady=true;if(['life','kagemaru','tonight','my-town'].includes(room))render(room)},
 tools,lines
};
document.addEventListener('click',e=>{
 const visit=e.target?.closest?.('button[data-visit]')?.dataset.visit;
 if(visit)seen(visits.find(v=>v.id===visit)?.record?.id);
 const id=e.target?.closest?.('article[id]')?.id;
 if(id)seen(id);
});
window.addEventListener('hashchange',()=>route(true));
window.addEventListener('pagehide',()=>stopSound());
window.addEventListener('pageshow',e=>{if(e.persisted&&room==='my-lab')render(room)});
lab.querySelector('.rooms').addEventListener('click',ev=>{if(ev.target.hash===location.hash&&roomIds.includes(ev.target.id)){ev.preventDefault();render(ev.target.id,true)}});
let day=dayNo();
document.addEventListener('visibilitychange',()=>{if(document.hidden||day===dayNo())return;day=dayNo();if(room==='tonight'){stats=null;render(room)}if(db)connect(++version)});
})();
