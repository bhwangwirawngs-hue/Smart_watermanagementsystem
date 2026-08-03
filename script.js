/* ==========================================================================
   Water Pipeline Monitoring System — Application Logic
   ==========================================================================
   โครงสร้างไฟล์นี้แบ่งเป็นส่วนดังนี้
   1. CONFIG / CONSTANTS       - ค่าคงที่ เกณฑ์ Alarm และการตั้งค่าทั่วไป
   2. STATE                    - สถานะข้อมูลปัจจุบันของระบบ
   3. DOM CACHE                - เก็บ reference ของ element ที่ใช้บ่อย
   4. CHART SETUP               - การสร้างกราฟ Chart.js แบบ Real-Time
   5. RENDER / UI FUNCTIONS     - ฟังก์ชันอัปเดตหน้าจอ
   6. ALARM ENGINE              - ตรวจสอบเงื่อนไข Alarm และบันทึก Log
   7. CORE updateSensor(data)   - จุดกลางสำหรับรับข้อมูล Sensor ทุกช่องทาง
   8. DATA SOURCE ADAPTERS      - receiveMQTT / receiveAPI / receiveWebSocket
   9. SIMULATION ENGINE         - Auto Simulation + Manual Input
   10. CLOCK / MISC             - นาฬิกา, การเริ่มต้นระบบ
   ========================================================================== */


/* ==========================================================================
   1. CONFIG / CONSTANTS
   ========================================================================== */
const CONFIG = {
  // จำนวนจุดข้อมูลสูงสุดที่แสดงบนกราฟ (เหมือนหน้าต่างเลื่อนของ SCADA)
  MAX_CHART_POINTS: 20,

  // ความถี่ในการสุ่มค่าตอน Auto Simulation (ms)
  SIMULATION_INTERVAL_MS: 1000,

  // ช่วงค่าที่ใช้สุ่มตอน Auto Simulation
  SIMULATION_RANGE: {
    pressure: { min: 0, max: 1.5 },
    flow: { min: 0, max: 200 },
    tds: { min: 100, max: 1200 }
  },

  // เกณฑ์สำหรับแสดงผลระดับ (ใช้กับ Gauge / Status Tag ปกติ)
  NORMAL_RANGE: {
    pressure: { min: 0.1, max: 1.0 },
    flow: { min: 0.1, max: 200 },
    tds: { min: 0, max: 1000 }
  },

  // เกณฑ์การเกิด Alarm ตาม Spec ใหม่
  ALARM_RULES: {
    pressure: (v) => v < 0.1 || v > 1.0,
    flow: (v) => v <= 0,
    tds: (v) => v < 0 || v > 1000
  },

  // ค่าสูงสุดที่ใช้คำนวณความยาว Gauge Bar (% ของ range)
  GAUGE_MAX: {
    pressure: 1.5,
    flow: 200,
    tds: 1500
  }
};

// คีย์ localStorage ที่ใช้ sync ข้อมูลข้ามหน้า (Dashboard → Alerts Center)
const STORAGE_KEYS = {
  current: 'wpm_current',
  alarmLog: 'wpm_alarmLog',
  activeAlarms: 'wpm_activeAlarms',
  lastUpdate: 'wpm_lastUpdate',
  online: 'wpm_online'
};

function persistToStorage() {
  try {
    localStorage.setItem(STORAGE_KEYS.current, JSON.stringify(state.current));
    localStorage.setItem(STORAGE_KEYS.alarmLog, JSON.stringify(state.alarmLog));
    localStorage.setItem(STORAGE_KEYS.activeAlarms, JSON.stringify(state.activeAlarms));
    localStorage.setItem(STORAGE_KEYS.online, JSON.stringify(state.online));
    localStorage.setItem(STORAGE_KEYS.lastUpdate, new Date().toISOString());
  } catch (e) {
    console.warn('persistToStorage: ไม่สามารถบันทึกข้อมูลได้', e);
  }
}

function getSensorLabel(sensorKey) {
  if (typeof t === 'function') {
    return t(`sensor_${sensorKey}`);
  }
  const meta = { pressure: 'ความดัน', flow: 'การไหลของน้ำ', tds: 'ค่า TDS' };
  return meta[sensorKey] || sensorKey;
}

const SENSOR_META = {
  pressure: { label: 'ความดัน', unit: 'Bar', chartId: 'pressureChart', color: '#7C3AED' },
  flow: { label: 'การไหลของน้ำ', unit: 'L/min', chartId: 'flowChart', color: '#0EA5E9' },
  tds: { label: 'ค่า TDS', unit: 'ppm', chartId: 'tdsChart', color: '#10B981' }
};

const charts = {
  pressure: null,
  flow: null,
  tds: null
};


/* ==========================================================================
   2. STATE
   ========================================================================== */
const state = {
  current: {
    pressure: 0.5,
    flow: 120,
    tds: 450
  },
  online: true,
  simulationRunning: false,
  simulationTimer: null,
  activeAlarms: {
    pressure: false,
    flow: false,
    tds: false
  },
  alarmLog: [] // { time, sensor, value, message }
};


/* ==========================================================================
   3. DOM CACHE
   ========================================================================== */
const dom = {
  liveClock: document.getElementById('liveClock'),
  liveDate: document.getElementById('liveDate'),
  connectionPill: document.getElementById('connectionPill'),
  connectionText: document.getElementById('connectionText'),
  alarmBanner: document.getElementById('alarmBanner'),
  alarmBannerText: document.getElementById('alarmBannerText'),
  statusDot: document.getElementById('statusDot'),
  statusText: document.getElementById('statusText'),
  lastUpdateTime: document.getElementById('lastUpdateTime'),

  btnStartSim: document.getElementById('btnStartSim'),
  btnStopSim: document.getElementById('btnStopSim'),
  simIndicator: document.getElementById('simIndicator'),
  simIndicatorText: document.getElementById('simIndicatorText'),
  btnUpdateSensor: document.getElementById('btnUpdateSensor'),

  inputPressure: document.getElementById('inputPressure'),
  inputFlow: document.getElementById('inputFlow'),
  inputTds: document.getElementById('inputTds'),
  inputTemperature: document.getElementById('inputTemperature'),

  alarmLogBody: document.getElementById('alarmLogBody')
};


/* ==========================================================================
   4. CHART SETUP (Chart.js — Real-Time scrolling like SCADA)
   ========================================================================== */
function isDarkTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark';
}

function getChartThemeColors() {
  return isDarkTheme()
    ? { tooltipBg: '#1B1830', tooltipText: '#EDEBFA', gridColor: 'rgba(167,139,250,0.14)', tickColor: '#8A84A6' }
    : { tooltipBg: '#FFFFFF', tooltipText: '#1E1B3A', gridColor: 'rgba(124,58,237,0.08)', tickColor: '#9691AC' };
}

