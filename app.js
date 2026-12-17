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
let speechTimer = null;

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

// Làm nóng danh sách voices để tránh lỗi không phát tiếng lần đầu
if ('speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

function pickBestVoice(langCode) {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const exactLower = langCode.toLowerCase();
  const baseLang = langCode.split('-')[0].toLowerCase();

  return (
    voices.find(v => v.lang.toLowerCase() === exactLower && v.localService) ||
    voices.find(v => v.lang.toLowerCase() === exactLower) ||
    voices.find(v => v.lang.toLowerCase().startsWith(baseLang) && v.localService) ||
    voices.find(v => v.lang.toLowerCase().startsWith(baseLang)) ||
    null
  );
}

function setReplayActive(btn, active) {
  replayViBtn.classList.toggle('speaking', btn === replayViBtn && active);
  replayForeignBtn.classList.toggle('speaking', btn === replayForeignBtn && active);
}

// Hàm phát loa ổn định (khắc phục lỗi cancel + async voices)
function speakText(text, langCode, indicatorBtn = null) {
  const cleanSpeak = (text || '').trim();
  if (!cleanSpeak || cleanSpeak.startsWith('[')) {
    statusBar.textContent = 'Không có nội dung hợp lệ để phát loa';
    return;
  }

  if (!('speechSynthesis' in window)) {
    statusBar.textContent = 'Trình duyệt không hỗ trợ đọc thành tiếng';
    return;
  }

  clearTimeout(speechTimer);
  try {
    window.speechSynthesis.cancel();
  } catch (_) {}

  // Chờ 60ms sau cancel để Chrome/Safari/Android không nuốt câu nói
  speechTimer = setTimeout(() => {
    const utterance = new SpeechSynthesisUtterance(cleanSpeak);
    utterance.lang = langCode;
    utterance.rate = 0.95;
    utterance.volume = 1;

    const voice = pickBestVoice(langCode);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }

    utterance.onstart = () => {
      setReplayActive(indicatorBtn, true);
      statusBar.textContent = `🔊 Đang phát (${utterance.lang})...`;
    };

    utterance.onend = () => {
      setReplayActive(indicatorBtn, false);
      updateNetworkStatus();
    };

    utterance.onerror = (e) => {
      setReplayActive(indicatorBtn, false);
      if (e.error !== 'interrupted') {
        statusBar.textContent = `⚠️ Không phát được âm thanh (${e.error || 'thử bấm lại 🔊'})`;
      }
    };

    try {
      window.speechSynthesis.resume();
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      setReplayActive(indicatorBtn, false);
      statusBar.textContent = '⚠️ Lỗi phát loa trên thiết bị này';
    }
  }, 60);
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
  } catch (err) {
    return '[Lỗi mạng yếu - thử lại sau]';
  }
}

async function processSpokenResult(mode, rawTranscript) {
  const cleaned = cleanInputText(rawTranscript);
  if (!cleaned) {
    statusBar.textContent = 'Chưa nghe rõ lời nói — hãy nhấn giữ lại';
    return;
  }

  const isViToForeign = mode === 'vi';
  const sourceLang = isViToForeign ? 'vi-VN' : targetLangSelect.value;
  const destLang = isViToForeign ? targetLangSelect.value : 'vi-VN';

  statusBar.textContent = 'Đang dịch...';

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

// Bắt đầu ghi âm khi NHẤN GIỮ nút micro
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

  // Dừng loa nếu đang đọc
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }

  isHolding = true;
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
    if (mode === 'vi') {
      viOutput.textContent = latestTranscript || 'Đang nghe...';
    } else {
      foreignOutput.textContent = latestTranscript || 'Listening...';
    }
  };

  recognition.onerror = (event) => {
    if (event.error !== 'aborted') {
      statusBar.textContent = `Lỗi mic: ${event.error}`;
    }
  };

  recognition.onend = () => {
    const transcriptToProcess = latestTranscript;
    const modeToProcess = activeMode;
    activeRecognition = null;
    activeMode = null;

    if (!isHolding && transcriptToProcess) {
      processSpokenResult(modeToProcess, transcriptToProcess);
    } else if (!isHolding) {
      updateNetworkStatus();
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

// Kết thúc ghi âm và dịch khi THẢ TAY khỏi nút micro
function holdMicRelease(btn) {
  if (!isHolding) return;
  isHolding = false;
  btn.classList.remove('holding');
  statusBar.textContent = 'Đã thả tay — Đang chốt câu...';

  if (activeRecognition) {
    try {
      activeRecognition.stop();
    } catch (_) {}
  } else if (latestTranscript && activeMode) {
    const t = latestTranscript;
    const m = activeMode;
    activeMode = null;
    processSpokenResult(m, t);
  }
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

// Nút loa: luôn đọc lại nội dung tương ứng của từng đầu
replayViBtn.addEventListener('click', () => {
  const textToSpeak = lastViText || viOutput.textContent;
  speakText(textToSpeak, 'vi-VN', replayViBtn);
});

replayForeignBtn.addEventListener('click', () => {
  const textToSpeak = lastForeignText || foreignOutput.textContent;
  speakText(textToSpeak, targetLangSelect.value, replayForeignBtn);
});

// Câu nhanh Offline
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
