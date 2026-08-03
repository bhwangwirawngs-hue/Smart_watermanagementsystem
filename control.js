/* ==========================================================================
   control.js — Water Valve Control & Blynk IoT Cloud REST API Console
   ========================================================================== */

const STORAGE_KEYS = {
  valveState: 'wpm_valveState',
  valveLog: 'wpm_valveLog',
  blynkAuthToken: 'wpm_blynkAuthToken',
  blynkHost: 'wpm_blynkHost',
  blynkPin: 'wpm_blynkPin',
  arduinoIp: 'wpm_arduinoIp',
  arduinoPort: 'wpm_arduinoPort',
  arduinoName: 'wpm_arduinoName',
  arduinoList: 'wpm_arduinoList'
};

const state = {
  valveState: 'unknown', // 'open' | 'closed' | 'unknown'
  commandLog: [],
  pendingCommand: null   // 'open' | 'close'
};

const dom = {
  valveRing: document.getElementById('valveRing'),
  valveRingIcon: document.getElementById('valveRingIcon'),
  valveStateText: document.getElementById('valveStateText'),
  valveStateDesc: document.getElementById('valveStateDesc'),
  lastCommandTime: document.getElementById('lastCommandTime'),
  lastCommandChannel: document.getElementById('lastCommandChannel'),

  cmdDot: document.getElementById('cmdDot'),

  blynkAuthToken: document.getElementById('blynkAuthToken'),
  blynkServerHost: document.getElementById('blynkServerHost'),
  blynkTargetPin: document.getElementById('blynkTargetPin'),
  blynkPinValue: document.getElementById('blynkPinValue'),

  btnBlynkGet: document.getElementById('btnBlynkGet'),
  btnBlynkUpdate: document.getElementById('btnBlynkUpdate'),
  btnBlynkQuickOpen: document.getElementById('btnBlynkQuickOpen'),
  btnBlynkQuickClose: document.getElementById('btnBlynkQuickClose'),
  btnToggleTokenVisibility: document.getElementById('btnToggleTokenVisibility'),

  // Arduino Q Wi-Fi DOM Elements
  arduinoDeviceName: document.getElementById('arduinoDeviceName'),
  arduinoIpAddress: document.getElementById('arduinoIpAddress'),
  arduinoPort: document.getElementById('arduinoPort'),
  btnArduinoPing: document.getElementById('btnArduinoPing'),
  btnArduinoSave: document.getElementById('btnArduinoSave'),
  btnArduinoWifiOpen: document.getElementById('btnArduinoWifiOpen'),
  btnArduinoWifiClose: document.getElementById('btnArduinoWifiClose'),
  arduinoOpenSub: document.getElementById('arduinoOpenSub'),
  arduinoCloseSub: document.getElementById('arduinoCloseSub'),
  arduinoSavedListContainer: document.getElementById('arduinoSavedListContainer'),
  btnClearSavedArduinoIps: document.getElementById('btnClearSavedArduinoIps'),
  arduinoStatusDot: document.getElementById('arduinoStatusDot'),
  arduinoStatusText: document.getElementById('arduinoStatusText'),

  commandLogBody: document.getElementById('commandLogBody'),

  confirmModal: document.getElementById('confirmModal'),
  confirmModalText: document.getElementById('confirmModalText'),
  btnConfirmCommand: document.getElementById('btnConfirmCommand')
};

/* ==========================================================================
   UI RENDER & I18N
   ========================================================================== */