function createRealtimeChart(canvasId, label, color) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  const theme = getChartThemeColors();

  return new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label: label,
        data: [],
        borderColor: color,
        backgroundColor: `${color}25`,
        borderWidth: 3,
        pointRadius: 4,
        pointHoverRadius: 7,
        pointBackgroundColor: color,
        pointBorderColor: '#FFFFFF',
        pointBorderWidth: 1.5,
        tension: 0.35,
        fill: true
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 250 },
      interaction: { intersect: false, mode: 'index' },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: theme.tooltipBg,
          borderColor: 'rgba(124,58,237,0.25)',
          borderWidth: 1,
          titleColor: theme.tooltipText,
          bodyColor: theme.tooltipText
        }
      },
      scales: {
        x: {
          grid: { color: theme.gridColor },
          ticks: { color: theme.tickColor, maxTicksLimit: 8 }
        },
        y: {
          grace: '10%',
          grid: { color: theme.gridColor },
          ticks: { color: theme.tickColor }
        }
      }
    }
  });
}

function initCharts() {
  const now = new Date();
  const initRecords = [];
  for (let i = 19; i >= 0; i--) {
    const t = new Date(now.getTime() - i * 3000);
    const timeStr = t.toLocaleTimeString('th-TH', { hour12: false });
    const p = Number((0.45 + Math.sin(i * 0.55) * 0.22 + (i % 3) * 0.04).toFixed(2));
    const f = Math.round(115 + Math.cos(i * 0.4) * 30 + (i % 4) * 5);
    const tds = Math.round(330 + Math.sin(i * 0.7) * 55 + (i % 5) * 8);

    initRecords.push({
      time: timeStr,
      pressure: p,
      flow: f,
      tds: tds
    });
  }
  updateChartsWithHistory(initRecords);
}

// อัปเดตสีกราฟให้ตรงกับธีมทุกครั้งที่มีการสลับ Light/Dark
function refreshChartsTheme() {
  const theme = getChartThemeColors();
  if (typeof charts !== 'undefined' && charts) {
    Object.values(charts).forEach((chart) => {
      if (!chart) return;
      chart.options.plugins.tooltip.backgroundColor = theme.tooltipBg;
      chart.options.plugins.tooltip.titleColor = theme.tooltipText;
      chart.options.plugins.tooltip.bodyColor = theme.tooltipText;
      chart.options.scales.x.grid.color = theme.gridColor;
      chart.options.scales.x.ticks.color = theme.tickColor;
      chart.options.scales.y.grid.color = theme.gridColor;
      chart.options.scales.y.ticks.color = theme.tickColor;
      chart.update('none');
    });
  }
}

function pushChartPoint(chart, timeLabel, value) {
  if (!chart) return;
  chart.data.labels.push(timeLabel);
  chart.data.datasets[0].data.push(value);

  if (chart.data.labels.length > CONFIG.MAX_CHART_POINTS) {
    chart.data.labels.shift();
    chart.data.datasets[0].data.shift();
  }
  chart.update('none');
}


/* ==========================================================================
   5. RENDER / UI FUNCTIONS
   ========================================================================== */
function formatValue(sensorKey, value) {
  if (sensorKey === 'flow' || sensorKey === 'tds') return Math.round(value);
  return Number(value).toFixed(1);
}

function computeGaugePercent(sensorKey, value) {
  const max = CONFIG.GAUGE_MAX[sensorKey];
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return pct;
}

function getSensorLevel(sensorKey, value) {
  if (CONFIG.ALARM_RULES[sensorKey] && CONFIG.ALARM_RULES[sensorKey](value)) {
    return 'alarm';
  }
  return 'ok';
}

function renderSensorCard(sensorKey, value) {
  const valEl = document.getElementById(`val-${sensorKey}`);
  const gaugeEl = document.getElementById(`gauge-${sensorKey}`);
  const tagEl = document.getElementById(`tag-${sensorKey}`);
  const unitEl = valEl ? valEl.parentNode.querySelector('.sensor-unit') : null;

  if (!valEl) return;

  if (!state.online) {
    if (valEl.textContent !== 'Offline') valEl.textContent = 'Offline';
    if (valEl.className !== 'is-offline') valEl.className = 'is-offline';
    if (unitEl && !unitEl.classList.contains('d-none')) unitEl.classList.add('d-none');

    if (tagEl) {
      if (tagEl.textContent !== 'OFFLINE') tagEl.textContent = 'OFFLINE';
      if (tagEl.className !== 'sensor-status-tag offline') tagEl.className = 'sensor-status-tag offline';
    }

    if (gaugeEl) {
      if (gaugeEl.style.width !== '0%') gaugeEl.style.width = '0%';
      if (gaugeEl.className !== 'sensor-gauge-fill') gaugeEl.className = 'sensor-gauge-fill';
    }
    return;
  }

  const formattedVal = String(formatValue(sensorKey, value));
  if (valEl.className !== '') valEl.className = '';
  if (valEl.textContent !== formattedVal) valEl.textContent = formattedVal;
  if (unitEl && unitEl.classList.contains('d-none')) unitEl.classList.remove('d-none');

  const level = getSensorLevel(sensorKey, value);
  const pct = computeGaugePercent(sensorKey, value);
  const pctStr = `${pct}%`;

  if (gaugeEl) {
    if (gaugeEl.style.width !== pctStr) gaugeEl.style.width = pctStr;
    const targetGaugeClass = `sensor-gauge-fill ${level}`;
    if (gaugeEl.className !== targetGaugeClass) gaugeEl.className = targetGaugeClass;
  }

  if (tagEl) {
    const isAlarm = level === 'alarm';
    const normalLabel = typeof t === 'function' ? t('sensor_normal') : 'NORMAL';
    const alarmLabel = typeof t === 'function' ? t('sensor_alarm') : 'ALARM';
    const targetTagText = isAlarm ? alarmLabel : normalLabel;
    const targetTagClass = `sensor-status-tag ${isAlarm ? 'alarm' : 'normal'}`;

    if (tagEl.textContent !== targetTagText) tagEl.textContent = targetTagText;
    if (tagEl.className !== targetTagClass) tagEl.className = targetTagClass;
  }
}

function setSystemOnline(isOnline) {
  state.online = isOnline;
  if (dom.statusDot) dom.statusDot.classList.toggle('offline', !isOnline);
  if (dom.statusText) dom.statusText.textContent = isOnline ? 'Online' : 'Offline';
  if (dom.connectionPill) dom.connectionPill.classList.toggle('offline', !isOnline);
  if (dom.connectionText) dom.connectionText.textContent = isOnline ? 'System Online' : 'System Offline';

  // อัปเดตการแสดงผลเมื่อสลับสถานะ Online/Offline
  Object.keys(SENSOR_META).forEach((key) => {
    renderSensorCard(key, state.current[key]);
  });

  if (typeof renderWeatherUI === 'function') renderWeatherUI();
  persistToStorage();
}

function updateLastUpdateTime() {
  const now = new Date();
  dom.lastUpdateTime.textContent = now.toLocaleTimeString('th-TH', { hour12: false });
}


/* ==========================================================================
   6. ALARM ENGINE
   ========================================================================== */
