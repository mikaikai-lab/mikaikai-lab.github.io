#!/usr/bin/env python3
"""Regenerate crawlable, static research article pages from articles.json."""
from pathlib import Path
import json
import re
from html import escape
from urllib.parse import urlparse, quote
ROOT = Path(__file__).resolve().parents[1]
BASE = "https://mikaikai-lab.github.io/"
records = [r for r in json.loads((ROOT/"articles.json").read_text(encoding="utf-8")) if not r.get("sample") and re.fullmatch(r"FILE-\d+", r["id"])]
records.sort(key=lambda r:(r.get("published",""),r["id"]),reverse=True)
def e(x): return escape(str(x or ""),quote=True)
def href(r): return BASE+"records/"+r["id"]+"/"
def page(title, description, url, main, prefix, article=False):
    return f'''<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark light">
<title>{e(title)}｜未解界研究所</title><meta name="description" content="{e(description)}">
<link rel="canonical" href="{e(url)}"><meta property="og:type" content="{'article' if article else 'website'}">
<meta property="og:title" content="{e(title)}｜未解界研究所"><meta property="og:description" content="{e(description)}"><meta property="og:url" content="{e(url)}"><meta property="og:image" content="{BASE}logo.png"><meta name="twitter:card" content="summary_large_image">
<script>try{{document.documentElement.dataset.theme=localStorage.getItem('mikaikai-theme')==='light'?'light':'dark'}}catch{{}}</script>
<link rel="stylesheet" href="{prefix}records/record.css?v=1"><script src="{prefix}records/record.js?v=1" defer></script>
</head><body><header><a class="brand" href="{prefix}"><img src="{prefix}logo.png" width="44" height="44" alt="">未解界研究所</a><nav aria-label="メイン"><a href="{prefix}">トップ</a><a href="{prefix}records/">研究記録</a><a href="{prefix}#mystery-news">未解界速報</a><button type="button" id="page-theme">表示切替</button></nav></header>
<main>{main}</main>
<footer><a class="portal-link" href="https://poke-kawanishi-time.jokeystork128.chatgpt.site/" rel="noopener noreferrer">ポーク河西の時間｜総合HP ↗</a>（閲覧制限あり）<br><a href="{prefix}#pilgrimage">影丸巡礼怪異録</a> · <a href="{prefix}#about">研究理念</a> · <a href="{prefix}#join">研究員募集</a> · <a href="https://x.com/mikaikai_lab">公式X</a><p>未解界研究所 / MIKAIKAI</p></footer></body></html>'''
def sources(r):
    out = []
    for s in r.get("sources",[]):
        m = re.fullmatch(r"(.*?)\s+(https://\S+)",s)
        if m and urlparse(m[2]).netloc:
            out.append(f'<li><a href="{e(m[2])}" rel="noopener noreferrer">{e(m[1])} ↗</a></li>')
        else: out.append(f"<li>{e(s)}</li>")
    return "".join(out) or "<li>未調査</li>"
def article(r):
    same=[x for x in records if x["category"]==r["category"] and x["id"]!=r["id"]]
    other=[x for x in records if x["id"]!=r["id"] and x not in same]
    linked=[x for k in r.get("related",[]) for x in records if x["id"]==k and x["id"]!=r["id"]]
    related=(linked+[x for x in same+other if x not in linked])[:3]
    visit=f'<p><a href="../../#field-{e(r["id"])}">影丸の易と照らし合わせる →</a></p>' if r.get("field") else ""
    credit=f'<p><small>調査・執筆　{e(r.get("author"))}　／　{e(r.get("stage"))}</small></p>' if r.get("author") else ""
    body="".join(f"<p>{e(p)}</p>" for p in r.get("body","").splitlines() if p.strip())
    main=f'''<p class="crumb"><a href="../">研究記録一覧</a> / {e(r["category"])}</p>
<article><div class="meta"><span>{e(r["category"])}</span><span>{e(r["classification"])}</span><time datetime="{e(r.get("published"))}">{e(r.get("published"))}</time></div>
<h1>{e(r["title"])}</h1><p class="lead">{e(r["summary"])}</p>
{credit}<div class="article-body">{body}</div>{visit}<section class="question"><h2>あなたはどう考える？</h2><p>{e(r.get("question"))}</p><a class="primary" href="../../#{e(r["id"])}">研究討論室のある記事画面へ →</a></section>
<section class="sources"><h2>出典・記録</h2><ul>{sources(r)}</ul><p><small>AI利用：あり　訂正履歴：{e(" / ".join(r.get("corrections",[])) or "なし")}</small></p></section>
<div class="share"><button id="share-page" type="button">記事を共有・リンクをコピー</button><a href="https://social-plugins.line.me/lineit/share?url={e(quote(href(r),safe=""))}" target="_blank" rel="noopener noreferrer">LINEで共有 ↗</a><span id="share-status" role="status"></span><input id="share-url" type="url" aria-label="共有URL" readonly hidden></div></article>
<section class="related"><h2>ほかの研究記録</h2><ul>{''.join(f'<li><a href="../{e(x["id"])}/">{e(x["title"])}</a></li>' for x in related)}</ul><a href="../">全記事を見る →</a></section>'''
    return page(r["title"],r["summary"],href(r),main,"../../",True)
dest=ROOT/"records"
dest.mkdir(exist_ok=True)
for r in records:
    folder=dest/r["id"]; folder.mkdir(exist_ok=True)
    (folder/"index.html").write_text(article(r),encoding="utf-8")
cards="".join(f'<article class="record-card"><div class="meta"><span>{e(r["category"])}</span><time datetime="{e(r.get("published"))}">{e(r.get("published"))}</time></div><h2><a href="./{e(r["id"])}/">{e(r["title"])}</a></h2><p>{e(r["summary"])}</p></article>' for r in records)
(dest/"index.html").write_text(page("研究記録一覧","都市伝説・怪異・自然現象など、出典付き研究記録の一覧。",BASE+"records/",f'<h1>研究記録一覧</h1><a href="../#pilgrimage">影丸巡礼怪異録へ →</a><p class="lead">不思議な現象や言い伝えを、資料とともに考える。</p><div class="records-grid">{cards}</div>',"../"),encoding="utf-8")
(dest/"catalog.json").write_text(json.dumps([r["id"] for r in records],ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
urls=[BASE,BASE+"records/"]+[href(r) for r in records]
(ROOT/"sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+"".join(f"  <url><loc>{e(u)}</loc></url>\n" for u in urls)+"</urlset>\n",encoding="utf-8")
(ROOT/"robots.txt").write_text("User-agent: *\nAllow: /\nSitemap: "+BASE+"sitemap.xml\n",encoding="utf-8")
print(f"{len(records)} published records generated")

# Public, stable integration surface. No member, portal or visit data.
(ROOT/"v3-feed.json").write_text(json.dumps(dict(version=3,home=BASE,rooms={k:BASE+"#"+k for k in ["tonight","relations","my-town","kagemaru","life","radio","stories","my-lab"]},articles=[dict(id=a['id'],title=a['title'],url=href(a),date=a.get('published'),summary=a['summary']) for a in records[:10]]),ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