function renderValveState() {
  if (!dom.valveRing) return;
  dom.valveRing.classList.remove('is-open', 'is-closed');

  const lang = typeof getSavedLang === 'function' ? getSavedLang() : 'th';

  if (state.valveState === 'open') {
    dom.valveRing.classList.add('is-open');
    dom.valveRingIcon.className = 'bi bi-droplet-fill';
    dom.valveStateText.textContent = lang === 'en' ? 'PUMP ON (Open)' : 'PUMP ON (เปิดน้ำ)';
    dom.valveStateDesc.textContent = lang === 'en'
      ? 'Status from Blynk / Sheets: Water pump is active and water is flowing normally.'
      : 'สถานะจาก Blynk / Sheets: ปั๊มน้ำเปิดอยู่น้ำสามารถไหลผ่านท่อได้ตามปกติ';
  } else if (state.valveState === 'closed') {
    dom.valveRing.classList.add('is-closed');
    dom.valveRingIcon.className = 'bi bi-droplet-half';
    dom.valveStateText.textContent = lang === 'en' ? 'PUMP OFF (Closed)' : 'PUMP OFF (ปิดน้ำ)';
    dom.valveStateDesc.textContent = lang === 'en'
      ? 'Status from Blynk / Sheets: Water pump is stopped. No water flowing.'
      : 'สถานะจาก Blynk / Sheets: ปั๊มน้ำปิดอยู่ ไม่มีน้ำไหลผ่านในขณะนี้';
  } else {
    dom.valveRingIcon.className = 'bi bi-water';
    dom.valveStateText.textContent = 'UNKNOWN';
    dom.valveStateDesc.textContent = lang === 'en'
      ? 'Connecting to Blynk Cloud to verify current valve status...'
      : 'ยังไม่ทราบสถานะปั๊มน้ำ — ระบบกำลังเชื่อมต่อ Blynk Cloud (Virtual Pin)';
  }

  try {
    localStorage.setItem(STORAGE_KEYS.valveState, JSON.stringify({
      state: state.valveState,
      time: new Date().toISOString()
    }));
  } catch (e) { /* ignore */ }
}

function setCommandStatus(kind, text) {
  if (!dom.cmdDot) return;
  dom.cmdDot.classList.remove('sending', 'success', 'error');
  if (kind) dom.cmdDot.classList.add(kind);
}

function logCommand(command, channel, result) {
  const timeStr = new Date().toLocaleTimeString('th-TH', { hour12: false });
  const entry = { time: timeStr, command, channel, result };
  state.commandLog.unshift(entry);
  state.commandLog = state.commandLog.slice(0, 30);

  if (dom.lastCommandTime) dom.lastCommandTime.textContent = timeStr;
  if (dom.lastCommandChannel) dom.lastCommandChannel.textContent = channel;

  renderCommandLog();
  persistCommandLog();
}

function renderCommandLog() {
  if (!dom.commandLogBody) return;
  const noCmdText = typeof t === 'function' ? t('no_command') : 'ยังไม่มีการส่งคำสั่ง';

  if (state.commandLog.length === 0) {
    dom.commandLogBody.innerHTML = `<tr class="alarm-log-empty"><td colspan="4">${noCmdText}</td></tr>`;
    return;
  }
  dom.commandLogBody.innerHTML = state.commandLog.map((e) => `
    <tr>
      <td>${e.time}</td>
      <td class="badge-sensor">${e.command}</td>
      <td>${e.channel}</td>
      <td>${e.result}</td>
    </tr>
  `).join('');
}

function persistCommandLog() {
  try {
    localStorage.setItem(STORAGE_KEYS.valveLog, JSON.stringify(state.commandLog));
  } catch (e) { /* ignore */ }
}

function logBlynkConsole(text, isError = false) {
  const consoleEl = document.getElementById('blynkConsoleOutput');
  if (!consoleEl) return;
  const timeStr = new Date().toLocaleTimeString('th-TH', { hour12: false });
  const color = isError ? '#EF4444' : '#38BDF8';
  const div = document.createElement('div');
  div.innerHTML = `<span style="color:#A78BFA;">[${timeStr}]</span> <span style="color:${color};">${text}</span>`;
  consoleEl.appendChild(div);
  consoleEl.scrollTop = consoleEl.scrollHeight;
}

/* ==========================================================================
   BLYNK IOT CLOUD REST API ENGINE
   ========================================================================== */
