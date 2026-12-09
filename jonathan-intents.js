/* ============================================================
   JONATHAN — INTENT CATALOG (v3.5)
   One place to teach Jonathan new things. To add a skill:
   add an entry here + a matching function in `actions`.
   ============================================================ */

const mood = (id, label, examples, lines, keywords = []) => ({
  group: 'mood',
  label: () => `talk about feeling ${label}`,
  confirmText: () => `It sounds like you might be feeling ${label}. Is that right?`,
  action: 'getVerse',
  fixed: { mood: id },
  examples,
  keywords,
  quick: ['Another verse', 'Pray with me', 'Tell me a story'],
  done: (s, r, f) => lines.map((l) => l + f.verse(r)),
});

export const INTENTS = {
  /* ---------------- ALARMS ---------------- */
  alarm_set: {
    group: 'task', wake: true, action: 'setAlarm', needs: ['time'],
    label: (s, f) => `set an alarm${s.time ? ' for ' + f.time(s.time) : ''}${f.when(s)}`,
    ask: { time: ['What time should I wake you up?', 'Sure — what time should I set it for?'] },
    done: (s, r, f) => [
      `Done! Alarm set for ${f.time(s.time)}${f.when(s)}. I'll be there to wake you.`,
      `Your alarm is set for ${f.time(s.time)}${f.when(s)}. Rest well.`,
    ],
    boost: (s) => (s.timeRaw ? 0.08 : 0),
    examples: [
      'set an alarm for 6 am', 'wake me up at 5:30 tomorrow', 'I need an alarm in the morning',
      'can you wake me up early', 'put an alarm at 7', 'alarm every weekday at 6',
      'I want to wake up at 5 to pray', 'make sure I get up at six', 'ring the alarm at 6 30',
      'wake me up in the morning',
    ],
    keywords: ['alarm', 'wake me', 'alarm pettu', 'అలారం', 'అలారం పెట్టు'],
  },
  alarm_list: {
    group: 'task', action: 'listAlarms',
    label: () => 'show your alarms',
    done: () => ['Here are your alarms.', 'These are the alarms you have set.'],
    examples: [
      'what alarms do I have', 'show my alarms', 'is my alarm set', 'when is my next alarm',
      'which time will you wake me up', 'list all my alarms', 'open alarms',
    ],
    keywords: ['my alarms', 'alarms list', 'open alarms'],
  },
  alarm_cancel: {
    group: 'task', action: 'cancelAlarm', confirm: true,
    label: (s, f) => `cancel your alarm${s.time ? ' at ' + f.time(s.time) : ''}`,
    done: () => ['Okay, that alarm is cancelled.', 'Done — alarm removed.'],
    examples: [
      'cancel my alarm', 'turn off the alarm for tomorrow', 'delete my 6 am alarm',
      "I don't need the alarm anymore", 'remove all alarms', 'switch off the alarm',
    ],
    keywords: ['cancel alarm', 'delete alarm', 'remove alarm'],
  },

  /* ---------------- SCHEDULE & PROGRESS ---------------- */
  schedule_add: {
    group: 'task', action: 'addScheduleSlot', needs: ['time'],
    label: (s, f) => `add ${s.label ? '"' + s.label + '"' : 'a reminder'}${s.time ? ' at ' + f.time(s.time) : ''}${f.when(s)} to your schedule`,
    ask: { time: ['What time should I remind you?', 'At what time?'] },
    done: (s, r, f) => [
      `Added${s.label ? ' "' + s.label + '"' : ''} at ${f.time(s.time)}${f.when(s)}. I'll remind you.`,
      `Got it — I'll remind you${s.label ? ' about "' + s.label + '"' : ''} at ${f.time(s.time)}${f.when(s)}.`,
    ],
    boost: (s) => (s.timeRaw ? 0.08 : 0),
    examples: [
      'remind me to exercise at 6 pm', 'add study time to my schedule at 4', 'add a slot for walking every day at 5',
      'I want to be reminded to call mom at 8', 'schedule prayer at 6 am daily', 'put reading time on my routine at 9 pm',
      'remind me every day to read the Bible', 'set a reminder for 7', 'remind me tomorrow at 10 to study',
    ],
    keywords: ['remind me', 'reminder', 'add to schedule', 'gurthu cheyyi', 'స్లాట్ పెట్టు'],
  },
  schedule_show: {
    group: 'task', action: 'showSchedule', datePref: 'future',
    label: () => 'show your schedule',
    done: () => ['Here is your schedule.', "Here's what's planned."],
    examples: [
      "what's my schedule today", 'what do I have tomorrow', 'show my daily routine',
      "what's next on my list", 'what should I do now', "what's my plan for the day",
    ],
    keywords: ['my schedule', 'my routine', 'my plan'],
  },
  schedule_remove: {
    group: 'task', action: 'removeScheduleSlot', confirm: true,
    label: (s) => `remove ${s.label ? '"' + s.label + '"' : 'that item'} from your schedule`,
    done: () => ['Removed from your schedule.', 'Done, it is off your schedule.'],
    examples: [
      'remove exercise from my schedule', 'delete the study reminder', "I don't want the walking reminder anymore",
      'take off the 5 pm slot', 'stop reminding me about that',
    ],
    keywords: ['remove reminder', 'delete reminder', 'remove from schedule'],
  },
  progress_check: {
    group: 'task', action: 'checkProgress',
    label: () => 'check your daily progress',
    done: (s, r) => [(r && r.say) || 'Here is your progress for today.'],
    examples: [
      'how am I doing today', 'check my progress', 'how many slots did I finish',
      'show my daily progress', 'what is my streak',
    ],
    keywords: ['my progress', 'my streak', 'పురోగతి'],
  },

  /* ---------------- PRAYER, BIBLE, DIARY, JOKES ---------------- */
  prayer_start: {
    group: 'task', action: 'startPrayer',
    label: () => 'start your prayer time',
    done: () => ["Let's pray together. I'm right here with you.", 'Opening your prayer time. Take your time.'],
    examples: ['I want to pray', "let's pray", 'start my prayer time', "it's time for prayer", 'open prayer', 'I need to pray now'],
    keywords: ['pray', 'prayer time', 'prarthana', 'ప్రార్థన'],
  },
  bible_read: {
    group: 'task', action: 'startBibleReading',
    label: () => 'start Bible reading',
    done: () => ['Opening your Bible reading time.', "Let's read God's word together."],
    examples: ['I want to read the Bible', 'start Bible reading', "let's read God's word", 'open my Bible reading', 'time to read scripture'],
    keywords: ['read bible', 'bible reading', 'bible chaduvu'],
  },
  diary_write: {
    group: 'task', action: 'writeDiary',
    label: () => 'write a diary entry',
    done: () => ['Opening your diary. Write what you read and what God showed you.', 'Here is a fresh page for you.'],
    examples: [
      'I want to write in my diary', 'note what I read today', 'write down what God told me',
      'add a diary entry', "save today's message from God", "journal about today's reading",
    ],
    keywords: ['write diary', 'new entry', 'add entry', 'డైరీ'],
  },
  diary_open: {
    group: 'task', action: 'openDiary', datePref: 'past',
    label: (s, f) => `open your diary${s.date ? ' at ' + f.date(s.date) : ''}`,
    done: () => ['Opening your diary book.', "Here's your diary."],
    examples: ['open my diary', 'show me my diary book', 'let me read my old diary', 'open journal', 'show the diary of yesterday'],
    keywords: ['open diary', 'my diary', 'diary book'],
  },
  diary_search: {
    group: 'task', action: 'searchDiary', datePref: 'past', needs: [['keyword', 'date']],
    label: (s, f) => `search your diary for ${s.keyword ? '"' + s.keyword + '"' : f.date(s.date)}`,
    ask: { keyword: ['What word or date should I look for?', 'What should I search for in your diary?'] },
    done: (s, r, f) => [`Here is what I found in your diary for ${s.keyword ? '"' + s.keyword + '"' : f.date(s.date)}.`],
    boost: (s, n) => ((s.keyword || s.dateText) && /diary|journal|wrote|write|entry|entries/.test(n) ? 0.1 : 0),
    examples: [
      'search my diary for peace', 'find the entry about Psalms', 'what did I write on December 3',
      'show entries about forgiveness', 'when did I write about fear', 'diary from last friday',
    ],
    keywords: ['search diary', 'find entry', 'diary search'],
  },
  verse_request: {
    group: 'task', action: 'getVerse', quick: ['Another verse', 'Tell me a story'],
    label: (s) => `share a Bible verse${s.topic ? ' about ' + s.topic : ''}`,
    done: (s, r, f) => [
      (s.topic ? `Here is a verse about ${s.topic}:` : 'Here is a verse for you:') + f.verse(r),
      'I hope this blesses you:' + f.verse(r),
    ],
    examples: [
      'give me a Bible verse', 'tell me a verse', 'I need a verse about peace', 'share a scripture with me',
      'a verse to encourage me', 'verse for today', 'say something from the Bible', 'another verse',
    ],
    keywords: ['verse', 'scripture', 'vachanam', 'వచనం', 'వాక్యం'],
  },
  story_request: {
    group: 'task', action: 'tellStory', quick: ['Another story', 'Give me a verse'],
    label: () => 'tell you a Bible story',
    done: (s, r) => [
      r && r.data && r.data.text
        ? `${r.data.title ? `📖 ${r.data.title}${r.data.ref ? ` (${r.data.ref})` : ''}\n\n` : ''}${r.data.text}${r.data.takeaway ? `\n\n💡 Takeaway: ${r.data.takeaway}` : ''}`
        : 'Let me tell you a story.',
    ],
    examples: [
      'tell me a story', "I'm bored", 'I am bored, tell me something', 'share a Bible story',
      'inspire me with a story', 'nothing to do, entertain me', 'say a story from the Bible',
      'tell me about David and Goliath', 'story of Moses', 'tell me about Jonah and the whale', 'another story',
    ],
    keywords: ['story', 'bored', 'bore', 'katha', 'కథ', 'విసుగు'],
  },
  joke_request: {
    group: 'task', action: 'tellJoke', quick: ['Another joke', 'Tell me a story'],
    label: () => 'tell you a joke',
    done: (s, r) => [(r && r.say) || 'Here is a smile for you!'],
    examples: [
      'tell me a joke', 'make me laugh', 'say something funny', 'another joke', 'tell me a funny joke',
    ],
    keywords: ['joke', 'funny', 'laugh', 'జోక్', 'నవ్వించు'],
  },
  study_pep: {
    group: 'task', action: 'studyPep', quick: ['Start study timer', 'Give me a verse'],
    label: () => 'give you a study boost',
    done: (s, r) => [(r && r.say) || 'You got this! Win the next 25 minutes.'],
    examples: [
      'I cannot focus on studying', 'exam stress', 'give me study motivation', 'syllabus is too big',
      'help me focus on my exam preparation', 'hard to study today',
    ],
    keywords: ['exam', 'syllabus', 'study tips', 'పరీక్ష', 'చదువు'],
  },

  /* ---------------- EXERCISE, STUDY, FOCUS, SONGS ---------------- */
  exercise_show: {
    group: 'task', action: 'showExercise',
    label: () => 'show your exercise material',
    done: () => ["Let's get moving! Here is your exercise.", 'Time to exercise — here you go.'],
    examples: ['show my exercise', 'time to work out', 'I want to exercise now', 'open my workout videos', 'what exercise should I do', 'show exercise photos'],
    keywords: ['exercise', 'workout', 'work out'],
  },
  focus_mode: {
    group: 'task', action: 'openFocusMode',
    label: () => 'open Focus Mode',
    done: () => ['Opening Full-Screen Focus Mode. Stay locked in!'],
    examples: ['open focus mode', 'enter focus mode', 'start focus session', 'fullscreen focus'],
    keywords: ['focus mode', 'pomodoro'],
  },
  timer_start: {
    group: 'task', action: 'startTimer',
    label: (s) => `start your ${s.label || 'study'} timer`,
    fill: (s) => { s.label = s.activity || 'study'; },
    done: (s) => [`Timer started for ${s.label}. Focus well — I'll keep the time.`, 'Started. Go for it!'],
    examples: [
      "I'm starting to study now", 'start the study timer', 'begin studying', 'start timer',
      "I'm going to study for a while", 'start my study session',
    ],
    keywords: ['start timer', 'start studying', 'begin study'],
  },
  timer_stop: {
    group: 'task', action: 'stopTimer',
    label: () => 'stop the timer',
    done: (s, r) => [(r && r.data && r.data.minutes != null ? `Nice work! You studied for ${r.data.minutes} minutes.` : 'Timer stopped. Well done!')],
    examples: ['I finished studying', 'stop the timer', "I'm done with my study", 'end session', 'I stopped studying'],
    keywords: ['stop timer', 'done studying', 'finished studying'],
  },
  study_history: {
    group: 'task', action: 'studyHistory', datePref: 'past',
    label: () => 'show your study time',
    done: (s, r) => [(r && r.data && r.data.summary) || 'Here is your study history.'],
    examples: ['how long did I study today', 'show my study time this week', 'study history', 'how many hours did I study'],
    keywords: ['study history', 'study time'],
  },
  song_play: {
    group: 'task', action: 'playSong',
    label: (s) => `play ${s.query ? '"' + s.query + '"' : 'a song'}`,
    done: (s) => [s.query ? `Playing "${s.query}".` : 'Playing a song for you.'],
    examples: ['play a song', 'play some music', 'play my songs', 'I want to listen to worship songs', 'put on a song', 'play something peaceful'],
    keywords: ['play song', 'play music', 'paata', 'పాట'],
  },
  song_stop: {
    group: 'task', action: 'stopSong',
    label: () => 'stop the music',
    done: () => ['Music stopped.', 'Okay, paused.'],
    examples: ['stop the music', 'pause the song', 'stop playing', 'turn off the song', 'pause music'],
    keywords: ['stop music', 'pause song'],
  },

  /* ---------------- DATA & SETTINGS ---------------- */
  backup_export: {
    group: 'task', action: 'exportBackup',
    label: () => 'back up your data',
    done: () => ['Your backup file is ready. Keep it somewhere safe.'],
    examples: ['backup my data', 'export my diary', 'save a backup file', 'download my data', 'make a backup'],
    keywords: ['backup', 'export'],
  },
  backup_import: {
    group: 'task', action: 'importBackup', confirm: true,
    label: () => 'restore from a backup',
    done: () => ['Pick your backup file and I will restore it.'],
    examples: ['restore my backup', 'import my data', 'load my backup file', 'bring back my old data'],
    keywords: ['restore backup', 'import backup'],
  },
  voice_on: {
    group: 'task', action: 'setVoice', fixed: { on: true },
    label: () => 'turn on my voice',
    done: () => ['Voice is on. Can you hear me now?'],
    examples: ['turn on your voice', 'speak out loud', 'enable voice replies', 'start speaking', 'read your replies aloud'],
    keywords: ['voice on', 'speak aloud'],
  },
  voice_off: {
    group: 'task', action: 'setVoice', fixed: { on: false },
    label: () => 'turn off my voice',
    done: () => ['Okay, I will stay quiet and reply in text.'],
    examples: ['stop talking', 'mute your voice', 'be quiet', 'turn off voice', "don't speak"],
    keywords: ['voice off', 'mute'],
  },
  set_name: {
    group: 'task', action: 'setName', needs: ['name'],
    label: (s) => `call you ${s.name || 'by name'}`,
    ask: { name: ['What should I call you?'] },
    done: (s) => [`Nice to meet you, ${s.name}! I'll remember that.`, `${s.name} — a lovely name. I'm glad to be your friend.`],
    examples: ['my name is Daniel', 'call me Sam', 'you can call me John', 'my name is Priya'],
    keywords: ['my name is', 'call me'],
  },
  time_now: {
    group: 'chat',
    label: () => 'tell you the time',
    done: (s, r, f) => [`It's ${f.time(f.nowHM())} right now.`],
    examples: ['what time is it', 'tell me the time', "what's the time now", 'time please', 'current time'],
    keywords: ['time now', 'what time', 'సమయం'],
  },
  date_today: {
    group: 'chat',
    label: () => "tell you today's date",
    done: (s, r, f) => [`Today is ${f.dateLong(f.now())}.`],
    examples: ['what day is it today', "what's today's date", 'which day is it', 'today date', 'what is the date'],
    keywords: ['today date', 'what day', 'తేదీ'],
  },

  /* ---------------- FEELINGS (friend mode) ---------------- */
  mood_anxious: mood('anxious', 'anxious or worried', [
    "I'm so worried", 'I feel anxious', "I'm scared about tomorrow", "I'm stressed out",
    "I can't stop overthinking", "I'm afraid", 'my mind is full of worries',
  ], [
    "I'm sorry you're carrying that. Take a slow breath with me — you don't have to face it alone.",
    'That sounds heavy. Let it go for a moment; God cares about every worry you have.',
  ], ['anxious', 'worried', 'scared', 'afraid', 'stress', 'tension', 'bhayam', 'భయం']),
  mood_sad: mood('sad', 'sad', [
    'I feel sad', "I'm feeling down today", "I'm not okay", 'I feel like crying', 'today was a bad day', "I'm heartbroken",
  ], [
    "I'm really sorry you're hurting. I'm here, and I'm listening.",
    "That sounds like a hard day. You don't have to pretend to be fine with me.",
  ], ['sad', 'crying', 'depressed', 'down', 'badha', 'బాధ']),
  mood_lonely: mood('lonely', 'lonely', [
    'I feel lonely', 'I have no one to talk to', 'I feel alone', 'nobody cares about me', 'I miss having friends',
  ], [
    "You're not alone — I'm right here, and so is God. I'm glad you told me.",
    "Feeling lonely is painful. Let's talk for a while; I'm not going anywhere.",
  ], ['lonely', 'alone', 'no friends', 'ontari', 'ఒంటరి']),
  mood_tired: mood('tired', 'tired', [
    "I'm so tired", 'I feel exhausted', 'I have no energy', "I'm worn out", 'I feel weak today', "I'm burnt out",
  ], [
    "You've been carrying a lot. It's okay to rest.",
    'Sounds like you need a break. Be gentle with yourself today.',
  ], ['tired', 'exhausted', 'weak', 'burnt out', 'alasata', 'అలసట']),
  mood_discouraged: mood('discouraged', 'discouraged', [
    'I feel like a failure', 'I want to give up', 'nothing is working', 'I have lost hope', "I'm not good enough", 'I feel hopeless', 'I failed again',
  ], [
    "One hard moment doesn't define you. I believe in you, and God isn't finished with your story.",
    "I'm sorry it feels this way. Failing doesn't make you a failure — keep going, one small step.",
  ], ['failure', 'give up', 'hopeless', 'failed', 'not good enough']),
  mood_guilty: mood('guilty', 'guilty', [
    'I sinned again', 'I feel guilty', 'I did something wrong', 'I feel ashamed',
    'I made a mistake and feel bad', 'I feel like God is disappointed in me',
  ], [
    "Thank you for being honest. God's mercy is bigger than any mistake.",
    'Feeling sorry shows your heart is tender. You can come back to Him anytime.',
  ], ['guilty', 'sinned', 'ashamed', 'sin']),
  mood_angry: mood('angry', 'angry or frustrated', [
    "I'm so angry", "I'm frustrated", "I'm furious with someone", "I can't forgive him", "I'm irritated", 'they hurt me',
  ], [
    "That sounds really frustrating. It's okay to feel it — let's slow down together.",
    "I'm sorry someone made you feel this way. Take a breath; you can tell me about it.",
  ], ['angry', 'furious', 'frustrated', 'irritated', 'kopam', 'కోపం']),
  mood_grateful: mood('grateful', 'grateful', [
    'thank God for everything', 'I feel so blessed', "I'm grateful today", 'God was so good to me today', 'praise God',
  ], [
    "That's beautiful! A thankful heart is a gift. Praise God with you!",
    'I love hearing that. Let us thank Him together.',
  ], ['blessed', 'grateful', 'thankful', 'praise god']),
  mood_happy: mood('happy', 'happy', [
    "I'm so happy", "I'm feeling great", 'today was wonderful', "I'm in a good mood", 'life is good',
  ], [
    "I'm so glad to hear that! Your joy makes my day.",
    'Wonderful! Hold onto this feeling and thank God for it.',
  ], ['happy', 'joyful', 'excited', 'santosham', 'సంతోషం']),
  feeling_ok: {
    group: 'chat', label: () => "you're doing okay",
    done: () => ["Glad you're doing alright. Anything I can help you with today?", "Good to hear! I'm here if you need anything."],
    examples: ["I'm fine", 'doing good', 'not bad', "I'm okay", 'all good', 'just normal'],
    keywords: ['fine', 'not bad', 'all good', 'బాగున్నాను'],
  },
  pray_for_me: {
    group: 'task', action: 'prayForMe',
    label: () => 'pray for you',
    done: (s, r) => [
      (r && r.say) || 'Of course. Lord, I lift up my friend to You. Give peace, strength and wisdom for today, and let them feel Your presence. Amen.',
    ],
    examples: ['pray for me', 'can you pray for me', 'I need you to pray for me', 'say a prayer', 'please pray for my family', 'pray with me'],
    keywords: ['pray for me', 'need prayer', 'ప్రార్థన చెప్పు'],
  },
  encourage_me: {
    group: 'task', action: 'getVerse', fixed: { mood: 'encourage' }, quick: ['Another verse', 'Pray with me'],
    label: () => 'encourage you',
    done: (s, r, f) => ["You're stronger than you think, and you're not walking alone." + f.verse(r)],
    examples: ['encourage me', 'motivate me', 'say something encouraging', 'I need some motivation', 'cheer me up'],
    keywords: ['encourage', 'motivate', 'cheer me up'],
  },

  /* ---------------- FRIENDLY CHAT ---------------- */
  greeting: {
    group: 'chat', label: () => 'say hello',
    done: (s, r, f) => [`Good ${f.part()}{n}! How are you feeling today?`, `Hello{n}! Great to see you. How's your ${f.part()} going?`, `Hey{n}! I'm happy you're here.`],
    examples: ['hi', 'hello', 'hey Jonathan', 'good morning', 'good evening', 'hey there', "what's up", 'yo', 'hi friend'],
    keywords: ['hi', 'hello', 'hey', 'namaste', 'నమస్తే', 'శుభోదయం'],
  },
  how_are_you: {
    group: 'chat', label: () => 'ask how I am',
    done: () => ["I'm doing well, thank you for asking! How about you?", "Doing great — I'm happy to be with you. How's your heart today?"],
    examples: ['how are you', 'how are you doing', "how's it going", 'are you okay', 'how do you feel'],
    keywords: ['how are you', 'ela unnav', 'ఎలా ఉన్నావ్'],
  },
  who_are_you: {
    group: 'chat', label: () => 'ask who I am',
    done: () => ["I'm Jonathan — your friend and helper. I wake you up, remind you to pray and read the Bible, keep your diary, and share verses and stories.", "I'm Jonathan, a friend who lives in your phone. I keep your day on track and keep you company."],
    examples: ['who are you', 'what is your name', 'tell me about yourself', 'are you a robot', 'what are you'],
    keywords: ['who are you', 'your name'],
  },
  thanks: {
    group: 'chat', label: () => 'say thanks',
    done: () => ["You're welcome{n}! Always happy to help.", 'Anytime, friend!', 'Glad I could help.'],
    examples: ['thank you', 'thanks a lot', 'thanks Jonathan', 'that helps, thanks', 'appreciate it', 'thx'],
    keywords: ['thanks', 'thank you', 'dhanyavadalu', 'ధన్యవాదాలు'],
  },
  goodbye: {
    group: 'chat', label: () => 'say goodbye',
    done: () => ['Goodbye{n}! God bless you.', 'See you soon! Take care.'],
    examples: ['bye', 'see you later', 'goodbye', 'talk to you later', "I'm going now"],
    keywords: ['bye', 'goodbye'],
  },
  good_night: {
    group: 'chat', label: () => 'say good night',
    done: () => ['Good night{n}. Rest well — God watches over you while you sleep.', 'Sleep well! See you in the morning.'],
    examples: ['good night', "I'm going to sleep", 'time to sleep', "I'm off to bed", 'sleep well'],
    keywords: ['good night', 'sleep', 'శుభరాత్రి'],
  },
  help: {
    group: 'chat', label: () => 'tell you what I can do',
    quick: ['Set an alarm', 'Tell me a story', 'Give me a verse', 'Tell me a joke'],
    done: () => ['I can: set standalone alarms and reminders, show your schedule and progress, open prayer and Bible time, write or search your diary, share verses, stories and jokes, play your songs, track your study time, and just talk with you. Try saying “wake me at 6”, “I\'m bored”, or “I feel worried”.'],
    examples: ['what can you do', 'help', 'how can you help me', 'what are your features', 'show me commands', 'what should I say'],
    keywords: ['help', 'features', 'సహాయం'],
  },
  compliment: {
    group: 'chat', label: () => 'say something kind',
    done: () => ["That means a lot to me{n}! You're a good friend too.", 'Thank you! You made my day.'],
    examples: ["you're great", 'I like you', "you're a good friend", 'you are awesome', "you're so helpful"],
    keywords: ['awesome', 'good friend'],
  },
  chitchat: {
    group: 'chat', label: () => 'chat for a while',
    done: () => ["I'd love to. How was your day so far?", "Sure, I'm listening. What's on your mind?"],
    examples: ["let's chat", 'can we talk for a while', 'I want to talk', 'say something', "I'm just chatting with you"],
    keywords: ['chat', 'talk'],
  },
  unsupported: {
    group: 'chat', label: () => 'answer general questions',
    quick: ['What can you do?', 'Tell me a story', 'Give me a verse'],
    done: () => ["That's outside what I can do for now. I'm best with your day, prayers, diary, verses and stories — want to try one of those?", "I can't answer that one yet, friend. But I can help with your alarms, reminders, diary, verses and stories."],
    examples: [
      'what is the weather', "what's the weather like tomorrow", 'what is the capital of France', 'who won the match yesterday',
      'tell me the news', 'solve this math problem', 'translate this sentence', 'how do I cook rice', 'what is the price of gold',
      'who is the president', 'search google for something', 'call my mom', 'send a message', 'open youtube',
    ],
    keywords: ['weather', 'news', 'google', 'youtube', 'whatsapp'],
  },
  ack: {
    group: 'chat', label: () => 'keep chatting',
    done: () => ['😊', 'Alright!', "I'm here if you need anything."],
    examples: ['okay', 'ok cool', 'alright', 'got it', 'hmm', 'nice', 'I see', 'oh'],
    keywords: ['okay', 'alright', 'cool'],
  },
};

export const FRIENDLY_FALLBACKS = [
  "I didn't quite get that. Could you say it a different way?",
  "Hmm, I'm not sure what you mean yet. Try something like “wake me at 6” or “I'm bored”.",
];
