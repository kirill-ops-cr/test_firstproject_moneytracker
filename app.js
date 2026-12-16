/* ============================================================
   ПОТОК — финансовый трекер
   Чистый JavaScript без зависимостей. Данные — в localStorage.
   ============================================================ */
(() => {
  'use strict';

  /* ---------- Утилиты ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const pad2 = (n) => String(n).padStart(2, '0');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const uid = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const NBSP = '\u00A0';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const STORAGE_KEY = 'potok.finance.v1';
  const BALANCE_TABS = ['income', 'general', 'expense'];
  const THEME_META = { light: '#F3F0E8', dark: '#11120F' };

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }
  function safeColor(c) {
    return /^#[0-9a-fA-F]{6}$/.test(String(c || '')) ? String(c).toUpperCase() : '#9A988E';
  }

  /* ---------- Иконки ---------- */
  const ICON_PATHS = {
    settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9M4 12h4M12 12h8"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/><circle cx="10" cy="12" r="2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    arrowUpRight: '<path d="M7 17L17 7M9 7h8v8"/>',
    arrowDownLeft: '<path d="M17 7L7 17M15 17H7V9"/>',
    arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    trendUp: '<path d="M3 17l6-6 4 4 7-8"/><path d="M14 7h6v6"/>',
    trendDown: '<path d="M3 7l6 6 4-4 7 8"/><path d="M14 17h6v-6"/>',
    equal: '<path d="M5 9h14M5 15h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    pencil: '<path d="M4 20l4.2-1L19 8.2 15.8 5 5 15.8 4 20z"/><path d="M13.8 7l3.2 3.2"/>',
    trash: '<path d="M4 7h16M9 7V4.8h6V7M7 7l.8 12.2h8.4L17 7M10 11v4.5M14 11v4.5"/>',
    sparkles: '<path d="M12 3l1.6 4.6L18 9.2l-4.4 1.6L12 15.4l-1.6-4.6L6 9.2l4.4-1.6L12 3z"/><path d="M18.5 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="4"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/>',
    moon: '<path d="M19.5 14.2A8.2 8.2 0 1 1 9.8 4.5a6.6 6.6 0 0 0 9.7 9.7z"/>',
    piggy: '<path d="M11 17h3v2a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3a3.16 3.16 0 0 0 2-2h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1a5 5 0 0 0-2-4V3a4 4 0 0 0-3.2 1.6l-.3.4H11a6 6 0 0 0-6 6v1a5 5 0 0 0 2 4v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1z"/><path d="M16 10h.01"/><path d="M2 8v1a2 2 0 0 0 2 2h1"/>',
    chevronLeft: '<path d="M14.5 6l-6 6 6 6"/>',
    chevronRight: '<path d="M9.5 6l6 6-6 6"/>',
    chevronDown: '<path d="M6 9.5l6 6 6-6"/>',
    chevronUp: '<path d="M6 14.5l6-6 6 6"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="3.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="4"/><path d="M3 10h18M16 14.5h1.5"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>'
  };
  function icon(name, cls = '') {
    return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
  }
  function shapeIcon(shape) {
    const inner = shape === 'pie'
      ? '<circle cx="12" cy="12" r="8.4" stroke-width="2.2"/><path d="M12 12V3.6M12 12l7.3 4.2M12 12L4.7 16.2" stroke-width="2.2"/>'
      : shape === 'capsule'
        ? '<circle cx="12" cy="12" r="8.2" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="12 6"/>'
        : shape === 'bars'
          ? '<path d="M6.5 19v-5.5M12 19V5.5M17.5 19v-9" stroke-width="3.2"/>'
          : '<circle cx="12" cy="12" r="8.2" stroke-width="3.2" stroke-dasharray="36 16" transform="rotate(-80 12 12)"/>';
    return `<svg class="shape-ico" viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
  }

  /* ---------- Палитры и константы ---------- */
  const PALETTES = {
    forest: {
      name: 'Лес',
      income: ['#1F9D74', '#3D8BFF', '#F4B63F', '#8B6CF6', '#22B8A6'],
      expense: ['#FF6B57', '#F4B63F', '#3D8BFF', '#8B6CF6', '#27B5A3', '#F17BA4'],
      positive: '#1F9D74',
      negative: '#FF6B57'
    },
    sunset: {
      name: 'Закат',
      income: ['#E8508A', '#F59E0B', '#8B5CF6', '#FB7185', '#F97316'],
      expense: ['#FF7A59', '#F2B33D', '#9B5DE5', '#F15BB5', '#FF9E7A', '#E8508A'],
      positive: '#E8508A',
      negative: '#FF7A59'
    },
    ocean: {
      name: 'Океан',
      income: ['#0E9488', '#3B82F6', '#38BDF8', '#6366F1', '#14B8A6'],
      expense: ['#2563EB', '#0EA5E9', '#6366F1', '#14B8A6', '#22C55E', '#8B5CF6'],
      positive: '#0E9488',
      negative: '#2563EB'
    },
    berry: {
      name: 'Ягоды',
      income: ['#C026D3', '#8B5CF6', '#F43F5E', '#6366F1', '#EC4899'],
      expense: ['#7C3AED', '#DB2777', '#F43F5E', '#4F46E5', '#EC4899', '#A855F7'],
      positive: '#C026D3',
      negative: '#7C3AED'
    }
  };

  const GOAL_TINTS = [
    { name: 'Лайм', accent: '#CDEB5B' },
    { name: 'Лаванда', accent: '#B9A8FF' },
    { name: 'Персик', accent: '#FFB39E' },
    { name: 'Небо', accent: '#8CC8FF' },
    { name: 'Роза', accent: '#FF9EC4' },
    { name: 'Мята', accent: '#7FE0C0' }
  ];

  const GOAL_EMOJIS = ['✈️', '🏠', '🚗', '🎓', '💻', '📱', '🎁', '💍', '🛡️', '🎸', '🏋️', '🐶', '🌴', '👶', '💊', '🎨', '🎯', '☕'];
  const EXTRA_SWATCHES = ['#FF8A65', '#14B8A6', '#D8F36B', '#64748B'];

  const CURRENCIES = {
    BYN: { code: 'BYN', symbol: 'Br', prefix: false, label: 'Белорусский рубль' },
    USD: { code: 'USD', symbol: '$', prefix: true, label: 'Доллар США' },
    RUB: { code: 'RUB', symbol: '₽', prefix: false, label: 'Российский рубль' }
  };

  /* ---------- Курсы валют (open.er-api.com, без ключа и регистрации) ---------- */
  const RATES_KEY = 'potok.finance.rates.v1';
  const RATES_URLS = [
    'https://open.er-api.com/v6/latest/BYN',
    'https://api.exchangerate-api.com/v4/latest/BYN'
  ];
  const nfRate = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const nfRate4 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 4 });
  let ratesCache = readRatesCache();
  let ratesError = false;

  function readRatesCache() {
    try {
      const raw = localStorage.getItem(RATES_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !data.rates || typeof data.rates !== 'object') return null;
      const rates = { BYN: 1 };
      for (const code of Object.keys(CURRENCIES)) {
        if (code === 'BYN') continue;
        const v = Number(data.rates[code]);
        if (!(v > 0) || !Number.isFinite(v)) return null;
        rates[code] = v;
      }
      return {
        base: 'BYN',
        rates,
        updatedAt: Number(data.updatedAt) || 0,
        rateDate: Number(data.rateDate) || Number(data.updatedAt) || 0
      };
    } catch (err) {
      return null;
    }
  }

  function normalizeRatesPayload(payload) {
    if (!payload || typeof payload !== 'object') return null;
    if (payload.result && payload.result !== 'success') return null;
    const src = payload.rates || payload.conversion_rates;
    if (!src || typeof src !== 'object') return null;
    const rates = { BYN: 1 };
    for (const code of Object.keys(CURRENCIES)) {
      if (code === 'BYN') continue;
      const v = Number(src[code]);
      if (!(v > 0) || !Number.isFinite(v)) return null;
      rates[code] = v;
    }
    const now = Date.now();
    const apiDate = Number(payload.time_last_update_unix) * 1000
      || Number(payload.time_last_updated) * 1000
      || Date.parse(payload.time_last_update_utc || payload.date || '');
    const rateDate = Number.isFinite(apiDate) && apiDate > 0 ? apiDate : now;
    return { base: 'BYN', rates, updatedAt: now, rateDate };
  }

  function saveRatesCache(data) {
    ratesCache = data;
    ratesError = false;
    try { localStorage.setItem(RATES_KEY, JSON.stringify(data)); } catch (err) { /* ignore */ }
  }

  async function fetchExchangeRates() {
    let lastError = null;
    for (const url of RATES_URLS) {
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 9000) : null;
      try {
        const res = await fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = normalizeRatesPayload(await res.json());
        if (!data) throw new Error('Некорректный ответ сервиса курсов');
        saveRatesCache(data);
        return data;
      } catch (err) {
        lastError = err;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    ratesError = true;
    throw lastError || new Error('Курс недоступен');
  }

  function convertRate(fromCode, toCode, data = ratesCache) {
    if (fromCode === toCode) return 1;
    if (!data || !data.rates) return null;
    const fromRate = Number(data.rates[fromCode]);
    const toRate = Number(data.rates[toCode]);
    if (!(fromRate > 0) || !(toRate > 0)) return null;
    return toRate / fromRate;
  }

  function currencyRateText(loading = false) {
    if (loading) return 'Загружаю актуальный курс…';
    if (!ratesCache) {
      return ratesError
        ? 'Не удалось загрузить курс — проверьте интернет'
        : 'Курс загрузится из интернета при смене валюты';
    }
    const r = ratesCache.rates;
    const usdInByn = r.BYN / r.USD;
    const rub100InByn = (100 * r.BYN) / r.RUB;
    const date = ratesCache.rateDate ? new Date(ratesCache.rateDate).toLocaleDateString('ru-RU') : '';
    return `1 USD = ${nfRate.format(usdInByn)} Br · 100 RUB = ${nfRate.format(rub100InByn)} Br${date ? ` · курс на ${date}` : ''}`;
  }

  function convertAllAmounts(factor) {
    if (!(factor > 0) || Math.abs(factor - 1) < 1e-9) return;
    for (const t of state.transactions) {
      t.amount = Math.max(0.01, round2(t.amount * factor));
    }
    for (const g of state.goals) {
      g.target = Math.max(1, Math.round(g.target * factor));
      for (const d of g.deposits || []) {
        d.amount = Math.max(0.01, round2(d.amount * factor));
      }
    }
  }

  async function switchCurrency(code) {
    if (!CURRENCIES[code] || state.settings.currency === code) return;
    if (UI.currencyBusy) return;
    const from = state.settings.currency;
    const root = $('#sheetContent');
    const btn = $(`[data-action="set-currency"][data-currency="${code}"]`, root);
    const ctrl = $('.currency-control', root);
    const line = $('#currencyRate', root);
    UI.currencyBusy = code;
    if (ctrl) {
      ctrl.classList.add('is-busy');
      ctrl.setAttribute('aria-busy', 'true');
    }
    if (btn) btn.classList.add('is-loading');
    if (line && UI.sheet.kind === 'settings') line.textContent = currencyRateText(true);

    let data = null;
    let stale = false;
    try {
      data = await fetchExchangeRates();
    } catch (err) {
      data = ratesCache;
      stale = Boolean(data);
    }
    UI.currencyBusy = null;
    if (!data) {
      if (UI.sheet.kind === 'settings') {
        renderSheetContent({ preserveScroll: true, focusSelector: `[data-action="set-currency"][data-currency="${from}"]` });
      }
      showToast('Не удалось получить курс валют — проверьте интернет', { duration: 4200 });
      return;
    }

    const factor = convertRate(from, code, data);
    if (!(factor > 0)) {
      if (UI.sheet.kind === 'settings') {
        renderSheetContent({ preserveScroll: true, focusSelector: `[data-action="set-currency"][data-currency="${from}"]` });
      }
      showToast('Не удалось пересчитать суммы — попробуйте ещё раз', { duration: 3800 });
      return;
    }

    convertAllAmounts(factor);
    state.settings.currency = code;
    persist();
    renderAll({ animate: false, instantTrack: true });
    if (UI.sheet.kind === 'settings') {
      renderSheetContent({ preserveScroll: true, focusSelector: `[data-action="set-currency"][data-currency="${code}"]` });
    }
    const prefix = stale ? 'Нет связи — пересчитано по сохранённому курсу: ' : 'Суммы пересчитаны по курсу: ';
    showToast(`${prefix}1 ${from} = ${nfRate4.format(factor)} ${code}`, { duration: 4600 });
  }

  async function ensureRatesLoaded() {
    if (UI.ratesLoading || UI.currencyBusy) return;
    const fresh = ratesCache && Date.now() - ratesCache.updatedAt < 12 * 60 * 60 * 1000;
    if (fresh) return;
    UI.ratesLoading = true;
    const line = $('#currencyRate');
    if (line && UI.sheet.kind === 'settings') line.textContent = currencyRateText(true);
    try {
      await fetchExchangeRates();
    } catch (err) {
      /* Покажем сохранённый курс или сообщение об ошибке в строке курса. */
    } finally {
      UI.ratesLoading = false;
      if (UI.sheet.kind === 'settings' && !UI.currencyBusy) {
        const again = $('#currencyRate');
        if (again) again.textContent = currencyRateText();
      }
    }
  }

  /* ---------- Даты и форматирование ---------- */
  const MONTHS_NOM = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const MONTHS_PREP = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
  const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

  const nf0 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
  const nf2 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

  function fmtNum(n) {
    const v = Math.abs(n % 1) > 0.004 ? round2(n) : Math.round(n);
    return Math.abs(v % 1) > 0.004 ? nf2.format(v) : nf0.format(v);
  }
  function currencyInfo() {
    const key = state && state.settings ? state.settings.currency : 'BYN';
    return CURRENCIES[key] || CURRENCIES.BYN;
  }
  function moneySymbol() {
    return currencyInfo().symbol;
  }
  function quickAmounts() {
    const code = currencyInfo().code;
    if (code === 'USD') return [10, 25, 100];
    if (code === 'RUB') return [500, 1000, 5000];
    return [50, 100, 500];
  }
  function fmtMoney(n, signed = false) {
    const v = round2(Number(n) || 0);
    const neg = v < -0.004;
    const prefix = neg ? '−' : (signed && v > 0.004 ? '+' : '');
    const info = currencyInfo();
    const num = fmtNum(Math.abs(v));
    const value = info.prefix ? `${info.symbol}${num}` : `${num}${NBSP}${info.symbol}`;
    return `${prefix}${value}`;
  }
  function fmtCompact(n) {
    const v = Math.abs(Number(n) || 0);
    const trim = (s) => s.replace(/,0$/, '');
    if (v >= 100000) return `${trim((v / 1000).toFixed(0))}к`;
    if (v >= 10000) return `${trim((v / 1000).toFixed(1))}к`;
    return nf0.format(v);
  }
  function plural(n, one, few, many) {
    const n10 = Math.abs(n) % 10;
    const n100 = Math.abs(n) % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return few;
    return many;
  }
  function pctText(amount, total) {
    if (!(total > 0) || !(amount > 0)) return '0%';
    const p = (amount / total) * 100;
    if (amount >= total - 0.004) return '100%';
    if (p < 1) return '<1%';
    return `${Math.min(99, Math.round(p))}%`;
  }

  function toISO(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }
  function parseISO(iso) {
    const [y, m, d] = String(iso).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }
  function todayISO() { return toISO(new Date()); }
  function currentMonthKey() { const n = new Date(); return `${n.getFullYear()}-${pad2(n.getMonth() + 1)}`; }
  function addMonths(ym, delta) {
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
  }
  function daysInMonth(y, mIndex) { return new Date(y, mIndex + 1, 0).getDate(); }
  function monthTitle(ym) {
    const [y, m] = ym.split('-').map(Number);
    return `${MONTHS_NOM[m - 1]} ${y}`;
  }
  function monthIn(ym) {
    const [y, m] = ym.split('-').map(Number);
    const nowY = new Date().getFullYear();
    return `${MONTHS_GEN[m - 1]}${y !== nowY ? ` ${y}` : ''}`;
  }
  function monthPrep(ym) {
    const [y, m] = ym.split('-').map(Number);
    const nowY = new Date().getFullYear();
    return `${MONTHS_PREP[m - 1]}${y !== nowY ? ` ${y}` : ''}`;
  }
  function dateLabel(iso) {
    if (!iso) return '';
    const today = todayISO();
    if (iso === today) return 'Сегодня';
    const y = new Date();
    y.setDate(y.getDate() - 1);
    if (iso === toISO(y)) return 'Вчера';
    const d = parseISO(iso);
    return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : ''}`;
  }
  function dateFull(iso) {
    const d = parseISO(iso);
    return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()}`;
  }
  function parseAmount(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
    const clean = String(value ?? '').trim().replace(/\s+/g, '').replace(',', '.').replace(/[^\d.]/g, '');
    const n = Number.parseFloat(clean);
    return Number.isFinite(n) ? n : 0;
  }
  function sanitizeAmountInput(value) {
    let v = String(value ?? '').replace(/[^\d.,]/g, '');
    const sepIndex = v.search(/[.,]/);
    if (sepIndex === -1) return v.slice(0, 9);
    const intPart = v.slice(0, sepIndex).replace(/\D/g, '').slice(0, 9);
    const fracPart = v.slice(sepIndex + 1).replace(/\D/g, '').slice(0, 2);
    return `${intPart},${fracPart}`;
  }
  function amountToInput(n) {
    if (!Number.isFinite(n) || n <= 0) return '';
    return String(round2(n)).replace('.', ',');
  }
  function hexToRgba(hex, alpha) {
    const c = safeColor(hex);
    const r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  /* ---------- Состояние ---------- */
  function defaultSettings() {
    return { theme: 'light', palette: 'forest', shape: 'ring', thickness: 28, showPercents: true, currency: 'BYN' };
  }
  function defaultUi() {
    return { screen: 'balance', balanceTab: 'general', currentMonth: currentMonthKey(), lastTxType: 'expense' };
  }
  function freshState() {
    return {
      version: 1,
      transactions: [],
      sources: { income: [], expense: [] },
      goals: [],
      settings: defaultSettings(),
      ui: defaultUi()
    };
  }

  function seedState() {
    const settings = defaultSettings();
    const pal = PALETTES[settings.palette];
    const now = new Date();
    const cy = now.getFullYear(), cm = now.getMonth(), todayDay = now.getDate();
    const prevBase = new Date(cy, cm - 1, 1);
    const py = prevBase.getFullYear(), pm = prevBase.getMonth();
    const cur = (day) => toISO(new Date(cy, cm, clamp(day, 1, todayDay)));
    const prev = (day) => toISO(new Date(py, pm, clamp(day, 1, daysInMonth(py, pm))));

    const sources = {
      income: [
        { id: 'inc-salary', name: 'Зарплата', color: pal.income[0] },
        { id: 'inc-freelance', name: 'Фриланс', color: pal.income[1] },
        { id: 'inc-cashback', name: 'Кэшбэк', color: pal.income[2] },
        { id: 'inc-gifts', name: 'Подарки', color: pal.income[3] }
      ],
      expense: [
        { id: 'exp-home', name: 'Жильё', color: pal.expense[0] },
        { id: 'exp-food', name: 'Продукты', color: pal.expense[1] },
        { id: 'exp-transport', name: 'Транспорт', color: pal.expense[2] },
        { id: 'exp-fun', name: 'Развлечения', color: pal.expense[3] },
        { id: 'exp-health', name: 'Здоровье', color: pal.expense[4] },
        { id: 'exp-cafe', name: 'Кафе', color: pal.expense[5] }
      ]
    };

    const transactions = [];
    let n = 0;
    const add = (type, title, amount, date, sourceId) => {
      transactions.push({ id: `seed-tx-${++n}`, type, title, amount, date, sourceId, createdAt: 1700000000000 + n * 1000 });
    };

    // Текущий месяц — доходы
    add('income', 'Зарплата', 2350, cur(5), 'inc-salary');
    add('income', 'Фриланс: лендинг', 480, cur(9), 'inc-freelance');
    add('income', 'Кэшбэк по карте', 45, cur(13), 'inc-cashback');
    add('income', 'Подарок на день рождения', 120, cur(12), 'inc-gifts');
    // Текущий месяц — расходы
    add('expense', 'Аренда квартиры', 750, cur(3), 'exp-home');
    add('expense', 'Продукты на неделю', 160, cur(13), 'exp-food');
    add('expense', 'Метро и такси', 75, cur(14), 'exp-transport');
    add('expense', 'Кино и ужин', 120, cur(11), 'exp-fun');
    add('expense', 'Аптека', 35, cur(10), 'exp-health');
    add('expense', 'Кофейня', 28, cur(15), 'exp-cafe');
    add('expense', 'Продукты', 95, cur(9), 'exp-food');
    add('expense', 'Продукты', 60, cur(7), 'exp-food');
    // Прошлый месяц
    add('income', 'Зарплата', 2350, prev(5), 'inc-salary');
    add('income', 'Фриланс: лендинг', 400, prev(17), 'inc-freelance');
    add('income', 'Кэшбэк по карте', 35, prev(22), 'inc-cashback');
    add('income', 'Подарок на день рождения', 100, prev(11), 'inc-gifts');
    add('expense', 'Аренда квартиры', 750, prev(3), 'exp-home');
    add('expense', 'Продукты', 170, prev(7), 'exp-food');
    add('expense', 'Продукты', 120, prev(15), 'exp-food');
    add('expense', 'Продукты', 85, prev(23), 'exp-food');
    add('expense', 'Метро и такси', 65, prev(12), 'exp-transport');
    add('expense', 'Кино и ужин', 140, prev(20), 'exp-fun');
    add('expense', 'Аптека', 60, prev(9), 'exp-health');
    add('expense', 'Кофейня', 55, prev(18), 'exp-cafe');

    const relDate = (offset, day) => {
      const base = new Date(cy, cm + offset, 1);
      const y = base.getFullYear(), m = base.getMonth();
      const dd = offset === 0 ? clamp(day, 1, todayDay) : clamp(day, 1, daysInMonth(y, m));
      return toISO(new Date(y, m, dd));
    };
    let dn = 0;
    const goal = (id, name, emoji, target, tint, list) => ({
      id, name, emoji, target, tint, createdAt: 1700000000000 + (++dn) * 1000,
      deposits: list.map(([amount, offset, day]) => ({
        id: `seed-dep-${id}-${++dn}`,
        amount,
        date: relDate(offset, day),
        createdAt: 1700000000000 + dn * 1000
      }))
    });

    const goals = [
      goal('goal-trip', 'Отпуск к морю', '✈️', 3000, 0, [
        [120, 0, 2], [100, 0, 5], [160, 0, 9], [110, 0, 12],
        [160, -1, 4], [130, -1, 11], [200, -1, 18], [100, -1, 25],
        [150, -2, 3], [180, -2, 10], [130, -2, 17], [160, -2, 24]
      ]),
      goal('goal-safety', 'Подушка безопасности', '🛡️', 5000, 3, [
        [100, 0, 1], [70, 0, 6], [100, 0, 11], [85, 0, 14],
        [130, -1, 5], [100, -1, 15], [120, -1, 24],
        [170, -2, 2], [100, -2, 12], [70, -2, 22]
      ]),
      goal('goal-laptop', 'Новый ноутбук', '💻', 3000, 1, [
        [90, 0, 3], [140, 0, 8], [50, 0, 13],
        [100, -1, 6], [85, -1, 19],
        [100, -2, 9], [70, -2, 21]
      ])
    ];

    return {
      version: 1,
      transactions,
      sources,
      goals,
      settings,
      ui: defaultUi()
    };
  }

  function normalizeState(raw) {
    const base = freshState();
    if (!raw || typeof raw !== 'object') return base;
    const out = {
      ...base,
      ...raw,
      settings: { ...base.settings, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) },
      ui: { ...base.ui, ...(raw.ui && typeof raw.ui === 'object' ? raw.ui : {}) },
      sources: {
        income: Array.isArray(raw.sources && raw.sources.income) ? raw.sources.income : [],
        expense: Array.isArray(raw.sources && raw.sources.expense) ? raw.sources.expense : []
      },
      transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
      goals: Array.isArray(raw.goals) ? raw.goals : []
    };
    if (!['light', 'dark'].includes(out.settings.theme)) out.settings.theme = 'light';
    if (!PALETTES[out.settings.palette]) out.settings.palette = 'forest';
    if (!['ring', 'pie', 'capsule', 'bars'].includes(out.settings.shape)) out.settings.shape = 'ring';
    out.settings.thickness = clamp(Math.round(Number(out.settings.thickness) || 28), 16, 40);
    out.settings.showPercents = out.settings.showPercents !== false;
    if (!CURRENCIES[out.settings.currency]) out.settings.currency = 'BYN';

    for (const type of ['income', 'expense']) {
      out.sources[type] = out.sources[type]
        .filter((s) => s && typeof s.id === 'string')
        .map((s) => ({ id: s.id, name: String(s.name || 'Источник').slice(0, 30), color: safeColor(s.color) }));
    }
    out.transactions = out.transactions
      .filter((t) => t && typeof t === 'object' && (t.type === 'income' || t.type === 'expense'))
      .map((t, i) => ({
        id: String(t.id || `tx-${i}`),
        type: t.type,
        title: String(t.title || 'Операция').slice(0, 80),
        amount: Math.max(0, round2(Number(t.amount) || 0)),
        date: /^\d{4}-\d{2}-\d{2}$/.test(t.date) ? t.date : todayISO(),
        sourceId: String(t.sourceId || ''),
        createdAt: Number(t.createdAt) || (1700000000000 + i * 1000)
      }))
      .filter((t) => t.amount > 0);

    out.goals = out.goals
      .filter((g) => g && typeof g === 'object')
      .map((g, i) => ({
        id: String(g.id || `goal-${i}`),
        name: String(g.name || 'Копилка').slice(0, 50),
        emoji: String(g.emoji || '🎯').slice(0, 12),
        target: Math.max(1, round2(Number(g.target) || 1)),
        tint: clamp(Math.round(Number(g.tint) || 0), 0, GOAL_TINTS.length - 1),
        createdAt: Number(g.createdAt) || Date.now() + i,
        deposits: (Array.isArray(g.deposits) ? g.deposits : [])
          .filter((d) => d && Number(d.amount) > 0)
          .map((d, j) => ({
            id: String(d.id || `dep-${g.id || i}-${j}`),
            amount: round2(Number(d.amount)),
            date: /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : todayISO(),
            createdAt: Number(d.createdAt) || (1700000000000 + j * 1000)
          }))
      }));

    if (!['balance', 'savings'].includes(out.ui.screen)) out.ui.screen = 'balance';
    if (!BALANCE_TABS.includes(out.ui.balanceTab)) out.ui.balanceTab = 'general';
    if (!/^\d{4}-\d{2}$/.test(String(out.ui.currentMonth || ''))) out.ui.currentMonth = currentMonthKey();
    if (out.ui.currentMonth > currentMonthKey()) out.ui.currentMonth = currentMonthKey();
    if (!['income', 'expense'].includes(out.ui.lastTxType)) out.ui.lastTxType = 'expense';
    return out;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return seedState();
      return normalizeState(JSON.parse(raw));
    } catch (err) {
      return seedState();
    }
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      /* В приватном режиме или при переполнении просто работаем в памяти. */
    }
  }

  let state = loadState();
  const UI = {
    activeLegend: { income: null, expense: null },
    calMonths: {},
    expandedTx: { income: false, expense: false, general: false },
    lastTxType: state.ui.lastTxType || 'expense',
    scrollPos: { balance: 0, savings: 0 },
    txDraft: null,
    goalDraft: null,
    depositDraft: null,
    sourceDraft: null,
    settingsAddingSource: false,
    suppressClickUntil: 0,
    currencyBusy: null,
    ratesLoading: false,
    sheet: { kind: null, payload: null, opener: null, closeTimer: null, trigger: null },
    confirm: { resolve: null, opener: null, hideTimer: null },
    toast: { timer: null, action: null }
  };

  /* ---------- Тема и данные ---------- */
  function applyTheme() {
    const s = state.settings;
    const pal = PALETTES[s.palette] || PALETTES.forest;
    document.documentElement.dataset.theme = s.theme === 'dark' ? 'dark' : 'light';
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--income', pal.positive);
    rootStyle.setProperty('--expense', pal.negative);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_META[s.theme] || THEME_META.light);
  }

  function getSource(type, id) {
    const list = state.sources[type] || [];
    return list.find((s) => s.id === id) || { id, name: 'Без источника', color: '#9A988E' };
  }
  function sourceSwatches(type) {
    const pal = PALETTES[state.settings.palette] || PALETTES.forest;
    return Array.from(new Set([...(pal[type] || []), ...EXTRA_SWATCHES])).slice(0, 8);
  }
  function txSort(a, b) {
    return String(b.date).localeCompare(String(a.date)) || (Number(b.createdAt) - Number(a.createdAt));
  }
  function monthTransactions(ym) {
    return state.transactions.filter((t) => t.date.slice(0, 7) === ym).sort(txSort);
  }
  function totalBalance() {
    return round2(state.transactions.reduce((acc, t) => acc + (t.type === 'income' ? t.amount : -t.amount), 0));
  }
  function getMonthStats(ym) {
    const txs = monthTransactions(ym);
    const incomes = txs.filter((t) => t.type === 'income');
    const expenses = txs.filter((t) => t.type === 'expense');
    const sum = (list) => round2(list.reduce((acc, t) => acc + t.amount, 0));
    const group = (type, list) => {
      const map = new Map();
      for (const t of list) map.set(t.sourceId, (map.get(t.sourceId) || 0) + t.amount);
      return Array.from(map.entries())
        .map(([sourceId, amount]) => ({ source: getSource(type, sourceId), amount: round2(amount) }))
        .filter((it) => it.amount > 0)
        .sort((a, b) => b.amount - a.amount);
    };
    const totalIncome = sum(incomes);
    const totalExpense = sum(expenses);
    return {
      ym, txs, incomes, expenses, totalIncome, totalExpense,
      net: round2(totalIncome - totalExpense),
      incomeItems: group('income', incomes),
      expenseItems: group('expense', expenses),
      count: txs.length
    };
  }
  function goalTotals(goal) {
    const saved = round2((goal.deposits || []).reduce((acc, d) => acc + d.amount, 0));
    const target = Math.max(1, goal.target);
    const done = saved >= target;
    const rawPct = (saved / target) * 100;
    const pct = done ? 100 : Math.min(99, Math.floor(rawPct + 1e-9));
    return { saved, target, done, rawPct, pct, remaining: Math.max(0, round2(target - saved)) };
  }
  function goalTint(goal) {
    return GOAL_TINTS[clamp(Number(goal.tint) || 0, 0, GOAL_TINTS.length - 1)];
  }
  function getGoal(goalId) {
    return state.goals.find((g) => g.id === goalId) || null;
  }
  function calendarYM(goalId) {
    const real = currentMonthKey();
    const ym = UI.calMonths[goalId] || real;
    return ym > real ? real : ym;
  }

  /* ---------- Диаграммы (SVG) ---------- */
  const CHART = { cx: 110, cy: 110, ro: 98 };
  const coord = (n) => Number(n.toFixed(3));
  function polar(r, angleDeg) {
    const a = ((angleDeg - 90) * Math.PI) / 180;
    return [CHART.cx + r * Math.cos(a), CHART.cy + r * Math.sin(a)];
  }
  function annularPath(rOut, rIn, a0, a1) {
    const [x0, y0] = polar(rOut, a0);
    const [x1, y1] = polar(rOut, a1);
    const [x2, y2] = polar(rIn, a1);
    const [x3, y3] = polar(rIn, a0);
    const large = (a1 - a0) > 180 ? 1 : 0;
    return `M ${coord(x0)} ${coord(y0)} A ${rOut} ${rOut} 0 ${large} 1 ${coord(x1)} ${coord(y1)} L ${coord(x2)} ${coord(y2)} A ${rIn} ${rIn} 0 ${large} 0 ${coord(x3)} ${coord(y3)} Z`;
  }
  function chartThickness() {
    return clamp(Math.round(Number(state.settings.thickness) || 28), 16, 40);
  }
  function emptyRingSVG(t) {
    const r = CHART.ro - t / 2;
    return `<svg class="chart-svg" viewBox="0 0 220 220" aria-hidden="true">
      <circle cx="110" cy="110" r="${r}" fill="none" stroke="var(--chart-track)" stroke-width="${t}" stroke-linecap="round" stroke-dasharray="${(t * 0.42).toFixed(2)} ${(t * 0.95).toFixed(2)}"/>
    </svg>`;
  }
  const BARS = { top: 26, base: 196, left: 16, right: 204 };
  function barPath(x, y, w, h, r = w / 2) {
    const rr = Math.min(r, w / 2, h);
    const bottom = y + h;
    return `M ${coord(x)} ${coord(bottom)} V ${coord(y + rr)} Q ${coord(x)} ${coord(y)} ${coord(x + rr)} ${coord(y)} H ${coord(x + w - rr)} Q ${coord(x + w)} ${coord(y)} ${coord(x + w)} ${coord(y + rr)} V ${coord(bottom)} Z`;
  }
  function emptyBarsSVG() {
    const maxH = BARS.base - BARS.top;
    const ratios = [0.4, 0.72, 0.52];
    const barW = 32;
    const gap = 26;
    const totalW = ratios.length * barW + (ratios.length - 1) * gap;
    let x = 110 - totalW / 2;
    let out = '';
    for (const r of ratios) {
      const h = Math.max(10, Math.round(maxH * r));
      out += `<rect x="${coord(x)}" y="${coord(BARS.base - h)}" width="${barW}" height="${h}" rx="${barW / 2}" fill="var(--chart-track)"/>`;
      x += barW + gap;
    }
    return `<svg class="chart-svg" viewBox="0 0 220 220" aria-hidden="true">${out}</svg>`;
  }
  function sourceBarsInner(items) {
    const n = items.length;
    const max = Math.max(...items.map((it) => it.amount), 1);
    const maxH = BARS.base - BARS.top;
    const slot = (BARS.right - BARS.left) / n;
    const barW = Math.min(46, slot * 0.58);
    const withLabels = slot >= 40;
    let out = '';
    items.forEach((it, i) => {
      const x = BARS.left + slot * i + (slot - barW) / 2;
      const h = Math.max(3, (it.amount / max) * maxH);
      const y = BARS.base - h;
      out += `<rect x="${coord(x)}" y="${BARS.top}" width="${coord(barW)}" height="${coord(maxH)}" rx="${coord(barW / 2)}" fill="var(--chart-track)"/>`;
      out += `<path class="chart-seg" data-seg-key="${esc(it.source.id)}" d="${barPath(x, y, barW, h)}" fill="${safeColor(it.source.color)}"/>`;
      if (withLabels) {
        out += `<text x="${coord(x + barW / 2)}" y="${coord(y - 8)}" text-anchor="middle" font-size="9.5" font-weight="600" fill="var(--muted)">${esc(fmtCompact(it.amount))}</text>`;
      }
    });
    return out;
  }
  function generalBarsInner(stats) {
    const maxH = BARS.base - BARS.top;
    const max = Math.max(stats.totalIncome, stats.totalExpense, 1);
    const barW = 60;
    const gap = 24;
    const xs = [110 - gap / 2 - barW, 110 + gap / 2];
    const vals = [stats.totalIncome, stats.totalExpense];
    const colors = ['var(--income)', 'var(--expense)'];
    const names = ['Доходы', 'Расходы'];
    let out = '';
    vals.forEach((v, i) => {
      const x = xs[i];
      out += `<rect x="${coord(x)}" y="${BARS.top}" width="${barW}" height="${maxH}" rx="${barW / 2}" fill="var(--chart-track)"/>`;
      if (v > 0) {
        const h = Math.max(4, (v / max) * maxH);
        out += `<path class="chart-seg is-active-seg" d="${barPath(x, BARS.base - h, barW, h)}" fill="${colors[i]}"/>`;
      }
      out += `<text x="${coord(x + barW / 2)}" y="${BARS.base + 16}" text-anchor="middle" font-size="10" font-weight="600" fill="var(--muted)">${names[i]}</text>`;
    });
    return out;
  }
  function sourceChartSVG(items, type) {
    const shape = state.settings.shape;
    const t = chartThickness();
    const ro = CHART.ro;
    const total = items.reduce((acc, it) => acc + it.amount, 0);
    const aria = `${type === 'income' ? 'Доходы' : 'Расходы'} по источникам, всего ${fmtMoney(total).replace(/\u00A0/g, ' ')}`;
    if (!items.length || total <= 0) return shape === 'bars' ? emptyBarsSVG() : emptyRingSVG(t);
    let inner = '';

    if (shape === 'bars') {
      inner = sourceBarsInner(items);
    } else if (shape === 'pie') {
      if (items.length === 1) {
        const it = items[0];
        inner += `<circle class="chart-seg" data-seg-key="${esc(it.source.id)}" cx="110" cy="110" r="${ro}" fill="${safeColor(it.source.color)}"/>`;
      } else {
        let a = 0;
        for (const it of items) {
          const sweep = (it.amount / total) * 360;
          const pad = Math.min(1.25, sweep * 0.16);
          const a0 = a + pad, a1 = a + sweep - pad;
          a += sweep;
          const [x0, y0] = polar(ro, a0);
          const [x1, y1] = polar(ro, a1);
          const large = (a1 - a0) > 180 ? 1 : 0;
          inner += `<path class="chart-seg" data-seg-key="${esc(it.source.id)}" d="M ${CHART.cx} ${CHART.cy} L ${coord(x0)} ${coord(y0)} A ${ro} ${ro} 0 ${large} 1 ${coord(x1)} ${coord(y1)} Z" fill="${safeColor(it.source.color)}"/>`;
        }
      }
    } else if (shape === 'capsule') {
      const r = ro - t / 2;
      const C = 2 * Math.PI * r;
      inner += `<circle cx="110" cy="110" r="${r}" fill="none" stroke="var(--chart-track)" stroke-width="${t}"/>`;
      if (items.length === 1) {
        const it = items[0];
        inner += `<circle class="chart-seg" data-seg-key="${esc(it.source.id)}" cx="110" cy="110" r="${r}" fill="none" stroke="${safeColor(it.source.color)}" stroke-width="${t}"/>`;
      } else {
        let acc = 0;
        for (const it of items) {
          const arc = (it.amount / total) * C;
          const gap = Math.min(6, arc * 0.13);
          const dash = Math.max(0.6, arc - gap - t);
          const offset = -(acc + gap / 2 + t / 2);
          inner += `<circle class="chart-seg" data-seg-key="${esc(it.source.id)}" cx="110" cy="110" r="${r}" fill="none" stroke="${safeColor(it.source.color)}" stroke-width="${t}" stroke-linecap="round" stroke-dasharray="${dash.toFixed(2)} ${(C - dash).toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" transform="rotate(-90 110 110)"/>`;
          acc += arc;
        }
      }
    } else {
      const rMid = ro - t / 2;
      inner += `<circle cx="110" cy="110" r="${rMid}" fill="none" stroke="var(--chart-track)" stroke-width="${t}"/>`;
      if (items.length === 1) {
        const it = items[0];
        inner += `<circle class="chart-seg" data-seg-key="${esc(it.source.id)}" cx="110" cy="110" r="${rMid}" fill="none" stroke="${safeColor(it.source.color)}" stroke-width="${t}"/>`;
      } else {
        let a = 0;
        for (const it of items) {
          const sweep = (it.amount / total) * 360;
          const pad = Math.min(1.15, sweep * 0.15);
          const a0 = a + pad, a1 = a + sweep - pad;
          a += sweep;
          inner += `<path class="chart-seg" data-seg-key="${esc(it.source.id)}" d="${annularPath(ro, ro - t, a0, a1)}" fill="${safeColor(it.source.color)}"/>`;
        }
      }
    }

    return `<svg class="chart-svg" viewBox="0 0 220 220" role="img" aria-label="${esc(aria)}"><g class="${shape === 'bars' ? 'chart-bars' : 'chart-arcs'}">${inner}</g></svg>`;
  }

  function generalChartSVG(stats) {
    const t = chartThickness();
    const ro = CHART.ro;
    const shape = state.settings.shape;
    const empty = stats.totalIncome <= 0 && stats.totalExpense <= 0;
    if (shape === 'bars') {
      if (empty) return emptyBarsSVG();
      const aria = `Доходы ${fmtMoney(stats.totalIncome).replace(/\u00A0/g, ' ')}, расходы ${fmtMoney(stats.totalExpense).replace(/\u00A0/g, ' ')}`;
      return `<svg class="chart-svg" viewBox="0 0 220 220" role="img" aria-label="${esc(aria)}"><g class="chart-bars">${generalBarsInner(stats)}</g></svg>`;
    }
    if (empty) return emptyRingSVG(t);

    const winnerIsIncome = stats.totalIncome >= stats.totalExpense;
    const winner = winnerIsIncome ? stats.totalIncome : stats.totalExpense;
    const loser = winnerIsIncome ? stats.totalExpense : stats.totalIncome;
    const winColor = winnerIsIncome ? 'var(--income)' : 'var(--expense)';
    const loseColor = winnerIsIncome ? 'var(--expense)' : 'var(--income)';

    const innerBand = Math.max(7, Math.round(t * 0.35));
    const gap = Math.max(2.5, Math.round(t * 0.11));
    const outerBand = Math.max(4.5, t - innerBand - gap);
    const outerR = ro - outerBand / 2;
    const innerR = ro - outerBand - gap - innerBand / 2;

    let inner = `<circle data-role="winner-ring" cx="110" cy="110" r="${outerR}" fill="none" stroke="${winColor}" stroke-width="${outerBand}"/>`;
    inner += `<circle cx="110" cy="110" r="${innerR}" fill="none" stroke="var(--chart-track)" stroke-width="${innerBand}"/>`;
    if (loser > 0 && winner > 0) {
      const ratio = clamp(loser / winner, 0, 1);
      if (ratio >= 0.9995) {
        inner += `<circle data-role="loser-arc" cx="110" cy="110" r="${innerR}" fill="none" stroke="${loseColor}" stroke-width="${innerBand}"/>`;
      } else {
        const sweep = ratio * 360;
        const [x, y] = polar(innerR, sweep);
        const large = sweep > 180 ? 1 : 0;
        const cap = shape === 'capsule' ? 'round' : 'butt';
        inner += `<path data-role="loser-arc" d="M 110 ${coord(CHART.cy - innerR)} A ${innerR} ${innerR} 0 ${large} 1 ${coord(x)} ${coord(y)}" fill="none" stroke="${loseColor}" stroke-width="${innerBand}" stroke-linecap="${cap}"/>`;
      }
    }
    const aria = `Сравнение доходов и расходов: доходы ${fmtMoney(stats.totalIncome).replace(/\u00A0/g, ' ')}, расходы ${fmtMoney(stats.totalExpense).replace(/\u00A0/g, ' ')}`;
    return `<svg class="chart-svg" viewBox="0 0 220 220" role="img" aria-label="${esc(aria)}"><g class="chart-arcs">${inner}</g></svg>`;
  }

  function valueSizeClass(text) {
    return String(text).length > 9 ? 'ci-value--sm' : '';
  }
  function sourceInfoHTML(type, activeKey, items, total, kind) {
    const active = activeKey ? items.find((it) => it.source.id === activeKey) : null;
    const word = type === 'income' ? 'доходов' : 'расходов';
    if (kind === 'caption') {
      if (active) {
        return `<strong>${fmtMoney(active.amount)}</strong><span>${esc(active.source.name)} · ${pctText(active.amount, total)}</span>`;
      }
      return `<strong>${fmtMoney(total)}</strong><span>${items.length} ${plural(items.length, 'источник', 'источника', 'источников')} · 100%</span>`;
    }
    if (active) {
      const value = fmtMoney(active.amount);
      return `<span class="ci-label">${esc(active.source.name)}</span><strong class="ci-value ${valueSizeClass(value)}">${value}</strong><span class="ci-sub">${pctText(active.amount, total)} ${word}</span>`;
    }
    const value = fmtMoney(total);
    return `<span class="ci-label">${type === 'income' ? 'доходы' : 'расходы'}</span><strong class="ci-value ${valueSizeClass(value)}">${value}</strong><span class="ci-sub">${items.length} ${plural(items.length, 'источник', 'источника', 'источников')}</span>`;
  }
  function generalCenterHTML(stats) {
    if (stats.totalIncome <= 0 && stats.totalExpense <= 0) {
      return `<span class="ci-label">баланс</span><strong class="ci-value">0${NBSP}${moneySymbol()}</strong><span class="ci-sub">нет операций</span>`;
    }
    const net = stats.net;
    const value = fmtMoney(net, true);
    const cls = net > 0 ? 'ci-value--income' : net < 0 ? 'ci-value--expense' : '';
    const label = net > 0 ? 'в плюсе' : net < 0 ? 'в минусе' : 'баланс';
    return `<span class="ci-label">итог месяца</span><strong class="ci-value ${valueSizeClass(value)} ${cls}">${value}</strong><span class="ci-sub">${label}</span>`;
  }

  /* ---------- Тост ---------- */
  function hideToast() {
    const t = $('#toast');
    clearTimeout(UI.toast.timer);
    UI.toast.action = null;
    if (t) {
      t.classList.remove('is-visible');
      setTimeout(() => { if (!t.classList.contains('is-visible')) t.hidden = true; }, 280);
    }
  }
  function showToast(text, opts = {}) {
    const t = $('#toast'), txt = $('#toastText'), act = $('#toastAction');
    if (!t) return;
    clearTimeout(UI.toast.timer);
    UI.toast.action = typeof opts.onAction === 'function' ? opts.onAction : null;
    txt.textContent = text;
    if (opts.actionLabel && UI.toast.action) {
      act.hidden = false;
      act.textContent = opts.actionLabel;
    } else {
      act.hidden = true;
    }
    t.hidden = false;
    requestAnimationFrame(() => t.classList.add('is-visible'));
    UI.toast.timer = setTimeout(hideToast, opts.duration || 3000);
  }

  /* ---------- Подтверждение ---------- */
  function askConfirm({ title, message, confirmLabel = 'Удалить', cancelLabel = 'Отмена', danger = true }) {
    return new Promise((resolve) => {
      const bd = $('#confirmBackdrop');
      clearTimeout(UI.confirm.hideTimer);
      UI.confirm.resolve = resolve;
      UI.confirm.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      $('#confirmTitle').textContent = title;
      $('#confirmText').textContent = message;
      const ok = $('#confirmOk');
      ok.textContent = confirmLabel;
      ok.className = `btn ${danger ? 'btn-danger' : 'btn-primary'}`;
      $('#confirmCancel').textContent = cancelLabel;
      $('#confirmIcon').innerHTML = icon(danger ? 'trash' : 'check');
      bd.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => bd.classList.add('is-open')));
      setTimeout(() => {
        if (!UI.confirm.resolve) return;
        const target = danger ? $('#confirmCancel') : ok;
        target.focus({ preventScroll: true });
      }, 130);
    });
  }
  function settleConfirm(result) {
    const resolve = UI.confirm.resolve;
    if (!resolve) return;
    UI.confirm.resolve = null;
    const bd = $('#confirmBackdrop');
    bd.classList.remove('is-open');
    clearTimeout(UI.confirm.hideTimer);
    UI.confirm.hideTimer = setTimeout(() => { bd.hidden = true; }, 280);
    const opener = UI.confirm.opener;
    UI.confirm.opener = null;
    if (opener && document.contains(opener)) {
      try { opener.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    }
    resolve(Boolean(result));
  }

  /* ---------- Нижние листы ---------- */
  function focusSheetInitially(kind) {
    const sheet = $('#sheet');
    if (document.activeElement && sheet.contains(document.activeElement) && document.activeElement !== sheet) return;
    const selectors = {
      transaction: '[data-tx-field="amount"]',
      deposit: '[data-dep-field="amount"]',
      goal: '[data-goal-field="name"]',
      settings: null
    };
    const selector = selectors[kind];
    if (selector) {
      const target = $(selector, $('#sheetContent'));
      if (target) {
        target.focus({ preventScroll: true });
        if (target.setSelectionRange && target.value) {
          const len = target.value.length;
          try { target.setSelectionRange(len, len); } catch (err) { /* ignore */ }
        }
      }
    } else {
      const close = $('#sheetClose');
      if (close) close.focus({ preventScroll: true });
    }
  }

  function openSheet(kind, payload = {}) {
    clearTimeout(UI.sheet.closeTimer);
    const bd = $('#sheetBackdrop');
    const sheet = $('#sheet');
    if (sheet) {
      sheet.classList.remove('is-dragging');
      sheet.style.transform = '';
      sheet.style.transition = '';
    }
    if (!UI.sheet.kind) {
      UI.sheet.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    UI.sheet.kind = kind;
    UI.sheet.payload = payload;
    renderSheetContent();
    $('#sheetScroll').scrollTop = 0;
    bd.hidden = false;
    document.documentElement.classList.add('sheet-open');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (UI.sheet.kind === kind) bd.classList.add('is-open');
    }));
    setTimeout(() => {
      if (UI.sheet.kind === kind) focusSheetInitially(kind);
    }, 280);
  }

  function closeSheet() {
    if (!UI.sheet.kind) return;
    const opener = UI.sheet.opener;
    UI.sheet.kind = null;
    UI.sheet.payload = null;
    const bd = $('#sheetBackdrop');
    bd.classList.remove('is-open');
    document.documentElement.classList.remove('sheet-open');
    clearTimeout(UI.sheet.closeTimer);
    UI.sheet.closeTimer = setTimeout(() => {
      if (!UI.sheet.kind) {
        bd.hidden = true;
        const sheet = $('#sheet');
        if (sheet) {
          sheet.classList.remove('is-dragging');
          sheet.style.transform = '';
          sheet.style.transition = '';
        }
        $('#sheetContent').innerHTML = '';
      }
    }, 360);
    UI.sheet.opener = null;
    if (opener && document.contains(opener) && !opener.closest('[hidden]')) {
      try { opener.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    }
  }

  function renderSheetContent(options = {}) {
    const root = $('#sheetContent');
    if (!root || !UI.sheet.kind) return;
    const prevScroll = options.preserveScroll ? $('#sheetScroll').scrollTop : 0;
    switch (UI.sheet.kind) {
      case 'transaction': root.innerHTML = transactionSheetHTML(); break;
      case 'goal': root.innerHTML = goalSheetHTML(); break;
      case 'deposit': root.innerHTML = depositSheetHTML(); break;
      case 'settings': root.innerHTML = settingsSheetHTML(); break;
      default: root.innerHTML = '';
    }
    if (options.preserveScroll) $('#sheetScroll').scrollTop = prevScroll;
    if (options.focusSelector) {
      const el = $(options.focusSelector, root);
      if (el) el.focus({ preventScroll: true });
    }
  }
  function clearFieldError(fieldEl) {
    if (!fieldEl) return;
    fieldEl.classList.remove('has-error');
    const err = fieldEl.querySelector('.field-error');
    if (err) err.remove();
  }

  /* ---------- Рендер баланса ---------- */
  function renderHeader() {
    const ym = state.ui.currentMonth;
    const real = currentMonthKey();
    const label = $('#monthLabel');
    label.textContent = monthTitle(ym);
    label.setAttribute('aria-label', `Месяц: ${monthTitle(ym)}. ${ym === real ? 'Текущий месяц' : 'Нажмите, чтобы вернуться к текущему месяцу'}`);
    const next = $('#nextMonth');
    if (next) next.disabled = ym >= real;
    const prev = $('#prevMonth');
    if (prev) prev.disabled = false;

    const bal = totalBalance();
    const balEl = $('#balanceAmount');
    balEl.textContent = fmtMoney(bal);
    balEl.classList.toggle('is-negative', bal < 0);

    const stats = getMonthStats(ym);
    const net = stats.net;
    const pill = $('#monthDelta');
    pill.className = `delta-pill ${net > 0 ? 'is-positive' : net < 0 ? 'is-negative' : 'is-neutral'}`;
    pill.innerHTML = `${icon(net > 0 ? 'arrowUpRight' : net < 0 ? 'arrowDownLeft' : 'equal')}<span>${fmtMoney(net, true)}</span>`;
    $('#monthNote').textContent = `за ${monthIn(ym)}`;
  }

  function sourceChartCardHTML(type, stats, items, animate) {
    const total = round2(items.reduce((acc, it) => acc + it.amount, 0));
    const title = type === 'income' ? 'Доходы по источникам' : 'Расходы по источникам';
    const month = monthTitle(stats.ym);
    const instant = animate ? '' : 'is-instant';
    if (!items.length) {
      return `<section class="chart-card ${instant}">
        <div class="chart-head"><h2>${title}</h2><p>${month}</p></div>
        <div class="chart-stage">
          ${sourceChartSVG([], type)}
          ${state.settings.shape === 'bars' ? '' : `<div class="chart-center">
            <span class="ci-label">${type === 'income' ? 'доходы' : 'расходы'}</span>
            <strong class="ci-value">0${NBSP}${moneySymbol()}</strong>
            <span class="ci-sub">пока пусто</span>
          </div>`}
        </div>
        <div class="chart-empty-copy">
          <p>${type === 'income' ? 'Доходов за этот месяц ещё нет.' : 'Расходов за этот месяц ещё нет.'} Добавьте первую запись — диаграмма соберётся сама.</p>
          <button class="btn btn-soft btn-sm" type="button" data-action="quick-add" data-type="${type}">${icon(type === 'income' ? 'plus' : 'minus')} ${type === 'income' ? 'Добавить доход' : 'Добавить расход'}</button>
        </div>
      </section>`;
    }
    const subtitle = `${month} · ${items.length} ${plural(items.length, 'источник', 'источника', 'источников')}`;
    const useCaption = state.settings.shape === 'pie' || state.settings.shape === 'bars';
    const active = UI.activeLegend[type];
    const legend = items.map((it) => {
      const pct = state.settings.showPercents ? `<span class="legend-pct">${pctText(it.amount, total)}</span>` : '';
      return `<button class="legend-row" type="button" data-legend-key="${esc(it.source.id)}" data-legend-type="${type}" aria-pressed="false">
        <span class="legend-dot" style="background:${safeColor(it.source.color)}"></span>
        <span class="legend-name">${esc(it.source.name)}</span>
        <span class="legend-amount">${fmtMoney(it.amount)}</span>${pct}
      </button>`;
    }).join('');
    return `<section class="chart-card ${instant}">
      <div class="chart-head"><h2>${title}</h2><p>${subtitle}</p></div>
      <div class="chart-stage">
        ${sourceChartSVG(items, type)}
        ${useCaption ? '' : `<div class="chart-center" data-center="center">${sourceInfoHTML(type, active, items, total, 'center')}</div>`}
      </div>
      ${useCaption ? `<div class="chart-caption" data-center="caption">${sourceInfoHTML(type, active, items, total, 'caption')}</div>` : ''}
      <div class="chart-legend" data-legend="${type}">${legend}</div>
    </section>`;
  }

  function generalChartCardHTML(stats, animate) {
    const instant = animate ? '' : 'is-instant';
    const title = 'Доходы и расходы';
    const bars = state.settings.shape === 'bars';
    const empty = stats.totalIncome <= 0 && stats.totalExpense <= 0;
    if (empty) {
      return `<section class="chart-card ${instant}">
        <div class="chart-head"><h2>${title}</h2><p>${monthTitle(stats.ym)}</p></div>
        <div class="chart-stage">
          ${generalChartSVG(stats)}
          ${bars ? '' : `<div class="chart-center">${generalCenterHTML(stats)}</div>`}
        </div>
        <div class="chart-empty-copy">
          <p>В ${monthPrep(stats.ym)} пока нет операций. Запишите доход или расход, чтобы увидеть, что перевешивает.</p>
          <button class="btn btn-soft btn-sm" type="button" data-action="quick-add" data-type="">${icon('plus')} Добавить операцию</button>
        </div>
      </section>`;
    }

    const flow = round2(stats.totalIncome + stats.totalExpense);
    const verdictCls = stats.net > 0 ? 'income' : stats.net < 0 ? 'expense' : 'neutral';
    const verdictIcon = stats.net > 0 ? 'trendUp' : stats.net < 0 ? 'trendDown' : 'equal';
    let verdictText;
    if (stats.net > 0) verdictText = `Доходы больше на ${fmtMoney(stats.net)}`;
    else if (stats.net < 0) verdictText = `Расходы больше на ${fmtMoney(-stats.net)}`;
    else verdictText = 'Доходы и расходы сравнялись';
    if (stats.totalExpense <= 0) verdictText = 'Доходы есть, расходов пока нет';
    if (stats.totalIncome <= 0) verdictText = 'Расходы есть, доходов пока нет';

    const netCls = stats.net > 0 ? 'ci-value--income' : stats.net < 0 ? 'ci-value--expense' : '';
    const netNote = stats.net > 0 ? 'в плюсе' : stats.net < 0 ? 'в минусе' : 'ровно';
    return `<section class="chart-card ${instant}">
      <div class="chart-head"><h2>${title}</h2><p>${monthTitle(stats.ym)} · сравнение</p></div>
      <div class="chart-stage">
        ${generalChartSVG(stats)}
        ${bars ? '' : `<div class="chart-center">${generalCenterHTML(stats)}</div>`}
      </div>
      ${bars ? `<div class="chart-caption"><strong class="${netCls}">${fmtMoney(stats.net, true)}</strong><span>итог месяца · ${netNote}</span></div>` : ''}
      <div class="compare-grid">
        <div class="compare-tile">
          <div class="compare-top"><span class="compare-dot" style="background:var(--income)"></span><span>Доходы</span><span class="compare-share">${pctText(stats.totalIncome, flow)}</span></div>
          <strong>${fmtMoney(stats.totalIncome)}</strong>
        </div>
        <div class="compare-tile">
          <div class="compare-top"><span class="compare-dot" style="background:var(--expense)"></span><span>Расходы</span><span class="compare-share">${pctText(stats.totalExpense, flow)}</span></div>
          <strong>${fmtMoney(stats.totalExpense)}</strong>
        </div>
      </div>
      <div class="verdict verdict--${verdictCls}">${icon(verdictIcon)}<span>${verdictText}</span></div>
    </section>`;
  }

  function txCardHTML(tab, txs) {
    if (!txs.length) return '';
    const limit = 7;
    const expanded = Boolean(UI.expandedTx[tab]);
    const shown = expanded ? txs : txs.slice(0, limit);
    const heading = tab === 'general' ? 'Операции месяца' : tab === 'income' ? 'Доходы месяца' : 'Расходы месяца';
    const rows = shown.map((t) => {
      const src = getSource(t.type, t.sourceId);
      const color = safeColor(src.color);
      const initial = (src.name.trim()[0] || '•').toUpperCase();
      const signed = `${t.type === 'income' ? '+' : '−'}${fmtMoney(t.amount)}`;
      const aria = `Изменить операцию: ${t.title}, ${t.type === 'income' ? 'доход' : 'расход'} ${fmtMoney(t.amount)}`;
      return `<button class="tx-row" type="button" data-action="edit-tx" data-id="${esc(t.id)}" aria-label="${esc(aria)}">
        <span class="tx-icon" style="--src-color:${color}" aria-hidden="true">${esc(initial)}</span>
        <span class="tx-main">
          <span class="tx-title">${esc(t.title)}</span>
          <span class="tx-meta"><span class="tx-meta-dot" style="background:${color}"></span><span class="tx-meta-text">${esc(src.name)} · ${dateLabel(t.date)}</span></span>
        </span>
        <span class="tx-amount tx-amount--${t.type}">${signed}</span>
      </button>`;
    }).join('');
    const more = txs.length > limit
      ? `<button class="tx-more" type="button" data-action="toggle-tx" data-tab="${tab}">${expanded ? 'Свернуть' : `Показать все (${txs.length})`}${icon(expanded ? 'chevronUp' : 'chevronDown')}</button>`
      : '';
    return `<section class="tx-card" aria-label="${heading}">
      <div class="tx-head"><h2>${heading}</h2><span class="tx-count">${txs.length}</span></div>
      ${rows}${more}
    </section>`;
  }

  function pageHTML(tab, stats, animate) {
    if (tab === 'general') return generalChartCardHTML(stats, animate) + txCardHTML('general', stats.txs);
    const items = tab === 'income' ? stats.incomeItems : stats.expenseItems;
    const txs = stats.txs.filter((t) => t.type === tab);
    return sourceChartCardHTML(tab, stats, items, animate) + txCardHTML(tab, txs);
  }

  function renderPages({ animate = true } = {}) {
    const stats = getMonthStats(state.ui.currentMonth);
    UI.activeLegend.income = null;
    UI.activeLegend.expense = null;
    for (const tab of BALANCE_TABS) {
      const el = $(`#page-${tab}`);
      if (el) el.innerHTML = pageHTML(tab, stats, animate);
    }
  }

  function setTrackPosition(tab, offsetPx = 0, animate = true) {
    const idx = Math.max(0, BALANCE_TABS.indexOf(tab));
    const pct = -(idx * 100) / 3;
    const track = $('#pagesTrack');
    if (!track) return;
    if (animate) track.style.transition = '';
    else track.style.transition = 'none';
    track.style.transform = offsetPx
      ? `translateX(calc(${pct.toFixed(4)}% + ${offsetPx}px))`
      : `translateX(${pct.toFixed(4)}%)`;
    if (!animate) {
      void track.offsetWidth;
      track.style.transition = '';
    }
  }

  function updateTabsUI() {
    const tab = state.ui.balanceTab;
    const idx = Math.max(0, BALANCE_TABS.indexOf(tab));
    $$('.seg-tab').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
      btn.tabIndex = active ? 0 : -1;
    });
    const ind = $('#segIndicator');
    if (ind) ind.style.transform = `translateX(${idx * 100}%)`;
    setTrackPosition(tab, 0, true);
  }

  function updateFab() {
    const fab = $('#fab');
    if (!fab) return;
    const visible = state.ui.screen === 'balance';
    fab.hidden = !visible;
    if (!visible) return;
    const tab = state.ui.balanceTab;
    const type = tab === 'income' || tab === 'expense' ? tab : '';
    const key = `fab-${type || 'any'}`;
    if (fab.dataset.key === key) return;
    fab.dataset.key = key;
    fab.dataset.type = type;
    fab.classList.toggle('fab--income', type === 'income');
    fab.classList.toggle('fab--expense', type === 'expense');
    fab.classList.toggle('fab--neutral', !type);
    fab.setAttribute('aria-label', type === 'income' ? 'Добавить доход' : type === 'expense' ? 'Добавить расход' : 'Добавить операцию');
    fab.innerHTML = `<span class="fab-symbol" aria-hidden="true">${icon(type === 'expense' ? 'minus' : 'plus')}</span><span class="fab-text">${type === 'income' ? 'Доход' : type === 'expense' ? 'Расход' : 'Операция'}</span>`;
  }

  function scrollToPagesTop() {
    const vp = $('#pagesViewport'), tabs = $('#balanceTabs');
    if (!vp || !tabs) return;
    const pagesTop = vp.getBoundingClientRect().top + window.scrollY;
    const target = Math.max(0, pagesTop - tabs.offsetHeight - 10);
    if (window.scrollY > target + 2) {
      window.scrollTo({ top: target, behavior: 'smooth' });
    }
  }

  function setBalanceTab(tab, { scroll = true } = {}) {
    if (!BALANCE_TABS.includes(tab)) return;
    const changed = state.ui.balanceTab !== tab;
    state.ui.balanceTab = tab;
    persist();
    updateTabsUI();
    updateFab();
    if (changed && scroll) scrollToPagesTop();
  }

  function renderBalance({ animate = true } = {}) {
    applyTheme();
    renderHeader();
    renderPages({ animate });
    const tab = state.ui.balanceTab;
    $$('.seg-tab').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
      btn.tabIndex = active ? 0 : -1;
    });
    const idx = Math.max(0, BALANCE_TABS.indexOf(tab));
    const ind = $('#segIndicator');
    if (ind) ind.style.transform = `translateX(${idx * 100}%)`;
    setTrackPosition(tab, 0, false);
    updateFab();
  }

  function selectLegend(type, key) {
    if (!['income', 'expense'].includes(type) || !key) return;
    const page = $(`#page-${type}`);
    if (!page) return;
    const stats = getMonthStats(state.ui.currentMonth);
    const items = type === 'income' ? stats.incomeItems : stats.expenseItems;
    const total = round2(items.reduce((acc, it) => acc + it.amount, 0));
    if (!items.some((it) => it.source.id === key)) return;
    const next = UI.activeLegend[type] === key ? null : key;
    UI.activeLegend[type] = next;
    const active = next;

    const svg = $('.chart-svg', page);
    if (svg) {
      svg.classList.toggle('has-active', Boolean(active));
      $$('.chart-seg', svg).forEach((el) => {
        el.classList.toggle('is-active-seg', Boolean(active) && el.dataset.segKey === active);
      });
    }
    const legend = $('.chart-legend', page);
    if (legend) {
      legend.classList.toggle('has-active', Boolean(active));
      $$('.legend-row', legend).forEach((row) => {
        const on = Boolean(active) && row.dataset.legendKey === active;
        row.classList.toggle('is-active', on);
        row.setAttribute('aria-pressed', String(on));
      });
    }
    $$('[data-center]', page).forEach((el) => {
      el.innerHTML = sourceInfoHTML(type, active, items, total, el.dataset.center);
    });
  }

  /* ---------- Рендер накоплений ---------- */
  function goalCardHTML(goal, animate) {
    const tint = goalTint(goal);
    const totals = goalTotals(goal);
    const ym = calendarYM(goal.id);
    const realYM = currentMonthKey();
    const [y, m] = ym.split('-').map(Number);
    const days = daysInMonth(y, m - 1);
    const today = todayISO();
    const firstDow = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    const depByDay = new Map();
    let monthTotal = 0;
    for (const d of goal.deposits) {
      if (d.date.slice(0, 7) !== ym) continue;
      const day = Number(d.date.slice(8, 10));
      depByDay.set(day, (depByDay.get(day) || 0) + d.amount);
      monthTotal += d.amount;
    }
    const maxDay = Math.max(1, ...depByDay.values());
    const dark = state.settings.theme === 'dark';
    const nowYear = new Date().getFullYear();
    const cells = [];
    for (let i = 0; i < firstDow; i++) {
      cells.push('<span class="cal-day is-empty" aria-hidden="true"></span>');
    }
    for (let day = 1; day <= days; day++) {
      const iso = `${y}-${pad2(m)}-${pad2(day)}`;
      const num = `<span class="cal-day-num">${day}</span>`;
      if (iso > today) {
        cells.push(`<span class="cal-day is-future" aria-hidden="true">${num}</span>`);
        continue;
      }
      const sum = round2(depByDay.get(day) || 0);
      let cls = 'cal-day';
      let style = '';
      if (sum > 0) {
        cls += ' has-sum';
        const ratio = clamp(sum / maxDay, 0, 1);
        const alpha = Math.round(dark ? 16 + ratio * 30 : 24 + ratio * 52);
        style = ` style="background:color-mix(in srgb, ${tint.accent} ${alpha}%, var(--card))"`;
      }
      if (iso === today) cls += ' is-today';
      const amount = sum > 0 ? `<span class="cal-day-amount">${fmtCompact(sum)}</span>` : '';
      const dateWords = `${day} ${MONTHS_GEN[m - 1]}${y !== nowYear ? ` ${y}` : ''}`;
      const aria = sum > 0
        ? `${dateWords}, пополнение ${fmtMoney(sum)}. Нажмите, чтобы добавить ещё`
        : `${dateWords}, пополнений нет. Нажмите, чтобы пополнить`;
      cells.push(`<button class="${cls}" type="button"${style} data-action="deposit-day" data-goal-id="${esc(goal.id)}" data-date="${iso}" aria-label="${esc(aria)}">${num}${amount}</button>`);
    }

    const depCount = goal.deposits.length;
    const barWidth = Math.min(100, totals.rawPct);
    const sub = `<div class="goal-sub">
        <span class="${totals.done ? 'is-done' : ''}">${totals.done ? 'Цель достигнута 🎉' : `Осталось ${fmtMoney(totals.remaining)}`}</span>
        ${monthTotal > 0 ? `<span>+${fmtMoney(monthTotal)} за месяц</span>` : ''}
      </div>`;
    const canNext = ym < realYM;

    return `<article class="goal-card ${animate ? '' : 'is-instant'}" style="--goal-accent:${tint.accent}">
      <div class="goal-head">
        <span class="goal-emoji" aria-hidden="true">${esc(goal.emoji)}</span>
        <div class="goal-title-wrap">
          <h3 class="goal-name">${esc(goal.name)}</h3>
          <p class="goal-meta">${depCount} ${plural(depCount, 'пополнение', 'пополнения', 'пополнений')}</p>
        </div>
        <button class="icon-btn icon-btn--sm" type="button" data-action="edit-goal" data-goal-id="${esc(goal.id)}" aria-label="Изменить копилку ${esc(goal.name)}">${icon('pencil')}</button>
      </div>
      <div class="goal-money">
        <div><strong>${fmtMoney(totals.saved)}</strong><span class="goal-of">из ${fmtMoney(totals.target)}</span></div>
        <span class="goal-pct ${totals.done ? 'is-done' : ''}">${totals.pct}%</span>
      </div>
      <div class="goal-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${totals.pct}" aria-label="Прогресс копилки ${esc(goal.name)}"><span style="width:${barWidth.toFixed(1)}%"></span></div>
      ${sub}
      <div class="goal-cal" role="group" aria-label="Календарь пополнений: ${esc(goal.name)}">
        <div class="cal-head">
          <button class="cal-nav" type="button" data-action="cal-prev" data-goal-id="${esc(goal.id)}" aria-label="Предыдущий месяц">${icon('chevronLeft')}</button>
          <span class="cal-month" aria-live="polite">${monthTitle(ym)}</span>
          <button class="cal-nav" type="button" data-action="cal-next" data-goal-id="${esc(goal.id)}" aria-label="Следующий месяц" ${canNext ? '' : 'disabled'}>${icon('chevronRight')}</button>
        </div>
        <div class="cal-weekdays" aria-hidden="true">${WEEKDAYS.map((d) => `<span>${d}</span>`).join('')}</div>
        <div class="cal-grid">${cells.join('')}</div>
        <div class="cal-legend"><span class="cal-legend-dot" aria-hidden="true"></span><span>Суммы пополнений по дням · нажмите на день</span></div>
      </div>
      <div class="goal-actions">
        <button class="btn-deposit" type="button" data-action="deposit" data-goal-id="${esc(goal.id)}">${icon('plus')} Пополнить</button>
      </div>
    </article>`;
  }

  function renderSavings({ animate = true } = {}) {
    const root = $('#savingsContent');
    if (!root) return;
    if (!state.goals.length) {
      root.innerHTML = `<div class="section-head" style="margin-top:10px">
          <div><span class="eyebrow">Копилки</span><h2 class="section-title">Накопления</h2></div>
        </div>
        <div class="goals-empty">
          <div class="goals-empty-emoji" aria-hidden="true">🐷</div>
          <h3>Откладывайте с удовольствием</h3>
          <p>Создайте первую копилку: выберите цель, эмодзи и отмечайте пополнения прямо в календаре.</p>
          <button class="btn btn-primary" type="button" data-action="add-goal">${icon('plus')} Создать копилку</button>
        </div>`;
      return;
    }
    const all = state.goals.map((g) => goalTotals(g));
    const totalSaved = round2(all.reduce((acc, t) => acc + t.saved, 0));
    const totalTarget = round2(all.reduce((acc, t) => acc + t.target, 0));
    const rawPct = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0;
    const allDone = totalTarget > 0 && totalSaved >= totalTarget - 0.004;
    const pct = allDone ? 100 : Math.min(99, Math.floor(rawPct + 1e-9));
    const count = state.goals.length;
    root.innerHTML = `<section class="savings-hero" aria-label="Всего накоплено">
        <div class="sh-top">
          <span class="sh-eyebrow">Всего накоплено</span>
          <span class="sh-badge">${count} ${plural(count, 'копилка', 'копилки', 'копилок')}</span>
        </div>
        <div class="sh-amount">${fmtMoney(totalSaved)}</div>
        <div class="sh-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Прогресс накоплений"><span style="width:${Math.min(100, rawPct).toFixed(1)}%"></span></div>
        <div class="sh-foot"><span>из <strong>${fmtMoney(totalTarget)}</strong></span><span><strong>${pct}%</strong> общей цели</span></div>
      </section>
      <div class="section-head">
        <div><span class="eyebrow">Цели</span><h2 class="section-title">Мои копилки</h2></div>
        <button class="btn-add" type="button" data-action="add-goal">${icon('plus')} Копилка</button>
      </div>
      ${state.goals.map((g) => goalCardHTML(g, animate)).join('')}`;
  }

  /* ---------- Свотчи цвета ---------- */
  function colorSwatchesHTML({ swatches, selected, action, customAttr }) {
    const norm = String(selected || '').toLowerCase();
    const isCustom = !swatches.some((c) => c.toLowerCase() === norm);
    const base = swatches.map((c, i) => {
      const on = !isCustom && c.toLowerCase() === norm;
      return `<button class="swatch ${on ? 'is-selected' : ''}" type="button" data-action="${action}" data-color="${c}" style="background:${c}" aria-label="Цвет ${i + 1}" aria-pressed="${on}"></button>`;
    }).join('');
    return `${base}<label class="swatch swatch--custom ${isCustom ? 'is-selected' : ''}" style="--custom-color:${safeColor(selected)}" title="Свой цвет"><input type="color" value="${safeColor(selected)}" ${customAttr} aria-label="Свой цвет"></label>`;
  }
  function pickSwatchColor(btn, selectedClass = 'swatch') {
    const wrap = btn.closest('.swatches');
    if (!wrap) return;
    $$(`.${selectedClass}`, wrap).forEach((el) => {
      const on = el === btn;
      el.classList.toggle('is-selected', on);
      if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', String(on));
    });
  }
  function applyCustomSwatchColor(input, color) {
    const label = input.closest('.swatch--custom');
    if (!label) return;
    label.style.setProperty('--custom-color', color);
    pickSwatchColor(label);
  }

  /* ---------- Лист операции ---------- */
  function lastSourceId(type) {
    const list = (state.sources[type] || []);
    if (!list.length) return '';
    const counts = new Map();
    for (const t of state.transactions) {
      if (t.type === type) counts.set(t.sourceId, (counts.get(t.sourceId) || 0) + 1);
    }
    let best = list[0];
    let bestCount = 0;
    for (const s of list) {
      const c = counts.get(s.id) || 0;
      if (c > bestCount) { best = s; bestCount = c; }
    }
    return best.id;
  }

  function openTransactionSheet({ txId = null, type = null } = {}) {
    let draft;
    if (txId) {
      const tx = state.transactions.find((t) => t.id === txId);
      if (!tx) return;
      draft = {
        mode: 'edit', id: tx.id, type: tx.type, title: tx.title,
        amount: amountToInput(tx.amount), date: tx.date, sourceId: tx.sourceId,
        addingSource: false, newSourceName: '', newSourceColor: sourceSwatches(tx.type)[0],
        newSourceError: '', errors: {}
      };
    } else {
      const tab = state.ui.balanceTab;
      const nextType = type || (tab === 'income' ? 'income' : tab === 'expense' ? 'expense' : (UI.lastTxType || 'expense'));
      const sources = state.sources[nextType] || [];
      draft = {
        mode: 'new', id: null, type: nextType, title: '', amount: '',
        date: todayISO(), sourceId: lastSourceId(nextType),
        addingSource: sources.length === 0, newSourceName: '',
        newSourceColor: sourceSwatches(nextType)[0], newSourceError: '', errors: {}
      };
    }
    UI.txDraft = draft;
    openSheet('transaction', { txId });
  }

  function transactionSheetHTML() {
    const d = UI.txDraft;
    if (!d) return '';
    const isEdit = d.mode === 'edit';
    const swatches = sourceSwatches(d.type);
    const sources = state.sources[d.type] || [];
    const err = d.errors || {};
    const fieldErr = (key) => (err[key] ? `<div class="field-error" role="alert">${esc(err[key])}</div>` : '');
    const chips = sources.map((s) => {
      const on = d.sourceId === s.id;
      return `<button class="source-chip ${on ? 'is-active' : ''}" type="button" data-action="source-pick" data-source-id="${esc(s.id)}" aria-pressed="${on}"><span class="dot" style="background:${safeColor(s.color)}" aria-hidden="true"></span>${esc(s.name)}</button>`;
    }).join('');
    const newChip = `<button class="source-chip source-chip--new ${d.addingSource ? 'is-active' : ''}" type="button" data-action="source-new-toggle" aria-expanded="${Boolean(d.addingSource)}">${icon(d.addingSource ? 'close' : 'plus')} Новый источник</button>`;
    const newPanel = d.addingSource ? `<div class="new-source-panel">
        <div class="field ${d.newSourceError ? 'has-error' : ''}" data-field="newSource">
          <label class="field-label" for="txNewSource">Название нового источника</label>
          <input class="input" id="txNewSource" type="text" maxlength="30" autocomplete="off" placeholder="Например, ${d.type === 'income' ? 'Подработка' : 'Дом'}" value="${esc(d.newSourceName)}" data-tx-new-source aria-invalid="${Boolean(d.newSourceError)}">
          ${d.newSourceError ? `<div class="field-error" role="alert">${esc(d.newSourceError)}</div>` : ''}
        </div>
        <div class="field">
          <span class="field-label">Цвет источника</span>
          <div class="swatches">${colorSwatchesHTML({ swatches, selected: d.newSourceColor, action: 'new-source-color', customAttr: 'data-tx-custom-color' })}</div>
        </div>
        <div class="new-source-actions">
          <button class="btn btn-primary btn-sm" type="button" data-action="new-source-create">${icon('check')} Создать</button>
          <button class="btn btn-soft btn-sm" type="button" data-action="new-source-cancel">Отмена</button>
        </div>
      </div>` : '';
    const submitLabel = isEdit ? 'Сохранить изменения' : `Добавить ${d.type === 'income' ? 'доход' : 'расход'}`;
    return `<div class="sheet-heading">
        <span class="sheet-kicker">${isEdit ? 'Редактирование' : 'Новая запись'}</span>
        <h2 id="sheetTitle">${isEdit ? 'Изменить операцию' : (d.type === 'income' ? 'Новый доход' : 'Новый расход')}</h2>
        <p class="sheet-lead">${isEdit ? 'Поправьте сумму, дату, название или источник.' : 'Запишите сумму и выберите источник — диаграмма обновится сразу.'}</p>
      </div>
      <form id="txForm" novalidate autocomplete="off">
        <div class="type-switch" role="group" aria-label="Тип операции">
          <button class="type-opt ${d.type === 'income' ? 'is-active' : ''}" type="button" data-action="tx-type" data-type="income" aria-pressed="${d.type === 'income'}">${icon('arrowUpRight')} Доход</button>
          <button class="type-opt ${d.type === 'expense' ? 'is-active' : ''}" type="button" data-action="tx-type" data-type="expense" aria-pressed="${d.type === 'expense'}">${icon('arrowDownLeft')} Расход</button>
        </div>
        <div class="field ${err.amount ? 'has-error' : ''}" data-field="amount">
          <label class="sr-only" for="txAmount">Сумма</label>
          <div class="amount-field">
            <input id="txAmount" type="text" inputmode="decimal" enterkeyhint="next" placeholder="0" value="${esc(d.amount)}" data-tx-field="amount" aria-label="Сумма" aria-invalid="${Boolean(err.amount)}">
            <span aria-hidden="true">${moneySymbol()}</span>
          </div>
          ${fieldErr('amount')}
        </div>
        <div class="field ${err.title ? 'has-error' : ''}" data-field="title">
          <label class="field-label" for="txTitle">Название</label>
          <input class="input" id="txTitle" type="text" maxlength="80" enterkeyhint="done" placeholder="${d.type === 'income' ? 'Например, зарплата' : 'Например, продукты'}" value="${esc(d.title)}" data-tx-field="title" aria-invalid="${Boolean(err.title)}">
          ${fieldErr('title')}
        </div>
        <div class="field ${err.date ? 'has-error' : ''}" data-field="date">
          <label class="field-label" for="txDate">Дата</label>
          <input class="input" id="txDate" type="date" max="${todayISO()}" value="${esc(d.date)}" data-tx-field="date" aria-invalid="${Boolean(err.date)}">
          ${fieldErr('date')}
        </div>
        <div class="field ${err.source ? 'has-error' : ''}" data-field="source">
          <span class="field-label">Источник</span>
          <div class="source-chips" role="group" aria-label="Источник операции">${chips}${newChip}</div>
          ${fieldErr('source')}
          ${newPanel}
        </div>
        <div class="sheet-actions">
          <button class="btn btn-primary btn-block" type="submit">${icon('check')} ${submitLabel}</button>
          ${isEdit ? `<button class="btn-link-danger" type="button" data-action="delete-tx">${icon('trash')} Удалить операцию</button>` : ''}
        </div>
      </form>`;
  }

  /* ---------- Лист копилки ---------- */
  function openGoalSheet({ goalId = null } = {}) {
    let draft;
    if (goalId) {
      const goal = getGoal(goalId);
      if (!goal) return;
      draft = {
        mode: 'edit', id: goal.id, name: goal.name, emoji: goal.emoji,
        target: String(Math.round(goal.target)), startAmount: '',
        tint: goal.tint, errors: {}
      };
    } else {
      draft = {
        mode: 'new', id: null, name: '', emoji: GOAL_EMOJIS[0], target: '',
        startAmount: '', tint: state.goals.length % GOAL_TINTS.length, errors: {}
      };
    }
    UI.goalDraft = draft;
    openSheet('goal', { goalId });
  }

  function goalSheetHTML() {
    const d = UI.goalDraft;
    if (!d) return '';
    const isEdit = d.mode === 'edit';
    const goal = isEdit ? getGoal(d.id) : null;
    if (isEdit && !goal) return '';
    const totals = goal ? goalTotals(goal) : null;
    const err = d.errors || {};
    const fieldErr = (key) => (err[key] ? `<div class="field-error" role="alert">${esc(err[key])}</div>` : '');
    const emojis = GOAL_EMOJIS.map((e) => `<button class="emoji-opt ${d.emoji === e ? 'is-selected' : ''}" type="button" data-action="goal-emoji" data-emoji="${esc(e)}" aria-pressed="${d.emoji === e}" aria-label="Эмодзи ${esc(e)}">${esc(e)}</button>`).join('');
    const tints = GOAL_TINTS.map((t, i) => `<button class="swatch ${d.tint === i ? 'is-selected' : ''}" type="button" data-action="goal-tint" data-tint="${i}" style="background:${t.accent}" aria-label="Цвет: ${esc(t.name)}" aria-pressed="${d.tint === i}"></button>`).join('');
    const secondField = isEdit && totals
      ? `<div class="field"><span class="field-label">Уже накоплено</span><div class="input" style="display:flex;align-items:center;font-weight:600;font-variant-numeric:tabular-nums" aria-label="Уже накоплено">${fmtMoney(totals.saved)}</div></div>`
      : `<div class="field ${err.start ? 'has-error' : ''}" data-field="start">
          <label class="field-label" for="goalStart">Стартовый взнос</label>
          <input class="input" id="goalStart" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(d.startAmount)}" data-goal-field="start" aria-invalid="${Boolean(err.start)}">
          ${fieldErr('start')}
        </div>`;
    return `<div class="sheet-heading">
        <span class="sheet-kicker">${isEdit ? 'Редактирование' : 'Новая цель'}</span>
        <h2 id="sheetTitle">${isEdit ? 'Изменить копилку' : 'Новая копилка'}</h2>
        <p class="sheet-lead">${isEdit ? 'Можно поменять название, цель, эмодзи и цвет — история пополнений сохранится.' : 'Придумайте цель и выберите эмодзи-стикер. Пополнения отмечаются в календаре копилки.'}</p>
      </div>
      <form id="goalForm" novalidate autocomplete="off">
        <div class="field">
          <span class="field-label">Эмодзи-стикер</span>
          <div class="emoji-grid" role="group" aria-label="Эмодзи копилки">${emojis}</div>
        </div>
        <div class="field ${err.name ? 'has-error' : ''}" data-field="name">
          <label class="field-label" for="goalName">Название</label>
          <input class="input" id="goalName" type="text" maxlength="50" placeholder="Например, отпуск мечты" value="${esc(d.name)}" data-goal-field="name" aria-invalid="${Boolean(err.name)}">
          ${fieldErr('name')}
        </div>
        <div class="goal-form-row">
          <div class="field ${err.target ? 'has-error' : ''}" data-field="target">
            <label class="field-label" for="goalTarget">Цель, ${moneySymbol()}</label>
            <input class="input" id="goalTarget" type="text" inputmode="numeric" autocomplete="off" placeholder="100 000" value="${esc(d.target)}" data-goal-field="target" aria-invalid="${Boolean(err.target)}">
            ${fieldErr('target')}
          </div>
          ${secondField}
        </div>
        <div class="field">
          <span class="field-label">Цвет копилки</span>
          <div class="swatches" role="group" aria-label="Цвет копилки">${tints}</div>
        </div>
        <div class="sheet-actions">
          <button class="btn btn-primary btn-block" type="submit">${icon('check')} ${isEdit ? 'Сохранить изменения' : 'Создать копилку'}</button>
          ${isEdit ? `<button class="btn-link-danger" type="button" data-action="delete-goal">${icon('trash')} Удалить копилку</button>` : ''}
        </div>
      </form>`;
  }

  /* ---------- Лист пополнения ---------- */
  function openDepositSheet({ goalId, date = '' } = {}) {
    const goal = getGoal(goalId);
    if (!goal) return;
    const today = todayISO();
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(String(date)) && date <= today ? date : today;
    UI.depositDraft = { goalId, amount: '', date: valid, errors: {} };
    openSheet('deposit', { goalId });
  }

  function depositSubmitLabel(amountStr) {
    const value = round2(parseAmount(amountStr));
    return value > 0 ? `Пополнить на ${fmtMoney(value)}` : 'Пополнить';
  }

  function depositSheetHTML() {
    const d = UI.depositDraft;
    if (!d) return '';
    const goal = getGoal(d.goalId);
    if (!goal) return '';
    const tint = goalTint(goal);
    const totals = goalTotals(goal);
    const err = d.errors || {};
    const entries = goal.deposits
      .filter((x) => x.date === d.date)
      .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
    const dayTotal = round2(entries.reduce((acc, x) => acc + x.amount, 0));
    const [dy, dm, dd] = d.date.split('-').map(Number);
    const dayWords = `${dd || 1} ${MONTHS_GEN[(dm || 1) - 1]}${dy && dy !== new Date().getFullYear() ? ` ${dy}` : ''}`;
    const entriesHTML = entries.length ? `<div class="day-entries">
        <div class="day-entries-head"><strong>Пополнения за ${dayWords}</strong><span>${fmtMoney(dayTotal)}</span></div>
        ${entries.map((dep) => `<div class="deposit-row">
          <span class="deposit-row-icon" aria-hidden="true">${icon('piggy')}</span>
          <div class="deposit-row-main">
            <span class="deposit-row-title">Пополнение копилки</span>
            <span class="deposit-row-date">${esc(goal.name)}</span>
          </div>
          <span class="deposit-row-amount">+${fmtMoney(dep.amount)}</span>
          <button class="row-icon-btn" type="button" data-action="delete-deposit" data-goal-id="${esc(goal.id)}" data-deposit-id="${esc(dep.id)}" aria-label="Удалить пополнение ${fmtMoney(dep.amount)} за ${dayWords}">${icon('trash')}</button>
        </div>`).join('')}
      </div>` : '';
    return `<div class="sheet-heading">
        <span class="sheet-kicker">Пополнение</span>
        <h2 id="sheetTitle">${esc(goal.emoji)} ${esc(goal.name)}</h2>
        <p class="sheet-lead">${totals.done ? 'Цель уже достигнута — можно продолжить копить.' : 'Каждое пополнение приближает к цели.'}</p>
      </div>
      <div class="deposit-plan" style="--goal-accent:${tint.accent}">
        <div class="deposit-plan-row"><span>Накоплено <strong>${fmtMoney(totals.saved)}</strong> из ${fmtMoney(totals.target)}</span><strong>${totals.pct}%</strong></div>
        <div class="goal-bar"><span style="width:${Math.min(100, totals.rawPct).toFixed(1)}%"></span></div>
      </div>
      <form id="depositForm" novalidate autocomplete="off">
        <div class="field ${err.amount ? 'has-error' : ''}" data-field="amount">
          <label class="sr-only" for="depAmount">Сумма пополнения</label>
          <div class="amount-field">
            <input id="depAmount" type="text" inputmode="decimal" enterkeyhint="done" placeholder="0" value="${esc(d.amount)}" data-dep-field="amount" aria-label="Сумма пополнения" aria-invalid="${Boolean(err.amount)}">
            <span aria-hidden="true">${moneySymbol()}</span>
          </div>
          ${err.amount ? `<div class="field-error" role="alert">${esc(err.amount)}</div>` : ''}
        </div>
        <div class="quick-chips" role="group" aria-label="Быстрая сумма">
          ${quickAmounts().map((v) => `<button class="quick-chip" type="button" data-action="deposit-quick" data-amount="${v}">+${fmtNum(v)}${NBSP}${moneySymbol()}</button>`).join('')}
        </div>
        <div class="field ${err.date ? 'has-error' : ''}" data-field="date">
          <label class="field-label" for="depDate">Дата пополнения</label>
          <input class="input" id="depDate" type="date" max="${todayISO()}" value="${esc(d.date)}" data-dep-field="date" aria-invalid="${Boolean(err.date)}">
          ${err.date ? `<div class="field-error" role="alert">${esc(err.date)}</div>` : ''}
        </div>
        <div class="sheet-actions">
          <button class="btn btn-primary btn-block" type="submit" id="depSubmit">${icon('plus')} <span>${depositSubmitLabel(d.amount)}</span></button>
        </div>
      </form>
      ${entriesHTML}`;
  }

  /* ---------- Лист настроек ---------- */
  function openSettings() {
    UI.sourceDraft = null;
    openSheet('settings', {});
    ensureRatesLoaded();
  }

  function settingsNewSourceHTML() {
    const d = UI.sourceDraft;
    if (!d) return '';
    const swatches = sourceSwatches(d.type);
    return `<div class="new-source-card">
        <div class="seg-control seg-control--mini" role="group" aria-label="Тип источника">
          <button class="seg-opt ${d.type === 'income' ? 'is-active' : ''}" type="button" data-action="settings-source-type" data-type="income" aria-pressed="${d.type === 'income'}">Доход</button>
          <button class="seg-opt ${d.type === 'expense' ? 'is-active' : ''}" type="button" data-action="settings-source-type" data-type="expense" aria-pressed="${d.type === 'expense'}">Расход</button>
        </div>
        <div class="field ${d.error ? 'has-error' : ''}" data-field="sourceName">
          <label class="field-label" for="settingsSourceName">Название</label>
          <input class="input" id="settingsSourceName" type="text" maxlength="30" autocomplete="off" placeholder="${d.type === 'income' ? 'Например, дивиденды' : 'Например, дом'}" value="${esc(d.name)}" data-setting-source-name aria-invalid="${Boolean(d.error)}">
          ${d.error ? `<div class="field-error" role="alert">${esc(d.error)}</div>` : ''}
        </div>
        <div class="field">
          <span class="field-label">Цвет</span>
          <div class="swatches">${colorSwatchesHTML({ swatches, selected: d.color, action: 'settings-source-color', customAttr: 'data-setting-custom-color' })}</div>
        </div>
        <div class="new-source-actions">
          <button class="btn btn-primary btn-sm" type="button" data-action="settings-source-create">${icon('check')} Добавить</button>
          <button class="btn btn-soft btn-sm" type="button" data-action="add-source-cancel">Отмена</button>
        </div>
      </div>`;
  }

  function settingsSheetHTML() {
    const s = state.settings;
    const pal = PALETTES[s.palette] || PALETTES.forest;
    const palettesHTML = Object.keys(PALETTES).map((key) => {
      const p = PALETTES[key];
      const on = s.palette === key;
      const dots = [p.positive, p.income[1], p.income[2], p.negative, p.expense[1]]
        .map((c) => `<i style="background:${c}"></i>`).join('');
      return `<button class="palette-opt ${on ? 'is-active' : ''}" type="button" data-action="set-palette" data-palette="${key}" aria-pressed="${on}"><span class="palette-dots" aria-hidden="true">${dots}</span><span class="palette-name">${esc(p.name)}</span></button>`;
    }).join('');
    const themesHTML = [['light', 'sun', 'Светлая'], ['dark', 'moon', 'Тёмная']].map(([key, ic, label]) => `<button class="seg-opt ${s.theme === key ? 'is-active' : ''}" type="button" data-action="set-theme" data-theme="${key}" aria-pressed="${s.theme === key}">${icon(ic)}${label}</button>`).join('');
    const currency = CURRENCIES[s.currency] || CURRENCIES.BYN;
    const currenciesHTML = Object.values(CURRENCIES).map((c) => `<button class="seg-opt ${s.currency === c.code ? 'is-active' : ''}" type="button" data-action="set-currency" data-currency="${c.code}" aria-pressed="${s.currency === c.code}" aria-label="${esc(c.label)}">${c.symbol}</button>`).join('');
    const shapesHTML = [['ring', 'Кольцо'], ['pie', 'Пирог'], ['capsule', 'Капсулы'], ['bars', 'Столбики']].map(([key, label]) => `<button class="shape-opt ${s.shape === key ? 'is-active' : ''}" type="button" data-action="set-shape" data-shape="${key}" aria-pressed="${s.shape === key}">${shapeIcon(key)}<span>${label}</span></button>`).join('');
    const thickness = clamp(Math.round(Number(s.thickness) || 28), 16, 40);
    const fill = Math.round(((thickness - 16) / 24) * 100);
    const sourceGroups = ['income', 'expense'].map((type) => {
      const list = state.sources[type] || [];
      const dotColor = type === 'income' ? pal.positive : pal.negative;
      const rows = list.map((src) => {
        const color = safeColor(src.color);
        const count = state.transactions.filter((tx) => tx.type === type && tx.sourceId === src.id).length;
        return `<div class="source-row">
            <label class="color-edit" style="--dot:${color}" title="Сменить цвет"><input type="color" value="${color}" data-source-color data-type="${type}" data-id="${esc(src.id)}" aria-label="Цвет источника ${esc(src.name)}, нажмите, чтобы изменить"></label>
            <span class="source-row-name">${esc(src.name)}</span>
            <span class="source-row-count">${count} ${plural(count, 'операция', 'операции', 'операций')}</span>
            <button class="row-delete" type="button" data-action="delete-source" data-type="${type}" data-id="${esc(src.id)}" aria-label="Удалить источник ${esc(src.name)}">${icon('trash')}</button>
          </div>`;
      }).join('');
      return `<div class="source-group">
          <div class="source-group-head"><span class="mini-dot" style="background:${dotColor}" aria-hidden="true"></span><h4>${type === 'income' ? 'Доходы' : 'Расходы'}</h4><span class="group-count">${list.length}</span></div>
          <div class="source-list">${rows || '<div class="set-empty">Источников пока нет — добавьте первый.</div>'}</div>
        </div>`;
    }).join('');

    return `<div class="sheet-heading">
        <span class="sheet-kicker">Поток</span>
        <h2 id="sheetTitle">Настройки</h2>
        <p class="sheet-lead">Оформление диаграмм, тема и данные. Всё хранится только на этом устройстве.</p>
      </div>

      <section class="set-section">
        <h3 class="set-title">Оформление</h3>
        <div class="set-card">
          <div class="set-row">
            <div><span class="set-label">Тема</span></div>
            <div class="seg-control seg-control--mini theme-control" role="group" aria-label="Тема оформления">${themesHTML}</div>
          </div>
          <div class="set-row set-row--col">
            <div><span class="set-label">Палитра</span><span class="set-sub">Перекрашивает источники по порядку</span></div>
            <div class="palette-grid" role="group" aria-label="Палитра диаграмм">${palettesHTML}</div>
          </div>
        </div>
      </section>

      <section class="set-section">
        <h3 class="set-title">Валюта</h3>
        <div class="set-card">
          <div class="set-row set-row--col">
            <div><span class="set-label">Валюта <span class="set-hint">${currency.code}</span></span><span class="set-sub">При смене суммы пересчитываются по реальному курсу из интернета</span></div>
            <div class="seg-control seg-control--mini currency-control" role="group" aria-label="Валюта">${currenciesHTML}</div>
            <p class="currency-rate" id="currencyRate" aria-live="polite">${esc(currencyRateText())}</p>
          </div>
        </div>
      </section>

      <section class="set-section">
        <h3 class="set-title">Диаграммы</h3>
        <div class="set-card">
          <div class="set-row set-row--col">
            <div><span class="set-label">Форма</span><span class="set-sub">Так выглядят диаграммы доходов и расходов</span></div>
            <div class="shape-grid" role="group" aria-label="Форма диаграмм">${shapesHTML}</div>
          </div>
          <div class="set-row">
            <div><span class="set-label">Толщина кольца <span class="set-hint" id="thicknessValue">${thickness} px</span></span><span class="set-sub">Меняется сразу — двигайте ползунок</span></div>
            <div class="range-wrap"><input class="range" type="range" min="16" max="40" step="1" value="${thickness}" style="--fill:${fill}%" data-setting="thickness" aria-label="Толщина кольца, пикселей"></div>
          </div>
          <div class="set-row set-row--switch">
            <div><span class="set-label">Проценты в списке</span><span class="set-sub">Доли источников рядом с суммами</span></div>
            <button class="switch ${s.showPercents ? 'is-on' : ''}" type="button" role="switch" aria-checked="${s.showPercents}" aria-label="Показывать проценты в списке" data-action="toggle-percents"><span></span></button>
          </div>
        </div>
        <p class="set-note">В разделе «Общее» доходы и расходы сравниваются двумя кольцами (или двумя столбиками).</p>
      </section>

      <section class="set-section">
        <h3 class="set-title">Источники</h3>
        <div class="source-groups">${sourceGroups}</div>
        <div class="add-source-wrap">
          ${UI.sourceDraft ? settingsNewSourceHTML() : `<button class="btn btn-soft btn-sm btn-block" type="button" data-action="add-source-open">${icon('plus')} Добавить источник</button>`}
        </div>
        <p class="set-note">Нажмите на цветной кружок, чтобы сменить цвет. Удаление источника удаляет и его операции.</p>
      </section>

      <section class="set-section">
        <h3 class="set-title">Данные</h3>
        <div class="data-actions">
          <button class="data-btn" type="button" data-action="reload-demo">${icon('sparkles')}<span><strong>Загрузить пример заново</strong><small>Демо-операции, источники и три копилки</small></span>${icon('chevronRight')}</button>
          <button class="data-btn data-btn--danger" type="button" data-action="clear-data">${icon('trash')}<span><strong>Очистить все данные</strong><small>Удалить операции, источники и копилки</small></span>${icon('chevronRight')}</button>
        </div>
        <p class="set-note">Данные хранятся только в этом браузере (localStorage) и не отправляются в сеть.</p>
      </section>

      <div class="set-footer"><span>версия 1.0</span><span>офлайн-трекер</span></div>`;
  }

  /* ---------- Общий рендер ---------- */
  function renderAll({ animate = true, instantTrack = false } = {}) {
    applyTheme();
    renderHeader();
    renderPages({ animate });
    renderSavings({ animate });
    const tab = state.ui.balanceTab;
    const idx = Math.max(0, BALANCE_TABS.indexOf(tab));
    $$('.seg-tab').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
      btn.tabIndex = active ? 0 : -1;
    });
    const ind = $('#segIndicator');
    if (ind) ind.style.transform = `translateX(${idx * 100}%)`;
    setTrackPosition(tab, 0, !instantTrack);
    updateFab();
  }

  function applyPaletteToSources(paletteKey) {
    const pal = PALETTES[paletteKey] || PALETTES.forest;
    for (const type of ['income', 'expense']) {
      (state.sources[type] || []).forEach((src, i) => {
        src.color = pal[type][i % pal[type].length];
      });
    }
  }

  function resetTransientUI() {
    UI.activeLegend = { income: null, expense: null };
    UI.expandedTx = { income: false, expense: false, general: false };
    UI.calMonths = {};
    UI.lastTxType = 'expense';
    UI.scrollPos = { balance: 0, savings: 0 };
    UI.txDraft = null;
    UI.goalDraft = null;
    UI.depositDraft = null;
    UI.sourceDraft = null;
  }

  function loadDemoData() {
    const keepSettings = { ...state.settings };
    state = seedState();
    state.settings = keepSettings;
    if (state.settings.currency !== 'BYN') {
      const factor = convertRate('BYN', state.settings.currency, ratesCache);
      if (factor > 0) convertAllAmounts(factor);
      else state.settings.currency = 'BYN';
    }
    applyPaletteToSources(keepSettings.palette);
    state.ui = defaultUi();
    resetTransientUI();
    persist();
    applyTheme();
    renderAll({ animate: true, instantTrack: true });
    closeSheet();
    showScreen('balance', { force: true });
    window.scrollTo(0, 0);
    showToast('Пример загружен заново');
  }

  function clearAllData() {
    const keepSettings = { ...state.settings };
    state = freshState();
    state.settings = keepSettings;
    state.ui = defaultUi();
    resetTransientUI();
    persist();
    applyTheme();
    renderAll({ animate: false, instantTrack: true });
    closeSheet();
    showScreen('balance', { force: true });
    window.scrollTo(0, 0);
    showToast('Все данные удалены');
  }

  /* ---------- Сохранение операции ---------- */
  function syncTxDraftFields() {
    const d = UI.txDraft;
    if (!d) return;
    const root = $('#sheetContent');
    const amountEl = $('[data-tx-field="amount"]', root);
    if (amountEl) d.amount = sanitizeAmountInput(amountEl.value);
    const titleEl = $('[data-tx-field="title"]', root);
    if (titleEl) d.title = titleEl.value;
    const dateEl = $('[data-tx-field="date"]', root);
    if (dateEl && dateEl.value) d.date = dateEl.value;
    const newEl = $('[data-tx-new-source]', root);
    if (newEl) d.newSourceName = newEl.value;
  }

  function focusFirstSheetError(root) {
    if (!root) return;
    const field = root.querySelector('.field.has-error');
    if (!field) return;
    const input = field.querySelector('input');
    if (input) input.focus();
  }

  function saveTransaction() {
    const d = UI.txDraft;
    if (!d) return;
    syncTxDraftFields();
    const errors = {};
    const type = d.type === 'income' ? 'income' : 'expense';
    const title = d.title.trim();
    const amount = round2(parseAmount(d.amount));
    const date = /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : '';
    const sources = state.sources[type] || [];
    const existing = sources.find((s) => s.id === d.sourceId) || null;
    const newName = d.newSourceName.trim();
    const useNew = Boolean(d.addingSource && newName);

    if (!(amount > 0)) errors.amount = d.amount.trim() ? 'Сумма должна быть больше нуля' : 'Введите сумму';
    if (!title) errors.title = 'Введите название операции';
    if (!date) errors.date = 'Укажите дату';
    else if (date > todayISO()) errors.date = 'Дата не может быть в будущем';
    if (!useNew && !existing) {
      if (d.addingSource) {
        errors.source = sources.length
          ? 'Введите название нового источника или выберите готовый'
          : 'Введите название первого источника';
      } else {
        errors.source = 'Выберите источник из списка';
      }
    }
    d.errors = errors;
    if (Object.keys(errors).length) {
      renderSheetContent({ preserveScroll: true });
      focusFirstSheetError($('#sheetContent'));
      return;
    }

    let sourceId = existing ? existing.id : '';
    if (useNew) {
      const source = {
        id: uid(type === 'income' ? 'inc' : 'exp'),
        name: newName.slice(0, 30),
        color: safeColor(d.newSourceColor)
      };
      state.sources[type].push(source);
      sourceId = source.id;
    }
    const payload = { type, title, amount, date, sourceId };
    UI.lastTxType = type;
    state.ui.lastTxType = type;

    if (d.mode === 'edit') {
      const tx = state.transactions.find((t) => t.id === d.id);
      if (!tx) { closeSheet(); return; }
      Object.assign(tx, payload);
      persist();
      closeSheet();
      renderAll({ animate: false });
      showToast('Операция сохранена');
    } else {
      state.transactions.push({ id: uid('tx'), ...payload, createdAt: Date.now() });
      state.ui.currentMonth = date.slice(0, 7);
      state.ui.balanceTab = type;
      persist();
      closeSheet();
      renderAll({ animate: true });
      setTimeout(scrollToPagesTop, 100);
      showToast(`${type === 'income' ? 'Доход' : 'Расход'} добавлен · ${fmtMoney(amount)}`);
    }
  }

  function deleteTransactionFromSheet() {
    const d = UI.txDraft;
    if (!d || d.mode !== 'edit') return;
    const tx = state.transactions.find((t) => t.id === d.id);
    if (!tx) return;
    const signed = `${tx.type === 'income' ? '+' : '−'}${fmtMoney(tx.amount)}`;
    askConfirm({
      title: 'Удалить операцию?',
      message: `«${tx.title}» (${signed}) будет удалена из списка.`,
      confirmLabel: 'Удалить',
      cancelLabel: 'Оставить'
    }).then((ok) => {
      if (!ok) return;
      state.transactions = state.transactions.filter((t) => t.id !== tx.id);
      persist();
      closeSheet();
      renderAll({ animate: false });
      showToast('Операция удалена', {
        actionLabel: 'Вернуть',
        duration: 5200,
        onAction: () => {
          state.transactions.push(tx);
          persist();
          renderAll({ animate: false });
          showToast('Операция восстановлена');
        }
      });
    });
  }

  function createTxSource() {
    const d = UI.txDraft;
    if (!d) return;
    syncTxDraftFields();
    const name = d.newSourceName.trim();
    if (!name) {
      d.newSourceError = 'Введите название источника';
      renderSheetContent({ preserveScroll: true });
      const inp = $('[data-tx-new-source]', $('#sheetContent'));
      if (inp) inp.focus();
      return;
    }
    const source = {
      id: uid(d.type === 'income' ? 'inc' : 'exp'),
      name: name.slice(0, 30),
      color: safeColor(d.newSourceColor)
    };
    state.sources[d.type].push(source);
    d.sourceId = source.id;
    d.addingSource = false;
    d.newSourceName = '';
    d.newSourceError = '';
    if (d.errors) delete d.errors.source;
    persist();
    renderSheetContent({ preserveScroll: true });
    const root = $('#sheetContent');
    const next = !parseAmount(d.amount)
      ? $('[data-tx-field="amount"]', root)
      : $('[data-tx-field="title"]', root);
    if (next) next.focus({ preventScroll: true });
  }

  /* ---------- Сохранение копилки ---------- */
  function saveGoal() {
    const d = UI.goalDraft;
    if (!d) return;
    const root = $('#sheetContent');
    const nameEl = $('[data-goal-field="name"]', root);
    const targetEl = $('[data-goal-field="target"]', root);
    const startEl = $('[data-goal-field="start"]', root);
    if (nameEl) d.name = nameEl.value;
    if (targetEl) d.target = targetEl.value;
    if (startEl) d.startAmount = startEl.value;
    const errors = {};
    const name = d.name.trim();
    const target = round2(parseAmount(d.target));
    const start = round2(parseAmount(d.startAmount));
    if (!name) errors.name = 'Придумайте название копилки';
    if (!(target > 0)) errors.target = d.target.trim() ? 'Цель должна быть больше нуля' : 'Укажите сумму цели';
    else if (target > 999999999) errors.target = 'Слишком большая сумма';
    if (start > 999999999) errors.start = 'Слишком большая сумма';
    d.errors = errors;
    if (Object.keys(errors).length) {
      renderSheetContent({ preserveScroll: true });
      focusFirstSheetError($('#sheetContent'));
      return;
    }

    if (d.mode === 'edit') {
      const goal = getGoal(d.id);
      if (!goal) { closeSheet(); return; }
      goal.name = name.slice(0, 50);
      goal.emoji = d.emoji || GOAL_EMOJIS[0];
      goal.target = target;
      goal.tint = clamp(Number(d.tint) || 0, 0, GOAL_TINTS.length - 1);
      persist();
      closeSheet();
      renderAll({ animate: false });
      showToast('Копилка обновлена');
    } else {
      const goal = {
        id: uid('goal'),
        name: name.slice(0, 50),
        emoji: d.emoji || GOAL_EMOJIS[0],
        target,
        tint: clamp(Number(d.tint) || 0, 0, GOAL_TINTS.length - 1),
        createdAt: Date.now(),
        deposits: []
      };
      if (start > 0) goal.deposits.push({ id: uid('dep'), amount: start, date: todayISO(), createdAt: Date.now() });
      state.goals.unshift(goal);
      UI.calMonths[goal.id] = currentMonthKey();
      persist();
      closeSheet();
      renderAll({ animate: true });
      if (start > 0 && goalTotals(goal).done) showToast(`🎉 Цель «${goal.name}» достигнута!`, { duration: 4600 });
      else showToast(`Копилка «${goal.name}» создана`);
    }
  }

  function deleteGoalFromSheet() {
    const d = UI.goalDraft;
    if (!d || d.mode !== 'edit') return;
    const goal = getGoal(d.id);
    if (!goal) return;
    const totals = goalTotals(goal);
    askConfirm({
      title: 'Удалить копилку?',
      message: `«${goal.name}» и все пополнения (${fmtMoney(totals.saved)}) будут удалены без возможности восстановления.`,
      confirmLabel: 'Удалить',
      cancelLabel: 'Оставить'
    }).then((ok) => {
      if (!ok) return;
      state.goals = state.goals.filter((g) => g.id !== goal.id);
      delete UI.calMonths[goal.id];
      persist();
      closeSheet();
      renderAll({ animate: false });
      showToast('Копилка удалена');
    });
  }

  /* ---------- Сохранение пополнения ---------- */
  function saveDeposit() {
    const d = UI.depositDraft;
    if (!d) return;
    const root = $('#sheetContent');
    const amountEl = $('[data-dep-field="amount"]', root);
    const dateEl = $('[data-dep-field="date"]', root);
    if (amountEl) d.amount = sanitizeAmountInput(amountEl.value);
    if (dateEl && dateEl.value) d.date = dateEl.value;
    const goal = getGoal(d.goalId);
    if (!goal) { closeSheet(); return; }
    const errors = {};
    const amount = round2(parseAmount(d.amount));
    const date = /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : '';
    if (!(amount > 0)) errors.amount = d.amount.trim() ? 'Сумма должна быть больше нуля' : 'Введите сумму пополнения';
    if (!date) errors.date = 'Укажите дату';
    else if (date > todayISO()) errors.date = 'Дата не может быть в будущем';
    d.errors = errors;
    if (Object.keys(errors).length) {
      renderSheetContent({ preserveScroll: true });
      focusFirstSheetError($('#sheetContent'));
      return;
    }
    const wasDone = goalTotals(goal).done;
    goal.deposits.push({ id: uid('dep'), amount, date, createdAt: Date.now() });
    const nowDone = goalTotals(goal).done;
    UI.calMonths[goal.id] = date.slice(0, 7);
    persist();
    closeSheet();
    renderAll({ animate: true });
    if (!wasDone && nowDone) showToast(`🎉 Цель «${goal.name}» достигнута!`, { duration: 4600 });
    else showToast(`Копилка пополнена: +${fmtMoney(amount)}`);
  }

  function deleteDepositFromSheet(goalId, depositId) {
    const goal = getGoal(goalId);
    if (!goal) return;
    const dep = goal.deposits.find((x) => x.id === depositId);
    if (!dep) return;
    askConfirm({
      title: 'Удалить пополнение?',
      message: `Пополнение на ${fmtMoney(dep.amount)} за ${dateFull(dep.date)} будет удалено из копилки «${goal.name}».`,
      confirmLabel: 'Удалить',
      cancelLabel: 'Оставить'
    }).then((ok) => {
      if (!ok) return;
      goal.deposits = goal.deposits.filter((x) => x.id !== dep.id);
      persist();
      renderAll({ animate: false });
      if (UI.sheet.kind === 'deposit' && UI.depositDraft && UI.depositDraft.goalId === goalId) {
        renderSheetContent({ preserveScroll: true });
      }
      showToast('Пополнение удалено');
    });
  }

  /* ---------- Навигация по экранам и месяцам ---------- */
  function showScreen(screen, { initial = false, force = false } = {}) {
    if (!['balance', 'savings'].includes(screen)) screen = 'balance';
    const activeEl = $('.screen.is-active') || $('.screen:not([hidden])');
    const current = activeEl ? activeEl.dataset.screen : null;
    if (!initial && !force && current === screen) {
      state.ui.screen = screen;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!initial && current) UI.scrollPos[current] = window.scrollY;
    state.ui.screen = screen;
    persist();
    $$('.screen').forEach((el) => {
      const on = el.dataset.screen === screen;
      el.hidden = !on;
      el.classList.remove('is-active');
      if (on) {
        void el.offsetWidth;
        el.classList.add('is-active');
      }
    });
    const nav = $('#bottomNav');
    if (nav) nav.dataset.active = screen;
    $$('.nav-item').forEach((item) => {
      const on = item.dataset.screen === screen;
      item.classList.toggle('is-active', on);
      if (on) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
    updateFab();
    if (!initial) window.scrollTo(0, UI.scrollPos[screen] || 0);
  }

  function changeMonth(delta) {
    const real = currentMonthKey();
    const next = addMonths(state.ui.currentMonth, delta);
    if (next === state.ui.currentMonth || next > real) return;
    state.ui.currentMonth = next;
    persist();
    renderHeader();
    renderPages({ animate: true });
  }

  function jumpToCurrentMonth() {
    const real = currentMonthKey();
    if (state.ui.currentMonth === real) return;
    state.ui.currentMonth = real;
    persist();
    renderHeader();
    renderPages({ animate: true });
    showToast(`Текущий месяц · ${monthTitle(real)}`);
  }

  function refocusInSavings(selector) {
    if (!selector) return;
    const el = $(selector, $('#savingsContent'));
    if (el && !el.disabled) el.focus({ preventScroll: true });
  }

  /* ---------- Команды интерфейса ---------- */
  function handleAction(action, el, e) {
    const ds = el.dataset;
    switch (action) {
      case 'brand': {
        showScreen('balance');
        setBalanceTab('general', { scroll: false });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      }
      case 'open-settings': {
        openSettings();
        break;
      }
      case 'quick-add': {
        openTransactionSheet({ type: ds.type || null });
        break;
      }
      case 'toggle-tx': {
        const tab = ds.tab;
        if (!tab) break;
        UI.expandedTx[tab] = !UI.expandedTx[tab];
        renderPages({ animate: false });
        const again = $(`.tx-more[data-tab="${tab}"]`, $('#pagesTrack'));
        if (again) again.focus({ preventScroll: true });
        break;
      }
      case 'edit-tx': {
        if (ds.id) openTransactionSheet({ txId: ds.id });
        break;
      }

      /* --- лист операции --- */
      case 'tx-type': {
        const d = UI.txDraft;
        if (!d) break;
        const type = ds.type === 'income' ? 'income' : 'expense';
        if (d.type === type) break;
        syncTxDraftFields();
        d.type = type;
        d.sourceId = lastSourceId(type);
        d.addingSource = (state.sources[type] || []).length === 0;
        d.newSourceName = '';
        d.newSourceError = '';
        d.newSourceColor = sourceSwatches(type)[0];
        d.errors = {};
        renderSheetContent({ preserveScroll: true, focusSelector: `[data-action="tx-type"][data-type="${type}"]` });
        break;
      }
      case 'source-pick': {
        const d = UI.txDraft;
        if (!d) break;
        d.sourceId = ds.sourceId || '';
        if (d.errors) delete d.errors.source;
        if (d.addingSource) {
          syncTxDraftFields();
          d.addingSource = false;
          d.newSourceError = '';
          renderSheetContent({ preserveScroll: true });
          break;
        }
        const wrap = el.closest('.source-chips');
        if (wrap) {
          $$('.source-chip[data-action="source-pick"]', wrap).forEach((b) => {
            const on = b.dataset.sourceId === d.sourceId;
            b.classList.toggle('is-active', on);
            b.setAttribute('aria-pressed', String(on));
          });
        }
        clearFieldError(el.closest('.field'));
        break;
      }
      case 'source-new-toggle': {
        const d = UI.txDraft;
        if (!d) break;
        syncTxDraftFields();
        d.addingSource = !d.addingSource;
        d.newSourceError = '';
        if (d.addingSource) d.newSourceColor = sourceSwatches(d.type)[0];
        if (d.errors) delete d.errors.source;
        renderSheetContent({ preserveScroll: true, focusSelector: d.addingSource ? '[data-tx-new-source]' : '[data-action="source-new-toggle"]' });
        break;
      }
      case 'new-source-color': {
        const d = UI.txDraft;
        if (!d) break;
        d.newSourceColor = safeColor(ds.color);
        pickSwatchColor(el);
        break;
      }
      case 'new-source-create': {
        createTxSource();
        break;
      }
      case 'new-source-cancel': {
        const d = UI.txDraft;
        if (!d) break;
        d.addingSource = false;
        d.newSourceError = '';
        if (d.errors) delete d.errors.source;
        renderSheetContent({ preserveScroll: true, focusSelector: '[data-action="source-new-toggle"]' });
        break;
      }
      case 'delete-tx': {
        deleteTransactionFromSheet();
        break;
      }

      /* --- накопления и копилки --- */
      case 'add-goal': {
        openGoalSheet();
        break;
      }
      case 'edit-goal': {
        if (ds.goalId) openGoalSheet({ goalId: ds.goalId });
        break;
      }
      case 'goal-emoji': {
        const d = UI.goalDraft;
        if (!d) break;
        d.emoji = ds.emoji || GOAL_EMOJIS[0];
        const grid = el.closest('.emoji-grid');
        if (grid) {
          $$('.emoji-opt', grid).forEach((b) => {
            const on = b === el;
            b.classList.toggle('is-selected', on);
            b.setAttribute('aria-pressed', String(on));
          });
        }
        break;
      }
      case 'goal-tint': {
        const d = UI.goalDraft;
        if (!d) break;
        const idx = Number(ds.tint);
        if (!Number.isInteger(idx)) break;
        d.tint = clamp(idx, 0, GOAL_TINTS.length - 1);
        pickSwatchColor(el);
        break;
      }
      case 'delete-goal': {
        deleteGoalFromSheet();
        break;
      }
      case 'cal-prev':
      case 'cal-next': {
        const goalId = ds.goalId;
        if (!goalId || !getGoal(goalId)) break;
        const step = action === 'cal-prev' ? -1 : 1;
        const next = addMonths(calendarYM(goalId), step);
        if (next > currentMonthKey()) break;
        UI.calMonths[goalId] = next;
        renderSavings({ animate: false });
        refocusInSavings(`[data-action="${action}"][data-goal-id="${goalId}"]`);
        break;
      }
      case 'deposit': {
        if (ds.goalId) openDepositSheet({ goalId: ds.goalId, date: todayISO() });
        break;
      }
      case 'deposit-day': {
        if (ds.goalId && ds.date) openDepositSheet({ goalId: ds.goalId, date: ds.date });
        break;
      }

      /* --- лист пополнения --- */
      case 'deposit-quick': {
        const d = UI.depositDraft;
        if (!d) break;
        const add = Number(ds.amount) || 0;
        d.amount = amountToInput(round2(parseAmount(d.amount) + add));
        if (d.errors) delete d.errors.amount;
        const root = $('#sheetContent');
        const inp = $('[data-dep-field="amount"]', root);
        if (inp) inp.value = d.amount;
        clearFieldError($('[data-field="amount"]', root));
        const label = $('#depSubmit span', root);
        if (label) label.textContent = depositSubmitLabel(d.amount);
        break;
      }
      case 'delete-deposit': {
        if (ds.goalId && ds.depositId) deleteDepositFromSheet(ds.goalId, ds.depositId);
        break;
      }

      /* --- настройки --- */
      case 'set-theme': {
        const theme = ds.theme === 'dark' ? 'dark' : 'light';
        if (state.settings.theme === theme) break;
        state.settings.theme = theme;
        persist();
        applyTheme();
        renderAll({ animate: false, instantTrack: true });
        renderSheetContent({ preserveScroll: true, focusSelector: `[data-action="set-theme"][data-theme="${theme}"]` });
        break;
      }
      case 'set-palette': {
        const key = ds.palette;
        if (!PALETTES[key] || state.settings.palette === key) break;
        state.settings.palette = key;
        applyPaletteToSources(key);
        persist();
        applyTheme();
        renderAll({ animate: false, instantTrack: true });
        renderSheetContent({ preserveScroll: true, focusSelector: `[data-action="set-palette"][data-palette="${key}"]` });
        break;
      }
      case 'set-shape': {
        const shape = ds.shape;
        if (!['ring', 'pie', 'capsule', 'bars'].includes(shape) || state.settings.shape === shape) break;
        state.settings.shape = shape;
        persist();
        renderPages({ animate: false });
        renderSheetContent({ preserveScroll: true, focusSelector: `[data-action="set-shape"][data-shape="${shape}"]` });
        break;
      }
      case 'toggle-percents': {
        const next = !state.settings.showPercents;
        state.settings.showPercents = next;
        persist();
        el.classList.toggle('is-on', next);
        el.setAttribute('aria-checked', String(next));
        renderPages({ animate: false });
        break;
      }
      case 'set-currency': {
        const code = ds.currency;
        if (!CURRENCIES[code] || state.settings.currency === code) break;
        switchCurrency(code);
        break;
      }
      case 'add-source-open': {
        const tab = state.ui.balanceTab;
        const type = tab === 'income' ? 'income' : 'expense';
        UI.sourceDraft = { type, name: '', color: sourceSwatches(type)[0], error: '' };
        renderSheetContent({ preserveScroll: true, focusSelector: '#settingsSourceName' });
        break;
      }
      case 'add-source-cancel': {
        UI.sourceDraft = null;
        renderSheetContent({ preserveScroll: true, focusSelector: '[data-action="add-source-open"]' });
        break;
      }
      case 'settings-source-type': {
        const d = UI.sourceDraft;
        if (!d) break;
        const type = ds.type === 'income' ? 'income' : 'expense';
        if (d.type === type) break;
        d.type = type;
        d.color = sourceSwatches(type)[0];
        d.error = '';
        renderSheetContent({ preserveScroll: true, focusSelector: `[data-action="settings-source-type"][data-type="${type}"]` });
        break;
      }
      case 'settings-source-color': {
        const d = UI.sourceDraft;
        if (!d) break;
        d.color = safeColor(ds.color);
        pickSwatchColor(el);
        break;
      }
      case 'settings-source-create': {
        const d = UI.sourceDraft;
        if (!d) break;
        const nameEl = $('[data-setting-source-name]', $('#sheetContent'));
        const name = (nameEl ? nameEl.value : d.name).trim();
        if (!name) {
          d.name = '';
          d.error = 'Введите название источника';
          renderSheetContent({ preserveScroll: true });
          const inp = $('[data-setting-source-name]', $('#sheetContent'));
          if (inp) inp.focus();
          break;
        }
        state.sources[d.type].push({
          id: uid(d.type === 'income' ? 'inc' : 'exp'),
          name: name.slice(0, 30),
          color: safeColor(d.color)
        });
        UI.sourceDraft = null;
        persist();
        renderAll({ animate: false, instantTrack: true });
        renderSheetContent({ preserveScroll: true, focusSelector: '[data-action="add-source-open"]' });
        showToast('Источник добавлен');
        break;
      }
      case 'delete-source': {
        const type = ds.type === 'income' ? 'income' : 'expense';
        const id = ds.id;
        const src = (state.sources[type] || []).find((s) => s.id === id);
        if (!src) break;
        const count = state.transactions.filter((t) => t.type === type && t.sourceId === id).length;
        askConfirm({
          title: 'Удалить источник?',
          message: `Источник «${src.name}» и все операции с ним (${count}) будут удалены. Это действие нельзя отменить.`,
          confirmLabel: 'Удалить',
          cancelLabel: 'Оставить'
        }).then((ok) => {
          if (!ok) return;
          state.sources[type] = state.sources[type].filter((s) => s.id !== id);
          state.transactions = state.transactions.filter((t) => !(t.type === type && t.sourceId === id));
          if (UI.activeLegend[type] === id) UI.activeLegend[type] = null;
          persist();
          renderAll({ animate: false, instantTrack: true });
          if (UI.sheet.kind === 'settings') renderSheetContent({ preserveScroll: true });
          showToast('Источник удалён');
        });
        break;
      }
      case 'reload-demo': {
        askConfirm({
          title: 'Загрузить пример заново?',
          message: 'Текущие операции, источники и копилки заменятся демонстрационными. Тема и настройки диаграмм сохранятся.',
          confirmLabel: 'Загрузить',
          cancelLabel: 'Отмена',
          danger: false
        }).then((ok) => {
          if (ok) loadDemoData();
        });
        break;
      }
      case 'clear-data': {
        askConfirm({
          title: 'Очистить все данные?',
          message: 'Все операции, источники и копилки будут удалены без возможности восстановления. Настройки оформления сохранятся.',
          confirmLabel: 'Очистить',
          cancelLabel: 'Отмена'
        }).then((ok) => {
          if (ok) clearAllData();
        });
        break;
      }
      default:
        break;
    }
  }

  /* ---------- Свайп вниз для закрытия нижнего листа ---------- */
  function bindSheetDrag() {
    const sheet = $('#sheet');
    const grabber = sheet ? $('.sheet-grabber', sheet) : null;
    const bd = $('#sheetBackdrop');
    if (!sheet || !grabber || !bd) return;
    const drag = { active: false, dragging: false, startX: 0, startY: 0, lastY: 0, lastT: 0, vy: 0, height: 0 };
    let activePointer = null;
    let capturedPointer = null;

    const reset = () => {
      drag.active = false;
      drag.dragging = false;
      sheet.classList.remove('is-dragging');
    };

    const canStart = () => Boolean(UI.sheet.kind) && !UI.confirm.resolve && bd.classList.contains('is-open');

    const begin = (x, y) => {
      if (!canStart()) return false;
      drag.active = true;
      drag.dragging = false;
      drag.startX = x;
      drag.startY = drag.lastY = y;
      drag.lastT = performance.now();
      drag.vy = 0;
      drag.height = sheet.offsetHeight || window.innerHeight || 600;
      return true;
    };

    const move = (x, y) => {
      if (!drag.active) return false;
      const dx = x - drag.startX;
      const dy = y - drag.startY;
      if (!drag.dragging) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return false;
        if (dy <= 0 || Math.abs(dx) > Math.abs(dy) * 1.1) {
          reset();
          return false;
        }
        drag.dragging = true;
        sheet.classList.add('is-dragging');
      }
      const now = performance.now();
      const dt = now - drag.lastT;
      if (dt > 0) drag.vy = (y - drag.lastY) / dt;
      drag.lastY = y;
      drag.lastT = now;
      sheet.style.transform = `translateY(${Math.max(0, dy)}px)`;
      return true;
    };

    const finish = (cancelled = false, endY) => {
      if (!drag.active) return false;
      if (typeof endY === 'number') drag.lastY = endY;
      const wasDragging = drag.dragging;
      const dy = Math.max(0, drag.lastY - drag.startY);
      const vy = performance.now() - drag.lastT < 120 ? drag.vy : 0;
      const height = drag.height || sheet.offsetHeight || 600;
      reset();
      if (!wasDragging) return false;
      const threshold = Math.min(132, height * 0.26);
      if (!cancelled && (dy >= threshold || (vy > 0.55 && dy > 48))) {
        sheet.style.transform = `translateY(${dy}px)`;
        void sheet.offsetHeight;
        sheet.style.transform = 'translateY(104%)';
        closeSheet();
      } else {
        sheet.style.transform = 'translateY(0)';
        setTimeout(() => {
          if (!drag.active) sheet.style.transform = '';
        }, 440);
      }
      return true;
    };

    grabber.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      begin(t.clientX, t.clientY);
    }, { passive: true });

    grabber.addEventListener('touchmove', (e) => {
      if (!drag.active) return;
      if (e.touches.length !== 1) { reset(); return; }
      const t = e.touches[0];
      if (move(t.clientX, t.clientY) && e.cancelable) e.preventDefault();
    }, { passive: false });

    grabber.addEventListener('touchend', (e) => {
      if (!drag.active) return;
      const t = e.changedTouches && e.changedTouches[0];
      if (t) drag.lastY = t.clientY;
      finish(false);
    }, { passive: true });

    grabber.addEventListener('touchcancel', () => finish(true), { passive: true });

    // Мышь и перо — для проверки на компьютере.
    grabber.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      if (!e.isPrimary) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!begin(e.clientX, e.clientY)) return;
      activePointer = e.pointerId;
    });

    grabber.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePointer || !drag.active) return;
      if (move(e.clientX, e.clientY) && drag.dragging && capturedPointer !== e.pointerId) {
        try { grabber.setPointerCapture(e.pointerId); capturedPointer = e.pointerId; } catch (err) { /* ignore */ }
      }
    });

    const endPointer = (e, cancelled) => {
      if (e.pointerId !== activePointer) return;
      activePointer = null;
      const captured = capturedPointer;
      capturedPointer = null;
      finish(cancelled, e.clientY);
      if (captured !== null) {
        try { grabber.releasePointerCapture(captured); } catch (err) { /* ignore */ }
      }
    };

    grabber.addEventListener('pointerup', (e) => endPointer(e, false));
    grabber.addEventListener('pointercancel', (e) => endPointer(e, true));
    grabber.addEventListener('lostpointercapture', (e) => {
      if (e.pointerId === activePointer) {
        activePointer = null;
        capturedPointer = null;
        finish(true);
      }
    });
  }

  /* ---------- Свайпы между вкладками ---------- */
  function bindSwipe() {
    const vp = $('#pagesViewport');
    if (!vp) return;
    const swipe = {
      active: false, dragging: false, locked: null,
      startX: 0, startY: 0, lastX: 0, lastT: 0, startT: 0, vx: 0, width: 0, idx: 1
    };
    let activePointer = null;
    let capturedPointer = null;

    const reset = () => {
      swipe.active = false;
      swipe.dragging = false;
      swipe.locked = null;
      vp.classList.remove('is-dragging');
    };

    const canStart = (target) => {
      if (UI.sheet.kind || UI.confirm.resolve) return false;
      if (target && typeof target.closest === 'function' && target.closest('input, textarea, select')) return false;
      return true;
    };

    const begin = (x, y) => {
      swipe.active = true;
      swipe.dragging = false;
      swipe.locked = null;
      swipe.startX = swipe.lastX = x;
      swipe.startY = y;
      swipe.lastT = swipe.startT = performance.now();
      swipe.vx = 0;
      swipe.width = vp.clientWidth || 360;
      swipe.idx = Math.max(0, BALANCE_TABS.indexOf(state.ui.balanceTab));
    };

    const move = (x, y) => {
      if (!swipe.active) return false;
      const dx = x - swipe.startX;
      const dy = y - swipe.startY;
      const now = performance.now();
      if (!swipe.locked) {
        const ax = Math.abs(dx);
        const ay = Math.abs(dy);
        if (ax < 7 && ay < 7) return false;
        if (ay > ax * 1.1 && ay > 8) {
          reset(); // вертикальный жест — отдаём браузеру обычный скролл
          return false;
        }
        if (ax <= ay) return false;
        swipe.locked = 'x';
        swipe.dragging = true;
        vp.classList.add('is-dragging');
      }
      if (swipe.locked !== 'x') return false;
      const dt = now - swipe.lastT;
      if (dt > 0) swipe.vx = (x - swipe.lastX) / dt;
      swipe.lastX = x;
      swipe.lastT = now;
      let offset = dx;
      if (swipe.idx === 0 && dx > 0) offset = dx * 0.28;
      if (swipe.idx === BALANCE_TABS.length - 1 && dx < 0) offset = dx * 0.28;
      setTrackPosition(state.ui.balanceTab, offset, false);
      return true;
    };

    const finish = (x, cancelled = false) => {
      if (!swipe.active) return false;
      const wasDragging = swipe.dragging && swipe.locked === 'x';
      const dx = (typeof x === 'number' ? x : swipe.lastX) - swipe.startX;
      const now = performance.now();
      const vx = now - swipe.lastT < 140 ? swipe.vx : 0;
      const idx = swipe.idx;
      const width = swipe.width;
      const tab = state.ui.balanceTab;
      reset();
      if (!wasDragging) return false;
      UI.suppressClickUntil = performance.now() + 260;
      const threshold = Math.min(72, width * 0.18);
      let dir = 0;
      if (!cancelled) {
        if (dx <= -threshold || (vx < -0.35 && dx < -22)) dir = 1;
        else if (dx >= threshold || (vx > 0.35 && dx > 22)) dir = -1;
      }
      const nextIdx = clamp(idx + dir, 0, BALANCE_TABS.length - 1);
      if (nextIdx !== idx) setBalanceTab(BALANCE_TABS[nextIdx]);
      else setTrackPosition(tab, 0, true);
      return true;
    };

    // Палец: Touch Events надёжнее pointer capture на мобильных браузерах.
    // preventDefault на горизонтальном touchmove отключает скролл и жест «назад».
    vp.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) { reset(); return; }
      if (!canStart(e.target)) return;
      const t = e.touches[0];
      begin(t.clientX, t.clientY);
    }, { passive: true });

    vp.addEventListener('touchmove', (e) => {
      if (!swipe.active) return;
      if (e.touches.length !== 1) { reset(); return; }
      const t = e.touches[0];
      if (move(t.clientX, t.clientY) && e.cancelable) e.preventDefault();
    }, { passive: false });

    vp.addEventListener('touchend', (e) => {
      if (!swipe.active) return;
      const t = e.changedTouches && e.changedTouches[0];
      finish(t ? t.clientX : swipe.lastX, false);
    }, { passive: true });

    vp.addEventListener('touchcancel', () => {
      finish(swipe.lastX, true);
    }, { passive: true });

    // Мышь и перо: перетаскивание pointer-событиями.
    vp.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      if (!e.isPrimary) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!canStart(e.target)) return;
      activePointer = e.pointerId;
      begin(e.clientX, e.clientY);
    });

    vp.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePointer || !swipe.active) return;
      if (move(e.clientX, e.clientY) && swipe.dragging && capturedPointer !== e.pointerId) {
        try { vp.setPointerCapture(e.pointerId); capturedPointer = e.pointerId; } catch (err) { /* ignore */ }
      }
    });

    const endPointer = (e, cancelled) => {
      if (e.pointerId !== activePointer) return;
      activePointer = null;
      const captured = capturedPointer;
      capturedPointer = null;
      finish(e.clientX, cancelled);
      if (captured !== null) {
        try { vp.releasePointerCapture(captured); } catch (err) { /* ignore */ }
      }
    };

    vp.addEventListener('pointerup', (e) => endPointer(e, false));
    vp.addEventListener('pointercancel', (e) => endPointer(e, true));
    vp.addEventListener('lostpointercapture', (e) => {
      if (e.pointerId === activePointer) {
        activePointer = null;
        capturedPointer = null;
        finish(swipe.lastX, true);
      }
    });
  }

  /* ---------- События листа ---------- */
  function bindSheetEvents() {
    const root = $('#sheetContent');
    if (!root) return;

    root.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = e.target && e.target.id;
      if (id === 'txForm') saveTransaction();
      else if (id === 'goalForm') saveGoal();
      else if (id === 'depositForm') saveDeposit();
    });

    root.addEventListener('input', (e) => {
      const t = e.target;
      if (!(t instanceof HTMLElement)) return;
      const ds = t.dataset;

      if (ds.setting === 'thickness') {
        const value = clamp(Math.round(Number(t.value) || 28), 16, 40);
        state.settings.thickness = value;
        t.style.setProperty('--fill', `${Math.round(((value - 16) / 24) * 100)}%`);
        const label = $('#thicknessValue');
        if (label) label.textContent = `${value} px`;
        persist();
        renderPages({ animate: false });
        return;
      }
      if ('sourceColor' in ds) {
        const type = ds.type === 'income' ? 'income' : 'expense';
        const src = (state.sources[type] || []).find((s) => s.id === ds.id);
        if (!src) return;
        const color = safeColor(t.value);
        if (src.color === color) return;
        src.color = color;
        const wrap = t.closest('.color-edit');
        if (wrap) wrap.style.setProperty('--dot', color);
        persist();
        renderAll({ animate: false, instantTrack: true });
        return;
      }
      if ('txField' in ds) {
        const d = UI.txDraft;
        if (!d) return;
        const field = ds.txField;
        if (field === 'amount') {
          const clean = sanitizeAmountInput(t.value);
          if (t.value !== clean) t.value = clean;
          d.amount = clean;
        } else {
          d[field] = t.value;
        }
        if (d.errors) delete d.errors[field];
        clearFieldError(t.closest('.field'));
        return;
      }
      if (t.matches('[data-tx-new-source]')) {
        const d = UI.txDraft;
        if (!d) return;
        d.newSourceName = t.value;
        d.newSourceError = '';
        clearFieldError(t.closest('.field'));
        return;
      }
      if (t.matches('[data-tx-custom-color]')) {
        const d = UI.txDraft;
        if (!d) return;
        const color = safeColor(t.value);
        d.newSourceColor = color;
        applyCustomSwatchColor(t, color);
        return;
      }
      if ('goalField' in ds) {
        const d = UI.goalDraft;
        if (!d) return;
        const field = ds.goalField;
        if (field === 'target') {
          const clean = t.value.replace(/\D/g, '').slice(0, 9);
          if (t.value !== clean) t.value = clean;
          d.target = clean;
        } else if (field === 'start') {
          const clean = sanitizeAmountInput(t.value);
          if (t.value !== clean) t.value = clean;
          d.startAmount = clean;
        } else {
          d[field] = t.value;
        }
        if (d.errors) delete d.errors[field];
        clearFieldError(t.closest('.field'));
        return;
      }
      if ('depField' in ds) {
        const d = UI.depositDraft;
        if (!d) return;
        if (ds.depField === 'date') return;
        const clean = sanitizeAmountInput(t.value);
        if (t.value !== clean) t.value = clean;
        d.amount = clean;
        if (d.errors) delete d.errors.amount;
        clearFieldError(t.closest('.field'));
        const label = $('#depSubmit span', root);
        if (label) label.textContent = depositSubmitLabel(clean);
        return;
      }
      if (t.matches('[data-setting-source-name]')) {
        const d = UI.sourceDraft;
        if (!d) return;
        d.name = t.value;
        d.error = '';
        clearFieldError(t.closest('.field'));
        return;
      }
      if (t.matches('[data-setting-custom-color]')) {
        const d = UI.sourceDraft;
        if (!d) return;
        const color = safeColor(t.value);
        d.color = color;
        applyCustomSwatchColor(t, color);
      }
    });

    root.addEventListener('change', (e) => {
      const t = e.target;
      if (!(t instanceof HTMLElement)) return;
      const ds = t.dataset;
      if (ds.depField === 'date') {
        const d = UI.depositDraft;
        if (!d) return;
        const today = todayISO();
        d.date = t.value && t.value <= today ? t.value : today;
        if (d.errors) delete d.errors.date;
        renderSheetContent({ preserveScroll: true });
        return;
      }
      if (ds.txField === 'date' || ds.txField === 'title' || ds.txField === 'amount') {
        const d = UI.txDraft;
        if (d) d[ds.txField] = ds.txField === 'amount' ? sanitizeAmountInput(t.value) : t.value;
        return;
      }
      if ('goalField' in ds) {
        const d = UI.goalDraft;
        if (!d) return;
        if (ds.goalField === 'target') d.target = t.value.replace(/\D/g, '').slice(0, 9);
        else if (ds.goalField === 'start') d.startAmount = sanitizeAmountInput(t.value);
        else d[ds.goalField] = t.value;
        return;
      }
      if ('sourceColor' in ds) {
        const type = ds.type === 'income' ? 'income' : 'expense';
        const src = (state.sources[type] || []).find((s) => s.id === ds.id);
        if (src) { src.color = safeColor(t.value); persist(); }
      }
    });
  }

  /* ---------- Глобальные события ---------- */
  function bindGlobalEvents() {
    document.addEventListener('click', (e) => {
      if (performance.now() < UI.suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    document.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      const legend = target.closest('.legend-row');
      if (legend && legend.dataset.legendType) {
        selectLegend(legend.dataset.legendType, legend.dataset.legendKey);
        return;
      }
      const seg = target.closest('.chart-seg');
      if (seg && seg.dataset.segKey) {
        const page = seg.closest('.page');
        if (page && (page.dataset.page === 'income' || page.dataset.page === 'expense')) {
          selectLegend(page.dataset.page, seg.dataset.segKey);
        }
        return;
      }
      const actionEl = target.closest('[data-action]');
      if (!actionEl) return;
      handleAction(actionEl.dataset.action, actionEl, e);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (UI.confirm.resolve) {
          e.preventDefault();
          settleConfirm(false);
          return;
        }
        if (UI.sheet.kind) {
          e.preventDefault();
          closeSheet();
        }
        return;
      }
      if (e.key === 'Tab' && UI.sheet.kind && !UI.confirm.resolve) {
        const sheet = $('#sheet');
        const bd = $('#sheetBackdrop');
        if (!sheet || !bd || bd.hidden) return;
        const focusables = $$('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', sheet)
          .filter((el) => !el.hidden && el.offsetParent !== null && !el.closest('[hidden]'));
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (!sheet.contains(active)) {
          e.preventDefault();
          first.focus();
          return;
        }
        if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }

  function bindEvents() {
    $$('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => showScreen(btn.dataset.screen));
    });

    const fab = $('#fab');
    if (fab) {
      fab.addEventListener('click', () => {
        const tab = state.ui.balanceTab;
        const type = tab === 'income' ? 'income' : tab === 'expense' ? 'expense' : (UI.lastTxType || 'expense');
        openTransactionSheet({ type });
      });
    }

    const tabs = $('#balanceTabs');
    if (tabs) {
      tabs.addEventListener('click', (e) => {
        const btn = e.target instanceof Element ? e.target.closest('.seg-tab') : null;
        if (btn && btn.dataset.tab) setBalanceTab(btn.dataset.tab);
      });
      tabs.addEventListener('keydown', (e) => {
        const cur = state.ui.balanceTab;
        const idx = Math.max(0, BALANCE_TABS.indexOf(cur));
        let next = null;
        if (e.key === 'ArrowRight') next = (idx + 1) % BALANCE_TABS.length;
        else if (e.key === 'ArrowLeft') next = (idx - 1 + BALANCE_TABS.length) % BALANCE_TABS.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = BALANCE_TABS.length - 1;
        if (next === null) return;
        e.preventDefault();
        const tab = BALANCE_TABS[next];
        setBalanceTab(tab);
        const btn = $(`.seg-tab[data-tab="${tab}"]`, tabs);
        if (btn) btn.focus();
      });
    }

    const prevBtn = $('#prevMonth');
    const nextBtn = $('#nextMonth');
    const monthLabel = $('#monthLabel');
    if (prevBtn) prevBtn.addEventListener('click', () => changeMonth(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => changeMonth(1));
    if (monthLabel) monthLabel.addEventListener('click', jumpToCurrentMonth);

    const toastAction = $('#toastAction');
    if (toastAction) {
      toastAction.addEventListener('click', () => {
        const fn = UI.toast.action;
        hideToast();
        if (typeof fn === 'function') fn();
      });
    }

    const cOk = $('#confirmOk');
    const cCancel = $('#confirmCancel');
    const cBd = $('#confirmBackdrop');
    if (cOk) cOk.addEventListener('click', () => settleConfirm(true));
    if (cCancel) cCancel.addEventListener('click', () => settleConfirm(false));
    if (cBd) cBd.addEventListener('click', (e) => { if (e.target === cBd) settleConfirm(false); });

    const sClose = $('#sheetClose');
    const sBd = $('#sheetBackdrop');
    if (sClose) sClose.addEventListener('click', closeSheet);
    if (sBd) sBd.addEventListener('click', (e) => { if (e.target === sBd) closeSheet(); });

    bindSheetEvents();
    bindSheetDrag();
    bindSwipe();
    bindGlobalEvents();
  }

  /* ---------- PWA ---------- */
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(window.location.protocol)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => { /* офлайн-режим недоступен — не мешаем работе */ });
    });
  }

  /* ---------- Старт ---------- */
  function init() {
    UI.lastTxType = state.ui.lastTxType || 'expense';
    bindEvents();
    renderAll({ animate: true, instantTrack: true });
    showScreen(state.ui.screen, { initial: true });
    registerServiceWorker();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