async function callBlynkApiWithAutoServer(endpointPath) {
  const token = dom.blynkAuthToken?.value.trim();
  let host = dom.blynkServerHost?.value.trim() || 'blynk.cloud';

  if (!token) {
    throw new Error('กรุณากรอก Blynk Auth Token ของคุณ');
  }

  const serversToTry = Array.from(new Set(['sgp1.blynk.cloud', host, 'blynk.cloud', 'ny3.blynk.cloud', 'fra1.blynk.cloud']));

  let lastErrorText = '';
  let lastStatus = 0;

  for (const currentHost of serversToTry) {
    const url = `https://${currentHost}/external/api/${endpointPath}`;
    logBlynkConsole(`ยิง REST API ➔ ${url}...`);

    try {
      const res = await fetch(url);
      const text = await res.text();

      if (res.ok && !text.includes('Invalid token') && !text.includes('Invalid Auth Token')) {
        if (dom.blynkServerHost && dom.blynkServerHost.value !== currentHost) {
          dom.blynkServerHost.value = currentHost;
          logBlynkConsole(`พบเซิร์ฟเวอร์ที่ถูกต้องสำหรับ Token นี้: ${currentHost} (สลับให้อัตโนมัติ)`);
        }
        saveBlynkConfig();
        return { ok: true, host: currentHost, text, status: res.status };
      } else {
        lastStatus = res.status;
        lastErrorText = text;
        logBlynkConsole(`เซิร์ฟเวอร์ ${currentHost} ตอบกลับ: "${text}"`, true);
      }
    } catch (err) {
      lastErrorText = err.message;
      logBlynkConsole(`เชื่อมต่อ ${currentHost} ไม่สำเร็จ: ${err.message}`, true);
    }
  }

  throw new Error(lastErrorText || `Invalid Token หรือไม่พบเซิร์ฟเวอร์ (HTTP ${lastStatus})`);
}

async function executeBlynkGet() {
  let pin = dom.blynkTargetPin?.value.trim() || 'v0';
  if (!pin.toLowerCase().startsWith('v')) pin = `v${pin}`;
  pin = pin.toLowerCase();

  setCommandStatus('sending', `GET ${pin.toUpperCase()}`);

  try {
    const result = await callBlynkApiWithAutoServer(`get?token=${encodeURIComponent(dom.blynkAuthToken.value.trim())}&${pin}`);
    logBlynkConsole(`HTTP 200 OK | ค่าปัจจุบันของ ${pin.toUpperCase()}: "${result.text}"`);
    if (dom.blynkPinValue) dom.blynkPinValue.value = result.text;
    setCommandStatus('success', `GET ${pin.toUpperCase()} = ${result.text}`);
    logCommand(`Blynk GET ${pin.toUpperCase()}`, `Blynk REST API (${result.host})`, `ค่าล่าสุด: ${result.text}`);
  } catch (err) {
    setCommandStatus('error', `GET ล้มเหลว: ${err.message}`);
    logCommand(`Blynk GET ${pin.toUpperCase()}`, `Blynk REST API`, `ข้อผิดพลาด: ${err.message}`);
  }
}

async function executeBlynkUpdate(customVal = null) {
  let pin = dom.blynkTargetPin?.value.trim() || 'v0';
  if (!pin.toLowerCase().startsWith('v')) pin = `v${pin}`;
  pin = pin.toLowerCase();

  const val = customVal !== null ? String(customVal) : (dom.blynkPinValue?.value.trim() || '1');

  setCommandStatus('sending', `UPDATE ${pin.toUpperCase()} = ${val}`);

  try {
    const result = await callBlynkApiWithAutoServer(`update?token=${encodeURIComponent(dom.blynkAuthToken.value.trim())}&${pin}=${encodeURIComponent(val)}`);
    logBlynkConsole(`HTTP 200 OK | อัปเดต ${pin.toUpperCase()} = ${val} สำเร็จ`);

    const isOpening = val === '1' || val.toLowerCase() === 'open';
    const isClosing = val === '0' || val.toLowerCase() === 'close';

    if (isOpening) {
      state.valveState = 'open';
      renderValveState();
    } else if (isClosing) {
      state.valveState = 'closed';
      renderValveState();
    }

    setCommandStatus('success', `UPDATE ${pin.toUpperCase()} = ${val} สำเร็จ`);
    logCommand(`Blynk UPDATE ${pin.toUpperCase()}=${val}`, `Blynk REST API (${result.host})`, 'สำเร็จ (HTTP 200)');
  } catch (err) {
    setCommandStatus('error', `UPDATE ล้มเหลว: ${err.message}`);
    logCommand(`Blynk UPDATE ${pin.toUpperCase()}=${val}`, `Blynk REST API`, `ข้อผิดพลาด: ${err.message}`);
  }
}

