/* ============================================================
   JONATHAN — v3.5 NATIVE ANDROID VOICE, LANGUAGE & PROFILE MODULE
   - Native Android Text-to-Speech (@capacitor-community/text-to-speech)
     for offline English (en-IN) & Telugu (te-IN) speech output
   - Full Promise + onEnd/onError lifecycle support for both Native & Web TTS
   - Native Android Microphone (@capacitor-community/speech-recognition)
     with guarded Web SpeechRecognition fallback (never hangs on end)
   - User Profile, Content/Voice Language & UI Menu Language controls
   ============================================================ */
(function () {
  window.JonathanModules = window.JonathanModules || {};

  const PROFILE_KEY = 'jonathan_profile_v1';
  const VOICE_PREF_KEY = 'jonathan_voice_reply_enabled_v1';

  let speakToken = 0;
  let activeWebResolve = null;

  function hasTelugu(str) {
    return /[\u0C00-\u0C7F]/.test(String(str || ''));
  }

  function readProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const langFallback = window.JonathanLang?.isTeluguContent?.() ? 'te-IN' : 'en-IN';
      return {
        name: typeof parsed.name === 'string' ? parsed.name.trim() : '',
        voiceRate: Number(parsed.voiceRate) || 0.96,
        voiceLang: parsed.voiceLang === 'te-IN' ? 'te-IN' : (parsed.voiceLang === 'en-IN' ? 'en-IN' : langFallback)
      };
    } catch (_) {
      return { name: '', voiceRate: 0.96, voiceLang: 'en-IN' };
    }
  }

  function writeProfile(prof) {
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(prof)); } catch (_) {}
  }

  function getNativeTTS() {
    return window.Capacitor?.Plugins?.TextToSpeech || null;
  }

  function getNativeSpeechRec() {
    return window.Capacitor?.Plugins?.SpeechRecognition || null;
  }

  function cleanTextForSpeech(raw) {
    return String(raw || '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
      .replace(/[*_`#•]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ============================================================
     1. NATIVE ANDROID TEXT-TO-SPEECH (WITH PROMISE-SAFE WEB FALLBACK)
     ============================================================ */
  async function stopSpeaking() {
    speakToken += 1;
    if (typeof activeWebResolve === 'function') {
      const done = activeWebResolve;
      activeWebResolve = null;
      done(false);
    }
    const tts = getNativeTTS();
    if (tts && typeof tts.stop === 'function') {
      try { await tts.stop(); } catch (_) {}
    }
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    } catch (_) {}
  }

  async function speakWarm(text, opts = {}) {
    const clean = cleanTextForSpeech(text);
    if (!clean) {
      if (typeof opts.onEnd === 'function') opts.onEnd();
      return false;
    }

    await stopSpeaking();
    const myToken = ++speakToken;

    const prof = readProfile();
    const lang = opts.lang || (hasTelugu(clean) ? 'te-IN' : (prof.voiceLang || 'en-IN'));
    const rate = Number(opts.rate) || prof.voiceRate || 0.96;

    const finishOk = () => {
      if (myToken === speakToken && typeof opts.onEnd === 'function') {
        try { opts.onEnd(); } catch (_) {}
      }
      return true;
    };

    const finishErr = () => {
      if (myToken === speakToken && typeof opts.onError === 'function') {
        try { opts.onError(); } catch (_) {}
      }
      return false;
    };

    const tts = getNativeTTS();
    if (tts && typeof tts.speak === 'function') {
      try {
        await tts.speak({
          text: clean,
          lang,
          rate,
          pitch: 1.0,
          volume: 1.0,
          category: 'ambient'
        });
        return finishOk();
      } catch (_) {
        if (myToken !== speakToken) return false;
        // If te-IN voice pack isn't installed on device, retry with phonetic fallback in en-IN
        if (lang.startsWith('te') && window.JonathanChat?.teluguToPhonetic) {
          try {
            const phonetic = window.JonathanChat.teluguToPhonetic(clean);
            if (phonetic) {
              await tts.speak({ text: phonetic, lang: 'en-IN', rate, pitch: 1.0, volume: 1.0 });
              return finishOk();
            }
          } catch (_) {}
        }
        return finishErr();
      }
    }

    // Fallback to Web SpeechSynthesis (properly awaits onend/onerror)
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        const ok = await new Promise((resolve) => {
          let settled = false;
          const settle = (val) => {
            if (settled) return;
            settled = true;
            if (activeWebResolve === settle) activeWebResolve = null;
            resolve(val);
          };
          activeWebResolve = settle;

          const u = new SpeechSynthesisUtterance(clean);
          u.lang = lang;
          u.rate = rate;
          u.onend = () => settle(true);
          u.onerror = () => settle(false);

          try {
            window.speechSynthesis.cancel();
            window.speechSynthesis.speak(u);
          } catch (_) {
            settle(false);
          }
        });
        return ok ? finishOk() : finishErr();
      }
    } catch (_) {}

    return finishErr();
  }

  /* ============================================================
     2. NATIVE ANDROID SPEECH RECOGNITION (MICROPHONE INPUT)
     ============================================================ */
  async function listenOnce(opts = {}) {
    const prof = readProfile();
    const preferTe = window.JonathanLang?.isTeluguContent?.() || prof.voiceLang === 'te-IN';
    const lang = opts.lang || (preferTe ? 'te-IN' : 'en-IN');

    // Stop Jonathan from talking before opening the mic
    await stopSpeaking();

    const sr = getNativeSpeechRec();
    if (sr && typeof sr.start === 'function') {
      try {
        if (typeof sr.available === 'function') {
          const avail = await sr.available();
          if (avail && avail.available === false) {
            return { ok: false, error: 'Speech recognition is not available on this phone.' };
          }
        }
        if (typeof sr.checkPermissions === 'function' && typeof sr.requestPermissions === 'function') {
          const perm = await sr.checkPermissions();
          if (perm?.speechRecognition !== 'granted') {
            const req = await sr.requestPermissions();
            if (req?.speechRecognition !== 'granted') {
              return { ok: false, error: 'Microphone permission was denied. Please allow Microphone in Android Settings.' };
            }
          }
        }
        const res = await sr.start({
          language: lang,
          maxResults: 1,
          prompt: preferTe ? 'జోనాథన్‌తో మాట్లాడండి...' : 'Speak to Jonathan...',
          partialResults: false,
          popup: true
        });
        const matches = Array.isArray(res?.matches) ? res.matches : [];
        if (matches.length > 0 && matches[0]) {
          return { ok: true, text: String(matches[0]).trim() };
        }
        return { ok: false, error: 'Did not catch that — please try speaking again.' };
      } catch (err) {
        return { ok: false, error: String(err?.message || err || 'Microphone error') };
      }
    }

    // Fallback for desktop browser testing (always settles via onresult/onerror/onend)
    const WebSR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (WebSR) {
      return await new Promise((resolve) => {
        let settled = false;
        const done = (payload) => {
          if (settled) return;
          settled = true;
          resolve(payload);
        };
        try {
          const rec = new WebSR();
          rec.lang = lang;
          rec.interimResults = false;
          rec.maxAlternatives = 1;
          rec.onresult = (ev) => {
            const transcript = ev.results?.[0]?.[0]?.transcript || '';
            done(transcript ? { ok: true, text: transcript.trim() } : { ok: false, error: 'No speech detected.' });
          };
          rec.onerror = (ev) => done({ ok: false, error: ev.error || 'Mic error' });
          rec.onend = () => done({ ok: false, error: 'No speech detected.' });
          rec.start();
        } catch (err) {
          done({ ok: false, error: String(err?.message || 'Mic unavailable') });
        }
      });
    }

    return { ok: false, error: 'Native Speech Recognition plugin not found. Rebuild the Android APK.' };
  }

  /* ============================================================
     3. PROFILE, LANGUAGE & VOICE SETTINGS CARD (IN MORE -> SYSTEM)
     ============================================================ */
  function renderProfileCard(ctx) {
    const esc = ctx.escapeHtml;
    const prof = readProfile();
    const contentLang = window.JonathanLang?.getContentLang?.() || (prof.voiceLang === 'te-IN' ? 'te' : 'en');
    const uiLang = window.JonathanLang?.getUiLang?.() || 'en';
    const voiceEnabled = localStorage.getItem(VOICE_PREF_KEY) !== '0';
    const hasNativeTTS = Boolean(getNativeTTS());
    const hasNativeMic = Boolean(getNativeSpeechRec());

    return `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🎙️ Profile, Language &amp; Voice</h2>
          <span class="badge-ok">${hasNativeTTS && hasNativeMic ? 'Native Voice Ready' : 'Voice Ready'}</span>
        </div>

        <div class="form-group" style="margin-bottom:10px;">
          <label class="form-label" for="inp-user-name">Your Name</label>
          <input id="inp-user-name" class="form-input" type="text" placeholder="e.g., Srujan" value="${esc(prof.name)}" />
        </div>

        <div class="time-grid form-group" style="margin-bottom:10px;">
          <div>
            <label class="form-label" for="sel-voice-lang">Voice, Verses &amp; Care Language</label>
            <select id="sel-voice-lang" class="form-select">
              <option value="en-IN" ${contentLang !== 'te' ? 'selected' : ''}>English (India)</option>
              <option value="te-IN" ${contentLang === 'te' ? 'selected' : ''}>తెలుగు (Telugu)</option>
            </select>
          </div>
          <div>
            <label class="form-label" for="sel-ui-lang">App Menus &amp; Buttons</label>
            <select id="sel-ui-lang" class="form-select">
              <option value="en" ${uiLang !== 'te' ? 'selected' : ''}>English</option>
              <option value="te" ${uiLang === 'te' ? 'selected' : ''}>తెలుగు (Telugu)</option>
            </select>
          </div>
        </div>

        <div class="form-group" style="margin-bottom:10px;">
          <label class="form-label" for="sel-voice-rate">Speaking Speed</label>
          <select id="sel-voice-rate" class="form-select">
            <option value="0.85" ${prof.voiceRate <= 0.88 ? 'selected' : ''}>Gentle (0.85×)</option>
            <option value="0.96" ${prof.voiceRate > 0.88 && prof.voiceRate < 1.05 ? 'selected' : ''}>Natural (0.96×)</option>
            <option value="1.1" ${prof.voiceRate >= 1.05 ? 'selected' : ''}>Brisk (1.1×)</option>
          </select>
        </div>

        <label class="toggle-item" style="margin-bottom:12px;">
          <div>
            <div class="toggle-title">🔊 Speak Jonathan's Replies Aloud</div>
            <div class="toggle-desc">Automatically read answers out loud in Smart Brain chat</div>
          </div>
          <input type="checkbox" id="chk-voice-reply-on" ${voiceEnabled ? 'checked' : ''} />
        </label>

        <div class="btn-row" style="margin-top:0;">
          <button type="button" id="btn-save-profile-v31" class="btn btn-primary" style="flex:1;">💾 Save Settings</button>
          <button type="button" id="btn-test-native-tts" class="btn btn-soft">🔊 Test Voice</button>
        </div>
      </section>
    `;
  }

  function bindProfileCard(container, ctx) {
    const nameInp = container.querySelector('#inp-user-name');
    const langSel = container.querySelector('#sel-voice-lang');
    const uiLangSel = container.querySelector('#sel-ui-lang');
    const rateSel = container.querySelector('#sel-voice-rate');
    const replyChk = container.querySelector('#chk-voice-reply-on');
    const saveBtn = container.querySelector('#btn-save-profile-v31');
    const testBtn = container.querySelector('#btn-test-native-tts');

    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const voiceLang = langSel?.value === 'te-IN' ? 'te-IN' : 'en-IN';
        const contentLang = voiceLang === 'te-IN' ? 'te' : 'en';
        const uiLang = uiLangSel?.value === 'te' ? 'te' : 'en';
        const next = {
          name: (nameInp?.value || '').trim(),
          voiceLang,
          voiceRate: Number(rateSel?.value) || 0.96
        };
        writeProfile(next);
        if (window.JonathanLang?.setLanguages) {
          window.JonathanLang.setLanguages({ contentLang, uiLang });
        }
        try { localStorage.setItem(VOICE_PREF_KEY, replyChk?.checked ? '1' : '0'); } catch (_) {}
        if (window.JonathanModules?.alarms?.syncNativeSchedules) {
          window.JonathanModules.alarms.syncNativeSchedules(ctx);
        }
        ctx.rerender();
        ctx.showToast('🎙️ Profile, language & voice settings saved!');
      });
    }

    if (testBtn) {
      testBtn.addEventListener('click', async () => {
        const isTe = langSel?.value === 'te-IN';
        const nm = (nameInp?.value || '').trim() || (isTe ? 'మిత్రమా' : 'friend');
        const sample = isTe
          ? `హలో ${nm}! నేను జోనాథన్. నా వాయిస్ ఇప్పుడు స్పష్టంగా వినిపిస్తోంది.`
          : `Hello ${nm}! I am Jonathan. My native Android voice is working clearly.`;
        const ok = await speakWarm(sample, { lang: isTe ? 'te-IN' : 'en-IN', rate: Number(rateSel?.value) || 0.96 });
        if (!ok) ctx.showToast('Could not play voice — check Android TTS engine in phone Settings.');
      });
    }
  }

  /* ============================================================
     4. PUBLIC MODULE INTERFACE
     ============================================================ */
  window.JonathanModules.voice = {
    async load() {},
    getDisplayName() {
      const prof = readProfile();
      return prof.name || 'friend';
    },
    setName(name) {
      const clean = String(name || '').trim();
      if (!clean) return false;
      const prof = readProfile();
      prof.name = clean;
      writeProfile(prof);
      return true;
    },
    setVoiceRepliesEnabled(enabled) {
      try { localStorage.setItem(VOICE_PREF_KEY, enabled ? '1' : '0'); } catch (_) {}
    },
    speakWarm,
    stopSpeaking,
    listenOnce,
    renderProfileCard,
    bindProfileCard,
    openTalkSheet(ctx, autoListen) {
      if (typeof window.openSmartBrainModal === 'function') {
        window.openSmartBrainModal(Boolean(autoListen));
      }
    },
    maybeShowWelcome() {}
  };
})();
