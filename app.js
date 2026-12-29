// MineGuard-SIM™ Predictive K3 Decision Support System
const PRESETS = {
  pit:      { ch4: 2.0,  co: 9,   h2s: 0.2,  o2: 20.9, pm10: 2.4, wbgt: 27.6, rate: 0.2, workload: 'moderate', vent: 'active' },
  crusher:  { ch4: 9.5,  co: 28,  h2s: 1.2,  o2: 20.4, pm10: 5.2, wbgt: 29.1, rate: 0.9, workload: 'moderate', vent: 'limited' },
  confined: { ch4: 18.5, co: 62,  h2s: 11.4, o2: 18.9, pm10: 3.1, wbgt: 30.2, rate: 2.2, workload: 'heavy',    vent: 'none' },
  workshop: { ch4: 11.0, co: 42,  h2s: 0.8,  o2: 20.3, pm10: 1.9, wbgt: 28.4, rate: 1.1, workload: 'moderate', vent: 'limited' }
};

const WORKLOAD_NAB = { light: 30.0, moderate: 28.0, heavy: 26.5 };
const VENT_FACTOR = { active: 0.55, limited: 1.0, none: 1.65 };

let trendChart = null;
let nabChart = null;
let econChart = null;

function switchView(viewId) {
  document.body.classList.toggle('is-home', viewId === 'home');
  document.getElementById('navDropdown')?.classList.remove('open');
  document.querySelectorAll('.view-section').forEach((s) => s.classList.remove('active'));
  document.querySelectorAll('.subnav-tab').forEach((b) => b.classList.remove('active'));
  document.getElementById('view-' + viewId)?.classList.add('active');
  document.querySelector(`.subnav-tab[data-view="${viewId}"]`)?.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (viewId === 'twin') {
    setTimeout(() => {
      window.MineGuardTwin?.init();
      window.MineGuardTwin?.resize();
    }, 60);
  }
  if (viewId === 'dss') updateSimulation();
  if (viewId === 'econ') updateEconomics();
}

document.querySelectorAll('.subnav-tab').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const p = PRESETS[btn.dataset.preset];
    if (!p) return;
    document.getElementById('sl-ch4').value = p.ch4;
    document.getElementById('sl-co').value = p.co;
    document.getElementById('sl-h2s').value = p.h2s;
    document.getElementById('sl-o2').value = p.o2;
    document.getElementById('sl-pm10').value = p.pm10;
    document.getElementById('sl-wbgt').value = p.wbgt;
    document.getElementById('sl-rate').value = p.rate;
    document.getElementById('sel-workload').value = p.workload;
    document.getElementById('sel-vent').value = p.vent;
    updateSimulation();
  });
});

['sl-ch4', 'sl-co', 'sl-h2s', 'sl-o2', 'sl-pm10', 'sl-wbgt', 'sl-rate', 'sel-workload', 'sel-vent'].forEach((id) => {
  document.getElementById(id)?.addEventListener('input', updateSimulation);
});
document.getElementById('sl-fleet')?.addEventListener('input', updateEconomics);

function getInputs() {
  return {
    ch4: parseFloat(document.getElementById('sl-ch4').value),
    co: parseFloat(document.getElementById('sl-co').value),
    h2s: parseFloat(document.getElementById('sl-h2s').value),
    o2: parseFloat(document.getElementById('sl-o2').value),
    pm10: parseFloat(document.getElementById('sl-pm10').value),
    wbgt: parseFloat(document.getElementById('sl-wbgt').value),
    rate: parseFloat(document.getElementById('sl-rate').value),
    workload: document.getElementById('sel-workload').value,
    vent: document.getElementById('sel-vent').value
  };
}

function setValStyle(id, text, level) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = 'slider-val' + (level === 'danger' ? ' danger' : level === 'warn' ? ' warn' : '');
}

