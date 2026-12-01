/* ===== CART 211 final project: script.js =====
   One script for all three pages. It does five things:
   1. counts searches (saved in sessionStorage so the count survives page changes)
   2. turns the count into a stage (1 to 4) and styles the page for that stage
   3. runs the clean | shadow toggle (locked at stage 4)
   4. shows the Detail / Inference / Use card on hover or tap
   5. builds the "receipt" on the reflection page
*/
(function () {
  'use strict';

  const body = document.body;
  const page = body.dataset.page;          // "home", "results" or "reflection"
  const pageStart = Date.now();            // dwell timer starts when the page loads
  const DEFAULT_QUERY = 'why can’t I sleep';
  const SHOW_NEXT_AT_STAGE = 4;            // the "See what it adds up to" button appears at this stage

  let currentStage = 0;
  let currentKey = null;                   // which reveal card is open
  let liveEls = [];                        // elements that update every second (time on page)

  /* ---------- small helpers ---------- */
  const $ = (id) => document.getElementById(id);

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;   // textContent keeps typed text safe
    return n;
  }

  /* ---------- storage (sessionStorage, wrapped so a failure never breaks the page) ---------- */
  function read(key, fallback) {
    try {
      const v = sessionStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }
  function clearAll() {
    try { sessionStorage.clear(); } catch (e) { /* ignore */ }
  }

  function getState() {
    return {
      count: read('count', 0),
      queries: read('queries', []),
      view: read('view', 'clean'),
      dwell: read('dwell', 0),             // total seconds spent on results pages
      t0: read('t0', null)                 // time of the first search
    };
  }

  function registerSearch(q) {
    const queries = read('queries', []);
    queries.push(q);
    write('queries', queries);
    write('count', read('count', 0) + 1);
    if (!read('t0', null)) write('t0', Date.now());
  }

  function search(q) {
    registerSearch(q);
    window.location.href = 'results.html?q=' + encodeURIComponent(q);
  }

  /* ---------- content: topics, canned results, fallback ---------- */
  const TOPICS = {
    sleep:   { label: 'sleep',      inference: 'You may be struggling to sleep.',
               use: 'Place you in a “poor sleep” audience for sleep-aid ads.' },
    stress:  { label: 'stress',     inference: 'You may be anxious or caught in repeating thoughts.',
               use: 'Target you with wellness apps and self-help products.' },
    aids:    { label: 'sleep aids', inference: 'You may be considering supplements or medication.',
               use: 'Show supplement ads while you are still deciding.' },
    burnout: { label: 'burnout',    inference: 'You may be exhausted and overloaded.',
               use: 'Offer rest and recovery products at your most tired hours.' },
    general: { label: 'general',    inference: 'Little can be inferred from this one yet.',
               use: 'Stored so that later searches can be compared with it.' }
  };

  const CANNED = {
    'why cant i sleep': { topic: 'sleep', results: [
      ['sleepfoundation.example › why-cant-i-sleep', '10 common reasons you can’t fall asleep', 'From too much caffeine to an uneven schedule, here are the most common causes and what to try tonight.'],
      ['healthline.example › insomnia › tips', 'How to fall asleep faster: 12 simple tips', 'Keep the room cool, dim the lights an hour before bed and put your phone in another room.'],
      ['nhs.example › sleep › insomnia', 'Insomnia: symptoms and when to see a doctor', 'Trouble sleeping is common. Find out what is normal and when it is worth getting support.'],
      ['calm.example › blog › sleep-routine', 'Build a bedtime routine that actually works', 'Small, repeatable habits help your body learn when it is time to wind down.']
    ] },
    'how to stop overthinking': { topic: 'stress', results: [
      ['psychologytoday.example › overthinking', 'How to stop overthinking: 7 techniques that work', 'Name the loop, write it down and give your mind a scheduled worry time.'],
      ['verywellmind.example › anxiety › night', 'Why your brain won’t switch off at night', 'Quiet makes thoughts louder. Here is why it happens and how to settle your mind.'],
      ['mind.example › anxiety › racing-thoughts', 'Racing thoughts: causes and ways to cope', 'Grounding and slow breathing can interrupt a spiral. Support is available if it persists.'],
      ['headspace.example › blog › noisy-mind', 'A five-minute exercise for a noisy mind', 'A short, guided practice to put some distance between you and your thoughts.']
    ] },
    'melatonin dosage': { topic: 'aids', results: [
      ['healthline.example › melatonin › dosage', 'Melatonin dosage: how much should you take?', 'Small doses are usually enough and timing matters. Check with a pharmacist or doctor first.'],
      ['sleepfoundation.example › melatonin', 'Melatonin: what it is and how it works', 'A hormone your body makes in response to darkness, and what supplements can and cannot do.'],
      ['nhs.example › melatonin › side-effects', 'Melatonin: side effects and who should avoid it', 'Common side effects, interactions and when to talk to a professional.'],
      ['mayoclinic.example › melatonin › nightly', 'Is it safe to take melatonin every night?', 'What is known about regular use, and what is still uncertain.']
    ] },
    'am i burned out': { topic: 'burnout', results: [
      ['mind.example › burnout › signs', 'Burnout: 9 signs you’re running on empty', 'Exhaustion, cynicism and a drop in performance are common signals.'],
      ['hbr.example › burnout-quiz', 'Take the burnout self-assessment', 'Answer 15 short questions to see where you land.'],
      ['who.example › burn-out', 'Burn-out: what it is and what it isn’t', 'How burn-out is defined, and how it differs from stress or depression.'],
      ['verywellmind.example › burnout › recovery', 'How to recover from burnout', 'Rest, boundaries and support: what recovery tends to involve.']
    ] }
  };

  // Shown only at stage 4: the "prediction" starts shaping what you are offered
  const SPONSORED = [
    ['sleepwell.example › supplements', 'Best sleep supplements of the year', 'Compare melatonin, magnesium and herbal blends.'],
    ['comfortco.example › mattresses', 'Sleeping badly? Try a mattress made for restless nights', '100-night trial. Free shipping.'],
    ['calmnights.example › app', 'The wellness app for restless nights', 'Start your free trial tonight.']
  ];

  function normalise(q) {
    return q.toLowerCase().replace(/[’'`]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // Known query returns its canned results. Anything else gets a generic fallback.
  function entryFor(q) {
    const hit = CANNED[normalise(q)];
    if (hit) return hit;
    return { topic: 'general', results: [
      ['encyclopedia.example › ' + normalise(q).replace(/\s/g, '-'), q + ': the basics', 'A plain-language overview, with links to go deeper.'],
      ['answers.example › questions', 'Top questions people ask about “' + q + '”', 'Short answers from experts and everyday people.'],
      ['guide.example › explained', q + ' explained simply', 'Everything you need to know in five minutes.'],
      ['news.example › topics', 'Latest news about ' + q, 'Recent articles and background.']
    ] };
  }

  /* ---------- time helpers ---------- */
  function fmtTime(d) { return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  function isLate(d) { const h = d.getHours(); return h >= 23 || h < 5; }
  function getTimezone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown'; }
    catch (e) { return 'unknown'; }
  }
  function quoteList(arr) { return arr.map((x) => '“' + x + '”').join(', '); }

  /* ---------- the data items: one place for all the copy ---------- */
  const VERDICT = { fair: 'Fair exchange', gray: 'Gray zone', surplus: 'Surplus' };

  // min = the stage at which the item appears; type = colour in the profile
  const ITEMS = [
    { key: 'query', min: 1, verdict: 'fair', type: 'plain', label: 'Your query',
      chip: (c) => '“' + c.q + '”', value: (c) => '“' + c.q + '”', src: 'from your search box',
      detail: (c) => 'You searched “' + c.q + '”.',
      inference: (c) => 'What you are trying to find out: ' + c.topic.label + '.',
      use: () => 'Matched to articles so the results fit your question.',
      why: 'The service needs your words to find answers.' },

    { key: 'time', min: 2, verdict: 'surplus', type: 'routine', label: 'Time of day',
      chip: (c) => 'Session: ' + c.time, value: (c) => c.time, src: 'from your device clock',
      detail: (c) => 'You searched at ' + c.time + '.',
      inference: (c) => c.late ? 'Irregular sleep, possible stress.' : 'Your usual hours of use, to be mapped over time.',
      use: (c) => c.late ? 'Time ads for sleep aids and wellness apps to your lowest-energy hours.' : 'Time ads for the hours you are most likely to click.',
      why: 'A search for sleep tips doesn’t need your bedtime.' },

    { key: 'tz', min: 3, verdict: 'gray', type: 'location', label: 'Time zone',
      chip: (c) => c.tz, value: (c) => c.tz, src: 'from your browser',
      detail: (c) => 'Your browser reports the time zone ' + c.tz + '.',
      inference: () => 'Roughly where you are in the world, and what time it is for you.',
      use: () => 'Local results and regional ads. Sometimes helpful, rarely necessary.',
      why: 'Useful for some searches, not for sleep tips.' },

    { key: 'dwell', min: 3, verdict: 'surplus', type: 'time', label: 'Time on page',
      chip: (c) => c.secs + ' s on page', value: (c) => c.secs + ' s', src: 'reading speed, hesitation',
      detail: (c) => 'You have been on this page for ' + c.secs + ' seconds.',
      inference: () => 'How long you hesitate suggests how worried or interested you are.',
      use: () => 'Rank the result or ad most likely to hold your attention.',
      why: 'Finding results doesn’t require timing how long you read.' },

    { key: 'topic', min: 3, verdict: 'surplus', type: 'interest', label: 'Topic',
      chip: (c) => 'Topic: ' + c.topic.label, value: (c) => c.topic.label, src: 'from query wording',
      detail: (c) => 'This search was filed under “' + c.topic.label + '”.',
      inference: (c) => c.topic.inference,
      use: (c) => c.topic.use,
      why: 'Matching results needs the words once, not a lasting label.' },

    { key: 'mood', min: 4, verdict: 'surplus', type: 'mood', label: 'Mood',
      chip: () => 'tired', value: () => 'low energy, elevated stress', src: 'from query wording',
      detail: (c) => 'Wording across ' + c.queries.length + ' searches: ' + quoteList(c.queries) + '.',
      inference: () => 'Low energy and elevated stress.',
      use: () => 'Time offers for the moments you are least likely to resist.',
      why: 'Your mood isn’t needed to show you an article.' },

    { key: 'routine', min: 4, verdict: 'surplus', type: 'routine', label: 'Routine',
      chip: (c) => c.late ? 'Late-night session.' : 'Daytime session.',
      value: (c) => c.late ? 'irregular, active at ' + c.time : 'active at ' + c.time, src: 'from time of day',
      detail: (c) => 'Your searches began at ' + c.time + '.',
      inference: (c) => c.late ? 'An irregular sleep schedule.' : 'A daytime routine, to be refined with more sessions.',
      use: () => 'Schedule ads for the hours you are most likely to click.',
      why: 'A search doesn’t need to know your schedule.' },

    { key: 'interests', min: 4, verdict: 'surplus', type: 'interest', label: 'Interests',
      chip: (c) => c.interests, value: (c) => c.interests, src: 'from topic sequence',
      detail: (c) => 'Topics so far: ' + c.interests + '.',
      inference: () => 'A profile built from what you worry about.',
      use: () => 'Sell access to your attention in these categories.',
      why: 'None of this is needed to answer a query.' }
  ];

  /* ---------- context: the live values the copy uses ---------- */
  function currentQuery(s) {
    const p = new URLSearchParams(window.location.search).get('q');
    if (page === 'results' && p && p.trim()) return p.trim().slice(0, 100);
    return s.queries.length ? s.queries[s.queries.length - 1] : DEFAULT_QUERY;
  }

  function makeCtx(when, secs) {
    const s = getState();
    const q = currentQuery(s);
    const topicKeys = [];
    s.queries.forEach((x) => {
      const k = entryFor(x).topic;
      if (k !== 'general' && topicKeys.indexOf(k) === -1) topicKeys.push(k);
    });
    return {
      q: q,
      queries: s.queries,
      time: fmtTime(when),
      late: isLate(when),
      tz: getTimezone(),
      secs: secs,
      topic: TOPICS[entryFor(q).topic],
      interests: topicKeys.length ? topicKeys.map((k) => TOPICS[k].label).join(', ') : 'general'
    };
  }
  function liveCtx() { return makeCtx(new Date(), Math.floor((Date.now() - pageStart) / 1000)); }

  function stageFor(count) {
    // on the results page the first search is always stage 1
    return page === 'results' ? Math.max(1, Math.min(count, 4)) : Math.min(count, 4);
  }

  /* ---------- render ---------- */
  function render() {
    if (page === 'reflection') return;
    const s = getState();
    const stage = stageFor(s.count);
    const locked = stage >= 4;
    const dark = locked || s.view === 'shadow';
    currentStage = stage;

    for (let i = 0; i <= 4; i++) body.classList.remove('stage-' + i);
    body.classList.add('stage-' + stage);
    body.classList.toggle('dark', dark);

    // toggle buttons
    $('btn-clean').classList.toggle('on', !dark);
    $('btn-shadow').classList.toggle('on', dark);
    document.querySelector('.toggle').classList.toggle('locked', locked);
    $('lock-note').hidden = !locked;

    if (page === 'results') renderResults(stage, dark, s);
  }

  function annot(it, text, stage) {
    const a = el('span', 'annot', text);
    a.dataset.key = it.key;
    a.dataset.verdict = it.verdict;
    if (stage >= 3) a.tabIndex = 0;
    return a;
  }
  function itemFor(key) { return ITEMS.filter((i) => i.key === key)[0]; }

  function renderResults(stage, dark, s) {
    const c = liveCtx();
    const entry = entryFor(c.q);
    liveEls = [];

    /* headline: the copy changes with the stage */
    const h = $('headline');
    h.replaceChildren();
    h.classList.toggle('sys-voice', stage >= 4);
    if (stage === 1) {
      h.textContent = 'Great search! Here’s what we found.';
    } else if (stage === 2) {
      h.textContent = 'Welcome back.';
    } else if (stage === 3) {
      h.append('Welcome back. Here are results for ', annot(itemFor('query'), '“' + c.q + '”', stage), '.');
    } else {
      h.append('User likely ', annot(itemFor('mood'), 'tired', stage), '. ',
               annot(itemFor('routine'), c.late ? 'Late-night session.' : 'Daytime session.', stage),
               ' Elevated stress markers. High susceptibility: supplements, mattresses, wellness apps.');
    }

    /* result list */
    const box = $('results');
    box.replaceChildren();
    entry.results.forEach((r, i) => {
      const sec = el('section', 'result');
      const url = el('p', 'url', r[0]);
      if (i === 0 || i === 2) url.append(el('span', 'dot'));
      const h2 = el('h2');
      const a = el('a', null, r[1]);
      a.href = '#';
      h2.append(a);
      sec.append(url, h2, el('p', null, r[2]));
      box.append(sec);
    });
    if (stage >= 4) {
      SPONSORED.forEach((r) => {
        const sec = el('section', 'result');
        const h2 = el('h2');
        const a = el('a', null, r[1]);
        a.href = '#';
        h2.append(a);
        const url = el('p', 'url');
        url.append(el('span', 'sponsored', 'Sponsored'), r[0]);
        sec.append(url, h2, el('p', null, r[2]));
        box.append(sec);
      });
    }

    /* clean view, stage 2+: the quiet session line */
    const sess = $('session');
    sess.replaceChildren();
    sess.hidden = dark || stage < 2;
    if (!sess.hidden) {
      const keys = ['time', 'tz', 'dwell', 'topic'];
      const visible = ITEMS.filter((i) => keys.indexOf(i.key) !== -1 && i.min <= stage);
      visible.forEach((it, i) => {
        if (i) sess.append(' · ');
        const node = annot(it, it.chip(c), stage);
        sess.append(node);
        if (it.key === 'dwell') liveEls.push({ node: node, fn: (cc) => it.chip(cc) });
      });
    }

    /* shadow view: the profile */
    $('ledger').hidden = !dark;
    if (dark) {
      const list = $('profile');
      list.replaceChildren();
      const visible = ITEMS.filter((i) => i.min <= stage);
      visible.forEach((it) => {
        const li = el('li', 'type-' + it.type);
        li.dataset.key = it.key;
        if (stage >= 3) li.tabIndex = 0;
        const val = el('span', 'val', it.value(c));
        const lab = el('span', 'lab', it.label + ': ');
        lab.append(val);
        const src = el('small', null, it.src);
        const tag = el('small', 'vtag', VERDICT[it.verdict]);
        tag.dataset.verdict = it.verdict;
        li.append(lab, src, tag);
        list.append(li);
        if (it.key === 'dwell') liveEls.push({ node: val, fn: (cc) => it.value(cc) });
      });
      $('ledger-sub').textContent = 'Built from ' + s.count + ' search' + (s.count === 1 ? '' : 'es');
      $('counter').textContent = visible.length + ' data point' + (visible.length === 1 ? '' : 's') + ' collected';
    }

    /* reveal card and the way forward */
    $('reveal').hidden = stage < 3;
    $('next').hidden = stage < SHOW_NEXT_AT_STAGE;
    if (currentKey && stage >= 3) showReveal(currentKey);
  }

  /* ---------- reveal card ---------- */
  function showReveal(key) {
    const it = itemFor(key);
    if (!it || currentStage < 3 || it.min > currentStage) return;
    const c = liveCtx();
    currentKey = key;
    $('r-hint').hidden = true;
    $('r-body').hidden = false;
    $('r-detail').textContent = it.detail(c);
    $('r-inference').textContent = it.inference(c);
    $('r-use').textContent = it.use(c);
    const tag = $('r-tag');
    tag.textContent = VERDICT[it.verdict];
    tag.dataset.verdict = it.verdict;
    $('r-why').textContent = it.why;
  }

  /* ---------- reflection receipt ---------- */
  function renderReflection() {
    const s = getState();
    const stage = Math.min(s.count, 4);
    const ul = $('receipt');
    ul.replaceChildren();

    function row(label, value, cls) {
      const li = el('li', cls);
      li.append(el('span', null, label), el('span', 'val', value));
      ul.append(li);
    }

    if (!s.count) {
      row('Nothing collected yet', 'try a few searches first');
      return;
    }

    const c = makeCtx(new Date(s.t0 || Date.now()), s.dwell);
    s.queries.forEach((q, i) => row('Search ' + (i + 1), '“' + q + '”'));
    ITEMS.forEach((it) => {
      if (it.key === 'query' || it.min > stage) return;
      row(it.label, it.value(c));
    });
    const kinds = ITEMS.filter((i) => i.min <= stage).length;
    row('Needed to find your results', '1 of ' + kinds, 'total');
  }

  /* ---------- wiring ---------- */
  function init() {
    // search form (home + results) and suggestion chips
    const form = document.querySelector('form.search');
    if (form) {
      const input = form.elements.q;
      if (page === 'results') {
        input.value = currentQuery(getState());
        input.addEventListener('focus', () => input.select());
      }
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = input.value.trim();
        if (!q) { input.focus(); return; }
        search(q.slice(0, 100));
      });
    }
    document.querySelectorAll('[data-search]').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        search(a.textContent.trim());
      });
    });

    // toggle (does nothing once the view is locked at stage 4)
    const clean = $('btn-clean');
    const shadow = $('btn-shadow');
    if (clean && shadow) {
      const set = (view) => {
        if (stageFor(getState().count) >= 4) return;
        write('view', view);
        render();
      };
      clean.addEventListener('click', () => set('clean'));
      shadow.addEventListener('click', () => set('shadow'));
    }

    if (page === 'results') {
      // hover, tap and keyboard focus all open the card
      ['mouseover', 'click', 'focusin'].forEach((evt) => {
        document.addEventListener(evt, (e) => {
          const t = e.target.closest('[data-key]');
          if (t) showReveal(t.dataset.key);
        });
      });
      // result links are placeholders
      $('results').addEventListener('click', (e) => {
        if (e.target.closest('a')) e.preventDefault();
      });
      // time on page: update every second, and save it when the page closes
      setInterval(() => {
        const c = liveCtx();
        liveEls.forEach((x) => { x.node.textContent = x.fn(c); });
        if (currentKey === 'dwell') showReveal('dwell');
      }, 1000);
      window.addEventListener('pagehide', () => {
        write('dwell', read('dwell', 0) + Math.floor((Date.now() - pageStart) / 1000));
      });
    }

    if (page === 'reflection') {
      renderReflection();
      const replies = {
        yes: 'Maybe you did. A checkbox in a terms-of-service page rarely says this much.',
        no: 'Nothing here asked you. That is the point.',
        unknown: 'Most people don’t. That gap is what this project is about.'
      };
      document.querySelectorAll('[data-answer]').forEach((a) => {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          $('reply').textContent = replies[a.dataset.answer];
          $('reply').hidden = false;
          $('restart').hidden = false;
        });
      });
      $('restart').addEventListener('click', clearAll);   // reset the counter
    }

    render();

    // enable the slow fade only after the first paint, so pages don't fade in on load
    requestAnimationFrame(() => requestAnimationFrame(() => body.classList.add('ready')));
  }

  init();
})();
