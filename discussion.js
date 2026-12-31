(() => {
  'use strict';

  const join = document.getElementById('research-auth');
  const dialog = document.getElementById('research-dialog');
  const dialogContent = dialog.querySelector('.research-dialog-content');
  const discussionArea = document.querySelector('main');
  const status = document.getElementById('research-auth-status');
  const authForm = document.getElementById('research-auth-form');
  const profileForm = document.getElementById('research-profile-form');
  const recoveryForm = document.getElementById('research-recovery-form');
  const admin = document.getElementById('research-admin');
  const thread = document.getElementById('research-thread');
  const composer = document.getElementById('research-composer');
  const composerSubmit = composer.querySelector('button[type="submit"]');
  const composerHome = document.createComment('Article comment form');
  composer.before(composerHome);
  const commentStatus = document.getElementById('research-comment-status');
  const moderation = document.getElementById('research-moderation');
  const reportForm = document.getElementById('research-report');
  const home = new URL('./', location.href).href;
  const pageSize = 25;
  const autoExpandLimit = 12;
  const fields = 'id,article_id,author_id,parent_id,body,created_at,status,is_ai,research_profiles!research_comments_author_id_fkey(nickname)';
  const dateFormat = new Intl.DateTimeFormat('ja-JP', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Tokyo' });
  let member = null;
  let profile = null;
  let moderator = false;
  let recovering = false;
  let aiAvailable = false;
  let article = null;
  let reportTarget = null;
  let replyTo = null;
  let generation = 0;
  let authGeneration = 0;

  let pressedBackdrop = false;

  function isBackdrop(event) {
    if (event.target !== dialog) return false;
    const { left, top, right, bottom } = dialog.getBoundingClientRect();
    return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom;
  }

  function openDiscussion() {
    pressedBackdrop = false;
    dialog.showModal();
    dialogContent.scrollTop = 0;
  }

  dialog.addEventListener('pointerdown', event => {
    pressedBackdrop = event.button === 0 && isBackdrop(event);
  });
  dialog.addEventListener('click', event => {
    if (pressedBackdrop && isBackdrop(event)) dialog.close();
    pressedBackdrop = false;
  });
  document.getElementById('research-dialog-close').addEventListener('click', () => dialog.close());
  document.getElementById('research-join-link').addEventListener('click', () => dialog.close());

  const sdk = window.supabase;
  if (!sdk) {
    const message = '研究員機能を読み込めませんでした。再読み込みしてください。';
    status.textContent = message;
    discussionArea.addEventListener('click', event => {
      if (!event.target.closest('button[data-research-discuss]')) return;
      document.getElementById('research-article-title').textContent = event.target.closest('article').querySelector('h3').textContent;
      commentStatus.textContent = message;
      openDiscussion();
    });
    return;
  }

  const projectUrl = 'https://areetgbaaoycaanaaoxj.supabase.co';
  const publicKey = 'sb_publishable_1fyKwqcbB0YJ-yByMRNQxw_ErcrJE6C';
  const db = sdk.createClient(projectUrl, publicKey, {
    auth: { detectSessionInUrl: true, flowType: 'pkce' },
  });
  window.startRouteBallot?.(db);
  window.startResearchPilot?.(db, projectUrl, publicKey);

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function action(text, listener) {
    const button = element('button', text);
    button.type = 'button';
    button.addEventListener('click', listener);
    return button;
  }

  function userMessage(error) {
    if (error?.message?.includes('RESEARCH_COMMENT_RATE')) return '連投制限に達しました。少し時間をおいてください。';
    if (error?.message?.includes('RESEARCH_REPORT_RATE')) return '今日の通報上限に達しました。';
    if (error?.message?.includes('RESEARCH_INVALID_PARENT')) return 'この投稿には返信できません。';
    if (error?.code === '23505') return 'すでに送信済みです。';
    if (error?.code === '23514') return '入力内容を確認してください。運営と紛らわしいニックネームは使用できません。';
    if (error?.code === 'email_not_confirmed') return '確認メール内のリンクを開いてからログインしてください。';
    if (error?.code === 'email_address_not_authorized' || error?.code === 'unexpected_failure') return '現在、このメールアドレスに確認メールを送れません。';
    if (error?.code === 'invalid_credentials') return 'メールアドレスまたはパスワードを確認してください。';
    if (error?.status === 429) return 'しばらく待ってから、もう一度お試しください。';
    return '処理できませんでした。時間をおいて再度お試しください。';
  }

  function data(result) {
    if (result.error) throw result.error;
    return result.data;
  }

  async function submit(button, message, work) {
    if (button?.disabled) return;
    if (button) button.disabled = true;
    message.textContent = '';
    try {
      await work();
    } catch (error) {
      message.textContent = userMessage(error);
    } finally {
      if (button) button.disabled = false;
    }
  }

  function updateComposer() {
    if (replyTo) {
      if (composer.parentElement !== replyTo.host) replyTo.host.prepend(composer);
    } else if (composerHome.nextSibling !== composer) {
      composerHome.after(composer);
    }
    composer.hidden = !profile;
    const isRequest = article?.isRequest ?? false;
    const offerAi = Boolean(profile && aiAvailable && !replyTo && !isRequest);
    document.getElementById('research-ai-request').hidden = !offerAi;
    if (!offerAi) composer.elements.ask_ai.checked = false;
    document.getElementById('research-login-note').hidden = Boolean(profile);
    const subject = isRequest ? '調べてほしいこと' : 'この研究記録にコメント';
    document.getElementById('research-reply-to').textContent = replyTo ? '返信先 ' + replyTo.name : subject;
    document.getElementById('research-cancel-reply').hidden = !replyTo;
    const submitLabel = isRequest ? '調査依頼を送る' : 'コメントを送る';
    composerSubmit.textContent = replyTo ? '返信を送る' : submitLabel;
  }

  async function refreshMember(session) {
    const current = ++authGeneration;
    member = session?.user ?? null;
    window.nightLab?.auth(db, recovering ? null : member?.id);
    profile = null;
    moderator = false;
    authForm.hidden = Boolean(member) || recovering;
    document.getElementById('research-google-auth').hidden = Boolean(member) || recovering;
    recoveryForm.hidden = !recovering;
    profileForm.hidden = true;
    document.getElementById('research-signout').hidden = !member;
    admin.hidden = true;
    if (moderation.open) moderation.close();
    if (!member) status.textContent = '';
    if (recovering) join.scrollIntoView();
    updateComposer();

    if (member && !recovering) {
      try {
        const [lookup, permissions] = await Promise.all([
          db.from('research_profiles').select('nickname').eq('id', member.id).maybeSingle(),
          db.rpc('research_is_moderator'),
        ]);
        if (current !== authGeneration) return;
        profile = data(lookup);
        moderator = permissions.data === true;
        profileForm.hidden = Boolean(profile);
        admin.hidden = !moderator;
        status.textContent = profile ? profile.nickname + ' としてログイン中' : '公開用のニックネームを設定してください。';
      } catch (error) {
        if (current === authGeneration) status.textContent = userMessage(error);
      }
    }
    if (current !== authGeneration) return;
    updateComposer();
    if (article && dialog.open) void loadThread();
  }

  const google = document.getElementById('research-google-signin');
  const googleNotice = document.getElementById('research-google-notice');
  google.disabled = true;
  googleNotice.textContent = 'Googleログインの設定を確認中…';
  fetch(projectUrl + '/auth/v1/settings', { headers: { apikey: publicKey } })
    .then(async response => response.ok && (await response.json()).external?.google === true)
    .then(available => {
      google.disabled = !available;
      googleNotice.textContent = available ? '' : 'Googleログインは準備中です。';
    })
    .catch(() => { googleNotice.textContent = 'Googleログインの状態を確認できませんでした。'; });
  google.addEventListener('click', () => void submit(google, googleNotice, async () => {
    data(await db.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: home, queryParams: { prompt: 'select_account' } },
    }));
  }));

  db.rpc('research_ai_enabled').then(result => {
    aiAvailable = result.data === true;
    updateComposer();
  });

  db.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') recovering = true;
    if (event === 'SIGNED_OUT') recovering = false;
    setTimeout(() => void refreshMember(session), 0);
  });

  authForm.addEventListener('submit', event => {
    event.preventDefault();
    const button = event.submitter;
    const values = new FormData(authForm);
    const email = String(values.get('email')).trim();
    const password = values.get('password');
    void submit(button, status, async () => {
      data(await db.auth.signInWithPassword({ email, password }));
      authForm.elements.password.value = '';
    });
  });

  document.getElementById('research-reset').addEventListener('click', event => {
    if (!authForm.elements.email.reportValidity()) return;
    const email = authForm.elements.email.value.trim();
    void submit(event.currentTarget, status, async () => {
      data(await db.auth.resetPasswordForEmail(email, { redirectTo: home }));
      status.textContent = '再設定メールが届いたらリンクを開いてください。';
    });
  });

  recoveryForm.addEventListener('submit', event => {
    event.preventDefault();
    void submit(event.submitter, status, async () => {
      data(await db.auth.updateUser({ password: recoveryForm.elements.password.value }));
      recovering = false;
      recoveryForm.reset();
      status.textContent = 'パスワードを変更しました。';
      await refreshMember(data(await db.auth.getSession()).session);
    });
  });

  profileForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!member) return;
    void submit(event.submitter, status, async () => {
      data(await db.from('research_profiles').insert({
        id: member.id,
        nickname: profileForm.elements.nickname.value.trim(),
      }));
      profileForm.reset();
      await refreshMember(data(await db.auth.getSession()).session);
    });
  });

  document.getElementById('research-signout').addEventListener('click', event => {
    void submit(event.currentTarget, status, async () => {
      data(await db.auth.signOut());
      status.textContent = 'ログアウトしました。';
    });
  });

  async function readComments(parent, offset) {
    let query = db.from('research_comments').select(fields).eq('article_id', article.id);
    query = member ? query.or('status.eq.published,and(status.eq.pending,author_id.eq.' + member.id + ')')
      : query.eq('status', 'published');
    query = parent ? query.eq('parent_id', parent) : query.is('parent_id', null);
    const rows = data(await query.order('created_at', { ascending: Boolean(parent) }).order('id')
      .range(offset, offset + pageSize - 1));
    const ids = rows.filter(row => row.status === 'published').map(row => row.id);
    if (!ids.length) return rows;
    const [totals, active, branches] = await Promise.all([
      db.rpc('research_reaction_totals', { comment_ids: ids }),
      member ? db.from('research_reactions').select('comment_id').eq('user_id', member.id).in('comment_id', ids) : { data: [] },
      db.rpc('research_reply_parents', { parent_ids: ids }),
    ]);
    const counts = new Map(data(totals).map(item => [item.comment_id, item.total]));
    const reacted = new Set(data(active).map(item => item.comment_id));
    const replyParents = new Set((branches.data ?? []).map(item => item.parent_id));
    return rows.map(row => ({
      ...row,
      count: counts.get(row.id) ?? 0,
      reacted: reacted.has(row.id),
      hasReplies: branches.error ? null : replyParents.has(row.id),
    }));
  }

  function commentCard(row, depth, parentName, expansions) {
    const card = element('div', undefined, 'research-comment');
    const name = row.is_ai ? 'AI主任研究員' : row.research_profiles?.nickname ?? '研究員';
    card.append(element('strong', name));
    if (row.is_ai) card.append(element('small', ' AIによる返信', 'tag'));
    card.append(element('small', ' ' + dateFormat.format(new Date(row.created_at))));
    if (depth >= 3) card.append(element('small', '返信先 ' + parentName, 'research-reply-context'));
    card.append(element('p', row.body, 'research-body'));
    if (row.status !== 'published') {
      card.append(element('small', row.status === 'hidden' ? '非表示' : '承認待ち'));
      return card;
    }
    const controls = element('div', undefined, 'research-controls');
    const reaction = action('共感 ' + row.count, () => {
      void submit(reaction, commentStatus, async () => {
        const query = db.from('research_reactions');
        data(await (row.reacted ? query.delete().eq('comment_id', row.id).eq('user_id', member.id)
          : query.insert({ comment_id: row.id, user_id: member.id })));
        row.count = Math.max(0, row.count + (row.reacted ? -1 : 1));
        row.reacted = !row.reacted;
        reaction.textContent = '共感 ' + row.count;
        reaction.setAttribute('aria-pressed', String(row.reacted));
      });
    });
    reaction.disabled = !profile;
    reaction.setAttribute('aria-pressed', String(row.reacted));
    controls.append(reaction);
    if (profile && row.author_id !== member.id) controls.append(action('通報', () => {
      reportTarget = row.id;
      reportForm.hidden = false;
      reportForm.elements.reason.focus();
    }));
    card.append(controls);
    const host = element('div');
    const message = element('p');
    message.setAttribute('role', 'status');
    message.hidden = true;
    host.append(message);
    const replies = element('div', undefined, depth < 2 ? 'research-replies' : 'research-replies-compact');
    const loadReplies = (budget = { remaining: autoExpandLimit }) => {
      expand.remove();
      const page = element('div');
      replies.replaceChildren(page);
      return appendPage(page, row.id, 0, generation, depth + 1, name, budget);
    };
    const expand = action('返信を見る', () => { void loadReplies(); });
    expand.hidden = row.hasReplies === false;
    if (profile) {
      const reply = action('返信', () => {
        if (composerSubmit.disabled) return;
        replyTo = { id: row.id, name, host, message, loadReplies, button: reply };
        message.hidden = false;
        message.textContent = '';
        updateComposer();
        composer.elements.body.focus();
      });
      controls.insertBefore(reply, reaction.nextSibling);
    }
    card.append(host, expand, replies);
    if (row.hasReplies && expansions.remaining > 0) {
      expansions.remaining--;
      void loadReplies(expansions);
    }
    return card;
  }

  async function appendPage(container, parent, offset, requestGeneration, depth, parentName, expansions) {
    const notice = element('p', '読み込み中…');
    container.append(notice);
    try {
      const rows = await readComments(parent, offset);
      if (requestGeneration !== generation) return;
      notice.remove();
      if (!rows.length && offset === 0) container.append(element('p', parent ? '返信はまだありません。' : 'コメントはまだありません。'));
      for (const row of rows) container.append(commentCard(row, depth, parentName, expansions));
      if (rows.length === pageSize) {
        const more = action('さらに表示', () => {
          more.remove();
          void appendPage(container, parent, offset + pageSize, requestGeneration, depth, parentName, { remaining: autoExpandLimit });
        });
        container.append(more);
      }
    } catch (error) {
      if (requestGeneration !== generation) return;
      notice.textContent = userMessage(error);
      container.append(action('再読み込み', event => {
        event.currentTarget.remove();
        notice.remove();
        void appendPage(container, parent, offset, requestGeneration, depth, parentName, expansions);
      }));
    }
  }

  async function loadThread() {
    const current = ++generation;
    replyTo = null;
    updateComposer();
    thread.replaceChildren();
    await appendPage(thread, null, 0, current, 0, null, { remaining: autoExpandLimit });
  }

  function closeReport() {
    reportTarget = null;
    reportForm.reset();
    reportForm.hidden = true;
  }

  discussionArea.addEventListener('click', event => {
    const trigger = event.target.closest('button[data-research-discuss]');
    if (!trigger) return;
    const card = trigger.closest('article');
    article = {
      id: card.id,
      title: card.querySelector('h3').textContent,
      isRequest: card.hasAttribute('data-research-request'),
    };
    replyTo = null;
    composer.reset();
    closeReport();
    commentStatus.textContent = '';
    document.getElementById('research-article-title').textContent = article.title;
    openDiscussion();
    void loadThread();
  });
  dialog.addEventListener('close', () => {
    generation++;
    article = null;
  });
  document.getElementById('research-cancel-report').addEventListener('click', closeReport);
  document.getElementById('research-cancel-reply').addEventListener('click', () => {
    const previous = replyTo;
    if (composerSubmit.disabled) return;
    replyTo = null;
    updateComposer();
    if (previous) {
      previous.message.hidden = true;
      previous.button.focus();
    }
  });

  composer.addEventListener('submit', event => {
    event.preventDefault();
    if (!profile || !article || !dialog.open) return;
    const target = article;
    const reply = replyTo;
    const parent = reply?.id ?? null;
    const body = composer.elements.body.value.trim();
    if (!body) return;
    const wantsAi = aiAvailable && !parent && composer.elements.ask_ai.checked;
    const message = reply?.message ?? commentStatus;
    void submit(event.submitter, message, async () => {
      data(await db.from('research_comments').insert({
        article_id: target.id, author_id: member.id, parent_id: parent, body, ai_requested: wantsAi,
      }));
      if (article !== target || !dialog.open || replyTo !== reply) return;
      message.textContent = '送信しました。管理者の承認後に公開されます。';
      composer.reset();
      replyTo = null;
      if (reply) {
        updateComposer();
        reply.button.focus();
        await reply.loadReplies();
      } else {
        await loadThread();
      }
    });
  });

  reportForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!profile || !reportTarget) return;
    const reason = reportForm.elements.reason.value.trim();
    if (!reason) return;
    void submit(event.submitter, commentStatus, async () => {
      data(await db.from('research_reports').insert({ comment_id: reportTarget, reporter_id: member.id, reason }));
      closeReport();
      commentStatus.textContent = '管理者に通報しました。';
    });
  });

  const adminStatus = document.getElementById('research-moderation-status');
  const adminList = document.getElementById('research-moderation-list');
  async function moderate() {
    adminList.replaceChildren();
    adminStatus.textContent = '読み込み中…';
    const [pending, reports] = await Promise.all([
      db.from('research_comments').select(fields).eq('status', 'pending').order('created_at').limit(50),
      db.from('research_reports').select('comment_id,reason,created_at,research_comments!research_reports_comment_id_fkey(' + fields + ')')
        .eq('resolved', false).order('created_at').limit(50),
    ]);
    if (!moderator || !moderation.open) return;
    for (const [name, entries] of [
      ['承認待ち', data(pending).map(row => ({ row }))],
      ['未対応の通報', data(reports).map(report => ({ row: report.research_comments, report }))],
    ]) {
      adminList.append(element('h3', name));
      if (entries.length === 0) adminList.append(element('p', '対象はありません。'));
      for (const { row, report } of entries) {
        if (!row) continue;
        const item = element('div', undefined, 'research-comment');
        item.append(element('small', row.article_id + ' / ' + (row.is_ai ? 'AI主任研究員' : row.research_profiles?.nickname ?? '研究員')));
        item.append(element('p', row.body, 'research-body'));
        if (report) item.append(element('p', '通報理由　' + report.reason, 'research-body'));
        function change(label, next) {
          return action(label, event => void submit(event.currentTarget, adminStatus, async () => {
            if (next) {
              data(await db.from('research_comments').update({ status: next }).eq('id', row.id)
                .eq('status', row.status).select('id').single());
            }
            if (report || next === 'hidden') {
              data(await db.from('research_reports').update({ resolved: true }).eq('comment_id', row.id).eq('resolved', false));
            }
            await moderate();
          }));
        }
        if (row.status === 'pending') item.append(change('公開する', 'published'));
        if (row.status !== 'hidden') item.append(change('非表示にする', 'hidden'));
        if (report) item.append(change('確認済みにする'));
        adminList.append(item);
      }
    }
    adminStatus.textContent = '';
  }

  admin.addEventListener('click', () => {
    if (!moderator) return;
    moderation.showModal();
    void moderate().catch(error => { adminStatus.textContent = userMessage(error); });
  });
  document.getElementById('research-moderation-close').addEventListener('click', () => moderation.close());
  if (location.search.includes('code=')) join.scrollIntoView();
})();