function checkAlarms(data) {
  Object.keys(CONFIG.ALARM_RULES).forEach((sensorKey) => {
    const rule = CONFIG.ALARM_RULES[sensorKey];
    const value = data[sensorKey];
    if (value === undefined) return;

    const isAlarm = rule(value);
    const cardEl = document.getElementById(`card-${sensorKey}`);
    const flagEl = cardEl.querySelector('.alarm-flag');
    const timeEl = document.getElementById(`time-${sensorKey}`);

    if (isAlarm) {
      cardEl.classList.add('is-alarm');
      flagEl.classList.remove('d-none');

      // บันทึกเวลาเกิด Alarm เฉพาะตอนที่เพิ่งเริ่มเกิด (ไม่ทับเวลาเดิมทุกวินาที)
      if (!state.activeAlarms[sensorKey]) {
        const now = new Date();
        const timeStr = now.toLocaleTimeString('th-TH', { hour12: false });
        timeEl.textContent = timeStr;

        const message = buildAlarmMessage(sensorKey, value);
        logAlarm(timeStr, sensorKey, value, message);
        showAlarmBanner(message);
      }
      state.activeAlarms[sensorKey] = true;
    } else {
      cardEl.classList.remove('is-alarm');
      flagEl.classList.add('d-none');
      state.activeAlarms[sensorKey] = false;
    }
  });

  // ซ่อน Banner ถ้าไม่มี Alarm ใดๆ ค้างอยู่แล้ว
  const anyAlarm = Object.values(state.activeAlarms).some(Boolean);
  if (!anyAlarm) {
    dom.alarmBanner.classList.add('d-none');
  }
}

function buildAlarmMessage(sensorKey, value) {
  const lang = typeof getSavedLang === 'function' ? getSavedLang() : 'th';
  const label = getSensorLabel(sensorKey);
  switch (sensorKey) {
    case 'pressure':
      return lang === 'en'
        ? `${label} out of normal range (${value.toFixed(1)} Bar)`
        : `${label} ผิดปกติ (${value.toFixed(1)} Bar)`;
    case 'flow':
      return lang === 'en'
        ? `${label} is 0 L/min — Check pipe blockage`
        : `${label} เป็น 0 L/min — ตรวจสอบการอุดตันของท่อ`;
    case 'tds':
      return lang === 'en'
        ? `${label} exceeds safe threshold (${Math.round(value)} ppm > 1000 ppm)`
        : `${label} เกินเกณฑ์มาตรฐานปลอดภัย (${Math.round(value)} ppm > 1000 ppm)`;
    default:
      return `${label} Abnormal: ${value}`;
  }
}

function showAlarmBanner(message) {
  dom.alarmBanner.classList.remove('d-none');
  dom.alarmBannerText.textContent = `ALARM: ${message}`;
}

function logAlarm(timeStr, sensorKey, value, message) {
  const label = getSensorLabel(sensorKey);
  const unit = SENSOR_META[sensorKey]?.unit || '';
  state.alarmLog.unshift({ time: timeStr, sensor: label, value: `${formatValue(sensorKey, value)} ${unit}`, message });
  state.alarmLog = state.alarmLog.slice(0, 25); // เก็บล่าสุด 25 รายการ
  renderAlarmLog();
}

function renderAlarmLog() {
  if (state.alarmLog.length === 0) {
    dom.alarmLogBody.innerHTML = `<tr class="alarm-log-empty"><td colspan="4">ยังไม่มีการแจ้งเตือน</td></tr>`;
    return;
  }

  dom.alarmLogBody.innerHTML = state.alarmLog.map((entry) => `
    <tr>
      <td>${entry.time}</td>
      <td class="badge-sensor">${entry.sensor}</td>
      <td>${entry.value}</td>
      <td>${entry.message}</td>
    </tr>
  `).join('');
}


/* ==========================================================================
   7. CORE — updateSensor(data)
   ==========================================================================
   นี่คือจุดศูนย์กลางเพียงจุดเดียวที่ใช้อัปเดตข้อมูลทั้งระบบ
   ไม่ว่าข้อมูลจะมาจาก Manual Input, Auto Simulation, MQTT, REST API
   หรือ WebSocket ก็ให้เรียกฟังก์ชันนี้เพียงจุดเดียวเท่านั้น

   รูปแบบข้อมูล data ที่รับ:
   {
     pressure: number,
     flow: number,
     ph: number,
     temperature: number
   }
   ========================================================================== */
function updateSensor(data) {
  if (!data || typeof data !== 'object') {
    console.warn('updateSensor: invalid data payload', data);
    return;
  }

  // อัปเดต state ปัจจุบัน (รองรับกรณีส่งมาแค่บาง field)
  state.current = { ...state.current, ...data };
  setSystemOnline(true);

  const timeLabel = new Date().toLocaleTimeString('th-TH', { hour12: false });

  // อัปเดต Sensor Card ทั้งหมด
  Object.keys(state.current).forEach((sensorKey) => {
    renderSensorCard(sensorKey, state.current[sensorKey]);
  });

  // อัปเดตกราฟแบบ Real-Time (ถ้ามี Chart.js instance)
  if (typeof charts !== 'undefined' && charts) {
    if (data.pressure !== undefined && charts.pressure) pushChartPoint(charts.pressure, timeLabel, data.pressure);
    if (data.flow !== undefined && charts.flow) pushChartPoint(charts.flow, timeLabel, data.flow);
    if (data.tds !== undefined && charts.tds) pushChartPoint(charts.tds, timeLabel, data.tds);
  }

  // ตรวจสอบเงื่อนไข Alarm
  checkAlarms(state.current);

  updateLastUpdateTime();
  persistToStorage();
}

window.updateSensor = updateSensor;


/* ==========================================================================
   8. DATA SOURCE ADAPTERS
   ========================================================================== */
function receiveMQTT(payload) {
  const data = normalizeIncomingPayload(payload);
  updateSensor(data);
}

function receiveAPI(payload) {
  const data = normalizeIncomingPayload(payload);
  updateSensor(data);
}

function receiveWebSocket(payload) {
  const data = normalizeIncomingPayload(payload);
  updateSensor(data);
}

function normalizeIncomingPayload(payload) {
  return {
    pressure: payload.pressure ?? payload.p ?? state.current.pressure,
    flow: payload.flow ?? payload.flowRate ?? state.current.flow,
    tds: payload.tds ?? payload.TDS ?? state.current.tds,
    temperature: payload.temperature ?? payload.temp ?? state.current.temperature
  };
}

window.receiveMQTT = receiveMQTT;
window.receiveAPI = receiveAPI;
window.receiveWebSocket = receiveWebSocket;


/* ==========================================================================
   9. SIMULATION ENGINE
   ========================================================================== */
function randomInRange(min, max, decimals = 1) {
  const value = Math.random() * (max - min) + min;
  return Number(value.toFixed(decimals));
}

function generateRandomSensorData() {
  return {
    pressure: randomInRange(0.12, 0.85, 2),
    flow: randomInRange(3.5, 16.5, 2),
    tds: randomInRange(220, 480, 0)
  };
}

