---
name: testing-quality-engineering
description: "Стратегія тестів, регресії та перевірка поведінки. Test strategy, regression protection and behavioral verification."
---

# Тестування та якість / Testing and Quality Engineering

## Українська

**Коли використовувати:** Стратегія тестів, регресії та перевірка поведінки. Для нового проєкту або цільового покращення наявного коду.

**Робочий процес**

1. Визнач критичні сценарії, ризики, інваріанти та поточну інфраструктуру тестів. Відтвори дефект мінімальним тестом перед виправленням.

2. Покрий чисті правила unit-тестами, реальні межі інтеграційними та невелику кількість ключових шляхів end-to-end. Контрактні тести потрібні при незалежному розвитку клієнта й сервера.

3. Організуй Arrange–Act–Assert, незалежні fixtures, фіксований час/seed де потрібно. Мокай зовнішні межі, а не деталі реалізації; перевір результат і побічні ефекти. Не додавай довільні sleep.

4. Додай негативні випадки: відсутність даних, межі, неправильний доступ, тайм-аути, повтори, конкуренція. Тести не мають використовувати production endpoints чи ключі.

5. Запусти релевантні тести, lint, typecheck та build. Розрізняй існуючі падіння і нові регресії. Не видаляй перевірки для зеленого CI; нестабільність досліджуй окремо.

**Результат:** Матриця ризиків і тестів, регресійні тести, команди та фактичні результати запуску.

**Критерії приймання:** Критичні сценарії покриті; тести відтворювані; пропущені перевірки позначено; відсутні вигадані результати.

**Правила роботи:** дотримуйся вимог репозиторію та запиту, познач припущення, відокрем план від виконаних дій. Для завдання на реалізацію внось зміни, якщо доступ дозволяє; для консультації не змінюй файли. Повідомляй про неперевірені кроки та блокери.

## English

**When to use:** Test strategy, regression protection and behavioral verification. For new projects or targeted improvements to existing code.

**Workflow**

1. Identify critical flows, risks, invariants and current test infrastructure. Reproduce defects with a minimal test before fixing.

2. Cover pure rules with unit tests, real boundaries with integration tests and a small set of key journeys with end-to-end tests. Use contract tests when clients and servers evolve independently.

3. Use Arrange–Act–Assert, isolated fixtures and fixed clocks/seeds when needed. Mock external boundaries, not implementation details; assert results and side effects. Avoid arbitrary sleeps.

4. Include missing data, boundary values, denied access, timeouts, retries and concurrency. Tests must not use production endpoints or credentials.

5. Run relevant tests, lint, typecheck and build. Distinguish pre-existing failures from new regressions. Do not delete assertions to obtain green CI; investigate flaky tests separately.

**Deliverables:** Risk/test matrix, regression tests, commands and actual execution results.

**Acceptance criteria:** Critical flows covered; reproducible tests; skipped checks disclosed; no fabricated results.

**Operating rules:** respect repository instructions and the user's request, label assumptions and distinguish planned from completed work. Implement changes when requested and authorized; do not edit files for a consultation. Report unverified steps and blockers. Respond in the user's requested language.
