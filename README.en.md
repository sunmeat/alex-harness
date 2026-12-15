# Alex Harness

An independent collection of extensions and skills for DeepSeek Harness Desktop on Windows.

[Українська](README.md) · **English**

> Status: preview. Twelve engineering skills and nine adapted plugins are published. Skills installation is separate from experimental plugin installation. Full Windows compatibility and exact reproduction of the author's profile have not been verified.

## Installation

**[Step-by-step Windows guide for beginners (no Git needed)](docs/install-windows.en.md)**

1. Download [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness/releases) from the official source. The experimental plugin target is 0.3.0-rc.2; skills use the standard SKILL.md format.
2. Launch it once, configure your own provider and API key, then close it.
3. Install [Git for Windows](https://git-scm.com/download/win), or download and extract this repository using Code → Download ZIP.
4. In PowerShell, clone and enter the repository (or open the extracted ZIP directory):

```powershell
git clone https://github.com/sunmeat/alex-harness.git
cd alex-harness
```

Review install.ps1, then run:

```powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 -WhatIf
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1
```

The script installs published skills to $DSH_HOME/skills (default ~/.dsh/skills) without replacing existing skills or modifying the profile. Select one with `.\install.ps1 -Skill white-room`. If Windows blocks the downloaded script, review it first, then run `Unblock-File .\install.ps1` and retry.
5. Open DeepSeek Harness and start a new chat. Check the skill catalog and invoke a skill by name or description.
6. To update, run git pull, review changes and rerun the installer. Existing skills are preserved; compare and update them manually. To uninstall, remove only the skill folders created by this installer.

## Contents

- [Skills catalog](skills/README.md): 12 bilingual engineering skills covering architecture, frontend, backend, databases, mobile apps, security, testing, performance, refactoring and DevOps. The author's private skills are excluded.
- [Published plugins](plugins/README.md).
- [Maintainer export guide](docs/export.md).
- [Security](SECURITY.md).

Try the nine plugins on a clean test profile using the [beginner guide](docs/install-windows.en.md#4-add-the-interface-plugins-experimental). They require the official Desktop dsh CLI and the separate install-plugins.ps1 script. The alternative model selector and Loki Runtime are excluded; native model selection remains available. The author's profile, accounts and credentials are not transferred. See [validation results and limitations](REVIEW.md).

## Important

This project is not affiliated with DeepSeek. No application binaries, API keys, chat history or paid subscriptions are included. Model charges depend on your provider. Avoid granting unrestricted agent access unnecessarily. Only install reviewed plugins: they execute code on your computer.

Upstream references: [plugin installation](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.md), [skills](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/skills.md).
