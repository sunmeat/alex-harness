# Експорт / Export

## Українська

Це інструкція для автора на комп'ютері, де вже працює Alex Harness. Закрийте застосунок звичайним способом, щоб файли не змінювалися під час копіювання. У корені цього репозиторію перегляньте export.ps1 і запустіть:

```powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\export.ps1
```

Скрипт копіює кандидатів із відомих локальних плагінів (особисті навички не копіюються) до нової папки alex-harness-review-* у домашньому каталозі. Нічого не публікує та не змінює робочий Harness. Це не повний бекап: залежності, двійкові ресурси, приховані файли, junctions, великі файли та деякі назви пропускаються.

Перед перенесенням до GitHub:

1. Перевірте кожен файл вручну; видаліть особисті привітання, приватні URL, дані учнів, ключі, токени, шляхи, історію, баланс, агентів із приватними завданнями. Перевірте права на сторонній код і ресурси.
2. Локально перевірте package.json та cordis.patch.yml у profiles/desktop, а також глобальний cordis.patch.yml (якщо існують). Не публікуйте їх цілком: створіть переносимі фрагменти лише з перевіреними UI-параметрами та потрібними реєстраціями. Не переносіть небезпечні дозволи, підключення та облікові записи.
3. Перевірте, чи всі заявлені entry points реально існують. Відомі виправлення: різні пріоритети sidebar.brand.mark/name, відсутня exportAll, відключені BalanceWidget і ComposerBalance. Не активуйте незавершені модулі.
4. Перевірте секрети за допомогою Gitleaks або аналогічного сканера; сканер не замінює ручний перегляд. Переносьте тільки схвалені файли.
5. Перевірте плагіни в окремій чистій інсталяції або тестовому профілі без особистих даних. Якщо доступний CLI відповідної версії, upstream підтримує dsh plugin --profile desktop add ./path-to-package; для тесту використовуйте окремий профіль, перевірте залежності та bundle patch. Не редагуйте app.asar.
6. Публікуйте схвалені файли окремим комітом після перевірки. Лише після успішного тесту можна вважати комплект відтворюваним.

## English

On the author's working PC, close Harness normally. Review export.ps1 and run the command above from the repository root. It stages candidate plugin sources (local skills are deliberately excluded) in a new alex-harness-review-* folder under your home. Nothing is uploaded and the working application is not changed. This is not a complete backup: dependencies, binary assets, junctions, hidden files, large files and some file names are skipped.

Before publishing: manually review every file for personal names, private URLs, student data, credentials, local paths, balances, history and private agent tasks; verify third-party rights. Inspect the desktop profile package.json and cordis.patch.yml and global patch locally, and recreate only reviewed portable UI options and required registrations. Never publish raw profile files or unsafe permission defaults. Verify all package entry points, keep incomplete modules inactive, and retain the known branding, skill-export and balance-widget fixes. Run a secret scanner such as Gitleaks as an additional check. Test the reviewed plugins in an isolated clean installation/profile. The upstream CLI supports dsh plugin --profile desktop add ./path-to-package; use a separate test profile, review dependencies and bundle patches, and do not modify app.asar. Publish only approved files in a separate commit after testing.

The export script cannot certify that files are safe for publication. No automatic Git push is provided.
