# Defense Notes — Accessible Learning (Шпаргалка к защите и сессии)

Этот файл подготовлен специально для защиты проекта **Accessible Learning** и индивидуального написания кода на сессии.

---

## 1. Как устроен проект (простыми словами по файлам)

### Frontend (`src/` — React + Vite, деплой на Vercel)
- **`src/main.jsx`** — точка входа React: подключает стили `index.css` и рендерит `<App />` внутрь `#root`.
- **`src/App.jsx`** — корневой компонент. Хранит состояние авторизации (`token`, `user`), при загрузке страницы проверяет сохранённый токен через `GET /api/auth/me` (если токен протух и сервер вернул `401`, автоматически разлогинивает) и передаёт `token`/`user` в `Header` и `MainContent`.
- **`src/api.js`** — небольшой модуль-помощник:
  - читает адрес бэкенда из `import.meta.env.VITE_API_URL` (по умолчанию `http://localhost:5000`);
  - сохраняет/читает/очищает `auth_token`, `auth_user`, `auth_role` в `localStorage`;
  - `buildAuthHeaders(token)` добавляет заголовок `Authorization: Bearer <token>`;
  - `fetchWithTimeout(url, options, timeoutMs)` оборачивает `fetch` с `AbortController`, чтобы интерфейс не зависал вечно, если сервер на Render засыпает или выключен.
- **`src/components/Header.jsx`** — верхняя шапка: логотип, меню (`Navigation`) и справа блок пользователя (имя + цветной бейдж `ADMIN`/`STUDENT` + кнопка `Logout`, либо ссылка `Sign In / Register`).
- **`src/components/Navigation.jsx`** — навигация по секциям страницы (`#top`, `#auth-section`, `#dictionary-section`, `#resources-section`).
- **`src/components/AuthPanel.jsx`** — панель входа и регистрации (вкладки **Login / Register**), валидация полей на клиенте (email, username, пароль от 6 символов), кнопки быстрого заполнения демо-аккаунтов (`admin@test.com` / `student@test.com`) и показ активной сессии после входа.
- **`src/components/MainContent.jsx`** — основная логика приложения:
  - кнопка увеличения шрифта (`isLargeText` -> класс `large-text-mode` для доступности при дислексии);
  - **Word Helper (Dictionary API):** форма поиска английского слова (`GET /api/dictionary/:word`) с валидацией, индикатором загрузки, выводом определения/транскрипции/аудио и обработкой ошибок;
  - **Learning Resources (CRUD + AI):** загрузка карточек из PostgreSQL (`GET /api/items`), кнопка **Retry Connection** при сбое/холодном старте Render, кнопка **Simplify Text (AI)** (`POST /api/ai/simplify` с JWT), а для роли `admin` — **Edit** (`PATCH`), **Delete** (`DELETE`) и **Add New Resource** (`POST`).
- **`src/components/Footer.jsx`** — нижний колонтитул со ссылкой «наверх».
- **`src/index.css`** — все стили приложения (адаптивность, режим крупного шрифта, бейджи ролей, алерты ошибок/успеха).

### Backend (`server/` — Node.js + Express + PostgreSQL, деплой на Render)
- **`server/server.js`** — главный файл сервера:
  - включает `cors()`, `express.json()` и обработчик битого JSON (`400`);
  - содержит все маршруты: `/api/status`, `/api/auth/register`, `/api/auth/login`, `/api/auth/me`, CRUD `/api/items`, внешний словарь `/api/dictionary/:word` и AI `/api/ai/simplify`;
  - завершается чистыми JSON-обработчиками `404` (для неизвестных `/api/*` путей) и `500` (общий fallback);
  - при старте (`startServer`) проверяет наличие `JWT_SECRET`, подключается к PostgreSQL через `initDb(pool)` и запускает сервер на `PORT`.
- **`server/db.js`** — работа с PostgreSQL (`pg` Pool):
  - подключается по `process.env.DATABASE_URL` (для облачного Neon автоматически включает `ssl: { rejectUnauthorized: false }`);
  - при старте выполняет `CREATE TABLE IF NOT EXISTS` для таблиц `users` и `resources` (с внешним ключом `created_by REFERENCES users(id)`);
  - если таблицы пустые, автоматически создаёт 2 демо-аккаунта (`admin@test.com` / `Admin123!` и `student@test.com` / `Student123!`) с паролями через `bcrypt.hash(..., 10)` и 3 стартовых учебных материала.
