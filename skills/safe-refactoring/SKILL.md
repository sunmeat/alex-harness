---
name: safe-refactoring
description: "Поступове покращення legacy-коду без регресій. Incremental legacy-code improvements without regressions."
---

# Безпечний рефакторинг / Safe Refactoring

## Українська

**Коли використовувати:** Поступове покращення legacy-коду без регресій. Для нового проєкту або цільового покращення наявного коду.

**Робочий процес**

1. Перевір git status, чинні API, тести й залежності. Не перезаписуй чужі незакомічені зміни. Опиши конкретний code smell і його вплив.

2. Зафіксуй спостережувану поведінку characterization tests. Відокрем зміни поведінки від структурних змін; заплануй маленькі кроки з можливістю відкотити кожен.

3. Обирай extract function/module, переміщення відповідальності, усунення дублікатів або dependency inversion за потреби. Не створюй новий шар лише заради шаблону; уникай масових перейменувань без вигоди.

4. Під час змін зберігай API, формати даних, схеми й контракти або введи явну сумісну міграцію. Перевір усі call sites, не залишай мертві експорти й цикли.

5. Після кожного кроку запускай потрібні перевірки та переглядай diff. Не змішуй форматування всього репозиторію з логічною зміною. Не виконуй force push чи destructive reset без дозволу.

**Результат:** Перелік проблем, план рефакторингу, компактний diff, докази збереження поведінки та спосіб відкату.

**Критерії приймання:** Тести до/після зіставні; зовнішні контракти збережені; сторонні зміни не зачеплені.

**Правила роботи:** дотримуйся вимог репозиторію та запиту, познач припущення, відокрем план від виконаних дій. Для завдання на реалізацію внось зміни, якщо доступ дозволяє; для консультації не змінюй файли. Повідомляй про неперевірені кроки та блокери.

## English

**When to use:** Incremental legacy-code improvements without regressions. For new projects or targeted improvements to existing code.

**Workflow**

1. Check git status, existing APIs, tests and dependencies. Do not overwrite unrelated uncommitted work. Describe the specific code smell and impact.

2. Capture observable behavior with characterization tests. Separate behavior changes from structural changes; plan small individually reversible steps.

3. Choose extract function/module, moving responsibility, removing duplication or dependency inversion as warranted. Do not add layers for pattern compliance or rename everything without benefit.

4. Preserve APIs, data formats, schemas and contracts, or introduce an explicit compatible migration. Inspect call sites and avoid dead exports and cycles.

5. Run relevant checks and review the diff after each step. Avoid mixing repository-wide formatting with logic changes. Never force push or destructively reset without approval.

**Deliverables:** Problem list, refactoring plan, compact diff, behavioral evidence and rollback approach.

**Acceptance criteria:** Comparable before/after tests; external contracts preserved; unrelated changes untouched.

**Operating rules:** respect repository instructions and the user's request, label assumptions and distinguish planned from completed work. Implement changes when requested and authorized; do not edit files for a consultation. Report unverified steps and blockers. Respond in the user's requested language.
