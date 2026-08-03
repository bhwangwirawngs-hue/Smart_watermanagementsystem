/* ==========================================================================
   Welcome Page — Realtime Sensor Preview from Google Sheet Database
   ========================================================================== */

const previewEls = {
  pressure: document.getElementById('pvPressure'),
  flow: document.getElementById('pvFlow'),
  tds: document.getElementById('pvTds')
};

function readStorageJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function updateWelcomeUI(pressure, flow, tds) {
  if (previewEls.pressure) {
    previewEls.pressure.innerHTML = `${Number(pressure).toFixed(1)} <em>Bar</em>`;
    previewEls.pressure.className = 'preview-value';
  }
  if (previewEls.flow) {
    previewEls.flow.innerHTML = `${Math.round(flow)} <em>L/min</em>`;
    previewEls.flow.className = 'preview-value';
  }
  if (previewEls.tds) {
    previewEls.tds.innerHTML = `${Math.round(tds)} <em>ppm</em>`;
    previewEls.tds.className = 'preview-value';
  }
}

function updateWelcomePreview() {
  if (!previewEls.pressure) return;

  const current = readStorageJSON('wpm_current', null);
  if (current) {
    updateWelcomeUI(current.pressure || 0.1, current.flow || 0, current.tds || 300);
  }
}

async function fetchGoogleSheetForWelcome() {
  const webAppUrl = 'https://script.google.com/macros/s/AKfycbx5Es2tAbD35dDYKr3cmgnECqJsDGvNeDQj12aqMbcFz_7LMLOy38ezo2SnX1l-BYxm1Q/exec';
  const sheetId = '14vlft0W_X8nCUGapyGLNKZ0nBnwnas55M4E9Pxa9AR4';
  const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json`;

  try {
    const res = await fetch(webAppUrl);
    if (res.ok) {
      const text = await res.text();
      let data = text;
      try { data = JSON.parse(text); } catch (e) {}

      if (Array.isArray(data) && data.length > 0) {
        const lastRow = data[data.length - 1];
        if (Array.isArray(lastRow)) {
          const f = parseFloat(lastRow[0]) || 0;
          const p = parseFloat(lastRow[1]) || 0.1;
          const t = parseFloat(lastRow[2]) || 300;
          updateWelcomeUI(p, f, t);
          return;
        } else if (typeof lastRow === 'object' && lastRow !== null) {
          const f = parseFloat(lastRow.flow ?? lastRow.flowRate ?? lastRow[0]) || 0;
          const p = parseFloat(lastRow.pressure ?? lastRow[1]) || 0.1;
          const t = parseFloat(lastRow.tds ?? lastRow[2]) || 300;
          updateWelcomeUI(p, f, t);
          return;
        }
      } else if (typeof data === 'object' && data !== null) {
        const f = parseFloat(data.flow ?? data.flowRate ?? 0) || 0;
        const p = parseFloat(data.pressure ?? 0.1) || 0.1;
        const t = parseFloat(data.tds ?? 300) || 300;
        updateWelcomeUI(p, f, t);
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
          if (r && r.c && r.c.some(cell => cell && cell.v !== null && !isNaN(parseFloat(cell.v)))) {
            const f = (r.c[0] && r.c[0].v !== null && !isNaN(parseFloat(r.c[0].v))) ? parseFloat(r.c[0].v) : 0;
            const p = (r.c[1] && r.c[1].v !== null && !isNaN(parseFloat(r.c[1].v))) ? parseFloat(r.c[1].v) : 0.1;
            const t = (r.c[2] && r.c[2].v !== null && !isNaN(parseFloat(r.c[2].v))) ? parseFloat(r.c[2].v) : 300;
            updateWelcomeUI(p, f, t);
            break;
          }
        }
      }
    }
  } catch (e) { /* ignore */ }
}

setInterval(updateWelcomePreview, 1000);
setInterval(fetchGoogleSheetForWelcome, 1500);

/* ---------- Credit Modal & Theme Toggle ---------- */
document.addEventListener('DOMContentLoaded', () => {
  updateWelcomePreview();
  fetchGoogleSheetForWelcome();
  if (typeof renderCredits === 'function') renderCredits('creditList');
  if (typeof setupCreditModal === 'function') setupCreditModal('btnCredit', 'creditModal', '[data-close-modal]');
  if (typeof setupThemeToggle === 'function') setupThemeToggle('btnThemeToggle');
});
