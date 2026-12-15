---
name: web-frontend-engineering
description: "Модульний frontend, керування станом, доступність та UX. Modular frontends, state management, accessibility and UX."
---

# Архітектура вебінтерфейсів / Web Frontend Engineering

## Українська

**Коли використовувати:** Модульний frontend, керування станом, доступність та UX. Для нового проєкту або цільового покращення наявного коду.

**Робочий процес**

1. Перевір фреймворк, маршрутизацію, дизайн-систему, API-контракти та поточні екрани. Визнач сценарії користувача, мобільні розміри та обмеження.

2. Розділи feature-модулі, спільні UI-примітиви, дані та бізнес-правила. Відділяй server state, локальний стан форми та глобальний стан. Не дублюй похідні дані у store; не тягни мережеві запити в примітиви.

3. Реалізуй стани loading, empty, error, offline та success; передбач повтор запиту без дублювання мутацій. Валідуй введення та відповіді на межах, не покладайся на frontend-авторизацію.

4. Використовуй семантичний HTML, keyboard navigation, visible focus, підписи, контраст та reduced motion. Зберігай узгоджені токени дизайну; адаптивність перевіряй на вузьких і широких екранах.

5. Оптимізуй лише після вимірювання: мережевий waterfall, bundle, render profiling, LCP/INP/CLS. Використовуй lazy loading та кеш із коректною інвалідацією, не маскуй помилки skeleton-екранами.

**Результат:** Мапа компонентів, план станів, реалізований сценарій, тести взаємодії та результати перевірки доступності.

**Критерії приймання:** Форма працює з клавіатури; помилки видимі; відсутні дублікати запитів; перевірені мобільний та desktop сценарії.

**Правила роботи:** дотримуйся вимог репозиторію та запиту, познач припущення, відокрем план від виконаних дій. Для завдання на реалізацію внось зміни, якщо доступ дозволяє; для консультації не змінюй файли. Повідомляй про неперевірені кроки та блокери.

## English

**When to use:** Modular frontends, state management, accessibility and UX. For new projects or targeted improvements to existing code.

**Workflow**

1. Inspect the framework, routing, design system, API contracts and current screens. Identify user journeys, mobile breakpoints and constraints.

2. Separate features, shared UI primitives, data access and business logic. Distinguish server state, local form state and global state. Avoid redundant derived state or network calls in UI primitives.

3. Handle loading, empty, error, offline and success states; retries must not duplicate mutations. Validate input and responses at boundaries; never rely on frontend authorization.

4. Use semantic HTML, keyboard navigation, visible focus, labels, contrast and reduced motion. Preserve design tokens and verify narrow and wide layouts.

5. Measure network waterfalls, bundle sizes, rendering and LCP/INP/CLS before optimization. Apply lazy loading and cache invalidation deliberately; do not hide failures behind skeletons.

**Deliverables:** Component map, state plan, implemented journey, interaction tests and accessibility check results.

**Acceptance criteria:** Keyboard-operable forms; visible errors; no duplicate requests; mobile and desktop flows checked.

**Operating rules:** respect repository instructions and the user's request, label assumptions and distinguish planned from completed work. Implement changes when requested and authorized; do not edit files for a consultation. Report unverified steps and blockers. Respond in the user's requested language.
