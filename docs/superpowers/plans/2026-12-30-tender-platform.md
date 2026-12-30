# Тендерная площадка: план работ

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** рабочий сервис, где закупщик объявляет тендер, поставщики подают предложения, закупщик выбирает победителя и получает протокол.

**Architecture:** одно приложение Next.js. Все правила живут в `src/lib` и принимают базу и текущее время параметрами, поэтому проверяются без браузера. Страницы только показывают данные и вызывают эти функции через server actions. Закрытие приёма не требует фоновой задачи: этап считается из срока при чтении.

**Tech Stack:** Next.js 16, React 19, TypeScript, встроенный в Node модуль `node:sqlite`, Vitest, Playwright.

**Spec:** `docs/requirements.md`

## Global Constraints

- Node.js 22.13 или новее, других установок не нужно.
- Время везде UTC+5. Суммы целые, в тенге, пишутся полностью: `5 400 000 ₸`.
- Тексты короткие, без тире и эмодзи. Одна залитая кнопка на экран.
- Цвета: акцент `#0b6b57`, тёмный блок `#0d332b`, фон `#f1f5f3`, шрифт Golos Text.
- Вес оценки по умолчанию 70 / 20 / 10, сумма ровно 100.

## Review Focus

1. Срок истёк, пока поставщик заполнял форму: предложение не принимается, текст объясняет почему.
2. Два нажатия «Выбрать победителя» подряд: решение записывается один раз.
3. Сумма «2 200 000», «2200000» и «2,2 млн»: первые две принимаются, третья даёт понятную ошибку.
4. Чужой адрес `/market/ID` или `/tenders/ID` под другой ролью: данные не отдаются.
5. Отсрочки нет ни у кого: балл за неё 0, а не ошибка деления.

## Task 1: правила и база

**Files:** `src/lib/{db,scoring,tenders,suppliers,format,errors}.ts`, `tests/{scoring,tenders,format}.test.ts`

**Produces:** `scoreBids(bids, weights): Scored[]`, `stageOf(tender, bidCount, now): Stage`, `saveTender`, `publishTender`, `submitBid`, `askQuestion`, `answerQuestion`, `chooseWinner`, `cancelTender`, `buyerTender`, `supplierTender`.

- [ ] Тесты на каждый пункт «Как проверяем» и на Review Focus
- [ ] Реализация, `npm test` проходит, коммит

## Task 2: вход и данные для показа

**Files:** `src/lib/{auth,session,seed}.ts`, `scripts/reset.ts`, `tests/auth.test.ts`

**Produces:** `login(db, login, password, now): token | null`, `userByToken(db, token, now): User | null`, `requireUser(role): Promise<User>`, `seed(db, now)`.

- [ ] Тесты: верный и неверный пароль, истёкшая сессия, данные примера дают баллы 94,9 / 92,3 / 83,0 / 78,6
- [ ] Реализация, коммит

## Task 3: экраны

**Files:** `src/app/**`, `src/components/**`, `src/app/actions.ts`

- [ ] Закупщик: список, новый тендер, черновик, сравнение, протокол, поставщики, журнал
- [ ] Поставщик: каталог, подача, мои предложения, моя компания
- [ ] `npm run build` и `npm run typecheck` проходят, коммит

## Task 4: сценарий в браузере и документы

**Files:** `e2e/scenario.spec.ts`, `README.md`

- [ ] Playwright проходит путь от объявления до протокола под тремя учётками
- [ ] Запуск на чистой копии по README
