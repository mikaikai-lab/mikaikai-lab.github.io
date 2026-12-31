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
if '--external' in sys.argv:
 print(*sorted(u for u in external if not u.startswith(('https://social-plugins.line.me','https://x.com/search'))),sep='\n')
