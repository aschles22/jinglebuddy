# Local development setup (BOOT-003)

Windows 11 with Ubuntu on WSL2, used from VS Code. Never commit passwords, tokens or `~/.config/gh/hosts.yml`.

## Verified environment

Checked on 2026-12-27 from the founder's terminal output.

| Tool | Version |
| --- | --- |
| Windows 11 | 10.0.26300.10251 |
| Ubuntu (WSL) | 24.04.2 LTS |
| Git | 2.43.0 |
| GitHub CLI | 2.45.0 |
| nvm | 0.42.0 |
| Node.js / npm | 26.15.1 / 11.21.3 |
| VS Code | 1.151.1 |

## Setup

1. In PowerShell as administrator, run `wsl --install`, restart, then create an Ubuntu username and password.
2. In Ubuntu:

   ```bash
   sudo apt update && sudo apt install -y git gh
   gh auth login   # GitHub.com, HTTPS, yes, web browser (https://github.com/login/device)
   git config --global user.name "Your Name"
   git config --global user.email "you@example.com"
   gh repo clone aschles22/jinglebuddy ~/jinglebuddy
   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh | bash
   source ~/.bashrc
   nvm install --lts
   ```

3. On Windows, install VS Code and Microsoft's **WSL** extension.
4. In a new Ubuntu window, run `cd ~/jinglebuddy && code .`. The bottom-left corner should read **WSL: Ubuntu**.

## Verify

```bash
gh auth status
lsb_release -ds; git --version; gh --version; node -v; npm -v; code --version
git switch -c test-branch && git switch main && git branch -d test-branch
```

## Troubleshooting

- **Forgot the Ubuntu password:** in PowerShell, run `wsl -d Ubuntu -u root`, then `passwd <username>`, then `exit`.
- **`nvm: command not found`:** run `source ~/.bashrc` or reopen Ubuntu.
- **"UNC paths are not supported" from `cmd.exe`:** harmless.

## Not covered

Project dependencies, automated checks and the application itself arrive with ENG-001.