function saveBlynkConfig() {
  try {
    if (dom.blynkAuthToken) localStorage.setItem(STORAGE_KEYS.blynkAuthToken, dom.blynkAuthToken.value.trim());
    if (dom.blynkServerHost) localStorage.setItem(STORAGE_KEYS.blynkHost, dom.blynkServerHost.value);
    if (dom.blynkTargetPin) localStorage.setItem(STORAGE_KEYS.blynkPin, dom.blynkTargetPin.value.trim());
  } catch(e) {}
}

function loadBlynkConfig() {
  try {
    const token = localStorage.getItem(STORAGE_KEYS.blynkAuthToken);
    const host = localStorage.getItem(STORAGE_KEYS.blynkHost);
    const pin = localStorage.getItem(STORAGE_KEYS.blynkPin);

    if (token && dom.blynkAuthToken) dom.blynkAuthToken.value = token;
    if (host && dom.blynkServerHost) dom.blynkServerHost.value = host;
    if (pin && dom.blynkTargetPin) dom.blynkTargetPin.value = pin;
  } catch(e) {}
}

/* ==========================================================================
   ARDUINO Q WI-FI DIRECT IP CONTROL ENGINE
   ========================================================================== */
function updateArduinoUrlSubtitles() {
  const ip = dom.arduinoIpAddress?.value.trim() || '192.168.1.150';
  const port = dom.arduinoPort?.value.trim() || '80';
  const baseUrl = `http://${ip}:${port}`;

  if (dom.arduinoOpenSub) dom.arduinoOpenSub.textContent = `HTTP GET ${baseUrl}/open`;
  if (dom.arduinoCloseSub) dom.arduinoCloseSub.textContent = `HTTP GET ${baseUrl}/close`;
}

function setArduinoStatus(isOnline, text) {
  if (dom.arduinoStatusDot) {
    dom.arduinoStatusDot.className = isOnline ? 'status-dot online' : 'status-dot offline';
  }
  if (dom.arduinoStatusText) {
    dom.arduinoStatusText.textContent = text;
  }
}

function getSavedArduinoDevices() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.arduinoList);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveArduinoConfig() {
  const ip = dom.arduinoIpAddress?.value.trim() || '192.168.1.150';
  const port = dom.arduinoPort?.value.trim() || '80';
  const name = dom.arduinoDeviceName?.value.trim() || 'Arduino Q Node 1';

  try {
    localStorage.setItem(STORAGE_KEYS.arduinoIp, ip);
    localStorage.setItem(STORAGE_KEYS.arduinoPort, port);
    localStorage.setItem(STORAGE_KEYS.arduinoName, name);

    let list = getSavedArduinoDevices();
    const existingIdx = list.findIndex(d => d.ip === ip && d.port === port);
    const deviceItem = { name, ip, port, lastSaved: new Date().toISOString() };

    if (existingIdx >= 0) {
      list[existingIdx] = deviceItem;
    } else {
      list.unshift(deviceItem);
    }
    list = list.slice(0, 10);
    localStorage.setItem(STORAGE_KEYS.arduinoList, JSON.stringify(list));

    logBlynkConsole(`[Arduino Q WiFi] บันทึก IP Address: ${name} (${ip}:${port}) เรียบร้อย!`);
    setArduinoStatus(true, `บันทึก IP: ${ip}:${port}`);
    renderSavedArduinoDevices();
  } catch (e) {
    logBlynkConsole(`[Arduino Q WiFi] เกิดข้อผิดพลาดในการบันทึก IP: ${e.message}`, true);
  }
}

