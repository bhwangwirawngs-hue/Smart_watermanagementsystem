/* ==========================================================================
   alerts.js — Alerts / Anomaly Center
   ==========================================================================
   หน้านี้แสดงการแจ้งเตือนความเสียหาย/ความผิดปกติของระบบท่อน้ำ โดยจะ:
     1) ซิงก์ข้อมูลแบบ Real-Time จากหน้า Dashboard (index.html) ผ่าน localStorage
        — เปิดหน้า Dashboard ไว้อีกแท็บ ระบบจะอัปเดตหน้านี้ให้อัตโนมัติทันที
     2) ถ้ายังไม่มีข้อมูล สามารถกด "ทดลองจำลองข้อมูล" เพื่อดูตัวอย่างการทำงานได้
     3) แสดงประวัติคำสั่งเปิด/ปิดวาล์วล่าสุดจากหน้า Control (control.html)
   ========================================================================== */

const STORAGE_KEYS = {
  current: 'wpm_current',
  alarmLog: 'wpm_alarmLog',
  activeAlarms: 'wpm_activeAlarms',
  lastUpdate: 'wpm_lastUpdate',
  online: 'wpm_online',
  valveLog: 'wpm_valveLog'
};

// เกณฑ์ Alarm — ต้องตรงกับ CONFIG.ALARM_RULES ใน script.js ของหน้า Dashboard
const ALARM_RULES = {
  pressure: (v) => v < 0.1 || v > 1.0,
  flow: (v) => v <= 0,
  tds: (v) => v < 0 || v > 1000
};

const SENSOR_META = {
  pressure: { label: 'Pressure', unit: 'Bar' },
  flow: { label: 'Flow Rate', unit: 'L/min' },
  tds: { label: 'TDS Level', unit: 'ppm' }
};

const state = {
  current: null,
  activeAlarms: { pressure: false, flow: false, tds: false },
  alarmLog: [],
  lastUpdate: null,
  online: true,
  valveLog: [],
  filter: 'all',
  demoRunning: false,
  demoTimer: null
};

const dom = {
  syncEmptyState: document.getElementById('syncEmptyState'),
  btnRunDemo: document.getElementById('btnRunDemo'),

  alarmBanner: document.getElementById('alarmBanner'),
  alarmBannerText: document.getElementById('alarmBannerText'),

  summaryStatusIcon: document.getElementById('summaryStatusIcon'),
  summaryStatusValue: document.getElementById('summaryStatusValue'),
  summaryActiveCount: document.getElementById('summaryActiveCount'),
  summaryTotalCount: document.getElementById('summaryTotalCount'),
  summaryLastUpdate: document.getElementById('summaryLastUpdate'),

  activeAlarmCards: document.getElementById('activeAlarmCards'),

  alarmFilter: document.getElementById('alarmFilter'),
  alarmLogBody: document.getElementById('alarmLogBody'),

  systemEventList: document.getElementById('systemEventList'),

  lineAlertEnabled: document.getElementById('lineAlertEnabled'),
  lineAlertWebhook: document.getElementById('lineAlertWebhook'),
  btnLineAlertTest: document.getElementById('btnLineAlertTest'),
  lineAlertStatus: document.getElementById('lineAlertStatus')
};

/* ==========================================================================
   LOAD FROM STORAGE
   ========================================================================== */
function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function loadFromStorage() {
  state.current = readJSON(STORAGE_KEYS.current, null);
  state.activeAlarms = readJSON(STORAGE_KEYS.activeAlarms, { pressure: false, flow: false, ph: false });
  state.alarmLog = readJSON(STORAGE_KEYS.alarmLog, []);
  state.online = readJSON(STORAGE_KEYS.online, false);
  state.lastUpdate = localStorage.getItem(STORAGE_KEYS.lastUpdate);
  state.valveLog = readJSON(STORAGE_KEYS.valveLog, []);
}

/* ==========================================================================
   RENDER
   ========================================================================== */
function isDataStale() {
  if (!state.lastUpdate) return true;
  const diffMs = Date.now() - new Date(state.lastUpdate).getTime();
  return diffMs > 6000; // ไม่มีข้อมูลใหม่เกิน 6 วินาที ถือว่าขาดการเชื่อมต่อ
}

function renderEmptyState() {
  const hasData = Boolean(state.current);
  dom.syncEmptyState.classList.toggle('d-none', hasData);
}

function renderSummary() {
  const stale = isDataStale();
  const online = state.online && !stale;

  dom.summaryStatusValue.textContent = state.current
    ? (online ? 'Online' : 'Offline / ไม่มีข้อมูลใหม่')
    : 'ไม่มีข้อมูล';
  dom.summaryStatusIcon.style.opacity = online ? 1 : 0.55;

  const activeCount = Object.values(state.activeAlarms).filter(Boolean).length;
  dom.summaryActiveCount.textContent = activeCount;

  dom.summaryTotalCount.textContent = state.alarmLog.length;

  dom.summaryLastUpdate.textContent = state.lastUpdate
    ? new Date(state.lastUpdate).toLocaleTimeString('th-TH', { hour12: false })
    : '--:--:--';
}

