(() => {
  let appState = null;
  let currentVersion = null;
  let currentView = 'home'; // 'home' | 'member' | 'blueprint'
  let activeMemberId = null;
  let activeMemberMode = 'buy'; // 'tasks' | 'buy'
  let activeBlueprintId = localStorage.getItem('smarthome_user_id') || 'john';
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
  const deadlinesView = document.getElementById('deadlinesView');
  const bpMemberTabs = document.getElementById('bpMemberTabs');
  const bpContent = document.getElementById('bpContent');

  const nextDeadlineTitle = document.getElementById('nextDeadlineTitle');
  const nextDeadlineWeight = document.getElementById('nextDeadlineWeight');
  const nextDeadlineDateLine = document.getElementById('nextDeadlineDateLine');
  const cdDays = document.getElementById('cdDays');
  const cdHours = document.getElementById('cdHours');
  const cdMins = document.getElementById('cdMins');
  const cdSecs = document.getElementById('cdSecs');
  const deadlinesList = document.getElementById('deadlinesList');
  const addDeadlineForm = document.getElementById('addDeadlineForm');
  const newDeadlineTitle = document.getElementById('newDeadlineTitle');
  const newDeadlineDate = document.getElementById('newDeadlineDate');
  const reportChecklistList = document.getElementById('reportChecklistList');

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

  async function api(url, method = 'GET', body = null) {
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

  function getActiveMember() {
    if (!appState || !activeMemberId) return null;
    return appState.members.find(m => m.id === activeMemberId) || null;
  }

  const BLUEPRINTS = {
    john: {
      title: 'Smart Lighting & Fan Prototype',
      owner: 'John Limbu',
      scale: 'PROTOTYPE REV 1.0 • ROOM MODEL',
      summary: 'Mount PIR sensor facing the room entrance, connect to ESP32, and switch the LED bulb & mini 5V fan through a 4-Channel Relay with mobile override.',
      pins: [
        ['PIR Sensor (HC-SR501) OUT', 'GPIO 13'],
        ['Relay IN1 (Room Light)', 'GPIO 26'],
        ['Relay IN2 (Room Fan)', 'GPIO 27'],
        ['Relay & PIR Power', '5V / GND']
      ],
      steps: [
        'Build a cardboard/acrylic room box and mount the HC-SR501 PIR sensor at the doorway facing inside.',
        'Place the ESP32 + 4-Channel 5V Relay on a breadboard outside the room wall for clean wiring.',
        'Wire Relay Channel 1 (COM/NO) in series with the LED Bulb, and Channel 2 with the Mini 5V Fan.',
        'Program ESP32: turn Light & Fan ON when PIR reads HIGH, auto-OFF after 30s of no motion, plus manual ON/OFF from phone.'
      ],
      svg: `
        <svg viewBox="0 0 420 215" xmlns="http://www.w3.org/2000/svg">
          <!-- Room Outline -->
          <rect x="14" y="14" width="165" height="186" rx="8" fill="#ffffff" stroke="#2563eb" stroke-width="2" stroke-dasharray="6 4"/>
          <text x="24" y="32" fill="#1d4ed8" font-size="10" font-weight="700" font-family="sans-serif">ROOM PROTOTYPE</text>
          <!-- PIR Sensor -->
          <rect x="28" y="48" width="66" height="36" rx="6" fill="#eff6ff" stroke="#2563eb" stroke-width="1.8"/>
          <text x="61" y="64" text-anchor="middle" fill="#1e3a8a" font-size="9" font-weight="700" font-family="sans-serif">HC-SR501</text>
          <text x="61" y="76" text-anchor="middle" fill="#3b82f6" font-size="8" font-family="sans-serif">PIR Entrance</text>
          <!-- LED Bulb -->
          <circle cx="62" cy="140" r="20" fill="#fef9c3" stroke="#ca8a04" stroke-width="1.8"/>
          <text x="62" y="143" text-anchor="middle" fill="#854d0e" font-size="9" font-weight="700" font-family="sans-serif">LED</text>
          <!-- Mini Fan -->
          <circle cx="134" cy="140" r="20" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.8"/>
          <text x="134" y="143" text-anchor="middle" fill="#075985" font-size="9" font-weight="700" font-family="sans-serif">FAN</text>
          <!-- ESP32 -->
          <rect x="214" y="28" width="90" height="72" rx="8" fill="#111827" stroke="#2563eb" stroke-width="2"/>
          <text x="259" y="58" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700" font-family="sans-serif">ESP32</text>
          <text x="259" y="73" text-anchor="middle" fill="#93c5fd" font-size="8" font-family="monospace">GPIO 13/26/27</text>
          <text x="259" y="88" text-anchor="middle" fill="#94a3b8" font-size="8" font-family="sans-serif">Wi-Fi Core</text>
          <!-- Relay Module -->
          <rect x="214" y="124" width="90" height="58" rx="8" fill="#dbeafe" stroke="#2563eb" stroke-width="1.8"/>
          <text x="259" y="148" text-anchor="middle" fill="#1e3a8a" font-size="10" font-weight="700" font-family="sans-serif">4-CH RELAY</text>
          <text x="259" y="164" text-anchor="middle" fill="#1d4ed8" font-size="8" font-family="sans-serif">CH1: Light · CH2: Fan</text>
          <!-- Phone Dashboard -->
          <rect x="332" y="34" width="72" height="60" rx="8" fill="#ffffff" stroke="#2563eb" stroke-width="1.8"/>
          <text x="368" y="60" text-anchor="middle" fill="#1e3a8a" font-size="9" font-weight="700" font-family="sans-serif">PHONE</text>
          <text x="368" y="74" text-anchor="middle" fill="#3b82f6" font-size="8" font-family="sans-serif">Remote Ctrl</text>
          <!-- Wires -->
          <path d="M94 66 H214" stroke="#2563eb" stroke-width="2" fill="none"/>
          <path d="M259 100 V124" stroke="#2563eb" stroke-width="2" fill="none"/>
          <path d="M214 153 H154" stroke="#0284c7" stroke-width="2" fill="none"/>
          <path d="M214 166 H62 V160" stroke="#ca8a04" stroke-width="2" fill="none"/>
          <path d="M304 64 H332" stroke="#2563eb" stroke-width="1.8" stroke-dasharray="4 3" fill="none"/>
        </svg>
      `
    },
    kristina: {
      title: 'Smart Door Security Prototype',
      owner: 'Kristina Baskota',
      scale: 'PROTOTYPE REV 1.0 • DOOR PANEL',
      summary: 'Front door panel holds 4x4 Keypad, RFID reader, 16x2 I2C LCD, and ESP32-CAM; SG90 servo drives the sliding deadbolt latch on the inside.',
      pins: [
        ['RFID MFRC522 (SPI)', 'SDA 5 · SCK 18 · MOSI 23 · MISO 19'],
        ['16x2 LCD (I2C)', 'SDA 21 · SCL 22'],
        ['SG90 Door Lock Servo', 'GPIO 14'],
        ['4x4 Keypad / ESP32-CAM', 'GPIO Matrix + Wi-Fi Face Stream']
      ],
      steps: [
        'Cut a hinged prototype front door panel and mount the 4x4 Keypad, RFID reader, and 16x2 LCD on the outside.',
        'Mount ESP32-CAM above the door frame angled at visitor face height.',
        'Fix the SG90 Servo inside the door with a popsicle-stick/acrylic sliding bolt latch.',
        'Code logic: Valid PIN, RFID UID, or Face Match → Servo opens 90° for 5s; 3 wrong tries → Lockout + Phone Alert.'
      ],
      svg: `
        <svg viewBox="0 0 420 215" xmlns="http://www.w3.org/2000/svg">
          <!-- Door Frame -->
          <rect x="14" y="14" width="150" height="186" rx="8" fill="#ffffff" stroke="#2563eb" stroke-width="2"/>
          <text x="24" y="32" fill="#1d4ed8" font-size="10" font-weight="700" font-family="sans-serif">FRONT DOOR PANEL</text>
          <rect x="28" y="42" width="122" height="28" rx="4" fill="#dbeafe" stroke="#2563eb" stroke-width="1.5"/>
          <text x="89" y="60" text-anchor="middle" fill="#1e3a8a" font-size="9" font-weight="700" font-family="monospace">16x2 LCD (I2C)</text>
          <rect x="28" y="80" width="56" height="52" rx="5" fill="#eff6ff" stroke="#2563eb" stroke-width="1.5"/>
          <text x="56" y="109" text-anchor="middle" fill="#1e3a8a" font-size="9" font-weight="700" font-family="sans-serif">4x4 PIN</text>
          <rect x="94" y="80" width="56" height="52" rx="5" fill="#eff6ff" stroke="#2563eb" stroke-width="1.5"/>
          <text x="122" y="109" text-anchor="middle" fill="#1e3a8a" font-size="9" font-weight="700" font-family="sans-serif">RFID</text>
          <rect x="28" y="144" width="122" height="38" rx="5" fill="#f1f5f9" stroke="#475569" stroke-width="1.5"/>
          <text x="89" y="167" text-anchor="middle" fill="#111827" font-size="9" font-weight="700" font-family="sans-serif">ESP32-CAM (Face)</text>
          <!-- ESP32 -->
          <rect x="206" y="36" width="90" height="68" rx="8" fill="#111827" stroke="#2563eb" stroke-width="2"/>
          <text x="251" y="68" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700" font-family="sans-serif">ESP32</text>
          <text x="251" y="84" text-anchor="middle" fill="#93c5fd" font-size="8" font-family="sans-serif">Auth Controller</text>
          <!-- SG90 Servo Lock -->
          <rect x="206" y="130" width="90" height="54" rx="8" fill="#dbeafe" stroke="#2563eb" stroke-width="1.8"/>
          <text x="251" y="155" text-anchor="middle" fill="#1e3a8a" font-size="10" font-weight="700" font-family="sans-serif">SG90 SERVO</text>
          <text x="251" y="170" text-anchor="middle" fill="#1d4ed8" font-size="8" font-family="sans-serif">Door Latch Bolt</text>
          <!-- Alert -->
          <rect x="322" y="42" width="82" height="56" rx="8" fill="#fef2f2" stroke="#dc2626" stroke-width="1.6"/>
          <text x="363" y="67" text-anchor="middle" fill="#991b1b" font-size="9" font-weight="700" font-family="sans-serif">3-FAIL ALERT</text>
          <text x="363" y="81" text-anchor="middle" fill="#dc2626" font-size="8" font-family="sans-serif">Phone Notify</text>
          <!-- Wires -->
          <path d="M164 70 H206" stroke="#2563eb" stroke-width="2" fill="none"/>
          <path d="M251 104 V130" stroke="#2563eb" stroke-width="2" fill="none"/>
          <path d="M296 70 H322" stroke="#dc2626" stroke-width="1.8" stroke-dasharray="4 3" fill="none"/>
        </svg>
      `
    },
    babin: {
      title: 'Automated Vehicle Gate Prototype',
      owner: 'Babin Maden',
      scale: 'PROTOTYPE REV 1.0 • DRIVEWAY GATE',
      summary: 'HC-SR04 ultrasonic sensor detects approaching vehicles outside the gate, MG995 servo lifts/swings the gate arm, and IR sensor confirms clear exit before closing.',
      pins: [
        ['HC-SR04 TRIG / ECHO', 'GPIO 12 / GPIO 14'],
        ['IR Exit Obstacle Sensor', 'GPIO 33'],
        ['MG995 Gate Servo Signal', 'GPIO 25'],
        ['5V 2A Power Supply', 'Direct to Servo + Common GND']
      ],
      steps: [
        'Build a driveway entrance base with a lightweight boom barrier or swing gate attached to the MG995 servo shaft.',
        'Mount HC-SR04 ultrasonic sensor facing the incoming toy car lane (trigger range: < 15 cm).',
        'Mount the IR obstacle sensor just past the gate to detect when the car has safely cleared.',
        'Power MG995 directly from the 5V 2A adapter (share GND with ESP32) so the ESP32 never browns out.'
      ],
      svg: `
        <svg viewBox="0 0 420 215" xmlns="http://www.w3.org/2000/svg">
          <!-- Driveway -->
          <rect x="14" y="14" width="180" height="186" rx="8" fill="#ffffff" stroke="#2563eb" stroke-width="2" stroke-dasharray="6 4"/>
          <text x="24" y="32" fill="#1d4ed8" font-size="10" font-weight="700" font-family="sans-serif">GATE & DRIVEWAY</text>
          <rect x="28" y="48" width="76" height="36" rx="5" fill="#eff6ff" stroke="#2563eb" stroke-width="1.6"/>
          <text x="66" y="64" text-anchor="middle" fill="#1e3a8a" font-size="9" font-weight="700" font-family="sans-serif">HC-SR04</text>
          <text x="66" y="76" text-anchor="middle" fill="#3b82f6" font-size="8" font-family="sans-serif">Entry < 15cm</text>
          <!-- Gate Bar -->
          <line x1="34" y1="112" x2="174" y2="112" stroke="#111827" stroke-width="6" stroke-linecap="round"/>
          <circle cx="174" cy="112" r="9" fill="#2563eb"/>
          <text x="104" y="130" text-anchor="middle" fill="#1e3a8a" font-size="8.5" font-weight="700" font-family="sans-serif">MG995 GATE ARM (0°–90°)</text>
          <rect x="28" y="148" width="76" height="34" rx="5" fill="#eff6ff" stroke="#2563eb" stroke-width="1.6"/>
          <text x="66" y="169" text-anchor="middle" fill="#1e3a8a" font-size="9" font-weight="700" font-family="sans-serif">IR Safety</text>
          <!-- ESP32 -->
          <rect x="230" y="32" width="90" height="66" rx="8" fill="#111827" stroke="#2563eb" stroke-width="2"/>
          <text x="275" y="62" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700" font-family="sans-serif">ESP32</text>
          <text x="275" y="78" text-anchor="middle" fill="#93c5fd" font-size="8" font-family="monospace">GPIO 12/14/25/33</text>
          <!-- 5V 2A Power -->
          <rect x="230" y="128" width="166" height="54" rx="8" fill="#ecfdf5" stroke="#059669" stroke-width="1.8"/>
          <text x="313" y="152" text-anchor="middle" fill="#065f46" font-size="10" font-weight="700" font-family="sans-serif">5V 2A EXTERNAL POWER</text>
          <text x="313" y="167" text-anchor="middle" fill="#047857" font-size="8" font-family="sans-serif">Dedicated MG995 Power + Common GND</text>
          <!-- Wires -->
          <path d="M104 66 H230" stroke="#2563eb" stroke-width="2" fill="none"/>
          <path d="M183 112 H275 V98" stroke="#2563eb" stroke-width="2" fill="none"/>
          <path d="M104 165 H230" stroke="#059669" stroke-width="1.8" stroke-dasharray="4 3" fill="none"/>
        </svg>
      `
    },
    manita: {
      title: 'Electricity Monitoring Prototype',
      owner: 'Manita Dhakal',
      scale: 'PROTOTYPE REV 1.0 • POWER METER',
      summary: 'Measures live voltage (ZMPT101B) and current (ACS712) on a test load, calculates real-time watts & estimated Nepal (NEA) monthly bill, with overload relay cutoff.',
      pins: [
        ['ZMPT101B Voltage OUT', 'GPIO 34 (ADC1)'],
        ['ACS712 Current OUT', 'GPIO 35 (ADC1)'],
        ['1-CH Cutoff Relay IN', 'GPIO 32'],
        ['Sensor Power', '5V / GND (insulated box)']
      ],
      steps: [
        'Mount ZMPT101B, ACS712, terminal blocks, and 1-CH Relay inside a closed insulated acrylic distribution box.',
        'Wire ACS712 in series with the Live test load wire and ZMPT101B in parallel across Live & Neutral (test safely with low-wattage bulb).',
        'Read ADC samples on ESP32 GPIO 34 & 35 to compute RMS Voltage, RMS Current, Watts (V × I), and kWh.',
        'Apply NEA energy slab tariff in code to show estimated monthly NPR bill + trigger phone alert & relay cutoff if threshold is exceeded.'
      ],
      svg: `
        <svg viewBox="0 0 420 215" xmlns="http://www.w3.org/2000/svg">
          <!-- Power Box -->
          <rect x="14" y="14" width="180" height="186" rx="8" fill="#ffffff" stroke="#2563eb" stroke-width="2"/>
          <text x="24" y="32" fill="#1d4ed8" font-size="10" font-weight="700" font-family="sans-serif">POWER MONITOR BOX</text>
          <rect x="28" y="46" width="152" height="36" rx="5" fill="#eff6ff" stroke="#2563eb" stroke-width="1.6"/>
          <text x="104" y="68" text-anchor="middle" fill="#1e3a8a" font-size="9.5" font-weight="700" font-family="sans-serif">ZMPT101B (Voltage)</text>
          <rect x="28" y="94" width="152" height="36" rx="5" fill="#eff6ff" stroke="#2563eb" stroke-width="1.6"/>
          <text x="104" y="116" text-anchor="middle" fill="#1e3a8a" font-size="9.5" font-weight="700" font-family="sans-serif">ACS712 20A (Current)</text>
          <rect x="28" y="142" width="152" height="38" rx="5" fill="#fef3c7" stroke="#d97706" stroke-width="1.6"/>
          <text x="104" y="165" text-anchor="middle" fill="#92400e" font-size="9.5" font-weight="700" font-family="sans-serif">1-CH Cutoff Relay + Load</text>
          <!-- ESP32 -->
          <rect x="230" y="34" width="90" height="68" rx="8" fill="#111827" stroke="#2563eb" stroke-width="2"/>
          <text x="275" y="64" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700" font-family="sans-serif">ESP32</text>
          <text x="275" y="80" text-anchor="middle" fill="#93c5fd" font-size="8" font-family="monospace">ADC 34/35 · IO 32</text>
          <!-- NEA Bill Calc -->
          <rect x="230" y="126" width="170" height="58" rx="8" fill="#ecfdf5" stroke="#059669" stroke-width="1.8"/>
          <text x="315" y="150" text-anchor="middle" fill="#065f46" font-size="10" font-weight="700" font-family="sans-serif">NEA BILL ESTIMATOR</text>
          <text x="315" y="166" text-anchor="middle" fill="#047857" font-size="8.5" font-family="sans-serif">Live W · kWh · Monthly Rs.</text>
          <!-- Wires -->
          <path d="M180 64 H230" stroke="#2563eb" stroke-width="2" fill="none"/>
          <path d="M180 112 H212 V78 H230" stroke="#2563eb" stroke-width="2" fill="none"/>
          <path d="M275 102 V126" stroke="#059669" stroke-width="2" stroke-dasharray="4 3" fill="none"/>
        </svg>
      `
    },
    yujal: {
      title: 'Fire & Smoke Detection Prototype',
      owner: 'Yujal Poudel',
      scale: 'PROTOTYPE REV 1.0 • SAFETY ZONE',
      summary: 'Ceiling-mounted MQ-2 sensor detects smoke/LPG gas, triggers loud 5V buzzer + red warning LED, sends mobile fire alert, and signals Smart Door to unlock for safe exit.',
      pins: [
        ['MQ-2 Smoke Sensor AO', 'GPIO 36 (VP / ADC)'],
        ['Active 5V Buzzer', 'GPIO 16'],
        ['Red Fire Warning LED', 'GPIO 17 (with 220Ω)'],
        ['Green Safe Status LED', 'GPIO 4 (with 220Ω)']
      ],
      steps: [
        'Mount MQ-2 sensor on the ceiling of the prototype kitchen area (smoke rises upward).',
        'Pre-heat MQ-2 for 2 minutes and record clean-air baseline value in Serial Monitor to set a reliable alarm threshold.',
        'Wire Active 5V Buzzer + Red/Green LEDs (with 220Ω resistors) and connect 9V battery backup.',
        'Code emergency link: when smoke > threshold → Sound buzzer, flash Red LED, alert phone, and trigger door unlock + lights ON.'
      ],
      svg: `
        <svg viewBox="0 0 420 215" xmlns="http://www.w3.org/2000/svg">
          <!-- Kitchen Zone -->
          <rect x="14" y="14" width="166" height="186" rx="8" fill="#ffffff" stroke="#dc2626" stroke-width="2" stroke-dasharray="6 4"/>
          <text x="24" y="32" fill="#b91c1c" font-size="10" font-weight="700" font-family="sans-serif">KITCHEN CEILING</text>
          <circle cx="97" cy="84" r="32" fill="#fef2f2" stroke="#dc2626" stroke-width="2"/>
          <text x="97" y="82" text-anchor="middle" fill="#991b1b" font-size="10" font-weight="700" font-family="sans-serif">MQ-2</text>
          <text x="97" y="96" text-anchor="middle" fill="#dc2626" font-size="8" font-family="sans-serif">Smoke / LPG</text>
          <rect x="30" y="138" width="134" height="40" rx="6" fill="#f8fafc" stroke="#64748b" stroke-width="1.6"/>
          <text x="97" y="162" text-anchor="middle" fill="#111827" font-size="9" font-weight="700" font-family="sans-serif">9V Backup Battery</text>
          <!-- ESP32 -->
          <rect x="214" y="32" width="90" height="68" rx="8" fill="#111827" stroke="#dc2626" stroke-width="2"/>
          <text x="259" y="62" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700" font-family="sans-serif">ESP32</text>
          <text x="259" y="78" text-anchor="middle" fill="#fca5a5" font-size="8" font-family="monospace">GPIO 36/16/17/4</text>
          <!-- Alarm Outputs -->
          <rect x="214" y="124" width="186" height="60" rx="8" fill="#fef2f2" stroke="#dc2626" stroke-width="1.8"/>
          <text x="307" y="148" text-anchor="middle" fill="#991b1b" font-size="10" font-weight="700" font-family="sans-serif">5V BUZZER + RED/GREEN LED</text>
          <text x="307" y="165" text-anchor="middle" fill="#dc2626" font-size="8.5" font-family="sans-serif">+ Phone Alert &amp; Auto Door Unlock</text>
          <!-- Wires -->
          <path d="M129 84 H214" stroke="#dc2626" stroke-width="2" fill="none"/>
          <path d="M259 100 V124" stroke="#dc2626" stroke-width="2" fill="none"/>
        </svg>
      `
    }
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
    if (!BLUEPRINTS[activeBlueprintId]) {
      activeBlueprintId = myUserId && BLUEPRINTS[myUserId] ? myUserId : 'john';
    }
    const bp = BLUEPRINTS[activeBlueprintId];

    bpMemberTabs.innerHTML = appState.members.map(m => `
      <button class="bp-tab ${m.id === activeBlueprintId ? 'active' : ''}" data-bp-id="${m.id}">
        ${escapeHtml(m.shortName)}
      </button>
    `).join('');

    bpMemberTabs.querySelectorAll('.bp-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        activeBlueprintId = btn.dataset.bpId;
        renderBlueprint();
      });
    });

    bpContent.innerHTML = `
      <div class="bp-header-card">
        <div>
          <div class="bp-title">${escapeHtml(bp.title)}</div>
          <div class="bp-owner">${escapeHtml(bp.owner)} • Prototype before making</div>
        </div>
        <button id="copyBlueprintBtn" class="copy-bp-btn">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          <span>Copy Model</span>
        </button>
      </div>

      <div class="bp-canvas-card">
        <div class="bp-canvas-label">
          <span>Prototype Layout &amp; Wiring</span>
          <span>${escapeHtml(bp.scale)}</span>
        </div>
        ${bp.svg}
      </div>

      <div class="bp-section-card">
        <div class="bp-section-title">ESP32 Pinout Connections</div>
        ${bp.pins.map(([comp, pin]) => `
          <div class="bp-pin-row">
            <span>${escapeHtml(comp)}</span>
            <span class="bp-pin-code">${escapeHtml(pin)}</span>
          </div>
        `).join('')}
      </div>

      <div class="bp-section-card">
        <div class="bp-section-title">How to Build Prototype</div>
        <ol class="bp-steps-list">
          ${bp.steps.map((step, idx) => `
            <li>
              <span class="bp-step-num">${idx + 1}</span>
              <span>${escapeHtml(step)}</span>
            </li>
          `).join('')}
        </ol>
      </div>
    `;

    const copyBtn = document.getElementById('copyBlueprintBtn');
    copyBtn.addEventListener('click', async () => {
      const ok = await copyToClipboard(buildBlueprintCopyText(activeBlueprintId));
      showSavedToast(ok ? 'Blueprint model copied!' : 'Tap again to copy');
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
    identityAvatar.style.background = '#111827';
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
    if (memberId) activeMemberId = memberId;

    homeView.classList.toggle('hidden', view !== 'home');
    memberView.classList.toggle('hidden', view !== 'member');
    blueprintView.classList.toggle('hidden', view !== 'blueprint');
    deadlinesView.classList.toggle('hidden', view !== 'deadlines');

    navHome.classList.toggle('active', view === 'home' || view === 'member');
    navBlueprint.classList.toggle('active', view === 'blueprint');
    navDeadlines.classList.toggle('active', view === 'deadlines');
    backBtn.classList.toggle('hidden', view === 'home');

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
      if (myUserId && BLUEPRINTS[myUserId]) activeBlueprintId = myUserId;
      headerTitle.textContent = 'Prototype Blueprint';
      headerSubtitle.textContent = 'Model & wiring before making';
    } else if (view === 'deadlines') {
      headerTitle.textContent = 'Deadlines & Info';
      headerSubtitle.textContent = 'LMU Coursework • 50% Module Mark';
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
          <div class="avatar-circle">${m.initials}</div>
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

  function getNextActiveDeadline() {
    if (!appState || !Array.isArray(appState.deadlines)) return null;
    const upcoming = appState.deadlines
      .filter(d => !d.done)
      .sort((a, b) => getDueTimestamp(a.dueDate) - getDueTimestamp(b.dueDate));
    return upcoming[0] || null;
  }

  function updateCountdownTick() {
    if (!appState) return;
    const next = getNextActiveDeadline();
    if (!next) {
      nextDeadlineTitle.textContent = 'All milestones completed!';
      nextDeadlineWeight.textContent = '100%';
      cdDays.textContent = '00';
      cdHours.textContent = '00';
      cdMins.textContent = '00';
      cdSecs.textContent = '00';
      nextDeadlineDateLine.textContent = 'Great job team!';
      return;
    }

    nextDeadlineTitle.textContent = next.title;
    nextDeadlineWeight.textContent = next.weight || 'Due';
    const diff = Math.max(0, getDueTimestamp(next.dueDate) - Date.now());
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);

    cdDays.textContent = String(days).padStart(2, '0');
    cdHours.textContent = String(hours).padStart(2, '0');
    cdMins.textContent = String(mins).padStart(2, '0');
    cdSecs.textContent = String(secs).padStart(2, '0');
    const formattedDate = new Date(`${next.dueDate}T12:00:00`).toLocaleDateString(undefined, {
      weekday: 'short', year: 'numeric', month: 'short', day: 'numeric'
    });
    nextDeadlineDateLine.textContent = diff === 0 ? `Due today (${formattedDate})` : `Target date: ${formattedDate}`;
  }

  function renderDeadlines() {
    if (!appState) return;
    updateCountdownTick();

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

    const checklist = appState.reportChecklist || [];
    reportChecklistList.innerHTML = checklist.map(c => `
      <div class="list-row ${c.done ? 'is-done' : ''}">
        <label class="row-left">
          <input type="checkbox" class="row-check rc-check" data-rc-id="${c.id}" ${c.done ? 'checked' : ''} />
          <div class="row-title">${escapeHtml(c.title)}</div>
        </label>
      </div>
    `).join('');

    reportChecklistList.querySelectorAll('.rc-check').forEach(chk => {
      chk.addEventListener('change', async () => {
        await api(`/api/report-checklist/${chk.dataset.rcId}`, 'PATCH', { done: chk.checked });
        showSavedToast('Checklist saved & synced');
      });
    });
  }

  function renderAll() {
    if (!appState) return;
    renderHome();
    if (currentView === 'member') renderMemberDetail();
    if (currentView === 'blueprint') renderBlueprint();
    if (currentView === 'deadlines') renderDeadlines();
    if (!allBuyModal.classList.contains('hidden')) renderAllBuyModal();
  }

  // Event listeners
  backBtn.addEventListener('click', () => setView('home'));
  navHome.addEventListener('click', () => setView('home'));
  navBlueprint.addEventListener('click', () => setView('blueprint'));
  navDeadlines.addEventListener('click', () => setView('deadlines'));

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

  // Tick countdown every second while on Deadlines view
  setInterval(() => {
    if (currentView === 'deadlines') updateCountdownTick();
  }, 1000);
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
    const isFirstLoad = !appState;
    appState = incoming;
    if (isFirstLoad) {
      updateIdentityUI();
      if (!localStorage.getItem('smarthome_user_id')) {
        openIdentityModal();
      }
    }
    renderAll();
  }

  function refreshFromServer() {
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

  function connectSSE() {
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

  // Initial load
  refreshFromServer().then(() => {
    connectSSE();
  });
})();
