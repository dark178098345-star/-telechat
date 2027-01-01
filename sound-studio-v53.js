/* TELECHAT SOUND STUDIO V53 — selectable lightweight synthesized sounds */
(() => {
  'use strict';

  const STORAGE_KEY = 'telechat.sound-studio.v53';
  const DEFAULTS = { call: 'harbor', send: 'lift', incoming: 'dew' };
  // A rounded fundamental and a quieter, shorter overtone. No sample downloads.
  const bell = (f, at, d, g, partial = 2) => [
    { f, at, d, g, attack: .012 },
    { f: f * partial, at, d: d * .48, g: g * .17, attack: .006 }
  ];
  const glide = (f, to, at, d, g) => ({ f, to, at, d, g, attack: .009 });
  const PRESETS = {
    call: [
      { id: 'harbor', name: 'Гавань', period: 3000, notes: [
        ...bell(330, 0, .84, .042), ...bell(494, .21, .78, .037),
        ...bell(587, .48, .9, .032), ...bell(440, 1.04, .92, .037)
      ] },
      { id: 'opal', name: 'Опал', period: 2600, notes: [
        ...bell(523, 0, .46, .038, 2.4), ...bell(784, .14, .6, .032, 2.4),
        ...bell(659, .62, .5, .034, 2.4), ...bell(523, .81, .82, .028, 2.4)
      ] },
      { id: 'swell', name: 'Прибой', period: 3200, notes: [
        { f: 277, to: 294, at: 0, d: 1.12, g: .044, attack: .08 },
        { f: 415, to: 440, at: .08, d: .92, g: .026, attack: .09 },
        { f: 330, to: 370, at: .96, d: 1.2, g: .042, attack: .08 },
        { f: 494, to: 554, at: 1.04, d: 1.05, g: .027, attack: .09 }
      ] },
      { id: 'wood', name: 'Бамбук', period: 2200, notes: [
        ...bell(392, 0, .3, .052, 3), ...bell(587, .17, .26, .042, 3),
        ...bell(494, .36, .31, .044, 3), ...bell(330, .78, .53, .047, 3)
      ] },
      { id: 'echo', name: 'Эхо', period: 2650, notes: [
        ...[0, .42, .84].flatMap((at, i) => [
          glide(420, 490, at, .33, .048 * .68 ** i),
          glide(630, 735, at + .11, .39, .038 * .68 ** i)
        ])
      ] },
      { id: 'dawn', name: 'Рассвет', period: 3400, notes: [
        ...bell(262, 0, 1.1, .042), ...bell(392, .28, .88, .037),
        ...bell(494, .52, .84, .032), ...bell(659, .78, .74, .03),
        ...bell(587, 1.26, 1.1, .034), ...bell(294, 1.26, 1.16, .024)
      ] },
      { id: 'orbit', name: 'Орбита', notes: [
        { f: 392, to: 440, at: 0, d: .24, g: .038, type: 'sine' },
        { f: 494, to: 554, at: .16, d: .28, g: .033, type: 'sine' },
        { f: 659, to: 740, at: .34, d: .3, g: .027, type: 'sine' }
      ] },
      { id: 'comet', name: 'Комета', notes: [
        { f: 740, to: 520, at: 0, d: .22, g: .036, type: 'triangle' },
        { f: 880, to: 660, at: .25, d: .25, g: .03, type: 'sine' }
      ] },
      { id: 'classic', name: 'Классика', notes: [
        { f: 440, at: 0, d: .2, g: .043, type: 'sine' },
        { f: 520, at: .25, d: .22, g: .043, type: 'sine' }
      ] },
      { id: 'none', name: 'Без звука', notes: [] }
    ],
    send: [
      { id: 'lift', name: 'Взлёт', notes: [
        glide(620, 990, 0, .14, .034), glide(830, 1220, .046, .12, .016)
      ] },
      { id: 'silk', name: 'Шёлк', notes: [glide(350, 570, 0, .19, .037)] },
      { id: 'tap', name: 'Стучок', notes: [...bell(440, 0, .105, .046, 2.7)] },
      { id: 'wing', name: 'Крыло', notes: [
        glide(490, 365, 0, .082, .031), glide(600, 860, .052, .16, .032)
      ] },
      { id: 'pearl', name: 'Жемчуг', notes: [
        ...bell(587, 0, .12, .034), ...bell(880, .064, .19, .026)
      ] },
      { id: 'puff', name: 'Пух', notes: [glide(520, 236, 0, .125, .041)] },
      { id: 'soft', name: 'Мягкий', notes: [
        { f: 620, to: 700, at: 0, d: .1, g: .038, type: 'sine' },
        { f: 920, to: 1040, at: .065, d: .16, g: .047, type: 'sine' }
      ] },
      { id: 'drop', name: 'Капля', notes: [
        { f: 1080, to: 680, at: 0, d: .2, g: .044, type: 'sine' }
      ] },
      { id: 'spark', name: 'Искра', notes: [
        { f: 760, at: 0, d: .075, g: .035, type: 'triangle' },
        { f: 1120, at: .055, d: .12, g: .039, type: 'sine' },
        { f: 1420, at: .12, d: .1, g: .023, type: 'sine' }
      ] },
      { id: 'none', name: 'Без звука', notes: [] }
    ],
    incoming: [
      { id: 'dew', name: 'Роса', notes: [
        ...bell(660, 0, .32, .043), ...bell(880, .105, .43, .033)
      ] },
      { id: 'velvet', name: 'Бархат', notes: [
        ...bell(392, 0, .47, .043), ...bell(494, .084, .51, .027)
      ] },
      { id: 'glass', name: 'Хрусталь', notes: [...bell(988, 0, .56, .034, 2.48)] },
      { id: 'ripple', name: 'Волна', notes: [
        glide(690, 440, 0, .27, .038), glide(490, 660, .125, .34, .035)
      ] },
      { id: 'lark', name: 'Щебет', notes: [
        glide(750, 1140, 0, .12, .029), glide(840, 1260, .118, .17, .03)
      ] },
      { id: 'amber', name: 'Янтарь', notes: [
        ...bell(554, 0, .29, .038, 3), ...bell(415, .15, .4, .043, 3)
      ] },
      { id: 'cosmos', name: 'Космос', notes: [
        { f: 660, to: 720, at: 0, d: .16, g: .05, type: 'sine' },
        { f: 940, to: 1040, at: .115, d: .24, g: .045, type: 'sine' }
      ] },
      { id: 'bubble', name: 'Капля', notes: [
        { f: 560, to: 820, at: 0, d: .15, g: .046, type: 'sine' },
        { f: 980, to: 760, at: .11, d: .2, g: .032, type: 'sine' }
      ] },
      { id: 'pulse', name: 'Пульс', notes: [
        { f: 430, at: 0, d: .1, g: .042, type: 'triangle' },
        { f: 640, at: .14, d: .17, g: .042, type: 'triangle' }
      ] },
      { id: 'none', name: 'Без звука', notes: [] }
    ]
  };

  let settings = readSettings();
  let audioContext = null;
  const lastPlay = { call: -Infinity, send: -Infinity, incoming: -Infinity };
  const voices = new Set();

  function readSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        call: validPreset('call', saved.call) ? saved.call : DEFAULTS.call,
        send: validPreset('send', saved.send) ? saved.send : DEFAULTS.send,
        incoming: validPreset('incoming', saved.incoming) ? saved.incoming : DEFAULTS.incoming
      };
    } catch (error) {
      return { ...DEFAULTS };
    }
  }

  function validPreset(category, id) {
    return !!PRESETS[category]?.some(item => item.id === id);
  }

  function saveSettings() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch (error) {}
  }

  function soundsEnabled() {
    const toggle = document.getElementById('sound-toggle');
    return !toggle || toggle.checked;
  }

  function contextV53() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioContext || audioContext.state === 'closed') audioContext = new AudioContextClass();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    return audioContext;
  }

  function stop(category) {
    for (const voice of voices) {
      if (category && voice.category !== category) continue;
      const time = voice.context.currentTime;
      const level = voice.output.gain;
      level.setValueAtTime(1, time);
      level.exponentialRampToValueAtTime(.0001, time + .015);
      for (const oscillator of voice.sources) oscillator.stop(time + .016);
      voices.delete(voice);
    }
  }

  function scheduleNote(voice, note) {
    const { context } = voice;
    const start = voice.start + Number(note.at || 0);
    const duration = Math.max(.045, Number(note.d || .15));
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = note.type || 'sine';
    oscillator.frequency.setValueAtTime(Number(note.f || 440), start);
    if (note.to) oscillator.frequency.exponentialRampToValueAtTime(Number(note.to), start + duration);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(.001, Number(note.g || .035)), start + Math.min(note.attack || .022, duration / 3));
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(voice.output);
    voice.sources.add(oscillator);
    oscillator.start(start);
    oscillator.stop(start + duration + .025);
    oscillator.addEventListener('ended', () => {
      voice.sources.delete(oscillator);
      if (!voice.sources.size) {
        voices.delete(voice);
        voice.output.disconnect();
      }
      try { oscillator.disconnect(); gain.disconnect(); } catch (error) {}
    }, { once: true });
  }

  function play(category, options = {}) {
    if (!PRESETS[category]) return false;
    if (!options.preview && category !== 'call' && window.telechatComfortV167?.isQuiet()) return false;
    if (!options.preview && !soundsEnabled()) return false;
    const now = performance.now();
    const throttle = category === 'incoming' ? 240 : category === 'send' ? 90 : 160;
    if (!options.preview && now - lastPlay[category] < throttle) return false;
    if (options.preview) stop('preview');
    const chatKey = typeof options.chatKey === 'string' ? options.chatKey : '';
    const override = category === 'incoming' && chatKey ? window.exstraChatPreferencesV181?.soundFor(chatKey) : '';
    const preset = PRESETS[category].find(item => item.id === (override || settings[category])) || PRESETS[category][0];
    if (!preset.notes.length) return false;
    try {
      const context = contextV53();
      if (!context) return false;
      if (!options.preview) {
        lastPlay[category] = now;
        stop(category);
      }
      const voice = { category: options.preview ? 'preview' : category, context,
        output: context.createGain(), start: context.currentTime + .012, sources: new Set() };
      voice.output.connect(context.destination);
      voices.add(voice);
      preset.notes.forEach(note => scheduleNote(voice, note));
      return true;
    } catch (error) {
      return false;
    }
  }

  function optionMarkup(category) {
    return PRESETS[category].map(preset =>
      `<option value="${preset.id}"${settings[category] === preset.id ? ' selected' : ''}>${preset.name}</option>`
    ).join('');
  }

  function soundRow(category, icon, title, note) {
    return `<div class="sound-choice-v53">
      <span class="sound-choice-icon-v53" aria-hidden="true">${icon}</span>
      <label class="sound-choice-copy-v53" for="sound-select-${category}-v53">
        <strong>${title}</strong><small>${note}</small>
      </label>
      <select class="sound-select-v53" id="sound-select-${category}-v53" data-sound-category-v53="${category}" aria-label="${title}">${optionMarkup(category)}</select>
      <button class="sound-preview-v53" type="button" data-sound-preview-v53="${category}" aria-label="Прослушать ${title.toLowerCase()}" title="Прослушать">▶</button>
    </div>`;
  }

  function refreshMutedState() {
    const studio = document.getElementById('sound-studio-v53');
    const enabled = soundsEnabled();
    if (!enabled) stop();
    if (studio) studio.classList.toggle('muted-v53', !enabled);
    const masterNote = document.getElementById('sound-master-note-v53');
    if (masterNote) masterNote.textContent = enabled ? 'Настрой каждый сигнал отдельно' : 'Все сигналы выключены';
  }

  function mountSettings() {
    const toggle = document.getElementById('sound-toggle');
    const masterRow = toggle?.closest('.setting-row');
    if (!toggle || !masterRow || document.getElementById('sound-studio-v53')) return;
    masterRow.classList.add('sound-master-row-v53');
    const label = masterRow.querySelector('.setting-label');
    const note = masterRow.querySelector('.setting-note');
    if (label) label.textContent = 'Все звуки';
    if (note) { note.id = 'sound-master-note-v53'; note.textContent = 'Настрой каждый сигнал отдельно'; }
    const studio = document.createElement('div');
    studio.id = 'sound-studio-v53';
    studio.className = 'sound-studio-v53';
    studio.innerHTML =
      soundRow('call', '☎', 'Звонок', 'Входящие и исходящие') +
      soundRow('send', '➤', 'Отправка', 'Твоё сообщение') +
      soundRow('incoming', '✦', 'Входящие', 'Новое сообщение');
    masterRow.insertAdjacentElement('afterend', studio);

    studio.addEventListener('change', event => {
      const select = event.target.closest('[data-sound-category-v53]');
      if (!select) return;
      const category = select.dataset.soundCategoryV53;
      if (!validPreset(category, select.value)) return;
      settings[category] = select.value;
      saveSettings();
      play(category, { preview: true });
    });
    studio.addEventListener('click', event => {
      const button = event.target.closest('[data-sound-preview-v53]');
      if (!button) return;
      button.classList.remove('playing-v53');
      void button.offsetWidth;
      button.classList.add('playing-v53');
      play(button.dataset.soundPreviewV53, { preview: true });
      setTimeout(() => button.classList.remove('playing-v53'), 420);
    });
    toggle.addEventListener('change', refreshMutedState);
    // Unlock the same context that will later receive asynchronous events on mobile.
    const unlock = () => {
      if (!soundsEnabled()) return;
      try {
        const context = contextV53();
        if (!context) return;
        const silence = context.createBufferSource();
        silence.buffer = context.createBuffer(1, 1, context.sampleRate);
        silence.connect(context.destination);
        silence.start();
        document.removeEventListener('click', unlock, true);
      } catch (_) {}
    };
    document.addEventListener('click', unlock, true);
    refreshMutedState();
  }

  window.telechatPlaySoundV53 = play;
  window.telechatStopSoundV53 = stop;
  window.telechatRingPeriodV53 = () => PRESETS.call.find(item => item.id === settings.call)?.period || 1050;
  window.telechatIncomingSoundsV53 = Object.freeze(Object.fromEntries(PRESETS.incoming.map(item => [item.id, item.name])));
  window.telechatSoundSettingsV53 = () => ({ ...settings });
  try {
    playPing = (options = {}) => play('incoming', options);
    playSendSound = () => play('send');
  } catch (error) {}

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountSettings, { once: true });
  else mountSettings();
})();
