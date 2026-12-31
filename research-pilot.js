
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const pollForm = byId('research-poll-form');
  const guideForm = byId('research-guide-form');
  const pollMessage = byId('research-poll-message');
  const guideMessage = byId('research-guide-message');
  const answer = byId('research-guide-answer');
  const candidates = {
    orbs: '写真に写るオーブはなぜ丸い？',
    kokkuri: 'こっくりさんの硬貨はなぜ動く？',
    kisaragi: 'きさらぎ駅の話はどこから広まった？',
  };
  function showPoll(poll, signedIn, message) {
    for (const choice of Object.keys(candidates)) {
      pollForm.querySelector('[data-count="' + choice + '"]').textContent = '（' + poll.counts[choice] + '票）';
    }
    for (const radio of pollForm.elements.choice) radio.checked = radio.value === poll.choice;
    pollForm.querySelector('fieldset').disabled = !signedIn || poll.closed;
    const button = pollForm.querySelector('button');
    button.disabled = !signedIn || poll.closed;
    button.textContent = poll.choice ? '投票を変更する' : '投票する';
    if (!poll.closed) {
      pollMessage.textContent = message || (signedIn ? (poll.choice ? '投票済みです。' : '候補を選んで投票してください。') : '投票するにはログインしてください。');
      return;
    }
    const highest = Math.max(...Object.values(poll.counts));
    const winners = Object.keys(candidates).filter(key => poll.counts[key] === highest);
    if (!highest) pollMessage.textContent = '投票を締め切りました。投票は0件でした。';
    else if (winners.length === 1) pollMessage.textContent = '投票結果　次の調査テーマは「' + candidates[winners[0]] + '」です。';
    else pollMessage.textContent = '投票結果　' + winners.map(key => '「' + candidates[key] + '」').join('・') + 'が同票です。';
  }


  const themeButton = byId('research-theme');
  function renderTheme() {
    const dark = document.documentElement.dataset.theme === 'dark';
    themeButton.setAttribute('aria-pressed', String(dark));
    themeButton.textContent = 'ダーク表示';
    themeButton.title = dark ? '明るい表示に切り替える' : 'ダーク表示に切り替える';
    byId('research-x-timeline').querySelector('a.twitter-timeline')
      ?.setAttribute('data-theme', dark ? 'dark' : 'light');
  }
  renderTheme();
  themeButton.addEventListener('click', () => {
    const selectedTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = selectedTheme;
    try { localStorage.setItem('mikaikai-theme', selectedTheme); } catch {}
    renderTheme();
  });

  const questionField = guideForm.elements.question;
  const searchButton = guideForm.querySelector('button[value="search"]');
  const guideButton = guideForm.querySelector('button[value="ai"]');
  const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;
  const normalize = value => String(value || '').normalize('NFKC').toLowerCase().trim();
  let askGuide;
  let requestVersion = 0;

  function articleLink(id, title) {
    const link = document.createElement('a');
    link.href = '#' + id;
    link.textContent = title;
    link.addEventListener('click', event => {
      if (location.hash === link.hash && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        revealResearchArticle();
      }
    });
    return link;
  }

  function requestLink() {
    const link = document.createElement('a');
    link.href = '#research-requests';
    link.textContent = '調査依頼を見る';
    answer.append(link);
  }

  async function searchArchive(question, version, lead = '') {
    const articles = await archiveReady;
    if (version !== requestVersion) return;
    if (!articles.length) {
      guideMessage.textContent = lead + '研究記録を読み込めませんでした。再読み込みしてください。';
      return;
    }
    const query = normalize(question);
    const tokens = segmenter
      ? Array.from(segmenter.segment(query), item => item.isWordLike ? item.segment : '').filter(token => token.length >= 2)
      : query.split(/\s+/).filter(Boolean);
    const terms = [...new Set(tokens)].filter(token => !['する','なる','なぜ','どう','どこ','ます','いる','ある','こと','そう','これ','それ','たい','知り'].includes(token));
    const matches = articles.map(article => {
      const title = normalize(article.title);
      const summary = normalize(article.summary);
      const body = normalize(article.body);
      const category = normalize(article.category);
      const score = (title.includes(query) ? 24 : 0) + (summary.includes(query) ? 12 : 0)
        + (body.includes(query) ? 5 : 0) + (category.includes(query) || normalize(article.id) === query ? 15 : 0)
        + terms.reduce((sum, term) => sum + (title.includes(term) ? 5 : summary.includes(term) ? 3 : body.includes(term) ? 1 : 0), 0);
      return { article, score };
    }).filter(row => row.score > 0).sort((a, b) => b.score - a.score);
    guideMessage.textContent = lead + (matches.length ? '関連する研究記録 ' + matches.length + '件' : '該当する研究記録はまだありません。');
    if (!matches.length) {
      requestLink();
      return;
    }
    const list = document.createElement('ul');
    for (const {article} of matches.slice(0, 5)) {
      const item = document.createElement('li');
      item.append(articleLink(article.id, article.title + (article.sample ? '（サンプル）' : '')));
      list.append(item);
    }
    answer.append(list);
  }

  guideForm.addEventListener('submit', async event => {
    event.preventDefault();
    const question = questionField.value.trim();
    if (!question) return;
    const version = ++requestVersion;
    answer.replaceChildren();
    if (event.submitter !== guideButton || !askGuide) {
      guideButton.disabled = !askGuide;
      guideMessage.textContent = '研究記録を検索中…';
      await searchArchive(question, version);
      return;
    }
    if (question.length < 2) {
      guideMessage.textContent = 'AIへの質問は2文字以上で入力してください。';
      return;
    }
    guideButton.disabled = true;
    guideMessage.textContent = 'AIが研究記録を確認中…';
    try {
      const result = await askGuide(question);
      if (version !== requestVersion) return;
      answer.replaceChildren();
      guideMessage.textContent = '';
      const body = document.createElement('p');
      body.textContent = result.answer || 'この質問に答えられる公開済みの研究記録が見つかりませんでした。';
      answer.append(body);
      if (!result.sources.length) {
        requestLink();
        return;
      }
      const list = document.createElement('ul');
      for (const source of result.sources) {
        const item = document.createElement('li');
        item.append(articleLink(source.id, source.title));
        list.append(item);
      }
      answer.append(list);
    } catch (error) {
      if (version !== requestVersion) return;
      const lead = error.status === 429 ? 'AIの利用枠に達しました。' : 'AIの回答を取得できませんでした。';
      await searchArchive(question, version, lead);
    } finally {
      if (version === requestVersion) guideButton.disabled = false;
    }
  });
  document.querySelectorAll('[data-research-query]').forEach(button => {
    button.addEventListener('click', () => {
      questionField.value = button.dataset.researchQuery;
      guideForm.requestSubmit(searchButton);
    });
  });

  window.startResearchPilot = (db, projectUrl, publicKey) => {
    const pollButton = pollForm.querySelector('button');
    let session = null;
    let pollVersion = 0;
    async function call(action, fields = {}, authenticated = Boolean(session)) {
      const headers = { apikey: publicKey, 'Content-Type': 'application/json' };
      if (authenticated && session) headers.Authorization = 'Bearer ' + session.access_token;
      const response = await fetch(projectUrl + '/functions/v1/research-site', {
        method: 'POST', headers,
        body: JSON.stringify({ action, authenticated, ...fields }),
        signal: AbortSignal.timeout(40000),
      });
      if (!response.ok) throw { status: response.status };
      return response.json();
    }
    askGuide = async question => {
      if (session) {
        try { return await call('ask', { question }); }
        catch (error) { if (error.status !== 401) throw error; }
      }
      return call('ask_guest', { question }, false);
    };
    guideButton.disabled = false;
    async function loadPoll() {
      const version = ++pollVersion;
      try {
        const poll = await call('poll');
        if (version === pollVersion) showPoll(poll, Boolean(session));
      } catch {
        if (version === pollVersion) pollMessage.textContent = '投票結果を取得できませんでした。ページを再読み込みしてください。';
      }
    }
    db.auth.onAuthStateChange((event, next) => {
      const changedUser = session?.user?.id !== next?.user?.id;
      session = next;
      if (event === 'INITIAL_SESSION' || changedUser) void loadPoll();
    });
    pollForm.addEventListener('submit', async event => {
      event.preventDefault();
      const choice = new FormData(pollForm).get('choice');
      if (!session || !choice) return;
      const version = ++pollVersion;
      pollButton.disabled = true;
      pollMessage.textContent = '投票を送信中…';
      try {
        const poll = await call('vote', { choice });
        if (version === pollVersion) showPoll(poll, Boolean(session), '投票を保存しました。');
      } catch (error) {
        if (version !== pollVersion) return;
        if (error.status === 409) { void loadPoll(); return; }
        pollButton.disabled = !session;
        pollMessage.textContent = '投票を保存できませんでした。もう一度お試しください。';
      }
    });
  };

  function relatedPage(text) {
    let fallback = '';
    // Examine whole URLs so an external link's query cannot supply a site link.
    for (const [raw] of text.matchAll(/https?:\/\/[^\s<>"'「」『』【】（）、。！？…]+/gi)) {
      let url;
      try { url = new URL(raw.replace(/[.,;:!?)\]}]+$/, '')); }
      catch { continue; }
      if (url.origin !== 'https://mikaikai-lab.github.io' || url.username || url.password) continue;
      if (/^\/records\/FILE-\d{6}\/?$/.test(url.pathname)) {
        if (!url.pathname.endsWith('/')) url.pathname += '/';
        return url.href;
      }
      if (url.pathname !== '/') continue;
      if (/^#(?:FILE-\d{6}|research-requests)$/.test(url.hash)) return url.href;
      // Keep existing section and home links when there is no specific destination.
      if (!fallback && (!url.hash || /^#[\w-]+$/.test(url.hash))) fallback = url.href;
    }
    return fallback;
  }

  const updates = byId('research-x-posts');
  fetch('./x-latest.json', { cache: 'no-cache' })
    .then(response => {
      if (!response.ok) throw new Error('x feed');
      return response.json();
    })
    .then(data => {
      if (!Array.isArray(data.posts) || !data.posts.length) return;
      const output = document.createDocumentFragment();
      const format = new Intl.DateTimeFormat('ja-JP', {
        timeZone: 'Asia/Tokyo', year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
      });
      for (const post of data.posts.slice(0, 5)) {
        const stamp = new Date(post.sentAt);
        if (typeof post.text !== 'string' || !Number.isFinite(stamp.getTime())) continue;
        const item = document.createElement('li');
        const time = document.createElement('time');
        time.dateTime = stamp.toISOString();
        time.textContent = format.format(stamp) + '（日本時間）';
        const message = document.createElement('p');
        message.textContent = post.text.replace(/https?:\/\/[^\s]+/g, '').trim();
        item.append(time, message);
        const archive = relatedPage(post.text);
        if (archive) {
          const link = document.createElement('a');
          link.href = archive;
          link.textContent = '関連ページを開く';
          item.append(link);
        }
        output.append(item);
      }
      if (output.childNodes.length) updates.replaceChildren(output);
    })
    .catch(() => {});

  const timeline = byId('research-x-timeline');
  const loadTimeline = () => {
    const script = document.createElement('script');
    script.src = 'https://platform.twitter.com/widgets.js';
    script.async = true;
    document.head.append(script);
  };
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        loadTimeline();
      }
    }, { rootMargin: '240px' });
    observer.observe(timeline);
  } else loadTimeline();
  if (!window.supabase) pollMessage.textContent = '研究員機能を読み込めませんでした。ページを再読み込みしてください。';
})();