function renderAlarmBanner() {
  const activeSensors = Object.keys(state.activeAlarms).filter((k) => state.activeAlarms[k]);
  if (activeSensors.length === 0) {
    dom.alarmBanner.classList.add('d-none');
    return;
  }
  const names = activeSensors.map((k) => SENSOR_META[k].label).join(', ');
  dom.alarmBanner.classList.remove('d-none');
  dom.alarmBannerText.textContent = `ALARM: ตรวจพบความผิดปกติที่ ${names} — กรุณาตรวจสอบระบบ`;
}

function renderActiveAlarmCards() {
  if (!state.current) {
    dom.activeAlarmCards.innerHTML = `
      <div class="col-12">
        <div class="alert-card text-center">
          <span class="text-muted" style="font-size:0.85rem;">ยังไม่มีข้อมูล Sensor — เชื่อมต่อกับ Dashboard หรือทดลองจำลองข้อมูล</span>
        </div>
      </div>`;
    return;
  }

  dom.activeAlarmCards.innerHTML = Object.keys(SENSOR_META).map((key) => {
    const meta = SENSOR_META[key];
    const value = state.current[key];
    const isAlarm = Boolean(state.activeAlarms[key]);
    const displayValue = key === 'flow' ? Math.round(value) : Number(value).toFixed(1);

    return `
      <div class="col-12 col-md-4">
        <div class="alert-card ${isAlarm ? 'is-alarm' : ''}">
          <div class="alert-card-top">
            <span class="alert-card-sensor">${meta.label}</span>
            <span class="alert-card-tag">${isAlarm ? 'ALARM' : 'NORMAL'}</span>
          </div>
          <div class="alert-card-value">ค่าปัจจุบัน: ${displayValue} ${meta.unit}</div>
          <div class="alert-card-time">${isAlarm ? 'ตรวจพบความผิดปกติ — ต้องตรวจสอบทันที' : 'อยู่ในเกณฑ์ปกติ'}</div>
        </div>
      </div>`;
  }).join('');
}

function renderAlarmLog() {
  const filtered = state.filter === 'all'
    ? state.alarmLog
    : state.alarmLog.filter((e) => e.sensor === state.filter);

  if (filtered.length === 0) {
    dom.alarmLogBody.innerHTML = `<tr class="alarm-log-empty"><td colspan="4">ยังไม่มีการแจ้งเตือน</td></tr>`;
    return;
  }

  dom.alarmLogBody.innerHTML = filtered.map((entry) => `
    <tr>
      <td>${entry.time}</td>
      <td class="badge-sensor">${entry.sensor}</td>
      <td>${entry.value}</td>
      <td>${entry.message}</td>
    </tr>
  `).join('');
}

function renderSystemEvents() {
  if (!state.valveLog || state.valveLog.length === 0) {
    dom.systemEventList.innerHTML = `<li class="event-empty">ยังไม่มีเหตุการณ์</li>`;
    return;
  }

  dom.systemEventList.innerHTML = state.valveLog.slice(0, 15).map((e) => `
    <li class="event-item">
      <i class="bi bi-toggle2-on"></i>
      <div class="event-item-body">
        <div class="event-item-title">${e.command}</div>
        <div class="event-item-meta">${e.time} · ${e.channel} · ${e.result}</div>
      </div>
    </li>
  `).join('');
}

function renderAll() {
  renderEmptyState();
  renderSummary();
  renderAlarmBanner();
  renderActiveAlarmCards();
  renderAlarmLog();
  renderSystemEvents();
}

/* ==========================================================================
   LIVE SYNC — รับข้อมูลใหม่จากแท็บ Dashboard / Control แบบ Real-Time
   ========================================================================== */
function handleStorageEvent(e) {
  if (!Object.values(STORAGE_KEYS).includes(e.key)) return;
  loadFromStorage();
  renderAll();
}

window.addEventListener('storage', handleStorageEvent);

// สำรอง: บาง browser/บางกรณี storage event อาจไม่ยิง จึง poll เบา ๆ ทุก 2 วิ
setInterval(() => {
  loadFromStorage();
  renderAll();
}, 2000);

/* ==========================================================================
   DEMO SIMULATION (เมื่อไม่มีข้อมูลจาก Dashboard)
   ========================================================================== */
function randomInRange(min, max, decimals = 1) {
  const value = Math.random() * (max - min) + min;
  return Number(value.toFixed(decimals));
}

