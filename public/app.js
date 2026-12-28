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
  const finalModelTitle = document.getElementById('finalModelTitle');
  const finalModelImg = document.getElementById('finalModelImg');
  const btnModelFull = document.getElementById('btnModelFull');
  const btnModelSub = document.getElementById('btnModelSub');
  const finalModelZoomBtn = document.getElementById('finalModelZoomBtn');

  const REAL_MODELS = {
    all: {
      label: 'Full House',
      title: 'Complete 5-Subsystem Smart Home Tabletop Build',
      img: '/images/final-model.svg',
      note: 'Complete 5-subsystem tabletop exhibition build'
    },
    john: {
      label: 'Smart Lighting',
      title: 'Smart Lighting & Fan — Real-Life Room Model',
      img: '/images/model-lighting.svg',
      note: 'John Limbu • PIR Sensor + 5V Relay + LED & Mini Fan'
    },
    kristina: {
      label: 'Smart Door',
      title: 'Smart Door Security — Real-Life Entrance Model',
      img: '/images/model-door.svg',
      note: 'Kristina Baskota • 4x4 Keypad + RFID + LCD + ESP32-CAM + SG90'
    },
    babin: {
      label: 'Automated Gate',
      title: 'Automated Vehicle Gate — Real-Life Driveway Model',
      img: '/images/model-gate.svg',
      note: 'Babin Maden • HC-SR04 + MG995 Gate Arm + IR Exit Safety'
    },
    manita: {
      label: 'Electricity Monitor',
      title: 'Electricity Monitoring — Real-Life Power Box Model',
      img: '/images/model-power.svg',
      note: 'Manita Dhakal • Insulated ZMPT101B + ACS712 + NEA Bill'
    },
    yujal: {
      label: 'Fire Detection',
      title: 'Fire & Smoke Detection — Real-Life Kitchen Model',
      img: '/images/model-fire.svg',
      note: 'Yujal Poudel • Ceiling MQ-2 + Buzzer + LEDs + 9V Backup'
    }
  };
  let realModelMode = 'all'; // 'all' | 'sub'

  function syncRealModelUI() {
    const subKey = REAL_MODELS[activeBlueprintId] ? activeBlueprintId : 'john';
    const subModel = REAL_MODELS[subKey];
    const active = realModelMode === 'sub' ? subModel : REAL_MODELS.all;

    btnModelSub.textContent = subModel.label;
    btnModelFull.classList.toggle('active', realModelMode === 'all');
    btnModelSub.classList.toggle('active', realModelMode === 'sub');
    finalModelTitle.textContent = active.title;
    finalModelImg.src = active.img;
  }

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

  function cadFrame(title, subtitle, drawingNo, bodySvg) {
    return `
      <svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="cadGrid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(147,197,253,0.16)" stroke-width="0.9"/>
          </pattern>
        </defs>
        <rect width="640" height="360" fill="#103258"/>
        <rect width="640" height="360" fill="url(#cadGrid)"/>
        <!-- Outer CAD Border -->
        <rect x="12" y="12" width="616" height="336" fill="none" stroke="#dbeafe" stroke-width="1.6"/>
        <!-- Ruler ticks -->
        <path d="M160 12v8 M320 12v8 M480 12v8 M160 340v8 M320 340v8 M480 340v8 M12 180h8 M620 180h8" stroke="#93c5fd" stroke-width="1.2"/>
        <!-- Reusable ESP32 Board on Left -->
        <g transform="translate(36, 86)">
          <text x="58" y="-22" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700" font-family="sans-serif">ESP32</text>
          <text x="58" y="-9" text-anchor="middle" fill="#bfdbfe" font-size="9" font-weight="600" font-family="sans-serif">MICROCONTROLLER</text>
          <rect x="14" y="0" width="88" height="176" rx="7" fill="none" stroke="#ffffff" stroke-width="1.6"/>
          <rect x="30" y="10" width="56" height="58" rx="3" fill="none" stroke="#bfdbfe" stroke-width="1.2"/>
          <path d="M40 22 h8 v-6 h8 v6 h8 v-6 h8 v6" fill="none" stroke="#93c5fd" stroke-width="1.2"/>
          <rect x="44" y="102" width="28" height="28" rx="2" fill="none" stroke="#bfdbfe" stroke-width="1.2"/>
          <rect x="46" y="158" width="24" height="18" rx="2" fill="none" stroke="#ffffff" stroke-width="1.3"/>
          <!-- Pin header dots -->
          <g fill="none" stroke="#bfdbfe" stroke-width="1.1">
            <circle cx="22" cy="24" r="3"/><circle cx="22" cy="40" r="3"/><circle cx="22" cy="56" r="3"/><circle cx="22" cy="72" r="3"/><circle cx="22" cy="88" r="3"/><circle cx="22" cy="104" r="3"/><circle cx="22" cy="120" r="3"/><circle cx="22" cy="136" r="3"/><circle cx="22" cy="152" r="3"/>
            <circle cx="94" cy="24" r="3"/><circle cx="94" cy="40" r="3"/><circle cx="94" cy="56" r="3"/><circle cx="94" cy="72" r="3"/><circle cx="94" cy="88" r="3"/><circle cx="94" cy="104" r="3"/><circle cx="94" cy="120" r="3"/><circle cx="94" cy="136" r="3"/><circle cx="94" cy="152" r="3"/>
          </g>
        </g>
        ${bodySvg}
        <!-- CAD Title Block -->
        <g transform="translate(388, 286)">
          <rect x="0" y="0" width="240" height="62" fill="#0d2847" stroke="#dbeafe" stroke-width="1.4"/>
          <line x1="0" y1="36" x2="240" y2="36" stroke="#93c5fd" stroke-width="1"/>
          <line x1="0" y1="49" x2="240" y2="49" stroke="#93c5fd" stroke-width="0.9"/>
          <line x1="110" y1="49" x2="110" y2="62" stroke="#93c5fd" stroke-width="0.9"/>
          <text x="120" y="15" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700" font-family="sans-serif">${title}</text>
          <text x="120" y="29" text-anchor="middle" fill="#bfdbfe" font-size="8" font-family="sans-serif">WIRING DIAGRAM &amp; SCHEMATIC</text>
          <text x="6" y="45" fill="#dbeafe" font-size="7.5" font-family="monospace">PROJECT: ${subtitle}</text>
          <text x="6" y="58" fill="#bfdbfe" font-size="7.5" font-family="monospace">SCALE: NTS</text>
          <text x="116" y="58" fill="#bfdbfe" font-size="7.5" font-family="monospace">DWG: ${drawingNo}</text>
        </g>
      </svg>
    `;
  }

  const BLUEPRINTS = {
    john: {
      title: 'ESP32 Smart Light Automation System',
      owner: 'John Limbu',
      scale: 'DRAWING NO: ESP32-SL-001',
      image: '/images/bp-john.jpg',
      summary: 'HC-SR501 PIR motion sensor feeds GPIO 13 on ESP32; GPIO 26 drives the 5V Relay Module to switch the light/fan load automatically with phone override.',
      pins: [
        ['PIR Sensor (HC-SR501) OUT', 'GPIO 13'],
        ['Relay Control Signal (IN)', 'GPIO 26'],
        ['Relay CH2 (Optional Fan)', 'GPIO 27'],
        ['VCC / GND', '5V (VIN) / GND']
      ],
      steps: [
        'Wire HC-SR501 PIR sensor: VCC to 5V/VIN, GND to GND, and OUT signal (yellow) to ESP32 GPIO 13.',
        'Wire 5V Relay Module: VCC (red) to 5V, GND (black) to GND, and IN control signal (green) to ESP32 GPIO 26.',
        'For safe college demo, connect a 5V/12V DC LED lamp or enclosed safety load across Relay COM and NO terminals.',
        'Upload ESP32 code: PIR HIGH turns relay ON, auto-OFF after 30s inactivity, with manual phone toggle.'
      ]
    },
    kristina: {
      title: 'ESP32 Smart Door Access & Security System',
      owner: 'Kristina Baskota',
      scale: 'DRAWING NO: ESP32-SD-002',
      image: '/images/bp-kristina.jpg',
      summary: '4x4 Matrix Keypad, RFID-RC522 reader, I2C 16x2 LCD, ESP32-CAM, SG90 door lock servo, and Red/Green LEDs + piezo buzzer with 3-fail lockout alert.',
      pins: [
        ['RFID-RC522 (SPI 3.3V)', 'SDA 5 · SCK 18 · MOSI 23 · MISO 19'],
        ['16x2 LCD (I2C)', 'SDA 21 · SCL 22'],
        ['4x4 Matrix Keypad', 'GPIO 15 · 2 · 4 · 12 / Row-Col Bus'],
        ['SG90 Door Lock Servo', 'PWM GPIO 13 · VCC 5V · GND']
      ],
      steps: [
        'Wire RFID-RC522 to ESP32 SPI pins (powered strictly by 3.3V) and 16x2 LCD to I2C (SDA 21, SCL 22).',
        'Connect the 4x4 Matrix Keypad row/column bus and ESP32-CAM module for PIN + facial recognition.',
        'Connect SG90 door lock servo signal to PWM GPIO 13 (5V & GND) and wire Red/Green LEDs + piezo buzzer.',
        'Program 3-fail automatic lockout that triggers the alarm and sends a phone notification.'
      ]
    },
    babin: {
      title: 'Automated Vehicle Gate Prototype',
      owner: 'Babin Maden',
      scale: 'DRAWING NO: ESP32-AG-003',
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
      svg: cadFrame('ESP32 AUTOMATED GATE SYSTEM', 'VEHICLE SENSOR + MG995', 'ESP32-AG-003', `
        <!-- HC-SR04 -->
        <rect x="218" y="42" width="136" height="72" rx="4" fill="none" stroke="#ffffff" stroke-width="1.5"/>
        <text x="286" y="34" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700" font-family="sans-serif">HC-SR04 ULTRASONIC</text>
        <circle cx="256" cy="78" r="20" fill="none" stroke="#bfdbfe" stroke-width="1.5"/>
        <circle cx="316" cy="78" r="20" fill="none" stroke="#bfdbfe" stroke-width="1.5"/>
        <!-- IR Sensor -->
        <rect x="218" y="158" width="136" height="68" rx="4" fill="none" stroke="#ffffff" stroke-width="1.5"/>
        <text x="286" y="150" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700" font-family="sans-serif">IR SAFETY SENSOR</text>
        <circle cx="264" cy="188" r="9" fill="none" stroke="#93c5fd" stroke-width="1.5"/>
        <circle cx="308" cy="188" r="9" fill="none" stroke="#ffffff" stroke-width="1.5"/>
        <text x="286" y="216" text-anchor="middle" fill="#bfdbfe" font-size="8" font-family="monospace">OUT -> GPIO 33</text>
        <!-- MG995 Servo & Gate Arm -->
        <rect x="424" y="54" width="166" height="96" rx="4" fill="none" stroke="#ffffff" stroke-width="1.5"/>
        <text x="507" y="44" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700" font-family="sans-serif">MG995 GATE SERVO</text>
        <rect x="442" y="76" width="56" height="54" rx="3" fill="none" stroke="#bfdbfe" stroke-width="1.4"/>
        <line x1="498" y1="103" x2="576" y2="74" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>
        <text x="540" y="128" text-anchor="middle" fill="#fcd34d" font-size="8" font-family="monospace">GATE ARM 0°–90°</text>
        <!-- 5V 2A Power -->
        <rect x="424" y="182" width="166" height="66" rx="4" fill="none" stroke="#4ade80" stroke-width="1.5"/>
        <text x="507" y="174" text-anchor="middle" fill="#86efac" font-size="9.5" font-weight="700" font-family="sans-serif">5V 2A EXTERNAL SUPPLY</text>
        <text x="507" y="210" text-anchor="middle" fill="#bbf7d0" font-size="8.5" font-family="monospace">DEDICATED SERVO PWR</text>
        <text x="507" y="226" text-anchor="middle" fill="#86efac" font-size="8" font-family="monospace">+ COMMON GND TO ESP32</text>
        <!-- Wires -->
        <path d="M130 110 H176 V64 H218" fill="none" stroke="#ef4444" stroke-width="2.2"/>
        <path d="M130 126 H184 V84 H218" fill="none" stroke="#facc15" stroke-width="2.2"/>
        <path d="M130 192 H218" fill="none" stroke="#22c55e" stroke-width="2.2"/>
        <path d="M130 158 H392 V102 H424" fill="none" stroke="#f97316" stroke-width="2.2"/>
        <path d="M507 182 V150" fill="none" stroke="#ef4444" stroke-width="2.2"/>
        <text x="160" y="256" fill="#facc15" font-size="8.5" font-family="monospace">TRIG 12 · ECHO 14 · SERVO 25</text>
      `)
    },
    manita: {
      title: 'Electricity Monitoring Prototype',
      owner: 'Manita Dhakal',
      scale: 'DRAWING NO: ESP32-EM-004',
      summary: 'Measures live voltage (ZMPT101B) and current (ACS712) on a test load, calculates real-time watts & estimated Nepal (NEA) monthly bill, with overload relay cutoff.',
      pins: [
        ['ZMPT101B Voltage OUT', 'GPIO 34 (ADC1)'],
        ['ACS712 Current OUT', 'GPIO 35 (ADC1)'],
        ['1-CH Cutoff Relay IN', 'GPIO 32'],
        ['Sensor Power', '5V / GND (insulated box)']
      ],
      steps: [
        'Mount ZMPT101B, ACS712, terminal blocks, and 1-CH Relay inside a closed insulated acrylic distribution box.',
        'Wire ACS712 in series with the test load and ZMPT101B across supply (follow tutor AC safety rules).',
        'Read ADC samples on ESP32 GPIO 34 & 35 to compute RMS Voltage, RMS Current, Watts (V × I), and kWh.',
        'Apply NEA energy slab tariff in code to show estimated monthly NPR bill + trigger phone alert & relay cutoff if limit is breached.'
      ],
      svg: cadFrame('ESP32 ELECTRICITY MONITOR', 'ZMPT101B + ACS712 + NEA', 'ESP32-EM-004', `
        <!-- ZMPT101B -->
        <rect x="218" y="42" width="142" height="72" rx="4" fill="none" stroke="#ffffff" stroke-width="1.5"/>
        <text x="289" y="34" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700" font-family="sans-serif">ZMPT101B VOLTAGE</text>
        <rect x="234" y="56" width="40" height="40" fill="none" stroke="#93c5fd" stroke-width="1.3"/>
        <text x="318" y="76" text-anchor="middle" fill="#fde047" font-size="8.5" font-family="monospace">OUT -> IO34</text>
        <text x="318" y="92" text-anchor="middle" fill="#bfdbfe" font-size="8" font-family="monospace">ADC1 CH6</text>
        <!-- ACS712 -->
        <rect x="218" y="148" width="142" height="72" rx="4" fill="none" stroke="#ffffff" stroke-width="1.5"/>
        <text x="289" y="140" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700" font-family="sans-serif">ACS712 20A CURRENT</text>
        <rect x="234" y="164" width="32" height="40" fill="none" stroke="#4ade80" stroke-width="1.3"/>
        <text x="314" y="182" text-anchor="middle" fill="#22c55e" font-size="8.5" font-family="monospace">OUT -> IO35</text>
        <text x="314" y="198" text-anchor="middle" fill="#bfdbfe" font-size="8" font-family="monospace">ADC1 CH7</text>
        <!-- 1-CH Cutoff Relay + Load -->
        <rect x="424" y="54" width="166" height="82" rx="4" fill="none" stroke="#ffffff" stroke-width="1.5"/>
        <text x="507" y="44" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700" font-family="sans-serif">1-CH CUTOFF RELAY</text>
        <rect x="444" y="72" width="60" height="46" fill="none" stroke="#bfdbfe" stroke-width="1.3"/>
        <text x="546" y="92" text-anchor="middle" fill="#f97316" font-size="8.5" font-family="monospace">OVERLOAD</text>
        <text x="546" y="106" text-anchor="middle" fill="#fcd34d" font-size="8" font-family="monospace">AUTO-CUT</text>
        <!-- Insulated Load Box -->
        <rect x="424" y="168" width="166" height="76" rx="4" fill="none" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="5 3"/>
        <text x="507" y="196" text-anchor="middle" fill="#fde68a" font-size="9.5" font-weight="700" font-family="sans-serif">ENCLOSED TEST LOAD</text>
        <text x="507" y="214" text-anchor="middle" fill="#bfdbfe" font-size="8" font-family="monospace">P = V × I · NEA NPR BILL</text>
        <text x="507" y="230" text-anchor="middle" fill="#fca5a5" font-size="7.5" font-family="monospace">SAFETY ENCLOSURE REQ.</text>
        <!-- Wires -->
        <path d="M130 110 H176 V76 H218" fill="none" stroke="#facc15" stroke-width="2.2"/>
        <path d="M130 142 H176 V184 H218" fill="none" stroke="#22c55e" stroke-width="2.2"/>
        <path d="M130 174 H196 V95 H424" fill="none" stroke="#f97316" stroke-width="2.2"/>
        <path d="M507 136 V168" fill="none" stroke="#f59e0b" stroke-width="2.2"/>
      `)
    },
    yujal: {
      title: 'Fire & Smoke Detection Prototype',
      owner: 'Yujal Poudel',
      scale: 'DRAWING NO: ESP32-FD-005',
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
      svg: cadFrame('ESP32 FIRE & SMOKE ALARM', 'MQ-2 + BUZZER + SAFE EXIT', 'ESP32-FD-005', `
        <!-- MQ-2 Sensor -->
        <rect x="218" y="42" width="136" height="84" rx="4" fill="none" stroke="#ffffff" stroke-width="1.5"/>
        <text x="286" y="34" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700" font-family="sans-serif">MQ-2 SMOKE SENSOR</text>
        <circle cx="286" cy="84" r="26" fill="none" stroke="#bfdbfe" stroke-width="1.6"/>
        <circle cx="286" cy="84" r="16" fill="none" stroke="#93c5fd" stroke-width="1.2" stroke-dasharray="3 2"/>
        <!-- 9V Backup -->
        <rect x="218" y="164" width="136" height="66" rx="4" fill="none" stroke="#ffffff" stroke-width="1.5"/>
        <text x="286" y="156" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700" font-family="sans-serif">9V BACKUP BATTERY</text>
        <text x="286" y="198" text-anchor="middle" fill="#fde047" font-size="10" font-weight="700" font-family="monospace">9V DC BACKUP</text>
        <text x="286" y="214" text-anchor="middle" fill="#bfdbfe" font-size="8" font-family="monospace">FAIL-SAFE POWER</text>
        <!-- Buzzer + LEDs -->
        <rect x="424" y="48" width="166" height="92" rx="4" fill="none" stroke="#ffffff" stroke-width="1.5"/>
        <text x="507" y="38" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700" font-family="sans-serif">5V BUZZER + WARNING LEDS</text>
        <circle cx="466" cy="94" r="20" fill="none" stroke="#f87171" stroke-width="1.8"/>
        <text x="466" y="97" text-anchor="middle" fill="#fecaca" font-size="8" font-family="monospace">BUZZ</text>
        <circle cx="526" cy="80" r="9" fill="none" stroke="#ef4444" stroke-width="2"/>
        <text x="558" y="83" fill="#fca5a5" font-size="8" font-family="monospace">RED IO17</text>
        <circle cx="526" cy="110" r="9" fill="none" stroke="#22c55e" stroke-width="2"/>
        <text x="558" y="113" fill="#86efac" font-size="8" font-family="monospace">GRN IO4</text>
        <!-- Emergency Link -->
        <rect x="424" y="172" width="166" height="72" rx="4" fill="none" stroke="#f87171" stroke-width="1.5" stroke-dasharray="5 3"/>
        <text x="507" y="198" text-anchor="middle" fill="#fecaca" font-size="9.5" font-weight="700" font-family="sans-serif">EMERGENCY EGRESS LINK</text>
        <text x="507" y="216" text-anchor="middle" fill="#bfdbfe" font-size="8" font-family="monospace">PHONE ALERT + UNLOCK DOOR</text>
        <text x="507" y="230" text-anchor="middle" fill="#bfdbfe" font-size="8" font-family="monospace">+ TURN LIGHTS ON</text>
        <!-- Wires -->
        <path d="M130 110 H176 V70 H218" fill="none" stroke="#ef4444" stroke-width="2.2"/>
        <path d="M130 126 H184 V94 H218" fill="none" stroke="#facc15" stroke-width="2.2"/>
        <path d="M130 158 H392 V94 H424" fill="none" stroke="#22c55e" stroke-width="2.2"/>
        <path d="M507 140 V172" fill="none" stroke="#f87171" stroke-width="2" stroke-dasharray="4 3"/>
        <text x="160" y="256" fill="#facc15" font-size="8.5" font-family="monospace">MQ-2 AO -> GPIO 36 · BUZZER -> IO16</text>
      `)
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
    syncRealModelUI();
    const member = appState.members.find(m => m.id === activeBlueprintId);
    const items = member ? member.items : [];
    const equipSubtotal = items.reduce((sum, i) => sum + (Number(i.price) || 0), 0);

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

      <div id="bpCanvasCard" class="bp-canvas-card" title="Tap to zoom blueprint">
        <div class="bp-canvas-label">
          <span>${escapeHtml(bp.scale)}</span>
          <span class="bp-zoom-hint">Tap to zoom</span>
        </div>
        ${bp.image ? `<img src="${bp.image}" alt="${escapeHtml(bp.title)}" />` : bp.svg}
      </div>

      <div class="bp-section-card">
        <div class="bp-section-title">Equipment Needed &amp; Estimated Cost (NPR)</div>
        ${items.map(item => `
          <div class="bp-equip-row">
            <div class="bp-equip-left">
              <button type="button" class="item-thumb-btn bp-equip-thumb" data-item-id="${item.id}" title="Tap to view photo">
                <img src="${getItemImageUrl(item)}" alt="${escapeHtml(item.name)}" loading="lazy" onerror="this.onerror=null;this.src='/images/default.svg';" />
              </button>
              <div style="min-width:0;">
                <div class="row-title">${escapeHtml(item.name)}</div>
                ${item.note ? `<div class="row-note">${escapeHtml(item.note)}</div>` : ''}
              </div>
            </div>
            <div class="bp-equip-price">${formatNPR(item.price)}</div>
          </div>
        `).join('')}
        <div class="bp-equip-total">
          <span>Subsystem Equipment Total (${items.length} items)</span>
          <span>${formatNPR(equipSubtotal)}</span>
        </div>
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

    bpContent.querySelectorAll('.bp-equip-thumb').forEach(btn => {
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

    const copyBtn = document.getElementById('copyBlueprintBtn');
    copyBtn.addEventListener('click', async () => {
      const ok = await copyToClipboard(buildBlueprintCopyText(activeBlueprintId));
      showSavedToast(ok ? 'Blueprint model copied!' : 'Tap again to copy');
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

  btnModelFull.addEventListener('click', () => {
    realModelMode = 'all';
    syncRealModelUI();
  });

  btnModelSub.addEventListener('click', () => {
    realModelMode = 'sub';
    syncRealModelUI();
  });

  function openFinalModelZoom() {
    const subKey = REAL_MODELS[activeBlueprintId] ? activeBlueprintId : 'john';
    const m = realModelMode === 'sub' ? REAL_MODELS[subKey] : REAL_MODELS.all;
    photoModalTitle.textContent = m.title;
    photoModalImg.src = m.img;
    photoModalNote.textContent = m.note;
    photoModalPrice.textContent = '';
    photoModal.classList.remove('hidden');
  }
  finalModelImg.addEventListener('click', openFinalModelZoom);
  finalModelZoomBtn.addEventListener('click', openFinalModelZoom);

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
