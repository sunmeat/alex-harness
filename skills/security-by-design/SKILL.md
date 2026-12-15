---
name: security-by-design
description: "Модель загроз, авторизація, секрети та захист даних. Threat modeling, authorization, secrets and data protection."
---

# Безпека за задумом / Security by Design

## Українська

**Коли використовувати:** Модель загроз, авторизація, секрети та захист даних. Для нового проєкту або цільового покращення наявного коду.

**Робочий процес**

1. Визнач активи, довірчі межі, ролі, точки входу, інтеграції та можливі зловживання. Склади компактну модель загроз; тестуй лише дозволені системи.

2. Перевір серверну авторизацію на рівні дії, об'єкта та tenant; deny by default. Використовуй перевірені механізми автентифікації, короткоживучі сесії за потреби, захищені cookies та CSRF-захист для cookie-based мутацій.

3. Валідуй дані, кодуй вивід відповідно до контексту, параметризуй SQL, обмежуй upload і зовнішні URL. Перевір XSS, injection, SSRF, IDOR, path traversal та rate limiting у межах дозволеного тесту.

4. Тримай секрети поза Git і клієнтськими bundles. Встанови мінімальні привілеї, redaction логів, аудит критичних дій та політику ротації. Не друкуй реальні credentials.

5. Перевір залежності, lockfile та CI-права. Додай негативні тести й контрольні сценарії; не оголошуй систему безпечною лише через один сканер. Зафіксуй залишкові ризики.

**Результат:** Модель загроз, пріоритезовані знахідки, конкретні зміни й негативні тести без секретів.

**Критерії приймання:** Межі доступу протестовано; секрети не у Git; ризики та обмеження явно описані.

**Правила роботи:** дотримуйся вимог репозиторію та запиту, познач припущення, відокрем план від виконаних дій. Для завдання на реалізацію внось зміни, якщо доступ дозволяє; для консультації не змінюй файли. Повідомляй про неперевірені кроки та блокери.

## English

**When to use:** Threat modeling, authorization, secrets and data protection. For new projects or targeted improvements to existing code.

**Workflow**

1. Identify assets, trust boundaries, roles, entry points, integrations and abuse cases. Build a compact threat model; test only authorized systems.

2. Check server-side action, object and tenant authorization; deny by default. Use established authentication mechanisms, appropriately short sessions, secure cookies and CSRF protection for cookie-based mutations.

3. Validate data, encode output for context, parameterize SQL and constrain uploads and external URLs. Check XSS, injection, SSRF, IDOR, path traversal and rate limiting within authorized testing.

4. Keep secrets out of Git and client bundles. Apply least privilege, log redaction, audit of sensitive actions and rotation policy. Never print real credentials.

5. Review dependencies, lockfiles and CI permissions. Add negative tests and verification scenarios; a single scanner cannot certify security. Record residual risks.

**Deliverables:** Threat model, prioritized findings, concrete fixes and negative tests without secrets.

**Acceptance criteria:** Access boundaries tested; secrets absent from Git; risks and limitations explicit.

**Operating rules:** respect repository instructions and the user's request, label assumptions and distinguish planned from completed work. Implement changes when requested and authorized; do not edit files for a consultation. Report unverified steps and blockers. Respond in the user's requested language.
