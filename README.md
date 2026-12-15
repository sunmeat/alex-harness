<div align="center">

# ⚡ Alex Harness

**Твій простір AI-розробки. Твої моделі. Твої навички.**

Незалежний набір розширень для DeepSeek Harness Desktop.

![Windows](https://img.shields.io/badge/Windows-x64-0078D4?style=flat-square&logo=windows&logoColor=white)
![Preview](https://img.shields.io/badge/status-preview-E6A23C?style=flat-square)
![Plugins](https://img.shields.io/badge/plugins-9-6759D1?style=flat-square)
![Skills](https://img.shields.io/badge/skills-12-159570?style=flat-square)
![Languages](https://img.shields.io/badge/languages-UA%20%7C%20EN-2463AB?style=flat-square)

**[Завантажити ZIP](https://github.com/sunmeat/alex-harness/archive/refs/heads/main.zip) · [Інструкція зі встановлення](docs/install-windows.uk.md) · [Навички](skills/README.md) · [Повідомити про проблему](https://github.com/sunmeat/alex-harness/issues)**

**Українська** · [English](README.en.md)

</div>

---

> [!IMPORTANT]
> Це **попередня збірка (Preview)**, не стабільний реліз. 12 навичок та 9 адаптованих плагінів опубліковано. Плагіни орієнтовані на Desktop 0.3.0-rc.2. Повне встановлення на чистій Windows ще не перевірено. Оригінальний DeepSeek Harness потрібен окремо.

## ✨ Що всередині

- 🌐 **[Українська локалізація](plugins/dsh-uk-locale)** — Інтерфейс рідною мовою.
- 🎨 **[Брендинг і дизайн](plugins/dsh-design-system)** — Налаштування вигляду, тем і компонентів.
- 🏠 **[Головна сторінка](plugins/dsh-home)** — Зручний центр керування.
- 🧩 **[Менеджер навичок](plugins/dsh-skills-manager)** — Керування, імпорт і редагування навичок.
- 🤖 **[Агенти Dots](plugins/dsh-dots)** — Інтерфейс персональних агентів.
- 📊 **[Токени та витрати](plugins/dsh-usage)** — Локальна статистика та оцінка вартості.
- 🔗 **[Швидкі посилання](plugins/dsh-quick-links)** — Корисні ресурси розробника.
- 💬 **[Бібліотека промптів](plugins/dsh-prompts)** — Універсальні шаблони для роботи.

Брендинг має окремий [плагін](plugins/dsh-sanya-branding). Штатний вибір моделей залишається доступним. Перелік усіх компонентів — у [каталозі плагінів](plugins/README.md).

## 🚀 Встановлення за 5 кроків

**Не потрібні Git, Codex або досвід програмування.**

1. Завантажте [офіційний DeepSeek Harness Desktop](https://github.com/deepseek-ai/deepseek-harness/releases), встановіть його та запустіть хоча б один раз.
2. [Завантажте Alex Harness ZIP](https://github.com/sunmeat/alex-harness/archive/refs/heads/main.zip). У Провіднику натисніть правою кнопкою на архів → **Видобути все**. Відкрийте папку з файлом install.ps1.
3. Закрийте Harness. У рядку адреси Провідника введіть `powershell` і натисніть Enter. Перегляньте код скрипта, потім виконайте команди по черзі:

~~~powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 -WhatIf
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1
~~~

4. Хочете також новий інтерфейс? На **чистому тестовому профілі** встановіть штатну команду dsh через меню Desktop, перевірте `Get-Command dsh` і виконайте крок 4 [детальної інструкції](docs/install-windows.uk.md). Для плагінів використовується окремий скрипт install-plugins.ps1. Зберігайте розпаковану папку, оскільки плагіни можуть посилатися на її файли.
5. Запустіть Harness. Налаштуйте власного провайдера і модель; якщо встановили плагіни, виберіть українську мову, якщо вона доступна. Створіть новий чат.

> [!TIP]
> **[Детальна інструкція для початківців →](docs/install-windows.uk.md)** — що натискати, як відкрити PowerShell, що робити при помилках. Якщо Windows блокує скрипт, не вимикайте захист системи: спочатку перегляньте файл і дотримуйтесь інструкції.

## 🧠 12 інженерних навичок

| Навичка | Призначення |
|---|---|
| [clean-architecture](skills/clean-architecture/SKILL.md) | Чиста архітектура та SOLID |
| [web-frontend-engineering](skills/web-frontend-engineering/SKILL.md) | Архітектура frontend |
| [backend-api-engineering](skills/backend-api-engineering/SKILL.md) | Backend та API |
| [database-design](skills/database-design/SKILL.md) | Бази даних та міграції |
| [mobile-app-architecture](skills/mobile-app-architecture/SKILL.md) | Мобільні застосунки |
| [security-by-design](skills/security-by-design/SKILL.md) | Безпека за задумом |
| [testing-quality-engineering](skills/testing-quality-engineering/SKILL.md) | Тестування та якість |
| [performance-engineering](skills/performance-engineering/SKILL.md) | Продуктивність |
| [safe-refactoring](skills/safe-refactoring/SKILL.md) | Безпечний рефакторинг |
| [devops-release-engineering](skills/devops-release-engineering/SKILL.md) | DevOps та релізи |
| [white-room](skills/white-room/SKILL.md) | Проєктування MVP |
| [project-review](skills/project-review/SKILL.md) | Рев’ю коду |

Спробуйте у чаті: **«Застосуй clean-architecture до мого проєкту. Спочатку проаналізуй модулі та залежності»**.

Встановлення окремої навички: ` .\install.ps1 -Skill white-room `. Наявні навички не перезаписуються. Особисті навички автора не включені.

## 🔒 Безпека та приватність

- Використовуйте власні ключі API, введені в штатному інтерфейсі. Ключі не входять до набору.
- Історія чатів, приватні налаштування, облікові записи та журнал витрат автора не переносяться.
- Не публікуйте весь каталог .dsh. Перевіряйте код плагінів і надавайте агентам лише потрібні дозволи.
- Моделі оплачуються за тарифами вашого провайдера; розширення не надають платну підписку.

[Політика безпеки](SECURITY.md) · [Звіт про перевірку секретів](docs/security-review.md)

## 🛠️ Стан проєкту

| Компонент | Стан |
|---|---|
| Інженерні навички | 12 опубліковано |
| Плагіни | 9 опубліковано, Preview |
| Синтаксичні перевірки | 39 JavaScript, 168 JSON — успішно |
| Автономні тестові скрипти | 17 із 19 пройшли |
| Встановлення на чистій Windows | Ще не перевірено |

Відомі обмеження: тест DI для Dots потребує Cordis; тест життєвого циклу Home перевищив ліміт часу. Альтернативний вибір моделей і Loki Runtime не включені. Інсталятор плагінів не має автоматичного відкату часткової установки. Деталі — [REVIEW.md](REVIEW.md).

## 📚 Документація

| Посилання | Що там |
|---|---|
| [Встановлення](docs/install-windows.uk.md) | Покрокова інструкція Windows |
| [Плагіни](plugins/README.md) | Склад розширень |
| [Навички](skills/README.md) | Повний каталог |
| [Експорт](docs/export.md) | Перенесення власних плагінів |
| [Дорожня карта](docs/roadmap.md) | Пріоритети наступних релізів |

Знайшли помилку? Створіть [Issue](https://github.com/sunmeat/alex-harness/issues). Вкажіть версію Harness, Windows і кроки відтворення, без ключів та приватних логів.

---

<div align="center">

**Alex Harness** · [sunmeat.dev](https://sunmeat.dev/) · [GitHub](https://github.com/sunmeat)

Незалежний проєкт спільноти, не офіційний продукт DeepSeek. Перед повторним розповсюдженням коду перевіряйте права та ліцензії відповідних компонентів.

</div>