function updateSimulation() {
  const d = getInputs();
  const wbgtNab = WORKLOAD_NAB[d.workload] || 28.0;
  const kVent = VENT_FACTOR[d.vent] || 1.0;

  setValStyle('val-ch4', `${d.ch4.toFixed(1)} % LEL`, d.ch4 >= 20 ? 'danger' : d.ch4 >= 10 ? 'warn' : 'safe');
  setValStyle('val-co', `${d.co.toFixed(0)} ppm`, d.co >= 100 ? 'danger' : d.co >= 25 ? 'warn' : 'safe');
  setValStyle('val-h2s', `${d.h2s.toFixed(1)} ppm`, d.h2s >= 10 ? 'danger' : d.h2s >= 1 ? 'warn' : 'safe');
  setValStyle('val-o2', `${d.o2.toFixed(1)} % vol`, d.o2 < 19.5 ? 'danger' : d.o2 < 20.0 ? 'warn' : 'safe');
  setValStyle('val-pm10', `${d.pm10.toFixed(1)} mg/m³`, d.pm10 > 6.0 ? 'danger' : d.pm10 > 3.0 ? 'warn' : 'safe');
  setValStyle('val-wbgt', `${d.wbgt.toFixed(1)} °C`, d.wbgt > wbgtNab + 2.5 ? 'danger' : d.wbgt > wbgtNab ? 'warn' : 'safe');
  setValStyle('val-rate', `${d.rate.toFixed(1)}× (${d.rate < 0.6 ? 'Stabil' : d.rate < 1.6 ? 'Meningkat' : 'Lonjakan'})`, d.rate >= 1.8 ? 'danger' : d.rate >= 0.9 ? 'warn' : 'safe');

  const rCh4 = d.ch4 / 10.0;
  const rCo = d.co / 25.0;
  const rH2s = d.h2s / 5.0;
  const rO2 = d.o2 >= 20.9 ? 0 : Math.max(0, (20.9 - d.o2) / 1.4);
  const rPm10 = d.pm10 / 3.0;
  const rWbgt = Math.max(0, (d.wbgt - 24.0) / (wbgtNab - 24.0));

  const weighted = (
    0.24 * Math.min(2.0, rCh4) +
    0.22 * Math.min(2.0, rH2s) +
    0.18 * Math.min(2.0, rCo) +
    0.16 * Math.min(2.0, rO2) +
    0.10 * Math.min(2.0, rPm10) +
    0.10 * Math.min(2.0, rWbgt)
  ) * 55;

  const acuteOverride = (d.ch4 >= 20 || d.h2s >= 10 || d.co >= 100 || d.o2 < 19.5);
  const chi = Math.min(100, acuteOverride ? Math.max(76, weighted) : weighted);

  let level = 'safe';
  if (acuteOverride || chi >= 70) level = 'danger';
  else if (chi >= 40 || rCh4 >= 1 || rCo >= 1 || rH2s >= 0.2 || rPm10 >= 1 || d.wbgt > wbgtNab) level = 'warn';

  const rateCh4 = 0.22 * d.rate * kVent;
  const rateCo  = 1.15 * d.rate * kVent;
  const rateH2s = 0.16 * d.rate * kVent;

  const tCh4 = d.ch4 >= 20 ? 0 : rateCh4 > 0.001 ? (20 - d.ch4) / rateCh4 : 999;
  const tCo  = d.co >= 100 ? 0 : rateCo > 0.001 ? (100 - d.co) / rateCo : 999;
  const tH2s = d.h2s >= 10 ? 0 : rateH2s > 0.001 ? (10 - d.h2s) / rateH2s : 999;
  const minT = Math.min(tCh4, tCo, tH2s);
  const dominantGas = minT === tH2s ? 'H₂S' : minT === tCh4 ? 'CH₄' : 'CO';

  let compliant = 0;
  if (d.ch4 < 10) compliant++;
  if (d.co <= 25) compliant++;
  if (d.h2s <= 1) compliant++;
  if (d.o2 >= 19.5 && d.o2 <= 23.5) compliant++;
  if (d.pm10 <= 3.0) compliant++;
  if (d.wbgt <= wbgtNab) compliant++;

  let wbgtCycle = 'Kerja 100% (Aman)';
  if (d.wbgt > wbgtNab + 2.5) wbgtCycle = 'Rotasi 25% Kerja / 75% Istirahat';
  else if (d.wbgt > wbgtNab + 1.2) wbgtCycle = 'Rotasi 50% Kerja / 50% Istirahat';
  else if (d.wbgt > wbgtNab) wbgtCycle = 'Rotasi 75% Kerja / 25% Istirahat';

  // Global status pill
  const pill = document.getElementById('globalStatusPill');
  pill.className = 'live-pill' + (level === 'danger' ? ' danger' : level === 'warn' ? ' warn' : '');
  document.getElementById('globalStatusText').textContent = `${level === 'danger' ? 'EVAKUASI' : level === 'warn' ? 'WASPADA' : 'AMAN'} • CHI ${chi.toFixed(1)}`;

  // 4 KPI Cards
  document.getElementById('kpiCardChi').className = 'kpi-card' + (level === 'danger' ? ' danger' : level === 'warn' ? ' warn' : '');
  document.getElementById('kpiChiVal').textContent = chi.toFixed(1);
  const kpiChiSub = document.getElementById('kpiChiSub');
  kpiChiSub.className = 'kpi-sub' + (level === 'danger' ? ' danger' : level === 'warn' ? ' warn' : '');
  kpiChiSub.textContent = level === 'danger' ? 'LEVEL 3 — BAHAYA AKUT' : level === 'warn' ? 'LEVEL 2 — WASPADA' : 'LEVEL 1 — AMAN';

  document.getElementById('kpiCardTtt').className = 'kpi-card ' + (minT <= 15 ? 'danger' : minT <= 35 ? 'warn' : 'teal');
  document.getElementById('kpiTttVal').textContent = minT === 0 ? 'TERLAMPAUI' : minT > 60 ? '> 60 mnt' : `${minT.toFixed(1)} mnt`;
  const kpiTttSub = document.getElementById('kpiTttSub');
  kpiTttSub.className = 'kpi-sub' + (minT <= 15 ? ' danger' : minT <= 35 ? ' warn' : '');
  kpiTttSub.textContent = minT === 0 ? `Batas evakuasi ${dominantGas} terlewati!` : minT > 60 ? 'Stabil • Aman 1 jam ke depan' : `Pemicu: ${dominantGas} ke batas evakuasi`;

  document.getElementById('kpiCardComp').className = 'kpi-card' + (compliant <= 3 ? ' danger' : compliant < 6 ? ' warn' : '');
  document.getElementById('kpiCompVal').textContent = `${compliant} / 6`;
  const kpiCompSub = document.getElementById('kpiCompSub');
  kpiCompSub.className = 'kpi-sub' + (compliant <= 3 ? ' danger' : compliant < 6 ? ' warn' : '');
  kpiCompSub.textContent = compliant === 6 ? 'Memenuhi Kepmen ESDM 1827 & Permenaker 5' : `${6 - compliant} parameter melampaui NAB`;

  document.getElementById('kpiCardBeacon').className = 'kpi-card' + (level === 'danger' ? ' danger' : level === 'warn' ? ' warn' : '');
  document.getElementById('kpiBeaconVal').textContent = level === 'danger' ? 'LED MERAH (SOS)' : level === 'warn' ? 'LED KUNING' : 'LED HIJAU';
  const kpiBeaconSub = document.getElementById('kpiBeaconSub');
  kpiBeaconSub.className = 'kpi-sub' + (level === 'danger' ? ' danger' : level === 'warn' ? ' warn' : '');
  kpiBeaconSub.textContent = wbgtCycle;

  // Advisor Box
  const adv = document.getElementById('advisorBox');
  adv.className = 'advisor-box' + (level === 'danger' ? ' danger' : level === 'warn' ? ' warn' : '');
  document.getElementById('advisorTitle').textContent =
    level === 'danger' ? 'PERINGATAN KRITIS — EVAKUASI' :
    level === 'warn' ? 'STATUS WASPADA — MITIGASI K3' : 'STATUS AMAN — OPERASI NORMAL';
  document.getElementById('advisorText').textContent =
    level === 'danger'
      ? `Bahaya akut (${dominantGas} / defisiensi O₂). Buzzer 95 dB & LED Merah aktif; sinyal LoRa SOS terkirim ke Safety Control Room.`
      : level === 'warn'
      ? `${6 - compliant} parameter melampaui NAB. Aktifkan ventilasi paksa, terapkan ${wbgtCycle.toLowerCase()}, dan gunakan respirator.`
      : 'Seluruh parameter gas, debu respirabel, dan iklim kerja memenuhi Permenaker 5/2018 & Kepmen ESDM 1827/2018.';

  // 3-Node Modular Strip
  document.getElementById('nodeBoxA').className = 'node-box' + (level === 'danger' ? ' danger' : level === 'warn' ? ' warn' : '');
  document.getElementById('nodeBoxB').className = 'node-box' + (level === 'danger' ? ' danger' : level === 'warn' ? ' warn' : '');
  const pA = document.getElementById('nodePillA');
  const pB = document.getElementById('nodePillB');
  pA.className = 'node-pill' + (level === 'danger' ? ' danger' : level === 'warn' ? ' warn' : '');
  pB.className = 'node-pill' + (level === 'danger' ? ' danger' : level === 'warn' ? ' warn' : '');
  pA.textContent = level === 'danger' ? 'ALARM SOS' : level === 'warn' ? 'WASPADA' : 'ONLINE';
  pB.textContent = level === 'danger' ? 'EVAKUASI' : level === 'warn' ? 'MONITORING' : 'STANDBY';
  document.getElementById('nodeAMetric1').textContent = `${d.ch4.toFixed(1)}% / ${d.h2s.toFixed(1)} ppm`;
  document.getElementById('nodeBMetric1').textContent = `${d.o2.toFixed(1)}% / ${d.pm10.toFixed(1)} mg/m³`;
  document.getElementById('nodeBMetric2').textContent = `${d.wbgt.toFixed(1)} °C`;
  document.getElementById('routerStatusText').textContent =
    level === 'danger' ? 'SOS BROADCAST AKTIF • ERT ALERTED' :
    level === 'warn' ? 'EARLY WARNING SENT • LATENSI 1.2 DTK' : 'TELEMETRY SYNC • LATENSI 1.4 DTK';

  // Floating 3D HUD Telemetry
  document.getElementById('hudChi').textContent = `${chi.toFixed(1)} (${level.toUpperCase()})`;
  document.getElementById('hudCh4').textContent = `${d.ch4.toFixed(1)} % LEL`;
  document.getElementById('hudH2s').textContent = `${d.h2s.toFixed(1)} ppm`;
  document.getElementById('hudCo').textContent = `${d.co.toFixed(0)} ppm`;
  document.getElementById('hudO2').textContent = `${d.o2.toFixed(1)} % vol`;
  document.getElementById('hudPmWbgt').textContent = `${d.pm10.toFixed(1)} / ${d.wbgt.toFixed(1)}°C`;

  // Action Matrix
  document.getElementById('matrixBadge').textContent =
    level === 'danger' ? 'Prioritas: DARURAT / EVAKUASI' :
    level === 'warn' ? 'Prioritas: MITIGASI PREVENTIF' : 'Prioritas: PEMANTAUAN RUTIN';

  const eng = [], adm = [], ppe = [];
  if (level === 'danger') {
    eng.push('Hentikan seluruh sumber penyalaan & pekerjaan panas (hot work) segera.');
    eng.push('Aktifkan blower/exhaust fan kapasitas penuh untuk purging gas beracun.');
    adm.push('Evakuasi pekerja ke Muster Point searah lintas angin (crosswind).');
    adm.push('Auto-alert LoRa terkirim ke Safety Control Room & Tim ERT (a-ZAM).');
    ppe.push('Wajib SCBA (Self-Contained Breathing Apparatus) bagi tim penyelamat.');
    ppe.push('Dilarang masuk kembali hingga MineGuard-Node™ mencatat O₂ ≥ 19,5% & gas aman.');
  } else if (level === 'warn') {
    eng.push(d.pm10 > 3 ? 'Aktifkan water spraying / dust suppression di area crusher & hauling.' : 'Tingkatkan laju sirkulasi udara / exhaust fan di area kerja.');
    eng.push('Lakukan inspeksi sumber kebocoran gas atau ventilasi terbatas.');
    adm.push(`Terapkan ${wbgtCycle} sesuai tabel WBGT Permenaker 5/2018.`);
    adm.push('Batasi durasi paparan ≤ 15 menit (STEL) dan perketat Permit-to-Work.');
    ppe.push(d.h2s >= 1 || d.co >= 25 ? 'Gunakan respirator half-face cartridge multi-gas (ABEK).' : 'Wajib masker respirator N95/P100 untuk debu respirabel.');
    ppe.push('Pastikan MineGuard-Node™ terpasang di zona pernapasan (kerah/rompi).');
  } else {
    eng.push('Pertahankan ventilasi alami/mekanis dan kalibrasi rutin sensor berkala.');
    eng.push('Logging otomatis data telemetry LoRa setiap 30 detik ke server K3.');
    adm.push(`${wbgtCycle} dengan hidrasi rutin tiap 30 menit.`);
    adm.push('Lakukan Safety Talk / P5M berbasis tren data historis DSS.');
    ppe.push('APD standar tambang (helm SNI, rompi reflektif, kacamata & sepatu safety).');
    ppe.push('Simpan respirator cadangan di kendaraan operasional / pos kerja.');
  }

  document.getElementById('listEngineering').innerHTML = eng.map((x) => `<li>${x}</li>`).join('');
  document.getElementById('listAdmin').innerHTML = adm.map((x) => `<li>${x}</li>`).join('');
  document.getElementById('listPpe').innerHTML = ppe.map((x) => `<li>${x}</li>`).join('');

  window.MineGuardTwin?.setHazardLevel(level);
  renderCharts(d, { rCh4, rCo, rH2s, rO2, rPm10, rWbgt }, { rateCh4, rateCo, rateH2s });
}

