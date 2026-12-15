---
name: mobile-app-architecture
description: "Android, iOS та кросплатформні застосунки з offline-first підходом. Android, iOS and cross-platform apps with offline-aware design."
---

# Архітектура мобільних застосунків / Mobile Application Architecture

## Українська

**Коли використовувати:** Android, iOS та кросплатформні застосунки з offline-first підходом. Для нового проєкту або цільового покращення наявного коду.

**Робочий процес**

1. Визнач платформи, мінімальні версії ОС, дозволи, життєвий цикл, offline-сценарії та екрани. Врахуй існуючий стек; не мігруй між native і cross-platform без причини.

2. Розділи presentation, domain/use cases та data; UI відображає immutable state і передає події. Інжектуй сховища, API та системні сервіси; не зберігай Activity/View у довгоживучих об'єктах.

3. Організуй локальне сховище як джерело істини там, де потрібна офлайн-робота. Визнач чергу синхронізації, ідентифікатори операцій, політику конфліктів і повторів; не показуй непідтверджену зміну як синхронізовану.

4. Оброби process death, rotation, background/foreground, нестабільну мережу, відмову в дозволах і скасування задач. Зберігай токени в системному захищеному сховищі; запитуй лише необхідні дозволи.

5. Тестуй use cases без UI, адаптери зі стабами, навігацію та critical flows на емуляторі/пристрої. Перевір доступність, розмір шрифтів, енергоспоживання і релізні збірки.

**Результат:** Модульна схема, модель стану екрану, план синхронізації, сценарії відновлення та тестування.

**Критерії приймання:** Сценарій переживає перезапуск; дозволи необов'язкові там, де можливо; офлайн і помилки протестовані.

**Правила роботи:** дотримуйся вимог репозиторію та запиту, познач припущення, відокрем план від виконаних дій. Для завдання на реалізацію внось зміни, якщо доступ дозволяє; для консультації не змінюй файли. Повідомляй про неперевірені кроки та блокери.

## English

**When to use:** Android, iOS and cross-platform apps with offline-aware design. For new projects or targeted improvements to existing code.

**Workflow**

1. Identify platforms, minimum OS versions, permissions, lifecycle, offline scenarios and screens. Respect the current stack; do not switch native/cross-platform without justification.

2. Separate presentation, domain/use cases and data; UI renders immutable state and emits events. Inject storage, APIs and platform services; avoid retaining Activity/View instances in long-lived objects.

3. Use local storage as source of truth when offline work is needed. Define sync queue, operation IDs, conflicts and retries; never present an unconfirmed mutation as synchronized.

4. Handle process death, rotation, background/foreground, unreliable networks, denied permissions and cancellation. Store tokens in platform secure storage and ask only for necessary permissions.

5. Test use cases without UI, adapters with stubs, navigation and critical flows on emulator/device. Check accessibility, font scaling, battery use and release builds.

**Deliverables:** Module diagram, screen state model, sync plan, recovery scenarios and tests.

**Acceptance criteria:** Flow survives restart; permissions optional where possible; offline and error scenarios tested.

**Operating rules:** respect repository instructions and the user's request, label assumptions and distinguish planned from completed work. Implement changes when requested and authorized; do not edit files for a consultation. Report unverified steps and blockers. Respond in the user's requested language.
