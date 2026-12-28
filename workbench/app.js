(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const modeName = mode => mode === "dark" ? "Dark" : "Light";
  const clone = value => JSON.parse(JSON.stringify(value));
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  const roles = new Map([
    ["ground", "Page background"], ["card", "Card surface"], ["panel", "Inset surface"],
    ["ink", "Primary text & button"], ["ink-2", "Secondary text"], ["ink-3", "Muted text"],
    ["line", "Soft border"], ["line-2", "Strong border"], ["on-ink", "Text on primary button"],
    ["ink-hover", "Primary button hover"], ["sidebar", "Sidebar background"],
    ["sidebar-2", "Selected sidebar item"], ["sidebar-text", "Sidebar text"],
    ["side-ink", "Sidebar footer text"], ["side-strong", "Sidebar emphasis"],
    ["side-dim", "Sidebar muted text"], ["side-line", "Sidebar border"],
    ["track", "Progress track"], ["switch-off-bg", "Switch off background"], ["detail", "Small details"],
  ]);
  const semanticRoles = new Map([
    ["red", "Error text"], ["red-dark", "Error emphasis"], ["red-soft", "Error background"],
    ["amber", "Warning text"], ["amber-bg", "Warning background"], ["amber-line", "Warning border"],
    ["green", "Success text"], ["green-dark", "Success emphasis"], ["green-bg", "Success background"],
    ["info", "Information text"], ["info-bg", "Information background"], ["info-line", "Information border"],
  ]);
  const groups = [
    { name: "Surfaces & borders", key: "surfaces", tokens: ["ground", "card", "panel", "line", "line-2"], open: true },
    { name: "Text & actions", key: "text", tokens: ["ink", "ink-2", "ink-3", "on-ink", "ink-hover"], open: false },
    { name: "Sidebar", key: "sidebar", tokens: ["sidebar", "sidebar-2", "sidebar-text", "side-ink", "side-strong", "side-dim", "side-line"], open: false },
    { name: "Finishing touches", key: "details", tokens: ["track", "switch-off-bg", "detail"], open: false },
  ];

  function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function icon(name) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    node.setAttribute("class", "icon");
    node.setAttribute("aria-hidden", "true");
    node.setAttribute("focusable", "false");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `#icon-${name}`);
    node.append(use);
    return node;
  }

  function downloadFile(content, filename, type = "application/json") {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = element("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function initialize() {
    const State = globalThis.ThemeWorkbenchState;
    const Validation = globalThis.ThemeValidation;
    const Explorer = globalThis.ThemeExplorerState;
    const Css = globalThis.ThemeCss;
    const Adapters = globalThis.ThemeAdapters;
    const AdapterBundle = globalThis.ThemeAdapterBundle;
    if (!State || !Validation || !Explorer || !Css || !Adapters || !AdapterBundle) throw new Error("The workbench helpers could not be loaded.");
    const catalog = JSON.parse($("theme-catalog").textContent);
    const license = JSON.parse($("theme-license").textContent);
    const adapterInputs = JSON.parse($("theme-adapter-inputs").textContent);
    if (typeof license !== "string" || !license.trim()) throw new Error("The original license notice is missing.");
    const entries = State.indexCatalog(catalog);
    if (!entries.size) throw new Error("No palettes are available in this catalog.");
    const fields = new Map();
    const collections = new Map();
    for (const entry of entries.values()) if (!collections.has(entry.collection.path)) collections.set(entry.collection.path, entry);
    const preferredKey = "palette:sonoran-dusk";
    const defaultKey = entries.has(preferredKey) ? preferredKey : entries.keys().next().value;
    let storage = null;
    try { storage = window.localStorage; } catch { /* The editor and download work without local storage. */ }
    const restored = State.loadDraft(storage, entries);
    // Keep the exact read snapshot: a second read could accept another tab's
    // newer saved draft while this editor still displays the older one.
    let knownStoredRaw = typeof restored.raw === "string" ? restored.raw : null;
    let protectedStorage = ["malformed", "stale"].includes(restored.status);
    let protectedRaw = typeof restored.raw === "string" ? restored.raw : null;
    let recovered = restored.status === "restored";
    const selection = Explorer.resolveSelection({ hash: location.hash, saved: recovered ? { key: restored.entry.key } : {}, palettes: entries, defaultKey });
    let chosenKey = selection.key;
    let entry = recovered ? restored.entry : entries.get(chosenKey);
    let draft = recovered ? restored.draft : State.createDraft(entry);
    let mode = selection.mode;
    let lastValid;
    let editHistory;
    let pickerStartHex;
    let pristineSnapshot = JSON.stringify(State.createDraft(entry));
    let exportedSnapshot = null;
    let unsaved = false;
    let showErrorSummary = recovered && State.validateDraft(draft, entry).length > 0;
    let errors = [];
    let pendingConfirmation = null;
    let downloadPrepared = false;
    let importRequest = 0;
    let readingImport = false;
    let cssGeneration = 0;
    let copyingCss = false;
    let appliedTokens = new Set();
    const combinationPageSize = 20;
    let combinationPage = 1;
    let combinationCache = null;
    let matchingCombinations = [];
    let selectedCombination = null;

    function announce(message) { text($("action-status"), message); }
    function isDirty() { return JSON.stringify(draft) !== pristineSnapshot; }
    function setSaveStatus(message, status = "saved") {
      text($("save-status"), message);
      $("save-status").dataset.state = status;
    }
    function fullHex(value) {
      if (value.length === 4) return `#${[...value.slice(1)].map(character => character + character).join("")}`;
      return value;
    }
    function roleLabel(token) { return roles.get(token) || token.replaceAll("-", " "); }

    function showNotice(title, message, protect = false) {
      $("recovery-notice").hidden = false;
      text($("recovery-title"), title);
      text($("recovery-message"), message);
      $("replace-saved").hidden = !protect;
      $("download-saved").hidden = !protect || protectedRaw === null;
    }

    function protectSavedDraft(raw, message) {
      protectedStorage = true;
      protectedRaw = typeof raw === "string" ? raw : null;
      knownStoredRaw = raw;
      unsaved = isDirty();
      showNotice("The saved draft needs your attention.", message, true);
      setSaveStatus("Auto-save paused. Your current edits still work and can be downloaded.", "protected");
    }

    function persistDraft() {
      if (protectedStorage) {
        unsaved = true;
        setSaveStatus("Auto-save paused to preserve the existing saved draft.", "protected");
        return;
      }
      try {
        if (storage) {
          const current = storage.getItem(State.storageKey);
          if (current !== knownStoredRaw) {
            protectSavedDraft(current, "Another workbench changed the saved draft. Your current edits are still here. Download the saved data, or explicitly replace it to resume saving this version.");
            return;
          }
        }
      } catch {
        // If existing data cannot be read, it cannot safely be replaced even
        // when a browser happens to allow writes to the same store.
        unsaved = true;
        setSaveStatus("Local saving unavailable. Download your theme before leaving.", "unavailable");
        return;
      }
      const result = State.saveDraft(storage, draft, entry);
      unsaved = result.status !== "saved";
      if (result.status === "saved") {
        knownStoredRaw = JSON.stringify(draft);
        setSaveStatus("Saved on this device · unfinished fields included.");
      } else setSaveStatus(result.status === "invalid" ? result.message : "Local saving unavailable. Download your theme before leaving.", "unavailable");
    }

    function allowReplacement(approvedSave) {
      // Only bytes reviewed by this confirmation become replaceable. A later
      // storage change is still caught by persistDraft's check before writing.
      protectedStorage = !approvedSave.readable;
      protectedRaw = approvedSave.readable ? null : approvedSave.raw ?? null;
      if (approvedSave.readable) {
        knownStoredRaw = approvedSave.raw;
        $("recovery-notice").hidden = true;
      } else showNotice("Your editor is ready; auto-save is paused.", "The saved draft could not be read during review. Download your edits, or choose Replace saved draft when you are ready to save this version.", true);
    }

    function canKeepFocus(node) {
      return node?.isConnected && !node.disabled && node.getClientRects().length > 0;
    }

    function returnFocus(trigger) {
      if (canKeepFocus(trigger)) trigger.focus({ preventScroll: true });
      else $(`mode-${mode}`).focus({ preventScroll: true });
    }

    function requestConfirmation(title, message, buttonLabel, callback, { details = [], warnings = [], onCancel, trigger = document.activeElement } = {}) {
      const dialog = $("confirm-dialog");
      // A native close event may still be queued after dialog.open becomes
      // false. Neither an async file read nor a second action may replace it.
      if (pendingConfirmation || dialog.open || $("adapter-dialog").open) return false;
      cancelImportRead();
      const expectedSave = savedSnapshot();
      if (expectedSave.readable && expectedSave.raw !== knownStoredRaw) {
        protectSavedDraft(expectedSave.raw, "Another tab changed the saved draft. Confirming will replace that save. Cancel and download the saved data first if you want to keep it.");
        message += " Another tab changed the saved data since this editor last read it. Confirming also replaces that newer saved version. Choose Keep editing and download the saved data first if you want to keep it.";
      }
      if (!expectedSave.readable) message += " The saved draft cannot currently be read, so auto-save will stay paused.";
      text($("confirm-title"), title);
      text($("confirm-message"), message);
      text($("confirm-action"), buttonLabel);
      $("confirm-details").replaceChildren();
      for (const [label, value] of details) $("confirm-details").append(element("dt", "", label), element("dd", "", value));
      $("confirm-details").hidden = details.length === 0;
      $("confirm-warnings").replaceChildren(...warnings.map(warning => element("li", "", warning)));
      $("confirm-warnings").hidden = warnings.length === 0;
      if (typeof dialog.showModal !== "function") {
        const summary = details.map(([label, value]) => `${label}: ${value}`).concat(warnings).join("\n");
        if (window.confirm(`${title}\n\n${message}${summary ? `\n\n${summary}` : ""}`)) confirmReplacement(callback, expectedSave);
        else onCancel?.();
        returnFocus(trigger);
        return true;
      }
      pendingConfirmation = { callback, trigger, onCancel, expectedSave };
      dialog.returnValue = "";
      dialog.showModal();
      return true;
    }

    $("confirm-dialog").addEventListener("close", () => {
      const pending = pendingConfirmation;
      pendingConfirmation = null;
      if (!pending) return;
      if ($("confirm-dialog").returnValue === "confirm") confirmReplacement(pending.callback, pending.expectedSave);
      else pending.onCancel?.();
      returnFocus(pending.trigger);
    });

    function importStatus(message, state = "ready") {
      text($("import-status"), message);
      $("import-status").dataset.state = state;
    }

    function savedSnapshot() {
      try { return { readable: true, raw: storage?.getItem(State.storageKey) ?? null }; }
      catch { return { readable: false }; }
    }

    function cancelImportRead() {
      if (!readingImport) return;
      importRequest++;
      readingImport = false;
      $("open-palette").disabled = false;
      importStatus("File opening cancelled because another draft action started. Open the file again when you are ready.");
    }

    function confirmReplacement(callback, expectedSave) {
      const currentSave = savedSnapshot();
      if (expectedSave.readable && (!currentSave.readable || currentSave.raw !== expectedSave.raw)) {
        if (currentSave.readable) protectSavedDraft(currentSave.raw, "Another tab changed the saved draft during review. Your current editor and that newer save have both been kept. Review the saved data before trying again.");
        else {
          protectedStorage = true;
          protectedRaw = null;
          showNotice("The saved draft became unavailable.", "Your editor has been kept and auto-save is paused. Try the action again when the saved draft can be read.", true);
          setSaveStatus("Auto-save paused. The saved draft could not be checked.", "protected");
        }
        importStatus("The saved draft changed or became unavailable during review. Nothing was replaced. Review the saved draft, then try again.", "error");
        announce("The saved draft changed or became unavailable during review. Nothing was replaced.");
        renderDraftHeading();
        return;
      }
      callback(expectedSave.readable ? currentSave : { readable: false, raw: currentSave.raw });
    }

    function resetCssOutput() {
      cssGeneration++;
      text($("css-status"), "");
      text($("adapter-trigger-status"), "");
      $("css-fallback").hidden = true;
      $("css-text").value = "";
    }

    function openImportedPalette(candidate, approvedSave, transferred = false) {
      selectedCombination = null;
      entry = candidate.entry;
      draft = candidate.draft;
      pristineSnapshot = JSON.stringify(State.createDraft(entry));
      exportedSnapshot = transferred ? null : JSON.stringify(draft); // A portable JSON file backs up the import; a direct link does not.
      recovered = false;
      showErrorSummary = false;
      downloadPrepared = false;
      resetCssOutput();
      allowReplacement(approvedSave);
      seedLastValid();
      editHistory = State.createHistory({ draft, lastValid });
      renderDraft();
      selectStartingPoint(entry.key);
      updateHash();
      persistDraft();
      renderDraftHeading();
      importStatus(transferred ? `Experiment transferred into ${draft.label}. Download JSON to keep a portable copy.` : `Opened ${draft.label}. Both modes, signature colors, and adaptation notes are ready to edit.`);
      announce(`Opened ${draft.label}. Your imported palette is ready to edit.`);
    }

    function reviewExperimentTransfer(parameters) {
      if (!parameters.has("experiment")) return;
      // Remove transfer data before review or saving. Do not use the fragment
      // as draft storage, and never accept a second ambiguous payload.
      const payloads = parameters.getAll("experiment");
      const tooLarge = location.hash.length > 32769;
      updateHash();
      try {
        if (tooLarge || payloads.length !== 1) throw new Error("The experiment link is too large or ambiguous. Use its downloaded JSON instead.");
        const candidate = State.importExperiment(payloads[0], entries, license);
        const changes = Validation.modes.map(currentMode =>
          Object.keys(candidate.entry.palette[currentMode]).filter(token =>
            candidate.draft[currentMode][token] !== candidate.entry.palette[currentMode][token]).length);
        importStatus("Experiment ready for review. Nothing has been replaced.");
        const requestedMode = parameters.get("mode");
        const opened = requestConfirmation("Continue with this experiment?", "Opening this experiment creates an editable copy, replacing your current editor and any saved draft on this device. Choose Keep editing and download anything you want to keep first. Both modes transfer; a fresh undo history starts.", "Open experiment", approvedSave => {
          if (Validation.modes.includes(requestedMode)) mode = requestedMode;
          openImportedPalette(candidate, approvedSave, true);
        }, {
          details: [["Palette", candidate.draft.label], ["ID", candidate.draft.id],
            ["Based on", candidate.entry.palette.label + " · " + candidate.entry.collection.path],
            ["Overrides", changes[0] + " light · " + changes[1] + " dark"]],
          trigger: $("open-palette"),
          onCancel: () => importStatus("Transfer cancelled. Your current editor and saved draft have been kept. Return to the Experiment tab to try again."),
        });
        if (!opened) importStatus("Finish the current confirmation, then transfer again. Your editor has been kept.");
      } catch (error) {
        const detail = error.errors?.[0]?.message || error.message;
        importStatus("Could not transfer this experiment. " + detail + " Your current editor and saved draft have been kept.", "error");
      }
    }

    $("open-palette").addEventListener("click", () => $("palette-file").click());
    $("palette-file").addEventListener("change", async () => {
      const file = $("palette-file").files?.[0];
      $("palette-file").value = "";
      if (!file) return;
      const request = ++importRequest;
      readingImport = true;
      $("open-palette").disabled = true;
      importStatus("Reading your palette file…");
      try {
        if (file.size > State.limits.importBytes) throw new Error("This file is too large. Open a workbench JSON export no larger than 1 MiB.");
        const contents = await file.text();
        if (request !== importRequest) return;
        const candidate = State.importPack(contents, entries, license);
        readingImport = false;
        $("open-palette").disabled = false;
        const message = protectedStorage
          ? "Opening this file replaces your current editor and the protected saved draft. Choose Keep editing and download anything you want to keep first."
          : "Opening this file replaces your current editor and its saved draft on this device. Choose Keep editing and download anything you want to keep first.";
        importStatus("Your file is ready. Review its details before opening it.");
        const opened = requestConfirmation("Open this palette?", `${message} Opening the file starts a fresh undo history.`, "Open palette", approvedSave => openImportedPalette(candidate, approvedSave), {
          details: [["Palette", candidate.draft.label], ["ID", candidate.draft.id], ["Based on", `${candidate.entry.palette.label} · ${candidate.entry.collection.path}`], ["Includes", `Light and dark · ${candidate.draft.pop.length} signature ${candidate.draft.pop.length === 1 ? "color" : "colors"}`]],
          warnings: candidate.warnings,
          trigger: $("open-palette"),
          onCancel: () => importStatus("Opening cancelled. Your current editor and saved draft have been kept."),
        });
        if (!opened) importStatus("Finish the current confirmation, then open your file again. Your editor has been kept.");
      } catch (error) {
        if (request !== importRequest) return;
        const detail = error.errors?.[0]?.message || error.message || "The file could not be read.";
        importStatus(`Could not open this palette. ${detail} Your current editor and saved draft have been kept.`, "error");
      } finally {
        if (request === importRequest) {
          readingImport = false;
          $("open-palette").disabled = false;
        }
      }
    });

    function readHash() {
      const parameters = new URLSearchParams(location.hash.replace(/^#/, ""));
      const palette = parameters.get("palette");
      const key = palette ? "palette:" + palette : null;
      return { key: entries.has(key) ? key : null, hasSelection: parameters.has("palette"), mode: parameters.get("mode") };
    }

    function updateHash() {
      const selected = entries.get(chosenKey);
      const parameters = new URLSearchParams({ palette: selected.palette.id, mode });
      try { history.replaceState(null, "", `#${parameters}`); } catch { /* Some local file viewers restrict history. */ }
    }

    function selectionNote() {
      const chosen = entries.get(chosenKey);
      if (chosenKey !== entry.key) text($("selection-note"), `${chosen.palette.label} is selected as a starting point. Your ${draft.label.trim() || "current"} draft stays open until you press Start.`);
      else text($("selection-note"), "Choosing a starting point keeps your current draft until you press Start.");
    }

    function populatePaletteOptions(path, preferred) {
      const select = $("palette-select");
      select.replaceChildren();
      for (const candidate of entries.values()) if (candidate.collection.path === path) {
        const option = element("option", "", candidate.palette.label);
        option.value = candidate.key;
        select.append(option);
      }
      if ([...select.options].some(option => option.value === preferred)) select.value = preferred;
      chosenKey = select.value;
      selectionNote();
    }

    function selectStartingPoint(key) {
      const selected = entries.get(key);
      $("collection-select").value = selected.collection.path;
      populatePaletteOptions(selected.collection.path, key);
    }

    for (const candidate of collections.values()) {
      const option = element("option", "", candidate.trail.map(node => node.name).join(" / "));
      option.value = candidate.collection.path;
      $("collection-select").append(option);
    }
    $("collection-select").options[0].remove();
    selectStartingPoint(chosenKey);
    $("collection-select").addEventListener("change", () => populatePaletteOptions($("collection-select").value));
    $("palette-select").addEventListener("change", () => { chosenKey = $("palette-select").value; selectionNote(); });

    function seedLastValid() {
      lastValid = { light: clone(entry.palette.light), dark: clone(entry.palette.dark), pop: [] };
      for (const currentMode of Validation.modes) for (const [token, value] of Object.entries(draft[currentMode])) {
        if (Validation.hexPattern.test(value)) lastValid[currentMode][token] = value;
      }
      lastValid.pop = draft.pop.map((swatch, index) => {
        const fallback = Number.isInteger(swatch.baseIndex) ? entry.palette.pop[swatch.baseIndex] : entry.palette.pop[index] || entry.palette.pop[0];
        return { label: swatch.label.trim() || fallback.label, hex: Validation.hexPattern.test(swatch.hex) ? swatch.hex : fallback.hex };
      });
    }

    function registerField(path, input, error, label, picker = null, currentMode = null) {
      fields.set(path, { input, error, label, picker, mode: currentMode });
    }

    function colorInputs(path, value, preview, label, inputId, currentMode) {
      const container = element("div", "color-inputs");
      const picker = element("input", "color-picker");
      picker.type = "color";
      picker.value = fullHex(preview);
      picker.dataset.picker = path;
      picker.setAttribute("aria-label", `${label} color picker`);
      const input = element("input", "hex-input");
      input.type = "text";
      input.id = inputId;
      input.dataset.field = path;
      input.value = value;
      input.maxLength = State.limits.color;
      input.autocomplete = "off";
      input.setAttribute("autocapitalize", "none");
      input.spellcheck = false;
      input.required = true;
      const error = element("p", "field-error");
      error.id = `${inputId}-error`;
      error.hidden = true;
      input.setAttribute("aria-describedby", error.id);
      picker.setAttribute("aria-describedby", error.id);
      container.append(picker, input);
      registerField(path, input, error, label, picker, currentMode);
      return { container, input, error };
    }

    function renderInterfaceFields() {
      $("interface-fields").replaceChildren();
      for (const currentMode of Validation.modes) {
        const panel = element("div");
        panel.dataset.editorMode = currentMode;
        panel.hidden = currentMode !== mode;
        const grouped = new Set(groups.flatMap(group => group.tokens));
        const extra = Object.keys(draft[currentMode]).filter(token => !grouped.has(token));
        const sections = [...groups, ...(extra.length ? [{ name: "Additional colors", key: "additional", tokens: extra, open: false }] : [])];
        for (const group of sections) {
          const tokens = group.tokens.filter(token => Object.hasOwn(draft[currentMode], token));
          if (!tokens.length) continue;
          const details = element("details", "editor-section");
          details.id = `details-${currentMode}-${group.key}`;
          details.open = group.open;
          const summary = element("summary");
          summary.append(element("span", "", group.name), element("span", "section-summary", `${tokens.length} colors`));
          const body = element("div", "section-body color-fields");
          for (const token of tokens) {
            const path = `${currentMode}.${token}`;
            const labelText = roleLabel(token);
            const id = `color-${currentMode}-${token}`;
            const row = element("div", "color-field");
            const label = element("label", "", labelText);
            label.htmlFor = id;
            label.append(element("code", "", `--${token}`));
            const control = colorInputs(path, draft[currentMode][token], lastValid[currentMode][token], `${modeName(currentMode)} · ${labelText}`, id, currentMode);
            row.append(label, control.container, control.error);
            body.append(row);
          }
          details.append(summary, body);
          panel.append(details);
        }
        $("interface-fields").append(panel);
      }
    }

    function renderPopFields() {
      for (const path of fields.keys()) if (path.startsWith("pop[")) fields.delete(path);
      $("pop-fields").replaceChildren();
      for (const [index, swatch] of draft.pop.entries()) {
        const box = element("div", "pop-field");
        const namePath = `pop[${index}].label`;
        const nameId = `pop-${index}-label`;
        const label = element("label", "", `Swatch ${index + 1} name`);
        label.htmlFor = nameId;
        const input = element("input", "pop-label");
        input.type = "text";
        input.id = nameId;
        input.dataset.field = namePath;
        input.value = swatch.label;
        input.maxLength = State.limits.label;
        input.required = true;
        input.autocomplete = "off";
        const error = element("p", "field-error");
        error.id = `${nameId}-error`;
        error.hidden = true;
        input.setAttribute("aria-describedby", error.id);
        registerField(namePath, input, error, `Swatch ${index + 1} name`);
        const remove = element("button", "remove-swatch");
        remove.type = "button";
        remove.dataset.removeSwatch = String(index);
        remove.setAttribute("aria-label", `Remove swatch ${index + 1}`);
        remove.title = draft.pop.length === 1 ? "Keep at least one signature color" : `Remove swatch ${index + 1}`;
        remove.disabled = draft.pop.length <= 1;
        remove.append(icon("close"));
        const color = colorInputs(`pop[${index}].hex`, swatch.hex, lastValid.pop[index].hex, `Swatch ${index + 1}`, `pop-${index}-hex`, null);
        color.input.setAttribute("aria-label", `Swatch ${index + 1} hex color`);
        box.append(label, input, error, color.container, color.error, remove);
        $("pop-fields").append(box);
      }
      text($("pop-count"), `${draft.pop.length} shared ${draft.pop.length === 1 ? "swatch" : "swatches"}`);
      $("add-swatch").disabled = draft.pop.length >= State.limits.swatches;
    }

    function renderSemantics() {
      $("semantic-colors").replaceChildren();
      for (const [token, value] of Object.entries(entry.pack.semantic[mode])) {
        const term = element("dt", "", semanticRoles.get(token) || token.replaceAll("-", " "));
        term.append(element("code", "", `--${token}`));
        const definition = element("dd");
        const chip = element("span", "semantic-chip");
        chip.style.backgroundColor = value;
        chip.setAttribute("aria-hidden", "true");
        definition.append(chip, element("span", "", value));
        $("semantic-colors").append(term, definition);
      }
    }

    function renderCredits() {
      text($("original-credit"), `Adapted from ${entry.palette.label} · Zevarix Themes`);
      text($("original-source"), entry.palette.source || "This palette does not include a separate source note. See its collection notes for the original context.");
      $("source-facts").replaceChildren();
      const facts = [["Original palette", entry.palette.id], ["Collection", entry.trail.map(node => node.name).join(" / ")]];
      if (entry.palette.inspiration) facts.push(["Original inspiration", entry.palette.inspiration]);
      for (const [label, value] of facts) $("source-facts").append(element("dt", "", label), element("dd", "", value));
      const links = State.sourceLinks(entry);
      $("source-json-link").href = links.sourceUrl;
      $("source-readme-link").href = links.readmeUrl;
    }

    function previewEntry() {
      return { ...entry, palette: { ...entry.palette, label: draft.label.trim() || "Untitled palette", light: lastValid.light, dark: lastValid.dark, pop: lastValid.pop.length ? lastValid.pop : entry.palette.pop } };
    }

    function renderPreview() {
      const preview = previewEntry();
      const tokens = Explorer.paletteTokens(preview, mode);
      for (const token of appliedTokens) if (!Object.hasOwn(tokens, token)) $("specimen").style.removeProperty(`--sample-${token}`);
      for (const [token, value] of Object.entries(tokens)) $("specimen").style.setProperty(`--sample-${token}`, value);
      appliedTokens = new Set(Object.keys(tokens));
      $("specimen").dataset.mode = mode;
      text($("preview-mode"), `${modeName(mode)} preview`);
      text($("sample-palette-name"), preview.palette.label);
      $("sample-pops").replaceChildren();
      for (const swatch of preview.palette.pop) {
        const dot = element("span");
        dot.style.backgroundColor = swatch.hex;
        dot.title = `${swatch.label}: ${swatch.hex}`;
        $("sample-pops").append(dot);
      }
      renderContrast(preview);
    }

    function renderContrast(preview) {
      $("contrast-rows").replaceChildren();
      let passed = 0;
      const tokens = Object.fromEntries(Validation.modes.map(currentMode => [currentMode, Explorer.paletteTokens(preview, currentMode)]));
      for (const [label, foreground, background] of Explorer.contrastPairs) {
        const row = element("tr");
        const heading = element("th", "", label);
        heading.scope = "row";
        heading.append(element("code", "", `${foreground} / ${background}`));
        row.append(heading);
        for (const currentMode of Validation.modes) {
          const ratio = Explorer.contrastRatio(tokens[currentMode][foreground], tokens[currentMode][background]);
          const normal = ratio >= 4.5;
          if (normal) passed += 1;
          const cell = element("td");
          const score = element("strong", "contrast-ratio", draftRatio(ratio));
          const result = element("span", `contrast-result${normal ? "" : " needs-work"}`, normal ? "AA normal" : "Below 4.5:1");
          result.setAttribute("aria-label", normal ? "Normal text meets 4.5 to 1" : "Normal text below 4.5 to 1");
          cell.append(score, result, element("small", "contrast-large", ratio >= 3 ? "Large: meets 3:1" : "Large: below 3:1"));
          row.append(cell);
        }
        $("contrast-rows").append(row);
      }
      text($("contrast-count"), `${passed} / ${Explorer.contrastPairs.length * 2} meet AA`);
      renderDraftCombinations(preview);
    }

    function draftRatio(ratio) {
      return (Math.floor(ratio * 100) / 100).toFixed(2) + ":1";
    }

    function draftStandard(ratio) {
      return ratio >= 7 ? "AAA text" : ratio >= 4.5 ? "AA text" : ratio >= 3 ? "AA large" : "Below 3:1";
    }

    function renderDraftPair(tokens) {
      const pair = selectedCombination;
      if (!pair || pair.scope !== entry.key + ":" + mode ||
          !Object.hasOwn(tokens, pair.foreground) || !Object.hasOwn(tokens, pair.background)) {
        selectedCombination = null;
        $("draft-pair-preview").hidden = true;
        return;
      }
      const fg = tokens[pair.foreground], bg = tokens[pair.background];
      const specimen = $("draft-pair-specimen");
      specimen.style.color = fg;
      specimen.style.backgroundColor = bg;
      const ratio = Explorer.contrastRatio(fg, bg);
      text($("draft-pair-description"), "--" + pair.foreground + " (" + fg + ") on --" + pair.background +
        " (" + bg + ") · " + draftRatio(ratio) + " · " + draftStandard(ratio));
      $("draft-pair-preview").hidden = false;
    }

    function draftToken(name, hex, label, role) {
      const node = element("span", "draft-combination-token");
      const code = element("code", "", "--" + name);
      code.setAttribute("aria-label", role + ": " + name);
      node.append(code, element("small", "", hex + (label ? " · " + label : "")));
      return node;
    }

    function renderDraftCombinations(preview = previewEntry(), resetPage = false) {
      const tokens = Explorer.paletteTokens(preview, mode);
      const scope = entry.key + ":" + mode;
      const key = JSON.stringify([scope, tokens, preview.palette.pop.map(swatch => swatch.label)]);
      if (resetPage || combinationCache?.key !== key) combinationPage = 1;
      if (combinationCache?.key !== key) {
        const pairs = Explorer.contrastCombinations(tokens, mode === "dark");
        const labels = Object.create(null);
        preview.palette.pop.forEach((swatch, i) => { labels["pop-" + (i + 1)] = swatch.label; });
        combinationCache = { key, pairs, labels, counts: Explorer.contrastCounts(pairs) };
      }
      const { pairs, labels, counts } = combinationCache;
      text($("draft-combination-context"), preview.palette.label + " · " + modeName(mode) + " · " + counts.total + " unique token pairs");
      for (const standard of ["aa", "aaa", "large"]) text($("draft-combination-" + standard), String(counts[standard]));
      matchingCombinations = Explorer.filterContrastCombinations(pairs, {
        standard: $("draft-combination-standard").value || "aa",
        query: $("draft-combination-search").value, popOnly: $("draft-combination-pop").checked,
        sort: $("draft-combination-sort").value || "highest", reverse: $("draft-combination-reverse").checked, labels,
      });
      const total = matchingCombinations.length;
      const pages = Math.max(1, Math.ceil(total / combinationPageSize));
      combinationPage = Math.max(1, Math.min(combinationPage, pages));
      const start = (combinationPage - 1) * combinationPageSize;
      const end = Math.min(start + combinationPageSize, total);
      text($("draft-combination-status"), total + " of " + counts.total + " pairs match · " + (total ? "Showing " + (start + 1) + "–" + end : "No results"));
      text($("draft-combination-page"), "Page " + combinationPage + " of " + pages);
      $("draft-combination-prev").disabled = combinationPage === 1;
      $("draft-combination-next").disabled = combinationPage === pages;
      $("draft-combination-export").disabled = total === 0;
      $("draft-combination-empty").hidden = total > 0;
      const rows = $("draft-combination-rows");
      rows.replaceChildren();
      for (const pair of matchingCombinations.slice(start, end)) {
        const row = element("tr");
        row.dataset.foreground = pair.foreground;
        row.dataset.background = pair.background;
        const specimen = element("span", "draft-combination-sample", "Aa");
        specimen.setAttribute("aria-hidden", "true");
        specimen.style.color = pair.foregroundHex;
        specimen.style.backgroundColor = pair.backgroundHex;
        const sampleCell = element("td");
        sampleCell.append(specimen);
        const tokenCell = element("td");
        tokenCell.append(draftToken(pair.foreground, pair.foregroundHex, labels[pair.foreground], "Text"),
          draftToken(pair.background, pair.backgroundHex, labels[pair.background], "Background"));
        const ratioCell = element("td", "draft-combination-ratio");
        ratioCell.append(element("strong", "", draftRatio(pair.ratio)), element("small", "", draftStandard(pair.ratio)));
        const actionCell = element("td");
        const button = element("button", "button secondary-button", "Try");
        button.type = "button";
        button.setAttribute("aria-label", "Try " + pair.foreground + " on " + pair.background);
        button.addEventListener("click", () => {
          selectedCombination = { scope, foreground: pair.foreground, background: pair.background };
          renderDraftPair(Explorer.paletteTokens(previewEntry(), mode));
          $("draft-pair-title").focus({ preventScroll: true });
          $("draft-pair-preview").scrollIntoView({ block: "start" });
        });
        actionCell.append(button);
        row.append(sampleCell, tokenCell, ratioCell, actionCell);
        rows.append(row);
      }
      renderDraftPair(tokens);
    }

    function resetDraftCombinationFilters() {
      $("draft-combination-search").value = "";
      $("draft-combination-standard").value = "aa";
      $("draft-combination-sort").value = "highest";
      $("draft-combination-pop").checked = false;
      $("draft-combination-reverse").checked = false;
    }
    $("draft-combination-search").addEventListener("input", () => renderDraftCombinations(previewEntry(), true));
    for (const id of ["draft-combination-standard", "draft-combination-sort", "draft-combination-pop", "draft-combination-reverse"]) {
      $(id).addEventListener("change", () => renderDraftCombinations(previewEntry(), true));
    }
    $("draft-combination-reset").addEventListener("click", () => {
      resetDraftCombinationFilters();
      renderDraftCombinations(previewEntry(), true);
    });
    $("draft-combination-prev").addEventListener("click", () => {
      combinationPage--;
      renderDraftCombinations();
      if ($("draft-combination-prev").disabled) $("draft-combination-next").focus();
    });
    $("draft-combination-next").addEventListener("click", () => {
      combinationPage++;
      renderDraftCombinations();
      if ($("draft-combination-next").disabled) $("draft-combination-prev").focus();
    });
    $("draft-pair-clear").addEventListener("click", () => {
      selectedCombination = null;
      $("draft-pair-preview").hidden = true;
      $("draft-combination-search").focus();
    });
    $("draft-combination-export").addEventListener("click", () => {
      if (!matchingCombinations.length) return;
      const csv = Explorer.contrastCombinationsCsv(matchingCombinations, {
        collection: entry.collection.path, palette: entry.palette.id, mode, variant: "draft", draftId: draft.id,
      });
      const id = Validation.idPattern.test(draft.id) ? draft.id : entry.palette.id + "-draft";
      downloadFile(csv, id + "-" + mode + "-draft-contrast.csv", "text/csv;charset=utf-8");
      announce("Exported " + matchingCombinations.length + " draft preview contrast pairs.");
    });
    resetDraftCombinationFilters();

    function friendlyError(error) {
      if (/^(light|dark)\./.test(error.path) || /^pop\[\d+\]\.hex$/.test(error.path)) return "Enter a hex color such as #abc or #aabbcc.";
      if (error.path === "label") return "Give this palette a name.";
      if (/^pop\[\d+\]\.label$/.test(error.path)) return "Give this swatch a name.";
      if (error.path === "id" && !Validation.idPattern.test(draft.id)) return "Use lowercase letters, numbers, and single hyphens, such as soft-moss.";
      if (error.path === "pop") return "Keep at least one named signature color.";
      return error.message;
    }

    function focusField(path) {
      const field = fields.get(path);
      if (field?.mode && field.mode !== mode) setMode(field.mode);
      const target = field?.input || (path === "pop" ? $("add-swatch") : $("error-summary"));
      for (let parent = target.parentElement; parent; parent = parent.parentElement) if (parent.tagName === "DETAILS") parent.open = true;
      target.focus();
      target.scrollIntoView({ block: "center", behavior: "auto" });
    }

    function updateValidation(extraErrors = []) {
      errors = [...State.validateDraft(draft, entry), ...extraErrors];
      for (const field of fields.values()) {
        field.input.removeAttribute("aria-invalid");
        field.picker?.removeAttribute("aria-invalid");
        field.error.hidden = true;
      }
      $("error-pop").hidden = true;
      $("error-list").replaceChildren();
      for (const error of errors) {
        const field = fields.get(error.path);
        const message = friendlyError(error);
        if (field) {
          field.input.setAttribute("aria-invalid", "true");
          field.picker?.setAttribute("aria-invalid", "true");
          field.error.textContent = message;
          field.error.hidden = false;
        } else if (error.path === "pop") {
          text($("error-pop"), message);
          $("error-pop").hidden = false;
        }
        const item = element("li");
        const link = element("a", "", `${field ? `${field.label}: ` : ""}${message}`);
        link.href = `#${field?.input.id || (error.path === "pop" ? "add-swatch" : "error-summary")}`;
        link.addEventListener("click", event => { event.preventDefault(); focusField(error.path); });
        item.append(link);
        $("error-list").append(item);
      }
      $("download-theme").disabled = errors.length > 0;
      $("copy-css").disabled = errors.length > 0 || copyingCss;
      $("download-css").disabled = errors.length > 0;
      $("open-adapter").disabled = errors.length > 0;
      $("review-errors").hidden = errors.length === 0;
      $("error-summary").hidden = errors.length === 0 || !showErrorSummary;
      text($("error-summary-title"), `${errors.length} ${errors.length === 1 ? "thing" : "things"} to finish`);
      const filename = `${draft.id}.themes.json`;
      text($("export-status"), errors.length ? `Finish ${errors.length} ${errors.length === 1 ? "field" : "fields"} to download. Your unfinished edits can still be saved locally.` : `${downloadPrepared ? "Download prepared" : "Ready to download"}: ${filename}`);
      text($("css-usage"), `<html data-coloration="${draft.id}" data-theme="light">\n<head>\n  <link rel="stylesheet" href="${draft.id}.css">\n</head>`);
      const incompleteColors = errors.some(error => /^(light|dark)\./.test(error.path) || /^pop\[\d+\]\.hex$/.test(error.path));
      text($("preview-footnote"), incompleteColors ? "Some color values are unfinished. The specimen and contrast checks keep their last valid colors until you finish them." : "Your colors are scoped to this specimen. The editing controls keep their own readable colors.");
    }

    function renderDraftHeading() {
      text($("draft-name"), draft.label.trim() || "Untitled palette");
      text($("draft-badge"), isDirty() ? "Your adaptation" : "Fresh start");
      $("reset-draft").disabled = !isDirty() && !protectedStorage;
      $("undo-edit").disabled = editHistory.undoCount === 0;
      $("redo-edit").disabled = editHistory.redoCount === 0;
    }

    function renderDraft() {
      fields.clear();
      for (const [path, label] of [["label", "Palette name"], ["id", "Palette ID"], ["inspiration", "Inspiration"], ["adaptation", "Your adaptation notes"]]) {
        const input = $(`draft-${path}`);
        input.value = draft[path];
        input.maxLength = path === "id" ? State.limits.id : path === "label" ? State.limits.label : State.limits.note;
        registerField(path, input, $(`error-${path}`), label);
      }
      renderInterfaceFields();
      renderPopFields();
      renderSemantics();
      renderCredits();
      renderDraftHeading();
      updateValidation();
      setMode(mode, false);
    }

    function setMode(nextMode, updateUrl = true) {
      if (!Validation.modes.includes(nextMode)) return;
      if (mode !== nextMode) editHistory.finishGroup();
      mode = nextMode;
      for (const button of document.querySelectorAll("[data-mode]")) if (button.tagName === "BUTTON") button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
      for (const panel of document.querySelectorAll("[data-editor-mode]")) panel.hidden = panel.dataset.editorMode !== mode;
      renderSemantics();
      renderPreview();
      if (updateUrl) updateHash();
    }

    function startDraft(nextEntry, reset = false, approvedSave = null) {
      cancelImportRead();
      selectedCombination = null;
      const samePalette = nextEntry.key === entry.key;
      entry = nextEntry;
      draft = State.createDraft(entry);
      pristineSnapshot = JSON.stringify(draft);
      if (!samePalette) exportedSnapshot = null;
      recovered = false;
      showErrorSummary = false;
      downloadPrepared = false;
      resetCssOutput();
      // Only an explicit confirmation can adopt the current stored bytes as
      // replaceable. A pristine Start keeps the prior snapshot so persistDraft
      // still detects a newer save whose storage event has not arrived yet.
      if (approvedSave) allowReplacement(approvedSave);
      else if (!protectedStorage) $("recovery-notice").hidden = true;
      seedLastValid();
      if (samePalette) editHistory.record({ draft, lastValid });
      else editHistory = State.createHistory({ draft, lastValid });
      renderDraft();
      selectStartingPoint(entry.key);
      updateHash();
      persistDraft();
      renderDraftHeading();
      announce(reset ? "Edits reset to the original palette. Your fresh draft is ready." : `Started ${draft.label}. Your new draft is ready.`);
    }

    $("start-palette").addEventListener("click", () => {
      const nextEntry = entries.get(chosenKey);
      if (isDirty() || protectedStorage) {
        const historyNote = nextEntry.key === entry.key ? "You can undo this reset in this tab." : "Starting a different palette clears this tab’s undo history.";
        requestConfirmation("Start a new version?", `Starting from ${nextEntry.palette.label} replaces your current draft and its local save. ${historyNote} Download anything you want to keep first.`, "Start new palette", approvedSave => startDraft(nextEntry, false, approvedSave));
      } else startDraft(nextEntry);
    });
    $("reset-draft").addEventListener("click", () => {
      if (!isDirty() && !protectedStorage) return;
      const backupNote = protectedStorage
        ? "Download the protected saved data first if you want to keep it."
        : "You can undo your editor changes in this tab.";
      requestConfirmation("Reset your edits?", `This returns all colors and notes to a fresh adaptation of ${entry.palette.label}, and replaces the saved draft. ${backupNote}`, "Reset edits", approvedSave => startDraft(entry, true, approvedSave));
    });
    $("replace-saved").addEventListener("click", () => {
      requestConfirmation("Replace the saved draft?", "Your current editor will become the saved draft on this device. The older saved data will be replaced. Download that data first if you want to keep it.", "Replace saved draft", approvedSave => {
        allowReplacement(approvedSave);
        persistDraft();
        renderDraftHeading();
        announce("The current draft is now selected for local saving.");
      });
    });
    $("download-saved").addEventListener("click", () => {
      if (protectedRaw === null) return;
      try {
        downloadFile(protectedRaw, "saved-workbench-draft.txt", "text/plain");
        announce("A copy of the original saved data is ready to download. It has not been changed.");
      } catch { announce("The saved data download could not be prepared. Its browser storage has been kept unchanged."); }
    });

    function refreshEdit() {
      downloadPrepared = false;
      resetCssOutput();
      updateValidation();
      renderPreview();
      selectionNote();
      persistDraft();
      renderDraftHeading();
    }

    function syncHistoryFields(previousSwatchCount) {
      function sync(path, value, preview) {
        const field = fields.get(path);
        if (field.input.value !== value) field.input.value = value;
        if (field.picker) field.picker.value = fullHex(preview);
      }
      for (const path of ["id", "label", "inspiration", "adaptation"]) sync(path, draft[path]);
      for (const currentMode of Validation.modes) {
        for (const [token, value] of Object.entries(draft[currentMode])) {
          sync(`${currentMode}.${token}`, value, lastValid[currentMode][token]);
        }
      }
      if (draft.pop.length !== previousSwatchCount) renderPopFields();
      else for (const [index, swatch] of draft.pop.entries()) {
        sync(`pop[${index}].label`, swatch.label);
        sync(`pop[${index}].hex`, swatch.hex, lastValid.pop[index].hex);
      }
    }

    function applyHistory(direction) {
      if (pendingConfirmation || $("confirm-dialog").open || $("adapter-dialog").open) return false;
      const snapshot = editHistory[direction]();
      if (!snapshot) return false;
      cancelImportRead();
      const previousSwatchCount = draft.pop.length;
      const focused = document.activeElement;
      ({ draft, lastValid } = snapshot);
      syncHistoryFields(previousSwatchCount);
      refreshEdit();
      if (!canKeepFocus(focused)) {
        returnFocus(direction === "undo" ? $("redo-edit") : $("undo-edit"));
      }
      const remaining = direction === "undo" ? editHistory.undoCount : editHistory.redoCount;
      announce(`${direction === "undo" ? "Edit undone." : "Edit redone."} ${remaining} ${remaining === 1 ? "edit" : "edits"} left to ${direction}.`);
      return true;
    }

    for (const direction of ["undo", "redo"]) {
      $(`${direction}-edit`).addEventListener("click", () => applyHistory(direction));
    }
    window.addEventListener("keydown", event => {
      if (event.defaultPrevented || event.isComposing || event.altKey || Boolean(event.ctrlKey) === Boolean(event.metaKey)) return;
      if (event.target?.isContentEditable || event.target?.closest?.("input, textarea, select, dialog, #specimen")) return;
      const key = event.key.toLowerCase();
      let direction;
      if (key === "z") direction = event.shiftKey ? "redo" : "undo";
      else if (key === "y" && event.ctrlKey && !event.metaKey && !event.shiftKey) direction = "redo";
      if (direction && applyHistory(direction)) event.preventDefault();
    });

    function updateValue(path, value, control) {
      const color = /^(light|dark)\.(.+)$/.exec(path);
      const pop = /^pop\[(\d+)\]\.(label|hex)$/.exec(path);
      if (color) {
        draft[color[1]][color[2]] = value;
        if (Validation.hexPattern.test(value)) lastValid[color[1]][color[2]] = value;
      } else if (pop) {
        const index = Number(pop[1]);
        draft.pop[index][pop[2]] = value;
        if (pop[2] === "hex" && Validation.hexPattern.test(value)) lastValid.pop[index].hex = value;
        if (pop[2] === "label" && value.trim()) lastValid.pop[index].label = value;
      } else if (["id", "label", "inspiration", "adaptation"].includes(path)) draft[path] = value;
      else return;
      const field = fields.get(path);
      if (field?.picker && Validation.hexPattern.test(value)) field.picker.value = fullHex(value);
      if (editHistory.record({ draft, lastValid }, control)) refreshEdit();
    }

    function editInput(event) {
      const input = event.target;
      const path = input.dataset.field || input.dataset.picker;
      if (!path || !fields.has(path)) return;
      let value = input.value;
      if (input.dataset.picker) {
        const hexField = fields.get(path).input;
        if (!editHistory.isGrouping(input)) pickerStartHex = hexField.value;
        // Native pickers expand hex and use lowercase. Returning to the same RGB
        // keeps the author's spelling, so a round trip also keeps any redo path.
        if (Validation.hexPattern.test(pickerStartHex) && fullHex(pickerStartHex).toLowerCase() === value.toLowerCase()) value = pickerStartHex;
        hexField.value = value;
      }
      updateValue(path, value, input);
    }
    $("draft-form").addEventListener("input", editInput);
    $("draft-form").addEventListener("change", event => {
      // Some native pickers only deliver the chosen color when committed.
      if (event.target.dataset.picker) editInput(event);
      editHistory.finishGroup();
    });
    $("draft-form").addEventListener("focusout", () => editHistory.finishGroup());
    $("draft-form").addEventListener("click", event => {
      const button = event.target.closest("[data-remove-swatch]");
      if (!button || draft.pop.length <= 1) return;
      const index = Number(button.dataset.removeSwatch);
      draft.pop.splice(index, 1);
      lastValid.pop.splice(index, 1);
      editHistory.record({ draft, lastValid });
      renderPopFields();
      refreshEdit();
      const next = Math.min(index, draft.pop.length - 1);
      $(`pop-${next}-label`).focus();
      announce(`Swatch removed. ${draft.pop.length} signature ${draft.pop.length === 1 ? "color remains" : "colors remain"}.`);
    });
    $("add-swatch").addEventListener("click", () => {
      if (draft.pop.length >= State.limits.swatches) return;
      const swatch = { label: "New swatch", hex: lastValid.pop[0]?.hex || entry.palette.pop[0].hex };
      draft.pop.push(clone(swatch));
      lastValid.pop.push(clone(swatch));
      editHistory.record({ draft, lastValid });
      renderPopFields();
      refreshEdit();
      const input = $(`pop-${draft.pop.length - 1}-label`);
      input.focus();
      input.select();
      announce("A signature color was added. Give the new swatch a name.");
    });
    for (const button of [$("mode-light"), $("mode-dark")]) button.addEventListener("click", () => setMode(button.dataset.mode));
    $("review-errors").addEventListener("click", () => {
      showErrorSummary = true;
      updateValidation();
      $("error-summary").focus();
    });
    $("draft-form").addEventListener("submit", event => {
      event.preventDefault();
      updateValidation();
      if (errors.length) {
        showErrorSummary = true;
        updateValidation();
        $("error-summary").focus();
        return;
      }
      try {
        const pack = State.buildPack(draft, entry, license);
        downloadFile(`${JSON.stringify(pack, null, 2)}\n`, `${draft.id}.themes.json`);
        exportedSnapshot = JSON.stringify(draft);
        downloadPrepared = true;
        updateValidation();
        announce(`Download prepared: ${draft.id}.themes.json. Both modes, the original source references, and the MIT license are included.`);
      } catch (error) {
        if (error.errors) {
          showErrorSummary = true;
          updateValidation(error.errors);
          $("error-summary").focus();
        } else {
          downloadPrepared = false;
          updateValidation();
          const message = "The download could not be prepared. Your draft is still here; try downloading again.";
          text($("export-status"), message);
          announce(message);
        }
      }
    });

    function prepareCss() {
      updateValidation();
      if (errors.length) {
        showErrorSummary = true;
        updateValidation();
        $("error-summary").focus();
        return null;
      }
      try {
        return { content: Css.renderWorkbenchCss(State.buildPack(draft, entry, license), license), filename: `${draft.id}.css` };
      } catch (error) {
        if (error.errors) {
          showErrorSummary = true;
          updateValidation(error.errors);
          $("error-summary").focus();
        }
        text($("css-status"), "The CSS could not be prepared. Your draft is still here; check its fields and try again.");
        return null;
      }
    }

    $("download-css").addEventListener("click", () => {
      const output = prepareCss();
      if (!output) return;
      try {
        downloadFile(output.content, output.filename, "text/css;charset=utf-8");
        text($("css-status"), `Download prepared: ${output.filename}. Keep the JSON file too so you can edit this palette later.`);
      } catch {
        text($("css-status"), "The CSS download could not be prepared. Try Copy CSS to get selectable text.");
      }
    });

    $("copy-css").addEventListener("click", async () => {
      const output = prepareCss();
      if (!output || copyingCss) return;
      const generation = cssGeneration;
      copyingCss = true;
      $("copy-css").disabled = true;
      text($("css-status"), "Copying CSS…");
      try {
        if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
        await navigator.clipboard.writeText(output.content);
        if (generation !== cssGeneration) return;
        $("css-fallback").hidden = true;
        text($("css-status"), `CSS copied for ${output.filename}. Both modes, credits, and the MIT license are included.`);
      } catch {
        if (generation !== cssGeneration) return;
        $("css-text").value = output.content;
        $("css-fallback").hidden = false;
        text($("css-status"), "Clipboard access was unavailable. Copy the selected CSS below, or choose Download CSS.");
        $("css-text").focus();
        $("css-text").select();
      } finally {
        copyingCss = false;
        updateValidation();
      }
    });
    $("select-css").addEventListener("click", () => {
      $("css-text").focus();
      $("css-text").select();
    });

    // Platform adapter ZIP export for the current validated workbench draft.
    let adapterSnapshot = null;
    let activeAdapterFile = null;
    let adapterFilesCache = null;
    let adapterAttempt = 0;
    let adapterPreviewToken = 0;
    const adapterArchiveName = (id, target, appearance) => `${id}-${target}${appearance === "both" ? "" : `-${appearance}`}.zip`;
    const formatBytes = count => count < 1024 ? `${count} B` : `${(count / 1024).toFixed(1)} KB`;

    function initializeAdapterDialog() {
      const ids = Object.keys(Adapters.targets);
      const select = $("adapter-target");
      select.replaceChildren();
      for (const [catId, catMeta] of Object.entries(Adapters.categories)) {
        const groupIds = ids.filter(id => Adapters.targets[id].category === catId);
        if (!groupIds.length) continue;
        const group = element("optgroup");
        group.label = catMeta.label;
        for (const id of groupIds) {
          const option = element("option", "", Adapters.targets[id].label);
          option.value = id;
          group.append(option);
        }
        select.append(group);
      }
    }

    function currentAdapterOptions() {
      const target = $("adapter-target").value;
      const appearance = $("adapter-appearance").value;
      return {
        pack: adapterSnapshot.pack,
        paletteId: adapterSnapshot.paletteId,
        target,
        collection: adapterSnapshot.collection,
        source: adapterSnapshot.source,
        basePalette: adapterSnapshot.basePalette,
        adaptation: adapterSnapshot.adaptation,
        licenseText: license,
        creditsText: adapterInputs.credits[adapterSnapshot.collection],
        controlAssets: adapterInputs.controlAssets,
        modeControl: appearance === "both" && $("adapter-control").checked,
        appearance,
      };
    }

    function adapterFileButtons() {
      return Array.from($("adapter-files").children, item => item.children[0]).filter(Boolean);
    }

    function syncAdapterPreviewButtons() {
      for (const btn of adapterFileButtons()) {
        btn.setAttribute("aria-pressed", String(btn.dataset.adapterFile === activeAdapterFile));
      }
    }

    function closeAdapterPreview(restoreFocus = false) {
      const previous = activeAdapterFile;
      activeAdapterFile = null;
      adapterPreviewToken++;
      $("adapter-preview").hidden = true;
      for (const id of ["adapter-preview-name", "adapter-preview-size", "adapter-preview-code"]) text($(id), "");
      syncAdapterPreviewButtons();
      if (restoreFocus && previous) {
        (adapterFileButtons().find(btn => btn.dataset.adapterFile === previous) || $("adapter-target")).focus();
      }
    }

    async function renderAdapterPreview(name) {
      activeAdapterFile = name;
      syncAdapterPreviewButtons();
      const token = ++adapterPreviewToken;
      const pre = $("adapter-preview-code").parentElement;
      if (pre) pre.dataset.wrap = String(name.endsWith(".md") || name === "LICENSE");
      $("adapter-preview").hidden = false;
      text($("adapter-preview-name"), name);
      const options = currentAdapterOptions();
      const key = [options.paletteId, options.target, options.appearance, options.modeControl].join(":");
      if (adapterFilesCache?.key !== key) adapterFilesCache = { key, files: AdapterBundle.buildWorkbenchFiles(options).files };
      const { files } = adapterFilesCache;
      if (name !== "manifest.json" && Object.hasOwn(files, name)) {
        const content = files[name];
        text($("adapter-preview-size"), formatBytes(new TextEncoder().encode(content).length));
        text($("adapter-preview-code"), content);
        $("adapter-preview-copy").disabled = false;
        return;
      }
      text($("adapter-preview-size"), "Computing…");
      text($("adapter-preview-code"), "Computing SHA-256 manifest…");
      $("adapter-preview-copy").disabled = true;
      try {
        const { manifest } = await AdapterBundle.createWorkbenchExport(options);
        if (token !== adapterPreviewToken || !$("adapter-dialog").open) return;
        const content = `${JSON.stringify(manifest, null, 2)}\n`;
        text($("adapter-preview-size"), formatBytes(new TextEncoder().encode(content).length));
        text($("adapter-preview-code"), content);
        $("adapter-preview-copy").disabled = false;
      } catch (error) {
        if (token !== adapterPreviewToken || !$("adapter-dialog").open) return;
        text($("adapter-preview-size"), "Generated on export");
        text($("adapter-preview-code"), error.message);
      }
    }

    function updateAdapterDialog() {
      if (!adapterSnapshot) return;
      const target = $("adapter-target").value;
      const appearance = $("adapter-appearance").value;
      $("adapter-control").disabled = appearance !== "both";
      $("adapter-control-row").hidden = appearance !== "both";
      const modeControl = appearance === "both" && $("adapter-control").checked;
      const platform = Adapters.targets[target];
      adapterFilesCache = null;
      $("adapter-badges").replaceChildren(
        element("span", "adapter-badge adapter-badge-mono", `v${platform.version}`),
        element("span", "adapter-badge", platform.delivery),
        element("span", `adapter-badge${appearance === "both" ? " adapter-badge-mono" : ""}`, appearance === "both" ? platform.modeHook : `Fixed ${appearance}`),
      );
      text($("adapter-compatibility"), [
        platform.summary,
        appearance !== "both" ? `Fixed ${appearance} appearance; no mode switch.` : "",
        platform.compatibilityNote || "",
      ].filter(Boolean).join(" "));
      const names = [
        ...Object.keys(Adapters.renderAdapter(adapterSnapshot.pack, adapterSnapshot.paletteId, target, { modeControl, appearance })),
        "source.json", "LICENSE", "CREDITS.md", "SOURCE-CREDITS.md", "README.md", "manifest.json",
        ...(modeControl ? platform.controlAssets : []),
      ].sort();
      text($("adapter-file-count"), `${names.length} files`);
      text($("adapter-archive-name"), adapterArchiveName(adapterSnapshot.paletteId, target, appearance));
      $("adapter-files").replaceChildren(...names.map(name => {
        const item = element("li");
        const btn = element("button", "adapter-file-btn", name);
        btn.type = "button";
        btn.dataset.adapterFile = name;
        btn.setAttribute("aria-pressed", String(name === activeAdapterFile));
        btn.addEventListener("click", () => activeAdapterFile === name ? closeAdapterPreview(false) : renderAdapterPreview(name));
        item.append(btn);
        return item;
      }));
      if (activeAdapterFile) {
        if (names.includes(activeAdapterFile)) renderAdapterPreview(activeAdapterFile);
        else closeAdapterPreview(false);
      }
    }

    function closeAdapterDialog() {
      const dialog = $("adapter-dialog");
      if (dialog.open) {
        if (typeof dialog.close === "function") dialog.close();
        else {
          dialog.open = false;
          dialog.dispatchEvent?.(new Event("close"));
        }
      }
    }

    $("open-adapter").addEventListener("click", () => {
      if (pendingConfirmation || $("confirm-dialog").open || $("adapter-dialog").open) return;
      updateValidation();
      if (errors.length) {
        showErrorSummary = true;
        updateValidation();
        $("error-summary").focus();
        return;
      }
      let pack;
      try {
        pack = State.buildPack(draft, entry, license);
      } catch (error) {
        if (error.errors) {
          showErrorSummary = true;
          updateValidation(error.errors);
          $("error-summary").focus();
        } else {
          text($("adapter-trigger-status"), "The platform adapter export could not be prepared. Check your palette fields and try again.");
        }
        return;
      }
      const palette = pack.colorations[0];
      adapterSnapshot = {
        pack,
        paletteId: palette.id,
        label: palette.label,
        collection: entry.collection.path,
        source: entry.collection.source,
        basePalette: entry.palette.id,
        adaptation: draft.adaptation,
        trail: entry.trail.map(item => item.name),
      };
      adapterAttempt++;
      activeAdapterFile = null;
      adapterFilesCache = null;
      adapterPreviewToken++;
      for (const id of ["adapter-target", "adapter-appearance", "adapter-control", "adapter-download"]) $(id).disabled = false;
      $("adapter-target").value = Object.keys(Adapters.targets)[0];
      $("adapter-appearance").value = "both";
      $("adapter-control").checked = true;
      text($("adapter-trigger-status"), "");
      text($("adapter-status"), "");
      text($("adapter-selection"), `${adapterSnapshot.label} (${adapterSnapshot.paletteId}) · based on ${adapterSnapshot.trail.join(" / ")} / ${entry.palette.label}`);
      const tokens = palette[mode];
      $("adapter-swatches").replaceChildren(...[tokens.ground, tokens.card, tokens.ink, ...palette.pop.slice(0, 2).map(swatch => swatch.hex)].map(hex => {
        const dot = element("i");
        dot.style.background = hex;
        return dot;
      }));
      $("adapter-preview").hidden = true;
      updateAdapterDialog();
      const dialog = $("adapter-dialog");
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.open = true;
    });

    for (const id of ["adapter-target", "adapter-control", "adapter-appearance"]) {
      $(id).addEventListener("change", updateAdapterDialog);
    }
    for (const button of document.querySelectorAll("[data-close-adapter]")) {
      button.addEventListener("click", closeAdapterDialog);
    }
    $("adapter-preview-close").addEventListener("click", () => closeAdapterPreview(true));
    $("adapter-preview-copy").addEventListener("click", async () => {
      if (!activeAdapterFile) return;
      const attempt = adapterAttempt;
      const token = adapterPreviewToken;
      const filename = activeAdapterFile;
      try {
        if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
        await navigator.clipboard.writeText($("adapter-preview-code").textContent);
        if (attempt === adapterAttempt && token === adapterPreviewToken && $("adapter-dialog").open) {
          text($("adapter-status"), `${filename} copied.`);
        }
      } catch {
        if (attempt === adapterAttempt && token === adapterPreviewToken && $("adapter-dialog").open) {
          text($("adapter-status"), `Clipboard unavailable. Select text in ${filename} preview or download the ZIP.`);
        }
      }
    });
    $("adapter-dialog").addEventListener("close", () => {
      if ($("adapter-dialog").open) return;
      adapterAttempt++;
      adapterFilesCache = null;
      adapterSnapshot = null;
      closeAdapterPreview(false);
      for (const id of ["adapter-target", "adapter-appearance", "adapter-control", "adapter-download"]) $(id).disabled = false;
      text($("adapter-status"), "");
      returnFocus($("open-adapter"));
    });
    $("adapter-form").addEventListener("submit", async event => {
      event.preventDefault();
      if (!adapterSnapshot || !$("adapter-dialog").open || $("adapter-download").disabled) return;
      const attempt = ++adapterAttempt;
      const options = currentAdapterOptions();
      for (const id of ["adapter-download", "adapter-appearance", "adapter-target", "adapter-control"]) $(id).disabled = true;
      text($("adapter-status"), "Preparing verified export…");
      try {
        const { archive } = await AdapterBundle.createWorkbenchExport(options);
        if (attempt !== adapterAttempt || !$("adapter-dialog").open) return;
        const filename = adapterArchiveName(options.paletteId, options.target, options.appearance);
        downloadFile(archive, filename, "application/zip");
        closeAdapterDialog();
        const message = `Downloaded ${Adapters.targets[options.target].label} adapter: ${filename}. Keep the JSON file (or source.json inside the ZIP) to reopen this palette later.`;
        text($("adapter-trigger-status"), message);
        announce(message);
      } catch (error) {
        if (attempt === adapterAttempt) text($("adapter-status"), error.message);
      } finally {
        if (attempt === adapterAttempt && $("adapter-dialog").open) {
          for (const id of ["adapter-download", "adapter-target", "adapter-appearance"]) $(id).disabled = false;
          $("adapter-control").disabled = $("adapter-appearance").value !== "both";
        }
      }
    });
    initializeAdapterDialog();

    window.addEventListener("hashchange", () => {
      const parameters = new URLSearchParams(location.hash.replace(/^#/, ""));
      if (parameters.has("experiment")) {
        reviewExperimentTransfer(parameters);
        return;
      }
      const selected = readHash();
      if (selected.key) {
        selectStartingPoint(selected.key);
        announce("The linked starting palette is selected. Your current draft has not changed; press Start to use the selection.");
      } else if (selected.hasSelection) text($("selection-note"), "This link does not match an available palette. Your current draft is still here; choose a starting point above.");
      if (Validation.modes.includes(selected.mode)) setMode(selected.mode, false);
    });
    window.addEventListener("storage", event => {
      if (event.storageArea !== storage || (event.key !== State.storageKey && event.key !== null)) return;
      if (event.newValue === knownStoredRaw) return;
      protectSavedDraft(event.newValue, "Another tab changed or cleared the saved draft. Auto-save is paused so neither version is silently replaced. Keep editing here, download the saved data, or choose Replace saved draft.");
      renderDraftHeading();
    });
    window.addEventListener("beforeunload", event => {
      if (unsaved && isDirty() && JSON.stringify(draft) !== exportedSnapshot) {
        event.preventDefault();
        event.returnValue = "";
      }
    });

    $("sample-form").addEventListener("submit", event => {
      event.preventDefault();
      const idea = $("sample-idea").value.trim();
      if (!idea) {
        text($("sample-feedback"), "Give this sample idea a name, then try saving it.");
        $("sample-idea").focus();
        return;
      }
      text($("sample-project-title"), idea);
      text($("sample-feedback"), "Saved in this sample workspace. Your palette draft is unchanged.");
    });
    $("sample-clear").addEventListener("click", () => {
      $("sample-idea").value = "";
      text($("sample-feedback"), "A fresh line for your next sample idea.");
      $("sample-idea").focus();
    });
    $("sample-switch").addEventListener("click", () => {
      const enabled = $("sample-switch").getAttribute("aria-checked") !== "true";
      $("sample-switch").setAttribute("aria-checked", String(enabled));
      text($("sample-feedback"), `Sample reminders ${enabled ? "on" : "off"}. This setting stays in the preview.`);
    });
    for (const checkbox of document.querySelectorAll("[data-sample-task]")) checkbox.addEventListener("change", () => {
      const completed = document.querySelectorAll("[data-sample-task]:checked").length;
      $("sample-progress-fill").style.width = `${completed / 3 * 100}%`;
      $("sample-progress-fill").parentElement.setAttribute("aria-valuenow", String(completed));
      text($("sample-progress-caption"), `${completed} of 3 little steps`);
    });

    seedLastValid();
    editHistory = State.createHistory({ draft, lastValid });
    renderDraft();
    if (protectedStorage) {
      showNotice("Your saved data has been kept.", `${restored.message} You can edit and download a new theme here; auto-save waits until you explicitly replace the old draft.`, true);
      setSaveStatus("Auto-save paused to preserve the existing saved draft.", "protected");
    } else if (recovered) {
      showNotice("Your draft is back.", `Restored ${draft.label.trim() || "your palette"}, including unfinished edits. ${chosenKey !== entry.key ? "The linked palette is selected above; press Start only when you are ready to replace this draft." : "Pick up wherever you left off."}`);
      setSaveStatus("Restored from this device · unfinished fields included.");
    } else if (restored.status === "unavailable") setSaveStatus("Local saving unavailable. Editing and downloads still work.", "unavailable");
    else setSaveStatus("Ready when you are · edits save automatically on this device.");
    const initialHash = readHash();
    if (initialHash.hasSelection && !initialHash.key) text($("selection-note"), "This link does not match an available palette. Choose a starting point above; any saved draft has been kept.");
    $("collection-select").disabled = false;
    $("palette-select").disabled = false;
    $("start-palette").disabled = false;
    $("open-palette").disabled = false;
    $("workbench").hidden = false;
    $("loading-status").hidden = true;
    reviewExperimentTransfer(new URLSearchParams(location.hash.replace(/^#/, "")));
  }

  try { initialize(); }
  catch (error) {
    text($("loading-status"), "The workbench could not be prepared. Reload the page to try again, or use Browse palettes to download the original themes. Existing saved drafts have not been replaced.");
    $("loading-status").setAttribute("role", "alert");
    console.error("Workbench initialization failed:", error);
  }
})();