- **`server/middleware/auth.js`** — безопасность и роли:
  - `signAccessToken(user)` подписывает JWT `{ userId, role }` ключом `process.env.JWT_SECRET` на 1 час (`expiresIn: "1h"`);
  - `authenticateToken` проверяет заголовок `Authorization: Bearer <token>` (при ошибке возвращает `401`);
  - `authorizeRole(...roles)` проверяет `req.user.role` (если роль не подходит — возвращает `403 Forbidden`).
- **`server/validators.js`** — функции проверки входных данных (`parsePositiveIntId`, `validateRegisterInput`, `validateLoginInput`, `validateCreateResource`, `validateUpdateResource`), чтобы сервер всегда возвращал понятный `400 Bad Request` на некорректный ввод.
- **`server/test-api.js`** — автотест из 16 проверок (`cd server && npm test`), проверяющий весь жизненный цикл API против PostgreSQL.

---

## 2. Что улучшили перед защитой (если спросят «что доработали?»)

1. **Убрали битые ссылки в `Navigation.jsx`:** раньше там стояли старые `.html` файлы, которые давали `404` на Vercel; теперь меню плавно переходит по секциям React-приложения.
2. **Защита от «засыпания» бесплатного Render:** добавили `fetchWithTimeout` (`AbortController`) в `src/api.js`, понятное уведомление о холодном старте (30–50 сек) и кнопку **Retry Connection** в `MainContent.jsx`.
3. **Усилена валидация на фронте и бэке:** проверка пустого `title` при добавлении/редактировании карточки, проверка английских букв в словаре, а на сервере — JSON-ответы при битом JSON (`400`) и несуществующих `/api/*` маршрутах (`404`).
4. **Безопасность и чистка кода:** удалён неиспользуемый шаблонный `src/App.css`, удалён fallback-секрет для `JWT_SECRET` (теперь только через переменные окружения).
5. **Стабильность `POST /api/ai/simplify` на бесплатном Render (512 МБ RAM):** локально используется Transformers.js (`Xenova/flan-t5-small`, `dtype: "q8"`), при наличии `HF_TOKEN` — облачный Hugging Face Inference API, а на 512 МБ Render без `HF_TOKEN` автоматически включается лёгкий Easy-Read Simplifier, чтобы контейнер не падал с `502 Out of Memory`.

---

## 3. Частые вопросы преподавателя и короткие ответы

1. **«Как у вас работает авторизация и почему именно JWT?»**  
   При регистрации пароль хешируется через `bcrypt` (10 раундов соли) и сохраняется в PostgreSQL в поле `password_hash`. При входе `bcrypt.compare()` сверяет пароль, после чего сервер подписывает JWT (`{ userId, role }`, срок 1 час) ключом `process.env.JWT_SECRET`. Фронтенд сохраняет токен в `localStorage` и отправляет его в заголовке `Authorization: Bearer <token>`.

2. **«Чем отличается `401 Unauthorized` от `403 Forbidden` в вашем проекте?»**  
   - `401` возвращает middleware `authenticateToken`, когда токена нет, он подделан или истёк (например, гость нажал `Simplify Text (AI)` или `Add Resource`).  
   - `403` возвращает middleware `authorizeRole("admin")`, когда пользователь **вошёл** (токен валидный, роль `student`), но у него нет прав на это действие (например, студент пытается создать/удалить карточку в `/api/items`).

3. **«Что вернёт `POST /api/items`, если отправить пустой `title` или невалидный ID в `DELETE /api/items/abc`?»**  
   В обоих случаях сервер вернёт `400 Bad Request` и JSON `{ "error": "..." }` благодаря проверкам в `server/validators.js`. Если ID числовой, но записи с таким ID нет в базе — сервер вернёт `404 Not Found`.

4. **«Зачем запрос к Free Dictionary API идёт через Express-бэкенд, а не напрямую из React?»**  
   Чтобы держать архитектуру единой, не светить потенциальные API-ключи во фронтенде, валидировать слово на сервере и фильтровать большой ответ внешнего API — в `server/server.js` мы ищем первый непустой `audio` в массиве `phonetics` и отдаём фронту только 6 нужных полей.