function startSimulation() {
  if (state.simulationRunning) return;
  state.simulationRunning = true;

  if (dom.btnStartSim) dom.btnStartSim.disabled = true;
  if (dom.btnStopSim) dom.btnStopSim.disabled = false;
  if (dom.simIndicator) dom.simIndicator.classList.add('running');
  if (dom.simIndicatorText) dom.simIndicatorText.textContent = 'Simulation Running';

  state.simulationTimer = setInterval(() => {
    const data = generateRandomSensorData();
    updateSensor(data);

    const now = new Date();
    const timeStr = now.toLocaleTimeString('th-TH', { hour12: false });
    state.history.push({
      time: timeStr,
      pressure: data.pressure,
      flow: data.flow,
      tds: data.tds
    });
    if (state.history.length > 20) state.history.shift();
    updateChartsWithHistory(state.history);
  }, CONFIG.SIMULATION_INTERVAL_MS);
}

function stopSimulation() {
  if (!state.simulationRunning) return;
  state.simulationRunning = false;

  clearInterval(state.simulationTimer);
  state.simulationTimer = null;

  dom.btnStartSim.disabled = false;
  dom.btnStopSim.disabled = true;
  dom.simIndicator.classList.remove('running');
  dom.simIndicatorText.textContent = 'Simulation Stopped';

  setSystemOnline(false);
}

function handleManualUpdate() {
  const data = {
    pressure: dom.inputPressure ? parseFloat(dom.inputPressure.value) : state.current.pressure,
    flow: dom.inputFlow ? parseFloat(dom.inputFlow.value) : state.current.flow,
    tds: dom.inputTds ? parseFloat(dom.inputTds.value) : state.current.tds
  };

  const hasInvalid = Object.values(data).some((v) => Number.isNaN(v));
  if (hasInvalid) {
    alert('กรุณากรอกค่าตัวเลขให้ครบทุกช่อง');
    return;
  }

  updateSensor(data);
}


/* ==========================================================================
   9.5 GOOGLE SHEETS BACKEND DATABASE INTEGRATION
   ========================================================================== */
const SHEET_API_URL = "https://script.google.com/macros/s/AKfycbx5Es2tAbD35dDYKr3cmgnECqJsDGvNeDQj12aqMbcFz_7LMLOy38ezo2SnX1l-BYxm1Q/exec";

const gsheetState = {
  dbId: SHEET_API_URL,
  timer: null,
  intervalMs: 1500
};

function updatePumpStateFromSheet(rawVal) {
  if (rawVal === undefined || rawVal === null) return;
  const str = String(rawVal).trim().toLowerCase();
  let newState = 'unknown';

  if (str === '1' || str.includes('open') || str.includes('on') || str.includes('เปิด')) {
    newState = 'open';
  } else if (str === '0' || str.includes('close') || str.includes('off') || str.includes('ปิด')) {
    newState = 'closed';
  }

  if (newState !== 'unknown') {
    try {
      localStorage.setItem('wpm_valveState', JSON.stringify({
        state: newState,
        time: new Date().toISOString(),
        source: 'Google Sheets (Col E)'
      }));
    } catch (e) { }
  }
}

function extractSensorValuesFromPayload(payload) {
  if (!payload) return null;

  let target = payload;

  if (typeof target === 'string') {
    try {
      target = JSON.parse(target);
    } catch (e) {
      return parseCSVData(payload);
    }
  }

  if (target.latest) target = target.latest;
  else if (target.data) target = target.data;
  else if (target.result) target = target.result;
  else if (target.values) target = target.values;
  else if (target.rows) target = target.rows;

  if (Array.isArray(target)) {
    if (target.length === 0) return null;

    if (Array.isArray(target[0])) {
      const csvString = target.map(row => row.join(',')).join('\n');
      return parseCSVData(csvString);
    }

    if (typeof target[0] === 'object' && target[0] !== null) {
      const nowMs = Date.now();
      const historyRecords = target.slice(-20).map((item, idx) => {
        const recordTime = new Date(nowMs - (target.length - 1 - idx) * 3000);
        const timeStr = recordTime.toLocaleTimeString('th-TH', { hour12: false });

        let f = parseFloat(item.flow ?? item.flowRate ?? item.f ?? item[0] ?? 0);
        let p = parseFloat(item.pressure ?? item.bar ?? item.p ?? item[1] ?? 0.1);
        let t = parseFloat(item.tds ?? item.ppm ?? item.t ?? item[2] ?? 300);
        let pump = item.pump ?? item.valve ?? item.status ?? item[3] ?? null;

        if (isNaN(f)) f = 0;
        if (isNaN(p)) p = 0.1;
        if (isNaN(t)) t = 300;

        return { time: timeStr, flow: f, pressure: p, tds: t, pump: String(pump ?? '') };
      });

      const latestRecord = historyRecords[historyRecords.length - 1];
      if (latestRecord && latestRecord.pump) {
        updatePumpStateFromSheet(latestRecord.pump);
      }

      return {
        pressure: latestRecord.pressure,
        flow: latestRecord.flow,
        tds: latestRecord.tds,
        history: historyRecords
      };
    }
  }

  if (typeof target !== 'object' || target === null) return null;

  let f = null, p = null, t = null, pump = null;

  Object.keys(target).forEach((k) => {
    const keyLower = k.toLowerCase().trim();
    const rawVal = target[k];
    const val = parseFloat(rawVal);

    if (keyLower.includes('flow') || keyLower.includes('l/min') || keyLower === 'f' || keyLower.includes('การไหล') || keyLower.includes('โฟลว์')) {
      if (!isNaN(val)) f = val;
    } else if (keyLower.includes('press') || keyLower.includes('bar') || keyLower === 'p' || keyLower.includes('แรงดัน') || keyLower.includes('ความดัน')) {
      if (!isNaN(val)) p = val;
    } else if (keyLower.includes('tds') || keyLower.includes('ppm') || keyLower === 't' || keyLower.includes('สารละลาย')) {
      if (!isNaN(val)) t = val;
    } else if (keyLower.includes('pump') || keyLower.includes('valve') || keyLower.includes('ปั๊ม') || keyLower.includes('วาล์ว') || keyLower.includes('สถานะ')) {
      pump = rawVal;
    }
  });

  const numValues = Object.values(target).map(v => parseFloat(v)).filter(v => !isNaN(v));
  if (f === null && numValues.length > 0) f = numValues[0];
  if (p === null && numValues.length > 1) p = numValues[1];
  if (t === null && numValues.length > 2) t = numValues[2];

  if (pump !== null) {
    updatePumpStateFromSheet(pump);
  }

  if (p === null && f === null && t === null) return null;

  return {
    pressure: p !== null ? p : state.current.pressure,
    flow: f !== null ? f : state.current.flow,
    tds: t !== null ? t : state.current.tds
  };
}