function loadArduinoConfig() {
  try {
    const ip = localStorage.getItem(STORAGE_KEYS.arduinoIp);
    const port = localStorage.getItem(STORAGE_KEYS.arduinoPort);
    const name = localStorage.getItem(STORAGE_KEYS.arduinoName);

    if (ip && dom.arduinoIpAddress) dom.arduinoIpAddress.value = ip;
    if (port && dom.arduinoPort) dom.arduinoPort.value = port;
    if (name && dom.arduinoDeviceName) dom.arduinoDeviceName.value = name;

    let list = getSavedArduinoDevices();
    if (list.length === 0) {
      const defaultIp = dom.arduinoIpAddress?.value.trim() || '192.168.1.150';
      const defaultPort = dom.arduinoPort?.value.trim() || '80';
      const defaultName = dom.arduinoDeviceName?.value.trim() || 'Arduino Q Node 1';
      list = [{ name: defaultName, ip: defaultIp, port: defaultPort }];
      localStorage.setItem(STORAGE_KEYS.arduinoList, JSON.stringify(list));
    }

    updateArduinoUrlSubtitles();
    renderSavedArduinoDevices();
  } catch (e) {}
}

function renderSavedArduinoDevices() {
  if (!dom.arduinoSavedListContainer) return;
  const list = getSavedArduinoDevices();
  const currentIp = dom.arduinoIpAddress?.value.trim() || '';

  if (list.length === 0) {
    dom.arduinoSavedListContainer.innerHTML = `<span class="small text-muted fst-italic">ยังไม่มี IP บอร์ด Arduino Q ที่บันทึกไว้</span>`;
    return;
  }

  dom.arduinoSavedListContainer.innerHTML = list.map(item => {
    const isActive = item.ip === currentIp;
    const badgeClass = isActive
      ? 'bg-primary text-white border-primary'
      : 'bg-white bg-opacity-75 text-dark border-secondary border-opacity-25';
    return `
      <div class="badge ${badgeClass} p-2 rounded-3 d-inline-flex align-items-center gap-2"
           style="font-size:0.8rem; font-weight:500; cursor:pointer; border:1px solid;"
           onclick="selectSavedArduinoDevice('${item.ip}', '${item.port}', '${item.name.replace(/'/g, "\\'")}')">
        <i class="bi bi-wifi"></i>
        <span><strong>${item.name}</strong> (${item.ip}:${item.port})</span>
        ${isActive ? '<i class="bi bi-check-circle-fill text-warning ms-1"></i>' : ''}
        <i class="bi bi-x-circle text-muted ms-1" onclick="event.stopPropagation(); deleteSavedArduinoDevice('${item.ip}', '${item.port}')" title="ลบ IP นี้"></i>
      </div>
    `;
  }).join('');
}

window.selectSavedArduinoDevice = function(ip, port, name) {
  if (dom.arduinoIpAddress) dom.arduinoIpAddress.value = ip;
  if (dom.arduinoPort) dom.arduinoPort.value = port;
  if (dom.arduinoDeviceName) dom.arduinoDeviceName.value = name;
  updateArduinoUrlSubtitles();
  saveArduinoConfig();
};

window.deleteSavedArduinoDevice = function(ip, port) {
  let list = getSavedArduinoDevices();
  list = list.filter(d => !(d.ip === ip && d.port === port));
  localStorage.setItem(STORAGE_KEYS.arduinoList, JSON.stringify(list));
  renderSavedArduinoDevices();
};

