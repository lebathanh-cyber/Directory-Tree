const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

const foreignPanel = document.getElementById('foreignPanel');
const flipBtn = document.getElementById('flipBtn');
const targetLangSelect = document.getElementById('targetLang');
const statusBar = document.getElementById('statusBar');

const viOutput = document.getElementById('viOutput');
const foreignOutput = document.getElementById('foreignOutput');
const viMicBtn = document.getElementById('viMicBtn');
const foreignMicBtn = document.getElementById('foreignMicBtn');
const replayViBtn = document.getElementById('replayViBtn');
const replayForeignBtn = document.getElementById('replayForeignBtn');

let lastViText = '';
let lastForeignText = '';

let activeRecognition = null;
let activeMode = null;
let isHolding = false;
let latestTranscript = '';
let hasProcessedCurrentHold = false;
let releaseFallbackTimer = null;

const audioPlayer = new Audio();
audioPlayer.preload = 'none';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

function updateNetworkStatus() {
  if (navigator.onLine) {
    statusBar.style.background = '#1f2937';
    statusBar.textContent = '🟢 Sẵn sàng — Giữ mic để nói, thả để dịch';
  } else {
    statusBar.style.background = '#b45309';
    statusBar.textContent = '🟠 Offline — Chỉ dùng được câu nhanh bên dưới';
  }
}
window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);
updateNetworkStatus();

const OFFLINE_PHRASES = {
  hello: {
    vi: 'Xin chào, tôi là người Việt Nam.',
    en: 'Hello, I am from Vietnam.',
    ja: 'こんにちは、ベトナムから来ました。',
    ko: '안녕하세요, 베트남에서 왔습니다.',
    zh: '你好，我来自越南。',
    th: 'สวัสดี ฉันมาจากเวียดนาม',
    fr: 'Bonjour, je viens du Vietnam.',
    de: 'Hallo, ich komme aus Vietnam.',
    es: 'Hola, soy de Vietnam.',
    it: 'Ciao, vengo dal Vietnam.',
    pt: 'Olá, eu sou do Vietnã.',
    ru: 'Привет, я из Вьетнама.',
    id: 'Halo, saya dari Vietnam.',
    ms: 'Helo, saya dari Vietnam.',
    ar: 'مرحباً، أنا من فيتنام.',
    hi: 'नमस्ते, मैं वियतनाम से हूँ।'
  },
  price: {
    vi: 'Cái này giá bao nhiêu tiền?',
    en: 'How much is this?',
    ja: 'これはいくらですか？',
    ko: '이것은 얼마인가요?',
    zh: '这个多少钱？',
    th: 'อันนี้ราคาเท่าไหร่?',
    fr: 'Combien ça coûte ?',
    de: 'Wie viel kostet das?',
    es: '¿Cuánto cuesta esto?',
    it: 'Quanto costa questo?',
    pt: 'Quanto custa isso?',
    ru: 'Сколько это стоит?',
    id: 'Berapa harganya?',
    ms: 'Berapa harganya?',
    ar: 'كم سعر هذا؟',
    hi: 'यह कितने का है?'
  },
  toilet: {
    vi: 'Cho tôi hỏi nhà vệ sinh ở đâu?',
    en: 'Excuse me, where is the restroom?',
    ja: 'すみません、トイレはどこですか？',
    ko: '실례합니다, 화장실이 어디인가요？',
    zh: '请问洗手间在哪里？',
    th: 'ขอโทษครับ ห้องน้ำอยู่ที่ไหน?',
    fr: 'Excusez-moi, où sont les toilettes ?',
    de: 'Entschuldigung, wo ist die Toilette?',
    es: 'Disculpe, ¿dónde está el baño?',
    it: 'Scusi, dov’è il bagno?',
    pt: 'Com licença, onde fica o banheiro?',
    ru: 'Извините, где туалет?',
    id: 'Permisi, di mana toilet?',
    ms: 'Maaf, di mana tandas?',
    ar: 'عفواً، أين الحمام؟',
    hi: 'माफ़ कीजिए, शौचालय कहाँ है?'
  },
  thanks: {
    vi: 'Cảm ơn bạn rất nhiều.',
    en: 'Thank you very much.',
    ja: 'どうもありがとうございます。',
    ko: '정말 감사합니다.',
    zh: '非常感谢你。',
    th: 'ขอบคุณมากครับ/ค่ะ',
    fr: 'Merci beaucoup.',
    de: 'Vielen Dank.',
    es: 'Muchas gracias.',
    it: 'Grazie mille.',
    pt: 'Muito obrigado.',
    ru: 'Большое спасибо.',
    id: 'Terima kasih banyak.',
    ms: 'Terima kasih banyak.',
    ar: 'شكراً جزيلاً لك.',
    hi: 'बहुत-बहुत धन्यवाद।'
  },
  help: {
    vi: 'Làm ơn giúp tôi với.',
    en: 'Please help me.',
    ja: '助けてください。',
    ko: '도와주세요.',
    zh: '请帮帮我。',
    th: 'ช่วยด้วยครับ/ค่ะ',
    fr: 'Aidez-moi s’il vous plaît.',
    de: 'Bitte helfen Sie mir.',
    es: 'Por favor, ayúdeme.',
    it: 'Per favore, aiutatemi.',
    pt: 'Por favor, me ajude.',
    ru: 'Пожалуйста, помогите мне.',
    id: 'Tolong bantu saya.',
    ms: 'Tolong bantu saya.',
    ar: 'من فضلك ساعدني.',
    hi: 'कृपया मेरी मदद करें।'
  },
  bill: {
    vi: 'Cho tôi tính tiền nhé.',
    en: 'Check, please.',
    ja: 'お会計をお願いします。',
    ko: '계산해 주세요.',
    zh: '请结账。',
    th: 'เช็คบิลด้วยครับ/ค่ะ',
    fr: 'L’addition, s’il vous plaît.',
    de: 'Die Rechnung, bitte.',
    es: 'La cuenta, por favor.',
    it: 'Il conto, per favore.',
    pt: 'A conta, por favor.',
    ru: 'Счёт, пожалуйста.',
    id: 'Minta tagihannya.',
    ms: 'Minta bil.',
    ar: 'الحساب من فضلك.',
    hi: 'कृपया बिल दीजिए।'
  }
};

