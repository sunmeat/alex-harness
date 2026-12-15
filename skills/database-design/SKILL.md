---
name: database-design
description: "Моделі даних, цілісність, індекси та безпечні міграції. Data models, integrity, indexes and safe migrations."
---

# Проєктування баз даних / Database Design and Migrations

## Українська

**Коли використовувати:** Моделі даних, цілісність, індекси та безпечні міграції. Для нового проєкту або цільового покращення наявного коду.

**Робочий процес**

1. Вивчи доменні сутності, кардинальність, типові запити, обсяг, чутливість і термін зберігання даних. Обери SQL або інше сховище на основі потреб, а не моди.

2. Спроєктуй ключі, foreign keys, NOT NULL, unique та check constraints. Визнач життєвий цикл, видалення, tenant isolation, часові зони та точні числові типи для грошей. Нормалізуй доцільно; денормалізацію обґрунтуй.

3. Індекси добирай за фільтрами, join і order by; перевір EXPLAIN на репрезентативних даних. Уникай N+1, необмежених вибірок, надлишкових індексів і SQL-ін'єкцій.

4. Міграції роби сумісними за схемою expand → backfill → switch → contract. Для великих таблиць передбач блокування, пакетне оновлення, перевірку кількості записів та відновлення. Не запускай destructive migration без окремої згоди й резервної копії.

5. Тестуй інваріанти, конкурентні транзакції, міграцію з попередньої версії та відновлення бекапу. Не використовуй production дані в тестах без дозволу й анонімізації.

**Результат:** ER-діаграма, схема, міграції, план індексів, відновлення і перевірки.

**Критерії приймання:** Інваріанти забезпечує БД; міграцію перевірено на копії; існує план відновлення; ключові запити виміряні.

**Правила роботи:** дотримуйся вимог репозиторію та запиту, познач припущення, відокрем план від виконаних дій. Для завдання на реалізацію внось зміни, якщо доступ дозволяє; для консультації не змінюй файли. Повідомляй про неперевірені кроки та блокери.

## English

**When to use:** Data models, integrity, indexes and safe migrations. For new projects or targeted improvements to existing code.

**Workflow**

1. Study entities, cardinalities, query patterns, volume, data sensitivity and retention. Choose SQL or another storage model from requirements, not trends.

2. Design keys, foreign keys, NOT NULL, unique and check constraints. Define lifecycle, deletion, tenant isolation, time zones and exact numeric types for money. Normalize appropriately; justify denormalization.

3. Choose indexes for filters, joins and ordering; inspect EXPLAIN on representative data. Avoid N+1, unbounded queries, redundant indexes and SQL injection.

4. Use expand → backfill → switch → contract migrations. For large tables plan locks, batches, row-count validation and recovery. Never run destructive migrations without separate approval and a backup.

5. Test invariants, concurrent transactions, upgrades from the prior version and backup restoration. Do not use production data in tests without approval and anonymization.

**Deliverables:** ER diagram, schema, migrations, index plan, recovery and validation steps.

**Acceptance criteria:** Database enforces invariants; migration tested on a copy; recovery plan exists; key queries measured.

**Operating rules:** respect repository instructions and the user's request, label assumptions and distinguish planned from completed work. Implement changes when requested and authorized; do not edit files for a consultation. Report unverified steps and blockers. Respond in the user's requested language.
