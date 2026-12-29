(() => {
  let appState = null;
  let lastStateJson = '';
  let isUserDraggingSim = false;
  let currentVersion = null;
  let currentView = localStorage.getItem('smarthome_view') || 'blueprint'; // 'blueprint' | 'home' | 'member' | 'deadlines'
  let activeMemberId = localStorage.getItem('smarthome_member_id') || null;
  let activeMemberMode = 'buy'; // 'tasks' | 'buy'
  let activeBlueprintId = localStorage.getItem('smarthome_bp_id') || localStorage.getItem('smarthome_user_id') || 'john';
  let myUserId = localStorage.getItem('smarthome_user_id') || '';

  // DOM elements
  const backBtn = document.getElementById('backBtn');
  const headerTitle = document.getElementById('headerTitle');
  const headerSubtitle = document.getElementById('headerSubtitle');
  const syncBadge = document.getElementById('syncBadge');
  const syncText = document.getElementById('syncText');
  const identityBtn = document.getElementById('identityBtn');
  const identityAvatar = document.getElementById('identityAvatar');
  const identityName = document.getElementById('identityName');
  const updateBanner = document.getElementById('updateBanner');

  const homeView = document.getElementById('homeView');
  const memberView = document.getElementById('memberView');
  const blueprintView = document.getElementById('blueprintView');
  const model3dView = document.getElementById('model3dView');
  const model3dRoot = document.getElementById('model3dRoot');
  const wiringView = document.getElementById('wiringView');
  const wiringRoot = document.getElementById('wiringRoot');
  const deadlinesView = document.getElementById('deadlinesView');
  const bpMemberTabs = document.getElementById('bpMemberTabs');
  const bpBlueprintSlot = document.getElementById('bpBlueprintSlot');
  const bpEquipSlot = document.getElementById('bpEquipSlot');
  const accSimSub = document.getElementById('accSimSub');
  const accBpSub = document.getElementById('accBpSub');
  const accBpBadge = document.getElementById('accBpBadge');
  const accEquipSub = document.getElementById('accEquipSub');
  const accEquipBadge = document.getElementById('accEquipBadge');
  const simStage = document.getElementById('simStage');
  const simControls = document.getElementById('simControls');
  const simStatus = document.getElementById('simStatus');
  const btnModelFull = document.getElementById('btnModelFull');
  const btnModelSub = document.getElementById('btnModelSub');

  // Wire & persist the 3 minimalist dropdown buttons (Simulation, Blueprint, Equipment) across refreshes
  function loadOpenAccordions() {
    try {
      const saved = JSON.parse(localStorage.getItem('smarthome_open_acc') || 'null');
      if (Array.isArray(saved)) return new Set(saved);
    } catch {}
    return new Set(['sim']);
  }

  const openAccordions = loadOpenAccordions();

  function syncAccordionsUI() {
    document.querySelectorAll('.acc-trigger').forEach(trigger => {
      const key = trigger.dataset.acc;
      const card = trigger.closest('.acc-card');
      const body = card.querySelector('.acc-body');
      const isOpen = openAccordions.has(key);
      card.classList.toggle('open', isOpen);
      body.classList.toggle('hidden', !isOpen);
      trigger.setAttribute('aria-expanded', String(isOpen));
    });
  }

  document.querySelectorAll('.acc-trigger').forEach(trigger => {
    trigger.addEventListener('click', () => {
      const key = trigger.dataset.acc;
      if (openAccordions.has(key)) openAccordions.delete(key);
      else openAccordions.add(key);
      localStorage.setItem('smarthome_open_acc', JSON.stringify([...openAccordions]));
      syncAccordionsUI();
    });
  });
  syncAccordionsUI();

  const REAL_MODELS = {
    all: { label: 'Full House', title: 'Complete 5-Subsystem Smart Home Simulation' },
    john: { label: 'Smart Lighting', title: 'Smart Lighting & Fan — Live Room Simulation' },
    kristina: { label: 'Smart Door', title: 'Smart Door Security — Live Lock Simulation' },
    babin: { label: 'Automated Gate', title: 'Automated Vehicle Gate — Live Driveway Simulation' },
    manita: { label: 'Electricity Monitor', title: 'Electricity Monitor — Sensor Simulation' },
    yujal: { label: 'Fire Detection', title: 'Fire & Smoke Detection — Live Kitchen Simulation' }
  };
  let realModelMode = localStorage.getItem('smarthome_model_mode') || 'sub'; // 'sub' (primary) | 'all' (Full House)

  const simState = {
    motion: false,
    personX: 88,
    personY: 222,
    bulbOverride: null, // null = Auto (PIR presence), true = Manual ON, false = Manual OFF
    fanOn: false,       // Controlled ONLY by Mobile App (never auto-runs on PIR!)
    doorUnlocked: false,
    doorFails: 0,
    doorPinInput: '',
    doorMsg: 'ENTER PIN: 1234',
    doorMethod: 'Ready (RFID / App / PIN)',
    rfidCardX: 446,
    rfidCardY: 246,
    gateCarIn: false,
    carProgress: 0.08, // 0.0 (far outside) -> 0.5 (under gate) -> 1.0 (parked inside)
    powerWatts: 420,
    fireActive: false,
    fireType: 'none', // 'none' | 'smoke' | 'gas'
    fireRising: false,
    fireDetected: false
  };
  let fireAnimRaf = null;

  function isPersonInsideRoom(x, y) {
    // Inside the isometric room floor + PIR detection zone
    return x >= 182 && x <= 475 && y >= 130 && y <= 295;
  }

  // Lightweight Web Audio API piezo buzzer (works on iOS Safari, Android Chrome, and Desktop)
  let audioCtx = null;
  let alarmInterval = null;

  function playTone(freq, durationMs, type = 'square', volume = 0.12) {
    try {
      const AudioContextCls = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCls) return;
      if (!audioCtx) audioCtx = new AudioContextCls();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(volume, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + durationMs / 1000);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + durationMs / 1000);
    } catch {}
  }

  function startBuzzerAlarm() {
    stopBuzzerAlarm();
    let count = 0;
    const pulse = () => {
      playTone(2400, 180, 'square', 0.14);
      setTimeout(() => playTone(1900, 180, 'square', 0.14), 220);
      count++;
      if (count >= 6) stopBuzzerAlarm();
    };
    pulse();
    alarmInterval = setInterval(pulse, 560);
  }

  function stopBuzzerAlarm() {
    if (alarmInterval) {
      clearInterval(alarmInterval);
      alarmInterval = null;
    }
  }

  const POWER_LIMIT_WATTS = 1800;
  const POWER_MAX_WATTS = 2400;
  const POWER_SUPPLY_VOLTS = 228;

  function estimateNEABill(kwh) {
    // NEA domestic single-phase 15 A tariff. The total selects the minimum charge.
    const bands = [[20, 4, 50], [30, 6.5, 75], [50, 8, 75], [100, 9.5, 100],
      [250, 9.5, 125], [Infinity, 11, 175]];
    let bill = 0;
    let lower = 0;
    for (const [upper, rate, minimum] of bands) {
      bill += (Math.min(kwh, upper) - lower) * rate;
      if (kwh <= upper) return { energyCharge: bill, serviceCharge: minimum };
      lower = upper;
    }
  }

  const powerAppliances = [['LED lighting', 40], ['Fan', 80], ['Refrigerator', 300], ['Kettle', 1800]];
  let activePowerAppliances = null;
  let powerHoursPerDay = 6;
  let manitaTab = 'voltage'; // 'voltage' | 'bill' | 'limits' | 'alerts' | 'records'
  let manitaAppliancesOn = { bulb: true, fan: true, heater: false };
  const powerStorageKey = 'manita-power-demo-v1';
  let powerUsage = { daily: 2, monthly: 60, days: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(powerStorageKey));
    if (saved && saved.daily > 0 && saved.monthly > 0 && saved.days) powerUsage = saved;
  } catch {}

  function powerDateKey(date) {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kathmandu' }).format(date);
  }

  function renderPowerMonitor() {
    const now = new Date();
    const today = powerDateKey(now);
    const bulbW = manitaAppliancesOn.bulb ? 40 : 0;
    const fanW = manitaAppliancesOn.fan ? 75 : 0;
    const heaterW = manitaAppliancesOn.heater ? 1850 : 0;
    const totalW = bulbW + fanW + heaterW;
    simState.powerWatts = totalW;

    const tripped = totalW > POWER_LIMIT_WATTS;
    const deliveredW = tripped ? 0 : totalW;
    const amps = (deliveredW / POWER_SUPPLY_VOLTS).toFixed(2);
    const monthlyKwh = (deliveredW / 1000) * powerHoursPerDay * 30;
    const { energyCharge, serviceCharge } = estimateNEABill(monthlyKwh);
    const estBill = Math.round(energyCharge + serviceCharge);

    const dailyWh = powerUsage.days[today] || 0;
    const monthlyWh = Object.entries(powerUsage.days)
      .filter(([day]) => day.startsWith(today.slice(0, 7)))
      .reduce((sum, [, wh]) => sum + wh, 0);
    const dailyOver = dailyWh > powerUsage.daily * 1000;
    const monthlyOver = monthlyWh > powerUsage.monthly * 1000;
    const anyAlert = tripped || dailyOver || monthlyOver;

    // 1. Real 3D IoT Hardware Stage (Appliances -> ACS712/ZMPT101B/Relay/ESP32 -> Owner Phone)
    simStage.innerHTML = `
      <svg viewBox="0 0 680 320" xmlns="http://www.w3.org/2000/svg" style="user-select:none;-webkit-user-select:none;">
        <rect width="680" height="320" fill="#f8fafc"/>

        <!-- LEFT: 3D HOME APPLIANCES (Clickable!) -->
        <rect x="20" y="26" width="186" height="268" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.6"/>
        <text x="113" y="48" text-anchor="middle" fill="#475569" font-size="9.5" font-weight="800" font-family="sans-serif">HOME LOADS (TAP TO TOGGLE)</text>

        <!-- Appliance 1: LED Bulb (40W) -->
        <g id="mAppBulb" style="cursor:pointer;">
          <rect x="34" y="62" width="158" height="62" rx="10" fill="${manitaAppliancesOn.bulb && !tripped ? '#fefce8' : '#f8fafc'}" stroke="${manitaAppliancesOn.bulb ? '#eab308' : '#e2e8f0'}" stroke-width="1.8"/>
          <circle cx="64" cy="93" r="16" fill="${manitaAppliancesOn.bulb && !tripped ? '#fef08a' : '#e2e8f0'}" stroke="${manitaAppliancesOn.bulb && !tripped ? '#ca8a04' : '#94a3b8'}" stroke-width="2"/>
          <text x="92" y="88" fill="#0f172a" font-size="10.5" font-weight="800" font-family="sans-serif">LED Light</text>
          <text x="92" y="104" fill="#64748b" font-size="9" font-family="monospace">40 W · ${manitaAppliancesOn.bulb ? (tripped ? 'CUT' : 'ON') : 'OFF'}</text>
        </g>

        <!-- Appliance 2: Room Fan (75W) -->
        <g id="mAppFan" style="cursor:pointer;">
          <rect x="34" y="136" width="158" height="62" rx="10" fill="${manitaAppliancesOn.fan && !tripped ? '#eff6ff' : '#f8fafc'}" stroke="${manitaAppliancesOn.fan ? '#2563eb' : '#e2e8f0'}" stroke-width="1.8"/>
          <rect x="48" y="151" width="32" height="32" rx="7" fill="#1e293b"/>
          <g class="${manitaAppliancesOn.fan && !tripped ? 'fan-spin' : ''}">
            <line x1="64" y1="158" x2="64" y2="176" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
            <line x1="55" y1="167" x2="73" y2="167" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
          </g>
          <text x="92" y="162" fill="#0f172a" font-size="10.5" font-weight="800" font-family="sans-serif">Room Fan</text>
          <text x="92" y="178" fill="#64748b" font-size="9" font-family="monospace">75 W · ${manitaAppliancesOn.fan ? (tripped ? 'CUT' : 'ON') : 'OFF'}</text>
        </g>

        <!-- Appliance 3: Electric Heater / Kettle (1850W - triggers Overload!) -->
        <g id="mAppHeater" style="cursor:pointer;">
          <rect x="34" y="210" width="158" height="66" rx="10" fill="${manitaAppliancesOn.heater ? (tripped ? '#fef2f2' : '#fff7ed') : '#f8fafc'}" stroke="${manitaAppliancesOn.heater ? '#ea580c' : '#e2e8f0'}" stroke-width="1.8"/>
          <rect x="48" y="227" width="32" height="32" rx="7" fill="${manitaAppliancesOn.heater && !tripped ? '#ea580c' : '#94a3b8'}"/>
          <text x="64" y="247" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="800" font-family="sans-serif">HOT</text>
          <text x="92" y="236" fill="#0f172a" font-size="10.5" font-weight="800" font-family="sans-serif">Heater / Kettle</text>
          <text x="92" y="252" fill="${manitaAppliancesOn.heater ? '#c2410c' : '#64748b'}" font-size="9" font-weight="700" font-family="monospace">1850 W · ${manitaAppliancesOn.heater ? (tripped ? 'TRIPPED' : 'ON') : 'OFF'}</text>
        </g>

        <!-- MIDDLE: INSULATED IoT HARDWARE MONITOR BOX -->
        <rect x="242" y="26" width="234" height="268" rx="14" fill="#ffffff" stroke="${tripped ? '#dc2626' : '#475569'}" stroke-width="2"/>
        <rect x="254" y="38" width="210" height="24" rx="6" fill="${tripped ? '#fef2f2' : '#fffbeb'}" stroke="${tripped ? '#f87171' : '#fcd34d'}"/>
        <text x="359" y="54" text-anchor="middle" fill="${tripped ? '#b91c1c' : '#92400e'}" font-size="8.5" font-weight="800" font-family="sans-serif">${tripped ? 'OVERLOAD CUTOFF (>1800W)' : 'INSULATED IoT SENSOR BOX'}</text>

        <!-- ZMPT101B Voltage Sensor -->
        <rect x="258" y="76" width="96" height="62" rx="8" fill="#1d4ed8"/>
        <text x="306" y="98" text-anchor="middle" fill="#bfdbfe" font-size="8.5" font-weight="700" font-family="sans-serif">ZMPT101B</text>
        <text x="306" y="122" text-anchor="middle" fill="#ffffff" font-size="15" font-weight="800" font-family="monospace">${POWER_SUPPLY_VOLTS} V</text>

        <!-- ACS712 Current Sensor -->
        <rect x="364" y="76" width="96" height="62" rx="8" fill="#2563eb"/>
        <text x="412" y="98" text-anchor="middle" fill="#bfdbfe" font-size="8.5" font-weight="700" font-family="sans-serif">ACS712 20A</text>
        <text x="412" y="122" text-anchor="middle" fill="#ffffff" font-size="15" font-weight="800" font-family="monospace">${amps} A</text>

        <!-- 1-CH Safety Cutoff Relay -->
        <rect x="258" y="152" width="202" height="52" rx="8" fill="${tripped ? '#dc2626' : '#16a34a'}" class="${tripped ? 'alarm-pulse' : ''}"/>
        <text x="359" y="174" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="800" font-family="sans-serif">1-CH SAFETY RELAY: ${tripped ? 'OPEN (TRIPPED)' : 'CLOSED (ON)'}</text>
        <text x="359" y="192" text-anchor="middle" fill="#f8fafc" font-size="9" font-family="monospace">Demand: ${totalW}W · Delivered: ${deliveredW}W</text>

        <!-- ESP32 Microcontroller -->
        <rect x="258" y="218" width="202" height="60" rx="9" fill="#0f172a"/>
        <text x="359" y="242" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="800" font-family="monospace">ESP32 (ADC 34 / 35)</text>
        <text x="359" y="262" text-anchor="middle" fill="#93c5fd" font-size="8.5" font-family="monospace">Wi-Fi → Phone · NEA Bill Calc</text>

        <!-- Animated Wires: Loads -> Box -> Phone -->
        <path d="M206,93 H242" stroke="${manitaAppliancesOn.bulb && !tripped ? '#eab308' : '#cbd5e1'}" stroke-width="3" fill="none"/>
        <path d="M206,167 H242" stroke="${manitaAppliancesOn.fan && !tripped ? '#2563eb' : '#cbd5e1'}" stroke-width="3" fill="none"/>
        <path d="M206,243 H242" stroke="${manitaAppliancesOn.heater ? (tripped ? '#dc2626' : '#ea580c') : '#cbd5e1'}" stroke-width="3" fill="none"/>
        <path d="M476,248 H508" stroke="#2563eb" stroke-width="2.6" stroke-dasharray="5 4" fill="none"/>

        <!-- RIGHT: OWNER MOBILE APP PHONE -->
        <g transform="translate(508, 26)">
          <rect x="0" y="0" width="152" height="268" rx="22" fill="#0f172a" stroke="#334155" stroke-width="2"/>
          <rect x="52" y="9" width="48" height="5" rx="2.5" fill="#334155"/>
          <rect x="8" y="22" width="136" height="234" rx="14" fill="#ffffff"/>
          <text x="76" y="42" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="800" font-family="sans-serif">NEA Energy App</text>

          <!-- Live Bill Pill -->
          <rect x="16" y="54" width="120" height="58" rx="10" fill="${anyAlert ? '#fef2f2' : '#ecfdf5'}" stroke="${anyAlert ? '#ef4444' : '#10b981'}" stroke-width="1.6" class="${anyAlert ? 'alarm-pulse' : ''}"/>
          <text x="76" y="72" text-anchor="middle" fill="#475569" font-size="8" font-weight="700" font-family="sans-serif">EST. MONTHLY BILL</text>
          <text x="76" y="96" text-anchor="middle" fill="${anyAlert ? '#b91c1c' : '#065f46'}" font-size="16" font-weight="900" font-family="sans-serif">${formatNPR(estBill)}</text>

          <!-- Live Metrics -->
          <rect x="16" y="122" width="120" height="72" rx="9" fill="#f8fafc" stroke="#e2e8f0"/>
          <text x="24" y="140" fill="#0f172a" font-size="8.5" font-weight="700" font-family="monospace">Live: ${deliveredW} W (${amps}A)</text>
          <text x="24" y="156" fill="#475569" font-size="8" font-family="monospace">Day: ${(dailyWh/1000).toFixed(2)}/${powerUsage.daily}kWh</text>
          <text x="24" y="172" fill="#475569" font-size="8" font-family="monospace">Mo:  ${(monthlyWh/1000).toFixed(1)}/${powerUsage.monthly}kWh</text>
          <text x="24" y="186" fill="${anyAlert ? '#dc2626' : '#059669'}" font-size="8" font-weight="800" font-family="sans-serif">${tripped ? 'OVERLOAD CUT!' : (dailyOver || monthlyOver ? 'LIMIT ALERT!' : 'Status: SAFE')}</text>

          <!-- Quick Action on Phone -->
          <g id="phoneLogHourBtn" style="cursor:pointer;">
            <rect x="18" y="206" width="116" height="34" rx="9" fill="#2563eb"/>
            <text x="76" y="227" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="800" font-family="sans-serif">+ Log 1 Hr Usage</text>
          </g>
        </g>
      </svg>

      <!-- 5 CLEAN FEATURE BUTTONS + FOCUSED DETAIL PANEL -->
      <div style="padding:10px 12px;border-top:1px solid var(--border);background:#fff;">
        <div class="power-quick-tabs" id="powerQuickTabs">
          <button type="button" class="power-tab-btn ${manitaTab === 'voltage' ? 'active' : ''}" data-mtab="voltage">1. Voltage Monitor</button>
          <button type="button" class="power-tab-btn ${manitaTab === 'bill' ? 'active' : ''}" data-mtab="bill">2. Monthly Bill</button>
          <button type="button" class="power-tab-btn ${manitaTab === 'limits' ? 'active' : ''}" data-mtab="limits">3. Set Limits</button>
          <button type="button" class="power-tab-btn ${manitaTab === 'alerts' ? 'active' : ''}" data-mtab="alerts">4. Alerts &amp; Alarm</button>
          <button type="button" class="power-tab-btn ${manitaTab === 'records' ? 'active' : ''}" data-mtab="records">5. Weekly &amp; Daily Records</button>
        </div>
        <div id="manitaSubPanel"></div>
      </div>
    `;

    // Wire clickable 3D Appliances!
    document.getElementById('mAppBulb').onclick = () => { manitaAppliancesOn.bulb = !manitaAppliancesOn.bulb; renderPowerMonitor(); };
    document.getElementById('mAppFan').onclick = () => { manitaAppliancesOn.fan = !manitaAppliancesOn.fan; renderPowerMonitor(); };
    document.getElementById('mAppHeater').onclick = () => {
      manitaAppliancesOn.heater = !manitaAppliancesOn.heater;
      if (manitaAppliancesOn.heater && (bulbW + fanW + 1850) > POWER_LIMIT_WATTS) {
        playTone(520, 220, 'square', 0.12);
      }
      renderPowerMonitor();
    };

    function saveUsage() {
      try { localStorage.setItem(powerStorageKey, JSON.stringify(powerUsage)); } catch {}
    }

    document.getElementById('phoneLogHourBtn').onclick = () => {
      if (deliveredW <= 0) return;
      powerUsage.days[today] = (powerUsage.days[today] || 0) + deliveredW;
      saveUsage();
      const newDaily = powerUsage.days[today];
      if (newDaily > powerUsage.daily * 1000) startBuzzerAlarm();
      else playTone(1050, 80, 'sine', 0.08);
      renderPowerMonitor();
    };

    // Wire 5 feature buttons
    document.querySelectorAll('[data-mtab]').forEach(btn => {
      btn.onclick = () => {
        manitaTab = btn.dataset.mtab;
        renderPowerMonitor();
      };
    });

    const sub = document.getElementById('manitaSubPanel');
    if (manitaTab === 'voltage') {
      sub.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:0.84rem;">
          <div class="bp-section-card" style="padding:10px;"><span class="label-muted">ZMPT101B</span><strong style="font-size:1.1rem;">${POWER_SUPPLY_VOLTS} V AC</strong></div>
          <div class="bp-section-card" style="padding:10px;"><span class="label-muted">ACS712 Current</span><strong style="font-size:1.1rem;">${amps} A</strong></div>
          <div class="bp-section-card" style="padding:10px;"><span class="label-muted">Active Power</span><strong style="font-size:1.1rem;">${deliveredW} W</strong></div>
        </div>
      `;
    } else if (manitaTab === 'bill') {
      sub.innerHTML = `
        <div class="bp-section-card" style="padding:12px;display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:baseline;">
            <span class="label-muted">NEA Domestic 15A Estimate (30 days · ${monthlyKwh.toFixed(1)} kWh)</span>
            <strong style="font-size:1.2rem;color:#047857;">${formatNPR(estBill)}</strong>
          </div>
          <div class="sim-slider-wrap">
            <span>Daily use:</span>
            <input id="mHoursSlider" type="range" min="1" max="24" step="1" value="${powerHoursPerDay}"/>
            <strong>${powerHoursPerDay} h/day</strong>
          </div>
          <div style="font-size:0.78rem;color:var(--text-muted);">Energy charge: <strong>${formatNPR(Math.round(energyCharge))}</strong> · Minimum service charge: <strong>${formatNPR(serviceCharge)}</strong></div>
        </div>
      `;
      document.getElementById('mHoursSlider').oninput = e => { powerHoursPerDay = Number(e.target.value); renderPowerMonitor(); };
    } else if (manitaTab === 'limits') {
      sub.innerHTML = `
        <form id="mLimitsForm" class="power-limits" style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:end;">
          <label class="field-label"><span>Daily Limit (kWh)</span><input name="daily" type="number" min="0.1" step="0.1" value="${powerUsage.daily}" required/></label>
          <label class="field-label"><span>Monthly Limit (kWh)</span><input name="monthly" type="number" min="1" step="1" value="${powerUsage.monthly}" required/></label>
          <button type="submit" class="primary-btn">Save</button>
        </form>
      `;
      document.getElementById('mLimitsForm').onsubmit = e => {
        e.preventDefault();
        powerUsage.daily = Number(e.target.daily.value) || 2;
        powerUsage.monthly = Number(e.target.monthly.value) || 60;
        saveUsage();
        showSavedToast('Owner limits saved!');
        renderPowerMonitor();
      };
    } else if (manitaTab === 'alerts') {
      sub.innerHTML = `
        <div class="power-alert-banner ${anyAlert ? 'is-alarm' : ''}" id="mAlertBox" style="margin-bottom:8px;">
          ${tripped ? 'OVERLOAD ALARM: Demand exceeded 1,800 W! Relay tripped & mobile alert sent.' : (dailyOver || monthlyOver ? 'LIMIT BREACHED: Mobile notification & alarm triggered!' : 'All limits normal — tap below to test mobile alert & alarm.')}
        </div>
        <div class="power-alert-actions">
          <button type="button" class="sim-btn danger" id="mTestDaily">Test Daily Limit Alarm</button>
          <button type="button" class="sim-btn danger" id="mTestMonthly">Test Monthly Limit Alarm</button>
          <button type="button" class="sim-btn" id="mSilence">Silence Alarm</button>
        </div>
      `;
      document.getElementById('mTestDaily').onclick = () => {
        startBuzzerAlarm();
        const box = document.getElementById('mAlertBox');
        box.classList.add('is-alarm');
        box.textContent = `MOBILE ALERT: Daily limit (${powerUsage.daily} kWh) exceeded — Buzzer Alarm ON!`;
      };
      document.getElementById('mTestMonthly').onclick = () => {
        startBuzzerAlarm();
        const box = document.getElementById('mAlertBox');
        box.classList.add('is-alarm');
        box.textContent = `MOBILE ALERT: Monthly limit (${powerUsage.monthly} kWh) exceeded — Buzzer Alarm ON!`;
      };
      document.getElementById('mSilence').onclick = () => {
        stopBuzzerAlarm();
        renderPowerMonitor();
      };
    } else if (manitaTab === 'records') {
      const week = Array.from({ length: 7 }, (_, i) => powerDateKey(new Date(now.getTime() - (6 - i) * 86400000)));
      const peak = Math.max(500, ...week.map(d => powerUsage.days[d] || 0));
      sub.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:0.82rem;">
          <span>Today: <strong>${(dailyWh/1000).toFixed(3)} kWh</strong> · Month: <strong>${(monthlyWh/1000).toFixed(3)} kWh</strong></span>
          <button type="button" class="sim-btn active" id="mLogBtn">+ Log 1 Hr (${deliveredW}W)</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:5px;font-size:0.78rem;font-family:monospace;">
          ${week.map(day => {
            const wh = powerUsage.days[day] || 0;
            const pct = Math.round((wh / peak) * 100);
            return `<div style="display:grid;grid-template-columns:56px 1fr 76px;align-items:center;gap:8px;">
              <span>${day.slice(5)}</span>
              <div style="height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden;"><div style="height:100%;width:${pct}%;background:#2563eb;"></div></div>
              <strong style="text-align:right;">${(wh/1000).toFixed(2)} kWh</strong>
            </div>`;
          }).join('')}
        </div>
      `;
      document.getElementById('mLogBtn').onclick = () => {
        if (deliveredW <= 0) return;
        powerUsage.days[today] = (powerUsage.days[today] || 0) + deliveredW;
        saveUsage();
        renderPowerMonitor();
      };
    }

    simControls.replaceChildren();
    simStatus.className = 'sim-status';
    if (tripped) {
      simStatus.classList.add('alert');
      simStatus.textContent = `OVERLOAD (${totalW}W > 1800W) · 1-CH Relay TRIPPED OPEN · Mobile Alert Sent!`;
    } else {
      simStatus.classList.add('ok');
      simStatus.textContent = `Tap Light/Fan/Heater on left · Live: ${deliveredW}W (${amps}A) · Est. NEA Bill: ${formatNPR(estBill)}/mo`;
    }
  }

  function renderSimulation() {
    const isAllBp = activeBlueprintId === 'all';
    const subKey = REAL_MODELS[activeBlueprintId] ? activeBlueprintId : 'john';
    const mode = isAllBp ? 'all' : (realModelMode === 'sub' ? subKey : 'all');

    btnModelSub.textContent = isAllBp ? 'All 5 Combined' : REAL_MODELS[subKey].label;
    btnModelFull.classList.toggle('active', mode === 'all');
    btnModelSub.classList.toggle('active', mode !== 'all');
    accSimSub.textContent = REAL_MODELS[mode].title;

    simStatus.className = 'sim-status';

    if (mode === 'john') {
      simState.motion = isPersonInsideRoom(simState.personX, simState.personY);
      const bulbOn = simState.fireActive ? true : (simState.bulbOverride !== null ? simState.bulbOverride : simState.motion);
      const fanOn = simState.fanOn;
      const px = simState.personX;
      const py = simState.personY;

      simStage.innerHTML = `
        <svg id="johnSimSvg" viewBox="0 0 680 320" xmlns="http://www.w3.org/2000/svg" style="touch-action:none;user-select:none;-webkit-user-select:none;">
          <rect width="680" height="320" fill="#f8fafc"/>
          <!-- Outside Hallway Pad (Left of Door) -->
          <polygon points="18,250 128,205 204,240 96,288" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.2"/>
          <text x="80" y="274" text-anchor="middle" fill="#64748b" font-size="9.5" font-weight="700" font-family="sans-serif">OUTSIDE</text>

          <!-- Room Floor & Walls -->
          <polygon points="142,235 314,158 486,235 314,305" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5"/>
          <polygon points="142,235 314,158 314,50 142,128" fill="#ffffff" stroke="#64748b" stroke-width="1.5"/>
          <polygon id="roomRightWall" points="314,158 486,235 486,128 314,50" fill="${bulbOn ? '#fefce8' : '#e2e8f0'}" stroke="#64748b" stroke-width="1.5"/>

          <!-- Doorway on Left Wall -->
          <polygon points="156,228 206,206 206,136 156,158" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
          <polygon points="206,206 230,224 230,154 206,136" fill="#bfdbfe" stroke="#2563eb" stroke-width="1.4" opacity="0.85"/>
          <text x="180" y="130" text-anchor="middle" fill="#1d4ed8" font-size="9.5" font-weight="800" font-family="sans-serif">DOOR</text>

          <!-- PIR Detection Zone Highlight -->
          <polygon id="pirZonePoly" points="208,216 314,168 456,232 314,292" fill="${simState.motion ? '#bbf7d0' : '#dcfce7'}" opacity="${simState.motion ? '0.35' : '0.18'}" stroke="#10b981" stroke-width="1.2" stroke-dasharray="5 4"/>

          <circle id="lampGlowCircle" cx="356" cy="158" r="95" fill="#fde047" opacity="${bulbOn ? '0.28' : '0'}"/>

          <!-- Ceiling LED Bulb (Automated by PIR + Manual App Control) -->
          <line x1="356" y1="80" x2="356" y2="118" stroke="#475569" stroke-width="2.5"/>
          <circle id="ledBulbCircle" cx="356" cy="134" r="18" fill="${bulbOn ? '#fef08a' : '#e2e8f0'}" stroke="${bulbOn ? '#ca8a04' : '#64748b'}" stroke-width="2"/>
          <text id="ledBulbText" x="356" y="138" text-anchor="middle" fill="${bulbOn ? '#854d0e' : '#64748b'}" font-size="9" font-weight="700" font-family="sans-serif">${bulbOn ? 'ON' : 'OFF'}</text>

          <!-- Mini 5V Fan (Mobile App Controlled ONLY) -->
          <rect x="412" y="160" width="46" height="46" rx="8" fill="#1e293b"/>
          <g id="fanBlades" class="${fanOn ? 'fan-spin' : ''}">
            <line x1="435" y1="170" x2="435" y2="196" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>
            <line x1="422" y1="183" x2="448" y2="183" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>
            <circle cx="435" cy="183" r="5" fill="#e0f2fe"/>
          </g>
          <text id="fanLabelText" x="435" y="220" text-anchor="middle" fill="#334155" font-size="9.5" font-weight="700" font-family="sans-serif">5V Fan ${fanOn ? '(ON)' : '(OFF)'}</text>

          <!-- HC-SR501 PIR Sensor -->
          <rect x="234" y="108" width="32" height="26" rx="4" fill="#15803d"/>
          <circle id="pirDome" cx="250" cy="121" r="8" fill="${simState.motion ? '#bbf7d0' : '#ffffff'}" stroke="#166534" stroke-width="1.5"/>
          <line id="pirBeamLine" x1="250" y1="129" x2="${px}" y2="${py - 12}" stroke="#16a34a" stroke-width="2.4" stroke-dasharray="5 3" opacity="${simState.motion ? '1' : '0'}"/>

          <!-- DRAGGABLE PERSON -->
          <g id="dragPerson" transform="translate(${px}, ${py})" style="cursor:grab;">
            <circle cx="0" cy="-14" r="34" fill="transparent"/>
            <ellipse cx="0" cy="14" rx="14" ry="6" fill="#0f172a" opacity="0.18"/>
            <circle cx="0" cy="-26" r="10" fill="#2563eb" stroke="#ffffff" stroke-width="2"/>
            <rect x="-10" y="-14" width="20" height="26" rx="8" fill="#1e293b" stroke="#ffffff" stroke-width="2"/>
            <rect x="-28" y="-54" width="56" height="17" rx="8.5" fill="#0f172a"/>
            <text x="0" y="-42" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="700" font-family="sans-serif">Drag me</text>
          </g>

          <!-- INTERACTIVE MOBILE APP SCREEN (Right Side) -->
          <g transform="translate(514, 34)">
            <rect x="0" y="0" width="148" height="252" rx="22" fill="#0f172a" stroke="#334155" stroke-width="2"/>
            <rect x="50" y="9" width="48" height="5" rx="2.5" fill="#334155"/>
            <rect x="8" y="22" width="132" height="218" rx="14" fill="#ffffff"/>
            <text x="74" y="42" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="800" font-family="sans-serif">Smart Home App</text>
            <text id="phonePirBadge" x="74" y="56" text-anchor="middle" fill="${simState.motion ? '#059669' : '#64748b'}" font-size="8.5" font-weight="700" font-family="monospace">PIR: ${simState.motion ? 'PERSON IN' : 'EMPTY'}</text>

            <!-- BULB CONTROL ON PHONE -->
            <rect x="16" y="68" width="116" height="72" rx="10" fill="#f8fafc" stroke="#e2e8f0"/>
            <text x="26" y="85" fill="#0f172a" font-size="9.5" font-weight="800" font-family="sans-serif">Bulb (Auto + App)</text>
            <text id="phoneBulbState" x="122" y="85" text-anchor="end" fill="${bulbOn ? '#ca8a04' : '#64748b'}" font-size="8.5" font-weight="800" font-family="monospace">${bulbOn ? 'ON' : 'OFF'}</text>
            <g id="phoneBulbOnBtn" style="cursor:pointer;">
              <rect x="24" y="96" width="46" height="32" rx="7" fill="${bulbOn ? '#eab308' : '#e2e8f0'}"/>
              <text x="47" y="116" text-anchor="middle" fill="${bulbOn ? '#ffffff' : '#334155'}" font-size="9.5" font-weight="800" font-family="sans-serif">ON</text>
            </g>
            <g id="phoneBulbOffBtn" style="cursor:pointer;">
              <rect x="78" y="96" width="46" height="32" rx="7" fill="${!bulbOn ? '#0f172a' : '#e2e8f0'}"/>
              <text x="101" y="116" text-anchor="middle" fill="${!bulbOn ? '#ffffff' : '#334155'}" font-size="9.5" font-weight="800" font-family="sans-serif">OFF</text>
            </g>

            <!-- FAN CONTROL ON PHONE (MANUAL ONLY) -->
            <rect x="16" y="150" width="116" height="76" rx="10" fill="#f8fafc" stroke="#e2e8f0"/>
            <text x="26" y="167" fill="#0f172a" font-size="9.5" font-weight="800" font-family="sans-serif">Fan (App Only)</text>
            <text id="phoneFanState" x="122" y="167" text-anchor="end" fill="${fanOn ? '#0284c7' : '#64748b'}" font-size="8.5" font-weight="800" font-family="monospace">${fanOn ? 'ON' : 'OFF'}</text>
            <g id="phoneFanOnBtn" style="cursor:pointer;">
              <rect x="24" y="178" width="46" height="32" rx="7" fill="${fanOn ? '#2563eb' : '#e2e8f0'}"/>
              <text x="47" y="198" text-anchor="middle" fill="${fanOn ? '#ffffff' : '#334155'}" font-size="9.5" font-weight="800" font-family="sans-serif">ON</text>
            </g>
            <g id="phoneFanOffBtn" style="cursor:pointer;">
              <rect x="78" y="178" width="46" height="32" rx="7" fill="${!fanOn ? '#0f172a' : '#e2e8f0'}"/>
              <text x="101" y="198" text-anchor="middle" fill="${!fanOn ? '#ffffff' : '#334155'}" font-size="9.5" font-weight="800" font-family="sans-serif">OFF</text>
            </g>
          </g>
        </svg>
      `;

      // Wire clickable buttons directly on the in-simulation Mobile Phone screen!
      document.getElementById('phoneBulbOnBtn').addEventListener('click', () => { simState.bulbOverride = true; renderSimulation(); });
      document.getElementById('phoneBulbOffBtn').addEventListener('click', () => { simState.bulbOverride = false; renderSimulation(); });
      document.getElementById('phoneFanOnBtn').addEventListener('click', () => { simState.fanOn = true; renderSimulation(); });
      document.getElementById('phoneFanOffBtn').addEventListener('click', () => { simState.fanOn = false; renderSimulation(); });

      // Smooth continuous Mouse + Touch Dragging (zero grip loss when crossing the door!)
      const svgEl = document.getElementById('johnSimSvg');
      const personEl = document.getElementById('dragPerson');
      const pirBeamLine = document.getElementById('pirBeamLine');
      const pirZonePoly = document.getElementById('pirZonePoly');
      const pirDome = document.getElementById('pirDome');
      const roomRightWall = document.getElementById('roomRightWall');
      const lampGlowCircle = document.getElementById('lampGlowCircle');
      const ledBulbCircle = document.getElementById('ledBulbCircle');
      const ledBulbText = document.getElementById('ledBulbText');
      const phonePirBadge = document.getElementById('phonePirBadge');
      const phoneBulbState = document.getElementById('phoneBulbState');
      let dragging = false;

      function updateJohnLiveVisuals(x, y) {
        const prevInside = simState.motion;
        const inside = isPersonInsideRoom(x, y);
        simState.motion = inside;
        // When person enters or leaves the room, reset manual bulb override so PIR auto-presence works naturally
        if (inside !== prevInside) {
          simState.bulbOverride = null;
        }
        const bOn = simState.fireActive ? true : (simState.bulbOverride !== null ? simState.bulbOverride : inside);
        personEl.setAttribute('transform', `translate(${x}, ${y})`);
        pirBeamLine.setAttribute('x2', x);
        pirBeamLine.setAttribute('y2', y - 12);
        pirBeamLine.setAttribute('opacity', inside ? '1' : '0');
        pirZonePoly.setAttribute('opacity', inside ? '0.35' : '0.18');
        pirDome.setAttribute('fill', inside ? '#bbf7d0' : '#ffffff');
        roomRightWall.setAttribute('fill', bOn ? '#fefce8' : '#e2e8f0');
        lampGlowCircle.setAttribute('opacity', bOn ? '0.28' : '0');
        ledBulbCircle.setAttribute('fill', bOn ? '#fef08a' : '#e2e8f0');
        ledBulbCircle.setAttribute('stroke', bOn ? '#ca8a04' : '#64748b');
        ledBulbText.textContent = bOn ? 'ON' : 'OFF';
        phonePirBadge.textContent = `PIR: ${inside ? 'PERSON IN' : 'EMPTY'}`;
        phonePirBadge.setAttribute('fill', inside ? '#059669' : '#64748b');
        phoneBulbState.textContent = bOn ? 'ON' : 'OFF';
        phoneBulbState.setAttribute('fill', bOn ? '#ca8a04' : '#64748b');
        simStatus.classList.toggle('ok', bOn || simState.fanOn);
        simStatus.textContent = `PIR: ${inside ? 'MOTION' : 'EMPTY'} · Bulb: ${bOn ? 'ON' : 'OFF'} (Auto + App) · Fan: ${simState.fanOn ? 'ON' : 'OFF'} (Mobile Only)`;
      }

      function clientToSvg(clientX, clientY) {
        const rect = svgEl.getBoundingClientRect();
        const x = ((clientX - rect.left) / rect.width) * 680;
        const y = ((clientY - rect.top) / rect.height) * 320;
        return {
          x: Math.max(44, Math.min(465, Math.round(x))),
          y: Math.max(135, Math.min(288, Math.round(y)))
        };
      }

      personEl.addEventListener('pointerdown', e => {
        dragging = true;
        personEl.style.cursor = 'grabbing';
        try { svgEl.setPointerCapture(e.pointerId); } catch {}
        e.preventDefault();
      });

      svgEl.addEventListener('pointermove', e => {
        if (!dragging) return;
        const pt = clientToSvg(e.clientX, e.clientY);
        simState.personX = pt.x;
        simState.personY = pt.y;
        updateJohnLiveVisuals(pt.x, pt.y);
      });

      const stopDrag = () => {
        if (!dragging) return;
        dragging = false;
        renderSimulation();
      };
      svgEl.addEventListener('pointerup', stopDrag);
      svgEl.addEventListener('pointercancel', stopDrag);

      simControls.innerHTML = `
        <button type="button" class="sim-btn ${bulbOn ? 'active' : ''}" id="simBulbToggleBtn">Bulb: ${bulbOn ? 'ON (Tap OFF)' : 'OFF (Tap ON)'}</button>
        <button type="button" class="sim-btn success ${fanOn ? 'active' : ''}" id="simFanToggleBtn">Fan (Mobile): ${fanOn ? 'ON' : 'OFF'}</button>
        <button type="button" class="sim-btn" id="simWalkToggleBtn">${simState.motion ? 'Move Outside Door' : 'Move Inside Room'}</button>
      `;
      document.getElementById('simBulbToggleBtn').onclick = () => { simState.bulbOverride = !bulbOn; renderSimulation(); };
      document.getElementById('simFanToggleBtn').onclick = () => { simState.fanOn = !simState.fanOn; renderSimulation(); };
      document.getElementById('simWalkToggleBtn').onclick = () => {
        simState.bulbOverride = null;
        if (simState.motion) { simState.personX = 88; simState.personY = 222; }
        else { simState.personX = 310; simState.personY = 232; }
        renderSimulation();
      };
      simStatus.classList.toggle('ok', bulbOn || fanOn);
      simStatus.textContent = `PIR: ${simState.motion ? 'MOTION' : 'EMPTY'} · Bulb: ${bulbOn ? 'ON' : 'OFF'} (Auto + App) · Fan: ${fanOn ? 'ON' : 'OFF'} (Mobile Only)`;
      return;
    }

    if (mode === 'kristina') {
      const lockedOut = simState.doorFails >= 3;
      const open = simState.doorUnlocked || simState.fireActive;
      const cx = simState.rfidCardX;
      const cy = simState.rfidCardY;
      const keypadKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
      const keypadSvg = keypadKeys.map((k, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const kx = 186 + col * 24;
        const ky = 148 + row * 22;
        const fill = k === '#' ? '#16a34a' : (k === '*' ? '#dc2626' : '#334155');
        return `
          <g class="kp-key" data-key="${k}" style="cursor:pointer;">
            <rect x="${kx}" y="${ky}" width="20" height="18" rx="3" fill="${fill}"/>
            <text x="${kx + 10}" y="${ky + 12.5}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800" font-family="monospace">${k}</text>
          </g>
        `;
      }).join('');

      simStage.innerHTML = `
        <svg id="kristinaSimSvg" viewBox="0 0 680 320" xmlns="http://www.w3.org/2000/svg" style="touch-action:none;user-select:none;-webkit-user-select:none;">
          <rect width="680" height="320" fill="#f8fafc"/>

          <!-- LEFT SIDE: Complete Door, LCD, Keypad & RFID Reader -->
          <rect x="24" y="34" width="356" height="252" rx="12" fill="#ffffff" stroke="#64748b" stroke-width="1.8"/>

          <!-- Door Frame & True 3D Swinging Door Leaf (No Camera) -->
          <g class="door-3d-frame">
            <!-- Warm Interior Room Visible When 3D Door Swings Open -->
            <rect x="46" y="66" width="114" height="220" rx="5" fill="#1e293b"/>
            <polygon points="46,286 160,286 144,252 62,252" fill="#fef3c7" opacity="${open ? '0.9' : '0.15'}" id="doorFloorLight"/>
            <rect x="62" y="82" width="82" height="170" fill="#fefce8" opacity="${open ? '0.88' : '0.1'}" id="doorRoomLight"/>
            <text id="doorStatusText" x="103" y="182" text-anchor="middle" fill="${open ? '#15803d' : '#94a3b8'}" font-size="11.5" font-weight="800" font-family="sans-serif">${open ? 'OPEN' : ''}</text>

            <!-- 3D Perspective Swinging Door Leaf -->
            <g id="door3dLeaf" class="door-3d-leaf ${open ? 'is-open' : ''}">
              <rect x="46" y="66" width="114" height="220" rx="5" fill="#4f46e5" stroke="#312e81" stroke-width="2.2"/>
              <!-- 3D Recessed Door Panels -->
              <rect x="58" y="82" width="90" height="78" rx="4" fill="#6366f1" stroke="#4338ca" stroke-width="1.5"/>
              <rect x="58" y="176" width="90" height="92" rx="4" fill="#6366f1" stroke="#4338ca" stroke-width="1.5"/>
              <!-- Brass Door Handle -->
              <rect x="136" y="166" width="16" height="6" rx="3" fill="#fbbf24" stroke="#b45309" stroke-width="1"/>
              <circle cx="148" cy="169" r="3.5" fill="#f59e0b"/>
            </g>
          </g>
          <text x="103" y="56" text-anchor="middle" fill="#475569" font-size="9.5" font-weight="800" font-family="sans-serif">SMART DOOR</text>

          <!-- 16x2 I2C LCD Display -->
          <rect x="180" y="62" width="182" height="48" rx="6" fill="#15803d"/>
          <rect id="lcdScreenRect" x="188" y="70" width="166" height="32" rx="3" fill="${lockedOut ? '#991b1b' : '#1d4ed8'}"/>
          <text id="lcdScreenText" x="271" y="90" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700" font-family="monospace">${escapeHtml(simState.doorMsg)}</text>

          <!-- Interactive 4x3 Clickable Keypad (PIN = 1234) -->
          <rect x="180" y="124" width="80" height="118" rx="7" fill="#0f172a"/>
          <text x="220" y="140" text-anchor="middle" fill="#94a3b8" font-size="8" font-weight="700" font-family="sans-serif">PIN (1234)</text>
          ${keypadSvg}

          <!-- RFID-RC522 Reader Zone (Drop RFID Card Here!) -->
          <g id="rfidZone">
            <rect id="rfidZoneRect" x="272" y="124" width="90" height="118" rx="8" fill="${open ? '#dcfce7' : '#eff6ff'}" stroke="${open ? '#16a34a' : '#2563eb'}" stroke-width="2" stroke-dasharray="4 3"/>
            <text x="317" y="156" text-anchor="middle" fill="#1e3a8a" font-size="10" font-weight="800" font-family="sans-serif">RFID-RC522</text>
            <circle cx="317" cy="186" r="16" fill="none" stroke="#3b82f6" stroke-width="2"/>
            <circle cx="317" cy="186" r="8" fill="#2563eb"/>
            <text x="317" y="222" text-anchor="middle" fill="#2563eb" font-size="8" font-weight="700" font-family="sans-serif">Drop Card Here</text>
          </g>

          <!-- RIGHT SIDE: MOBILE APP PHONE + DRAGGABLE RFID CARD -->
          <g transform="translate(508, 34)">
            <rect x="0" y="0" width="148" height="252" rx="22" fill="#0f172a" stroke="#334155" stroke-width="2"/>
            <rect x="50" y="9" width="48" height="5" rx="2.5" fill="#334155"/>
            <rect x="8" y="22" width="132" height="218" rx="14" fill="#ffffff"/>
            <text x="74" y="42" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="800" font-family="sans-serif">Door App</text>
            <rect id="phoneDoorBox" x="16" y="54" width="116" height="44" rx="9" fill="${open ? '#ecfdf5' : (lockedOut ? '#fef2f2' : '#f8fafc')}" stroke="${open ? '#10b981' : (lockedOut ? '#ef4444' : '#e2e8f0')}"/>
            <text id="phoneDoorTitle" x="74" y="73" text-anchor="middle" fill="${open ? '#065f46' : (lockedOut ? '#b91c1c' : '#0f172a')}" font-size="10.5" font-weight="800" font-family="sans-serif">${open ? 'UNLOCKED' : (lockedOut ? 'LOCKOUT!' : 'LOCKED')}</text>
            <text x="74" y="89" text-anchor="middle" fill="#64748b" font-size="8" font-family="monospace">Fails: ${simState.doorFails}/3</text>

            ${lockedOut ? `
              <rect x="16" y="106" width="116" height="48" rx="9" fill="#fef2f2" stroke="#fca5a5" class="alarm-pulse"/>
              <text x="74" y="126" text-anchor="middle" fill="#b91c1c" font-size="9" font-weight="800" font-family="sans-serif">INTRUDER ALERT!</text>
              <text x="74" y="142" text-anchor="middle" fill="#7f1d1d" font-size="8" font-family="sans-serif">3 wrong PINs</text>
            ` : `
              <rect x="16" y="106" width="116" height="48" rx="9" fill="#f8fafc" stroke="#e2e8f0"/>
              <text x="74" y="124" text-anchor="middle" fill="#475569" font-size="8.5" font-weight="700" font-family="sans-serif">Status:</text>
              <text id="phoneDoorMethodText" x="74" y="140" text-anchor="middle" fill="#0f172a" font-size="8.5" font-weight="700" font-family="monospace">${escapeHtml(simState.doorMethod.slice(0, 17))}</text>
            `}

            <!-- Unlock / Lock Buttons on Phone -->
            <g id="phoneDoorUnlockBtn" style="cursor:pointer;">
              <rect x="18" y="164" width="112" height="30" rx="8" fill="${open ? '#16a34a' : '#2563eb'}"/>
              <text x="74" y="183" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800" font-family="sans-serif">Unlock via App</text>
            </g>
            <g id="phoneDoorLockBtn" style="cursor:pointer;">
              <rect x="18" y="200" width="112" height="30" rx="8" fill="#0f172a"/>
              <text x="74" y="219" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800" font-family="sans-serif">Lock &amp; Reset</text>
            </g>
          </g>

          <!-- DRAGGABLE RFID CARD (Beside the Phone, Drag Left onto RFID-RC522!) -->
          <g id="dragRfidCard" transform="translate(${cx}, ${cy})" style="cursor:grab;">
            <rect x="-46" y="-28" width="92" height="56" rx="9" fill="#ffffff" stroke="#2563eb" stroke-width="2.2"/>
            <rect x="-36" y="-14" width="18" height="14" rx="2" fill="#f59e0b"/>
            <text x="10" y="-4" text-anchor="middle" fill="#1e3a8a" font-size="9.5" font-weight="800" font-family="sans-serif">RFID CARD</text>
            <text x="0" y="16" text-anchor="middle" fill="#2563eb" font-size="7.5" font-weight="700" font-family="sans-serif">← Drag to Reader</text>
          </g>
        </svg>
      `;

      // Interactive Keypad clicks (PIN = 1234)
      document.querySelectorAll('.kp-key').forEach(kEl => {
        kEl.addEventListener('click', () => {
          if (simState.doorFails >= 3) return;
          const key = kEl.dataset.key;
          if (key === '*') {
            simState.doorPinInput = '';
            simState.doorMsg = 'ENTER PIN: 1234';
            playTone(600, 50, 'sine', 0.06);
          } else if (key === '#') {
            if (simState.doorPinInput === '1234') {
              stopBuzzerAlarm();
              playTone(1200, 120, 'sine', 0.09);
              simState.doorFails = 0;
              simState.doorUnlocked = true;
              simState.doorMsg = 'PIN ACCEPTED!';
              simState.doorMethod = 'PIN 1234 Valid';
            } else {
              simState.doorUnlocked = false;
              simState.doorFails = Math.min(3, simState.doorFails + 1);
              simState.doorMsg = simState.doorFails >= 3 ? 'LOCKED! ALERT' : `WRONG (${simState.doorFails}/3)`;
              simState.doorMethod = `Wrong PIN #${simState.doorFails}`;
              if (simState.doorFails >= 3) startBuzzerAlarm();
              else playTone(420, 160, 'square', 0.1);
            }
            simState.doorPinInput = '';
          } else if (simState.doorPinInput.length < 4) {
            playTone(880, 45, 'sine', 0.05);
            simState.doorPinInput += key;
            simState.doorMsg = 'PIN: ' + '*'.repeat(simState.doorPinInput.length);
            if (simState.doorPinInput.length === 4) {
              if (simState.doorPinInput === '1234') {
                stopBuzzerAlarm();
                playTone(1200, 120, 'sine', 0.09);
                simState.doorFails = 0;
                simState.doorUnlocked = true;
                simState.doorMsg = 'ACCESS GRANTED';
                simState.doorMethod = 'PIN 1234 Valid';
              } else {
                simState.doorUnlocked = false;
                simState.doorFails = Math.min(3, simState.doorFails + 1);
                simState.doorMsg = simState.doorFails >= 3 ? 'LOCKED! ALERT' : `WRONG (${simState.doorFails}/3)`;
                simState.doorMethod = `Wrong PIN #${simState.doorFails}`;
                if (simState.doorFails >= 3) startBuzzerAlarm();
                else playTone(420, 160, 'square', 0.1);
              }
              simState.doorPinInput = '';
            }
          }
          renderSimulation();
        });
      });

      // Phone App Unlock & Lock Buttons
      document.getElementById('phoneDoorUnlockBtn').addEventListener('click', () => {
        stopBuzzerAlarm();
        playTone(1200, 120, 'sine', 0.09);
        simState.doorFails = 0;
        simState.doorUnlocked = true;
        simState.doorPinInput = '';
        simState.doorMsg = 'APP UNLOCKED!';
        simState.doorMethod = 'Mobile App Unlock';
        renderSimulation();
      });

      document.getElementById('phoneDoorLockBtn').addEventListener('click', () => {
        stopBuzzerAlarm();
        simState.doorFails = 0;
        simState.doorUnlocked = false;
        simState.doorPinInput = '';
        simState.doorMsg = 'ENTER PIN: 1234';
        simState.doorMethod = 'Locked by App';
        simState.rfidCardX = 446;
        simState.rfidCardY = 246;
        renderSimulation();
      });

      // Smooth 60fps Continuous RFID Card Dragging (Opens when on Reader, Auto-Closes the instant it leaves!)
      const kSvg = document.getElementById('kristinaSimSvg');
      const cardEl = document.getElementById('dragRfidCard');
      const door3dLeaf = document.getElementById('door3dLeaf');
      const doorFloorLight = document.getElementById('doorFloorLight');
      const doorRoomLight = document.getElementById('doorRoomLight');
      const doorStatusText = document.getElementById('doorStatusText');
      const lcdScreenText = document.getElementById('lcdScreenText');
      const rfidZoneRect = document.getElementById('rfidZoneRect');
      const phoneDoorBox = document.getElementById('phoneDoorBox');
      const phoneDoorTitle = document.getElementById('phoneDoorTitle');
      const phoneDoorMethodText = document.getElementById('phoneDoorMethodText');

      let draggingCard = false;
      let wasOnReader = (cx >= 260 && cx <= 376 && cy >= 112 && cy <= 250);

      function updateDoorLiveVisuals(isOpenNow, msg, method) {
        door3dLeaf.classList.toggle('is-open', isOpenNow);
        doorFloorLight.setAttribute('opacity', isOpenNow ? '0.9' : '0.15');
        doorRoomLight.setAttribute('opacity', isOpenNow ? '0.88' : '0.1');
        doorStatusText.textContent = isOpenNow ? 'OPEN' : '';
        lcdScreenText.textContent = msg;
        rfidZoneRect.setAttribute('fill', isOpenNow ? '#dcfce7' : '#eff6ff');
        rfidZoneRect.setAttribute('stroke', isOpenNow ? '#16a34a' : '#2563eb');
        phoneDoorBox.setAttribute('fill', isOpenNow ? '#ecfdf5' : '#f8fafc');
        phoneDoorBox.setAttribute('stroke', isOpenNow ? '#10b981' : '#e2e8f0');
        phoneDoorTitle.textContent = isOpenNow ? 'UNLOCKED' : 'LOCKED';
        phoneDoorTitle.setAttribute('fill', isOpenNow ? '#065f46' : '#0f172a');
        if (phoneDoorMethodText) phoneDoorMethodText.textContent = method;
        simStatus.classList.remove('alert');
        simStatus.classList.toggle('ok', isOpenNow);
        simStatus.textContent = isOpenNow
          ? `Unlocked (${method}) · 3D Door Open`
          : 'Card removed from reader → Door Auto-Locked!';
      }

      cardEl.addEventListener('pointerdown', e => {
        draggingCard = true;
        cardEl.style.cursor = 'grabbing';
        try { kSvg.setPointerCapture(e.pointerId); } catch {}
        e.preventDefault();
      });

      kSvg.addEventListener('pointermove', e => {
        if (!draggingCard) return;
        const rect = kSvg.getBoundingClientRect();
        const x = Math.max(52, Math.min(480, Math.round(((e.clientX - rect.left) / rect.width) * 680)));
        const y = Math.max(46, Math.min(285, Math.round(((e.clientY - rect.top) / rect.height) * 320)));
        simState.rfidCardX = x;
        simState.rfidCardY = y;
        cardEl.setAttribute('transform', `translate(${x}, ${y})`);

        const onReader = (x >= 260 && x <= 376 && y >= 112 && y <= 250);
        if (onReader && !wasOnReader) {
          wasOnReader = true;
          stopBuzzerAlarm();
          playTone(1350, 100, 'sine', 0.09);
          simState.doorFails = 0;
          simState.doorUnlocked = true;
          simState.doorPinInput = '';
          simState.doorMsg = 'RFID ACCEPTED!';
          simState.doorMethod = 'RFID Card Active';
          updateDoorLiveVisuals(true, simState.doorMsg, simState.doorMethod);
        } else if (!onReader && wasOnReader) {
          wasOnReader = false;
          simState.doorUnlocked = false;
          simState.doorMsg = 'DOOR LOCKED';
          simState.doorMethod = 'Card Removed';
          updateDoorLiveVisuals(false, simState.doorMsg, simState.doorMethod);
        }
      });

      const stopCardDrag = () => {
        if (!draggingCard) return;
        draggingCard = false;
        cardEl.style.cursor = 'grab';
      };
      kSvg.addEventListener('pointerup', stopCardDrag);
      kSvg.addEventListener('pointercancel', stopCardDrag);

      simControls.innerHTML = `
        <button type="button" class="sim-btn success ${open ? 'active' : ''}" id="simDoorAppBtn">Unlock via App</button>
        <button type="button" class="sim-btn danger ${lockedOut ? 'active' : ''}" id="simDoorFailBtn">Test Wrong PIN (${simState.doorFails}/3)</button>
        <button type="button" class="sim-btn" id="simDoorResetBtn">Lock &amp; Reset</button>
      `;
      document.getElementById('simDoorAppBtn').onclick = () => {
        stopBuzzerAlarm();
        playTone(1200, 120, 'sine', 0.09);
        simState.doorFails = 0; simState.doorUnlocked = true; simState.doorMsg = 'APP UNLOCKED!'; simState.doorMethod = 'Mobile App Unlock'; renderSimulation();
      };
      document.getElementById('simDoorFailBtn').onclick = () => {
        simState.doorUnlocked = false;
        simState.doorFails = Math.min(3, simState.doorFails + 1);
        simState.doorMsg = simState.doorFails >= 3 ? 'LOCKED! ALERT' : `WRONG (${simState.doorFails}/3)`;
        simState.doorMethod = `Wrong PIN #${simState.doorFails}`;
        if (simState.doorFails >= 3) startBuzzerAlarm();
        else playTone(420, 160, 'square', 0.1);
        renderSimulation();
      };
      document.getElementById('simDoorResetBtn').onclick = () => {
        stopBuzzerAlarm();
        simState.doorFails = 0; simState.doorUnlocked = false; simState.doorPinInput = ''; simState.doorMsg = 'ENTER PIN: 1234'; simState.doorMethod = 'Locked & Reset'; simState.rfidCardX = 446; simState.rfidCardY = 246; renderSimulation();
      };
      if (lockedOut) {
        simStatus.classList.add('alert');
        simStatus.textContent = '3 FAILED ATTEMPTS · Buzzer ON · Intruder Alert Sent to Phone!';
      } else if (open) {
        simStatus.classList.add('ok');
        simStatus.textContent = `Unlocked (${simState.doorMethod}) · SG90 Servo 90° · Green LED ON`;
      } else {
        simStatus.textContent = 'Drag RFID Card to Reader, Tap Unlock on Phone App, or Type PIN 1234!';
      }
      return;
    }

    if (mode === 'babin') {
      // Map carProgress (0..1) along the 3D angled driveway from (94, 242) to (548, 200)
      function carCoords(t) {
        const clamped = Math.max(0, Math.min(1, t));
        return {
          x: Math.round(94 + clamped * 454),
          y: Math.round(242 - clamped * 42)
        };
      }

      function computeGateTelemetry(t) {
        let distCm;
        if (t < 0.48) distCm = Math.max(5, Math.round((0.48 - t) * 210));
        else distCm = Math.max(5, Math.round((t - 0.48) * 210));
        const ultrasonicHit = t >= 0.30 && t <= 0.54;
        const irHit = t >= 0.46 && t <= 0.68;
        const isOpen = ultrasonicHit || irHit;
        return { distCm, ultrasonicHit, irHit, isOpen };
      }

      const pos = carCoords(simState.carProgress);
      const tel = computeGateTelemetry(simState.carProgress);
      simState.gateCarIn = tel.isOpen;

      simStage.innerHTML = `
        <svg id="babinSimSvg" viewBox="0 0 680 330" xmlns="http://www.w3.org/2000/svg" style="touch-action:none;user-select:none;-webkit-user-select:none;">
          <defs>
            <linearGradient id="skyBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#eff6ff"/>
              <stop offset="100%" stop-color="#f8fafc"/>
            </linearGradient>
            <linearGradient id="lawnGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#bbf7d0"/>
              <stop offset="100%" stop-color="#86efac"/>
            </linearGradient>
            <linearGradient id="asphaltGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#1e293b"/>
              <stop offset="50%" stop-color="#334155"/>
              <stop offset="100%" stop-color="#1e293b"/>
            </linearGradient>
            <linearGradient id="carMetal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#60a5fa"/>
              <stop offset="45%" stop-color="#2563eb"/>
              <stop offset="100%" stop-color="#1d4ed8"/>
            </linearGradient>
            <linearGradient id="carGlass" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#e0f2fe"/>
              <stop offset="100%" stop-color="#38bdf8"/>
            </linearGradient>
            <linearGradient id="headlightBeam" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#fef08a" stop-opacity="0.65"/>
              <stop offset="100%" stop-color="#fef08a" stop-opacity="0"/>
            </linearGradient>
            <linearGradient id="pillarFront" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#334155"/>
              <stop offset="100%" stop-color="#0f172a"/>
            </linearGradient>
            <filter id="dioramaShadow" x="-10%" y="-10%" width="120%" height="130%">
              <feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="#0f172a" flood-opacity="0.14"/>
            </filter>
          </defs>

          <rect width="680" height="330" fill="url(#skyBg)"/>

          <!-- 3D Diorama Base Slab with Drop Shadow -->
          <g filter="url(#dioramaShadow)">
            <polygon points="30,248 340,144 650,234 340,312" fill="url(#lawnGrad)" stroke="#4ade80" stroke-width="1.2"/>
            <polygon points="30,248 340,312 340,324 30,260" fill="#64748b"/>
            <polygon points="340,312 650,234 650,246 340,324" fill="#475569"/>
          </g>

          <!-- 3D Residential Compound Wall (Left of Gate) -->
          <g>
            <polygon points="196,192 316,154 316,112 196,150" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.2"/>
            <polygon points="196,150 316,112 328,118 208,156" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/>
          </g>

          <!-- 3D Modern Smart Home & Garage Inside Compound (Right Side) -->
          <g>
            <!-- House Main Front Wall -->
            <polygon points="444,178 584,132 584,64 444,110" fill="#ffffff" stroke="#94a3b8" stroke-width="1.4"/>
            <!-- House Side Wall -->
            <polygon points="584,132 642,158 642,90 584,64" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.4"/>
            <!-- Pitched Modern Roof -->
            <polygon points="434,112 586,60 652,90 500,142" fill="#334155" stroke="#1e293b" stroke-width="1.5"/>
            <polygon points="434,112 500,142 500,148 434,118" fill="#1e293b"/>
            <!-- Warm Lit House Windows -->
            <polygon points="458,128 490,117 490,94 458,105" fill="#fef08a" stroke="#ca8a04" stroke-width="1.3"/>
            <polygon points="502,113 534,102 534,79 502,90" fill="#fef08a" stroke="#ca8a04" stroke-width="1.3"/>
            <!-- Garage Door Opening -->
            <polygon points="536,148 576,134 576,98 536,112" fill="#cbd5e1" stroke="#64748b" stroke-width="1.3"/>
            <line x1="536" y1="122" x2="576" y2="108" stroke="#94a3b8" stroke-width="1"/>
            <line x1="536" y1="134" x2="576" y2="120" stroke="#94a3b8" stroke-width="1"/>
            <text x="514" y="164" fill="#475569" font-size="8.5" font-weight="800" font-family="sans-serif">SMART HOME</text>
          </g>

          <!-- Decorative 3D Garden Bushes -->
          <g>
            <ellipse cx="164" cy="196" rx="22" ry="12" fill="#15803d" opacity="0.22"/>
            <circle cx="156" cy="182" r="14" fill="#16a34a"/><circle cx="170" cy="186" r="12" fill="#22c55e"/><circle cx="162" cy="174" r="11" fill="#4ade80"/>
            <ellipse cx="424" cy="164" rx="18" ry="10" fill="#15803d" opacity="0.2"/>
            <circle cx="418" cy="154" r="11" fill="#16a34a"/><circle cx="430" cy="156" r="10" fill="#22c55e"/>
          </g>

          <!-- Clean Paved Home Driveway (No Highway Road Lines) -->
          <polygon points="44,244 592,192 636,228 112,286" fill="#cbd5e1" stroke="#94a3b8" stroke-width="1.5"/>
          <polygon points="56,245 586,196 624,226 116,280" fill="#e2e8f0"/>
          <!-- Subtle Paving Stone Lines -->
          <line x1="168" y1="234" x2="212" y2="270" stroke="#cbd5e1" stroke-width="1.2"/>
          <line x1="258" y1="226" x2="302" y2="262" stroke="#cbd5e1" stroke-width="1.2"/>
          <line x1="438" y1="210" x2="482" y2="244" stroke="#cbd5e1" stroke-width="1.2"/>
          <line x1="518" y1="202" x2="562" y2="235" stroke="#cbd5e1" stroke-width="1.2"/>
          <text x="108" y="299" fill="#334155" font-size="9.5" font-weight="800" font-family="sans-serif">OUTSIDE GATE</text>
          <text x="524" y="274" fill="#14532d" font-size="9.5" font-weight="800" font-family="sans-serif">HOME GARAGE</text>

          <!-- Far Gate Post (3D) -->
          <g>
            <polygon points="326,184 352,178 352,114 326,120" fill="#e2e8f0" stroke="#64748b" stroke-width="1.2"/>
            <polygon points="352,178 368,184 368,120 352,114" fill="#94a3b8" stroke="#64748b" stroke-width="1.2"/>
            <polygon points="326,120 352,114 368,120 342,126" fill="#ffffff" stroke="#64748b" stroke-width="1.2"/>
          </g>

          <!-- Ultrasonic Radar Waves -->
          <g id="gateSonicWaves" opacity="${tel.ultrasonicHit ? '1' : '0.25'}">
            <path d="M294,198 Q280,188 294,178 M280,206 Q260,190 280,172 M266,214 Q242,192 266,166" fill="none" stroke="${tel.ultrasonicHit ? '#10b981' : '#3b82f6'}" stroke-width="2.4" stroke-linecap="round"/>
          </g>

          <!-- IR Exit Safety Laser Beam -->
          <line id="gateIrBeam" x1="400" y1="194" x2="428" y2="244" stroke="${tel.irHit ? '#ef4444' : '#22c55e'}" stroke-width="2.2" stroke-dasharray="5 3" opacity="0.85"/>

          <!-- 3D MG995 Automated Barrier Housing -->
          <g>
            <!-- Ground shadow -->
            <polygon points="318,232 372,226 392,238 338,244" fill="#0f172a" opacity="0.25"/>
            <!-- Front metallic face -->
            <polygon points="316,230 348,224 348,130 316,136" fill="url(#pillarFront)" stroke="#0f172a" stroke-width="1.5"/>
            <!-- Shaded side face -->
            <polygon points="348,224 368,230 368,136 348,130" fill="#020617"/>
            <!-- Top beveled cap -->
            <polygon points="316,136 348,130 368,136 336,142" fill="#475569"/>
            <!-- LED Status Strip -->
            <rect id="gateLedStrip" x="324" y="148" width="16" height="4" rx="2" fill="${tel.isOpen ? '#22c55e' : '#ef4444'}"/>
            <!-- Glowing Top Beacon -->
            <circle id="gateBeaconGlow" cx="342" cy="124" r="15" fill="${tel.isOpen ? '#22c55e' : '#ef4444'}" opacity="0.24"/>
            <circle id="gateBeacon" cx="342" cy="124" r="7.5" fill="${tel.isOpen ? '#22c55e' : '#ef4444'}" stroke="#ffffff" stroke-width="2"/>
            <!-- HC-SR04 Sensor Pod -->
            <rect x="302" y="176" width="24" height="15" rx="3.5" fill="#2563eb" stroke="#1e40af" stroke-width="1.2"/>
            <circle cx="309" cy="183.5" r="3.2" fill="#f8fafc"/><circle cx="319" cy="183.5" r="3.2" fill="#f8fafc"/>
          </g>

          <!-- 3D Swinging Boom Barrier Arm -->
          <g id="gateBoomArm" class="gate-arm" style="transform-origin:342px 158px;transform:rotate(${tel.isOpen ? '-76deg' : '0deg'});">
            <line x1="330" y1="158" x2="482" y2="158" stroke="#0f172a" stroke-width="12" stroke-linecap="round" opacity="0.18" transform="translate(0,4)"/>
            <line x1="330" y1="158" x2="482" y2="158" stroke="#dc2626" stroke-width="10" stroke-linecap="round"/>
            <line x1="330" y1="158" x2="482" y2="158" stroke="#ffffff" stroke-width="10" stroke-dasharray="14 14" stroke-linecap="round"/>
          </g>
          <circle cx="342" cy="158" r="9" fill="#f59e0b" stroke="#0f172a" stroke-width="2"/>
          <circle cx="342" cy="158" r="3.5" fill="#fef3c7"/>

          <!-- 3D METALLIC DRAGGABLE VEHICLE -->
          <g id="dragCar" transform="translate(${pos.x}, ${pos.y})" style="cursor:grab;will-change:transform;">
            <rect x="-72" y="-48" width="144" height="82" fill="transparent"/>
            <!-- Headlight Beam on Road -->
            <polygon points="48,2 108,-14 114,12 48,14" fill="url(#headlightBeam)"/>
            <!-- Soft Ground Shadow -->
            <ellipse cx="2" cy="20" rx="54" ry="13" fill="#0f172a" opacity="0.38"/>
            <!-- Lower 3D Chassis -->
            <polygon points="-50,10 48,-1 56,11 -42,22" fill="#1e3a8a" stroke="#0f172a" stroke-width="1.2"/>
            <!-- Upper 3D Metallic Body -->
            <polygon points="-50,10 -34,-8 36,-15 48,-1" fill="url(#carMetal)" stroke="#1e40af" stroke-width="1.3"/>
            <!-- 3D Glass Cabin & Roof -->
            <polygon points="-28,-7 -14,-26 22,-29 34,-13" fill="url(#carGlass)" stroke="#1e40af" stroke-width="1.3"/>
            <polygon points="-14,-26 18,-29 22,-24 -10,-21" fill="#ffffff" opacity="0.7"/>
            <!-- Door Seam & Handle -->
            <line x1="2" y1="-11" x2="4" y2="11" stroke="#1e3a8a" stroke-width="1" opacity="0.6"/>
            <!-- Bright Headlight & Taillight -->
            <ellipse cx="50" cy="4" rx="4.5" ry="3.5" fill="#fef08a" stroke="#ca8a04" stroke-width="1"/>
            <ellipse cx="-46" cy="13" rx="3.5" ry="3" fill="#ef4444"/>
            <!-- 3D Alloy Wheels -->
            <ellipse cx="-26" cy="20" rx="11" ry="10" fill="#0f172a" stroke="#334155" stroke-width="2"/>
            <circle cx="-26" cy="20" r="4.5" fill="#e2e8f0"/><circle cx="-26" cy="20" r="2" fill="#475569"/>
            <ellipse cx="28" cy="14" rx="11" ry="10" fill="#0f172a" stroke="#334155" stroke-width="2"/>
            <circle cx="28" cy="14" r="4.5" fill="#e2e8f0"/><circle cx="28" cy="14" r="2" fill="#475569"/>
            <!-- Drag Pill -->
            <rect x="-35" y="-54" width="70" height="18" rx="9" fill="#0f172a"/>
            <text x="0" y="-42" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="700" font-family="sans-serif">Drag Car →</text>
          </g>

          <!-- Clean Floating Telemetry Pill (Top Left, Clear of House) -->
          <rect x="20" y="18" width="166" height="80" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.4"/>
          <text x="103" y="38" text-anchor="middle" fill="#64748b" font-size="8.5" font-weight="800" font-family="sans-serif">HC-SR04 ULTRASONIC</text>
          <text id="gateDistText" x="103" y="64" text-anchor="middle" fill="${tel.isOpen ? '#059669' : '#0f172a'}" font-size="19" font-weight="800" font-family="monospace">${tel.distCm} cm</text>
          <text id="gateStateSub" x="103" y="84" text-anchor="middle" fill="${tel.isOpen ? '#059669' : '#64748b'}" font-size="9" font-weight="700" font-family="monospace">MG995: ${tel.isOpen ? '90° OPEN' : '0° CLOSED'}</text>
        </svg>
      `;

      // Zero-lag 60fps requestAnimationFrame Car Dragging!
      const bSvg = document.getElementById('babinSimSvg');
      const carEl = document.getElementById('dragCar');
      const boomEl = document.getElementById('gateBoomArm');
      const beaconEl = document.getElementById('gateBeacon');
      const beaconGlow = document.getElementById('gateBeaconGlow');
      const ledStrip = document.getElementById('gateLedStrip');
      const wavesEl = document.getElementById('gateSonicWaves');
      const irEl = document.getElementById('gateIrBeam');
      const distText = document.getElementById('gateDistText');
      const stateSub = document.getElementById('gateStateSub');
      let draggingCar = false;
      let prevOpen = tel.isOpen;
      let pendingT = null;
      let rafId = null;

      function updateCarLive(t) {
        simState.carProgress = Math.max(0, Math.min(1, t));
        const p = carCoords(simState.carProgress);
        const info = computeGateTelemetry(simState.carProgress);
        simState.gateCarIn = info.isOpen;

        carEl.setAttribute('transform', `translate(${p.x}, ${p.y})`);
        distText.textContent = `${info.distCm} cm`;

        if (info.isOpen !== prevOpen) {
          boomEl.style.transform = `rotate(${info.isOpen ? '-76deg' : '0deg'})`;
          const col = info.isOpen ? '#22c55e' : '#ef4444';
          beaconEl.setAttribute('fill', col);
          beaconGlow.setAttribute('fill', col);
          ledStrip.setAttribute('fill', col);
          distText.setAttribute('fill', info.isOpen ? '#059669' : '#0f172a');
          stateSub.textContent = `MG995: ${info.isOpen ? '90° OPEN' : '0° CLOSED'}`;
          stateSub.setAttribute('fill', info.isOpen ? '#059669' : '#64748b');
          if (info.isOpen) playTone(980, 90, 'sine', 0.08);
          prevOpen = info.isOpen;
        }
        wavesEl.setAttribute('opacity', info.ultrasonicHit ? '1' : '0.25');
        irEl.setAttribute('stroke', info.irHit ? '#ef4444' : '#22c55e');

        simStatus.classList.toggle('ok', info.isOpen);
        simStatus.textContent = info.isOpen
          ? `Vehicle Detected (${info.distCm} cm) · MG995 Gate: 90° OPEN · IR Safety: ${info.irHit ? 'CAR PASSING' : 'CLEAR'}`
          : (simState.carProgress > 0.68 ? 'Vehicle Parked Inside · Gate Auto-Closed (0°)!' : `Driveway Clear (${info.distCm} cm) · Drag the 3D car toward the gate!`);
      }

      carEl.addEventListener('pointerdown', e => {
        draggingCar = true;
        isUserDraggingSim = true;
        carEl.style.cursor = 'grabbing';
        try { bSvg.setPointerCapture(e.pointerId); } catch {}
        e.preventDefault();
      });

      bSvg.addEventListener('pointermove', e => {
        if (!draggingCar) return;
        const rect = bSvg.getBoundingClientRect();
        const svgX = ((e.clientX - rect.left) / rect.width) * 680;
        pendingT = (svgX - 94) / 454;
        if (!rafId) {
          rafId = requestAnimationFrame(() => {
            rafId = null;
            if (pendingT !== null) updateCarLive(pendingT);
          });
        }
      });

      const stopCarDrag = () => {
        if (!draggingCar) return;
        draggingCar = false;
        isUserDraggingSim = false;
        carEl.style.cursor = 'grab';
      };
      bSvg.addEventListener('pointerup', stopCarDrag);
      bSvg.addEventListener('pointercancel', stopCarDrag);

      simControls.innerHTML = `
        <button type="button" class="sim-btn success" id="simGateDriveBtn">Auto-Drive Through Gate</button>
        <button type="button" class="sim-btn" id="simGateResetBtn">Reset Car Outside</button>
      `;
      document.getElementById('simGateDriveBtn').onclick = () => {
        let step = 0;
        const startT = simState.carProgress > 0.7 ? 0.08 : simState.carProgress;
        const anim = setInterval(() => {
          step++;
          updateCarLive(startT + (0.88 - startT) * (step / 28));
          if (step >= 28) clearInterval(anim);
        }, 30);
      };
      document.getElementById('simGateResetBtn').onclick = () => updateCarLive(0.08);
      simStatus.classList.toggle('ok', tel.isOpen);
      simStatus.textContent = tel.isOpen
        ? `Vehicle Detected (${tel.distCm} cm) · MG995 Gate: 90° OPEN`
        : 'Drag the 3D car along the driveway toward the gate to test HC-SR04 & MG995!';
      return;
    }

    if (mode === 'manita') {
      renderPowerMonitor();
      return;
    }

    if (mode === 'yujal') {
      const fType = simState.fireType;
      const isSmoke = fType === 'smoke';
      const isGas = fType === 'gas';
      const alarm = simState.fireDetected;
      const ppm = alarm ? (isGas ? 860 : 720) : 110;
      const alertTitle = alarm ? (isGas ? 'LPG GAS LEAK!' : 'SMOKE / FIRE!') : (simState.fireRising ? 'RISING...' : 'AIR SAFE');

      simStage.innerHTML = `
        <svg viewBox="0 0 680 330" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="bigAlarmGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#ef4444" stop-opacity="0.55"/>
              <stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <rect width="680" height="330" fill="#f8fafc"/>

          <!-- 3D Kitchen Room Cutaway -->
          <polygon points="36,262 240,180 470,262 266,318" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5"/>
          <polygon points="36,262 240,180 240,46 36,128" fill="#ffffff" stroke="#64748b" stroke-width="1.5"/>
          <polygon id="kitchenRightWall" points="240,180 470,262 470,128 240,46" fill="${alarm ? '#fef2f2' : '#f1f5f9'}" stroke="#64748b" stroke-width="1.5"/>

          <!-- Kitchen Counter + Stove + LPG Gas Cylinder -->
          <polygon points="88,248 214,198 276,222 150,272" fill="#e2e8f0" stroke="#64748b" stroke-width="1.4"/>
          <ellipse cx="164" cy="236" rx="22" ry="10" fill="#334155"/>
          <ellipse cx="212" cy="218" rx="18" ry="8" fill="#334155"/>
          <!-- Red LPG Gas Cylinder beside counter -->
          <rect x="64" y="218" width="26" height="44" rx="8" fill="#dc2626" stroke="#991b1b" stroke-width="1.4"/>
          <rect x="71" y="210" width="12" height="9" rx="2" fill="#991b1b"/>
          <text x="77" y="244" text-anchor="middle" fill="#ffffff" font-size="7.5" font-weight="800" font-family="sans-serif">LPG</text>

          <!-- SLOWLY RISING SMOKE OR LPG GAS PLUME (Animated via JS to reach MQ-2 sensor!) -->
          <g id="risingPlume" opacity="${(isSmoke || isGas) ? '1' : '0'}">
            ${isSmoke ? `
              <circle id="puff1" cx="176" cy="224" r="14" fill="#64748b" opacity="0.6"/>
              <circle id="puff2" cx="186" cy="218" r="18" fill="#475569" opacity="0.52"/>
              <circle id="puff3" cx="194" cy="212" r="21" fill="#64748b" opacity="0.46"/>
              <circle id="puff4" cx="198" cy="206" r="17" fill="#334155" opacity="0.42"/>
            ` : (isGas ? `
              <circle id="puff1" cx="84" cy="212" r="14" fill="#facc15" opacity="0.58"/>
              <circle id="puff2" cx="102" cy="206" r="18" fill="#a3e635" opacity="0.52"/>
              <circle id="puff3" cx="118" cy="200" r="20" fill="#eab308" opacity="0.46"/>
              <circle id="puff4" cx="132" cy="194" r="17" fill="#84cc16" opacity="0.44"/>
            ` : '')}
          </g>

          <!-- SINGLE CEILING MQ-2 SENSOR (Senses Both Smoke & Gas!) -->
          <g>
            <rect x="174" y="70" width="54" height="44" rx="8" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="2"/>
            <circle id="mq2Core" cx="201" cy="92" r="14" fill="${alarm ? '#fca5a5' : '#cbd5e1'}" stroke="#0f172a" stroke-width="2"/>
            <text id="mq2Label" x="201" y="61" text-anchor="middle" fill="#1e3a8a" font-size="10" font-weight="800" font-family="sans-serif">MQ-2 SENSOR (${ppm} PPM)</text>
          </g>

          <!-- VERY BIG ALARM SIREN ON RIGHT WALL -->
          <g>
            <g id="bigAlarmWaves" opacity="${alarm ? '1' : '0'}">
              <circle cx="370" cy="158" r="88" fill="url(#bigAlarmGlow)" class="alarm-pulse"/>
              <circle cx="370" cy="158" r="56" fill="none" stroke="#ef4444" stroke-width="3" stroke-dasharray="10 6" class="alarm-pulse"/>
              <circle cx="370" cy="158" r="72" fill="none" stroke="#f87171" stroke-width="2" stroke-dasharray="8 8" class="alarm-pulse"/>
            </g>
            <circle id="bigAlarmBody" cx="370" cy="158" r="42" fill="${alarm ? '#dc2626' : '#1e293b'}" stroke="${alarm ? '#fecaca' : '#475569'}" stroke-width="4" class="${alarm ? 'alarm-pulse' : ''}"/>
            <circle id="bigAlarmInner" cx="370" cy="158" r="24" fill="${alarm ? '#ef4444' : '#334155'}" stroke="#ffffff" stroke-width="2"/>
            <text id="bigAlarmTitle" x="370" y="155" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="900" font-family="sans-serif">${alarm ? 'ALARM!' : 'SIREN'}</text>
            <text id="bigAlarmSub" x="370" y="169" text-anchor="middle" fill="${alarm ? '#fef08a' : '#94a3b8'}" font-size="8.5" font-weight="800" font-family="monospace">${alarm ? 'LOUD BEEP' : 'STANDBY'}</text>
            <circle id="fireRedLed" cx="352" cy="214" r="8" fill="${alarm ? '#ef4444' : '#fecaca'}" class="${alarm ? 'alarm-pulse' : ''}"/>
            <circle id="fireGreenLed" cx="388" cy="214" r="8" fill="${alarm ? '#dcfce7' : '#22c55e'}"/>
          </g>

          <!-- MOBILE ALERT SCREEN (Right Side) -->
          <g transform="translate(508, 34)">
            <rect x="0" y="0" width="148" height="260" rx="22" fill="#0f172a" stroke="#334155" stroke-width="2"/>
            <rect x="50" y="9" width="48" height="5" rx="2.5" fill="#334155"/>
            <rect x="8" y="22" width="132" height="226" rx="14" fill="#ffffff"/>
            <text x="74" y="42" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="800" font-family="sans-serif">Safety Alert App</text>

            <rect id="phoneFireBox" x="16" y="54" width="116" height="58" rx="10" fill="${alarm ? '#fef2f2' : '#ecfdf5'}" stroke="${alarm ? '#ef4444' : '#10b981'}" stroke-width="1.8" class="${alarm ? 'alarm-pulse' : ''}"/>
            <text id="phoneFireTitle" x="74" y="76" text-anchor="middle" fill="${alarm ? '#b91c1c' : '#065f46'}" font-size="10.5" font-weight="900" font-family="sans-serif">${alertTitle}</text>
            <text id="phoneFirePpm" x="74" y="95" text-anchor="middle" fill="${alarm ? '#dc2626' : '#047857'}" font-size="9" font-weight="700" font-family="monospace">MQ-2: ${ppm} PPM</text>

            <rect x="16" y="122" width="116" height="68" rx="9" fill="#f8fafc" stroke="#e2e8f0"/>
            <text id="phoneFireL1" x="24" y="140" fill="#334155" font-size="8.5" font-weight="700" font-family="sans-serif">${alarm ? '• Big Alarm: ACTIVE' : '• Sensor: Monitoring'}</text>
            <text id="phoneFireL2" x="24" y="156" fill="#334155" font-size="8.5" font-weight="700" font-family="sans-serif">${alarm ? '• Door: AUTO-OPEN' : '• Buzzer: Standby'}</text>
            <text id="phoneFireL3" x="24" y="172" fill="#334155" font-size="8.5" font-weight="700" font-family="sans-serif">${alarm ? '• Push Alert: SENT!' : '• 9V Backup: Ready'}</text>

            <g id="phoneFireResetBtn" style="cursor:pointer;">
              <rect id="phoneFireBtnRect" x="18" y="200" width="112" height="34" rx="9" fill="${alarm ? '#dc2626' : '#0f172a'}"/>
              <text id="phoneFireBtnText" x="74" y="221" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800" font-family="sans-serif">${alarm ? 'Silence &amp; Clear' : 'System Safe'}</text>
            </g>
          </g>
        </svg>
      `;

      function clearFireSim() {
        if (fireAnimRaf) { cancelAnimationFrame(fireAnimRaf); fireAnimRaf = null; }
        stopBuzzerAlarm();
        simState.fireActive = false;
        simState.fireType = 'none';
        simState.fireRising = false;
        simState.fireDetected = false;
        renderSimulation();
      }

      function launchSlowPlume(type) {
        if (fireAnimRaf) { cancelAnimationFrame(fireAnimRaf); fireAnimRaf = null; }
        stopBuzzerAlarm();
        simState.fireType = type;
        simState.fireRising = true;
        simState.fireDetected = false;
        simState.fireActive = false;
        renderSimulation();

        const startTime = performance.now();
        const durationMs = 2600; // Smooth 2.6-second rise until plume reaches ceiling MQ-2 sensor!
        const targetPpm = type === 'gas' ? 860 : 720;

        // Start & target coordinates for the 4 rising puffs
        const startPts = type === 'gas'
          ? [[84, 212], [92, 216], [100, 220], [88, 224]]
          : [[172, 228], [182, 232], [192, 228], [178, 236]];
        const endPts = [[201, 106], [192, 134], [206, 158], [196, 182]];

        function step(now) {
          const p = Math.min(1, (now - startTime) / durationMs);
          // Ease out gently
          const e = 1 - Math.pow(1 - p, 2);

          for (let i = 0; i < 4; i++) {
            const el = document.getElementById(`puff${i + 1}`);
            if (!el) return;
            const localP = Math.max(0, Math.min(1, (e - i * 0.08) / (1 - i * 0.08)));
            const cx = startPts[i][0] + (endPts[i][0] - startPts[i][0]) * localP;
            const cy = startPts[i][1] + (endPts[i][1] - startPts[i][1]) * localP;
            el.setAttribute('cx', cx.toFixed(1));
            el.setAttribute('cy', cy.toFixed(1));
            el.setAttribute('r', (10 + localP * 14).toFixed(1));
          }

          // PPM stays low until plume approaches sensor, then climbs!
          const livePpm = p < 0.72
            ? Math.round(110 + p * 120)
            : Math.round(200 + ((p - 0.72) / 0.28) * (targetPpm - 200));

          const mq2Label = document.getElementById('mq2Label');
          const phoneFirePpm = document.getElementById('phoneFirePpm');
          if (mq2Label) mq2Label.textContent = `MQ-2 SENSOR (${livePpm} PPM)`;
          if (phoneFirePpm) phoneFirePpm.textContent = `MQ-2: ${livePpm} PPM`;

          if (p < 1) {
            simStatus.className = 'sim-status';
            simStatus.textContent = `${type === 'gas' ? 'LPG Gas' : 'Smoke'} rising slowly toward ceiling MQ-2 sensor… (${livePpm} PPM)`;
            fireAnimRaf = requestAnimationFrame(step);
          } else {
            // Plume reached ceiling MQ-2 sensor -> TRIGGER BIG ALARM & BEEP!
            fireAnimRaf = null;
            simState.fireRising = false;
            simState.fireDetected = true;
            simState.fireActive = true;
            startBuzzerAlarm();
            renderSimulation();
          }
        }
        fireAnimRaf = requestAnimationFrame(step);
      }

      document.getElementById('phoneFireResetBtn').addEventListener('click', clearFireSim);

      simControls.innerHTML = `
        <button type="button" class="sim-btn danger ${isSmoke ? 'active' : ''}" id="simSmokeBtn">1. Release Smoke</button>
        <button type="button" class="sim-btn danger ${isGas ? 'active' : ''}" id="simGasBtn">2. Release LPG Gas</button>
        <button type="button" class="sim-btn" id="simFireClearBtn">Clear &amp; Silence Alarm</button>
      `;
      document.getElementById('simSmokeBtn').onclick = () => launchSlowPlume('smoke');
      document.getElementById('simGasBtn').onclick = () => launchSlowPlume('gas');
      document.getElementById('simFireClearBtn').onclick = clearFireSim;

      if (alarm) {
        simStatus.classList.add('alert');
        simStatus.textContent = `${isGas ? 'LPG GAS REACHED MQ-2 (860 PPM)' : 'SMOKE REACHED MQ-2 (720 PPM)'} · BIG ALARM BEEPING · Mobile Alert Sent!`;
      } else if (simState.fireRising) {
        simStatus.textContent = `${isGas ? 'LPG Gas' : 'Smoke'} rising slowly toward ceiling MQ-2 sensor…`;
      } else {
        simStatus.classList.add('ok');
        simStatus.textContent = 'Kitchen Safe (110 PPM) · Click "Release Smoke" or "Release LPG Gas" to watch it rise to MQ-2!';
      }
      return;
    }

    // FULL HOUSE 5-SUBSYSTEM COMBINED 3D SMART HOME SIMULATION
    const lightOn = simState.fireActive ? true : (simState.bulbOverride !== null ? simState.bulbOverride : simState.motion);
    const fanOnFull = simState.fanOn;
    const doorOpen = simState.doorUnlocked || simState.fireActive;
    const gateOpen = simState.gateCarIn;
    const overload = simState.powerWatts > POWER_LIMIT_WATTS;
    const fire = simState.fireActive;
    const deliveredFull = overload ? 0 : simState.powerWatts;
    const fullMonthlyKwh = Math.max(10, Math.round((deliveredFull * 6 * 30) / 1000));
    const fullBillParts = estimateNEABill(fullMonthlyKwh);
    const fullBill = Math.round(fullBillParts.energyCharge + fullBillParts.serviceCharge);

    simStage.innerHTML = `
      <svg viewBox="0 0 760 400" xmlns="http://www.w3.org/2000/svg" style="user-select:none;-webkit-user-select:none;">
        <defs>
          <linearGradient id="fhSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#eff6ff"/>
            <stop offset="100%" stop-color="#f8fafc"/>
          </linearGradient>
          <linearGradient id="fhLawn" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#dcfce7"/>
            <stop offset="100%" stop-color="#bbf7d0"/>
          </linearGradient>
          <linearGradient id="fhCarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#60a5fa"/>
            <stop offset="100%" stop-color="#1d4ed8"/>
          </linearGradient>
          <radialGradient id="fhBulbGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fde047" stop-opacity="0.72"/>
            <stop offset="100%" stop-color="#fde047" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="fhFireGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ef4444" stop-opacity="0.5"/>
            <stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
          </radialGradient>
          <filter id="fhShadow" x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="#0f172a" flood-opacity="0.14"/>
          </filter>
        </defs>

        <rect width="760" height="400" fill="url(#fhSky)"/>

        <!-- 3D Sunlit Compound Lawn Base Slab -->
        <g filter="url(#fhShadow)">
          <polygon points="24,254 316,130 584,244 292,374" fill="url(#fhLawn)" stroke="#86efac" stroke-width="1.3"/>
          <polygon points="24,254 292,374 292,386 24,266" fill="#64748b"/>
          <polygon points="292,374 584,244 584,256 292,386" fill="#475569"/>
        </g>

        <!-- Garden Bushes -->
        <g>
          <circle cx="96" cy="204" r="12" fill="#16a34a"/><circle cx="108" cy="208" r="10" fill="#22c55e"/><circle cx="100" cy="196" r="9" fill="#4ade80"/>
          <circle cx="516" cy="206" r="11" fill="#16a34a"/><circle cx="527" cy="210" r="9" fill="#22c55e"/>
        </g>

        <!-- 3. BABIN: Paved Home Driveway + 3D Car + Automated MG995 Gate -->
        <polygon points="56,258 188,202 292,248 160,308" fill="#cbd5e1" stroke="#94a3b8" stroke-width="1.3"/>
        <polygon points="64,258 186,206 282,248 160,302" fill="#e2e8f0"/>
        <!-- 3D Car (Glides into driveway when Gate opens) -->
        <g class="car-move" style="transform:translate(${gateOpen ? '74px, -32px' : '0px, 0px'});cursor:pointer;" id="fhSvgCar">
          <g transform="translate(116, 250)">
            <ellipse cx="26" cy="22" rx="28" ry="9" fill="#0f172a" opacity="0.26"/>
            <polygon points="0,14 34,0 58,10 24,24" fill="url(#fhCarGrad)" stroke="#1e3a8a" stroke-width="1.2"/>
            <polygon points="10,9 28,2 44,9 26,16" fill="#dbeafe" stroke="#1e40af" stroke-width="1"/>
            <circle cx="48" cy="9" r="3" fill="#fef08a"/>
            <circle cx="14" cy="20" r="4.5" fill="#0f172a"/><circle cx="42" cy="14" r="4.5" fill="#0f172a"/>
          </g>
        </g>
        <!-- 3D Gate Pillar + Beacon + Red/White Boom Arm -->
        <g>
          <polygon points="196,232 214,226 214,174 196,180" fill="#1e293b"/>
          <polygon points="214,226 224,230 224,178 214,174" fill="#0f172a"/>
          <circle cx="210" cy="172" r="5.5" fill="${gateOpen ? '#22c55e' : '#ef4444'}" stroke="#ffffff" stroke-width="1.4"/>
          <g class="full-gate-arm" style="transform-origin:210px 190px;transform:rotate(${gateOpen ? '-68deg' : '0deg'});">
            <line x1="210" y1="190" x2="278" y2="164" stroke="#dc2626" stroke-width="6" stroke-linecap="round"/>
            <line x1="210" y1="190" x2="278" y2="164" stroke="#ffffff" stroke-width="6" stroke-dasharray="9 9" stroke-linecap="round"/>
          </g>
          <circle cx="210" cy="190" r="5" fill="#f59e0b" stroke="#0f172a" stroke-width="1.4"/>
        </g>

        <!-- 3D CUTAWAY SMART HOME WALLS (Kitchen Left + Living Room Right) -->
        <polygon points="186,184 328,124 328,36 186,96" fill="${fire ? '#fef2f2' : '#ffffff'}" stroke="#64748b" stroke-width="1.6"/>
        <polygon points="328,124 476,188 476,100 328,36" fill="${lightOn ? '#fefce8' : '#e2e8f0'}" stroke="#64748b" stroke-width="1.6"/>
        <!-- Interior Floor & Room Divider -->
        <polygon points="186,184 328,124 476,188 334,248" fill="#ffffff" stroke="#94a3b8" stroke-width="1.2"/>
        <polygon points="328,124 328,68 276,90 276,146" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.2"/>

        <!-- 5. YUJAL: Kitchen Stove + LPG Cylinder + MQ-2 + BIG Alarm -->
        <g id="fhSvgFire" style="cursor:pointer;">
          <polygon points="202,178 264,152 288,162 226,188" fill="#cbd5e1" stroke="#64748b" stroke-width="1"/>
          <rect x="192" y="156" width="14" height="24" rx="4" fill="#dc2626"/>
          ${fire ? `
            <circle cx="252" cy="108" r="46" fill="url(#fhFireGlow)" class="alarm-pulse"/>
            <g class="smoke-anim">
              <circle cx="234" cy="144" r="10" fill="#64748b" opacity="0.55"/>
              <circle cx="244" cy="124" r="13" fill="#475569" opacity="0.5"/>
            </g>
          ` : ''}
          <!-- MQ-2 Sensor -->
          <rect x="234" y="80" width="22" height="18" rx="4" fill="#2563eb"/>
          <circle cx="245" cy="89" r="5.5" fill="${fire ? '#fca5a5' : '#cbd5e1'}"/>
          <!-- Alarm Siren -->
          <circle cx="280" cy="88" r="13" fill="${fire ? '#dc2626' : '#1e293b'}" stroke="${fire ? '#fecaca' : '#64748b'}" stroke-width="2" class="${fire ? 'alarm-pulse' : ''}"/>
          <text x="280" y="91" text-anchor="middle" fill="#ffffff" font-size="6.5" font-weight="800" font-family="sans-serif">${fire ? 'ALRM' : 'MQ2'}</text>
        </g>

        <!-- 1. JOHN: Living Room PIR + Glowing LED Bulb + 5V Fan + Person -->
        <g id="fhSvgLight" style="cursor:pointer;">
          ${lightOn ? '<circle cx="384" cy="140" r="68" fill="url(#fhBulbGlow)"/>' : ''}
          <!-- PIR Dome -->
          <rect x="342" y="76" width="18" height="15" rx="3" fill="#15803d"/>
          <circle cx="351" cy="83.5" r="4.5" fill="${simState.motion ? '#bbf7d0' : '#ffffff'}"/>
          <!-- Ceiling LED -->
          <line x1="384" y1="68" x2="384" y2="96" stroke="#475569" stroke-width="2"/>
          <circle cx="384" cy="106" r="12" fill="${lightOn ? '#fef08a' : '#e2e8f0'}" stroke="${lightOn ? '#ca8a04' : '#64748b'}" stroke-width="2"/>
          <text x="384" y="109" text-anchor="middle" fill="${lightOn ? '#854d0e' : '#64748b'}" font-size="7" font-weight="800" font-family="sans-serif">${lightOn ? 'ON' : 'OFF'}</text>
          <!-- Mini 5V Fan (Mobile Controlled) -->
          <rect x="424" y="128" width="30" height="30" rx="5" fill="#1e293b"/>
          <g class="${fanOnFull ? 'fan-spin' : ''}">
            <line x1="439" y1="134" x2="439" y2="152" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
            <line x1="430" y1="143" x2="448" y2="143" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
          </g>
          ${simState.motion ? `
            <line x1="351" y1="91" x2="376" y2="168" stroke="#16a34a" stroke-width="1.8" stroke-dasharray="4 3"/>
            <circle cx="376" cy="162" r="7" fill="#2563eb" stroke="#ffffff" stroke-width="1.5"/>
            <rect x="369" y="170" width="14" height="18" rx="5" fill="#0f172a" stroke="#ffffff" stroke-width="1.5"/>
          ` : ''}
        </g>

        <!-- 2. KRISTINA: Front Entrance 3D Smart Door + RFID/Keypad -->
        <g id="fhSvgDoor" style="cursor:pointer;">
          <polygon points="282,226 368,262 368,194 282,158" fill="#ffffff" stroke="#64748b" stroke-width="1.6"/>
          <polygon points="298,233 336,249 336,192 298,176" fill="#0f172a"/>
          <polygon points="298,233 336,249 336,192 298,176" fill="${doorOpen ? '#4ade80' : '#4f46e5'}" stroke="${doorOpen ? '#15803d' : '#312e81'}" stroke-width="1.6" style="transition:transform 0.45s ease;transform-origin:298px 205px;transform:scaleX(${doorOpen ? '0.28' : '1'});"/>
          <!-- Keypad & RFID Panel -->
          <rect x="344" y="212" width="14" height="20" rx="2" fill="#0f172a"/>
          <rect x="344" y="192" width="14" height="14" rx="2" fill="#2563eb"/>
          <circle cx="351" cy="184" r="3.5" fill="${doorOpen ? '#22c55e' : '#ef4444'}"/>
        </g>

        <!-- 4. MANITA: Insulated Power Monitor Box & ESP32 Core (Right Side of Board) -->
        <g id="fhSvgPower" style="cursor:pointer;">
          <polygon points="416,268 518,224 574,248 472,292" fill="${overload ? '#fef2f2' : '#ffffff'}" stroke="${overload ? '#dc2626' : '#475569'}" stroke-width="1.8"/>
          <polygon points="444,264 480,248 500,256 464,272" fill="#0f172a"/>
          <text x="472" y="263" text-anchor="middle" fill="#93c5fd" font-size="7" font-weight="800" font-family="monospace">ESP32</text>
          <polygon points="476,276 522,256 546,266 500,286" fill="${overload ? '#ef4444' : '#fef3c7'}" stroke="${overload ? '#b91c1c' : '#d97706'}" stroke-width="1.4" class="${overload ? 'alarm-pulse' : ''}"/>
          <text x="511" y="274" text-anchor="middle" fill="${overload ? '#ffffff' : '#92400e'}" font-size="6.8" font-weight="800" font-family="sans-serif">${overload ? 'CUTOFF!' : deliveredFull + 'W'}</text>
        </g>

        <!-- UNIFIED OWNER SMART HOME MOBILE APP HUD (Right Side) -->
        <g transform="translate(598, 28)">
          <rect x="0" y="0" width="146" height="340" rx="22" fill="#0f172a" stroke="#334155" stroke-width="2"/>
          <rect x="48" y="9" width="50" height="5" rx="2.5" fill="#334155"/>
          <rect x="8" y="22" width="130" height="306" rx="14" fill="#ffffff"/>
          <text x="73" y="42" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="900" font-family="sans-serif">Smart Home App</text>
          <text x="73" y="55" text-anchor="middle" fill="#059669" font-size="7.5" font-weight="700" font-family="monospace">ALL 5 SYSTEMS LIVE</text>

          <!-- 5 Live Status Rows -->
          <rect x="14" y="64" width="118" height="32" rx="7" fill="${lightOn ? '#fefce8' : '#f8fafc'}" stroke="${lightOn ? '#eab308' : '#e2e8f0'}"/>
          <text x="22" y="84" fill="#0f172a" font-size="8.5" font-weight="700" font-family="sans-serif">1. Bulb</text>
          <text x="124" y="84" text-anchor="end" fill="${lightOn ? '#ca8a04' : '#64748b'}" font-size="8.5" font-weight="800" font-family="monospace">${lightOn ? 'ON' : 'OFF'}</text>

          <g id="fhPhoneFanBtn" style="cursor:pointer;">
            <rect x="14" y="102" width="118" height="32" rx="7" fill="${fanOnFull ? '#eff6ff' : '#f8fafc'}" stroke="${fanOnFull ? '#2563eb' : '#e2e8f0'}"/>
            <text x="22" y="122" fill="#0f172a" font-size="8.5" font-weight="700" font-family="sans-serif">Fan (App)</text>
            <text x="124" y="122" text-anchor="end" fill="${fanOnFull ? '#2563eb' : '#64748b'}" font-size="8.5" font-weight="800" font-family="monospace">${fanOnFull ? 'ON' : 'OFF'}</text>
          </g>

          <rect x="14" y="140" width="118" height="32" rx="7" fill="${doorOpen ? '#ecfdf5' : '#f8fafc'}" stroke="${doorOpen ? '#10b981' : '#e2e8f0'}"/>
          <text x="22" y="160" fill="#0f172a" font-size="8.5" font-weight="700" font-family="sans-serif">2. Door</text>
          <text x="124" y="160" text-anchor="end" fill="${doorOpen ? '#059669' : '#64748b'}" font-size="8.5" font-weight="800" font-family="monospace">${doorOpen ? 'OPEN' : 'LOCKED'}</text>

          <rect x="14" y="178" width="118" height="32" rx="7" fill="${gateOpen ? '#ecfdf5' : '#f8fafc'}" stroke="${gateOpen ? '#10b981' : '#e2e8f0'}"/>
          <text x="22" y="198" fill="#0f172a" font-size="8.5" font-weight="700" font-family="sans-serif">3. Gate</text>
          <text x="124" y="198" text-anchor="end" fill="${gateOpen ? '#059669' : '#64748b'}" font-size="8.5" font-weight="800" font-family="monospace">${gateOpen ? 'OPEN' : 'CLOSED'}</text>

          <rect x="14" y="216" width="118" height="32" rx="7" fill="${overload ? '#fef2f2' : '#f8fafc'}" stroke="${overload ? '#ef4444' : '#e2e8f0'}"/>
          <text x="22" y="236" fill="#0f172a" font-size="8.5" font-weight="700" font-family="sans-serif">4. NEA</text>
          <text x="124" y="236" text-anchor="end" fill="${overload ? '#dc2626' : '#059669'}" font-size="8.5" font-weight="800" font-family="monospace">${overload ? 'CUTOFF' : formatNPR(fullBill)}</text>

          <rect x="14" y="254" width="118" height="32" rx="7" fill="${fire ? '#fef2f2' : '#ecfdf5'}" stroke="${fire ? '#ef4444' : '#a7f3d0'}" class="${fire ? 'alarm-pulse' : ''}"/>
          <text x="22" y="274" fill="#0f172a" font-size="8.5" font-weight="700" font-family="sans-serif">5. Fire</text>
          <text x="124" y="274" text-anchor="end" fill="${fire ? '#dc2626' : '#059669'}" font-size="8.5" font-weight="800" font-family="monospace">${fire ? 'ALARM!' : 'SAFE'}</text>

          <g id="fhResetAllBtn" style="cursor:pointer;">
            <rect x="16" y="294" width="114" height="26" rx="7" fill="#0f172a"/>
            <text x="73" y="311" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="800" font-family="sans-serif">Reset All</text>
          </g>
        </g>
      </svg>
    `;

    // Interactive direct taps on the 3D house + phone HUD
    document.getElementById('fhSvgLight').onclick = () => { simState.motion = !simState.motion; simState.bulbOverride = null; renderSimulation(); };
    document.getElementById('fhSvgDoor').onclick = () => { simState.doorUnlocked = !simState.doorUnlocked; if (simState.doorUnlocked) playTone(1200, 90, 'sine', 0.08); renderSimulation(); };
    document.getElementById('fhSvgCar').onclick = () => { simState.gateCarIn = !simState.gateCarIn; if (simState.gateCarIn) playTone(980, 90, 'sine', 0.08); renderSimulation(); };
    document.getElementById('fhSvgPower').onclick = () => { simState.powerWatts = overload ? 420 : 2200; if (simState.powerWatts > POWER_LIMIT_WATTS) playTone(500, 200, 'square', 0.1); renderSimulation(); };
    document.getElementById('fhSvgFire').onclick = () => {
      simState.fireActive = !simState.fireActive;
      simState.fireDetected = simState.fireActive;
      simState.fireType = simState.fireActive ? 'smoke' : 'none';
      if (simState.fireActive) startBuzzerAlarm(); else stopBuzzerAlarm();
      renderSimulation();
    };
    document.getElementById('fhPhoneFanBtn').onclick = () => { simState.fanOn = !simState.fanOn; renderSimulation(); };
    document.getElementById('fhResetAllBtn').onclick = () => {
      stopBuzzerAlarm();
      simState.motion = false; simState.bulbOverride = null; simState.fanOn = false;
      simState.doorUnlocked = false; simState.gateCarIn = false; simState.powerWatts = 420;
      simState.fireActive = false; simState.fireDetected = false; simState.fireType = 'none';
      renderSimulation();
    };

    simControls.innerHTML = `
      <button type="button" class="sim-btn success ${simState.motion ? 'active' : ''}" id="fhMotion">1. Person (PIR)</button>
      <button type="button" class="sim-btn ${fanOnFull ? 'active' : ''}" id="fhFan">Fan (App)</button>
      <button type="button" class="sim-btn success ${simState.doorUnlocked ? 'active' : ''}" id="fhDoor">2. RFID Door</button>
      <button type="button" class="sim-btn success ${simState.gateCarIn ? 'active' : ''}" id="fhGate">3. Car Gate</button>
      <button type="button" class="sim-btn danger ${overload ? 'active' : ''}" id="fhPower">4. Overload</button>
      <button type="button" class="sim-btn danger ${fire ? 'active' : ''}" id="fhFire">5. Fire / Gas</button>
    `;
    document.getElementById('fhMotion').onclick = () => { simState.motion = !simState.motion; simState.bulbOverride = null; renderSimulation(); };
    document.getElementById('fhFan').onclick = () => { simState.fanOn = !simState.fanOn; renderSimulation(); };
    document.getElementById('fhDoor').onclick = () => { simState.doorUnlocked = !simState.doorUnlocked; if (simState.doorUnlocked) playTone(1200, 90, 'sine', 0.08); renderSimulation(); };
    document.getElementById('fhGate').onclick = () => { simState.gateCarIn = !simState.gateCarIn; if (simState.gateCarIn) playTone(980, 90, 'sine', 0.08); renderSimulation(); };
    document.getElementById('fhPower').onclick = () => { simState.powerWatts = overload ? 420 : 2200; if (simState.powerWatts > POWER_LIMIT_WATTS) playTone(500, 200, 'square', 0.1); renderSimulation(); };
    document.getElementById('fhFire').onclick = () => {
      simState.fireActive = !simState.fireActive;
      simState.fireDetected = simState.fireActive;
      simState.fireType = simState.fireActive ? 'smoke' : 'none';
      if (simState.fireActive) startBuzzerAlarm(); else stopBuzzerAlarm();
      renderSimulation();
    };

    if (fire) {
      simStatus.classList.add('alert');
      simStatus.textContent = 'FIRE EMERGENCY · Kitchen Alarm ON · Door Auto-Unlocked + Lights ON!';
    } else if (overload) {
      simStatus.classList.add('alert');
      simStatus.textContent = `POWER OVERLOAD (${simState.powerWatts} W) · Relay cutoff active · Simulated phone alert`;
    } else if (lightOn || doorOpen || gateOpen) {
      simStatus.classList.add('ok');
      simStatus.textContent = `Active: ${[lightOn && 'Light/Fan ON', doorOpen && 'Door Unlocked', gateOpen && 'Gate Open'].filter(Boolean).join(' · ')}`;
    } else {
      simStatus.textContent = 'Tap any button above (1–5) to simulate your Smart Home live!';
    }
  }

  function syncRealModelUI() {
    renderSimulation();
  }

  const deadlinesList = document.getElementById('deadlinesList');
  const addDeadlineForm = document.getElementById('addDeadlineForm');
  const newDeadlineTitle = document.getElementById('newDeadlineTitle');
  const newDeadlineDate = document.getElementById('newDeadlineDate');

  const editDeadlineModal = document.getElementById('editDeadlineModal');
  const closeEditDeadlineBtn = document.getElementById('closeEditDeadlineBtn');
  const editDeadlineForm = document.getElementById('editDeadlineForm');
  const editDeadlineTitle = document.getElementById('editDeadlineTitle');
  const editDeadlineDate = document.getElementById('editDeadlineDate');
  const deleteEditDeadlineBtn = document.getElementById('deleteEditDeadlineBtn');
  let editingDeadlineId = null;

  const totalBudgetValue = document.getElementById('totalBudgetValue');
  const perPersonValue = document.getElementById('perPersonValue');
  const budgetProgressFill = document.getElementById('budgetProgressFill');
  const boughtTotalValue = document.getElementById('boughtTotalValue');
  const remainingTotalValue = document.getElementById('remainingTotalValue');
  const memberGrid = document.getElementById('memberGrid');

  const memberHero = document.getElementById('memberHero');
  const btnModeTasks = document.getElementById('btnModeTasks');
  const btnModeBuy = document.getElementById('btnModeBuy');
  const tasksCountBadge = document.getElementById('tasksCountBadge');
  const buyCountBadge = document.getElementById('buyCountBadge');
  const tasksPanel = document.getElementById('tasksPanel');
  const buyPanel = document.getElementById('buyPanel');
  const tasksList = document.getElementById('tasksList');
  const buyList = document.getElementById('buyList');
  const memberSubtotalValue = document.getElementById('memberSubtotalValue');
  const memberBoughtSummary = document.getElementById('memberBoughtSummary');

  const addTaskForm = document.getElementById('addTaskForm');
  const newTaskInput = document.getElementById('newTaskInput');
  const addItemForm = document.getElementById('addItemForm');
  const newItemName = document.getElementById('newItemName');
  const newItemPrice = document.getElementById('newItemPrice');

  const navHome = document.getElementById('navHome');
  const navAllBuy = document.getElementById('navAllBuy');
  const navBlueprint = document.getElementById('navBlueprint');
  const navModel3d = document.getElementById('navModel3d');
  const navWiring = document.getElementById('navWiring');
  const navDeadlines = document.getElementById('navDeadlines');

  const identityModal = document.getElementById('identityModal');
  const identityOptions = document.getElementById('identityOptions');
  const allBuyModal = document.getElementById('allBuyModal');
  const allBuyList = document.getElementById('allBuyList');
  const closeAllBuyBtn = document.getElementById('closeAllBuyBtn');

  const editItemModal = document.getElementById('editItemModal');
  const closeEditItemBtn = document.getElementById('closeEditItemBtn');
  const editItemForm = document.getElementById('editItemForm');
  const editItemName = document.getElementById('editItemName');
  const editItemPrice = document.getElementById('editItemPrice');
  const deleteEditItemBtn = document.getElementById('deleteEditItemBtn');
  const savedToast = document.getElementById('savedToast');

  const photoModal = document.getElementById('photoModal');
  const closePhotoBtn = document.getElementById('closePhotoBtn');
  const photoModalTitle = document.getElementById('photoModalTitle');
  const photoModalImg = document.getElementById('photoModalImg');
  const photoModalNote = document.getElementById('photoModalNote');
  const photoModalPrice = document.getElementById('photoModalPrice');

  const ITEM_IMAGES = {
    'j-i1': '/images/j-i1.jpg',
    'j-i2': '/images/j-i2.svg',
    'j-i3': '/images/j-i3.jpg',
    'j-i4': '/images/j-i4.jpg',
    'j-i5': '/images/j-i5.jpg',
    'k-i1': '/images/k-i1.jpg',
    'k-i2': '/images/k-i2.jpg',
    'k-i3': '/images/k-i3.jpg',
    'k-i4': '/images/k-i4.svg',
    'k-i5': '/images/k-i5.svg',
    'b-i1': '/images/b-i1.svg',
    'b-i2': '/images/b-i2.svg',
    'b-i3': '/images/b-i3.svg',
    'b-i4': '/images/b-i4.jpg',
    'm-i1': '/images/m-i1.svg',
    'm-i2': '/images/m-i2.svg',
    'm-i3': '/images/m-i3.svg',
    'm-i4': '/images/m-i4.svg',
    'y-i1': '/images/y-i1.svg',
    'y-i2': '/images/y-i2.svg',
    'y-i3': '/images/y-i3.svg',
    'y-i4': '/images/y-i4.svg'
  };

  function getItemImageUrl(item) {
    if (item.image) return item.image;
    return ITEM_IMAGES[item.id] || '/images/default.svg';
  }

  let editingItemContext = null; // { memberId, itemId }
  let toastTimer = null;

  function showSavedToast(text = 'Saved & synced') {
    savedToast.textContent = text;
    savedToast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => savedToast.classList.add('hidden'), 1500);
  }

  function formatNPR(amount) {
    const num = Math.round(Number(amount) || 0);
    return 'Rs. ' + num.toLocaleString('en-IN');
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTime(ts) {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  let storageMode = 'server'; // 'server' | 'firebase' | 'local'
  let firebaseDbBase = '';
  const FIREBASE_CANDIDATES = [
    'https://smarthome-iic-2026-default-rtdb.asia-southeast1.firebasedatabase.app',
    'https://smarthome-iic-2026-default-rtdb.firebaseio.com'
  ];

  async function detectBackend() {
    // 1. Try local/Render Node.js API
    try {
      const r = await fetch('/api/state', { cache: 'no-store' });
      if (r.ok && (r.headers.get('content-type') || '').includes('application/json')) {
        const data = await r.json();
        if (data && data.state && Array.isArray(data.state.members)) {
          storageMode = 'server';
          return data;
        }
      }
    } catch {}

    // 2. Try Firebase Realtime Database (permanent multi-device cloud sync)
    for (const base of FIREBASE_CANDIDATES) {
      try {
        const r = await fetch(`${base}/smarthome_hub_state.json`, { cache: 'no-store' });
        if (r.ok) {
          firebaseDbBase = base;
          storageMode = 'firebase';
          const remote = await r.json();
          if (remote && Array.isArray(remote.members)) {
            return { version: 'fb', state: remote };
          }
          const def = await fetch('/default-state.json').then(x => x.json());
          await fetch(`${base}/smarthome_hub_state.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(def)
          }).catch(() => {});
          return { version: 'fb', state: def };
        }
      } catch {}
    }

    // 3. Fallback: Static default-state.json + localStorage
    storageMode = 'local';
    try {
      const cached = JSON.parse(localStorage.getItem('smarthome_local_state') || 'null');
      if (cached && Array.isArray(cached.members)) {
        return { version: 'local', state: cached };
      }
    } catch {}
    const def = await fetch('/default-state.json').then(x => x.json());
    localStorage.setItem('smarthome_local_state', JSON.stringify(def));
    return { version: 'local', state: def };
  }

  async function persistClientState() {
    localStorage.setItem('smarthome_local_state', JSON.stringify(appState));
    if (storageMode === 'firebase' && firebaseDbBase) {
      await fetch(`${firebaseDbBase}/smarthome_hub_state.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(appState)
      });
    }
    renderAll();
  }

  async function api(url, method = 'GET', body = null) {
    if (storageMode === 'server') {
      const opts = { method, headers: {} };
      if (body !== null) {
        opts.headers['Content-Type'] = 'application/json';
        opts.body = JSON.stringify(body);
      }
      const res = await fetch(url, opts);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Request failed');
      }
      return res.json();
    }

    // Handle mutations cleanly in Firebase / Local static mode
    const taskMatch = url.match(/^\/api\/members\/([^/]+)\/tasks(?:\/([^/]+))?$/);
    if (taskMatch) {
      const m = appState.members.find(x => x.id === taskMatch[1]);
      const tid = taskMatch[2];
      if (!m) return {};
      if (method === 'POST') m.tasks.push({ id: 't-' + Date.now(), title: body.title, done: false });
      else if (method === 'PATCH') {
        const t = m.tasks.find(x => x.id === tid);
        if (t) { if (typeof body.done === 'boolean') t.done = body.done; if (body.title) t.title = body.title; }
      } else if (method === 'DELETE') m.tasks = m.tasks.filter(x => x.id !== tid);
      await persistClientState();
      return { ok: true };
    }

    const itemMatch = url.match(/^\/api\/members\/([^/]+)\/items(?:\/([^/]+))?$/);
    if (itemMatch) {
      const m = appState.members.find(x => x.id === itemMatch[1]);
      const iid = itemMatch[2];
      if (!m) return {};
      if (method === 'POST') m.items.push({ id: 'i-' + Date.now(), name: body.name, price: Math.max(0, Math.round(Number(body.price) || 0)), bought: false, note: '' });
      else if (method === 'PATCH') {
        const it = m.items.find(x => x.id === iid);
        if (it) {
          if (typeof body.bought === 'boolean') it.bought = body.bought;
          if (body.name) it.name = body.name;
          if (body.price !== undefined) it.price = Math.max(0, Math.round(Number(body.price) || 0));
        }
      } else if (method === 'DELETE') m.items = m.items.filter(x => x.id !== iid);
      await persistClientState();
      return { ok: true };
    }

    const dlMatch = url.match(/^\/api\/deadlines(?:\/([^/]+))?$/);
    if (dlMatch) {
      const did = dlMatch[1];
      if (method === 'POST') appState.deadlines.push({ id: 'dl-' + Date.now(), title: body.title, dueDate: body.dueDate, weight: body.weight || 'Milestone', done: false });
      else if (method === 'PATCH') {
        const d = appState.deadlines.find(x => x.id === did);
        if (d) {
          if (typeof body.done === 'boolean') d.done = body.done;
          if (body.title) d.title = body.title;
          if (body.dueDate) d.dueDate = body.dueDate;
        }
      } else if (method === 'DELETE') appState.deadlines = appState.deadlines.filter(x => x.id !== did);
      await persistClientState();
      return { ok: true };
    }

    return {};
  }

  function getActiveMember() {
    if (!appState || !activeMemberId) return null;
    return appState.members.find(m => m.id === activeMemberId) || null;
  }

  function wokwiEsp32(x, y, leftTags = [], rightTags = []) {
    let leftPins = '';
    let rightPins = '';
    for (let i = 0; i < 15; i++) {
      const py = 56 + i * 11.2;
      leftPins += `<circle cx="7" cy="${py.toFixed(1)}" r="2.7" fill="#eab308" stroke="#78350f" stroke-width="0.6"/><circle cx="7" cy="${py.toFixed(1)}" r="1.1" fill="#18181b"/>`;
      rightPins += `<circle cx="95" cy="${py.toFixed(1)}" r="2.7" fill="#eab308" stroke="#78350f" stroke-width="0.6"/><circle cx="95" cy="${py.toFixed(1)}" r="1.1" fill="#18181b"/>`;
    }
    const tagSvg = [
      ...leftTags.map(([idx, lbl, col]) => {
        const py = 56 + idx * 11.2;
        return `<rect x="-46" y="${(py - 6.5).toFixed(1)}" width="44" height="13" rx="3" fill="#ffffff" stroke="${col}" stroke-width="1"/><text x="-24" y="${(py + 3).toFixed(1)}" text-anchor="middle" fill="#0f172a" font-size="7.5" font-weight="800" font-family="monospace">${lbl}</text>`;
      }),
      ...rightTags.map(([idx, lbl, col]) => {
        const py = 56 + idx * 11.2;
        return `<rect x="104" y="${(py - 6.5).toFixed(1)}" width="48" height="13" rx="3" fill="#ffffff" stroke="${col}" stroke-width="1"/><text x="128" y="${(py + 3).toFixed(1)}" text-anchor="middle" fill="#0f172a" font-size="7.5" font-weight="800" font-family="monospace">${lbl}</text>`;
      })
    ].join('');

    return `
      <g transform="translate(${x}, ${y})" filter="url(#pcbShadow)">
        <!-- PCB Antenna Tab -->
        <rect x="18" y="0" width="66" height="26" rx="2" fill="#27272a" stroke="#3f3f46" stroke-width="1"/>
        <path d="M26,20 V8 H34 V18 H42 V8 H50 V18 H58 V8 H66 V18 H74 V8" fill="none" stroke="#52525b" stroke-width="2" stroke-linecap="square"/>
        <!-- Main Black ESP32 PCB -->
        <rect x="0" y="22" width="102" height="202" rx="5" fill="#18181b" stroke="#27272a" stroke-width="1.5"/>
        <!-- Silver RF Shield -->
        <rect x="17" y="28" width="68" height="74" rx="3" fill="url(#espShield)" stroke="#64748b" stroke-width="1"/>
        <text x="51" y="60" text-anchor="middle" fill="#e2e8f0" font-size="14" font-weight="800" font-family="sans-serif" letter-spacing="0.5">ESP32</text>
        <circle cx="51" cy="82" r="11" fill="none" stroke="#cbd5e1" stroke-width="1.2" opacity="0.55"/>
        <path d="M44,85 C46,77 56,77 58,85" fill="none" stroke="#cbd5e1" stroke-width="1.2" opacity="0.55"/>
        <circle cx="51" cy="84" r="2.2" fill="#cbd5e1" opacity="0.55"/>
        <!-- Gold Header Pins -->
        ${leftPins}
        ${rightPins}
        <!-- CP2102 Chip & Regulator -->
        <rect x="38" y="138" width="26" height="26" rx="2" fill="#27272a" stroke="#3f3f46" stroke-width="1"/>
        <rect x="22" y="176" width="16" height="12" rx="1.5" fill="#27272a" stroke="#52525b" stroke-width="0.8"/>
        <!-- Red Power LED -->
        <circle cx="24" cy="158" r="3.2" fill="#ef4444" filter="url(#ledGlow)"/>
        <circle cx="24" cy="158" r="1.4" fill="#fecaca"/>
        <!-- EN & BOOT Buttons -->
        <rect x="18" y="198" width="14" height="11" rx="2" fill="#3f3f46"/><circle cx="25" cy="203.5" r="3" fill="#18181b"/>
        <rect x="70" y="198" width="14" height="11" rx="2" fill="#3f3f46"/><circle cx="77" cy="203.5" r="3" fill="#18181b"/>
        <!-- Micro-USB Port -->
        <rect x="37" y="210" width="28" height="16" rx="2" fill="#cbd5e1" stroke="#64748b" stroke-width="1"/>
        <rect x="41" y="216" width="20" height="7" rx="1" fill="#94a3b8"/>
        ${tagSvg}
      </g>
    `;
  }

  function wokwiRelay(x, y, label, active) {
    return `
      <g transform="translate(${x}, ${y})" filter="url(#pcbShadow)">
        <rect x="0" y="0" width="114" height="62" rx="4" fill="#dc2626" stroke="#991b1b" stroke-width="1.2"/>
        <!-- Mounting holes -->
        <circle cx="6" cy="6" r="2.2" fill="#e5e7eb"/><circle cx="108" cy="6" r="2.2" fill="#e5e7eb"/>
        <circle cx="6" cy="56" r="2.2" fill="#e5e7eb"/><circle cx="108" cy="56" r="2.2" fill="#e5e7eb"/>
        <!-- 3-pin left header -->
        <rect x="5" y="16" width="11" height="30" rx="1.5" fill="#18181b"/>
        <circle cx="10.5" cy="22" r="2" fill="#cbd5e1"/><text x="19" y="25" fill="#ffffff" font-size="6.5" font-weight="700" font-family="monospace">VCC</text>
        <circle cx="10.5" cy="31" r="2" fill="#cbd5e1"/><text x="19" y="34" fill="#ffffff" font-size="6.5" font-weight="700" font-family="monospace">GND</text>
        <circle cx="10.5" cy="40" r="2" fill="#cbd5e1"/><text x="19" y="43" fill="#ffffff" font-size="6.5" font-weight="700" font-family="monospace">IN</text>
        <!-- PWR & Signal LEDs -->
        <rect x="10" y="5" width="14" height="7" rx="1" fill="#fecaca"/>
        <circle cx="17" cy="8.5" r="2.4" fill="#ef4444"/>
        <rect x="10" y="50" width="14" height="7" rx="1" fill="${active ? '#bbf7d0' : '#fee2e2'}"/>
        <circle cx="17" cy="53.5" r="2.4" fill="${active ? '#22c55e' : '#9ca3af'}"/>
        <!-- Iconic Blue Relay Cube -->
        <rect x="42" y="10" width="48" height="42" rx="3" fill="#0284c7" stroke="#0369a1" stroke-width="1"/>
        <text x="66" y="29" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800" font-family="sans-serif">Relay</text>
        <text x="66" y="40" text-anchor="middle" fill="#bae6fd" font-size="6.5" font-weight="700" font-family="sans-serif">${label}</text>
        <!-- Blue 3-screw terminal block -->
        <rect x="94" y="10" width="16" height="42" rx="2" fill="#2563eb" stroke="#1e40af" stroke-width="1"/>
        <circle cx="102" cy="19" r="3.2" fill="#93c5fd" stroke="#1e3a8a" stroke-width="0.8"/><line x1="100" y1="19" x2="104" y2="19" stroke="#1e3a8a" stroke-width="1"/>
        <circle cx="102" cy="31" r="3.2" fill="#93c5fd" stroke="#1e3a8a" stroke-width="0.8"/><line x1="100" y1="31" x2="104" y2="31" stroke="#1e3a8a" stroke-width="1"/>
        <circle cx="102" cy="43" r="3.2" fill="#93c5fd" stroke="#1e3a8a" stroke-width="0.8"/><line x1="100" y1="43" x2="104" y2="43" stroke="#1e3a8a" stroke-width="1"/>
      </g>
    `;
  }

  function wokwiResistor(x, y) {
    return `
      <g transform="translate(${x}, ${y})">
        <line x1="0" y1="6" x2="46" y2="6" stroke="#9ca3af" stroke-width="2.2"/>
        <rect x="9" y="1" width="28" height="10" rx="4" fill="#d6b98c" stroke="#a18252" stroke-width="0.8"/>
        <rect x="14" y="1" width="3" height="10" fill="#dc2626"/>
        <rect x="20" y="1" width="3" height="10" fill="#dc2626"/>
        <rect x="26" y="1" width="3" height="10" fill="#78350f"/>
        <rect x="32" y="1" width="2.2" height="10" fill="#eab308"/>
      </g>
    `;
  }

  function wokwiPartBadge(cx, y, name, price) {
    const w = Math.max(108, name.length * 5.6 + price.length * 5.8 + 26);
    const x = cx - w / 2;
    const priceW = price.length * 5.8 + 12;
    return `
      <g transform="translate(${x.toFixed(1)}, ${y})" filter="url(#pcbShadow)">
        <rect x="0" y="0" width="${w.toFixed(1)}" height="20" rx="10" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/>
        <text x="9" y="13.2" fill="#0f172a" font-size="8.5" font-weight="800" font-family="sans-serif">${name}</text>
        <rect x="${(w - priceW - 3).toFixed(1)}" y="3" width="${priceW.toFixed(1)}" height="14" rx="7" fill="#dcfce7"/>
        <text x="${(w - priceW / 2 - 3).toFixed(1)}" y="12.8" text-anchor="middle" fill="#15803d" font-size="8" font-weight="800" font-family="monospace">${price}</text>
      </g>
    `;
  }

  function wokwiLed(x, y, fill, glow, label) {
    return `
      <g transform="translate(${x}, ${y})">
        <circle cx="12" cy="14" r="16" fill="${glow}" opacity="0.45"/>
        <line x1="8" y1="26" x2="8" y2="42" stroke="#64748b" stroke-width="2.2"/>
        <line x1="16" y1="26" x2="16" y2="42" stroke="#64748b" stroke-width="2.2"/>
        <path d="M4,24 V12 A8,8 0 0,1 20,12 V24 Z" fill="${fill}" stroke="#334155" stroke-width="0.9"/>
        <rect x="2" y="22" width="20" height="4" rx="1.5" fill="${fill}" stroke="#334155" stroke-width="0.8"/>
        <ellipse cx="9" cy="11" rx="2" ry="4" fill="#ffffff" opacity="0.65"/>
        ${label ? `<text x="30" y="18" fill="#1e293b" font-size="9" font-weight="800" font-family="sans-serif">${label}</text>` : ''}
      </g>
    `;
  }

  function lightWiringFrame(title, drawingNo, bodySvg, totalText = '') {
    return `
      <svg viewBox="0 0 740 420" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="espShield" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#94a3b8"/>
            <stop offset="50%" stop-color="#64748b"/>
            <stop offset="100%" stop-color="#475569"/>
          </linearGradient>
          <filter id="pcbShadow" x="-12%" y="-12%" width="128%" height="128%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#0f172a" flood-opacity="0.16"/>
          </filter>
          <filter id="ledGlow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="2.5" result="blur"/>
            <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
        </defs>
        <!-- Wokwi-Style Matte Workbench Background -->
        <rect width="740" height="420" fill="#e5e7eb"/>
        <!-- Top Clean Title Header -->
        <rect x="0" y="0" width="740" height="40" fill="#ffffff"/>
        <line x1="0" y1="40" x2="740" y2="40" stroke="#d1d5db" stroke-width="1"/>
        <text x="18" y="25" fill="#0f172a" font-size="13" font-weight="800" font-family="sans-serif">${title}</text>
        ${totalText ? `
          <rect x="488" y="9" width="114" height="22" rx="11" fill="#dcfce7" stroke="#86efac"/>
          <text x="545" y="24" text-anchor="middle" fill="#15803d" font-size="10" font-weight="800" font-family="monospace">${totalText}</text>
        ` : ''}
        <rect x="610" y="9" width="112" height="22" rx="11" fill="#eff6ff" stroke="#bfdbfe"/>
        <text x="666" y="24" text-anchor="middle" fill="#1d4ed8" font-size="10" font-weight="700" font-family="monospace">${drawingNo}</text>
        ${bodySvg}
        <!-- Wire Color Legend Footer -->
        <g transform="translate(18, 384)">
          <rect x="0" y="0" width="704" height="26" rx="7" fill="#ffffff" stroke="#d1d5db"/>
          <circle cx="20" cy="13" r="4.5" fill="#dc2626"/><text x="30" y="16.5" fill="#334155" font-size="9.5" font-weight="700" font-family="sans-serif">5V / 3.3V</text>
          <circle cx="110" cy="13" r="4.5" fill="#111827"/><text x="120" y="16.5" fill="#334155" font-size="9.5" font-weight="700" font-family="sans-serif">GND</text>
          <circle cx="176" cy="13" r="4.5" fill="#eab308"/><text x="186" y="16.5" fill="#334155" font-size="9.5" font-weight="700" font-family="sans-serif">Sensor Input</text>
          <circle cx="290" cy="13" r="4.5" fill="#16a34a"/><text x="300" y="16.5" fill="#334155" font-size="9.5" font-weight="700" font-family="sans-serif">GPIO Control</text>
          <circle cx="404" cy="13" r="4.5" fill="#2563eb"/><text x="414" y="16.5" fill="#334155" font-size="9.5" font-weight="700" font-family="sans-serif">Fan / Data Bus</text>
          <circle cx="526" cy="13" r="4.5" fill="#f97316"/><text x="536" y="16.5" fill="#334155" font-size="9.5" font-weight="700" font-family="sans-serif">Load / Actuator</text>
        </g>
      </svg>
    `;
  }

  const BLUEPRINTS = {
    john: {
      title: 'ESP32 Smart Light & Fan Automation',
      owner: 'John Limbu',
      scale: 'ESP32-SL-001',
      summary: 'HC-SR501 PIR motion sensor feeds GPIO 13 on ESP32; GPIO 26 drives the Bulb Relay and GPIO 27 drives the 5V Fan Relay.',
      pins: [
        ['PIR Sensor (HC-SR501) OUT', 'GPIO 13'],
        ['Relay CH1 (Bulb) IN', 'GPIO 26'],
        ['Relay CH2 (5V Fan) IN', 'GPIO 27'],
        ['VCC / GND', '5V (VIN) / GND']
      ],
      steps: [],
      svg: lightWiringFrame('Smart Lighting & Fan — Hardware Wiring (Wokwi Verified)', 'ESP32-SL-001', `
        <!-- Wires routed cleanly behind/between PCBs -->
        <path d="M215,342 H88 V162" fill="none" stroke="#dc2626" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M215,342 H494 V123" fill="none" stroke="#dc2626" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M366,342 V257 H385" fill="none" stroke="#dc2626" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M366,257 V114 H385" fill="none" stroke="#dc2626" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M494,266 H484" fill="none" stroke="#dc2626" stroke-width="2.6"/>

        <path d="M215,308 H108 V162" fill="none" stroke="#111827" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M311,179 H604 V134" fill="none" stroke="#111827" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M604,179 V278" fill="none" stroke="#111827" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M358,179 V123 H385" fill="none" stroke="#111827" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M358,179 V266 H385" fill="none" stroke="#111827" stroke-width="2.6" stroke-linejoin="round"/>

        <path d="M98,162 V322 H215" fill="none" stroke="#eab308" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M215,274 H374 V132 H385" fill="none" stroke="#16a34a" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M215,286 H385 V275" fill="none" stroke="#2563eb" stroke-width="2.8" stroke-linejoin="round"/>

        <path d="M484,135 H566" fill="none" stroke="#f97316" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M612,135 H626 V122 H612" fill="none" stroke="#f97316" stroke-width="2.4" stroke-linejoin="round"/>

        <path d="M484,278 H566" fill="none" stroke="#06b6d4" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M612,278 H626 V265 H612" fill="none" stroke="#06b6d4" stroke-width="2.4" stroke-linejoin="round"/>

        <!-- PIR HC-SR501 Module (Top Left) -->
        <g transform="translate(56, 72)" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="84" height="76" rx="4" fill="#1e3a6e" stroke="#172554" stroke-width="1.2"/>
          <rect x="12" y="8" width="60" height="54" rx="4" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
          <circle cx="42" cy="35" r="24" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>
          <polygon points="42,15 58,25 58,45 42,55 26,45 26,25" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="0.8"/>
          <circle cx="6" cy="38" r="3" fill="#cbd5e1"/><circle cx="78" cy="38" r="3" fill="#cbd5e1"/>
          <text x="32" y="72" text-anchor="middle" fill="#ffffff" font-size="8" font-weight="800" font-family="monospace">+</text>
          <text x="42" y="72" text-anchor="middle" fill="#fde047" font-size="8" font-weight="800" font-family="monospace">D</text>
          <text x="52" y="72" text-anchor="middle" fill="#cbd5e1" font-size="8" font-weight="800" font-family="monospace">-</text>
          <line x1="32" y1="76" x2="32" y2="90" stroke="#9ca3af" stroke-width="2.2"/>
          <line x1="42" y1="76" x2="42" y2="90" stroke="#9ca3af" stroke-width="2.2"/>
          <line x1="52" y1="76" x2="52" y2="90" stroke="#9ca3af" stroke-width="2.2"/>
        </g>

        <!-- Realistic ESP32 DevKit -->
        ${wokwiEsp32(212, 130, [[7, 'IO 26', '#16a34a'], [8, 'IO 27', '#2563eb'], [11, 'IO 13', '#eab308'], [13, '5V', '#dc2626']], [[0, 'GND', '#111827']])}

        <!-- Two Realistic Red Relay Modules -->
        ${wokwiRelay(376, 92, 'BULB CH1', true)}
        ${wokwiRelay(376, 235, 'FAN CH2', true)}

        <!-- Bulb & Fan Resistors + LEDs -->
        ${wokwiResistor(566, 129)}
        ${wokwiLed(596, 86, '#facc15', '#fde047', '')}

        ${wokwiResistor(566, 272)}
        ${wokwiLed(596, 229, '#22d3ee', '#67e8f9', '')}

        <!-- Shopping & Budget Callout Badges -->
        ${wokwiPartBadge(98, 46, '1× PIR HC-SR501', 'Rs. 250')}
        ${wokwiPartBadge(263, 102, '1× ESP32 DevKit', 'Rs. 850')}
        ${wokwiPartBadge(433, 66, '2× 5V Relay (Module)', 'Rs. 420')}
        ${wokwiPartBadge(634, 58, '1× 5V LED Bulb', 'Rs. 150')}
        ${wokwiPartBadge(634, 200, '1× Mini 5V Fan', 'Rs. 200')}
        ${wokwiPartBadge(598, 354, '+ Breadboard & Jumpers', 'Rs. 450')}
      `, 'Total: Rs. 2,320')
    },
    kristina: {
      title: 'ESP32 Smart Door Access & Security System',
      owner: 'Kristina Baskota',
      scale: 'ESP32-SD-002',
      summary: 'RFID-RC522 card reader, Mobile App remote unlock, 4x4 Matrix Keypad, I2C 16x2 LCD, SG90 door lock servo, and piezo buzzer with 3-fail alarm.',
      pins: [
        ['RFID-RC522 (SPI 3.3V)', 'SDA 5 · SCK 18 · MOSI 23 · MISO 19'],
        ['16x2 LCD (I2C)', 'SDA 21 · SCL 22'],
        ['4x4 Matrix Keypad', 'GPIO 15 · 2 · 4 · 12'],
        ['SG90 Servo + Buzzer', 'GPIO 13 · GPIO 16']
      ],
      steps: [],
      svg: lightWiringFrame('Smart Door Access & Security — Hardware Wiring', 'ESP32-SD-002', `
        <!-- Wires -->
        <path d="M126,162 V198 H215" fill="none" stroke="#eab308" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M114,162 V210 H215" fill="none" stroke="#dc2626" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M138,162 V222 H215" fill="none" stroke="#111827" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M126,280 H215" fill="none" stroke="#7c3aed" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M311,198 H420 V112 H454" fill="none" stroke="#2563eb" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M311,222 H436 V126 H454" fill="none" stroke="#16a34a" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M311,254 H454" fill="none" stroke="#f97316" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M311,304 H424 V324 H478" fill="none" stroke="#dc2626" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M311,179 H406 V336 H478" fill="none" stroke="#111827" stroke-width="2.4" stroke-linejoin="round"/>

        <!-- RFID-RC522 Blue PCB (Top Left) -->
        <g transform="translate(52, 72)" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="108" height="80" rx="4" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1.2"/>
          <rect x="14" y="12" width="80" height="44" rx="4" fill="none" stroke="#bfdbfe" stroke-width="1.6"/>
          <rect x="22" y="19" width="64" height="30" rx="3" fill="none" stroke="#bfdbfe" stroke-width="1.2"/>
          <text x="54" y="38" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800" font-family="sans-serif">RFID-RC522</text>
          <text x="54" y="70" text-anchor="middle" fill="#fde047" font-size="7.5" font-weight="700" font-family="monospace">3.3V · SPI BUS</text>
          <line x1="62" y1="80" x2="62" y2="92" stroke="#9ca3af" stroke-width="2"/>
          <line x1="74" y1="80" x2="74" y2="92" stroke="#9ca3af" stroke-width="2"/>
          <line x1="86" y1="80" x2="86" y2="92" stroke="#9ca3af" stroke-width="2"/>
        </g>

        <!-- 4x4 Matrix Keypad (Bottom Left) -->
        <g transform="translate(46, 240)" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="84" height="104" rx="6" fill="#18181b" stroke="#3f3f46" stroke-width="1.2"/>
          <text x="42" y="14" text-anchor="middle" fill="#e2e8f0" font-size="8" font-weight="800" font-family="sans-serif">4x4 KEYPAD</text>
          <g fill="#2563eb">
            <rect x="8" y="21" width="14" height="14" rx="2"/><rect x="26" y="21" width="14" height="14" rx="2"/><rect x="44" y="21" width="14" height="14" rx="2"/>
            <rect x="8" y="39" width="14" height="14" rx="2"/><rect x="26" y="39" width="14" height="14" rx="2"/><rect x="44" y="39" width="14" height="14" rx="2"/>
            <rect x="8" y="57" width="14" height="14" rx="2"/><rect x="26" y="57" width="14" height="14" rx="2"/><rect x="44" y="57" width="14" height="14" rx="2"/>
            <rect x="8" y="75" width="14" height="14" rx="2"/><rect x="26" y="75" width="14" height="14" rx="2"/><rect x="44" y="75" width="14" height="14" rx="2"/>
          </g>
          <g fill="#dc2626">
            <rect x="62" y="21" width="14" height="14" rx="2"/><rect x="62" y="39" width="14" height="14" rx="2"/>
            <rect x="62" y="57" width="14" height="14" rx="2"/><rect x="62" y="75" width="14" height="14" rx="2"/>
          </g>
          <text x="42" y="99" text-anchor="middle" fill="#a78bfa" font-size="7" font-weight="700" font-family="monospace">PIN 1234</text>
        </g>

        <!-- Realistic ESP32 -->
        ${wokwiEsp32(212, 130, [[1, 'SPI', '#eab308'], [9, 'KEYPAD', '#7c3aed']], [[0, 'GND', '#111827'], [2, 'I2C', '#2563eb'], [7, 'IO 13', '#f97316'], [11, 'IO 16', '#dc2626']])}

        <!-- 16x2 I2C LCD Module (Top Right) -->
        <g transform="translate(454, 76)" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="218" height="80" rx="5" fill="#15803d" stroke="#14532d" stroke-width="1.4"/>
          <rect x="14" y="14" width="190" height="52" rx="3" fill="#1d4ed8" stroke="#0f172a" stroke-width="2"/>
          <text x="109" y="36" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700" font-family="monospace">SCAN RFID / PIN</text>
          <text x="109" y="54" text-anchor="middle" fill="#bae6fd" font-size="9.5" font-weight="700" font-family="monospace">DOOR: LOCKED</text>
        </g>

        <!-- SG90 Blue Servo Motor (Mid Right) -->
        <g transform="translate(454, 206)" filter="url(#pcbShadow)">
          <rect x="0" y="12" width="110" height="50" rx="5" fill="#2563eb" stroke="#1d4ed8" stroke-width="1.2"/>
          <rect x="10" y="4" width="90" height="10" rx="2" fill="#1d4ed8"/>
          <text x="55" y="41" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="800" font-family="sans-serif">SG90 SERVO</text>
          <rect x="96" y="29" width="66" height="14" rx="7" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.2"/>
          <circle cx="104" cy="36" r="5" fill="#cbd5e1" stroke="#475569" stroke-width="1"/>
        </g>

        <!-- Active Piezo Buzzer (Bottom Right) -->
        <g transform="translate(476, 304)" filter="url(#pcbShadow)">
          <circle cx="28" cy="28" r="24" fill="#18181b" stroke="#3f3f46" stroke-width="2"/>
          <circle cx="28" cy="28" r="7" fill="#cbd5e1"/>
          <text x="28" y="14" text-anchor="middle" fill="#ef4444" font-size="9" font-weight="800" font-family="monospace">+</text>
        </g>

        <!-- Shopping & Budget Callout Badges -->
        ${wokwiPartBadge(106, 46, '1× RFID-RC522 + Cards', 'Rs. 320')}
        ${wokwiPartBadge(94, 352, '1× 4x4 Keypad', 'Rs. 200')}
        ${wokwiPartBadge(263, 102, '1× ESP32 DevKit', 'Shared')}
        ${wokwiPartBadge(563, 50, '1× 16x2 I2C LCD', 'Rs. 450')}
        ${wokwiPartBadge(542, 180, '1× SG90 Lock Servo', 'Rs. 280')}
        ${wokwiPartBadge(606, 322, '1× 5V Piezo Buzzer', 'Rs. 120')}
      `, 'Parts: Rs. 1,370')
    },
    babin: {
      title: 'Automated Vehicle Gate Prototype',
      owner: 'Babin Maden',
      scale: 'ESP32-AG-003',
      summary: 'HC-SR04 ultrasonic sensor detects approaching vehicles outside the gate, MG995 servo lifts the gate arm, and IR sensor confirms clear exit before closing.',
      pins: [
        ['HC-SR04 TRIG / ECHO', 'GPIO 12 / GPIO 14'],
        ['IR Exit Obstacle Sensor', 'GPIO 33'],
        ['MG995 Gate Servo Signal', 'GPIO 25'],
        ['5V 2A Power Supply', 'Direct to Servo + Common GND']
      ],
      steps: [],
      svg: lightWiringFrame('Automated Vehicle Gate — Hardware Wiring', 'ESP32-AG-003', `
        <!-- Wires -->
        <path d="M98,150 V212 H215" fill="none" stroke="#eab308" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M112,150 V224 H215" fill="none" stroke="#f59e0b" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M84,150 V342 H215" fill="none" stroke="#dc2626" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M126,150 V320 H215" fill="none" stroke="#111827" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M126,284 H215" fill="none" stroke="#16a34a" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M311,236 H458 V142" fill="none" stroke="#f97316" stroke-width="3" stroke-linejoin="round"/>
        <path d="M530,276 V182" fill="none" stroke="#dc2626" stroke-width="3"/>
        <path d="M311,179 H428 V310 H470" fill="none" stroke="#111827" stroke-width="2.6" stroke-linejoin="round"/>

        <!-- HC-SR04 Ultrasonic Sensor PCB (Top Left) -->
        <g transform="translate(44, 74)" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="122" height="62" rx="4" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1.2"/>
          <circle cx="32" cy="31" r="21" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>
          <circle cx="32" cy="31" r="14" fill="#94a3b8"/>
          <circle cx="90" cy="31" r="21" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>
          <circle cx="90" cy="31" r="14" fill="#94a3b8"/>
          <line x1="40" y1="62" x2="40" y2="76" stroke="#9ca3af" stroke-width="2"/>
          <line x1="54" y1="62" x2="54" y2="76" stroke="#9ca3af" stroke-width="2"/>
          <line x1="68" y1="62" x2="68" y2="76" stroke="#9ca3af" stroke-width="2"/>
          <line x1="82" y1="62" x2="82" y2="76" stroke="#9ca3af" stroke-width="2"/>
        </g>

        <!-- IR Obstacle Sensor PCB (Bottom Left) -->
        <g transform="translate(46, 258)" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="96" height="52" rx="4" fill="#0369a1" stroke="#0c4a6e" stroke-width="1.2"/>
          <circle cx="16" cy="18" r="6" fill="#f8fafc" stroke="#94a3b8" stroke-width="1"/>
          <circle cx="16" cy="34" r="6" fill="#18181b" stroke="#475569" stroke-width="1"/>
          <rect x="38" y="14" width="20" height="20" rx="2" fill="#2563eb" stroke="#93c5fd" stroke-width="1"/>
          <circle cx="48" cy="24" r="5" fill="#e2e8f0"/>
          <text x="48" y="46" text-anchor="middle" fill="#ffffff" font-size="7.5" font-weight="800" font-family="monospace">IR SAFETY</text>
        </g>

        <!-- Realistic ESP32 -->
        ${wokwiEsp32(212, 130, [[2, 'IO 12', '#eab308'], [3, 'IO 14', '#f59e0b'], [9, 'IO 33', '#16a34a'], [13, '5V', '#dc2626']], [[0, 'GND', '#111827'], [5, 'IO 25', '#f97316']])}

        <!-- MG995 High-Torque Black Servo + Boom Arm (Top Right) -->
        <g transform="translate(454, 84)" filter="url(#pcbShadow)">
          <rect x="0" y="14" width="128" height="84" rx="6" fill="#18181b" stroke="#3f3f46" stroke-width="1.5"/>
          <rect x="14" y="28" width="100" height="30" rx="3" fill="#27272a" stroke="#52525b" stroke-width="1"/>
          <text x="64" y="47" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="800" font-family="sans-serif">MG995 SERVO</text>
          <line x1="112" y1="36" x2="232" y2="6" stroke="#dc2626" stroke-width="10" stroke-linecap="round"/>
          <line x1="112" y1="36" x2="232" y2="6" stroke="#ffffff" stroke-width="10" stroke-dasharray="12 12" stroke-linecap="round"/>
          <circle cx="112" cy="36" r="8" fill="#eab308" stroke="#18181b" stroke-width="2"/>
          <text x="64" y="84" text-anchor="middle" fill="#fdba74" font-size="8" font-weight="700" font-family="monospace">PWM GPIO 25 · 0°–90°</text>
        </g>

        <!-- External 5V 2A Power Supply Brick (Bottom Right) -->
        <g transform="translate(470, 274)" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="166" height="68" rx="6" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
          <rect x="10" y="10" width="146" height="48" rx="4" fill="#1e293b"/>
          <text x="83" y="31" text-anchor="middle" fill="#4ade80" font-size="12" font-weight="800" font-family="monospace">5V 2A ADAPTER</text>
          <text x="83" y="47" text-anchor="middle" fill="#cbd5e1" font-size="8.5" font-weight="700" font-family="sans-serif">Dedicated Servo Power + GND</text>
        </g>

        <!-- Shopping & Budget Callout Badges -->
        ${wokwiPartBadge(105, 48, '1× HC-SR04 Ultrasonic', 'Rs. 220')}
        ${wokwiPartBadge(98, 232, '1× IR Obstacle Sensor', 'Rs. 150')}
        ${wokwiPartBadge(263, 102, '1× ESP32 DevKit', 'Shared')}
        ${wokwiPartBadge(520, 62, '1× MG995 Gate Servo', 'Rs. 550')}
        ${wokwiPartBadge(553, 348, '1× 5V 2A Adapter', 'Rs. 350')}
      `, 'Total: Rs. 1,270')
    },
    manita: {
      title: 'Electricity Monitoring Prototype',
      owner: 'Manita Dhakal',
      scale: 'ESP32-EM-004',
      summary: 'ZMPT101B voltage sensor + ACS712 current sensor feed ESP32 ADC pins; 1-CH Safety Relay cuts off overload while Wi-Fi streams live NEA bill estimates.',
      pins: [
        ['ZMPT101B Voltage OUT', 'GPIO 34 (ADC1)'],
        ['ACS712 Current OUT', 'GPIO 35 (ADC1)'],
        ['1-CH Cutoff Relay IN', 'GPIO 32'],
        ['Sensor Power', '5V / GND (insulated box)']
      ],
      steps: [],
      svg: lightWiringFrame('Electricity Monitoring — Hardware Wiring', 'ESP32-EM-004', `
        <!-- Wires -->
        <path d="M148,118 H186 V206 H215" fill="none" stroke="#eab308" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M148,284 H215" fill="none" stroke="#16a34a" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M112,154 V342 H215" fill="none" stroke="#dc2626" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M124,154 V320 H215" fill="none" stroke="#111827" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M311,222 H374 V134 H394" fill="none" stroke="#f97316" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M311,179 H364 V125 H394" fill="none" stroke="#111827" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M311,342 H352 V116 H394" fill="none" stroke="#dc2626" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M500,136 H584 V246" fill="none" stroke="#dc2626" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M500,124 H638 V246" fill="none" stroke="#2563eb" stroke-width="2.6" stroke-linejoin="round"/>

        <!-- ZMPT101B Blue PCB (Top Left) -->
        <g transform="translate(42, 78)" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="112" height="76" rx="4" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1.2"/>
          <rect x="12" y="14" width="38" height="38" rx="3" fill="#0284c7" stroke="#bae6fd" stroke-width="1"/>
          <text x="31" y="37" text-anchor="middle" fill="#ffffff" font-size="7.5" font-weight="800" font-family="sans-serif">XFMR</text>
          <rect x="64" y="18" width="22" height="22" rx="2" fill="#2563eb" stroke="#93c5fd" stroke-width="1"/>
          <circle cx="75" cy="29" r="5" fill="#eab308"/>
          <text x="56" y="67" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="800" font-family="monospace">ZMPT101B AC</text>
        </g>

        <!-- ACS712 20A Blue PCB (Bottom Left) -->
        <g transform="translate(42, 250)" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="112" height="68" rx="4" fill="#0284c7" stroke="#0369a1" stroke-width="1.2"/>
          <rect x="10" y="14" width="26" height="40" rx="2" fill="#16a34a" stroke="#14532d" stroke-width="1"/>
          <circle cx="23" cy="25" r="4" fill="#cbd5e1"/><circle cx="23" cy="43" r="4" fill="#cbd5e1"/>
          <rect x="52" y="22" width="26" height="22" rx="2" fill="#18181b"/>
          <text x="65" y="58" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="800" font-family="monospace">ACS712 20A</text>
        </g>

        <!-- Realistic ESP32 -->
        ${wokwiEsp32(212, 130, [[2, 'IO 34', '#eab308'], [9, 'IO 35', '#16a34a'], [13, '5V', '#dc2626']], [[0, 'GND', '#111827'], [4, 'IO 32', '#f97316']])}

        <!-- 1-CH Cutoff Relay (Top Right) -->
        ${wokwiRelay(394, 94, 'CUTOFF', true)}

        <!-- Enclosed Test Load & NEA Meter Box (Bottom Right) -->
        <g transform="translate(486, 246)" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="196" height="92" rx="8" fill="#ffffff" stroke="#f59e0b" stroke-width="2"/>
          <rect x="12" y="12" width="172" height="40" rx="5" fill="#0f172a"/>
          <text x="98" y="30" text-anchor="middle" fill="#4ade80" font-size="11.5" font-weight="800" font-family="monospace">228V · 1.84A · 420W</text>
          <text x="98" y="45" text-anchor="middle" fill="#94a3b8" font-size="8.5" font-weight="700" font-family="monospace">NEA LIVE BILL MONITOR</text>
          <text x="98" y="72" text-anchor="middle" fill="#b45309" font-size="9.5" font-weight="800" font-family="sans-serif">ENCLOSED TEST LOAD</text>
          <text x="98" y="85" text-anchor="middle" fill="#dc2626" font-size="8" font-weight="700" font-family="sans-serif">Insulated Acrylic Box Required</text>
        </g>

        <!-- Shopping & Budget Callout Badges -->
        ${wokwiPartBadge(102, 52, '1× ZMPT101B Sensor', 'Rs. 450')}
        ${wokwiPartBadge(102, 224, '1× ACS712 20A Sensor', 'Rs. 400')}
        ${wokwiPartBadge(263, 102, '1× ESP32 DevKit', 'Shared')}
        ${wokwiPartBadge(451, 68, '1× 1-CH 5V Relay', 'Rs. 150')}
        ${wokwiPartBadge(584, 346, 'Terminals & AC Wires', 'Rs. 180')}
      `, 'Total: Rs. 1,180')
    },
    yujal: {
      title: 'Fire & Smoke Detection Prototype',
      owner: 'Yujal Poudel',
      scale: 'ESP32-FD-005',
      summary: 'Ceiling-mounted MQ-2 sensor detects smoke/LPG gas, triggers loud 5V buzzer + red warning LED, sends mobile fire alert, and signals Smart Door to unlock.',
      pins: [
        ['MQ-2 Smoke Sensor AO', 'GPIO 36 (VP / ADC)'],
        ['Active 5V Buzzer', 'GPIO 16'],
        ['Red Fire Warning LED', 'GPIO 17 (with 220Ω)'],
        ['Green Safe Status LED', 'GPIO 4 (with 220Ω)']
      ],
      steps: [],
      svg: lightWiringFrame('Fire & Smoke Detection — Hardware Wiring', 'ESP32-FD-005', `
        <!-- Wires -->
        <path d="M104,160 V212 H215" fill="none" stroke="#eab308" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M88,160 V342 H215" fill="none" stroke="#dc2626" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M120,160 V318 H215" fill="none" stroke="#111827" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M132,298 H215" fill="none" stroke="#dc2626" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M311,179 H604 V288" fill="none" stroke="#111827" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M498,179 V152" fill="none" stroke="#111827" stroke-width="2.4"/>
        <path d="M311,214 H478 V152" fill="none" stroke="#dc2626" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M311,246 H554" fill="none" stroke="#f97316" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M311,290 H554" fill="none" stroke="#16a34a" stroke-width="2.8" stroke-linejoin="round"/>

        <!-- MQ-2 Gas & Smoke Sensor PCB (Top Left) -->
        <g transform="translate(50, 72)" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="108" height="78" rx="4" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1.2"/>
          <circle cx="54" cy="36" r="25" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>
          <circle cx="54" cy="36" r="18" fill="#94a3b8" stroke="#64748b" stroke-width="1" stroke-dasharray="2 2"/>
          <text x="54" y="40" text-anchor="middle" fill="#0f172a" font-size="10" font-weight="800" font-family="monospace">MQ-2</text>
          <line x1="38" y1="78" x2="38" y2="90" stroke="#9ca3af" stroke-width="2.2"/>
          <line x1="54" y1="78" x2="54" y2="90" stroke="#9ca3af" stroke-width="2.2"/>
          <line x1="70" y1="78" x2="70" y2="90" stroke="#9ca3af" stroke-width="2.2"/>
        </g>

        <!-- 9V Backup Battery (Bottom Left) -->
        <g transform="translate(52, 248)" filter="url(#pcbShadow)">
          <rect x="0" y="10" width="82" height="86" rx="5" fill="#18181b" stroke="#3f3f46" stroke-width="1.4"/>
          <rect x="0" y="10" width="82" height="26" rx="4" fill="#d97706"/>
          <rect x="18" y="2" width="14" height="10" rx="2" fill="#cbd5e1"/>
          <rect x="50" y="2" width="14" height="10" rx="2" fill="#cbd5e1"/>
          <text x="41" y="27" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="800" font-family="sans-serif">9V</text>
          <text x="41" y="61" text-anchor="middle" fill="#fde047" font-size="9.5" font-weight="800" font-family="sans-serif">BACKUP</text>
          <text x="41" y="77" text-anchor="middle" fill="#94a3b8" font-size="7.5" font-weight="700" font-family="monospace">FAIL-SAFE</text>
        </g>

        <!-- Realistic ESP32 -->
        ${wokwiEsp32(212, 130, [[2, 'IO 36', '#eab308'], [13, '5V', '#dc2626']], [[0, 'GND', '#111827'], [3, 'IO 16', '#dc2626'], [6, 'IO 17', '#f97316'], [10, 'IO 4', '#16a34a']])}

        <!-- Active 5V Piezo Buzzer (Top Right) -->
        <g transform="translate(454, 78)" filter="url(#pcbShadow)">
          <circle cx="34" cy="34" r="28" fill="#18181b" stroke="#ef4444" stroke-width="2.5"/>
          <circle cx="34" cy="34" r="8" fill="#e2e8f0"/>
          <text x="34" y="17" text-anchor="middle" fill="#ef4444" font-size="10" font-weight="800" font-family="monospace">+</text>
          <line x1="24" y1="62" x2="24" y2="74" stroke="#9ca3af" stroke-width="2.4"/>
          <line x1="44" y1="62" x2="44" y2="74" stroke="#9ca3af" stroke-width="2.4"/>
        </g>

        <!-- Red Fire LED + 220R -->
        ${wokwiResistor(554, 240)}
        ${wokwiLed(596, 198, '#ef4444', '#fca5a5', 'FIRE')}

        <!-- Green Safe LED + 220R -->
        ${wokwiResistor(554, 284)}
        ${wokwiLed(596, 294, '#22c55e', '#86efac', 'SAFE')}

        <!-- Shopping & Budget Callout Badges -->
        ${wokwiPartBadge(104, 46, '1× MQ-2 Smoke/LPG', 'Rs. 350')}
        ${wokwiPartBadge(98, 352, '1× 9V Battery + Clip', 'Rs. 150')}
        ${wokwiPartBadge(263, 102, '1× ESP32 DevKit', 'Shared')}
        ${wokwiPartBadge(488, 52, '1× Active 5V Buzzer', 'Rs. 120')}
        ${wokwiPartBadge(612, 352, 'LEDs + 220Ω Pack', 'Rs. 150')}
      `, 'Total: Rs. 770')
    }
  };

  const COMPONENT_INFO = {
    esp1: { name: 'ESP32 #1 DevKit (Indoor Hub)', price: 'Rs. 850', owner: 'John · Kristina · Yujal', pins: 'Wi-Fi Core · 30/38-pin', work: 'Main indoor brain with built-in Wi-Fi. Reads PIR motion, RFID/Keypad, and MQ-2 smoke sensor, then controls Bulb, Fan, Door Servo, LCD, and Fire Alarm — and syncs live with the Mobile App.' },
    esp2: { name: 'ESP32 #2 DevKit (Gate & Power Hub)', price: 'Rs. 850', owner: 'Babin · Manita', pins: 'Wi-Fi Core · ADC1 + PWM', work: 'Outdoor & power brain with built-in Wi-Fi. Measures approaching car distance, lifts the MG995 gate, reads live AC Voltage & Current, calculates NEA monthly bills, and trips the safety relay on overload.' },
    pir: { name: 'PIR Motion Sensor (HC-SR501)', price: 'Rs. 250', owner: 'John — Smart Lighting', pins: 'OUT → GPIO 13 · 5V / GND', work: 'Detects human body heat (infrared) when someone enters the room and sends a HIGH signal to ESP32 to automatically turn the LED Bulb ON.' },
    relay4: { name: '4-Channel 5V Relay Module', price: 'Rs. 420', owner: 'John — Smart Lighting', pins: 'IN1 → IO 26 · IN2 → IO 27 · 5V / GND', work: 'Electrically isolated switch board. ESP32 uses tiny 3.3V signals to safely switch CH1 (5V LED Bulb) and CH2 (5V Mini Fan) ON and OFF independently.' },
    bulb: { name: '5V LED Bulb (Prototype Load)', price: 'Rs. 150', owner: 'John — Smart Lighting', pins: 'Relay CH1 COM / NO → 5V', work: 'Room lighting load. Turns ON automatically when PIR detects motion, auto-OFF after inactivity, and can also be manually toggled from the Mobile App.' },
    fan: { name: 'Mini 5V DC Fan', price: 'Rs. 200', owner: 'John — Smart Lighting', pins: 'Relay CH2 COM / NO → 5V', work: 'Room ventilation fan. Controlled strictly from the Mobile App (never auto-runs on PIR motion) so users can toggle cooling whenever needed.' },
    mq2: { name: 'MQ-2 Smoke & LPG Gas Sensor', price: 'Rs. 350', owner: 'Yujal — Fire Detection', pins: 'AO → GPIO 36 (ADC) · 5V / GND', work: 'Mounted on the kitchen ceiling. Continuously measures smoke & LPG gas concentration (PPM) and triggers the fire emergency when levels pass the safe threshold.' },
    bat9v: { name: '9V Backup Battery + Clip', price: 'Rs. 150', owner: 'Yujal — Fire Detection', pins: 'Fail-Safe Backup Power', work: 'Keeps the Fire & Smoke alarm powered even if main household electricity fails during a fire emergency.' },
    rfid: { name: 'RFID-RC522 Card Reader', price: 'Rs. 320', owner: 'Kristina — Smart Door', pins: 'SPI: 5, 18, 19, 23 · 3.3V ONLY!', work: 'Scans authorized RFID key cards/fobs wirelessly to unlock the Smart Door instantly and auto-lock when the card is removed.' },
    lcd: { name: '16x2 I2C LCD Display', price: 'Rs. 450', owner: 'Kristina — Smart Door', pins: 'I2C: SDA 21 · SCL 22 · 5V / GND', work: 'Displays real-time door prompts and security messages at the entrance (e.g. "SCAN RFID / PIN", "ACCESS GRANTED", or "LOCKOUT ALARM!").' },
    keypad: { name: '4x4 Matrix Keypad', price: 'Rs. 200', owner: 'Kristina — Smart Door', pins: 'I2C PCF8574 / GPIO Bus', work: 'Lets residents unlock the door by entering a 4-digit PIN (1234). After 3 wrong PIN attempts, it locks out and sounds the alarm buzzer.' },
    sg90: { name: 'SG90 Door Lock Servo Motor', price: 'Rs. 280', owner: 'Kristina — Smart Door', pins: 'PWM → GPIO 15 · 5V 2A + GND', work: 'Physical door latch actuator. Rotates 90° to unlock the door on valid RFID/PIN/App command or Fire Emergency, and returns to 0° to lock.' },
    buzzer: { name: 'Active 5V Piezo Buzzer', price: 'Rs. 120', owner: 'Yujal (Fire) & Kristina (Door)', pins: 'Signal → GPIO 16 · GND', work: 'Produces a loud audible alarm beep whenever Yujal’s MQ-2 detects smoke/gas OR when Kristina’s Smart Door gets 3 wrong PIN attempts.' },
    leds: { name: 'Red / Green Status LEDs + 220Ω', price: 'Rs. 150', owner: 'Yujal — Fire Detection', pins: 'Red IO 17 · Green IO 4 + 220Ω', work: 'Visual safety indicators: Green LED stays ON in normal safe air; Red LED flashes rapidly during a fire or gas leak.' },
    hcsr04: { name: 'HC-SR04 Ultrasonic Sensor', price: 'Rs. 220', owner: 'Babin — Automated Gate', pins: 'TRIG IO 12 · ECHO IO 14 · 5V / GND', work: 'Measures exact distance (in cm) to an approaching vehicle on the driveway. When a car comes within 15 cm, ESP32 #2 opens the gate.' },
    ir: { name: 'IR Obstacle / Exit Sensor', price: 'Rs. 150', owner: 'Babin — Automated Gate', pins: 'OUT → GPIO 33 · 3.3V/5V / GND', work: 'Safety sensor placed just past the gate. Detects when the vehicle has safely cleared the boom barrier before auto-closing the gate.' },
    mg995: { name: 'MG995 High-Torque Gate Servo', price: 'Rs. 550', owner: 'Babin — Automated Gate', pins: 'PWM → GPIO 25 · 5V 2A + GND', work: 'Heavy-duty metal-gear servo that physically lifts and lowers the red/white compound boom gate arm smoothly between 0° (Closed) and 90° (Open).' },
    psu5v: { name: '5V 2A External Power Adapter', price: 'Rs. 350', owner: 'Babin — Shared Servo Power', pins: 'Direct to Servos + Common GND', work: 'Supplies dedicated high current for the MG995 & SG90 servos so the ESP32 never resets (browns out) when motors move. Must share GND with ESP32.' },
    zmpt: { name: 'ZMPT101B AC Voltage Sensor', price: 'Rs. 450', owner: 'Manita — Electricity Monitor', pins: 'OUT → GPIO 34 (ADC1) · 5V / GND', work: 'Safely steps down and measures live AC mains RMS voltage (~228V) so ESP32 #2 can monitor grid stability and compute real power (P = V × I).' },
    acs712: { name: 'ACS712 20A Current Sensor', price: 'Rs. 400', owner: 'Manita — Electricity Monitor', pins: 'OUT → GPIO 35 (ADC1) · 5V / GND', work: 'Wired in series with home appliances. Measures live current draw (Amps) using Hall-effect sensing to calculate Watts, kWh, and NEA monthly bill estimates.' },
    relay1: { name: '1-Channel 5V Safety Cutoff Relay', price: 'Rs. 150', owner: 'Manita — Electricity Monitor', pins: 'IN → GPIO 32 · 5V / GND', work: 'Automatic overload protector. Instantly cuts power to the appliance circuit if total load exceeds the 1800W safety limit and alerts the user’s phone.' },
    acbox: { name: 'Insulated AC Test Load Box', price: 'Rs. 180', owner: 'Manita — Electricity Monitor', pins: 'Terminal Blocks + AC Wires', work: 'Closed acrylic/plastic safety enclosure housing the terminal blocks and AC wiring so nobody can accidentally touch live wires during demos.' }
  };

  let selectedWiringComp = 'esp1';

  function buildAllCombinedWokwiSvg(filter = 'all') {
    const dim = ids => (filter === 'all' || ids.includes(filter) ? 1 : 0.14);
    const totalStr = appState
      ? formatNPR(appState.members.reduce((s, m) => s + m.items.reduce((a, i) => a + (Number(i.price) || 0), 0), 0))
      : 'Rs. 8,140';
    const showHub1 = filter === 'all' || ['hub1', 'john', 'kristina', 'yujal'].includes(filter);
    const showHub2 = filter === 'all' || ['hub2', 'babin', 'manita'].includes(filter);

    const defs = `
      <defs>
        <linearGradient id="espShield" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#94a3b8"/>
          <stop offset="50%" stop-color="#64748b"/>
          <stop offset="100%" stop-color="#475569"/>
        </linearGradient>
        <filter id="pcbShadow" x="-12%" y="-12%" width="128%" height="128%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#0f172a" flood-opacity="0.16"/>
        </filter>
        <filter id="ledGlow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="2.5" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
    `;

    const hub1H = 420;
    const hub2H = 380;
    const gapH = showHub1 && showHub2 ? 36 : 0;
    const headerH = 48;
    const footerH = 42;
    const totalH = headerH + (showHub1 ? hub1H : 0) + gapH + (showHub2 ? hub2H : 0) + footerH;
    const hub2Y = headerH + (showHub1 ? hub1H + gapH : 0);
    const footerY = totalH - 34;

    const hub1Svg = showHub1 ? `
      <g transform="translate(0, ${headerH})">
        <rect x="18" y="10" width="1004" height="400" rx="14" fill="#edf0f3" stroke="#cbd5e1" stroke-width="1.3"/>
        <text x="34" y="34" fill="#1e3a8a" font-size="12" font-weight="800" font-family="sans-serif">HUB #1 — ESP32 INDOOR (John Lighting &amp; Fan + Kristina Smart Door + Yujal Fire Detection)</text>

        <!-- Hub #1 Clean Spacious 90° Jumper Wires -->
        <g fill="none" stroke-width="2.8" stroke-linejoin="round">
          <!-- John PIR -> IO 13, 5V, GND -->
          <path d="M98,170 V252 H462" stroke="#eab308" opacity="${dim(['hub1','john'])}"/>
          <path d="M84,170 V386 H462" stroke="#dc2626" opacity="${dim(['hub1','john'])}"/>
          <path d="M112,170 V372 H462" stroke="#111827" opacity="${dim(['hub1','john'])}"/>
          <!-- John Relay -> IO 26 & IO 27 + Bulb & Fan -->
          <path d="M300,156 H414 V206 H462" stroke="#16a34a" opacity="${dim(['hub1','john'])}"/>
          <path d="M300,170 H424 V222 H462" stroke="#2563eb" opacity="${dim(['hub1','john'])}"/>
          <path d="M300,136 H344 V116 H368" stroke="#f97316" opacity="${dim(['hub1','john'])}"/>
          <path d="M300,148 H354 V212 H368" stroke="#06b6d4" opacity="${dim(['hub1','john'])}"/>
          <!-- Yujal MQ-2 -> IO 36 + 9V Backup -> 5V/VIN -->
          <path d="M150,334 H432 V298 H462" stroke="#eab308" opacity="${dim(['hub1','yujal'])}"/>
          <path d="M270,336 H444 V358 H462" stroke="#dc2626" opacity="${dim(['hub1','yujal'])}"/>
          <path d="M270,350 H436 V372 H462" stroke="#111827" opacity="${dim(['hub1','yujal'])}"/>
          <!-- Kristina RFID -> SPI (3.3V) -->
          <path d="M560,180 H646 V126 H692" stroke="#2563eb" opacity="${dim(['hub1','kristina'])}"/>
          <!-- Kristina 16x2 I2C LCD + Keypad -> I2C 21/22 -->
          <path d="M560,204 H660 V222 H692" stroke="#7c3aed" opacity="${dim(['hub1','kristina'])}"/>
          <path d="M660,204 V180 H914 V162" stroke="#7c3aed" opacity="${dim(['hub1','kristina'])}"/>
          <!-- Kristina SG90 Servo -> IO 15 -->
          <path d="M560,250 H646 V324 H692" stroke="#f97316" opacity="${dim(['hub1','kristina'])}"/>
          <!-- Yujal & Kristina Buzzer (IO 16) + Red Fire LED (IO 17) + Green Safe LED (IO 4) -->
          <path d="M560,294 H632 V360 H856" stroke="#dc2626" opacity="${dim(['hub1','kristina','yujal'])}"/>
          <path d="M560,310 H620 V382 H936 V330" stroke="#f97316" opacity="${dim(['hub1','yujal'])}"/>
          <path d="M560,326 H608 V394 H948 V352" stroke="#16a34a" opacity="${dim(['hub1','yujal'])}"/>
        </g>

        <!-- JOHN: Realistic PIR HC-SR501 -->
        <g data-comp="pir" class="w-click" transform="translate(54, 92)" opacity="${dim(['hub1','john'])}" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="84" height="72" rx="5" fill="#1e3a6e" stroke="#172554" stroke-width="1.2"/>
          <rect x="11" y="8" width="62" height="50" rx="4" fill="#f8fafc" stroke="#cbd5e1"/>
          <circle cx="42" cy="33" r="22" fill="#ffffff" stroke="#cbd5e1"/>
          <polygon points="42,15 56,24 56,42 42,51 28,42 28,24" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="0.9"/>
          <line x1="30" y1="72" x2="30" y2="82" stroke="#9ca3af" stroke-width="2.2"/><line x1="44" y1="72" x2="44" y2="82" stroke="#9ca3af" stroke-width="2.2"/><line x1="58" y1="72" x2="58" y2="82" stroke="#9ca3af" stroke-width="2.2"/>
        </g>
        <!-- JOHN: Red 4-CH Relay + Bulb & Fan LEDs (clean spacing, zero overlap) -->
        <g data-comp="relay4" class="w-click" opacity="${dim(['hub1','john'])}">
          ${wokwiRelay(186, 114, 'BULB + FAN', true)}
        </g>
        <g data-comp="bulb" class="w-click" opacity="${dim(['hub1','john'])}">
          ${wokwiLed(368, 86, '#facc15', '#fde047', '')}
          <text x="380" y="148" text-anchor="middle" fill="#854d0e" font-size="9.5" font-weight="800" font-family="sans-serif">5V BULB</text>
        </g>
        <g data-comp="fan" class="w-click" opacity="${dim(['hub1','john'])}">
          ${wokwiLed(368, 178, '#22d3ee', '#67e8f9', '')}
          <text x="380" y="240" text-anchor="middle" fill="#0e7490" font-size="9.5" font-weight="800" font-family="sans-serif">5V FAN</text>
        </g>
        <!-- YUJAL: MQ-2 Smoke/LPG + 9V Backup Battery -->
        <g data-comp="mq2" class="w-click" transform="translate(54, 294)" opacity="${dim(['hub1','yujal'])}" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="96" height="72" rx="5" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1.2"/>
          <circle cx="48" cy="36" r="24" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>
          <text x="48" y="40" text-anchor="middle" fill="#0f172a" font-size="10" font-weight="800" font-family="monospace">MQ-2</text>
        </g>
        <g data-comp="bat9v" class="w-click" transform="translate(194, 298)" opacity="${dim(['hub1','yujal'])}" filter="url(#pcbShadow)">
          <rect x="0" y="6" width="76" height="68" rx="5" fill="#18181b" stroke="#3f3f46" stroke-width="1.2"/>
          <rect x="0" y="6" width="76" height="22" rx="4" fill="#d97706"/>
          <text x="38" y="21" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="800" font-family="sans-serif">9V BACKUP</text>
          <text x="38" y="52" text-anchor="middle" fill="#fde047" font-size="8.5" font-weight="700" font-family="monospace">FAIL-SAFE</text>
        </g>

        <!-- HUB #1: Realistic ESP32 DevKit -->
        <g data-comp="esp1" class="w-click" opacity="${dim(['hub1','john','kristina','yujal'])}">
          ${wokwiEsp32(460, 146, [[5, 'IO 26', '#16a34a'], [6, 'IO 27', '#2563eb'], [9, 'IO 13', '#eab308'], [13, 'IO 36', '#dc2626']], [[3, 'SPI', '#2563eb'], [5, 'I2C', '#7c3aed'], [9, 'IO 15', '#f97316'], [13, 'IO 16', '#dc2626']])}
        </g>

        <!-- KRISTINA: RFID-RC522 + 16x2 I2C LCD + 4x4 Keypad + SG90 Servo -->
        <g data-comp="rfid" class="w-click" transform="translate(692, 92)" opacity="${dim(['hub1','kristina'])}" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="106" height="70" rx="5" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1.2"/>
          <rect x="13" y="10" width="80" height="38" rx="3" fill="none" stroke="#bfdbfe" stroke-width="1.5"/>
          <text x="53" y="33" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800" font-family="sans-serif">RFID-RC522</text>
          <text x="53" y="61" text-anchor="middle" fill="#fde047" font-size="7.8" font-weight="700" font-family="monospace">3.3V SPI ONLY</text>
        </g>
        <g data-comp="lcd" class="w-click" transform="translate(822, 92)" opacity="${dim(['hub1','kristina'])}" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="184" height="70" rx="5" fill="#15803d" stroke="#14532d" stroke-width="1.2"/>
          <rect x="11" y="11" width="162" height="48" rx="3" fill="#1d4ed8" stroke="#0f172a" stroke-width="1.8"/>
          <text x="92" y="32" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700" font-family="monospace">16x2 I2C LCD</text>
          <text x="92" y="48" text-anchor="middle" fill="#bae6fd" font-size="8.5" font-weight="700" font-family="monospace">SDA 21 · SCL 22</text>
        </g>
        <g data-comp="keypad" class="w-click" transform="translate(692, 200)" opacity="${dim(['hub1','kristina'])}" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="106" height="50" rx="5" fill="#18181b" stroke="#52525b" stroke-width="1.2"/>
          <text x="53" y="21" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800" font-family="sans-serif">4x4 KEYPAD</text>
          <text x="53" y="38" text-anchor="middle" fill="#a78bfa" font-size="8" font-weight="700" font-family="monospace">PIN 1234</text>
        </g>
        <g data-comp="sg90" class="w-click" transform="translate(692, 304)" opacity="${dim(['hub1','kristina'])}" filter="url(#pcbShadow)">
          <rect x="0" y="6" width="104" height="46" rx="5" fill="#2563eb" stroke="#1d4ed8" stroke-width="1.2"/>
          <text x="52" y="33" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="800" font-family="sans-serif">SG90 SERVO</text>
          <rect x="92" y="23" width="46" height="12" rx="6" fill="#f8fafc" stroke="#94a3b8"/>
        </g>
        <!-- YUJAL & KRISTINA: 5V Loud Buzzer + Red/Green LEDs -->
        <g data-comp="buzzer" class="w-click" transform="translate(856, 304)" opacity="${dim(['hub1','kristina','yujal'])}" filter="url(#pcbShadow)">
          <circle cx="28" cy="28" r="25" fill="#18181b" stroke="#ef4444" stroke-width="2.5"/>
          <circle cx="28" cy="28" r="7" fill="#e2e8f0"/>
          <text x="28" y="14" text-anchor="middle" fill="#ef4444" font-size="9" font-weight="800" font-family="monospace">+</text>
        </g>
        <g data-comp="leds" class="w-click" transform="translate(920, 304)" opacity="${dim(['hub1','yujal'])}" filter="url(#pcbShadow)">
          <circle cx="16" cy="18" r="9" fill="#ef4444" stroke="#7f1d1d"/>
          <circle cx="16" cy="40" r="9" fill="#22c55e" stroke="#14532d"/>
          <text x="46" y="22" fill="#991b1b" font-size="8.5" font-weight="800" font-family="monospace">IO17</text>
          <text x="46" y="44" fill="#166534" font-size="8.5" font-weight="800" font-family="monospace">IO4</text>
        </g>

        <!-- Hub #1 Clean Price Callout Badges -->
        <g opacity="${dim(['hub1','john','kristina','yujal'])}">
          ${wokwiPartBadge(511, 114, 'ESP32 #1 Indoor', 'Rs. 850')}
        </g>
        <g opacity="${dim(['hub1','john'])}">
          ${wokwiPartBadge(96, 62, '1× PIR HC-SR501', 'Rs. 250')}
          ${wokwiPartBadge(243, 84, '1× 4-CH Relay', 'Rs. 420')}
        </g>
        <g opacity="${dim(['hub1','kristina'])}">
          ${wokwiPartBadge(745, 62, 'RFID-RC522', 'Rs. 320')}
          ${wokwiPartBadge(914, 62, '16x2 I2C LCD', 'Rs. 450')}
          ${wokwiPartBadge(745, 174, '4x4 Keypad', 'Rs. 200')}
          ${wokwiPartBadge(745, 276, 'SG90 Lock Servo', 'Rs. 280')}
        </g>
        <g opacity="${dim(['hub1','kristina','yujal'])}">
          ${wokwiPartBadge(884, 274, '5V Buzzer', 'Rs. 120')}
        </g>
        <g opacity="${dim(['hub1','yujal'])}">
          ${wokwiPartBadge(102, 266, 'MQ-2 Smoke/LPG', 'Rs. 350')}
          ${wokwiPartBadge(234, 378, '9V Battery + Clip', 'Rs. 150')}
          ${wokwiPartBadge(952, 248, 'LEDs + 220Ω', 'Rs. 150')}
        </g>
      </g>
    ` : '';

    const bridgeSvg = (showHub1 && showHub2) ? `
      <g transform="translate(0, ${headerH + hub1H})">
        <line x1="511" y1="-8" x2="511" y2="44" stroke="#2563eb" stroke-width="3" stroke-dasharray="6 4"/>
        <rect x="370" y="6" width="282" height="24" rx="12" fill="#dbeafe" stroke="#60a5fa" stroke-width="1.2"/>
        <text x="511" y="22" text-anchor="middle" fill="#1e40af" font-size="10" font-weight="800" font-family="monospace">WI-FI / FIREBASE LIVE SYNC + COMMON GND</text>
      </g>
    ` : '';

    const hub2Svg = showHub2 ? `
      <g transform="translate(0, ${hub2Y})">
        <rect x="18" y="8" width="1004" height="360" rx="14" fill="#edf0f3" stroke="#cbd5e1" stroke-width="1.3"/>
        <text x="34" y="32" fill="#0f766e" font-size="12" font-weight="800" font-family="sans-serif">HUB #2 — ESP32 GATE &amp; POWER (Babin Automated Vehicle Gate + Manita Electricity Monitor)</text>

        <!-- Hub #2 Clean Spacious 90° Wires -->
        <g fill="none" stroke-width="2.8" stroke-linejoin="round">
          <path d="M174,116 H462" stroke="#eab308" opacity="${dim(['hub2','babin'])}"/>
          <path d="M156,230 H406 V174 H462" stroke="#16a34a" opacity="${dim(['hub2','babin'])}"/>
          <path d="M324,154 H422 V218 H462" stroke="#f97316" opacity="${dim(['hub2','babin'])}"/>
          <path d="M300,262 V202" stroke="#dc2626" opacity="${dim(['hub2','babin'])}"/>
          <path d="M560,116 H694" stroke="#eab308" opacity="${dim(['hub2','manita'])}"/>
          <path d="M560,190 H650 V244 H694" stroke="#0d9488" opacity="${dim(['hub2','manita'])}"/>
          <path d="M560,234 H634 V146 H854" stroke="#dc2626" opacity="${dim(['hub2','manita'])}"/>
        </g>

        <!-- BABIN: HC-SR04 + IR Exit + MG995 Servo + 5V 2A Brick -->
        <g data-comp="hcsr04" class="w-click" transform="translate(52, 86)" opacity="${dim(['hub2','babin'])}" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="122" height="62" rx="5" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1.2"/>
          <circle cx="32" cy="31" r="20" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>
          <circle cx="90" cy="31" r="20" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>
        </g>
        <g data-comp="ir" class="w-click" transform="translate(52, 200)" opacity="${dim(['hub2','babin'])}" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="104" height="56" rx="5" fill="#0369a1" stroke="#0c4a6e" stroke-width="1.2"/>
          <circle cx="18" cy="18" r="5.5" fill="#f8fafc"/><circle cx="18" cy="38" r="5.5" fill="#18181b"/>
          <text x="62" y="32" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="800" font-family="monospace">IR EXIT</text>
        </g>
        <g data-comp="mg995" class="w-click" transform="translate(216, 122)" opacity="${dim(['hub2','babin'])}" filter="url(#pcbShadow)">
          <rect x="0" y="10" width="114" height="72" rx="6" fill="#18181b" stroke="#3f3f46" stroke-width="1.4"/>
          <text x="57" y="48" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="800" font-family="sans-serif">MG995 SERVO</text>
          <line x1="98" y1="28" x2="196" y2="6" stroke="#dc2626" stroke-width="9" stroke-linecap="round"/>
          <line x1="98" y1="28" x2="196" y2="6" stroke="#ffffff" stroke-width="9" stroke-dasharray="11 11" stroke-linecap="round"/>
          <circle cx="98" cy="28" r="7" fill="#eab308"/>
        </g>
        <g data-comp="psu5v" class="w-click" transform="translate(216, 260)" opacity="${dim(['hub2','babin'])}" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="160" height="60" rx="6" fill="#0f172a" stroke="#334155" stroke-width="1.4"/>
          <text x="80" y="28" text-anchor="middle" fill="#4ade80" font-size="11" font-weight="800" font-family="monospace">5V 2A ADAPTER</text>
          <text x="80" y="46" text-anchor="middle" fill="#cbd5e1" font-size="8.2" font-weight="700" font-family="sans-serif">Servo Power + Common GND</text>
        </g>

        <!-- HUB #2: Realistic ESP32 DevKit -->
        <g data-comp="esp2" class="w-click" opacity="${dim(['hub2','babin','manita'])}">
          ${wokwiEsp32(460, 88, [[2, 'IO12/14', '#eab308'], [7, 'IO 33', '#16a34a'], [11, 'IO 25', '#f97316']], [[2, 'IO 34', '#eab308'], [8, 'IO 35', '#0d9488'], [12, 'IO 32', '#dc2626']])}
        </g>

        <!-- MANITA: ZMPT101B + ACS712 20A + 1-CH Relay + Insulated AC Box -->
        <g data-comp="zmpt" class="w-click" transform="translate(694, 86)" opacity="${dim(['hub2','manita'])}" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="116" height="68" rx="5" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1.2"/>
          <rect x="12" y="10" width="36" height="36" rx="3" fill="#0284c7" stroke="#bae6fd"/>
          <rect x="62" y="14" width="22" height="22" rx="2" fill="#2563eb" stroke="#93c5fd"/><circle cx="73" cy="25" r="4.5" fill="#eab308"/>
          <text x="58" y="60" text-anchor="middle" fill="#ffffff" font-size="8.8" font-weight="800" font-family="monospace">ZMPT101B AC</text>
        </g>
        <g data-comp="acs712" class="w-click" transform="translate(694, 212)" opacity="${dim(['hub2','manita'])}" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="116" height="64" rx="5" fill="#0284c7" stroke="#0369a1" stroke-width="1.2"/>
          <rect x="12" y="12" width="24" height="40" rx="2" fill="#16a34a"/>
          <rect x="52" y="18" width="28" height="22" rx="2" fill="#18181b"/>
          <text x="58" y="56" text-anchor="middle" fill="#ffffff" font-size="8.8" font-weight="800" font-family="monospace">ACS712 20A</text>
        </g>
        <g data-comp="relay1" class="w-click" opacity="${dim(['hub2','manita'])}">
          ${wokwiRelay(854, 108, 'CUTOFF', true)}
        </g>
        <g data-comp="acbox" class="w-click" transform="translate(854, 224)" opacity="${dim(['hub2','manita'])}" filter="url(#pcbShadow)">
          <rect x="0" y="0" width="148" height="78" rx="7" fill="#ffffff" stroke="#f59e0b" stroke-width="2"/>
          <rect x="10" y="10" width="128" height="34" rx="4" fill="#0f172a"/>
          <text x="74" y="31" text-anchor="middle" fill="#4ade80" font-size="10.5" font-weight="800" font-family="monospace">228V · NEA BILL</text>
          <text x="74" y="62" text-anchor="middle" fill="#b45309" font-size="8.8" font-weight="800" font-family="sans-serif">INSULATED AC BOX</text>
        </g>

        <!-- Hub #2 Price Callout Badges -->
        <g opacity="${dim(['hub2','babin','manita'])}">
          ${wokwiPartBadge(511, 56, 'ESP32 #2 Gate/Power', 'Rs. 850')}
        </g>
        <g opacity="${dim(['hub2','babin'])}">
          ${wokwiPartBadge(113, 56, 'HC-SR04 Ultrasonic', 'Rs. 220')}
          ${wokwiPartBadge(104, 172, 'IR Exit Sensor', 'Rs. 150')}
          ${wokwiPartBadge(274, 96, 'MG995 Gate Servo', 'Rs. 550')}
          ${wokwiPartBadge(296, 330, '5V 2A Adapter', 'Rs. 350')}
        </g>
        <g opacity="${dim(['hub2','manita'])}">
          ${wokwiPartBadge(752, 56, 'ZMPT101B Sensor', 'Rs. 450')}
          ${wokwiPartBadge(752, 286, 'ACS712 20A Sensor', 'Rs. 400')}
          ${wokwiPartBadge(912, 80, '1-CH Cutoff Relay', 'Rs. 150')}
        </g>
      </g>
    ` : '';

    return `
      <svg id="masterWiringSvg" viewBox="0 0 1040 ${totalH}" xmlns="http://www.w3.org/2000/svg" class="m3d-svg">
        ${defs}
        <rect width="1040" height="${totalH}" fill="#e5e7eb"/>
        <rect x="0" y="0" width="1040" height="${headerH}" fill="#ffffff"/>
        <line x1="0" y1="${headerH}" x2="1040" y2="${headerH}" stroke="#d1d5db" stroke-width="1"/>
        <text x="20" y="30" fill="#0f172a" font-size="15" font-weight="800" font-family="sans-serif">All 5 Subsystems Combined — Master Wokwi PCB Hardware Wiring</text>
        <rect x="748" y="12" width="144" height="24" rx="12" fill="#dcfce7" stroke="#86efac"/>
        <text x="820" y="28" text-anchor="middle" fill="#15803d" font-size="10.5" font-weight="800" font-family="monospace">All: ${totalStr}</text>
        <rect x="900" y="12" width="122" height="24" rx="12" fill="#eff6ff" stroke="#bfdbfe"/>
        <text x="961" y="28" text-anchor="middle" fill="#1d4ed8" font-size="10.5" font-weight="700" font-family="monospace">ESP32-ALL-005</text>

        ${hub1Svg}
        ${bridgeSvg}
        ${hub2Svg}

        <!-- Legend Footer -->
        <g transform="translate(18, ${footerY})">
          <rect x="0" y="0" width="1004" height="26" rx="7" fill="#ffffff" stroke="#d1d5db"/>
          <circle cx="22" cy="13" r="4.5" fill="#dc2626"/><text x="32" y="16.5" fill="#334155" font-size="9.8" font-weight="700" font-family="sans-serif">5V / Cutoff / Fire</text>
          <circle cx="164" cy="13" r="4.5" fill="#111827"/><text x="174" y="16.5" fill="#334155" font-size="9.8" font-weight="700" font-family="sans-serif">Common GND</text>
          <circle cx="278" cy="13" r="4.5" fill="#eab308"/><text x="288" y="16.5" fill="#334155" font-size="9.8" font-weight="700" font-family="sans-serif">Sensor Input</text>
          <circle cx="396" cy="13" r="4.5" fill="#16a34a"/><text x="406" y="16.5" fill="#334155" font-size="9.8" font-weight="700" font-family="sans-serif">Relay / IR Control</text>
          <circle cx="536" cy="13" r="4.5" fill="#2563eb"/><text x="546" y="16.5" fill="#334155" font-size="9.8" font-weight="700" font-family="sans-serif">SPI / Fan / Wi-Fi</text>
          <circle cx="672" cy="13" r="4.5" fill="#7c3aed"/><text x="682" y="16.5" fill="#334155" font-size="9.8" font-weight="700" font-family="sans-serif">I2C LCD &amp; Keypad</text>
          <circle cx="818" cy="13" r="4.5" fill="#f97316"/><text x="828" y="16.5" fill="#334155" font-size="9.8" font-weight="700" font-family="sans-serif">Servo PWM / Load</text>
        </g>
      </svg>
    `;
  }

  BLUEPRINTS.all = {
    title: 'All 5 Subsystems Combined — Master Wiring',
    owner: 'Full Team (5 Members)',
    scale: 'ESP32-ALL-005',
    summary: 'Complete Smart Home IoT hardware wiring combining all 5 subsystems across ESP32 #1 (Indoor) & ESP32 #2 (Gate & Power).',
    pins: [],
    steps: [],
    get svg() { return buildAllCombinedWokwiSvg('all'); }
  };

  function buildBlueprintCopyText(memberId) {
    const bp = BLUEPRINTS[memberId];
    const member = appState ? appState.members.find(m => m.id === memberId) : null;
    if (!bp) return '';
    const lines = [
      `=== ${bp.title.toUpperCase()} ===`,
      `Owner: ${bp.owner}`,
      `Summary: ${bp.summary}`,
      '',
      'ESP32 WIRING PINOUT:',
      ...bp.pins.map(([comp, pin]) => `- ${comp} -> ${pin}`),
      '',
      'PROTOTYPE BUILD STEPS:',
      ...bp.steps.map((s, i) => `${i + 1}. ${s}`)
    ];
    if (member && member.items.length) {
      lines.push('', 'REQUIRED EQUIPMENT (NPR):');
      member.items.forEach(i => lines.push(`- ${i.name} — ${formatNPR(i.price)}`));
    }
    return lines.join('\n');
  }

  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch {}
    document.body.removeChild(ta);
    return ok;
  }

  function renderBlueprint() {
    if (!appState) return;
    if (activeBlueprintId !== 'all' && !BLUEPRINTS[activeBlueprintId]) {
      activeBlueprintId = myUserId && BLUEPRINTS[myUserId] ? myUserId : 'john';
    }
    const isAll = activeBlueprintId === 'all';
    const bp = BLUEPRINTS[activeBlueprintId];
    syncRealModelUI();
    const member = isAll ? null : appState.members.find(m => m.id === activeBlueprintId);
    const items = isAll
      ? appState.members.flatMap(m => m.items.map(it => ({ ...it, _memberId: m.id, _memberName: m.shortName })))
      : (member ? member.items.map(it => ({ ...it, _memberId: member.id, _memberName: member.shortName })) : []);
    const equipSubtotal = items.reduce((sum, i) => sum + (Number(i.price) || 0), 0);

    bpMemberTabs.innerHTML = appState.members.map(m => `
      <button class="bp-tab ${m.id === activeBlueprintId ? 'active' : ''}" data-bp-id="${m.id}">
        ${escapeHtml(m.shortName)}
      </button>
    `).join('') + `
      <button class="bp-tab ${isAll ? 'active' : ''}" data-bp-id="all">
        All Combined
      </button>
    `;

    bpMemberTabs.querySelectorAll('.bp-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        activeBlueprintId = btn.dataset.bpId;
        localStorage.setItem('smarthome_bp_id', activeBlueprintId);
        renderBlueprint();
      });
    });

    accBpSub.textContent = `${bp.owner} • ${bp.title}`;
    accBpBadge.textContent = bp.scale.replace(/^DRAWING NO:\s*/i, '');
    accEquipSub.textContent = isAll ? `${items.length} total items across all 5 members` : `${items.length} items needed for ${bp.owner}`;
    accEquipBadge.textContent = formatNPR(equipSubtotal);

    bpBlueprintSlot.innerHTML = `
      <div id="bpCanvasCard" class="bp-canvas-card">
        <div class="bp-canvas-label">
          <span>${escapeHtml(bp.scale)}</span>
          <span class="bp-zoom-hint">Tap to zoom</span>
        </div>
        ${bp.image ? `<img src="${bp.image}" alt="${escapeHtml(bp.title)}" />` : bp.svg}
      </div>
    `;

    bpEquipSlot.innerHTML = `
      ${items.map(item => `
        <div class="bp-equip-row ${item.bought ? 'bought' : ''}">
          <div class="bp-equip-left">
            <input type="checkbox" class="checkbox bp-equip-check" data-member-id="${item._memberId}" data-item-id="${item.id}" ${item.bought ? 'checked' : ''} title="Mark as bought" />
            <button type="button" class="item-thumb-btn bp-equip-thumb" data-item-id="${item.id}" title="Tap to view photo">
              <img src="${getItemImageUrl(item)}" alt="${escapeHtml(item.name)}" loading="lazy" onerror="this.onerror=null;this.src='/images/default.svg';" />
            </button>
            <div style="min-width:0;">
              <div class="row-title">${escapeHtml(item.name)}${isAll ? ` <span class="m3d-hub-tag" style="margin-left:4px;">${escapeHtml(item._memberName)}</span>` : ''}</div>
              ${item.note ? `<div class="row-note">${escapeHtml(item.note)}</div>` : ''}
            </div>
          </div>
          <div class="bp-equip-right">
            <button type="button" class="bp-equip-price bp-equip-edit-btn" data-member-id="${item._memberId}" data-item-id="${item.id}" title="Tap to edit name or price">${formatNPR(item.price)}</button>
            <button type="button" class="bp-equip-del-btn" data-member-id="${item._memberId}" data-item-id="${item.id}" title="Remove item" aria-label="Remove item">×</button>
          </div>
        </div>
      `).join('')}
      <div class="bp-equip-total">
        <span>${isAll ? `Combined Team Total (${items.length} items)` : `Subsystem Total (${items.length} items)`}</span>
        <span>${formatNPR(equipSubtotal)}</span>
      </div>
      ${isAll ? '' : `
      <form id="bpAddEquipForm" class="bp-add-form">
        <input type="text" id="bpNewItemName" class="input bp-add-name" placeholder="Add equipment for ${escapeHtml(bp.owner.split(' ')[0])}..." required />
        <input type="number" id="bpNewItemPrice" class="input bp-add-price" inputmode="numeric" min="0" step="10" placeholder="Rs." required />
        <button type="submit" class="btn-primary bp-add-btn">+ Add</button>
      </form>
      `}
    `;

    bpEquipSlot.querySelectorAll('.bp-equip-check').forEach(chk => {
      chk.addEventListener('change', async () => {
        await api(`/api/members/${chk.dataset.memberId}/items/${chk.dataset.itemId}`, 'PATCH', { bought: chk.checked });
        showSavedToast(chk.checked ? 'Marked bought & synced' : 'Updated & synced');
      });
    });

    bpEquipSlot.querySelectorAll('.bp-equip-edit-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = items.find(i => i.id === btn.dataset.itemId && i._memberId === btn.dataset.memberId);
        if (!item) return;
        editingItemContext = { memberId: btn.dataset.memberId, itemId: item.id };
        editItemName.value = item.name;
        editItemPrice.value = item.price;
        editItemModal.classList.remove('hidden');
        setTimeout(() => editItemPrice.focus(), 60);
      });
    });

    bpEquipSlot.querySelectorAll('.bp-equip-del-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        await api(`/api/members/${btn.dataset.memberId}/items/${btn.dataset.itemId}`, 'DELETE');
        showSavedToast('Item removed & synced to all 5 devices');
      });
    });

    const bpAddEquipForm = document.getElementById('bpAddEquipForm');
    if (bpAddEquipForm) {
      bpAddEquipForm.addEventListener('submit', async e => {
        e.preventDefault();
        const nameEl = document.getElementById('bpNewItemName');
        const priceEl = document.getElementById('bpNewItemPrice');
        const name = nameEl ? nameEl.value.trim() : '';
        const price = priceEl ? Number(priceEl.value) : NaN;
        if (!name || Number.isNaN(price) || price < 0) return;
        nameEl.value = '';
        priceEl.value = '';
        await api(`/api/members/${activeBlueprintId}/items`, 'POST', { name, price: Math.round(price) });
        showSavedToast('Saved & synced to all 5 devices');
      });
    }

    bpEquipSlot.querySelectorAll('.bp-equip-thumb').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = items.find(i => i.id === btn.dataset.itemId);
        if (!item) return;
        photoModalTitle.textContent = item.name;
        photoModalImg.src = getItemImageUrl(item);
        photoModalImg.onerror = () => { photoModalImg.src = '/images/default.svg'; };
        photoModalNote.textContent = item.note || bp.title;
        photoModalPrice.textContent = formatNPR(item.price);
        photoModal.classList.remove('hidden');
      });
    });

    const canvasCard = document.getElementById('bpCanvasCard');
    canvasCard.addEventListener('click', () => {
      photoModalTitle.textContent = bp.title;
      if (bp.image) {
        photoModalImg.src = bp.image;
      } else {
        photoModalImg.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(bp.svg.trim());
      }
      photoModalNote.textContent = bp.owner + ' • ' + bp.scale;
      photoModalPrice.textContent = '';
      photoModal.classList.remove('hidden');
    });
  }

  function updateIdentityUI() {
    if (!appState) return;
    let me = appState.members.find(m => m.id === myUserId);
    if (!me) {
      me = appState.members[0];
      myUserId = me.id;
    }
    identityAvatar.textContent = me.initials;
    identityAvatar.style.background = me.color || '#2563eb';
    identityName.textContent = me.shortName;
  }

  function openIdentityModal() {
    if (!appState) return;
    identityOptions.innerHTML = appState.members
      .map(m => `
        <button class="identity-option" data-id="${m.id}">
          <span class="mini-avatar" style="background:${m.color};width:32px;height:32px;font-size:0.8rem;">${m.initials}</span>
          <div>
            <div>${escapeHtml(m.name)}</div>
            <div style="font-size:0.75rem;color:#94a3b8;font-weight:400;">${escapeHtml(m.subsystem)}</div>
          </div>
        </button>
      `).join('');

    identityOptions.querySelectorAll('.identity-option').forEach(btn => {
      btn.addEventListener('click', () => {
        myUserId = btn.dataset.id;
        activeBlueprintId = myUserId;
        localStorage.setItem('smarthome_user_id', myUserId);
        updateIdentityUI();
        identityModal.classList.add('hidden');
        if (currentView === 'blueprint') renderBlueprint();
      });
    });

    identityModal.classList.remove('hidden');
  }

  function setView(view, memberId = null) {
    currentView = view;
    if (memberId) {
      activeMemberId = memberId;
      localStorage.setItem('smarthome_member_id', memberId);
    }
    localStorage.setItem('smarthome_view', view);

    homeView.classList.toggle('hidden', view !== 'home');
    memberView.classList.toggle('hidden', view !== 'member');
    blueprintView.classList.toggle('hidden', view !== 'blueprint');
    model3dView.classList.toggle('hidden', view !== 'model3d');
    wiringView.classList.toggle('hidden', view !== 'wiring');
    deadlinesView.classList.toggle('hidden', view !== 'deadlines');

    navHome.classList.toggle('active', view === 'home' || view === 'member');
    navBlueprint.classList.toggle('active', view === 'blueprint');
    navModel3d.classList.toggle('active', view === 'model3d');
    navWiring.classList.toggle('active', view === 'wiring');
    navDeadlines.classList.toggle('active', view === 'deadlines');
    backBtn.classList.toggle('hidden', view !== 'member');

    if (view === 'home') {
      headerTitle.textContent = appState ? appState.projectTitle : 'Smart Home IoT';
      headerSubtitle.textContent = appState ? appState.projectSubtitle : '5-Member Team Hub';
    } else if (view === 'member') {
      const m = getActiveMember();
      if (m) {
        headerTitle.textContent = m.name;
        headerSubtitle.textContent = m.subsystem;
      }
    } else if (view === 'blueprint') {
      if (!activeBlueprintId || !BLUEPRINTS[activeBlueprintId]) {
        activeBlueprintId = myUserId && BLUEPRINTS[myUserId] ? myUserId : 'john';
      }
      headerTitle.textContent = 'Prototype Blueprint';
      headerSubtitle.textContent = 'Simulation · Wiring · Equipment';
    } else if (view === 'model3d') {
      headerTitle.textContent = '3D Combined Smart Home';
      headerSubtitle.textContent = 'All 5 Subsystems · Master Wiring · Complete Budget';
    } else if (view === 'wiring') {
      headerTitle.textContent = 'Master ESP32 Wiring';
      headerSubtitle.textContent = 'Microprocessor → All 5 Subsystems Pin-by-Pin';
    } else if (view === 'deadlines') {
      headerTitle.textContent = 'Deadlines';
      headerSubtitle.textContent = 'Milestones & due dates';
    }

    renderAll();
  }

  function setMemberMode(mode) {
    activeMemberMode = mode;
    btnModeTasks.classList.toggle('active', mode === 'tasks');
    btnModeBuy.classList.toggle('active', mode === 'buy');
    tasksPanel.classList.toggle('hidden', mode !== 'tasks');
    buyPanel.classList.toggle('hidden', mode !== 'buy');
  }

  function renderHome() {
    if (!appState) return;
    let total = 0;
    let bought = 0;

    appState.members.forEach(m => {
      m.items.forEach(item => {
        const p = Number(item.price) || 0;
        total += p;
        if (item.bought) bought += p;
      });
    });

    const remaining = Math.max(0, total - bought);
    const pct = total > 0 ? Math.round((bought / total) * 100) : 0;

    totalBudgetValue.textContent = formatNPR(total);
    perPersonValue.textContent = formatNPR(total / Math.max(1, appState.members.length));
    boughtTotalValue.textContent = formatNPR(bought);
    remainingTotalValue.textContent = formatNPR(remaining);
    budgetProgressFill.style.width = `${pct}%`;

    memberGrid.innerHTML = appState.members.map(m => {
      const doneTasks = m.tasks.filter(t => t.done).length;
      const memberTotal = m.items.reduce((s, i) => s + (Number(i.price) || 0), 0);
      const boughtCount = m.items.filter(i => i.bought).length;
      return `
        <button class="member-card" data-member-id="${m.id}">
          <div class="avatar-circle" style="background:${m.color}18;color:${m.color};border-color:${m.color}44;">${m.initials}</div>
          <div class="member-info">
            <div class="member-name">${escapeHtml(m.name)}</div>
            <div class="member-subsystem">${escapeHtml(m.subsystem)}</div>
          </div>
          <div class="member-right">
            <div>
              <div class="member-price">${formatNPR(memberTotal)}</div>
              <div class="member-subcount">${boughtCount}/${m.items.length} bought · ${doneTasks}/${m.tasks.length} tasks</div>
            </div>
            <svg class="chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
          </div>
        </button>
      `;
    }).join('');

    memberGrid.querySelectorAll('.member-card').forEach(card => {
      card.addEventListener('click', () => {
        activeMemberMode = 'buy';
        setMemberMode('buy');
        setView('member', card.dataset.memberId);
      });
    });
  }

  function renderMemberDetail() {
    const m = getActiveMember();
    if (!m) return;

    memberHero.innerHTML = `<p>${escapeHtml(m.contribution)}</p>`;

    const doneTasks = m.tasks.filter(t => t.done).length;
    tasksCountBadge.textContent = `${doneTasks}/${m.tasks.length}`;
    buyCountBadge.textContent = `${m.items.length}`;

    // Render Tasks
    if (m.tasks.length === 0) {
      tasksList.innerHTML = `<div class="list-row"><span class="row-note">No tasks yet. Add one below!</span></div>`;
    } else {
      tasksList.innerHTML = m.tasks.map(t => `
        <div class="list-row ${t.done ? 'is-done' : ''}">
          <label class="row-left">
            <input type="checkbox" class="row-check task-check" data-task-id="${t.id}" ${t.done ? 'checked' : ''} />
            <div>
              <div class="row-title">${escapeHtml(t.title)}</div>
            </div>
          </label>
          <div class="row-right">
            <button class="delete-btn del-task-btn" data-task-id="${t.id}" title="Delete task">✕</button>
          </div>
        </div>
      `).join('');
    }

    tasksList.querySelectorAll('.task-check').forEach(chk => {
      chk.addEventListener('change', async () => {
        await api(`/api/members/${m.id}/tasks/${chk.dataset.taskId}`, 'PATCH', { done: chk.checked });
        showSavedToast('Task saved & synced');
      });
    });

    tasksList.querySelectorAll('.del-task-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        await api(`/api/members/${m.id}/tasks/${btn.dataset.taskId}`, 'DELETE');
        showSavedToast('Task removed & synced');
      });
    });

    // Render Things to Buy (Left: Item Name, Right: Nepali Price Rs.)
    let subtotal = 0;
    let boughtSum = 0;
    m.items.forEach(i => {
      const p = Number(i.price) || 0;
      subtotal += p;
      if (i.bought) boughtSum += p;
    });

    memberSubtotalValue.textContent = formatNPR(subtotal);
    memberBoughtSummary.textContent = `Bought: ${formatNPR(boughtSum)} • Left: ${formatNPR(Math.max(0, subtotal - boughtSum))}`;

    if (m.items.length === 0) {
      buyList.innerHTML = `<div class="list-row"><span class="row-note">No equipment items yet. Add one below!</span></div>`;
    } else {
      buyList.innerHTML = m.items.map(item => {
        const imgUrl = getItemImageUrl(item);
        return `
        <div class="list-row ${item.bought ? 'is-done' : ''}">
          <div class="row-left">
            <input type="checkbox" class="row-check item-check" data-item-id="${item.id}" ${item.bought ? 'checked' : ''} aria-label="Mark bought" />
            <button type="button" class="item-thumb-btn" data-item-id="${item.id}" title="Tap to view larger photo">
              <img src="${imgUrl}" alt="${escapeHtml(item.name)}" loading="lazy" onerror="this.onerror=null;this.src='/images/default.svg';" />
            </button>
            <div style="min-width:0;flex:1;">
              <div class="row-title">${escapeHtml(item.name)}</div>
              ${item.note ? `<div class="row-note">${escapeHtml(item.note)}</div>` : ''}
            </div>
          </div>
          <div class="row-right">
            <button class="price-tag edit-price-btn" data-item-id="${item.id}" data-price="${item.price}" title="Tap to edit Nepali price">
              ${formatNPR(item.price)}
            </button>
            <button class="delete-btn del-item-btn" data-item-id="${item.id}" title="Delete item">✕</button>
          </div>
        </div>
      `;
      }).join('');
    }

    buyList.querySelectorAll('.item-thumb-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = m.items.find(i => i.id === btn.dataset.itemId);
        if (!item) return;
        photoModalTitle.textContent = item.name;
        photoModalImg.src = getItemImageUrl(item);
        photoModalImg.onerror = () => { photoModalImg.src = '/images/default.svg'; };
        photoModalNote.textContent = item.note || m.subsystem;
        photoModalPrice.textContent = formatNPR(item.price);
        photoModal.classList.remove('hidden');
      });
    });

    buyList.querySelectorAll('.item-check').forEach(chk => {
      chk.addEventListener('change', async () => {
        await api(`/api/members/${m.id}/items/${chk.dataset.itemId}`, 'PATCH', { bought: chk.checked });
        showSavedToast(chk.checked ? 'Marked bought & synced' : 'Updated & synced');
      });
    });

    buyList.querySelectorAll('.edit-price-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = m.items.find(i => i.id === btn.dataset.itemId);
        if (!item) return;
        editingItemContext = { memberId: m.id, itemId: item.id };
        editItemName.value = item.name;
        editItemPrice.value = item.price;
        editItemModal.classList.remove('hidden');
        setTimeout(() => editItemPrice.focus(), 60);
      });
    });

    buyList.querySelectorAll('.del-item-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        await api(`/api/members/${m.id}/items/${btn.dataset.itemId}`, 'DELETE');
        showSavedToast('Item deleted & synced');
      });
    });
  }

  function renderAllBuyModal() {
    if (!appState) return;
    let grandTotal = 0;
    const html = appState.members.map(m => {
      const sub = m.items.reduce((s, i) => s + (Number(i.price) || 0), 0);
      grandTotal += sub;
      const rows = m.items.map(i => `
        <div class="all-buy-row ${i.bought ? 'bought' : ''}">
          <span>${i.bought ? '✅ ' : '⬜ '}${escapeHtml(i.name)}</span>
          <strong>${formatNPR(i.price)}</strong>
        </div>
      `).join('');
      return `
        <div class="all-buy-group">
          <h4>${escapeHtml(m.name)} — ${formatNPR(sub)}</h4>
          ${rows}
        </div>
      `;
    }).join('');

    allBuyList.innerHTML = html + `
      <div class="subtotal-bar">
        <div>
          <span class="label-muted">Grand Total (All 5 Members)</span>
          <small class="sub-hint">Split ÷5: ${formatNPR(grandTotal / 5)} each</small>
        </div>
        <div class="subtotal-amount">${formatNPR(grandTotal)}</div>
      </div>
    `;
  }

  function getDueTimestamp(dateStr) {
    if (!dateStr) return Date.now();
    return new Date(`${dateStr}T23:59:59`).getTime();
  }

  function renderDeadlines() {
    if (!appState) return;

    const list = [...(appState.deadlines || [])].sort(
      (a, b) => getDueTimestamp(a.dueDate) - getDueTimestamp(b.dueDate)
    );

    deadlinesList.innerHTML = list.map(d => {
      const diffDays = Math.ceil((getDueTimestamp(d.dueDate) - Date.now()) / 86400000);
      let pillText = d.done ? 'Done' : (diffDays < 0 ? `${Math.abs(diffDays)}d overdue` : (diffDays === 0 ? 'Today' : `${diffDays}d left`));
      let pillClass = d.done ? 'done' : (diffDays <= 5 ? 'urgent' : '');
      const prettyDate = new Date(`${d.dueDate}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
      return `
        <div class="list-row ${d.done ? 'is-done' : ''}">
          <label class="row-left">
            <input type="checkbox" class="row-check dl-check" data-dl-id="${d.id}" ${d.done ? 'checked' : ''} />
            <div>
              <div class="row-title">${escapeHtml(d.title)}</div>
              <div class="row-note">${escapeHtml(d.weight || 'Milestone')} · ${escapeHtml(prettyDate)}</div>
            </div>
          </label>
          <div class="row-right">
            <button type="button" class="days-pill ${pillClass} edit-dl-btn" data-dl-id="${d.id}" title="Tap to edit date">
              ${escapeHtml(pillText)}
            </button>
          </div>
        </div>
      `;
    }).join('');

    deadlinesList.querySelectorAll('.dl-check').forEach(chk => {
      chk.addEventListener('change', async () => {
        await api(`/api/deadlines/${chk.dataset.dlId}`, 'PATCH', { done: chk.checked });
        showSavedToast('Deadline updated & synced');
      });
    });

    deadlinesList.querySelectorAll('.edit-dl-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const dl = (appState.deadlines || []).find(x => x.id === btn.dataset.dlId);
        if (!dl) return;
        editingDeadlineId = dl.id;
        editDeadlineTitle.value = dl.title;
        editDeadlineDate.value = dl.dueDate;
        editDeadlineModal.classList.remove('hidden');
      });
    });
  }

  const m3dState = {
    filter: 'all',
    showWires: true,
    showPrices: true,
    personX: 256,
    personY: 252,
    pirMotion: false,
    lightManual: null, // null = auto PIR, true/false = manual override
    fanOn: false,
    rfidX: 336,
    rfidY: 408,
    rfidOnReader: false,
    doorManual: false,
    carT: 0.05, // 0 = outside, 0.5 = at gate, 1 = inside
    gateOpen: false,
    loadLevel: 0, // 0=420W, 1=1450W, 2=2250W TRIP
    smokeRising: false,
    smokeProgress: 0, // 0..1
    fireAlarm: false,
    statusText: 'Drag the Person, Car, or RFID Card — or click Stove / Meter / Phone App!'
  };
  let m3dSmokeRaf = null;

  const MASTER_WIRING_ROWS = [
    { m: 'john', hub: 'ESP32 #1 (Indoor)', device: 'PIR Motion Sensor (HC-SR501)', pins: 'OUT → GPIO 13', power: '5V + GND', wires: '3× F-M' },
    { m: 'john', hub: 'ESP32 #1 (Indoor)', device: '4-CH 5V Relay (CH1 Bulb / CH2 Fan)', pins: 'IN1 → GPIO 26 · IN2 → GPIO 27', power: '5V + GND', wires: '4× F-M + 6× M-M' },
    { m: 'john', hub: 'ESP32 #1 (Indoor)', device: '5V LED Bulb + Mini 5V DC Fan', pins: 'Via Relay COM1/NO1 & COM2/NO2', power: '5V 2A Rail + GND', wires: 'Included above' },
    { m: 'kristina', hub: 'ESP32 #1 (Indoor)', device: 'RFID-RC522 Card Reader', pins: 'SDA 5 · SCK 18 · MOSI 23 · MISO 19', power: '3.3V ONLY + GND', wires: '7× F-M' },
    { m: 'kristina', hub: 'ESP32 #1 (Indoor)', device: '16x2 LCD Display (I2C)', pins: 'SDA → GPIO 21 · SCL → GPIO 22', power: '5V + GND', wires: '4× F-M' },
    { m: 'kristina', hub: 'ESP32 #1 (Indoor)', device: '4x4 Matrix Keypad (PIN 1234)', pins: 'Rows/Cols via I2C PCF8574 or GPIO', power: 'Passive / 3.3V', wires: '8× F-M' },
    { m: 'kristina', hub: 'ESP32 #1 (Indoor)', device: 'SG90 Door Lock Servo', pins: 'PWM Signal → GPIO 15', power: '5V 2A External + GND', wires: '3× M-M' },
    { m: 'yujal', hub: 'ESP32 #1 (Indoor)', device: 'MQ-2 Smoke & LPG Gas Sensor', pins: 'AO (Analog) → GPIO 36 (VP)', power: '5V + GND', wires: '3× F-M' },
    { m: 'yujal', hub: 'ESP32 #1 (Indoor)', device: 'Active 5V Buzzer + Red/Green LEDs', pins: 'Buzzer IO 16 · Red IO 17 · Grn IO 4', power: 'GPIO + 220Ω + GND', wires: '5× M-M' },
    { m: 'yujal', hub: 'ESP32 #1 (Indoor)', device: '9V Backup Battery + Clip', pins: 'Fail-safe alarm / VIN regulator', power: '9V DC Backup', wires: 'Battery clip' },
    { m: 'babin', hub: 'ESP32 #2 (Gate & Power)', device: 'HC-SR04 Ultrasonic Sensor', pins: 'TRIG → GPIO 12 · ECHO → GPIO 14', power: '5V + GND', wires: '4× F-M' },
    { m: 'babin', hub: 'ESP32 #2 (Gate & Power)', device: 'IR Exit Obstacle Sensor', pins: 'OUT → GPIO 33', power: '3.3V / 5V + GND', wires: '3× F-M' },
    { m: 'babin', hub: 'ESP32 #2 (Gate & Power)', device: 'MG995 Gate Servo Motor', pins: 'PWM Signal → GPIO 25', power: '5V 2A Adapter + Common GND', wires: '3× M-M' },
    { m: 'manita', hub: 'ESP32 #2 (Gate & Power)', device: 'ZMPT101B AC Voltage Sensor', pins: 'OUT → GPIO 34 (ADC1)', power: '5V + GND (Insulated Box)', wires: '3× F-M' },
    { m: 'manita', hub: 'ESP32 #2 (Gate & Power)', device: 'ACS712 20A Current Sensor', pins: 'OUT → GPIO 35 (ADC1)', power: '5V + GND (In series w/ load)', wires: '3× F-M + AC wire' },
    { m: 'manita', hub: 'ESP32 #2 (Gate & Power)', device: '1-CH 5V Cutoff Relay', pins: 'IN → GPIO 32', power: '5V + GND (Trips >1800W)', wires: '3× F-M' }
  ];

  function m3dCarPos(t) {
    // Smooth isometric driveway path from outside (left-bottom) through gate to inside compound
    const x = 112 + t * 184;
    const y = 340 - t * 74;
    return { x, y };
  }

  function m3dCarDistCm(t) {
    const d = Math.abs(t - 0.42);
    return Math.max(4, Math.round(d * 180));
  }

  function renderModel3d() {
    if (!appState || !model3dRoot) return;
    const members = appState.members || [];
    const subtotals = {};
    let grandTotal = 0;
    let boughtTotal = 0;
    let totalItems = 0;
    let boughtItems = 0;
    members.forEach(m => {
      const sub = m.items.reduce((s, i) => s + (Number(i.price) || 0), 0);
      const bSub = m.items.filter(i => i.bought).reduce((s, i) => s + (Number(i.price) || 0), 0);
      subtotals[m.id] = sub;
      grandTotal += sub;
      boughtTotal += bSub;
      totalItems += m.items.length;
      boughtItems += m.items.filter(i => i.bought).length;
    });
    const remainingTotal = Math.max(0, grandTotal - boughtTotal);

    const f = m3dState.filter;
    const op = id => (f === 'all' || f === id ? 1 : 0.22);
    const wireOp = id => (m3dState.showWires ? (f === 'all' || f === id ? 0.95 : 0.12) : 0);

    const tag = (x, y, title, price, id, accent) => {
      if (!m3dState.showPrices) return '';
      const w = Math.max(104, title.length * 5.0 + price.length * 5.5 + 20);
      const pw = price.length * 5.5 + 10;
      return `
        <g transform="translate(${(x - w / 2).toFixed(1)}, ${y})" opacity="${op(id)}" filter="url(#m3dShadow)" style="pointer-events:none;">
          <rect x="0" y="0" width="${w.toFixed(1)}" height="19" rx="9.5" fill="#ffffff" stroke="${accent}" stroke-width="1.3"/>
          <text x="8" y="12.5" fill="#0f172a" font-size="8" font-weight="800" font-family="sans-serif">${title}</text>
          <rect x="${(w - pw - 3).toFixed(1)}" y="2.5" width="${pw.toFixed(1)}" height="14" rx="7" fill="#dcfce7"/>
          <text x="${(w - pw / 2 - 3).toFixed(1)}" y="12.2" text-anchor="middle" fill="#15803d" font-size="7.6" font-weight="800" font-family="monospace">${price}</text>
        </g>
      `;
    };

    const lightOn = m3dState.fireAlarm || (m3dState.lightManual !== null ? m3dState.lightManual : m3dState.pirMotion);
    const doorOpen = m3dState.fireAlarm || m3dState.rfidOnReader || m3dState.doorManual;
    const carPos = m3dCarPos(m3dState.carT);
    const distCm = m3dCarDistCm(m3dState.carT);
    const gateOpen = m3dState.gateOpen || (m3dState.carT >= 0.25 && m3dState.carT <= 0.72);
    const gateAngle = gateOpen ? -74 : 0;
    const overload = m3dState.loadLevel === 2;
    const wattsNum = m3dState.loadLevel === 2 ? 2250 : (m3dState.loadLevel === 1 ? 1450 : (lightOn || m3dState.fanOn ? 520 : 420));
    const wattsLabel = overload ? '2250W TRIP!' : `${wattsNum}W OK`;
    const sp = m3dState.smokeProgress;

    const svg3d = `
      <svg id="m3dSvg" viewBox="0 0 980 500" xmlns="http://www.w3.org/2000/svg" class="m3d-svg" style="touch-action:none;user-select:none;">
        <defs>
          <linearGradient id="m3dBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f8fafc"/>
            <stop offset="100%" stop-color="#eef2f7"/>
          </linearGradient>
          <linearGradient id="m3dFloor" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="100%" stop-color="#e2e8f0"/>
          </linearGradient>
          <linearGradient id="m3dWallL" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f8fafc"/>
            <stop offset="100%" stop-color="#e2e8f0"/>
          </linearGradient>
          <linearGradient id="m3dWallR" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#eef2f6"/>
            <stop offset="100%" stop-color="#cbd5e1"/>
          </linearGradient>
          <filter id="m3dShadow" x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#0f172a" flood-opacity="0.16"/>
          </filter>
        </defs>

        <rect width="980" height="500" fill="url(#m3dBg)"/>

        <!-- 3D Isometric Compound Ground Slab (centered around x=390) -->
        <polygon points="390,478 30,320 390,174 750,320" fill="#dbeafe" opacity="0.45" stroke="#94a3b8" stroke-width="1.5"/>
        <polygon points="30,320 390,478 390,490 30,332" fill="#94a3b8"/>
        <polygon points="750,320 390,478 390,490 750,332" fill="#64748b"/>

        <!-- Paved Stone Driveway (Front-Left — Babin) -->
        <polygon points="76,322 246,252 356,298 186,368" fill="#cbd5e1" stroke="#64748b" stroke-width="1.4"/>

        <!-- Main House Cutaway Floor & Back Walls -->
        <polygon points="390,362 206,284 390,210 574,284" fill="url(#m3dFloor)" stroke="#64748b" stroke-width="1.5"/>
        <!-- Living Room PIR Zone Highlight -->
        <polygon id="m3dPirZone" points="222,280 306,246 382,278 298,312" fill="${m3dState.pirMotion ? '#bbf7d0' : '#dcfce7'}" opacity="${m3dState.pirMotion ? 0.55 : 0.28}" stroke="#22c55e" stroke-width="1.2" stroke-dasharray="4 3"/>
        <!-- Left Back Wall (Living Room — John) -->
        <polygon points="206,284 206,136 390,62 390,210" fill="url(#m3dWallL)" stroke="#64748b" stroke-width="1.6"/>
        <!-- Right Back Wall (Kitchen — Yujal) -->
        <polygon points="390,210 390,62 574,136 574,284" fill="${m3dState.fireAlarm ? '#fee2e2' : 'url(#m3dWallR)'}" stroke="#64748b" stroke-width="1.6"/>

        <!-- ===== CENTRAL ESP32 WI-FI HUB ===== -->
        <g transform="translate(354, 88)" filter="url(#m3dShadow)">
          <rect x="0" y="0" width="72" height="54" rx="6" fill="#18181b" stroke="#3b82f6" stroke-width="2"/>
          <rect x="14" y="8" width="44" height="22" rx="3" fill="#64748b"/>
          <text x="36" y="22" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800" font-family="sans-serif">ESP32</text>
          <text x="36" y="42" text-anchor="middle" fill="#93c5fd" font-size="7.2" font-weight="800" font-family="monospace">WI-FI HUB</text>
          <circle cx="10" cy="44" r="2.8" fill="#22c55e"/>
        </g>

        <!-- ===== 3D COLOR-CODED WIRING CONDUITS ===== -->
        <g opacity="${wireOp('john')}" fill="none" stroke-width="2.4" stroke-dasharray="6 3">
          <path d="M354,116 L252,166" stroke="#eab308"/>
          <path d="M354,126 L320,152 L322,190" stroke="#16a34a"/>
          <path d="M354,120 L290,136" stroke="#f59e0b"/>
        </g>
        <g opacity="${wireOp('kristina')}" fill="none" stroke-width="2.4" stroke-dasharray="6 3">
          <path d="M390,142 L390,276 L416,312" stroke="#2563eb"/>
          <path d="M390,276 L356,316" stroke="#7c3aed"/>
        </g>
        <g opacity="${wireOp('babin')}" fill="none" stroke-width="2.4" stroke-dasharray="6 3">
          <path d="M354,134 L178,220 L178,304" stroke="#f97316"/>
        </g>
        <g opacity="${wireOp('manita')}" fill="none" stroke-width="2.4" stroke-dasharray="6 3">
          <path d="M426,134 L596,220 L596,304" stroke="#0d9488"/>
        </g>
        <g opacity="${wireOp('yujal')}" fill="none" stroke-width="2.4" stroke-dasharray="6 3">
          <path d="M426,114 L486,144" stroke="#dc2626"/>
          <path d="M426,124 L534,194" stroke="#ef4444"/>
        </g>

        <!-- ===== 1. JOHN: SMART LIGHTING & FAN (Back-Left Room) ===== -->
        <g opacity="${op('john')}">
          <g transform="translate(234, 152)" filter="url(#m3dShadow)">
            <rect x="0" y="0" width="26" height="24" rx="4" fill="${m3dState.pirMotion ? '#16a34a' : '#1e3a8a'}" stroke="#ffffff" stroke-width="1"/>
            <circle cx="13" cy="12" r="7" fill="#ffffff"/>
          </g>
          <polygon id="m3dLightCone" points="290,146 218,284 368,266" fill="#fde047" opacity="${lightOn ? 0.30 : 0}"/>
          <line x1="290" y1="104" x2="290" y2="128" stroke="#475569" stroke-width="2"/>
          <circle id="m3dBulbGlow" cx="290" cy="138" r="${lightOn ? 20 : 11}" fill="${lightOn ? '#fde047' : '#cbd5e1'}" opacity="${lightOn ? 0.55 : 0.25}"/>
          <circle id="m3dBulbCore" cx="290" cy="138" r="10" fill="${lightOn ? '#facc15' : '#e2e8f0'}" stroke="#475569" stroke-width="1.5" style="cursor:pointer;"/>
          <!-- 5V Mini DC Fan (Clickable + Smooth Spin!) -->
          <g id="m3dFanBtn" transform="translate(306, 176)" filter="url(#m3dShadow)" style="cursor:pointer;">
            <rect x="0" y="0" width="34" height="34" rx="7" fill="#0f172a" stroke="${m3dState.fanOn ? '#06b6d4' : '#475569'}" stroke-width="1.8"/>
            <g class="${m3dState.fanOn ? 'm3d-fan-spin' : ''}" style="transform-origin:17px 17px;">
              <line x1="17" y1="6" x2="17" y2="28" stroke="${m3dState.fanOn ? '#22d3ee' : '#94a3b8'}" stroke-width="3.4" stroke-linecap="round"/>
              <line x1="6" y1="17" x2="28" y2="17" stroke="${m3dState.fanOn ? '#22d3ee' : '#94a3b8'}" stroke-width="3.4" stroke-linecap="round"/>
            </g>
            <circle cx="17" cy="17" r="3.5" fill="#ffffff"/>
          </g>
          <!-- 4-CH 5V Relay Module -->
          <g transform="translate(224, 206)" filter="url(#m3dShadow)">
            <rect x="0" y="0" width="42" height="22" rx="3" fill="#dc2626" stroke="#991b1b" stroke-width="1"/>
            <rect x="6" y="4" width="12" height="14" rx="1.5" fill="#0284c7"/>
            <rect x="22" y="4" width="12" height="14" rx="1.5" fill="#0284c7"/>
          </g>
        </g>

        <!-- ===== 2. KRISTINA: SMART DOOR ACCESS (Front-Center) ===== -->
        <g opacity="${op('kristina')}">
          <polygon points="336,340 444,384 444,292 336,248" fill="#ffffff" stroke="#475569" stroke-width="1.6"/>
          <g id="m3dDoorToggle" style="cursor:pointer;">
            ${doorOpen
              ? `<polygon points="368,354 408,370 408,298 368,282" fill="#0f172a" opacity="0.16"/>
                 <polygon points="368,354 388,392 388,320 368,282" fill="#16a34a" stroke="#14532d" stroke-width="1.6"/>`
              : `<polygon points="368,354 408,370 408,298 368,282" fill="#3b82f6" stroke="#1e3a8a" stroke-width="1.6"/>
                 <circle cx="401" cy="336" r="3" fill="#fbbf24"/>`
            }
          </g>
          <!-- RFID-RC522 Reader Drop Zone -->
          <rect id="m3dRfidReader" x="414" y="306" width="22" height="26" rx="4" fill="${m3dState.rfidOnReader ? '#16a34a' : '#1d4ed8'}" stroke="#ffffff" stroke-width="1.4"/>
          <circle cx="425" cy="319" r="5" fill="none" stroke="#bfdbfe" stroke-width="1.2"/>
          <rect x="344" y="276" width="18" height="24" rx="3" fill="#18181b" stroke="#a78bfa" stroke-width="1"/>
          <rect x="370" y="264" width="38" height="14" rx="2" fill="#15803d" stroke="#14532d" stroke-width="1"/>
          <rect x="374" y="267" width="30" height="8" rx="1" fill="${doorOpen ? '#16a34a' : '#1d4ed8'}"/>
        </g>

        <!-- ===== 3. BABIN: AUTOMATED VEHICLE GATE (Front-Left) ===== -->
        <g opacity="${op('babin')}">
          <!-- Gate Pillar + HC-SR04 + Animated MG995 Boom Arm -->
          <rect x="172" y="282" width="20" height="62" rx="4" fill="#1e293b" stroke="#0f172a" stroke-width="1.4"/>
          <rect x="156" y="298" width="16" height="10" rx="2" fill="#2563eb"/>
          <g id="m3dGateArm" style="transform-origin:182px 300px;transition:transform 0.35s cubic-bezier(.22,1,.36,1);transform:rotate(${gateAngle}deg);">
            <line x1="182" y1="300" x2="272" y2="270" stroke="#dc2626" stroke-width="7" stroke-linecap="round"/>
            <line x1="182" y1="300" x2="272" y2="270" stroke="#ffffff" stroke-width="7" stroke-dasharray="9 9" stroke-linecap="round"/>
          </g>
          <circle cx="182" cy="300" r="5.5" fill="#eab308" stroke="#0f172a" stroke-width="1.2"/>
          <!-- IR Exit Sensor Post -->
          <rect x="258" y="272" width="8" height="24" rx="2" fill="#0369a1"/>
          <!-- Live HC-SR04 Distance Pill -->
          <g transform="translate(88, 250)" filter="url(#m3dShadow)">
            <rect x="0" y="0" width="76" height="22" rx="6" fill="#ffffff" stroke="${distCm < 25 ? '#16a34a' : '#cbd5e1'}"/>
            <text id="m3dDistText" x="38" y="14.5" text-anchor="middle" fill="${distCm < 25 ? '#15803d' : '#0f172a'}" font-size="9.5" font-weight="800" font-family="monospace">${distCm} cm</text>
          </g>
        </g>

        <!-- ===== 4. MANITA: CLICKABLE ELECTRICITY MONITOR (Front-Right) ===== -->
        <g id="m3dMeterBox" opacity="${op('manita')}" filter="url(#m3dShadow)" style="cursor:pointer;">
          <polygon points="524,332 638,286 694,310 580,356" fill="#ffffff" stroke="${overload ? '#dc2626' : '#0d9488'}" stroke-width="2"/>
          <rect x="556" y="292" width="96" height="46" rx="6" fill="#0f172a" stroke="${overload ? '#ef4444' : '#14b8a6'}" stroke-width="1.8"/>
          <text x="604" y="311" text-anchor="middle" fill="${overload ? '#f87171' : '#4ade80'}" font-size="9.5" font-weight="800" font-family="monospace">${wattsLabel}</text>
          <text x="604" y="325" text-anchor="middle" fill="#94a3b8" font-size="7.2" font-weight="700" font-family="monospace">TAP TO TEST LOAD</text>
        </g>

        <!-- ===== 5. YUJAL: CLICKABLE KITCHEN STOVE / LPG + SLOW SMOKE + SIREN ===== -->
        <g opacity="${op('yujal')}">
          <g id="m3dStoveTrigger" style="cursor:pointer;">
            <polygon points="444,264 518,294 544,282 470,252" fill="#cbd5e1" stroke="#475569" stroke-width="1.2"/>
            <ellipse cx="480" cy="268" rx="9" ry="5" fill="#1e293b"/>
            <ellipse cx="508" cy="280" rx="9" ry="5" fill="#1e293b"/>
            <rect x="532" y="244" width="20" height="32" rx="5" fill="#dc2626" stroke="#991b1b" stroke-width="1.2"/>
            <text x="542" y="264" text-anchor="middle" fill="#ffffff" font-size="6.5" font-weight="800" font-family="sans-serif">LPG</text>
          </g>
          <!-- Slow-Rising Smoke Plume -->
          <g id="m3dSmokePlume" opacity="${sp > 0 || m3dState.fireAlarm ? 1 : 0}">
            <circle cx="486" cy="${(254 - sp * 92).toFixed(1)}" r="${(8 + sp * 10).toFixed(1)}" fill="#94a3b8" opacity="${(0.65 * Math.min(1, sp * 2)).toFixed(2)}"/>
            <circle cx="494" cy="${(264 - sp * 68).toFixed(1)}" r="${(7 + sp * 9).toFixed(1)}" fill="#64748b" opacity="${(0.55 * Math.min(1, sp * 2)).toFixed(2)}"/>
            <circle cx="482" cy="${(270 - sp * 42).toFixed(1)}" r="${(6 + sp * 7).toFixed(1)}" fill="#475569" opacity="${(0.45 * Math.min(1, sp * 2)).toFixed(2)}"/>
          </g>
          <!-- Ceiling MQ-2 Sensor -->
          <g transform="translate(474, 132)" filter="url(#m3dShadow)">
            <rect x="0" y="0" width="26" height="26" rx="5" fill="#1d4ed8" stroke="#ffffff" stroke-width="1"/>
            <circle cx="13" cy="13" r="8" fill="${m3dState.fireAlarm ? '#ef4444' : '#cbd5e1'}"/>
          </g>
          <!-- Pulsing Big Fire Siren -->
          ${m3dState.fireAlarm ? `
            <circle cx="534" cy="194" r="30" fill="none" stroke="#ef4444" stroke-width="2.5" stroke-dasharray="5 4" class="m3d-pulse"/>
            <circle cx="534" cy="194" r="20" fill="#ef4444" opacity="0.28" class="m3d-pulse"/>
          ` : ''}
          <circle cx="534" cy="194" r="11" fill="#18181b" stroke="${m3dState.fireAlarm ? '#ef4444' : '#64748b'}" stroke-width="2"/>
          <circle cx="534" cy="194" r="3.5" fill="#ffffff"/>
        </g>

        <!-- ===== DRAGGABLE INTERACTIVE ACTORS (60fps Pointer Drag!) ===== -->
        <!-- 1. Draggable Person (John PIR) -->
        <g id="m3dPerson" transform="translate(${m3dState.personX}, ${m3dState.personY})" style="cursor:grab;" filter="url(#m3dShadow)">
          <rect x="-24" y="-34" width="48" height="15" rx="7.5" fill="#111827"/>
          <text x="0" y="-23.5" text-anchor="middle" fill="#ffffff" font-size="7.5" font-weight="800" font-family="sans-serif">Drag me</text>
          <circle cx="0" cy="-9" r="7" fill="#2563eb" stroke="#ffffff" stroke-width="1.4"/>
          <rect x="-7" y="0" width="14" height="18" rx="5" fill="#1e293b" stroke="#ffffff" stroke-width="1.2"/>
        </g>

        <!-- 2. Draggable 3D Car (Babin Gate) -->
        <g id="m3dCar" transform="translate(${carPos.x.toFixed(1)}, ${carPos.y.toFixed(1)})" style="cursor:grab;" filter="url(#m3dShadow)">
          <rect x="-26" y="-34" width="56" height="15" rx="7.5" fill="#111827"/>
          <text x="2" y="-23.5" text-anchor="middle" fill="#ffffff" font-size="7.5" font-weight="800" font-family="sans-serif">Drag Car →</text>
          <rect x="-28" y="-12" width="56" height="22" rx="7" fill="#2563eb" stroke="#1e3a8a" stroke-width="1.4"/>
          <polygon points="-18,-12 -10,-24 14,-24 22,-12" fill="#93c5fd" stroke="#1e3a8a" stroke-width="1.2"/>
          <circle cx="-14" cy="10" r="5.5" fill="#18181b"/><circle cx="14" cy="10" r="5.5" fill="#18181b"/>
        </g>

        <!-- 3. Draggable RFID Card (Kristina Door) -->
        <g id="m3dRfidCard" transform="translate(${m3dState.rfidX}, ${m3dState.rfidY})" style="cursor:grab;" filter="url(#m3dShadow)">
          <rect x="-32" y="-15" width="64" height="30" rx="6" fill="#ffffff" stroke="#2563eb" stroke-width="2"/>
          <rect x="-25" y="-8" width="12" height="10" rx="2" fill="#f59e0b"/>
          <text x="8" y="-1" text-anchor="middle" fill="#1e3a8a" font-size="7.5" font-weight="800" font-family="sans-serif">RFID</text>
          <text x="0" y="10" text-anchor="middle" fill="#2563eb" font-size="6.5" font-weight="700" font-family="sans-serif">Drag to Door</text>
        </g>

        <!-- ===== LIVE SMART HOME MOBILE APP PHONE (Right Side) ===== -->
        <g transform="translate(772, 42)" filter="url(#m3dShadow)">
          <rect x="0" y="0" width="190" height="416" rx="26" fill="#0f172a" stroke="#334155" stroke-width="2"/>
          <rect x="10" y="12" width="170" height="392" rx="18" fill="${m3dState.fireAlarm ? '#fef2f2' : '#ffffff'}"/>
          <rect x="65" y="18" width="60" height="6" rx="3" fill="#cbd5e1"/>
          <text x="95" y="44" text-anchor="middle" fill="#0f172a" font-size="11.5" font-weight="800" font-family="sans-serif">Smart Home App</text>
          <text x="95" y="58" text-anchor="middle" fill="${m3dState.fireAlarm ? '#dc2626' : '#15803d'}" font-size="8.2" font-weight="800" font-family="monospace">${m3dState.fireAlarm ? '🔥 FIRE ALERT! EXIT OPEN' : (overload ? '⚡ OVERLOAD TRIPPED!' : '● ALL 5 SYSTEMS ONLINE')}</text>

          <!-- Phone Control 1: Bulb -->
          <g id="m3dAppBulb" style="cursor:pointer;">
            <rect x="20" y="72" width="150" height="52" rx="10" fill="#f8fafc" stroke="#e2e8f0"/>
            <text x="30" y="90" fill="#0f172a" font-size="8.5" font-weight="800" font-family="sans-serif">Bulb (PIR + App)</text>
            <rect x="116" y="78" width="46" height="20" rx="10" fill="${lightOn ? '#facc15' : '#e2e8f0'}"/>
            <text x="139" y="91" text-anchor="middle" fill="#0f172a" font-size="8" font-weight="800" font-family="sans-serif">${lightOn ? 'ON' : 'OFF'}</text>
            <text x="30" y="112" fill="#64748b" font-size="7.5" font-family="monospace">PIR: ${m3dState.pirMotion ? 'MOTION' : 'EMPTY'} · Tap toggle</text>
          </g>

          <!-- Phone Control 2: 5V Fan -->
          <g id="m3dAppFan" style="cursor:pointer;">
            <rect x="20" y="132" width="150" height="52" rx="10" fill="#f8fafc" stroke="#e2e8f0"/>
            <text x="30" y="150" fill="#0f172a" font-size="8.5" font-weight="800" font-family="sans-serif">5V Fan (App Only)</text>
            <rect x="116" y="138" width="46" height="20" rx="10" fill="${m3dState.fanOn ? '#06b6d4' : '#e2e8f0'}"/>
            <text x="139" y="151" text-anchor="middle" fill="${m3dState.fanOn ? '#ffffff' : '#0f172a'}" font-size="8" font-weight="800" font-family="sans-serif">${m3dState.fanOn ? 'ON' : 'OFF'}</text>
            <text x="30" y="172" fill="#64748b" font-size="7.5" font-family="monospace">Relay CH2 · Tap toggle</text>
          </g>

          <!-- Phone Control 3: Smart Door -->
          <g id="m3dAppDoor" style="cursor:pointer;">
            <rect x="20" y="192" width="150" height="52" rx="10" fill="#f8fafc" stroke="#e2e8f0"/>
            <text x="30" y="210" fill="#0f172a" font-size="8.5" font-weight="800" font-family="sans-serif">Smart Door (SG90)</text>
            <rect x="108" y="198" width="54" height="20" rx="10" fill="${doorOpen ? '#16a34a' : '#2563eb'}"/>
            <text x="135" y="211" text-anchor="middle" fill="#ffffff" font-size="7.8" font-weight="800" font-family="sans-serif">${doorOpen ? 'OPEN' : 'LOCKED'}</text>
            <text x="30" y="232" fill="#64748b" font-size="7.5" font-family="monospace">RFID / App · Tap toggle</text>
          </g>

          <!-- Phone Status 4 & 5: Gate + Power -->
          <rect x="20" y="252" width="150" height="54" rx="10" fill="#f8fafc" stroke="#e2e8f0"/>
          <text x="30" y="270" fill="#0f172a" font-size="8.2" font-weight="800" font-family="monospace">Gate : ${gateOpen ? 'OPEN (90°)' : 'CLOSED'} (${distCm}cm)</text>
          <text x="30" y="286" fill="${overload ? '#dc2626' : '#0f766e'}" font-size="8.2" font-weight="800" font-family="monospace">Power: 228V · ${wattsLabel}</text>
          <text x="30" y="300" fill="${m3dState.fireAlarm ? '#dc2626' : '#15803d'}" font-size="8" font-weight="800" font-family="monospace">MQ-2 : ${m3dState.fireAlarm ? 'SMOKE! ALARM' : (m3dState.smokeRising ? 'RISING...' : 'CLEAN AIR')}</text>

          <!-- Phone Action Button: Release Smoke / Silence -->
          <g id="m3dAppFireBtn" style="cursor:pointer;">
            <rect x="20" y="318" width="150" height="34" rx="10" fill="${m3dState.fireAlarm ? '#dc2626' : '#111827'}"/>
            <text x="95" y="339" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="800" font-family="sans-serif">${m3dState.fireAlarm ? 'Silence & Clear Alarm' : 'Test Smoke / Gas Leak'}</text>
          </g>
          <g id="m3dAppResetBtn" style="cursor:pointer;">
            <rect x="20" y="360" width="150" height="28" rx="8" fill="#f1f5f9" stroke="#cbd5e1"/>
            <text x="95" y="378" text-anchor="middle" fill="#334155" font-size="8.5" font-weight="700" font-family="sans-serif">Reset All Systems</text>
          </g>
        </g>

        <!-- ===== FLOATING DEVICE + PRICE CALLOUT BADGES ===== -->
        ${tag(390, 32, 'ESP32 Wi-Fi Hub', 'Rs. 850', 'john', '#2563eb')}
        ${tag(146, 108, 'John: PIR + Relay + Bulb/Fan', formatNPR(subtotals.john || 0), 'john', '#eab308')}
        ${tag(434, 444, 'Kristina: RFID + Keypad + LCD + SG90', formatNPR(subtotals.kristina || 0), 'kristina', '#7c3aed')}
        ${tag(138, 412, 'Babin: HC-SR04 + MG995 + IR', formatNPR(subtotals.babin || 0), 'babin', '#f97316')}
        ${tag(636, 390, 'Manita: ZMPT + ACS712 + Relay', formatNPR(subtotals.manita || 0), 'manita', '#0d9488')}
        ${tag(616, 108, 'Yujal: MQ-2 + Buzzer + 9V', formatNPR(subtotals.yujal || 0), 'yujal', '#dc2626')}
      </svg>
    `;

    const visibleWiring = MASTER_WIRING_ROWS.filter(r => f === 'all' || r.m === f);
    const visibleMembers = members.filter(m => f === 'all' || m.id === f);

    model3dRoot.innerHTML = `
      <!-- Leader Live Budget Summary Strip -->
      <div class="m3d-stats-grid">
        <div class="m3d-stat-card primary">
          <span class="m3d-stat-label">Combined Grand Total</span>
          <strong class="m3d-stat-val">${formatNPR(grandTotal)}</strong>
          <span class="m3d-stat-sub">${totalItems} items · 5 subsystems</span>
        </div>
        <div class="m3d-stat-card">
          <span class="m3d-stat-label">Bought So Far</span>
          <strong class="m3d-stat-val green">${formatNPR(boughtTotal)}</strong>
          <span class="m3d-stat-sub">${boughtItems} of ${totalItems} bought</span>
        </div>
        <div class="m3d-stat-card">
          <span class="m3d-stat-label">Remaining to Buy</span>
          <strong class="m3d-stat-val amber">${formatNPR(remainingTotal)}</strong>
          <span class="m3d-stat-sub">Live synced to all 5 phones</span>
        </div>
      </div>

      <!-- Interactive 3D Combined House Card -->
      <div class="m3d-card">
        <div class="m3d-card-head">
          <div>
            <h3>All 5 Subsystems Combined — Interactive 3D Prototype</h3>
            <p class="m3d-sub">Drag the <strong>Person</strong>, <strong>Car</strong>, or <strong>RFID Card</strong> · Click <strong>Stove</strong>, <strong>Meter</strong>, or <strong>Phone App</strong></p>
          </div>
          <div class="m3d-toggles">
            <button type="button" id="m3dToggleWires" class="m3d-chip ${m3dState.showWires ? 'active' : ''}">Wiring: ${m3dState.showWires ? 'ON' : 'OFF'}</button>
            <button type="button" id="m3dTogglePrices" class="m3d-chip ${m3dState.showPrices ? 'active' : ''}">Prices: ${m3dState.showPrices ? 'ON' : 'OFF'}</button>
          </div>
        </div>

        <div class="m3d-filter-row">
          <button type="button" class="m3d-filter-pill ${f === 'all' ? 'active' : ''}" data-m3d-filter="all">All 5 Combined</button>
          ${members.map(m => `
            <button type="button" class="m3d-filter-pill ${f === m.id ? 'active' : ''}" data-m3d-filter="${m.id}">
              ${escapeHtml(m.name.split(' ')[0])} · ${formatNPR(subtotals[m.id] || 0)}
            </button>
          `).join('')}
        </div>

        <div class="m3d-stage">${svg3d}</div>

        <div class="sim-status ${m3dState.fireAlarm || overload ? 'alert' : ''}" id="m3dLiveStatus">${escapeHtml(m3dState.statusText)}</div>
      </div>

      <!-- Complete Hardware Wiring & Power Architecture (Nothing Missed) -->
      <div class="m3d-card">
        <div class="m3d-card-head">
          <div>
            <h3>How Everything Connects — Complete Pin &amp; Power Map</h3>
            <p class="m3d-sub">Exact ESP32 GPIO pins, power rails, and jumper wire counts across all 5 subsystems</p>
          </div>
        </div>
        <div class="m3d-arch-note">
          <strong>Leader Hardware Architecture Tip:</strong> All 5 subsystems together need ~20 GPIOs + SPI + I2C + 2 ADC + 2 Servos. For a reliable, lag-free demo, split cleanly into <strong>2 ESP32 Hubs</strong> connected over Wi-Fi to the same Firebase cloud: <strong>ESP32 #1 (Indoor: Lighting + Door + Fire)</strong> and <strong>ESP32 #2 (Outdoor/Utility: Car Gate + Electricity Monitor)</strong>. Always power Servos (SG90 + MG995) from the <strong>5V 2A adapter</strong> and tie all <strong>GND</strong> pins together (Common Ground).
        </div>
        <div class="m3d-table-wrap">
          <table class="m3d-table">
            <thead>
              <tr>
                <th>Hub</th>
                <th>Device</th>
                <th>Exact ESP32 Pins</th>
                <th>Power Rail</th>
                <th>Wires</th>
              </tr>
            </thead>
            <tbody>
              ${visibleWiring.map(r => `
                <tr>
                  <td><span class="m3d-hub-tag">${escapeHtml(r.hub)}</span></td>
                  <td><strong>${escapeHtml(r.device)}</strong></td>
                  <td><code>${escapeHtml(r.pins)}</code></td>
                  <td>${escapeHtml(r.power)}</td>
                  <td>${escapeHtml(r.wires)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Master Equipment & Budget Checklist (Live-Synced) -->
      <div class="m3d-card">
        <div class="m3d-card-head">
          <div>
            <h3>Complete Shopping &amp; Budget List (Live Synced)</h3>
            <p class="m3d-sub">Check off items as you buy · Tap any green price badge to edit or × to remove</p>
          </div>
        </div>
        ${visibleMembers.map(m => {
          const mSub = subtotals[m.id] || 0;
          return `
            <div class="m3d-member-group">
              <div class="m3d-group-head">
                <div>
                  <strong>${escapeHtml(m.name)}</strong>
                  <span class="m3d-group-sub">${escapeHtml(m.subsystem)}</span>
                </div>
                <span class="m3d-group-total">${formatNPR(mSub)}</span>
              </div>
              ${m.items.map(item => `
                <div class="bp-equip-row ${item.bought ? 'bought' : ''}">
                  <div class="bp-equip-left">
                    <input type="checkbox" class="checkbox m3d-item-check" data-member-id="${m.id}" data-item-id="${item.id}" ${item.bought ? 'checked' : ''} />
                    <button type="button" class="item-thumb-btn m3d-thumb" data-member-id="${m.id}" data-item-id="${item.id}">
                      <img src="${getItemImageUrl(item)}" alt="${escapeHtml(item.name)}" loading="lazy" onerror="this.onerror=null;this.src='/images/default.svg';" />
                    </button>
                    <div style="min-width:0;">
                      <div class="row-title">${escapeHtml(item.name)}</div>
                      ${item.note ? `<div class="row-note">${escapeHtml(item.note)}</div>` : ''}
                    </div>
                  </div>
                  <div class="bp-equip-right">
                    <button type="button" class="bp-equip-price bp-equip-edit-btn m3d-edit-btn" data-member-id="${m.id}" data-item-id="${item.id}" title="Tap to edit name or price">${formatNPR(item.price)}</button>
                    <button type="button" class="bp-equip-del-btn m3d-del-btn" data-member-id="${m.id}" data-item-id="${item.id}" title="Remove item" aria-label="Remove item">×</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `;
        }).join('')}

        <div class="m3d-extras-box">
          <strong>Leader Don't-Forget Checklist (Shop Extras):</strong>
          <ul>
            <li><strong>2nd ESP32 DevKit + USB Data Cable</strong> (~Rs. 1,000) — only if using the recommended 2-ESP32 Hub split.</li>
            <li><strong>Jumper Wires:</strong> 2× packs Male-to-Female (80 pcs) + 1× pack Male-to-Male (40 pcs) (~Rs. 360 total — covers all 5 members).</li>
            <li><strong>Tools &amp; Model Base:</strong> Small flathead screwdriver (relay terminals), electrical tape, foamboard/cardboard + hot glue (~Rs. 250).</li>
          </ul>
        </div>
      </div>
    `;

    // Helper: Convert client pointer coords to SVG 980x500 coords
    const svgEl = document.getElementById('m3dSvg');
    const toSvgPt = e => {
      const rect = svgEl.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * 980,
        y: ((e.clientY - rect.top) / rect.height) * 500
      };
    };

    // Helper: Slow-rising smoke/gas animation (~2.2s until reaching MQ-2)
    const triggerSlowSmoke = () => {
      if (m3dSmokeRaf) cancelAnimationFrame(m3dSmokeRaf);
      if (m3dState.fireAlarm) {
        stopBuzzerAlarm();
        m3dState.fireAlarm = false;
        m3dState.smokeRising = false;
        m3dState.smokeProgress = 0;
        m3dState.statusText = 'Alarm silenced & kitchen air cleared.';
        renderModel3d();
        return;
      }
      m3dState.smokeRising = true;
      m3dState.smokeProgress = 0.02;
      m3dState.statusText = 'Smoke / LPG rising slowly toward ceiling MQ-2 sensor...';
      renderModel3d();
      const start = performance.now();
      const duration = 2200;
      const step = now => {
        const p = Math.min(1, (now - start) / duration);
        m3dState.smokeProgress = p;
        const plume = document.getElementById('m3dSmokePlume');
        if (plume) {
          plume.setAttribute('opacity', '1');
          const circles = plume.querySelectorAll('circle');
          if (circles[0]) { circles[0].setAttribute('cy', (254 - p * 92).toFixed(1)); circles[0].setAttribute('r', (8 + p * 10).toFixed(1)); circles[0].setAttribute('opacity', (0.65 * Math.min(1, p * 2)).toFixed(2)); }
          if (circles[1]) { circles[1].setAttribute('cy', (264 - p * 68).toFixed(1)); circles[1].setAttribute('r', (7 + p * 9).toFixed(1)); circles[1].setAttribute('opacity', (0.55 * Math.min(1, p * 2)).toFixed(2)); }
          if (circles[2]) { circles[2].setAttribute('cy', (270 - p * 42).toFixed(1)); circles[2].setAttribute('r', (6 + p * 7).toFixed(1)); circles[2].setAttribute('opacity', (0.45 * Math.min(1, p * 2)).toFixed(2)); }
        }
        if (p < 1) {
          m3dSmokeRaf = requestAnimationFrame(step);
        } else {
          m3dState.smokeRising = false;
          m3dState.fireAlarm = true;
          m3dState.statusText = '🔥 MQ-2 DETECTED SMOKE! Siren ON · Door AUTO-UNLOCKED · Lights ON!';
          startBuzzerAlarm();
          renderModel3d();
        }
      };
      m3dSmokeRaf = requestAnimationFrame(step);
    };

    // 1. 60fps Draggable Person (PIR Auto Bulb)
    const personEl = document.getElementById('m3dPerson');
    if (personEl && svgEl) {
      personEl.addEventListener('pointerdown', e => {
        e.preventDefault();
        isUserDraggingSim = true;
        personEl.setPointerCapture(e.pointerId);
        personEl.style.cursor = 'grabbing';
        const onMove = ev => {
          const pt = toSvgPt(ev);
          m3dState.personX = Math.max(200, Math.min(390, pt.x));
          m3dState.personY = Math.max(180, Math.min(335, pt.y));
          personEl.setAttribute('transform', `translate(${m3dState.personX.toFixed(1)}, ${m3dState.personY.toFixed(1)})`);
          const inZone = m3dState.personX > 228 && m3dState.personX < 368 && m3dState.personY > 225 && m3dState.personY < 308;
          if (inZone !== m3dState.pirMotion) {
            m3dState.pirMotion = inZone;
            m3dState.lightManual = null;
            m3dState.statusText = inZone
              ? 'PIR HC-SR501: Motion detected! Bulb AUTO-ON (5V Fan stays App-only).'
              : 'PIR HC-SR501: Room empty — Bulb AUTO-OFF.';
            const cone = document.getElementById('m3dLightCone');
            const glow = document.getElementById('m3dBulbGlow');
            const core = document.getElementById('m3dBulbCore');
            const st = document.getElementById('m3dLiveStatus');
            if (cone) cone.setAttribute('opacity', inZone ? '0.30' : '0');
            if (glow) { glow.setAttribute('r', inZone ? '20' : '11'); glow.setAttribute('fill', inZone ? '#fde047' : '#cbd5e1'); }
            if (core) core.setAttribute('fill', inZone ? '#facc15' : '#e2e8f0');
            if (st) st.textContent = m3dState.statusText;
          }
        };
        const onUp = () => {
          isUserDraggingSim = false;
          personEl.style.cursor = 'grab';
          personEl.removeEventListener('pointermove', onMove);
          personEl.removeEventListener('pointerup', onUp);
          renderModel3d();
        };
        personEl.addEventListener('pointermove', onMove);
        personEl.addEventListener('pointerup', onUp);
      });
    }

    // 2. 60fps Draggable 3D Car (HC-SR04 + MG995 Gate)
    const carEl = document.getElementById('m3dCar');
    if (carEl && svgEl) {
      carEl.addEventListener('pointerdown', e => {
        e.preventDefault();
        isUserDraggingSim = true;
        carEl.setPointerCapture(e.pointerId);
        carEl.style.cursor = 'grabbing';
        const onMove = ev => {
          const pt = toSvgPt(ev);
          const t = Math.max(0, Math.min(1, (pt.x - 112) / 184));
          m3dState.carT = t;
          const pos = m3dCarPos(t);
          const d = m3dCarDistCm(t);
          const open = t >= 0.25 && t <= 0.72;
          m3dState.gateOpen = open;
          carEl.setAttribute('transform', `translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`);
          const arm = document.getElementById('m3dGateArm');
          const dt = document.getElementById('m3dDistText');
          const st = document.getElementById('m3dLiveStatus');
          if (arm) arm.style.transform = `rotate(${open ? -74 : 0}deg)`;
          if (dt) dt.textContent = `${d} cm`;
          m3dState.statusText = open
            ? `HC-SR04: Vehicle detected (${d} cm) · MG995 Gate LIFTED 90° OPEN!`
            : (t > 0.72 ? 'IR Exit Sensor: Car cleared compound · Gate AUTO-CLOSED.' : `Driveway clear (${d} cm) · Gate CLOSED.`);
          if (st) st.textContent = m3dState.statusText;
        };
        const onUp = () => {
          isUserDraggingSim = false;
          carEl.style.cursor = 'grab';
          carEl.removeEventListener('pointermove', onMove);
          carEl.removeEventListener('pointerup', onUp);
          renderModel3d();
        };
        carEl.addEventListener('pointermove', onMove);
        carEl.addEventListener('pointerup', onUp);
      });
    }

    // 3. 60fps Draggable RFID Card (Auto-Unlock on Reader, Auto-Lock when Removed!)
    const rfidEl = document.getElementById('m3dRfidCard');
    if (rfidEl && svgEl) {
      rfidEl.addEventListener('pointerdown', e => {
        e.preventDefault();
        isUserDraggingSim = true;
        rfidEl.setPointerCapture(e.pointerId);
        rfidEl.style.cursor = 'grabbing';
        const onMove = ev => {
          const pt = toSvgPt(ev);
          m3dState.rfidX = Math.max(260, Math.min(540, pt.x));
          m3dState.rfidY = Math.max(260, Math.min(445, pt.y));
          rfidEl.setAttribute('transform', `translate(${m3dState.rfidX.toFixed(1)}, ${m3dState.rfidY.toFixed(1)})`);
          const near = Math.hypot(m3dState.rfidX - 425, m3dState.rfidY - 319) < 42;
          if (near !== m3dState.rfidOnReader) {
            m3dState.rfidOnReader = near;
            if (near) {
              playTone(1500, 110, 'sine', 0.12);
              m3dState.statusText = 'RFID-RC522: Card accepted! SG90 Door UNLOCKED.';
            } else {
              m3dState.statusText = 'RFID Card removed · SG90 Door AUTO-LOCKED.';
            }
            const st = document.getElementById('m3dLiveStatus');
            const rdr = document.getElementById('m3dRfidReader');
            if (st) st.textContent = m3dState.statusText;
            if (rdr) rdr.setAttribute('fill', near ? '#16a34a' : '#1d4ed8');
          }
        };
        const onUp = () => {
          isUserDraggingSim = false;
          rfidEl.style.cursor = 'grab';
          rfidEl.removeEventListener('pointermove', onMove);
          rfidEl.removeEventListener('pointerup', onUp);
          renderModel3d();
        };
        rfidEl.addEventListener('pointermove', onMove);
        rfidEl.addEventListener('pointerup', onUp);
      });
    }

    // 4. Direct Clicks on 3D House & Mobile Phone App
    const bindClick = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
    bindClick('m3dToggleWires', () => { m3dState.showWires = !m3dState.showWires; renderModel3d(); });
    bindClick('m3dTogglePrices', () => { m3dState.showPrices = !m3dState.showPrices; renderModel3d(); });
    bindClick('m3dBulbCore', () => { m3dState.lightManual = !lightOn; m3dState.statusText = `Bulb manually turned ${m3dState.lightManual ? 'ON' : 'OFF'}.`; renderModel3d(); });
    bindClick('m3dAppBulb', () => { m3dState.lightManual = !lightOn; m3dState.statusText = `Mobile App: Bulb ${m3dState.lightManual ? 'ON' : 'OFF'}.`; renderModel3d(); });
    bindClick('m3dFanBtn', () => { m3dState.fanOn = !m3dState.fanOn; m3dState.statusText = `5V Fan ${m3dState.fanOn ? 'SPINNING ON' : 'OFF'} (Relay CH2).`; renderModel3d(); });
    bindClick('m3dAppFan', () => { m3dState.fanOn = !m3dState.fanOn; m3dState.statusText = `Mobile App: 5V Fan ${m3dState.fanOn ? 'ON' : 'OFF'}.`; renderModel3d(); });
    bindClick('m3dDoorToggle', () => { m3dState.doorManual = !doorOpen; playTone(1200, 90, 'sine', 0.1); m3dState.statusText = `Smart Door ${m3dState.doorManual ? 'UNLOCKED' : 'LOCKED'}.`; renderModel3d(); });
    bindClick('m3dAppDoor', () => { m3dState.doorManual = !doorOpen; playTone(1200, 90, 'sine', 0.1); m3dState.statusText = `Mobile App: Door ${m3dState.doorManual ? 'UNLOCKED' : 'LOCKED'}.`; renderModel3d(); });
    bindClick('m3dMeterBox', () => {
      m3dState.loadLevel = (m3dState.loadLevel + 1) % 3;
      if (m3dState.loadLevel === 2) {
        playTone(900, 260, 'sawtooth', 0.12);
        m3dState.statusText = '⚡ OVERLOAD (2250W > 1800W)! Manita 1-CH Safety Relay TRIPPED!';
      } else {
        m3dState.statusText = `Electricity Monitor: 228V AC · ${m3dState.loadLevel === 1 ? '1450W High Load (OK)' : '420W Normal Load'}.`;
      }
      renderModel3d();
    });
    bindClick('m3dStoveTrigger', triggerSlowSmoke);
    bindClick('m3dAppFireBtn', triggerSlowSmoke);
    bindClick('m3dAppResetBtn', () => {
      if (m3dSmokeRaf) cancelAnimationFrame(m3dSmokeRaf);
      stopBuzzerAlarm();
      Object.assign(m3dState, {
        personX: 256, personY: 252, pirMotion: false, lightManual: null, fanOn: false,
        rfidX: 336, rfidY: 408, rfidOnReader: false, doorManual: false,
        carT: 0.05, gateOpen: false, loadLevel: 0, smokeRising: false, smokeProgress: 0, fireAlarm: false,
        statusText: 'All 5 subsystems reset. Drag Person, Car, or RFID Card to test!'
      });
      renderModel3d();
    });

    model3dRoot.querySelectorAll('[data-m3d-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        m3dState.filter = btn.dataset.m3dFilter;
        renderModel3d();
      });
    });

    model3dRoot.querySelectorAll('.m3d-item-check').forEach(chk => {
      chk.addEventListener('change', async () => {
        await api(`/api/members/${chk.dataset.memberId}/items/${chk.dataset.itemId}`, 'PATCH', { bought: chk.checked });
        showSavedToast(chk.checked ? 'Marked bought & synced' : 'Updated & synced');
      });
    });

    model3dRoot.querySelectorAll('.m3d-edit-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const mem = members.find(x => x.id === btn.dataset.memberId);
        const item = mem && mem.items.find(i => i.id === btn.dataset.itemId);
        if (!item) return;
        editingItemContext = { memberId: mem.id, itemId: item.id };
        editItemName.value = item.name;
        editItemPrice.value = item.price;
        editItemModal.classList.remove('hidden');
        setTimeout(() => editItemPrice.focus(), 60);
      });
    });

    model3dRoot.querySelectorAll('.m3d-del-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        await api(`/api/members/${btn.dataset.memberId}/items/${btn.dataset.itemId}`, 'DELETE');
        showSavedToast('Item removed & synced to all 5 devices');
      });
    });

    model3dRoot.querySelectorAll('.m3d-thumb').forEach(btn => {
      btn.addEventListener('click', () => {
        const mem = members.find(x => x.id === btn.dataset.memberId);
        const item = mem && mem.items.find(i => i.id === btn.dataset.itemId);
        if (!item) return;
        photoModalTitle.textContent = item.name;
        photoModalImg.src = getItemImageUrl(item);
        photoModalImg.onerror = () => { photoModalImg.src = '/images/default.svg'; };
        photoModalNote.textContent = item.note || mem.subsystem;
        photoModalPrice.textContent = formatNPR(item.price);
        photoModal.classList.remove('hidden');
      });
    });
  }

  let activeWiringFilter = 'all'; // 'all' | 'hub1' | 'hub2' | 'john' | 'kristina' | 'babin' | 'manita' | 'yujal'

  function buildMasterWiringSvg(filter) {
    const dim = ids => (filter === 'all' || ids.includes(filter) ? 1 : 0.16);
    const box = (x, y, w, h, fill, stroke, title, line1, line2, idList) => `
      <g transform="translate(${x}, ${y})" opacity="${dim(idList)}" filter="url(#wShadow)">
        <rect x="0" y="0" width="${w}" height="${h}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
        <text x="${w / 2}" y="18" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800" font-family="sans-serif">${title}</text>
        <text x="${w / 2}" y="33" text-anchor="middle" fill="#e2e8f0" font-size="8" font-weight="700" font-family="monospace">${line1}</text>
        ${line2 ? `<text x="${w / 2}" y="46" text-anchor="middle" fill="#fde047" font-size="7.5" font-weight="700" font-family="monospace">${line2}</text>` : ''}
      </g>
    `;
    const mcu = (x, y, title, sub, idList) => `
      <g transform="translate(${x}, ${y})" opacity="${dim(idList)}" filter="url(#wShadow)">
        <rect x="26" y="0" width="68" height="18" rx="2" fill="#27272a" stroke="#52525b"/>
        <path d="M34,13 V5 H42 V12 H50 V5 H58 V12 H66 V5 H74 V12 H82 V5" fill="none" stroke="#71717a" stroke-width="1.8"/>
        <rect x="0" y="16" width="120" height="186" rx="7" fill="#18181b" stroke="#3b82f6" stroke-width="2"/>
        <rect x="20" y="26" width="80" height="58" rx="4" fill="#64748b" stroke="#94a3b8"/>
        <text x="60" y="51" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="800" font-family="sans-serif">${title}</text>
        <text x="60" y="67" text-anchor="middle" fill="#dbeafe" font-size="8" font-weight="700" font-family="monospace">${sub}</text>
        <circle cx="10" cy="40" r="2.6" fill="#eab308"/><circle cx="10" cy="64" r="2.6" fill="#eab308"/><circle cx="10" cy="88" r="2.6" fill="#eab308"/><circle cx="10" cy="112" r="2.6" fill="#eab308"/><circle cx="10" cy="136" r="2.6" fill="#eab308"/><circle cx="10" cy="160" r="2.6" fill="#eab308"/><circle cx="10" cy="184" r="2.6" fill="#eab308"/>
        <circle cx="110" cy="40" r="2.6" fill="#eab308"/><circle cx="110" cy="64" r="2.6" fill="#eab308"/><circle cx="110" cy="88" r="2.6" fill="#eab308"/><circle cx="110" cy="112" r="2.6" fill="#eab308"/><circle cx="110" cy="136" r="2.6" fill="#eab308"/><circle cx="110" cy="160" r="2.6" fill="#eab308"/><circle cx="110" cy="184" r="2.6" fill="#eab308"/>
        <circle cx="24" cy="164" r="3.5" fill="#ef4444"/>
        <rect x="44" y="190" width="32" height="14" rx="2" fill="#cbd5e1" stroke="#64748b"/>
      </g>
    `;

    return `
      <svg id="masterWiringSvg" viewBox="0 0 980 610" xmlns="http://www.w3.org/2000/svg" class="m3d-svg">
        <defs>
          <filter id="wShadow" x="-12%" y="-12%" width="128%" height="128%">
            <feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#0f172a" flood-opacity="0.16"/>
          </filter>
        </defs>
        <rect width="980" height="610" fill="#e5e7eb"/>
        <rect x="0" y="0" width="980" height="40" fill="#ffffff"/>
        <line x1="0" y1="40" x2="980" y2="40" stroke="#d1d5db" stroke-width="1"/>
        <text x="18" y="25" fill="#0f172a" font-size="13.5" font-weight="800" font-family="sans-serif">Complete Smart Home Master Wiring — Microprocessors to All 5 Subsystems</text>
        <rect x="836" y="9" width="126" height="22" rx="11" fill="#eff6ff" stroke="#bfdbfe"/>
        <text x="899" y="24" text-anchor="middle" fill="#1d4ed8" font-size="10" font-weight="700" font-family="monospace">TAP TO ZOOM</text>

        <!-- ===== SECTION 1: ESP32 #1 (INDOOR HUB: JOHN + KRISTINA + YUJAL) ===== -->
        <rect x="18" y="52" width="944" height="252" rx="12" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.3"/>
        <text x="32" y="72" fill="#1e3a8a" font-size="10.5" font-weight="800" font-family="sans-serif">HUB #1 — ESP32 INDOOR CONTROLLER (John Lighting + Kristina Smart Door + Yujal Fire)</text>

        <!-- Hub #1 Wires -->
        <g fill="none" stroke-width="2.6" stroke-linejoin="round">
          <!-- John PIR -> IO 13 -->
          <path d="M236,112 H370 V142 H430" stroke="#eab308" opacity="${dim(['hub1','john'])}"/>
          <!-- John 4-CH Relay -> IO 26 & IO 27 -->
          <path d="M236,184 H384 V166 H430" stroke="#16a34a" opacity="${dim(['hub1','john'])}"/>
          <path d="M236,196 H394 V190 H430" stroke="#2563eb" opacity="${dim(['hub1','john'])}"/>
          <!-- Yujal MQ-2 -> IO 36 -->
          <path d="M236,262 H404 V214 H430" stroke="#dc2626" opacity="${dim(['hub1','yujal'])}"/>
          <!-- Kristina RFID -> SPI 5/18/19/23 (3.3V) -->
          <path d="M550,122 H648 V112 H720" stroke="#2563eb" opacity="${dim(['hub1','kristina'])}"/>
          <!-- Kristina LCD + Keypad -> I2C 21/22 -->
          <path d="M550,158 H662 V178 H720" stroke="#7c3aed" opacity="${dim(['hub1','kristina'])}"/>
          <!-- Kristina SG90 Servo -> IO 15 -->
          <path d="M550,194 H650 V234 H720" stroke="#f97316" opacity="${dim(['hub1','kristina'])}"/>
          <!-- Yujal Buzzer + LEDs -> IO 16/17/4 -->
          <path d="M550,242 H634 V276 H720" stroke="#ef4444" opacity="${dim(['hub1','yujal'])}"/>
        </g>

        <!-- Hub #1 Left Devices (John + Yujal MQ-2) -->
        ${box(36, 84, 200, 56, '#1e3a8a', '#172554', 'JOHN · PIR HC-SR501', 'OUT → GPIO 13', '5V + GND (3× F-M)', ['hub1','john'])}
        ${box(36, 154, 200, 62, '#dc2626', '#991b1b', 'JOHN · 4-CH RELAY + BULB/FAN', 'IN1→IO 26 · IN2→IO 27', '5V + GND · COM/NO → Bulb & Fan', ['hub1','john'])}
        ${box(36, 232, 200, 56, '#0369a1', '#0c4a6e', 'YUJAL · MQ-2 SMOKE / LPG', 'AO → GPIO 36 (VP ADC)', '5V + GND (3× F-M)', ['hub1','yujal'])}

        <!-- Hub #1 Center ESP32 -->
        ${mcu(430, 82, 'ESP32 #1', 'INDOOR HUB', ['hub1','john','kristina','yujal'])}

        <!-- Hub #1 Right Devices (Kristina + Yujal Buzzer) -->
        ${box(720, 84, 224, 54, '#1d4ed8', '#1e3a8a', 'KRISTINA · RFID-RC522', 'SPI: 5 · 18 · 19 · 23', '3.3V ONLY! + GND (7× F-M)', ['hub1','kristina'])}
        ${box(720, 148, 224, 54, '#15803d', '#14532d', 'KRISTINA · 16x2 I2C LCD + KEYPAD', 'I2C: SDA 21 · SCL 22', '5V + GND (4× F-M + Keypad)', ['hub1','kristina'])}
        ${box(720, 210, 224, 44, '#ea580c', '#9a3412', 'KRISTINA · SG90 DOOR SERVO', 'PWM → GPIO 15 · 5V 2A + GND', '', ['hub1','kristina'])}
        ${box(720, 260, 224, 36, '#991b1b', '#7f1d1d', 'YUJAL · 5V BUZZER + LEDs + 9V', 'IO 16 (Buzz) · IO 17/4 (LEDs)', '', ['hub1','yujal'])}

        <!-- Wi-Fi / Firebase Sync Link Between ESP32 #1 & #2 -->
        <line x1="490" y1="286" x2="490" y2="352" stroke="#2563eb" stroke-width="2.6" stroke-dasharray="6 4"/>
        <rect x="372" y="308" width="236" height="22" rx="11" fill="#dbeafe" stroke="#60a5fa"/>
        <text x="490" y="323" text-anchor="middle" fill="#1e40af" font-size="9" font-weight="800" font-family="monospace">WI-FI / FIREBASE LIVE SYNC + COMMON GND</text>

        <!-- ===== SECTION 2: ESP32 #2 (OUTDOOR & POWER HUB: BABIN + MANITA) ===== -->
        <rect x="18" y="336" width="944" height="232" rx="12" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.3"/>
        <text x="32" y="356" fill="#0f766e" font-size="10.5" font-weight="800" font-family="sans-serif">HUB #2 — ESP32 GATE &amp; POWER CONTROLLER (Babin Automated Gate + Manita Electricity Monitor)</text>

        <!-- Hub #2 Wires -->
        <g fill="none" stroke-width="2.6" stroke-linejoin="round">
          <path d="M236,398 H372 V408 H430" stroke="#eab308" opacity="${dim(['hub2','babin'])}"/>
          <path d="M236,464 H384 V444 H430" stroke="#16a34a" opacity="${dim(['hub2','babin'])}"/>
          <path d="M236,528 H398 V482 H430" stroke="#f97316" opacity="${dim(['hub2','babin'])}"/>
          <path d="M550,408 H648 V398 H720" stroke="#eab308" opacity="${dim(['hub2','manita'])}"/>
          <path d="M550,444 H662 V464 H720" stroke="#0d9488" opacity="${dim(['hub2','manita'])}"/>
          <path d="M550,482 H648 V528 H720" stroke="#dc2626" opacity="${dim(['hub2','manita'])}"/>
        </g>

        <!-- Hub #2 Left Devices (Babin) -->
        ${box(36, 370, 200, 54, '#1d4ed8', '#1e3a8a', 'BABIN · HC-SR04 ULTRASONIC', 'TRIG→IO 12 · ECHO→IO 14', '5V + GND (4× F-M)', ['hub2','babin'])}
        ${box(36, 434, 200, 54, '#0369a1', '#0c4a6e', 'BABIN · IR EXIT SENSOR', 'OUT → GPIO 33', '3.3V/5V + GND (3× F-M)', ['hub2','babin'])}
        ${box(36, 498, 200, 58, '#18181b', '#3f3f46', 'BABIN · MG995 SERVO + 5V 2A', 'PWM → GPIO 25', 'External 5V 2A + Common GND!', ['hub2','babin'])}

        <!-- Hub #2 Center ESP32 -->
        ${mcu(430, 354, 'ESP32 #2', 'GATE & POWER', ['hub2','babin','manita'])}

        <!-- Hub #2 Right Devices (Manita) -->
        ${box(720, 370, 224, 54, '#1d4ed8', '#1e3a8a', 'MANITA · ZMPT101B VOLTAGE', 'OUT → GPIO 34 (ADC1)', '5V + GND (Insulated Box)', ['hub2','manita'])}
        ${box(720, 434, 224, 54, '#0f766e', '#115e59', 'MANITA · ACS712 20A CURRENT', 'OUT → GPIO 35 (ADC1)', 'Wired in series w/ test load', ['hub2','manita'])}
        ${box(720, 498, 224, 58, '#dc2626', '#991b1b', 'MANITA · 1-CH CUTOFF RELAY', 'IN → GPIO 32', 'Trips AC load if >1800W', ['hub2','manita'])}

        <!-- Wire Legend Footer -->
        <g transform="translate(18, 576)">
          <rect x="0" y="0" width="944" height="26" rx="7" fill="#ffffff" stroke="#d1d5db"/>
          <circle cx="22" cy="13" r="4.5" fill="#dc2626"/><text x="32" y="16.5" fill="#334155" font-size="9.5" font-weight="700" font-family="sans-serif">5V / Fire / Cutoff</text>
          <circle cx="154" cy="13" r="4.5" fill="#eab308"/><text x="164" y="16.5" fill="#334155" font-size="9.5" font-weight="700" font-family="sans-serif">Sensor Input (PIR/US/ADC)</text>
          <circle cx="332" cy="13" r="4.5" fill="#16a34a"/><text x="342" y="16.5" fill="#334155" font-size="9.5" font-weight="700" font-family="sans-serif">Relay / IR Control</text>
          <circle cx="468" cy="13" r="4.5" fill="#2563eb"/><text x="478" y="16.5" fill="#334155" font-size="9.5" font-weight="700" font-family="sans-serif">SPI / Fan / Wi-Fi Sync</text>
          <circle cx="624" cy="13" r="4.5" fill="#7c3aed"/><text x="634" y="16.5" fill="#334155" font-size="9.5" font-weight="700" font-family="sans-serif">I2C LCD &amp; Keypad</text>
          <circle cx="762" cy="13" r="4.5" fill="#f97316"/><text x="772" y="16.5" fill="#334155" font-size="9.5" font-weight="700" font-family="sans-serif">Servo PWM (SG90 / MG995)</text>
        </g>
      </svg>
    `;
  }

  function renderWiring() {
    if (!appState || !wiringRoot) return;
    const f = activeWiringFilter;
    const masterSvg = buildAllCombinedWokwiSvg(f);
    const filteredRows = MASTER_WIRING_ROWS.filter(r => {
      if (f === 'all') return true;
      if (f === 'hub1') return r.hub.includes('#1');
      if (f === 'hub2') return r.hub.includes('#2');
      return r.m === f;
    });

    const info = COMPONENT_INFO[selectedWiringComp] || COMPONENT_INFO.esp1;

    wiringRoot.innerHTML = `
      <div class="m3d-card">
        <div class="m3d-card-head">
          <div>
            <h3>Master Microprocessor Wiring Diagram</h3>
            <p class="m3d-sub">Click any hardware component on the board to see what it is &amp; its main work</p>
          </div>
          <div class="m3d-toggles">
            <button type="button" id="masterWiringZoomBtn" class="m3d-chip active">Zoom Full Screen</button>
          </div>
        </div>
        <div class="m3d-filter-row">
          <button type="button" class="m3d-filter-pill ${f === 'all' ? 'active' : ''}" data-wf="all">All 5 Combined</button>
          <button type="button" class="m3d-filter-pill ${f === 'hub1' ? 'active' : ''}" data-wf="hub1">ESP32 #1 (Indoor)</button>
          <button type="button" class="m3d-filter-pill ${f === 'hub2' ? 'active' : ''}" data-wf="hub2">ESP32 #2 (Gate &amp; Power)</button>
          <button type="button" class="m3d-filter-pill ${f === 'john' ? 'active' : ''}" data-wf="john">John</button>
          <button type="button" class="m3d-filter-pill ${f === 'kristina' ? 'active' : ''}" data-wf="kristina">Kristina</button>
          <button type="button" class="m3d-filter-pill ${f === 'babin' ? 'active' : ''}" data-wf="babin">Babin</button>
          <button type="button" class="m3d-filter-pill ${f === 'manita' ? 'active' : ''}" data-wf="manita">Manita</button>
          <button type="button" class="m3d-filter-pill ${f === 'yujal' ? 'active' : ''}" data-wf="yujal">Yujal</button>
        </div>
        <div id="masterWiringCanvas" class="m3d-stage">${masterSvg}</div>

        <!-- Interactive Component Info Inspector -->
        <div id="wiringCompInfoCard" class="w-info-card">
          <div class="w-info-top">
            <div>
              <span class="w-info-owner">${escapeHtml(info.owner)}</span>
              <h4 class="w-info-title">${escapeHtml(info.name)}</h4>
            </div>
            <div class="w-info-badges">
              <span class="w-info-pin">${escapeHtml(info.pins)}</span>
              <span class="m3d-group-total">${escapeHtml(info.price)}</span>
            </div>
          </div>
          <p class="w-info-work"><strong>Main Work:</strong> ${escapeHtml(info.work)}</p>
        </div>
      </div>

      <div class="m3d-card">
        <div class="m3d-card-head">
          <div>
            <h3>Exact Pin-by-Pin &amp; Power Checklist (${filteredRows.length} connections)</h3>
            <p class="m3d-sub">Follow this table wire-by-wire when assembling on the breadboard</p>
          </div>
        </div>
        <div class="m3d-table-wrap">
          <table class="m3d-table">
            <thead>
              <tr>
                <th>Microprocessor</th>
                <th>Device</th>
                <th>Exact GPIO Pins</th>
                <th>Power Rail</th>
                <th>Wires Needed</th>
              </tr>
            </thead>
            <tbody>
              ${filteredRows.map(r => `
                <tr>
                  <td><span class="m3d-hub-tag">${escapeHtml(r.hub)}</span></td>
                  <td><strong>${escapeHtml(r.device)}</strong></td>
                  <td><code>${escapeHtml(r.pins)}</code></td>
                  <td>${escapeHtml(r.power)}</td>
                  <td>${escapeHtml(r.wires)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="m3d-extras-box">
          <strong>3 Golden Wiring Rules (So Nothing Burns or Resets):</strong>
          <ul>
            <li><strong>RFID-RC522 uses 3.3V ONLY</strong> — connecting it to 5V can damage the RFID chip.</li>
            <li><strong>Common Ground (GND):</strong> Connect the <strong>5V 2A Servo Adapter GND</strong> to <strong>ESP32 GND</strong> so SG90 &amp; MG995 PWM signals work cleanly without brownouts.</li>
            <li><strong>AC Safety Box (Manita):</strong> Keep ZMPT101B, ACS712, and 1-CH Cutoff Relay inside a closed insulated box during demos.</li>
          </ul>
        </div>
      </div>
    `;

    wiringRoot.querySelectorAll('[data-wf]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeWiringFilter = btn.dataset.wf;
        renderWiring();
      });
    });

    const zoomBtn = document.getElementById('masterWiringZoomBtn');
    if (zoomBtn) {
      zoomBtn.addEventListener('click', () => {
        photoModalTitle.textContent = 'Master ESP32 Wiring Diagram (All 5 Subsystems)';
        photoModalImg.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(masterSvg);
        photoModalNote.textContent = 'Pinch or zoom to inspect exact ESP32 #1 & #2 GPIO pins and power rails.';
        photoModalPrice.textContent = '2-ESP32 Hub';
        photoModal.classList.remove('hidden');
      });
    }

    const wiringCanvas = document.getElementById('masterWiringCanvas');
    if (wiringCanvas) {
      wiringCanvas.querySelectorAll('[data-comp]').forEach(el => {
        el.addEventListener('click', e => {
          e.stopPropagation();
          const key = el.getAttribute('data-comp');
          if (!COMPONENT_INFO[key]) return;
          selectedWiringComp = key;
          const inf = COMPONENT_INFO[key];
          const card = document.getElementById('wiringCompInfoCard');
          if (card) {
            card.innerHTML = `
              <div class="w-info-top">
                <div>
                  <span class="w-info-owner">${escapeHtml(inf.owner)}</span>
                  <h4 class="w-info-title">${escapeHtml(inf.name)}</h4>
                </div>
                <div class="w-info-badges">
                  <span class="w-info-pin">${escapeHtml(inf.pins)}</span>
                  <span class="m3d-group-total">${escapeHtml(inf.price)}</span>
                </div>
              </div>
              <p class="w-info-work"><strong>Main Work:</strong> ${escapeHtml(inf.work)}</p>
            `;
            card.classList.remove('w-info-flash');
            void card.offsetWidth;
            card.classList.add('w-info-flash');
          }
          playTone(1250, 55, 'sine', 0.06);
        });
      });
    }
  }

  function renderAll() {
    if (!appState) return;
    renderHome();
    if (currentView === 'member') renderMemberDetail();
    if (currentView === 'blueprint') renderBlueprint();
    if (currentView === 'model3d') renderModel3d();
    if (currentView === 'wiring') renderWiring();
    if (currentView === 'deadlines') renderDeadlines();
    if (!allBuyModal.classList.contains('hidden')) renderAllBuyModal();
  }

  // Event listeners
  backBtn.addEventListener('click', () => setView('home'));
  navHome.addEventListener('click', () => setView('home'));
  navBlueprint.addEventListener('click', () => setView('blueprint'));
  navModel3d.addEventListener('click', () => setView('model3d'));
  navWiring.addEventListener('click', () => setView('wiring'));
  navDeadlines.addEventListener('click', () => setView('deadlines'));

  btnModelFull.addEventListener('click', () => {
    realModelMode = 'all';
    localStorage.setItem('smarthome_model_mode', 'all');
    syncRealModelUI();
  });

  btnModelSub.addEventListener('click', () => {
    realModelMode = 'sub';
    localStorage.setItem('smarthome_model_mode', 'sub');
    syncRealModelUI();
  });

  closeEditDeadlineBtn.addEventListener('click', () => editDeadlineModal.classList.add('hidden'));
  editDeadlineModal.addEventListener('click', e => {
    if (e.target === editDeadlineModal) editDeadlineModal.classList.add('hidden');
  });

  editDeadlineForm.addEventListener('submit', async e => {
    e.preventDefault();
    if (!editingDeadlineId) return;
    const title = editDeadlineTitle.value.trim();
    const dueDate = editDeadlineDate.value;
    if (!title || !dueDate) return;
    await api(`/api/deadlines/${editingDeadlineId}`, 'PATCH', { title, dueDate });
    editDeadlineModal.classList.add('hidden');
    editingDeadlineId = null;
    showSavedToast('Deadline saved & synced');
  });

  deleteEditDeadlineBtn.addEventListener('click', async () => {
    if (!editingDeadlineId) return;
    await api(`/api/deadlines/${editingDeadlineId}`, 'DELETE');
    editDeadlineModal.classList.add('hidden');
    editingDeadlineId = null;
    showSavedToast('Deadline deleted & synced');
  });

  addDeadlineForm.addEventListener('submit', async e => {
    e.preventDefault();
    const title = newDeadlineTitle.value.trim();
    const dueDate = newDeadlineDate.value;
    if (!title || !dueDate) return;
    newDeadlineTitle.value = '';
    newDeadlineDate.value = '';
    await api('/api/deadlines', 'POST', { title, dueDate, weight: 'Milestone' });
    showSavedToast('Milestone added & synced');
  });
  navAllBuy.addEventListener('click', () => {
    renderAllBuyModal();
    allBuyModal.classList.remove('hidden');
  });
  closeAllBuyBtn.addEventListener('click', () => allBuyModal.classList.add('hidden'));
  allBuyModal.addEventListener('click', e => {
    if (e.target === allBuyModal) allBuyModal.classList.add('hidden');
  });

  closePhotoBtn.addEventListener('click', () => photoModal.classList.add('hidden'));
  photoModal.addEventListener('click', e => {
    if (e.target === photoModal) photoModal.classList.add('hidden');
  });

  closeEditItemBtn.addEventListener('click', () => editItemModal.classList.add('hidden'));
  editItemModal.addEventListener('click', e => {
    if (e.target === editItemModal) editItemModal.classList.add('hidden');
  });

  editItemForm.addEventListener('submit', async e => {
    e.preventDefault();
    if (!editingItemContext) return;
    const name = editItemName.value.trim();
    const price = Number(editItemPrice.value);
    if (!name || Number.isNaN(price) || price < 0) return;
    await api(`/api/members/${editingItemContext.memberId}/items/${editingItemContext.itemId}`, 'PATCH', {
      name,
      price: Math.round(price)
    });
    editItemModal.classList.add('hidden');
    editingItemContext = null;
    showSavedToast('Saved & synced to all devices');
  });

  deleteEditItemBtn.addEventListener('click', async () => {
    if (!editingItemContext) return;
    await api(`/api/members/${editingItemContext.memberId}/items/${editingItemContext.itemId}`, 'DELETE');
    editItemModal.classList.add('hidden');
    editingItemContext = null;
    showSavedToast('Deleted & synced');
  });

  identityBtn.addEventListener('click', openIdentityModal);
  identityModal.addEventListener('click', e => {
    if (e.target === identityModal && myUserId) identityModal.classList.add('hidden');
  });

  btnModeTasks.addEventListener('click', () => setMemberMode('tasks'));
  btnModeBuy.addEventListener('click', () => setMemberMode('buy'));

  addTaskForm.addEventListener('submit', async e => {
    e.preventDefault();
    const m = getActiveMember();
    const title = newTaskInput.value.trim();
    if (!m || !title) return;
    newTaskInput.value = '';
    await api(`/api/members/${m.id}/tasks`, 'POST', { title });
    showSavedToast('Task added & synced');
  });

  addItemForm.addEventListener('submit', async e => {
    e.preventDefault();
    const m = getActiveMember();
    const name = newItemName.value.trim();
    const price = Number(newItemPrice.value);
    if (!m || !name || Number.isNaN(price)) return;
    newItemName.value = '';
    newItemPrice.value = '';
    await api(`/api/members/${m.id}/items`, 'POST', { name, price });
    showSavedToast('Item saved & synced');
  });

  // Real-time SSE connection + mobile wake-up sync + automatic code update reload
  let es = null;
  let onlineDevices = 1;

  function applyIncomingState(incoming) {
    const incomingJson = JSON.stringify(incoming);
    const isFirstLoad = !appState;
    if (!isFirstLoad && incomingJson === lastStateJson) {
      return; // Nothing changed in cloud DB — never interrupt smooth 60fps dragging!
    }
    lastStateJson = incomingJson;
    appState = incoming;
    if (isFirstLoad) {
      updateIdentityUI();
      if (!localStorage.getItem('smarthome_user_id')) {
        openIdentityModal();
      }
      const savedView = localStorage.getItem('smarthome_view') || 'blueprint';
      if (savedView === 'member' && activeMemberId && appState.members.some(m => m.id === activeMemberId)) {
        setView('member', activeMemberId);
      } else if (['blueprint', 'model3d', 'wiring', 'home', 'deadlines'].includes(savedView)) {
        setView(savedView);
      } else {
        setView('blueprint');
      }
      return;
    }
    if (!isUserDraggingSim) renderAll();
  }

  function refreshFromServer() {
    if (storageMode === 'server') {
      return api('/api/state').then(res => {
        if (currentVersion && res.version && res.version !== currentVersion) {
          updateBanner.classList.remove('hidden');
          setTimeout(() => window.location.reload(), 600);
          return;
        }
        currentVersion = res.version;
        applyIncomingState(res.state);
      }).catch(() => {});
    }
    if (storageMode === 'firebase' && firebaseDbBase) {
      return fetch(`${firebaseDbBase}/smarthome_hub_state.json`, { cache: 'no-store' })
        .then(r => r.ok ? r.json() : null)
        .then(remote => { if (remote && Array.isArray(remote.members)) applyIncomingState(remote); })
        .catch(() => {});
    }
    return Promise.resolve();
  }

  function connectSSE() {
    if (storageMode !== 'server') {
      syncBadge.classList.remove('offline');
      syncText.textContent = storageMode === 'firebase' ? 'Cloud Live' : 'Web App';
      if (storageMode === 'firebase') {
        setInterval(() => {
          if (document.visibilityState === 'visible') refreshFromServer();
        }, 3500);
      }
      return;
    }
    if (es) {
      try { es.close(); } catch {}
    }
    es = new EventSource('/api/events');

    es.onopen = () => {
      syncBadge.classList.remove('offline');
      syncText.textContent = onlineDevices > 1 ? `Live · ${onlineDevices}` : 'Live';
    };

    es.addEventListener('presence', e => {
      const { count } = JSON.parse(e.data);
      onlineDevices = Math.max(1, Number(count) || 1);
      syncBadge.classList.remove('offline');
      syncText.textContent = onlineDevices > 1 ? `Live · ${onlineDevices}` : 'Live';
    });

    es.addEventListener('version', e => {
      const { version } = JSON.parse(e.data);
      if (currentVersion && version && version !== currentVersion) {
        updateBanner.classList.remove('hidden');
        setTimeout(() => window.location.reload(), 600);
      }
      currentVersion = version;
    });

    es.addEventListener('state', e => {
      applyIncomingState(JSON.parse(e.data));
    });

    es.onerror = () => {
      syncBadge.classList.add('offline');
      syncText.textContent = 'Syncing…';
    };
  }

  // Re-sync immediately when a phone wakes up, switches back to this tab, or reconnects to Wi-Fi/data
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      refreshFromServer();
      if (!es || es.readyState === EventSource.CLOSED) {
        connectSSE();
      }
    }
  });
  window.addEventListener('focus', refreshFromServer);
  window.addEventListener('online', () => {
    refreshFromServer();
    connectSSE();
  });

  // Safety fallback poll when SSE is temporarily disconnected
  setInterval(() => {
    if (document.visibilityState === 'visible' && (!es || es.readyState !== EventSource.OPEN)) {
      refreshFromServer();
    }
  }, 4000);

  // Initial load (auto-detects Node server, Firebase Cloud DB, or static Firebase Hosting)
  detectBackend().then(res => {
    currentVersion = res.version;
    applyIncomingState(res.state);
    connectSSE();
  });
})();
