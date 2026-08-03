/* ==========================================================================
   lang.js — Multilingual System (Thai / English) for Smart Water System
   ========================================================================== */

const LANG_STORAGE_KEY = 'wpm_lang';

const TRANSLATIONS = {
  th: {
    // Header & Navigation
    nav_welcome: 'หน้าแรก',
    nav_dashboard: 'แดชบอร์ด',
    nav_control: 'ควบคุมวาล์ว',
    nav_alerts: 'ศูนย์แจ้งเตือน',
    nav_form: 'แจ้งปัญหา',
    nav_dark: 'มืด',
    nav_light: 'สว่าง',
    nav_credit: 'ผู้จัดทำ',
    brand_sub_welcome: 'ระบบเฝ้าระวังและสั่งการท่อน้ำอัจฉริยะแบบ Real-Time',
    brand_sub_index: 'ระบบเฝ้าระวังความดันและการไหลของน้ำแบบ Real-Time',
    brand_sub_control: 'ระบบควบคุมวาล์วน้ำระยะไกล (Blynk IoT Cloud)',
    brand_sub_alerts: 'ศูนย์รวมการแจ้งเตือนความผิดปกติและเหตุการณ์',

    // Welcome Page
    welcome_eyebrow: 'SCADA-Style Monitoring Platform',
    welcome_hero_title: 'Smart Water System',
    welcome_hero_sub: 'ตรวจสอบ ความดัน, การไหลของน้ำ และ ค่า TDS ของระบบท่อน้ำแบบ Real-Time',
    welcome_enter_btn: 'เข้าสู่ Dashboard',
    welcome_valve_nav: 'ควบคุมวาล์วน้ำ',
    welcome_alerts_nav: 'ศูนย์แจ้งเตือน',
    welcome_system_nominal: 'ระบบทำงานปกติ — เชื่อมต่อ 3 เซ็นเซอร์',
    welcome_footer: 'Smart Water System · ระบบเฝ้าระวังท่อน้ำอัจฉริยะ',

    // Sensors
    sensor_pressure: 'ความดัน',
    sensor_flow: 'การไหลของน้ำ',
    sensor_tds: 'ค่า TDS',
    sensor_normal: 'ปกติ',
    sensor_alarm: 'เตือนภัย',
    sensor_offline: 'ออฟไลน์',
    range_pressure: 'ช่วงปกติ: 0.1 – 1.0 Bar',
    range_flow: 'ช่วงปกติ: > 0 L/min',
    range_tds: 'ช่วงปลอดภัย: 0 – 1000 ppm',

    // Dashboard Weather & Arduino Lab
    weather_title: 'พยากรณ์อากาศ & สภาพแวดล้อม Realtime (Arduino Lab Feed)',
    weather_location: 'อ.วังน้ำเย็น จ.สระแก้ว (Wang Nam Yen, Sa Kaeo)',
    weather_humidity: 'ความชื้น (Humidity)',
    weather_pressure: 'ความกดอากาศ (Pressure)',
    weather_wind: 'ความเร็วลม (Wind Speed)',
    weather_uv: 'ดัชนี UV (UV Index)',
    weather_aqi: 'คุณภาพอากาศ (AQI)',

    // Charts & Controls
    chart_pressure_title: 'ความดัน (20 แท่งล่าสุด)',
    chart_flow_title: 'การไหลของน้ำ (20 แท่งล่าสุด)',
    chart_tds_title: 'ค่า TDS (20 แท่งล่าสุด)',
    sim_title: 'จำลองการทำงานอัตโนมัติ (Auto Simulation)',
    sim_desc: 'สุ่มค่า Sensor ใหม่ทุก 1 วินาที เพื่อจำลองการทำงานแบบ SCADA จริง',
    sim_start: 'เริ่มการจำลอง',
    sim_stop: 'หยุดการจำลอง',
    sim_running: 'กำลังจำลองข้อมูล...',
    sim_stopped: 'หยุดการจำลองแล้ว',
    manual_input_title: 'ป้อนค่า Sensor ด้วยตนเอง',
    manual_input_desc: 'จำลองการส่งค่าจากเซ็นเซอร์เพื่ออัปเดตหน้าแดชบอร์ดทันที',
    btn_update_sensor: 'อัปเดตค่า Sensor',
    alarm_log_title: 'บันทึกการแจ้งเตือน (Alarm Log)',
    col_time: 'เวลา',
    col_sensor: 'เซ็นเซอร์',
    col_value: 'ค่าที่วัดได้',
    col_message: 'ข้อความแจ้งเตือน',
    col_command: 'คำสั่ง',
    col_channel: 'ช่องทาง',
    col_result: 'ผลลัพธ์',
    no_alarm: 'ยังไม่มีการแจ้งเตือน',
    no_command: 'ยังไม่มีการส่งคำสั่ง',
    status_node: 'โหนด: PIPE-SEG-01',
    status_online: 'ออนไลน์',
    status_offline: 'ออฟไลน์',
    last_update: 'อัปเดตล่าสุด:',

    // Control Page
    control_hero_label: 'Node วาล์วน้ำ: PIPE-VALVE-01',
    valve_status_open: 'เปิดน้ำอยู่ (PUMP ON)',
    valve_status_close: 'ปิดน้ำแล้ว (PUMP OFF)',
    valve_status_unknown: 'ไม่ทราบสถานะ',
    valve_desc_open: 'ปั๊มน้ำกำลังทำงาน — น้ำไหลผ่านท่อตามปกติ',
    valve_desc_close: 'ปั๊มน้ำหยุดทำงาน — ไม่มีน้ำไหลผ่านในขณะนี้',
    valve_desc_unknown: 'กำลังเชื่อมต่อ Blynk Cloud เพื่อตรวจสอบสถานะ...',
    last_cmd_label: 'คำสั่งล่าสุด:',
    channel_label: 'ช่องทาง:',

    blynk_panel_title: 'Blynk IoT Cloud Console (Virtual Pin Control)',
    blynk_panel_desc: 'ส่งคำสั่ง REST API ไปยังบอร์ด Arduino ผ่าน Blynk Cloud เพื่อควบคุมวาล์วน้ำระยะไกล',
    blynk_token_label: 'Blynk Auth Token',
    blynk_region_label: 'เซิร์ฟเวอร์ (Blynk Server Region)',
    blynk_pin_label: 'Virtual Pin Target',
    blynk_val_label: 'ค่าที่ต้องการส่ง (Value)',
    btn_blynk_get: 'GET อ่านค่า',
    btn_blynk_update: 'UPDATE ส่งค่า',
    btn_quick_open: 'เปิดวาล์วน้ำ (OPEN VALVE)',
    btn_quick_close: 'ปิดวาล์วน้ำ (CLOSE VALVE)',
    blynk_ready_status: 'พร้อมเชื่อมต่อ Blynk IoT REST API',

    // Arduino Q Wi-Fi IP Console
    arduino_panel_title: 'Arduino Q Wi-Fi IP Console (Direct Local Control)',
    arduino_panel_desc: 'กำหนดและบันทึก IP Address ของบอร์ด Arduino Q เพื่อสั่งการและควบคุมวาล์วน้ำผ่านเครือข่าย Wi-Fi ท้องถิ่น (Local Network)',
    arduino_ip_label: 'Arduino Q IP Address',
    arduino_port_label: 'Port Network',
    arduino_name_label: 'ชื่ออุปกรณ์ (Device Name)',
    btn_arduino_ping: 'ทดสอบการเชื่อมต่อ (Ping IP)',
    btn_arduino_save: 'บันทึก IP',
    btn_arduino_open: 'เปิดวาล์วผ่าน Wi-Fi (OPEN)',
    btn_arduino_close: 'ปิดวาล์วผ่าน Wi-Fi (CLOSE)',
    arduino_saved_devices: 'รายการบอร์ด Arduino Q ที่บันทึกไว้',
    arduino_wifi_ready: 'พร้อมเชื่อมต่อ Arduino Q ผ่าน Wi-Fi',

    // Alerts Center
    alerts_system_status: 'สถานะระบบ',
    alerts_active_count: 'การเตือนภัยที่แสดงผล',
    alerts_total_count: 'บันทึกทั้งหมด (24ชม.)',
    alerts_last_received: 'รับข้อมูลล่าสุด',
    alerts_active_title: 'สถานะความผิดปกติปัจจุบัน',
    alerts_log_title: 'บันทึกประวัติความผิดปกติ (Alarm Log)',
    alerts_events_title: 'เหตุการณ์ล่าสุดของระบบ',
    filter_all: 'ทุก Sensor',

    // Modals & General
    credit_title: 'ทีมผู้จัดทำ',
    credit_subtitle: 'Smart Water System',
    modal_close: 'ปิด',
    confirm_title: 'ยืนยันคำสั่ง',
    confirm_cancel: 'ยกเลิก',
    confirm_submit: 'ยืนยันส่งคำสั่ง'
  },

  en: {
    // Header & Navigation
    nav_welcome: 'Home',
    nav_dashboard: 'Dashboard',
    nav_control: 'Valve Control',
    nav_alerts: 'Alerts Center',
    nav_form: 'Report Issue',
    nav_dark: 'Dark',
    nav_light: 'Light',
    nav_credit: 'Credits',
    brand_sub_welcome: 'Real-Time Smart Pipeline Monitoring & Control Platform',
    brand_sub_index: 'Real-Time SCADA Pressure & Water Flow Monitoring',
    brand_sub_control: 'Remote Valve Control (Blynk IoT Cloud)',
    brand_sub_alerts: 'Anomaly Alerts & Incident Log Center',

    // Welcome Page
    welcome_eyebrow: 'SCADA-Style Monitoring Platform',
    welcome_hero_title: 'Smart Water System',
    welcome_hero_sub: 'Real-time Monitoring of Pressure, Water Flow, and TDS Level',
    welcome_enter_btn: 'Enter Dashboard',
    welcome_valve_nav: 'Valve Control',
    welcome_alerts_nav: 'Alerts Center',
    welcome_system_nominal: 'All systems nominal — 3 sensors connected',
    welcome_footer: 'Smart Water System · Real-time Sensor Dashboard',

    // Sensors
    sensor_pressure: 'Pressure',
    sensor_flow: 'Flow Rate',
    sensor_tds: 'TDS Level',
    sensor_normal: 'NORMAL',
    sensor_alarm: 'ALARM',
    sensor_offline: 'OFFLINE',
    range_pressure: 'Normal Range: 0.1 – 1.0 Bar',
    range_flow: 'Normal Range: > 0 L/min',
    range_tds: 'Safe Level: 0 – 1000 ppm',

    // Dashboard Weather & Arduino Lab
    weather_title: 'Weather & Environment Telemetry (Arduino Lab Feed)',
    weather_location: 'Wang Nam Yen, Sa Kaeo Station',
    weather_humidity: 'Humidity',
    weather_pressure: 'Pressure',
    weather_wind: 'Wind Speed',
    weather_uv: 'UV Index',
    weather_aqi: 'Air Quality (AQI)',

    // Charts & Controls
    chart_pressure_title: 'Pressure (Recent 20 Bars)',
    chart_flow_title: 'Flow Rate (Recent 20 Bars)',
    chart_tds_title: 'TDS Level (Recent 20 Bars)',
    sim_title: 'Auto Simulation',
    sim_desc: 'Simulate random sensor data every 1 second for system testing',
    sim_start: 'Start Simulation',
    sim_stop: 'Stop Simulation',
    sim_running: 'Simulation Running...',
    sim_stopped: 'Simulation Stopped',
    manual_input_title: 'Manual Sensor Input',
    manual_input_desc: 'Manually input sensor values to update the dashboard immediately',
    btn_update_sensor: 'Update Sensor',
    alarm_log_title: 'Alarm Log History',
    col_time: 'Time',
    col_sensor: 'Sensor',
    col_value: 'Measured Value',
    col_message: 'Alert Message',
    col_command: 'Command',
    col_channel: 'Channel',
    col_result: 'Result',
    no_alarm: 'No active alarms logged',
    no_command: 'No commands issued yet',
    status_node: 'Node: PIPE-SEG-01',
    status_online: 'Online',
    status_offline: 'Offline',
    last_update: 'Last Update:',

    // Control Page
    control_hero_label: 'Valve Node: PIPE-VALVE-01',
    valve_status_open: 'PUMP ON (Open)',
    valve_status_close: 'PUMP OFF (Closed)',
    valve_status_unknown: 'Status Unknown',
    valve_desc_open: 'Water pump is running — Water flowing through pipeline normally',
    valve_desc_close: 'Water pump is stopped — No water flowing through pipeline',
    valve_desc_unknown: 'Connecting to Blynk Cloud to fetch current pump status...',
    last_cmd_label: 'Last Command:',
    channel_label: 'Channel:',

    blynk_panel_title: 'Blynk IoT Cloud Console (Virtual Pin API)',
    blynk_panel_desc: 'Send REST API commands to Arduino via Blynk Cloud for remote valve operations',
    blynk_token_label: 'Blynk Auth Token',
    blynk_region_label: 'Server Region',
    blynk_pin_label: 'Virtual Pin Target',
    blynk_val_label: 'Value to Send',
    btn_blynk_get: 'GET Value',
    btn_blynk_update: 'UPDATE Value',
    btn_quick_open: 'OPEN VALVE',
    btn_quick_close: 'CLOSE VALVE',
    blynk_ready_status: 'Ready to connect to Blynk IoT REST API',

    // Arduino Q Wi-Fi IP Console
    arduino_panel_title: 'Arduino Q Wi-Fi IP Console (Direct Local Control)',
    arduino_panel_desc: 'Configure and save Arduino Q board IP Address for remote valve operations via local Wi-Fi network',
    arduino_ip_label: 'Arduino Q IP Address',
    arduino_port_label: 'Network Port',
    arduino_name_label: 'Device Name',
    btn_arduino_ping: 'Test Connection (Ping IP)',
    btn_arduino_save: 'Save IP',
    btn_arduino_open: 'Open Valve via Wi-Fi',
    btn_arduino_close: 'Close Valve via Wi-Fi',
    arduino_saved_devices: 'Saved Arduino Q Devices',
    arduino_wifi_ready: 'Ready to connect Arduino Q via Wi-Fi',

    // Alerts Center
    alerts_system_status: 'System Status',
    alerts_active_count: 'Active Alarms',
    alerts_total_count: 'Total Logged (24h)',
    alerts_last_received: 'Last Data Received',
    alerts_active_title: 'Current Active Anomaly Status',
    alerts_log_title: 'Alarm & Anomaly Log',
    alerts_events_title: 'Recent System Events',
    filter_all: 'All Sensors',

    // Modals & General
    credit_title: 'Development Team',
    credit_subtitle: 'Smart Water System',
    modal_close: 'Close',
    confirm_title: 'Confirm Command',
    confirm_cancel: 'Cancel',
    confirm_submit: 'Confirm Send'
  }
};

