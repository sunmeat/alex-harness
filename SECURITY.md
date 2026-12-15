# Безпека / Security

Не публікуйте весь каталог .dsh. Не включайте ключі, токени, історію сесій, приватні навички, конфігурації облікових записів, дані студентів, локальні бази чи журнали. Навички та плагіни можуть містити виконуваний код або інструкції для агента. Переглядайте код, використовуйте мінімальні дозволи та ізольований тестовий профіль. Якщо секрет потрапив у Git, негайно відкличте його; простого видалення файлу недостатньо.

Never publish the entire .dsh directory. Exclude credentials, tokens, sessions, private skills, account configurations, student data, databases and logs. Skills and plugins may contain executable code or agent instructions. Review code, use least privilege and an isolated test profile. If a secret enters Git history, revoke it immediately; deleting the file is not enough.

Report vulnerabilities privately to the repository maintainer without including secrets in public issues.
