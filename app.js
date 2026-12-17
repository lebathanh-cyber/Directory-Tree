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

// Xoay ngược nửa màn hình trên 180 độ cho người đối diện
flipBtn.addEventListener('click', () => {
  foreignPanel.classList.toggle('flipped');
});

// Bộ lọc làm sạch câu nói trước khi dịch
function cleanInputText(text) {
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^(ờ|à|ừm|kiểu như là)\s+/gi, '');
}

// Gọi API dịch thuật nhẹ (MyMemory API miễn phí, không cần key)
async function translateText(text, sourceLang, targetLang) {
  const from = sourceLang.split('-')[0];
  const to = targetLang.split('-')[0];
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to}`;

  try {
    const res = await fetch(url);
    const data = await res.json();
    if (data && data.responseData && data.responseData.translatedText) {
      return data.responseData.translatedText;
    }
    return text;
  } catch (err) {
    console.error('Translation error:', err);
    return '[Lỗi kết nối dịch thuật]';
  }
}

// Phát ra loa bằng Web Speech Synthesis
function speakText(text, langCode) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel(); // Dừng câu đang đọc cũ nếu có

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = langCode;
  utterance.rate = 0.95; // Tốc độ vừa phải, rõ chữ
  window.speechSynthesis.speak(utterance);
}

// Hàm xử lý luồng: Mic -> Lọc -> Dịch -> Loa
function startVoiceFlow(mode) {
  if (!SpeechRecognition) {
    alert('Trình duyệt của bạn chưa hỗ trợ nhận diện giọng nói. Vui lòng dùng Chrome hoặc Safari mới nhất.');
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

    statusBar.textContent = 'Sẵn sàng giao tiếp';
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

// Gán sự kiện nút bấm
viMicBtn.addEventListener('click', () => startVoiceFlow('vi'));
foreignMicBtn.addEventListener('click', () => startVoiceFlow('foreign'));

replayViBtn.addEventListener('click', () => {
  if (lastViText) speakText(lastViText, 'vi-VN');
});

replayForeignBtn.addEventListener('click', () => {
  if (lastForeignText) speakText(lastForeignText, targetLangSelect.value);
});

// Xử lý các câu giao tiếp nhanh
document.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', async () => {
    const text = chip.dataset.text;
    const targetLang = targetLangSelect.value;
    lastViText = text;
    viOutput.textContent = text;
    statusBar.textContent = 'Đang dịch...';

    const translated = await translateText(text, 'vi-VN', targetLang);
    lastForeignText = translated;
    foreignOutput.textContent = translated;
    speakText(translated, targetLang);
    statusBar.textContent = 'Sẵn sàng giao tiếp';
  });
});