const LANG_CONFIG = {
  th: { label: 'ภาษาไทย (TH)', flag: '🇹🇭' },
  en: { label: 'English (EN)', flag: '🇬🇧' }
};

function getSavedLang() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return (saved && TRANSLATIONS[saved]) ? saved : 'th';
  } catch (e) {
    return 'th';
  }
}

function t(key) {
  const currentLang = getSavedLang();
  return (TRANSLATIONS[currentLang] && TRANSLATIONS[currentLang][key])
    || (TRANSLATIONS['th'] && TRANSLATIONS['th'][key])
    || key;
}

function applyLang(lang) {
  const currentLang = TRANSLATIONS[lang] ? lang : 'th';
  document.documentElement.setAttribute('lang', currentLang);

  try {
    localStorage.setItem(LANG_STORAGE_KEY, currentLang);
  } catch (e) { /* ignore */ }

  // Update text elements with data-i18n attribute
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (TRANSLATIONS[currentLang] && TRANSLATIONS[currentLang][key]) {
      el.textContent = TRANSLATIONS[currentLang][key];
    }
  });

  // Update element placeholders if data-i18n-placeholder exists
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (TRANSLATIONS[currentLang] && TRANSLATIONS[currentLang][key]) {
      el.placeholder = TRANSLATIONS[currentLang][key];
    }
  });

  // Update custom floating picker state
  updateCustomPickerUI(currentLang);

  // Dispatch custom event for dynamic JS components
  window.dispatchEvent(new CustomEvent('languageChange', { detail: { lang: currentLang } }));
}