function renderCharts(d, ratios, rates) {
  if (typeof Chart === 'undefined') return;

  const mins = [0, 10, 20, 30, 40, 50, 60];
  const ch4Proj = mins.map((m) => Math.min(140, ((d.ch4 + rates.rateCh4 * m) / 20.0) * 100));
  const h2sProj = mins.map((m) => Math.min(140, ((d.h2s + rates.rateH2s * m) / 10.0) * 100));
  const coProj  = mins.map((m) => Math.min(140, ((d.co  + rates.rateCo  * m) / 100.0) * 100));

  if (!trendChart) {
    trendChart = new Chart(document.getElementById('trendChart'), {
      type: 'line',
      data: {
        labels: mins.map((m) => `${m} mnt`),
        datasets: [
          { label: 'CH₄ (% Evakuasi)', data: ch4Proj, borderColor: '#006837', tension: 0.3, borderWidth: 2.4, fill: false },
          { label: 'H₂S (% Evakuasi)', data: h2sProj, borderColor: '#c92a2a', tension: 0.3, borderWidth: 2.4, fill: false },
          { label: 'CO (% Evakuasi)',  data: coProj,  borderColor: '#007791', tension: 0.3, borderWidth: 2.4, fill: false },
          { label: 'Batas Evakuasi (100%)', data: mins.map(() => 100), borderColor: '#d92626', borderDash: [6, 5], borderWidth: 1.5, pointRadius: 0 },
          { label: 'Batas Waspada (50%)',   data: mins.map(() => 50),  borderColor: '#e08e00', borderDash: [4, 4], borderWidth: 1.3, pointRadius: 0 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 11, font: { size: 10.5 } } } },
        scales: { y: { min: 0, max: 140, title: { display: true, text: '% Batas Evakuasi K3', font: { size: 10.5, weight: 'bold' } } } }
      }
    });
  } else {
    trendChart.data.datasets[0].data = ch4Proj;
    trendChart.data.datasets[1].data = h2sProj;
    trendChart.data.datasets[2].data = coProj;
    trendChart.update('none');
  }

  const barVals = [
    Math.min(180, ratios.rCh4 * 100),
    Math.min(180, ratios.rCo * 100),
    Math.min(180, ratios.rH2s * 100),
    Math.min(180, ratios.rO2 * 100),
    Math.min(180, ratios.rPm10 * 100),
    Math.min(180, ratios.rWbgt * 100)
  ];
  const barColors = barVals.map((v) => (v >= 100 ? '#c92a2a' : v >= 70 ? '#e08e00' : '#0e7c47'));

  if (!nabChart) {
    nabChart = new Chart(document.getElementById('nabChart'), {
      type: 'bar',
      data: {
        labels: ['CH₄ (LEL)', 'CO (TWA)', 'H₂S (STEL)', 'Defisit O₂', 'Debu PM₁₀', 'WBGT'],
        datasets: [{ label: '% NAB', data: barVals, backgroundColor: barColors, borderRadius: 6, barThickness: 26 }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${ctx.raw.toFixed(1)}% dari NAB` } } },
        scales: { y: { min: 0, max: 180, title: { display: true, text: '% NAB Resmi', font: { size: 10.5, weight: 'bold' } } } }
      }
    });
  } else {
    nabChart.data.datasets[0].data = barVals;
    nabChart.data.datasets[0].backgroundColor = barColors;
    nabChart.update('none');
  }
}

function updateEconomics() {
  const n = parseInt(document.getElementById('sl-fleet')?.value || '100', 10);
  const mineguardM = (n * 0.485); // Juta Rp
  const commM = (n * 12.0);       // Juta Rp
  const saveM = commM - mineguardM;

  document.getElementById('val-fleet').textContent = `${n} Unit`;
  document.getElementById('fleetLabel').textContent = `Skala: ${n} Unit Node`;
  document.getElementById('econSaveVal').textContent = saveM >= 1000 ? `Rp ${(saveM / 1000).toFixed(2)} M` : `Rp ${saveM.toFixed(0)} Jt`;

  if (typeof Chart === 'undefined') return;
  const ctx = document.getElementById('econChart');
  if (!ctx) return;

  if (!econChart) {
    econChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['MineGuard-Node™ (3D-Printed)', 'Multi-Gas Detector Komersial'],
        datasets: [{
          label: 'Total Biaya Pengadaan (Juta Rp)',
          data: [mineguardM, commM],
          backgroundColor: ['#006837', '#94a89e'],
          borderRadius: 8,
          barThickness: 48
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `Rp ${c.raw.toFixed(1)} Juta` } } },
        scales: { y: { beginAtZero: true, title: { display: true, text: 'Total CAPEX (Juta Rp)', font: { size: 11, weight: 'bold' } } } }
      }
    });
  } else {
    econChart.data.datasets[0].data = [mineguardM, commM];
    econChart.update('none');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  document.body.classList.add('is-home');
  document.getElementById('menuToggleBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('navDropdown')?.classList.toggle('open');
  });
  document.addEventListener('click', () => {
    document.getElementById('navDropdown')?.classList.remove('open');
  });
  updateSimulation();
  updateEconomics();
  const params = new URLSearchParams(window.location.search);
  const v = params.get('view');
  if (v && ['home', 'dss', 'twin', 'method', 'econ', 'team'].includes(v)) switchView(v);
  const preset = params.get('preset');
  if (preset && PRESETS[preset]) document.querySelector(`.preset-btn[data-preset="${preset}"]`)?.click();
});
