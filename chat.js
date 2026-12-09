/* ============================================================
   JONATHAN — v3.5 LIGHTWEIGHT BILINGUAL CONVERSATIONAL AI BRAIN
   (0 MB, Instant, 100% Offline — English, తెలుగు & Tenglish)
   Features:
   - Multi-turn conversation memory (remembers last topic & variety)
   - 15+ everyday conversational topics with varied natural replies
   - Live context awareness (clock time, date, slots done, streaks)
   - Spoken short prayers, study pep talks, good-night comfort, jokes
   - Includes phonetic Telugu fallback text so Telugu dialogues
     NEVER go silent even if a phone lacks the native te-IN TTS pack
   ============================================================ */
(function () {
  const CHECKS_KEY = 'jonathan_slot_checks_v1';

  const mem = {
    lastTopic: null,
    lastReplyIndex: {},
    turnCount: 0
  };

  function pickVaried(topicKey, pool) {
    if (!Array.isArray(pool) || !pool.length) return null;
    if (pool.length === 1) return pool[0];
    const prev = mem.lastReplyIndex[topicKey];
    let idx = Math.floor(Math.random() * pool.length);
    if (idx === prev) idx = (idx + 1) % pool.length;
    mem.lastReplyIndex[topicKey] = idx;
    return pool[idx];
  }

  function toLocalDateStr(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getProgressSnapshot(ctx) {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const todayKey = days[new Date().getDay()];
    const todays = (ctx?.slots || []).filter(
      (s) => Array.isArray(s.repeatDays) && s.repeatDays.includes(todayKey)
    );
    let doneIds = [];
    try {
      const raw = localStorage.getItem(CHECKS_KEY);
      const map = raw ? JSON.parse(raw) : {};
      const arr = map[toLocalDateStr()];
      if (Array.isArray(arr)) doneIds = arr;
    } catch (_) {}
    const doneCount = todays.filter((s) => doneIds.includes(s.id)).length;
    return { doneCount, totalCount: todays.length };
  }

  /* Lightweight Telugu-to-Phonetic-Latin transliterator for automatic
     fallback when a phone has no native te-IN TTS voice installed */
  const TE_VOWELS = {
    'అ': 'a', 'ఆ': 'aa', 'ఇ': 'i', 'ఈ': 'ee', 'ఉ': 'u', 'ఊ': 'oo', 'ఋ': 'ru',
    'ఎ': 'e', 'ఏ': 'ae', 'ఐ': 'ai', 'ఒ': 'o', 'ఓ': 'oh', 'ఔ': 'au'
  };
  const TE_MATRAS = {
    'ా': 'aa', 'ి': 'i', 'ీ': 'ee', 'ు': 'u', 'ూ': 'oo', 'ృ': 'ru',
    'ె': 'e', 'ే': 'ae', 'ై': 'ai', 'ొ': 'o', 'ో': 'oh', 'ౌ': 'au', '్': ''
  };
  const TE_CONSONANTS = {
    'క': 'k', 'ఖ': 'kh', 'గ': 'g', 'ఘ': 'gh', 'ఙ': 'ng',
    'చ': 'ch', 'ఛ': 'chh', 'జ': 'j', 'ఝ': 'jh', 'ఞ': 'ny',
    'ట': 't', 'ఠ': 'th', 'డ': 'd', 'ఢ': 'dh', 'ణ': 'n',
    'త': 't', 'థ': 'th', 'ద': 'd', 'ధ': 'dh', 'న': 'n',
    'ప': 'p', 'ఫ': 'ph', 'బ': 'b', 'భ': 'bh', 'మ': 'm',
    'య': 'y', 'ర': 'r', 'ఱ': 'r', 'ల': 'l', 'ళ': 'l', 'వ': 'v',
    'శ': 'sh', 'ష': 'sh', 'స': 's', 'హ': 'h'
  };

  function teluguToPhonetic(text) {
    const str = String(text || '');
    if (!/[\u0C00-\u0C7F]/.test(str)) return str;
    let out = '';
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      const next = str[i + 1] || '';
      if (TE_VOWELS[ch]) {
        out += TE_VOWELS[ch];
      } else if (TE_CONSONANTS[ch]) {
        const base = TE_CONSONANTS[ch];
        if (next === '్') {
          out += base;
          i += 1;
        } else if (TE_MATRAS[next] !== undefined) {
          out += base + TE_MATRAS[next];
          i += 1;
        } else {
          // Telugu retains inherent 'a' vowel on bare consonants (including word-final)
          out += base + 'a';
        }
      } else if (ch === 'ం') {
        out += 'm';
      } else if (ch === 'ః') {
        out += 'h';
      } else if (ch === '।') {
        out += '.';
      } else if (/[\u0C00-\u0C7F]/.test(ch)) {
        // Skip unhandled diacritic cleanly
      } else {
        out += ch;
      }
    }
    return out.replace(/\s+/g, ' ').trim();
  }

  /* ============================================================
     CONVERSATION TOPIC LIBRARY (ENGLISH + తెలుగు)
     ============================================================ */
  const SHORT_PRAYERS = {
    en: [
      {
        text: 'Lord, thank You for {name} and for this moment. Fill their heart with Your peace, sharpen their mind with wisdom, and give them fresh strength for every step ahead. Amen.',
        badge: '🙏 Short Prayer'
      },
      {
        text: 'Heavenly Father, please walk closely with {name} today. Calm every anxious thought, bless their hard work, and surround them with Your love and protection. Amen.',
        badge: '🙏 Short Prayer'
      },
      {
        text: 'Dear God, renew {name}\'s energy right now. Guide their decisions, guard their peace, and remind them how deeply they are loved by You. Amen.',
        badge: '🙏 Short Prayer'
      }
    ],
    te: [
      {
        text: 'ప్రభూ, {name} కోసం నీకు వందనాలు. ఈ క్షణంలో వారి హృదయాన్ని నీ సమాధానంతో నింపు, మంచి జ్ఞానం మరియు నూతన బలం దయచేయుము. ఆమేన్.',
        phonetic: 'Prabhoo, {name} kosam neeku vandanaalu. Ee kshanamlo vaari hrudayaanni nee samaadhaanamttho nimpu, manchi jnaanam mariyu noothana balam dayacheyumu. Amen.',
        badge: '🙏 చిన్న ప్రార్థన'
      },
      {
        text: 'పరలోకపు తండ్రీ, ఈరోజు {name} కు తోడై ఉండుము. ప్రతి ఆందోళనను తొలగించి, వారి కష్టానికి మంచి ఫలితాన్ని, నీ కాపుదలను దయచేయుము. ఆమేన్.',
        phonetic: 'Paralokapu thandree, eeroju {name} ku thodai undumu. Prathi aandolananu tholaginchi, vaari kashtaaniki manchi phalithaanni, nee kaapudalanu dayacheyumu. Amen.',
        badge: '🙏 చిన్న ప్రార్థన'
      }
    ]
  };

  const JOKES = {
    en: [
      'Why did Jonah never trust the ocean? Because something about it seemed a little fishy!',
      'What kind of car would the apostles have driven? A Honda—because the Bible says they were all in one Accord!',
      'Why did the scarecrow win an award? Because he was outstanding in his field!',
      'How does Moses make his tea? Hebrews it!',
      'Why did the math book look so sad during exam prep? Because it had too many problems—just like us before a mock test!'
    ],
    te: [
      {
        text: 'టీచర్: "నువ్వు పెద్దయ్యాక ఏమవుతావు?" స్టూడెంట్: "ముందు ఈరోజు సిలబస్ పూర్తి చేస్తే అదే పెద్ద అద్భుతం సార్!" 😄',
        phonetic: 'Teacher: Nuvvu peddayyaaka emavutaavu? Student: Mundu eeroju syllabus poorthi cheste adhe pedda adbhutham sir!'
      },
      {
        text: 'అలారం ఉదయం 5 గంటలకు మోగింది. నేను స్నూజ్ నొక్కాను. మళ్ళీ కళ్లు తెరిచేసరికి 7 అయింది—టైమ్ ట్రావెల్ అంటే ఇదేనేమో! 😄',
        phonetic: 'Alarm udayam aidu gantalaku mogindi. Nenu snooze nokkaanu. Malli kallu terichesariki edu ayindi. Time travel ante idhenemo!'
      },
      {
        text: 'ఫ్రెండ్: "ఎగ్జామ్ కోసం ఎంత చదివావు?" నేను: "చదవడానికి టైమ్ టేబుల్ మాత్రం సూపర్ గా రాసుకున్నాను!" 😄',
        phonetic: 'Friend: Exam kosam entha chadivaavu? Nenu: Chadavadaaniki time table maatram super ga raasukunnaanu!'
      }
    ]
  };

  const STUDY_PEP = {
    en: [
      'You do not need to finish the whole syllabus today, {name}. Just win the next 25 minutes—consistency beats intensity every single time!',
      'Every tough problem you solve today is one less surprise on exam day, {name}. Take a sip of water, put distractions aside, and conquer one topic right now.',
      'Remember why you started, {name}. Even small daily progress compounds into a massive result. Shall I start a 25-minute focus timer for you?'
    ],
    te: [
      {
        text: 'ఈరోజే మొత్తం సిలబస్ పూర్తి చేయాల్సిన అవసరం లేదు {name}. ముందుగా ఈ 25 నిమిషాలు పూర్తి ఏకాగ్రతతో చదువు—రోజువారీ క్రమశిక్షణే పెద్ద విజయాన్ని ఇస్తుంది!',
        phonetic: 'Eeroje mottham syllabus poorthi cheyaalsina avasaram ledu {name}. Mundugaa ee iravai aidu nimishaalu poorthi ekaagrathatho chaduvu. Rojuvaari kramashikshane pedda vijayaanni istundi!'
      },
      {
        text: 'ఈరోజు నువ్వు నేర్చుకునే ప్రతి చిన్న కాన్సెప్ట్ పరీక్ష రోజున నీకు ధైర్యాన్నిస్తుంది {name}. మంచి నీళ్లు తాగి, ఒక్క టాపిక్ మొదలుపెట్టు!',
        phonetic: 'Eeroju nuvvu nerchukune prathi chinna concept pareeksha rojuna neeku dhairyanni istundi {name}. Manchi neellu thaagi, okka topic modalupettu!'
      }
    ]
  };

  function getPrayersPool(te) {
    const ext = window.JonathanContent?.getShortPrayers?.(te ? 'te' : 'en');
    return ext && ext.length ? ext : (te ? SHORT_PRAYERS.te : SHORT_PRAYERS.en);
  }

  function getJokesPool(te) {
    const ext = window.JonathanContent?.getJokes?.(te ? 'te' : 'en');
    return ext && ext.length ? ext : (te ? JOKES.te : JOKES.en);
  }

  function getStudyPepPool(te) {
    const ext = window.JonathanContent?.getStudyPep?.(te ? 'te' : 'en');
    return ext && ext.length ? ext : (te ? STUDY_PEP.te : STUDY_PEP.en);
  }

  /* ============================================================
     MAIN CONVERSATIONAL RESPONDER
     Returns null if input isn't matched, or:
     { display, spoken, phoneticTe?, badge?, autoListenAfter?, topic }
     ============================================================ */
  function respond(rawText, ctx, opts = {}) {
    const clean = String(rawText || '').trim();
    if (!clean) return null;

    const lower = clean.toLowerCase();
    const name = opts.name || window.JonathanModules?.voice?.getDisplayName?.() || 'friend';
    const te = Boolean(opts.replyInTe);
    mem.turnCount += 1;

    const fill = (s) => String(s || '').replace(/\{name\}/g, name);

    // 1. Follow-up handling ("one more", "another", "tell me more")
    if (/^(one\s+more|another|another\s+one|more|tell\s+me\s+more|ఇంకొకటి|మరోటి|మరొకటి)$/i.test(lower)) {
      if (mem.lastTopic === 'joke') {
        const j = pickVaried('joke_' + (te ? 'te' : 'en'), getJokesPool(te));
        return te
          ? { display: typeof j === 'string' ? j : j.text, spoken: typeof j === 'string' ? j : j.text, phoneticTe: typeof j === 'string' ? undefined : (j.phonetic || undefined), badge: '😄 నవ్వుకోండి', topic: 'joke' }
          : { display: j, spoken: j, badge: '😄 Smile', topic: 'joke' };
      }
      if (mem.lastTopic === 'prayer') {
        const p = pickVaried('prayer_' + (te ? 'te' : 'en'), getPrayersPool(te));
        return {
          display: fill(p.text),
          spoken: fill(p.text),
          phoneticTe: p.phonetic ? fill(p.phonetic) : undefined,
          badge: p.badge,
          topic: 'prayer'
        };
      }
      if (mem.lastTopic === 'study') {
        const pep = pickVaried('study_' + (te ? 'te' : 'en'), getStudyPepPool(te));
        return te
          ? { display: fill(typeof pep === 'string' ? pep : pep.text), spoken: fill(typeof pep === 'string' ? pep : pep.text), phoneticTe: typeof pep === 'string' || !pep.phonetic ? undefined : fill(pep.phonetic), badge: '📚 ప్రోత్సాహం', topic: 'study' }
          : { display: fill(pep), spoken: fill(pep), badge: '📚 Study Boost', topic: 'study' };
      }
    }

    // 2. How are you / What's up / Ela unnav
    if (/\b(how\s+are\s+you|how\s+r\s+u|how'?s\s+it\s+going|what'?s\s+up|wassup|how\s+do\s+you\s+do|ela\s+unnav|bagunnava|em\s+chestunnav)\b|ఎలా\s*ఉన్నావ్|ఎలా\s*ఉన్నావు|బాగున్నావా|ఏం\s*చేస్తున్నావ్/i.test(lower)) {
      mem.lastTopic = 'how_are_you';
      const reply = pickVaried('how_are_you_' + (te ? 'te' : 'en'), te ? [
        {
          text: `నేను చాలా బాగున్నాను ${name}! నీతో మాట్లాడటం ఎప్పుడూ ఆనందంగా ఉంటుంది. ఈరోజు నీవు ఎలా ఉన్నావు?`,
          phonetic: `Nenu chaalaa baagunnaanu ${name}! Neetho maatlaadatam eppudu aanandamgaa untundi. Eeroju neevu elaa unnaavu?`
        },
        {
          text: `దేవుని కృప వల్ల బాగున్నాను ${name}! నీ రోజు ఎలా గడుస్తోంది? ఏదైనా సహాయం కావాలా?`,
          phonetic: `Devuni krupa valla baagunnaanu ${name}! Nee roju elaa gadustondi? Edainaa sahaayam kaavaalaa?`
        }
      ] : [
        `I'm doing great, ${name}, and always glad to hear your voice! How is your day going so far?`,
        `Doing wonderful, ${name}! Ready to help you stay peaceful and focused today. How are you feeling?`
      ]);
      return te
        ? { display: reply.text, spoken: reply.text, phoneticTe: reply.phonetic, autoListenAfter: true, topic: 'how_are_you' }
        : { display: reply, spoken: reply, autoListenAfter: true, topic: 'how_are_you' };
    }

    // 3. User says "I am fine / good / great"
    if (/^(i\s+am\s+|i'm\s+|im\s+)?(fine|good|great|doing\s+good|doing\s+well|doing\s+great|all\s+good|super|bagunna|bagunnanu|nenu\s+bagunna)[.!,\s]*$/i.test(lower) || /^(బాగున్నా|బాగున్నాను|నేను\s*బాగున్నాను)$/i.test(lower)) {
      mem.lastTopic = 'user_fine';
      const reply = te
        ? {
            text: `అది విని చాలా సంతోషం ${name}! ఈరోజు మనం ఏం చేద్దాం? నీ షెడ్యూల్ చూడాలా, ఫోకస్ టైమర్ పెట్టాలా, లేక ఒక మంచి వాక్యం విందామా?`,
            phonetic: `Adhi vini chaalaa santhosham ${name}! Eeroju manam em cheddaam? Nee schedule choodaalaa, focus timer pettaalaa, leka oka manchi vaakyam vindaamaa?`
          }
        : `So glad to hear that, ${name}! What would you like to do right now—check your schedule, start a focus session, or hear a fresh verse?`;
      return te
        ? { display: reply.text, spoken: reply.text, phoneticTe: reply.phonetic, autoListenAfter: true, topic: 'user_fine' }
        : { display: reply, spoken: reply, autoListenAfter: true, topic: 'user_fine' };
    }

    // 4. Who are you / What is your name / Who made you
    if (/\b(who\s+are\s+you|what\s+is\s+your\s+name|your\s+name|who\s+made\s+you|who\s+created\s+you|nuvvu\s+evaru|nee\s+peru\s+enti)\b|నువ్వు\s*ఎవరు|నీ\s*పేరు\s*ఏంటి/i.test(lower)) {
      mem.lastTopic = 'identity';
      const reply = te
        ? {
            text: `నేను జోనాథన్, ${name}! నీ రోజువారీ ఆఫ్‌లైన్ సహచరుడిని. నీ టైమ్ టేబుల్, ప్రార్థనలు, డైరీ, చదువు టైమర్, బైబిల్ వాక్యాలు మరియు కథలతో నీకు ఎప్పుడూ తోడుగా ఉంటాను.`,
            phonetic: `Nenu Jonathan, ${name}! Nee rojuvaari offline sahacharudini. Nee time table, praarthanalu, diary, chaduvu timer, Bible vaakyaalu mariyu kathalatho neeku eppudu thodugaa untaanu.`
          }
        : `I'm Jonathan, your private offline daily companion, ${name}! I'm here to help you wake up encouraged, stay on top of your routine and study timers, keep your prayer list, and share Bible verses and stories anytime.`;
      return te
        ? { display: reply.text, spoken: reply.text, phoneticTe: reply.phonetic, badge: '✨ Jonathan', topic: 'identity' }
        : { display: reply, spoken: reply, badge: '✨ Jonathan', topic: 'identity' };
    }

    // 5. What can you do / Help
    if (/\b(what\s+can\s+you\s+do|help\s+me|your\s+features|commands|em\s+cheyagalavu)\b|ఏం\s*చేయగలవు|సహాయం/i.test(lower)) {
      mem.lastTopic = 'help';
      const reply = te
        ? {
            text: `నేను నీ కోసం ఇవన్నీ చేయగలను ${name}:\n• నీ మనసుకు తగిన బైబిల్ వాక్యం లేదా కథ చెప్పడం\n• "బోర్ కొడుతోంది" లేదా "బద్ధకంగా ఉంది" అంటే ఉత్సాహం ఇవ్వడం\n• కొత్త స్లాట్లు, ప్రార్థనలు, డైరీ నోట్స్ సేవ్ చేయడం\n• ఫోకస్ టైమర్, పాటలు, చిన్న ప్రార్థన & జోకులు చెప్పడం!`,
            phonetic: `Nenu nee kosam ivanni cheyagalanu ${name}. Nee manasuku thagina Bible vaakyam leda katha cheppadam, kottha slots, praarthanalu save cheyadam, mariyu focus timer modalu pettadam!`
          }
        : `Here's what I can do for you, ${name}:\n• Chat, pray with you, tell jokes, or share mood-matched Bible verses & stories\n• Create or check off schedule slots ("Add slot Study at 4 pm")\n• Add prayers or diary reflections by voice\n• Start countdowns, Pomodoros, and play your background music`;
      return te
        ? { display: reply.text, spoken: reply.text, phoneticTe: reply.phonetic, badge: '💡 సహాయం', topic: 'help' }
        : { display: reply, spoken: reply, badge: '💡 Capabilities', topic: 'help' };
    }

    // 6. Pray for me / Say a prayer
    if (/\b(pray\s+for\s+me|pray\s+with\s+me|say\s+a\s+prayer|short\s+prayer|prarthana\s+cheppu)\b|నా\s*కోసం\s*ప్రార్థించు|చిన్న\s*ప్రార్థన|ప్రార్థన\s*చెప్పు/i.test(lower)) {
      mem.lastTopic = 'prayer';
      const p = pickVaried('prayer_' + (te ? 'te' : 'en'), getPrayersPool(te));
      return {
        display: fill(p.text),
        spoken: fill(p.text),
        phoneticTe: p.phonetic ? fill(p.phonetic) : undefined,
        badge: p.badge,
        topic: 'prayer'
      };
    }

    // 7. Tell me a joke / Make me laugh
    if (/\b(joke|make\s+me\s+laugh|something\s+funny|funny|laugh|joke\s+cheppu)\b|జోక్|నవ్వించు/i.test(lower)) {
      mem.lastTopic = 'joke';
      const j = pickVaried('joke_' + (te ? 'te' : 'en'), getJokesPool(te));
      return te
        ? { display: typeof j === 'string' ? j : j.text, spoken: typeof j === 'string' ? j : j.text, phoneticTe: typeof j === 'string' ? undefined : (j.phonetic || undefined), badge: '😄 నవ్వుకోండి', topic: 'joke' }
        : { display: j, spoken: j, badge: '😄 Smile', topic: 'joke' };
    }

    // 8. Time & Date queries
    if (/\b(what\s+time\s+is\s+it|current\s+time|tell\s+me\s+the\s+time|time\s+entha|time\s+please)\b|టైమ్\s*ఎంత|సమయం\s*ఎంత/i.test(lower)) {
      mem.lastTopic = 'time';
      const nowStr = new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      const reply = te
        ? { text: `ఇప్పుడు సమయం ${nowStr}, ${name}.`, phonetic: `Ippudu samayam ${nowStr}, ${name}.` }
        : `It is ${nowStr} right now, ${name}.`;
      return te
        ? { display: reply.text, spoken: reply.text, phoneticTe: reply.phonetic, badge: '🕒 సమయం', topic: 'time' }
        : { display: reply, spoken: reply, badge: '🕒 Time', topic: 'time' };
    }

    if (/\b(what\s+day\s+is\s+today|what\s+is\s+today'?s\s+date|today'?s\s+date|eroju\s+date\s+enti|eroju\s+em\s+roju)\b|ఈరోజు\s*తేదీ|ఈరోజు\s*ఏ\s*వారం/i.test(lower)) {
      mem.lastTopic = 'date';
      const dateStr = new Date().toLocaleDateString(te ? 'te-IN' : undefined, {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      });
      const dateEn = new Date().toLocaleDateString('en-IN', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      });
      return te
        ? { display: `ఈరోజు ${dateStr}.`, spoken: `ఈరోజు ${dateStr}.`, phoneticTe: `Eeroju ${dateEn}.`, badge: '📅 తేదీ', topic: 'date' }
        : { display: `Today is ${dateEn}.`, spoken: `Today is ${dateEn}.`, badge: '📅 Date', topic: 'date' };
    }

    // 9. How am I doing today / Progress / Streak
    if (/\b(how\s+am\s+i\s+doing|my\s+progress|my\s+streak|how\s+many\s+done|progress\s+cheppu)\b|నా\s*పురోగతి|ఎన్ని\s*పూర్తయ్యాయి/i.test(lower)) {
      mem.lastTopic = 'progress';
      const snap = getProgressSnapshot(ctx);
      if (snap.totalCount === 0) {
        const msg = te
          ? `ఈరోజుకు ఇంకా స్లాట్లు లేవు ${name}. ఒక్క స్లాట్ చేర్చి మొదలుపెట్టు!`
          : `You don't have slots scheduled for today yet, ${name}. Create one anytime and I'll track your streak!`;
        return { display: msg, spoken: msg, phoneticTe: te ? `Eerojuku inkaa slots levu ${name}.` : undefined, badge: '📊 Progress', topic: 'progress' };
      }
      const pct = Math.round((snap.doneCount / snap.totalCount) * 100);
      const reply = te
        ? {
            text: `ఈరోజు ఇప్పటివరకు ${snap.totalCount} లో ${snap.doneCount} స్లాట్లు (${pct}%) పూర్తి చేశావు ${name}! ఇలాగే కొనసాగించు!`,
            phonetic: `Eeroju ippativaraku ${snap.totalCount} lo ${snap.doneCount} slots, ${pct} percent poorthi chesaavu ${name}! Ilaage konasaaginchu!`
          }
        : `You've completed ${snap.doneCount} of ${snap.totalCount} slots today (${pct}%), ${name}! ${pct >= 70 ? 'Awesome discipline!' : 'Keep taking it one step at a time!'}`;
      return te
        ? { display: reply.text, spoken: reply.text, phoneticTe: reply.phonetic, badge: '📊 పురోగతి', topic: 'progress' }
        : { display: reply, spoken: reply, badge: '📊 Progress', topic: 'progress' };
    }

    // 10. Study / Exam encouragement
    if (/\b(exam|exams|syllabus|study\s+tips|cant\s+focus|can'?t\s+focus|hard\s+to\s+study|prepare|preparation|gate|ese|tspsc|tgpsc)\b|పరీక్ష|సిలబస్|చదువు\s*కష్టం|ఫోకస్\s*రావడం\s*లేదు/i.test(lower)) {
      mem.lastTopic = 'study';
      const pep = pickVaried('study_' + (te ? 'te' : 'en'), getStudyPepPool(te));
      return te
        ? { display: fill(typeof pep === 'string' ? pep : pep.text), spoken: fill(typeof pep === 'string' ? pep : pep.text), phoneticTe: typeof pep === 'string' || !pep.phonetic ? undefined : fill(pep.phonetic), badge: '📚 చదువు ప్రోత్సాహం', topic: 'study' }
        : { display: fill(pep), spoken: fill(pep), badge: '📚 Exam Boost', topic: 'study' };
    }

    // 11. Good night / Can't sleep
    if (/\b(good\s*night|cant\s+sleep|can'?t\s+sleep|going\s+to\s+sleep|bedtime|sleep\s+now|nidra\s+ravatledu|goodnight)\b|శుభరాత్రి|నిద్ర\s*రావడం\s*లేదు|పడుకుంటున్నాను/i.test(lower)) {
      mem.lastTopic = 'night';
      const cantSleep = /\b(cant\s+sleep|can'?t\s+sleep|nidra\s+ravatledu)\b|నిద్ర\s*రావడం\s*లేదు/i.test(lower);
      if (te) {
        const reply = cantSleep
          ? {
              text: `నిద్ర రావడం లేదా ${name}? ఫోన్ కాసేపు పక్కన పెట్టి, కళ్లు మూసుకుని నెమ్మదిగా ఊపిరి పీల్చుకో. "నేను నెమ్మదితో పండుకొని నిద్రపోయెదను; యెహోవా, నీవే నన్ను సురక్షితముగా నివసింపజేయువాడవు" (కీర్తన 4:8). శుభరాత్రి!`,
              phonetic: `Nidra raavatam ledaa ${name}? Phone kaasepu pakkana petti, kallu moosukuni nemmadigaa oopiri peelchuko. Devudu ninnu surakshithamgaa kaapaaduthaadu. Shubharaathri!`
            }
          : {
              text: `శుభరాత్రి ${name}! ఈరోజు నువ్వు చేసిన ప్రతి కృషికి దేవునికి వందనాలు. ప్రశాంతంగా నిద్రపో—రేపు ఉదయం మళ్ళీ కొత్త ఉత్సాహంతో కలుద్దాం!`,
              phonetic: `Shubharaathri ${name}! Eeroju nuvvu chesina prathi krushiki Devuniki vandanaalu. Prashaanthamgaa nidrapo. Repu udayam malli kottha utsaahamtho kaluddaam!`
            };
        return { display: reply.text, spoken: reply.text, phoneticTe: reply.phonetic, badge: '🌙 శుభరాత్రి', topic: 'night' };
      }
      const reply = cantSleep
        ? `Trouble sleeping, ${name}? Set your phone down for a few minutes, take four slow breaths, and rest in Psalm 4:8: "I will both lay me down in peace, and sleep: for thou, LORD, only makest me dwell in safety." Good night!`
        : `Good night, ${name}! Thank God for carrying you through today. Get deep, peaceful rest—I'll be right here to cheer you on tomorrow morning.`;
      return { display: reply, spoken: reply, badge: '🌙 Good Night', topic: 'night' };
    }

    // 12. Thank you / Appreciation / Love
    if (/\b(thank\s+you|thanks|thx|tysm|love\s+you|you\s+are\s+awesome|you'?re\s+the\s+best|good\s+job|nice|dhanyavadalu)\b|థాంక్స్|ధన్యవాదాలు|చాలా\s*బాగుంది/i.test(lower)) {
      mem.lastTopic = 'thanks';
      const reply = pickVaried('thanks_' + (te ? 'te' : 'en'), te ? [
        {
          text: `ఎప్పుడైనా సంతోషమే ${name}! నేను ఎల్లప్పుడూ నీ తోడుగా ఉంటాను.`,
          phonetic: `Eppudainaa santhoshame ${name}! Nenu ellappudu nee thodugaa untaanu.`
        },
        {
          text: `థాంక్స్ చెప్పక్కర్లేదు ${name}, నీకు సహాయం చేయడమే నా ఆనందం!`,
          phonetic: `Thanks cheppakkarledu ${name}, neeku sahaayam cheyadame naa aanandam!`
        }
      ] : [
        `Always here for you, ${name}! Anytime you need a lift or a helping hand, just tap the mic.`,
        `You're so welcome, ${name}! Keep shining today.`
      ]);
      return te
        ? { display: reply.text, spoken: reply.text, phoneticTe: reply.phonetic, topic: 'thanks' }
        : { display: reply, spoken: reply, topic: 'thanks' };
    }

    // 13. Angry / Frustrated / Irritated
    if (/\b(angry|mad|furious|irritated|annoyed|frustrated|kopam|kopamga)\b|కోపం|కోపంగా|చిరాకు|చిరాకుగా/i.test(lower)) {
      mem.lastTopic = 'angry';
      const reply = te
        ? {
            text: `చిరాకుగా లేదా కోపంగా ఉందా ${name}? ఒక్క నిమిషం ఆగి లోతుగా ఊపిరి పీల్చుకో. "కోపించుటకు నిదానించువాడు బహు బుద్ధిమంతుడు" (సామెతలు 14:29). నీ మనసు నెమ్మదిగా ప్రశాంతపడుతుంది.`,
            phonetic: `Chiraakugaa ledaa kopamgaa undaa ${name}? Okka nimisham aagi lothugaa oopiri peelchuko. Devudu nee manasuku samaadhaanam isthaadu.`
          }
        : `Take a pause and breathe out slowly, ${name}. Anger cools fast when we give it 30 seconds. Remember Proverbs 15:1—"A soft answer turneth away wrath." Want to talk it out or hear a calming verse?`;
      return te
        ? { display: reply.text, spoken: reply.text, phoneticTe: reply.phonetic, badge: '🕊️ ప్రశాంతత', autoListenAfter: true, topic: 'angry' }
        : { display: reply, spoken: reply, badge: '🕊️ Calm Down', autoListenAfter: true, topic: 'angry' };
    }

    // 14. Hungry / Coffee / Break
    if (/\b(hungry|starving|need\s+food|coffee|tea|break|aakali)\b|ఆకలి|టీ|కాఫీ|బ్రేక్/i.test(lower)) {
      mem.lastTopic = 'break';
      const reply = te
        ? {
            text: `అలా అయితే తప్పకుండా మంచి భోజనం చేసి, నీళ్లు తాగి చిన్న బ్రేక్ తీసుకో ${name}! శరీరానికి శక్తి ఉంటేనే మనసు బాగా పనిచేస్తుంది.`,
            phonetic: `Alaa ayithe thappakundaa manchi bhojanam chesi, neellu thaagi chinna break theesuko ${name}! Shareeraaniki shakthi untene manasu baagaa pani chestundi.`
          }
        : `Go grab a good meal or a glass of water and take a real 10-minute breather, ${name}! Your mind works much sharper when your body is fueled.`;
      return te
        ? { display: reply.text, spoken: reply.text, phoneticTe: reply.phonetic, badge: '☕ బ్రేక్', topic: 'break' }
        : { display: reply, spoken: reply, badge: '☕ Take a Break', topic: 'break' };
    }

    // 15. Goodbye / See you later
    if (/\b(bye|goodbye|see\s+you|talk\s+later|catch\s+you\s+later|vellostha)\b|బై|మళ్ళీ\s*కలుద్దాం/i.test(lower)) {
      mem.lastTopic = 'bye';
      const reply = te
        ? {
            text: `సరే ${name}, మళ్ళీ కలుద్దాం! దేవుడు నిన్ను కాపాడి నడిపించును గాక.`,
            phonetic: `Sare ${name}, malli kaluddaam! Devudu ninnu kaapaadi nadipinchunu gaaka.`
          }
        : `See you soon, ${name}! Go make today count—God bless you.`;
      return te
        ? { display: reply.text, spoken: reply.text, phoneticTe: reply.phonetic, topic: 'bye' }
        : { display: reply, spoken: reply, topic: 'bye' };
    }

    return null;
  }

  window.JonathanChat = {
    respond,
    teluguToPhonetic
  };
})();