flipBtn.addEventListener('click', () => {
  foreignPanel.classList.toggle('flipped');
});

if ('speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

function pickVoice(langCode) {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length === 0) return null;

  const exact = langCode.toLowerCase();
  const base = langCode.split('-')[0].toLowerCase();

  return (
    voices.find(v => v.lang.toLowerCase() === exact) ||
    voices.find(v => v.lang.toLowerCase().startsWith(base)) ||
    null
  );
}

function setReplayActive(btn, active) {
  replayViBtn.classList.toggle('speaking', btn === replayViBtn && active);
  replayForeignBtn.classList.toggle('speaking', btn === replayForeignBtn && active);
}

function stopAllAudio() {
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (_) {}
  }
  try {
    audioPlayer.pause();
    audioPlayer.currentTime = 0;
  } catch (_) {}
}

// Dự phòng phát âm thanh qua Web Audio / TTS URL khi speechSynthesis kẹt hoặc thiếu voice
function playFallbackAudio(text, langCode, indicatorBtn) {
  if (!navigator.onLine) {
    setReplayActive(indicatorBtn, false);
    statusBar.textContent = '🟠 Máy thiếu giọng đọc offline & đang mất mạng';
    return;
  }

  const shortLang = langCode.split('-')[0];
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(shortLang)}&q=${encodeURIComponent(text)}`;

  audioPlayer.src = url;
  audioPlayer.onplay = () => {
    setReplayActive(indicatorBtn, true);
    statusBar.textContent = `🔊 Đang phát (${shortLang})...`;
  };
  audioPlayer.onended = () => {
    setReplayActive(indicatorBtn, false);
    updateNetworkStatus();
  };
  audioPlayer.onerror = () => {
    setReplayActive(indicatorBtn, false);
    statusBar.textContent = '⚠️ Thiết bị không hỗ trợ phát âm thanh cho ngôn ngữ này';
  };

  audioPlayer.play().catch(() => {
    setReplayActive(indicatorBtn, false);
    statusBar.textContent = '⚠️ Không thể phát âm thanh trên trình duyệt này';
  });
}

// Hàm phát loa chính: ưu tiên speechSynthesis, có cơ chế chống kẹt và tự động fallback
function speakText(text, langCode, indicatorBtn = null) {
  const cleanSpeak = (text || '').trim();
  if (!cleanSpeak || cleanSpeak.startsWith('[')) {
    statusBar.textContent = 'Không có nội dung hợp lệ để phát loa';
    return;
  }

  stopAllAudio();

  if (!('speechSynthesis' in window)) {
    playFallbackAudio(cleanSpeak, langCode, indicatorBtn);
    return;
  }

  const voice = pickVoice(langCode);
  // Nếu máy hoàn toàn không có giọng cho ngôn ngữ này thì chuyển thẳng sang fallback audio
  if (!voice) {
    playFallbackAudio(cleanSpeak, langCode, indicatorBtn);
    return;
  }

  let started = false;
  const utterance = new SpeechSynthesisUtterance(cleanSpeak);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = 0.95;
  utterance.volume = 1;

  // Nếu sau 600ms mà speechSynthesis bị kẹt không chịu start thì dùng fallback
  const hangGuard = setTimeout(() => {
    if (!started) {
      playFallbackAudio(cleanSpeak, langCode, indicatorBtn);
    }
  }, 600);

  utterance.onstart = () => {
    started = true;
    clearTimeout(hangGuard);
    setReplayActive(indicatorBtn, true);
    statusBar.textContent = `🔊 Đang phát (${utterance.lang})...`;
  };

  utterance.onend = () => {
    clearTimeout(hangGuard);
    setReplayActive(indicatorBtn, false);
    updateNetworkStatus();
  };

  utterance.onerror = (e) => {
    clearTimeout(hangGuard);
    setReplayActive(indicatorBtn, false);
    if (e.error !== 'interrupted' && e.error !== 'canceled') {
      playFallbackAudio(cleanSpeak, langCode, indicatorBtn);
    }
  };

  try {
    window.speechSynthesis.resume();
    window.speechSynthesis.speak(utterance);
  } catch (_) {
    clearTimeout(hangGuard);
    playFallbackAudio(cleanSpeak, langCode, indicatorBtn);
  }
}

function getCacheKey(text, from, to) {
  return `tb_cache_${from}_${to}_${text.toLowerCase().trim()}`;
}

function cleanInputText(text) {
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^(ờ|à|ừm|kiểu như là)\s+/gi, '');
}

async function translateText(text, sourceLang, targetLang) {
  const from = sourceLang.split('-')[0];
  const to = targetLang.split('-')[0];
  if (from === to) return text;

  const cacheKey = getCacheKey(text, from, to);
  const cached = localStorage.getItem(cacheKey);
  if (cached) {
    return cached;
  }

  if (!navigator.onLine) {
    return '[Không có mạng - hãy dùng các nút câu nhanh]';
  }

  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to}`;
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (data && data.responseData && data.responseData.translatedText) {
      const translated = data.responseData.translatedText;
      localStorage.setItem(cacheKey, translated);
      return translated;
    }
    return text;
  } catch (_) {
    return '[Lỗi mạng yếu - thử lại sau]';
  }
}

