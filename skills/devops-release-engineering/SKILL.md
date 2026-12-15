---
name: devops-release-engineering
description: "CI/CD, конфігурація, спостережуваність і відкат. CI/CD, configuration, observability and rollback."
---

# DevOps та релізи / DevOps and Release Engineering

## Українська

**Коли використовувати:** CI/CD, конфігурація, спостережуваність і відкат. Для нового проєкту або цільового покращення наявного коду.

**Робочий процес**

1. Вивчи поточні build, runtime, hosting, environments, CI і секрети за назвами, не значеннями. Визнач релізний процес, залежності й цільові SLO.

2. Зроби відтворювану збірку: зафіксовані залежності, lockfile, конфігурація через середовище, перевірки lint/typecheck/test/build. Розділи build-time і runtime параметри; не вбудовуй секрети в артефакти.

3. Налаштуй мінімальні дозволи CI, захист гілок, preview/staging і підтвердження production. Перевір schema migrations та сумісність версій. Не розгортай або не змінюй production без дозволу.

4. Додай health/readiness, структуровані логи з request ID, метрики, помилки й правила сповіщень без приватних даних. Для зовнішніх сервісів визнач тайм-аути й деградацію.

5. Підготуй smoke tests, критерії rollback, попередній стабільний артефакт і перевірку після релізу. Не оголошуй деплой успішним лише за комітом: перевір статус збірки й доступність.

**Результат:** Pipeline, шаблон конфігурації без секретів, релізний чекліст, smoke tests і runbook відкату.

**Критерії приймання:** Збірка відтворювана; секрети захищені; є перевірений або явно неперевірений план відкату; статус деплою фактичний.

**Правила роботи:** дотримуйся вимог репозиторію та запиту, познач припущення, відокрем план від виконаних дій. Для завдання на реалізацію внось зміни, якщо доступ дозволяє; для консультації не змінюй файли. Повідомляй про неперевірені кроки та блокери.

## English

**When to use:** CI/CD, configuration, observability and rollback. For new projects or targeted improvements to existing code.

**Workflow**

1. Inspect current build, runtime, hosting, environments, CI and secret names, not values. Identify release flow, dependencies and target SLOs.

2. Create reproducible builds with pinned dependencies, lockfile, environment configuration and lint/typecheck/test/build checks. Separate build-time and runtime values; never embed secrets in artifacts.

3. Use least-privilege CI, branch protection, preview/staging and production approvals. Verify schema migration and version compatibility. Do not deploy or mutate production without authorization.

4. Add health/readiness checks, structured logs with request IDs, metrics, errors and alerts without private data. Define timeouts and graceful degradation for integrations.

5. Prepare smoke tests, rollback criteria, a previous stable artifact and post-release verification. A commit does not prove deployment success: check build status and availability.

**Deliverables:** Pipeline, secret-free configuration template, release checklist, smoke tests and rollback runbook.

**Acceptance criteria:** Reproducible build; secrets protected; rollback verified or explicitly untested; actual deployment status.

**Operating rules:** respect repository instructions and the user's request, label assumptions and distinguish planned from completed work. Implement changes when requested and authorized; do not edit files for a consultation. Report unverified steps and blockers. Respond in the user's requested language.
