const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');
const { randomUUID } = require('crypto');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

// Ensure directories exist
[DATA_DIR, UPLOADS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Simple JSON storage helpers
function readJSON(filename, defaultValue = {}) {
  const filePath = path.join(DATA_DIR, filename);
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (e) {
    console.error('Error reading', filename, e.message);
  }
  return defaultValue;
}

function writeJSON(filename, data) {
  const filePath = path.join(DATA_DIR, filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

// Initial data
const characters = {
  egor: {
    id: 'egor',
    name: 'Егор',
    displayName: 'Егор',
    gender: 'male',
    age: 17,
    birthday: '03.09.2009',
    password: 'egor2025', // placeholder, change later
    color: '#4a90d9'
  },
  karina: {
    id: 'karina',
    name: 'Каринка',
    displayName: 'Каринка',
    gender: 'female',
    age: 17,
    birthday: '06.03.2009',
    password: 'karina2025',
    color: '#e91e8c'
  },
  lina: {
    id: 'lina',
    name: 'Лионель',
    displayName: 'Лионель',
    gender: 'female',
    age: 17,
    birthday: '03.07.2009',
    password: 'lina2025',
    color: '#9b59b6'
  },
  nastya: {
    id: 'nastya',
    name: 'Настя',
    displayName: 'Настя',
    gender: 'female',
    age: 17,
    birthday: '14.03.2009',
    password: 'nastya2025',
    color: '#e74c3c'
  },
  misha: {
    id: 'misha',
    name: 'Мишаня',
    displayName: 'Мишаня',
    gender: 'male',
    age: 18,
    birthday: '15.10.2008',
    password: 'misha2025',
    color: '#27ae60'
  },
  bobr: {
    id: 'bobr',
    name: 'Бобр',
    displayName: 'Артём / Бобр',
    gender: 'male',
    age: 16,
    birthday: '29.01.2010',
    password: 'bobr2025',
    color: '#f39c12',
    isHost: true
  }
};

// 6 locations skeleton (shared structure, content per character later)
const locationsTemplate = [
  {
    id: 1,
    name: 'Начало пути',
    title: 'Первая встреча',
    type: 'dialogue', // intro
    description: 'Знакомство с миром компании',
    locked: false
  },
  {
    id: 2,
    name: 'Квиз воспоминаний',
    title: 'Вспомни момент',
    type: 'quiz',
    description: 'Ответь на вопросы о наших встречах',
    locked: true
  },
  {
    id: 3,
    name: 'Мини-игра',
    title: 'Собиратель моментов',
    type: 'minigame',
    description: 'Собери все звёздочки воспоминаний',
    locked: true
  },
  {
    id: 4,
    name: 'Выбор пути',
    title: 'Важный выбор',
    type: 'choice',
    description: 'Что бы ты выбрал в той ситуации?',
    locked: true
  },
  {
    id: 5,
    name: 'Глубокий квиз',
    title: 'Знаешь ли ты нас?',
    type: 'quiz',
    description: 'Сложные вопросы о компании',
    locked: true
  },
  {
    id: 6,
    name: 'Финал',
    title: 'Новогодняя встреча',
    type: 'finale',
    description: 'Разговор с Бобром и итоги года',
    locked: true
  }
];

// Default progress structure
function getDefaultProgress(charId) {
  return {
    characterId: charId,
    currentLocation: 1,
    completedLocations: [],
    foundEasterEggs: [],
    galleryUnlocked: [],
    playthroughs: 1,
    hintsUnlocked: false,
    lastPlayed: new Date().toISOString()
  };
}

// MIME types
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ico': 'image/x-icon'
};

function serveStatic(req, res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

// Parse body for POST
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        if (req.headers['content-type']?.includes('application/json')) {
          resolve(JSON.parse(body || '{}'));
        } else {
          resolve(body);
        }
      } catch (e) {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  let pathname = parsedUrl.pathname;

  // CORS for simplicity
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // API routes
  if (pathname.startsWith('/api/')) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    // GET /api/characters
    if (pathname === '/api/characters' && req.method === 'GET') {
      const list = Object.values(characters).map(c => ({
        id: c.id,
        name: c.name,
        displayName: c.displayName,
        gender: c.gender,
        color: c.color,
        isHost: !!c.isHost
      }));
      res.end(JSON.stringify(list));
      return;
    }

    // POST /api/login
    if (pathname === '/api/login' && req.method === 'POST') {
      const body = await parseBody(req);
      const { characterId, password } = body;
      const char = characters[characterId];
      if (!char) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: 'Персонаж не найден' }));
        return;
      }
      if (char.password !== password) {
        res.writeHead(401);
        res.end(JSON.stringify({ error: 'Неверный пароль' }));
        return;
      }
      // Load or create progress
      let allProgress = readJSON('progress.json', {});
      if (!allProgress[characterId]) {
        allProgress[characterId] = getDefaultProgress(characterId);
        writeJSON('progress.json', allProgress);
      }
      res.end(JSON.stringify({
        success: true,
        character: {
          id: char.id,
          name: char.name,
          displayName: char.displayName,
          color: char.color
        },
        progress: allProgress[characterId]
      }));
      return;
    }

    // GET /api/progress/:id
    if (pathname.startsWith('/api/progress/') && req.method === 'GET') {
      const charId = pathname.split('/').pop();
      const allProgress = readJSON('progress.json', {});
      const progress = allProgress[charId] || getDefaultProgress(charId);
      res.end(JSON.stringify(progress));
      return;
    }

    // POST /api/progress
    if (pathname === '/api/progress' && req.method === 'POST') {
      const body = await parseBody(req);
      const { characterId, progress } = body;
      if (!characterId || !progress) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: 'Недостаточно данных' }));
        return;
      }
      let allProgress = readJSON('progress.json', {});
      allProgress[characterId] = { ...progress, lastPlayed: new Date().toISOString() };
      writeJSON('progress.json', allProgress);
      res.end(JSON.stringify({ success: true }));
      return;
    }

    // GET /api/locations
    if (pathname === '/api/locations' && req.method === 'GET') {
      res.end(JSON.stringify(locationsTemplate));
      return;
    }

    // Admin simple check (placeholder)
    if (pathname === '/api/admin/check' && req.method === 'POST') {
      const body = await parseBody(req);
      // Simple hardcoded for now
      if (body.user === 'admin' && body.password === 'bobradmin2025') {
        res.end(JSON.stringify({ success: true }));
      } else {
        res.writeHead(401);
        res.end(JSON.stringify({ error: 'Неверный логин или пароль' }));
      }
      return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ error: 'API endpoint not found' }));
    return;
  }

  // Static files
  if (pathname === '/') pathname = '/index.html';
  const filePath = path.join(PUBLIC_DIR, pathname);

  // Security: prevent directory traversal
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  serveStatic(req, res, filePath);
});

server.listen(PORT, () => {
  console.log(`\n🎄 New Year Game server running at http://localhost:${PORT}`);
  console.log(`   Open in browser to start\n`);
});