async function processSpokenResult(mode, rawTranscript) {
  if (hasProcessedCurrentHold) return;
  hasProcessedCurrentHold = true;
  clearTimeout(releaseFallbackTimer);

  const cleaned = cleanInputText(rawTranscript);
  if (!cleaned) {
    statusBar.textContent = 'Chưa nghe rõ lời nói — hãy nhấn giữ nút micro và nói';
    return;
  }

  const isViToForeign = mode === 'vi';
  const sourceLang = isViToForeign ? 'vi-VN' : targetLangSelect.value;
  const destLang = isViToForeign ? targetLangSelect.value : 'vi-VN';

  statusBar.textContent = 'Đang dịch sang đầu bên kia...';

  if (isViToForeign) {
    lastViText = cleaned;
    viOutput.textContent = cleaned;
    const translated = await translateText(cleaned, sourceLang, destLang);
    lastForeignText = translated;
    foreignOutput.textContent = translated;
    speakText(translated, destLang, replayForeignBtn);
  } else {
    lastForeignText = cleaned;
    foreignOutput.textContent = cleaned;
    const translated = await translateText(cleaned, sourceLang, destLang);
    lastViText = translated;
    viOutput.textContent = translated;
    speakText(translated, destLang, replayViBtn);
  }
}

function holdMicStart(mode, btn) {
  if (!SpeechRecognition) {
    alert('Trình duyệt chưa hỗ trợ nhận diện giọng nói. Hãy dùng Chrome hoặc Safari.');
    return;
  }
  if (!navigator.onLine) {
    statusBar.textContent = '🟠 Mất mạng: Hãy dùng các nút câu nhanh bên dưới';
    return;
  }
  if (isHolding) return;

  stopAllAudio();
  clearTimeout(releaseFallbackTimer);

  isHolding = true;
  hasProcessedCurrentHold = false;
  activeMode = mode;
  latestTranscript = '';
  btn.classList.add('holding');

  const listenLang = mode === 'vi' ? 'vi-VN' : targetLangSelect.value;
  const recognition = new SpeechRecognition();
  recognition.lang = listenLang;
  recognition.interimResults = true;
  recognition.continuous = true;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    statusBar.textContent = mode === 'vi'
      ? '🎙️ Đang giữ: Nói tiếng Việt (thả tay để dịch)...'
      : '🎙️ Holding: Speak now (release to translate)...';
  };

  recognition.onresult = (event) => {
    let combined = '';
    for (let i = 0; i < event.results.length; i++) {
      combined += event.results[i][0].transcript + ' ';
    }
    latestTranscript = combined.trim();
    if (latestTranscript) {
      if (mode === 'vi') {
        viOutput.textContent = latestTranscript;
      } else {
        foreignOutput.textContent = latestTranscript;
      }
    }
  };

  recognition.onerror = (event) => {
    if (event.error !== 'aborted') {
      statusBar.textContent = `Lỗi mic: ${event.error}`;
    }
  };

  recognition.onend = () => {
    const transcriptSnap = latestTranscript;
    const modeSnap = activeMode;
    activeRecognition = null;

    if (!isHolding && !hasProcessedCurrentHold) {
      activeMode = null;
      processSpokenResult(modeSnap, transcriptSnap);
    }
  };

  activeRecognition = recognition;
  try {
    recognition.start();
  } catch (_) {
    isHolding = false;
    btn.classList.remove('holding');
  }
}

