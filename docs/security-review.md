# Перевірка секретів / Secret review

**2026-12-15 · Reviewed main at [7796239](https://github.com/sunmeat/alex-harness/commit/7796239aec0c9e256df0ba033e5646a55d819ff1)**

## Українська

Перевірено 253 файли поточної гілки main і всі сім доступних комітів у її історії до вказаного SHA. 229 файлів комплекту плагінів та інсталятора звірено за контрольним відбитком списку шляхів і Git blob SHA із локальним ZIP (нормалізовано CRLF). Решту 24 поточних файлів і 15 додаткових історичних версій файлів прочитано через GitHub. У GitHub доступна одна гілка main; опублікованих релізів немає. Список тегів не вдалося перевірити через обмеження API.

Результат: фактичних ключів Deploy.com або інших реальних секретів за перевіреними шаблонами не знайдено. Упізнавані збіги — тестові фіктивні ключі в менеджері навичок, тексти локалізації, тестові URL та контрольні суми залежностей. Згадки Deploy.com — публічні URL, тарифи й локальна оцінка витрат. Перевірка також включала типові шаблони API-ключів, Bearer, GitHub, AWS, приватних ключів, секретів у URL; для комплекту плагінів додатково JWT, Telegram і пошук високоентропійних рядків.

Це ручна та програмна перевірка шаблонів, а не сертифікація безпеки. Gitleaks не був доступний; реальні ключі не надсилалися до провайдерів для перевірки. Невідомі формати секретів, інші джерела, недоступні Git-об'єкти або майбутні зміни можуть залишитися поза перевіркою. Перед релізом потрібні незалежний secret scan та Windows-тестування.

## English

Reviewed 253 current main files and all seven available commits in its ancestry through the SHA above. The 229-file plugin/installer bundle was compared to the local ZIP using a fingerprint of the paths and Git blob SHAs after CRLF normalization. The other 24 current files and 15 additional historical file versions were read through GitHub. One branch (main) and no releases were returned; tags could not be checked due to API restrictions.

No actual Deploy.com API keys or other real credentials matching the reviewed patterns were found. Recognizable matches were synthetic detector-test credentials, localization text, test URLs and dependency checksums. Deploy.com references concern public URLs, pricing and local cost estimates. Checks included common API key, Bearer, GitHub, AWS, private-key and URL-secret patterns; additional JWT, Telegram and high-entropy checks were performed on the plugin bundle.

This was a manual and programmatic pattern review, not a security certification. Gitleaks was unavailable; no credentials were submitted to providers for validation. Unknown secret formats, other sources, inaccessible Git objects and future changes may escape detection. Run an independent secret scanner and Windows integration tests before a stable release.
