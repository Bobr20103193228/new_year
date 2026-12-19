/* ===== New Year Journey - Main App ===== */
(function () {
  'use strict';

  // State
  let currentCharacter = null;
  let progress = null;
  let locations = [];
  let currentLevelId = null;
  let quizState = { index: 0, correct: 0, questions: [] };
  let minigameState = { collected: 0, target: 5 };

  // DOM refs
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // Screens
  const screens = {
    login: $('#login-screen'),
    map: $('#map-screen'),
    gallery: $('#gallery-screen'),
    complete: $('#complete-screen')
  };

  // Overlays
  const overlays = {
    intro: $('#intro-overlay'),
    level: $('#level-overlay'),
    result: $('#result-overlay'),
    finale: $('#finale-overlay')
  };

  // ---------- Init ----------
  async function init() {
    populateCharacterSelect();
    bindEvents();
    // Try restore session? For now always login
  }

  function populateCharacterSelect() {
    const select = $('#char-select');
    const chars = window.GAME_DATA.characters;
    Object.values(chars).forEach(c => {
      if (c.isHost) return; // optional: hide host or keep
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.displayName;
      select.appendChild(opt);
    });
    // also add host for testing
    const bobr = chars.bobr;
    const opt = document.createElement('option');
    opt.value = bobr.id;
    opt.textContent = bobr.displayName + ' (ведущий)';
    select.appendChild(opt);

    select.addEventListener('change', () => {
      const id = select.value;
      const preview = $('#login-preview');
      if (id && chars[id]) {
        preview.classList.add('has-color');
        preview.style.setProperty('--char-color', chars[id].color);
      } else {
        preview.classList.remove('has-color');
      }
    });
  }

  // ---------- Events ----------
  function bindEvents() {
    $('#login-btn').addEventListener('click', handleLogin);
    $('#password-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleLogin();
    });

    $('#intro-next-btn').addEventListener('click', () => {
      hideOverlay('intro');
      showScreen('map');
      renderMap();
    });

    $('#btn-logout').addEventListener('click', logout);
    $('#btn-gallery').addEventListener('click', () => {
      renderGallery();
      showScreen('gallery');
    });
    $('#gallery-back-btn').addEventListener('click', () => showScreen('map'));

    $('#level-close-btn').addEventListener('click', () => hideOverlay('level'));
    $('#level-start-btn').addEventListener('click', startLevelContent);

    $('#result-continue-btn').addEventListener('click', () => {
      hideOverlay('result');
      // unlock next
      afterLevelComplete();
    });

    $('#finale-next-btn').addEventListener('click', handleFinaleNext);

    $('#replay-btn').addEventListener('click', () => {
      progress.playthroughs += 1;
      progress.hintsUnlocked = true;
      progress.currentLocation = 1;
      progress.completedLocations = [];
      // keep found easter eggs & gallery
      saveProgress();
      showScreen('map');
      renderMap();
    });

    $('#complete-gallery-btn').addEventListener('click', () => {
      renderGallery();
      showScreen('gallery');
    });
    $('#complete-map-btn').addEventListener('click', () => {
      showScreen('map');
      renderMap();
    });
  }

  // ---------- Auth ----------
  async function handleLogin() {
    const charId = $('#char-select').value;
    const password = $('#password-input').value.trim();
    const errorEl = $('#login-error');

    if (!charId) {
      errorEl.textContent = 'Выбери персонажа';
      return;
    }
    if (!password) {
      errorEl.textContent = 'Введи пароль';
      return;
    }

    errorEl.textContent = 'Проверяю...';

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ characterId: charId, password })
      });
      const data = await res.json();

      if (!res.ok) {
        errorEl.textContent = data.error || 'Ошибка входа';
        return;
      }

      currentCharacter = data.character;
      progress = data.progress;
      locations = window.GAME_DATA.locations;

      errorEl.textContent = '';
      $('#hud-char-name').textContent = currentCharacter.displayName;

      // Show intro if first time (no completed locations)
      if (progress.completedLocations.length === 0) {
        const charData = window.GAME_DATA.characters[charId];
        $('#intro-text').textContent = charData.introText || 'Привет! Готов к путешествию?';
        showOverlay('intro');
      } else {
        showScreen('map');
        renderMap();
      }
    } catch (err) {
      console.error(err);
      errorEl.textContent = 'Ошибка соединения с сервером';
    }
  }

  function logout() {
    currentCharacter = null;
    progress = null;
    showScreen('login');
    $('#password-input').value = '';
    $('#login-error').textContent = '';
  }

  // ---------- Screens / Overlays ----------
  function showScreen(name) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    if (screens[name]) screens[name].classList.add('active');
  }

  function showOverlay(name) {
    if (overlays[name]) overlays[name].classList.add('active');
  }

  function hideOverlay(name) {
    if (overlays[name]) overlays[name].classList.remove('active');
  }

  // ---------- Map ----------
  function renderMap() {
    const world = $('#map-world');
    // clear old nodes (keep svg)
    world.querySelectorAll('.location-node').forEach(n => n.remove());

    const svg = $('#map-path');
    svg.innerHTML = '';

    // Draw path lines between sequential locations
    const points = locations.map(loc => {
      const x = loc.position.x;
      const y = loc.position.y;
      return { x, y };
    });

    let pathD = '';
    points.forEach((p, i) => {
      const px = p.x + '%';
      const py = p.y + '%';
      if (i === 0) pathD += `M ${p.x} ${p.y}`;
      else pathD += ` L ${p.x} ${p.y}`;
    });

    // Use percentage via viewBox trick
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', pathD);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#3a5a8a');
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('stroke-dasharray', '3 2');
    svg.appendChild(path);

    locations.forEach((loc, idx) => {
      const node = document.createElement('div');
      node.className = 'location-node';
      node.style.left = loc.position.x + '%';
      node.style.top = loc.position.y + '%';
      node.dataset.id = loc.id;

      const isCompleted = progress.completedLocations.includes(loc.id);
      const isCurrent = progress.currentLocation === loc.id;
      const isLocked = loc.id > progress.currentLocation && !isCompleted;

      if (isLocked) node.classList.add('locked');
      if (isCompleted) node.classList.add('completed');
      if (isCurrent) node.classList.add('current');

      node.innerHTML = `
        <div class="node-icon">${loc.icon || '📍'}</div>
        <div class="node-label">${loc.name}</div>
      `;

      if (!isLocked) {
        node.addEventListener('click', () => openLevel(loc.id));
      }

      world.appendChild(node);
    });
  }

  // ---------- Levels ----------
  function openLevel(locId) {
    const loc = locations.find(l => l.id === locId);
    if (!loc) return;

    currentLevelId = locId;
    $('#level-title').textContent = loc.title;
    $('#level-type').textContent = typeLabel(loc.type);
    $('#level-description').textContent = loc.description;
    $('#level-goal').textContent = '🎯 Цель: ' + loc.goal;
    $('#level-avatar').textContent = loc.icon || '📍';

    const content = $('#level-content');
    content.innerHTML = '';
    $('#level-actions').style.display = 'flex';

    // If already completed — just show info + media placeholder
    if (progress.completedLocations.includes(locId)) {
      content.innerHTML = '<p style="color:#8f8;font-size:0.9rem;">✓ Уровень уже пройден. Можешь посмотреть воспоминания.</p>';
      $('#level-start-btn').textContent = 'Смотреть';
      $('#level-start-btn').onclick = () => {
        hideOverlay('level');
        showResultPlaceholder(loc);
      };
    } else {
      $('#level-start-btn').textContent = 'Начать';
      $('#level-start-btn').onclick = startLevelContent;
    }

    showOverlay('level');
  }

  function typeLabel(type) {
    const map = {
      dialogue: 'Диалог',
      quiz: 'Квиз',
      minigame: 'Мини-игра',
      choice: 'Выбор',
      finale: 'Финал'
    };
    return map[type] || type;
  }

  function startLevelContent() {
    const loc = locations.find(l => l.id === currentLevelId);
    if (!loc) return;

    const content = $('#level-content');
    content.innerHTML = '';
    $('#level-actions').style.display = 'none';

    if (loc.type === 'dialogue' || loc.type === 'finale') {
      // simple continue
      content.innerHTML = `<p style="margin-bottom:12px;">${loc.description}</p>
        <button class="btn btn-block" id="dialogue-continue">Продолжить</button>`;
      $('#dialogue-continue').onclick = () => completeLevel(loc);
    } else if (loc.type === 'quiz') {
      startQuiz(loc);
    } else if (loc.type === 'minigame') {
      startMinigame(loc);
    } else if (loc.type === 'choice') {
      startChoice(loc);
    }
  }

  // ----- Quiz -----
  function startQuiz(loc) {
    const questions = window.GAME_DATA.quizzes[loc.id] || [];
    if (questions.length === 0) {
      // fallback
      completeLevel(loc);
      return;
    }
    quizState = { index: 0, correct: 0, questions: [...questions] };
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    const q = quizState.questions[quizState.index];
    const content = $('#level-content');
    content.innerHTML = `
      <div class="quiz-progress">Вопрос ${quizState.index + 1} / ${quizState.questions.length}</div>
      <p style="margin-bottom:12px;font-size:0.95rem;">${q.question}</p>
      <div id="quiz-options"></div>
    `;
    const opts = $('#quiz-options');
    q.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.className = 'quiz-option';
      btn.textContent = opt;
      btn.onclick = () => answerQuiz(i, q.correct, btn);
      opts.appendChild(btn);
    });
  }

  function answerQuiz(selected, correct, btn) {
    const options = $$('#quiz-options .quiz-option');
    options.forEach(o => o.style.pointerEvents = 'none');

    if (selected === correct) {
      btn.classList.add('correct');
      quizState.correct++;
    } else {
      btn.classList.add('wrong');
      options[correct].classList.add('correct');
    }

    setTimeout(() => {
      quizState.index++;
      if (quizState.index < quizState.questions.length) {
        renderQuizQuestion();
      } else {
        // finished
        const loc = locations.find(l => l.id === currentLevelId);
        const passed = quizState.correct >= Math.ceil(quizState.questions.length * 0.66);
        if (passed) {
          completeLevel(loc);
        } else {
          $('#level-content').innerHTML = `
            <p style="color:var(--accent);">Недостаточно правильных ответов (${quizState.correct}/${quizState.questions.length}).</p>
            <button class="btn btn-block mt-2" id="retry-quiz">Попробовать снова</button>
            <button class="btn btn-block btn-secondary mt-2" id="close-quiz">Закрыть</button>
          `;
          $('#retry-quiz').onclick = () => startQuiz(loc);
          $('#close-quiz').onclick = () => hideOverlay('level');
          $('#level-actions').style.display = 'none';
        }
      }
    }, 900);
  }

  // ----- Minigame (simple click stars) -----
  function startMinigame(loc) {
    minigameState = { collected: 0, target: 5 };
    const content = $('#level-content');
    content.innerHTML = `
      <p style="font-size:0.85rem;margin-bottom:8px;">Кликай по звёздочкам! Нужно собрать ${minigameState.target}</p>
      <div class="minigame-area" id="minigame-area">
        <span id="minigame-counter">0 / ${minigameState.target}</span>
      </div>
    `;
    spawnStars();
  }

  function spawnStars() {
    const area = $('#minigame-area');
    // remove old stars
    area.querySelectorAll('.minigame-star').forEach(s => s.remove());

    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        if (minigameState.collected >= minigameState.target) return;
        const star = document.createElement('span');
        star.className = 'minigame-star';
        star.textContent = '⭐';
        star.style.left = (10 + Math.random() * 70) + '%';
        star.style.top = (15 + Math.random() * 60) + '%';
        star.onclick = () => {
          star.remove();
          minigameState.collected++;
          $('#minigame-counter').textContent = `${minigameState.collected} / ${minigameState.target}`;
          if (minigameState.collected >= minigameState.target) {
            const loc = locations.find(l => l.id === currentLevelId);
            setTimeout(() => completeLevel(loc), 400);
          } else {
            // spawn more
            setTimeout(spawnStars, 300);
          }
        };
        area.appendChild(star);
      }, i * 200);
    }
  }

  // ----- Choice -----
  function startChoice(loc) {
    const choiceData = window.GAME_DATA.choices[loc.id];
    if (!choiceData) {
      completeLevel(loc);
      return;
    }
    const content = $('#level-content');
    content.innerHTML = `<p style="margin-bottom:12px;">${choiceData.question}</p>`;
    choiceData.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.className = 'quiz-option';
      btn.textContent = opt.text;
      btn.onclick = () => {
        // could store effect for easter egg later
        completeLevel(loc);
      };
      content.appendChild(btn);
    });
  }

  // ----- Complete level -----
  function completeLevel(loc) {
    hideOverlay('level');

    if (!progress.completedLocations.includes(loc.id)) {
      progress.completedLocations.push(loc.id);
    }

    // Advance current location if sequential
    if (loc.id === progress.currentLocation && progress.currentLocation < 6) {
      progress.currentLocation = loc.id + 1;
    }

    saveProgress();

    if (loc.type === 'finale') {
      startFinale();
    } else {
      showResultPlaceholder(loc);
    }
  }

  function showResultPlaceholder(loc) {
    $('#result-text').textContent = `Уровень «${loc.title}» пройден! Здесь позже появятся реальные фото и видео этого момента.`;
    $('#result-media').innerHTML = '<span style="font-size:2rem;">🖼️</span><br><small>Медиа будет добавлено позже</small>';
    showOverlay('result');
  }

  function afterLevelComplete() {
    renderMap();
    // Check if all done
    if (progress.completedLocations.length >= 6) {
      // already handled in finale
    }
  }

  // ----- Finale -----
  let finaleStep = 0;
  function startFinale() {
    finaleStep = 0;
    const charData = window.GAME_DATA.characters[currentCharacter.id];
    $('#finale-text').textContent = 'Какой насыщенный и хороший год у нас был... Столько встреч, прогулок и моментов.';
    showOverlay('finale');
  }

  function handleFinaleNext() {
    finaleStep++;
    const charData = window.GAME_DATA.characters[currentCharacter.id];
    if (finaleStep === 1) {
      $('#finale-text').textContent = charData.finaleMonologue || 'Ты — особенный человек в нашей компании. Спасибо, что ты есть.';
    } else if (finaleStep === 2) {
      $('#finale-text').innerHTML = 'А теперь — общее видео со всеми моментами года.<br><br><div style="background:#111;padding:20px;border:2px solid #333;text-align:center;">🎬 [Общее видео — плейсхолдер]</div>';
    } else {
      hideOverlay('finale');
      showScreen('complete');
    }
  }

  // ----- Gallery -----
  function renderGallery() {
    const grid = $('#gallery-grid');
    grid.innerHTML = '';
    const unlocked = progress.galleryUnlocked || [];
    const eggs = progress.foundEasterEggs || [];

    // Placeholder items based on completed locations
    const items = [];
    progress.completedLocations.forEach(id => {
      items.push({ id: 'loc-' + id, label: 'Локация ' + id, type: 'photo' });
    });
    eggs.forEach(e => {
      items.push({ id: 'egg-' + e, label: 'Пасхалка', type: 'secret' });
    });

    if (items.length === 0) {
      $('#gallery-empty').style.display = 'block';
      return;
    }
    $('#gallery-empty').style.display = 'none';

    items.forEach(item => {
      const el = document.createElement('div');
      el.className = 'gallery-item unlocked';
      el.innerHTML = `
        <span>${item.type === 'secret' ? '🎁' : '🖼️'}</span>
        <button class="download-btn" title="Скачать">↓</button>
      `;
      // download stub
      el.querySelector('.download-btn').onclick = (e) => {
        e.stopPropagation();
        alert('Скачивание будет доступно после добавления реальных файлов');
      };
      grid.appendChild(el);
    });
  }

  // ----- Progress save -----
  async function saveProgress() {
    if (!currentCharacter || !progress) return;
    try {
      await fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          characterId: currentCharacter.id,
          progress
        })
      });
    } catch (e) {
      console.warn('Could not save progress', e);
    }
  }

  // Start
  init();
})();
