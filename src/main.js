import VapiMod from '@vapi-ai/web';
const Vapi = VapiMod.default || VapiMod;
// Публічний ключ: дозволяє лише дзвінок цьому демо-боту
const KEY = '09dfd6db-b038-4f3b-b75d-9f510ac5e17c';
const BOT = 'eb4445cf-18fb-412c-9b10-bf7471b84034';
const $ = id => document.getElementById(id);
const btn = $('call'), say = $('status'), help = $('help');
let vapi, state = 'idle', timer, stuck, t0, heard = false;

const ua = navigator.userAgent;
const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const inApp = /Instagram|FBAN|FBAV|Telegram|Line\/|; wv\)/.test(ua) || !!window.TelegramWebviewProxy || (ios && !/Safari\//.test(ua));
const android = /Android/.test(ua);
if (inApp) { // посилання часто відкривають просто в Telegram
  $('app').hidden = false;
  $('appname').textContent = ios ? 'Safari' : 'Chrome';
  if (android) {
    $('open').hidden = false;
    $('open').href = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`;
  }
}

function set(s, text) {
  state = s; btn.dataset.s = s; say.textContent = text;
  btn.disabled = s === 'wait';
  $('label').textContent = { idle: 'Подзвонити', wait: 'Зачекайте', live: 'Завершити' }[s];
}
function mic(kind) {
  const steps = kind === 'none'
    ? ['Мікрофон не знайдено. Підключіть його або відкрийте сторінку з телефону.']
    : inApp ? ['Сторінку відкрито всередині іншої програми, мікрофон там може не працювати.',
        ios ? 'Скопіюйте посилання й відкрийте його в Safari.' : 'Скопіюйте посилання й відкрийте його в Chrome.']
    : ios ? ['Натисніть значок ліворуч від адреси сайту внизу екрана.', 'Відкрийте налаштування вебсайту й поставте «Мікрофон: Дозволити».',
        'Оновіть сторінку й натисніть «Подзвонити».', 'Не допомогло? Параметри телефону, Safari, Мікрофон: виберіть «Дозволити».']
    : ['Натисніть значок ліворуч від адреси сайту.', 'Увімкніть «Мікрофон» і оновіть сторінку.', 'Натисніть «Подзвонити» ще раз.'];
  $('steps').replaceChildren(...steps.map(s => Object.assign(document.createElement('li'), { textContent: s })));
  help.hidden = false;
}
function done(text) { clearInterval(timer); clearTimeout(stuck); set('idle', text); }

async function start() {
  help.hidden = true; heard = false;
  set('wait', 'Дозвольте доступ до мікрофона');
  if (!navigator.mediaDevices?.getUserMedia) { mic(); return done('Цей браузер не дає доступу до мікрофона'); }
  // деякі вбудовані браузери не показують запиту й не відповідають
  const slow = setTimeout(() => { mic(); done('Немає відповіді від мікрофона'); }, 30000);
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach(t => t.stop());
    clearTimeout(slow);
    if (state !== 'wait') return;
  } catch (e) {
    clearTimeout(slow);
    if (state !== 'wait') return;
    mic(e.name === 'NotFoundError' ? 'none' : ''); return done('Немає доступу до мікрофона');
  }
  set('wait', 'З’єдную');
  if (!vapi) {
    vapi = new Vapi(KEY);
    vapi.on('call-start', () => {
      clearTimeout(stuck); t0 = Date.now(); set('live', 'Говоріть, Софія слухає');
      timer = setInterval(() => {
        const n = Math.floor((Date.now() - t0) / 1000);
        say.textContent = `Розмова ${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
        if (n === 15 && !heard) mic();
      }, 1000);
    });
    vapi.on('message', m => { if (m.type === 'transcript' && m.role === 'user') { heard = true; help.hidden = true; } });
    vapi.on('call-end', () => done('Дзвінок завершено'));
    vapi.on('error', () => { if (state !== 'idle') { vapi.stop(); done('Не вдалося з’єднатися. Спробуйте ще раз'); } });
  }
  stuck = setTimeout(() => { if (state === 'wait') { vapi.stop(); done('Не вдалося з’єднатися. Перевірте інтернет або вимкніть VPN'); } }, 30000);
  try { if (!await vapi.start(BOT) && state === 'wait') done('Не вдалося з’єднатися. Спробуйте ще раз'); }
  catch { done('Не вдалося з’єднатися. Спробуйте ще раз'); }
}
btn.onclick = () => state === 'live' ? vapi.stop() : start();
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(location.href); $('copy').textContent = 'Скопійовано'; }
  catch { $('copy').textContent = location.href; }
};
