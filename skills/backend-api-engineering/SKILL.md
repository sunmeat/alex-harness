---
name: backend-api-engineering
description: "Контракти REST, use cases, валідація і надійні серверні операції. REST contracts, use cases, validation and reliable server operations."
---

# Backend та API / Backend and API Engineering

## Українська

**Коли використовувати:** Контракти REST, use cases, валідація і надійні серверні операції. Для нового проєкту або цільового покращення наявного коду.

**Робочий процес**

1. Визнач ресурси, ролі, правила, клієнтів та версії контракту. Прочитай існуючі endpoints і схему; спочатку узгодь формат запитів, відповідей і помилок.

2. Розмісти HTTP-код у контролерах, бізнес-правила в use cases, persistence за чіткими межами. Валідуй DTO, типи, розміри, enum та дати; не передавай неперевірені поля напряму до ORM.

3. Застосовуй серверну авторизацію для кожного об'єкта й операції; використовуй параметризовані запити. Визнач транзакційні межі, unique constraints та idempotency для повторюваних мутацій.

4. Проєктуй передбачувані HTTP-статуси, структуровані помилки без секретів, pagination з детермінованим сортуванням. Для інтеграцій встанови тайм-аути, обмежені retries та обробку rate limits; не повторюй неідемпотентні операції наосліп.

5. Онови OpenAPI або інший контракт. Додай unit тести правил, інтеграційні тести сховища, позитивні й негативні HTTP-тести та перевірку конкурентних операцій.

**Результат:** Контракт API, діаграма сценарію, реалізація, приклади запитів і результати тестів.

**Критерії приймання:** Контракт сумісний або версіонований; 401/403 та валідація перевірені; повтор мутацій контрольований; секрети не потрапляють у відповіді.

**Правила роботи:** дотримуйся вимог репозиторію та запиту, познач припущення, відокрем план від виконаних дій. Для завдання на реалізацію внось зміни, якщо доступ дозволяє; для консультації не змінюй файли. Повідомляй про неперевірені кроки та блокери.

## English

**When to use:** REST contracts, use cases, validation and reliable server operations. For new projects or targeted improvements to existing code.

**Workflow**

1. Identify resources, roles, rules, clients and contract versions. Read existing endpoints and schemas; define requests, responses and errors first.

2. Keep HTTP code in controllers, business rules in use cases and persistence behind clear boundaries. Validate DTOs, types, sizes, enums and dates; do not pass untrusted fields directly into the ORM.

3. Enforce server-side authorization per object and operation; use parameterized queries. Define transactions, unique constraints and idempotency for retried mutations.

4. Use predictable HTTP statuses, structured errors without secrets and deterministic pagination. Give integrations timeouts, bounded retries and rate-limit handling; never blindly retry non-idempotent operations.

5. Update OpenAPI or the applicable contract. Add unit tests for rules, persistence integration tests, positive and negative HTTP tests and concurrency checks.

**Deliverables:** API contract, flow diagram, implementation, request examples and test results.

**Acceptance criteria:** Compatible or versioned contract; 401/403 and validation tested; controlled mutation retries; no secrets in responses.

**Operating rules:** respect repository instructions and the user's request, label assumptions and distinguish planned from completed work. Implement changes when requested and authorized; do not edit files for a consultation. Report unverified steps and blockers. Respond in the user's requested language.