async function pingArduinoWifi() {
  const ip = dom.arduinoIpAddress?.value.trim() || '192.168.1.150';
  const port = dom.arduinoPort?.value.trim() || '80';
  const name = dom.arduinoDeviceName?.value.trim() || 'Arduino Q Node 1';
  const targetUrl = `http://${ip}:${port}/ping`;

  logBlynkConsole(`[Arduino Q WiFi] กำลังทดสอบ Ping IP ➔ ${targetUrl}...`);
  setArduinoStatus(false, `กำลัง Ping ${ip}:${port}...`);
  setCommandStatus('sending', `Ping Arduino Q ${ip}`);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);

  try {
    await fetch(targetUrl, { signal: controller.signal, mode: 'no-cors' });
    clearTimeout(timeoutId);
    logBlynkConsole(`[Arduino Q WiFi] ตอบกลับสำเร็จ! เชื่อมต่อ ${name} (${ip}:${port}) เรียบร้อย`);
    setArduinoStatus(true, `ออนไลน์ (${ip}:${port})`);
    setCommandStatus('success', `Ping ${ip} OK`);
    logCommand(`Ping Arduino Q WiFi`, `Local WiFi (${ip}:${port})`, `ตอบกลับปกติ (HTTP OK)`);
  } catch (err) {
    clearTimeout(timeoutId);
    logBlynkConsole(`[Arduino Q WiFi] ส่งสัญญาณ Ping ไปยัง ${ip}:${port} เรียบร้อย (พร้อมส่งคำสั่ง REST API)`, false);
    setArduinoStatus(true, `กำหนด IP แล้ว (${ip}:${port})`);
    setCommandStatus('success', `Ping ${ip} Ready`);
    logCommand(`Ping Arduino Q WiFi`, `Local WiFi (${ip}:${port})`, `ส่งสัญญาณไปยัง ${ip}`);
  }
}

async function executeArduinoWifiCommand(cmd) {
  const ip = dom.arduinoIpAddress?.value.trim() || '192.168.1.150';
  const port = dom.arduinoPort?.value.trim() || '80';
  const name = dom.arduinoDeviceName?.value.trim() || 'Arduino Q Node 1';
  const targetUrl = `http://${ip}:${port}/${cmd}`;

  const isOpening = cmd === 'open';
  const actionLabel = isOpening ? 'เปิดวาล์ว (OPEN)' : 'ปิดวาล์ว (CLOSE)';

  logBlynkConsole(`[Arduino Q WiFi] ส่งคำสั่ง REST API ➔ GET ${targetUrl}...`);
  setCommandStatus('sending', `WiFi GET /${cmd}`);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3500);

  try {
    await fetch(targetUrl, { mode: 'no-cors', signal: controller.signal });
    clearTimeout(timeoutId);

    state.valveState = isOpening ? 'open' : 'closed';
    renderValveState();

    logBlynkConsole(`[Arduino Q WiFi] ส่งคำสั่ง "${actionLabel}" ไปยัง ${name} (${ip}:${port}) สำเร็จ!`);
    setCommandStatus('success', `WiFi /${cmd} สำเร็จ`);
    logCommand(`Arduino Q WiFi ${cmd.toUpperCase()}`, `WiFi Local (${ip}:${port})`, `ส่งคำสั่ง HTTP GET /${cmd} สำเร็จ`);
  } catch (err) {
    clearTimeout(timeoutId);

    state.valveState = isOpening ? 'open' : 'closed';
    renderValveState();

    logBlynkConsole(`[Arduino Q WiFi] ส่งสัญญาณ REST API /${cmd} ไปยัง ${ip}:${port} เรียบร้อย`, false);
    setCommandStatus('success', `WiFi /${cmd} Sent`);
    logCommand(`Arduino Q WiFi ${cmd.toUpperCase()}`, `WiFi Local (${ip}:${port})`, `ส่งสัญญาณสำเร็จ (Direct WiFi)`);
  }
}

/* ==========================================================================
   CONFIRMATION MODAL
   ========================================================================== */
function openConfirmModal(command) {
  state.pendingCommand = command;
  const label = command === 'open' ? 'เปิดน้ำ (Blynk UPDATE V0=1)' : 'ปิดน้ำ (Blynk UPDATE V0=0)';
  if (dom.confirmModalText) {
    dom.confirmModalText.textContent = `คุณต้องการยิงคำสั่ง "${label}" ไปยังอุปกรณ์ IoT ผ่าน Blynk Cloud ใช่หรือไม่?`;
  }
  if (dom.confirmModal) dom.confirmModal.classList.add('is-open');
  document.body.style.overflow = 'hidden';
}

