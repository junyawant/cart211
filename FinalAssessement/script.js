/* 
   THIS SCRIPT.JS IS ONE FILE THAT RUNS ON ALL THREE PAGES (HOME, RESULTS, REFLECTION).
   WHAT IT DOES:
   1. COUNTS EVERY SEARCH AND SAVES THE COUNT IN SESSIONSTORAGE
   2. TURNS THE COUNT INTO A STAGE (1 TO 4) AND CHANGES THE PAGE FOR THAT STAGE
   3. RUNS THE CLEAN/SHADOW TOGGLE (WHICH ISLOCKED AFTER STAGE 4)
   4. SHOWS THE DETAIL/INFERENCE/USE CARD ON HOVER OR TAP
   5. BUILDS THE RECEIPT ON THE REFLECTION PAGE(SEARCH RESULTS + THE DATA COLLECTED)
*/

/* GLOBAL VARIABLES */

const body = document.body;
const page = body.dataset.page;      // "HOME", "RESULTS" OR "REFLECTION"
const pageStart = Date.now();        // TIMER FOR TIME ON PAGE STARTS WHEN THE PAGE LOADS
const DEFAULT_QUERY = 'why can’t I sleep';
const SHOW_NEXT_AT_STAGE = 4;        // THE "SEE WHAT IT ADDS UP TO" BUTTON SHOWS FROM THIS STAGE

// THE SEARCH NUMBER WHERE EACH STAGE BEGINS (POSITION IN THE LIST = STAGE NUMBER)
// STAGE 1 = SEARCH 1, STAGE 2 = SEARCHES 2-3, STAGE 3 = SEARCHES 4-5, STAGE 4 = SEARCH 6 AND UP
const STAGE_STARTS = [0, 1, 2, 4, 6];

let currentStage = 0;
let currentKey = null;               // WHICH ITEM THE REVEAL CARD IS SHOWING
let liveItems = [];                  // ITEMS THAT UPDATE EVERY SECOND (TIME ON PAGE)


/* SMALL HELPERS */

// SHORTCUT FOR FINDING AN ELEMENT BY ITS ID
function getEl(id) {
  return document.getElementById(id);
}

// MAKES A NEW ELEMENT WITH AN OPTIONAL CLASS AND TEXT
function makeEl(tag, className, text) {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;   // TEXTCONTENT KEEPS TYPED TEXT SAFE
  }
  return element;
}


/* SAVING AND LOADING (SESSIONSTORAGE) */

function load(key, fallback) {
  const saved = sessionStorage.getItem(key);
  if (saved === null) {
    return fallback;
  }
  return JSON.parse(saved);
}

function save(key, value) {
  sessionStorage.setItem(key, JSON.stringify(value));
}

// EVERYTHING WE KNOW ABOUT THE VISITOR SO FAR
function getState() {
  return {
    count: load('count', 0),
    queries: load('queries', []),
    view: load('view', 'clean'),
    dwell: load('dwell', 0),       // TOTAL SECONDS SPENT ON RESULTS PAGES
    t0: load('t0', null)           // TIME OF THE FIRST SEARCH
  };
}

// CALLED EVERY TIME THE VISITOR SEARCHES(OR CLICKS ON SEARCH SUGGESTIONS)
function registerSearch(q) {
  const queries = load('queries', []);
  queries.push(q);
  save('queries', queries);
  save('count', load('count', 0) + 1);
  if (load('t0', null) === null) {
    save('t0', Date.now());
  }
}

function search(q) {
  registerSearch(q);
  window.location.href = 'results.html?q=' + encodeURIComponent(q);
}


/* CONTENT: TOPICS, RESULTS, SPONSORED (FAKE DATA)*/

const TOPICS = {
  sleep: {
    label: 'sleep',
    inference: 'You may be struggling to sleep.',
    use: 'Place you in a “poor sleep” audience for sleep-aid ads.'
  },
  stress: {
    label: 'stress',
    inference: 'You may be anxious or caught in repeating thoughts.',
    use: 'Target you with wellness apps and self-help products.'
  },
  aids: {
    label: 'sleep aids',
    inference: 'You may be considering supplements or medication.',
    use: 'Show supplement ads while you are still deciding.'
  },
  burnout: {
    label: 'burnout',
    inference: 'You may be exhausted and overloaded.',
    use: 'Offer rest and recovery products at your most tired hours.'
  },
  general: {
    label: 'general',
    inference: 'Little can be inferred from this one yet.',
    use: 'Stored so that later searches can be compared with it.'
  }
};