function holdMicRelease(btn) {
  if (!isHolding) return;
  isHolding = false;
  btn.classList.remove('holding');
  statusBar.textContent = 'Đã thả tay — Đang chốt câu và dịch...';

  const modeSnap = activeMode;
  const transcriptSnap = latestTranscript;

  if (activeRecognition) {
    try {
      activeRecognition.stop();
    } catch (_) {}
  }

  // Dự phòng: nếu trình duyệt không gọi onend kịp sau khi thả tay thì tự xử lý sau 350ms
  releaseFallbackTimer = setTimeout(() => {
    if (!hasProcessedCurrentHold && modeSnap) {
      const finalText = latestTranscript || transcriptSnap;
      activeMode = null;
      processSpokenResult(modeSnap, finalText);
    }
  }, 350);
}

function bindHoldMic(btn, mode) {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
    holdMicStart(mode, btn);
  });

  btn.addEventListener('pointerup', (e) => {
    e.preventDefault();
    holdMicRelease(btn);
  });

  btn.addEventListener('pointercancel', (e) => {
    e.preventDefault();
    holdMicRelease(btn);
  });

  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}

bindHoldMic(viMicBtn, 'vi');
bindHoldMic(foreignMicBtn, 'foreign');

replayViBtn.addEventListener('click', () => {
  const textToSpeak = lastViText || viOutput.textContent;
  speakText(textToSpeak, 'vi-VN', replayViBtn);
});

replayForeignBtn.addEventListener('click', () => {
  const textToSpeak = lastForeignText || foreignOutput.textContent;
  speakText(textToSpeak, targetLangSelect.value, replayForeignBtn);
});

document.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const key = chip.dataset.key;
    const targetLang = targetLangSelect.value;
    const langShort = targetLang.split('-')[0];
    const phraseObj = OFFLINE_PHRASES[key];

    if (!phraseObj) return;
    lastViText = phraseObj.vi;
    lastForeignText = phraseObj[langShort] || phraseObj.en;

    viOutput.textContent = lastViText;
    foreignOutput.textContent = lastForeignText;
    speakText(lastForeignText, targetLang, replayForeignBtn);
  });
});
