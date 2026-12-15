<div align="center">

# ⚡ Alex Harness

**Your AI development workspace. Your models. Your skills.**

An independent extension pack for DeepSeek Harness Desktop.

![Windows](https://img.shields.io/badge/Windows-x64-0078D4?style=flat-square&logo=windows&logoColor=white)
![Preview](https://img.shields.io/badge/status-preview-E6A23C?style=flat-square)
![Plugins](https://img.shields.io/badge/plugins-9-6759D1?style=flat-square)
![Skills](https://img.shields.io/badge/skills-12-159570?style=flat-square)
![Languages](https://img.shields.io/badge/languages-UA%20%7C%20EN-2463AB?style=flat-square)

**[Download ZIP](https://github.com/sunmeat/alex-harness/archive/refs/heads/main.zip) · [Installation guide](docs/install-windows.en.md) · [Skills](skills/README.md) · [Report an issue](https://github.com/sunmeat/alex-harness/issues)**

[Українська](README.md) · **English**

</div>

---

> [!IMPORTANT]
> This is a **preview**, not a stable release. Twelve skills and nine adapted plugins are published. The plugin target is Desktop 0.3.0-rc.2; installation on clean Windows has not yet been verified. The original DeepSeek Harness is required separately.

## ✨ What's inside

- 🌐 **[Ukrainian localization](plugins/dsh-uk-locale)** — Use the interface in Ukrainian.
- 🎨 **[Branding and design](plugins/dsh-design-system)** — Appearance, themes and UI components.
- 🏠 **[Home dashboard](plugins/dsh-home)** — Convenient personal dashboard.
- 🧩 **[Skills manager](plugins/dsh-skills-manager)** — Manage, import and edit skills.
- 🤖 **[Dots agents](plugins/dsh-dots)** — Personal agent interface.
- 📊 **[Tokens and usage](plugins/dsh-usage)** — Local usage tracking and cost estimates.
- 🔗 **[Quick links](plugins/dsh-quick-links)** — Useful developer resources.
- 💬 **[Prompt library](plugins/dsh-prompts)** — Reusable working prompts.

Branding also has a [separate plugin](plugins/dsh-sanya-branding). Native model selection remains available. See the [complete plugin catalog](plugins/README.md).

## 🚀 Install in five steps

**No Git, Codex or programming experience required.**

1. Download [official DeepSeek Harness Desktop](https://github.com/deepseek-ai/deepseek-harness/releases), install it and launch it at least once.
2. [Download Alex Harness ZIP](https://github.com/sunmeat/alex-harness/archive/refs/heads/main.zip). Right-click the ZIP in File Explorer and select **Extract All**. Open the folder containing install.ps1.
3. Close Harness. Type `powershell` in the File Explorer address bar and press Enter. Review the script, then run the commands one at a time:

~~~powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 -WhatIf
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1
~~~

4. Want the interface plugins too? On a **clean test profile**, install the official dsh command from the Desktop app menu, check `Get-Command dsh`, then follow step 4 in the [detailed guide](docs/install-windows.en.md). Plugins use the separate install-plugins.ps1 script. Keep the extracted folder in place because linked plugins may depend on its files.
5. Start Harness. Configure your own provider and model. If you installed plugins, select Ukrainian if available. Open a new chat.

> [!TIP]
> **[Full beginner guide →](docs/install-windows.en.md)** — where to click, how to open PowerShell and what to do when something goes wrong. If Windows blocks a script, do not disable system protection: review the file and follow the guide.

## 🧠 12 engineering skills

| Skill | Purpose |
|---|---|
| [clean-architecture](skills/clean-architecture/SKILL.md) | Clean Architecture and SOLID |
| [web-frontend-engineering](skills/web-frontend-engineering/SKILL.md) | Frontend architecture |
| [backend-api-engineering](skills/backend-api-engineering/SKILL.md) | Backend and APIs |
| [database-design](skills/database-design/SKILL.md) | Database design and migrations |
| [mobile-app-architecture](skills/mobile-app-architecture/SKILL.md) | Mobile app architecture |
| [security-by-design](skills/security-by-design/SKILL.md) | Security by design |
| [testing-quality-engineering](skills/testing-quality-engineering/SKILL.md) | Testing and quality |
| [performance-engineering](skills/performance-engineering/SKILL.md) | Performance engineering |
| [safe-refactoring](skills/safe-refactoring/SKILL.md) | Safe refactoring |
| [devops-release-engineering](skills/devops-release-engineering/SKILL.md) | DevOps and releases |
| [white-room](skills/white-room/SKILL.md) | MVP planning |
| [project-review](skills/project-review/SKILL.md) | Code review |

Try asking: **“Apply clean-architecture to my project. First analyze modules and dependencies.”**

Install one skill with ` .\install.ps1 -Skill white-room `. Existing skills are not overwritten. Private author skills are not included.

## 🔒 Security and privacy

- Configure your own API keys through the built-in interface. No keys are bundled.
- The author's chat history, private settings, accounts and usage ledger are not transferred.
- Never publish the entire .dsh directory. Review plugin code and grant only necessary permissions.
- Model usage is billed by your provider; this extension pack does not include a paid subscription.

[Security policy](SECURITY.md) · [Secret review report](docs/security-review.md)

## 🛠️ Project status

| Component | Status |
|---|---|
| Engineering skills | 12 published |
| Plugins | 9 published, preview |
| Syntax checks | 39 JavaScript, 168 JSON — passed |
| Standalone test scripts | 17 of 19 passed |
| Clean Windows installation | Not yet verified |

Known limitations: Dots DI needs Cordis; the Home lifecycle test timed out. The alternative model selector and Loki Runtime are excluded. The plugin installer has no automatic partial-install rollback. See [REVIEW.md](REVIEW.md).

## 📚 Documentation

| Link | Description |
|---|---|
| [Installation](docs/install-windows.en.md) | Step-by-step Windows guide |
| [Plugins](plugins/README.md) | Extension catalog |
| [Skills](skills/README.md) | Full skill catalog |
| [Export](docs/export.md) | Export your own plugin candidates |
| [Roadmap](docs/roadmap.md) | Next release priorities |

Found a bug? Open an [issue](https://github.com/sunmeat/alex-harness/issues) with Harness and Windows versions and reproduction steps. Do not include secrets or private logs.

---

<div align="center">

**Alex Harness** · [sunmeat.dev](https://sunmeat.dev/) · [GitHub](https://github.com/sunmeat)

An independent community project, not an official DeepSeek product. Verify rights and component licenses before redistributing code.

</div>
