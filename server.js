const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data.json');
const FIREBASE_DB_URL = (process.env.FIREBASE_DB_URL || '').replace(/\/+$/, '');

const DEFAULT_DATA = {
  projectTitle: 'Smart Home IoT',
  projectSubtitle: 'CS5053NP • Itahari International College',
  members: [
    {
      id: 'john',
      name: 'John Limbu',
      shortName: 'John',
      initials: 'JL',
      color: '#2563eb',
      subsystem: 'Smart Lighting System',
      contribution: 'Development of automated lighting using presence detection and remote control.',
      tasks: [
        { id: 'j-t1', title: 'Presence detection (PIR sensor setup)', done: false },
        { id: 'j-t2', title: 'Automatic lighting & fan relay control', done: false },
        { id: 'j-t3', title: 'Remote control via mobile/web dashboard', done: false },
        { id: 'j-t4', title: 'System testing & calibration', done: false }
      ],
      items: [
        { id: 'j-i1', name: 'ESP32 DevKit V1 Microcontroller', price: 850, bought: false, note: 'Core board' },
        { id: 'j-i2', name: 'PIR Motion Sensor (HC-SR501)', price: 250, bought: false, note: 'Presence detection' },
        { id: 'j-i3', name: '4-Channel 5V Relay Module', price: 420, bought: false, note: 'Light & fan switching' },
        { id: 'j-i4', name: 'LED Bulb + Mini 5V Fan (Prototype)', price: 350, bought: false, note: 'Demo load' },
        { id: 'j-i5', name: 'Breadboard + Jumper Wires Set', price: 450, bought: false, note: 'M-M & M-F wires' }
      ]
    },
    {
      id: 'kristina',
      name: 'Kristina Baskota',
      shortName: 'Kristina',
      initials: 'KB',
      color: '#9333ea',
      subsystem: 'Smart Door System',
      contribution: 'Development of PIN-based authentication, facial recognition, and RFID access.',
      tasks: [
        { id: 'k-t1', title: 'PIN authentication (4x4 keypad)', done: false },
        { id: 'k-t2', title: 'Facial recognition (ESP32-CAM)', done: false },
        { id: 'k-t3', title: 'RFID card access & 3-fail alert', done: false },
        { id: 'k-t4', title: 'Door lock testing', done: false }
      ],
      items: [
        { id: 'k-i1', name: '4x4 Matrix Keypad', price: 200, bought: false, note: 'PIN entry' },
        { id: 'k-i2', name: 'RFID Reader (MFRC522) + Cards', price: 320, bought: false, note: 'Card + key fob' },
        { id: 'k-i3', name: 'ESP32-CAM (OV2640 Camera)', price: 1550, bought: false, note: 'Facial recognition' },
        { id: 'k-i4', name: 'Servo Motor (SG90 Door Lock)', price: 280, bought: false, note: 'Lock actuator' },
        { id: 'k-i5', name: '16x2 LCD Display with I2C', price: 450, bought: false, note: 'Status & PIN display' }
      ]
    },
    {
      id: 'babin',
      name: 'Babin Maden',
      shortName: 'Babin',
      initials: 'BM',
      color: '#0891b2',
      subsystem: 'Automated Gate System',
      contribution: 'Development of automatic vehicle detection and gate opening and closing mechanisms.',
      tasks: [
        { id: 'b-t1', title: 'Vehicle detection sensor setup', done: false },
        { id: 'b-t2', title: 'Automated gate opening logic', done: false },
        { id: 'b-t3', title: 'Automated gate closing & safety delay', done: false },
        { id: 'b-t4', title: 'Gate mechanism testing', done: false }
      ],
      items: [
        { id: 'b-i1', name: 'Ultrasonic Sensor (HC-SR04)', price: 220, bought: false, note: 'Vehicle detection' },
        { id: 'b-i2', name: 'IR Obstacle Sensor Module', price: 150, bought: false, note: 'Backup / exit sensor' },
        { id: 'b-i3', name: 'Gate Servo Motor (MG995)', price: 550, bought: false, note: 'High torque gate motor' },
        { id: 'b-i4', name: '5V 2A Power Supply Adapter', price: 350, bought: false, note: 'Stable motor power' }
      ]
    },
    {
      id: 'manita',
      name: 'Manita Dhakal',
      shortName: 'Manita',
      initials: 'MD',
      color: '#059669',
      subsystem: 'Electricity Monitoring System',
      contribution: 'Development of electricity consumption monitoring, usage notifications, and bill estimation.',
      tasks: [
        { id: 'm-t1', title: 'Voltage & current usage measurement', done: false },
        { id: 'm-t2', title: 'Daily/monthly threshold usage alerts', done: false },
        { id: 'm-t3', title: 'NEA tariff bill estimation logic', done: false },
        { id: 'm-t4', title: 'Accuracy testing & dashboard charts', done: false }
      ],
      items: [
        { id: 'm-i1', name: 'AC Voltage Sensor (ZMPT101B)', price: 450, bought: false, note: 'Voltage measurement' },
        { id: 'm-i2', name: 'Current Sensor (ACS712 20A)', price: 400, bought: false, note: 'Current measurement' },
        { id: 'm-i3', name: '1-Channel 5V Relay Module', price: 150, bought: false, note: 'Overload cutoff' },
        { id: 'm-i4', name: 'Terminal Blocks & AC Wires', price: 180, bought: false, note: 'Safe wiring' }
      ]
    },
    {
      id: 'yujal',
      name: 'Yujal Poudel',
      shortName: 'Yujal',
      initials: 'YP',
      color: '#dc2626',
      subsystem: 'Fire Detection System',
      contribution: 'Development of smoke detection and automatic fire alarm mechanisms.',
      tasks: [
        { id: 'y-t1', title: 'MQ-2 smoke & gas detection setup', done: false },
        { id: 'y-t2', title: 'Local buzzer/LED & phone alarm activation', done: false },
        { id: 'y-t3', title: 'Sensor threshold calibration', done: false },
        { id: 'y-t4', title: 'Emergency door/light integration testing', done: false }
      ],
      items: [
        { id: 'y-i1', name: 'MQ-2 Smoke & Gas Sensor', price: 350, bought: false, note: 'Fire & LPG detection' },
        { id: 'y-i2', name: 'Active 5V Buzzer Module', price: 120, bought: false, note: 'Audible fire alarm' },
        { id: 'y-i3', name: 'Warning LEDs + Resistors Pack', price: 150, bought: false, note: 'Red/Green alerts' },
        { id: 'y-i4', name: '9V Battery + Connector Clip', price: 150, bought: false, note: 'Backup alarm power' }
      ]
    }
  ],
  messages: [
    {
      id: 'msg-welcome',
      senderId: 'john',
      senderName: 'John Limbu',
      text: 'Welcome team! Check your Tasks and Things to Buy list (prices in Rs.) and update here when we buy components.',
      timestamp: Date.now()
    }
  ],
  deadlines: [
    { id: 'dl-proposal', title: 'Initial Proposal Report (Week 5)', weight: '10%', dueDate: '2026-12-02', done: true },
    { id: 'dl-buy', title: 'Buy Equipment & Tutor Approval', weight: 'Prep', dueDate: '2027-01-04', done: false },
    { id: 'dl-demo', title: 'Application Implementation (Demo)', weight: '40%', dueDate: '2027-01-25', done: false },
    { id: 'dl-report', title: 'System Development Report', weight: '40%', dueDate: '2027-02-01', done: false },
    { id: 'dl-pres', title: 'Final Project Presentation', weight: '10%', dueDate: '2027-02-05', done: false }
  ],
  reportChecklist: [
    { id: 'rc-1', title: 'Cover page', done: false },
    { id: 'rc-2', title: 'Table of contents', done: false },
    { id: 'rc-3', title: 'List of figures and tables', done: false },
    { id: 'rc-4', title: 'Proper labelling of figures and tables', done: false },
    { id: 'rc-5', title: 'Footer on pages', done: false },
    { id: 'rc-6', title: 'Proper referencing & in-text citations', done: false },
    { id: 'rc-7', title: 'List of references (bibliography) at end', done: false }
  ]
};

