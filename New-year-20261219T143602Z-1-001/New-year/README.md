# 🎄 Путешествие по году — Новогодняя 2D-игра

Простой Node.js сервер + pixel-art frontend.

## Локальный запуск

```bash
node server.js
```

Открой: http://localhost:3000

### Тестовые пароли

| Персонаж | Пароль     |
|----------|------------|
| Егор     | egor2025   |
| Каринка  | karina2025 |
| Лионель  | lina2025   |
| Настя    | nastya2025 |
| Мишаня   | misha2025  |
| Бобр     | bobr2025   |

---

## Деплой на Render (рекомендую)

1. Зарегистрируйся на [render.com](https://render.com) (можно через GitHub).
2. Создай **New → Web Service**.
3. Подключи свой GitHub-репозиторий с этим проектом.
4. Настройки:
   - **Name**: любое (например `new-year-game`)
   - **Runtime**: Node
   - **Build Command**: `npm install` (или оставь пустым — зависимостей нет)
   - **Start Command**: `node server.js` или `npm start`
   - **Instance Type**: Free
5. Нажми **Create Web Service**.
6. Через 1–2 минуты появится ссылка вида `https://new-year-game-xxxx.onrender.com`

> ⚠️ На бесплатном тарифе сервис "засыпает" после ~15 минут бездействия. Первый заход после сна может занять 30–50 секунд.

## Деплой на Railway

1. Зарегистрируйся на [railway.app](https://railway.app) (через GitHub).
2. **New Project → Deploy from GitHub repo**.
3. Выбери репозиторий.
4. Railway сам определит Node.js. Если спросит:
   - Start Command: `node server.js`
5. После деплоя нажми на сервис → **Settings → Networking → Generate Domain**.
6. Получишь ссылку вида `https://new-year-game-production-xxxx.up.railway.app`

## Важно про сохранение прогресса

На бесплатных тарифах Render и Railway файловая система **временная** (данные в `data/progress.json` могут пропасть при перезапуске/redeploy).

Для небольшой компании друзей это обычно нормально.  
Если понадобится постоянное хранение — позже добавим бесплатную БД (SQLite на volume или Turso/Supabase).

## Структура проекта

```
├── server.js          # HTTP-сервер + API
├── package.json
├── public/            # Фронтенд
│   ├── index.html
│   ├── css/style.css
│   └── js/
│       ├── data.js
│       └── app.js
├── data/              # Прогресс игроков
└── uploads/           # Будущие загрузки фото
```

## Что уже есть

- Выбор персонажа + пароль
- Интро от Бобра
- Карта с 6 локациями (последовательная разблокировка)
- Квизы, мини-игра, выборы, финал
- Сохранение прогресса
- Галерея (плейсхолдеры)
- Адаптив под телефон