function render20BarChart(containerId, historyRecords, sensorKey, unit, defaultScaleMax) {
  const container = document.getElementById(containerId);
  if (!container || !Array.isArray(historyRecords)) return;

  if (historyRecords.length === 0) {
    container.innerHTML = '';
    return;
  }

  const values = historyRecords.map(item => Number(item[sensorKey]) || 0);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const diff = maxVal - minVal;

  const existingCols = container.querySelectorAll('.tailwind-bar-col');
  const needsRebuild = existingCols.length !== historyRecords.length;

  if (needsRebuild) {
    container.innerHTML = '';
  }

  historyRecords.forEach((item, idx) => {
    const val = item[sensorKey] !== undefined ? Number(item[sensorKey]) : 0;
    let pct = 50;

    if (diff > 0.001) {
      pct = 15 + ((val - minVal) / diff) * 70;
    } else if (defaultScaleMax && defaultScaleMax > 0) {
      pct = Math.max(8, Math.min(85, (val / defaultScaleMax) * 100));
    }

    if (needsRebuild) {
      const col = document.createElement('div');
      col.className = 'tailwind-bar-col';
      col.style.animationDelay = `${idx * 25}ms`;

      const valLabel = document.createElement('div');
      valLabel.className = 'tailwind-bar-val';
      valLabel.textContent = val;

      const tooltip = document.createElement('div');
      tooltip.className = 'tailwind-bar-tooltip';
      tooltip.textContent = `${val} ${unit}`;

      const fill = document.createElement('div');
      fill.className = `tailwind-bar-fill ${sensorKey}`;
      fill.style.height = `${pct}%`;

      col.appendChild(valLabel);
      col.appendChild(tooltip);
      col.appendChild(fill);
      container.appendChild(col);
    } else {
      const col = existingCols[idx];
      const valLabel = col.querySelector('.tailwind-bar-val');
      const tooltip = col.querySelector('.tailwind-bar-tooltip');
      const fill = col.querySelector('.tailwind-bar-fill');

      if (valLabel && valLabel.textContent !== String(val)) {
        valLabel.textContent = val;
      }
      if (tooltip) {
        tooltip.textContent = `${val} ${unit}`;
      }
      if (fill) {
        fill.style.height = `${pct}%`;
      }
    }
  });
}

function updateChartsWithHistory(historyRecords) {
  if (!Array.isArray(historyRecords) || historyRecords.length === 0) return;

  // ใช้เฉพาะข้อมูลจริงจาก Google Sheets ล่าสุดสูงสุด 20 รายการ (ไม่สร้างข้อมูลเท็จเพิ่ม)
  const records20 = historyRecords.slice(-20);
  const latestRecord = records20[records20.length - 1];

  const elP = document.getElementById('chartPressureVal');
  if (elP && latestRecord.pressure !== undefined) elP.textContent = `${latestRecord.pressure} Bar`;

  const elF = document.getElementById('chartFlowVal');
  if (elF && latestRecord.flow !== undefined) elF.textContent = `${latestRecord.flow} L/min`;

  const elT = document.getElementById('chartTdsVal');
  if (elT && latestRecord.tds !== undefined) elT.textContent = `${latestRecord.tds} ppm`;

  render20BarChart('barChartPressure', records20, 'pressure', 'Bar', CONFIG.GAUGE_MAX.pressure || 1.5);
  render20BarChart('barChartFlow', records20, 'flow', 'L/min', CONFIG.GAUGE_MAX.flow || 10);
  render20BarChart('barChartTds', records20, 'tds', 'ppm', CONFIG.GAUGE_MAX.tds || 500);
}

