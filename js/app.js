/* =========================================================
   Gmail & Password Assistant: app logic
   - Screens are <section data-screen="..."> elements; only one is shown.
   - Entries are saved in the browser (localStorage), so they survive
     a page refresh on the same device and browser.
   ========================================================= */
(function () {
  "use strict";

  const STORAGE_KEY = "hci-vault-entries";
  const THEME_KEY = "hci-dark-mode";
  const LAST_SAVED_KEY = "hci-last-saved";

  // How long the waiting screens stay up (milliseconds).
  // Peer review fix 3: shortened from 1600 / 1600 / 1400, because saving is
  // instant and the long waits only slowed users down. The Saved screen can
  // also be skipped with a tap.
  const SAVING_MS = 600;
  const SAVED_MS = 900;
  const FETCHING_MS = 500;
  const UNDO_MS = 5000;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // ---------- storage ----------
  function loadEntries() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }
  function saveEntries(list) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch (e) { /* storage unavailable */ }
  }
  let entries = loadEntries();

  // ---------- navigation ----------
  let timer = null;
  function show(name) {
    clearTimeout(timer);
    if (!modal.hidden) closeModal();
    hideUndo();
    $$(".screen").forEach((s) => s.classList.toggle("active", s.dataset.screen === name));
    if (name === "home") renderHome();
  }

  // ---------- nav bars ----------
  const navTemplate = $("#navTemplate");
  $$(".nav-bar").forEach((nav) => {
    nav.appendChild(navTemplate.content.cloneNode(true));
    const active = nav.dataset.active;
    $$(".tab", nav).forEach((tab) => {
      if (tab.dataset.action === active) {
        tab.classList.add("active");
        tab.setAttribute("aria-current", "page");
      }
    });
  });

  // ---------- home ----------
  // "Last Update" = how long ago an entry was last added, edited or deleted
  // Stored separately so it survives even when every entry is deleted
  function markUpdated() {
    try { localStorage.setItem(LAST_SAVED_KEY, String(Date.now())); } catch (e) { /* ignore */ }
  }
  function lastSavedTime() {
    let stored = 0;
    try { stored = Number(localStorage.getItem(LAST_SAVED_KEY)) || 0; } catch (e) { /* ignore */ }
    return entries.reduce((max, e) => Math.max(max, e.savedAt || 0), stored);
  }
  function timeAgo(ts) {
    const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    const units = [["year", 31536000], ["month", 2592000], ["week", 604800],
                   ["day", 86400], ["hour", 3600], ["minute", 60]];
    for (const [name, secs] of units) {
      const n = Math.floor(s / secs);
      if (n >= 1) return `${n} ${name}${n > 1 ? "s" : ""} ago`;
    }
    return "just now";
  }
  function renderHome() {
    const n = entries.length;
    const last = lastSavedTime();
    $("#lastUpdate").textContent = "Last Update: " + (last ? timeAgo(last) : "Never");
    $("#entryCount").textContent =
      n === 0 ? "Entries: No entries currently saved." : `Entries: ${n} Saved in the vault.`;
  }
  // keep "x minutes ago" fresh while the app is open
  setInterval(() => {
    if ($('.screen[data-screen="home"]').classList.contains("active")) renderHome();
  }, 30000);

  // ---------- list ----------
  const PASSWORD_MASK = "**********";
  const EYE_OPEN = '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>';
  const EYE_CLOSED = '<path d="M2 8a10.645 10.645 0 0 0 20 0"/><path d="m15 18-.722-3.25"/><path d="m20 15-1.726-2.05"/><path d="m4 15 1.726-2.05"/><path d="m9 18 .722-3.25"/>';

  function renderList() {
    const list = $("#entryList");
    list.innerHTML = "";
    entries.forEach((entry) => {
      const card = document.createElement("article");
      card.className = "entry-card";
      card.innerHTML =
        '<button class="eye-btn" type="button" aria-label="Show password" aria-pressed="false">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"></svg></button>' +
        "<p><b>Company:</b> <span></span></p>" +
        "<p><b>Gmail:</b> <span></span></p>" +
        "<p><b>Password:</b> <span></span></p>" +
        '<div class="card-actions">' +
        '<button class="delete-btn" type="button">Delete</button>' +
        '<button class="edit-btn" type="button">Edit</button>' +
        "</div>";
      const spans = $$("span", card);
      spans[0].textContent = entry.company;
      spans[1].textContent = entry.gmail;
      // Password starts hidden; the eye shows/hides it for this card only
      const pw = spans[2];
      const eye = $(".eye-btn", card);
      const setVisible = (visible) => {
        pw.textContent = visible ? entry.password : PASSWORD_MASK;
        eye.setAttribute("aria-pressed", visible ? "true" : "false");
        eye.setAttribute("aria-label", visible ? "Hide password" : "Show password");
        $("svg", eye).innerHTML = visible ? EYE_OPEN : EYE_CLOSED;
      };
      setVisible(false);
      eye.addEventListener("click", () => setVisible(eye.getAttribute("aria-pressed") !== "true"));
      $(".edit-btn", card).addEventListener("click", () => openForm(entry.id));
      $(".delete-btn", card).addEventListener("click", () => askDelete(entry.id));
      list.appendChild(card);
    });
    list.scrollTop = 0;
  }

  // ---------- delete (with confirm pop-up) ----------
  const modal = $("#confirmModal");
  let pendingDeleteId = null;

  function askDelete(id) {
    const entry = entries.find((e) => e.id === id);
    if (!entry) return;
    pendingDeleteId = id;
    $("#confirmName").textContent = entry.company;
    modal.hidden = false;
    $("#confirmCancel").focus();
  }
  function closeModal() {
    modal.hidden = true;
    pendingDeleteId = null;
  }
  $("#confirmCancel").addEventListener("click", closeModal);
  modal.addEventListener("click", (ev) => { if (ev.target === modal) closeModal(); });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !modal.hidden) closeModal(); });
  $("#confirmDelete").addEventListener("click", () => {
    const list = $("#entryList");
    const scroll = list.scrollTop;
    const index = entries.findIndex((e) => e.id === pendingDeleteId);
    const removed = entries[index];
    entries = entries.filter((e) => e.id !== pendingDeleteId);
    saveEntries(entries);
    markUpdated();
    closeModal();
    if (entries.length === 0) {
      show("empty");
    } else {
      renderList();
      list.scrollTop = scroll;
    }
    if (removed) offerUndo(removed, index, scroll);
  });

  // ---------- undo after delete (peer review fix 2) ----------
  const undoToast = $("#undoToast");
  let undoTimer = null;
  let lastDeleted = null;

  function hideUndo() {
    clearTimeout(undoTimer);
    undoToast.hidden = true;
    lastDeleted = null;
  }
  function offerUndo(entry, index, scroll) {
    clearTimeout(undoTimer);
    lastDeleted = { entry, index, scroll };
    $("#undoText").textContent = entry.company + " deleted";
    undoToast.hidden = false;
    undoTimer = setTimeout(hideUndo, UNDO_MS);
  }
  $("#undoBtn").addEventListener("click", () => {
    if (!lastDeleted) return;
    const { entry, index, scroll } = lastDeleted;
    entries.splice(Math.min(index, entries.length), 0, entry);
    saveEntries(entries);
    markUpdated();
    renderList();
    show("list");
    $("#entryList").scrollTop = scroll;
  });

  function showList() {
    show("fetching");
    timer = setTimeout(() => {
      if (entries.length === 0) {
        show("empty");
      } else {
        renderList();
        show("list");
      }
    }, FETCHING_MS);
  }

  // ---------- form ----------
  const form = $("#entryForm");
  const inputs = {
    company: $("#company"),
    gmail: $("#gmail"),
    password: $("#password"),
  };
  const remindToggle = $("#remindToggle");
  let editingId = null;

  function setToggle(btn, on) { btn.setAttribute("aria-checked", on ? "true" : "false"); }
  function isOn(btn) { return btn.getAttribute("aria-checked") === "true"; }

  // Peer review fix 1: each field shows its rule (hint) before the user types.
  // If the value breaks the rule, the red error takes the hint's place.
  function setError(k, on) {
    $("#" + k + "Error").classList.toggle("show", on);
    $("#" + k + "Hint").classList.toggle("hide", on);
  }
  function clearErrors() {
    ["company", "gmail", "password"].forEach((k) => setError(k, false));
  }
  function updatePwCount() {
    const n = Math.min(inputs.password.value.length, 14);
    $("#pwCount").textContent = n;
    $("#pwCountErr").textContent = n;
  }

  function openForm(id) {
    editingId = id || null;
    const entry = entries.find((e) => e.id === editingId);
    inputs.company.value = entry ? entry.company : "";
    inputs.gmail.value = entry ? entry.gmail : "";
    inputs.password.value = entry ? entry.password : "";
    setToggle(remindToggle, entry ? !!entry.remind : false);
    clearErrors();
    updatePwCount();
    show("form");
  }

  const GMAIL_RE = /^[A-Za-z0-9._%+-]+@gmail\.com$/i;

  function validate(values) {
    const errors = {};
    if (!values.company) errors.company = true;
    if (!GMAIL_RE.test(values.gmail)) errors.gmail = true;
    if (values.password.length < 14) errors.password = true;
    return errors;
  }

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const values = {
      company: inputs.company.value.trim(),
      gmail: inputs.gmail.value.trim(),
      password: inputs.password.value,
    };
    const errors = validate(values);
    clearErrors();
    const bad = Object.keys(errors);
    if (bad.length) {
      // Screen 07: show the wrong-information messages
      bad.forEach((k) => setError(k, true));
      inputs[bad[0]].focus();
      return;
    }

    show("saving");
    timer = setTimeout(() => {
      const record = { ...values, remind: isOn(remindToggle), savedAt: Date.now() };
      if (editingId) {
        entries = entries.map((e) => (e.id === editingId ? { ...e, ...record } : e));
      } else {
        record.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        entries.push(record);
      }
      saveEntries(entries);
      try { localStorage.setItem(LAST_SAVED_KEY, String(record.savedAt)); } catch (e) { /* ignore */ }
      editingId = null;
      show("saved");
      // After "Saved successfully!", open the vault (the list) so the new entry is visible
      timer = setTimeout(goToListAfterSave, SAVED_MS);
    }, SAVING_MS);
  });

  function goToListAfterSave() { renderList(); show("list"); }
  // Tap anywhere on the Saved screen to skip the wait
  $('.screen[data-screen="saved"]').addEventListener("click", goToListAfterSave);

  // Clear an error as soon as the user starts fixing that field
  Object.entries(inputs).forEach(([k, input]) => {
    input.addEventListener("input", () => {
      setError(k, false);
      if (k === "password") updatePwCount();
    });
  });

  // Demo-only toggle: it switches, but sends no reminders
  remindToggle.addEventListener("click", () => setToggle(remindToggle, !isOn(remindToggle)));

  // ---------- dark mode ----------
  const darkToggle = $("#darkToggle");
  function applyTheme(dark) {
    document.body.classList.toggle("dark", dark);
    setToggle(darkToggle, dark);
  }
  let darkSaved = false;
  try { darkSaved = localStorage.getItem(THEME_KEY) === "1"; } catch (e) { /* ignore */ }
  applyTheme(darkSaved);
  darkToggle.addEventListener("click", () => {
    const dark = !document.body.classList.contains("dark");
    applyTheme(dark);
    try { localStorage.setItem(THEME_KEY, dark ? "1" : "0"); } catch (e) { /* ignore */ }
  });

  // ---------- buttons with data-action ----------
  document.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-action]");
    if (!el) return;
    const action = el.dataset.action;
    if (action === "show-list") showList();
    else if (action === "add") openForm(null);
    else if (["home", "profile", "settings", "privacy"].includes(action)) {
      editingId = null;
      show(action);
    }
  });

  // Lets the pressed (:active) styles show on iPhone/iPad Safari
  document.addEventListener("touchstart", () => {}, { passive: true });

  // ---------- fit the phone to the window ----------
  const phone = $("#phone");
  function fit() {
    const margin = window.innerWidth < 500 ? 0 : 24;
    const scale = Math.min(
      (window.innerWidth - margin) / 402,
      (window.innerHeight - margin) / 874,
      1.25
    );
    phone.style.transform = `scale(${scale})`;
  }
  window.addEventListener("resize", fit);
  fit();

  show("home");
})();