5. **«Как связаны таблицы в PostgreSQL и где хранятся секреты?»**  
   В Neon PostgreSQL две таблицы: `users` и `resources`. Поле `resources.created_by` — внешний ключ (`INTEGER REFERENCES users(id) ON DELETE SET NULL`), который при создании карточки заполняется из `req.user.userId` (из JWT). Секреты (`DATABASE_URL`, `JWT_SECRET`) хранятся только в `server/.env` локально (в `.gitignore`) и в Environment Variables на Render.

6. **«Как связаны Vercel, Render и Neon в продакшене?»**  
   React-сборка на **Vercel** читает переменную `VITE_API_URL=https://accessible-learning.onrender.com` и шлёт `fetch`-запросы на **Render**. Express-сервер на Render использует `DATABASE_URL` и по SSL общается с облачной PostgreSQL на **Neon**.

---

## 4. Три мини-задачи на «написать код с нуля» (тренировка перед сессией)

Попробуй написать каждую из них руками в пустом файле за 5 минут — именно такие задания чаще всего дают на индивидуальной сессии.

### Мини-задача 1: React-форма + валидация + `useState`
**Условие:** Сделать форму добавления короткой заметки (input + кнопка). Если поле пустое — показать красную ошибку; если заполнено — добавить заметку в список и очистить input.

**Что вспомнить:** `useState` для текста, списка и ошибки; `e.preventDefault()`; `text.trim()`; иммутабельное обновление массива `[...notes, newNote]`.

```jsx
import { useState } from 'react';

function QuickNotes() {
  const [text, setText] = useState('');
  const [notes, setNotes] = useState([]);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!text.trim()) {
      setError('Note text is required.');
      return;
    }
    setNotes((prev) => [...prev, { id: Date.now(), text: text.trim() }]);
    setText('');
    setError('');
  };

  return (
    <section>
      <form onSubmit={handleSubmit}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write a study note..."
        />
        <button type="submit">Add</button>
      </form>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <ul>
        {notes.map((n) => (
          <li key={n.id}>{n.text}</li>
        ))}
      </ul>
    </section>
  );
}
```

---

### Мини-задача 2: Обработчик клика + состояние + фильтр / условный рендер
**Условие:** Есть массив ресурсов с полем `category`. Сделать кнопки фильтра (`All`, `Reading Tools`, `Audio Support`) и кнопку переключения крупного шрифта.

**Что вспомнить:** состояние активного фильтра `selectedCategory`; метод `.filter()`; тернарный оператор для текста кнопки и CSS-класса.

```jsx
import { useState } from 'react';

function ResourceFilter({ items }) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [largeText, setLargeText] = useState(false);

  const visibleItems =
    selectedCategory === 'All'
      ? items
      : items.filter((item) => item.category === selectedCategory);

  return (
    <div className={largeText ? 'large-text-mode' : ''}>
      <button onClick={() => setLargeText((prev) => !prev)}>
        {largeText ? 'Normal Font' : 'Large Font'}
      </button>

      <div>
        {['All', 'Reading Tools', 'Audio Support'].map((cat) => (
          <button key={cat} onClick={() => setSelectedCategory(cat)}>
            {cat}
          </button>
        ))}
      </div>

      {visibleItems.length === 0 ? (
        <p>No resources in this category.</p>
      ) : (
        visibleItems.map((item) => <p key={item.id}>{item.title}</p>)
      )}
    </div>
  );
}
```

---

### Мини-задача 3: Простой Express-роут с валидацией + `fetch`-запрос с фронта
**Условие:** Написать на Express маршрут `POST /api/feedback`, который принимает `{ message }`, проверяет, что `message` не пустое (`400`), и возвращает `201` с сохранённым объектом. На фронте отправить туда `POST`-запрос через `fetch` с `try/catch`.

**Что вспомнить:** `express.json()`, проверка `typeof message !== 'string' || !message.trim()`, статусы `400` и `201`, заголовки `'Content-Type': 'application/json'`, `JSON.stringify(...)`, `response.ok`.

```js
// Backend (Express)
app.post('/api/feedback', (req, res) => {
  const { message } = req.body || {};

  if (typeof message !== 'string' || message.trim() === '') {
    return res.status(400).json({ error: 'Feedback message is required.' });
  }

  return res.status(201).json({
    id: Date.now(),
    message: message.trim()
  });
});
```

```js
// Frontend (React handler)
async function sendFeedback(message) {
  try {
    const res = await fetch(`${API_URL}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Request failed');
    }
    console.log('Saved:', data);
  } catch (err) {
    console.error('Error:', err.message);
  }
}
```