// EACH RESULT IS [URL, TITLE, SNIPPET] (MORE FAKE DATA, NOT REAL LINKS + MORE RELATED TO SEARCH SUGGESTIONS ON FRONT PAGE OF INDEX.HTML)
const CANNED = {
  'why cant i sleep': {
    topic: 'sleep',
    results: [
      ['sleepfoundation.example › why-cant-i-sleep', '10 common reasons you can’t fall asleep', 'From too much caffeine to an uneven schedule, here are the most common causes and what to try tonight.'],
      ['healthline.example › insomnia › tips', 'How to fall asleep faster: 12 simple tips', 'Keep the room cool, dim the lights an hour before bed and put your phone in another room.'],
      ['nhs.example › sleep › insomnia', 'Insomnia: symptoms and when to see a doctor', 'Trouble sleeping is common. Find out what is normal and when it is worth getting support.'],
      ['calm.example › blog › sleep-routine', 'Build a bedtime routine that actually works', 'Small, repeatable habits help your body learn when it is time to wind down.']
    ]
  },
  'how to stop overthinking': {
    topic: 'stress',
    results: [
      ['psychologytoday.example › overthinking', 'How to stop overthinking: 7 techniques that work', 'Name the loop, write it down and give your mind a scheduled worry time.'],
      ['verywellmind.example › anxiety › night', 'Why your brain won’t switch off at night', 'Quiet makes thoughts louder. Here is why it happens and how to settle your mind.'],
      ['mind.example › anxiety › racing-thoughts', 'Racing thoughts: causes and ways to cope', 'Grounding and slow breathing can interrupt a spiral. Support is available if it persists.'],
      ['headspace.example › blog › noisy-mind', 'A five-minute exercise for a noisy mind', 'A short, guided practice to put some distance between you and your thoughts.']
    ]
  },
  'melatonin dosage': {
    topic: 'aids',
    results: [
      ['healthline.example › melatonin › dosage', 'Melatonin dosage: how much should you take?', 'Small doses are usually enough and timing matters. Check with a pharmacist or doctor first.'],
      ['sleepfoundation.example › melatonin', 'Melatonin: what it is and how it works', 'A hormone your body makes in response to darkness, and what supplements can and cannot do.'],
      ['nhs.example › melatonin › side-effects', 'Melatonin: side effects and who should avoid it', 'Common side effects, interactions and when to talk to a professional.'],
      ['mayoclinic.example › melatonin › nightly', 'Is it safe to take melatonin every night?', 'What is known about regular use, and what is still uncertain.']
    ]
  },
  'am i burned out': {
    topic: 'burnout',
    results: [
      ['mind.example › burnout › signs', 'Burnout: 9 signs you’re running on empty', 'Exhaustion, cynicism and a drop in performance are common signals.'],
      ['hbr.example › burnout-quiz', 'Take the burnout self-assessment', 'Answer 15 short questions to see where you land.'],
      ['who.example › burn-out', 'Burn-out: what it is and what it isn’t', 'How burn-out is defined, and how it differs from stress or depression.'],
      ['verywellmind.example › burnout › recovery', 'How to recover from burnout', 'Rest, boundaries and support: what recovery tends to involve.']
    ]
  }
};

// ONLY SHOWN AT STAGE 4: THE "PREDICTION" STARTS SHAPING WHAT YOU ARE OFFERED
const SPONSORED = [
  ['sleepwell.example › supplements', 'Best sleep supplements of the year', 'Compare melatonin, magnesium and herbal blends.'],
  ['comfortco.example › mattresses', 'Sleeping badly? Try a mattress made for restless nights', '100-night trial. Free shipping.'],
  ['calmnights.example › app', 'The wellness app for restless nights', 'Start your free trial tonight.']
];

// THE STORY LINE ABOVE THE SEARCH BAR ON THE RESULTS PAGE (ONE LINE PER SEARCH)
const STORY = [
  'You keep searching, unable to find something that helps.',
  'Another search. The deadline, tomorrow’s shift, the messages you haven’t answered.',
  'Still awake. Every answer leads to another question.',
  'You’re barely reading the results anymore. You’re just searching.',
  'Maybe the next one will be the one.'
];

