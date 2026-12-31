"""Offline integrity test. --external prints a deduplicated HTTPS review queue only."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin,urlsplit
import json,re,sys,xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1]
origin="https://mikaikai-lab.github.io/"
def read(p):return (root/p).read_text(encoding='utf-8')
def data(p):return json.loads(read(p))
catalog=data('records/catalog.json')
articles=data('articles.json')
assert len(catalog)==len(set(catalog))
assert len({a['id'] for a in articles})==len(articles)
assert set(catalog)=={a['id'] for a in articles if not a.get('sample')}
assert all(re.fullmatch('FILE-[0-9]{6}',a) for a in catalog)
assert len(set(data('hexagrams.json')))==64
external=set()
class Check(HTMLParser):
 def __init__(self):
  super().__init__();self.ids=set();self.urls=[]
 def handle_starttag(self,tag,attrs):
  d=dict(attrs)
  if 'id' in d:
   assert d['id'] not in self.ids,d['id']
   self.ids.add(d['id'])
  for key in ('href','src'):
   if d.get(key):self.urls.append(d[key])
pages=['','records/']+['records/'+k+'/' for k in catalog]
assert set(e.text for e in ET.parse(root/'sitemap.xml').iter() if e.tag.endswith('}loc'))=={origin+x for x in pages}
parsed={}
for path in pages:
 doc=Check();doc.feed(read(path+'index.html'));parsed[path]=doc
 assert any(u.startswith('https://poke-kawanishi-time.jokeystork128.chatgpt.site/') for u in doc.urls),path
for a in articles:
 if a.get('field'):parsed[''].ids.add('field-'+a['id'])
 assert all(x in catalog for x in a.get('related',[]))
 for s in a.get('sources',[]):
  if 'https://' in s: external.add('https://'+s.split('https://',1)[1])
parsed[''].ids.update(a['id'] for a in articles)
notes=sum((data('field-notes/'+str(i)+'.json') for i in range(1,6)),[])
photos=data('field-notes/photos.json')
assert len({n['id'] for n in notes})==len(notes)
assert len({(n['fieldPref'],n['field']) for n in notes})==len(notes)
for n in notes:
 assert re.fullmatch(r'NOTE-\d{3}',n['id']) and type(n['review']) is bool,n
 parsed[''].ids.add('field-'+n['id'])
 assert all(n[k] for k in ['title','summary','thought','source','field','fieldPref'])
 assert len(n['talk'])>=4 and len(n['talk'])%2==0 and all(n['talk'])
 assert not {'id_raw','day','quote','mapKey','video','gua'}&n.keys()
 external.add(n['url'])
 if 'point' in n:
  p=n['point']
  assert not n['review'] and 20<p['lat']<46 and 122<p['lon']<154
  external.add(p['source'])
for key,p in photos.items():
 assert key in catalog or any(n['id']==key and not n['review'] for n in notes)
 assert p['credit'] and p['alt'] and p['license']
 assert urlsplit(p['source']).hostname=='commons.wikimedia.org'
 assert urlsplit(p['src']).hostname=='upload.wikimedia.org'
 external.update([p['src'],p['source'],p['licenseUrl']])
assert all(urlsplit(u).scheme=='https' and urlsplit(u).hostname and not urlsplit(u).username for u in external)
for p,doc in parsed.items():
 for href in doc.urls:
  url=urlsplit(urljoin(origin+p,href))
  assert url.scheme=='https',href
  if url.hostname!='mikaikai-lab.github.io':
   external.add(url.geturl());continue
  local=url.path.lstrip('/')
  if local in parsed:
   assert not url.fragment or url.fragment in parsed[local].ids,(p,href)
  elif local!='logo.png':
   assert (root/local).is_file(),(p,href)
for post in data('x-latest.json')['posts'][:5]:
 for line in post['text'].split():
  if line.startswith(origin):
   u=urlsplit(line.rstrip('。、）'))
   assert u.path[1:] in parsed,line
   assert not u.fragment or u.fragment in parsed[u.path[1:]].ids or re.fullmatch('trail-[0-9a-f]{16}',u.fragment),line
for entry in data('mystery-news.json')['items']:
 if entry.get('record'):assert entry['record'] in catalog
 for v in entry.values():
  if isinstance(v,str) and v.startswith('https://'):external.add(v)
log=data('research-log.json')
for j in log['journal']:assert j['record'] in catalog
for _,_,k in log['timeline']:assert k in catalog
print('PASS',len(pages),'pages,',sum(len(x.urls) for x in parsed.values()),'references. Catalog, X, news, journal, anchors and sitemap consistent.')
print('PASS',len(notes),'notes,',sum(n['review'] for n in notes),'under review,',sum('point' in n for n in notes),'mapped,',len(photos),'photo credits')
if '--external' in sys.argv:
 print(*sorted(u for u in external if not u.startswith(('https://social-plugins.line.me','https://x.com/search'))),sep='\n')
