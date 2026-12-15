---
name: performance-engineering
description: "Вимірювання, профілювання, кешування й оптимізація. Measurement, profiling, caching and optimization."
---

# Продуктивність та масштабування / Performance and Scalability

## Українська

**Коли використовувати:** Вимірювання, профілювання, кешування й оптимізація. Для нового проєкту або цільового покращення наявного коду.

**Робочий процес**

1. Зафіксуй цільову метрику, бюджет часу/пам'яті, пристрої, дані та навантаження. Виміряй baseline однаковим сценарієм; не плутай latency, throughput та FPS.

2. Профілюй вузькі місця: CPU, allocations, I/O, SQL, мережа, render та довгі задачі. Збирай p50/p95/p99 для сервісів і frame time для графіки; враховуй cold/warm cache.

3. Спочатку виправ алгоритмічні проблеми, N+1, надмірне завантаження та синхронні блокування. Кешуй з визначеними ключами, TTL, invalidation, ізоляцією користувачів та захистом від stampede.

4. Застосовуй batching, pagination, streaming, lazy loading, workers або backpressure лише там, де профіль підтвердив користь. Для 3D перевір draw calls, LOD, culling, пам'ять GPU та стабільність frame time.

5. Повтори вимірювання в тих самих умовах; перевір коректність, витрати ресурсів і регресії. Вказуй фактичні числа та методику; не обіцяй FPS чи масштабованість без вимірів.

**Результат:** Baseline, профіль вузьких місць, зміни, порівняння до/після й залишкові ризики.

**Критерії приймання:** Покращення виміряне; функціональність збережена; кеш не розкриває чужі дані; методика повторювана.

**Правила роботи:** дотримуйся вимог репозиторію та запиту, познач припущення, відокрем план від виконаних дій. Для завдання на реалізацію внось зміни, якщо доступ дозволяє; для консультації не змінюй файли. Повідомляй про неперевірені кроки та блокери.

## English

**When to use:** Measurement, profiling, caching and optimization. For new projects or targeted improvements to existing code.

**Workflow**

1. Define target metrics, time/memory budgets, devices, data and load. Measure a repeatable baseline; distinguish latency, throughput and FPS.

2. Profile CPU, allocations, I/O, SQL, network, rendering and long tasks. Collect p50/p95/p99 for services and frame times for graphics; account for cold/warm caches.

3. Fix algorithmic issues, N+1, excessive loading and synchronous blocking first. Cache with explicit keys, TTL, invalidation, user isolation and stampede protection.

4. Use batching, pagination, streaming, lazy loading, workers or backpressure only when profiling supports them. For 3D inspect draw calls, LOD, culling, GPU memory and frame-time stability.

5. Repeat measurements under identical conditions; check correctness, resource costs and regressions. Report actual numbers and method; never promise FPS or scale without evidence.

**Deliverables:** Baseline, bottleneck profile, changes, before/after comparison and residual risks.

**Acceptance criteria:** Measured improvement; behavior preserved; cache does not leak other users' data; repeatable methodology.

**Operating rules:** respect repository instructions and the user's request, label assumptions and distinguish planned from completed work. Implement changes when requested and authorized; do not edit files for a consultation. Report unverified steps and blockers. Respond in the user's requested language.