// THE FIRST WORDS OF THE HEADLINE FROM SEARCH 2 ONWARDS (ONE LINE PER SEARCH NUMBER)
const INTRO_LINES = {
  2: 'Hmm. Interesting search.',
  3: 'Quite concerning.',
  4: 'You are clearly worried about this.',
  5: 'What a worrisome search.'
};

// REMOVES CAPITALS AND PUNCTUATION SO "Why can't I sleep?" MATCHES "why cant i sleep"
function normalise(q) {
  let text = q.toLowerCase();
  text = text.replace(/[’'`]/g, '');
  text = text.replace(/[^a-z0-9\s]/g, ' ');
  text = text.replace(/\s+/g, ' ');
  return text.trim();
}

// KNOWN QUERIES GET THEIR OWN RESULTS. EVERYTHING ELSE GETS GENERIC RESULTS.
function getEntry(q) {
  const known = CANNED[normalise(q)];
  if (known) {
    return known;
  }
  return {
    topic: 'general',
    results: [
      ['encyclopedia.example › ' + normalise(q).replace(/\s/g, '-'), q + ': the basics', 'A plain-language overview, with links to go deeper.'],
      ['answers.example › questions', 'Top questions people ask about “' + q + '”', 'Short answers from experts and everyday people.'],
      ['guide.example › explained', q + ' explained simply', 'Everything you need to know in five minutes.'],
      ['news.example › topics', 'Latest news about ' + q, 'Recent articles and background.']
    ]
  };
}


/* TIME HELPERS */

function formatTime(date) {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

// LATE NIGHT MEANS BETWEEN 11 PM AND 5 AM
function isLate(date) {
  const hour = date.getHours();
  return hour >= 23 || hour < 5;
}

function getTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown';
}

// TURNS ['A', 'B'] INTO “A”, “B”
function quoteList(list) {
  let text = '';
  for (let i = 0; i < list.length; i++) {
    if (i > 0) {
      text += ', ';
    }
    text += '“' + list[i] + '”';
  }
  return text;
}


/* THE DATA ITEMS (SELF REMINDER)
   MIN = THE STAGE WHERE THE ITEM APPEARS
   VERDICT = FAIR, GRAY OR SURPLUS
   TYPE = THE COLOUR IT GETS IN THE SHADOW PROFILE */

const VERDICT_NAMES = {
  fair: 'Fair exchange',
  gray: 'Gray zone',
  surplus: 'Surplus'
};

const ITEMS = [
  { key: 'query', min: 1, verdict: 'fair', type: 'plain', label: 'Your query',
    src: 'from your search box',
    why: 'The service needs your words to find answers.' },
  { key: 'time', min: 2, verdict: 'surplus', type: 'routine', label: 'Time of day',
    src: 'from your device clock',
    why: 'A search for sleep tips doesn’t need your bedtime.' },
  { key: 'tz', min: 3, verdict: 'gray', type: 'location', label: 'Time zone',
    src: 'from your browser',
    why: 'Useful for some searches, not for sleep tips.' },
  { key: 'dwell', min: 3, verdict: 'surplus', type: 'time', label: 'Time on page',
    src: 'reading speed, hesitation',
    why: 'Finding results doesn’t require timing how long you read.' },
  { key: 'topic', min: 3, verdict: 'surplus', type: 'interest', label: 'Topic',
    src: 'from query wording',
    why: 'Matching results needs the words once, not a lasting label.' },
  { key: 'mood', min: 4, verdict: 'surplus', type: 'mood', label: 'Mood',
    src: 'from query wording',
    why: 'Your mood isn’t needed to show you an article.' },
  { key: 'routine', min: 4, verdict: 'surplus', type: 'routine', label: 'Routine',
    src: 'from time of day',
    why: 'A search doesn’t need to know your schedule.' },
  { key: 'interests', min: 4, verdict: 'surplus', type: 'interest', label: 'Interests',
    src: 'from topic sequence',
    why: 'None of this is needed to answer a query.' }
];

// FINDS AN ITEM FROM THE LIST USING ITS KEY
function getItem(key) {
  for (let i = 0; i < ITEMS.length; i++) {
    if (ITEMS[i].key === key) {
      return ITEMS[i];
    }
  }
  return null;
}

// THE VALUE SHOWN IN THE SHADOW PROFILE AND THE RECEIPT
function getValue(key, c) {
  switch (key) {
    case 'query':
      return '“' + c.q + '”';
    case 'time':
      return c.time;
    case 'tz':
      return c.tz;
    case 'dwell':
      return c.secs + ' s';
    case 'topic':
      return c.topic.label;
    case 'mood':
      return 'low energy, elevated stress';
    case 'routine':
      if (c.late) {
        return 'irregular, active at ' + c.time;
      }
      return 'active at ' + c.time;
    case 'interests':
      return c.interests;
  }
}

// THE THREE LINES SHOWN IN THE REVEAL CARD: DETAIL, INFERENCE, USE
function getCardText(key, c) {
  switch (key) {
    case 'query':
      return {
        detail: 'You searched “' + c.q + '”.',
        inference: 'What you are trying to find out: ' + c.topic.label + '.',
        use: 'Matched to articles so the results fit your question.'
      };
    case 'time':
      if (c.late) {
        return {
          detail: 'You searched at ' + c.time + '.',
          inference: 'Irregular sleep, possible stress.',
          use: 'Time ads for sleep aids and wellness apps to your lowest-energy hours.'
        };
      }
      return {
        detail: 'You searched at ' + c.time + '.',
        inference: 'Your usual hours of use, to be mapped over time.',
        use: 'Time ads for the hours you are most likely to click.'
      };
    case 'tz':
      return {
        detail: 'Your browser reports the time zone ' + c.tz + '.',
        inference: 'Roughly where you are in the world, and what time it is for you.',
        use: 'Local results and regional ads. Sometimes helpful, rarely necessary.'
      };
    case 'dwell':
      return {
        detail: 'You have been on this page for ' + c.secs + ' seconds.',
        inference: 'How long you hesitate suggests how worried or interested you are.',
        use: 'Rank the result or ad most likely to hold your attention.'
      };
    case 'topic':
      return {
        detail: 'This search was filed under “' + c.topic.label + '”.',
        inference: c.topic.inference,
        use: c.topic.use
      };
    case 'mood':
      return {
        detail: 'Wording across ' + c.queries.length + ' searches: ' + quoteList(c.queries) + '.',
        inference: 'Low energy and elevated stress.',
        use: 'Time offers for the moments you are least likely to resist.'
      };
    case 'routine':
      if (c.late) {
        return {
          detail: 'Your searches began at ' + c.time + '.',
          inference: 'An irregular sleep schedule.',
          use: 'Schedule ads for the hours you are most likely to click.'
        };
      }
      return {
        detail: 'Your searches began at ' + c.time + '.',
        inference: 'A daytime routine, to be refined with more sessions.',
        use: 'Schedule ads for the hours you are most likely to click.'
      };
    case 'interests':
      return {
        detail: 'Topics so far: ' + c.interests + '.',
        inference: 'A profile built from what you worry about.',
        use: 'Sell access to your attention in these categories.'
      };
  }
}


/* CONTEXT: THE LIVE VALUES THAT THE TEXT ABOVE USES */

function getCurrentQuery(state) {
  const fromUrl = new URLSearchParams(window.location.search).get('q');
  if (page === 'results' && fromUrl && fromUrl.trim()) {
    return fromUrl.trim().slice(0, 100);
  }
  if (state.queries.length > 0) {
    return state.queries[state.queries.length - 1];
  }
  return DEFAULT_QUERY;
}

// WHEN = A DATE OBJECT, SECS = SECONDS SPENT ON THE PAGE
function makeContext(when, secs) {
  const state = getState();
  const q = getCurrentQuery(state);

  // COLLECT EACH TOPIC ONCE, LEAVING OUT "GENERAL"
  const topicLabels = [];
  for (let i = 0; i < state.queries.length; i++) {
    const topic = getEntry(state.queries[i]).topic;
    const label = TOPICS[topic].label;
    if (topic !== 'general' && topicLabels.indexOf(label) === -1) {
      topicLabels.push(label);
    }
  }
  let interests = 'general';
  if (topicLabels.length > 0) {
    interests = topicLabels.join(', ');
  }

  return {
    q: q,
    queries: state.queries,
    time: formatTime(when),
    late: isLate(when),
    tz: getTimezone(),
    secs: secs,
    topic: TOPICS[getEntry(q).topic],
    interests: interests
  };
}

// CONTEXT FOR RIGHT NOW
function getLiveContext() {
  const secs = Math.floor((Date.now() - pageStart) / 1000);
  return makeContext(new Date(), secs);
}

// WORKS OUT THE STAGE (0 TO 4) FROM THE SEARCH COUNT
function getStage(count) {
  let stage = 0;
  for (let i = 1; i < STAGE_STARTS.length; i++) {
    if (count >= STAGE_STARTS[i]) {
      stage = i;
    }
  }
  // ON THE RESULTS PAGE THE FIRST SEARCH IS ALWAYS STAGE 1
  if (page === 'results' && stage < 1) {
    stage = 1;
  }
  return stage;
}


/* RENDER: UPDATES THE WHOLE PAGE FOR THE CURRENT STAGE AND VIEW */

function render() {
  if (page === 'reflection') {
    return;
  }

  const state = getState();
  const stage = getStage(state.count);
  const locked = stage >= 4;
  const dark = locked || state.view === 'shadow';
  currentStage = stage;

  // PUT THE RIGHT STAGE CLASS ON THE BODY
  for (let i = 0; i <= 4; i++) {
    body.classList.remove('stage-' + i);
  }
  body.classList.add('stage-' + stage);
  body.classList.toggle('dark', dark);

  // UPDATE THE TOGGLE BUTTONS
  getEl('btn-clean').classList.toggle('on', !dark);
  getEl('btn-shadow').classList.toggle('on', dark);
  document.querySelector('.toggle').classList.toggle('locked', locked);
  getEl('lock-note').hidden = !locked;

  if (page === 'results') {
    renderResults(stage, dark, state);
  }
}

// MAKES AN UNDERLINED ITEM THAT OPENS THE REVEAL CARD
function makeAnnot(item, text, active) {
  const span = makeEl('span', 'annot', text);
  span.dataset.key = item.key;
  span.dataset.verdict = item.verdict;
  if (active) {
    span.tabIndex = 0;   // LETS KEYBOARD USERS REACH IT
  }
  return span;
}

// SHOWS THE STORY LINE THAT MATCHES THE NUMBER OF SEARCHES SO FAR
function showStory(count) {
  const story = getEl('story');
  if (!story) {
    return;
  }
  let index = count - 1;
  if (index < 0) {
    index = 0;
  }
  if (index >= STORY.length) {
    index = STORY.length - 1;
  }
  story.textContent = STORY[index];
}

function renderResults(stage, dark, state) {
  const c = getLiveContext();
  liveItems = [];

  showStory(state.count);
  showHeadline(stage, dark, c, state.count);
  showResultList(stage, c);
  showProfile(stage, dark, state, c);

  // THE REVEAL CARD ONLY EXISTS IN THE SHADOW VIEW (THE CLEAN VIEW HAS NO SIDE PANEL)
  getEl('reveal').hidden = stage < 3 || !dark;
  getEl('next').hidden = stage < SHOW_NEXT_AT_STAGE;

  // IF A CARD WAS OPEN, KEEP IT OPEN AFTER THE REDRAW
  if (currentKey !== null && stage >= 3) {
    showReveal(currentKey);
  }
}

// PICKS THE INTRO LINE FOR THE NUMBER OF SEARCHES SO FAR
function getIntro(count) {
  if (count < 2) {
    count = 2;
  }
  if (count > 5) {
    count = 5;
  }
  return INTRO_LINES[count];
}

// THE LINE ABOVE THE RESULTS CHANGES WITH THE STAGE
function showHeadline(stage, dark, c, count) {
  const headline = getEl('headline');
  headline.replaceChildren();
  headline.classList.toggle('sys-voice', stage >= 4);

  if (stage === 1) {
    headline.textContent = 'Great search! Here’s what we found.';
  } else if (stage === 2) {
    headline.textContent = getIntro(count);
  } else if (stage === 3) {
    headline.append(getIntro(count) + ' Here are results for ');
    headline.append(makeAnnot(getItem('query'), '“' + c.q + '”', dark));
    headline.append('.');
  } else {
    let sessionText = 'Daytime session.';
    if (c.late) {
      sessionText = 'Late-night session.';
    }
    headline.append('User likely ');
    headline.append(makeAnnot(getItem('mood'), 'tired', dark));
    headline.append('. ');
    headline.append(makeAnnot(getItem('routine'), sessionText, dark));
    headline.append(' Elevated stress markers. High susceptibility: supplements, mattresses, wellness apps.');
  }
}

// BUILDS ONE RESULT (TITLE, URL AND SNIPPET)
function makeResult(r, isSponsored, hasDot) {
  const section = makeEl('section', 'result');

  const url = makeEl('p', 'url');
  if (isSponsored) {
    url.append(makeEl('span', 'sponsored', 'Sponsored'));
  }
  url.append(r[0]);
  if (hasDot) {
    url.append(makeEl('span', 'dot'));
  }

  const title = makeEl('h2');
  const link = makeEl('a', null, r[1]);
  link.href = '#';
  title.append(link);

  section.append(url);
  section.append(title);
  section.append(makeEl('p', null, r[2]));
  return section;
}

function showResultList(stage, c) {
  const box = getEl('results');
  box.replaceChildren();

  const results = getEntry(c.q).results;
  for (let i = 0; i < results.length; i++) {
    // GREY DOTS (STAGE 2) GO NEXT TO THE FIRST AND THIRD RESULT
    const hasDot = (i === 0 || i === 2);
    box.append(makeResult(results[i], false, hasDot));
  }

  // AT STAGE 4 THE SPONSORED RESULTS APPEAR
  if (stage >= 4) {
    for (let i = 0; i < SPONSORED.length; i++) {
      box.append(makeResult(SPONSORED[i], true, false));
    }
  }
}

// SHADOW VIEW: THE PROFILE LIST IN THE SIDE PANEL
function showProfile(stage, dark, state, c) {
  const ledger = getEl('ledger');
  ledger.hidden = !dark;
  if (!dark) {
    return;
  }

  const list = getEl('profile');
  list.replaceChildren();

  let shown = 0;
  for (let i = 0; i < ITEMS.length; i++) {
    const item = ITEMS[i];
    if (item.min > stage) {
      continue;
    }
    shown++;

    const li = makeEl('li', 'type-' + item.type);
    li.dataset.key = item.key;
    if (stage >= 3) {
      li.tabIndex = 0;
    }

    const value = makeEl('span', 'val', getValue(item.key, c));
    const label = makeEl('span', 'lab', item.label + ': ');
    label.append(value);

    const source = makeEl('small', null, item.src);
    const tag = makeEl('small', 'vtag', VERDICT_NAMES[item.verdict]);
    tag.dataset.verdict = item.verdict;

    li.append(label);
    li.append(source);
    li.append(tag);
    list.append(li);

    if (item.key === 'dwell') {
      liveItems.push({ node: value, key: 'dwell' });
    }
  }

  let searchWord = ' searches';
  if (state.count === 1) {
    searchWord = ' search';
  }
  let pointWord = ' data points collected';
  if (shown === 1) {
    pointWord = ' data point collected';
  }
  getEl('ledger-sub').textContent = 'Built from ' + state.count + searchWord;
  getEl('counter').textContent = shown + pointWord;
}


/* REVEAL CARD */

function showReveal(key) {
  const item = getItem(key);
  if (item === null || currentStage < 3 || item.min > currentStage) {
    return;
  }

  const c = getLiveContext();
  const text = getCardText(key, c);
  currentKey = key;

  getEl('r-hint').hidden = true;
  getEl('r-body').hidden = false;
  getEl('r-detail').textContent = text.detail;
  getEl('r-inference').textContent = text.inference;
  getEl('r-use').textContent = text.use;

  const tag = getEl('r-tag');
  tag.textContent = VERDICT_NAMES[item.verdict];
  tag.dataset.verdict = item.verdict;
  getEl('r-why').textContent = item.why;
}

// RUNS WHEN THE MOUSE MOVES OVER SOMETHING, OR WHEN IT IS TAPPED OR FOCUSED
function handleReveal(event) {
  const target = event.target.closest('[data-key]');
  if (target) {
    showReveal(target.dataset.key);
  }
}


/* TIME ON PAGE: UPDATES EVERY SECOND */

function updateLiveItems() {
  const c = getLiveContext();
  for (let i = 0; i < liveItems.length; i++) {
    const live = liveItems[i];
    live.node.textContent = getValue(live.key, c);
  }
  // IF THE CARD IS SHOWING TIME ON PAGE, UPDATE IT TOO
  if (currentKey === 'dwell') {
    showReveal('dwell');
  }
}

// SAVES THE SECONDS SPENT ON THIS PAGE WHEN THE VISITOR LEAVES
function saveDwell() {
  const secs = Math.floor((Date.now() - pageStart) / 1000);
  save('dwell', load('dwell', 0) + secs);
}


/* REFLECTION PAGE: THE RECEIPT */

function addRow(list, label, value, className) {
  const li = makeEl('li', className);
  li.append(makeEl('span', null, label));
  li.append(makeEl('span', 'val', value));
  list.append(li);
}

function showReceipt() {
  const state = getState();
  const stage = getStage(state.count);
  const list = getEl('receipt');
  list.replaceChildren();

  if (state.count === 0) {
    addRow(list, 'Nothing collected yet', 'try a few searches first');
    return;
  }

  // THE RECEIPT USES THE TIME OF THE FIRST SEARCH AND THE TOTAL TIME ON PAGE
  const c = makeContext(new Date(state.t0 || Date.now()), state.dwell);

  for (let i = 0; i < state.queries.length; i++) {
    addRow(list, 'Search ' + (i + 1), '“' + state.queries[i] + '”');
  }

  let kinds = 0;
  for (let i = 0; i < ITEMS.length; i++) {
    if (ITEMS[i].min > stage) {
      continue;
    }
    kinds++;
    // THE QUERIES ARE ALREADY LISTED ABOVE
    if (ITEMS[i].key !== 'query') {
      addRow(list, ITEMS[i].label, getValue(ITEMS[i].key, c));
    }
  }

  addRow(list, 'Needed to find your results', '1 of ' + kinds, 'total');
}


/* SET UP: CONNECTS THE BUTTONS AND FORMS TO THE FUNCTIONS ABOVE */

function setupSearch() {
  const form = document.querySelector('form.search');
  if (!form) {
    return;
  }
  const input = form.elements.q;

  // ON THE RESULTS PAGE THE SEARCH BAR SHOWS THE CURRENT QUERY
  if (page === 'results') {
    input.value = getCurrentQuery(getState());
    input.addEventListener('focus', function () {
      input.select();
    });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    const q = input.value.trim();
    if (q === '') {
      input.focus();
      return;
    }
    search(q.slice(0, 100));
  });

  // THE SUGGESTION LINKS ON THE HOME PAGE
  const chips = document.querySelectorAll('[data-search]');
  for (let i = 0; i < chips.length; i++) {
    chips[i].addEventListener('click', function (event) {
      event.preventDefault();
      search(event.currentTarget.textContent.trim());
    });
  }
}

function setupToggle() {
  const cleanButton = getEl('btn-clean');
  const shadowButton = getEl('btn-shadow');
  if (!cleanButton || !shadowButton) {
    return;
  }

  // AT STAGE 4 THE TOGGLE DOES NOTHING
  function setView(view) {
    if (getStage(getState().count) >= 4) {
      return;
    }
    save('view', view);
    render();
  }

  cleanButton.addEventListener('click', function () {
    setView('clean');
  });
  shadowButton.addEventListener('click', function () {
    setView('shadow');
  });
}

function setupResultsPage() {
  // HOVER, TAP AND KEYBOARD FOCUS ALL OPEN THE CARD
  document.addEventListener('mouseover', handleReveal);
  document.addEventListener('click', handleReveal);
  document.addEventListener('focusin', handleReveal);

  // THE RESULT LINKS ARE JUST PLACEHOLDERS
  getEl('results').addEventListener('click', function (event) {
    if (event.target.closest('a')) {
      event.preventDefault();
    }
  });

  setInterval(updateLiveItems, 1000);
  window.addEventListener('pagehide', saveDwell);
}

function setupReflectionPage() {
  showReceipt();

  const replies = {
    yes: 'Maybe you did. A checkbox in a terms-of-service page rarely says this much.',
    no: 'Nothing here asked you. That is the point.',
    unknown: 'Most people don’t. That gap is what this project is about.'
  };

  const answers = document.querySelectorAll('[data-answer]');
  for (let i = 0; i < answers.length; i++) {
    answers[i].addEventListener('click', function (event) {
      event.preventDefault();
      getEl('reply').textContent = replies[event.currentTarget.dataset.answer];
      getEl('reply').hidden = false;
      getEl('restart').hidden = false;
    });
  }

  // "START OVER" CLEARS EVERYTHING SO THE COUNTER GOES BACK TO 0
  getEl('restart').addEventListener('click', function () {
    sessionStorage.clear();
  });
}


/* START */

setupSearch();
setupToggle();

if (page === 'results') {
  setupResultsPage();
}
if (page === 'reflection') {
  setupReflectionPage();
}

render();

// TURN ON THE SLOW FADE AFTER THE FIRST DRAW SO THE PAGE DOESN'T FADE IN ON LOAD
setTimeout(function () {
  body.classList.add('ready');
}, 100);