function updateCustomPickerUI(currentLang) {
  const cfg = LANG_CONFIG[currentLang] || LANG_CONFIG['th'];
  
  // Update button label
  const currentTextEl = document.getElementById('langCurrentText');
  if (currentTextEl) {
    currentTextEl.textContent = `${cfg.flag} ${cfg.label}`;
  }

  // Update active state in custom menu items
  document.querySelectorAll('.lang-dropdown-item').forEach((item) => {
    const itemLang = item.getAttribute('data-lang');
    item.classList.toggle('active', itemLang === currentLang);
  });
}

function setupCustomLangPicker() {
  const btn = document.getElementById('btnLangDropdown');
  const menu = document.getElementById('langDropdownMenu');

  if (btn && menu && !btn.dataset.pickerBound) {
    btn.dataset.pickerBound = 'true';

    // Toggle menu
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = menu.classList.contains('is-open');
      menu.classList.toggle('is-open', !isOpen);
      btn.setAttribute('aria-expanded', !isOpen ? 'true' : 'false');
    });

    // Close on item click
    document.querySelectorAll('.lang-dropdown-item').forEach((item) => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const selectedLang = item.getAttribute('data-lang');
        applyLang(selectedLang);
        menu.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
      });
    });

    // Close on outside click
    document.addEventListener('click', (e) => {
      if (!menu.contains(e.target) && !btn.contains(e.target)) {
        menu.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
      }
    });

    // Close on Esc key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu.classList.contains('is-open')) {
        menu.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  updateCustomPickerUI(getSavedLang());
}

// Auto initialize on DOMReady
document.addEventListener('DOMContentLoaded', () => {
  const saved = getSavedLang();
  applyLang(saved);
  setupCustomLangPicker();
});

window.getSavedLang = getSavedLang;
window.applyLang = applyLang;
window.setupCustomLangPicker = setupCustomLangPicker;
window.t = t;
