/* ============================================================
   JONATHAN — v3.5 BILINGUAL WORD MODULE (ENGLISH & తెలుగు):
   BIBLE VERSES, INSPIRING STORIES, NON-REPEATING ROTATION & TTS
   (100% Offline — English KJV + Telugu Scripture & Stories)
   v3.5 Fixes:
   - Persists Word tab EN/తెలుగు toggle across reloads while respecting System Language changes (#16)
   - Routes "✍️ Reflect" via ctx.openDiaryBook() so it never lands on Prayer List (#55)
   - Two-tap delete confirmation for custom verses & custom stories (#59)
   ============================================================ */
(function () {
  window.JonathanModules = window.JonathanModules || {};

  const WORD_UI_KEY = 'jonathan_word_ui_v1';

  const WORD_STYLES = `
    .word-top-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
    }

    .word-lang-switch {
      display: inline-flex;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 999px;
      padding: 3px;
      box-shadow: var(--shadow);
    }

    .word-lang-pill {
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--text-muted);
    }

    .word-lang-pill.active {
      background: var(--accent);
      color: #ffffff;
    }

    .word-sub-nav {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 4px;
      margin-bottom: 14px;
      box-shadow: var(--shadow);
    }

    .word-sub-btn {
      padding: 8px 6px;
      border-radius: 9px;
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--text-muted);
      text-align: center;
    }

    .word-sub-btn.active {
      background: var(--primary);
      color: #ffffff;
    }

    .mood-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      margin-top: 8px;
    }

    .mood-chip {
      padding: 7px 12px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--surface-soft);
      color: var(--text);
      font-size: 0.8rem;
      font-weight: 600;
      transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
    }

    .mood-chip.active {
      background: var(--accent);
      border-color: var(--accent);
      color: #ffffff;
    }

    .verse-hero {
      background: linear-gradient(145deg, #172554 0%, #1e3a8a 60%, #2563eb 100%);
      color: #ffffff;
      border-radius: var(--radius);
      padding: 20px 18px;
      margin-bottom: 14px;
      box-shadow: var(--shadow);
    }

    .verse-kicker {
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #bfdbfe;
      margin-bottom: 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .verse-quote {
      font-family: Georgia, "Noto Sans Telugu", "Times New Roman", serif;
      font-size: 1.1rem;
      line-height: 1.72;
      color: #ffffff;
      margin-bottom: 12px;
    }

    .verse-ref {
      font-size: 0.9rem;
      font-weight: 700;
      color: #fde68a;
      margin-bottom: 10px;
    }

    .verse-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 14px;
    }

    .verse-tag-pill {
      font-size: 0.72rem;
      font-weight: 600;
      padding: 3px 9px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.16);
      color: #eff6ff;
      text-transform: capitalize;
    }

    .verse-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .verse-btn {
      padding: 8px 13px;
      border-radius: 10px;
      font-size: 0.82rem;
      font-weight: 600;
      background: rgba(255, 255, 255, 0.16);
      color: #ffffff;
    }

    .verse-btn.primary {
      background: #facc15;
      color: #172554;
    }

    .verse-btn.speaking {
      background: #ef4444;
      color: #ffffff;
    }

    .bored-banner {
      background: linear-gradient(135deg, #1e3a8a, #2563eb);
      color: #ffffff;
      border-radius: var(--radius);
      padding: 18px;
      margin-bottom: 14px;
      box-shadow: var(--shadow);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .bored-title { font-size: 1.05rem; font-weight: 700; }
    .bored-sub { font-size: 0.85rem; color: #dbeafe; }

    .bored-cta-btn {
      width: 100%;
      padding: 12px 16px;
      border-radius: 12px;
      background: #facc15;
      color: #172554;
      font-size: 0.94rem;
      font-weight: 700;
      text-align: center;
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.2);
    }

    .story-reader-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 20px 18px;
      margin-bottom: 14px;
      box-shadow: var(--shadow);
    }

    .story-title {
      font-family: Georgia, "Noto Sans Telugu", "Times New Roman", serif;
      font-size: 1.22rem;
      font-weight: 700;
      color: var(--primary);
      line-height: 1.38;
      margin-bottom: 4px;
    }

    .story-ref {
      font-size: 0.84rem;
      font-weight: 700;
      color: var(--accent);
      margin-bottom: 12px;
    }

    .story-body {
      font-size: 0.96rem;
      line-height: 1.8;
      color: var(--text);
      white-space: pre-wrap;
      margin-bottom: 14px;
    }

    .story-takeaway {
      background: var(--accent-soft);
      border-left: 4px solid var(--accent);
      border-radius: 0 10px 10px 0;
      padding: 11px 13px;
      font-size: 0.88rem;
      color: var(--primary);
      margin-bottom: 14px;
    }

    .word-list-card {
      width: 100%;
      text-align: left;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 13px 14px;
      margin-bottom: 9px;
      box-shadow: var(--shadow);
    }

    .word-list-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 4px;
    }

    .word-list-title { font-size: 0.92rem; font-weight: 700; color: var(--primary); }

    .word-list-preview {
      font-size: 0.84rem;
      color: var(--text-muted);
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .word-mini-tags { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 7px; }

    .word-mini-tag {
      font-size: 0.7rem;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 999px;
      background: var(--surface-soft);
      color: var(--text-muted);
      text-transform: capitalize;
    }

    .tts-rate-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px solid var(--border);
      font-size: 0.8rem;
      color: var(--text-muted);
    }
  `;

  function injectStyles() {
    if (document.getElementById('jonathan-word-styles')) return;
    const style = document.createElement('style');
    style.id = 'jonathan-word-styles';
    style.textContent = WORD_STYLES;
    document.head.appendChild(style);
  }

  /* ============================================================
     1. MOOD LISTS (ENGLISH & TELUGU)
     ============================================================ */
  const VERSE_MOODS = [
    { id: 'all', en: '✨ Any Mood', te: '✨ ఏదైనా' },
    { id: 'morning', en: '🌅 Morning', te: '🌅 ఉదయం' },
    { id: 'anxious', en: '🌊 Anxious', te: '🌊 ఆందోళన' },
    { id: 'lonely', en: '🤝 Lonely', te: '🤝 ఒంటరితనం' },
    { id: 'tired', en: '🌿 Tired', te: '🌿 అలసట' },
    { id: 'grateful', en: '🙌 Grateful', te: '🙌 కృతజ్ఞత' },
    { id: 'discouraged', en: '🔥 Discouraged', te: '🔥 నిరుత్సాహం' },
    { id: 'strength', en: '🛡️ Strength', te: '🛡️ బలం' },
    { id: 'guidance', en: '🧭 Guidance', te: '🧭 నడిపింపు' }
  ];

  const STORY_MOODS = [
    { id: 'all', en: '🎲 Any Story', te: '🎲 ఏదైనా కథ' },
    { id: 'bored', en: '⚡ Bored', te: '⚡ బోర్' },
    { id: 'courage', en: '🦁 Courage', te: '🦁 ధైర్యం' },
    { id: 'discouraged', en: '🌱 Discouraged', te: '🌱 నిరుత్సాహం' },
    { id: 'anxious', en: '🕊️ Anxious', te: '🕊️ ఆందోళన' },
    { id: 'lonely', en: '🤝 Lonely', te: '🤝 ఒంటరితనం' },
    { id: 'tired', en: '🌿 Tired', te: '🌿 అలసట' },
    { id: 'faith', en: '✨ Faith', te: '✨ విశ్వాసం' }
  ];

  /* ============================================================
     2. BUNDLED ENGLISH (KJV) & TELUGU VERSES + STORIES
     ============================================================ */
  const SEED_VERSES = [
    {
      id: 'seed_v_01',
      reference: 'Lamentations 3:22-23 (KJV)',
      text: 'It is of the LORD\'s mercies that we are not consumed, because his compassions fail not. They are new every morning: great is thy faithfulness.',
      moodTags: ['morning', 'grateful'],
      keywords: ['mercy', 'morning', 'faithfulness', 'compassion']
    },
    {
      id: 'seed_v_02',
      reference: 'Psalm 118:24 (KJV)',
      text: 'This is the day which the LORD hath made; we will rejoice and be glad in it.',
      moodTags: ['morning', 'grateful'],
      keywords: ['day', 'rejoice', 'glad', 'joy']
    },
    {
      id: 'seed_v_03',
      reference: 'Psalm 143:8 (KJV)',
      text: 'Cause me to hear thy lovingkindness in the morning; for in thee do I trust: cause me to know the way wherein I should walk; for I lift up my soul unto thee.',
      moodTags: ['morning', 'guidance'],
      keywords: ['morning', 'trust', 'way', 'walk']
    },
    {
      id: 'seed_v_04',
      reference: 'Psalm 5:3 (KJV)',
      text: 'My voice shalt thou hear in the morning, O LORD; in the morning will I direct my prayer unto thee, and will look up.',
      moodTags: ['morning'],
      keywords: ['prayer', 'morning', 'voice', 'hope']
    },
    {
      id: 'seed_v_05',
      reference: 'Philippians 4:6-7 (KJV)',
      text: 'Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God. And the peace of God, which passeth all understanding, shall keep your hearts and minds through Christ Jesus.',
      moodTags: ['anxious', 'grateful'],
      keywords: ['peace', 'prayer', 'thanksgiving', 'worry', 'mind']
    },
    {
      id: 'seed_v_06',
      reference: '1 Peter 5:7 (KJV)',
      text: 'Casting all your care upon him; for he careth for you.',
      moodTags: ['anxious', 'tired', 'lonely'],
      keywords: ['care', 'burden', 'worry', 'comfort']
    },
    {
      id: 'seed_v_07',
      reference: 'John 14:27 (KJV)',
      text: 'Peace I leave with you, my peace I give unto you: not as the world giveth, give I unto you. Let not your heart be troubled, neither let it be afraid.',
      moodTags: ['anxious'],
      keywords: ['peace', 'heart', 'afraid', 'troubled']
    },
    {
      id: 'seed_v_08',
      reference: 'Isaiah 26:3 (KJV)',
      text: 'Thou wilt keep him in perfect peace, whose mind is stayed on thee: because he trusteth in thee.',
      moodTags: ['anxious', 'guidance'],
      keywords: ['peace', 'mind', 'trust', 'focus']
    },
    {
      id: 'seed_v_09',
      reference: 'Psalm 56:3 (KJV)',
      text: 'What time I am afraid, I will trust in thee.',
      moodTags: ['anxious', 'strength'],
      keywords: ['afraid', 'fear', 'trust']
    },
    {
      id: 'seed_v_10',
      reference: 'Isaiah 41:10 (KJV)',
      text: 'Fear thou not; for I am with thee: be not dismayed; for I am thy God: I will strengthen thee; yea, I will help thee; yea, I will uphold thee with the right hand of my righteousness.',
      moodTags: ['anxious', 'lonely', 'strength', 'discouraged'],
      keywords: ['fear', 'help', 'strengthen', 'with thee']
    },
    {
      id: 'seed_v_11',
      reference: 'Deuteronomy 31:8 (KJV)',
      text: 'And the LORD, he it is that doth go before thee; he will be with thee, he will not fail thee, neither forsake thee: fear not, neither be dismayed.',
      moodTags: ['lonely', 'discouraged', 'guidance'],
      keywords: ['alone', 'forsake', 'with thee', 'courage']
    },
    {
      id: 'seed_v_12',
      reference: 'Psalm 34:18 (KJV)',
      text: 'The LORD is nigh unto them that are of a broken heart; and saveth such as be of a contrite spirit.',
      moodTags: ['lonely', 'discouraged'],
      keywords: ['broken', 'near', 'comfort', 'heart']
    },
    {
      id: 'seed_v_13',
      reference: 'Psalm 23:4 (KJV)',
      text: 'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.',
      moodTags: ['lonely', 'anxious'],
      keywords: ['valley', 'shepherd', 'comfort', 'with me']
    },
    {
      id: 'seed_v_14',
      reference: 'Matthew 28:20 (KJV)',
      text: 'Lo, I am with you alway, even unto the end of the world. Amen.',
      moodTags: ['lonely', 'morning'],
      keywords: ['always', 'presence', 'alone']
    },
    {
      id: 'seed_v_15',
      reference: 'Matthew 11:28 (KJV)',
      text: 'Come unto me, all ye that labour and are heavy laden, and I will give you rest.',
      moodTags: ['tired', 'anxious'],
      keywords: ['rest', 'heavy', 'weary', 'labour']
    },
    {
      id: 'seed_v_16',
      reference: 'Isaiah 40:31 (KJV)',
      text: 'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.',
      moodTags: ['tired', 'strength', 'discouraged'],
      keywords: ['renew', 'strength', 'eagles', 'weary']
    },
    {
      id: 'seed_v_17',
      reference: 'Galatians 6:9 (KJV)',
      text: 'And let us not be weary in well doing: for in due season we shall reap, if we faint not.',
      moodTags: ['tired', 'discouraged', 'strength'],
      keywords: ['weary', 'perseverance', 'reap', 'study', 'work']
    },
    {
      id: 'seed_v_18',
      reference: 'Psalm 62:1 (KJV)',
      text: 'Truly my soul waiteth upon God: from him cometh my salvation.',
      moodTags: ['tired', 'anxious'],
      keywords: ['soul', 'wait', 'quiet', 'rest']
    },
    {
      id: 'seed_v_19',
      reference: '1 Thessalonians 5:18 (KJV)',
      text: 'In every thing give thanks: for this is the will of God in Christ Jesus concerning you.',
      moodTags: ['grateful'],
      keywords: ['thanks', 'gratitude', 'will of God']
    },
    {
      id: 'seed_v_20',
      reference: 'Psalm 107:1 (KJV)',
      text: 'O give thanks unto the LORD, for he is good: for his mercy endureth for ever.',
      moodTags: ['grateful', 'morning'],
      keywords: ['thanks', 'good', 'mercy']
    },
    {
      id: 'seed_v_21',
      reference: 'James 1:17 (KJV)',
      text: 'Every good gift and every perfect gift is from above, and cometh down from the Father of lights, with whom is no variableness, neither shadow of turning.',
      moodTags: ['grateful'],
      keywords: ['gift', 'good', 'Father', 'blessing']
    },
    {
      id: 'seed_v_22',
      reference: 'Psalm 103:2 (KJV)',
      text: 'Bless the LORD, O my soul, and forget not all his benefits.',
      moodTags: ['grateful'],
      keywords: ['bless', 'soul', 'remember', 'benefits']
    },
    {
      id: 'seed_v_23',
      reference: 'Joshua 1:9 (KJV)',
      text: 'Have not I commanded thee? Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.',
      moodTags: ['discouraged', 'strength', 'morning'],
      keywords: ['strong', 'courage', 'afraid', 'with thee']
    },
    {
      id: 'seed_v_24',
      reference: 'Romans 8:28 (KJV)',
      text: 'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.',
      moodTags: ['discouraged', 'anxious'],
      keywords: ['good', 'purpose', 'hope', 'trust']
    },
    {
      id: 'seed_v_25',
      reference: 'Psalm 42:11 (KJV)',
      text: 'Why art thou cast down, O my soul? and why art thou disquieted within me? hope thou in God: for I shall yet praise him, who is the health of my countenance, and my God.',
      moodTags: ['discouraged', 'lonely'],
      keywords: ['cast down', 'hope', 'praise', 'soul']
    },
    {
      id: 'seed_v_26',
      reference: '2 Corinthians 12:9 (KJV)',
      text: 'And he said unto me, My grace is sufficient for thee: for my strength is made perfect in weakness.',
      moodTags: ['discouraged', 'tired', 'strength'],
      keywords: ['grace', 'sufficient', 'weakness', 'strength']
    },
    {
      id: 'seed_v_27',
      reference: 'Philippians 4:13 (KJV)',
      text: 'I can do all things through Christ which strengtheneth me.',
      moodTags: ['strength', 'morning'],
      keywords: ['strength', 'Christ', 'can do', 'perseverance']
    },
    {
      id: 'seed_v_28',
      reference: 'Psalm 46:1 (KJV)',
      text: 'God is our refuge and strength, a very present help in trouble.',
      moodTags: ['strength', 'anxious'],
      keywords: ['refuge', 'strength', 'help', 'trouble']
    },
    {
      id: 'seed_v_29',
      reference: 'Proverbs 3:5-6 (KJV)',
      text: 'Trust in the LORD with all thine heart; and lean not unto thine own understanding. In all thy ways acknowledge him, and he shall direct thy paths.',
      moodTags: ['guidance', 'morning', 'anxious'],
      keywords: ['trust', 'heart', 'paths', 'direction', 'wisdom']
    },
    {
      id: 'seed_v_30',
      reference: 'James 1:5 (KJV)',
      text: 'If any of you lack wisdom, let him ask of God, that giveth to all men liberally, and upbraideth not; and it shall be given him.',
      moodTags: ['guidance', 'strength'],
      keywords: ['wisdom', 'ask', 'study', 'decisions']
    },
    {
      id: 'seed_v_31',
      reference: 'Psalm 119:105 (KJV)',
      text: 'Thy word is a lamp unto my feet, and a light unto my path.',
      moodTags: ['guidance', 'morning'],
      keywords: ['word', 'lamp', 'light', 'path']
    },
    {
      id: 'seed_v_32',
      reference: 'Colossians 3:23 (KJV)',
      text: 'And whatsoever ye do, do it heartily, as to the Lord, and not unto men.',
      moodTags: ['strength', 'morning', 'tired'],
      keywords: ['work', 'study', 'heartily', 'discipline']
    }
  ];

  const SEED_VERSES_TE = [
    {
      id: 'seed_v_te_01',
      lang: 'te',
      reference: 'విలాపవాక్యములు 3:22-23',
      text: 'యెహోవా కృప ఎన్నడూ తరిగిపోదు, ఆయన వాత్సల్యతకు అంతము లేదు. అనుదినము ఉదయమున అవి నూతనముగా పుట్టుచున్నవి; నీ విశ్వాస్యత గొప్పది.',
      moodTags: ['morning', 'grateful'],
      keywords: ['కృప', 'ఉదయం', 'విశ్వాస్యత', 'mercy', 'morning']
    },
    {
      id: 'seed_v_te_02',
      lang: 'te',
      reference: 'కీర్తనలు 118:24',
      text: 'యెహోవా ఏర్పాటు చేసిన దినము ఇదే; దీనియందు మనము ఉత్సహించి సంతోషించెదము.',
      moodTags: ['morning', 'grateful'],
      keywords: ['సంతోషం', 'రోజు', 'joy', 'morning']
    },
    {
      id: 'seed_v_te_03',
      lang: 'te',
      reference: 'కీర్తనలు 143:8',
      text: 'ఉదయమున నీ కృపను నాకు వినిపించుము; నీయందు నేను నమ్మికయుంచియున్నాను. నేను నడువవలసిన మార్గమును నాకు తెలియజేయుము.',
      moodTags: ['morning', 'guidance'],
      keywords: ['మార్గం', 'నమ్మిక', 'ఉదయం', 'guidance']
    },
    {
      id: 'seed_v_te_04',
      lang: 'te',
      reference: 'ఫిలిప్పీయులకు 4:6-7',
      text: 'దేనిని గూర్చియు చింతపడకుడి గాని, ప్రతి విషయములోను ప్రార్థన విజ్ఞాపనములచేత కృతజ్ఞతాపూర్వకముగా మీ విన్నపములు దేవునికి తెలియజేయుడి. అప్పుడు సమస్త జ్ఞానమునకు మించిన దేవుని సమాధానము మీ హృదయములను, తలంపులను కాపాడును.',
      moodTags: ['anxious', 'grateful'],
      keywords: ['చింత', 'సమాధానం', 'ప్రార్థన', 'peace', 'anxious']
    },
    {
      id: 'seed_v_te_05',
      lang: 'te',
      reference: '1 పేతురు 5:7',
      text: 'ఆయన మిమ్మును గూర్చి చింతించుచున్నాడు గనుక మీ చింత యావత్తు ఆయనమీద వేయుడి.',
      moodTags: ['anxious', 'tired', 'lonely'],
      keywords: ['చింత', 'భారం', 'care', 'worry']
    },
    {
      id: 'seed_v_te_06',
      lang: 'te',
      reference: 'యోహాను 14:27',
      text: 'శాంతిని మీకనుగ్రహించి వెళ్లుచున్నాను; నా శాంతినే మీకిచ్చుచున్నాను. మీ హృదయమును కలవరపడనీయకుడి, వెరవనీయకుడి.',
      moodTags: ['anxious'],
      keywords: ['శాంతి', 'కలవరం', 'భయం', 'peace']
    },
    {
      id: 'seed_v_te_07',
      lang: 'te',
      reference: 'యెషయా 26:3',
      text: 'ఎవని మనస్సు నీమీద ఆనుకొనునో వానిని నీవు పూర్ణశాంతిగలవానిగా కాపాడుదువు; ఏలయనగా వాడు నీయందు విశ్వాసముంచియున్నాడు.',
      moodTags: ['anxious', 'guidance'],
      keywords: ['పూర్ణశాంతి', 'మనస్సు', 'విశ్వాసం', 'peace']
    },
    {
      id: 'seed_v_te_08',
      lang: 'te',
      reference: 'కీర్తనలు 56:3',
      text: 'నాకు భయము సంభవించు దినమున నేను నిన్ను నమ్ముకొందును.',
      moodTags: ['anxious', 'strength'],
      keywords: ['భయం', 'నమ్మకం', 'fear', 'trust']
    },
    {
      id: 'seed_v_te_09',
      lang: 'te',
      reference: 'యెషయా 41:10',
      text: 'నీకు తోడైయున్నాను భయపడకుము; నేను నీ దేవుడనైయున్నాను దిగులుపడకుము. నేను నిన్ను బలపరతును, నీకు సహాయము చేయుదును; నా నీతియను దక్షిణహస్తముతో నిన్ను ఆదుకొందును.',
      moodTags: ['anxious', 'lonely', 'strength', 'discouraged'],
      keywords: ['భయపడకుము', 'బలం', 'సహాయం', 'strength']
    },
    {
      id: 'seed_v_te_10',
      lang: 'te',
      reference: 'ద్వితీయోపదేశకాండము 31:8',
      text: 'నీకు ముందుగా నడుచువాడు యెహోవాయే; ఆయన నీకు తోడైయుండును. ఆయన నిన్ను విడువడు, నిన్ను ఎడబాయడు; భయపడకుము, జడియకుము.',
      moodTags: ['lonely', 'discouraged', 'guidance'],
      keywords: ['ఒంటరి', 'తోడు', 'ధైర్యం', 'lonely']
    },
    {
      id: 'seed_v_te_11',
      lang: 'te',
      reference: 'కీర్తనలు 34:18',
      text: 'విరిగిన హృదయము గలవారికి యెహోవా ఆసన్నుడు; నలిగిన మనస్సు గలవారిని ఆయన రక్షించును.',
      moodTags: ['lonely', 'discouraged'],
      keywords: ['హృదయం', 'ఆదరణ', 'దగ్గర', 'comfort']
    },
    {
      id: 'seed_v_te_12',
      lang: 'te',
      reference: 'కీర్తనలు 23:4',
      text: 'గాఢాంధకారపు లోయలో నేను సంచరించినను ఏ అపాయమునకు భయపడను; నీవు నాకు తోడైయుందువు, నీ దుడ్డుకఱ్ఱయు నీ దండమును నన్ను ఆదరించును.',
      moodTags: ['lonely', 'anxious'],
      keywords: ['కాపరి', 'లోయ', 'ఆదరణ', 'shepherd']
    },
    {
      id: 'seed_v_te_13',
      lang: 'te',
      reference: 'మత్తయి 28:20',
      text: 'ఇదిగో నేను యుగసమాప్తి వరకు సదాకాలము మీతో కూడ ఉన్నాను.',
      moodTags: ['lonely', 'morning'],
      keywords: ['సదాకాలము', 'తోడు', 'presence']
    },
    {
      id: 'seed_v_te_14',
      lang: 'te',
      reference: 'మత్తయి 11:28',
      text: 'ప్రయాసపడి భారము మోసికొనుచున్న సమస్త జనులారా, నా యొద్దకు రండి; నేను మీకు విశ్రాంతి కలుగజేతును.',
      moodTags: ['tired', 'anxious'],
      keywords: ['విశ్రాంతి', 'అలసట', 'భారం', 'rest']
    },
    {
      id: 'seed_v_te_15',
      lang: 'te',
      reference: 'యెషయా 40:31',
      text: 'యెహోవా కొరకు ఎదురు చూచువారు నూతన బలము పొందుదురు; వారు పక్షిరాజులవలె రెక్కలు చాపి పైకి ఎగురుదురు; అలయక పరుగెత్తుదురు, సొమ్మసిల్లక నడిచిపోవుదురు.',
      moodTags: ['tired', 'strength', 'discouraged'],
      keywords: ['నూతన బలం', 'అలసట', 'పక్షిరాజు', 'strength']
    },
    {
      id: 'seed_v_te_16',
      lang: 'te',
      reference: 'గలతీయులకు 6:9',
      text: 'మనము మేలు చేయుటయందు విసుకక యుందము; మనము అలయక యుండినయెడల తగిన కాలమందు పంట కోయుదుము.',
      moodTags: ['tired', 'discouraged', 'strength'],
      keywords: ['విసుకక', 'ప్రయత్నం', 'పంట', 'study', 'perseverance']
    },
    {
      id: 'seed_v_te_17',
      lang: 'te',
      reference: '1 థెస్సలొనీకయులకు 5:18',
      text: 'ప్రతి విషయమునందును కృతజ్ఞతాస్తుతులు చెల్లించుడి; ఈలాగు చేయుట క్రీస్తుయేసునందు మీ విషయములో దేవుని చిత్తము.',
      moodTags: ['grateful'],
      keywords: ['కృతజ్ఞత', 'స్తుతి', 'thanks']
    },
    {
      id: 'seed_v_te_18',
      lang: 'te',
      reference: 'కీర్తనలు 107:1',
      text: 'యెహోవా దయాళుడు, ఆయన కృప నిరంతరము ఉండును; ఆయనకు కృతజ్ఞతాస్తుతులు చెల్లించుడి.',
      moodTags: ['grateful', 'morning'],
      keywords: ['దయాళుడు', 'కృప', 'కృతజ్ఞత']
    },
    {
      id: 'seed_v_te_19',
      lang: 'te',
      reference: 'యెహోషువ 1:9',
      text: 'నేను నీకు ఆజ్ఞాపించియున్నాను గదా? నిబ్బరము కలిగి ధైర్యముగా నుండుము; దిగులుపడకుము, జడియకుము; నీవు నడుచు మార్గమంతటిలో నీ దేవుడైన యెహోవా నీకు తోడైయుండును.',
      moodTags: ['discouraged', 'strength', 'morning'],
      keywords: ['ధైర్యం', 'నిబ్బరం', 'courage']
    },
    {
      id: 'seed_v_te_20',
      lang: 'te',
      reference: 'రోమీయులకు 8:28',
      text: 'దేవుని ప్రేమించువారికి, అనగా ఆయన సంకల్పము చొప్పున పిలువబడినవారికి, మేలు కలుగుటకై సమస్తమును సమకూడి జరుగుచున్నవని మనమెరుగుదుము.',
      moodTags: ['discouraged', 'anxious'],
      keywords: ['మేలు', 'సంకల్పం', 'నమ్మకం', 'hope']
    },
    {
      id: 'seed_v_te_21',
      lang: 'te',
      reference: 'ఫిలిప్పీయులకు 4:13',
      text: 'నన్ను బలపరచువానియందే నేను సమస్తమును చేయగలను.',
      moodTags: ['strength', 'morning'],
      keywords: ['బలం', 'విజయం', 'strength']
    },
    {
      id: 'seed_v_te_22',
      lang: 'te',
      reference: 'సామెతలు 3:5-6',
      text: 'నీ స్వబుద్ధిని ఆధారము చేసికొనక నీ పూర్ణహృదయముతో యెహోవాయందు నమ్మకముంచుము. నీ ప్రవర్తన అంతటియందు ఆయన అధికారమునకు ఒప్పుకొనుము; అప్పుడు ఆయన నీ త్రోవలను సరాళము చేయును.',
      moodTags: ['guidance', 'morning', 'anxious'],
      keywords: ['నమ్మకం', 'త్రోవ', 'జ్ఞానం', 'guidance']
    },
    {
      id: 'seed_v_te_23',
      lang: 'te',
      reference: 'యాకోబు 1:5',
      text: 'మీలో ఎవనికైనను జ్ఞానము కొదువగా ఉన్నయెడల అతడు దేవుని అడుగవలెను; అప్పుడది అతనికి అనుగ్రహింపబడును.',
      moodTags: ['guidance', 'strength'],
      keywords: ['జ్ఞానం', 'చదువు', 'wisdom']
    },
    {
      id: 'seed_v_te_24',
      lang: 'te',
      reference: 'కొలొస్సయులకు 3:23',
      text: 'మీరేమి చేసినను అది మనుష్యుల నిమిత్తము కాక ప్రభువు నిమిత్తమని మనస్ఫూర్తిగా చేయుడి.',
      moodTags: ['strength', 'morning', 'tired'],
      keywords: ['పని', 'చదువు', 'క్రమశిక్షణ', 'discipline']
    }
  ];

  const SEED_STORIES = [
    {
      id: 'seed_s_01',
      title: 'Jonathan and His Armor-Bearer on the Cliff',
      reference: '1 Samuel 14:1-15',
      moodTags: ['bored', 'courage', 'faith'],
      keywords: ['jonathan', 'courage', 'climb', 'faith', 'friendship'],
      text: 'Israel\'s army was stuck in fear, watching a massive Philistine garrison perched high on a rocky cliff. Nobody wanted to move. Then Prince Jonathan turned to his young armor-bearer and shared a quiet, bold idea: "Come, let us cross over. Nothing can hinder the Lord from saving, whether by many or by few."\n\nHis friend didn\'t hesitate for a second: "Do all that is in your heart. I am with you heart and soul." Together, just the two of them crawled up the steep rock pass on hands and knees.\n\nBecause they stepped forward in faith instead of waiting around in fear, God shook the enemy camp into confusion and turned a hopeless standoff into a sweeping victory for the whole nation.',
      takeaway: 'Big breakthroughs often start with one faithful step—even when you feel outnumbered. God is never limited by small numbers.'
    },
    {
      id: 'seed_s_02',
      title: 'Five Smooth Stones in the Valley',
      reference: '1 Samuel 17:32-50',
      moodTags: ['bored', 'courage', 'discouraged'],
      keywords: ['david', 'goliath', 'giant', 'preparation', 'courage'],
      text: 'For forty days, Goliath shouted across the valley and froze an entire trained army in place. When young David arrived with bread and cheese for his brothers, everyone saw an unstoppable giant—except David. He saw someone mocking the living God.\n\nKing Saul tried to dress David in heavy bronze armor, but David could barely walk in it. Instead, he stepped into the stream, picked up five smooth stones, and trusted the simple sling he had practiced with during long, quiet days watching sheep.\n\nOne steady throw brought the giant down. David didn\'t win because he suddenly became huge overnight—he won because he trusted God and used the skill he had faithfully practiced in private.',
      takeaway: 'Never underestimate quiet daily discipline. The small habits you build when nobody is watching are the exact tools God uses for your biggest moments.'
    },
    {
      id: 'seed_s_03',
      title: 'Singing at Midnight in Philippi',
      reference: 'Acts 16:22-34',
      moodTags: ['bored', 'discouraged', 'lonely', 'faith'],
      keywords: ['paul', 'silas', 'prison', 'songs', 'midnight', 'joy'],
      text: 'Paul and Silas were having the worst night imaginable. After helping someone in Philippi, they were beaten, thrown into the darkest inner cell, and locked in wooden stocks.\n\nMost people would have spent that midnight groaning or complaining. Instead, around midnight, the other prisoners heard something strange echoing through the stone walls: Paul and Silas were praying and singing hymns to God.\n\nSuddenly, a violent earthquake shook the prison foundations. Every door swung open and every chain came loose. Yet nobody ran away—and the terrified jailer, amazed by their peace and kindness, ended up welcoming them into his home and believing in Jesus with his whole family.',
      takeaway: 'Worshiping when things are dark changes the atmosphere inside you before your circumstances even move.'
    },
    {
      id: 'seed_s_04',
      title: 'Elijah, a Nap, and the Gentle Whisper',
      reference: '1 Kings 19:1-13',
      moodTags: ['tired', 'discouraged', 'lonely'],
      keywords: ['elijah', 'burnout', 'rest', 'whisper', 'tired'],
      text: 'Right after one of the greatest victories of his life on Mount Carmel, the prophet Elijah ran into the wilderness completely exhausted and overwhelmed. He sat down under a broom tree and told God he had simply had enough.\n\nNotice what God did first. He didn\'t lecture Elijah or hand him a bigger to-do list. God sent an angel with warm bread and a jar of water, and let Elijah sleep. Twice!\n\nAfter Elijah regained his strength and walked to Mount Horeb, a mighty wind tore the rocks, an earthquake shook the mountain, and fire blazed—but God wasn\'t in any of the noise. Then came a gentle, quiet whisper, reminding Elijah he was not alone and his work wasn\'t finished.',
      takeaway: 'Sometimes the most spiritual thing you can do when you feel drained is drink water, eat well, rest, and listen for God in the quiet.'
    },
    {
      id: 'seed_s_05',
      title: 'Joseph: From the Pit to the Palace',
      reference: 'Genesis 37–41; 50:20',
      moodTags: ['bored', 'discouraged', 'lonely', 'faith'],
      keywords: ['joseph', 'patience', 'waiting', 'dream', 'purpose'],
      text: 'Joseph had a God-given dream as a teenager, yet for thirteen long years his life seemed to move in the exact opposite direction. His own brothers sold him, he was falsely accused in Egypt, and he spent years forgotten in a dungeon.\n\nEven there, Joseph refused to grow bitter. Wherever he was placed—as a servant or as a prisoner—he worked with integrity and cared for the people around him.\n\nThen, in a single morning, Pharaoh summoned him from the prison to interpret a dream, and Joseph became second-in-command over all Egypt, saving countless lives from famine. Years later, he looked back and told his brothers: "What you meant for harm, God meant for good."',
      takeaway: 'A delay is not a denial. Stay faithful in the waiting room—God is weaving every detour into your preparation.'
    },
    {
      id: 'seed_s_06',
      title: 'The Boy with Five Loaves and Two Fish',
      reference: 'John 6:1-14',
      moodTags: ['bored', 'discouraged', 'faith'],
      keywords: ['loaves', 'fish', 'miracle', 'generosity', 'small'],
      text: 'Over five thousand hungry people had followed Jesus out to a hillside, and evening was closing in. The disciples looked at their empty pockets and saw an impossible math problem.\n\nThen Andrew brought forward a young boy who offered his simple lunch: five small barley loaves and two fish. "What are these among so many?" Andrew wondered.\n\nJesus didn\'t laugh at how small the lunch was. He smiled, gave thanks to God, and began breaking and sharing it. Everyone ate until they were completely full, and the disciples picked up twelve baskets of leftovers.',
      takeaway: 'You don\'t need to have everything figured out—just place what you have today into God\'s hands and watch Him multiply it.'
    },
    {
      id: 'seed_s_07',
      title: 'Daniel\'s Calm Night in the Lions\' Den',
      reference: 'Daniel 6:10-23',
      moodTags: ['bored', 'courage', 'anxious', 'faith'],
      keywords: ['daniel', 'lions', 'prayer', 'habit', 'peace'],
      text: 'Jealous officials in Babylon couldn\'t find a single flaw in Daniel\'s work, so they tricked the king into passing a law banning prayer to anyone except the king for thirty days.\n\nWhen Daniel heard the decree was signed, he went straight home, opened his upstairs windows toward Jerusalem, and knelt to pray three times a day—just as he had always done. He didn\'t panic, and he didn\'t abandon his daily habit.\n\nThat evening he was lowered into a den of hungry lions. The king stayed awake worrying all night, while God sent an angel to shut the lions\' mouths. At dawn, Daniel was lifted out without a single scratch.',
      takeaway: 'Daily faithfulness in prayer builds an unshakable calm long before any crisis arrives.'
    },
    {
      id: 'seed_s_08',
      title: 'Peter Steps Out Onto the Waves',
      reference: 'Matthew 14:22-33',
      moodTags: ['anxious', 'courage', 'faith'],
      keywords: ['peter', 'water', 'storm', 'focus', 'rescue'],
      text: 'Late at night, the disciples were rowing hard against a fierce wind in the middle of the lake when they saw Jesus walking calmly across the waves toward them. "Take courage! It is I. Do not be afraid," Jesus called out.\n\nPeter shouted back, "Lord, if it is you, tell me to come to you on the water." Jesus said one word: "Come." Peter climbed over the edge of the boat and actually walked on the stormy sea!\n\nOnly when he shifted his eyes away from Jesus to measure the crashing waves did he begin to sink. Even then, the moment he cried out "Lord, save me!", Jesus immediately reached out His hand and caught him.',
      takeaway: 'Focus determines peace. Look at Jesus rather than the size of the storm—and even if you wobble, His hand is already within reach.'
    },
    {
      id: 'seed_s_09',
      title: 'Gideon\'s 300 Torches in the Night',
      reference: 'Judges 7:1-22',
      moodTags: ['bored', 'courage', 'discouraged'],
      keywords: ['gideon', 'torches', 'jars', 'strategy', 'victory'],
      text: 'Gideon started with 32,000 soldiers to face an army that covered the valley like locusts. Yet God told him, "You have too many men—you\'ll think you saved yourselves." God trimmed the force down to 10,000, and then all the way down to just 300!\n\nEven stranger were their weapons: no heavy siege engines, just trumpets, empty clay jars, and burning torches hidden inside. Under cover of night, the 300 surrounded the camp.\n\nAt Gideon\'s signal, they smashed the jars, held up 300 blazing torches, and blew their trumpets together. Startled awake in the dark, the massive enemy army panicked and fled before a single sword was swung.',
      takeaway: 'When you feel under-equipped, remember that God loves working through ordinary people so His light shines unmistakably.'
    },
    {
      id: 'seed_s_10',
      title: 'Esther\'s Courage "For Such a Time as This"',
      reference: 'Esther 4:10-17; 5:1-3',
      moodTags: ['bored', 'courage', 'anxious', 'faith'],
      keywords: ['esther', 'purpose', 'courage', 'fasting', 'timing'],
      text: 'When a cruel plot threatened the entire Jewish people across the Persian Empire, Queen Esther faced an agonizing choice. Walking into the king\'s inner court uninvited could cost her her life.\n\nHer cousin Mordecai sent her a message that still echoes today: "Who knows whether you have come to the kingdom for such a time as this?"\n\nEsther didn\'t rush in recklessly—she asked her people to fast and pray with her for three days. Then, dressed in royal robes and steady courage, she stepped into the throne room. The king held out his golden scepter, listened to her plea, and her people were saved.',
      takeaway: 'You are not placed where you are by accident. Pray first, gather your courage, and take the right step at the right time.'
    }
  ];

  const SEED_STORIES_TE = [
    {
      id: 'seed_s_te_01',
      lang: 'te',
      title: 'కొండ అంచున జోనాథన్ ధైర్యం',
      reference: '1 సమూయేలు 14:1-15',
      moodTags: ['bored', 'courage', 'faith'],
      keywords: ['జోనాథన్', 'ధైర్యం', 'విశ్వాసం', 'jonathan'],
      text: 'ఇశ్రాయేలు సైన్యమంతా భయంతో కొండ కింద ఆగిపోయింది. ఎత్తైన రాతి కొండపైన శత్రువుల పెద్ద దండు ఉంది. ఎవ్వరూ ముందుకు వెళ్లడానికి సాహసించలేదు. అప్పుడు యువరాజు జోనాథన్ తన ఆయుధములు మోయువానితో అన్నాడు: "రా, మనము అటు వెళ్లుదము. అనేకుల ద్వారానైనను కొద్దిమంది ద్వారానైనను రక్షించుటకు యెహోవాకు ఏ అడ్డమూ లేదు."\n\nఆయన స్నేహితుడు ఒక్క క్షణం కూడా ఆలోచించకుండా, "నీ మనసులో ఉన్నదంతా చేయి, నేను నీతోనే ఉన్నాను" అన్నాడు. ఇద్దరూ కలిసి నిటారైన కొండను చేతులతోను కాళ్లతోను ఎక్కి ముందుకు వెళ్లారు.\n\nభయంతో కూర్చోకుండా విశ్వాసంతో ఒక్క అడుగు ముందుకు వేసినందున, దేవుడు శత్రువుల శిబిరంలో కలవరం కలిగించి, మొత్తం దేశానికి గొప్ప విజయాన్ని ఇచ్చాడు.',
      takeaway: 'పెద్ద విజయాలు ఎప్పుడూ విశ్వాసంతో వేసే ఒక్క చిన్న అడుగుతోనే మొదలవుతాయి. దేవుని సహాయం ఉంటే కొద్దిమంది అయినా చాలు!'
    },
    {
      id: 'seed_s_te_02',
      lang: 'te',
      title: 'లోయలో ఐదు నునుపైన రాళ్లు',
      reference: '1 సమూయేలు 17:32-50',
      moodTags: ['bored', 'courage', 'discouraged'],
      keywords: ['దావీదు', 'గొల్యాతు', 'ధైర్యం', 'david'],
      text: 'నలభై రోజులుగా గొల్యాతు అనే భారీ వీరుడు లోయలో నిలబడి ఇశ్రాయేలు సైన్యాన్నంతా భయపెడుతున్నాడు. తన అన్నలకు భోజనం తీసుకొచ్చిన చిన్న గొర్రెల కాపరి దావీదు అది చూశాడు. అందరికీ అక్కడ అజేయమైన రాక్షసుడు కనిపించాడు; దావీదుకు మాత్రం జీవముగల దేవుని అవమానిస్తున్న వ్యక్తి మాత్రమే కనిపించాడు.\n\nరాజు సౌలు తన బరువైన కంచు కవచాన్ని దావీదుకు తొడిగాడు, కానీ దావీదు అందులో నడవలేకపోయాడు. దానిని పక్కన పెట్టి, వాగులో నుండి ఐదు నునుపైన రాళ్లు ఏరుకొని, ఒంటరిగా గొర్రెలను కాస్తున్న రోజుల్లో రోజూ సాధన చేసిన తన వడిసెలను తీసుకున్నాడు.\n\nఒక్క గురితప్పని రాయితో గొల్యాతు నేలకూలాడు. దావీదు ఒక్క రాత్రిలో పెద్దవాడై గెలవలేదు—ఎవరూ చూడని సమయంలో చేసిన చిన్న సాధన, దేవునిపై ఉన్న విశ్వాసమే ఆయనకు విజయాన్ని ఇచ్చాయి.',
      takeaway: 'రోజూ మీరు చేసే చిన్న కృషిని ఎప్పుడూ తక్కువ అంచనా వేయకండి. మీ రోజువారీ క్రమశిక్షణే పెద్ద లక్ష్యాలను గెలిపిస్తుంది.'
    },
    {
      id: 'seed_s_te_03',
      lang: 'te',
      title: 'అర్ధరాత్రి చెరసాలలో స్తుతి పాటలు',
      reference: 'అపొస్తలుల కార్యములు 16:22-34',
      moodTags: ['bored', 'discouraged', 'lonely', 'faith'],
      keywords: ['పౌలు', 'సీల', 'పాటలు', 'చెరసాల', 'paul'],
      text: 'ఫిలిప్పీ నగరంలో పౌలు, సీలకు అత్యంత కష్టమైన రాత్రి అది. ఏ తప్పూ చేయకపోయినా వారిని కొట్టి, చీకటి లోపలి చెరసాలలో వేసి, కాళ్లకు బొండలు బిగించారు.\n\nసాధారణంగా ఎవరైనా అలాంటి సమయంలో బాధపడుతూ నిరాశలో కూరుకుపోతారు. కానీ అర్ధరాత్రి వేళ ఇతర ఖైదీలకు ఒక అద్భుతమైన శబ్దం వినిపించింది—పౌలు, సీల ప్రార్థిస్తూ దేవుని స్తుతిస్తూ పాటలు పాడుతున్నారు!\n\nఅకస్మాత్తుగా గొప్ప భూకంపం వచ్చి చెరసాల పునాదులు కదిలిపోయాయి. తలుపులన్నీ తెరుచుకున్నాయి, సంకెళ్లన్నీ ఊడిపోయాయి. అయినా వారు పారిపోకుండా భయపడిన చెరసాల అధికారిని ఆదరించారు; ఆ రాత్రే ఆ అధికారి కుటుంబమంతా యేసును విశ్వసించి సంతోషించింది.',
      takeaway: 'కష్టమైన పరిస్థితుల్లో కూడా దేవుని స్తుతించడం మన పరిస్థితులు మారకముందే మన మనసును శాంతితో నింపుతుంది.'
    },
    {
      id: 'seed_s_te_04',
      lang: 'te',
      title: 'ఏలీయాకు విశ్రాంతి, వేడి రొట్టె & మెల్లని స్వరం',
      reference: '1 రాజులు 19:1-13',
      moodTags: ['tired', 'discouraged', 'lonely'],
      keywords: ['ఏలీయా', 'అలసట', 'విశ్రాంతి', 'elijah'],
      text: 'కర్మెలు పర్వతంపై గొప్ప విజయం సాధించిన కొద్ది రోజులకే ప్రవక్త ఏలీయా పూర్తిగా అలసిపోయి, భయంతో అరణ్యంలోకి వెళ్లిపోయాడు. ఒక బదరీ చెట్టు కింద కూర్చుని, "ప్రభూ, ఇక చాలు" అని నిరాశతో అన్నాడు.\n\nఆ సమయంలో దేవుడు ఏం చేశాడో చూడండి! ఆయన ఏలీయాను మందలించలేదు, కొత్త పనులు చెప్పలేదు. ముందుగా ఒక దేవదూతను పంపి వేడి రొట్టె, నీళ్ల కూజా ఇచ్చి బాగా నిద్రపోనిచ్చాడు—ఒక్కసారి కాదు, రెండుసార్లు!\n\nఆ తర్వాత ఏలీయా బలం పుంజుకుని కొండపైకి వెళ్లినప్పుడు, బలమైన గాలి, భూకంపం, అగ్ని వచ్చాయి—కానీ దేవుడు ఆ శబ్దాల్లో లేడు. తర్వాత వచ్చిన మిక్కిలి మెల్లని స్వరంలో దేవుడు మాట్లాడి, "నువ్వు ఒంటరివి కావు" అని ధైర్యం ఇచ్చాడు.',
      takeaway: 'మీరు బాగా అలసిపోయినప్పుడు నీళ్లు తాగి, మంచి భోజనం చేసి, కాసేపు ప్రశాంతంగా విశ్రాంతి తీసుకోవడం కూడా దేవుడు మెచ్చే మంచి పనే.'
    },
    {
      id: 'seed_s_te_05',
      lang: 'te',
      title: 'యోసేపు: గుంట నుండి రాజమందిరం వరకు',
      reference: 'ఆదికాండము 37–41; 50:20',
      moodTags: ['bored', 'discouraged', 'lonely', 'faith'],
      keywords: ['యోసేపు', 'ఓర్పు', 'కల', 'joseph'],
      text: 'చిన్న వయసులోనే దేవుడు యోసేపుకు గొప్ప కల ఇచ్చాడు. కానీ పదమూడు సంవత్సరాల పాటు ఆయన జీవితం ఆ కలకు పూర్తిగా వ్యతిరేకంగా వెళ్లింది. సొంత అన్నలే ఆయనను అమ్మేశారు, అబద్ధపు నిందతో చెరసాలలో పడ్డాడు, ఎన్నో ఏళ్లు మరచిపోబడ్డాడు.\n\nఅయినా యోసేపు ఎప్పుడూ చేదు మనసు పెట్టుకోలేదు. దాసుడిగా ఉన్నా, ఖైదీగా ఉన్నా, ఉన్న చోటే నిజాయితీగా పనిచేశాడు, ఇతరులకు సహాయం చేశాడు.\n\nచివరికి ఒకే ఒక్క ఉదయాన ఫరో ఆయనను చెరసాల నుండి పిలిపించాడు—ఆయన ఐగుప్తు దేశానికంతటికీ ప్రధానమంత్రి అయ్యాడు! తర్వాత తన అన్నలతో ఆయన అన్నాడు: "మీరు నాకు కీడు చేయనుద్దేశించితిరి గాని, దేవుడు దానిని మేలుకే ఉద్దేశించెను."',
      takeaway: 'ఆలస్యం అంటే తిరస్కరణ కాదు. వేచి ఉన్న సమయంలో నమ్మకంగా ఉండండి—దేవుడు మీ ప్రతి కష్టాన్ని మీ భవిష్యత్తు కోసం సిద్ధం చేస్తున్నాడు.'
    },
    {
      id: 'seed_s_te_06',
      lang: 'te',
      title: 'ఐదు రొట్టెలు, రెండు చేపలు తెచ్చిన చిన్న పిల్లవాడు',
      reference: 'యోహాను 6:1-14',
      moodTags: ['bored', 'discouraged', 'faith'],
      keywords: ['రొట్టెలు', 'చేపలు', 'అద్భుతం', 'loaves'],
      text: 'ఐదువేల మందికి పైగా ప్రజలు యేసును వెంబడిస్తూ కొండ ప్రాంతానికి వచ్చారు, సాయంత్రమైపోయింది. అందరికీ భోజనం ఎలా పెట్టాలని శిష్యులు లెక్కలు వేసి చేతులెత్తేశారు.\n\nఅప్పుడు ఒక చిన్న పిల్లవాడు తన దగ్గర ఉన్న చిన్న భోజనాన్ని—ఐదు యవల రొట్టెలు, రెండు చిన్న చేపలను—యేసు చేతికి ఇచ్చాడు. ఇంతమందికి ఇవి ఏం సరిపోతాయని అందరూ అనుకున్నారు.\n\nయేసు దానిని చూసి నవ్వి, దేవునికి కృతజ్ఞతాస్తుతులు చెల్లించి పంచిపెట్టాడు. అందరూ తృప్తిగా తిన్నారు, ఇంకా పన్నెండు గంపల ముక్కలు మిగిలాయి!',
      takeaway: 'మీ దగ్గర ఉన్న సమయం, శక్తి చిన్నవిగా అనిపించినా వాటిని దేవుని చేతికి ఇవ్వండి—ఆయన చిన్న ప్రయత్నాన్ని కూడా గొప్పగా ఆశీర్వదిస్తారు.'
    },
    {
      id: 'seed_s_te_07',
      lang: 'te',
      title: 'సింహాల గుహలో దానియేలు ప్రశాంతమైన రాత్రి',
      reference: 'దానియేలు 6:10-23',
      moodTags: ['bored', 'courage', 'anxious', 'faith'],
      keywords: ['దానియేలు', 'సింహాలు', 'ప్రార్థన', 'daniel'],
      text: 'బబులోనులో దానియేలు నిజాయితీని చూసి ఓర్వలేని అధికారులు, ముప్పై రోజులు రాజును తప్ప ఎవరినీ ప్రార్థించకూడదని కొత్త చట్టం చేయించారు.\n\nఆ శాసనం సంతకం అయిందని తెలిసినా దానియేలు కంగారు పడలేదు. తన ఇంటికి వెళ్లి, యెరూషలేము వైపు ఉన్న కిటికీలు తెరిచి, తాను ఎప్పటిలాగే రోజుకు మూడుసార్లు మోకరించి దేవునికి ప్రార్థించాడు.\n\nఆ సాయంత్రం ఆయనను ఆకలిగా ఉన్న సింహాల గుహలో వేశారు. రాజు రాత్రంతా నిద్రపోకుండా చింతించాడు; కానీ దేవుడు తన దూతను పంపి సింహాల నోళ్లు మూయించాడు. ఉదయాన దానియేలు ఒక్క గీత కూడా లేకుండా బయటకు వచ్చాడు!',
      takeaway: 'రోజూ తప్పకుండా చేసే ప్రార్థన, క్రమశిక్షణ ఏ పెద్ద కష్టం వచ్చినా మనల్ని ప్రశాంతంగా నిలబెడతాయి.'
    },
    {
      id: 'seed_s_te_08',
      lang: 'te',
      title: 'అలల మీద అడుగు వేసిన పేతురు',
      reference: 'మత్తయి 14:22-33',
      moodTags: ['anxious', 'courage', 'faith'],
      keywords: ['పేతురు', 'అలలు', 'తుఫాను', 'peter'],
      text: 'అర్ధరాత్రి తుఫాను గాలికి ఎదురుగా శిష్యులు పడవ నడుపుతూ కష్టపడుతుండగా, యేసు సముద్రపు అలల మీద నడుచుకుంటూ వారి దగ్గరకు వచ్చాడు. "ధైర్యముగా నుండుడి, నేనే, భయపడకుడి" అని పిలిచాడు.\n\nపేతురు ధైర్యంగా "ప్రభూ, నీవే అయితే నీళ్లమీద నీ దగ్గరకు రమ్మని ఆజ్ఞాపించు" అన్నాడు. యేసు "రా" అన్నాడు. పేతురు పడవ దిగి నిజంగానే నీళ్ల మీద నడిచాడు!\n\nయేసు వైపు నుండి దృష్టి మళ్లించి బలమైన గాలిని, అలలను చూసినప్పుడే ఆయన మునగడం మొదలుపెట్టాడు. అయినా "ప్రభూ నన్ను రక్షించు" అని కేక వేయగానే, యేసు వెంటనే చెయ్యి చాపి ఆయనను పట్టుకున్నాడు.',
      takeaway: 'సమస్యల వైపు కాకుండా దేవుని వైపు దృష్టి ఉంచితే శాంతి ఉంటుంది. ఒకవేళ అడుగు తడబడినా, ఆయన చెయ్యి ఎప్పుడూ మనకు అందుబాటులోనే ఉంటుంది.'
    }
  ];

  /* ============================================================
     3. STATE & UI PERSISTENCE
     ============================================================ */
  function readSavedWordUI() {
    try {
      const raw = localStorage.getItem(WORD_UI_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function getGlobalContentLang() {
    return window.JonathanLang?.getContentLang ? window.JonathanLang.getContentLang() : 'en';
  }

  function getActiveLang() {
    const globalLang = getGlobalContentLang();
    if (state.lastGlobalLang && state.lastGlobalLang !== globalLang) {
      // System language was explicitly updated by user -> follow it
      state.langOverride = null;
      state.lastGlobalLang = globalLang;
      saveWordUI();
      return globalLang;
    }
    if (state.langOverride === 'en' || state.langOverride === 'te') return state.langOverride;
    return globalLang;
  }

  function saveWordUI() {
    try {
      localStorage.setItem(
        WORD_UI_KEY,
        JSON.stringify({
          subView: state.subView,
          langOverride: state.langOverride,
          lastGlobalLang: state.lastGlobalLang || getGlobalContentLang(),
          verseMood: state.verseMood,
          storyMood: state.storyMood,
          currentVerseId: state.currentVerseId,
          currentStoryId: state.currentStoryId,
          ttsRate: state.ttsRate
        })
      );
    } catch (_) {}
  }

  const savedUi = readSavedWordUI();

  const state = {
    subView: savedUi.subView || 'verses',
    langOverride: savedUi.langOverride === 'en' || savedUi.langOverride === 'te' ? savedUi.langOverride : null,
    lastGlobalLang: savedUi.lastGlobalLang || getGlobalContentLang(),
    verses: [],
    stories: [],
    verseMood: savedUi.verseMood || 'all',
    storyMood: savedUi.storyMood || 'all',
    currentVerseId: savedUi.currentVerseId || null,
    currentStoryId: savedUi.currentStoryId || null,
    verseSearch: '',
    storySearch: '',
    addKind: 'verse',
    ttsSpeakingId: null,
    ttsRate: Number(savedUi.ttsRate) || 0.95,
    confirmDeleteVerseId: null,
    confirmDeleteStoryId: null,
    seededOnce: false
  };

  /* ============================================================
     4. LANGUAGE-FILTERED NON-REPEATING ROTATION ENGINE
     ============================================================ */
  function itemLang(item) {
    return item && item.lang === 'te' ? 'te' : 'en';
  }

  function getVersesForActiveLang() {
    const lang = getActiveLang();
    const list = state.verses.filter((v) => itemLang(v) === lang);
    return list.length ? list : state.verses;
  }

  function getStoriesForActiveLang() {
    const lang = getActiveLang();
    const list = state.stories.filter((s) => itemLang(s) === lang);
    return list.length ? list : state.stories;
  }

  function matchesMood(item, mood) {
    if (!mood || mood === 'all') return true;
    return Array.isArray(item.moodTags) && item.moodTags.includes(mood);
  }

  async function pickNextNonRepeating(storeName, list, mood, excludeId, ctx) {
    const pool = list.filter((item) => matchesMood(item, mood));
    if (pool.length === 0) return null;

    let candidates = pool.filter((item) => item.id !== excludeId);
    if (candidates.length === 0) candidates = pool;

    const sorted = [...candidates].sort((a, b) => {
      const aTime = a.lastShown ? new Date(a.lastShown).getTime() : 0;
      const bTime = b.lastShown ? new Date(b.lastShown).getTime() : 0;
      return aTime - bTime;
    });

    const oldestTime = sorted[0].lastShown ? new Date(sorted[0].lastShown).getTime() : 0;
    const tied = sorted.filter((item) => {
      const t = item.lastShown ? new Date(item.lastShown).getTime() : 0;
      return t === oldestTime;
    });
    const topSlice = tied.length > 1 ? tied : sorted.slice(0, Math.min(3, sorted.length));
    const chosen = topSlice[Math.floor(Math.random() * topSlice.length)];

    chosen.lastShown = new Date().toISOString();
    await ctx.db.put(storeName, chosen);
    return chosen;
  }

  /* ============================================================
     5. BILINGUAL TEXT-TO-SPEECH (ENGLISH & TELUGU te-IN)
     ============================================================ */
  function stopSpeaking(shouldRerender, ctx) {
    state.ttsSpeakingId = null;
    if (window.JonathanModules?.voice?.stopSpeaking) {
      window.JonathanModules.voice.stopSpeaking();
    }
    try {
      if (window.Capacitor?.Plugins?.TextToSpeech?.stop) {
        window.Capacitor.Plugins.TextToSpeech.stop().catch(() => {});
      }
    } catch (_) {}
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch (_) {}
    if (shouldRerender && ctx) ctx.rerender();
  }

  function speakText(itemId, text, langCode, ctx) {
    if (state.ttsSpeakingId === itemId) {
      stopSpeaking(true, ctx);
      return;
    }

    stopSpeaking(false, ctx);
    state.ttsSpeakingId = itemId;
    ctx.rerender();

    if (window.JonathanModules?.voice?.speakWarm) {
      window.JonathanModules.voice.speakWarm(text, {
        lang: langCode === 'te' ? 'te-IN' : 'en-IN',
        rate: state.ttsRate,
        onEnd: () => {
          if (state.ttsSpeakingId === itemId) {
            state.ttsSpeakingId = null;
            ctx.rerender();
          }
        },
        onError: () => {
          if (state.ttsSpeakingId === itemId) {
            state.ttsSpeakingId = null;
            ctx.rerender();
          }
        }
      });
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      state.ttsSpeakingId = null;
      ctx.rerender();
      ctx.showToast('Voice reading is not supported in this browser.');
      return;
    }

    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = langCode === 'te' ? 'te-IN' : 'en-IN';
      utter.rate = state.ttsRate;
      utter.onend = () => {
        if (state.ttsSpeakingId === itemId) {
          state.ttsSpeakingId = null;
          ctx.rerender();
        }
      };
      utter.onerror = () => {
        if (state.ttsSpeakingId === itemId) {
          state.ttsSpeakingId = null;
          ctx.rerender();
        }
      };
      window.speechSynthesis.speak(utter);
    } catch (_) {
      state.ttsSpeakingId = null;
      ctx.rerender();
    }
  }

  /* ============================================================
     6. RENDER VIEWS
     ============================================================ */
  function renderVersesView(ctx) {
    const lang = getActiveLang();
    const isTe = lang === 'te';
    const langVerses = getVersesForActiveLang();

    const current =
      langVerses.find((v) => v.id === state.currentVerseId) ||
      langVerses.find((v) => matchesMood(v, state.verseMood)) ||
      langVerses[0] ||
      null;

    if (current && state.currentVerseId !== current.id) {
      state.currentVerseId = current.id;
    }

    const isSpeaking = Boolean(current && state.ttsSpeakingId === current.id);
    const moodMeta = VERSE_MOODS.find((m) => m.id === state.verseMood) || VERSE_MOODS[0];
    const activeMoodLabel = isTe ? moodMeta.te : moodMeta.en;

    const heroHtml = current
      ? `
        <section class="verse-hero">
          <div class="verse-kicker">
            <span>${activeMoodLabel}</span>
            <span>${current.isCustom ? (isTe ? 'మీ వాక్యం' : 'Your Verse') : (isTe ? 'తెలుగు వాక్యం' : 'Public Domain')}</span>
          </div>
          <div class="verse-quote">“${ctx.escapeHtml(current.text)}”</div>
          <div class="verse-ref">— ${ctx.escapeHtml(current.reference)}</div>
          <div class="verse-tags">
            ${(current.moodTags || []).map((t) => `<span class="verse-tag-pill">${ctx.escapeHtml(t)}</span>`).join('')}
          </div>
          <div class="verse-actions">
            <button type="button" class="verse-btn primary" id="btn-next-verse">${isTe ? '🔄 మరో వాక్యం' : '🔄 Another Verse'}</button>
            <button type="button" class="verse-btn ${isSpeaking ? 'speaking' : ''}" id="btn-speak-verse">
              ${isSpeaking ? (isTe ? '⏹ ఆపు' : '⏹ Stop Voice') : (isTe ? '🔊 విను' : '🔊 Read Aloud')}
            </button>
            <button type="button" class="verse-btn" id="btn-copy-verse">${isTe ? '📋 కాపీ' : '📋 Copy'}</button>
            <button type="button" class="verse-btn" id="btn-verse-to-diary">${isTe ? '✍️ డైరీ' : '✍️ Reflect'}</button>
          </div>
        </section>
      `
      : `<section class="card empty-state"><p class="muted">${isTe ? 'ఈ మూడ్‌లో వాక్యాలు లేవు.' : 'No verses found for this mood yet.'}</p></section>`;

    const moodPickerHtml = `
      <section class="card">
        <div class="card-header" style="margin-bottom:4px;">
          <h3 class="card-title">${isTe ? 'మీ మనసు ఇప్పుడు ఎలా ఉంది?' : 'How are you feeling?'}</h3>
          <span class="badge-ok">${langVerses.length} ${isTe ? 'వాక్యాలు' : 'verses'}</span>
        </div>
        <p class="muted" style="font-size:0.82rem;">${isTe ? 'మీ పరిస్థితికి తగిన కొత్త వాక్యం కోసం ఎంచుకోండి.' : 'Tap a mood for a fresh, non-repeating verse.'}</p>
        <div class="mood-grid">
          ${VERSE_MOODS.map(
            (m) => `<button type="button" class="mood-chip ${state.verseMood === m.id ? 'active' : ''}" data-pick-verse-mood="${m.id}">${isTe ? m.te : m.en}</button>`
          ).join('')}
        </div>
        <div class="tts-rate-row">
          <span>🔊 ${isTe ? 'చదివే వేగం' : 'Voice reading speed'}: <strong>${state.ttsRate.toFixed(1)}x</strong></span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="preset-btn" data-set-tts-rate="0.8">${isTe ? 'నెమ్మది' : 'Slow'}</button>
            <button type="button" class="preset-btn" data-set-tts-rate="0.95">${isTe ? 'సాధారణం' : 'Normal'}</button>
            <button type="button" class="preset-btn" data-set-tts-rate="1.15">${isTe ? 'వేగం' : 'Brisk'}</button>
          </div>
        </div>
      </section>
    `;

    const q = state.verseSearch.trim().toLowerCase();
    const filtered = langVerses.filter((v) => {
      if (!matchesMood(v, state.verseMood)) return false;
      if (!q) return true;
      const blob = `${v.reference} ${v.text} ${(v.moodTags || []).join(' ')} ${(v.keywords || []).join(' ')}`.toLowerCase();
      return blob.includes(q);
    });

    const listHtml = filtered.length
      ? filtered
          .map((v) => {
            const isConfirmDel = state.confirmDeleteVerseId === v.id;
            return `
              <div class="word-list-card">
                <div class="word-list-top">
                  <button type="button" class="word-list-title" style="text-align:left;" data-select-verse="${v.id}">
                    ${ctx.escapeHtml(v.reference)}
                  </button>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="preset-btn" data-select-verse="${v.id}">${isTe ? 'తెరువు' : 'Open'}</button>
                    ${
                      v.isCustom
                        ? isConfirmDel
                          ? `<button type="button" class="preset-btn" style="background:var(--danger);color:#ffffff;" data-confirm-delete-verse="${v.id}">${isTe ? 'తొలగించు?' : 'Tap to Delete'}</button>`
                          : `<button type="button" class="preset-btn" style="background:var(--danger-bg);color:var(--danger);" data-delete-verse="${v.id}">✕</button>`
                        : ''
                    }
                  </div>
                </div>
                <div class="word-list-preview">${ctx.escapeHtml(v.text)}</div>
                <div class="word-mini-tags">
                  ${(v.moodTags || []).map((t) => `<span class="word-mini-tag">${ctx.escapeHtml(t)}</span>`).join('')}
                </div>
              </div>
            `;
          })
          .join('')
      : `<section class="card empty-state"><p class="muted">${isTe ? 'సరిపోయే వాక్యాలు లేవు.' : 'No matching verses found.'}</p></section>`;

    return `
      ${heroHtml}
      ${moodPickerHtml}
      <section class="card" style="padding:14px;">
        <label class="form-label" for="word-verse-search">${isTe ? 'వాక్యాలను వెతకండి' : 'Browse & Search Verses'}</label>
        <input
          id="word-verse-search"
          class="form-input"
          type="search"
          placeholder='${isTe ? 'ఉదా: "శాంతి", "బలం", "కీర్తనలు"...' : 'Search "peace", "Psalms", "strength"...'}'
          value="${ctx.escapeHtml(state.verseSearch)}"
        />
      </section>
      <div id="word-verse-list">${listHtml}</div>
    `;
  }

  function renderStoriesView(ctx) {
    const lang = getActiveLang();
    const isTe = lang === 'te';
    const langStories = getStoriesForActiveLang();

    const current =
      langStories.find((s) => s.id === state.currentStoryId) ||
      langStories.find((s) => matchesMood(s, state.storyMood)) ||
      langStories[0] ||
      null;

    if (current && state.currentStoryId !== current.id) {
      state.currentStoryId = current.id;
    }

    const isSpeaking = Boolean(current && state.ttsSpeakingId === current.id);
    const isConfirmDelStory = Boolean(current && state.confirmDeleteStoryId === current.id);

    const boredBannerHtml = `
      <section class="bored-banner">
        <div>
          <div class="bored-title">${isTe ? 'బోర్ కొడుతోందా లేదా కొత్త ఉత్సాహం కావాలా?' : 'Feeling bored or need a spark?'}</div>
          <div class="bored-sub">${isTe ? 'జోనాథన్ మీ కోసం స్ఫూర్తిదాయకమైన బైబిల్ కథలను ఆఫ్‌లైన్‌లో సిద్ధంగా ఉంచాడు.' : 'Jonathan keeps your inspiring Bible stories offline and rotates them so they stay fresh.'}</div>
        </div>
        <button type="button" class="bored-cta-btn" id="btn-im-bored">
          ${isTe ? '✨ బోర్ కొడుతోంది — ఒక బైబిల్ కథ చెప్పు!' : "✨ I'm Bored — Tell Me a Bible Story!"}
        </button>
      </section>
    `;

    const readerHtml = current
      ? `
        <article class="story-reader-card">
          <div class="story-title">${ctx.escapeHtml(current.title)}</div>
          <div class="story-ref">📖 ${ctx.escapeHtml(current.reference)}</div>
          <div class="story-body">${ctx.escapeHtml(current.text)}</div>
          ${
            current.takeaway
              ? `<div class="story-takeaway"><strong>${isTe ? 'జోనాథన్ మాట:' : "Jonathan's Note:"}</strong> ${ctx.escapeHtml(current.takeaway)}</div>`
              : ''
          }
          <div class="word-mini-tags" style="margin-bottom:14px;">
            ${(current.moodTags || []).map((t) => `<span class="word-mini-tag">${ctx.escapeHtml(t)}</span>`).join('')}
          </div>
          <div class="btn-row" style="margin-top:0;">
            <button type="button" class="btn btn-primary" id="btn-next-story">${isTe ? '🎲 మరో కథ' : '🎲 Another Story'}</button>
            <button type="button" class="btn ${isSpeaking ? 'btn-danger' : 'btn-soft'}" id="btn-speak-story">
              ${isSpeaking ? (isTe ? '⏹ ఆపు' : '⏹ Stop Reading') : (isTe ? '🔊 కథ విను' : '🔊 Read Aloud')}
            </button>
            ${
              current.isCustom
                ? isConfirmDelStory
                  ? `<button type="button" class="btn btn-danger" data-confirm-delete-story="${current.id}">${isTe ? 'తొలగించడానికి నొక్కండి' : 'Tap to Delete'}</button>`
                  : `<button type="button" class="btn btn-danger" data-delete-story="${current.id}">${isTe ? 'తొలగించు' : 'Delete'}</button>`
                : ''
            }
          </div>
        </article>
      `
      : `<section class="card empty-state"><p class="muted">${isTe ? 'ఈ మూడ్‌లో కథలు లేవు.' : 'No stories match this mood yet.'}</p></section>`;

    const moodHtml = `
      <section class="card">
        <div class="card-header" style="margin-bottom:4px;">
          <h3 class="card-title">${isTe ? 'మూడ్ ప్రకారం కథ ఎంచుకోండి' : 'Pick a Story by Mood'}</h3>
          <span class="badge-ok">${langStories.length} ${isTe ? 'కథలు' : 'stories'}</span>
        </div>
        <div class="mood-grid">
          ${STORY_MOODS.map(
            (m) => `<button type="button" class="mood-chip ${state.storyMood === m.id ? 'active' : ''}" data-pick-story-mood="${m.id}">${isTe ? m.te : m.en}</button>`
          ).join('')}
        </div>
      </section>
    `;

    const q = state.storySearch.trim().toLowerCase();
    const filtered = langStories.filter((s) => {
      if (!matchesMood(s, state.storyMood)) return false;
      if (!q) return true;
      const blob = `${s.title} ${s.reference} ${s.text} ${(s.moodTags || []).join(' ')} ${(s.keywords || []).join(' ')}`.toLowerCase();
      return blob.includes(q);
    });

    const listHtml = filtered.length
      ? filtered
          .map(
            (s) => `
            <button type="button" class="word-list-card" data-select-story="${s.id}">
              <div class="word-list-top">
                <span class="word-list-title">${ctx.escapeHtml(s.title)}</span>
                <span class="muted" style="font-size:0.76rem;">${ctx.escapeHtml(s.reference)}</span>
              </div>
              <div class="word-list-preview">${ctx.escapeHtml(s.text)}</div>
              <div class="word-mini-tags">
                ${(s.moodTags || []).map((t) => `<span class="word-mini-tag">${ctx.escapeHtml(t)}</span>`).join('')}
              </div>
            </button>
          `
          )
          .join('')
      : `<section class="card empty-state"><p class="muted">${isTe ? 'సరిపోయే కథలు లేవు.' : 'No matching stories found.'}</p></section>`;

    return `
      ${boredBannerHtml}
      ${readerHtml}
      ${moodHtml}
      <section class="card" style="padding:14px;">
        <label class="form-label" for="word-story-search">${isTe ? 'కథలను వెతకండి' : 'Browse & Search Stories'}</label>
        <input
          id="word-story-search"
          class="form-input"
          type="search"
          placeholder='${isTe ? 'ఉదా: "దావీదు", "దానియేలు", "ధైర్యం"...' : 'Search "David", "Daniel", "courage"...'}'
          value="${ctx.escapeHtml(state.storySearch)}"
        />
      </section>
      <div id="word-story-list">${listHtml}</div>
    `;
  }

  function renderAddView(ctx) {
    const lang = getActiveLang();
    const isTe = lang === 'te';
    const isVerse = state.addKind === 'verse';

    return `
      <section class="card">
        <div class="card-header">
          <h3 class="card-title">${isTe ? 'మీ సొంత వాక్యం / కథ చేర్చండి' : 'Add to Your Trusted Database'}</h3>
        </div>
        <p class="muted" style="font-size:0.84rem;margin-bottom:12px;">
          ${isTe ? 'మీకు ఇష్టమైన తెలుగు లేదా ఇంగ్లీష్ వాక్యాలు, కథలు చేర్చుకోండి. అన్నీ మీ ఫోన్‌లోనే సురక్షితంగా ఉంటాయి.' : 'Add your own favorite Bible verses or stories in English or Telugu. Everything stays privately on your phone.'}
        </p>

        <div class="segmented" style="margin-bottom:14px;">
          <button type="button" class="segmented-btn ${isVerse ? 'active' : ''}" data-add-kind="verse">${isTe ? '✨ వాక్యం చేర్చు' : '✨ Add Verse'}</button>
          <button type="button" class="segmented-btn ${!isVerse ? 'active' : ''}" data-add-kind="story">${isTe ? '📜 కథ చేర్చు' : '📜 Add Story'}</button>
        </div>

        ${
          isVerse
            ? `
              <form id="word-add-verse-form">
                <div class="form-group">
                  <label class="form-label" for="add-verse-lang">Language / భాష</label>
                  <select id="add-verse-lang" class="form-select">
                    <option value="en" ${!isTe ? 'selected' : ''}>English</option>
                    <option value="te" ${isTe ? 'selected' : ''}>తెలుగు (Telugu)</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="add-verse-ref">Reference *</label>
                  <input id="add-verse-ref" class="form-input" type="text" required placeholder="${isTe ? 'ఉదా: కీర్తనలు 23:1' : 'e.g., Psalm 23:1 (KJV)'}" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="add-verse-text">Verse Text *</label>
                  <textarea id="add-verse-text" class="form-textarea" required placeholder="${isTe ? 'బైబిల్ వాక్యం ఇక్కడ రాయండి...' : 'Type or paste the Bible verse...'}"></textarea>
                </div>
                <div class="form-group">
                  <label class="form-label" for="add-verse-moods">Mood Tags (comma-separated)</label>
                  <input id="add-verse-moods" class="form-input" type="text" placeholder="morning, anxious, grateful, strength" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="add-verse-keywords">Keywords (comma-separated)</label>
                  <input id="add-verse-keywords" class="form-input" type="text" placeholder="peace, shepherd, trust" />
                </div>
                <button type="submit" class="btn btn-primary" style="width:100%;">${isTe ? 'వాక్యం సేవ్ చేయి' : 'Save Verse Locally'}</button>
              </form>
            `
            : `
              <form id="word-add-story-form">
                <div class="form-group">
                  <label class="form-label" for="add-story-lang">Language / భాష</label>
                  <select id="add-story-lang" class="form-select">
                    <option value="en" ${!isTe ? 'selected' : ''}>English</option>
                    <option value="te" ${isTe ? 'selected' : ''}>తెలుగు (Telugu)</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="add-story-title">Story Title *</label>
                  <input id="add-story-title" class="form-input" type="text" required placeholder="${isTe ? 'ఉదా: మంచి సమరయుడు' : 'e.g., The Good Samaritan'}" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="add-story-ref">Bible Reference *</label>
                  <input id="add-story-ref" class="form-input" type="text" required placeholder="${isTe ? 'ఉదా: లూకా 10:25-37' : 'e.g., Luke 10:25-37'}" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="add-story-text">Story *</label>
                  <textarea id="add-story-text" class="form-textarea" style="min-height:140px;" required placeholder="${isTe ? 'కథను మీ సొంత మాటల్లో రాయండి...' : 'Write the inspiring story in Jonathan\'s friendly tone...'}"></textarea>
                </div>
                <div class="form-group">
                  <label class="form-label" for="add-story-takeaway">Short Takeaway (optional)</label>
                  <input id="add-story-takeaway" class="form-input" type="text" placeholder="${isTe ? 'ఈ కథ నుండి నేర్చుకునే మంచి పాఠం...' : 'One encouraging lesson from this story...'}" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="add-story-moods">Mood Tags (comma-separated)</label>
                  <input id="add-story-moods" class="form-input" type="text" placeholder="bored, courage, faith, lonely" />
                </div>
                <button type="submit" class="btn btn-primary" style="width:100%;">${isTe ? 'కథ సేవ్ చేయి' : 'Save Story Locally'}</button>
              </form>
            `
        }
      </section>
    `;
  }

  function parseTagList(str) {
    return String(str || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }

  /* ============================================================
     7. PUBLIC MODULE INTERFACE
     ============================================================ */
  window.JonathanModules.word = {
    async load(ctx) {
      injectStyles();

      let existingVerses = await ctx.db.getAll(ctx.STORES.VERSES);
      let existingStories = await ctx.db.getAll(ctx.STORES.STORIES);

      if (!state.seededOnce) {
        state.seededOnce = true;

        const existingVerseIds = new Set(existingVerses.map((v) => v.id));
        const existingStoryIds = new Set(existingStories.map((s) => s.id));

        if (existingVerses.filter((v) => itemLang(v) === 'en').length === 0) {
          for (const v of SEED_VERSES) {
            if (!existingVerseIds.has(v.id)) {
              await ctx.db.put(ctx.STORES.VERSES, { ...v, lang: 'en', lastShown: null, isCustom: false });
            }
          }
        }
        if (existingVerses.filter((v) => itemLang(v) === 'te').length === 0) {
          for (const v of SEED_VERSES_TE) {
            if (!existingVerseIds.has(v.id)) {
              await ctx.db.put(ctx.STORES.VERSES, { ...v, lang: 'te', lastShown: null, isCustom: false });
            }
          }
        }

        if (existingStories.filter((s) => itemLang(s) === 'en').length === 0) {
          for (const s of SEED_STORIES) {
            if (!existingStoryIds.has(s.id)) {
              await ctx.db.put(ctx.STORES.STORIES, { ...s, lang: 'en', lastShown: null, isCustom: false });
            }
          }
        }
        if (existingStories.filter((s) => itemLang(s) === 'te').length === 0) {
          for (const s of SEED_STORIES_TE) {
            if (!existingStoryIds.has(s.id)) {
              await ctx.db.put(ctx.STORES.STORIES, { ...s, lang: 'te', lastShown: null, isCustom: false });
            }
          }
        }

        existingVerses = await ctx.db.getAll(ctx.STORES.VERSES);
        existingStories = await ctx.db.getAll(ctx.STORES.STORIES);
      }

      state.verses = existingVerses;
      state.stories = existingStories;

      const langVerses = getVersesForActiveLang();
      const langStories = getStoriesForActiveLang();

      if (!state.currentVerseId || !langVerses.some((v) => v.id === state.currentVerseId)) {
        const picked = await pickNextNonRepeating(ctx.STORES.VERSES, langVerses, state.verseMood, null, ctx);
        if (picked) state.currentVerseId = picked.id;
      }
      if (!state.currentStoryId || !langStories.some((s) => s.id === state.currentStoryId)) {
        const picked = await pickNextNonRepeating(ctx.STORES.STORIES, langStories, state.storyMood, null, ctx);
        if (picked) state.currentStoryId = picked.id;
      }
      saveWordUI();
    },

    stopVoice() {
      stopSpeaking(false, null);
    },

    render(ctx) {
      injectStyles();
      const t = (k, fb) => (window.JonathanLang ? window.JonathanLang.t(k, fb) : fb);
      const activeLang = getActiveLang();

      const langSwitch = `
        <div class="word-top-row">
          <span class="muted" style="font-size:0.8rem;font-weight:600;">
            ${activeLang === 'te' ? 'తెలుగు వాక్యాలు & కథలు' : 'English Verses & Stories'}
          </span>
          <div class="word-lang-switch" role="group" aria-label="Word content language">
            <button type="button" class="word-lang-pill ${activeLang === 'en' ? 'active' : ''}" data-word-lang="en">EN</button>
            <button type="button" class="word-lang-pill ${activeLang === 'te' ? 'active' : ''}" data-word-lang="te">తెలుగు</button>
          </div>
        </div>
      `;

      const nav = `
        <div class="word-sub-nav">
          <button type="button" class="word-sub-btn ${state.subView === 'verses' ? 'active' : ''}" data-word-sub="verses">${t('word_sub_verses', '✨ Verses')}</button>
          <button type="button" class="word-sub-btn ${state.subView === 'stories' ? 'active' : ''}" data-word-sub="stories">${t('word_sub_stories', '📜 Stories')}</button>
          <button type="button" class="word-sub-btn ${state.subView === 'add' ? 'active' : ''}" data-word-sub="add">${t('word_sub_add', '➕ Add Own')}</button>
        </div>
      `;

      let body = '';
      if (state.subView === 'stories') body = renderStoriesView(ctx);
      else if (state.subView === 'add') body = renderAddView(ctx);
      else body = renderVersesView(ctx);

      return langSwitch + nav + body;
    },

    bindEvents(container, ctx) {
      container.querySelectorAll('[data-word-lang]').forEach((btn) => {
        btn.addEventListener('click', () => {
          stopSpeaking(false, ctx);
          const pickedLang = btn.dataset.wordLang === 'te' ? 'te' : 'en';
          state.langOverride = pickedLang;
          state.lastGlobalLang = getGlobalContentLang();
          state.confirmDeleteVerseId = null;
          state.confirmDeleteStoryId = null;
          const vPool = getVersesForActiveLang();
          const sPool = getStoriesForActiveLang();
          if (vPool.length && !vPool.some((v) => v.id === state.currentVerseId)) {
            state.currentVerseId = vPool[0].id;
          }
          if (sPool.length && !sPool.some((s) => s.id === state.currentStoryId)) {
            state.currentStoryId = sPool[0].id;
          }
          saveWordUI();
          ctx.rerender();
        });
      });

      container.querySelectorAll('[data-word-sub]').forEach((btn) => {
        btn.addEventListener('click', () => {
          stopSpeaking(false, ctx);
          state.subView = btn.dataset.wordSub;
          state.confirmDeleteVerseId = null;
          state.confirmDeleteStoryId = null;
          saveWordUI();
          ctx.rerender();
        });
      });

      const activeLang = getActiveLang();

      if (state.subView === 'verses') {
        const langVerses = getVersesForActiveLang();
        const current = langVerses.find((v) => v.id === state.currentVerseId);

        const nextBtn = container.querySelector('#btn-next-verse');
        if (nextBtn) {
          nextBtn.addEventListener('click', async () => {
            stopSpeaking(false, ctx);
            const picked = await pickNextNonRepeating(ctx.STORES.VERSES, langVerses, state.verseMood, state.currentVerseId, ctx);
            if (picked) {
              state.currentVerseId = picked.id;
              saveWordUI();
              ctx.rerender();
            }
          });
        }

        const speakBtn = container.querySelector('#btn-speak-verse');
        if (speakBtn && current) {
          speakBtn.addEventListener('click', () => {
            const cleanRef = current.reference.replace(/\s*\(KJV\)/i, '');
            speakText(current.id, `${cleanRef}. ${current.text}`, itemLang(current), ctx);
          });
        }

        const copyBtn = container.querySelector('#btn-copy-verse');
        if (copyBtn && current) {
          copyBtn.addEventListener('click', async () => {
            const full = `"${current.text}" — ${current.reference}`;
            try {
              await navigator.clipboard.writeText(full);
              ctx.showToast(activeLang === 'te' ? 'వాక్యం కాపీ అయింది!' : 'Verse copied!');
            } catch (_) {
              ctx.showToast(current.reference);
            }
          });
        }

        const diaryBtn = container.querySelector('#btn-verse-to-diary');
        if (diaryBtn && current) {
          diaryBtn.addEventListener('click', async () => {
            stopSpeaking(false, ctx);
            try { await navigator.clipboard.writeText(`${current.reference} — ${current.text}`); } catch (_) {}
            if (window.JonathanModules?.diary?.openWriteForm) window.JonathanModules.diary.openWriteForm();
            if (ctx.openDiaryBook) ctx.openDiaryBook();
            else ctx.switchTab('diary');
            ctx.showToast(activeLang === 'te' ? 'వాక్యం కాపీ అయింది — డైరీలో పేస్ట్ చేయండి!' : 'Verse copied — ready to paste in your diary!');
          });
        }

        container.querySelectorAll('[data-pick-verse-mood]').forEach((chip) => {
          chip.addEventListener('click', async () => {
            stopSpeaking(false, ctx);
            state.verseMood = chip.dataset.pickVerseMood;
            const picked = await pickNextNonRepeating(ctx.STORES.VERSES, langVerses, state.verseMood, state.currentVerseId, ctx);
            if (picked) state.currentVerseId = picked.id;
            saveWordUI();
            ctx.rerender();
          });
        });

        container.querySelectorAll('[data-set-tts-rate]').forEach((btn) => {
          btn.addEventListener('click', () => {
            state.ttsRate = Number(btn.dataset.setTtsRate) || 0.95;
            saveWordUI();
            ctx.rerender();
            ctx.showToast(`Voice speed: ${state.ttsRate.toFixed(1)}x`);
          });
        });

        const bindVerseListButtons = (root) => {
          root.querySelectorAll('[data-select-verse]').forEach((btn) => {
            btn.addEventListener('click', async () => {
              stopSpeaking(false, ctx);
              const v = langVerses.find((item) => item.id === btn.dataset.selectVerse);
              if (!v) return;
              v.lastShown = new Date().toISOString();
              await ctx.db.put(ctx.STORES.VERSES, v);
              state.currentVerseId = v.id;
              state.confirmDeleteVerseId = null;
              saveWordUI();
              ctx.rerender();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            });
          });
          root.querySelectorAll('[data-delete-verse]').forEach((btn) => {
            btn.addEventListener('click', () => {
              state.confirmDeleteVerseId = btn.dataset.deleteVerse;
              const temp = document.createElement('div');
              temp.innerHTML = renderVersesView(ctx);
              const fresh = temp.querySelector('#word-verse-list');
              if (fresh) {
                root.innerHTML = fresh.innerHTML;
                bindVerseListButtons(root);
              }
            });
          });
          root.querySelectorAll('[data-confirm-delete-verse]').forEach((btn) => {
            btn.addEventListener('click', async () => {
              const id = btn.dataset.confirmDeleteVerse;
              await ctx.db.delete(ctx.STORES.VERSES, id);
              if (state.currentVerseId === id) state.currentVerseId = null;
              state.confirmDeleteVerseId = null;
              await ctx.refreshData();
              ctx.rerender();
              ctx.showToast('Custom verse deleted.');
            });
          });
        };

        const listEl = container.querySelector('#word-verse-list');
        if (listEl) bindVerseListButtons(listEl);

        const searchEl = container.querySelector('#word-verse-search');
        if (searchEl) {
          searchEl.addEventListener('input', () => {
            state.verseSearch = searchEl.value;
            state.confirmDeleteVerseId = null;
            const temp = document.createElement('div');
            temp.innerHTML = renderVersesView(ctx);
            const fresh = temp.querySelector('#word-verse-list');
            if (fresh && listEl) {
              listEl.innerHTML = fresh.innerHTML;
              bindVerseListButtons(listEl);
            }
          });
        }
        return;
      }

      if (state.subView === 'stories') {
        const langStories = getStoriesForActiveLang();
        const current = langStories.find((s) => s.id === state.currentStoryId);

        const pickFreshStory = async (moodOverride) => {
          stopSpeaking(false, ctx);
          state.confirmDeleteStoryId = null;
          if (moodOverride) state.storyMood = moodOverride;
          const picked = await pickNextNonRepeating(ctx.STORES.STORIES, langStories, state.storyMood, state.currentStoryId, ctx);
          if (picked) {
            state.currentStoryId = picked.id;
            saveWordUI();
            ctx.rerender();
          }
        };

        const boredBtn = container.querySelector('#btn-im-bored');
        if (boredBtn) boredBtn.addEventListener('click', () => pickFreshStory('all'));

        const nextStoryBtn = container.querySelector('#btn-next-story');
        if (nextStoryBtn) nextStoryBtn.addEventListener('click', () => pickFreshStory(null));

        const speakStoryBtn = container.querySelector('#btn-speak-story');
        if (speakStoryBtn && current) {
          speakStoryBtn.addEventListener('click', () => {
            const fullText = `${current.title}. ${current.reference}. ${current.text} ${current.takeaway || ''}`;
            speakText(current.id, fullText, itemLang(current), ctx);
          });
        }

        container.querySelectorAll('[data-pick-story-mood]').forEach((chip) => {
          chip.addEventListener('click', () => pickFreshStory(chip.dataset.pickStoryMood));
        });

        container.querySelectorAll('[data-delete-story]').forEach((btn) => {
          btn.addEventListener('click', () => {
            state.confirmDeleteStoryId = btn.dataset.deleteStory;
            ctx.rerender();
          });
        });

        container.querySelectorAll('[data-confirm-delete-story]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            stopSpeaking(false, ctx);
            const id = btn.dataset.confirmDeleteStory;
            await ctx.db.delete(ctx.STORES.STORIES, id);
            if (state.currentStoryId === id) state.currentStoryId = null;
            state.confirmDeleteStoryId = null;
            await ctx.refreshData();
            ctx.rerender();
            ctx.showToast('Custom story deleted.');
          });
        });

        const bindStoryListButtons = (root) => {
          root.querySelectorAll('[data-select-story]').forEach((card) => {
            card.addEventListener('click', async () => {
              stopSpeaking(false, ctx);
              const s = langStories.find((item) => item.id === card.dataset.selectStory);
              if (!s) return;
              s.lastShown = new Date().toISOString();
              await ctx.db.put(ctx.STORES.STORIES, s);
              state.currentStoryId = s.id;
              state.confirmDeleteStoryId = null;
              saveWordUI();
              ctx.rerender();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            });
          });
        };

        const listEl = container.querySelector('#word-story-list');
        if (listEl) bindStoryListButtons(listEl);

        const searchEl = container.querySelector('#word-story-search');
        if (searchEl) {
          searchEl.addEventListener('input', () => {
            state.storySearch = searchEl.value;
            const temp = document.createElement('div');
            temp.innerHTML = renderStoriesView(ctx);
            const fresh = temp.querySelector('#word-story-list');
            if (fresh && listEl) {
              listEl.innerHTML = fresh.innerHTML;
              bindStoryListButtons(listEl);
            }
          });
        }
        return;
      }

      if (state.subView === 'add') {
        container.querySelectorAll('[data-add-kind]').forEach((btn) => {
          btn.addEventListener('click', () => {
            state.addKind = btn.dataset.addKind;
            ctx.rerender();
          });
        });

        const verseForm = container.querySelector('#word-add-verse-form');
        if (verseForm) {
          verseForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const lang = container.querySelector('#add-verse-lang')?.value || activeLang;
            const reference = container.querySelector('#add-verse-ref').value.trim();
            const text = container.querySelector('#add-verse-text').value.trim();
            const moodTags = parseTagList(container.querySelector('#add-verse-moods').value);
            const keywords = parseTagList(container.querySelector('#add-verse-keywords').value);
            if (!reference || !text) {
              ctx.showToast('Please enter both reference and verse text.');
              return;
            }
            const record = {
              id: ctx.db.generateId('verse'),
              lang,
              reference,
              text,
              moodTags: moodTags.length ? moodTags : ['morning'],
              keywords,
              lastShown: new Date().toISOString(),
              isCustom: true
            };
            await ctx.db.put(ctx.STORES.VERSES, record);
            state.langOverride = lang;
            state.lastGlobalLang = getGlobalContentLang();
            state.currentVerseId = record.id;
            state.verseMood = 'all';
            state.subView = 'verses';
            saveWordUI();
            await ctx.refreshData();
            ctx.rerender();
            ctx.showToast(lang === 'te' ? 'వాక్యం సేవ్ అయింది!' : 'Verse added to your local database!');
          });
        }

        const storyForm = container.querySelector('#word-add-story-form');
        if (storyForm) {
          storyForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const lang = container.querySelector('#add-story-lang')?.value || activeLang;
            const title = container.querySelector('#add-story-title').value.trim();
            const reference = container.querySelector('#add-story-ref').value.trim();
            const text = container.querySelector('#add-story-text').value.trim();
            const takeaway = container.querySelector('#add-story-takeaway').value.trim();
            const moodTags = parseTagList(container.querySelector('#add-story-moods').value);
            if (!title || !reference || !text) {
              ctx.showToast('Please enter title, reference, and story text.');
              return;
            }
            const record = {
              id: ctx.db.generateId('story'),
              lang,
              title,
              reference,
              text,
              takeaway,
              moodTags: moodTags.length ? moodTags : ['bored', 'faith'],
              keywords: [],
              lastShown: new Date().toISOString(),
              isCustom: true
            };
            await ctx.db.put(ctx.STORES.STORIES, record);
            state.langOverride = lang;
            state.lastGlobalLang = getGlobalContentLang();
            state.currentStoryId = record.id;
            state.storyMood = 'all';
            state.subView = 'stories';
            saveWordUI();
            await ctx.refreshData();
            ctx.rerender();
            ctx.showToast(lang === 'te' ? 'కథ సేవ్ అయింది!' : 'Story added to your local database!');
          });
        }
      }
    }
  };
})();
