# Installing Alex Harness on Windows — beginner guide

[Українська](install-windows.uk.md) · [Home](../README.md)

Alex Harness extends DeepSeek Harness; it is not a standalone application. No Git, programming, Codex or administrator privileges are required for our scripts.

> The 12 skills are published. The nine interface plugins are experimental and require a download containing install-plugins.ps1 and all nine actual plugin directories. Do not try the plugin preview on an important existing profile.

## 1. Install DeepSeek Harness

Open the [official releases](https://github.com/deepseek-ai/deepseek-harness/releases). The plugin preview targets Desktop 0.3.0-rc.2 for Windows x64. If that release is unavailable, use skills only; other plugin versions have not been verified. Under Assets, download the official Windows installer (.exe), not Source code. Run it and open DeepSeek Harness from Start at least once.

## 2. Download Alex Harness

Open [Alex Harness on GitHub](https://github.com/sunmeat/alex-harness), click the green **Code** button, then **Download ZIP**. In Downloads, right-click the ZIP and select Extract All. Open the extracted alex-harness-main folder until you see install.ps1. Keep the folder in a permanent location such as Documents if installing linked plugins.

## 3. Install the 12 skills

Close DeepSeek Harness. In File Explorer, open the folder containing install.ps1. Click the address bar, type **powershell**, and press Enter. This opens PowerShell in the correct folder. Review install.ps1 in Notepad first. Copy and paste the following preview command and press Enter:

~~~powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 -WhatIf
~~~

If no errors appear, run:

~~~powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1
~~~

INSTALLED means a skill was installed. SKIP means an existing skill was preserved. If Windows blocks a downloaded script, review it, then run Unblock-File -LiteralPath .\install.ps1 and retry.

## 4. Add the interface plugins (experimental)

Skip this step if install-plugins.ps1 or the nine source directories are missing.

On a clean test installation, open the application's top menu and choose **Manage dsh Command…** to install the Desktop CLI. If that option is missing or fails, stop; do not substitute a random npm CLI. Fully exit the app using its menu. Open a fresh PowerShell window in the Alex Harness folder as above. Check:

~~~powershell
Get-Command dsh
~~~

Review install-plugins.ps1. Preview, then install if the checks succeed:

~~~powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\install-plugins.ps1 -WhatIf
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\install-plugins.ps1
~~~

The script backs up profile manifests locally, uses the Desktop CLI to link nine plugins and stops on failure. It refuses existing local packages. Keep the source folder in place. Windows integration and the PowerShell script have not yet been tested; this is not a stable release.

## 5. Configure language and model

Launch DeepSeek Harness from Start. If you installed plugins, look for Ukrainian in Settings → Language or Appearance. Configure your own provider and API key in the built-in model/provider settings, then choose a model in a new chat and send a simple greeting. Try asking: “Apply the clean-architecture skill to my project.” Grant access only to intended project folders.

No API keys, private skills, account data, author's model list or history are included. Provider charges are separate.

## Troubleshooting

- install.ps1 not found: open the extracted folder containing it.
- dsh not found: install the Desktop command through the app menu and open a fresh PowerShell.
- Profile not found: launch the original app once and check DSH_HOME.
- Already installed: do not run this installer over an existing customized profile.
- Install failed: stop, save the error with secrets removed, and inspect installed packages using dsh plugin --profile desktop list. Remove only newly installed packages using dsh plugin --profile desktop remove @local/package-name before retrying. Do not delete the entire .dsh directory.
- Skills alone do not change the interface; that is expected.

[Official Desktop CLI documentation](https://github.com/deepseek-ai/deepseek-harness/blob/master/apps/desktop/README.md)
