/**
 * NotebookLM Source & Source-Guide Extractor (Optimized for Agent & Browser Execution)
 * Runs on: https://notebooklm.google.com/notebook/<uuid>
 * Fetches source list (rLM1Ne), full body text (hizoJc), and source guides (tr032e)
 * via parallel workers with retry, cleans transcripts/web/doc text, and compiles a single Markdown file.
 */
async function extractNotebookLMSources(options = {}) {
  const {
    mode = 'both', // 'both' | 'body' | 'guide'
    tidy = true,
    workers = 3,
    download = false,
  } = options;

  const NB_RE = /\/notebook\/([0-9a-f-]{36})/;
  const RPC_PATH = '/_/LabsTailwindUi/data/batchexecute';
  const m = location.pathname.match(NB_RE);
  const W = window.WIZ_global_data || {};

  if (!m || !W.SNlM0e) {
    return {
      ok: false,
      error: '노트북 화면(notebooklm.google.com/notebook/...)에서 실행해 주세요. 이미 해당 화면이라면 새로고침 후 다시 시도하세요.',
    };
  }

  const NB = m[1];
  let reqSeq = 100000 + Math.floor(Math.random() * 800000);
  const AUTHUSER =
    new URLSearchParams(location.search).get('authuser') ||
    (/^\d{1,2}$/.test(String(W.QrtxK)) ? String(W.QrtxK) : '');

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const pad = (n) => (n < 10 ? '0' : '') + n;
  const num = (n) => n.toLocaleString('ko-KR');
  const stamp = (d) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

  async function rpc(id, args) {
    reqSeq += 1;
    const params = {
      rpcids: id,
      'source-path': '/notebook/' + NB,
      bl: W.cfb2h || '',
      'f.sid': W.FdrFJe || '',
      hl: document.documentElement.lang || 'ko',
      _reqid: String(reqSeq),
      rt: 'c',
    };
    if (AUTHUSER) params.authuser = AUTHUSER;
    const qs = new URLSearchParams(params);
    const body = new URLSearchParams({
      'f.req': JSON.stringify([[[id, JSON.stringify(args), null, 'generic']]]),
      at: W.SNlM0e,
    });
    const res = await fetch(`${RPC_PATH}?${qs.toString()}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'X-Same-Domain': '1',
      },
      body,
    });
    const text = await res.text();
    if (!res.ok) throw new Error('HTTP ' + res.status);
    for (const line of text.split('\n')) {
      if (!line.startsWith('[[')) continue;
      let arr;
      try {
        arr = JSON.parse(line);
      } catch {
        continue;
      }
      for (const it of arr) {
        if (it && it[0] === 'wrb.fr' && it[1] === id) {
          if (!it[2]) throw new Error('빈 응답');
          return JSON.parse(it[2]);
        }
      }
    }
    throw new Error('응답을 읽지 못함');
  }

  function findUrl(x, depth) {
    if (typeof x === 'string') return /^https?:\/\//.test(x) ? x : '';
    if (!Array.isArray(x) || depth > 3) return '';
    for (const item of x) {
      const u = findUrl(item, depth + 1);
      if (u) return u;
    }
    return '';
  }

  function collectStrings(x, acc = []) {
    if (typeof x === 'string') acc.push(x);
    else if (Array.isArray(x)) {
      for (const item of x) collectStrings(item, acc);
    }
    return acc;
  }

  const TIDY = (() => {
    const LINK_ONLY = /^(?:(?:https?:\/\/|mailto:|tel:)\S*|javascript:.*)$/i;
    const CITE_ONLY = /^\d{1,3}(?:(?:\s*,\s+|\s*[-–]\s*)\d{1,3})*$/;
    const CJK_GAP = /([\u3040-\u30ff\u3400-\u9fff]) (?=[\u3040-\u30ff\u3400-\u9fff])/g;
    const LO = 400;
    const HI = 600;
    const paras = (t) => t.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

    function cleanWeb(t) {
      const seen = new Set();
      return paras(t)
        .filter((p) => {
          if (LINK_ONLY.test(p) || seen.has(p)) return false;
          seen.add(p);
          return true;
        })
        .join('\n\n');
    }

    function lastEnd(s, re) {
      let at = -1;
      let match;
      while ((match = re.exec(s))) at = match.index + match[0].length;
      return at;
    }

    function cutAt(s) {
      const w = s.slice(LO, HI);
      let at = lastEnd(w, /[.!?。！？]["'”’」』)]*\s/g);
      if (at < 0) at = lastEnd(w, /(?:니다|어요|아요|에요|예요|세요|네요|군요|죠|까요)\s/g);
      if (at < 0) at = lastEnd(w, /[다요]\s/g);
      if (at < 0) at = lastEnd(w, /\s/g);
      return at < 0 ? HI : LO + at;
    }

    function cleanYouTube(t) {
      let s = t.replace(CJK_GAP, '$1').replace(/\s+/g, ' ').trim();
      const out = [];
      while (s.length > HI) {
        const at = cutAt(s);
        out.push(s.slice(0, at).trim());
        s = s.slice(at).trim();
      }
      if (s) out.push(s);
      return out.join('\n\n');
    }

    function cleanDoc(t) {
      const out = [];
      let cut = false;
      for (const p of paras(t)) {
        if (CITE_ONLY.test(p)) {
          cut = true;
          continue;
        }
        if (cut && out.length && /^[.,!?;:)\]\u300d\u300f\u2019\u201d]/.test(p)) {
          out[out.length - 1] += p;
        } else {
          out.push(p);
        }
        cut = false;
      }
      return out.join('\n\n');
    }

    return {
      text(kind, t) {
        const r = kind === 'web' ? cleanWeb(t) : kind === 'yt' ? cleanYouTube(t) : kind === 'doc' ? cleanDoc(t) : t;
        return r || t;
      },
    };
  })();

  const nbData = await rpc('rLM1Ne', [NB]);
  const top = (nbData && nbData[0]) || [];
  const rawSources = Array.isArray(top[1]) ? top[1] : [];
  const title = top[0] || '제목 없는 노트북';

  const sources = [];
  for (const s of rawSources) {
    const id = s && s[0] && s[0][0];
    if (!id) continue;
    const meta = Array.isArray(s[2]) ? s[2] : [];
    const yt = Array.isArray(meta[5]) && typeof meta[5][0] === 'string' && /youtu/.test(meta[5][0]) ? meta[5] : null;
    const url = yt ? yt[0] : findUrl(meta, 0);
    const kind = yt ? 'yt' : meta[4] === 3 ? 'pdf' : url ? 'web' : 'doc';
    sources.push({
      id,
      title: s[1] || '(제목 없음)',
      url,
      channel: yt ? yt[2] || '' : '',
      kind,
      text: '',
      clean: '',
      guide: null,
      state: 'wait',
      gstate: 'wait',
      err: '',
    });
  }

  if (!sources.length) {
    return { ok: false, title, error: '이 노트북에는 소스가 없습니다.' };
  }

  async function loadOne(s) {
    const args = [[s.id], [2], [2, null, [1], [1, null, null, null, null, null, null, null, null, null, [1, 3]]]];
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const d = await rpc('hizoJc', args);
        s.text = collectStrings(d && d[3], []).join('\n\n').trim();
        s.clean = s.text ? TIDY.text(s.kind, s.text) : '';
        s.state = s.text ? 'ok' : 'empty';
        s.err = '';
        return;
      } catch (e) {
        s.err = (e && e.message) || String(e);
        if (attempt === 0) await wait(1500);
      }
    }
    s.state = 'fail';
  }

  async function loadGuide(s) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const d = await rpc('tr032e', [[[[s.id]]]]);
        const g = d && d[0] && d[0][0];
        s.guide = {
          summary: g && Array.isArray(g[1]) && typeof g[1][0] === 'string' ? g[1][0].trim() : '',
          topics:
            g && Array.isArray(g[2]) && Array.isArray(g[2][0])
              ? g[2][0].filter((x) => typeof x === 'string')
              : [],
        };
        s.gstate = s.guide.summary || s.guide.topics.length ? 'ok' : 'empty';
        return;
      } catch {
        if (attempt === 0) await wait(1500);
      }
    }
    s.gstate = 'fail';
  }

  let next = 0;
  let gnext = 0;
  const workerCount = Math.min(workers, sources.length);
  const bodyWorkers = Array.from({ length: workerCount }, async () => {
    while (next < sources.length) await loadOne(sources[next++]);
  });
  const guideWorkers =
    mode === 'body'
      ? []
      : Array.from({ length: workerCount }, async () => {
          while (gnext < sources.length) await loadGuide(sources[gnext++]);
        });

  await Promise.all([...bodyWorkers, ...guideWorkers]);

  const KIND_LABEL = { yt: '유튜브', pdf: 'PDF', web: '웹사이트', doc: '글' };
  const MODE_LABEL = { both: '본문 + 소스 가이드', body: '본문만', guide: '소스 가이드만' };
  const when = new Date();
  const picked = sources.filter((s) => s.state === 'ok');
  const missed = sources.filter((s) => s.state !== 'ok');

  const bodyOf = (s) => (tidy ? s.clean : s.text);
  const guideOf = (s) => {
    if (s.gstate === 'ok') {
      const g = [s.guide.summary];
      if (s.guide.topics.length) g.push('', '- 핵심 주제: ' + s.guide.topics.join(' · '));
      return g.join('\n').trim();
    }
    return s.gstate === 'empty' ? '(소스 가이드 없음)' : '(소스 가이드를 받지 못했습니다)';
  };

  const totalChars = picked.reduce(
    (a, s) => a + (mode !== 'guide' ? bodyOf(s).length : 0) + (mode !== 'body' ? guideOf(s).length : 0),
    0
  );

  const lines = [
    '# ' + title,
    '',
    '- 받은 날: ' + stamp(when),
    `- 소스: ${picked.length}개 · 글자 ${num(totalChars)}자`,
    '- 담은 것: ' + (MODE_LABEL[mode] || mode),
    '- 노트북: ' + location.origin + '/notebook/' + NB + (AUTHUSER && AUTHUSER !== '0' ? '?authuser=' + AUTHUSER : ''),
    '',
  ];

  picked.forEach((s, i) => {
    const t = bodyOf(s);
    lines.push('---', '', `## ${i + 1}. ${s.title}`, '');
    lines.push('- 종류: ' + (KIND_LABEL[s.kind] || '글'));
    if (s.channel) lines.push('- 채널: ' + s.channel);
    if (s.url) lines.push('- 주소: ' + s.url);
    lines.push((mode === 'guide' ? '- 본문 글자(담지 않음): ' : '- 글자: ') + num(t.length) + '자', '');
    if (mode !== 'body') lines.push('### 소스 가이드', '', guideOf(s), '');
    if (mode === 'both') lines.push('### 본문', '');
    if (mode !== 'guide') lines.push(t, '');
  });

  if (missed.length) {
    lines.push('---', '', '## 받지 못한 소스', '');
    missed.forEach((s) => {
      lines.push(`- ${s.title} - ${s.state === 'empty' ? '본문 없음' : s.err || '실패'}`);
    });
    lines.push('');
  }

  const markdown = lines.join('\n');
  const safeTitle = String(title).replace(/[\\/:*?"<>|\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || '노트북';
  const fileName = `${safeTitle}_전사_${when.getFullYear()}${pad(when.getMonth() + 1)}${pad(when.getDate())}.md`;

  if (download) {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }

  return {
    ok: true,
    title,
    fileName,
    stats: {
      totalSources: sources.length,
      extracted: picked.length,
      missed: missed.length,
      totalChars,
    },
    markdown,
  };
}

// Default agent execution helper when injected directly:
// await extractNotebookLMSources({ mode: 'both', tidy: true, download: true });
