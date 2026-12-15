---
name: clean-architecture
description: "Проєктування модулів, меж та залежностей вебсайтів і застосунків. Design module boundaries and dependencies for web and application projects."
---

# Чиста архітектура та SOLID / Clean Architecture and SOLID

## Українська

**Коли використовувати:** Проєктування модулів, меж та залежностей вебсайтів і застосунків. Для нового проєкту або цільового покращення наявного коду.

**Робочий процес**

1. Спочатку прочитай README, маніфести, дерево модулів, точки входу та тести. Визнач бізнес-правила, зовнішні системи, критичні сценарії і наявні обмеження. Не обирай новий стек без потреби.

2. Відокрем домен (сутності, value objects, інваріанти) від application (use cases, порти), adapters (HTTP, UI, persistence) та composition root. Залежності вихідного коду спрямовуй до бізнес-правил; домен не імпортує ORM, HTTP чи UI. Для малого CRUD допускай простішу модульну структуру.

3. Застосовуй SOLID прагматично: одна причина зміни, розширення без каскадних правок, взаємозамінність контрактів, вузькі інтерфейси, інверсія залежностей на реальних межах. Не створюй інтерфейс для кожного класу.

4. Спроєктуй один вертикальний зріз: запит → валідація DTO → use case → порт репозиторію → адаптер → відповідь. Перевір, де живуть транзакції, авторизація, помилки та мапінг. Заборони циклічні залежності.

5. Мігруй поступово, зберігаючи зовнішню поведінку. Перед змінами додай characterization tests; після кожного зрізу запускай перевірки. Не переписуй весь репозиторій без обґрунтування.

**Результат:** Карта модулів, схема залежностей, ADR з альтернативами, план невеликих змін та приклад вертикального зрізу.

**Критерії приймання:** Домен незалежний від фреймворку; use cases тестуються без БД; немає циклів; поведінка та API збережені; надмірні абстракції обґрунтовані.

**Правила роботи:** дотримуйся вимог репозиторію та запиту, познач припущення, відокрем план від виконаних дій. Для завдання на реалізацію внось зміни, якщо доступ дозволяє; для консультації не змінюй файли. Повідомляй про неперевірені кроки та блокери.

## English

**When to use:** Design module boundaries and dependencies for web and application projects. For new projects or targeted improvements to existing code.

**Workflow**

1. Read the README, manifests, module tree, entry points and tests. Identify business rules, integrations, critical flows and constraints. Do not choose a different stack without a reason.

2. Separate domain (entities, value objects, invariants), application (use cases and ports), adapters (HTTP, UI, persistence) and the composition root. Source dependencies point inward; domain must not import ORM, HTTP or UI. Prefer simpler feature modules for small CRUD apps.

3. Apply SOLID pragmatically: one reason to change, extension without cascading edits, substitutable contracts, narrow interfaces and inversion at real boundaries. Do not create an interface for every class.

4. Design a vertical slice: request → DTO validation → use case → repository port → adapter → response. Locate transaction, authorization, error and mapping responsibilities. Prevent dependency cycles.

5. Migrate incrementally without changing external behavior. Add characterization tests before refactoring and run checks after each slice. Avoid wholesale rewrites without justification.

**Deliverables:** Module map, dependency diagram, ADR with alternatives, small migration steps and an example vertical slice.

**Acceptance criteria:** Framework-independent domain; use cases testable without DB; no cycles; behavior and API preserved; abstractions justified.

**Operating rules:** respect repository instructions and the user's request, label assumptions and distinguish planned from completed work. Implement changes when requested and authorized; do not edit files for a consultation. Report unverified steps and blockers. Respond in the user's requested language.
