# HCI-Human-Computer-Interface

This repo turns my Figma app into a real, web-hosted app for my HCI project (CSE304): **Gmail and Password Assistant**.

The screens come from the Figma file (page **06 Final Version → Final App**) and keep the same layout, colours, fonts and mascot images.

## What the app does
- **Home**: welcome card, plus a live count of the entries saved in the vault
- **Show List**: "Fetching your records" screen, then your saved entries (or the empty-list screen if you have none)
- **Add to List**: form with Gmail format and 14-character password checks, then "Saving your details" and "Saved successfully!"
- **Edit**: opens the form already filled with that entry's company, Gmail and password
- **Delete** with **Undo**: a bar shows "… deleted · Undo" for 5 seconds after deleting
- **Clear rules on the form**: each field shows its rule before you type (Gmail must end in @gmail.com, password needs 14+ characters, with a live count)
- **Short waits**: saving takes about 1.5 s (tap the Saved screen to skip), opening the list about 0.5 s
- **Tap targets**: every button has a touch area of at least 44 × 44 px
- **Profile / Settings / Privacy & Policy** tabs (Settings has dark mode)

Entries are saved in the browser (`localStorage`), so they stay after a refresh on the same device. This is a demo, so don't store real passwords.

## Run it on your computer
Open `index.html` in any browser. You don't need to install or build anything.

## Files
```
index.html        all screens
css/style.css     styling (positions match the Figma frames)
js/app.js         navigation, saving, validation, dark mode
assets/img/       mascot images, loading icon, status bar (exported from Figma)
assets/fonts/     Inter font (OFL licence)
```

## Updating the app
After changing `css/style.css` or `js/app.js`, raise the `?v=` number on both links in `index.html` (for example `?v=6` → `?v=7`). This makes browsers download the new files instead of mixing them with old cached copies, which can leave a blank screen.