function ensureDefaults(data) {
  let changed = false;
  if (!Array.isArray(data.deadlines)) {
    data.deadlines = JSON.parse(JSON.stringify(DEFAULT_DATA.deadlines));
    changed = true;
  }
  if (!Array.isArray(data.reportChecklist)) {
    data.reportChecklist = JSON.parse(JSON.stringify(DEFAULT_DATA.reportChecklist));
    changed = true;
  }
  return changed;
}

function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      if (parsed && Array.isArray(parsed.members)) {
        if (ensureDefaults(parsed)) saveData(parsed);
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to read data.json, using default:', err.message);
  }
  saveData(DEFAULT_DATA);
  return JSON.parse(JSON.stringify(DEFAULT_DATA));
}

function saveData(data) {
  // Atomic write to disk so concurrent edits from multiple phones never corrupt data.json
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);

  // Optional permanent cloud sync (Firebase Realtime Database REST API — free forever)
  if (FIREBASE_DB_URL) {
    fetch(`${FIREBASE_DB_URL}/smarthome_hub_state.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }).catch(err => console.error('[Cloud Save] Firebase sync failed:', err.message));
  }
}

async function hydrateFromCloud() {
  if (!FIREBASE_DB_URL) return;
  try {
    const res = await fetch(`${FIREBASE_DB_URL}/smarthome_hub_state.json`);
    if (!res.ok) return;
    const remote = await res.json();
    if (remote && Array.isArray(remote.members)) {
      state = remote;
      const tmpFile = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
      fs.renameSync(tmpFile, DATA_FILE);
      broadcast('state', state);
      console.log('[Cloud Load] Restored permanent state from Firebase');
    } else {
      saveData(state);
    }
  } catch (err) {
    console.error('[Cloud Load] Could not read Firebase:', err.message);
  }
}

function computeAppVersion() {
  const hash = crypto.createHash('md5');
  try {
    const files = fs.readdirSync(PUBLIC_DIR).sort();
    for (const file of files) {
      const fullPath = path.join(PUBLIC_DIR, file);
      if (fs.statSync(fullPath).isFile()) {
        hash.update(file);
        hash.update(fs.readFileSync(fullPath));
      }
    }
  } catch (e) {
    hash.update(String(Date.now()));
  }
  return hash.digest('hex').slice(0, 10);
}

let state = loadData();
let appVersion = computeAppVersion();
const sseClients = new Set();

function broadcast(eventName, payload) {
  const msg = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(msg);
    } catch {
      sseClients.delete(res);
    }
  }
}

function broadcastPresence() {
  broadcast('presence', { count: sseClients.size });
}

// Watch public/ directory so editing code on laptop auto-reloads all connected phones!
let watchDebounce = null;
try {
  fs.watch(PUBLIC_DIR, { recursive: false }, () => {
    clearTimeout(watchDebounce);
    watchDebounce = setTimeout(() => {
      const nextVersion = computeAppVersion();
      if (nextVersion !== appVersion) {
        appVersion = nextVersion;
        console.log(`[Auto-Update] Code changed -> version ${appVersion}, notifying ${sseClients.size} clients`);
        broadcast('version', { version: appVersion });
      }
    }, 250);
  });
} catch {
  // fs.watch may not be available in some cloud containers; version check on reconnect still works
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1e6) {
        req.destroy();
        reject(new Error('Body too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
  });
}

function sendJSON(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(obj));
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

function serveStatic(req, res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.normalize(path.join(PUBLIC_DIR, safePath));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(filePath, (err, content) => {
    if (err) {
      // SPA fallback
      fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (err2, html) => {
        if (err2) {
          res.writeHead(404);
          return res.end('Not found');
        }
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache'
        });
        res.end(html);
      });
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host}`);
  const pathname = urlObj.pathname;

  // SSE endpoint for real-time sync across all 5 phones
  if (req.method === 'GET' && pathname === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    sseClients.add(res);
    res.write(`event: version\ndata: ${JSON.stringify({ version: appVersion })}\n\n`);
    res.write(`event: state\ndata: ${JSON.stringify(state)}\n\n`);
    broadcastPresence();

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
        broadcastPresence();
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
      broadcastPresence();
    });
    return;
  }

  // GET full state
  if (req.method === 'GET' && pathname === '/api/state') {
    return sendJSON(res, 200, { version: appVersion, state });
  }

  // GET version only
  if (req.method === 'GET' && pathname === '/api/version') {
    return sendJSON(res, 200, { version: appVersion });
  }

  // Tasks endpoints: /api/members/:id/tasks
  const taskMatch = pathname.match(/^\/api\/members\/([^/]+)\/tasks(?:\/([^/]+))?$/);
  if (taskMatch) {
    const memberId = taskMatch[1];
    const taskId = taskMatch[2];
    const member = state.members.find(m => m.id === memberId);
    if (!member) return sendJSON(res, 404, { error: 'Member not found' });

    try {
      if (req.method === 'POST' && !taskId) {
        const body = await parseBody(req);
        const title = String(body.title || '').trim();
        if (!title) return sendJSON(res, 400, { error: 'Task title required' });
        const newTask = { id: 't-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), title, done: false };
        member.tasks.push(newTask);
        saveData(state);
        broadcast('state', state);
        return sendJSON(res, 201, newTask);
      }
      if (req.method === 'PATCH' && taskId) {
        const task = member.tasks.find(t => t.id === taskId);
        if (!task) return sendJSON(res, 404, { error: 'Task not found' });
        const body = await parseBody(req);
        if (typeof body.done === 'boolean') task.done = body.done;
        if (typeof body.title === 'string' && body.title.trim()) task.title = body.title.trim();
        saveData(state);
        broadcast('state', state);
        return sendJSON(res, 200, task);
      }
      if (req.method === 'DELETE' && taskId) {
        member.tasks = member.tasks.filter(t => t.id !== taskId);
        saveData(state);
        broadcast('state', state);
        return sendJSON(res, 200, { ok: true });
      }
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  // Shopping items endpoints: /api/members/:id/items
  const itemMatch = pathname.match(/^\/api\/members\/([^/]+)\/items(?:\/([^/]+))?$/);
  if (itemMatch) {
    const memberId = itemMatch[1];
    const itemId = itemMatch[2];
    const member = state.members.find(m => m.id === memberId);
    if (!member) return sendJSON(res, 404, { error: 'Member not found' });

    try {
      if (req.method === 'POST' && !itemId) {
        const body = await parseBody(req);
        const name = String(body.name || '').trim();
        const price = Math.max(0, Math.round(Number(body.price) || 0));
        const note = String(body.note || '').trim();
        if (!name) return sendJSON(res, 400, { error: 'Item name required' });
        const newItem = {
          id: 'i-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
          name,
          price,
          bought: false,
          note
        };
        member.items.push(newItem);
        saveData(state);
        broadcast('state', state);
        return sendJSON(res, 201, newItem);
      }
      if (req.method === 'PATCH' && itemId) {
        const item = member.items.find(i => i.id === itemId);
        if (!item) return sendJSON(res, 404, { error: 'Item not found' });
        const body = await parseBody(req);
        if (typeof body.bought === 'boolean') item.bought = body.bought;
        if (typeof body.name === 'string' && body.name.trim()) item.name = body.name.trim();
        if (body.price !== undefined && !Number.isNaN(Number(body.price))) {
          item.price = Math.max(0, Math.round(Number(body.price)));
        }
        if (typeof body.note === 'string') item.note = body.note.trim();
        saveData(state);
        broadcast('state', state);
        return sendJSON(res, 200, item);
      }
      if (req.method === 'DELETE' && itemId) {
        member.items = member.items.filter(i => i.id !== itemId);
        saveData(state);
        broadcast('state', state);
        return sendJSON(res, 200, { ok: true });
      }
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  // Deadlines endpoints: /api/deadlines & /api/deadlines/:id
  const dlMatch = pathname.match(/^\/api\/deadlines(?:\/([^/]+))?$/);
  if (dlMatch) {
    const dlId = dlMatch[1];
    try {
      if (req.method === 'POST' && !dlId) {
        const body = await parseBody(req);
        const title = String(body.title || '').trim();
        const dueDate = String(body.dueDate || '').trim();
        const weight = String(body.weight || 'Task').trim();
        if (!title || !dueDate) return sendJSON(res, 400, { error: 'Title and due date required' });
        const item = { id: 'dl-' + Date.now(), title, weight, dueDate, done: false };
        state.deadlines.push(item);
        saveData(state);
        broadcast('state', state);
        return sendJSON(res, 201, item);
      }
      if (req.method === 'PATCH' && dlId) {
        const dl = state.deadlines.find(d => d.id === dlId);
        if (!dl) return sendJSON(res, 404, { error: 'Deadline not found' });
        const body = await parseBody(req);
        if (typeof body.done === 'boolean') dl.done = body.done;
        if (typeof body.title === 'string' && body.title.trim()) dl.title = body.title.trim();
        if (typeof body.dueDate === 'string' && body.dueDate.trim()) dl.dueDate = body.dueDate.trim();
        if (typeof body.weight === 'string' && body.weight.trim()) dl.weight = body.weight.trim();
        saveData(state);
        broadcast('state', state);
        return sendJSON(res, 200, dl);
      }
      if (req.method === 'DELETE' && dlId) {
        state.deadlines = state.deadlines.filter(d => d.id !== dlId);
        saveData(state);
        broadcast('state', state);
        return sendJSON(res, 200, { ok: true });
      }
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  // Report checklist endpoint: /api/report-checklist/:id
  const rcMatch = pathname.match(/^\/api\/report-checklist\/([^/]+)$/);
  if (rcMatch && req.method === 'PATCH') {
    const rc = state.reportChecklist.find(r => r.id === rcMatch[1]);
    if (!rc) return sendJSON(res, 404, { error: 'Checklist item not found' });
    try {
      const body = await parseBody(req);
      if (typeof body.done === 'boolean') rc.done = body.done;
      saveData(state);
      broadcast('state', state);
      return sendJSON(res, 200, rc);
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  // Chat endpoint: /api/messages
  if (req.method === 'POST' && pathname === '/api/messages') {
    try {
      const body = await parseBody(req);
      const senderId = String(body.senderId || '').trim();
      const text = String(body.text || '').trim();
      const member = state.members.find(m => m.id === senderId);
      if (!member) return sendJSON(res, 400, { error: 'Valid member required' });
      if (!text) return sendJSON(res, 400, { error: 'Message text required' });

      const message = {
        id: 'm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        senderId: member.id,
        senderName: member.name,
        text: text.slice(0, 1000),
        timestamp: Date.now()
      };
      state.messages.push(message);
      if (state.messages.length > 300) {
        state.messages = state.messages.slice(-300);
      }
      saveData(state);
      broadcast('state', state);
      return sendJSON(res, 201, message);
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  return serveStatic(req, res, pathname);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Smart Home Team Hub running at http://localhost:${PORT}`);
  hydrateFromCloud();
});