function generateDemoData() {
  return {
    pressure: randomInRange(0.0, 1.2, 2),
    flow: randomInRange(0, 200, 0),
    tds: randomInRange(100, 1200, 0)
  };
}

function buildAlarmMessage(sensorKey, value) {
  switch (sensorKey) {
    case 'pressure':
      return value > 1.0
        ? `Pressure สูงเกินกำหนด (${value.toFixed(2)} Bar > 1.0 Bar)`
        : `Pressure ต่ำกว่ากำหนด (${value.toFixed(2)} Bar < 0.1 Bar)`;
    case 'flow':
      return `Flow Rate เป็น 0 L/min — ตรวจสอบการอุดตันของท่อ`;
    case 'tds':
      return `TDS Level เกินเกณฑ์มาตรฐานปลอดภัย (${Math.round(value)} ppm > 1000 ppm)`;
    default:
      return `${SENSOR_META[sensorKey]?.label || sensorKey} มีค่าผิดปกติ: ${value}`;
  }
}

function runDemoTick() {
  const data = generateDemoData();
  state.current = data;
  state.online = true;
  state.lastUpdate = new Date().toISOString();

  Object.keys(ALARM_RULES).forEach((key) => {
    const isAlarm = ALARM_RULES[key](data[key]);
    const wasAlarm = state.activeAlarms[key];
    state.activeAlarms[key] = isAlarm;

    if (isAlarm && !wasAlarm) {
      const timeStr = new Date().toLocaleTimeString('th-TH', { hour12: false });
      const meta = SENSOR_META[key];
      const displayValue = key === 'flow' ? Math.round(data[key]) : data[key].toFixed(1);
      const message = buildAlarmMessage(key, data[key]);
      state.alarmLog.unshift({
        time: timeStr,
        sensor: meta.label,
        value: `${displayValue} ${meta.unit}`,
        message: message
      });
      state.alarmLog = state.alarmLog.slice(0, 25);

      // ส่งแจ้งเตือนไปยัง LINE (ถ้าตั้งค่า Webhook ไว้)
      if (typeof sendLineAlert === 'function') {
        sendLineAlert(meta.label, `${displayValue} ${meta.unit}`, message);
      }
    }
  });

  // เผยแพร่กลับไปที่ localStorage เผื่อมีแท็บอื่นเปิดอยู่
  try {
    localStorage.setItem(STORAGE_KEYS.current, JSON.stringify(state.current));
    localStorage.setItem(STORAGE_KEYS.activeAlarms, JSON.stringify(state.activeAlarms));
    localStorage.setItem(STORAGE_KEYS.alarmLog, JSON.stringify(state.alarmLog));
    localStorage.setItem(STORAGE_KEYS.online, JSON.stringify(true));
    localStorage.setItem(STORAGE_KEYS.lastUpdate, state.lastUpdate);
  } catch (e) { /* ignore */ }

  renderAll();
}

function toggleDemo() {
  if (state.demoRunning) {
    clearInterval(state.demoTimer);
    state.demoTimer = null;
    state.demoRunning = false;
    dom.btnRunDemo.innerHTML = `<i class="bi bi-play-fill"></i> ทดลองจำลองข้อมูล`;
    return;
  }

  state.demoRunning = true;
  dom.btnRunDemo.innerHTML = `<i class="bi bi-stop-fill"></i> หยุดจำลองข้อมูล`;
  runDemoTick();
  state.demoTimer = setInterval(runDemoTick, 1000);
}

/* ==========================================================================
   INIT
   ========================================================================== */
function bindEvents() {
  dom.btnRunDemo?.addEventListener('click', toggleDemo);
  dom.alarmFilter?.addEventListener('change', (e) => {
    state.filter = e.target.value;
    renderAlarmLog();
  });
  window.addEventListener('languageChange', () => {
    renderAll();
  });
}

function tickClock() {
  const liveClock = document.getElementById('liveClock');
  const liveDate = document.getElementById('liveDate');
  if (!liveClock && !liveDate) return;

  const now = new Date();
  if (liveClock) liveClock.textContent = now.toLocaleTimeString('th-TH', { hour12: false });
  if (liveDate) liveDate.textContent = now.toLocaleDateString('th-TH', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
}

function init() {
  bindEvents();
  loadFromStorage();
  renderAll();
  tickClock();
  setInterval(tickClock, 1000);

  if (typeof renderCredits === 'function') renderCredits('creditList');
  if (typeof setupCreditModal === 'function') setupCreditModal('btnCredit', 'creditModal', '[data-close-modal]');

  // Dark Mode Toggle
  if (typeof setupThemeToggle === 'function') setupThemeToggle('btnThemeToggle');
}

document.addEventListener('DOMContentLoaded', init);