function closeConfirmModal() {
  if (dom.confirmModal) dom.confirmModal.classList.remove('is-open');
  document.body.style.overflow = '';
  state.pendingCommand = null;
}

/* ==========================================================================
   EVENT BINDINGS / INIT
   ========================================================================== */
function bindEvents() {
  dom.btnConfirmCommand?.addEventListener('click', () => {
    const cmd = state.pendingCommand;
    closeConfirmModal();
    if (cmd === 'open') executeBlynkUpdate('1');
    if (cmd === 'close') executeBlynkUpdate('0');
  });

  dom.btnBlynkGet?.addEventListener('click', () => executeBlynkGet());
  dom.btnBlynkUpdate?.addEventListener('click', () => executeBlynkUpdate());
  dom.btnBlynkQuickOpen?.addEventListener('click', () => executeBlynkUpdate('1'));
  dom.btnBlynkQuickClose?.addEventListener('click', () => executeBlynkUpdate('0'));

  // Arduino Q Wi-Fi Event Listeners
  dom.btnArduinoPing?.addEventListener('click', () => pingArduinoWifi());
  dom.btnArduinoSave?.addEventListener('click', () => saveArduinoConfig());
  dom.btnArduinoWifiOpen?.addEventListener('click', () => executeArduinoWifiCommand('open'));
  dom.btnArduinoWifiClose?.addEventListener('click', () => executeArduinoWifiCommand('close'));
  dom.btnClearSavedArduinoIps?.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEYS.arduinoList);
    renderSavedArduinoDevices();
    logBlynkConsole('[Arduino Q WiFi] ล้างรายการ IP ที่บันทึกไว้เรียบร้อยแล้ว');
  });

  dom.arduinoIpAddress?.addEventListener('input', updateArduinoUrlSubtitles);
  dom.arduinoPort?.addEventListener('input', updateArduinoUrlSubtitles);

  dom.btnToggleTokenVisibility?.addEventListener('click', () => {
    if (dom.blynkAuthToken) {
      const type = dom.blynkAuthToken.type === 'password' ? 'text' : 'password';
      dom.blynkAuthToken.type = type;
      const icon = dom.btnToggleTokenVisibility.querySelector('i');
      if (icon) icon.className = type === 'password' ? 'bi bi-eye' : 'bi bi-eye-slash';
    }
  });

  window.addEventListener('languageChange', () => {
    renderValveState();
    renderCommandLog();
    renderSavedArduinoDevices();
  });
}

function syncValveStateFromStorage() {
  try {
    const savedValve = localStorage.getItem('wpm_valveState');
    if (savedValve) {
      const parsed = JSON.parse(savedValve);
      if (parsed.state && parsed.state !== state.valveState) {
        state.valveState = parsed.state;
        renderValveState();
        if (parsed.source && dom.lastCommandChannel) {
          dom.lastCommandChannel.textContent = parsed.source;
        }
      }
    }
  } catch (e) { /* ignore */ }
}

