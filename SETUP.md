# Setup

1. **Copy everything in this folder** into your profile repo `QuantumRusk/QuantumRusk` (keep the folder structure; `README.md` goes in the repo root).
2. **Edit `profile.config.json`.** Every value in it is placeholder text. Replace the name, taglines, education, skills, projects, "training" items and links with your own. For a project, set `repo` to the repository name and its stars and "pushed … ago" appear automatically.
3. **Allow the Action to push.** Repo → Settings → Actions → General → Workflow permissions → *Read and write permissions* → Save.
4. **Run it once.** Repo → Actions → *Refresh profile cards* → *Run workflow*. When it is green, the cards hold your real data and your profile page updates.
5. After that it refreshes itself every six hours, and whenever you push a change to the config.

## Preview on your computer (optional)

    node scripts/generate.mjs

Needs Node 18 or newer. Without a token it draws sample data (the hero says "sample data"). Open the SVG files in a browser to see the animations.

## Good to know

- If the Action fails, it stops without touching your cards, so you never get sample data on your live profile. Open the failed run in the Actions tab to read the error.
- `assets/data.json` is a small snapshot of what was fetched. Handy for debugging.
- Only public repositories and public contributions are counted.
- Project loss curves are decorative: their shape is generated from the project name. The `metric` text is whatever you type, so only use numbers you actually measured.
- GitHub can cache images for a few minutes after an update.
