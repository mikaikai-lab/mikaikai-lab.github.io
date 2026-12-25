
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

  window.startResearchPilot = (db, projectUrl, publicKey) => {
    const guideButton = guideForm.querySelector('button');
    const pollButton = pollForm.querySelector('button');
    let session = null;
    let pollVersion = 0;
    let guideVersion = 0;
    async function call(action, fields = {}) {
      const headers = { apikey: publicKey, 'Content-Type': 'application/json' };
      if (session) headers.Authorization = 'Bearer ' + session.access_token;
      const response = await fetch(projectUrl + '/functions/v1/research-site', {
        method: 'POST', headers,
        body: JSON.stringify({ action, authenticated: Boolean(session), ...fields }),
        signal: AbortSignal.timeout(40000),
      });
      if (!response.ok) throw { status: response.status };
      return response.json();
    }
    async function loadPoll() {
      const version = ++pollVersion;
      try {
        const poll = await call('poll');
        if (version === pollVersion) showPoll(poll, Boolean(session));
      } catch {
        if (version === pollVersion) pollMessage.textContent = '投票結果を取得できませんでした。ページを再読み込みしてください。';
      }
    }
    db.auth.onAuthStateChange((_event, next) => {
      const changedUser = session?.user?.id !== next?.user?.id;
      session = next;
      if (changedUser) {
        guideVersion++;
        answer.replaceChildren();
        guideButton.disabled = !session;
        guideMessage.textContent = session ? '' : 'ログインすると質問できます。';
      }
      void loadPoll();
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
    guideForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (!session) return;
      const question = new FormData(guideForm).get('question')?.trim();
      if (!question || question.length < 2) return;
      const version = ++guideVersion;
      guideButton.disabled = true;
      answer.replaceChildren();
      guideMessage.textContent = '研究記録を確認中…';
      try {
        const result = await call('ask', { question });
        if (version !== guideVersion) return;
        guideMessage.textContent = '';
        const body = document.createElement('p');
        body.textContent = result.answer || 'この質問に答えられる公開済みの研究記録が見つかりませんでした。';
        answer.append(body);
        const list = document.createElement('ul');
        for (const source of result.sources) {
          const li = document.createElement('li');
          const link = document.createElement('a');
          link.href = '#' + source.id;
          link.textContent = source.title;
          li.append(link);
          list.append(li);
        }
        if (list.childElementCount) answer.append(list);
        else {
          const link = document.createElement('a');
          link.href = '#research-requests';
          link.textContent = '調査依頼を書く';
          answer.append(link);
        }
      } catch (error) {
        if (version === guideVersion) {
          guideMessage.textContent = error.status === 429
            ? '今日の利用上限に達しました。翌日以降にお試しください。'
            : error.status === 401 ? '再ログインしてお試しください。' : 'AIの回答を取得できませんでした。時間をおいてお試しください。';
        }
      } finally {
        if (version === guideVersion) guideButton.disabled = !session;
      }
    });
  };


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
        const archive = post.text.match(/https:\/\/mikaikai-lab\.github\.io\/(?:(?:#[\w-]+))?/);
        if (archive) {
          const link = document.createElement('a');
          link.href = archive[0];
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