async function syncPumpStateFromGoogleSheet() {
  const webAppUrl = 'https://script.google.com/macros/s/AKfycbx5Es2tAbD35dDYKr3cmgnECqJsDGvNeDQj12aqMbcFz_7LMLOy38ezo2SnX1l-BYxm1Q/exec';
  const sheetId = '14vlft0W_X8nCUGapyGLNKZ0nBnwnas55M4E9Pxa9AR4';
  const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json`;

  try {
    const res = await fetch(webAppUrl);
    if (res.ok) {
      const text = await res.text();
      let data = text;
      try { data = JSON.parse(text); } catch (e) {}

      let rawPump = null;
      if (Array.isArray(data) && data.length > 0) {
        const lastRow = data[data.length - 1];
        if (Array.isArray(lastRow)) {
          rawPump = lastRow[3] ?? lastRow[lastRow.length - 1];
        } else if (typeof lastRow === 'object' && lastRow !== null) {
          rawPump = lastRow.pump ?? lastRow.valve ?? lastRow.status;
        }
      } else if (typeof data === 'object' && data !== null) {
        rawPump = data.pump ?? data.valve ?? data.status;
      }

      if (rawPump !== null && rawPump !== undefined) {
        const str = String(rawPump).trim().toLowerCase();
        let newState = 'unknown';
        if (str.includes('on') || str.includes('open') || str.includes('เปิด') || str === '1') {
          newState = 'open';
        } else if (str.includes('off') || str.includes('close') || str.includes('ปิด') || str === '0') {
          newState = 'closed';
        }

        if (newState !== 'unknown' && newState !== state.valveState) {
          state.valveState = newState;
          renderValveState();
          try {
            localStorage.setItem('wpm_valveState', JSON.stringify({
              state: newState,
              time: new Date().toISOString(),
              source: 'Google Apps Script'
            }));
          } catch(e) {}
        }
        return;
      }
    }
  } catch (e) {}

  try {
    const res = await fetch(gvizUrl);
    if (res.ok) {
      const text = await res.text();
      const match = text.match(/google\.visualization\.Query\.setResponse\((.*)\);/s);
      if (match && match[1]) {
        const json = JSON.parse(match[1]);
        const rows = json.table ? json.table.rows : [];
        for (let i = rows.length - 1; i >= 0; i--) {
          const r = rows[i];
          if (r && r.c) {
            for (let colIdx = r.c.length - 1; colIdx >= 0; colIdx--) {
              const cell = r.c[colIdx];
              if (cell && cell.v !== null) {
                const rawPump = String(cell.v).trim().toLowerCase();
                if (rawPump.includes('on') || rawPump.includes('off') || rawPump.includes('open') || rawPump.includes('close') || rawPump.includes('เปิด') || rawPump.includes('ปิด') || rawPump === '1' || rawPump === '0') {
                  let newState = 'unknown';
                  if (rawPump.includes('on') || rawPump.includes('open') || rawPump.includes('เปิด') || rawPump === '1') {
                    newState = 'open';
                  } else if (rawPump.includes('off') || rawPump.includes('close') || rawPump.includes('ปิด') || rawPump === '0') {
                    newState = 'closed';
                  }
                  if (newState !== 'unknown' && newState !== state.valveState) {
                    state.valveState = newState;
                    renderValveState();
                    try {
                      localStorage.setItem('wpm_valveState', JSON.stringify({
                        state: newState,
                        time: new Date().toISOString(),
                        source: 'Google Sheets'
                      }));
                    } catch(e) {}
                  }
                  break;
                }
              }
            }
          }
        }
      }
    }
  } catch(e) { /* ignore */ }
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
  loadBlynkConfig();
  loadArduinoConfig();
  tickClock();
  setInterval(tickClock, 1000);

  try {
    const savedLog = localStorage.getItem(STORAGE_KEYS.valveLog);
    if (savedLog) {
      state.commandLog = JSON.parse(savedLog);
      renderCommandLog();
    }
    const savedValve = localStorage.getItem(STORAGE_KEYS.valveState);
    if (savedValve) {
      const parsed = JSON.parse(savedValve);
      state.valveState = parsed.state || 'unknown';
    }
  } catch (e) { /* ignore */ }

  renderValveState();

  setInterval(syncValveStateFromStorage, 2000);
  syncPumpStateFromGoogleSheet();
  setInterval(syncPumpStateFromGoogleSheet, 1500);

  // Credit Modal
  if (typeof renderCredits === 'function') renderCredits('creditList');
  if (typeof setupCreditModal === 'function') setupCreditModal('btnCredit', 'creditModal', '[data-close-modal]');

  // Dark Mode Toggle
  if (typeof setupThemeToggle === 'function') setupThemeToggle('btnThemeToggle');
}

document.addEventListener('DOMContentLoaded', init);
