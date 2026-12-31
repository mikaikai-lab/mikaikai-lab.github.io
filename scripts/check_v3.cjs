// Offline deterministic tests. No account session or write network access.
'use strict';
const fs=require('fs'),assert=require('assert/strict'),vm=require('vm'),{execFileSync}=require('child_process');
process.chdir(__dirname+'/..');
const read=p=>fs.readFileSync(p,'utf8'),data=p=>JSON.parse(read(p));
const site='https://mikaikai-lab.github.io',src=read('research-pilot.js');
const related=vm.runInNewContext('('+src.slice(src.indexOf('function relatedPage('),src.indexOf('const updates =')).trim()+')',{URL});
const u=site+'/records/FILE-000006/',f=site+'/#FILE-000013',r=site+'/#research-requests',outside='https://example.org/?u=';
for(const [sample,expected] of [[u,u],[u.slice(0,-1),u],[f,f],[r,r],['第六感「'+u+'」。',u],[outside+u,''],[outside+' '+site+'/ '+u,u],[site+'.example.org/ '+r,r],[site+'@example.org/',''],[site+'/records/FILE-000006/?q=1#x',u+'?q=1#x'],[outside+f+' '+u+'。',u]])assert.equal(related(sample),expected);
const posts=data('x-latest.json').posts.slice(0,5);assert.equal(posts.length,5);
for(const {text} of posts){
 const expected=text.match(/(?:^|[\s「（])https:\/\/mikaikai-lab\.github\.io\/(?:records\/FILE-\d{6}\/|#(?:FILE-\d{6}|research-requests))/)?.[0]?.trim().replace(/^[「（]/,'');
 const url=related(text);if(expected)assert.equal(url,expected);if(url)assert.equal(new URL(url).origin,site);
 console.log('X',url.replace(site,'')||'no site URL')
}
const script=read('v3.js');
const math=vm.runInNewContext(script.slice(script.indexOf('const onDay='),script.indexOf('const roomIds='))+
 script.slice(script.indexOf('const lens='),script.indexOf('function poll('))+
 "const approvalTag='【体験談】';"+script.slice(script.indexOf("const ballotTag="),script.indexOf('async function community('))+
 '({publicResults,leader,ballotText,dayNo})');
const x=(id,d,c,status='published',kind='day')=>({body:math.ballotText(kind,c),status,author_id:id,article_id:'FILE-000016',created_at:new Date((math.dayNo()+d)*86400000).toISOString()});
const votes=math.publicResults([x('a',0,1),x('a',0,2),x('b',0,0,'pending'),x('a',-1,0),x('a',0,1,'published','week'),x('c',0,1)],'a');
assert.equal(votes.totals.length,3);assert.equal(votes.totals[0].n,2);assert.equal(votes.participated,3);
assert.equal(math.leader([1,1,0]),-1);assert.equal(math.leader([1,1,2]),2);assert.equal(math.leader([0,0,0]),-1);
const visit={施設名:'試験神社',地域:'京都府',占者:'影丸',公開用感想:'梅花心易記録\n占者：影丸\n参拝地：試験神社\n日付：2020年1月1日\n本卦：乾為天\n言葉：テスト',動画URL:'https://youtu.be/FAKEexample?t=1m20s'};
const v=JSON.parse(execFileSync(process.execPath,['scripts/project_visits.mjs'],{input:JSON.stringify([visit,visit,{...visit,料理:true},{...visit,hidden:true},{...visit,占者:'別人'},{...visit,地域:'東京都',公開用感想:visit.公開用感想.replace('2020','2099')},{...visit,施設名:'食堂'}])}));
assert.equal(v.length,1);assert.equal(v[0].second,80);
const feed=data('v3-feed.json'),html=read('index.html');
assert.deepEqual(feed.articles.map(x=>x.id),data('records/catalog.json').slice(0,10));
for(const u of Object.values(feed.rooms))assert.ok(html.includes('id="'+new URL(u).hash.slice(1)+'"'));
console.log('PASS X latest 5 plus 11 URL cases, ballot deduplication, pending, tie and no-vote, date exclusion, portal import, timestamps, published feed.');
const closing=JSON.parse(script.split('const closing=')[1].split(';\nconst prompts=')[0]);
const locations=[...data('articles.json').filter(r=>r.field),...[1,2,3,4,5].flatMap(n=>data('field-notes/'+n+'.json'))];
for(const r of locations){
 if((r.talk||[]).length>=10)continue;
 assert.equal(closing[r.id]?.length,2,r.id);
 assert.ok(closing[r.id].every(t=>typeof t==='string'&&t.trim()),r.id)
}
assert.equal(new Set(Object.values(closing).map(pair=>pair.join(' '))).size,Object.keys(closing).length);
console.log('PASS',locations.length,'dialogues with distinct endings or complete scripts');