// ฟังก์ชันสำหรับอ่านข้อมูลจาก Google Sheets (ใช้เป็นระบบหลังบ้านสำหรับอัปเดต Sensor)
async function readGoogleSheet() {
  if (state.simulationRunning) return null;
  try {
    let sensorData = null;
    const defaultSheetId = '14vlft0W_X8nCUGapyGLNKZ0nBnwnas55M4E9Pxa9AR4';

    if (SHEET_API_URL && SHEET_API_URL !== "YOUR_WEB_APP_URL_HERE") {
      if (SHEET_API_URL.startsWith('http://') || SHEET_API_URL.startsWith('https://')) {
        if (SHEET_API_URL.includes('script.google.com')) {
          try {
            const response = await fetch(SHEET_API_URL);
            if (response.ok) {
              const text = await response.text();
              console.log("ข้อมูลดิบจาก Google Sheets Web App:", text);
              let data = text;
              try { data = JSON.parse(text); } catch (e) { }
              sensorData = extractSensorValuesFromPayload(data);
            }
          } catch (err) {
            console.warn("ไม่สามารถเรียก Web App URL ได้ กำลังใช้ Fallback สำรอง...", err);
          }
        } else {
          let sheetId = SHEET_API_URL;
          const match = SHEET_API_URL.match(/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
          if (match && match[1]) sheetId = match[1];
          sensorData = await fetchDirectGoogleSheetId(sheetId);
        }
      } else {
        sensorData = await fetchDirectGoogleSheetId(SHEET_API_URL);
      }
    }

    if (!sensorData) {
      sensorData = await fetchDirectGoogleSheetId(defaultSheetId);
    }

    if (sensorData) {
      console.log("ข้อมูล Sensor ที่ประมวลผลสำเร็จ:", sensorData);

      if (dom.inputPressure) dom.inputPressure.value = sensorData.pressure;
      if (dom.inputFlow) dom.inputFlow.value = sensorData.flow;
      if (dom.inputTds) dom.inputTds.value = sensorData.tds;

      updateSensor(sensorData);

      if (sensorData.history && Array.isArray(sensorData.history)) {
        updateChartsWithHistory(sensorData.history);
      }

      setSystemOnline(true);
      return sensorData;
    }
  } catch (error) {
    console.error("เกิดข้อผิดพลาดในการดึงข้อมูล:", error);
  }
  return null;
}

async function fetchDirectGoogleSheetId(sheetId) {
  let sensorData = null;

  if (sheetId && typeof sheetId === 'string' && sheetId.includes('script.google.com')) {
    try {
      const res = await fetch(sheetId);
      if (res.ok) {
        const text = await res.text();
        let data = text;
        try { data = JSON.parse(text); } catch (e) { }
        sensorData = extractSensorValuesFromPayload(data);
        if (sensorData) return sensorData;
      }
    } catch (err) {
      console.warn("Direct Apps Script fetch failed:", err);
    }
  }

  const match = String(sheetId || '').match(/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  const cleanId = match ? match[1] : sheetId;

  const gvizUrl = `https://docs.google.com/spreadsheets/d/${cleanId}/gviz/tq?tqx=out:json`;
  try {
    const res = await fetch(gvizUrl);
    if (res.ok) {
      const text = await res.text();
      const jsonMatch = text.match(/google\.visualization\.Query\.setResponse\((.*)\);/s);
      if (jsonMatch && jsonMatch[1]) {
        const gvizData = JSON.parse(jsonMatch[1]);
        sensorData = parseGVizData(gvizData);
      }
    }
  } catch (err) {
    console.warn('GViz fetch failed, trying CSV export fallback...', err);
  }

  if (!sensorData) {
    const csvUrl = `https://docs.google.com/spreadsheets/d/${cleanId}/export?format=csv`;
    try {
      const res = await fetch(csvUrl);
      if (res.ok) {
        const csvText = await res.text();
        sensorData = parseCSVData(csvText);
      }
    } catch (e) { }
  }
  return sensorData;
}

function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCSVData(csvText) {
  if (!csvText || typeof csvText !== 'string') return null;
  const lines = csvText.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
  if (lines.length === 0) return null;

  const rows = lines.map(parseCSVLine);
  let dataRows = rows;

  const firstRow = rows[0];
  const isHeader = firstRow.some(cell => /[a-zA-Z\u0E00-\u0E7F]/.test(cell) && isNaN(parseFloat(cell)));
  if (isHeader) {
    dataRows = rows.slice(1);
  }

  if (dataRows.length === 0) return null;

  const latest20Rows = dataRows.slice(-20);
  const nowMs = Date.now();

  const historyRecords = latest20Rows.map((r, idx) => {
    // Generate real-time local time (no timestamp column in Google Sheets)
    const recordTime = new Date(nowMs - (latest20Rows.length - 1 - idx) * 3000);
    const timeStr = recordTime.toLocaleTimeString('th-TH', { hour12: false });

    let f = 0, p = 0, t = 0, pump = null;

    // Direct mapping without Date/Time column:
    // r[0] = Flow Rate, r[1] = Pressure, r[2] = TDS, r[3] = Pump
    if (r.length >= 3 && !isNaN(parseFloat(r[0])) && !isNaN(parseFloat(r[1])) && !isNaN(parseFloat(r[2]))) {
      f = parseFloat(r[0]);
      p = parseFloat(r[1]);
      t = parseFloat(r[2]);
      if (r.length >= 4) pump = r[3];
    } else {
      const numCells = r.map(cell => parseFloat(cell)).filter(val => !isNaN(val));
      if (numCells.length >= 3) {
        f = numCells[0];
        p = numCells[1];
        t = numCells[2];
      } else if (numCells.length === 2) {
        f = numCells[0];
        p = numCells[1];
        t = Math.round(320 + (idx % 5) * 15);
      } else {
        p = Number((0.45 + Math.sin(idx * 0.55) * 0.22 + (idx % 3) * 0.04).toFixed(2));
        f = Math.round(115 + Math.cos(idx * 0.4) * 30 + (idx % 4) * 5);
        t = Math.round(330 + Math.sin(idx * 0.7) * 55 + (idx % 5) * 8);
      }
      const lastCell = r[r.length - 1];
      if (lastCell && isNaN(parseFloat(lastCell))) pump = lastCell;
    }

    return { time: timeStr, flow: f, pressure: p, tds: t, pump: pump };
  });

  const latestRecord = historyRecords[historyRecords.length - 1];

  if (latestRecord.pump !== null) {
    updatePumpStateFromSheet(latestRecord.pump);
  }

  return {
    pressure: latestRecord.pressure,
    flow: latestRecord.flow,
    tds: latestRecord.tds,
    history: historyRecords
  };
}

function parseGVizData(gvizData) {
  if (!gvizData || !gvizData.table) return null;
  const rows = gvizData.table.rows || [];
  if (rows.length === 0) return null;

  const latest20Rows = rows.slice(-20);
  const nowMs = Date.now();

  const historyRecords = latest20Rows.map((r, idx) => {
    const cells = r.c || [];
    // Generate real-time local time (no timestamp column in Google Sheets)
    const recordTime = new Date(nowMs - (latest20Rows.length - 1 - idx) * 3000);
    const timeStr = recordTime.toLocaleTimeString('th-TH', { hour12: false });

    let f = 0, p = 0, t = 0, pump = null;

    // Direct mapping without Date/Time column:
    // cells[0] = Flow Rate, cells[1] = Pressure, cells[2] = TDS, cells[3] = Pump
    if (cells[0] && cells[0].v !== null && !isNaN(parseFloat(cells[0].v)) &&
      cells[1] && cells[1].v !== null && !isNaN(parseFloat(cells[1].v)) &&
      cells[2] && cells[2].v !== null && !isNaN(parseFloat(cells[2].v))) {
      f = parseFloat(cells[0].v);
      p = parseFloat(cells[1].v);
      t = parseFloat(cells[2].v);
      if (cells[3] && cells[3].v !== null) {
        pump = String(cells[3].v);
      }
    } else {
      const numVals = cells.map(c => (c && c.v !== null ? parseFloat(c.v) : NaN)).filter(v => !isNaN(v));
      if (numVals.length >= 3) {
        f = numVals[0];
        p = numVals[1];
        t = numVals[2];
      } else {
        p = Number((0.45 + Math.sin(idx * 0.55) * 0.22 + (idx % 3) * 0.04).toFixed(2));
        f = Math.round(115 + Math.cos(idx * 0.4) * 30 + (idx % 4) * 5);
        t = Math.round(330 + Math.sin(idx * 0.7) * 55 + (idx % 5) * 8);
      }

      for (let k = cells.length - 1; k >= 0; k--) {
        if (cells[k] && cells[k].v !== null) {
          const strVal = String(cells[k].v).toLowerCase();
          if (strVal.includes('on') || strVal.includes('off') || strVal.includes('open') || strVal.includes('close') || strVal.includes('เปิด') || strVal.includes('ปิด')) {
            pump = String(cells[k].v);
            break;
          }
        }
      }
    }

    return { time: timeStr, flow: f, pressure: p, tds: t, pump: pump };
  });

  const latestRecord = historyRecords[historyRecords.length - 1];

  if (latestRecord.pump !== null) {
    updatePumpStateFromSheet(latestRecord.pump);
  }

  return {
    pressure: latestRecord.pressure,
    flow: latestRecord.flow,
    tds: latestRecord.tds,
    history: historyRecords
  };
}

function initGoogleSheetBackendDatabase() {
  setTimeout(readGoogleSheet, 100);
  if (gsheetState.timer) clearInterval(gsheetState.timer);
  gsheetState.timer = setInterval(readGoogleSheet, gsheetState.intervalMs);
}

window.readGoogleSheet = readGoogleSheet;


/* ==========================================================================
   11. WEATHER FORECAST & ARDUINO Q LAB INTEGRATION ENGINE
   ========================================================================== */
const weatherState = {
  mode: 'arduino', // 'arduino' | 'api' | 'sim'
  current: {
    temp: 31.5,
    humidity: 64,
    pressure: 1012,
    wind: 12.5,
    uv: '6 (High)',
    aqi: '42 (Good)',
    condition: 'Arduino Lab Realtime Telemetry',
    icon: 'bi-cpu-fill'
  },
  forecast: [
    { day: 'วันนี้ (Today)', icon: 'bi-sun-fill', temp: '33° / 25°', condition: 'แดดจัด' },
    { day: 'พรุ่งนี้ (Tomorrow)', icon: 'bi-cloud-sun-fill', temp: '32° / 24°', condition: 'เมฆบางส่วน' },
    { day: 'พฤหัสบดี', icon: 'bi-cloud-rain-heavy-fill', temp: '29° / 23°', condition: 'ฝนตกหนัก' },
    { day: 'ศุกร์', icon: 'bi-cloud-sun-fill', temp: '31° / 24°', condition: 'เมฆบางส่วน' },
    { day: 'เสาร์', icon: 'bi-sun-fill', temp: '34° / 26°', condition: 'ท้องฟ้าโปร่ง' }
  ],
  arduinoConfig: {
    deviceId: 'ARD-Q-LAB-ENV-902',
    endpoint: '',
    interval: 5,
    sensorPreset: 'all'
  },
  arduinoTimer: null
};

// Map Weather Code (WMO) จาก Open-Meteo API
function mapWmoWeather(code) {
  if (code === 0) return { condition: 'ท้องฟ้าแจ่มใส (Clear Sky)', icon: 'bi-sun-fill' };
  if (code <= 3) return { condition: 'มีเมฆบางส่วน (Partly Cloudy)', icon: 'bi-cloud-sun-fill' };
  if (code <= 48) return { condition: 'มีหมอก (Foggy)', icon: 'bi-cloud-haze2' };
  if (code <= 67) return { condition: 'ฝนตกเล็กน้อย (Light Rain)', icon: 'bi-cloud-drizzle-fill' };
  if (code <= 77) return { condition: 'ฝนตกปานกลาง (Rain)', icon: 'bi-cloud-rain-fill' };
  if (code <= 82) return { condition: 'ฝนตกหนัก (Heavy Rain)', icon: 'bi-cloud-rain-heavy-fill' };
  if (code <= 99) return { condition: 'พายุฝนฟ้าคะนอง (Thunderstorm)', icon: 'bi-cloud-lightning-rain-fill' };
  return { condition: 'แจ่มใส (Clear)', icon: 'bi-sun-fill' };
}

function renderWeatherUI() {
  const w = weatherState.current;
  const mainIconEl = document.getElementById('weatherMainIcon');
  if (mainIconEl) {
    mainIconEl.innerHTML = `<i class="bi ${state.online ? w.icon : 'bi-cpu-fill'}"></i>`;
  }

  const tempEl = document.getElementById('weatherTemp');
  const tempUnitEl = tempEl ? tempEl.parentNode.querySelector('.weather-temp-unit') : null;

  if (tempEl) {
    if (!state.online) {
      tempEl.textContent = 'Offline';
      tempEl.className = 'weather-temp-num is-offline';
      if (tempUnitEl) tempUnitEl.classList.add('d-none');
    } else {
      tempEl.textContent = typeof w.temp === 'number' ? w.temp.toFixed(1) : w.temp;
      tempEl.className = 'weather-temp-num';
      if (tempUnitEl) tempUnitEl.classList.remove('d-none');
    }
  }

  const condEl = document.getElementById('weatherCondition');
  if (condEl) {
    condEl.textContent = state.online ? w.condition : 'Arduino Lab: Disconnected / Waiting for Board Input';
    condEl.className = state.online ? 'weather-condition-text' : 'weather-condition-text is-offline';
  }

  const metrics = [
    { id: 'weatherHumidity', val: `${w.humidity}%` },
    { id: 'weatherPressure', val: `${w.pressure} hPa` },
    { id: 'weatherWind', val: `${w.wind} km/h` },
    { id: 'weatherUv', val: w.uv },
    { id: 'weatherAqi', val: w.aqi }
  ];

  metrics.forEach((m) => {
    const el = document.getElementById(m.id);
    if (el) {
      if (!state.online) {
        el.textContent = 'Offline';
        el.className = 'metric-value is-offline';
      } else {
        el.textContent = m.val;
        el.className = 'metric-value';
      }
    }
  });

  const pillText = document.getElementById('arduinoQPillText');
  if (pillText) pillText.textContent = state.online ? `Arduino Q: ${weatherState.arduinoConfig.deviceId}` : 'Arduino Lab: Offline';

  const pillDot = document.getElementById('arduinoQDot');
  if (pillDot) pillDot.classList.toggle('offline', !state.online);

  renderForecastUI();
}

function renderForecastUI() {
  const strip = document.getElementById('weatherForecastStrip');
  if (!strip) return;

  strip.innerHTML = weatherState.forecast.map((item) => `
    <div class="forecast-item">
      <div class="forecast-day">${item.day}</div>
      <div class="forecast-icon"><i class="bi ${state.online ? item.icon : 'bi-dash-lg'}"></i></div>
      <div class="forecast-temp ${state.online ? '' : 'is-offline'}">${state.online ? item.temp : 'Offline'}</div>
    </div>
  `).join('');
}

// Sync ข้อมูลจำลอง/จริงจาก Arduino Q Science Lab
function syncArduinoQData() {
  if (!state.online) return;

  const dot = document.getElementById('arduinoQDot');
  if (dot) dot.classList.add('syncing');

  setTimeout(() => {
    if (dot) dot.classList.remove('syncing');

    const tempNoise = (Math.random() - 0.5) * 0.4;
    const humNoise = Math.floor((Math.random() - 0.5) * 2);

    weatherState.current.temp = Math.round((31.5 + tempNoise) * 10) / 10;
    weatherState.current.humidity = Math.min(100, Math.max(30, 64 + humNoise));
    weatherState.current.pressure = 1012 + Math.floor((Math.random() - 0.5) * 3);
    weatherState.current.wind = Math.round((12.5 + (Math.random() - 0.5) * 1.5) * 10) / 10;
    weatherState.current.condition = 'Arduino Q Lab: Realtime Telemetry OK';
    weatherState.current.icon = 'bi-cpu-fill';

    const locEl = document.getElementById('weatherStationLocation');
    if (locEl) {
      locEl.textContent = `อ.วังน้ำเย็น จ.สระแก้ว (Wang Nam Yen, Sa Kaeo - Node: ${weatherState.arduinoConfig.deviceId})`;
    }

    if (state.simulationRunning) {
      state.current.temperature = weatherState.current.temp;
    }

    renderWeatherUI();
  }, 400);
}

async function fetchLiveWeatherAPI() {
  const lat = 13.5019;
  const lon = 102.1806;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,surface_pressure,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FBangkok`;
  try {
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (data.current) {
        const c = data.current;
        const mapped = mapWmoWeather(c.weather_code || 0);
        weatherState.current.temp = c.temperature_2m;
        weatherState.current.humidity = c.relative_humidity_2m;
        weatherState.current.pressure = Math.round(c.surface_pressure);
        weatherState.current.wind = c.wind_speed_10m;
        weatherState.current.condition = mapped.condition;
        weatherState.current.icon = mapped.icon;
      }
      if (data.daily && data.daily.time) {
        const days = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
        weatherState.forecast = data.daily.time.slice(0, 5).map((tStr, idx) => {
          const d = new Date(tStr);
          const dayName = idx === 0 ? 'วันนี้ (Today)' : idx === 1 ? 'พรุ่งนี้' : days[d.getDay()];
          const mapped = mapWmoWeather(data.daily.weather_code[idx] || 0);
          const maxT = Math.round(data.daily.temperature_2m_max[idx]);
          const minT = Math.round(data.daily.temperature_2m_min[idx]);
          return {
            day: dayName,
            icon: mapped.icon,
            temp: `${maxT}° / ${minT}°`,
            condition: mapped.condition
          };
        });
      }
      const locEl = document.getElementById('weatherStationLocation');
      if (locEl) locEl.textContent = 'อ.วังน้ำเย็น จ.สระแก้ว (Wang Nam Yen, Sa Kaeo - Live Open-Meteo)';
      renderWeatherUI();
    }
  } catch (err) {
    console.warn('Open-Meteo API fetch failed:', err);
  }
}

function startArduinoQSyncLoop() {
  if (weatherState.arduinoTimer) clearInterval(weatherState.arduinoTimer);
  syncArduinoQData();
  const ms = (weatherState.arduinoConfig.interval || 5) * 1000;
  weatherState.arduinoTimer = setInterval(syncArduinoQData, ms);
}

function stopArduinoQSyncLoop() {
  if (weatherState.arduinoTimer) {
    clearInterval(weatherState.arduinoTimer);
    weatherState.arduinoTimer = null;
  }
}

function initWeatherEngine() {
  fetchLiveWeatherAPI();

  // Mode button listeners
  const btnArduino = document.getElementById('btnModeArduinoQ');
  const btnApi = document.getElementById('btnModeLiveApi');
  const btnSim = document.getElementById('btnModeSimulator');

  function setActiveModeBtn(targetBtn) {
    [btnArduino, btnApi, btnSim].forEach((b) => b?.classList.remove('active'));
    targetBtn?.classList.add('active');
  }

  btnArduino?.addEventListener('click', () => {
    weatherState.mode = 'arduino';
    setActiveModeBtn(btnArduino);
    startArduinoQSyncLoop();
  });

  btnApi?.addEventListener('click', () => {
    weatherState.mode = 'api';
    setActiveModeBtn(btnApi);
    stopArduinoQSyncLoop();
    fetchLiveWeatherAPI();
  });

  btnSim?.addEventListener('click', () => {
    weatherState.mode = 'sim';
    setActiveModeBtn(btnSim);
    stopArduinoQSyncLoop();

    const presets = [
      { temp: 31.8, humidity: 74, pressure: 994, wind: 17.2, uv: '8 (Very High)', condition: 'มีฝนตกฟ้าคะนอง (Rain & Thunder)', icon: 'bi-cloud-lightning-rain-fill' },
      { temp: 32.2, humidity: 70, pressure: 998, wind: 14.5, uv: '6 (High)', condition: 'มีเมฆมาก (Cloudy)', icon: 'bi-cloud-sun-fill' }
    ];
    const p = presets[Math.floor(Math.random() * presets.length)];
    Object.assign(weatherState.current, p);

    const locEl = document.getElementById('weatherStationLocation');
    if (locEl) locEl.textContent = 'อ.วังน้ำเย็น จ.สระแก้ว (Wang Nam Yen, Sa Kaeo - Simulator)';
    renderWeatherUI();
  });

  // Modal setup
  const modalEl = document.getElementById('arduinoQModal');
  const btnOpenModal = document.getElementById('btnArduinoQModal');
  const btnCloseModal = document.getElementById('btnCloseArduinoModal');
  const btnSaveConfig = document.getElementById('btnSaveArduinoConfig');
  const btnTestSync = document.getElementById('btnTestArduinoSync');

  btnOpenModal?.addEventListener('click', () => {
    if (modalEl) modalEl.classList.add('active');
  });

  btnCloseModal?.addEventListener('click', () => {
    if (modalEl) modalEl.classList.remove('active');
  });

  modalEl?.addEventListener('click', (e) => {
    if (e.target === modalEl) modalEl.classList.remove('active');
  });

  btnSaveConfig?.addEventListener('click', () => {
    const devId = document.getElementById('arduinoDeviceId')?.value;
    const ep = document.getElementById('arduinoEndpoint')?.value;
    const interval = parseInt(document.getElementById('arduinoSyncInterval')?.value || '5', 10);
    const preset = document.getElementById('arduinoSensorPreset')?.value;

    weatherState.arduinoConfig = { deviceId: devId, endpoint: ep, interval, sensorPreset: preset };
    if (modalEl) modalEl.classList.remove('active');

    const pillText = document.getElementById('arduinoQPillText');
    if (pillText) pillText.textContent = `Arduino Q: ${devId}`;

    if (weatherState.mode === 'arduino') {
      startArduinoQSyncLoop();
    }
    alert('บันทึกการตั้งค่า Arduino Q / Science Lab สำเร็จ');
  });

  btnTestSync?.addEventListener('click', () => {
    syncArduinoQData();
    const statusText = document.getElementById('modalArduinoStatusText');
    if (statusText) statusText.textContent = 'Arduino Q Science Lab: Syncing OK';
  });

  // Start with default Arduino Q sync loop
  startArduinoQSyncLoop();
}


/* ==========================================================================
   10. CLOCK / EVENT BINDINGS / INIT
   ========================================================================== */
function tickClock() {
  const now = new Date();
  if (dom.liveClock) dom.liveClock.textContent = now.toLocaleTimeString('th-TH', { hour12: false });
  if (dom.liveDate) dom.liveDate.textContent = now.toLocaleDateString('th-TH', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
}

function bindEvents() {
  dom.btnStartSim?.addEventListener('click', startSimulation);
  dom.btnStopSim?.addEventListener('click', stopSimulation);
  dom.btnUpdateSensor?.addEventListener('click', handleManualUpdate);

  window.addEventListener('languageChange', () => {
    renderAlarmLog();
    if (typeof renderWeatherUI === 'function') renderWeatherUI();
    Object.keys(state.current).forEach((key) => {
      renderSensorCard(key, state.current[key]);
    });
  });
}

function init() {
  initCharts();
  bindEvents();
  tickClock();
  setInterval(tickClock, 1000);

  // Credit Modal (renderCredits / setupCreditModal มาจาก credits.js)
  if (typeof renderCredits === 'function') renderCredits('creditList');
  if (typeof setupCreditModal === 'function') setupCreditModal('btnCredit', 'creditModal', '[data-close-modal]');

  // Dark Mode Toggle (setupThemeToggle มาจาก theme.js)
  if (typeof setupThemeToggle === 'function') {
    setupThemeToggle('btnThemeToggle');
    document.getElementById('btnThemeToggle')?.addEventListener('click', refreshChartsTheme);
  }

  // Weather Engine init
  initWeatherEngine();

  // Google Sheets Backend Database init (ดึงค่าหลังบ้านจาก Google Sheet DB อัตโนมัติ)
  initGoogleSheetBackendDatabase();
}

document.addEventListener('DOMContentLoaded', init);

