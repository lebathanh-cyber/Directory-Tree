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
let isListening = false;

// Đăng ký Service Worker để mở app Offline
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Theo dõi trạng thái mạng (Online / Offline)
function updateNetworkStatus() {
  if (navigator.onLine) {
    statusBar.style.background = '#1f2937';
    statusBar.textContent = '🟢 Sẵn sàng (Online - đã bật tiết kiệm 4G/5G)';
  } else {
    statusBar.style.background = '#b45309';
    statusBar.textContent = '🟠 Chế độ Offline (Dùng được các câu nhanh bên dưới)';
  }
}
window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);
updateNetworkStatus();

// Bộ từ điển câu giao tiếp nhanh chạy 100% OFFLINE (Không tốn 4G/5G)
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

// Xoay ngược nửa màn hình trên 180 độ
flipBtn.addEventListener('click', () => {
  foreignPanel.classList.toggle('flipped');
});

// Lưu/tải Cache dịch thuật để tiết kiệm 4G/5G
function getCacheKey(text, from, to) {
  return `tb_cache_${from}_${to}_${text.toLowerCase().trim()}`;
}

function cleanInputText(text) {
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^(ờ|à|ừm|kiểu như là)\s+/gi, '');
}

// Gọi API dịch nhẹ + Cache cục bộ (LocalStorage)
async function translateText(text, sourceLang, targetLang) {
  const from = sourceLang.split('-')[0];
  const to = targetLang.split('-')[0];
  const cacheKey = getCacheKey(text, from, to);

  // 1. Ưu tiên đọc từ bộ nhớ máy trước (0KB data 4G/5G)
  const cached = localStorage.getItem(cacheKey);
  if (cached) {
    statusBar.textContent = '⚡ Lấy từ bộ nhớ đệm (0KB 4G)';
    return cached;
  }

  // 2. Nếu mất mạng thì báo ngay
  if (!navigator.onLine) {
    return '[Không có mạng - hãy dùng các nút câu nhanh]';
  }

  // 3. Có mạng mới gọi API nhẹ
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to}`;
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (data && data.responseData && data.responseData.translatedText) {
      const translated = data.responseData.translatedText;
      localStorage.setItem(cacheKey, translated); // Lưu lại dùng cho lần sau
      return translated;
    }
    return text;
  } catch (err) {
    return '[Lỗi mạng yếu - thử lại sau]';
  }
}

// Phát ra loa bằng giọng đọc có sẵn trên máy (ưu tiên Offline voice)
function speakText(text, langCode) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = langCode;
  utterance.rate = 0.95;

  // Ưu tiên chọn giọng local (không tốn 4G/5G để stream âm thanh)
  const voices = window.speechSynthesis.getVoices();
  const localVoice = voices.find(v => v.lang.startsWith(langCode.split('-')[0]) && v.localService);
  if (localVoice) utterance.voice = localVoice;

  window.speechSynthesis.speak(utterance);
}

// Luồng Mic -> Lọc -> Dịch -> Loa
function startVoiceFlow(mode) {
  if (!SpeechRecognition) {
    alert('Trình duyệt chưa hỗ trợ nhận diện giọng nói. Hãy dùng Chrome hoặc Safari.');
    return;
  }
  if (!navigator.onLine) {
    statusBar.textContent = '🟠 Mất mạng: Mic không hoạt động, hãy bấm nút câu nhanh!';
    return;
  }
  if (isListening) return;

  const isViToForeign = mode === 'vi';
  const listenLang = isViToForeign ? 'vi-VN' : targetLangSelect.value;
  const speakLang = isViToForeign ? targetLangSelect.value : 'vi-VN';
  const activeBtn = isViToForeign ? viMicBtn : foreignMicBtn;

  const recognition = new SpeechRecognition();
  recognition.lang = listenLang;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    isListening = true;
    activeBtn.classList.add('listening');
    statusBar.textContent = isViToForeign ? 'Đang nghe tiếng Việt...' : 'Listening...';
  };

  recognition.onresult = async (event) => {
    const rawText = event.results[0][0].transcript;
    const cleaned = cleanInputText(rawText);
    statusBar.textContent = 'Đang dịch...';

    if (isViToForeign) {
      lastViText = cleaned;
      viOutput.textContent = cleaned;
      const translated = await translateText(cleaned, listenLang, speakLang);
      lastForeignText = translated;
      foreignOutput.textContent = translated;
      speakText(translated, speakLang);
    } else {
      lastForeignText = cleaned;
      foreignOutput.textContent = cleaned;
      const translated = await translateText(cleaned, listenLang, speakLang);
      lastViText = translated;
      viOutput.textContent = translated;
      speakText(translated, speakLang);
    }
  };

  recognition.onerror = (event) => {
    statusBar.textContent = `Lỗi mic: ${event.error}`;
  };

  recognition.onend = () => {
    isListening = false;
    activeBtn.classList.remove('listening');
  };

  recognition.start();
}

viMicBtn.addEventListener('click', () => startVoiceFlow('vi'));
foreignMicBtn.addEventListener('click', () => startVoiceFlow('foreign'));

replayViBtn.addEventListener('click', () => {
  if (lastViText) speakText(lastViText, 'vi-VN');
});

replayForeignBtn.addEventListener('click', () => {
  if (lastForeignText) speakText(lastForeignText, targetLangSelect.value);
});

// Nút câu giao tiếp nhanh: Chạy 100% OFFLINE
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
    speakText(lastForeignText, targetLang);
    statusBar.textContent = '⚡ Phát nhanh Offline (0KB 4G)';
  });
});
